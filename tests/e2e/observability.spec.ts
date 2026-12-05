import { expect, test, type Page } from "@playwright/test";
import { getFunnelEvents } from "../helpers/db";
import { createOwner, createVenue } from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

async function expectAnalyticsMounted(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            typeof (window as unknown as { va?: unknown }).va === "function",
        ),
      { timeout: 15_000 },
    )
    .toBe(true);
}

test("Vercel Analytics is mounted on the landing page and the public menu", async ({
  page,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("observability");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Observability Kitchen",
    published: true,
  });

  await page.goto("/");
  await expectAnalyticsMounted(page);

  await page.goto(`/m/${slug}`);
  await expectAnalyticsMounted(page);

  // Page views and scans stay in Vercel Analytics; the cached public menu must
  // never write product rows.
  expect(await getFunnelEvents({ venueId: venue.id })).toEqual([]);
});

test("/api/health remains a manual database and Blob check", async ({
  request,
}) => {
  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({
    ok: true,
    checks: { database: "ok", blob: "ok" },
  });
});
