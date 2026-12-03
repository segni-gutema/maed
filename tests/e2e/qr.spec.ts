import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { getFunnelEvents } from "../helpers/db";
import { e2eBaseUrl } from "../helpers/env";
import {
  createOwnerWithVenue,
  signInAs,
} from "../helpers/owner";
import { insertCategory, insertItem } from "../helpers/menu";
import { uniqueSlug } from "../helpers/slug";


/**
 * Rebuilds the QR matrix from the exported SVG (unit squares with a four
 * module quiet zone), rasterises it, and decodes it with an independent
 * decoder. A match proves the SVG really encodes the URL.
 */
function decodeQrSvg(svg: string): string | null {
  const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  const path = /<path[^>]*d="([^"]+)"/.exec(svg);
  if (!viewBox || !path) return null;

  const modules = Number(viewBox[1]);
  const scale = 8;
  const pixels = modules * scale;
  const data = new Uint8ClampedArray(pixels * pixels * 4).fill(255);

  const square = /M(\d+) (\d+)h1v1h-1z/g;
  for (let match = square.exec(path[1]!); match; match = square.exec(path[1]!)) {
    const x = Number(match[1]) * scale;
    const y = Number(match[2]) * scale;
    for (let dy = 0; dy < scale; dy += 1) {
      for (let dx = 0; dx < scale; dx += 1) {
        const index = ((y + dy) * pixels + (x + dx)) * 4;
        data[index] = 0;
        data[index + 1] = 0;
        data[index + 2] = 0;
      }
    }
  }

  return jsQR(data, pixels, pixels)?.data ?? null;
}

function decodeQrPng(buffer: Buffer): string | null {
  const image = PNG.sync.read(buffer);
  return (
    jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data ??
    null
  );
}

async function downloadFile(
  page: Page,
  name: string,
): Promise<{ filename: string; buffer: Buffer }> {
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name }).click();
  const download = await pending;
  const path = await download.path();
  expect(path).toBeTruthy();
  return {
    filename: download.suggestedFilename(),
    buffer: await readFile(path!),
  };
}

test("an unpublished venue sees the locked QR tab and no downloads", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { name: "Draft QR Kitchen", published: false },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/qr");

  await expect(
    page.getByRole("heading", { name: "Publish your menu first" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Your QR code points to your public menu. It starts working when you publish.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Publish menu", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Preview menu", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Download SVG/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Download PNG/ })).toHaveCount(0);

  // The bottom nav flags the locked tab without blocking navigation.
  await expect(
    page.getByRole("link", { name: "QR code — publish first" }),
  ).toBeVisible();
});

test("a published venue shows a scannable QR and the approved instructions", async ({
  page,
  context,
}) => {
  const owner = await createOwnerWithVenue({
    venue: { name: "QR Kitchen", published: true, slug: uniqueSlug("qr-live") },
  });
  await signInAs(context, owner.owner);
  const publicUrl = `${e2eBaseUrl()}/m/${owner.venue.slug}`;

  await page.goto("/dashboard/qr");

  await expect(page.getByRole("heading", { name: "QR code" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Publish your menu first" }),
  ).toHaveCount(0);
  await expect(page.getByText("Scan for menu")).toBeVisible();
  await expect(page.getByText("Test it before you print")).toBeVisible();
  await expect(page.getByText("Open your phone camera.")).toBeVisible();
  await expect(page.getByText("Point it at the QR on this screen.")).toBeVisible();
  await expect(page.getByText("Check your menu opens.")).toBeVisible();
  await expect(
    page.getByText(
      "Printed QR codes are permanent. If you unpublish, they stop working.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/300dpi on thick matte paper/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy menu link" }),
  ).toBeVisible();
  await expect(
    page.locator('[aria-label="QR code preview"] svg'),
  ).toBeVisible();

  const markup = await page
    .locator('[aria-label="QR code preview"]')
    .innerHTML();
  expect(decodeQrSvg(markup)).toBe(publicUrl);
});

test("SVG and PNG downloads encode the public URL and record qr_download", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: { name: "Download Kitchen", published: true, slug: uniqueSlug("qr-dl") },
  });
  await signInAs(context, owner);
  await context.addCookies([
    {
      name: "maed_utm",
      value: JSON.stringify({ source: "e2e", campaign: "qr" }),
      url: e2eBaseUrl(),
      sameSite: "Lax",
    },
  ]);
  const publicUrl = `${e2eBaseUrl()}/m/${venue.slug}`;

  await page.goto("/dashboard/qr");
  await expect(page.locator('[aria-label="QR code preview"] svg')).toBeVisible();

  const svg = await downloadFile(page, "Download SVG");
  expect(svg.filename).toBe(`maed-${venue.slug}-qr.svg`);
  expect(decodeQrSvg(svg.buffer.toString("utf8"))).toBe(publicUrl);
  expect(
    await page.evaluate(() => window.localStorage.getItem("qrDownloaded")),
  ).toBe("true");

  const png = await downloadFile(page, "Download PNG");
  expect(png.filename).toBe(`maed-${venue.slug}-qr.png`);
  expect(decodeQrPng(png.buffer)).toBe(publicUrl);

  await expect
    .poll(async () => (await getFunnelEvents({ venueId: venue.id })).length)
    .toBe(2);
  const events = await getFunnelEvents({ venueId: venue.id });
  expect(events.map((event) => event.event_type)).toEqual([
    "qr_download",
    "qr_download",
  ]);
  expect(events[0]).toMatchObject({
    user_id: owner.id,
    metadata: { format: "SVG", utm_source: "e2e", utm_campaign: "qr" },
  });
  expect(events[1]).toMatchObject({ metadata: { format: "PNG" } });
  for (const event of events) {
    expect(JSON.stringify(event.metadata)).not.toContain("email");
  }
});

