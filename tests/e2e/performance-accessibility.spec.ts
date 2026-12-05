import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { query } from "../helpers/db";
import { createOwnerWithVenue, signInAs } from "../helpers/owner";
import { insertCategory, insertItem } from "../helpers/menu";
import { uniqueSlug } from "../helpers/slug";

const FIRST_LOAD_JS_BUDGET = 170 * 1024;

async function viewportOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

async function initialScriptBytes(page: Page): Promise<number> {
  return page.evaluate(() =>
    (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((entry) => entry.initiatorType === "script")
      .reduce(
        (total, entry) =>
          total + (entry.encodedBodySize || entry.transferSize || 0),
        0,
      ),
  );
}

/**
 * Checks the mobile target size on the surfaces named by #42. Inline text
 * links are allowed to stay narrow, but every interactive element needs a
 * 44 px tall hit area.
 */
async function expectTouchTargets(page: Page, scope = "body") {
  const tooSmall = await page.locator(scope).evaluate((root) => {
    const selector =
      'a, button, [role="button"], [role="switch"], input:not([type="hidden"]):not([type="file"]), textarea, select, summary';
    const failures: string[] = [];

    for (const element of root.querySelectorAll(selector)) {
      if (element.closest(".sr-only, [aria-hidden='true']")) continue;
      const style = window.getComputedStyle(element);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.pointerEvents === "none"
      ) {
        continue;
      }

      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.height < 44) {
        const label =
          element.getAttribute("aria-label") ??
          element.textContent?.trim().slice(0, 40) ??
          element.tagName.toLowerCase();
        failures.push(`${element.tagName.toLowerCase()} "${label}" ${rect.height.toFixed(1)}px`);
      }
    }

    return failures;
  });

  expect(tooSmall).toEqual([]);
}

async function expectFocusVisible(page: Page) {
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement)) return null;
    const style = window.getComputedStyle(element);
    return {
      tag: element.tagName.toLowerCase(),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      boxShadow: style.boxShadow,
    };
  });

  expect(focus).not.toBeNull();
  const hasOutline =
    focus!.outlineStyle !== "none" && focus!.outlineWidth !== "0px";
  expect(hasOutline || focus!.boxShadow !== "none").toBe(true);
}

async function publicMenuFixture() {
  const { owner, venue } = await createOwnerWithVenue({
    venue: {
      name: "Budget Kitchen",
      slug: uniqueSlug("budget"),
      published: true,
    },
  });
  const categoryId = await insertCategory(venue.id, "Mains");
  await insertItem(categoryId, "Injera");
  return { owner, venue, categoryId };
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(
  foreground: [number, number, number],
  background: [number, number, number],
): number {
  const lighter = Math.max(
    relativeLuminance(foreground),
    relativeLuminance(background),
  );
  const darker = Math.min(
    relativeLuminance(foreground),
    relativeLuminance(background),
  );
  return (lighter + 0.05) / (darker + 0.05);
}

test("public menu first-load JS stays under 170 KB and CLS stays under 0.1", async ({
  page,
}) => {
  const { venue } = await publicMenuFixture();

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/m/${venue.slug}`, { waitUntil: "load" });
  await page.waitForTimeout(250);

  expect(await initialScriptBytes(page)).toBeLessThan(FIRST_LOAD_JS_BUDGET);

  const cls = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!shift.hadRecentInput) total += shift.value;
          }
        }).observe({ type: "layout-shift", buffered: true } as PerformanceObserverInit);
        setTimeout(() => resolve(total), 500);
      }),
  );
  expect(cls).toBeLessThan(0.1);
});

test("sold out is conveyed by text at AA contrast", async ({ page }) => {
  const { venue, categoryId } = await publicMenuFixture();
  await query(`update "item" set is_available = false where category_id = $1`, [
    categoryId,
  ]);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/m/${venue.slug}`);

  const soldOut = page.getByText("Sold out", { exact: true });
  await expect(soldOut).toBeVisible();

  const colors = await soldOut.evaluate((element) => {
    const parse = (value: string) => {
      const [r, g, b] = value.match(/\d+(?:\.\d+)?/g)!.map(Number);
      return [r!, g!, b!] as [number, number, number];
    };
    const style = window.getComputedStyle(element);
    return {
      foreground: parse(style.color),
      background: parse(style.backgroundColor),
    };
  });

  expect(
    contrastRatio(colors.foreground, colors.background),
  ).toBeGreaterThanOrEqual(4.5);
});

