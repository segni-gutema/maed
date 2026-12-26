# maed documentation

Start with the entry point that matches what you need.

## Understand the product

- [How maed works](product/how-maed-works.md) — plain-language guide for non-technical readers: actors, journeys, system shape, repository map, and rules that matter.

## Work on the code

- [Getting started](developers/getting-started.md) — prerequisites, environment variables, database setup, migrations, demo seed, and local commands.
- [Architecture](developers/architecture.md) — runtime context, routes and surfaces, public-menu read path, dashboard mutation path, module boundaries, and cross-cutting seams.
- [Data model](developers/data-model.md) — entities, ownership, invariants, publish/slug lifecycle, funnel events, deletion transaction, and migrations.
- [Testing](developers/testing.md) — test layers, what to update when behavior changes, conventions, and orientation to the canonical test guide.
- [tests/README.md](../tests/README.md) — canonical details for test commands, test database setup, helpers, Blob stub, and artifacts.

## Agents and process

- [AGENTS.md](../AGENTS.md) — concise agent entry point: commands, constraints, and reading order.
- [docs/agents/domain.md](agents/domain.md) — how engineering skills consume the domain docs.
- [docs/agents/issue-tracker.md](agents/issue-tracker.md) — GitHub issue conventions and commands.
- [docs/agents/triage-labels.md](agents/triage-labels.md) — canonical triage label roles.

## Domain language and decisions

- [GLOSSARY.md](../GLOSSARY.md) — canonical product vocabulary.
- [ADR 0001: Slug permanence and retired slugs](adr/0001-slug-permanence.md)
- [ADR 0002: The venue is the menu](adr/0002-venue-is-menu.md)
- [ADR 0003: Account deletion is immediate and irreversible](adr/0003-irreversible-account-deletion.md)

## Operations and launch

- [Manual-only checks](runbooks/manual-checks.md)
- [Observability runbook notes](runbooks/observability.md)
- [Performance and accessibility budget notes](runbooks/performance-accessibility.md)

## Keeping docs accurate

Code, schema, [`GLOSSARY.md`](../GLOSSARY.md), ADRs, [`tests/README.md`](../tests/README.md), and runbooks are the sources of truth. Other docs explain and link to them rather than duplicating field-level details.

When behavior changes, update the affected docs in the same change and run `pnpm docs:check`. The check validates relative Markdown links and headings, inline-code repository paths, and `pnpm` script references; it lives in `scripts/check-docs.ts` and is also run by `pnpm test:unit`.
