import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { query } from "../helpers/db";
import { createOwnerWithVenue, signInAs } from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

/** A valid 1×1 PNG; the browser compresses it to WebP before upload. */
const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const UPLOAD_PATH = "**/api/onboarding/upload";
const SERVER_LOG = "tests/e2e/.artifacts/server.log";

async function expectBlobDeleted(url: string) {
  await expect
    .poll(
      () => {
        try {
          return readFileSync(SERVER_LOG, "utf8").includes(
            `[blob-stub] delete ${url}`,
          );
        } catch {
          return false;
        }
      },
      { timeout: 5_000, message: `expected a Blob deletion for ${url}` },
    )
    .toBe(true);
}

type StoredItem = {
  photo_url: string | null;
  updated_at: Date;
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
  photoUrl?: string | null;
}): Promise<string> {
  const id = randomUUID();
  await query(
    `insert into "item"
       (id, category_id, name, price_santim, sort_order, photo_url)
     values ($1, $2, $3, $4, 0, $5)`,
    [id, input.categoryId, input.name, input.priceSantim, input.photoUrl ?? null],
  );
  return id;
}

async function readItem(itemId: string): Promise<StoredItem> {
  const [row] = await query<StoredItem>(
    `select photo_url, updated_at from "item" where id = $1`,
    [itemId],
  );
  return row;
}

async function venueUpdatedAt(venueId: string): Promise<Date> {
  const [row] = await query<{ updated_at: Date }>(
    `select updated_at from "venue" where id = $1`,
    [venueId],
  );
  return row.updated_at;
}

async function ageVenue(venueId: string): Promise<Date> {
  await query(
    `update "venue" set updated_at = now() - interval '1 hour' where id = $1`,
    [venueId],
  );
  return venueUpdatedAt(venueId);
}

async function choosePhoto(page: Page) {
  await page.getByLabel("Dish photo").setInputFiles({
    name: "dish.png",
    mimeType: "image/png",
    buffer: PNG_BYTES,
  });
}

async function waitForUpload(page: Page) {
  await expect(page.getByText("Uploading…")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Save/ })).toBeEnabled();
}

test("an owner uploads one photo and sees it on the item row and public menu", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-photo-add"), published: true },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await signInAs(context, owner);

  const before = await ageVenue(venue.id);

  await page.goto(`/dashboard/menu/${categoryId}/new`);
  await page.getByLabel("Dish name").fill("Doro Wat");
  await page.getByLabel("Price (ETB)").fill("380");
  await expect(page.getByRole("button", { name: "Add photo" })).toBeVisible();

  await choosePhoto(page);
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();
  await waitForUpload(page);

  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  await expect(page.getByText("Doro Wat")).toBeVisible();

  const [row] = await query<{ id: string; photo_url: string | null }>(
    `select id, photo_url from "item" where category_id = $1`,
    [categoryId],
  );
  expect(row.photo_url).toMatch(
    new RegExp(
      `^http://127\\.0\\.0\\.1:3100/__e2e__/blob/venues/${venue.id}/item-photo-\\d+\\.webp$`,
    ),
  );
  expect((await venueUpdatedAt(venue.id)).getTime()).toBeGreaterThan(
    before.getTime(),
  );

  await expect(
    page.locator(`img[src="${row.photo_url}"]`),
  ).toBeVisible();

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Doro Wat")).toBeVisible();
  await expect(page.getByRole("img", { name: "Doro Wat" })).toBeVisible();
});

