# FluentEvent API facts

Verified on FluentEvent 1.3.0 (nodes-lab.anypress.site and the plugin source, github.com/WPManageNinja/fluent-event), 2026-12-06. Details and evidence are in `docs/research/fluentevent-api.md`.

- Base: `{site}/wp-json/fluent-event/v2` (or `?rest_route=/fluent-event/v2/...` on plain permalinks). WordPress application password over Basic auth. The credential builds the URL; node code passes relative paths.
- Every admin route needs `manage_options`: the credential's user must be an administrator. There are no team permissions.
- FluentEvent is not on wordpress.org. The official zip comes from the vendor's update server (see `docs/research/fluentevent-api.md` §1).
- Model: calendars hold events, events collect guests. A guest row is a registration; statuses `going`, `not_going`, `checked_in`, `waitlisted`, `cancelled`.
- `PATCH /events/{id}` and `PATCH /calendars/{id}` validate the full record (documented): send every required field. `PATCH` on a guest is partial.
- Event times sent (`start_at`, `end_at`) are wall-clock times in the event's `timezone`. Responses carry `start_at` (UTC), `start_at_local` (event zone) and `start_at_site` (site zone).
- Event options live in `meta` in responses but are sent flat in the body (`venue`, `entry_type`, `capacity`...). The description is sent as Markdown (`description_md`) and comes back as HTML in `description`.
- Lists: events and guests are WPFluent paginators (`events.data`, `guests.data`, `per_page` max 100); calendars, calendar options, users (50 max) and pages (50 max) are plain arrays.
- Community routes need FluentCommunity with FluentEvent turned on (FluentCommunity Settings, Features) and act as the connected user. The two visitor routes and the public page's member route need a nonce printed on a web page, so an API client can't call them.
- No outgoing webhooks: the trigger polls.
