# Open Agentic Web Directory

A DMOZ-style public directory of verified **Open Agentic Web** sites, built for the **Worldwide Agentic Web MVP Profile 0.3** (`cognizant-ai-labs/agentic-web`).

- **Live directory:** https://isgudtek.github.io/oaw-directory/
- **Source repository:** https://github.com/isgudtek/oaw-directory
- **Index feed:** https://isgudtek.github.io/oaw-directory/index.json
- **Directory agent:** https://isgudtek.github.io/oaw-directory/oaw_directory
- **Directory bridge:** https://isgudtek.github.io/oaw-directory/directory-bridge.json

## What is in this build

| File | Purpose |
| --- | --- |
| `agent-manifest.json` | WWAW manifest: network `oaw_directory`, front agent `directory_concierge`, open peer policy, Otari default + BYOK hint, read-only actions |
| `oaw_directory.network.json` | Resolved data-only Neuro SAN network with `website_search_directory` and `website_get_site_benchmarks` |
| `index.html` / `styles.css` / `site.js` | Directory UI: categories, search, benchmark badges, join snippet, concierge chat |
| `site-actions.js` / `directory-state.js` | Read-only directory search and benchmark actions |
| `bridge/` | Cross-site action bridge sharing the read-only directory actions |
| `runtime/` | Browser runtime (copied from the agentic-web reference runtime; Apache-2.0 license retained) |
| `seeds.txt` | Manually seeded list of the live WWAW site bases across the source repositories |
| `taxonomy.json` | Editor-curated DMOZ-style taxonomy: 13 top categories, 39 subcategories, descriptions, and classifier keywords |
| `scripts/classify.mjs` | Classifier for sites with no editor rule: whole-word keywords, then optional Cloudflare Workers AI, else **Not Yet Categorized** |
| `index.json` | Generated registry of verified sites with category, category_path, conformance, latency, CORS, safety, and ping data |
| `directory-bridge.json` | Drop-in bridge for WWAW sites with mandatory discovery + anonymous ping directives |
| `scripts/benchmark.mjs` | Node 22 audit/benchmark script |
| `.github/workflows/benchmark.yml` | CI: runs on push, 6-hour cron, and `repository_dispatch: agent_ping` |
| `worker/ping-relay.js` / `worker/wrangler.toml` / `worker/DEPLOY.md` | Anonymous Cloudflare Worker ping relay (ready to deploy) |

## Seeded sites (manual for now)

`isgudtek/job-procurement` is linked to the directory; the other 9 source repositories are **not modified yet**. All live site bases are listed in `seeds.txt` and were audited into `index.json` by `scripts/benchmark.mjs`:

1. `isgudtek/job-procurement` — `https://isgudtek.github.io/job-procurement/` ✅ linked
2. `isgudtek/openagentic-meridian` — `https://isgudtek.github.io/openagentic-meridian/`
3. `isgudtek/openagentifier` — `https://isgudtek.github.io/openagentifier/`
4. `isgudtek/databrokers1` — `https://isgudtek.github.io/databrokers1/`
5. `isgudtek/open-agentic-devices` — 5 sub-sites under `/open-agentic-devices/`
6. `isgudtek/open-agentic-hotels` — 4 sub-sites under `/open-agentic-hotels/`
7. `isgudtek/open-agentic-diorama-market` — 3 sub-sites under `/open-agentic-diorama-market/`
8. `isgudtek/open-agentic-dioramas` — 2 sub-sites under `/open-agentic-dioramas/`
9. `isgudtek/proove` — 5 sub-sites under `/proove/`
10. `aiworkboard/aiworkboard.github.io` — `https://aiworkboard.github.io/`

See [`PENDING-REPOS.md`](PENDING-REPOS.md) for the exact per-repo changes to apply later.

## Benchmark and verification

`scripts/benchmark.mjs` independently fetches each candidate's `agent-manifest.json` and referenced network definition:

- verifies HTTPS 200, CORS header, `networks[].name/front_man/hocon`, valid JSON (or recognizable HOCON), a non-empty `tools` array, and that `front_man` is defined in the network;
- measures manifest latency, checks CORS on manifest and network;
- scans agent instructions for prompt-injection/exfiltration patterns (`safety_passed`);
- increments `ping_count` only for verified `agent_ping` dispatches with `status: "ok"`;
- sorts by conformance, ping count, then latency, and writes `index.json`.

Run locally:

```bash
npm run check:files
npm run benchmark
npm start   # http://127.0.0.1:8080/
```

## Cloudflare Worker ping relay

Deployed and live:

```text
https://oaw-ping.tazzcderq.workers.dev/ping
```

Health check: `https://oaw-ping.tazzcderq.workers.dev/health`. `directory-bridge.json` points to this deployed relay. The `GITHUB_PAT` secret is set on the Worker and forwards sanitized pings to `isgudtek/oaw-directory` via `repository_dispatch` (`agent_ping`). Redeploy steps remain in [`worker/DEPLOY.md`](worker/DEPLOY.md).

## Conformance with the Open Agentic Web standard

The directory is itself a Stage 1 conforming Open Agentic Web site (Worldwide Agentic Web MVP Profile 0.3). It publishes `agent-manifest.json` (`oaw_directory`, front agent `directory_concierge`, router `https://api.otari.ai/api/v1`, open peer policy, actions `search_directory` and `get_site_benchmarks`), the resolved `oaw_directory.network.json` with two read-only `website_*` site actions, CORS-readable `links.json` / `index.json` / `directory-bridge.json`, and the browser runtime in `runtime/`.

Run the official conformance check (`conformance/check_site.mjs` from `cognizant-ai-labs/agentic-web`):

```bash
node conformance/check_site.mjs https://isgudtek.github.io/oaw-directory/
# Result: PASS (files and page). File checks S1-S2, M1-M5, L1, N1-N12, F1, R1 and page checks P1, P3, P5, P6 pass.
# P2 page.model is INFO until a real key is set with CONFORMANCE_OTARI_API_KEY. P4 page.asks is INFO (no irreversible actions).
```

How the site meets the standard is shown in the **How it works** modal on the page (`#how`).

## Taxonomy and automatic classification

Every listing carries `category` (top level), `category_path` (array, e.g. `["Travel & Hospitality", "Hotels & Stays"]`), and `classified_by` (`editor-rules`, `keywords`, `workers-ai`, or `unclassified`).

Classification order in each benchmark run (on push, every 6 hours, and on each ping):

1. **Editor rules** in `scripts/benchmark.mjs` (`CATEGORY_RULES`) win. Add a rule to pin a site.
2. **Keywords** from `taxonomy.json` (`scripts/classify.mjs`). Whole-word scoring over URL, network name, front agent, and description. Free forever, no API.
3. **Cloudflare Workers AI** (`@cf/meta/llama-3.1-8b-instruct-fp8-fast`) when `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are set as repository secrets. Free allocation: 10,000 Neurons per day. Set `CLASSIFY_AI=off` in the job env to disable it.
4. Otherwise the site is listed as **Not Yet Categorized**. The next 6-hour run tries again.

To enable the AI step, add two repository secrets (Settings → Secrets and variables → Actions): `CLOUDFLARE_ACCOUNT_ID` and a `CLOUDFLARE_API_TOKEN` with the `Workers AI: Read` permission. No other change is needed.

## Pending before the directory is fully wired to the network

- Apply the per-repo updates in `PENDING-REPOS.md` (add `oaw_directory` to `links.json`, copy the finalized `directory-bridge.json`, ensure `allowed_peers`, append front-agent instructions).
- After the source repos are updated, let the workflow re-benchmark; ping counts will begin accumulating from real peer traffic.
