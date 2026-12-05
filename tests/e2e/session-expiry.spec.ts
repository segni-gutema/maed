import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { query } from "../helpers/db";
import { uniqueSlug } from "../helpers/slug";
import type { ItemDraft } from "@/lib/item-draft";

const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

type DraftFields = ItemDraft;

type PasswordOwner = {
  userId: string;
  email: string;
  password: string;
};

// Auth endpoints are rate limited per IP. A fresh forwarded IP per test keeps
// scenarios independent without truncating shared database state.
let clientIp = "127.0.0.1";
test.beforeEach(async ({ context }) => {
  clientIp = [...randomBytes(4)].map((byte) => 1 + (byte % 254)).join(".");
  await context.setExtraHTTPHeaders({ "x-forwarded-for": clientIp });
});

async function createPasswordOwner(
  request: APIRequestContext,
): Promise<PasswordOwner> {
  const email = `session-expiry-${randomUUID()}@example.test`;
  const password = "a-good-password";

  const response = await request.post("/api/auth/sign-up/email", {
    headers: { "x-forwarded-for": clientIp },
    data: { name: "Session Owner", email, password },
  });
  expect(response.status(), await response.text()).toBe(200);

  const [row] = await query<{ id: string }>(
    `select id from "user" where email = $1`,
    [email],
  );
  expect(row).toBeTruthy();

  return { userId: row.id, email, password };
}

async function createVenue(ownerId: string): Promise<string> {
  const id = randomUUID();
  const slug = uniqueSlug("session-expiry");
  await query(
    `insert into "venue" (id, owner_id, name, slug)
     values ($1, $2, $3, $4)`,
    [id, ownerId, "Session Kitchen", slug],
  );
  return id;
}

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
}): Promise<string> {
  const id = randomUUID();
  await query(
    `insert into "item" (id, category_id, name, price_santim, sort_order)
     values ($1, $2, $3, $4, 0)`,
    [id, input.categoryId, input.name, input.priceSantim],
  );
  return id;
}

async function expireSessions(userId: string): Promise<void> {
  await query(`delete from "session" where user_id = $1`, [userId]);
}

async function signInWithEmail(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function readDrafts(page: Page): Promise<Record<string, DraftFields>> {
  return page.evaluate(() => {
    const drafts: Record<string, DraftFields> = {};
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (!key || !key.startsWith("maed:item-draft:")) continue;
      drafts[key] = JSON.parse(window.sessionStorage.getItem(key) ?? "{}");
    }
    return drafts;
  });
}

async function choosePhoto(page: Page) {
  await page.getByLabel("Dish photo").setInputFiles({
    name: "dish.png",
    mimeType: "image/png",
    buffer: PNG_BYTES,
  });
  await expect(page.getByText("Uploading…")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Save/ })).toBeEnabled();
}

