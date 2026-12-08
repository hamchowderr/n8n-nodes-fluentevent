# Changelog

## Unreleased

## 0.1.1 (2026-12-08)

Changes asked for in n8n's verification review.

- **Community Event › Get Post Slug**: Space Slug is now under **Options**.
- **FluentEvent Trigger › New Guest**: the Event to watch is now under **Filters**. Leave it out to watch every event.
- Both nodes are now version 1.1. Nodes already in a workflow stay on version 1 and keep working as before.

## 0.1.0 (2026-12-06)

First release, built against FluentEvent 1.3.0. It covers every REST route an API client can call.

- **FluentEvent** node with 32 operations in 7 resources:
  - Calendar: Create, Delete, Get, Get Many, Update.
  - Community Event: Get Many, Get Post Slug, Register.
  - Event: Create, Delete, Get (by ID or slug), Get Many, Update.
  - Guest: Create, Delete, Delete Many, Get Many, Update, Update Many.
  - Report: Get Guest Trends, Get Overview.
  - Setting: Create Events Page, Get Email, Get Email Notifications, Get General, Get Many Pages, Preview Email, Update Email, Update Email Notifications, Update General.
  - User: Get Many.
- Searchable pickers for calendars, events, guests, users and pages. An event can also be picked by the slug in its page URL.
- Event times are given with an offset or as wall-clock time in the event's time zone.
- An Output option (Simplified, Raw, Selected Fields) on Get, Get Many and Create. The node can be used as an AI agent tool.
- **FluentEvent Trigger** (polling): New Guest (one event or every event) and New Event. The first poll only records where to start.
- **FluentEvent API** credential: WordPress URL, username and application password, with options for plain permalinks and for sending PUT, PATCH and DELETE as POST.
