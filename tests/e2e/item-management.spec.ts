import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { query } from "../helpers/db";
import { createOwnerWithVenue, signInAs } from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

type ItemRow = {
  id: string;
  name: string;
  description: string | null;
  price_santim: number;
  is_available: boolean;
  tags: string[];
  sort_order: number;
};

async function createCategory(venueId: string, name: string): Promise<string> {
  const id = randomUUID();
  await query(
    `insert into "category" (id, venue_id, name, sort_order)
     values ($1, $2, $3, 0)`,
    [id, venueId, name],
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
}): Promise<string> {
  const id = randomUUID();
  await query(
    `insert into "item"
       (id, category_id, name, price_santim, sort_order, tags, is_available)
     values ($1, $2, $3, $4, $5, $6::item_tag[], $7)`,
    [
      id,
      input.categoryId,
      input.name,
      input.priceSantim,
      input.sortOrder,
      input.tags ?? [],
      input.isAvailable ?? true,
    ],
  );
  return id;
}

async function readItems(categoryId: string): Promise<ItemRow[]> {
  return query<ItemRow>(
    `select id, name, description, price_santim, is_available,
            tags::text[] as tags, sort_order
       from "item"
      where category_id = $1
      order by sort_order`,
    [categoryId],
  );
}

async function ageVenue(venueId: string): Promise<Date> {
  await query(
    `update "venue" set updated_at = now() - interval '1 hour' where id = $1`,
    [venueId],
  );
  return venueUpdatedAt(venueId);
}

async function venueUpdatedAt(venueId: string): Promise<Date> {
  const [row] = await query<{ updated_at: Date }>(
    `select updated_at from "venue" where id = $1`,
    [venueId],
  );
  return row.updated_at;
}

async function openCategory(page: Page, categoryId: string) {
  await page.goto(`/dashboard/menu/${categoryId}`);
}

async function saveItem(page: Page) {
  await page.getByRole("button", { name: /^Save/ }).click();
}

async function fillItem(
  page: Page,
  input: { name: string; price: string; description?: string },
) {
  await page.getByLabel("Dish name").fill(input.name);
  if (input.description !== undefined) {
    await page.getByLabel(/Description/).fill(input.description);
  }
  await page.getByLabel("Price (ETB)").fill(input.price);
}