test("A6 card downloads in portrait and landscape at 300 dpi", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: {
      name: "A6 Kitchen",
      published: true,
      slug: uniqueSlug("qr-a6"),
    },
  });
  await signInAs(context, owner);
  const publicUrl = `${e2eBaseUrl()}/m/${venue.slug}`;

  await page.goto("/dashboard/qr");

  const preview = page.getByRole("img", { name: "QR code preview" });
  await expect(preview).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Portrait", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Landscape", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("A6 · 105 × 148 mm · 300 dpi")).toBeVisible();

  const portrait = await downloadFile(page, "Download A6 card");
  expect(portrait.filename).toBe(`maed-${venue.slug}-a6-portrait.png`);
  const portraitImage = PNG.sync.read(portrait.buffer);
  expect(portraitImage.width).toBe(1240);
  expect(portraitImage.height).toBe(1748);
  expect(decodeQrPng(portrait.buffer)).toBe(publicUrl);
  expect(
    await page.evaluate(() => window.localStorage.getItem("qrDownloaded")),
  ).toBe("true");

  await page
    .getByRole("button", { name: "Landscape", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Landscape", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  const landscape = await downloadFile(page, "Download A6 card");
  expect(landscape.filename).toBe(`maed-${venue.slug}-a6-landscape.png`);
  const landscapeImage = PNG.sync.read(landscape.buffer);
  expect(landscapeImage.width).toBe(1748);
  expect(landscapeImage.height).toBe(1240);
  expect(decodeQrPng(landscape.buffer)).toBe(publicUrl);

  await expect
    .poll(async () => (await getFunnelEvents({ venueId: venue.id })).length)
    .toBe(2);
  const events = await getFunnelEvents({ venueId: venue.id });
  expect(events.map((event) => event.event_type)).toEqual([
    "qr_download",
    "qr_download",
  ]);
  expect(events[0]).toMatchObject({
    user_id: owner.id,
    metadata: { format: "A6" },
  });
  expect(events[1]).toMatchObject({ metadata: { format: "A6" } });
});

test("unpublishing clears the local flag and locks the QR tab again", async ({
  page,
  context,
}) => {
  const { owner } = await createOwnerWithVenue({
    venue: { name: "Unpublish QR Kitchen", published: true },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/qr");
  await downloadFile(page, "Download PNG");
  expect(
    await page.evaluate(() => window.localStorage.getItem("qrDownloaded")),
  ).toBe("true");

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Unpublish menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Unpublish your menu?" });
  await dialog
    .getByLabel("I understand my printed QR codes will stop working.")
    .check();
  await dialog.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByRole("status")).toHaveText("Menu unpublished");

  await page.goto("/dashboard/qr");
  await expect(
    page.getByRole("heading", { name: "Publish your menu first" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Download PNG/ })).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => window.localStorage.getItem("qrDownloaded")))
    .toBeNull();
});

test("the QR tab is unavailable while offline", async ({ page, context }) => {
  const { owner } = await createOwnerWithVenue({
    venue: { name: "Offline QR Kitchen", published: true },
  });
  await signInAs(context, owner);

  await page.goto("/dashboard/qr");
  await expect(page.getByText("Scan for menu")).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Download SVG/ })).toHaveCount(0);

  await context.setOffline(false);
  await expect(page.getByText("Scan for menu")).toBeVisible();
});

test("unpublished venues keep items for the publish gate", async ({
  page,
  context,
}) => {
  const owner = await createOwnerWithVenue({
    venue: { name: "Gate QR Kitchen", published: false },
  });
  const categoryId = await insertCategory(owner.venue.id);
  await insertItem(categoryId);
  await signInAs(context, owner.owner);

  await page.goto("/dashboard/qr");
  await page.getByRole("button", { name: "Publish menu", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "Publish your menu?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Publish now" }).click();

  // The approved success step appears over the QR tab, then reveals the QR.
  await expect(
    page.getByRole("heading", { name: "You're live." }),
  ).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "Get your QR code" }).click();
  await expect(
    page.getByRole("heading", { name: "Publish your menu first" }),
  ).toHaveCount(0);
  await expect(page.getByText("Scan for menu")).toBeVisible();
  await expect
    .poll(async () => (await getFunnelEvents({ venueId: owner.venue.id })).length)
    .toBe(1);
});

