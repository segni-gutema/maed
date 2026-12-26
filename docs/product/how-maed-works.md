# How maed works

A plain-language guide for people who need to understand maed and the repository without reading code. For exact product vocabulary, see [GLOSSARY.md](../../GLOSSARY.md); for technical details, see the [developer guides](../developers/getting-started.md).

## What maed is in one minute

maed is an Ethiopia-first QR menu for independent restaurants.

- One **Owner** has one **Venue**.
- The **Venue** is the **Menu** — there is no separate menu record.
- **Guests** reach the **Public menu** at `/m/<slug>` by scanning a **QR code**.
- During the **Pilot** (7 December 2026 to 3 January 2027), maed is free for **Pilot venues**.
- The **Demo venue**, Selam Kitchen / ሰላም ኩሽና, lives at `/m/demo` and is excluded from pilot metrics.

The first **Public menu** takes a few minutes to build. Updating prices or marking an item **Sold out** is instant and never needs reprinting a QR code.

## Who uses maed

- **Owner** — the restaurant operator who signs in to manage one **Venue**. In product language, always say Owner; "User" and "Account" are technical auth terms behind the Owner.
- **Guest** — a person browsing the **Public menu**, usually after scanning a **QR code**.
- **Operator** — the person running the pilot and supporting Owners.

## What an Owner does

1. **Sign up or sign in** with email and password, or with Google when it is enabled.
2. **Onboarding** — a three-step first-run flow:
   - Step 1 is the only gate: choose the **Venue** name and its **Slug**, the URL-safe part of the **Public link**. The UI labels it "Menu link".
   - Step 2 is optional: add **Logo**, **Cover**, address, phone, and Instagram.
   - Step 3 is optional: add a first **Category** and first **Item**.
3. **Dashboard** — the signed-in app with four tabs:
   - **Home tab** shows the draft checklist or published status.
   - **Menu tab** manages **Categories** and **Items**: price in ETB, fixed **Tags**, availability, **Item photo**, and **Sort order**. V1 is append-only; there is no reorder UI.
   - **QR tab** shows the **QR code** and **QR card** preview and offers **QR downloads**: **A6 card**, SVG, or PNG.
   - **Settings tab** edits venue details and branding, changes the sign-in password, and holds the **Danger zone**.
4. **Preview** — see the exact **Public menu** before publishing, including for an **Unpublished** Venue.
5. **Publish** — makes the Venue visible to **Guests**. **Publish** requires at least one Item.
   - **First publish** is one-time: it locks the **Slug** so printed QR codes keep working and starts the QR code pointing at the **Public menu**.
   - **Unpublish** hides the **Public menu** but keeps the Slug locked and keeps the first-publish history.
   - **Republish** makes it visible again without the permanent-link warning and without recording another **Funnel event**.
6. **Share the QR code** — print the **A6 card** or use the SVG/PNG in a **QR download**.
7. **Account deletion** — from the **Danger zone**, after re-authentication and typing `DELETE`. It immediately and irreversibly removes the Owner's account, Venue, Menu, photos, and **Public link**, and retires the **Slug** forever. There is no grace period; **Unpublish** is the reversible alternative.

## What a Guest experiences

- Opens the **Public menu** at `/m/<slug>` — no app download and no sign-in.
- Sees the Venue name, Logo, Cover, contact details, Categories, Items, prices in ETB, dietary Tags, and the single **Updated timestamp**.
- Items with **Availability** off show a **Sold out** label and stay visible.
- If the Venue is **Published but empty**, the menu shows a "still being prepared" state.
- If the Venue is **Unpublished**, or the **Slug** is **Unknown** or **Retired**, the page returns a branded 404 page that does not reveal the Venue name.
- The page is built to be fast on a phone over mobile data, accessible with readable contrast and large touch targets, and readable in Amharic, Tigrinya, and English.

## How it works in plain words

```mermaid
flowchart LR
  Owner[Owner on phone or laptop] -->|signs in, edits menu, publishes| App[maed app and server]
  Guest[Guest phone camera] -->|scans QR code and opens /m/slug| App
  App -->|reads and writes app data| DB[(Postgres database)]
  App -->|stores and serves logo, cover, item photos| Photos[(Cloud photo storage)]
  App -->|verifies sign-in and Google account| Auth[Better Auth + Google]
  App -->|sends scrubbed error reports| Errors[Sentry]
  App -->|records page views| Analytics[Vercel Analytics]
  App -->|renders QR cards and downloads| QR[QR generator]
```

