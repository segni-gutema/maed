# Architecture

This document explains the shape of the running system, its routes, and the main request flows. Setup details live in [Getting started](getting-started.md); entities and invariants live in [Data model](data-model.md).

## Runtime context

maed is a Next.js 16 App Router application (React 19) deployed on Vercel with Cache Components and partial prefetching enabled in `next.config.ts`.

```mermaid
flowchart LR
  Owner[Owner browser] --> App[Next.js app on Vercel]
  Guest[Guest browser] --> App
  App -->|Drizzle ORM over pg| DB[(Postgres)]
  App -->|uploads and deletes| Blob[Vercel Blob]
  App -->|sessions and OAuth| Auth[Better Auth + optional Google]
  App -->|scrubbed errors and traces| Sentry[Sentry]
  App -->|page views, demo excluded| Analytics[Vercel Analytics]
  App -->|SVG, PNG, A6 card| QR[QR and sharp rendering]
```

- **Next.js / React** — App Router pages, Route Handlers, Server Actions, and Cache Components.
- **Postgres + Drizzle ORM** — data store in `app/db/`; migrations in `drizzle/`.
- **Vercel Blob** — logo, cover, and item-photo storage through `app/lib/blob.ts`.
- **Better Auth** — email/password plus optional Google sign-in; auth tables and database-backed rate limits live in Postgres.
- **Sentry** — errors and traces only when `NEXT_PUBLIC_SENTRY_DSN` is set; events are scrubbed in `lib/sentry-scrub.ts`.
- **Vercel Analytics** — page views, excluding the **Demo venue**.
- **QR generation** — `lib/qr.ts` (SVG/PNG) and `lib/qr-card.ts` (A6 card via `sharp`).

Next.js 16 differs from older App Router conventions. Before changing framework behavior, read the guides in `node_modules/next/dist/docs/` as warned in [AGENTS.md](../../AGENTS.md).

## Routes and surfaces

| Route | Kind | Purpose |
| --- | --- | --- |
| `/` | Page | **Landing page**. Marketing sections, pricing, FAQ, and live demo link. |
| `/privacy`, `/terms` | Pages | Legal pages inside the `(site)` layout. |
| `/account-deleted` | Page | Confirmation shown after **Account deletion**; noindex. |
| `/sign-in` | Page | Email/password and optional Google sign-in; accepts a safe `next` return path and redirects already signed-in owners to onboarding or dashboard. |
| `/onboarding/step1` | Page | Required gate: creates the owner's one **Venue** (name + **Slug**). Once a venue exists, redirects to `/dashboard`. |
| `/onboarding/step2` | Page | Optional branding: **Logo**, **Cover**, address, phone, Instagram. |
| `/onboarding/step3` | Page | Optional first **Category** and **Item**. |
| `/dashboard` | Page | **Home tab**: draft checklist or published status. |
| `/dashboard/menu` | Page | **Menu tab**: **Categories** list and creation. |
| `/dashboard/menu/[categoryId]` | Page | **Items** within a category. |
| `/dashboard/menu/[categoryId]/new` | Page | New **Item** editor. |
| `/dashboard/menu/[categoryId]/[itemId]` | Page | Existing **Item** editor. |
| `/dashboard/preview` | Page | Owner **Preview** of the exact **Public menu**, including unpublished venues; uses an uncached read. |
| `/dashboard/qr` | Page | **QR tab**: locked until published; A6 portrait/landscape preview and **QR download** buttons. |
| `/dashboard/settings` | Page | **Settings tab**: venue details and branding, password, and **Danger zone** (unpublish, account deletion). |
| `/m/[slug]` | Route Handler | Public **Public menu** gate. Validates slug format, checks venue/retired/unpublished status, returns a branded HTML 404 with status 404 before streaming, otherwise forwards to `/m-view/[slug]` while keeping the `/m/<slug>` URL. |
| `/m-view/[slug]` | Page | Renders the cached **Public menu** (or published-empty state) and metadata. Internal render target for `/m/[slug]`. |
| `/api/auth/[...all]` | Route Handler | Better Auth handler (`toNextJsHandler`). |
| `/api/health` | Route Handler | Checks Postgres and Blob; returns 200 only when both are healthy. Not intended for UptimeRobot polling (see `docs/runbooks/observability.md`). |
| `/api/onboarding/upload` | Route Handler | Authenticated image upload seam for onboarding branding and item photos; resolves the venue from the session. |
| `/api/slug/check` | Route Handler | Advisory slug availability check with `cache-control: no-store`. Every write repeats the check server-side. |
| `/dashboard/qr/download/[format]` | Route Handler | Streams QR downloads for `a6` (orientation query), `svg`, and `png`; requires session, owned venue, and published state. |
| `/test-revalidate` | Page | E2E-only revalidation exercise; available only when `E2E=1` and the secret matches. |

