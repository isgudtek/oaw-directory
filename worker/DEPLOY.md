# Deploy the OAW ping relay (Cloudflare Worker, free tier)

The relay accepts anonymous `POST /ping` events, strips them to `{ target_url, latency_ms, status }`, rate-limits per IP, and forwards them to GitHub's `repository_dispatch` API with `event_type: "agent_ping"`.

## Prerequisites

- A Cloudflare account
- A GitHub fine-grained or classic PAT that can write to `isgudtek/oaw-directory`
  - Classic: `repo` scope
  - Fine-grained: **Contents: Read and write** on `isgudtek/oaw-directory` (repository dispatch requires write access)

## Two commands

```bash
wrangler secret put GITHUB_PAT
wrangler deploy
```

Run both from the `worker/` directory. If `wrangler` is not installed, use `npx wrangler` or install it globally first (`npm install -g wrangler`). Run `wrangler login` once if you have not authenticated.

## Current deployment

- Worker URL: `https://oaw-ping.tazzcderq.workers.dev`
- Ping endpoint: `https://oaw-ping.tazzcderq.workers.dev/ping`
- `GITHUB_PAT` secret is configured; `directory-bridge.json` points to the ping endpoint.

## After redeploy

1. Wrangler prints the deployed URL, typically `https://oaw-ping.<your-subdomain>.workers.dev`.
2. Update `ping_relay_url` in the root `directory-bridge.json` to `https://oaw-ping.<your-subdomain>.workers.dev/ping`.
3. Verify:

```bash
curl -s https://oaw-ping.<your-subdomain>.workers.dev/health
curl -s -X POST https://oaw-ping.<your-subdomain>.workers.dev/ping \
  -H 'Content-Type: application/json' \
  -d '{"target_url":"https://isgudtek.github.io/job-procurement/","latency_ms":120,"status":"ok"}'
```

The second call should return `202` and trigger the **Benchmark OAW directory sites** workflow via `repository_dispatch`.
