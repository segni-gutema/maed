import { describe, expect, it } from "vitest";
import { isDemoAnalyticsEvent } from "@/lib/analytics";

describe("isDemoAnalyticsEvent", () => {
  it("drops page views and events for the seeded demo menu", () => {
    expect(isDemoAnalyticsEvent({ type: "pageview", url: "/m/demo" })).toBe(true);
    expect(isDemoAnalyticsEvent({ type: "pageview", url: "/m/demo/" })).toBe(
      true,
    );
    expect(
      isDemoAnalyticsEvent({
        type: "pageview",
        url: "https://maedmenu.vercel.app/m/demo?utm_source=pilot",
      }),
    ).toBe(true);
  });

  it("lets every other page through", () => {
    for (const url of [
      "/",
      "/m/selam",
      "/m/demo-kitchen",
      "/dashboard/menu",
      "https://maedmenu.vercel.app/m/demolition",
    ]) {
      expect(isDemoAnalyticsEvent({ type: "pageview", url })).toBe(false);
    }
  });
});
