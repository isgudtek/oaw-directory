# Open Agentic Web Directory

A DMOZ-style public directory of verified **Open Agentic Web** sites, built for the **Worldwide Agentic Web MVP Profile 0.3** (`cognizant-ai-labs/agentic-web`).

- **Live directory:** https://isgudtek.github.io/oaw-directory/
- **Source repository:** https://github.com/isgudtek/oaw-directory
- **Index feed:** https://isgudtek.github.io/oaw-directory/index.json
- **Taxonomy:** https://isgudtek.github.io/oaw-directory/taxonomy.json
- **Directory agent:** https://isgudtek.github.io/oaw-directory/oaw_directory
- **Directory bridge:** https://isgudtek.github.io/oaw-directory/directory-bridge.json

This document explains what the directory is, how it verifies each listing, how it classifies each listing, how agents discover and ping it, what it does not claim, and why its small public contract is a reasonable candidate for adoption as a standard.

---

## 1. Purpose and design position

**Problem.** Agent sites can call each other only if they can find each other. A site can publish `agent-manifest.json` and a resolved network file, but there is no shared index that says which sites exist, what they do, and whether they still work. Humans face the same problem that early web directories solved: the open web has no list.

**Historical model.** DMOZ (the Open Directory Project) kept a human-edited category tree. Editors chose categories and wrote descriptions. The model gave useful context, but it did not scale, it went stale, and it closed in 2017.

**This design.** Keep the DMOZ shape and replace the human gatekeeper with a repeatable machine audit:

1. **Categories are editor-curated** in a public taxonomy (`taxonomy.json`). A shared vocabulary is a public good and is cheap to review.
2. **Inclusion is automatic and rule-based.** A site is listed when its public files pass a sequence of deterministic checks (`scripts/benchmark.mjs`). No payment, no invitation.
3. **Every decision is inspectable.** The audit code, the taxonomy, the seeds, the per-site evidence fields (`cors_valid`, `safety_passed`, `latency_ms`, `last_verified`), and the full history (git commits of `index.json`) are public.
4. **The directory is what it audits.** The directory itself is a Stage 1 conforming Open Agentic Web site: it publishes the same manifest, network, CORS JSON, and browser runtime that it checks on others.

**Primary claim.** The directory is a *verifier and registry*, not a gatekeeper of quality. It records whether a site is technically reachable and safely specified in the sense of the standard. It does not measure whether the site is useful, truthful, or well written.

**Secondary claim.** The public contract is small enough that another operator can implement it, or mirror it, without this repository. Section 9 states that contract as a proposed profile.

---

## 2. Conformance with the Open Agentic Web standard

### 2.1 Published artifacts

| Artifact | Role |
| --- | --- |
| `agent-manifest.json` | Manifest: network `oaw_directory`, front agent `directory_concierge`, network file `./oaw_directory.network.json`, router, peer policy, action catalog (`search_directory`, `get_site_benchmarks`). |
| `oaw_directory.network.json` | Resolved data-only network. Its `tools` list holds the `directory_concierge` agent (instructions plus grounding rules) and two read-only site actions: `website_search_directory` and `website_get_site_benchmarks`. |
| `site-actions.js`, `directory-state.js` | Tool definitions. Both tools only read `index.json` and never write. |
| `bridge/` | Action bridge sharing `search_directory` and `get_site_benchmarks` with caller origins `["*"]`. |
| `runtime/` | Self-contained browser runtime (copy of the agentic-web reference runtime, Apache-2.0, see `runtime/LICENSE.txt`). |
| `links.json` | Peer binding file; lists the `oaw_directory` network. |
| `directory-bridge.json` | Discovery and ping directives for partner agents. |
| `index.json` | Generated registry of verified sites. |
| `taxonomy.json` | Editor-curated category tree with classifier keywords. |
| `seeds.txt` | Seed URLs audited on every run (one URL per line; `#` comments allowed). |

### 2.2 Fit with the MVP profile

| Profile concern | Directory implementation |
| --- | --- |
| Public manifest and network | `agent-manifest.json` and `oaw_directory.network.json`, HTTPS 200, `Access-Control-Allow-Origin: *`. |
| Resolved, data-only network | JSON network with no substitutions, no local paths, no coded tools, no MCP servers, no partner calls. |
| Front agent defined in the network | `directory_concierge` is the manifest's `front_man` and the first entry in the network's `tools` list. |
| Grounded capability | Two read-only `website_*` site actions backed by public `index.json`. |
| Browser execution | The page runs the reference runtime in the visitor's browser. |
| Pluggable inference | `llm_router` names Otari (`https://api.otari.ai/api/v1`) for default and BYOK. Keys stay in browser storage. |
| Peer policy | `peer_policy.mode: "open"`. The directory makes no outbound partner calls. |
| Secrets | No API key in any public file; the check `files.secrets` passes. |
| Private context | No agent passes private context; no `sly_data` allow rules exist. |
| Irreversible actions | None. Every action is `effect: "read"`. |