test("landing, public menu, dashboard and QR stay inside 320 px", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: {
      name: "Narrow Kitchen",
      slug: uniqueSlug("narrow"),
      published: true,
    },
  });
  const categoryId = await insertCategory(venue.id, "Mains");
  await insertItem(categoryId, "Injera");
  await signInAs(context, owner);
  await page.setViewportSize({ width: 320, height: 720 });

  for (const path of [
    "/",
    `/m/${venue.slug}`,
    "/dashboard",
    "/dashboard/menu",
    "/dashboard/qr",
    "/dashboard/settings",
  ]) {
    await page.goto(path);
    expect(await viewportOverflow(page), path).toBeLessThanOrEqual(0);
  }
});

test("the named surfaces meet the 44 px touch-target budget", async ({
  page,
  context,
}) => {
  const { owner, venue } = await createOwnerWithVenue({
    venue: {
      name: "Target Kitchen",
      slug: uniqueSlug("target"),
      published: true,
    },
  });
  const categoryId = await insertCategory(venue.id, "Mains");
  await insertItem(categoryId, "Injera");
  await signInAs(context, owner);
  await page.setViewportSize({ width: 320, height: 720 });

  await page.goto("/");
  await expectTouchTargets(page);

  await page.goto(`/m/${venue.slug}`);
  await expectTouchTargets(page, "main");

  await page.goto("/dashboard");
  await expectTouchTargets(page, "main");

  await page.goto("/dashboard/menu");
  await expectTouchTargets(page, "main");

  await page.goto("/dashboard/qr");
  await expectTouchTargets(page, "main");
});

test("keyboard focus is visible on the landing page", async ({ page }) => {
  await page.goto("/");
  await expectFocusVisible(page);
});

test("reduced motion collapses transitions and animations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const durations = await page
    .getByRole("link", { name: /Create your free menu/ })
    .first()
    .evaluate((element) => {
      const style = window.getComputedStyle(element);
      return {
        animation: style.animationDuration,
        transition: style.transitionDuration,
      };
    });

  for (const value of [durations.animation, durations.transition]) {
    for (const part of value.split(",")) {
      expect(Number.parseFloat(part)).toBeLessThanOrEqual(0.01);
    }
  }
});

test("Amharic and Tigrinya names render without overflow at 320 and 375", async ({
  page,
}) => {
  const { venue } = await createOwnerWithVenue({
    venue: {
      name: "ሰላም ኩሽና",
      slug: uniqueSlug("ethiopic"),
      published: true,
    },
  });
  const categoryId = await insertCategory(venue.id, "ዋጋ");
  const names = [
    ["ዶሮ ወጥ", 42_000],
    ["ጥብሲ ስጋ", 35_000],
  ] as const;
  for (const [index, [name, price]] of names.entries()) {
    await query(
      `insert into "item" (id, category_id, name, price_santim, sort_order)
       values ($1, $2, $3, $4, $5)`,
      [randomUUID(), categoryId, name, price, index],
    );
  }

  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`/m/${venue.slug}`);
    await expect(page.getByText("ዶሮ ወጥ")).toBeVisible();
    await expect(page.getByText("ጥብሲ ስጋ")).toBeVisible();

    const fontLoaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some(
        (font) => /Ethiopic/i.test(font.family) && font.status === "loaded",
      );
    });
    expect(fontLoaded, `Ethiopic font at ${width}px`).toBe(true);
    expect(await viewportOverflow(page), `${width}px`).toBeLessThanOrEqual(0);
  }
});
