import { expect, test } from "@playwright/test";
import {
  getFunnelEvents,
  getPublishState,
  getRetiredSlug,
  getVenueBySlug,
  query,
} from "../helpers/db";
import { createOwner, createVenue, signInAs } from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

test("app boots, /api/health responds, and the test database is migrated", async ({
  page,
  request,
}) => {
  const health = await request.get("/api/health");

  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({
    ok: true,
    checks: { database: "ok", blob: "ok" },
  });

  const rows = await query<{ venue: string | null }>(
    "select to_regclass('public.venue') as venue",
  );

  expect(rows[0]?.venue).toBe("venue");

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("seeded owner session is accepted and database assertions work", async ({
  context,
  page,
}) => {
  const owner = await createOwner();
  await signInAs(context, owner);

  const session = await page.request.get("/api/auth/get-session");
  expect(session.ok()).toBe(true);
  expect((await session.json())?.user?.id).toBe(owner.id);

  const slug = uniqueSlug("selam");
  expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    published: true,
  });

  const row = await getVenueBySlug(slug);
  expect(row?.owner_id).toBe(owner.id);

  const publishState = await getPublishState(slug);
  expect(publishState?.publishedAt).toBeInstanceOf(Date);
  expect(publishState?.firstPublishedAt).toBeInstanceOf(Date);

  await query(
    `insert into "funnel_event" (event_type, venue_id, user_id, metadata)
     values ('venue_created', $1, $2, '{"utm":{"source":"e2e"}}'::jsonb)`,
    [venue.id, owner.id],
  );

  const events = await getFunnelEvents({
    venueId: venue.id,
    eventType: "venue_created",
  });
  expect(events).toHaveLength(1);
  expect(events[0]?.metadata).toEqual({ utm: { source: "e2e" } });

  const retired = uniqueSlug("retired");
  await query(`insert into "retired_slug" (slug) values ($1)`, [retired]);

  expect((await getRetiredSlug(retired))?.slug).toBe(retired);
});
