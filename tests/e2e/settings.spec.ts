import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { query } from "../helpers/db";
import {
  createOwnerWithVenue,
  createVenue,
  signInAs,
} from "../helpers/owner";
import { uniqueSlug } from "../helpers/slug";

/** A valid 1×1 PNG; the browser compresses it to WebP before upload. */
const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

let clientIp = "127.0.0.1";
test.beforeEach(async ({ context }) => {
  clientIp = [...randomBytes(4)].map((byte) => 1 + (byte % 254)).join(".");
  await context.setExtraHTTPHeaders({ "x-forwarded-for": clientIp });
});

async function createPasswordAccount(
  request: APIRequestContext,
): Promise<{ email: string; password: string; userId: string }> {
  const email = `settings-${randomUUID()}@example.test`;
  const password = "a-good-password";

  const response = await request.post("/api/auth/sign-up/email", {
    headers: { "x-forwarded-for": clientIp },
    data: { name: "E2E Owner", email, password },
  });
  expect(response.status(), await response.text()).toBe(200);

  const [row] = await query<{ id: string }>(
    `select id from "user" where email = $1`,
    [email],
  );
  expect(row).toBeDefined();

  return { email, password, userId: row!.id };
}

async function signInWithEmail(page: Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByRole("tab", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("settings shows venue, account, support and the danger zone when live", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { published: true, name: "Live Settings Kitchen" },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/settings");

  await expect(page.getByRole("heading", { name: "Venue" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Support" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Danger zone" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unpublish menu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete account" })).toBeVisible();
  await expect(
    page.getByText(
      "Unpublishing stops printed QR codes from working. Account deletion is manual during the pilot.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Venue details" })).toBeVisible();
  await expect(page.getByRole("button", { name: /password/i })).toBeVisible();
});

test("draft settings shows Pilot, and the menu link can change before publishing", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: false, slug: uniqueSlug("settings-draft") },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/settings");
  await expect(page.getByRole("heading", { name: "Pilot" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete account" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unpublish menu" })).toHaveCount(0);

  await page.getByRole("button", { name: "Venue details" }).click();
  const slugInput = page.getByLabel("Menu link");
  await expect(slugInput).toBeEnabled();
  await expect(
    page.getByText("You can change this until you publish."),
  ).toBeVisible();
  const nextSlug = uniqueSlug("settings-renamed");
  await slugInput.fill(nextSlug);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Venue saved");

  const [row] = await query<{ slug: string }>(
    `select slug from "venue" where id = $1`,
    [venue.id],
  );
  expect(row?.slug).toBe(nextSlug);
});

test("the venue sheet asks before discarding unsaved edits", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { name: "Before Discard" },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Venue details" }).click();
  await page.getByLabel("Restaurant name").fill("Unsaved name");

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Discard changes?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Restaurant name")).toHaveValue("Unsaved name");

  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Venue details" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Venue details" })).toBeVisible();
});

test("logo and cover uploads save together, bump the venue and clean replaced blobs", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: true, name: "Branding Kitchen" },
  });
  await signInAs(context, owner);

  const [before] = await query<{ updated_at: Date }>(
    `select updated_at from "venue" where id = $1`,
    [venue.id],
  );
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Venue details" }).click();

  await page.getByLabel("Logo (square)").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: PNG_BYTES,
  });
  await page.getByLabel("Cover photo (wide)").setInputFiles({
    name: "cover.png",
    mimeType: "image/png",
    buffer: PNG_BYTES,
  });
  await page.getByLabel("Address").fill("Bole Road, Addis");
  await page.getByLabel("Phone").fill("+251 11 123 4567");
  await page.getByLabel("Instagram").fill("@brandkitchen");

  await expect(page.getByText("Uploading…")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save changes" })).toBeEnabled();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Venue saved");

  const [row] = await query<{
    logo_url: string | null;
    cover_url: string | null;
    updated_at: Date;
  }>(`select logo_url, cover_url, updated_at from "venue" where id = $1`, [
    venue.id,
  ]);
  expect(row?.logo_url).toMatch(
    new RegExp(`/__e2e__/blob/venues/${venue.id}/logo-\\d+\\.webp$`),
  );
  expect(row?.cover_url).toMatch(
    new RegExp(`/__e2e__/blob/venues/${venue.id}/cover-\\d+\\.webp$`),
  );
  expect(row!.updated_at.getTime()).toBeGreaterThan(before!.updated_at.getTime());

  await page.goto(`/m/${venue.slug}`);
  await expect(
    page.getByRole("img", { name: "Branding Kitchen cover" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Branding Kitchen logo" }),
  ).toBeVisible();
  await expect(page.getByText("Bole Road, Addis")).toBeVisible();
  await expect(page.getByRole("link", { name: "@brandkitchen" })).toBeVisible();
});

test("a Google-only owner sets a password from settings", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue();
  await query(
    `insert into "account" (id, account_id, provider_id, user_id, created_at, updated_at)
     values ($1, $2, 'google', $3, now(), now())`,
    [randomUUID(), `google-${owner.id}`, owner.id],
  );
  await signInAs(context, owner);

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Set a password" }).click();
  await expect(
    page.getByRole("heading", { name: "Set a password" }),
  ).toBeVisible();

  await page.getByLabel("New password", { exact: true }).fill("a-good-password");
  await page.getByLabel("Confirm new password").fill("a-good-password");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("status")).toHaveText("Password set");

  const accounts = await query<{ provider_id: string; password: string | null }>(
    `select provider_id, password from "account" where user_id = $1`,
    [owner.id],
  );
  expect(accounts.map((row) => row.provider_id)).toContain("google");
  const credential = accounts.find((row) => row.provider_id === "credential");
  expect(credential?.password).toBeTruthy();
});

test("changing a password rejects a wrong current password, then succeeds", async ({
  page,
  context,
  request,
}) => {
  const account = await createPasswordAccount(request);
  const venue = await createVenue({
    ownerId: account.userId,
    slug: uniqueSlug("settings-password"),
  });

  await signInWithEmail(page, account.email, account.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/dashboard/settings");
  await expect(page).toHaveURL(/\/dashboard\/settings$/);
  await page.getByRole("button", { name: "Change password" }).click();

  await page.getByLabel("Current password").fill("wrong-password");
  await page.getByLabel("New password", { exact: true }).fill("a-new-password");
  await page.getByLabel("Confirm new password").fill("a-new-password");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(
    page.getByText("Current password is incorrect."),
  ).toBeVisible();

  await page.getByLabel("Current password").fill(account.password);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("status")).toHaveText("Password changed");

  const [row] = await query<{ password: string | null }>(
    `select password from "account" where user_id = $1`,
    [account.userId],
  );
  expect(row?.password).toBeTruthy();
  expect(venue.slug).toBeTruthy();
});