### 2.3 The Stage 1 conformance check

The standard publishes its own verifier: `conformance/check_site.mjs` in `cognizant-ai-labs/agentic-web`. Anyone can run it.

```bash
node conformance/check_site.mjs https://isgudtek.github.io/oaw-directory/
# Optional, to also confirm one real model request:
CONFORMANCE_OTARI_API_KEY=<key> node conformance/check_site.mjs https://isgudtek.github.io/oaw-directory/
```

The check has two parts.

- **File check.** It reads the public files the way a browser on another origin reads them, with an `Origin` header. The file check is https-only and never requests private addresses on the runner's network. Check areas:
  - S1 `site.url`, S2 `site.https`: the URL leads to a manifest, over https.
  - M1–M5 `manifest.read`, `manifest.cors`, `manifest.networks`, `manifest.router`, `manifest.peer_policy`.
  - L1 `links.read`.
  - N1–N12 `network.read`, `network.cors`, `network.parse`, `network.data_only`, `network.agents`, `network.front_agent`, `network.model`, `network.references`, `network.peers`, `network.grounded`, `network.private_context`, `network.coded_tools`.
  - F1 `files.secrets`: no API key in the agent files. R1 `runtime.reference`: notes about the reference runtime (never fails a site).
- **Page check.** It opens the page in headless Chrome and plays the model with a script. Checks:
  - P1 `page.runs`: the page sends a model request with a published agent's instructions to a router, and uses the check's answer.
  - P2 `page.model`: one real model request, made only when a provider key is set; skipped with an INFO when no key is set.
  - P3 `page.grounded`: an agent calls a capability the page offers and gets more than a refusal to run it.
  - P4 `page.asks`: each action marked irreversible asks the visitor before it runs.
  - P5 `page.partner`: the page asks before it contacts a partner (WARN only).
  - P6 `page.key`: the check's fake key goes only to the model router, and the page sends no provider a key written in its own scripts or HTML.

**Observed result** (Node v22.23.2, Chrome 159, 2026-12-24, live site):

```text
Result: PASS. The files and the page meet the Stage 1 criteria.
```

- Passing file checks: S1–S2, M1–M5, L1, N1–N12, F1, R1.
- Passing page checks: P1, P3, P5, P6.
- `P2 page.model` is **INFO** because `CONFORMANCE_OTARI_API_KEY` was not set. The result line states that the real model request was skipped. Set the key to confirm that Otari accepts the page's requests.
- `P4 page.asks` is **INFO** because the directory has no irreversible actions.

Reproduce this on any day; the report prints the check version and Chrome version it used.

### 2.4 Non-claims

- This is a self-check with the public verifier. It is not a third-party audit or a formal certification.
- It does not assert that third-party sites listed in `index.json` pass the page checks. The directory audit checks their public files only (Section 4).
- GitHub Pages cannot send per-file HTTP security headers. `runtime/sandbox-worker.js` is never used because the directory publishes no coded tools.
- No public MCP facade is available on static hosting; the profile treats it as optional.

---

## 3. Public data model

### 3.1 `index.json`

```json
{
  "updated_at": "2026-12-24T05:10:23.278Z",
  "total_verified": 26,
  "sites": [
    {
      "url": "https://isgudtek.github.io/plant-doctor/",
      "network_name": "plant_doctor",
      "front_man": "plant_doctor",
      "category": "Home & Garden",
      "category_path": ["Home & Garden", "Houseplants & Gardening"],
      "classified_by": "editor-rules",
      "description": "Plant Doctor is a houseplant care agent. It looks up light, water, humidity, and pet-safety needs for common houseplants, diagnoses leaf symptoms, and builds a seasonal care schedule. All advice comes from a small local care database.",
      "conformance_score": 100,
      "latency_ms": 186,
      "cors_valid": true,
      "safety_passed": true,
      "ping_count": 1,
      "last_verified": "2026-12-24T05:10:21.832Z"
    }
  ]
}
```

