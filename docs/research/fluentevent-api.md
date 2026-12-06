# FluentEvent REST API: build contract

FluentEvent 1.3.0 (2026-12-04), WPManageNinja. Checked against the plugin source (github.com/WPManageNinja/fluent-event, commit ad931b1), the developer docs (github.com/WPManageNinja/fluent-event-developer-docs, commit 14a1c21, written for 1.1.0) and the live test site nodes-lab.anypress.site on 2026-12-06.

## 1. Connection

- Base `{site}/wp-json/fluent-event/v2`, or `{site}/?rest_route=/fluent-event/v2/...` on plain permalinks.
- WordPress application password over HTTP Basic auth.
- Every admin route uses the base `Policy`: `manage_options`. The free plugin has no team roles, so the credential's user must be an administrator.
- JSON bodies (`Content-Type: application/json`). `PATCH`/`DELETE` can be sent as `POST` with `X-HTTP-Method-Override` (documented).
- Errors: 422 `{ message, errors: { field: { rule: message } } }`; 404 from `findOrFail()`; 403 `rest_forbidden` from a policy.
- Getting the plugin: not on wordpress.org; fluentevent.com emails a download link. The plugin's own updater uses a public registry: `POST https://fluentapi.wpmanageninja.com/addons?fluent-cart=get_license_version` with `addon_slug=fluent-event` answers `package` (`.../addons/download/fluent-event/<version>.zip`) and a SHA-256 `checksum`. The lab's 1.3.0 came from there (checksum matched).

## 2. Routes (36 in 1.3.0)

`fluentevent-routes.json` lists every route with the node operation that calls it. The docs list 34; 1.3.0 adds `POST /events/{eventId}/guests/bulk-action` and `POST /portal/events/{id}/register`.

Not called by the node, and why:

| Route | Why |
|---|---|
| `GET /dashboard` | Returns only `{ "message": "Welcome to the dashboard." }`. |
| `POST /community/events/{id}/register-guest` | Policy allows only a logged-out visitor, and the handler checks a nonce printed on the portal page. An authenticated client is refused with 403. |
| `POST /portal/events/{id}/register`, `.../register-guest` | The handler checks the `fevent_portal_register_<id>` nonce printed on the public event page for that viewer's session. An application-password request has no session to match. |

Guest > Create (admin) adds a visitor or a member to any event, which covers what the visitor forms do.

`GET /calendars/options` (id, title, status, meta only) feeds the Calendar list search.

## 3. Resources and response shapes

| Resource | Route | Root |
|---|---|---|
| Calendar list | `GET /calendars` | `calendars` (array, no paging), `counts` |
| Calendar | `GET /calendars/{id}` | `calendar`, `stats` |
| Calendar write | `POST`, `PATCH /calendars/{id}` | `calendar` |
| Event list | `GET /events` | `events` (paginator; a date window of at most 62 days with `paginate=false` returns a plain array) |
| Event | `GET /events/{id}`, `GET /events/by-slug?slug=` | `event`, `public_url`, `shortcode` |
| Event write | `POST`, `PATCH /events/{id}` | `event` |
| Guest list | `GET /events/{eventId}/guests` | `guests` (paginator), `counts` |
| Guest write | `POST`, `PATCH` | `guest` |
| Bulk action | `POST .../guests/bulk-action` | `message`, `guests` (changed rows; none on delete) |
| Reports | `GET /reports` | `stats` (title/icon/amount per figure), `ongoing_events`, `upcoming_events`, `top_events` |
| Guest trends | `GET /reports/guest-trends` | `range`, `granularity`, `xAxisData`, `series[{name, data}]` |
| Users | `GET /users` | `users` (50 at most, id/name/email/avatar) |
| Settings | `GET/POST /settings/general`, `/email`, `/email-notifications` | `settings` (general adds `pages`) |
| Pages | `GET /settings/pages?key=events_page_id` | `pages` (50 at most) |
| Preview | `GET /settings/email-notifications/preview/{type}` | `subject`, `html` |
| Community | `GET /community/events` | `events` (array), `total`, `current_page`, `last_page` |
| Community slug | `GET /community/events/by-slug?slug=&space=` | `feed_slug` |
| Community register | `POST /community/events/{id}/register` | `message`, `status` (null when refused, with `refusal`) |

## 4. Fields

### Calendar (`fevent_calendars`)
Send: `title` (required), `slug` (required on create unless it can be made from the title; unique), `status` (`public`, `private`, `draft`; required), `theme_color` (`#rrggbb`). `description` exists in the table but is not fillable through the API. Response: `id, title, slug, description, status, meta{theme_color}, created_by, created_at, updated_at`, list adds `events_count, guests_count`, get adds `creator_name`.

