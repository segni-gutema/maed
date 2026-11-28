import { expect, test } from "@playwright/test";

test.describe("brand foundation (#22)", () => {
  test("/privacy and /terms return 200 and include the contact block", async ({
    page,
  }) => {
    for (const path of ["/privacy", "/terms"] as const) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);

      await expect(
        page.getByRole("heading", {
          level: 1,
          name: path === "/privacy" ? "Privacy Policy" : "Terms of Service",
        }),
      ).toBeVisible();

      await expect(page.getByText("Segni Gutema", { exact: false }).first()).toBeVisible();
      await expect(page.getByText("segnigutema7@gmail.com", { exact: false }).first()).toBeVisible();
      await expect(page.getByText("+251 935 969 017", { exact: false }).first()).toBeVisible();
    }
  });

  test("visit with UTM params sets maed_utm cookie; later visit without params keeps it", async ({
    page,
  }) => {
    await page.goto(
      "/?utm_source=instagram&utm_medium=social&utm_campaign=pilot&utm_content=hero&utm_term=food",
    );

    await expect
      .poll(async () => {
        const cookies = await page.context().cookies();
        const utm = cookies.find((c) => c.name === "maed_utm");
        if (!utm) return null;
        try {
          return JSON.parse(decodeURIComponent(utm.value));
        } catch {
          return utm.value;
        }
      })
      .toEqual({
        source: "instagram",
        medium: "social",
        campaign: "pilot",
        content: "hero",
        term: "food",
      });

    const cookiesAfterSet = await page.context().cookies();
    const utmCookie = cookiesAfterSet.find((c) => c.name === "maed_utm");
    expect(utmCookie).toBeTruthy();
    // 30-day expiry: allow slack for test execution time
    const nowSeconds = Date.now() / 1000;
    const thirtyDays = 30 * 24 * 60 * 60;
    expect(utmCookie!.expires).toBeGreaterThan(nowSeconds + thirtyDays - 120);
    expect(utmCookie!.expires).toBeLessThan(nowSeconds + thirtyDays + 120);

    // A later visit without UTM params should keep the existing cookie.
    await page.goto("/privacy");
    const cookiesAfterPlainVisit = await page.context().cookies();
    const utmAfter = cookiesAfterPlainVisit.find((c) => c.name === "maed_utm");
    expect(utmAfter?.value).toBe(utmCookie?.value);
  });
});
