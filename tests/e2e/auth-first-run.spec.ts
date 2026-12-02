import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import {
  getFunnelEvents,
  getVenueBySlug,
  query,
} from "../helpers/db";
import {
  createOwner,
  createOwnerWithVenue,
  createVenue,
  SESSION_COOKIE_NAME,
  signInAs,
} from "../helpers/owner";
import { e2eBaseUrl } from "../helpers/env";
import { uniqueSlug } from "../helpers/slug";

type UserRow = { id: string; email: string };

// Auth endpoints are rate limited per IP. A fresh forwarded IP per test keeps
// scenarios independent without truncating shared database state.
let clientIp = "127.0.0.1";
test.beforeEach(async ({ context }) => {
  clientIp = [...randomBytes(4)].map((byte) => 1 + (byte % 254)).join(".");
  await context.setExtraHTTPHeaders({ "x-forwarded-for": clientIp });
});

async function createPasswordAccount(
  request: APIRequestContext,
): Promise<{ email: string; password: string; userId: string }> {
  const email = `auth-${randomUUID()}@example.test`;
  const password = "a-good-password";

  const response = await request.post("/api/auth/sign-up/email", {
    headers: { "x-forwarded-for": clientIp },
    data: { name: "E2E Owner", email, password },
  });
  expect(response.status(), await response.text()).toBe(200);

  const rows = await query<UserRow>(`select id, email from "user" where email = $1`, [
    email,
  ]);
  expect(rows).toHaveLength(1);

  return { email, password, userId: rows[0]!.id };
}

async function signInWithEmail(page: Page, email: string, password: string) {
  await page.getByRole("tab", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("email signup requires the terms and records signup_complete without an email", async ({
  page,
  context,
}) => {
  const email = `signup-${randomUUID()}@example.test`;
  const password = "a-good-password";

  await context.addCookies([
    {
      name: "maed_utm",
      value: JSON.stringify({ source: "signup-e2e" }),
      url: e2eBaseUrl(),
      sameSite: "Lax",
    },
  ]);
  await page.goto("/sign-in?mode=signup");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Terms of Service" })).toHaveAttribute(
    "target",
    "_blank",
  );
  await expect(page.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
    "rel",
    /noopener/,
  );

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create free menu" }).click();
  await expect(
    page.getByText("Please agree to the terms to create an account.", {
      exact: true,
    }),
  ).toBeVisible();

  await page.getByRole("checkbox", { name: /agree to the Terms of Service/ }).check();
  await page.getByRole("button", { name: "Create free menu" }).click();
  await expect(page).toHaveURL(/\/onboarding\/step1$/);

  const rows = await query<UserRow>(`select id, email from "user" where email = $1`, [
    email,
  ]);
  expect(rows).toHaveLength(1);

  await expect
    .poll(
      async () =>
        (
          await getFunnelEvents({
            userId: rows[0]!.id,
            eventType: "signup_complete",
          })
        ).length,
    )
    .toBe(1);
  const events = await getFunnelEvents({
    userId: rows[0]!.id,
    eventType: "signup_complete",
  });
  expect(events[0]?.metadata).toMatchObject({
    method: "email",
    utm_source: "signup-e2e",
  });
  expect(JSON.stringify(events[0]?.metadata)).not.toContain(email);

  const cookies = await context.cookies();
  expect(cookies.some((cookie) => cookie.name === "better-auth.session_token")).toBe(
    true,
  );
});

test("a signed-in owner returns to the requested path after sign-in", async ({
  page,
  request,
}) => {
  const account = await createPasswordAccount(request);
  await createVenue({ ownerId: account.userId, slug: uniqueSlug("return") });

  await page.goto("/dashboard/menu?from=invite");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard%2Fmenu%3Ffrom%3Dinvite$/);

  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/dashboard\/menu\?from=invite$/);
});

test("an expired session still returns to the requested dashboard path", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: SESSION_COOKIE_NAME,
      value: "expired-session-token",
      url: e2eBaseUrl(),
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/dashboard/menu?from=expired");
  await expect(page).toHaveURL(
    /\/sign-in\?next=%2Fdashboard%2Fmenu%3Ffrom%3Dexpired$/,
  );
});

test("duplicate email and wrong-method errors use the approved copy", async ({
  page,
  request,
}) => {
  const account = await createPasswordAccount(request);

  await page.goto("/sign-in?mode=signup");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill("another-password");
  await page.getByRole("checkbox", { name: /agree to the Terms of Service/ }).check();
  await page.getByRole("button", { name: "Create free menu" }).click();
  await expect(
    page.getByText(
      "An account with this email already exists. Sign in instead.",
      { exact: true },
    ),
  ).toBeVisible();

  const googleOnly = await createOwner({ name: "Google Owner" });

  await page.goto("/sign-in");
  await signInWithEmail(page, googleOnly.email, "a-good-password");
  await expect(
    page.getByText(
      "Email or password is incorrect. If you signed up with Google, use Continue with Google.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Message us on WhatsApp" })).toBeVisible();
});