Supporting route files:

- `proxy.ts` matches `/dashboard/:path*` and performs an optimistic cookie-only redirect to `/sign-in`. It makes no database call and is **not** the auth boundary.
- `app/robots.ts` and `app/sitemap.ts` expose crawl rules and published menu URLs using `siteUrl()`.
- `app/globals.css` and `app/layout.tsx` own the design tokens, fonts (DM Sans, Playfair Display, Noto Sans Ethiopic), metadata, and analytics.
- Route-level `loading.tsx`, `error.tsx`, and `not-found.tsx` files provide skeletons, error boundaries, and branded 404s.
- The dashboard and onboarding layouts read request-time session/venue state and mark `export const instant = false`; request-time data is never baked into a cached shell.

```mermaid
sequenceDiagram
  autonumber
  participant Owner as Owner browser
  participant Page as Dashboard route
  participant Action as Server Action
  participant DB as Postgres
  participant Cache as Next cache tags
  participant Blob as Vercel Blob

  Owner->>Page: Submit edit
  Page->>Action: Call server action
  Action->>Action: requireDashboard / requireActionSession
  Action->>DB: Owned venue lookup + validation
  Action->>DB: Transaction: write + touchVenue(updated_at)
  Action->>Cache: updateTag venue + venue-index after commit
  Action->>Blob: Best-effort delete replaced photo
  Action-->>Owner: Typed result
```

## Request flows

### Guest read path (`/m/<slug>`)

1. `app/m/[slug]/route.ts` hands the request to `menuGateResponse` in `app/lib/public-menu/gate.ts`.
2. The gate checks the slug pattern, then calls `lookupSlug(slug)` in `app/lib/slug-lookup.ts`.
3. Missing venue or retired slug → branded "unknown" HTML 404. Unpublished venue → branded "unavailable" HTML 404. Both are real 404 statuses emitted before streaming. Neither page reveals the venue name.
4. A published venue is forwarded to `/m-view/[slug]`, preserving the browser's `/m/<slug>` URL and status.
5. `app/m-view/[slug]/page.tsx` reads `getPublishedMenu(slug)` from `app/lib/public-menu/menu.ts`:
   - reads the venue's `updatedAt` revision before entering the cached scope and passes it as a cache key argument;
   - inside `"use cache"` with `cacheLife("hours")`, tags the result with `venue:<id>` and a revision-specific tag;
   - loads categories/items ordered by dense sort order and filters out empty categories.
6. Empty visible menu renders `PublishedEmpty`; otherwise `PublicMenu` renders server-side. The public menu has no interactive client runtime beyond framework scripts and Vercel Analytics, protecting the first-load budget.
7. The public read path does not write **Funnel events** or analytics events.

### Owner mutation path

