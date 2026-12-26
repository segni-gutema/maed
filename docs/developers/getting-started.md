# Getting started

This is the single setup guide for local development. For product background start with [How maed works](../product/how-maed-works.md); for the full documentation map see [docs/README.md](../README.md).

## Prerequisites

- Node.js 24 (see `engines` in `package.json`).
- pnpm 12 (the repo pins `pnpm@12.21.0`).
- A local Postgres server.
- Chromium for Playwright E2E tests, installed once:

  ```bash
  pnpm exec playwright install chromium
  ```

## Environment variables

Copy `.env.example` to `.env` and fill in the required values. `.env` is ignored by git; `.env.example` is committed and documents safe placeholders.

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection used by the app runtime. Local example: `postgresql://maed@localhost:5432/maed`. |
| `DATABASE_URL_UNPOOLED` | Optional | Direct connection used by Drizzle migrations (`drizzle.config.ts`) and the demo seed (`scripts/seed-demo.ts`). Falls back to `DATABASE_URL` when unset. Set it when `DATABASE_URL` points at a pooler. |
| `BETTER_AUTH_SECRET` | Yes | Signs sessions and the account-deletion re-auth proofs. Generate with `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | Local default | App origin for auth. Local default is `http://localhost:3002`; on Vercel it falls back to the deployment URL. Set it explicitly for local and E2E. |
| `NEXT_PUBLIC_SITE_URL` | Local default | Canonical public origin used for **Public link**s, QR codes, metadata, and sitemap. Falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`, then `http://localhost:3002`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional | Google sign-in is enabled only when both are set. Leave both empty to work with email/password only. |
| `BLOB_READ_WRITE_TOKEN` | Required for uploads | Vercel Blob token for logo, cover, and item-photo uploads. Provided automatically by Vercel in deployed environments; not needed for unit tests or the stubbed E2E suite. |
| `BLOB_STORE_ID` | Optional | Blob store identifier when using Vercel OIDC credentials instead of a read/write token. |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional | Sentry is fully disabled when empty. |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Optional | Build-time Sentry source-map upload settings; leave empty locally. |
| `TEST_REVALIDATE_SECRET` | Test-only | Used by the E2E-only route `app/test-revalidate/page.tsx` with `E2E=1`; the E2E runner sets it automatically. |
| `TEST_DATABASE_URL` | Test-only | Disposable local test database for E2E; see `tests/README.md`. |
| `E2E_PORT`, `E2E_SKIP_BUILD`, `E2E_KEEP_DATABASE` | Test-only | Optional E2E runner overrides; see `tests/README.md`. |

`NEXT_PUBLIC_SENTRY_RELEASE` and `NEXT_PUBLIC_SENTRY_ENVIRONMENT` are injected by `next.config.ts` from Vercel build metadata; do not set them by hand.

## Setup

```bash
pnpm install
cp .env.example .env
# Edit .env and set DATABASE_URL and BETTER_AUTH_SECRET.
createdb maed
pnpm db:migrate
pnpm db:seed:demo
pnpm dev
```

Open `http://localhost:3002`. The seeded **Demo venue** is at `/m/demo`.

If `createdb` is unavailable, create the database through `psql`:

```bash
psql -d postgres -c 'create database "maed" owner "maed";'
```

## Database workflow

The schema lives in `app/db/schema/` and migrations are committed SQL under `drizzle/`.

| Task | Command |
| --- | --- |
| Generate a migration after editing schema files | `pnpm db:generate` |
| Apply committed migrations to the configured database | `pnpm db:migrate` |
| Check migration consistency | `pnpm db:check` |
| Seed or refresh the **Demo venue** | `pnpm db:seed:demo` |

Guidelines:

- Review generated SQL before committing it. Existing migrations include a database trigger that keeps `first_published_at` immutable; do not drop it.
- Never edit an applied migration; add a new migration instead.
- The demo seed is idempotent and refuses to run if the `demo` slug is owned, retired, or claimed by conflicting IDs. It creates no credential or session, so nobody can sign in as the demo.
- The test runner resets and migrates its own disposable database; it refuses non-loopback hosts or databases whose name lacks `test` or `e2e`.

## Everyday commands

| Task | Command |
| --- | --- |
| Dev server on port 3002 | `pnpm dev` |
| Unit tests | `pnpm test:unit` |
| E2E tests (builds app, starts server, drives Chromium) | `pnpm test:e2e` |
| Both test layers | `pnpm test` |
| Documentation reference check | `pnpm docs:check` |
| Lint | `pnpm lint` |
| Production build and start | `pnpm build`, then `pnpm start` |

E2E requires a disposable local Postgres database and does not use production services. The canonical guide for creating the test database, running one spec, the Blob stub, helpers, and artifacts is [tests/README.md](../../tests/README.md). See also [Testing](testing.md).

## Next steps

- [Architecture](architecture.md) — how routes, caching, auth, uploads, and telemetry fit together.
- [Data model](data-model.md) — entities and invariants.
- [Testing](testing.md) — what the test layers cover and how to choose where a change belongs.
