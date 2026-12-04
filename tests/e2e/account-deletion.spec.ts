import { randomBytes, randomUUID } from "node:crypto";
import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { getRetiredSlug, query } from "../helpers/db";
import {
  createOwnerWithVenue,
  createVenue,
  signInAs,
} from "../helpers/owner";
import { authSecret, e2eBaseUrl } from "../helpers/env";
import { uniqueSlug } from "../helpers/slug";
import {
  createDeletionProof,
  createGoogleReauthChallenge,
  DELETE_ACCOUNT_GOOGLE_COOKIE,
  DELETE_ACCOUNT_REAUTH_COOKIE,
} from "@/lib/account-deletion";
import { deleteAccountCopy } from "@/lib/copy";
import { PASSWORD_REAUTH_MAX_FAILURES } from "@/lib/reauth-throttle-config";

const PROOF_COOKIE = DELETE_ACCOUNT_REAUTH_COOKIE;

async function hasCookie(
  context: BrowserContext,
  name: string,
): Promise<boolean> {
  return (await context.cookies()).some((cookie) => cookie.name === name);
}

let clientIp = "127.0.0.1";
test.beforeEach(async ({ context }) => {
  clientIp = [...randomBytes(4)].map((byte) => 1 + (byte % 254)).join(".");
  await context.setExtraHTTPHeaders({ "x-forwarded-for": clientIp });
});

