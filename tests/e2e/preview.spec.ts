import { expect, test } from "@playwright/test";
import { query } from "../helpers/db";
import { createOwner, createVenue, signInAs } from "../helpers/owner";
import { insertCategory, insertItem } from "../helpers/menu";
import { uniqueSlug } from "../helpers/slug";

test("the dashboard preview shows the same menu a guest sees", async ({
  page,
  context,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("preview-match");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Preview Kitchen",
    published: true,
  });
  const mains = await insertCategory(venue.id, "Mains");
  await insertItem(mains, "Doro Wat");
  await query(
    `update "item" set tags = $2::item_tag[] where category_id = $1`,
    [mains, ["spicy"]],
  );
  await insertItem(mains, "Kitfo");
  await query(
    `update "item" set is_available = false where category_id = $1 and name = 'Kitfo'`,
    [mains],
  );
  await insertCategory(venue.id, "Empty Category");

  await signInAs(context, owner);
  await page.goto("/dashboard/preview");

  await expect(
    page.getByRole("heading", { level: 1, name: "Preview Kitchen" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mains" })).toBeVisible();
  await expect(page.getByText("Empty Category")).toHaveCount(0);
  await expect(page.getByText("Doro Wat")).toBeVisible();
  await expect(page.getByText("Spicy")).toBeVisible();
  await expect(page.getByText("Sold out")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Create your free menu" }),
  ).toHaveCount(0);

  await page.goto(`/m/${slug}`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Preview Kitchen" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mains" })).toBeVisible();
  await expect(page.getByText("Empty Category")).toHaveCount(0);
  await expect(page.getByText("Doro Wat")).toBeVisible();
  await expect(page.getByText("Spicy")).toBeVisible();
  await expect(page.getByText("Sold out")).toBeVisible();
});

test("an unpublished preview stays visible while the public link is unavailable", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithPreview();
  await signInAs(context, owner);

  await page.goto("/dashboard/preview");
  await expect(page.getByText("Doro Wat")).toBeVisible();
  await expect(
    page.getByText("Preview · not visible to diners"),
  ).toBeVisible();

  const response = await page.goto(`/m/${venue.slug}`);
  expect(response?.status()).toBe(404);
});

async function createOwnerWithPreview() {
  const owner = await createOwner();
  const slug = uniqueSlug("preview-draft");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Draft Preview Kitchen",
    published: false,
  });
  const categoryId = await insertCategory(venue.id, "Mains");
  await insertItem(categoryId, "Doro Wat");
  return { owner, venue };
}
