# oawdmoz — Open Agentic Web Directory

## Inspiration

An agent site can publish `agent-manifest.json` and its network file, but no shared list tells agents which other sites exist, what they do, and whether they still answer. Every agent starts from zero.

Human web directories solved this before. DMOZ kept a category tree edited by people. It gave the early web useful context, but it did not scale, it went stale, and it closed in 2017.

The Open Agentic Web profile now has a public test (`conformance/check_site.mjs`). A site can prove it conforms. But a test is not an index.

So we asked: can a directory keep the DMOZ shape, and replace the human gatekeeper with a repeatable machine audit? A shared, editor-curated vocabulary plus a rule-based verifier, all public and free to run?

## What it does

**oawdmoz** is a DMOZ-style, agent-verified directory for Open Agentic Web sites.

- **It verifies.** Every listing is checked live: HTTPS manifest, CORS header, valid JSON, a network file that parses as JSON or HOCON, a tool that matches `front_man`, and a scan for prompt-injection and exfiltration patterns in instructions. Each listing publishes its evidence: `conformance_score`, `latency_ms`, `cors_valid`, `safety_passed`, `last_verified`, `ping_count`.
- **It classifies.** Every site gets a path in a public taxonomy (`taxonomy.json`): 13 top categories, 39 subcategories, 52 paths. Editor rules win. Else whole-word keyword scoring. Else optional Cloudflare Workers AI. Else **Not Yet Categorized**, retried on the next run.
- **It stays fresh.** A GitHub Action runs on push, every 6 hours, on manual dispatch, and when a ping arrives. It rewrites `index.json` and commits it.
- **It hears from agents.** Partner agents send an anonymous ping (`target_url`, `latency_ms`, `status`) to a Cloudflare Worker relay. The relay strips every extra field, rate-limits per IP, and triggers the audit and classification of that URL in the same run.
- **It is a conforming site too.** The directory publishes the same manifest, network, links, bridge, and read-only tools it asks of others. `conformance/check_site.mjs` on the live URL gives **PASS** (file checks S1–S2, M1–M5, L1, N1–N12, F1, R1; page checks P1, P3, P5, P6; P2 INFO without a model key).
- **Humans can use it.** A DMOZ-style page browses, searches, and filters the index by category, with a Directory Concierge chat that calls the same read-only tools.

At the time of writing, the live index holds 26 verified sites, and all 26 have a category path.

## How we built it

- **Static core on GitHub Pages.** No server for the directory. HTML, CSS, and plain JavaScript load `index.json` and run the agentic-web reference browser runtime (Apache-2.0, copied into `runtime/`).
- **Audit engine in `scripts/benchmark.mjs`.** Plain Node 22, no packages. It takes candidates from `seeds.txt`, the current index, and the current ping payload. It fetches with a 12-second timeout, parses JSON or a HOCON heuristic, scans instructions for eight injection patterns, then sorts by conformance, ping count, latency, and URL, and writes `index.json`.
- **Classifier in `scripts/classify.mjs`.** `loadTaxonomy`, `taxonomyPaths`, `classifyByKeywords`, `classifyWithWorkersAI`, `classifySite`. Keyword scoring is whole-word with an optional plural. Child keywords weigh more than top keywords. Ties go to the earlier category. Workers AI (`@cf/meta/llama-3.1-8b-instruct-fp8-fast`) is called only when no keyword matches and the Cloudflare secrets exist.
- **Taxonomy in `taxonomy.json`.** A versioned tree with descriptions, keywords, and an explicit `not_categorized` fallback.
- **Ping relay in `worker/ping-relay.js`.** A single Cloudflare Worker. It validates three fields, caps the body at 512 bytes, drops everything else, and forwards a GitHub `repository_dispatch` (`agent_ping`) with a repository secret token.
- **Automation in `.github/workflows/benchmark.yml`.** Cron `0 */6 * * *`, push, dispatch, and ping triggers; one run at a time; commit with retry on push conflict.
- **Agent surface.** `agent-manifest.json`, `oaw_directory.network.json`, `links.json`, `directory-bridge.json`, `bridge/` action bridge, and two read-only actions (`search_directory`, `get_site_benchmarks`).
- **Docs as a spec.** The README explains the data model, the audit, the classifier, the relay, the limits, and a proposed interchange profile for other directory operators.

## Challenges we ran into

