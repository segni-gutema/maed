# maed

maed is an Ethiopia-first QR menu for independent restaurants. One **Owner** has one **Venue**; the **Venue** is the **Menu**; **Guests** reach the **Public menu** by scanning a **QR code**.

[Live demo](https://maedmenu.vercel.app/m/demo) · [Documentation index](docs/README.md)

## Start here

- **Understand the product (no code):** [docs/product/how-maed-works.md](docs/product/how-maed-works.md) — a five-minute plain-language guide to the people, journeys, rules, and repository layout.
- **Work on the code:** [docs/developers/getting-started.md](docs/developers/getting-started.md) to set up locally, then [architecture](docs/developers/architecture.md), [data model](docs/developers/data-model.md), and [testing](docs/developers/testing.md).
- **Agents:** [AGENTS.md](AGENTS.md) is the concise entry point with commands, constraints, and pointers to the detailed guides.
- **Domain language:** [GLOSSARY.md](GLOSSARY.md) is the single source for product terms. Decisions live in [docs/adr/](docs/adr/).
- **Tests:** [tests/README.md](tests/README.md) is the canonical guide to test commands, test database setup, helpers, and artifacts.

## Quick start

```bash
pnpm install
cp .env.example .env
# Fill in DATABASE_URL and BETTER_AUTH_SECRET; see getting-started for every variable.
createdb maed
pnpm db:migrate
pnpm db:seed:demo
pnpm dev
```

Open `http://localhost:3002`; the seeded **Demo venue** is at `/m/demo`.

## Repository map

| Path | What it contains |
| --- | --- |
| `app/` | Routes, pages, Server Actions, API handlers, and server-only helpers |
| `lib/` | Shared domain rules and pure helpers with unit tests |
| `components/` | Landing, dashboard, onboarding, and public-menu UI |
| `app/db/` | Database connection, Drizzle schema, and `touchVenue` |
| `drizzle/` | Committed SQL migrations |
| `tests/` | Vitest unit tests, Playwright E2E tests, and helpers |
| `docs/` | Product, developer, decision, runbook, and process docs |
| `scripts/` | Demo seed and documentation checks |

## Checks

```bash
pnpm lint
pnpm test:unit
pnpm test:e2e
pnpm docs:check
```

E2E requires a disposable local Postgres database and Chromium; follow [tests/README.md](tests/README.md). There is no CI beyond Vercel, so run the relevant checks locally before merging.
