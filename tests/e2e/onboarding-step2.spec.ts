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

type VenueBranding = {
  logo_url: string | null;
  cover_url: string | null;
  address: string | null;
  phone: string | null;
  instagram: string | null;
};

async function readBranding(venueId: string): Promise<VenueBranding> {
  const [row] = await query<VenueBranding>(
    `select logo_url, cover_url, address, phone, instagram
       from "venue" where id = $1`,
    [venueId],
  );
  return row;
}

async function chooseImage(page: Page, buttonName: string) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: buttonName }).click();
  await (await chooser).setFiles({
    name: `${buttonName.split(" ")[0]!.toLowerCase()}.png`,
    mimeType: "image/png",
    buffer: PNG_BYTES,
  });
}

test("step 2 uploads branding and saves contact details together", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("step2-save"), published: false },
  });
  await signInAs(context, owner);

  await page.goto("/onboarding/step2");
  await expect(
    page.getByRole("heading", { name: "Logo, cover and contact" }),
  ).toBeVisible();

  await chooseImage(page, "Logo (square)");
  await chooseImage(page, "Cover photo (wide)");
  await expect(page.getByLabel("Address")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(2);
  await page.getByLabel("Address").fill("Bole Road, Addis Ababa");
  await page.getByLabel("Phone").fill("+251 11 123 4567");
  await page.getByLabel("Instagram").fill("selam.kitchen");

  await expect(page.getByText("Uploading…")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/onboarding\/step3$/);

  const branding = await readBranding(venue.id);
  expect(branding.logo_url).toMatch(
    new RegExp(`/__e2e__/blob/venues/${venue.id}/logo-\\d+\\.webp$`),
  );
  expect(branding.cover_url).toMatch(
    new RegExp(`/__e2e__/blob/venues/${venue.id}/cover-\\d+\\.webp$`),
  );
  expect(branding.address).toBe("Bole Road, Addis Ababa");
  expect(branding.phone).toBe("+251 11 123 4567");
  expect(branding.instagram).toBe("selam.kitchen");

  // Returning to the step preserves the saved values so the owner can edit.
  await page.goto("/onboarding/step2");
  await expect(page.getByLabel("Address")).toHaveValue("Bole Road, Addis Ababa");
  await expect(page.getByLabel("Phone")).toHaveValue("+251 11 123 4567");
  await expect(page.getByLabel("Instagram")).toHaveValue("selam.kitchen");
});

test("step 2 skip discards local selections without uploading", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { slug: uniqueSlug("step2-skip"), published: false },
  });
  await signInAs(context, owner);

  let uploads = 0;
  await page.route(UPLOAD_PATH, async (route) => {
    uploads += 1;
    await route.abort("failed");
  });

  await page.goto("/onboarding/step2");
  await chooseImage(page, "Logo (square)");
  await expect(page.getByRole("button", { name: "Remove" })).toBeVisible();
  await page.getByLabel("Address").fill("Bole Road, Addis Ababa");
  await page.getByRole("button", { name: "Skip for now" }).click();

  await expect(page).toHaveURL(/\/onboarding\/step3$/);
  expect(uploads).toBe(0);

  const branding = await readBranding(venue.id);
  expect(branding).toMatchObject({
    logo_url: null,
    cover_url: null,
    address: null,
    phone: null,
    instagram: null,
  });
});
