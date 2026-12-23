# Pending updates on source WWAW repositories

**Status: 1 of 10 applied.** `isgudtek/job-procurement` is linked to the directory and verified. The remaining 9 repositories are still pending; their sites are listed manually in `seeds.txt` and `index.json` for now.

Directory values to apply to every site:

- `oaw_directory` binding URL: `https://isgudtek.github.io/oaw-directory/oaw_directory`
- `directory-bridge.json`: `https://isgudtek.github.io/oaw-directory/directory-bridge.json`
- Required front-agent instruction line:
  > Check `directory-bridge.json` and `links.json` (`oaw_directory`) to discover additional verified Open Agentic Web peers when needed, and follow the bridge's anonymous ping directive after contacting peers.

For each site: add the binding under its network in `links.json`, copy `directory-bridge.json` into the site base (and repo root), ensure `https://isgudtek.github.io` is allowed when `peer_policy` is `closed`, and append the instruction line to the front agent in the resolved `.network.json` (update both source and `docs/` copies where present).

## 1. `isgudtek/openagentic-meridian`

- Live: `https://isgudtek.github.io/openagentic-meridian/`
- Network: `meridian_stay` · front agent: `concierge`
- Files: create `links.json`, add `directory-bridge.json`, `meridian_stay.network.json` (front agent `concierge`). Peer policy is already `open`.

## 2. `isgudtek/openagentifier`

- Live: `https://isgudtek.github.io/openagentifier/`
- Network: `openagentifier` · front agent: `site_concierge`
- Files: `links.json` (exists), `docs/links.json`, `directory-bridge.json`, `openagentifier.network.json`, `docs/openagentifier.network.json` (and `docs/agent-manifest.json` if docs is a served mirror). Peer policy is already `open`.

## 3. `isgudtek/databrokers1`

- Live: `https://isgudtek.github.io/databrokers1/`
- Network: `databrokers1_valuation` · front agent: `valuation_advisor`
- Files: create `links.json`, add `directory-bridge.json`, `databrokers1.network.json` (front agent `valuation_advisor`). Peer policy is already `open`.

## 4. `isgudtek/open-agentic-devices` (5 sub-sites; `docs/` is served)

- `https://isgudtek.github.io/open-agentic-devices/device-hub/` — `lease_directory` / `intake_agent`
- `https://isgudtek.github.io/open-agentic-devices/floorbot/` — `floorbot_lease` / `steward`
- `https://isgudtek.github.io/open-agentic-devices/gate-lock/` — `gate_lease` / `steward`
- `https://isgudtek.github.io/open-agentic-devices/lab-oven/` — `oven_lease` / `steward`
- `https://isgudtek.github.io/open-agentic-devices/northwing-ops/` — `northwing_fleet` / `dispatcher`
- For each sub-site: add `links.json` + `directory-bridge.json` in both source folder and `docs/<subsite>/`; update `<network>.network.json` front agent instructions in both copies. Also add root `directory-bridge.json`. Peer policies already `open`.

## 5. `isgudtek/open-agentic-hotels` (4 sub-sites; `docs/` is served)

- `.../booking-hub/` — `booking_directory` / `intake_agent`
- `.../hotel-aurora/` — `aurora_stay` / `concierge`
- `.../hotel-sample/` — `seaside_stay` / `concierge`
- `.../hotel-transit/` — `transit_stay` / `concierge`
- Same per-subsite updates (source + `docs/`), plus root `directory-bridge.json`. Peer policies already `open`.

## 6. `isgudtek/open-agentic-diorama-market` (3 sub-sites; `docs/` is served)

- `.../buyer-hub/` — `procurement_hub` / `intake_agent`
- `.../diorama-studio/` — `diorama_studio` / `diorama_designer`
- `.../frostbite-studio/` — `frostbite_studio` / `diorama_designer`
- Same per-subsite updates (source + `docs/`), plus root `directory-bridge.json`. Peer policies already `open`.

## 7. `isgudtek/open-agentic-dioramas` (2 sub-sites; `docs/` is served)

- `.../buyer-hub/` — `procurement_hub` / `intake_agent`
- `.../diorama-studio/` — `diorama_studio` / `diorama_designer`
- Same per-subsite updates (source + `docs/`), plus root `directory-bridge.json`. Peer policies already `open`.

## 8. `isgudtek/proove` (5 sub-sites; `docs/` is served)

- `.../hub/` — `proove_hub` / `intake_agent`
- `.../registry/` — `proove_registry` / `registry_clerk`
- `.../vendor-atelier/` — `atelier_vendor` / `curator_agent`
- `.../vendor-northlight/` — `northlight_vendor` / `curator_agent`
- `.../vendor-shady/` — `shady_vendor` / `curator_agent`
- Same per-subsite updates (source + `docs/`), plus root `directory-bridge.json`. Peer policies already `open`.

## 9. `aiworkboard/aiworkboard.github.io` (write with `aiworkboard` token)

- Live: `https://aiworkboard.github.io/`
- Network: `aiworkboard` · front agent: `bob`
- Files: `public/links.json` (add binding), `public/directory-bridge.json`, `public/aiworkboard.network.json` (front agent `bob` instructions), `public/agent-manifest.json` (currently `closed`, `allowed_peers: []` — add `https://isgudtek.github.io`).
- Source repo `public/` is the served root; no `docs/` copy.

## Applied

### ✅ `isgudtek/job-procurement` (write with `isgudtek` token)

- Live: `https://isgudtek.github.io/job-procurement/`
- Network: `procurement` · front agent: `procurement_agent`
- Commit `7d4cae0`: added `oaw_directory` to `links.json`, added `directory-bridge.json`, added `https://isgudtek.github.io` to `allowed_peers`, appended the bridge/ping instruction to `procurement_agent` instructions.
- Verified live: `links.json`, `directory-bridge.json`, `agent-manifest.json`, and `procurement.network.json` served from `https://isgudtek.github.io/job-procurement/`.

## Worker reminder

- The ping relay is deployed at `https://oaw-ping.tazzcderq.workers.dev/ping` with `GITHUB_PAT` configured, and `directory-bridge.json` already points to it.
- Copy the finalized `directory-bridge.json` into the source repos when applying the updates above.