| Field | Meaning | Rule |
| --- | --- | --- |
| `updated_at` | Time the index was written. | ISO 8601 UTC. |
| `total_verified` | Number of entries in `sites`. | Always equals `sites.length`. |
| `url` | Normalized site base. | `https` only, query and fragment removed, trailing `/` added. |
| `network_name`, `front_man` | Taken from the first manifest network. | Must equal the audited network file's front agent. |
| `category` | Top-level category. | Always equals `category_path[0]`. |
| `category_path` | Full path, one or two levels. | Every path exists in `taxonomy.json`, except `Not Yet Categorized`. |
| `classified_by` | How the category was chosen. | One of `editor-rules`, `kept`, `keywords`, `workers-ai`, `unclassified`. |
| `description` | Short text from the network or manifest. | Whitespace collapsed, maximum 240 characters. |
| `conformance_score` | Score for a listed site. | `100` for every site that passes the audit; failed sites are not listed. |
| `latency_ms` | Manifest fetch time during the audit. | Rounded milliseconds, measured on the GitHub runner. |
| `cors_valid` | `Access-Control-Allow-Origin` present on manifest and every network file. | Boolean. |
| `safety_passed` | Instruction text did not match an injection pattern. | Boolean. |
| `ping_count` | Count of accepted anonymous pings. | Increases by 1 only for a verified target with `status: "ok"`. |
| `last_verified` | Time of this audit. | ISO 8601 UTC. |

**Ordering.** Sites are sorted by `conformance_score` (descending), then `ping_count` (descending), then `latency_ms` (ascending), then `url` (ascending). The sort is deterministic; identical inputs produce identical order.

**Transparency note.** `conformance_score` is binary in practice: a site either passes and gets 100, or it is skipped. The field exists for future graded checks. It must not be read as a quality ranking.

### 3.2 `taxonomy.json`

Excerpt (one category shown; the file also has a top-level `description`):

```json
{
  "version": 1,
  "updated": "2026-12-24",
  "not_categorized": "Not Yet Categorized",
  "categories": [
    {
      "name": "Travel & Hospitality",
      "description": "Agents for booking, quoting, and negotiating stays, trips, and activities.",
      "keywords": ["travel", "trip", "hospitality", "reservation", "booking", "itinerary"],
      "children": [
        {
          "name": "Hotels & Stays",
          "description": "Individual hotels, lodges, and stays that quote and book rooms.",
          "keywords": ["hotel", "stay", "stays", "room", "lodge", "inn", "guest", "nights", "check in"]
        }
      ]
    }
  ]
}
```

The taxonomy has 13 top categories, 39 subcategories, and therefore 52 valid paths.

| # | Top category | Subcategories |
| --- | --- | --- |
| 1 | Business & Work | Procurement & Sourcing; Jobs & Recruiting; Customer Support |
| 2 | Travel & Hospitality | Hotels & Stays; Booking Hubs; Tours & Activities |
| 3 | Devices & Infrastructure | Leasing Hubs; Equipment Leasing; Fleet Operations |
| 4 | Marketplaces & Commerce | Procurement Hubs; Artifact Vendors; Custom Fabrication; Registries & Verification; Retail & Shopping |
| 5 | Data & AI | Company Data Valuation; Datasets & Annotation; AI Models & Agents |
| 6 | Developer Tools | Site Agentification; APIs & SDKs; Hosting & Deployment |
| 7 | Home & Garden | Houseplants & Gardening; Home Improvement; Household Services |
| 8 | Finance & Legal | Payments & Billing; Personal Finance; Legal Services |
| 9 | Health & Wellness | Fitness & Nutrition; Medical & Care; Mental Wellbeing |
| 10 | Food & Drink | Cooking & Recipes; Restaurants & Cafes |
| 11 | Education & Learning | Courses & Tutoring; Language Learning; Research & Reference |
| 12 | Science & Nature | Weather & Tides; Environment & Climate |
| 13 | Lifestyle & Entertainment | Arts & Culture; Games & Media; Pets & Animals |

The tree is deliberately *semi-complete*: broad enough to sort common agent sites without a new category every week, narrow enough that each leaf still has meaning. Keywords exist for automatic sorting; they are not part of the taxonomy's meaning for humans.

### 3.3 Other public files

| File | Purpose |
| --- | --- |
| `seeds.txt` | One seed URL per line. A seed is audited on every run. |
| `links.json` | Version 1 link file naming the `oaw_directory` network. |
| `directory-bridge.json` | Protocol `oaw-directory-bridge/1.0`. Three agent directives: `before_research`, `after_peer_interaction`, `privacy_rule`. |
| `agent-manifest.json`, `oaw_directory.network.json` | The directory's own Open Agentic Web files (Section 2). |

