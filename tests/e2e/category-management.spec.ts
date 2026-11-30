import { expect, test } from "@playwright/test";
import { query } from "../helpers/db";
import { createOwnerWithVenue, signInAs } from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

async function insertUnavailableItem(categoryId: string, name: string) {
  await query(
    `insert into "item" (category_id, name, price_santim, sort_order, is_available)
     values ($1, $2, 22000, 0, false)`,
    [categoryId, name],
  );
}

async function readCategoryByName(name: string) {
  return query<{ id: string }>(
    `select id from "category" where name = $1 order by created_at`,
    [name],
  );
}

test("an owner adds, renames and deletes a category", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("category-crud") },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/menu");
  await expect(
    page.getByRole("heading", { name: "Your menu is empty" }),
  ).toBeVisible();
  await expect(page.getByText("0 categories · 0 items")).toBeVisible();

  await page.getByRole("button", { name: "Add category", exact: true }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Category name").fill("  Mains  ");
  await form.getByLabel(/Description/).fill("Dishes to share");
  await form.getByRole("button", { name: "Add category" }).click();

  await expect(page.getByText("Category added")).toBeVisible();
  await expect(page.getByRole("link", { name: /Mains/ })).toBeVisible();
  await expect(page.getByText("0 items", { exact: true })).toBeVisible();

  const [created] = await readCategoryByName("Mains");
  expect(created).toBeTruthy();
  await insertUnavailableItem(created.id, "Doro Wat");

  await page.reload();
  await expect(page.getByText("1 item · 1 sold out")).toBeVisible();

  // The category card opens the category route.
  await page.getByRole("link", { name: /Mains/ }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${created.id}$`));
  await expect(page.getByRole("heading", { name: "Mains" })).toBeVisible();

  await page.getByRole("link", { name: "Back to menu" }).click();

  // Duplicate names are rejected case-insensitively.
  await page.getByRole("button", { name: "Category", exact: true }).click();
  await form.getByLabel("Category name").fill("mains");
  await form.getByRole("button", { name: "Add category" }).click();
  await expect(form.getByText("This category already exists.")).toBeVisible();
  await form.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Discard" }).click();

  // Rename through the options sheet.
  await page.getByRole("button", { name: "Options for Mains" }).click();
  await page.getByRole("button", { name: "Rename category" }).click();
  await form.getByLabel("Category name").fill("Mains & Grills");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Category saved")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Mains & Grills/ }),
  ).toBeVisible();

  // Delete confirms, cascades the item, and returns the empty state.
  await page.getByRole("button", { name: "Options for Mains & Grills" }).click();
  await page.getByRole("button", { name: "Delete category" }).click();
  await expect(
    page.getByRole("heading", { name: "Delete Mains & Grills?" }),
  ).toBeVisible();
  await expect(page.getByText(/This will also delete 1 dish\./)).toBeVisible();
  await page.getByRole("button", { name: "Delete category" }).click();

  await expect(page.getByText("Category deleted")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your menu is empty" }),
  ).toBeVisible();
  expect(await readCategoryByName("Mains & Grills")).toHaveLength(0);
  expect(
    await query(`select id from "item" where category_id = $1`, [created.id]),
  ).toHaveLength(0);
});

test("closing a dirty category sheet asks before discarding", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("category-discard") },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/menu");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Category name").fill("Starters");

  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Discard changes?" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(form.getByLabel("Category name")).toHaveValue("Starters");

  await form.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("0 categories · 0 items")).toBeVisible();
});
