import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { getFunnelEvents, query } from "../helpers/db";
import { createOwnerWithVenue, signInAs } from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

type CategoryRow = {
  id: string;
  name: string;
  sort_order: number;
};

type ItemRow = {
  id: string;
  name: string;
  price_santim: number;
  sort_order: number;
};

async function readCategories(venueId: string): Promise<CategoryRow[]> {
  return query<CategoryRow>(
    `select id, name, sort_order from "category" where venue_id = $1 order by sort_order`,
    [venueId],
  );
}

async function readItems(categoryId: string): Promise<ItemRow[]> {
  return query<ItemRow>(
    `select id, name, price_santim, sort_order from "item" where category_id = $1 order by sort_order`,
    [categoryId],
  );
}

async function venueUpdatedAt(venueId: string): Promise<Date> {
  const [row] = await query<{ updated_at: Date }>(
    `select updated_at from "venue" where id = $1`,
    [venueId],
  );
  return row.updated_at;
}

test("finish setup creates one category and one item, then lands on the dashboard", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("step3-finish"), published: true },
  });
  await signInAs(context, owner);

  await page.goto("/onboarding/step3");
  await expect(
    page.getByRole("heading", { name: "Add your first dish." }),
  ).toBeVisible();
  await expect(page.getByText("Step 3 of 3")).toBeVisible();
  await expect(page.getByText("Your first dish", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByText("Add a category name.")).toBeVisible();
  await expect(page.getByText("Add a dish name.")).toBeVisible();
  await expect(page.getByText("Add a price.")).toBeVisible();

  await page.getByLabel("Category").fill("  Mains  ");
  await page.getByLabel("Dish name").fill("  Doro   Wat  ");
  await page.getByLabel("Price (ETB)").fill("380.50");

  await expect(page.getByText("Doro Wat")).toBeVisible();
  await expect(page.getByText("ETB 380.5")).toBeVisible();

  const before = await venueUpdatedAt(venue.id);
  await page.getByRole("button", { name: "Finish setup" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);

  const categories = await readCategories(venue.id);
  expect(categories).toHaveLength(1);
  expect(categories[0]).toMatchObject({ name: "Mains", sort_order: 0 });

  const items = await readItems(categories[0]!.id);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    name: "Doro Wat",
    price_santim: 38_050,
    sort_order: 0,
  });

  expect((await venueUpdatedAt(venue.id)).getTime()).toBeGreaterThan(
    before.getTime(),
  );
  expect(await getFunnelEvents({ venueId: venue.id })).toHaveLength(0);

  await page.goto("/dashboard/menu");
  await expect(page.getByRole("link", { name: /Mains/ })).toBeVisible();

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Doro Wat")).toBeVisible();
});

test("a duplicate category name shows the approved copy and creates nothing", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("step3-duplicate") },
  });
  await signInAs(context, owner);

  await page.goto("/onboarding/step3");
  await query(
    `insert into "category" (id, venue_id, name, sort_order)
     values ($1, $2, $3, 0)`,
    [randomUUID(), venue.id, "Mains"],
  );

  await page.getByLabel("Category").fill("mains");
  await page.getByLabel("Dish name").fill("Doro Wat");
  await page.getByLabel("Price (ETB)").fill("380");
  await page.getByRole("button", { name: "Finish setup" }).click();

  await expect(page.getByText("This category already exists.")).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding\/step3$/);

  const categories = await readCategories(venue.id);
  expect(categories).toHaveLength(1);
  expect(await readItems(categories[0]!.id)).toHaveLength(0);
  expect(await getFunnelEvents({ venueId: venue.id })).toHaveLength(0);
});

test("skip with an empty form goes straight to the dashboard and writes nothing", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("step3-skip-empty") },
  });
  await signInAs(context, owner);

  await page.goto("/onboarding/step3");
  await page.getByRole("button", { name: "Skip for now" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await readCategories(venue.id)).toHaveLength(0);
  expect(await getFunnelEvents({ venueId: venue.id })).toHaveLength(0);
});

test("skip with content asks before discarding", async ({ page, context }) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("step3-skip-content") },
  });
  await signInAs(context, owner);

  await page.goto("/onboarding/step3");
  await page.getByLabel("Category").fill("Mains");
  await page.getByLabel("Dish name").fill("Doro Wat");

  await page.getByRole("button", { name: "Skip for now" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Discard this dish?" }),
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page).toHaveURL(/\/onboarding\/step3$/);
  await expect(page.getByLabel("Dish name")).toHaveValue("Doro Wat");

  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Discard" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await readCategories(venue.id)).toHaveLength(0);
});

test("back returns to step 2 with the saved values loaded", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("step3-back") },
  });
  await signInAs(context, owner);

  await page.goto("/onboarding/step2");
  await page.getByLabel("Address").fill("Bole, Addis Ababa");
  await page.getByLabel("Phone").fill("+251 91 234 5678");
  await page.getByLabel("Instagram").fill("selam.kitchen");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/onboarding\/step3$/);

  await page.getByRole("button", { name: "Go back" }).click();

  await expect(page).toHaveURL(/\/onboarding\/step2$/);
  await expect(page.getByLabel("Address")).toHaveValue("Bole, Addis Ababa");
  await expect(page.getByLabel("Phone")).toHaveValue("+251 91 234 5678");
  await expect(page.getByLabel("Instagram")).toHaveValue("selam.kitchen");
  expect(await readCategories(venue.id)).toHaveLength(0);
});