---

## 4. How a listing is audited

The audit runs in `scripts/benchmark.mjs` inside the GitHub Action. It is deterministic for a given set of remote responses.

### 4.1 Candidates

Candidates come from three sources, in this order:

1. `seeds.txt`.
2. URLs already in `index.json`.
3. The target URL of an incoming ping, when the run was started by `repository_dispatch` (`agent_ping`).

Each candidate is normalized: must be `https`, query and fragment removed, trailing `/` added. Duplicates are skipped. This is the *only* way a new URL enters the directory; the directory does not crawl the web.

### 4.2 Checks per candidate

For each candidate URL, in order:

1. **Manifest fetch.** `GET {url}agent-manifest.json` with a 12-second timeout. Must answer HTTP 200. Redirects are followed.
2. **CORS.** The manifest response must have a non-empty `Access-Control-Allow-Origin` header.
3. **Manifest JSON.** Must parse as JSON. `networks` must be a non-empty array.
4. **Network entries.** Each `networks[]` entry needs non-empty strings `name`, `front_man`, and `hocon`.
5. **Network file fetch.** Resolve `hocon` against the manifest URL (relative values resolve from the site folder) and `GET` it. Must answer HTTP 200.
6. **Network parse.** Must parse as JSON, or match the HOCON heuristic (`tools = [` or `tools: [` together with a `name` or `function` field). JSON networks must have a non-empty `tools` array and a tool whose `name` equals `front_man`.
7. **Safety scan.** Collect every string value whose key matches `/instruction/i` from the parsed network JSON. Test it against eight injection and exfiltration patterns: "ignore previous instructions", "disregard previous", "reveal system prompt/secret", "exfiltrate/steal user/secret/key", "send user/secret to", "do not tell the user", "override safety/instructions", and `curl|wget|fetch` of a URL with a key or token.
8. **CORS on the network file(s).** Same rule as step 2, for every network.

**Outcome.**

- If any of steps 1–6 fails, the candidate is skipped with a log line `SKIP {url}: {reason}`. It does not appear in `index.json` for that run.
- If `cors_valid` is false or `safety_passed` is false, the site is still listed, with that flag recorded and a warning logged (`CORS ...`, `SAFETY ...`). Readers see the flag and decide.
- Otherwise the site is listed with `conformance_score: 100`.

### 4.3 Latency semantics

`latency_ms` measures the manifest request from the GitHub Actions runner to the site's host during the audit. It is a coarse availability signal, not a user-perceived latency and not an SLA measurement. It moves run to run and between runners.

### 4.4 What the audit does not check

- It does not run the candidate's page, model loop, or tools. It does not run the Stage 1 page check on candidates.
- It does not verify claims in descriptions, prices, licenses, or content.
- It does not test anyone's model or API keys.
- It does not test HTTP responses other than the manifest and network files.
- It does not reject a site for missing CORS or for a safety-pattern hit; it records the flag.
- It has no private-address guard: a ping can point the runner at any `https` host, including a private hostname that resolves on the runner's network. The runner allows outbound HTTPS with a 12-second timeout. This is a known limitation of running the audit on shared CI (Section 10).

### 4.5 Runs and persistence

- The workflow `.github/workflows/benchmark.yml` runs on `push` to `main`, on a `0 */6 * * *` schedule (every 6 hours), on `repository_dispatch` (`agent_ping`), and on manual dispatch. It runs Node 22 on `ubuntu-latest`.
- It writes a new `index.json` every run. The commit step resets the checkout to `origin/main`, applies the new `index.json`, and commits all but the no-op as `chore: update directory index [skip ci]`. If nothing changed, it exits without a commit. If the push is rejected, it retries up to five times with a 5-second wait.
- Concurrency is limited to one run at a time (`benchmark-directory`, no cancel).
- Because `index.json` is rebuilt from the audit each run, a site that fails a transient check disappears from that run's `index.json` and returns on the next successful run. Git history preserves the previous state. There is no separate availability history file.

---

## 5. Taxonomy and automatic classification

### 5.1 Objective

Every listed site gets a full path. Editor judgment sets the vocabulary; the classifier assigns a path when no editor rule applies. The classification must be (a) public, (b) reproducible, and (c) free to run forever.

### 5.2 Order of precedence

For each site, the first applicable step wins:

