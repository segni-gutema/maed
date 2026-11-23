# Drizzle + Neon production workflow for `maed`

Researched 2026-11-23 against the installed `drizzle-orm` / `drizzle-kit` **1.0.0-rc.6**, `pg` **8.23.1**, and the installed `next` **16.4.6** docs. Primary sources: the installed package source, the local Drizzle skill, and Neon / Vercel first-party docs.

## Executive summary

1. **Keep `drizzle-orm/node-postgres` + `pg`.** Vercel runs Fluid compute by default, which supports a global TCP pool. Neon's own Vercel guidance recommends a standard Postgres TCP driver with a pool for Fluid compute, not the HTTP driver.
2. **Use two connection strings.** `DATABASE_URL` is the **pooled** Neon URL (`-pooler` host) for the app; `DATABASE_URL_UNPOOLED` is the **direct** URL for migrations and admin work.
3. **Create one global pool, `max: 2`, short idle timeout, and `attachDatabasePool(pool)`** from `@vercel/functions` so idle connections close before Vercel suspends the instance.
4. **Generate migrations locally, apply them explicitly before deploying.** Do not use `drizzle-kit push` against production. Do not run migrations automatically inside the Vercel build.
5. **Drizzle 1.0 rc.6 already uses the new migration folder layout** (`drizzle/<timestamp>_<name>/migration.sql` + `snapshot.json`). It rejects the old `meta/_journal.json` layout. This is a real difference from most 0.x documentation.
6. **Neon Free is enough for the pilot but has hard limits:** 100 CU-hours/project/month, 1 GB Postgres storage, 5 GB egress, scale-to-zero after 5 minutes (cannot be disabled), 6-hour PITR, 1 manual snapshot. Cap autoscaling so a traffic spike cannot burn the monthly CU-hours.
7. **Put Neon and Vercel in the same region.** Neon `aws-eu-central-1` (Frankfurt) pairs with Vercel `fra1`; Hobby allows one function region.
8. **Cold starts are a few hundred milliseconds**, and the public menu is cached (Next.js Cache Components), so most reads never touch the DB. Cold-start risk is concentrated on cache misses and owner edits; test this against the 2.5 s / 4G acceptance criterion.
9. **Verify the restore path now, not at the end.** Free plan gives 6-hour point-in-time restore and one manual snapshot; the pilot acceptance criteria require a verified restore.
10. **`drizzle-kit migrate` records applied migrations in `drizzle.__drizzle_migrations` and runs pending migrations in one transaction.**

## 1. What is already in this repo

- `package.json`: `drizzle-orm` and `drizzle-kit` pinned to `1.0.0-rc.6`; `pg` 8.23.1; `@types/pg`; `dotenv`; `tsx`.
- `drizzle.config.ts`: `dialect: 'postgresql'`, schema glob `./app/db/schema/**/*.ts`, output `./drizzle`, credentials from `process.env.DATABASE_URL`.
- `app/db/schema/auth-schema.ts`: Better Auth tables (`user`, `session`, `account`, `verification`) with indexes and cascade FKs.
- `app/db/index.ts`: `drizzle(process.env.DATABASE_URL!)`, which creates a `pg.Pool` internally on every module evaluation.
- No `drizzle/` migrations folder yet.

The current `app/db/index.ts` is fine for a single local process, but on Vercel it creates a fresh pool per cold instance and has no lifecycle hook, and in dev it creates a new pool on every hot reload. Replace it with the singleton below.

## 2. Driver and pool for Vercel Fluid compute

Vercel functions run on Fluid compute by default for new projects, and a single instance can serve concurrent requests from shared global state. Neon's Vercel guidance therefore recommends a standard TCP driver (`pg`) with a pool, rather than `@neondatabase/serverless` HTTP, because the pool pays the connection setup cost once per warm instance.

```ts
// app/db/index.ts
import "dotenv/config";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };

const pool =
  globalForDb.pool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 2,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
}

attachDatabasePool(pool);

export const db = drizzle({ client: pool, schema });
export default db;
```

Why these values:

- **`max: 2`** matches Neon's serverless guidance (1–2 connections per instance) and Vercel's advice not to use `max: 1`, which harms concurrency in Fluid compute. PgBouncer multiplexes the real connections.
- **`idleTimeoutMillis: 5_000`** lets `attachDatabasePool` release connections quickly before suspension. The helper reads this value from the pool options.
- **`connectionTimeoutMillis: 10_000`** absorbs a Neon cold start, which is typically a few hundred milliseconds but can be longer with network distance.
- **`attachDatabasePool`** is a no-op outside Vercel (it returns early unless `VERCEL_URL` and `VERCEL_REGION` are set), so local dev and tests are unaffected.
- Passing `schema` enables `db.query.*` relational queries; plain `select` works with or without it. Keeping it means one client type for the whole app.

`attachDatabasePool` is exported from the package root in `@vercel/functions` 3.x. The package is not currently installed; add `@vercel/functions` (currently 3.11.3) to dependencies when this code lands.

### Transactions

`pg` supports real transactions, which the app needs for multi-table writes (for example creating a venue + first category, or deleting a category and its items):

```ts
await db.transaction(async (tx) => {
  // ...
});
```

This is a reason to keep TCP `pg` rather than the HTTP driver, which does not support interactive transactions.

### Pooled vs direct connection strings

Neon runs PgBouncer in transaction mode behind the `-pooler` hostname. It accepts up to 10,000 client connections and multiplexes them into `max_connections` server connections. Transaction mode does not support session-level `SET`, `LISTEN/NOTIFY`, temporary tables with `PRESERVE`, or SQL-level `PREPARE`/`DEALLOCATE`. The app does not use any of those. Protocol-level prepared statements are supported.

Use the pooled string for all app traffic and the direct string for migrations:

```bash
# App (Vercel, local dev against Neon)
DATABASE_URL=postgresql://user:pass@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require

# Migrations only (local machine, CI)
DATABASE_URL_UNPOOLED=postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

On Vercel, set both variables for Production (and Preview if previews use a database). Locally, keep both in `.env`; for local Postgres they can be identical.

## 3. Migration workflow

### Generate locally (offline)

`drizzle-kit generate` reads the schema and writes a migration folder. It does not need a database connection, but the config still loads `DATABASE_URL`, so `.env` must exist.

```bash
pnpm drizzle-kit generate
```

Verified in a throwaway worktree against the current schema:

```json
{"status":"ok","dialect":"postgresql","migration_path":"drizzle/20261123065223_daffy_rockslide/migration.sql"}
```

The folder layout in rc.6 is:

```text
drizzle/
  20261123065223_daffy_rockslide/
    migration.sql
    snapshot.json