async function createPasswordAccount(
  request: APIRequestContext,
): Promise<{ email: string; password: string; userId: string }> {
  const email = `delete-${randomUUID()}@example.test`;
  const password = "a-good-password";

  const response = await request.post("/api/auth/sign-up/email", {
    headers: { "x-forwarded-for": clientIp },
    data: { name: "Delete E2E Owner", email, password },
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
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function seedMenu(venueId: string): Promise<void> {
  const categoryId = randomUUID();
  await query(
    `update "venue" set logo_url = $2, cover_url = $3 where id = $1`,
    [
      venueId,
      "https://blob.example.test/venues/delete/logo.webp",
      "https://blob.example.test/venues/delete/cover.webp",
    ],
  );
  await query(
    `insert into "category" (id, venue_id, name, sort_order)
     values ($1, $2, 'Mains', 0)`,
    [categoryId, venueId],
  );
  await query(
    `insert into "item" (id, category_id, name, price_santim, sort_order, photo_url)
     values ($1, $2, 'Kitfo', 45000, 0, $3)`,
    [
      randomUUID(),
      categoryId,
      "https://blob.example.test/venues/delete/kitfo.webp",
    ],
  );
}

test("owner re-authenticates, types DELETE and removes the account atomically", async ({
  page,
  request,
  context,
}) => {
  const account = await createPasswordAccount(request);
  const slug = uniqueSlug("delete-account");
  const venue = await createVenue({
    ownerId: account.userId,
    published: true,
    slug,
    name: "Delete Me Kitchen",
  });
  await seedMenu(venue.id);
  await query(
    `insert into "funnel_event" (event_type, venue_id, user_id, metadata)
     values ('first_publish', $1, $2, $3::jsonb)`,
    [venue.id, account.userId, JSON.stringify({ marker: slug })],
  );

  await signInWithEmail(page, account.email, account.password);
  await page.goto("/dashboard/settings");
  await page.evaluate(() => {
    window.sessionStorage.setItem(
      "maed:item-draft:item-editor:item:draft-1",
      JSON.stringify({ name: "draft" }),
    );
    // An unrelated sessionStorage value must survive account deletion.
    window.sessionStorage.setItem("maed:dashboard-toast:keep", "keep-me");
  });

  await page.getByRole("button", { name: "Delete account" }).click();
  const reauth = page.getByRole("dialog", { name: "Confirm your password" });
  await expect(reauth).toBeVisible();
  await reauth.getByLabel("Current password").fill(account.password);
  await reauth.getByRole("button", { name: "Continue" }).click();

  const confirm = page.getByRole("dialog", { name: "Delete your account?" });
  await expect(confirm).toBeVisible();
  await expect(
    confirm.getByText(deleteAccountCopy.confirm.liveWarning),
  ).toBeVisible();

  const deleteButton = confirm.getByRole("button", { name: "Delete account" });
  await expect(deleteButton).toBeDisabled();

  const typed = confirm.locator("#delete-account-confirm");
  await typed.fill("delete");
  await expect(deleteButton).toBeDisabled();
  await typed.fill("DELETE");
  await expect(deleteButton).toBeEnabled();
  await deleteButton.click();

  await expect(page).toHaveURL(/\/account-deleted$/);
  await expect(
    page.getByRole("heading", {
      name: deleteAccountCopy.deletedPage.title,
    }),
  ).toBeVisible();
  await expect(page.getByText(deleteAccountCopy.deletedPage.body)).toBeVisible();
  const storage = await page.evaluate(() => {
    const entries: Record<string, string> = {};
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (key) entries[key] = window.sessionStorage.getItem(key) ?? "";
    }
    return entries;
  });
  expect(
    Object.keys(storage).filter((key) => key.startsWith("maed:item-draft")),
  ).toEqual([]);
  // Unrelated sessionStorage values survive account deletion.
  expect(storage["maed:dashboard-toast:keep"]).toBe("keep-me");

  expect(
    await query(`select id from "user" where id = $1`, [account.userId]),
  ).toHaveLength(0);
  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(0);
  expect(
    await query(`select id from "session" where user_id = $1`, [
      account.userId,
    ]),
  ).toHaveLength(0);
  expect(
    await query(`select id from "account" where user_id = $1`, [
      account.userId,
    ]),
  ).toHaveLength(0);
  expect(await getRetiredSlug(slug)).not.toBeNull();

  const [funnel] = await query<{ venue_id: string | null; user_id: string | null }>(
    `select venue_id, user_id from "funnel_event" where metadata->>'marker' = $1`,
    [slug],
  );
  expect(funnel).toEqual({ venue_id: null, user_id: null });

  const cookies = await context.cookies();
  expect(
    cookies.some((cookie) => cookie.name.includes("better-auth.session_token")),
  ).toBe(false);
  expect(cookies.some((cookie) => cookie.name === PROOF_COOKIE)).toBe(false);

  const publicMenu = await page.goto(`/m/${slug}`);
  expect(publicMenu?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "We couldn't find that menu." }),
  ).toBeVisible();

  const availability = await request.get(
    `/api/slug/check?slug=${encodeURIComponent(slug)}`,
  );
  expect(availability.status()).toBe(200);
  expect(await availability.json()).toMatchObject({
    status: "retired",
    message: deleteAccountCopy.slugRetired,
  });

  const deletedPage = await page.goto("/account-deleted");
  expect(deletedPage?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(
    page.getByRole("heading", {
      name: deleteAccountCopy.deletedPage.title,
    }),
  ).toBeVisible();
});

test("a failed or cancelled re-authentication deletes nothing", async ({
  page,
  request,
  context,
}) => {
  const account = await createPasswordAccount(request);
  const venue = await createVenue({
    ownerId: account.userId,
    published: false,
    name: "Still Here Kitchen",
  });

  await signInWithEmail(page, account.email, account.password);
  await page.goto("/dashboard/settings");

  await page.getByRole("button", { name: "Delete account" }).click();
  const reauth = page.getByRole("dialog", { name: "Confirm your password" });
  await reauth.getByLabel("Current password").fill("wrong-password");
  await reauth.getByRole("button", { name: "Continue" }).click();
  await expect(reauth.getByRole("alert")).toHaveText(
    deleteAccountCopy.reauth.error,
  );

  // A failed password attempt must not mint a deletion proof.
  expect(await hasCookie(context, PROOF_COOKIE)).toBe(false);

  await reauth.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(1);
  expect(
    await query(`select id from "user" where id = $1`, [account.userId]),
  ).toHaveLength(1);
});

test("repeated failed password attempts are throttled and never issue a proof", async ({
  page,
  request,
  context,
}) => {
  const account = await createPasswordAccount(request);
  const venue = await createVenue({
    ownerId: account.userId,
    published: false,
    name: "Throttled Kitchen",
  });

  await signInWithEmail(page, account.email, account.password);
  await page.goto("/dashboard/settings");

  await page.getByRole("button", { name: "Delete account" }).click();
  const reauth = page.getByRole("dialog", { name: "Confirm your password" });
  await reauth.getByLabel("Current password").fill("wrong-password");

  for (let attempt = 0; attempt < PASSWORD_REAUTH_MAX_FAILURES; attempt += 1) {
    await reauth.getByRole("button", { name: "Continue" }).click();
    await expect(reauth.getByRole("button", { name: "Continue" })).toBeEnabled();
  }

  const [limit] = await query<{ count: number }>(
    `select count from "rate_limit" where key = $1`,
    [`account-deletion-password:${account.userId}`],
  );
  expect(limit?.count).toBeGreaterThanOrEqual(PASSWORD_REAUTH_MAX_FAILURES);

  // Even the correct password is rejected while the user is throttled.
  await reauth.getByLabel("Current password").fill(account.password);
  await reauth.getByRole("button", { name: "Continue" }).click();
  await expect(reauth.getByRole("alert")).toHaveText(
    deleteAccountCopy.reauth.error,
  );
  expect(await hasCookie(context, PROOF_COOKIE)).toBe(false);

  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(1);
});

test("the unpublish instead link cancels deletion and opens the unpublish sheet", async ({
  page,
  request,
}) => {
  const account = await createPasswordAccount(request);
  const venue = await createVenue({
    ownerId: account.userId,
    published: true,
    name: "Keep My Menu Kitchen",
  });

  await signInWithEmail(page, account.email, account.password);
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Delete account" }).click();

  const reauth = page.getByRole("dialog", { name: "Confirm your password" });
  await reauth.getByLabel("Current password").fill(account.password);
  await reauth.getByRole("button", { name: "Continue" }).click();

  const confirm = page.getByRole("dialog", { name: "Delete your account?" });
  await expect(confirm).toBeVisible();
  await confirm
    .getByRole("button", { name: deleteAccountCopy.confirm.unpublishInstead })
    .click();

  await expect(
    page.getByRole("dialog", { name: "Unpublish your menu?" }),
  ).toBeVisible();
  await expect(confirm).toHaveCount(0);
  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(1);
});

test("a Google-only owner is asked to continue with Google", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: true, name: "Google Kitchen" },
  });
  await query(
    `insert into "account" (id, account_id, provider_id, user_id, created_at, updated_at)
     values ($1, $2, 'google', $3, now(), now())`,
    [randomUUID(), randomUUID(), owner.id],
  );
  await signInAs(context, owner);

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Delete account" }).click();

  const reauth = page.getByRole("dialog", { name: "Confirm with Google" });
  await expect(reauth).toBeVisible();
  await expect(
    reauth.getByText(deleteAccountCopy.reauth.googleBody),
  ).toBeVisible();
  await expect(
    reauth.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();

  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(1);
});