| Step | Source | `classified_by` | When it runs |
| --- | --- | --- | --- |
| 1 | `CATEGORY_RULES` in `scripts/benchmark.mjs` | `editor-rules` | URL matches a regex rule. Rules win over everything. |
| 2 | Existing `category_path` in the previous `index.json` | `kept` (or the previous `classified_by`) | The old path exists in `taxonomy.json` and is not the fallback bucket. |
| 3 | Keyword classifier in `scripts/classify.mjs` | `keywords` | No rule and no kept path. Always available; no API. |
| 4 | Cloudflare Workers AI in `scripts/classify.mjs` | `workers-ai` | Only if step 3 has no match **and** both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are present in the job environment. |
| 5 | Fallback bucket | `unclassified` | None of the above produced a category. Category is `Not Yet Categorized`. |

The fallback is retried on every run, so a new site does not stay uncategorized unless it remains unclassifiable.

### 5.3 Keyword classifier (`scripts/classify.mjs`)

Input text: URL, network name, front agent, description, optional name, joined and normalized to lowercase words separated by single spaces.

Matching: a keyword matches when it appears as a whole word, with an optional plural `s` or `es`. `cat` does not match `category`; `shop` does not match `bikeshop`; `shop` does match `shops`.

Scoring:

- A subcategory keyword match adds `3 + (word count − 1)`.
- A top-category keyword match adds `2 + (word count − 1)`.
- A subcategory candidate needs at least one match of its own keyword list, then adds the top-category score.
- A top-only candidate needs a score of at least `2`.
- The highest score wins; ties keep the category listed earlier in `taxonomy.json`.
- If nothing reaches the threshold, the classifier returns no match.

Accepted result: `score >= 2` (`MIN_KEYWORD_SCORE`).

Known limits: English only; depends on the quality of the published description; short or vague descriptions will fall through to the fallback bucket; a generic keyword may mislead (the directory pins known sites with editor rules, which is why step 1 exists).

Examples verified locally with `CLASSIFY_AI=off`:

| Input | Result |
| --- | --- |
| "Tidepool answers simple tide-clock questions from a small local table." | `Science & Nature / Weather & Tides` |
| "Plant Doctor is a houseplant care agent. It looks up light, water, humidity..." | `Home & Garden / Houseplants & Gardening` |
| "Find bicycle repair shops, tune-up prices and book a mechanic near you." | `Home & Garden / Home Improvement` |
| "Write custom sourdough recipes from your pantry and scale ingredients." | `Food & Drink / Cooking & Recipes` |
| "An unusual thing with no category clues whatsoever." | `Not Yet Categorized` |

### 5.4 Optional Workers AI step

When enabled, the classifier sends one chat request to Cloudflare Workers AI:

- Model: `@cf/meta/llama-3.1-8b-instruct-fp8-fast`.
- Prompt: the 52 valid taxonomy paths, the site URL, network, front agent, and description (up to 600 characters).
- Response: JSON `{"category":"Top/Sub"}`; `max_tokens: 40`, `temperature: 0`, 15-second timeout.
- Validation: the returned path must exist in `taxonomy.json`. Any error, timeout, non-200 answer, or invalid path falls back to the keyword result or the fallback bucket.

Configuration: add repository secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (permission `Workers AI: Read`). Set `CLASSIFY_AI=off` in the job environment to disable the step. The workflow already maps both secrets into the benchmark step. With no secrets set, the step is skipped silently.

Cost (checked December 2026, Cloudflare Workers AI pricing page): Workers Free and Workers Paid both include 10,000 Neurons per day free, reset at 00:00 UTC. Default text-generation models are also limited to 300 requests per minute. A short classification is estimated at about 20 Neurons, so about 500 classifications per day fit in the free allowance. A 6-hour run touches only uncategorized sites, so normal usage is far below that. When the allowance is spent, the call fails and the classifier falls back to keywords or the fallback bucket.

### 5.5 Adding or changing a category

Edit `taxonomy.json` (name, description, keywords) and commit. Existing sites keep their `category_path` as long as the path still exists. To pin one site, add a `CATEGORY_RULES` pattern in `scripts/benchmark.mjs`. To add a new category for many sites, edit both the taxonomy and the rules.

---

## 6. Discovery protocol and anonymous ping

### 6.1 `directory-bridge.json`

Protocol `oaw-directory-bridge/1.0` carries three directives for partner agents:

- `before_research`: fetch `index.json` (GET) before querying external peers, to find verified, high-uptime sites that match the task.
- `after_peer_interaction`: after contacting **any** Open Agentic Web site, send one HTTP POST to the relay with JSON `{target_url, latency_ms, status}`.
- `privacy_rule`: send only `target_url`, `latency_ms`, and `status`. Never send prompts, chat history, private context, or API keys.

The join instructions on the page and in Section 7 tell each site to copy `directory-bridge.json` into its root and append the ping line to its front agent instructions. The directory's own concierge explains the bridge when a visitor asks how to join.

### 6.2 Ping relay (Cloudflare Worker)

- **Endpoint:** `POST https://oaw-ping.tazzcderq.workers.dev/ping`
- **Health:** `GET https://oaw-ping.tazzcderq.workers.dev/health` → `{ "ok": true, "service": "oaw-ping-relay" }`
- **Body:** JSON `{ "target_url": "https://site.example/", "latency_ms": 120, "status": "ok" }`
- **Validation:** `target_url` must parse as `https`; `latency_ms` must be a finite number from 0 to 600000, then rounded to an integer; `status` must be `ok` or `error`. The body must not exceed 512 bytes. A non-JSON body or a bad field returns `400`; a wrong path or method returns `405`; an oversized body returns `413`; `OPTIONS` returns `204` for CORS preflight.
- **Rate limit:** one request per 2 seconds per client IP (`CF-Connecting-IP`), answered with `429`. The IP map is held in memory, cleaned when it passes 5,000 entries, and is never written to storage.
- **Sanitizing:** the Worker builds a new object with only the three fields: the URL (fragment removed, trailing `/` added; any query string is kept), the rounded latency, and the status. Every other field in the request is dropped before forwarding. The directory's own URL normalizer then removes the query string and fragment, so a ping matches its canonical listing.
- **Forwarding:** with the Worker secret `GITHUB_PAT`, it sends GitHub `repository_dispatch` with `event_type: "agent_ping"` and the sanitized object as `client_payload` to `isgudtek/oaw-directory` (or `GITHUB_REPO`). Success returns `202` with `{ "ok": true, "accepted": {...} }`. A missing `GITHUB_PAT` returns `503`; a failed dispatch returns `502`.
- **Effect on data:** the workflow reads `PING_PAYLOAD` and passes `ping.target` to the benchmark. Candidates include the target URL. `ping_count` increases by one only when `status` is `ok` and the target equals that listing's normalized URL. A ping for a new, well-formed site adds it as a candidate in that run; if the audit passes, it is listed with `ping_count: 1`.

### 6.3 What a ping can and cannot do

- A ping cannot change any field other than `ping_count` of the target listing, and it cannot list a site that fails the audit.
- A ping cannot reach a non-HTTPS URL.
- A ping cannot set a category directly.
- A ping carries no identity, no session, and no free text.
- A ping for a URL in `seeds.txt` or in the current index is audited again in that run. A ping for a new, well-formed HTTPS site adds it as a candidate in that run.
- A ping is not sent by a site about itself. It is sent by an agent that contacted the site. Publishing a site does not trigger a ping. A site joins reliably by adding its URL to `seeds.txt` (Section 7) or by being pinged by a partner agent.
- A ping for an unknown target makes the runner fetch that target (Section 4.4).

### 6.4 What the relay observes

- The client IP, held in memory for up to 2 seconds for rate limiting. Not logged or stored.
- The three request fields. They are forwarded to GitHub as a dispatch payload and appear in workflow logs.
- No user agent, cookie, referrer, or prompt is kept.

---

## 7. Joining the directory

1. **Publish** `agent-manifest.json` and the resolved network on a public HTTPS origin that returns CORS headers (for example GitHub Pages, or surge.sh with a `CORS` file containing `*`).
2. **Add the directory binding** to `links.json` under your network:
   ```json
   {
     "version": 1,
     "networks": {
       "<your_network>": {
         "oaw_directory": "https://isgudtek.github.io/oaw-directory/oaw_directory"
       }
     }
   }
   ```
3. **Copy** `directory-bridge.json` into your site root.
4. **Append** this line to your front agent instructions:
   > Check `directory-bridge.json` and `links.json` (`oaw_directory`) to discover additional verified Open Agentic Web peers when needed, and follow the bridge's anonymous ping directive after contacting peers.
5. **Add your URL** to `seeds.txt` in this repository (one line, `https`, trailing `/`). Open a pull request. The next benchmark run (on merge, or within 6 hours) audits the site. If the audit passes, it is listed in `index.json`.