1. Client components call Server Actions in `app/dashboard/**/actions.ts`, `app/dashboard/publish-actions.ts`, `app/dashboard/settings/actions.ts`, `app/dashboard/settings/delete-account-actions.ts`, and `app/onboarding/actions.ts`.
2. Every action verifies the real session: page-like mutations use `requireDashboard`, item mutations use `requireActionSession` (which returns a typed `SessionExpiredResult` so clients can preserve drafts), and onboarding/settings actions use `requireSession` plus checks of `getOwnedVenue`.
3. Inputs are validated with Zod and shared domain helpers in `lib/`. Ownership of the target category/item/venue is checked before writing.
4. Writes happen in a transaction and call `touchVenue(venueId, tx)` in the same transaction. `touchVenue` bumps `venue.updated_at`, which both updates the public **Updated timestamp** and changes the cached public-menu revision.
5. After commit, actions revalidate cache tags through `revalidateVenue` / `revalidateVenueSafely` (`updateTag` for `venue:<id>` and `venue-index`). A failed tag update is logged and never reports an already-committed save as failed; the next request refreshes on its own.
6. Cleanup and side effects are best-effort: replaced/deleted photos are removed from Blob after commit; **Funnel events** are scheduled with `after()` so they never block the response.
7. `publishVenueAction` atomically claims **First publish** by updating only where `first_published_at IS NULL` and requires at least one item; `unpublishVenueAction` clears `published_at` while keeping `first_published_at`; republish only refreshes `published_at`.

## Module boundaries

| Location | Responsibility |
| --- | --- |
| `app/` | Routes, layouts, pages, route handlers, Server Actions, and route-local components/config. |
| `app/lib/` | Server-only seams: `auth.ts`, `guards.ts`, `action-session.ts`, `auth-accounts.ts`, `blob.ts`, `funnel.ts`, `utm-actions.ts`, `slug-availability.ts`, `slug-lookup.ts`, `public-menu/`. Keep `import "server-only"` on server helpers. |
| `app/db/` | Pooled Drizzle client and schema exports (`index.ts`), schema files, relations, and `touchVenue` in `touch-venue.ts`. |
| `lib/` | Pure or shared domain helpers imported by both server and client: `copy.ts`, `slug.ts`, `reserved-slugs.ts`, `category.ts`, `item.ts`, `item-draft.ts`, `item-upload.ts`, `settings.ts`, `sort-order.ts`, `image.ts`, `qr.ts`, `qr-card.ts`, `account-deletion.ts`, `google-reauth.ts`, `reauth-throttle.ts`, `session-expired.ts`, `request-path.ts`, `safe-next.ts`, `utm.ts`, `funnel-metadata.ts`, `sentry-scrub.ts`, `analytics.ts`, `feedback.ts`. |
| `components/` | UI components: landing sections, dashboard views/sheets/editors, onboarding forms, public menu, auth form, analytics and UTM capture. |
| `scripts/` | `seed-demo.ts` (idempotent **Demo venue** seed) and `check-docs.ts` (docs reference check). |
| `tests/` | Vitest unit tests in `tests/unit/`, Playwright specs and runner in `tests/e2e/`, and shared fixtures in `tests/helpers/`. |

Rules of thumb:

- Pure rules belong in `lib/` so client and server cannot drift, and so Vitest can test them without a database.
- Secrets, database access, `cookies()`/`headers()`, Blob access, and Better Auth calls stay server-only in `app/`.
- Shared test seams (Blob stub, guard checks) should not be bypassed by feature code.

## Cross-cutting seams

### Auth, sessions, and guards

- Better Auth uses the Drizzle adapter with auth tables from `app/db/schema/auth-schema.ts`.
- Sessions expire after 30 days, refresh at most once per day, and have a one-day fresh age. Database rate limits apply globally and per sensitive endpoint (`/sign-in/email`, `/sign-up/email`, `/sign-in/social`, `/change-password`).
- `proxy.ts` redirects missing cookies optimistically; the dashboard layout, pages, and Server Actions perform the real session and ownership checks with `app/lib/guards.ts`.
- Account deletion requires re-authentication: password (throttled to 5 failures per 15 minutes) or Google provider evidence verified from a recently issued ID token (`lib/google-reauth.ts`), then a short-lived HMAC proof cookie bound to user and session (`lib/account-deletion.ts`), plus typing `DELETE`.

