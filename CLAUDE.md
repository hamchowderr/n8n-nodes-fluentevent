@AGENTS.md

# n8n-nodes-fluentevent — project rules

## What this is

- n8n community node for FluentEvent, the WordPress events plugin by WPManageNinja (calendars, events, RSVP and registration, guest lists). Package `n8n-nodes-fluentevent`, repo `otaku-solutions/n8n-nodes-fluentevent`, MIT.
- Target: verified community node, installable on n8n Cloud.
- Coverage rule (Chowderr, 2026-12-06): the node covers every FluentEvent REST route an API client can call, not a curated subset. `test/operations.test.ts` checks every operation against `docs/research/fluentevent-routes.json`.
- Shape: one action node (`nodes/Fluentevent`, declarative with programmatic hooks), one polling trigger node (`nodes/FluenteventTrigger`; FluentEvent has no outgoing webhooks), one credential (`credentials/FluenteventApi.credentials.ts`).
- Built from the same template as `otaku-solutions/n8n-nodes-fluentcrm` (copied via `n8n-nodes-fluentbooking`): the shared files (`credentials/`, `nodes/*/shared/`, the trigger's poller) are copied, not imported, because verified nodes can't have runtime dependencies. A fix to shared code goes to the other Fluent packages too.

## Read first

- `AGENTS.md` and `.agents/*.md`: n8n's own guidance on nodes, credentials, properties and versioning. Not repeated here; do not edit them.
- `.claude/rules/*.md`: FluentEvent API facts, vendor docs first, node UX, credentials and secrets, the build/lint/test gate, release and publish, branching.
- `docs/n8n-node-checklist.md`: every n8n requirement with its status in this repo. `docs/n8n/`: n8n's node docs and lint rules, copied.
- `docs/research/fluentevent-api.md`: the build contract: connection, response shapes, the resource → operation map, verified quirks and open items. `docs/research/fluentevent-routes.json`: every REST route of FluentEvent 1.3.0, from the plugin's `app/Http/Routes/api.php`.

## Commands

`npm run dev` | `build` | `lint` | `lint:fix` | `test` | `release` (rules for each are in `.claude/rules/`).

## Work tracking

Beads (`bd`, prefix `fluentevent`, DoltHub `chowderr/fluentevent`, epic `fluentevent-lh8`). Start with `bd list --status in_progress`, then `bd ready`. Push beads with `bd dolt push` after every change. One draft PR per issue, stacked; Chowderr merges.