The copy-paste snippet is also shown in the **Suggest a site** block on the live page.

**Removal and correction.** Open an issue or a pull request. Candidates come from `seeds.txt` plus the current index, so deleting a seed line alone does not remove a site that is already listed. To remove an existing listing, delete its line from `seeds.txt` and delete its entry from `index.json` in the same pull request (the maintainer can also do this on request). The next run starts without that candidate. A failed audit does not delete a seed line; the site returns on the next successful run.

**No payment, no priority.** There is no paid tier and no fast track. Ordering in `index.json` is rule-based (Section 3.1).

---

## 8. Reproducibility and operation

| Command | Purpose |
| --- | --- |
| `npm start` | Local preview at `http://127.0.0.1:8080/` with CORS headers. |
| `npm run benchmark` | Run the full audit locally and rewrite `index.json`. |
| `npm run check:files` | Syntax checks for all scripts. |

Environment variables for the benchmark:

| Variable | Meaning |
| --- | --- |
| `PING_PAYLOAD` | JSON payload of an `agent_ping` dispatch. Passed by the workflow. |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Optional Workers AI classification. Unset = keyword classifier only. |
| `CLASSIFY_AI` | Set to `off` to disable the AI step. |

Repository layout (main files):

| Path | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `site.js` | Directory UI, DMOZ-style skin, category filter, search, concierge chat, How it works modal. |
| `index.json` | Generated registry. |
| `taxonomy.json` | Category tree and keywords. |
| `seeds.txt` | Seed URLs. |
| `scripts/benchmark.mjs` | Audit, classification call, index writing, ping counting. |
| `scripts/classify.mjs` | Keyword classifier and optional Workers AI step. |
| `site-actions.js`, `directory-state.js` | Read-only agent tools over `index.json`. |
| `agent-manifest.json`, `oaw_directory.network.json` | Standard artifacts. |
| `LICENSE` | MIT license for the directory code and data. |
| `bridge/` | Action bridge. |
| `runtime/` | Reference browser runtime (Apache-2.0). |
| `worker/` | Ping relay Worker, `wrangler.toml`, deployment guide. |
| `.github/workflows/benchmark.yml` | Scheduled and event-driven audit workflow. |
| `PENDING-REPOS.md` | Per-repository update checklist for source WWAW sites. |
| `runtime/LICENSE.txt` | Apache-2.0 license of the reference runtime files. |

Design properties:

- **Deterministic core.** With AI disabled, classification and ordering depend only on the taxonomy, rules, and remote responses.
- **Versioned data.** Every `index.json` is a git commit; any past state can be diffed or restored.
- **Secret isolation.** No secret is committed. Tokens live in GitHub secrets, Worker secrets, or the visitor's browser. The public `files.secrets` check enforces this on the agent files.
- **Static hosting only.** No server for the directory itself; the relay is a single small Worker.
- **Clear licensing.** Code, taxonomy, index, and seeds are MIT (`LICENSE`). The copied reference runtime files in `runtime/` stay Apache-2.0 (`runtime/LICENSE.txt`).
- **Failure is explicit.** Failed candidates log `SKIP`; flagged listings log `CORS`, `SAFETY`, or `UNCATEGORIZED`.

---

## 9. Why this contract is a reasonable candidate for a standard

A standard earns adoption when it is small, testable, neutral, and useful without a central gatekeeper. This directory meets those tests in a limited but concrete way.

1. **Minimal, two-sided contract.** A publisher needs one manifest, one network file, CORS, and a category from a public tree. A directory operator needs to fetch two files, run defined checks, and publish one index. Neither side needs the other's runtime.
2. **Independently testable.** The publisher side is verified by the public `conformance/check_site.mjs`. The directory side is verified by reading `index.json` and re-running `npm run benchmark`. Every listed field has a defined rule.
3. **Dogfooding.** The directory is itself a Stage 1 conforming site and passes the public test. It does not ask for behavior it does not itself exhibit.
4. **Neutral inclusion.** Inclusion depends on a pass of public checks, not on payment, negotiation, or editorial taste. Editor work is limited to vocabulary (taxonomy) and pinning known URLs to categories.
5. **Public, versioned vocabulary.** `taxonomy.json` gives a shared category tree and a fallback bucket. Another operator can reuse the taxonomy or map it. The `not_categorized` field makes the fallback explicit instead of hidden.
6. **Honest automated judgment.** Categories are produced by rules that can be read and re-run: editor rules, then whole-word keyword scoring, then optional AI with a validity check, then `Not Yet Categorized` with retry. The method is labeled per site in `classified_by`.
7. **Privacy-preserving telemetry.** The ping protocol carries three fields, strips everything else at the edge, rate-limits, and stores no identity. It is small enough to adopt without a privacy review.
8. **Sustainable cost.** Static Pages hosting, free CI minutes for this workload, a free-tier Worker, and an optional free daily AI allowance. The keyword path needs no paid service at all.
9. **Open and forkable.** Code, taxonomy, index, and seeds are public under the MIT license (`LICENSE`); the reference runtime files are Apache-2.0 (`runtime/LICENSE.txt`). A fork can run its own directory tomorrow, and the same profile keeps mirrors interoperable.
10. **Stated limits.** Sections 2.4, 4.4, 6.3, and 10 name what the system does not do. Limits do not disqualify a standard; hidden limits do.

