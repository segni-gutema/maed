import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { query } from "../helpers/db";
import { createOwner, createVenue } from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

async function insertCategory(venueId: string, name: string, sortOrder: number) {
  const id = randomUUID();
  await query(
    `insert into "category" (id, venue_id, name, sort_order)
     values ($1, $2, $3, $4)`,
    [id, venueId, name, sortOrder],
  );
  return id;
}

async function insertItem(input: {
  categoryId: string;
  name: string;
  priceSantim: number;
  sortOrder: number;
  tags?: string[];
  isAvailable?: boolean;
}) {
  await query(
    `insert into "item"
       (id, category_id, name, price_santim, sort_order, tags, is_available)
     values ($1, $2, $3, $4, $5, $6::item_tag[], $7)`,
    [
      randomUUID(),
      input.categoryId,
      input.name,
      input.priceSantim,
      input.sortOrder,
      input.tags ?? [],
      input.isAvailable ?? true,
    ],
  );
}

async function revalidate(page: Page, venueId: string) {
  await page.goto(
    `/test-revalidate?venueId=${venueId}&secret=e2e-revalidate-secret`,
  );
  await page.getByRole("button", { name: "Revalidate" }).click();
}

test("published menu renders all content and stays indexable", async ({
  page,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("published-menu");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Selam Kitchen",
    published: true,
  });

  const breakfast = await insertCategory(venue.id, "Breakfast", 0);
  const mains = await insertCategory(venue.id, "Mains", 1);
  await insertCategory(venue.id, "Empty Category", 2);

  await insertItem({
    categoryId: breakfast,
    name: "ሽሮ ወጣ",
    priceSantim: 24_000,
    sortOrder: 0,
    tags: ["vegetarian", "spicy"],
  });
  await insertItem({
    categoryId: mains,
    name: "Kitfo",
    priceSantim: 45_050,
    sortOrder: 0,
    tags: ["gluten_free"],
    isAvailable: false,
  });

  await page.setViewportSize({ width: 320, height: 720 });
  const response = await page.goto(`/m/${slug}`);

  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Selam Kitchen");
  await expect(page.getByRole("heading", { name: "Breakfast" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mains" })).toBeVisible();
  await expect(page.getByText("Empty Category")).toHaveCount(0);
  await expect(page.getByText("ሽሮ ወጣ")).toBeVisible();
  await expect(page.getByText("ETB 240")).toBeVisible();
  await expect(page.getByText("ETB 450.5")).toBeVisible();
  await expect(page.getByText("Vegetarian")).toBeVisible();
  await expect(page.getByText("Spicy")).toBeVisible();
  await expect(page.getByText("Gluten-free")).toBeVisible();
  await expect(page.getByText("Sold out")).toBeVisible();
  await expect(page.getByText(/^Updated /)).toBeVisible();
  await expect(page.getByText("Powered by maed")).toBeVisible();
  await expect(page.getByRole("link", { name: "Breakfast" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Create your free menu" }),
  ).toHaveCount(0);

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /index.*follow/,
  );
  await expect(page.locator("link[rel='canonical']")).toHaveAttribute(
    "href",
    new RegExp(`/m/${slug}$`),
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /Selam Kitchen/,
  );

  const chipHeight = await page
    .getByRole("link", { name: "Breakfast" })
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(chipHeight).toBeGreaterThanOrEqual(44);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("malformed slug returns the branded 404 with noindex", async ({ page }) => {
  const response = await page.goto("/m/Not_A_Slug");

  expect(response?.status()).toBe(404);
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(
    page.getByRole("heading", { name: "We couldn't find that menu." }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("throttled public menu keeps LCP under budget", async ({
  page,
  context,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("lcp");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Fast Kitchen",
    published: true,
  });
  const categoryId = await insertCategory(venue.id, "Mains", 0);
  await insertItem({ categoryId, name: "Injera", priceSantim: 15_000, sortOrder: 0 });

  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });

  try {
    await page.goto(`/m/${slug}`, { waitUntil: "load" });
    const lcp = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          new PerformanceObserver((list) => {
            resolve(list.getEntries().at(-1)?.startTime ?? 0);
          }).observe({
            type: "largest-contentful-paint",
            buffered: true,
          } as PerformanceObserverInit);
          setTimeout(() => resolve(0), 1_000);
        }),
    );

    expect(lcp).toBeLessThan(2_500);
  } finally {
    await client.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  }
});

test("published venue with no items shows the approved empty state", async ({
  page,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("published-empty");
  await createVenue({
    ownerId: owner.id,
    slug,
    name: "Waiting Kitchen",
    published: true,
  });

  const response = await page.goto(`/m/${slug}`);

  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Your menu is still being prepared." }),
  ).toBeVisible();
  await expect(
    page.getByText("Add a dish from your dashboard to see it here."),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /index.*follow/,
  );
});

test("unpublished known slug is a branded 404 with no venue name", async ({
  page,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("unpublished");
  await createVenue({
    ownerId: owner.id,
    slug,
    name: "Secret Kitchen",
    published: false,
  });

  const response = await page.goto(`/m/${slug}`);

  expect(response?.status()).toBe(404);
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(
    page.getByRole("heading", { name: "This menu isn't available right now." }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "The restaurant has taken its menu offline. If you're the owner, publish it from your dashboard.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Secret Kitchen")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(page.getByText("Powered by maed")).toBeVisible();
});

test("unknown and deleted slugs show the branded 404 copy", async ({ page }) => {
  const unknown = uniqueSlug("unknown");
  const unknownResponse = await page.goto(`/m/${unknown}`);

  expect(unknownResponse?.status()).toBe(404);
  expect(unknownResponse?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(
    page.getByRole("heading", { name: "We couldn't find that menu." }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Check the link or scan the QR code again. Ask the restaurant for a fresh code if it still doesn't work.",
    ),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );

  const owner = await createOwner();
  const deleted = await createVenue({
    ownerId: owner.id,
    slug: uniqueSlug("deleted"),
    name: "Gone Kitchen",
    published: true,
  });
  await query('delete from "venue" where id = $1', [deleted.id]);

  const deletedResponse = await page.goto(`/m/${deleted.slug}`);
  expect(deletedResponse?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "We couldn't find that menu." }),
  ).toBeVisible();
  await expect(page.getByText("Gone Kitchen")).toHaveCount(0);
});

test("retired slug is treated as unknown", async ({ page }) => {
  const slug = uniqueSlug("retired");
  await query('insert into "retired_slug" (slug) values ($1)', [slug]);

  const response = await page.goto(`/m/${slug}`);

  expect(response?.status()).toBe(404);
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(
    page.getByRole("heading", { name: "We couldn't find that menu." }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("revalidateVenue makes an edit visible immediately", async ({ page }) => {
  const owner = await createOwner();
  const slug = uniqueSlug("revalidate");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Before Kitchen",
    published: true,
  });
  const categoryId = await insertCategory(venue.id, "Mains", 0);
  await insertItem({ categoryId, name: "Injera", priceSantim: 15_000, sortOrder: 0 });

  await page.goto(`/m/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Before Kitchen");

  await query('update "venue" set name = $2 where id = $1', [
    venue.id,
    "After Kitchen",
  ]);
  await revalidate(page, venue.id);

  await page.goto(`/m/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("After Kitchen");
});

test("robots and sitemap reflect published venues", async ({ request }) => {
  const owner = await createOwner();
  const slug = uniqueSlug("sitemap");
  await createVenue({
    ownerId: owner.id,
    slug,
    name: "Sitemap Kitchen",
    published: true,
  });

  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Sitemap:");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain(`/m/${slug}`);
});