```

There is **no** `meta/_journal.json`. The installed migrator explicitly throws if it finds one:

> `We detected that you have old drizzle-kit migration folders. You must upgrade drizzle-kit and run "drizzle-kit up"`

A second `generate` with no schema change returned `{"status":"no_changes","dialect":"postgresql"}`, and `drizzle-kit check` returned `{"status":"ok","dialect":"postgresql"}`. Commit every migration folder, especially the first base snapshot; later snapshots are deltas and depend on their parents.

### Apply to production

Point the config at the direct URL when present, with a local fallback:

```ts
// drizzle.config.ts
import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  schema: "./app/db/schema/**/*.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL!,
  },
});
```

Add scripts:

```json
{
  "scripts": {
    "db:generate": "drizzle-kit generate",
    "db:check": "drizzle-kit check",
    "db:migrate": "drizzle-kit migrate"
  }
}
```

Run migrations **before** deploying the code that needs the new schema:

```bash
DATABASE_URL_UNPOOLED="postgresql://...direct..." pnpm db:migrate
```

What `drizzle-kit migrate` does in rc.6 (verified from `drizzle-orm/up-migrations/pg-program.js`):

- Creates schema `drizzle` and table `drizzle.__drizzle_migrations` if missing.
- Reads all local migration folders in folder-name order.
- Selects only migrations whose hash is not already recorded.
- Applies all pending migrations **in one transaction**.
- Records each migration with its hash, folder timestamp, name, and `applied_at`.

Because it is one transaction, a failed migration leaves the database unchanged. Because it is explicit, it is safe to run from a laptop or a single CI job.

### Why not `drizzle-kit push` in production

`push` diffs the live database and executes DDL directly. It is convenient for local iteration but has no migration history, cannot be reviewed, and can return `missing_hints` for destructive changes. The repo should use `push` only for disposable local databases, if at all. Production uses `generate` + `migrate`.

### Why not migrate during the Vercel build

A Vercel build can run concurrently (multiple deployments, retries), and the build environment is not a controlled migration runner. Two migrations racing can deadlock or partially apply. Run migrations as a deliberate step before deployment. For a solo pilot, a manual `pnpm db:migrate` is enough; if this becomes routine, add one GitHub Actions job gated on `main`.

### rc.6 caveats

- Drizzle 1.0 is a **release candidate**. Pin exact versions (already done) and read the rc release notes before upgrading.
- The migration folder format is new. Any tutorial, script, or tool that assumes `drizzle/meta/_journal.json` is stale.
- `drizzle-kit migrate` has no `--output json` flag in rc.6 (only `generate`, `push`, `check`, `export` do). Use the exit code and stderr.
- Better Auth's Drizzle adapter compatibility with rc.6 is verified separately in the auth research ticket.

## 4. Neon Free plan: limits and what they mean

From Neon's plan page (2026-11-18):

| Limit | Free plan | Consequence for `maed` |
| --- | --- | --- |
| Compute | 100 CU-hours/project/month | A 0.25 CU compute can run 400 h/month; at 0.5 CU, 200 h. Cap autoscaling so a burst cannot exhaust it. |
| Storage | 1 GB/project (20 GB account cap) | Menu text + a few hundred compressed photos is far below 1 GB. Photos live in Vercel Blob, not Postgres. |
| Egress | 5 GB/project/month | Menu JSON/HTML is tiny; image traffic goes through Vercel Blob. |
| Scale to zero | After 5 min; cannot disable | First query after idle pays a cold start. |
| Autoscaling | Up to 2 CU | Set a low max (0.5 CU or fixed 0.25 CU) for the pilot. |
| Instant restore | 6 h history, up to 1 GB changes | Enough for a bad edit or delete during service; not a long-term backup. |
| Manual snapshots | 1 | Take one before the pilot and before risky changes. |
| Monitoring | 1 day | Enough to spot a spike the next day, not historical trends. |

If the project runs out of CU-hours or egress, Neon suspends the compute and connections fail until the next billing period or an upgrade. That would take the public menu down, so the pilot needs a compute cap that is comfortably inside the allowance and a usage check during the four weeks.

**Recommendation:** create the project in `aws-eu-central-1` (Frankfurt), set the compute to a fixed 0.25 CU or autoscaling min 0.25 / max 0.5 CU, and keep scale-to-zero on. Do not add a keepalive cron; it spends CU-hours to hide a cold start that caching already mostly avoids.

## 5. Latency and the 2.5 s / 4G acceptance criterion

Neon activates a suspended compute in "a few hundred milliseconds" (Neon's connection-latency doc), before network distance and TLS. Vercel `fra1` to Neon Frankfurt is a short hop; the default Vercel region `iad1` (Washington, D.C.) to Frankfurt is not.

The public menu should be cached with Next.js Cache Components (`"use cache"` + `cacheLife` + `cacheTag`), so a scan is served from the Vercel cache and does not touch Neon at all on a hit. That makes the common path independent of Neon cold starts. The DB is touched on:

- the first request after a deploy or cache expiry,
- a request after an owner edit invalidates the tag,
- the dashboard (always dynamic/per-user).

Test the worst case explicitly: leave the site idle for >5 minutes, then load `/m/[slug]` on a throttled 4G profile with Neon suspended, and measure. If that misses 2.5 s, options are: raise the compute minimum (costs CU-hours), reduce the cache lifetime so the menu is warmer, or accept that the first scan after idle is slower while subsequent scans are fast. Do not raise the compute to 2 CU just for cold starts; the monthly allowance is the binding constraint.

## 6. Backups and the restore drill

The acceptance criteria require a **verified restore**. On Free:

1. Take a manual snapshot before the pilot (`Neon Console → Branches → Snapshot`), and one before any destructive schema change.
2. For a data mistake during service, use **Instant restore** to a point in time within the last 6 hours (up to 1 GB of changes). Restore creates a new branch; verify the data there before switching the app.
3. For a full copy, `pg_dump` using the **direct** URL (PgBouncer transaction mode breaks `pg_dump`'s `SET` statements).
4. Record the drill: date, what was restored, how long it took, and the verification query. The runbook ticket (#14) should link that record.

A manual snapshot is not a scheduled backup. For the pilot, the combination of 6-hour PITR + one pre-pilot snapshot + a local `pg_dump` is adequate; do not claim more than that in the privacy/terms copy.

## 7. Region choice

- Neon project: **`aws-eu-central-1` (Frankfurt)**. It is the closest Neon region to Ethiopia with full product availability, and it cannot be changed after project creation.
- Vercel functions: **`fra1` (Frankfurt)**. Hobby allows a single function region; the default is `iad1`, so set it explicitly in the project settings or `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["fra1"],
  "fluid": true
}
```

`fluid: true` is already the default for new projects, but keeping it explicit documents the assumption.

## 8. Operator checklist

Before the first production deploy:

- [ ] Create the Neon project in `aws-eu-central-1`, database `neondb` (or `maed`), role with a strong password.
- [ ] Copy both connection strings: pooled and direct.
- [ ] Set `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) locally and in Vercel Production.
- [ ] Add the `db:generate`, `db:check`, `db:migrate` scripts and change `drizzle.config.ts` to prefer `DATABASE_URL_UNPOOLED`.
- [ ] Generate the first migration, inspect `migration.sql`, and commit the whole `drizzle/` folder.
- [ ] Run `pnpm db:migrate` against Neon; confirm `drizzle.__drizzle_migrations` has one row and the auth tables exist.
- [ ] Set the Vercel function region to `fra1`.
- [ ] Take a manual Neon snapshot and record its id.
- [ ] Run the restore drill on a scratch branch and write it down.
- [ ] After deploy: check `/api/auth/ok` or a sign-in, then publish a test venue and scan the QR on a phone.

