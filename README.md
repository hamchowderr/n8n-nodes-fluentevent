<div align="center">

# 🎟️ n8n-nodes-fluentevent

### Run your WordPress events and guest lists from n8n workflows.

**An n8n community node for [FluentEvent](https://fluentevent.com/), the self-hosted events, RSVP and registration plugin for WordPress.** Create and update events, manage calendars, add guests, check them in in bulk, read the event reports and change the plugin's settings. Start workflows when someone registers or an event is created. Everything runs against the FluentEvent REST API on your own site, with your own WordPress login.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](#-license)
[![Status: pre-release](https://img.shields.io/badge/status-pre--release-orange)](#-roadmap)
[![n8n community node](https://img.shields.io/badge/n8n-community%20node-EA4B71?logo=n8n&logoColor=white)](https://docs.n8n.io/integrations/community-nodes/)
[![FluentEvent 1.3](https://img.shields.io/badge/FluentEvent-1.3-2F3AB0)](https://fluentevent.com/)
[![n8n 2.46.1+](https://img.shields.io/badge/n8n-2.46.1%2B-EA4B71)](#-compatibility)
[![Works as an AI agent tool](https://img.shields.io/badge/AI%20agent-tool%20ready-111)](#-operations)

</div>

---

[Installation](#-installation) ·
[Operations](#-operations) ·
[Credentials](#-credentials) ·
[Compatibility](#-compatibility) ·
[Usage](#-usage) ·
[Resources](#-resources) ·
[Version history](#-version-history)

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

---

## ⚡ What it does

Two nodes and one credential:

- **FluentEvent** works with calendars, events, guests, reports, settings, WordPress users and the FluentCommunity portal's events. It covers every FluentEvent REST route an API client can call.
- **FluentEvent Trigger** watches for new guests and new events, and starts your workflow once for each one.

Typical workflows:

> _"When someone registers for the webinar, add them to the CRM and send the Zoom link from our own mailer."_ · _"Check in everyone on the door list in one step."_ · _"Create next month's meetups from a spreadsheet."_ · _"Give an AI agent the tools to find an event and add a guest."_

The FluentEvent node can also be used as a tool by n8n AI agents.

---

## 💬 What a workflow looks like

A visitor registers, and the workflow tells the team.

<details>
<summary><b>"Post every new guest in Slack"</b>, click to expand</summary>

```
┌───────────────────────────┐    ┌───────────────────────────┐
│ FluentEvent Trigger       │    │ Slack                     │
│ Trigger On: New Guest     │───▶│ Send Message              │
│ Event: Makers Night       │    │ #events                   │
└───────────────────────────┘    └───────────────────────────┘
```

**Trigger output** (one item per new guest, trimmed):

```json
{
  "id": 10,
  "event_id": 1,
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "status": "going",
  "user_id": null,
  "source": "admin",
  "created_at": "2026-12-06 18:04:11"
}
```

</details>

> Illustrative. The IDs and fields depend on your site. Set **Output** to **Raw** to get the full FluentEvent record.

---

## 🎯 Why this node?

- **🧩 The whole API.** Every admin route of FluentEvent 1.3 is an operation, from calendars to email reminder settings.
- **🕒 Time zones handled.** Give an event's start with an offset (`2026-12-18T23:00:00Z`) or as wall-clock time, plus the event's time zone, and FluentEvent gets the right moment.
- **🔎 Pick, don't paste IDs.** Calendars, events, guests, users and pages come from searchable lists. An event can also be found by the slug in its page URL.
- **✅ Bulk check-in.** Move up to 100 guests to a status, or remove them, in one request.
- **📐 Follows the API as documented.** Each operation sends what FluentEvent's REST API takes. There are no hidden extra requests, and nothing is worked around.
- **⏱️ A trigger that doesn't replay history.** The first check after you activate a workflow only records where to start, so existing guests never fire it.
- **🔐 Your WordPress login, nothing else.** It uses a WordPress application password. No plugin to install and no third-party service in between.
- **🤖 Agent ready.** The action node can be handed to an n8n AI agent as a tool, with an **Output** option that keeps its context small.

---

## 🧠 How it works

```
          n8n workflow
               │
   ┌───────────┴────────────┐
   ▼                        ▼
┌──────────────────┐   ┌──────────────────────────┐
│ FluentEvent      │   │ FluentEvent Trigger      │  polls on your schedule,
│ (action node)    │   │ (polling)                │  remembers the newest ID
└────────┬─────────┘   └────────────┬─────────────┘
         │  Basic auth: WordPress username + application password
         ▼                          ▼
┌───────────────────────────────────────────────────┐
│ https://your-site/wp-json/fluent-event/v2/...     │  or /?rest_route=... on
│ FluentEvent REST API on your WordPress site       │  plain-permalink sites
└───────────────────────────────────────────────────┘
```

The action node is declarative: each operation maps to one FluentEvent route, with small hooks where the API needs help. Those hooks turn your times into the event's wall-clock time, build the guest ID list of the bulk action, unwrap list responses and trim the output. The trigger reads the newest guests (or every event) on each poll and keeps the highest ID it has seen, so it emits each record once.

---

## 📦 Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. The package name is `n8n-nodes-fluentevent`.

---

## 🧰 Operations

### FluentEvent node

| Resource | Operations |
|---|---|
| Calendar | Create, Delete, Get (with event and guest totals), Get Many, Update |
| Community Event | Get Many (events the connected user can see in the FluentCommunity portal), Get Post Slug, Register (going or not going, as the connected user) |
| Event | Create, Delete, Get (by ID or slug, with its page URL and shortcode), Get Many, Update |
| Guest | Create, Delete, Delete Many, Get Many, Update (e.g. check in), Update Many (move up to 100 guests to a status) |
| Report | Get Guest Trends (one item per day), Get Overview |
| Setting | Create Events Page, Get Email, Get Email Notifications, Get General, Get Many Pages, Preview Email, Update Email, Update Email Notifications, Update General |
| User | Get Many (WordPress users to link to guests) |

Get, Get Many and Create return a simplified record (10 or fewer fields) by default. Set **Output** to **Raw** for the full record, or to **Selected Fields** to choose exactly which fields come back. The ID is always included.

The node can be used as a tool by n8n AI agents. Every field has a description the agent can read: an agent can find an event, add a guest and check them in.

### FluentEvent Trigger (polling)

- New Guest (on one event, or on every event)
- New Event

FluentEvent has no outgoing webhooks, so the trigger checks FluentEvent on the schedule you set and starts the workflow once for each new record.

---

## 🔐 Credentials

You need a WordPress administrator and an application password for that user. FluentEvent's API is for site administrators: every route needs the `manage_options` capability.

1. In WordPress, go to **Users > Profile > Application Passwords**, enter a name such as `n8n` and click **Add New Application Password**. Copy the password. WordPress offers application passwords only on sites served over HTTPS.
2. In n8n, create a **FluentEvent API** credential:
   - **WordPress URL**: your site address, such as `https://example.com`. A pasted `/wp-json/...` or `/wp-admin/...` address is fine; it's trimmed.
   - **Username**: the WordPress login name (not the email).
   - **Application Password**: the password from step 1.
3. Click **Test**. n8n lists the calendars, so a test that passes means the login reached FluentEvent as an administrator.

Advanced settings, for sites that need them:

- **URL Style**: choose **Plain Permalinks** if the site uses plain permalinks (`?p=123`). Requests then go to `/?rest_route=/fluent-event/v2/...`.
- **Send PUT, PATCH and DELETE as POST**: turn on if the host or a firewall blocks those methods. Requests are sent as POST with an `X-HTTP-Method-Override` header.

If the test fails with a 401 on Apache, the server may be dropping the `Authorization` header. Add this to `.htaccess`:

```
SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1
```

---

## ✅ Compatibility

- n8n 2.46.1 or later.
- Built against the FluentEvent 1.3 REST API (`fluent-event/v2`).
- **Community Event** operations need [FluentCommunity](https://fluentcommunity.co/) with FluentEvent turned on in its settings (Features).

---

## 📖 Usage

- **Times.** FluentEvent reads an event's start and end in the event's time zone. A time with an offset or `Z` is converted into that time zone, and a time without one is read as already in it. Responses carry each time in UTC (`start_at`), in the event's zone (`start_at_local`) and in the site's zone (`start_at_site`).
- **Updating an event or calendar.** FluentEvent saves the whole record, so **Update** asks for every required field (title, times, location, registration, status). Options under **Additional Fields** that you leave out keep their values.
- **Guests.** A guest's status is Going, Not Going, Checked In, Waitlisted or Cancelled. Admins can add guests past an event's capacity. **Send Email** sends FluentEvent's confirmation, cancellation or waitlist email for the change.
- **Bulk actions.** **Update Many** and **Delete Many** take up to 100 guest IDs of one event, separated by commas. Delete Many sends no emails.
- **Settings.** **Update Email Notifications** needs the reminder setting and its times (5 minutes to 30 days before the event); the other emails left out keep their setting.
- **Visitor forms.** The public event page's own Register and RSVP forms need a code printed on that page, so an API client can't use them. **Guest › Create** adds a visitor or a member to any event instead.

---

## ❓ FAQ

- **Do I need to install anything on WordPress?** No. The node uses the REST API that FluentEvent ships and a standard WordPress application password.
- **Why does the trigger do nothing on its first run?** On purpose. The first poll after activation records where to start, so it doesn't fire for every guest you already have. Use **Fetch Test Event** in the editor to get a sample.
- **Can it start a workflow the moment someone registers?** FluentEvent has no outgoing webhooks, so the trigger polls. Choose the poll interval in the trigger.
- **Why is there no Guest › Get?** FluentEvent's API has no route for one guest. Use **Guest › Get Many** with **Search** set to the guest's email.

---

## 🧭 Roadmap

- New operations as FluentEvent adds routes (ticketed events are on FluentEvent's own roadmap).

---

## 🤝 Contributing

Development docs live in [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md) and `.claude/rules/`. The API contract is [`docs/research/fluentevent-api.md`](docs/research/fluentevent-api.md), every route and the operation that calls it is in [`docs/research/fluentevent-routes.json`](docs/research/fluentevent-routes.json), and [`docs/n8n-node-checklist.md`](docs/n8n-node-checklist.md) tracks every n8n requirement.

```bash
npm install
npm run dev     # n8n with this node loaded, at http://localhost:5678
npm run lint
npm run build
npm test
```

Work is tracked with **bd (beads)**: `bd ready` to find work. One branch and one pull request per issue.

This package shares its credential, request layer and routing helpers with [`n8n-nodes-fluentcrm`](https://github.com/otaku-solutions/n8n-nodes-fluentcrm). The code is copied rather than imported, because verified community nodes can't have runtime dependencies. A fix in one goes to the other.

---

## 📚 Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [FluentEvent REST API](https://github.com/WPManageNinja/fluent-event-developer-docs/tree/main/docs/restapi)
- [WordPress application passwords](https://make.wordpress.org/core/2020/11/05/application-passwords-integration-guide/)

---

## 🕓 Version history

See [CHANGELOG.md](CHANGELOG.md).

---

## 🙏 Acknowledgments

- **[FluentEvent](https://fluentevent.com/)** by [WPManageNinja](https://wpmanageninja.com/), for the plugin and its open REST API docs.
- **[n8n](https://n8n.io/)**, for the workflow platform and the `@n8n/node-cli` toolchain.
- **[WordPress](https://wordpress.org/)**, for application passwords.

---

## 📜 License

**MIT.** Copyright © 2026 Otaku Solutions.