test("sign-out clears the session and the dashboard is guarded", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue();
  await signInAs(context, owner);

  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard$/);
});

test("onboarding step 1 suggests a slug, checks availability and creates one venue", async ({
  page,
  context,
}) => {
  const owner = await createOwner();
  await signInAs(context, owner);
  await context.addCookies([
    {
      name: "maed_utm",
      value: JSON.stringify({ source: "e2e", campaign: "step1" }),
      url: e2eBaseUrl(),
      sameSite: "Lax",
    },
  ]);

  const slug = uniqueSlug("cafe");
  await page.goto("/onboarding/step1");
  await expect(
    page.getByRole("heading", { name: "What's your restaurant called?" }),
  ).toBeVisible();

  await page.getByLabel("Restaurant name").fill("Café de l'Aube");
  await expect(page.getByLabel("Menu link")).toHaveValue("cafe-de-l-aube");
  await page.getByLabel("Menu link").fill(slug);
  await page.getByLabel("Menu link").blur();
  await expect(page.getByText("Available", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/onboarding\/step2$/);

  const venue = await getVenueBySlug(slug);
  expect(venue).toMatchObject({ owner_id: owner.id, name: "Café de l'Aube" });
  expect(venue?.published_at).toBeNull();
  expect(venue?.first_published_at).toBeNull();

  await expect
    .poll(async () => (await getFunnelEvents({ venueId: venue!.id })).length)
    .toBe(1);
  const events = await getFunnelEvents({ venueId: venue!.id });
  expect(events[0]).toMatchObject({ event_type: "venue_created", user_id: owner.id });
  expect(events[0]?.metadata).toMatchObject({
    slug,
    utm_source: "e2e",
    utm_campaign: "step1",
  });

  await page.goto("/onboarding/step1");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("slug availability rejects reserved, taken and retired names", async ({
  page,
  context,
}) => {
  const owner = await createOwner();
  await signInAs(context, owner);
  const takenSlug = uniqueSlug("taken");
  const retiredSlug = uniqueSlug("retired");
  const otherOwner = await createOwner();
  await createVenue({ ownerId: otherOwner.id, slug: takenSlug });
  await query(`insert into "retired_slug" (slug) values ($1)`, [retiredSlug]);

  await page.goto("/onboarding/step1");
  const slugInput = page.getByLabel("Menu link");

  await slugInput.fill("api");
  await slugInput.blur();
  await expect(page.getByText("That link name is reserved. Try another.")).toBeVisible();

  await slugInput.fill(takenSlug);
  await slugInput.blur();
  await expect(page.getByText("That link name is taken. Try another.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();

  await slugInput.fill(retiredSlug);
  await slugInput.blur();
  await expect(
    page.getByText("That link name is unavailable. Try another."),
  ).toBeVisible();
});

test("route guards cover sign-in, onboarding and dashboard", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue();
  await signInAs(context, owner);

  await page.goto("/sign-in");
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/onboarding/step1");
  await expect(page).toHaveURL(/\/dashboard$/);

  const noVenue = await createOwner({});
  await signInAs(context, noVenue);
  await page.goto("/dashboard/settings");
  await expect(page).toHaveURL(/\/onboarding\/step1$/);
});

test("the dashboard shows the four tabs", async ({ page, context }) => {
  const { owner } = await createOwnerWithVenue();
  await signInAs(context, owner);

  await page.goto("/dashboard");
  for (const name of ["Home", "Menu", "QR", "Settings"]) {
    await expect(page.getByRole("link", { name })).toBeVisible();
  }

  for (const [name, path] of [
    ["Menu", "/dashboard/menu"],
    ["QR", "/dashboard/qr"],
    ["Settings", "/dashboard/settings"],
  ] as const) {
    await page.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }
});

test("the menu link can be edited until the first publish", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue();
  await signInAs(context, owner);
  const nextSlug = uniqueSlug("edited");

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Venue details" }).click();
  await page.getByLabel("Restaurant name").fill("Selam Kitchen");
  await page.getByLabel("Menu link").fill(nextSlug);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Venue saved");
  expect(await getVenueBySlug(nextSlug)).toMatchObject({
    owner_id: owner.id,
    name: "Selam Kitchen",
  });
  expect(await getVenueBySlug(venue.slug)).toBeNull();

  await query(
    `update "venue" set published_at = now(), first_published_at = now()
     where id = $1`,
    [venue.id],
  );
  await page.reload();
  await page.getByRole("button", { name: "Venue details" }).click();
  await expect(page.getByLabel("Menu link")).toBeDisabled();
  await expect(
    page.getByText(
      "Locked after publishing because printed QR codes point here.",
    ),
  ).toBeVisible();
});