test("oversized and unsupported files show the approved errors", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-photo-limits") },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await signInAs(context, owner);

  let uploads = 0;
  await page.route(UPLOAD_PATH, async (route) => {
    uploads += 1;
    await route.abort("failed");
  });

  await page.goto(`/dashboard/menu/${categoryId}/new`);

  await page.getByLabel("Dish photo").setInputFiles({
    name: "huge.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  });
  await expect(
    page.getByText("File too large. Maximum 10 MB."),
  ).toBeVisible();

  await page.getByLabel("Dish photo").setInputFiles({
    name: "photo.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("GIF89a", "ascii"),
  });
  await expect(
    page.getByText("Unsupported format. Use JPEG, PNG, or WebP."),
  ).toBeVisible();

  expect(uploads).toBe(0);
});

test("Save is gated during upload and a failed upload can be retried", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-photo-retry") },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  await signInAs(context, owner);

  await page.goto(`/dashboard/menu/${categoryId}/new`);
  await page.getByLabel("Dish name").fill("Tibs");
  await page.getByLabel("Price (ETB)").fill("220");

  let releaseUpload: () => void = () => {};
  const uploadGate = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  await page.route(UPLOAD_PATH, async (route) => {
    await uploadGate;
    await route.continue();
  });

  await choosePhoto(page);
  await expect(page.getByText("Uploading…").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Save/ })).toBeDisabled();

  releaseUpload();
  await waitForUpload(page);
  await page.unroute(UPLOAD_PATH);

  // A failed upload keeps the form usable and offers a retry.
  let failOnce = true;
  const failUpload = async (route: import("@playwright/test").Route) => {
    if (!failOnce) {
      await route.continue();
      return;
    }
    failOnce = false;
    await route.abort("failed");
  };
  await page.route(UPLOAD_PATH, failUpload);
  await choosePhoto(page);
  await expect(
    page.getByText("Couldn't upload. Check your connection and try again."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Save/ })).toBeEnabled();

  await page.unroute(UPLOAD_PATH, failUpload);
  await page.getByRole("button", { name: "Retry" }).click();
  await waitForUpload(page);
  await expect(
    page.getByText("Couldn't upload. Check your connection and try again."),
  ).toHaveCount(0);

  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  const [saved] = await query<{ photo_url: string | null }>(
    `select photo_url from "item" where category_id = $1`,
    [categoryId],
  );
  expect(saved.photo_url).toContain("/__e2e__/blob/venues/");
});

test("replacing or removing a photo updates the stored URL and layout", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("item-photo-replace"), published: true },
  });
  const categoryId = await createCategory(venue.id, "Mains");
  const oldPhoto = `http://127.0.0.1:3100/__e2e__/blob/venues/${venue.id}/old-photo.webp`;
  const itemId = await insertItem({
    categoryId,
    name: "Kitfo",
    priceSantim: 45_050,
    photoUrl: oldPhoto,
  });
  await signInAs(context, owner);

  await page.goto(`/dashboard/menu/${categoryId}/${itemId}`);
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible();

  await choosePhoto(page);
  await waitForUpload(page);
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));

  const replaced = await readItem(itemId);
  expect(replaced.photo_url).not.toBe(oldPhoto);
  expect(replaced.photo_url).toContain(
    `/__e2e__/blob/venues/${venue.id}/item-photo-`,
  );
  const replacedUrl = replaced.photo_url as string;
  await expect(page.locator(`img[src="${replacedUrl}"]`)).toBeVisible();
  await expectBlobDeleted(oldPhoto);

  // Removing the photo clears the column and returns to the no-photo layout.
  await page.goto(`/dashboard/menu/${categoryId}/${itemId}`);
  await page.getByRole("button", { name: "Remove photo" }).click();
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));

  expect((await readItem(itemId)).photo_url).toBeNull();
  await expect(page.locator('img[src*="/__e2e__/blob/"]')).toHaveCount(0);
  await expectBlobDeleted(replacedUrl);

  // Deleting an item also asks the Blob store to remove its photo.
  const deletedPhoto = `http://127.0.0.1:3100/__e2e__/blob/venues/${venue.id}/deleted-photo.webp`;
  const deletedItemId = await insertItem({
    categoryId,
    name: "Shiro",
    priceSantim: 12_000,
    photoUrl: deletedPhoto,
  });
  await page.goto(`/dashboard/menu/${categoryId}/${deletedItemId}`);
  await page.getByRole("button", { name: "Delete dish" }).click();
  await page
    .getByRole("dialog", { name: "Delete Shiro?" })
    .getByRole("button", { name: "Delete dish" })
    .click();
  await expect(page.getByText("Dish deleted")).toBeVisible();
  await expectBlobDeleted(deletedPhoto);

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByText("Kitfo")).toBeVisible();
  await expect(page.getByRole("img", { name: "Kitfo" })).toHaveCount(0);
});
