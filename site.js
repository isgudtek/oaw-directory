import { boot } from "./runtime/index.js";

const GREETING =
  "I'm the Directory Concierge. Ask for verified Open Agentic Web sites by category, capability, or benchmark score — for example, travel, devices, marketplaces, or the fastest verified sites. I read this directory's public index.json through read-only tools and never invent listings.";

const JOIN_SNIPPET = `// 1) links.json — add the directory binding under your network
{
  "version": 1,
  "networks": {
    "<your_network>": {
      "oaw_directory": "https://isgudtek.github.io/oaw-directory/oaw_directory"
    }
  }
}

// 2) copy directory-bridge.json into your site root
// https://isgudtek.github.io/oaw-directory/directory-bridge.json

// 3) add to your front agent instructions
// Check directory-bridge.json and links.json (oaw_directory) to discover
// additional verified Open Agentic Web peers when needed, and follow the
// bridge's anonymous ping directive after contacting peers.`;

const NAME_OVERRIDES = {
  "job-procurement": "Sourcing Desk",
  "openagentic-meridian": "Meridian Court Hotel",
  openagentifier: "Openagentifier",
  databrokers1: "Databrokers1",
  "device-hub": "Device Hub",
  floorbot: "Floorbot",
  "gate-lock": "Gate Lock",
  "lab-oven": "Lab Oven",
  "northwing-ops": "Northwing Ops",
  "booking-hub": "Booking Hub",
  "hotel-aurora": "Hotel Aurora",
  "hotel-sample": "Hotel Sample",
  "hotel-transit": "Hotel Transit",
  "buyer-hub": "Buyer Hub",
  "diorama-studio": "Diorama Studio",
  "frostbite-studio": "Frostbite Studio",
  hub: "Proove Hub",
  registry: "Proove Registry",
  "vendor-atelier": "Vendor Atelier",
  "vendor-northlight": "Vendor Northlight",
  "vendor-shady": "Vendor Shady",
};

let allSites = [];
let activeCategory = "All";
let query = "";

function displayName(site) {
  try {
    const url = new URL(site.url);
    const segments = url.pathname.split("/").filter(Boolean);
    const slug = segments[segments.length - 1] || url.hostname.replace(/^www\./, "");
    if (NAME_OVERRIDES[slug]) return NAME_OVERRIDES[slug];
    return slug
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  } catch {
    return site.network_name || "Site";
  }
}

function formatLatency(value) {
  const ms = Number(value);
  if (!Number.isFinite(ms)) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
}

