<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Working in this repo

Read the relevant guide before editing:

- `docs/developers/getting-started.md` — setup, env, database, migrations, and commands.
- `docs/developers/architecture.md` — routes, request flows, caching, and module boundaries.
- `docs/developers/data-model.md` — entities, invariants, lifecycle rules, and migrations.
- `docs/developers/testing.md` and `tests/README.md` — test layers, harness, and required coverage.
- `docs/product/how-maed-works.md` — plain-language product and repository overview.
- `docs/README.md` — full documentation map.

### Commands

| Purpose | Command |
| --- | --- |
| Install | `pnpm install` |
| Dev server (port 3002) | `pnpm dev` |
| Unit tests | `pnpm test:unit` |
| One unit test | `pnpm test:unit -- tests/unit/slug.test.ts` |
| E2E tests | `pnpm test:e2e` |
| One E2E test | `pnpm test:e2e -- tests/e2e/smoke.spec.ts` |
| Docs check | `pnpm docs:check` |
| Lint | `pnpm lint` |
| Build / production start | `pnpm build`, `pnpm start` |
| Generate / apply / check migrations | `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:check` |
| Seed demo venue | `pnpm db:seed:demo` |

E2E requires a separate local Postgres database named with `test` or `e2e` and Chromium installed; follow `tests/README.md`. There is no CI beyond Vercel.

### Non-negotiables

- Use `GLOSSARY.md` vocabulary in product language, UI copy, tests, and docs; do not drift to avoided synonyms. Keep `GLOSSARY.md` free of implementation details and add terms only when a domain decision is resolved.
- Honor the ADRs in `docs/adr/`: slug is locked after **First publish** and retired forever after deletion; the **Venue** is the **Menu** (no separate menu entity); **Account deletion** is immediate and irreversible with no grace period.
- Every venue, category, item, tag, or photo mutation bumps `venue.updated_at` with `touchVenue` inside the same transaction, then revalidates venue cache tags after commit (`revalidateVenueSafely` / best-effort wrappers). Public menu reads are cached; owner preview is uncached.
- `proxy.ts` is an optimistic cookie-only redirect, never the auth boundary. Pages and Server Actions verify the real session and venue ownership with `app/lib/guards.ts` (`requireDashboard`, `requireSession`, `requireActionSession`, `getOwnedVenue`).
- Prices are integer **Santim** (ETB × 100); tags are the fixed five-value enum; **Sold out** items remain visible on the public menu.
- All image writes/deletes go through `app/lib/blob.ts`. E2E runs use the Blob stub and must never touch real Blob credentials.
- Funnel events are only the four approved types, scheduled after the response via `app/lib/funnel.ts`, and never include email addresses. The public-menu read path has no funnel or analytics writes; page views and QR scans stay in Vercel Analytics, excluding `/m/demo`.
- Put pure business rules in `lib/` with unit tests; put server-only code under `app/lib/` or `app/db/` with `import "server-only"`. Add or update unit/E2E coverage for behavior changes; select by role, label, or visible text.
- Update affected docs in the same change and run `pnpm docs:check`. Source of truth: code and schema for implementation, `GLOSSARY.md` for terms, `docs/adr/` for decisions, `tests/README.md` for the test harness, `docs/runbooks/` for launch and operational checks.

## Agent skills

### Issue tracker

Issues live as GitHub issues in `segni-gutema/maed`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical roles, label strings equal to their names: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
