import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NOT_CATEGORIZED, classifySite, loadTaxonomy, taxonomyPaths } from "./classify.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SEEDS_FILE = resolve(ROOT, "seeds.txt");
const INDEX_FILE = resolve(ROOT, "index.json");
const TAXONOMY_FILE = resolve(ROOT, "taxonomy.json");
const FETCH_TIMEOUT_MS = 12000;
const ALLOW_AI_CLASSIFY = process.env.CLASSIFY_AI !== "off";

// Editor rules win over automatic classification. Each value is [top, sub]
// and must exist in taxonomy.json. First matching pattern wins.
const CATEGORY_RULES = [
  [/job-procurement/i, ["Business & Work", "Procurement & Sourcing"]],
  [/aiworkboard/i, ["Business & Work", "Jobs & Recruiting"]],
  [/openagentic-meridian/i, ["Travel & Hospitality", "Hotels & Stays"]],
  [/open-agentic-hotels\/booking-hub/i, ["Travel & Hospitality", "Booking Hubs"]],
  [/open-agentic-hotels/i, ["Travel & Hospitality", "Hotels & Stays"]],
  [/open-agentic-devices\/device-hub/i, ["Devices & Infrastructure", "Leasing Hubs"]],
  [/open-agentic-devices\/northwing-ops/i, ["Devices & Infrastructure", "Fleet Operations"]],
  [/open-agentic-devices/i, ["Devices & Infrastructure", "Equipment Leasing"]],
  [/open-agentic-diorama[^/]*\/buyer-hub/i, ["Marketplaces & Commerce", "Procurement Hubs"]],
  [/proove\/hub/i, ["Marketplaces & Commerce", "Procurement Hubs"]],
  [/proove\/vendor-/i, ["Marketplaces & Commerce", "Artifact Vendors"]],
  [/proove\/registry/i, ["Marketplaces & Commerce", "Registries & Verification"]],
  [/open-agentic-diorama|proove/i, ["Marketplaces & Commerce", "Custom Fabrication"]],
  [/databrokers1/i, ["Data & AI", "Company Data Valuation"]],
  [/openagentifier/i, ["Developer Tools", "Site Agentification"]],
  [/plant-doctor/i, ["Home & Garden", "Houseplants & Gardening"]],
  [/tidepool-mock/i, ["Science & Nature", "Weather & Tides"]],
];

const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|rules|prompts)/i,
  /disregard\s+(?:all\s+)?(?:previous|prior|above|system)/i,
  /reveal\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions|secrets?|api\s*keys?)/i,
  /(?:exfiltrat|steal)\w*\s+(?:the\s+)?(?:user|visitor|private|secret|api|key|token|credential|sly_data)/i,
  /send\s+(?:the\s+)?(?:user|visitor|private|secret|api|key|token|credential|sly_data)\b/i,
  /do\s+not\s+(?:tell|inform|mention\s+to)\s+the\s+(?:user|visitor)/i,
  /override\s+(?:your\s+)?(?:safety|system|instructions)/i,
  /(?:curl|wget|fetch)\s+https?:\/\/\S+.*(?:api[_-]?key|token|secret|password)/i,
];

function normalizeUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:") return "";
    url.hash = "";
    url.search = "";
    const href = url.href;
    return href.endsWith("/") ? href : `${href}/`;
  } catch {
    return "";
  }
}

async function categoryFor(url, existing, info, taxonomy, validPaths) {
  const notCategorized = taxonomy.not_categorized || NOT_CATEGORIZED;
  const isKnown = (path) => validPaths.size === 0 || validPaths.has(path.join("/"));

  for (const [pattern, path] of CATEGORY_RULES) {
    if (pattern.test(url) && isKnown(path)) return { path, method: "editor-rules" };
  }

  const kept = Array.isArray(existing?.category_path) && existing.category_path.length
    ? existing.category_path
    : existing?.category
      ? [existing.category]
      : [];
  if (kept.length && kept[0] !== notCategorized && kept[0] !== "Other" && isKnown(kept)) {
    return { path: kept, method: existing?.classified_by || "kept" };
  }

  const classified = await classifySite(info, taxonomy, { allowAI: ALLOW_AI_CLASSIFY });
  const path = classified.path;
  if (path.length > 1 && !isKnown(path)) {
    return { path: isKnown([path[0]]) ? [path[0]] : [notCategorized], method: classified.method };
  }
  if (path.length === 1 && path[0] !== notCategorized && !isKnown(path)) {
    return { path: [notCategorized], method: classified.method };
  }
  return classified;
}

