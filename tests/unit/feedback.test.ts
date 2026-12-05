import { describe, expect, it } from "vitest";
import {
  FEEDBACK_NOTE_LIMIT,
  buildFeedbackMessage,
  feedbackDeepLink,
} from "@/lib/feedback";
import { APP_VERSION } from "@/lib/app-version";

describe("buildFeedbackMessage", () => {
  it("includes venue, slug, route, app version and note", () => {
    expect(
      buildFeedbackMessage({
        venueName: "Selam Kitchen",
        slug: "selam-kitchen",
        route: "/dashboard/settings",
        note: "The publish button did nothing.",
        appVersion: "9.9.9",
      }),
    ).toBe(
      [
        "Venue: Selam Kitchen",
        "Slug: selam-kitchen",
        "Screen: /dashboard/settings",
        "App: maed v9.9.9",
        "Note: The publish button did nothing.",
      ].join("\n"),
    );
  });

  it("degrades gracefully without a venue or slug", () => {
    expect(
      buildFeedbackMessage({
        route: "/sign-in",
        note: "",
        appVersion: "0.1.0",
      }),
    ).toBe(
      [
        "Venue: not set",
        "Slug: not set",
        "Screen: /sign-in",
        "App: maed v0.1.0",
        "Note: I was trying to…",
      ].join("\n"),
    );
  });

  it("caps very long notes so the deep link stays usable", () => {
    const note = "a".repeat(FEEDBACK_NOTE_LIMIT + 500);
    const message = buildFeedbackMessage({
      venueName: "Long Note Kitchen",
      slug: "long-note",
      route: "/dashboard",
      note,
      appVersion: APP_VERSION,
    });
    const sent = message.slice(message.indexOf("Note: ") + "Note: ".length);

    expect(sent.length).toBe(FEEDBACK_NOTE_LIMIT);
    expect(sent.endsWith("…")).toBe(true);
  });

  it("does not split surrogate pairs when clipping a long note", () => {
    const note = "a".repeat(FEEDBACK_NOTE_LIMIT - 1) + "😀".repeat(40);

    expect(() =>
      feedbackDeepLink({
        venueName: "Emoji Kitchen",
        slug: "emoji",
        route: "/dashboard",
        note,
      }),
    ).not.toThrow();

    const text =
      new URL(
        feedbackDeepLink({
          venueName: "Emoji Kitchen",
          slug: "emoji",
          route: "/dashboard",
          note,
        }),
      ).searchParams.get("text") ?? "";
    expect(text.endsWith("…")).toBe(true);
  });
});

describe("feedbackDeepLink", () => {
  it("URL-encodes every value in the WhatsApp deep link", () => {
    const url = feedbackDeepLink({
      venueName: "Selam & Co",
      slug: "selam-kitchen",
      route: "/dashboard/menu?tab=mains",
      note: "Price #1 won't save & shows 100% wrong.",
      appVersion: "0.1.0",
    });

    expect(url.startsWith("https://wa.me/251935969017?text=")).toBe(true);
    expect(url).not.toContain(" ");
    expect(url).toContain("Venue:%20Selam%20%26%20Co");
    expect(url).toContain("Slug:%20selam-kitchen");
    expect(url).toContain("Screen:%20%2Fdashboard%2Fmenu%3Ftab%3Dmains");
    expect(url).toContain("App:%20maed%20v0.1.0");
    expect(url).toContain("Note:%20Price%20%231%20won");

    const text = new URL(url).searchParams.get("text");
    expect(text).toContain("Venue: Selam & Co\n");
    expect(text).toContain("Note: Price #1 won't save & shows 100% wrong.");
  });

  it("never adds email, session or IP details", () => {
    const url = feedbackDeepLink({
      venueName: "Selam Kitchen",
      slug: "selam-kitchen",
      route: "/dashboard",
      note: "Save failed",
      appVersion: "0.1.0",
    });
    const text = new URL(url).searchParams.get("text") ?? "";

    expect(text).not.toMatch(/@/);
    expect(text).not.toMatch(/session/i);
    expect(text).not.toMatch(/\b\d{1,3}(\.\d{1,3}){3}\b/);
  });
});