function formatDate(value) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatRelative(value) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function matches(site) {
  if (activeCategory !== "All" && site.category !== activeCategory) return false;
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = [site.url, site.network_name, site.front_man, site.category, site.description, displayName(site)]
    .join(" ")
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

const HOUR_MS = 60 * 60 * 1000;

function reliability(site) {
  const verified = Date.parse(site.last_verified || "");
  const age = Number.isFinite(verified) ? Date.now() - verified : Infinity;
  const score = Number(site.conformance_score);
  const latency = Number(site.latency_ms);
  if (!site.cors_valid || !site.safety_passed || !(score >= 100) || age > 24 * HOUR_MS) {
    return { tone: "red", label: "Attention" };
  }
  if (age > 12 * HOUR_MS || !Number.isFinite(latency) || latency > 1000) {
    return { tone: "yellow", label: "Watching" };
  }
  return { tone: "green", label: "Reliable" };
}

function statusDot(tone) {
  const dot = document.createElement("span");
  dot.className = `status-dot ${tone}`;
  dot.setAttribute("aria-hidden", "true");
  return dot;
}

function statusBadge(site) {
  const status = reliability(site);
  const span = document.createElement("span");
  span.className = `badge status-badge ${status.tone}`;
  span.append(statusDot(status.tone), document.createTextNode(status.label));
  return span;
}

function pingBadge(site) {
  const count = Number(site.ping_count || 0);
  const span = document.createElement("span");
  span.className = "badge ping-badge";
  if (count > 0) span.append(statusDot("green"));
  span.append(document.createTextNode(`${count} ping${count === 1 ? "" : "s"}`));
  return span;
}

function makeBadge(text, tone = "") {
  const span = document.createElement("span");
  span.className = `badge${tone ? ` ${tone}` : ""}`;
  span.textContent = text;
  return span;
}

function siteCard(site) {
  const article = document.createElement("article");
  article.className = "site-card";

  const top = document.createElement("div");
  top.className = "site-top";
  const network = document.createElement("span");
  network.className = "site-network";
  network.textContent = `${site.network_name} · ${site.front_man}`;
  const score = document.createElement("span");
  score.className = "site-score";
  score.textContent = `${site.conformance_score}/100`;
  top.append(network, score);

  const title = document.createElement("h3");
  title.className = "site-title";
  const titleLink = document.createElement("a");
  titleLink.href = site.url;
  titleLink.target = "_blank";
  titleLink.rel = "noopener noreferrer";
  titleLink.textContent = displayName(site);
  title.append(titleLink);

  const description = document.createElement("p");
  description.className = "site-desc";
  description.textContent = site.description || "Verified Open Agentic Web site.";

  const meta = document.createElement("div");
  meta.className = "site-meta";
  meta.append(
    statusBadge(site),
    makeBadge(`${formatLatency(site.latency_ms)} latency`),
    pingBadge(site),
  );
  if (site.cors_valid) meta.append(makeBadge("CORS ✓", "ok"));
  else meta.append(makeBadge("CORS missing", "warn"));
  if (site.safety_passed) meta.append(makeBadge("Safety ✓", "ok"));
  else meta.append(makeBadge("Safety review", "warn"));
  const verified = makeBadge(`Verified ${formatDate(site.last_verified)}`);
  verified.title = `Last verified ${formatRelative(site.last_verified)}`;
  meta.append(verified);

  const foot = document.createElement("div");
  foot.className = "site-foot";
  const url = document.createElement("span");
  url.className = "site-url";
  url.textContent = site.url.replace(/^https?:\/\//, "");
  url.title = site.url;
  const open = document.createElement("a");
  open.className = "site-open";
  open.href = site.url;
  open.target = "_blank";
  open.rel = "noopener noreferrer";
  open.textContent = "Open site ↗";
  foot.append(url, open);

  article.append(top, title, description, meta, foot);
  return article;
}

function renderChips(categories) {
  const container = document.querySelector("#category-chips");
  if (!container) return;
  container.replaceChildren();
  for (const category of ["All", ...categories]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `chip${category === activeCategory ? " is-active" : ""}`;
    button.textContent = category;
    button.addEventListener("click", () => {
      activeCategory = category;
      renderDirectory();
    });
    container.append(button);
  }
}

function renderDirectory() {
  const sections = document.querySelector("#directory-sections");
  const empty = document.querySelector("#directory-empty");
  if (!sections || !empty) return;
  const visible = allSites.filter(matches);
  empty.hidden = visible.length > 0;
  sections.replaceChildren();
  const crumb = document.querySelector("#breadcrumb-category");
  if (crumb) crumb.textContent = activeCategory === "All" ? "All sites" : activeCategory;

  const byCategory = new Map();
  for (const site of visible) {
    const category = site.category || "Not Yet Categorized";
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(site);
  }
  for (const [category, sites] of byCategory) {
    const section = document.createElement("section");
    section.className = "category-section";
    const head = document.createElement("div");
    head.className = "category-head";
    const heading = document.createElement("h2");
    heading.textContent = category;
    const count = document.createElement("span");
    count.textContent = `${sites.length} site${sites.length === 1 ? "" : "s"}`;
    head.append(heading, count);
    const grid = document.createElement("div");
    grid.className = "site-grid";
    for (const site of sites) grid.append(siteCard(site));
    section.append(head, grid);
    sections.append(section);
  }

  const activeChip = document.querySelector("#category-chips .chip.is-active");
  if (!activeChip) renderChips([...new Set(allSites.map((site) => site.category || "Not Yet Categorized"))].sort());
  else {
    document.querySelectorAll("#category-chips .chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.textContent === activeCategory);
    });
  }
}

function renderStats(index) {
  const sites = Array.isArray(index.sites) ? index.sites : [];
  const categories = [...new Set(sites.map((site) => site.category || "Not Yet Categorized"))];
  const latencies = sites
    .map((site) => Number(site.latency_ms))
    .filter((value) => Number.isFinite(value))
    .sort((left, right) => left - right);
  const median = latencies.length ? latencies[Math.floor(latencies.length / 2)] : null;
  const totalPings = sites.reduce((sum, site) => sum + Number(site.ping_count || 0), 0);
  const set = (selector, value) => {
    const el = document.querySelector(selector);
    if (el) el.textContent = value;
  };
  set("#stat-sites", String(sites.length));
  set("#stat-categories", String(categories.length));
  set("#stat-latency", median === null ? "—" : formatLatency(median));
  set("#stat-updated", index.updated_at ? formatDate(index.updated_at) : "—");
  set("#stat-pings", String(totalPings));
}

async function loadDirectory() {
  const sections = document.querySelector("#directory-sections");
  const empty = document.querySelector("#directory-empty");
  try {
    const response = await fetch("./index.json", { cache: "no-store", credentials: "omit" });
    if (!response.ok) throw new Error(`index.json answered ${response.status}`);
    const index = await response.json();
    allSites = Array.isArray(index.sites) ? index.sites : [];
    renderStats(index);
    const categories = [...new Set(allSites.map((site) => site.category || "Not Yet Categorized"))].sort();
    renderChips(categories);
    renderDirectory();
  } catch (error) {
    console.error("Directory index failed to load", error);
    if (sections) sections.replaceChildren();
    if (empty) {
      empty.hidden = false;
      empty.replaceChildren();
      const strong = document.createElement("strong");
      strong.textContent = "The directory index could not be loaded.";
      const span = document.createElement("span");
      span.textContent = "Check index.json and reload.";
      empty.append(strong, span);
    }
  }
}

function bindCopy() {
  const snippet = document.querySelector("#join-snippet");
  const button = document.querySelector("#copy-snippet");
  const status = document.querySelector("#copy-status");
  if (snippet) snippet.textContent = JOIN_SNIPPET;
  if (!button || !snippet) return;
  button.addEventListener("click", async () => {
    const text = snippet.textContent || JOIN_SNIPPET;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      area.remove();
    }
    if (status) status.textContent = copied ? "Join snippet copied to clipboard." : "Copy failed — select the snippet manually.";
  });
}

