import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  getFunnelEvents,
  getPublishState,
  getVenueBySlug,
  query,
} from "../helpers/db";
import { e2eBaseUrl } from "../helpers/env";
import {
  createOwner,
  createOwnerWithVenue,
  createVenue,
  signInAs,
} from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

async function insertCategory(venueId: string, name = "Mains") {
  const id = randomUUID();
  await query(
    `insert into "category" (id, venue_id, name, sort_order)
     values ($1, $2, $3, 0)`,
    [id, venueId, name],
  );
  return id;
}

async function insertItem(categoryId: string, name = "Doro Wat") {
  await query(
    `insert into "item" (id, category_id, name, price_santim, sort_order)
     values ($1, $2, $3, 38000, 0)`,
    [randomUUID(), categoryId, name],
  );
}

test("draft Home shows the progress card, checklist and next step", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { name: "Draft Kitchen" },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard");

  await expect(
    page.getByRole("heading", { name: "Let's get your menu live." }),
  ).toBeVisible();
  await expect(page.getByText("Draft · only you can see this")).toBeVisible();
  await expect(page.getByText("0 of 3 done")).toBeVisible();
  await expect(page.getByText("Next: Add menu items")).toBeVisible();
  await expect(page.getByText("Empty — add your first dish")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add items", exact: true }),
  ).toBeVisible();
});

test("publishing with zero items is blocked with the approved copy", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue();
  await signInAs(context, owner);

  await page.goto("/dashboard");
  await page
    .getByRole("button", { name: /Publish your menu/ })
    .click();

  await expect(
    page.getByText("Add at least one dish before publishing."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/menu$/);
});

test("first publish sets both timestamps, writes one event and shows success", async ({
  page,
  context,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("first-publish");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Selam Kitchen",
    published: false,
  });
  const categoryId = await insertCategory(venue.id);
  await insertItem(categoryId);

  await signInAs(context, owner);
  await context.addCookies([
    {
      name: "maed_utm",
      value: JSON.stringify({ source: "e2e", campaign: "publish" }),
      url: e2eBaseUrl(),
      sameSite: "Lax",
    },
  ]);

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Publish menu", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "Publish your menu?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("1 category · 1 item")).toBeVisible();
  await expect(
    dialog.getByText(
      "Your link is permanent after publishing because printed QR codes point to it. You can still edit your menu anytime.",
    ),
  ).toBeVisible();

  await page.getByRole("button", { name: "Publish now" }).click();
  await expect(
    page.getByRole("heading", { name: "You're live." }),
  ).toBeVisible({ timeout: 10_000 });

  const state = await getPublishState(slug);
  expect(state?.publishedAt).toBeInstanceOf(Date);
  expect(state?.firstPublishedAt).toBeInstanceOf(Date);

  await expect
    .poll(async () => (await getFunnelEvents({ venueId: venue.id })).length)
    .toBe(1);
  const events = await getFunnelEvents({ venueId: venue.id });
  expect(events[0]).toMatchObject({
    event_type: "first_publish",
    user_id: owner.id,
  });
  expect(events[0]?.metadata).toMatchObject({
    utm_source: "e2e",
    utm_campaign: "publish",
  });

  await page.getByRole("button", { name: "Back to dashboard" }).click();
  await expect(
    page.getByRole("heading", { name: "Your menu is live." }),
  ).toBeVisible();
  await expect(page.getByText("Live · 1 item")).toBeVisible();
  await expect(page.getByText("3/3 done")).toBeVisible();
  await expect(page.getByRole("link", { name: "View menu" })).toBeVisible();
  await expect(page.getByRole("link", { name: "QR code" })).toBeVisible();
  await expect(page.getByText(`/m/${slug}`)).toBeVisible();
});

test("republish does not write another first_publish event", async ({
  page,
  context,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("republish");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Returning Kitchen",
    published: true,
  });
  const categoryId = await insertCategory(venue.id);
  await insertItem(categoryId);
  await query('update "venue" set published_at = null where id = $1', [
    venue.id,
  ]);

  await signInAs(context, owner);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Publish menu", exact: true }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await expect(
    page.getByRole("heading", { name: "You're live." }),
  ).toBeVisible({ timeout: 10_000 });

  const state = await getPublishState(slug);
  expect(state?.publishedAt).toBeInstanceOf(Date);
  expect(state?.firstPublishedAt).toBeInstanceOf(Date);
  expect(await getFunnelEvents({ venueId: venue.id })).toHaveLength(0);
});

test("saved edits go live immediately after publishing", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { name: "Before Kitchen", published: true },
  });
  const categoryId = await insertCategory(venue.id);
  await insertItem(categoryId);

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Before Kitchen",
  );

  await signInAs(context, owner);
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Venue details" }).click();
  await page.getByLabel("Restaurant name").fill("After Kitchen");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Venue saved");

  await page.goto(`/m/${venue.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "After Kitchen",
  );
});

test("a slug change after first publish is rejected server-side", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: true, slug: uniqueSlug("locked") },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Venue details" }).click();
  const slugInput = page.getByLabel("Menu link");
  await expect(slugInput).toBeDisabled();

  // Bypass the disabled UI to prove the action rejects the change even when a
  // crafted request reaches it.
  await slugInput.evaluate((element: HTMLInputElement) => {
    element.disabled = false;
    element.removeAttribute("disabled");
  });
  const nextSlug = uniqueSlug("changed");
  await slugInput.fill(nextSlug);
  const save = page.getByRole("button", { name: "Save changes" });
  await save.evaluate((element: HTMLButtonElement) => {
    element.disabled = false;
    element.removeAttribute("disabled");
  });
  await save.click();

  await expect(
    page.getByText("Your public link can't change after your first publish."),
  ).toBeVisible();
  expect(await getVenueBySlug(venue.slug)).not.toBeNull();
  expect(await getVenueBySlug(nextSlug)).toBeNull();
});

test("preview labels a published venue as live", async ({ page, context }) => {
  const { owner } = await createOwnerWithVenue({
    venue: { published: true, name: "Published Preview Kitchen" },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/preview");
  await expect(page.getByText("Live preview")).toBeVisible();
  await expect(page.getByText("Preview · not visible to diners")).toHaveCount(0);
});

test("preview renders an unpublished venue with noindex and is auth-protected", async ({
  page,
  context,
}) => {
  const owner = await createOwner();
  const slug = uniqueSlug("preview");
  const venue = await createVenue({
    ownerId: owner.id,
    slug,
    name: "Preview Kitchen",
    published: false,
  });
  const categoryId = await insertCategory(venue.id, "Breakfast");
  await insertItem(categoryId, "Ful Medames");

  await signInAs(context, owner);
  await page.goto("/dashboard/preview");

  await expect(
    page.getByText("Preview · not visible to diners"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Preview Kitchen" }),
  ).toBeVisible();
  await expect(page.getByText("Ful Medames")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Breakfast" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );

  const publicResponse = await page.goto(`/m/${slug}`);
  expect(publicResponse?.status()).toBe(404);

  await context.clearCookies();
  await page.goto("/dashboard/preview");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard%2Fpreview$/);
});