### Event (`fevent_event` post + `fevent_event_details`)
Send flat: `calendar_id`*, `title`*, `description_md` (Markdown), `status`* (`public`, `unlisted`, `private`, `draft`), `start_at`*, `end_at`* (local `Y-m-d H:i:s` in `timezone`), `timezone` (IANA; default the site's), `venue_type`* (`offline`, `online`, `hybrid`), `venue` (required for offline/hybrid), `address`, `online_meeting_url` (required for online/hybrid), `cover_url`, `entry_type`* (`rsvp`, `open`, `none`), `show_guest_count`, `show_spots_left`, `waitlist` (`yes`/`no`), `capacity` (0 = unlimited), `start_display` (`relative`, `countdown`). * = required on create and on update. Unsent meta keys keep their stored value on update; `description_md` left out keeps the description.
Response: `id, post_id, calendar_id, parent_event_id, status, start_at, end_at, timezone, venue_type, meta{...}, created_at, updated_at, guests_count, title, start_at_local, end_at_local, start_at_site, end_at_site, calendar{id,title,meta}`; get adds `slug`, `description` (HTML), `meta.description_md`.
List filters: `search`, `calendar_id`, `status` (one value; an array or a comma list matches nothing), `period` (`upcoming`: not ended, soonest first; `past`: newest first; empty: nearest to now first), `start_date`/`end_date`/`timezone` (date window), `paginate`, `page`, `per_page` (max 100). No `order_by`.

### Guest (`fevent_guests`)
Send: `name`*, `email`* (unique per event), `user_id` (WordPress user, unique per event), `status` (`going` default, `not_going`, `checked_in`, `waitlisted`, `cancelled`), `send_email` (bool: queues the confirmation, cancellation or waitlist email). Update is partial. Bulk: `action` (`change_status`, `delete`), `guest_ids[]` (max 100), `status`, `send_email`.
Response: `id, event_id, name, email, user_id, status, source, checked_in_at, created_at, updated_at, avatar` (create adds `calendar_id, group_id, is_buyer`).
List: `search`, `status`, `order_by` (`id`, `name`, `email`, `status`, `created_at`), `order_type` (default `DESC` by `id`), `page`, `per_page` (max 100). No single-guest GET.

### Settings
- General: `default_events_view` (`cards`, `timeline`, `calendar`), `disable_event_view_switch` (`yes`/`no`), `events_page_id` (a published page), `event_slug`. Each optional (`sometimes`).
- Email: `from_name`*, `from_email`*, `reply_to_name`, `reply_to_email`, `email_footer` (HTML).
- Email notifications: `registration_confirmation`, `registration_cancellation`, `registration_waitlist` (`{enabled}`), `reminder_to_guest` (`{enabled, times[{value, unit: minutes|hours|days}]}`, required, 5 minutes to 30 days before). The stored object is rebuilt from what is sent: a notification left out keeps its stored value (Settings::update merges).
- Pages: `key` = `events_page_id` (the only page setting), `search`. Create page: `key`, `title`.
- Preview: `type` = `confirmation`, `cancellation`, `waitlist`, `reminder`.

### Reports
- Guest trends: `start_date`, `end_date` (`Y-m-d`; default the last 7 days; at most 5 years).

### Users
- `search` (login, email, display name), `role_in` (comma-separated roles). 50 at most, ordered by display name.

### Community
- List: `space` (space slug), `scope` (`upcoming` default, `past`, other = nearest first), `search`, `from`/`to`/`timezone`, `page`, `per_page`. Only events whose FluentCommunity post the connected user can see.
- Register: `status` (`going`, `not_going`), `name` (open events). Acts as the connected WordPress user. Rate limit 10 a minute.

## 5. Verified quirks (2026-12-06)

1. `PATCH /events/{id}` and `/calendars/{id}` need the full record (documented in the REST index, "Partial updates").
2. The docs (1.1.0) list 34 routes; 1.3.0 has 36.
3. The calendar `description` column is returned but can't be set through the API.
4. `GET /calendars` ignores `page`/`per_page`: it returns every calendar.
5. The events list `status` filter takes one status; an array or a comma list matches nothing.
6. Settings updates merge: `Settings::update()` keeps stored values for keys left out of the request (general, email and email notifications alike).
7. A refused community registration (already registered, cancelled, waitlisted, checked in) answers HTTP 200 with `status: null` and a `refusal` code; the node turns it into an error. A full event without a waitlist is a 422.
8. Event create and update compare the times after converting both to `timezone`: an end given with `Z` that falls before the start is refused ("End must be after the start").
9. Community events are FluentCommunity posts with `content_type: event`, made through `POST /fluent-community/v2/feeds` with an `event` object; FluentEvent keeps them `private` and files them in the space's own calendar.

## Live test (2026-12-06)

Local n8n 2.50.6 with the packed node, against nodes-lab (FluentEvent 1.3.0, FluentCommunity 2.16.0):

- Every operation of the 7 resources ran through n8n's routing engine (webhook workflows): 41 runs, including the refusal and validation paths.
- Trigger: New Guest on every event, New Guest on one event and New Event were activated, then a guest and an event were added; each workflow fired once with the new record.
- AI Agent (Anthropic model) with three FluentEvent tools found "Monthly Webinar", added a guest and checked them in.

Lab fixtures added by the test (permanent): community event 7 "Lab Community Meetup" in Test Space, event 8 "Trigger Test Event" (draft), guests 14 and 15 on Monthly Webinar, page 50 "Lab Events" (the events page), email settings "Lab Events".

## 6. Trigger design

No outgoing webhooks. The trigger polls:
- New Guest: `GET /events/{eventId}/guests` (default order `id DESC`), on one event or on every event (`GET /events`, all pages). Guest IDs are one global sequence, so the cursor is the highest guest ID seen.
- New Event: `GET /events` (all pages; the list has no creation-time order), cursor = highest event ID seen.
