# Tests

Two runners, one command for each:

| Command | What it does |
| --- | --- |
| `pnpm test:unit` | Vitest over pure domain helpers in `tests/unit`. |
| `pnpm test:e2e` | Builds a production Next.js app, starts it against a disposable local Postgres database, and drives Chromium with Playwright. |
| `pnpm test` | Runs both, unit first. |

There is no CI beyond Vercel. Run these locally and before launch.

## Prerequisites

- Node.js 24 and pnpm.
- A local Postgres server. The app already uses one through `DATABASE_URL`.
- Chromium for Playwright, installed once:

  ```bash
  pnpm exec playwright install chromium
  ```

## The test database

E2E never uses the app database or a hosted database. It needs a separate,
disposable database on the same local Postgres server.

If `TEST_DATABASE_URL` is not set, the runner derives `<app-database>_test`
from `DATABASE_URL`. For example, `DATABASE_URL=postgresql://maed@localhost/maed`
becomes `postgresql://maed@localhost/maed_test`.

Create that database once:

```bash
createdb -O maed maed_test
# or
psql -d postgres -c 'create database "maed_test" owner "maed";'
```

Then either let the runner derive the URL, or set it explicitly:

```bash
TEST_DATABASE_URL=postgresql://maed@localhost:5432/maed_test pnpm test:e2e
```

Each run resets the `public` and `drizzle` schemas, applies the committed
Drizzle migrations, builds the app, and starts it on port `3100`. The schemas
are reset again after a passing run; a failing run leaves the data in place for
debugging and the next run resets it.

The runner refuses to start when:

- the test database host is not loopback (`localhost`, `127.0.0.1`, `::1`);
- the database name does not contain `test` or `e2e`;
- the test database is the same database as `DATABASE_URL`;
- `E2E_USE_REAL_BLOB=1` is set.

That is the guard against Neon production and any other hosted service.

## Blob stub

The E2E process never receives real Blob credentials. The runner strips
`BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID`, and `VERCEL_OIDC_TOKEN`, then sets
`BLOB_TEST_STUB=1`.

`app/lib/blob.ts` is the single seam:

- `uploadPublicBlob()` returns a deterministic URL under the app origin:
  `${BETTER_AUTH_URL}/__e2e__/blob/<pathname>`;
- `deletePublicBlobs()` makes no network call; it records each attempted
  deletion in the server log (`[blob-stub] delete <url>`) so tests can assert
  best-effort cleanup;
- `checkBlobStore()` makes `/api/health` report `blob: "ok"` without a network
  call.

Tests can assert on the deterministic URL. No test writes to the production
Blob store.

## Running one test

Unit:

```bash
pnpm test:unit -- tests/unit/utm.test.ts
```

E2E:

```bash
pnpm test:e2e -- tests/e2e/smoke.spec.ts
pnpm test:e2e -- --grep "health"
```

Iterating without rebuilding:

```bash
E2E_SKIP_BUILD=1 pnpm test:e2e -- tests/e2e/smoke.spec.ts
```

Keep the seeded data after a passing run:

```bash
E2E_KEEP_DATABASE=1 pnpm test:e2e
```

Use another port with `E2E_PORT=3200`.

## E2E helpers

`tests/helpers` provides the fixtures product tests should reuse:

- `createOwner()` seeds a Better Auth user and a signed session row.
- `signInAs(context, owner)` adds that session cookie to a Playwright context.
- `createVenue({ ownerId, published })` inserts a venue; it uses a unique slug
  by default.
- `createOwnerWithVenue()` does both.
- `uniqueSlug(prefix)` returns a valid 3–40 character slug that is unique per
  call.
- `resetDatabase()` truncates every app table. Prefer unique owners and slugs;
  use this only for tests that assert on global state.
- `getVenueBySlug()`, `getPublishState()`, `getFunnelEvents()`,
  `getRetiredSlug()`, and `countItemsForVenue()` are product-visible database
  assertions.

Example:

```ts
import { test, expect } from "@playwright/test";
import { createOwnerWithVenue, signInAs } from "../helpers/owner";
import { getFunnelEvents } from "../helpers/db";

test("publishing writes a funnel event", async ({ context, page }) => {
  const { owner, venue } = await createOwnerWithVenue();
  await signInAs(context, owner);

  await page.goto(`/dashboard`);
  await page.getByRole("button", { name: "Publish menu" }).click();

  const events = await getFunnelEvents({
    venueId: venue.id,
    eventType: "first_publish",
  });
  expect(events).toHaveLength(1);
});
```

## Conventions

- Select by role, label, or visible text. Do not select by CSS class, component
  name, or generated markup. Add a test id only when no accessible name exists.
- Give each test its own owner and unique slug. `workers: 1` keeps the suite
  deterministic while the app is small; do not rely on test order.
- Assert through the UI when the behaviour is visible, and through the helpers
  when the product contract is a row (funnel event, retired slug, publish
  timestamp).
- Keep tests independent of production services, real email, Google OAuth, and
  real Blob credentials.
- The checks that cannot run here (Google consent, real phone scan, print-shop
  PDF, real 4G, platform settings, restore drill) are listed in
  `docs/runbooks/manual-checks.md`.

## Failure artifacts

A failing Playwright test keeps a trace, screenshot, and video under
`tests/e2e/.artifacts/playwright`. Open the HTML report with:

```bash
pnpm exec playwright show-report tests/e2e/.artifacts/report
```

The Next.js server log is `tests/e2e/.artifacts/server.log`.
