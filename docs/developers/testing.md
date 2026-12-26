# Testing

[tests/README.md](../../tests/README.md) is the canonical guide to test commands, test database setup, the Blob stub, fixtures, and failure artifacts. This page explains how to choose the right layer and what to update when behavior changes.

## Test layers

| Layer | Location | Runner | Scope |
| --- | --- | --- | --- |
| Unit | `tests/unit/` | Vitest (`pnpm test:unit`) | Pure helpers in `lib/` and config predicates; no database or browser. Includes the documentation reference check. |
| End-to-end | `tests/e2e/` | Playwright through `tests/e2e/run.ts` (`pnpm test:e2e`) | Builds the production app, starts it against a disposable local Postgres database, drives Chromium, and stubs Vercel Blob. |

Run both with `pnpm test` (unit first).

## Unit tests

- Vitest runs in Node (`vitest.config.mts`) over `tests/unit/**/*.test.ts`.
- Cover pure/domain logic: slug rules, item/category validation and formatting, sort order, price formatting, QR/Qr card helpers, UTM parsing, funnel metadata, account deletion HMAC proofs, Google re-auth claims, settings/password rules, safe return paths, request paths, feedback formatting, analytics demo filtering, Sentry config/scrubbing, image validation, session-expiry shapes, and `docs:check`.
- Keep unit tests deterministic and fast; avoid tapping real Postgres, network, or production services.
- Run one file:

  ```bash
  pnpm test:unit -- tests/unit/slug.test.ts
  ```

## End-to-end tests

- `tests/e2e/run.ts` guards the test database (loopback host, database name contains `test` or `e2e`, not the app database), resets and migrates it, builds and starts the app on port 3100 by default, then runs Playwright.
- `tests/README.md` covers creating `maed_test`, setting `TEST_DATABASE_URL`, skipping the build with `E2E_SKIP_BUILD=1`, keeping data with `E2E_KEEP_DATABASE=1`, running one spec, and where failure traces/reports/server logs land.
- The Blob stub is always used for E2E: real Blob credentials are stripped and `app/lib/blob.ts` returns deterministic URLs, logs deletion attempts, and skips network health calls.
- Browser specs cover the landing page, brand foundation, auth/first-run, onboarding steps 2 and 3, category and item management, item photos, publish, preview, public menu, QR, settings, account deletion, session expiry, feedback, observability hooks, demo seed, smoke, and performance/accessibility budgets.
- Tests select by role, label, or visible text; add a test id only when no accessible name exists. Do not select by CSS class or generated markup.
- Each test creates its own owner and unique slug where possible; do not rely on test order. Use helper assertions for product-contract rows (funnel events, retired slugs, publish state, item counts) and UI assertions for visible behavior.
- Run one spec:

  ```bash
  pnpm test:e2e -- tests/e2e/smoke.spec.ts
  ```

## What to update when you change behavior

| Change | Tests to add or update |
| --- | --- |
| Pure rule or helper in `lib/` (pricing, slug validation, formatting, metadata, HMAC, etc.) | Unit test in `tests/unit/` |
| Owner-visible journey or form behavior (onboarding, menu editing, publish, QR, settings, deletion) | E2E spec in `tests/e2e/`; unit test for any extracted pure helper |
| Database contract (funnel event row, retired slug, publish timestamps, deletion cleanup) | Helper assertions in the relevant E2E spec via `tests/helpers/` |
| Docs, links, examples, or commands | `pnpm docs:check` (also run by `pnpm test:unit`) |
| Manual-only checks (Google consent, real phone scan, print shop PDF, real 4G, platform settings, restore drill) | Record in `docs/runbooks/manual-checks.md`; do not fake them in automated tests |

## Conventions and guardrails

- Keep tests independent of production services, real email, Google OAuth, and real Blob credentials.
- Use fixtures in `tests/helpers/` for owners, sessions, venues, slugs, menu data, and database queries; prefer unique owners/slugs and reserve `resetDatabase()` for specs asserting global state.
- E2E runs with one worker (`workers: 1`) for determinism while the app is small.
- There is no CI beyond Vercel: run the relevant checks locally before merging. On failure, inspect the Playwright trace/report and `tests/e2e/.artifacts/server.log`; a failing run leaves test data in place for debugging and the next run resets it.
- Do not add automated coverage for the manual-only launch checks; those are tracked in `docs/runbooks/manual-checks.md` and `docs/runbooks/performance-accessibility.md`.