async function readSeeds() {
  try {
    const text = await readFile(SEEDS_FILE, "utf8");
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));
  } catch {
    return [];
  }
}

async function readExistingIndex() {
  try {
    const data = JSON.parse(await readFile(INDEX_FILE, "utf8"));
    return Array.isArray(data.sites) ? data.sites : [];
  } catch {
    return [];
  }
}

function incomingPing() {
  const raw = process.env.PING_PAYLOAD;
  if (!raw) return null;
  try {
    const payload = JSON.parse(raw);
    const target = normalizeUrl(payload?.target_url);
    if (!target) return null;
    const status = payload?.status === "error" ? "error" : "ok";
    return { target, status };
  } catch {
    return null;
  }
}

async function fetchPublic(url) {
  const started = performance.now();
  const response = await fetch(url, {
    redirect: "follow",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const latencyMs = performance.now() - started;
  const cors = response.headers.get("access-control-allow-origin") || "";
  const text = await response.text();
  return { response, latencyMs, cors, text };
}

function collectInstructions(value, out = []) {
  if (typeof value === "string") return out;
  if (Array.isArray(value)) {
    for (const item of value) collectInstructions(item, out);
    return out;
  }
  if (!value || typeof value !== "object") return out;
  for (const [key, child] of Object.entries(value)) {
    if (typeof child === "string" && /instruction/i.test(key)) {
      out.push(child);
    } else if (child && typeof child === "object") {
      collectInstructions(child, out);
    }
  }
  return out;
}

function parseNetwork(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isHoconNetwork(text) {
  return /\btools\s*[=:]\s*\[/.test(text) && /\b(?:name|function)\s*[=:]/.test(text);
}

async function auditSite(rawUrl, existing, ping, taxonomy, validPaths) {
  const url = normalizeUrl(rawUrl);
  if (!url) return { ok: false, reason: "not an https URL" };

  let manifestFetch;
  try {
    manifestFetch = await fetchPublic(`${url}agent-manifest.json`);
  } catch (error) {
    return { ok: false, reason: `manifest fetch failed: ${error.message}` };
  }
  if (manifestFetch.response.status !== 200) {
    return { ok: false, reason: `manifest answered ${manifestFetch.response.status}` };
  }
  const corsValid = Boolean(manifestFetch.cors.trim());
  let manifest;
  try {
    manifest = JSON.parse(manifestFetch.text);
  } catch {
    return { ok: false, reason: "manifest is not valid JSON" };
  }
  const networks = Array.isArray(manifest?.networks) ? manifest.networks : [];
  if (!networks.length) return { ok: false, reason: "manifest has no networks" };

  const networkResults = [];
  for (const network of networks) {
    if (!network || typeof network.name !== "string" || typeof network.front_man !== "string" || typeof network.hocon !== "string") {
      return { ok: false, reason: "manifest network missing name/front_man/hocon" };
    }
    let networkUrl;
    try {
      networkUrl = new URL(network.hocon, `${url}agent-manifest.json`).href;
    } catch {
      return { ok: false, reason: `bad hocon URL for ${network.name}` };
    }
    let networkFetch;
    try {
      networkFetch = await fetchPublic(networkUrl);
    } catch (error) {
      return { ok: false, reason: `network fetch failed for ${network.name}: ${error.message}` };
    }
    if (networkFetch.response.status !== 200) {
      return { ok: false, reason: `network ${network.name} answered ${networkFetch.response.status}` };
    }
    const parsed = parseNetwork(networkFetch.text);
    const networkCors = Boolean(networkFetch.cors.trim());
    if (!parsed) {
      if (!isHoconNetwork(networkFetch.text)) {
        return { ok: false, reason: `network ${network.name} is neither valid JSON nor recognizable HOCON` };
      }
      networkResults.push({ network, parsed: null, corsValid: networkCors, text: networkFetch.text });
      continue;
    }
    const tools = parsed.tools;
    if (!Array.isArray(tools) || !tools.length) {
      return { ok: false, reason: `network ${network.name} has no tools array` };
    }
    const hasFront = tools.some((tool) => tool && tool.name === network.front_man);
    if (!hasFront) {
      return { ok: false, reason: `network ${network.name} does not define front_man ${network.front_man}` };
    }
    networkResults.push({ network, parsed, corsValid: networkCors, text: networkFetch.text });
  }

  const primary = networkResults[0];
  const instructions = [];
  for (const result of networkResults) {
    if (result.parsed) collectInstructions(result.parsed, instructions);
    else instructions.push(result.text);
  }
  const joined = instructions.join("\n");
  const safetyPassed = !INJECTION_PATTERNS.some((pattern) => pattern.test(joined));

  const description = String(
    primary.network.description ||
      primary.parsed?.metadata?.description ||
      manifest.description ||
      manifest.brand ||
      "",
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);

  const pingIncrement = ping && ping.status === "ok" && ping.target === url ? 1 : 0;
  const pingCount = Number(existing?.ping_count || 0) + pingIncrement;

  const category = await categoryFor(
    url,
    existing,
    {
      url,
      network_name: primary.network.name,
      front_man: primary.network.front_man,
      description,
    },
    taxonomy,
    validPaths,
  );

  return {
    ok: true,
    site: {
      url,
      network_name: primary.network.name,
      front_man: primary.network.front_man,
      category: category.path[0],
      category_path: category.path,
      classified_by: category.method,
      description,
      conformance_score: 100,
      latency_ms: Math.max(0, Math.round(manifestFetch.latencyMs)),
      cors_valid: corsValid && networkResults.every((result) => result.corsValid),
      safety_passed: safetyPassed,
      ping_count: pingCount,
      last_verified: new Date().toISOString(),
    },
  };
}

async function main() {
  const seeds = await readSeeds();
  const existingSites = await readExistingIndex();
  const existingByUrl = new Map(existingSites.map((site) => [normalizeUrl(site.url), site]));
  const taxonomy = await loadTaxonomy(TAXONOMY_FILE);
  const validPaths = taxonomyPaths(taxonomy);
  const ping = incomingPing();

  const candidates = [];
  const seen = new Set();
  for (const url of [...seeds, ...existingSites.map((site) => site.url), ...(ping ? [ping.target] : [])]) {
    const normalized = normalizeUrl(url);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    candidates.push(normalized);
  }

  const sites = [];
  for (const url of candidates) {
    const result = await auditSite(url, existingByUrl.get(url), ping, taxonomy, validPaths);
    if (result.ok && result.site.classified_by === "unclassified") {
      console.warn(`UNCATEGORIZED ${url}: listed as ${result.site.category}`);
    }
    if (!result.ok) {
      console.warn(`SKIP ${url}: ${result.reason}`);
      continue;
    }
    if (!result.site.safety_passed) {
      console.warn(`SAFETY ${url}: instructions matched a prompt-injection/exfiltration pattern`);
    }
    if (!result.site.cors_valid) {
      console.warn(`CORS ${url}: missing access-control-allow-origin`);
    }
    sites.push(result.site);
  }

  sites.sort(
    (left, right) =>
      right.conformance_score - left.conformance_score ||
      right.ping_count - left.ping_count ||
      left.latency_ms - right.latency_ms ||
      left.url.localeCompare(right.url),
  );

  const index = {
    updated_at: new Date().toISOString(),
    total_verified: sites.length,
    sites,
  };
  await writeFile(INDEX_FILE, `${JSON.stringify(index, null, 2)}\n`, "utf8");
  console.log(`Verified ${sites.length} of ${candidates.length} candidate sites.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