test("a Google re-auth without fresh provider evidence is rejected", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: false, name: "Stale Google Kitchen" },
  });
  await query(
    `insert into "account" (id, account_id, provider_id, user_id, created_at, updated_at)
     values ($1, $2, 'google', $3, now(), now())`,
    [randomUUID(), randomUUID(), owner.id],
  );
  await signInAs(context, owner);

  // The challenge is valid and the session is newer than it, so only the
  // missing provider-issued auth_time can reject this attempt.
  await context.addCookies([
    {
      name: DELETE_ACCOUNT_GOOGLE_COOKIE,
      value: createGoogleReauthChallenge(
        owner.id,
        authSecret(),
        Date.now() - 60_000,
      ),
      url: e2eBaseUrl(),
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/dashboard/settings?reauth=google");
  const reauth = page.getByRole("dialog", { name: "Confirm with Google" });
  await expect(reauth.getByRole("alert")).toHaveText(
    deleteAccountCopy.reauth.error,
  );

  expect(await hasCookie(context, PROOF_COOKIE)).toBe(false);
  // The challenge is single-use and is consumed by the failed completion.
  expect(await hasCookie(context, DELETE_ACCOUNT_GOOGLE_COOKIE)).toBe(false);
  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(1);
});

test("a failed or cancelled Google OAuth does not enable deletion", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: false, name: "Cancelled Google Kitchen" },
  });
  await query(
    `insert into "account" (id, account_id, provider_id, user_id, created_at, updated_at)
     values ($1, $2, 'google', $3, now(), now())`,
    [randomUUID(), randomUUID(), owner.id],
  );
  await signInAs(context, owner);

  await page.goto("/dashboard/settings?reauth=error");
  const reauth = page.getByRole("dialog", { name: "Confirm with Google" });
  await expect(reauth.getByRole("alert")).toHaveText(
    deleteAccountCopy.reauth.error,
  );
  expect(await hasCookie(context, PROOF_COOKIE)).toBe(false);
  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(1);
});

test("a deletion proof minted for another session is rejected", async ({
  page,
  request,
  context,
}) => {
  const account = await createPasswordAccount(request);
  const venue = await createVenue({
    ownerId: account.userId,
    published: false,
    name: "Session Bound Kitchen",
  });

  await signInWithEmail(page, account.email, account.password);
  await context.addCookies([
    {
      name: PROOF_COOKIE,
      value: createDeletionProof(
        account.userId,
        "a-different-session",
        authSecret(),
      ),
      url: e2eBaseUrl(),
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Delete account" }).click();

  // The proof does not count for this session, so deletion still requires
  // re-authentication.
  await expect(
    page.getByRole("dialog", { name: "Confirm your password" }),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Delete your account?" }),
  ).toHaveCount(0);
  expect(
    await query(`select id from "venue" where id = $1`, [venue.id]),
  ).toHaveLength(1);
});