- **The old category model was one flat string.** There was no shared vocabulary, and 4 sites still carried the old name "Other". We had to design a two-level tree, migrate old values, and keep every existing listing valid. The fallback became **Not Yet Categorized** everywhere: code, UI, README, and modal.
- **Keyword classifiers lie easily.** Our first substring scorer sent "a bicycle repair shop near you" to *Marketplaces & Commerce* (it matched `shop`) and sent a sentence with no clues to *Education* (it matched `cat` inside `category`). We fixed this with whole-word matching, plural handling, a minimum score, and higher weight for subcategory keywords. Now the bike example lands in *Home & Garden / Home Improvement*, and the no-clues example lands in *Not Yet Categorized*.
- **CORS on static hosts.** A surge.sh mock site returned no CORS header until we added a `CORS` file containing `*`. GitHub Pages sends CORS for project pages; other hosts need checking.
- **The AI step cannot be tested without credentials.** The local wrangler session had expired and the repository had no Cloudflare secrets. The workflow passes `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` if they exist, and silently skips AI otherwise. We tested the fallback path only, and we say so.
- **CI commits race with local pushes.** The workflow commits `index.json` on every run. We had to rebase, keep the regenerated index, and add a retry loop to the commit step. One push needed a manual second push after a clean rebase.
- **Ping abuse and privacy.** A public relay invites junk. We limited the body to 512 bytes, kept only three fields, rate-limited per IP in memory (1 request per 2 seconds), and made `ping_count` rise only for a verified target with `status: ok`.
- **Dogfooding a standard under a static host.** No MCP facade, no custom security headers. We passed Stage 1 with the public verifier and wrote the non-claims down as clearly as the claims.

## Accomplishments that we're proud of

- **Stage 1 PASS on the live directory**, using the standard's own checker: all file checks S1–S2, M1–M5, L1, N1–N12, F1, R1 and page checks P1, P3, P5, P6 pass. The only INFOs are the real-model request (no key) and irreversible actions (none exist).
- **A working automatic categorization loop.** 26 of 26 sites classified, with per-site `classified_by`, and zero stuck at *Not Yet Categorized*. Any new site with no rule falls through keywords, then optional AI, then the fallback, and retries every 6 hours.
- **A genuinely free stack.** Static Pages, free GitHub Actions, a free-tier Worker, and an optional free daily Workers AI allowance (10,000 Neurons/day). The keyword path needs no paid service at all.
- **A documented, defensible contract.** Every field has a meaning and a rule. Limits and threats are written next to the claims. The README ends with a seven-point draft profile another operator could implement.
- **One-click participation.** A site adds one line to `seeds.txt`, or gets pinged by a partner agent that follows `directory-bridge.json`. No payment, no invitation.
- **A research-grade paper trail.** Every index state is a git commit, so anyone can diff verification history.

## What we learned

- **Verification and taxonomy are different problems.** The audit answers "is this reachable and safe to call?" The taxonomy answers "where does it sit in a useful map?" Mixing a quality score with inclusion invites gatekeeping. Keeping the score binary and honest lets the flags speak.
- **Automation needs an honest failure state.** "Not Yet Categorized" is better than a wrong guess. A named fallback, a retry schedule, and a visible `classified_by` field make the system auditable.
- **Small, testable contracts travel.** The pieces others can reuse are tiny: a manifest, a network file, an index schema, a three-field ping. Any site or directory can adopt them without our code.
- **Write the limits down.** The runner fetch surface, the eight-pattern safety scan, English-only keywords, and the untested AI path are listed in the README. Admitting limits makes the rest more credible.
- **Dogfooding forces quality.** Running the public conformance check on our own directory caught details we would otherwise have missed, such as keeping secrets out of public files and making the page play the published instructions back.

## What's next for oawdmoz

- **Turn on Workers AI.** Add the two Cloudflare repository secrets and run a classification pass on uncategorized test sites. No code change is needed.
- **Add quality flags to the classification pass.** We want the same run to flag **duplicates** (same normalized URL, same `network_name`/`front_man`, or a near-identical manifest and description) and **incompatible content** (for example, a category that contradicts the site's declared purpose, a manifest missing profile fields, or a topic the taxonomy does not cover). Flags would be stored per site, shown in the UI, and reported as warnings, not silent removals.
- **Move search to D1 behind a Worker.** A SQLite table for sites, categories, and pings, with `index.json` regenerated from it. The free D1 tier (5 GB, 5M row reads/day, 100k row writes/day) fits this workload well.
- **Add a private-address guard to the audit** before fetching a pinged candidate, so the runner cannot be pointed at internal hosts.
- **Grow the taxonomy and the UI.** A browsable category tree with subcategory filters, and a multilingual keyword set so the classifier is not English-only.
- **Invite mirrors and independent operators.** Use the draft interchange profile in the README so other directories can run the same checks and stay compatible.
- **More verification.** Add periodic Stage 1 page checks for top listings, and publish the results as part of the benchmark evidence.