## Sources

- Installed `drizzle-kit` 1.0.0-rc.6 (`pnpm exec drizzle-kit ...`), `drizzle-orm` 1.0.0-rc.6 source: `node_modules/drizzle-orm/migrator.js`, `node_modules/drizzle-orm/up-migrations/pg-program.js`, `node_modules/drizzle-orm/node-postgres/driver.d.ts`.
- Local Drizzle skill: `.agents/skills/drizzle/migrations.md`, `generate.md`, `push.md`, `hints.md`.
- Repo: `drizzle.config.ts`, `app/db/index.ts`, `app/db/schema/auth-schema.ts`, `package.json`.
- Neon, “Schema migration with Drizzle ORM”: https://neon.com/docs/guides/drizzle-migrations
- Neon, “Connection pooling”: https://neon.com/docs/connect/connection-pooling
- Neon, “Using Neon from highly elastic serverless platforms”: https://neon.com/docs/guides/serverless-connection-pooling
- Neon, “Connecting to Neon from Vercel”: https://neon.com/docs/guides/vercel-connection-methods
- Neon, “Connect Vercel and Neon manually”: https://neon.com/docs/guides/vercel-manual
- Neon, “Plans”: https://neon.com/docs/introduction/plans
- Neon, “Connection latency and timeouts”: https://neon.com/docs/connect/connection-latency
- Neon, “Regions”: https://neon.com/docs/introduction/regions
- Vercel, “Connection pooling with Vercel Functions”: https://vercel.com/guides/connection-pooling-with-functions
- Vercel, “Fluid compute”: https://vercel.com/docs/functions/fluid-compute
- Vercel, “Configuring regions for Vercel Functions”: https://vercel.com/docs/functions/configuring-functions/region
- `@vercel/functions` 3.11.3: https://unpkg.com/@vercel/functions@3.11.3/db-connections/index.d.ts
