import { expect, test } from "@playwright/test";
import { createOwnerWithVenue, signInAs } from "../helpers/owner";
import { APP_VERSION } from "@/lib/app-version";
import { FEEDBACK_NOTE_LIMIT } from "@/lib/feedback";

test("the dashboard feedback card builds a PII-free WhatsApp deep link", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: false, name: "Feedback Kitchen" },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Something confusing/ }).click();

  const dialog = page.getByRole("dialog", {
    name: "Tell us what's confusing",
  });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText("We read every message during the pilot."),
  ).toBeVisible();

  await dialog.getByLabel("What happened?").fill("The publish button did nothing.");
  const href = await dialog
    .getByRole("link", { name: "Open WhatsApp" })
    .getAttribute("href");
  expect(href).toBeTruthy();

  const text = new URL(href!).searchParams.get("text") ?? "";
  expect(text).toContain("Venue: Feedback Kitchen");
  expect(text).toContain(`Slug: ${venue.slug}`);
  expect(text).toContain("Screen: /dashboard");
  expect(text).toContain(`App: maed v${APP_VERSION}`);
  expect(text).toContain("Note: The publish button did nothing.");
  expect(text).not.toContain(owner.email);
  expect(text).not.toContain(owner.sessionToken);

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
});

test("the header feedback action opens the modal and escapes close it", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue();
  await signInAs(context, owner);

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(
    page.getByRole("dialog", { name: "Tell us what's confusing" }),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Tell us what's confusing" }),
  ).toHaveCount(0);
});

test("settings support rows open the modal with Telegram and email fallbacks", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { published: true, name: "Settings Feedback Kitchen" },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/settings");
  const support = page.getByRole("region", { name: "Support" });
  await support.getByRole("button", { name: "Send feedback" }).click();

  const dialog = page.getByRole("dialog", {
    name: "Tell us what's confusing",
  });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Telegram @segnigutema" }),
  ).toHaveAttribute("href", "https://t.me/segnigutema");
  await expect(
    dialog.getByRole("link", { name: "segnigutema7@gmail.com" }),
  ).toHaveAttribute("href", "mailto:segnigutema7@gmail.com");

  const href = await dialog
    .getByRole("link", { name: "Open WhatsApp" })
    .getAttribute("href");
  const text = new URL(href!).searchParams.get("text") ?? "";
  expect(text).toContain("Screen: /dashboard/settings");
  expect(text).toContain(`Slug: ${venue.slug}`);

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);

  await support.getByRole("button", { name: "WhatsApp support" }).click();
  await expect(
    page.getByRole("dialog", { name: "Tell us what's confusing" }),
  ).toBeVisible();
});

test("the sign-in helper links to WhatsApp with missing venue and slug", async ({
  page,
}) => {
  await page.goto("/sign-in");

  const href = await page
    .getByRole("link", { name: "Message us on WhatsApp" })
    .getAttribute("href");
  expect(href).toBeTruthy();

  const text = new URL(href!).searchParams.get("text") ?? "";
  expect(text).toContain("Venue: not set");
  expect(text).toContain("Slug: not set");
  expect(text).toContain("Screen: /sign-in");
  expect(text).toContain("Note: I need help signing in.");
});

test("a long note is capped and the limit is shown", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { name: "Long Note Kitchen" },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Something confusing/ }).click();
  const dialog = page.getByRole("dialog", {
    name: "Tell us what's confusing",
  });
  const textarea = dialog.getByLabel("What happened?");
  await expect(textarea).toHaveAttribute(
    "maxlength",
    String(FEEDBACK_NOTE_LIMIT),
  );

  await textarea.fill("a".repeat(FEEDBACK_NOTE_LIMIT));
  await expect(dialog.getByText("Character limit reached.")).toBeVisible();
  await expect(
    dialog.getByText(`${FEEDBACK_NOTE_LIMIT} / ${FEEDBACK_NOTE_LIMIT}`),
  ).toBeVisible();

  // The browser refuses characters past the limit.
  await textarea.press("b");
  await expect(textarea).toHaveValue("a".repeat(FEEDBACK_NOTE_LIMIT));

  const href = await dialog
    .getByRole("link", { name: "Open WhatsApp" })
    .getAttribute("href");
  expect(href).toBeTruthy();
  expect(href!.length).toBeLessThan(8000);

  const text = new URL(href!).searchParams.get("text") ?? "";
  expect(text).toContain("Venue: Long Note Kitchen");
  expect(text).toContain("Note: aaaa");
  expect(text.length).toBeLessThan(3000);
});