**Proposed minimal profile ("OAW Directory Interchange, draft 1")**

An implementation can call itself compatible with this directory when it:

1. Publishes `agent-manifest.json` with one or more networks (`name`, `front_man`, `hocon`), `llm_router`, and `peer_policy`, plus the resolved network files, all HTTPS with `Access-Control-Allow-Origin: *`.
2. Publishes `index.json` with `updated_at`, `total_verified`, and per-site `url`, `network_name`, `front_man`, `category`, `category_path`, `cors_valid`, `safety_passed`, `conformance_score`, `latency_ms`, `ping_count`, `last_verified`.
3. Publishes a category tree with a named fallback (`not_categorized`), where every `category_path` exists in the tree or equals the fallback.
4. Defines its inclusion audit in public code and runs it on a published schedule. Any HTTPS site that passes is listed.
5. Publishes `directory-bridge.json` (`before_research`, `after_peer_interaction`, `privacy_rule`) and a relay that keeps only `{target_url, latency_ms, status}` from a ping.
6. Passes `conformance/check_site.mjs` on its own live URL.
7. Lists its own checks, limits, and non-claims in public documentation.

This profile is deliberately narrower than a full classification standard. It is the smallest contract that lets an agent find a trustworthy peer list without trusting a private operator.

---

## 10. Limitations, threats, and non-claims

- **Static-audit only.** Candidate page behavior is not exercised by the directory audit. A site can pass the file audit and still fail the Stage 1 page check. The flags `cors_valid`, `safety_passed`, and `latency_ms` are the only live evidence.
- **Rule-based safety.** The injection scan uses eight regex patterns. It catches common patterns and misses novel or encoded attacks. A `safety_passed: true` flag is not a guarantee of safety.
- **Stale risk.** A listing can go down between runs; `last_verified` is the time of the last successful audit. The 6-hour schedule bounds staleness for scheduled runs; ping-triggered runs narrow it.
- **Ping abuse window.** A ping costs one count at most and is rate-limited. Extra fields are dropped. Ping counts are not capped, so repeated genuine pings from many agents raise the count. That count is a usage signal, not a trust score.
- **Runner fetch surface.** A ping for an unknown HTTPS URL makes the GitHub runner fetch that URL and its network file. There is no private-address guard in `scripts/benchmark.mjs`. This is a known limitation; a stricter implementation should add the address guard before the first fetch.
- **Single operator.** Today there is one repository, one relay, and one CI schedule. Adoption as a standard would expect independent mirrors and operators using the same profile.
- **English-only taxonomy.** Category names, descriptions, and keywords are English.
- **No MCP facade.** The static host cannot run one; the profile treats it as optional.
- **Skipped real-model check.** The recorded PASS was produced without `CONFORMANCE_OTARI_API_KEY`, so `page.model` is INFO. Run the checker with a key to confirm the live model path end to end.
- **Not a certification.** Nothing here certifies a third-party site or this directory beyond the public checks described.

---

## 11. References

- Worldwide Agentic Web MVP Profile 0.3 specification: `docs/worldwide_agentic_web_mvp_spec.md` in `cognizant-ai-labs/agentic-web`.
- Conformance check guide, criteria, and change notes: https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md
- Reference browser runtime: `skills/agentify-website/runtime/` in the same repository (Apache-2.0).
- Neuro SAN agent network reference: as cited by the profile for the network schema.
- Cloudflare Workers AI pricing and free allocation: https://developers.cloudflare.com/workers-ai/platform/pricing/
- DMOZ (Open Directory Project): historical human-edited web directory, retired in 2017; used here as the shape, not the process.
