# Pilot launch runbook

**Status:** approved on [#14](https://github.com/segni-gutema/maed/issues/14) — 26 November 2026.
**Operator:** Segni Gutema (individual).
**Launch:** Monday 7 December 2026 (soft target; build-readiness gate 1 December).
**Pilot:** 7 December 2026 – 3 January 2027.
**Public URL:** <https://maedmenu.vercel.app> (fallback `maedapp.vercel.app`).
**Scope contract:** [#2](https://github.com/segni-gutema/maed/issues/2).

This is the repeatable sequence for taking `maed` from a local checkout to the live pilot, operating it through the pilot, and closing the pilot with a go/no-go decision. It assumes the build is complete and the four funnel events, demo seed, and public menu are implemented.

> **Schedule amendment (26 November 2026):** this runbook moves the launch from 11 January 2027 to 7 December 2026 and the pilot to 7 December 2026 – 3 January 2027. The build completes on 1 December; the pre-launch sequence starts the next day. The four acceptance criteria and the rest of the V1 scope contract (#2) are unchanged. The approved marketing/legal copy (#11) was updated to the same dates in commit `d8c2ef0`. The amendment is recorded on #2.
>
> **Launch posture:** 7 December is a soft target. The 1 December build-readiness gate decides whether the sequence starts. If the gate is missed, move the launch to the next viable date; keep the same sequence and do not compress the venue, print, or device-test steps.

---

## 0. Quick reference

| Task | Command / action |
|---|---|
| Local database | `createdb maed_dev` |
| Generate migration | `pnpm db:generate` |
| Check migration history | `pnpm db:check` |
| Apply migration (target chosen by env) | `DATABASE_URL_UNPOOLED='…' pnpm db:migrate` |
| Seed the demo venue | `DATABASE_URL_UNPOOLED='…' pnpm db:seed:demo` |
| Local dev server | `pnpm dev` → <http://localhost:3002> |
| Production health check (manual) | `curl -s https://maedmenu.vercel.app/api/health` |
| Vercel rollback | Dashboard → Deployments → previous production deployment → **Instant Rollback** |
| Neon restore | Console → Project `restless-sea-29405268` → Branches → `production` → **Restore** |

Never run `drizzle-kit push` against preview or production. Never run migrations inside the Vercel build.

---

## 1. Environments

| Dimension | Local | Preview | Production |
|---|---|---|---|
| **Purpose** | Day-to-day development | Test a branch or PR with a realistic database | The live pilot |
| **URL** | `http://localhost:3002` | `https://<deployment>.vercel.app` | `https://maedmenu.vercel.app` |
| **Database** | Local Postgres, `maed_dev` | Neon branch `preview` | Neon branch `production` |
| **Auth** | Email/password + Google | Email/password only | Email/password + Google |
| **Blob** | Local/dev Blob token | Preview store if available, otherwise the production store | Production Blob store |
| **Sentry** | Off, or `environment=development` | `environment=preview` | `environment=production` |
| **Analytics** | Off | On, but excluded from pilot numbers | On, production only |
| **Demo seed** | Yes | Yes | Yes, once after the first migration |
| **Real pilot data** | No | No | Yes |

**Hard rules**

1. Local and preview must never point at the production database.
2. Only `production` receives the real pilot venue and its photos.
3. Preview is not a maintained staging environment. It exists so a PR can run against a real Postgres schema without touching production.
4. Google sign-in is disabled on preview because only localhost and the production domains are registered OAuth redirect URIs. Preview uses email/password.

---

## 2. One-time platform setup

### 2.1 Vercel project

- Project name: `maedmenu`.
- Production branch: `main`.
- Framework preset: Next.js.
- Root directory: repository root.
- Node.js: **24.x**, pinned with `"engines": { "node": "24.x" }` in `package.json`.
- Install command: `pnpm install --frozen-lockfile`.
- Build command: `pnpm build`.
- Region: `fra1` (Frankfurt), same region as Neon.
- Fluid compute: on.
- Preview deployments: enabled for all non-`main` branches.
- Domains: `maedmenu.vercel.app`; keep `maedapp.vercel.app` reserved as the fallback. The QR domain is permanent once printed.

Add `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["fra1"],
  "fluid": true,
  "ignoreCommand": "git diff --quiet HEAD^ HEAD -- . ':(exclude)docs/**' ':(exclude)research/**' ':(exclude)prototype/**' ':(exclude)*.md'"
}
```

`ignoreCommand` exits `0` when every changed file is documentation, research, a prototype, or Markdown, so Vercel skips that preview build. Any code change exits non-zero and builds. If `HEAD^` is unavailable (shallow clone or first deploy), the command errors and Vercel builds — the safe fallback.

**Build prerequisites (must land before the first production deploy)**

- [ ] `package.json`: add the Node engine pin and the `db:generate`, `db:check`, `db:migrate`, `db:seed:demo` scripts.
- [ ] `app/db/index.ts`: read the pooled `DATABASE_URL` only (drop `DATABASE_URL_POOLED`).
- [ ] `app/lib/auth.ts`: set `baseURL` and `rateLimit`; `secret` comes from `BETTER_AUTH_SECRET`, and the preview fallback is described in §3.2.
- [ ] `proxy.ts`: use cookie-only `getSessionCookie` from `better-auth/cookies`; do not query the database on every request.
- [ ] `drizzle/`: commit the generated initial migration and its snapshot.
- [ ] Sentry configuration files and `withSentryConfig` in `next.config.ts`.
- [ ] `@vercel/analytics` and `<Analytics />` in the root layout.
- [ ] Four funnel-event writes, with no email in `signup_complete`.
- [ ] `scripts/seed-demo.ts` and `public/demo/` assets.
- [x] Update the approved marketing/legal copy dates to 7 December 2026 – 3 January 2027 (commit `d8c2ef0`).
- [ ] `/api/health` remains available but is not connected to uptime monitoring.

### 2.2 Neon

- Project: `restless-sea-29405268`, region `aws-eu-central-1` (Frankfurt), database `neondb`.
- Branches: `production` (default) and `preview` (child of `production`).
- Compute: fixed `0.25 CU` or autoscaling `0.25–0.5 CU`; scale-to-zero stays on.
- Take one manual snapshot before launch, named `pre-launch-2026-12-02`. The Free plan allows one manual snapshot.
- Create `preview` after the initial production migration but before seeding production data, using **schema only** so real data is not copied. If schema-only branching is unavailable, create it before the production seed instead.

Connection strings:

- `DATABASE_URL` — pooled host (`-pooler`), used by the app.
- `DATABASE_URL_UNPOOLED` — direct host, used only for migrations, seeds, and `pg_dump`.

**Current local `.env` vs the standard names**

Neon gives two strings for the same database. The host is the source of truth:

- Host contains `-pooler` → pooled connection, for the app.
- Host has no `-pooler` → direct connection, for migrations, seeds, and `pg_dump`.

The current local `.env` uses:

| Current name | Host | What it is |
|---|---|---|
| `DATABASE_URL` | `ep-xxxx…` | direct |
| `DATABASE_URL_POOLED` | `ep-xxxx-pooler…` | pooled |

The runbook standard is:

| Standard name | Host | Used by |
|---|---|---|
| `DATABASE_URL` | `-pooler` | app |
| `DATABASE_URL_UNPOOLED` | no `-pooler` | `drizzle-kit`, seeds, `pg_dump` |

Rename locally:

```dotenv
DATABASE_URL=postgresql://…-pooler…
DATABASE_URL_UNPOOLED=postgresql://…
```

Remove `DATABASE_URL_POOLED`, and change `app/db/index.ts` to read `DATABASE_URL` only. `drizzle.config.ts` already prefers `DATABASE_URL_UNPOOLED`, so it will use the direct string. For local Postgres, both variables can hold the same value.

Why standardize: the old names let the app silently fall back to the direct string when `DATABASE_URL_POOLED` is missing, and they do not match Neon's Vercel integration or the migration command. The standard names make the target explicit.

Keep production and preview connection strings in the password manager. Local `.env` contains only the local database. Pass production credentials inline for the one command that needs them; do not store them in `.env`.

### 2.3 Vercel Blob

- One production store for real venue logos, covers, and dish photos.
- If Vercel allows a separate store per environment, connect a preview store to Preview. Otherwise use the production store for previews and treat preview uploads as disposable test data.
- Demo photos do **not** go to Blob; they live in `public/demo/` and are served by Vercel.

### 2.4 Sentry

- Create a Next.js project named `maed`; copy the DSN.
- Create an auth token with release/source-map upload permission.
- Set `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` in Vercel.
- Enable email alerts to the operator for new issues and for issue spikes.
- Retention is 30 days on the free plan.

### 2.5 Google OAuth

Google Cloud Console → Credentials → OAuth client ID → Web application. Authorized redirect URIs:

- `http://localhost:3002/api/auth/callback/google`
- `https://maedmenu.vercel.app/api/auth/callback/google`
- `https://maedapp.vercel.app/api/auth/callback/google` (fallback)

Publishing status: **External**, **Testing**, with the operator and pilot testers as test users. The basic `openid`, `email`, and `profile` scopes do not require full verification. Do not add preview redirect URIs; preview has Google disabled.

### 2.6 UptimeRobot

Two HTTP(s) monitors, 5-minute interval, email alerts:

- `https://maedmenu.vercel.app/`
- `https://maedmenu.vercel.app/m/demo`

Do **not** monitor `/api/health`. It queries Postgres and calls Blob `list()`; a 5-minute monitor would wake Neon constantly and burn Blob advanced operations. Run it manually at launch, daily for the first week, weekly after that, and after any incident.

### 2.7 Local machine

```bash
createdb maed_dev
```

`.env` (gitignored):

```dotenv
DATABASE_URL=postgresql://localhost:5432/maed_dev
DATABASE_URL_UNPOOLED=postgresql://localhost:5432/maed_dev
BETTER_AUTH_URL=http://localhost:3002
BETTER_AUTH_SECRET=<openssl rand -base64 32>
GOOGLE_CLIENT_ID=…
GOOGLE_CLIENT_SECRET=…
BLOB_READ_WRITE_TOKEN=…
```

`drizzle.config.ts` loads `.env` through `dotenv/config`; the app relies on Next.js environment loading. Keep the local values in `.env` so the Drizzle CLI can read them. If you move them to `.env.local`, run the CLI with `dotenv -e .env.local` or export the variables in the shell first.

---

## 3. Environment variables

### 3.1 Matrix

| Variable | Production | Preview | Local | Notes |
|---|---|---|---|---|
| `DATABASE_URL` | Neon `production` pooled | Neon `preview` pooled | `maed_dev` | App traffic only |
| `DATABASE_URL_UNPOOLED` | Not set in Vercel | Not set in Vercel | `maed_dev` | Migrations run from the laptop |
| `BETTER_AUTH_SECRET` | Unique, 32+ chars | Unique, 32+ chars | Unique | Never reuse production |
| `BETTER_AUTH_URL` | `https://maedmenu.vercel.app` | **Unset** | `http://localhost:3002` | Preview falls back to `VERCEL_URL` |
| `GOOGLE_CLIENT_ID` | Set | Unset | Set | Google off on preview |
| `GOOGLE_CLIENT_SECRET` | Set | Unset | Set | |
| `BLOB_READ_WRITE_TOKEN` | Production store | Preview store or production | Dev token | |
| `NEXT_PUBLIC_SENTRY_DSN` | Set | Set | Optional | DSN is public by design |
| `SENTRY_AUTH_TOKEN` | Set | Set | Optional | Build-time only; never `NEXT_PUBLIC_` |
| `SENTRY_ORG` | Set | Set | Optional | |
| `SENTRY_PROJECT` | Set | Set | Optional | |

`NEXT_PUBLIC_*` values are inlined at build time. Change them only by redeploying.

**If your Vercel project currently uses `DATABASE_URL_POOLED`:** Vercel scopes env vars per environment, so the same names can hold different values in Production and Preview. Reconcile each environment separately: move the pooled value into `DATABASE_URL`, delete `DATABASE_URL_POOLED`, and leave `DATABASE_URL_UNPOOLED` out of Vercel. Confirm Preview points at the Neon `preview` branch, not `production`. Redeploy after changing env vars.

**Scope carefully:** set `BETTER_AUTH_URL` and `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` for **Production only** (plus Development locally). If Vercel applies them to Preview, preview auth will point at the production origin and Google will be enabled against an unregistered redirect URI.

### 3.2 Auth URL on preview

`app/lib/auth.ts` must resolve a base URL without a hard-coded preview host:

```ts
const baseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3002");

export const auth = betterAuth({
  baseURL,
  // …
});
```

Production sets `BETTER_AUTH_URL`, so the deployment-specific `VERCEL_URL` never becomes the canonical origin. Preview has no `BETTER_AUTH_URL`, so each deployment authenticates against its own host. Better Auth trusts its `baseURL` automatically; no wildcard `*.vercel.app` trusted origin is needed.

Also add:

```ts
rateLimit: {
  enabled: true,
  storage: "database",
},
```

Keep the default session lifetime. Vercel overwrites `X-Forwarded-For`, so per-IP rate limiting collapses to a shared bucket per path; this is acceptable for a single-owner pilot and is noted as a known limitation.

---

## 4. Database migrations

### 4.1 Expand/contract rule

| Change | Order |
|---|---|
| **Expand** — add a column, table, or index | Run the migration first, then deploy the code that uses it. Old code ignores the new schema. |
| **Contract** — drop or rename something | Deploy the code that stops using it first, then run the destructive migration. |
| **Rename** | Add the new column, dual-write, backfill, switch reads, then drop the old column in a later migration. |

A migration and a deploy are never assumed to be atomic. Every deploy must remain rollback-safe against the schema that is live at that moment.

### 4.2 Commands

```bash
pnpm db:generate   # writes drizzle/<timestamp>_<name>/migration.sql + snapshot.json
pnpm db:check      # validates the migration history
DATABASE_URL_UNPOOLED='postgresql://…direct…' pnpm db:migrate
```

`drizzle-kit migrate` applies all pending migrations in **one transaction**. A failed migration leaves the database unchanged. Drizzle 1.0.0-rc.6 uses the folder-per-migration layout; there is no `meta/_journal.json`.

Before every production run:

1. Open the Neon console and confirm the branch is `production`.
2. Copy that branch's **direct** connection string.
3. Print the target host and read it back:

   ```bash
   node -e 'console.log(new URL(process.env.DATABASE_URL_UNPOOLED).hostname)'
   ```

4. Run `pnpm db:migrate`.
5. Confirm the new row in `drizzle.__drizzle_migrations`.

### 4.3 Initial production migration

1. Generate the initial migration locally from the final schema.
2. Review `migration.sql` for the auth tables, `rate_limit`, `venue`, `category`, `item`, `retired_slug`, `funnel_event`, the `item_tag` enum, indexes, and checks.
3. Apply it to the local database and run the demo seed.
4. Apply it to the Neon `production` branch with the direct URL.
5. Create the `preview` branch from `production` with schema only.
6. Deploy the first production build.
7. Seed `/m/demo` in production.
8. Run the smoke tests in §7.4.

### 4.4 Ongoing migrations

1. Generate and apply locally.
2. Apply to the Neon `preview` branch; open a PR and test the preview deployment.
3. For an **expand** migration: apply to production, then merge the PR.
4. For a **contract** migration: merge and deploy first, verify, then apply to production.
5. Never roll back the app after a destructive migration; forward-fix or restore instead.

### 4.5 Verification

```sql
select id, hash, created_at
from drizzle.__drizzle_migrations
order by id;

select count(*) from "user";
select count(*) from venue;
select count(*) from category;
select count(*) from item;
select count(*) from funnel_event;
```

---

## 5. Demo venue

The public demo is a fictional venue at `/m/demo`. It is separate from the real pilot restaurant, which is created manually through the app.

### 5.1 Content

- **Venue:** Selam Kitchen / ሰላም ኩሽና, slug `demo`, published.
- **Owner:** fixed demo user `demo@maed.local`, no `account` row, cannot sign in.
- **Categories:** Breakfast, Mains, Vegetarian, Drinks.
- **Items:** the 14 items in Appendix B, with ETB prices stored as integer santim.
- **Tags:** all five tags appear; Kitfo is sold out.
- **No address, phone, or Instagram.**
- **No funnel events.** The demo user is not a signup and the demo venue is excluded from pilot metrics.

This corrects #9's “Maed Demo Kitchen”; #11 and #12 both use **Selam Kitchen**.

### 5.2 Photos

Two to four items get free-licensed photos stored in `public/demo/`; the rest use the gradient placeholder. This keeps the demo visually useful while still demonstrating the no-photo layout.

Suggested subjects: Doro Wat, Tibs, Misir Wat, Buna.

Rules:

- Use a license that permits commercial use and modification (Unsplash, Pexels, or equivalent).
- Record the source URL, photographer, license, and download date in `public/demo/LICENSES.md`.
- Compress to WebP, roughly 1200×900, under 300 KB each.
- No people, no third-party branding, no image that implies a real restaurant supplied it.
- The seed stores `/demo/<file>.webp` in `item.photo_url`; local paths work with `next/image` and need no Blob configuration.
- Real pilot photos never enter the repository; they go through Vercel Blob.

### 5.3 Seed script

`scripts/seed-demo.ts`, run as `pnpm db:seed:demo`:

- Uses `DATABASE_URL_UNPOOLED ?? DATABASE_URL`.
- Upserts the fixed demo user and the fixed demo venue.
- Resets the demo venue's categories and items to the known content in one transaction; never touches another venue.
- Sets `published_at` and `first_published_at`, and bumps `updated_at`.
- Aborts if slug `demo` or `demo@maed.local` exists with a different id or owner.
- Writes no funnel events and no Blob objects.
- Is safe to re-run in local, preview, and production.

Run in production after the first migration:

```bash
DATABASE_URL_UNPOOLED='postgresql://…production direct…' pnpm db:seed:demo
```

---

## 6. Observability

### 6.1 Sentry

Install `@sentry/nextjs` and let the wizard generate the version-correct scaffolding. Then apply these settings in the shared options used by the client, server, and edge configs:

```ts
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? "development",
  release: process.env.VERCEL_GIT_COMMIT_SHA,
  tracesSampleRate: 0.1,
  profilesSampleRate: 0,
  sendDefaultPii: false,
  enableLogs: false,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
  beforeBreadcrumb(breadcrumb) {
    if (["console", "fetch", "xhr"].includes(breadcrumb.category ?? "")) {
      return null;
    }
    return breadcrumb;
  },
  beforeSend(event) {
    delete event.user;
    delete event.request;
    event.exception?.values?.forEach((value) => {
      value.stacktrace?.frames?.forEach((frame) => {
        delete frame.vars;
      });
    });
    return event;
  },
});
```

`withSentryConfig` in `next.config.ts`:

```ts
withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  tunnelRoute: "/monitoring",
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
  silent: true,
});
```

If the installed SDK does not recognize `enableLogs`, omit it; simply not installing the logging integration is equivalent.

This satisfies the privacy policy: no name, email, password, menu content, IP address, request bodies, query strings, or cookies. Sentry receives the page, error details, browser type, environment, and release only. Replay and Sentry Logs stay off.

Verify after the first deploy:

- A preview error appears under `environment=preview` with the commit SHA.
- Production errors appear under `environment=production`.
- Source maps resolve to readable stack frames.
- The browser sends events to `/monitoring`, not directly to Sentry.

### 6.2 Vercel Analytics

Enable Web Analytics in the Vercel project and render `<Analytics />` from `@vercel/analytics/next` in the root layout. It is cookieless and needs no consent banner.

Pilot numbers are read from the production deployment. Preview traffic is operator-only and negligible; ignore it when reporting.

### 6.3 Funnel events

Exactly four server-side events, written after the response and never blocking the user action:

| Event | Trigger | Payload |
|---|---|---|
| `signup_complete` | Better Auth user creation succeeds, excluding the demo user | `user_id`, `method`, UTM fields — **no email** |
| `venue_created` | Venue row inserted | `venue_id`, `user_id`, `slug`, UTM fields |
| `first_publish` | `first_published_at` is first set | `venue_id`, `user_id`, category/item counts, UTM fields |
| `qr_download` | QR asset generated or downloaded | `venue_id`, `user_id`, `format`, UTM fields |

UTM values live in `metadata` as `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term`. The landing page stores them in the `maed_utm` cookie for 30 days.

Insert points:

- `signup_complete` — Better Auth `databaseHooks.user.create.after` in `app/lib/auth.ts`, skipped for the demo user.
- `venue_created` — the venue-creation server action at the end of onboarding step 1.
- `first_publish` — the publish server action, only when `first_published_at` changes from `null`.
- `qr_download` — the QR download handler, after the asset is generated, with the format.

### 6.4 Uptime

UptimeRobot checks `/` and `/m/demo` every 5 minutes. Sentry catches real errors. `/api/health` is a manual check:

```bash
curl -s https://maedmenu.vercel.app/api/health
```

Run it on launch day, daily during the first week, weekly after that, and after any incident.

---

## 7. Deploy sequences

### 7.1 Local

```bash
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed:demo
pnpm dev
```

Check `/`, `/m/demo`, sign-up, onboarding, item editing, publish, and QR download.

### 7.2 Preview

1. Push a non-`main` branch.
2. Vercel builds a preview unless every changed file is docs/research/prototype/Markdown.
3. Apply the branch's migration to the Neon `preview` branch.
4. Seed the demo if the schema changed.
5. Test the preview deployment with email/password. Google is disabled.
6. Confirm the preview is using the `preview` database, not production.

### 7.3 Production

1. Confirm the PR is merged only after the required migration has been applied (expand) or before the destructive migration (contract).
2. Merge to `main`.
3. Wait for the Vercel production deployment to reach **Ready**.
4. Confirm Sentry uploaded source maps and tagged the release with the commit SHA.
5. Run the smoke tests.

### 7.4 Post-deploy smoke tests

- [ ] `https://maedmenu.vercel.app/` returns 200 and renders the landing page.
- [ ] `https://maedmenu.vercel.app/m/demo` returns 200 and renders Selam Kitchen.
- [ ] `/m/demo` shows 4 categories, 14 items, 5 tags, Kitfo sold out, and the licensed photos.
- [ ] Google sign-in completes and returns to the dashboard.
- [ ] Email/password sign-up completes and returns to onboarding.
- [ ] The dashboard loads without a 500.
- [ ] `/api/health` reports `database: ok` and `blob: ok`.
- [ ] A test Blob upload succeeds (preview only, or the real venue during setup).
- [ ] Sentry shows no new production errors.
- [ ] Vercel Analytics records the visit.

---

## 8. Rollback and incidents

### 8.1 Bad app deploy

Symptom: errors after a release, no data damage.

1. Vercel → Deployments → previous production deployment → **Instant Rollback**.
2. Confirm the alias points at the previous deployment.
3. Re-run the smoke tests.
4. Check Sentry for the error and fix forward.

This is safe only when no destructive migration has run since the previous deployment. Expand migrations are backward-compatible by design.

### 8.2 Bad data or migration

- A failed migration rolls back automatically; fix the SQL and re-run.
- For deleted or corrupted rows, use Neon **Instant restore** within the 6-hour window. Use Time Travel Assist to confirm the target first. The restore overwrites the `production` branch and creates a backup branch automatically.
- If the damage is older than 6 hours, restore the `pre-launch-2026-12-02` snapshot. Data after that point is lost.
- There are no down migrations. Recovery is restore or forward-fix.

### 8.3 Incident levels

| Level | Examples | Response |
|---|---|---|
| **P1** | Public menu down, sign-in down, data loss, data exposure | Act immediately. Roll back or restore. WhatsApp the pilot owner. |
| **P2** | Broken non-critical screen, slow dashboard | Fix the next working day. |
| **P3** | Copy, spacing, minor visual issue | Batch into the next release. |

No public status page. The pilot owner is contacted directly on WhatsApp; Telegram and email are fallbacks.

### 8.4 Restore drill

Before launch, create a scratch branch from `production`, restore that scratch branch to a point in time, verify the row counts, then delete the scratch branch. Do not restore the live `production` branch during the drill. Record the result here:

| Date | Restore point | Verification query | Rows matched? | Duration | Notes |
|---|---|---|---|---|---|
| | | | | | |

This drill satisfies the “one verified database restore” acceptance criterion.

---

## 9. Pre-launch schedule

### Tuesday 1 December — build readiness

- [ ] Merge the build prerequisites.
- [ ] Generate the initial migration and apply it locally.
- [ ] Run the local end-to-end flow: signup → venue → publish → QR.
- [ ] Freeze schema changes after this point unless a P1 fix requires one.

**Readiness gate:** the app must be feature-complete and deployable by the end of Tuesday 1 December for the Wednesday dry run to proceed. If it is not, move the launch; do not print QR codes against an unfinished build.

### Wednesday 2 December — production dry run

- [ ] Apply the initial migration to Neon `production`.
- [ ] Deploy the first production build from `main`.
- [ ] Seed `/m/demo`.
- [ ] Run the full smoke test.
- [ ] Take the `pre-launch-2026-12-02` snapshot.
- [ ] Run the restore drill and record it in §8.4.

### Thursday 3 – Friday 4 December — real venue and print

- [ ] Create the real pilot venue through Google sign-up.
- [ ] Complete onboarding and enter the full menu, prices, tags, and photos.
- [ ] Publish and download the A6 card, SVG, and PNG.
- [ ] Print the QR cards at 300 dpi on thick matte paper.
- [ ] Test the QR on iOS Safari and Android Chrome.
- [ ] Test sign-up → publish → QR end to end on a real phone.
- [ ] Confirm the 4G performance target.

### Saturday 5 December — final checks

- [ ] `maedmenu.vercel.app` resolves and the certificate is valid.
- [ ] UptimeRobot monitors are active and email alerts are confirmed.
- [ ] Sentry alerts are active.
- [ ] Vercel Analytics is receiving production events.
- [ ] Neon compute is inside the allowance; Blob usage is inside the allowance.
- [ ] The `pre-launch` snapshot exists.
- [ ] The rollback steps have been read once, end to end.
- [ ] QR cards are printed and ready for the tables.
- [ ] The pilot owner knows the support WhatsApp number and the launch plan.

### Sunday 6 December — buffer

Use this day for print reprints, content corrections, or a second device pass. Do not introduce new code.

---

## 10. Launch day — Monday 7 December

### Morning

- [ ] Confirm the production deployment is the intended commit.
- [ ] Open `/`, `/m/demo`, and the real venue menu.
- [ ] Scan the printed QR with iOS and Android.
- [ ] Run the full end-to-end flow with a fresh email/password account.
- [ ] Run the Google sign-in flow.
- [ ] Run `/api/health`.
- [ ] Confirm Sentry and UptimeRobot are quiet.

### Performance check

- [ ] Chrome DevTools → Network → **Slow 4G**, CPU 4× slowdown.
- [ ] Load the real menu with a cold cache after at least 5 minutes of inactivity.
- [ ] Record LCP; target is under 2.5 seconds.
- [ ] Check 375 px width for horizontal scroll.
- [ ] Check the menu in Amharic and Tigrinya script.

### During service

- [ ] Watch Sentry and UptimeRobot.
- [ ] Ask the owner for immediate feedback.
- [ ] Log every diner or owner comment in the feedback log.
- [ ] Do not deploy code during the first service unless it is a P1 fix.

### End of day

- [ ] Check Vercel Analytics: visits and `/m/*` views.
- [ ] Check Neon CU-hours and Blob operations.
- [ ] Check Sentry for non-P1 errors.
- [ ] Send the owner a short summary.

---

## 11. First 24 hours

| Time | Check |
|---|---|
| Hour 0 | Deployment ready, smoke tests, QR scans on both platforms |
| Hour 1 | Sentry, UptimeRobot, first analytics events |
| Hour 4 | Neon connections and CU-hours, Blob operations, feedback log |
| Hour 12 | Public menu on 4G, owner check-in, any P2 issues |
| Hour 24 | Daily summary: visits, scans, signups, errors, actions |

**Rollback triggers**

- Public menu or sign-in returns 5xx for more than 15 minutes.
- A P1 data issue is confirmed.
- Error rate is visibly above baseline and the cause is not identified within 30 minutes.

Roll back first, diagnose second. A rollback is not a failure; a prolonged outage is.

---

## 12. Four-week operating rhythm

### Daily (about 15 minutes)

- Triage WhatsApp, Telegram, and email. Aim to reply within one working day.
- Check Sentry for new issues and UptimeRobot for downtime.
- Log feedback themes and any owner comments.
- Check that the public menu loads on a phone.

### Weekly — Mondays 09:00 EAT

Dates: **14 December**, **21 December**, **28 December**, **4 January**.

1. Pull the pilot scorecard numbers (§13).
2. Review feedback themes and the manual owner log.
3. Review Sentry errors and uptime.
4. Review Neon CU-hours, storage, and Blob operations.
5. Run a `pg_dump` of production to the operator's encrypted local storage.
6. Fifteen-minute owner check-in: what changed, what was hard, what was missed.
7. Record actions and owners.

### Week-1 support trigger

If the first week brings **more than 10 external signups** or **more than 20 support messages**, pause promotion and review support capacity before continuing. Options are invite-only onboarding, a slower marketing push, or a temporary response-time notice. This addresses the map's open question about supporting external signups.

### Monday 4 January 2027 — go/no-go review

Produce a short written pilot report:

- The four acceptance criteria, with actual numbers and sources.
- Feedback themes and the owner's assessment.
- Incidents, uptime, and Sentry error trends.
- Costs and free-tier usage.
- Recommendation: continue free, extend the pilot, begin charging, change scope, or stop.

The pricing and continuation decision is outside this map; record it as a new decision ticket.

Legal review of the approved copy remains recommended but is non-blocking, per #11.

---

## 13. Pilot scorecard

| Criterion | Target | Source |
|---|---|---|
| Marketing reach | 50+ landing visits from 2+ channels | Vercel Analytics, production, 7 Dec – 3 Jan |
| External signups | 3+ external signups that complete venue creation | `funnel_event`, 7 Dec – 3 Jan |
| Owner management | 5+ unaided changes over two weeks; add item < 2 min; price change < 30 s; no lost edits | Manual owner log |
| Diner experience | 50+ QR scans in the first two weeks (7–20 Dec); < 2.5 s on 4G; no horizontal scroll; no “what do I do?” feedback | Vercel Analytics + manual test + feedback log |
| Operations | No unresolved P1; Sentry quiet for real errors; one verified restore; end-to-end on a real phone | Sentry, UptimeRobot, §8.4, launch checklist |

### 13.1 Funnel queries

Signups, venue creation, first publish, and QR downloads:

```sql
select
  event_type,
  count(*) as events,
  count(distinct user_id) as users
from funnel_event
where created_at >= '2026-12-07'
  and created_at <  '2027-01-04'
group by event_type
order by event_type;
```

Funnel by channel:

```sql
select
  event_type,
  coalesce(metadata->>'utm_source', '(none)') as source,
  count(*) as events,
  count(distinct user_id) as users
from funnel_event
where created_at >= '2026-12-07'
  and created_at <  '2027-01-04'
group by event_type, source
order by event_type, events desc;
```

Drop-off between milestones:

```sql
with milestones as (
  select
    user_id,
    max(case when event_type = 'signup_complete' then created_at end) as signed_up,
    max(case when event_type = 'venue_created'   then created_at end) as venue_created,
    max(case when event_type = 'first_publish'   then created_at end) as first_publish,
    max(case when event_type = 'qr_download'     then created_at end) as qr_download
  from funnel_event
  where created_at >= '2026-12-07'
    and created_at <  '2027-01-04'
    and user_id is not null
  group by user_id
)
select
  count(*) filter (where signed_up is not null)     as signups,
  count(*) filter (where venue_created is not null) as venue_created,
  count(*) filter (where first_publish is not null) as first_publish,
  count(*) filter (where qr_download is not null)   as qr_download
from milestones;
```

QR scans and landing visits come from Vercel Analytics, not Postgres:

- Landing visits: production page views of `/`, filtered by date and referrer.
- QR scans: production page views of `/m/*`, excluding `/m/demo`.
- Channels: referrers plus `utm_source` in the landing URL.

Create the operator's test accounts **before 7 December**. Accounts created during the pilot count as external unless they are explicitly identified and excluded in the report.

### 13.2 Manual owner log

Keep this in the operator's notes, not in the public repo:

| Date | Action | Time | Unaided? | Notes |
|---|---|---|---|---|
| | Add item | | | |
| | Change price | | | |
| | Mark sold out | | | |
| | Add category | | | |
| | Upload photo | | | |

“Unaided” means the owner did it without the operator doing it for them. Record the stopwatch time for the first add-item and price-change attempts.

---

## 14. Risks and open items

| Risk | Mitigation |
|---|---|
| Neon CU-hours exhausted | Cap compute at 0.25–0.5 CU; review usage weekly; no keepalive |
| Blob advanced operations exhausted by health checks | `/api/health` is manual only; UptimeRobot checks cached pages |
| Vercel Hobby non-commercial terms | Pilot only; move to Pro before onboarding other restaurants |
| Google OAuth unverified app | External/Testing, basic scopes, test users |
| Sentry quota (5k errors/month) | 10% traces, replay/logs off, alert on spikes |
| Demo photo licensing | Record source and license in `public/demo/LICENSES.md`; 2–4 photos only |
| Drizzle 1.0 release candidate | Pin exact versions; review migration SQL before applying |
| No staging environment | Preview branch is the substitute; never point it at production |
| Week-1 support overload | Pause promotion at >10 signups or >20 messages |
| Real-device coverage | 3–4 December iOS/Android pass, repeated on launch day |

---

## Appendix A — Command reference

```bash
# Local setup
createdb maed_dev
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed:demo
pnpm dev

# Migrations
pnpm db:generate
pnpm db:check
DATABASE_URL_UNPOOLED='postgresql://…direct…' pnpm db:migrate

# Demo seed
DATABASE_URL_UNPOOLED='postgresql://…direct…' pnpm db:seed:demo

# Health
curl -s https://maedmenu.vercel.app/api/health

# Backup (pass the production direct URL)
pg_dump 'postgresql://…production direct…' --no-owner --no-acl -Fc -f maed-$(date +%F).dump

# Vercel rollback
vercel rollback <previous-deployment-url>
```

## Appendix B — Demo menu

Prices are shown in ETB; the seed stores santim (× 100).

| Category | Item | ETB | Santim | Tags | Sold out |
|---|---|---:|---:|---|---|
| Breakfast | Firfir / ፍርፍር | 180 | 18000 | spicy, vegetarian | |
| Breakfast | Chechebsa / ጨጨብሳ | 160 | 16000 | spicy, vegetarian | |
| Breakfast | Omelette / ኦሜሌት | 140 | 14000 | spicy | |
| Mains | Doro Wat / ዶሮ ወጥ | 420 | 42000 | spicy | |
| Mains | Kitfo / ክትፎ | 380 | 38000 | spicy | ✓ |
| Mains | Tibs / ጥብስ | 350 | 35000 | spicy | |
| Mains | Shiro Wat / ሽሮ ወጥ | 180 | 18000 | vegetarian, vegan, fasting | |
| Vegetarian | Misir Wat / ምስር ወጥ | 170 | 17000 | vegetarian, vegan, fasting, spicy | |
| Vegetarian | Gomen / ጎመን | 160 | 16000 | vegetarian, vegan, fasting, gluten-free | |
| Vegetarian | Beyaynetu / በያይነቱ | 300 | 30000 | vegetarian, vegan, fasting | |
| Vegetarian | Avocado Salad / አቮካዶ ሰላጣ | 120 | 12000 | vegan, fasting, gluten-free | |
| Drinks | Buna / ቡና | 40 | 4000 | vegan, gluten-free | |
| Drinks | Avocado Juice / አቮካዶ ጭማቂ | 90 | 9000 | vegan, gluten-free | |
| Drinks | Ambo / አምቦ | 30 | 3000 | vegan, gluten-free | |

Descriptions are in #12 and should be copied from there during seeding.

## Appendix C — Decisions and corrections

| Topic | Decision |
|---|---|
| Runbook location | `docs/runbooks/pilot-launch.md` on `proposal/pilot-runbook`, linked from #14, not merged to `main` yet |
| Databases | Local Postgres; Neon `preview`; Neon `production` |
| Migration rule | Expand before deploy; contract after deploy; never `push`; never in the Vercel build |
| Vercel | Node 24.x, pnpm frozen lockfile, `pnpm build`, `fra1`, Fluid, previews on, docs-only builds skipped |
| Sentry | Errors 100%, traces 10%, replay/logs off, no PII, commit-SHA releases, `/monitoring` tunnel, email alerts |
| Measurement | Vercel Analytics for visits/scans; four `funnel_event` milestones; manual owner log |
| Demo | Selam Kitchen, 14 items, 2–4 free-licensed photos in `public/demo/`, rest placeholders, no funnel events |
| Uptime | `/` and `/m/demo` every 5 minutes; `/api/health` manual only |
| Rollback | Vercel Instant Rollback; Neon PITR/snapshot; no down migrations; P1 immediately + WhatsApp |
| Timeline | Build 1 Dec; dry run 2 Dec; venue/print 3–4 Dec; final checks 5 Dec; buffer 6 Dec; launch 7 Dec; Monday reviews 14/21/28 Dec and 4 Jan; 4 Jan go/no-go |

**Corrections recorded**

- #9 called the demo “Maed Demo Kitchen”; #11 and #12 use **Selam Kitchen**. This runbook uses Selam Kitchen.
- #12 said no demo photos and demo funnel events for smoke testing. The approved decisions supersede that: 2–4 free-licensed photos in `public/demo/`, and no demo funnel events.
- #2 said manual deletion by email; #10 supersedes it with self-serve deletion.
- `app/db/index.ts` currently reads `DATABASE_URL_POOLED`; the app standard is the pooled `DATABASE_URL`, with `DATABASE_URL_UNPOOLED` reserved for migrations and seeds.
- #11 removed `email` from the `signup_complete` payload. The runbook and the implementation must not send it.