### Slug lifecycle

- Format/normalization live in `lib/slug.ts`; reserved words live in `lib/reserved-slugs.ts`.
- `app/lib/slug-availability.ts` is the single availability source of truth; `/api/slug/check` only gives fast advisory feedback.
- Slug is locked after **First publish** (`first_published_at`), enforced by actions and the public-facing UI.
- **Account deletion** inserts the slug into `retired_slug` in the same transaction as venue deletion; `lookupSlug` treats retired slugs as unknown.
- Database constraints: unique slug, format/length check, foreign keys, and an immutable `first_published_at` trigger.

### Caching and revalidation

- Public menu reads use `"use cache"`, `cacheLife("hours")`, and cache tags per venue plus a venue revision key derived from `venue.updated_at`.
- Owner preview uses `getVenueMenu`, which is deliberately uncached and reads the latest saved menu.
- Mutations revalidate after commit through `revalidateVenue` / `revalidateVenueSafely` in `app/lib/public-menu/actions.ts`.
- Seeding or direct database updates bump `venue.updated_at`, which changes the revision and invalidates cached reads without needing a Server Action.

### Images and Blob

- Browser pipeline in `lib/image.ts`: JPEG/PNG/WebP up to 10 MB input; compress to WebP at most 1600 px on the long edge, targeting about 800 KB; preserve EXIF orientation and strip metadata.
- `POST /api/onboarding/upload` requires a session and owned venue; writes to `venues/<venueId>/...webp` through `app/lib/blob.ts`.
- `app/lib/blob.ts` is the single Blob seam. When `BLOB_TEST_STUB=1`, uploads return deterministic URLs under the app origin, deletions log `[blob-stub] delete ...`, and health checks skip network calls. The E2E runner strips real Blob credentials.
- Blob cleanup is best-effort after database commit; orphaned blobs are logged and accepted.

### Funnel events and UTM attribution

- Exactly four **Funnel events** exist: `signup_complete`, `venue_created`, `first_publish`, and `qr_download` (see `app/db/schema/funnel.ts`).
- Writes are scheduled after the response with `after()` in `app/lib/funnel.ts` and never block or fail the owner's action.
- Metadata is limited by `lib/funnel-metadata.ts` to approved fields (auth method, slug, first-publish counts, QR format, and five UTM fields); email addresses are never accepted.
- `components/utm-capture.tsx` stores campaign parameters in the 30-day first-party `maed_utm` cookie through `app/lib/utm-actions.ts`; `app/lib/funnel.ts` reads it server-side.
- Page views and QR scans live in Vercel Analytics, not the database. `lib/analytics.ts` filters `/m/demo` out before events are sent.

### Observability and privacy

- Sentry configuration is shared from `sentry.shared.ts`, registered by `instrumentation.ts` for Node/edge and lazily loaded by `instrumentation-client.ts` on the browser.
- When `NEXT_PUBLIC_SENTRY_DSN` is empty, Sentry stays disabled; browser code only loads the SDK when needed on guest surfaces to protect the public-menu JS budget.
- The policy is errors at 100% and traces at 10%. Replay, profiling, and Sentry Logs are off because their integrations are not installed.
- `lib/sentry-scrub.ts` disables every `dataCollection` category and strips user, request, extra, disallowed contexts, query strings, email addresses, and stack-frame variables in `beforeSend`, `beforeSendTransaction`, and `beforeBreadcrumb`.
- Browser envelopes use the `/monitoring` tunnel configured in `next.config.ts`.
- `/api/health` checks the database and Blob; see `docs/runbooks/observability.md` for monitoring guidance and `docs/runbooks/performance-accessibility.md` for the performance/accessibility budgets.
