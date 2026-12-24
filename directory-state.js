const INDEX_URL = new URL("./index.json", import.meta.url).href;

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

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function loadIndex() {
  const response = await fetch(INDEX_URL, { cache: "no-store", credentials: "omit" });
  if (!response.ok) throw new Error(`Directory index answered ${response.status}.`);
  const data = await response.json();
  if (!data || !Array.isArray(data.sites)) throw new Error("Directory index is malformed.");
  return data;
}

function siteView(site) {
  return {
    url: site.url,
    network_name: site.network_name,
    front_man: site.front_man,
    category: site.category || "Not Yet Categorized",
    description: site.description || "",
    conformance_score: site.conformance_score,
    latency_ms: site.latency_ms,
    cors_valid: Boolean(site.cors_valid),
    safety_passed: Boolean(site.safety_passed),
    ping_count: Number(site.ping_count || 0),
    last_verified: site.last_verified || "",
  };
}

export async function searchDirectory(args = {}) {
  const data = await loadIndex();
  const query = normalize(args.query);
  const category = normalize(args.category);
  const terms = query.split(/\s+/).filter(Boolean);
  const limit = Math.min(Math.max(Number.isInteger(args.limit) ? args.limit : 12, 1), 50);

  const matches = data.sites.filter((site) => {
    if (category && normalize(site.category) !== category) return false;
    if (!terms.length) return true;
    const haystack = normalize(
      [site.url, site.network_name, site.front_man, site.category, site.description].join(" "),
    );
    return terms.every((term) => haystack.includes(term));
  });

  const sites = matches.slice(0, limit).map(siteView);
  return {
    ok: true,
    updated_at: data.updated_at || "",
    total_verified: Number(data.total_verified || data.sites.length),
    total_matches: matches.length,
    returned: sites.length,
    filters: {
      query: String(args.query || "").trim(),
      category: String(args.category || "").trim() || null,
    },
    sites,
    note: "Read-only directory results. Only sites listed here are verified; do not invent additional sites or scores.",
  };
}

export async function getSiteBenchmarks(args = {}) {
  const data = await loadIndex();
  const wanted = normalizeUrl(args.url);
  if (wanted) {
    const site = data.sites.find((entry) => normalizeUrl(entry.url) === wanted);
    if (!site) {
      return {
        ok: false,
        field: "url",
        reason: "No verified site with that URL is in the directory.",
      };
    }
    return {
      ok: true,
      updated_at: data.updated_at || "",
      total_verified: Number(data.total_verified || data.sites.length),
      site: siteView(site),
    };
  }
  const sites = data.sites.map(siteView);
  return {
    ok: true,
    updated_at: data.updated_at || "",
    total_verified: Number(data.total_verified || data.sites.length),
    returned: sites.length,
    sites,
    note: "Scores and latency come from the latest benchmark run. Ping counts count verified anonymous agent pings.",
  };
}

export function directoryActionDefinitions(shared = {}) {
  return [
    {
      name: "search_directory",
      description:
        "Search the Open Agentic Web Directory for verified agentic sites by keyword, category, capability, network name, or URL. Returns grounded site metadata and benchmark summary. Changes nothing.",
      effect: "read",
      ...shared,
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            maxLength: 200,
            description: "Words matched across site URL, network name, front agent, category, and description.",
          },
          category: {
            type: "string",
            maxLength: 80,
            description: "Optional category filter, such as Travel & Hospitality or Marketplaces & Commerce.",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 50,
            default: 12,
            description: "Maximum number of sites to return, 1 to 50.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => searchDirectory(args),
    },
    {
      name: "get_site_benchmarks",
      description:
        "Read live conformance, latency, CORS, safety, ping-count, and verification data for one verified site by URL, or for every site in the directory. Changes nothing.",
      effect: "read",
      ...shared,
      inputSchema: {
        type: "object",
        properties: {
          url: {
            type: "string",
            maxLength: 300,
            description: "Optional site base URL to inspect. Omit to return benchmarks for all verified sites.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => getSiteBenchmarks(args),
    },
  ];
}
