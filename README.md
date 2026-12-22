<p align="center">
  <img src="docs/assets/banner.svg" alt="Gatehouse" width="100%" />
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0f766e?style=flat-square" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/auth-passwordless-14b8a6?style=flat-square" alt="Passwordless sign-in" />
  <img src="https://img.shields.io/badge/storage-just%20Postgres-0ea5e9?style=flat-square" alt="Files in Postgres" />
  <img src="https://img.shields.io/badge/tests-62-22c55e?style=flat-square" alt="Tests" />
</p>

<h3 align="center">A resource library and member portal you host yourself. Give away guides and templates for an email address, keep the best ones for members, and own every lead.</h3>

<p align="center">
Publish a file or a link, pick who may have it, share the page.<br/>
Visitors get public items at once, leave an email for gated ones, or sign in with a magic link to reach the members' area.
</p>

---

## See it in action

<p align="center">
  <img src="docs/assets/hero.png" alt="Gatehouse hero" width="100%">
</p>

### Demo video

<p align="center">
  <a href="docs/assets/demo.mp4"><img src="docs/assets/demo.gif" alt="Gatehouse demo: library, resource page, admin overview, resources, people and downloads" width="88%"></a>
  <br><sub>Screen recording (21 s). Click for the full-quality MP4. Browses the public library and a resource page, then signs in to the admin to show resources, people and downloads.</sub>
</p>

### Animated walkthrough

<p align="center">
  <a href="docs/assets/walkthrough.mp4"><img src="docs/assets/walkthrough.gif" alt="Gatehouse animated walkthrough" width="88%"></a>
  <br><sub>Feature walkthrough. Click for the MP4.</sub>
</p>

### Screenshots

<table>
<tr><td width="50%"><a href="docs/assets/01-library.png"><img src="docs/assets/01-library.png" alt="Public library"></a><br><b>Public library</b><br><sub>Guides, templates and tools, free, for an email, or for members.</sub></td><td width="50%"><a href="docs/assets/02-resource.png"><img src="docs/assets/02-resource.png" alt="Resource page"></a><br><b>Resource page</b><br><sub>Visitors trade an email address for a private, expiring download link.</sub></td></tr>
<tr><td width="50%"><a href="docs/assets/03-kit.png"><img src="docs/assets/03-kit.png" alt="Kits"></a><br><b>Kits</b><br><sub>Bundle several resources behind one email and one link.</sub></td><td width="50%"><a href="docs/assets/04-admin-overview.png"><img src="docs/assets/04-admin-overview.png" alt="Admin overview"></a><br><b>Admin overview</b><br><sub>People, members, requests and downloads with daily activity.</sub></td></tr>
<tr><td width="50%"><a href="docs/assets/05-admin-resources.png"><img src="docs/assets/05-admin-resources.png" alt="Resources"></a><br><b>Resources</b><br><sub>Files and links with who can get them, and how often they do.</sub></td><td width="50%"><a href="docs/assets/06-admin-people.png"><img src="docs/assets/06-admin-people.png" alt="People"></a><br><b>People</b><br><sub>Every lead and member, with consent, tier and last activity.</sub></td></tr>
<tr><td width="50%"><a href="docs/assets/07-admin-downloads.png"><img src="docs/assets/07-admin-downloads.png" alt="Downloads"></a><br><b>Downloads</b><br><sub>A log of every file handed out and how it was delivered.</sub></td><td width="50%"><a href="docs/assets/08-admin-posts.png"><img src="docs/assets/08-admin-posts.png" alt="Member posts"></a><br><b>Member posts</b><br><sub>Updates shown only to signed-in members or VIPs.</sub></td></tr>
</table>

### How it works

A visitor asks for a resource with their email, Gatehouse records the lead and emails a private, expiring link; repeat visitors can become members and unlock more.

```mermaid
flowchart LR
  A[Visitor opens the library] --> B{Resource access}
  B -- public --> C[Instant download]
  B -- email --> D[Enter email]
  D --> E[(People + consent)]
  E --> F[Emailed link<br/>expires + max downloads]
  F --> G[Download]
  B -- member / VIP --> H[Passwordless sign-in link]
  H --> I[Member portal<br/>library + posts]
  G --> J[Download events]
  C --> J
  J --> K[Admin analytics]
```