- **The browser** shows the **Landing page**, the **Dashboard**, **Onboarding**, and the **Public menu**.
- **The server** checks who is signed in, validates changes, applies the product rules, and renders pages. It runs as one Next.js application hosted on Vercel.
- **The database** stores Owners, Venues, Menus, **Funnel events**, and auth sessions in Postgres.
- **Photo storage** is Vercel Blob. Browsers compress images before uploading, and the server stores them under the Venue's folder.
- **Better Auth** handles email/password and optional Google sign-in. The Owner signs in to one **Account** (the credentials) attached to one auth **User** behind the Venue.
- **The QR code** always encodes the permanent **Public link**. QR images and the **A6 card** are generated from that link.
- **Pilot measurement**: the server records exactly four **Funnel events** — `signup_complete`, `venue_created`, `first_publish`, and `qr_download` — with first-party **UTM attribution** when present. Page views and QR scans are not Funnel events; they live in Vercel Analytics, and `/m/demo` is filtered out.
- **Errors**: Sentry records errors and traces only; it is configured to strip personal details such as emails, cookies, query strings, and request bodies.

## Where things live

| Folder or file | What it is, in plain words |
| --- | --- |
| `app/` | Every page and endpoint a person can visit, grouped by surface — landing and legal pages, sign-in, onboarding, dashboard, public menu, and API endpoints — plus Server Actions that save owner changes. |
| `app/lib/` | Server-only helpers such as auth guards, upload and photo storage access, caching, funnel events, and public-menu rules. |
| `app/db/` | The database connection, the table definitions, and the helper that bumps a Venue's **Updated timestamp**. |
| `lib/` | Shared business rules used by both screen and server — slug rules, item and price rules, QR and A6 card generation, image compression, copy, and feedback message formatting. |
| `components/` | Visual building blocks: landing sections, the dashboard views and sheets, onboarding forms, and public-menu markup. |
| `drizzle/` | The database's history: committed SQL migrations and snapshots. |
| `tests/` | Automated checks: fast unit tests for rules and browser end-to-end tests for real journeys. |
| `docs/` | This guide, developer guides, decisions (ADRs), launch runbooks, and agent process docs. |
| `scripts/` | Maintenance helpers: the **Demo venue** seed and the documentation check. |
| `public/` | Static files such as demo item photos and app icons. |
| Root config files | Tooling settings for Next.js, TypeScript, linting, tests, styling, and deployment (for example `next.config.ts` and `package.json`). |

## Rules that matter and why

- **The Venue is the Menu.** Categories belong directly to a Venue and Items belong to Categories; adding separate menus later stays additive. See [ADR 0002](../adr/0002-venue-is-menu.md).
- **A Slug is permanent once a QR code can be printed.** First publish locks it. Deleting an account retires the Slug in a permanent tombstone so an old printed QR code can never point at a different restaurant. See [ADR 0001](../adr/0001-slug-permanence.md).
- **Account deletion is immediate and irreversible.** The safety mechanisms are re-authentication, typing `DELETE`, and offering **Unpublish** as the reversible choice. See [ADR 0003](../adr/0003-irreversible-account-deletion.md).
- **Sold out stays on the menu.** Availability off shows **Sold out**; the Item is not hidden, because guests still need to see what the restaurant offers.
- **Prices are exact.** They are stored in **Santim** (ETB × 100) and displayed without unnecessary trailing zeros.
- **One public Updated timestamp.** Any Venue, Category, Item, Tag, or photo change bumps it so guests know the menu is current.
- **The fixed Tags are Vegetarian, Vegan, Fasting, Spicy, and Gluten-free.** There are no custom tags in v1.
- **Reserved slugs cannot be claimed**, and **Retired slugs** never resolve to a Venue again.
- **Pilot metrics are limited.** Exactly four server-recorded Funnel events exist, `/m/demo` is excluded from analytics, and QR scans/page views never write Funnel events.

Exact definitions of every bold term live in [GLOSSARY.md](../../GLOSSARY.md). For how the code is organized, continue to [Architecture](../developers/architecture.md).