test("a 401 mid-edit stores the draft and restores it after sign-in", async ({
  page,
  request,
}) => {
  const owner = await createPasswordOwner(request);
  const venueId = await createVenue(owner.userId);
  const categoryId = await createCategory(venueId, "Mains");
  const itemId = await insertItem({
    categoryId,
    name: "Kitfo",
    priceSantim: 45_050,
  });

  await page.goto("/sign-in");
  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(`/dashboard/menu/${categoryId}/${itemId}`);
  await page.getByLabel("Dish name").fill("Kitfo Wolaita");
  await page.getByLabel(/Description/).fill("Hand-minced beef, mitmita and kibbeh.");
  await page.getByRole("button", { name: "Spicy" }).click();
  await choosePhoto(page);

  await expireSessions(owner.userId);
  await page.getByRole("button", { name: /^Save/ }).click();

  await expect(page).toHaveURL(/\/sign-in\?next=/);
  const returnPath = new URL(page.url()).searchParams.get("next");
  expect(returnPath).toBe(`/dashboard/menu/${categoryId}/${itemId}`);

  const drafts = await readDrafts(page);
  const draft = Object.values(drafts)[0];
  expect(draft).toBeTruthy();
  expect(draft.name).toBe("Kitfo Wolaita");
  expect(draft.description).toBe("Hand-minced beef, mitmita and kibbeh.");
  expect(draft.tags).toEqual(["spicy"]);
  expect(typeof draft.photoUrl).toBe("string");
  expect(draft).not.toHaveProperty("price");
  expect(draft).not.toHaveProperty("isAvailable");

  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/menu/${categoryId}/${itemId}$`),
  );

  await expect(
    page.getByText("Draft restored. Your unsaved changes are back."),
  ).toBeVisible();
  await expect(page.getByLabel("Dish name")).toHaveValue("Kitfo Wolaita");
  await expect(page.getByLabel(/Description/)).toHaveValue(
    "Hand-minced beef, mitmita and kibbeh.",
  );
  await expect(page.getByRole("button", { name: "Spicy" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();
  // Price saves instantly and is never part of the draft.
  await expect(page.getByLabel("Price (ETB)")).toHaveValue("450.5");

  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));

  const [saved] = await query<{
    name: string;
    description: string | null;
    tags: string[];
    photo_url: string | null;
  }>(
    `select name, description, tags::text[] as tags, photo_url
       from "item" where id = $1`,
    [itemId],
  );
  expect(saved.name).toBe("Kitfo Wolaita");
  expect(saved.description).toBe("Hand-minced beef, mitmita and kibbeh.");
  expect(saved.tags).toEqual(["spicy"]);
  expect(saved.photo_url).toMatch(/item-photo-\d+\.webp$/);

  expect(await readDrafts(page)).toEqual({});
});

test("the new-item route returns to /new and restores the draft without price", async ({
  page,
  request,
}) => {
  const owner = await createPasswordOwner(request);
  const venueId = await createVenue(owner.userId);
  const categoryId = await createCategory(venueId, "Starters");

  await page.goto("/sign-in");
  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(`/dashboard/menu/${categoryId}/new`);
  await page.getByLabel("Dish name").fill("Timatim Salata");
  await page.getByLabel(/Description/).fill("Tomato, onion, jalapeño and lime.");
  await page.getByLabel("Price (ETB)").fill("180");
  await page.getByRole("button", { name: "Vegan" }).click();

  await expireSessions(owner.userId);
  await page.getByRole("button", { name: /^Save/ }).click();

  await expect(page).toHaveURL(/\/sign-in\?next=/);
  const returnPath = new URL(page.url()).searchParams.get("next");
  expect(returnPath).toBe(`/dashboard/menu/${categoryId}/new`);

  const drafts = await readDrafts(page);
  const draft = Object.values(drafts)[0];
  expect(draft).toBeTruthy();
  expect(draft.name).toBe("Timatim Salata");
  expect(draft.tags).toEqual(["vegan"]);
  expect(draft).not.toHaveProperty("price");

  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/menu/${categoryId}/new$`),
  );

  await expect(
    page.getByText("Draft restored. Your unsaved changes are back."),
  ).toBeVisible();
  await expect(page.getByLabel("Dish name")).toHaveValue("Timatim Salata");
  await expect(page.getByRole("button", { name: "Vegan" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Price (ETB)")).toHaveValue("");

  await page.getByLabel("Price (ETB)").fill("180");
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  await expect(page.getByText("Timatim Salata")).toBeVisible();
  expect(await readDrafts(page)).toEqual({});
});

test("discarding a restored draft clears it", async ({ page, request }) => {
  const owner = await createPasswordOwner(request);
  const venueId = await createVenue(owner.userId);
  const categoryId = await createCategory(venueId, "Desserts");

  await page.goto("/sign-in");
  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(`/dashboard/menu/${categoryId}/new`);
  await page.getByLabel("Dish name").fill("Baklava");
  await page.getByLabel("Price (ETB)").fill("150");

  await expireSessions(owner.userId);
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=/);

  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/menu/${categoryId}/new$`),
  );
  await expect(page.getByLabel("Dish name")).toHaveValue("Baklava");

  await page.getByRole("button", { name: "Close dish editor" }).click();
  await expect(
    page.getByRole("dialog", { name: "Discard changes?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Discard" }).click();

  await expect(page).toHaveURL(new RegExp(`/dashboard/menu/${categoryId}$`));
  expect(await readDrafts(page)).toEqual({});
});

test("a 5xx save error never stores a draft or redirects", async ({
  page,
  request,
}) => {
  const owner = await createPasswordOwner(request);
  const venueId = await createVenue(owner.userId);
  const categoryId = await createCategory(venueId, "Sides");

  await page.goto("/sign-in");
  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(`/dashboard/menu/${categoryId}/new`);
  await page.getByLabel("Dish name").fill("Injera");
  await page.getByLabel("Price (ETB)").fill("20");

  await page.route("**/dashboard/menu/**", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({ status: 500, body: "Server error" });
      return;
    }
    await route.continue();
  });

  await page.getByRole("button", { name: /^Save/ }).click();

  await expect(
    page.getByText("Couldn't save. Check your connection and try again.").first(),
  ).toBeVisible();
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/menu/${categoryId}/new$`),
  );
  expect(await readDrafts(page)).toEqual({});
  expect(await query(`select id from "item" where category_id = $1`, [categoryId]))
    .toHaveLength(0);
});

test("client validation errors never store a draft or redirect", async ({
  page,
  request,
}) => {
  const owner = await createPasswordOwner(request);
  const venueId = await createVenue(owner.userId);
  const categoryId = await createCategory(venueId, "Drinks");

  await page.goto("/sign-in");
  await signInWithEmail(page, owner.email, owner.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(`/dashboard/menu/${categoryId}/new`);
  await page.getByLabel("Dish name").fill("A");
  await page.getByLabel("Price (ETB)").fill("120");

  await expireSessions(owner.userId);
  await page.getByRole("button", { name: /^Save/ }).click();

  await expect(page.getByText("Use at least 2 characters.").first()).toBeVisible();
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/menu/${categoryId}/new$`),
  );
  expect(await readDrafts(page)).toEqual({});
});
