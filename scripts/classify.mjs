import { readFile } from "node:fs/promises";

export const NOT_CATEGORIZED = "Not Yet Categorized";

const WORKERS_AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
const MIN_KEYWORD_SCORE = 2;

export async function loadTaxonomy(file) {
  try {
    const data = JSON.parse(await readFile(file, "utf8"));
    return {
      ...data,
      not_categorized: typeof data.not_categorized === "string" && data.not_categorized ? data.not_categorized : NOT_CATEGORIZED,
      categories: Array.isArray(data.categories) ? data.categories : [],
    };
  } catch {
    return { version: 0, not_categorized: NOT_CATEGORIZED, categories: [] };
  }
}

export function taxonomyPaths(taxonomy) {
  const paths = new Set();
  for (const top of taxonomy.categories) {
    if (!top || typeof top.name !== "string") continue;
    paths.add(top.name);
    for (const child of Array.isArray(top.children) ? top.children : []) {
      if (child && typeof child.name === "string") paths.add(`${top.name}/${child.name}`);
    }
  }
  return paths;
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesKeyword(text, keyword) {
  const phrase = normalize(keyword);
  if (!phrase) return false;
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, " ");
  // Whole words only, with a simple plural (s or es). "cat" does not match "category".
  return new RegExp(`(?:^| )${escaped}(?:s|es)?(?= |$)`).test(text);
}

function scoreKeywords(text, keywords, base) {
  if (!Array.isArray(keywords) || !keywords.length) return { score: 0, matched: [] };
  let score = 0;
  const matched = [];
  for (const keyword of keywords) {
    if (!matchesKeyword(text, keyword)) continue;
    const words = normalize(keyword).split(" ").length;
    score += base + (words - 1);
    matched.push(keyword);
  }
  return { score, matched };
}

/**
 * Deterministic keyword classifier over taxonomy.json. Free forever, no API.
 * Whole-word matching: a child category needs at least one of its own keywords.
 * Returns { path: [top, sub?], score, matched } or null when nothing matched.
 */
export function classifyByKeywords(site, taxonomy) {
  const text = normalize(
    [site.url, site.network_name, site.front_man, site.description, site.name].join(" "),
  );
  if (!text) return null;

  let best = null;
  for (const top of taxonomy.categories || []) {
    if (!top?.name) continue;
    const topResult = scoreKeywords(text, top.keywords, 2);
    if (topResult.score >= MIN_KEYWORD_SCORE && (!best || topResult.score > best.score)) {
      best = { path: [top.name], score: topResult.score, matched: topResult.matched };
    }
    for (const child of top.children || []) {
      if (!child?.name) continue;
      const childResult = scoreKeywords(text, child.keywords, 3);
      if (!childResult.score) continue;
      const score = childResult.score + topResult.score;
      if (!best || score > best.score) {
        best = {
          path: [top.name, child.name],
          score,
          matched: [...new Set([...childResult.matched, ...topResult.matched])],
        };
      }
    }
  }
  return best;
}

/**
 * Optional semantic classifier through Cloudflare Workers AI (free allocation:
 * 10,000 Neurons per day). Only runs when CLOUDFLARE_ACCOUNT_ID and
 * CLOUDFLARE_API_TOKEN are set in the environment. Returns a path or null.
 */
export async function classifyWithWorkersAI(site, taxonomy, env = process.env) {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken || !taxonomy.categories?.length) return null;

  const options = [];
  for (const top of taxonomy.categories) {
    for (const child of top.children || []) options.push(`${top.name}/${child.name}`);
  }
  if (!options.length) return null;

  const prompt = [
    "Pick the single best category for this Open Agentic Web site from the list.",
    "Reply with JSON only, like {\"category\":\"Top/Sub\"}. Use only names from the list.",
    "",
    "Categories:",
    options.join("\n"),
    "",
    `URL: ${site.url}`,
    `Network: ${site.network_name} (front agent: ${site.front_man})`,
    `Description: ${String(site.description || "").slice(0, 600)}`,
  ].join("\n");

  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${WORKERS_AI_MODEL}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            { role: "system", content: "You are a careful directory editor. Reply with JSON only." },
            { role: "user", content: prompt },
          ],
          max_tokens: 40,
          temperature: 0,
        }),
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) {
      console.warn(`CLASSIFY AI ${site.url}: Workers AI answered ${response.status}; using keywords only`);
      return null;
    }
    const data = await response.json();
    const text = String(data?.result?.response || "");
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    const path = String(parsed.category || "").split("/").map((part) => part.trim()).filter(Boolean);
    if (!path.length || !taxonomyPaths(taxonomy).has(path.join("/"))) return null;
    return path;
  } catch (error) {
    console.warn(`CLASSIFY AI ${site.url}: ${error.message}; using keywords only`);
    return null;
  }
}

/**
 * Classify one site. Keywords first (free forever). If no keyword reaches the
 * threshold and Workers AI is configured, try Workers AI. Else Not Yet Categorized.
 */
export async function classifySite(site, taxonomy, { allowAI = true, env = process.env } = {}) {
  const keyword = classifyByKeywords(site, taxonomy);
  if (keyword && keyword.score >= MIN_KEYWORD_SCORE) {
    return { path: keyword.path, method: "keywords" };
  }
  if (allowAI) {
    const aiPath = await classifyWithWorkersAI(site, taxonomy, env);
    if (aiPath) return { path: aiPath, method: "workers-ai" };
  }
  if (keyword && keyword.score > 0) {
    return { path: keyword.path, method: "keywords" };
  }
  return { path: [taxonomy.not_categorized || NOT_CATEGORIZED], method: "unclassified" };
}
