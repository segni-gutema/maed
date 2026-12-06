import { expect, test } from "@playwright/test";

const HERO_HEADLINE = "Beautiful digital menus for Ethiopian restaurants";
const HERO_TAGLINE = "ምናሌዎ፣ በማዕድዎ ላይ።";
const DESCRIPTION =
  "A beautiful digital menu your guests scan in seconds. Update prices and sold-out dishes instantly. No app, no reprinting, no commission. Free during the pilot.";

const SECTION_HEADINGS = [
  "Paper menus fall behind your kitchen.",
  "From your kitchen to the table in three steps.",
  "Everything a menu needs. Nothing it doesn’t.",
  "See it the way your guests will.",
  "Free during the pilot.",
  "Questions owners ask.",
  "Put your menu on the table tonight.",
];

test.describe("landing page (#26)", () => {
  test("renders every approved section in order with the approved copy", async ({
    page,
  }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    await expect(
      page.getByRole("heading", { level: 1, name: HERO_HEADLINE }),
    ).toBeVisible();
    await expect(page.getByText(HERO_TAGLINE).first()).toBeVisible();
    await expect(
      page.getByText("Free pilot · 7 December 2026 – 3 January 2027"),
    ).toBeVisible();
    await expect(
      page.getByText(
        "A live menu your guests scan in seconds. Change a price, mark a dish sold out, or add a special — it updates instantly. No app for guests. No reprinting. No commission.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText("Free during the pilot · No card · Set up in minutes"),
    ).toBeVisible();

    await expect(
      page.getByRole("main").getByRole("heading", { level: 2 }),
    ).toHaveText(SECTION_HEADINGS);

    await expect(
      page.getByText(
        "A price changes. A dish runs out. A new special lands. By the time the menu is reprinted, it is wrong again. Pen corrections look like mistakes, and guests still cannot picture the food.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText("Your menu should be as current as your kitchen."),
    ).toBeVisible();

    for (const body of [
      "Add categories and dishes, set prices in ETB, and write in Amharic, Tigrinya, English, or any script. Add one photo per dish if you have them.",
      "Download an A6 card with your name, logo, and QR code. Print it at any print shop and put it on tables, the wall, or takeaway bags.",
      "No app. The phone camera opens your live menu. Change a price or mark a dish sold out and it updates immediately.",
      "No code. No app for guests. No printer required from us.",
    ]) {
      await expect(page.getByText(body)).toBeVisible();
    }

    for (const title of [
      "Live in seconds",
      "Every script, rendered properly",
      "No app for guests",
      "Beautiful with or without photos",
      "Fast on a real phone",
      "QR cards ready to print",
      "Tags that fit Ethiopian menus",
      "Support in your language",
    ]) {
      await expect(
        page.getByRole("heading", { level: 3, name: title }),
      ).toBeVisible();
    }

    await expect(
      page.getByText(
        "Open the demo menu on your phone. It is the same template your guests will see: venue header, category chips, dish cards, prices in ETB, and sold-out states.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Demo venue: Selam Kitchen, a fictional restaurant used for testing.",
      ),
    ).toBeVisible();
    const demoMenuUrl = new URL("/m/demo", page.url()).toString();
    await expect(
      page.getByText(
        `Scan to open the demo menu. The QR code encodes ${demoMenuUrl}.`,
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        "maed is free for every pilot restaurant from 7 December 2026 to 3 January 2027. Build your menu, publish it, and print your QR cards without paying anything.",
      ),
    ).toBeVisible();
    for (const item of [
      "Your full menu — categories, dishes, prices, tags, and photos",
      "Live edits and sold-out toggles",
      "A6, SVG, and PNG QR downloads",
      "Amharic and English support on WhatsApp",
    ]) {
      await expect(page.getByText(item)).toBeVisible();
    }
    await expect(
      page.getByText(
        "After the pilot, we will tell you what comes next before the pilot ends. If we introduce a paid plan, you will get at least 14 days’ notice and choose whether to continue. You will never be charged without agreeing first.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText("No card. No setup fee. No commission."),
    ).toBeVisible();

    await expect(
      page.getByText("Put your menu on the table tonight."),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Create your free menu, publish it, and download your QR card. Your guests can scan it before the next service.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Your menu and photos stay yours. Unpublish or delete them anytime.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Free during the pilot · No card · Amharic and English support",
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        "maed is operated by Segni Gutema, an individual based in Addis Ababa, Ethiopia.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText("We aim to reply within one working day."),
    ).toBeVisible();
    await expect(
      page.getByText("© 2026 Segni Gutema. All rights reserved."),
    ).toBeVisible();

    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/lorem ipsum/i);
  });

  test("CTAs point at signup and the live demo", async ({ page }) => {
    await page.goto("/");

    const primaryLinks = page.getByRole("link", {
      name: /Create your free menu/,
    });
    await expect(primaryLinks.first()).toBeVisible();
    for (const link of await primaryLinks.all()) {
      await expect(link).toHaveAttribute("href", "/sign-in?mode=signup");
    }

    const secondaryLinks = page.getByRole("link", { name: /See a live menu/ });
    await expect(secondaryLinks.first()).toBeVisible();
    for (const link of await secondaryLinks.all()) {
      await expect(link).toHaveAttribute("href", "/m/demo");
    }

    await expect(
      page.getByRole("link", { name: "Open the demo menu" }),
    ).toHaveAttribute("href", "/m/demo");
  });

  test("navigation and FAQ anchors work", async ({ page }) => {
    await page.goto("/");

    const primaryNav = page.getByRole("navigation", { name: "Primary" });

    await primaryNav.getByRole("link", { name: "How it works" }).click();
    await expect(page).toHaveURL(/#how-it-works$/);
    await expect(
      page.getByRole("region", {
        name: "From your kitchen to the table in three steps.",
      }),
    ).toBeInViewport();

    await primaryNav.getByRole("link", { name: "Features" }).click();
    await expect(page).toHaveURL(/#features$/);
    await expect(
      page.getByRole("region", {
        name: "Everything a menu needs. Nothing it doesn’t.",
      }),
    ).toBeInViewport();

    await primaryNav.getByRole("link", { name: "Demo" }).click();
    await expect(page).toHaveURL(/#demo$/);
    await expect(
      page.getByRole("region", { name: "See it the way your guests will." }),
    ).toBeInViewport();

    await primaryNav.getByRole("link", { name: "Pricing" }).click();
    await expect(page).toHaveURL(/#pricing$/);
    await expect(
      page.getByRole("region", { name: "Free during the pilot." }),
    ).toBeInViewport();

    await primaryNav.getByRole("link", { name: "FAQ" }).click();
    await expect(page).toHaveURL(/#faq$/);
    await expect(
      page.getByRole("region", { name: "Questions owners ask." }),
    ).toBeInViewport();

    const firstQuestion = page.getByText("Do my guests need to download an app?");
    await firstQuestion.click();
    await expect(
      page.getByText(
        "No. They open their phone camera, scan the QR code, and the menu opens in the browser. There is nothing to install.",
      ),
    ).toBeVisible();
  });

  test("mobile navigation scrolls to sections and closes", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/");

    await page.getByRole("button", { name: "Menu" }).click();
    const mobileNav = page.getByRole("navigation", { name: "Mobile" });
    await mobileNav.getByRole("link", { name: "Features" }).click();

    await expect(page).toHaveURL(/#features$/);
    await expect(mobileNav).toHaveCount(0);
  });

  test("publishes canonical metadata and the default OG card", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(
      "maed — Digital menus for Ethiopian restaurants",
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      DESCRIPTION,
    );

    const canonicalHref = await page
      .locator('link[rel="canonical"]')
      .getAttribute("href");
    expect(canonicalHref).toBeTruthy();
    expect(new URL(canonicalHref!).origin).toBe(new URL(page.url()).origin);
    expect(new URL(canonicalHref!).pathname).toBe("/");

    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      "maed — Beautiful digital menus for Ethiopian restaurants",
    );
    await expect(
      page.locator('meta[property="og:description"]'),
    ).toHaveAttribute(
      "content",
      "A live menu your guests scan in seconds. Free during the pilot, 7 December 2026 – 3 January 2027.",
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
      "content",
      "website",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/default-card\.png$/,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
  });

  test("contact links and legal destinations are real hrefs", async ({
    page,
  }) => {
    await page.goto("/");

    const footer = page.getByRole("contentinfo");
    await expect(
      footer.getByRole("link", { name: "WhatsApp: +251 935 969 017" }),
    ).toHaveAttribute("href", "https://wa.me/251935969017");
    await expect(
      footer.getByRole("link", { name: "Telegram: @segnigutema" }),
    ).toHaveAttribute("href", "https://t.me/segnigutema");
    await expect(
      footer.getByRole("link", { name: "Email: segnigutema7@gmail.com" }),
    ).toHaveAttribute("href", "mailto:segnigutema7@gmail.com");
    await expect(
      footer.getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", "/privacy");
    await expect(
      footer.getByRole("link", { name: "Terms of Service" }),
    ).toHaveAttribute("href", "/terms");
  });

  test("unknown routes return a 404", async ({ page }) => {
    const response = await page.goto("/this-route-does-not-exist");
    expect(response?.status()).toBe(404);
  });

  test("has no horizontal scroll at 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/");

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