test("an owner adds items with validation, tags and explicit Save", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-add"), published: true },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await signInAs(context, owner);

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Your menu is still being prepared.")).toBeVisible();

  await openCategory(page, categoryId);
  await expect(
    page.getByRole("heading", { name: "No dishes yet" }),
  ).toBeVisible();
  await expect(
    page.getByText("Add your first dish to Mains."),
  ).toBeVisible();

  const before = await ageVenue(venue.id);

  await page.getByRole("link", { name: "Add dish" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}/new$`));
  await expect(page.getByRole("heading", { name: "New dish" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Add photo/ })).toBeVisible();
  await expect(page.getByText("Optional · one photo")).toBeVisible();

  await saveItem(page);
  await expect(page.getByText("Add a dish name.")).toBeVisible();
  await expect(page.getByText("Add a price.")).toBeVisible();

  await fillItem(page, {
    name: "  Doro   Wat  ",
    price: "380",
    description: "  Slow-cooked   chicken stew.  ",
  });
  await page.getByRole("button", { name: "Spicy" }).click();
  await expect(page.getByRole("button", { name: "Spicy" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await saveItem(page);

  await expect(page.getByText("Saved — live", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  await expect(page.getByText("Doro Wat")).toBeVisible();
  await expect(page.getByText("Available · Spicy")).toBeVisible();
  await expect(page.getByText("ETB 380")).toBeVisible();

  const [saved] = await readItems(categoryId);
  expect(saved.name).toBe("Doro Wat");
  expect(saved.description).toBe("Slow-cooked chicken stew.");
  expect(saved.price_santim).toBe(38_000);
  expect(saved.tags).toEqual(["spicy"]);
  expect(saved.is_available).toBe(true);
  expect(saved.sort_order).toBe(0);
  expect((await venueUpdatedAt(venue.id)).getTime()).toBeGreaterThan(
    before.getTime(),
  );

  // The public menu was cached empty before the save; updateTag must make the
  // new item visible without a manual revalidation.
  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Doro Wat")).toBeVisible();

  await openCategory(page, categoryId);
  await page.getByRole("link", { name: "Add dish" }).click();
  await fillItem(page, { name: "Beef Tibs", price: "220" });
  await saveItem(page);
  await expect(page.getByText("Beef Tibs")).toBeVisible();
  const rows = await readItems(categoryId);
  expect(rows.map((row) => row.sort_order)).toEqual([0, 1]);
});

test("duplicate names and field limits show the approved errors", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-limits") },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await insertItem({
    categoryId,
    name: "Doro Wat",
    priceSantim: 38_000,
    sortOrder: 0,
  });
  await signInAs(context, owner);

  await openCategory(page, categoryId);
  await page.getByRole("link", { name: "Add dish" }).click();

  await fillItem(page, { name: "Doro Wat", price: "120" });
  await saveItem(page);
  await expect(
    page.getByText("This dish already exists in this category.").first(),
  ).toBeVisible();

  await fillItem(page, { name: "A", price: "120" });
  await saveItem(page);
  await expect(page.getByText("Use at least 2 characters.").first()).toBeVisible();

  await fillItem(page, { name: "a".repeat(81), price: "120" });
  await saveItem(page);
  await expect(page.getByText("Use 80 characters or fewer.").first()).toBeVisible();

  await fillItem(page, { name: "New Item", price: "100000" });
  await saveItem(page);
  await expect(page.getByText("Price looks too high.").first()).toBeVisible();

  expect(await readItems(categoryId)).toHaveLength(1);
});

test("a failed save shows a toast and an inline retry banner", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-retry") },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await signInAs(context, owner);

  await openCategory(page, categoryId);
  await page.getByRole("link", { name: "Add dish" }).click();
  await fillItem(page, { name: "Retry Item", price: "150" });

  let failOnce = true;
  const block = async (route: import("@playwright/test").Route) => {
    if (route.request().method() === "POST" && failOnce) {
      failOnce = false;
      await route.abort("failed");
      return;
    }
    await route.continue();
  };
  await page.route("**/dashboard/menu/**", block);

  await saveItem(page);
  await expect(
    page.getByText("Couldn't save. Check your connection and try again.").first(),
  ).toBeVisible();
  expect(
    await page.evaluate(() => {
      const keys: string[] = [];
      for (let index = 0; index < window.sessionStorage.length; index += 1) {
        const key = window.sessionStorage.key(index);
        if (key?.startsWith("maed:item-draft:")) keys.push(key);
      }
      return keys;
    }),
  ).toEqual([]);
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();

  await page.unroute("**/dashboard/menu/**", block);
  await retry.click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  expect(await readItems(categoryId)).toHaveLength(1);
});

test("dirty edits prompt on back and close, while instant fields do not", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-dirty") },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  const itemId = await insertItem({
    categoryId,
    name: "Kitfo",
    priceSantim: 45_050,
    sortOrder: 0,
  });
  await signInAs(context, owner);

  await openCategory(page, categoryId);
  await page.getByRole("link", { name: /Kitfo Available/ }).click();
  await expect(page.getByRole("heading", { name: "Edit dish" })).toBeVisible();
  // Back navigation is guarded by a client-side listener; wait for the editor
  // to hydrate before typing so the input reaches React state, not just the DOM.
  await page.waitForLoadState("networkidle");
  await expect(page.getByLabel("Price (ETB)")).toHaveValue("450.5");

  await page.getByLabel("Dish name").fill("Kitfo Wolaita");
  // A state-driven counter proves React has committed the edit before the
  // browser history traversal fires; the guard reads the committed state.
  await page.getByLabel(/Description/).fill("x");
  await expect(page.getByText("1/200")).toBeVisible();
  // Emulate the browser Back button directly. The guard cancels the traversal
  // before the router commits it, so page.goBack() would wait for a navigation
  // that intentionally never happens.
  await page.evaluate(() => window.history.back());
  await expect(
    page.getByRole("dialog", { name: "Discard changes?" }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}/${itemId}$`));
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Close dish editor" }).click();
  await expect(
    page.getByRole("dialog", { name: "Discard changes?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  expect((await readItems(categoryId))[0].name).toBe("Kitfo");

  // Price and availability save instantly and never arm the discard guard.
  await page.goto(`/dashboard/menu/${categoryId}/${itemId}`);
  await page.getByLabel("Price (ETB)").fill("475.25");
  await page.getByLabel("Dish name").click();
  await expect(page.getByText("Price updated", { exact: true })).toBeVisible();
  await page.getByRole("switch", { name: "Available today" }).click();
  await expect(page.getByText("Marked sold out")).toBeVisible();
  await page.getByRole("button", { name: "Close dish editor" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const [after] = await readItems(categoryId);
  expect(after.price_santim).toBe(47_525);
  expect(after.is_available).toBe(false);

  // Undoing every edit removes the guard: Back leaves without a prompt.
  await page.goto(`/dashboard/menu/${categoryId}/${itemId}`);
  await page.getByLabel("Dish name").fill("Kitfo Draft");
  await page.getByLabel("Dish name").fill("Kitfo");
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("price and availability save instantly from the item list", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-inline"), published: true },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await insertItem({
    categoryId,
    name: "Kitfo",
    priceSantim: 45_050,
    sortOrder: 0,
  });
  await signInAs(context, owner);

  await openCategory(page, categoryId);

  const before = await ageVenue(venue.id);
  await page.getByRole("button", { name: "Edit price for Kitfo" }).click();
  const priceInput = page.getByLabel("Price for Kitfo");
  await expect(priceInput).toHaveValue("450.5");
  await priceInput.fill("475.25");
  await priceInput.press("Enter");

  await expect(page.getByText("ETB 475.25")).toBeVisible();
  await expect(
    page.getByText("Price updated — live", { exact: true }),
  ).toBeVisible();
  const [priced] = await readItems(categoryId);
  expect(priced.price_santim).toBe(47_525);
  expect((await venueUpdatedAt(venue.id)).getTime()).toBeGreaterThan(
    before.getTime(),
  );

  // Invalid input keeps the field open with the approved inline error.
  await page.getByRole("button", { name: "Edit price for Kitfo" }).click();
  await page.getByLabel("Price for Kitfo").fill("abc");
  await page.getByLabel("Price for Kitfo").press("Enter");
  await expect(
    page.getByText("Use a number like 240 or 240.50."),
  ).toBeVisible();
  await expect(page.getByLabel("Price for Kitfo")).toHaveValue("abc");
  expect((await readItems(categoryId))[0].price_santim).toBe(47_525);
  await page.getByLabel("Price for Kitfo").press("Escape");

  // Availability saves instantly and keeps the dish on the public menu.
  await page.getByRole("switch", { name: "Mark Kitfo sold out" }).click();
  await expect(page.getByText("Marked sold out")).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Mark Kitfo available" }),
  ).toHaveAttribute("aria-checked", "false");
  expect((await readItems(categoryId))[0].is_available).toBe(false);

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Kitfo")).toBeVisible();
  await expect(page.getByText("Sold out")).toBeVisible();
  await expect(page.getByText("ETB 475.25")).toBeVisible();

  await openCategory(page, categoryId);
  await page.getByRole("switch", { name: "Mark Kitfo available" }).click();
  await expect(page.getByText("Marked available")).toBeVisible();
  expect((await readItems(categoryId))[0].is_available).toBe(true);
});

test("failed inline saves roll back the optimistic list", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-inline-error") },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await insertItem({
    categoryId,
    name: "Kitfo",
    priceSantim: 45_050,
    sortOrder: 0,
  });
  await signInAs(context, owner);

  await openCategory(page, categoryId);

  const block = async (route: import("@playwright/test").Route) => {
    if (route.request().method() === "POST") {
      // Hold the request briefly so the optimistic UI is observable.
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.abort("failed");
      return;
    }
    await route.continue();
  };
  await page.route("**/dashboard/menu/**", block);

  await page.getByRole("switch", { name: "Mark Kitfo sold out" }).click();
  await expect(
    page.getByText("Couldn't save. Check your connection and try again."),
  ).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Mark Kitfo sold out" }),
  ).toHaveAttribute("aria-checked", "true");

  await page.getByRole("button", { name: "Edit price for Kitfo" }).click();
  await page.getByLabel("Price for Kitfo").fill("500");
  await page.getByLabel("Price for Kitfo").press("Enter");
  await expect(page.getByText("ETB 500", { exact: true })).toBeVisible();
  await expect(page.getByText("ETB 500", { exact: true })).toHaveCount(0);
  await expect(page.getByText("ETB 450.5", { exact: true })).toBeVisible();

  const [after] = await readItems(categoryId);
  expect(after.price_santim).toBe(45_050);
  expect(after.is_available).toBe(true);
});

test("deleting an item confirms and invalidates the public menu", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-delete"), published: true },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await insertItem({
    categoryId,
    name: "Kitfo",
    priceSantim: 45_050,
    sortOrder: 0,
  });
  await signInAs(context, owner);

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Kitfo")).toBeVisible();

  await ageVenue(venue.id);
  await page.goto(`/dashboard/menu/${categoryId}/${await firstItemId(categoryId)}`);
  await page.getByRole("button", { name: "Delete dish" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete Kitfo?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/disappear from your live menu immediately/)).toBeVisible();
  await dialog.getByRole("button", { name: "Delete dish" }).click();

  await expect(page.getByText("Dish deleted")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  await expect(page.getByRole("heading", { name: "No dishes yet" })).toBeVisible();
  expect(await readItems(categoryId)).toHaveLength(0);

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Your menu is still being prepared.")).toBeVisible();
  await expect(page.getByText("Kitfo")).toHaveCount(0);
});

async function firstItemId(categoryId: string): Promise<string> {
  const [row] = await query<{ id: string }>(
    `select id from "item" where category_id = $1 order by sort_order limit 1`,
    [categoryId],
  );
  return row.id;
}