<sub>All media above was captured from a local run against seeded dummy data (fake names, `example.com` addresses). No SMTP server is configured in the recording, so no emails were sent and the file downloads are placeholders; the activity numbers come from seeded rows.</sub>

## Table of contents

- [See it in action](#see-it-in-action)
- [Why Gatehouse](#why-gatehouse)
- [What you get](#what-you-get)
- [How it fits together](#how-it-fits-together)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Access levels and tiers](#access-levels-and-tiers)
- [The email-for-a-download flow](#the-email-for-a-download-flow)
- [Kits](#kits)
- [The member portal](#the-member-portal)
- [People, leads and CSV](#people-leads-and-csv)
- [Admin dashboard](#admin-dashboard)
- [Emails](#emails)
- [Outgoing webhooks](#outgoing-webhooks)
- [Embedding the library elsewhere](#embedding-the-library-elsewhere)
- [Scheduled job](#scheduled-job)
- [HTTP API reference](#http-api-reference)
- [Data model](#data-model)
- [Security](#security)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project layout](#project-layout)
- [Known limits](#known-limits)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and credit](#license-and-credit)

## Why Gatehouse

Lead magnets work. The tools around them are the problem: a form builder for the email, an email tool for the delivery, a file host for the download, a membership plugin for the private area, and a spreadsheet to work out who actually downloaded what. Links get forwarded, files get hotlinked, and the list you built lives on four vendors' servers.

Gatehouse puts the whole loop in one small app that you run next to your site.

| | Stitched-together tools | Membership platforms | Gatehouse |
|---|---|---|---|
| **Cost** | Several subscriptions | Monthly fee, often per member | Your server |
| **Gating** | Form, then a public file link | Members only | Public, email, member and VIP, per item |
| **Delivery** | Public URL anyone can share | Behind a login | Private link per person, time and use limited |
| **Members** | Not really | Passwords, often plugins | Passwordless magic links, open or invite-only |
| **Your list** | Spread across vendors | On their servers | One `people` table in your Postgres, CSV in and out |
| **Analytics** | Per tool | Basic | Who downloaded what, how, and when |

## What you get

- **A public library** with search, categories, featured items, kits and clean resource pages with a Markdown description.
- **Four access levels per item**: public (instant download), email (a private link by email), member and VIP (signed-in members only).
- **Private, expiring download links** that allow a set number of downloads, so a forwarded email stops working after a while.
- **Kits**: bundle several resources and give them away with one request and one link.
- **A member portal** with passwordless sign-in, members' posts, members-only downloads and a personal download history.
- **Open or invite-only membership**, switched by one setting.
- **Files or links**: upload a file (stored in Postgres, so backups include everything) or point at an external URL.
- **People and leads**: one record per email, with consent, source, tier and full activity; search, filters, manual add, block, CSV import and export.
- **An admin dashboard** with a setup checklist, requests and downloads over time, top resources and a full download log.
- **Signed outgoing webhooks** for new leads, requests and sign-ins, so your CRM or automation tool hears about everything.
- **A public JSON feed** of the catalogue for showing the library on another site.
- **No third-party services required.** Postgres and any SMTP server. Without SMTP, emails are logged so you can try everything locally.

## How it fits together

```mermaid
flowchart LR
  V[Visitor] -->|browses| L[Library and resource pages]
  L -->|public| D[Download]
  L -->|email| R[Request form]
  R -->|upsert lead, create grant| DB[(Postgres)]
  R -->|private link| M[Email]
  M --> A[Access page] -->|counted, time limited| D
  L -->|member or vip| S[Sign in with email]
  S -->|magic link| M
  M --> P[Member portal] -->|session cookie| D
  DB --> AD[Admin dashboard]
  DB -->|lead.created, resource.requested, member.signed_in| W[Your webhooks]
```

Every download, whatever path it took, is written to `download_events` with the person (when known) and how it happened: `public`, `link` or `member`.

## Quick start

New to this? Follow the [step-by-step guide](docs/STEP_BY_STEP.md). It starts from an empty computer.

You need Node.js 20 or newer and PostgreSQL 14 or newer.

```bash
git clone https://github.com/Adnanali5454/gatehouse
cd gatehouse
npm install
cp .env.example .env        # set DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET
npm run seed                # optional: five demo resources, a kit and a members' post
npm run dev
```

Open:

- `http://localhost:3000/library`: the public library
- `http://localhost:3000/portal/login`: member sign-in
- `http://localhost:3000/admin`: the dashboard (sign in with `ADMIN_PASSWORD`)

Tables are created on first use; there is no migration step. Without `SMTP_HOST`, every email is logged, and in development the link itself is printed to the server log so you can click through the whole flow.

**With Docker:**

```bash
cp .env.example .env
docker compose up --build
```

## Configuration

Only the first four variables are required. `.env.example` documents every one of them.

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | | PostgreSQL connection string |
| `ADMIN_PASSWORD` | | Password for `/admin` |
| `SESSION_SECRET` | | 32+ random characters that sign the admin cookie (`openssl rand -base64 48`) |
| `NEXT_PUBLIC_APP_URL` | | Public origin. Every emailed link points here |
| `NEXT_PUBLIC_SITE_NAME` | `Gatehouse` | Name in the header, titles and emails |
| `NEXT_PUBLIC_SITE_DESCRIPTION` | | Meta description |
| `NEXT_PUBLIC_LIBRARY_TITLE`, `NEXT_PUBLIC_LIBRARY_INTRO` | | Library heading and intro |
| `NEXT_PUBLIC_CONSENT_LABEL` | | Text of the "send me updates" checkbox |
| `NEXT_PUBLIC_ACCENT_COLOR` | `#0f766e` | Button colour in emails |
| `MEMBERSHIP` | `open` | `open`: anyone can sign in and becomes a member. `invite`: only people you made members can sign in |
| `ACCESS_LINK_HOURS` | `72` | How long an emailed download link works |
| `ACCESS_LINK_DOWNLOADS` | `10` | How many downloads one link allows |
| `MAX_UPLOAD_MB` | `50` | Largest file you can upload |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | | Any SMTP server. Without a host, emails are logged |
| `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | | Sender |
| `GATEHOUSE_WEBHOOK_URL` | | One or more comma-separated URLs for outgoing webhooks |
| `GATEHOUSE_WEBHOOK_SECRET` | | Signs webhook deliveries |
| `CRON_SECRET` | | Bearer token (16+ characters) for the cleanup job |
| `DATABASE_POOL_MAX` | `10` | Connection pool size |

## Access levels and tiers

Every resource and kit has an **access level**. Every person has a **tier**. What a visitor sees on a resource page is decided by one small, unit-tested function, `decide()` in `lib/access.ts`:

| Access level | Anonymous visitor | Lead (left an email) | Member (signed in) | VIP (signed in) | Blocked person |
|---|---|---|---|---|---|
| `public` | Download | Download | Download | Download | Download |
| `email` | Email form | Email form | Download | Download | Refused |
| `member` | Sign in | Sign in | Download | Download | Refused |
| `vip` | Sign in | Sign in | Upgrade needed | Download | Refused |

Tiers:

- **lead**: left an email on a request form or was imported. Cannot sign in to the portal in invite mode.
- **member**: can sign in. In open mode, anyone who signs in becomes a member.
- **vip**: a member with access to `vip` items and posts. Only you can make someone a VIP.

A tier only ever goes up on its own. Requests, imports and sign-ins never lower a tier; only you can, in the admin.

## The email-for-a-download flow

1. The visitor fills in the form on an `email` resource or kit: email, optional name, optional consent checkbox.
2. Gatehouse finds or creates the person (as a lead), records consent only if it was given, and creates an **access grant**: a random 32-byte token tied to that person and that item, valid for `ACCESS_LINK_HOURS` and `ACCESS_LINK_DOWNLOADS`.
3. The visitor gets an email with a private link. The page always answers with the same message, whether the address is new, known or blocked, so the form cannot be used to find out who is on your list.
4. The link opens an access page with the download button. Each download is claimed with one atomic database update, so the limit holds even with parallel clicks.
5. An expired link shows a friendly "this link has expired" page and its download route answers `410`; a used-up link does the same with `429`. Requesting the item again sends a fresh link.

The form has a honeypot field, a per-IP limit and a per-email limit of five requests an hour.

## Kits

A kit groups resources: a "starter kit" of a checklist, a template and a guide. It has its own page, access level and request form. One request gives one link that unlocks every published item in the kit, each downloadable separately. Archive a resource and it disappears from every kit and every existing link at once.

Reorder kit items in the admin with the arrows in the kit dialog.

## The member portal

- **Passwordless sign-in.** A member enters their email and gets a single-use link that works for 15 minutes. Opening the link shows a "Continue" button; the link is only spent when that button is pressed, so email scanners that open links cannot use it up.
- **Sessions** last 30 days in an HTTP-only cookie. Sign-out ends the session on the server.
- **Members' posts.** Write updates, lessons or announcements in Markdown in the admin and publish them to members or to VIPs only.
- **Members-only downloads** and a personal "your downloads" list.
- **Invite mode.** With `MEMBERSHIP=invite`, only people you added or upgraded can sign in. Everyone else gets the same neutral answer ("if this address can sign in, a link is on its way"), so the form never reveals who is a member.

## People, leads and CSV

The admin **People** page lists everyone with their tier, source, consent, request and download counts and last activity. From there you can:

- search by email or name and filter by tier;
- add a person by hand, choosing their tier;
- open a person to see every request and download, change their tier, name and consent, block or unblock them, or delete them;
- **import a CSV** with a header row containing `email` and, optionally, `name`, `tier` and `consent`. Existing people keep their data, a tier in the file only ever raises a tier, invalid and duplicate rows are skipped and reported;
- **export a CSV** of everyone, or only those who gave marketing consent. Cells are neutralised against spreadsheet formula injection.

## Admin dashboard

- **Overview:** a setup checklist (SMTP, public URL, webhooks, cron, membership mode), people by tier, requests and downloads over the last 30 days with daily bars, active members and the five most downloaded resources.
- **Resources:** create and edit with title, slug, summary, Markdown description, category, tags, thumbnail, access level, featured flag, status (draft, published, archived), and either an uploaded file or an external URL.
- **Kits**, **People**, **Posts** and a **Downloads** log filterable by how each download happened.

The admin is protected by one password and a signed, HTTP-only session cookie.

## Emails

| Email | When |
|---|---|
| Your download link | After a request for an `email` resource or kit |
| Sign-in link | After a member asks to sign in |

Both are short, branded with `NEXT_PUBLIC_SITE_NAME` and `NEXT_PUBLIC_ACCENT_COLOR`, sent as HTML with a plain text part, and escape every value they include.

## Outgoing webhooks

Set `GATEHOUSE_WEBHOOK_URL` to send events to Zapier, Make, n8n, your CRM or your own endpoint.

| Event | When |
|---|---|
| `lead.created` | A new email address appears for the first time |
| `resource.requested` | Someone requests a resource or kit by email |
| `member.signed_in` | A member completes sign-in |

```json
{
  "event": "resource.requested",
  "sent_at": "2026-03-04T10:15:00.000Z",
  "data": {
    "email": "ana@example.com",
    "name": "Ana",
    "marketing_consent": true,
    "kind": "resource",
    "slug": "pricing-worksheet",
    "title": "Pricing worksheet"
  }
}
```

`lead.created` carries the same person fields plus `source`, and `member.signed_in` carries `email`, `name` and `tier`.

Headers: `X-Gatehouse-Event`, `X-Gatehouse-Timestamp` and, when `GATEHOUSE_WEBHOOK_SECRET` is set, `X-Gatehouse-Signature: sha256=<hex HMAC-SHA256 of the raw body>`. Deliveries time out after a few seconds and are not retried, so a slow receiver never slows a visitor down.

## Embedding the library elsewhere

`GET /api/library` returns the published catalogue as JSON with open CORS, for listing your resources on a marketing site or in an app:

```json
{
  "resources": [{ "slug": "launch-checklist", "title": "Launch checklist", "summary": "...", "category": "Checklists", "access": "public", "url": "https://library.example.com/library/launch-checklist" }],
  "kits": [{ "slug": "starter-kit", "title": "Starter kit", "access": "email", "items": 3, "url": "https://library.example.com/kits/starter-kit" }]
}
```

It never includes files, external URLs or anything about people. Accepts `?q=` and `?category=`.

## Scheduled job

Call this once a day to delete used sign-in links, expired sessions and access grants that expired more than 30 days ago:

```bash
curl -X POST https://library.example.com/api/cron/cleanup -H "Authorization: Bearer $CRON_SECRET"
```

Without `CRON_SECRET` (or with one shorter than 16 characters) the endpoint refuses every call. Download history is never deleted.

## HTTP API reference

**Public**

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/library` | Published catalogue as JSON (CORS open) |
| `POST` | `/api/request/:kind/:slug` | `kind` is `resource` or `kit`. `{ email, name?, consent? }` → emails a private link |
| `GET` | `/api/resources/:slug/download` | Public items, or member items for a signed-in member |
| `GET` | `/api/kits/:slug/download?r=:resource` | One item of a kit, for a signed-in member |
| `GET` | `/api/access/:token/download?r=:resource` | Counted download through an emailed link |
| `POST` | `/api/portal/sign-in` | `{ email, next? }` → emails a sign-in link (same answer for everyone) |
| `POST` | `/api/portal/verify` | `{ token }` → starts a session |
| `POST` | `/api/portal/sign-out` | Ends the session |
| `GET/POST` | `/api/cron/cleanup` | Scheduled job (bearer `CRON_SECRET`) |

**Admin** (signed admin cookie)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/admin/login` | Sign in |
| `GET` | `/api/admin/stats` | Overview numbers, daily series, top resources, setup checklist |
| `GET, POST` | `/api/admin/resources` | List, create |
| `GET, PUT, DELETE` | `/api/admin/resources/:id` | Read, update, delete |
| `POST, DELETE` | `/api/admin/resources/:id/file` | Upload (multipart `file`) or remove the file |
| `GET, POST` | `/api/admin/kits` | List, create |
| `GET, PUT, DELETE` | `/api/admin/kits/:id` | Read, update, delete |
| `GET, POST` | `/api/admin/people` | List (`?q&tier&limit&offset`), add |
| `GET, PATCH, DELETE` | `/api/admin/people/:id` | Person with activity, update (tier, name, consent, blocked), delete |
| `POST` | `/api/admin/people/import` | `{ csv, default_tier? }` |
| `GET` | `/api/admin/people/export` | CSV, `?consent=1` for consenting people only |
| `GET, POST` | `/api/admin/posts` | List, create |
| `GET, PUT, DELETE` | `/api/admin/posts/:id` | Read, update, delete |
| `GET` | `/api/admin/downloads` | Download log (`?via&limit&offset`) |

Request bodies are validated with strict schemas; a bad request gets a 400 that lists the problems. A taken slug answers 409.

## Data model

| Table | Holds |
|---|---|
| `resources` | Slug, title, summary, Markdown description, category, tags, thumbnail, access level, featured, status, external URL, counters |
| `resource_files` | One file per resource: name, type, size and bytes |
| `kits`, `kit_items` | Kits and their ordered resources |
| `people` | One row per email (case-insensitive unique): name, tier, consent, source, blocked, counters, last sign-in |
| `access_grants` | Hashed token, person, resource or kit, uses, limit, expiry |
| `download_events` | Every download: resource, person, how (`public`, `link`, `member`), time |
| `sign_in_links`, `member_sessions` | Hashed single-use sign-in tokens and member sessions |
| `posts` | Members' posts with audience (`member` or `vip`) and status |

Tables and indexes are created idempotently on first use.

## Security

- **Tokens are hashed.** Access links, sign-in links and sessions are 32 random bytes; only their SHA-256 is stored, so a database leak does not hand out working links.
- **Atomic limits.** Download counts and single-use sign-in links are claimed with one conditional update each, so parallel requests cannot exceed a limit or reuse a link.
- **No enumeration.** The request form and the sign-in form give the same answer whatever the address, including blocked and unknown ones.
- **Scanner-safe sign-in.** Opening a sign-in link does nothing until the person presses "Continue".
- **Private pages stay private.** Access pages are `noindex` and send no referrer. File downloads are `no-store`, `nosniff` and served with a safe `Content-Disposition`.
- **Nothing leaks from the feed.** The public JSON and public pages never include files, external URLs of gated items or anything about people. Gated external URLs are only revealed by a redirect after the access check.
- **Rate limits** on requests, sign-ins, link verification, downloads and admin login, counted in Postgres so they hold across instances, plus a honeypot on public forms.
- **No HTML from users.** Descriptions and posts are rendered from a safe Markdown subset; emails escape every value; CSV exports neutralise formulas.
- **Single admin.** One password-protected owner behind a signed HTTP-only cookie. Put the admin behind your own SSO or VPN if several people need access.

See [SECURITY.md](SECURITY.md) to report a vulnerability.

## Testing

```bash
npm run typecheck
npm test                                  # unit tests
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/gatehouse_test npm test   # plus integration
```

- **45 unit tests** cover the access matrix, tiers and membership modes, token shape and hashing, link policy and states, people normalisation and CSV parsing, field validation and slugs, email rendering and escaping, `Content-Disposition` and header injection, safe redirects after sign-in and signed webhooks.
- **17 integration tests** run against a real Postgres: the full request flow, parallel downloads against the limit, own-items-only links and expiry, kit grants, archiving cutting off links, blocked people, the request endpoint's 404, 400, honeypot and per-email limit, the access download route, public downloads and a leak check of the library feed, single-use sign-in with expiry and a double-click race, invite mode, blocking, identical sign-in answers, posts by audience, CSV import raising tiers, slug conflicts and the stats and cleanup queries.

Integration tests are skipped when `TEST_DATABASE_URL` is not set. No test sends real email.

## Deployment

Gatehouse is a standard Next.js app with one Postgres database.

- **Docker:** the included `Dockerfile` builds a standalone image. Run it with the variables above behind any HTTPS reverse proxy.
- **Platforms:** any Node host (Railway, Render, Fly.io, a VM) with Postgres.
- **Set `NEXT_PUBLIC_APP_URL`** to the public origin before sending real emails: every link is built from it.
- **Uploads:** if a reverse proxy sits in front, allow request bodies up to `MAX_UPLOAD_MB`.
- **Email:** use a transactional SMTP provider with SPF and DKIM set up for your sending domain, or links will land in spam.
- **Backups:** back up the database. It holds your files, your people and your history.
- **Schedule** the cleanup job once a day.

## Project layout

```text
app/
  (site)/                  Library, resource and kit pages, access page, member portal
  admin/                   Overview, resources, kits, people, posts, downloads, sign-in
  api/request/             Email-for-a-download endpoint
  api/access/              Counted downloads through emailed links
  api/resources/, kits/    Public and member downloads
  api/portal/              Sign-in, verify, sign-out
  api/library/             Public JSON catalogue
  api/admin/               Admin JSON API (cookie auth)
  api/cron/                Cleanup job
lib/
  access.ts                Access matrix, tiers, tokens, link policy (pure)
  grants.ts                Requests, access grants, atomic consumption
  members.ts               Magic links, sessions, membership modes
  deliver.ts               File and redirect delivery with download logging
  resources.ts, kits.ts    Catalogue
  people.ts                People, CSV import and export
  posts.ts                 Members' posts
  stats.ts                 Dashboard numbers and download log
  emails.ts                Download link and sign-in emails
  webhooks.ts              Signed outgoing webhooks
  schema.ts                Tables and indexes, created on first use
components/
  site/                    Request form, access panel, cards, sign-in, Markdown renderer
  app/                     Admin components
scripts/seed.ts            Invented demo content
tests/                     Unit tests and Postgres integration tests
```

## Known limits

- Files live in Postgres, which keeps everything in one backup but is not meant for multi-gigabyte files. Use an external URL for those.
- One admin account.
- No unsubscribe handling. Gatehouse records consent and exports it; send newsletters from your email tool and handle unsubscribes there.
- Webhook deliveries are not retried.
- CSV import reports skipped rows by line number; it does not explain why each one was skipped.

## Roadmap

- Object storage (S3-compatible) for large files
- Several admin accounts with roles
- Download expiry per resource instead of one global setting
- Comments on members' posts
- A drop-in embed script for the library feed
- Webhook retries with a delivery log

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first, keep `npm run typecheck` and `npm test` green, and add a test with every change.

## License and credit

Released under the [MIT License](LICENSE). Copyright © 2026 **Syed Ali Adnan**. You are free to use, modify and distribute this software, including commercially. If you use Gatehouse or build on it, please credit **Syed Ali Adnan** with a link to [github.com/Adnanali5454](https://github.com/Adnanali5454) and keep the copyright notice in copies of the code.