async function startConcierge() {
  const status = document.querySelector("#assistant-status");
  try {
    const booted = await boot("#agent-app", {
      originUrl: new URL("./", import.meta.url).href,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", import.meta.url).href,
    });
    const { engine } = booted;
    if (status) {
      status.textContent = engine.publisherFundedLLM
        ? "Connected with the hosted directory inference."
        : "Connected. Use the hosted Otari default or bring your own key under AI model settings.";
    }
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = GREETING;
  } catch (error) {
    if (status) {
      status.textContent =
        "Directory concierge could not load. You can still browse index.json and the verified sites above.";
    }
    console.error("Directory concierge startup failed", error);
  }
}

function bindHowItWorks() {
  const modal = document.querySelector("#how-modal");
  if (!modal) return;
  const openModal = () => {
    if (typeof modal.showModal === "function") modal.showModal();
    else modal.setAttribute("open", "");
  };
  const closeModal = () => {
    if (typeof modal.close === "function") modal.close();
    else modal.removeAttribute("open");
  };
  document.querySelectorAll("[data-open-how]").forEach((trigger) => {
    trigger.addEventListener("click", openModal);
  });
  document.querySelectorAll("[data-close-how]").forEach((button) => {
    button.addEventListener("click", closeModal);
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
  if (location.hash === "#how") openModal();
}

function bindSearch() {
  const input = document.querySelector("#directory-search");
  if (!input) return;
  input.addEventListener("input", () => {
    query = input.value.trim();
    renderDirectory();
  });
}

bindSearch();
bindCopy();
bindHowItWorks();
loadDirectory();
startConcierge();
