import { describe, expect, it } from "vitest";
import {
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  scrubSentryTransaction,
  SENTRY_DATA_COLLECTION,
} from "@/lib/sentry-scrub";

describe("SENTRY_DATA_COLLECTION", () => {
  it("turns off every collection category that could carry PII", () => {
    expect(SENTRY_DATA_COLLECTION).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    });
  });
});

describe("scrubSentryEvent", () => {
  it("removes user, request, extra and non-browser contexts", () => {
    const event = scrubSentryEvent({
      message: "boom",
      user: { email: "owner@example.test", id: "user-1" },
      request: {
        url: "https://maedmenu.vercel.app/m/selam?utm_source=email",
        data: { email: "owner@example.test" },
      },
      extra: { password: "secret" },
      contexts: {
        request: { headers: { cookie: "session=abc" } },
        response: { body: "menu content" },
        os: { name: "macOS" },
        device: { name: "Mac" },
        browser: { name: "Chrome" },
        trace: { span_id: "abc", trace_id: "def" },
      },
    });

    expect(event.user).toBeUndefined();
    expect(event.request).toBeUndefined();
    expect(event.extra).toBeUndefined();
    expect(event.contexts?.request).toBeUndefined();
    expect(event.contexts?.response).toBeUndefined();
    expect(event.contexts?.os).toBeUndefined();
    expect(event.contexts?.device).toBeUndefined();
    expect(event.contexts?.browser).toEqual({ name: "Chrome" });
    expect(event.contexts?.trace).toEqual({ span_id: "abc", trace_id: "def" });
    expect(JSON.stringify(event)).not.toContain("owner@example.test");
    expect(JSON.stringify(event)).not.toContain("secret");
    expect(JSON.stringify(event)).not.toContain("utm_source");
  });

  it("redacts email addresses from messages and exceptions", () => {
    const event = scrubSentryEvent({
      message: "Invite failed for owner@example.test",
      logentry: { message: "Also owner@example.test" },
      exception: {
        values: [{ value: "Could not email owner@example.test" }],
      },
    });

    expect(event.message).toBe("Invite failed for [redacted]");
    expect(event.logentry?.message).toBe("Also [redacted]");
    expect(event.exception?.values?.[0]?.value).toBe(
      "Could not email [redacted]",
    );
    expect(JSON.stringify(event)).not.toContain("owner@example.test");
  });

  it("strips query strings from transaction names and stack-frame variables", () => {
    const event = scrubSentryEvent({
      transaction: "/dashboard/menu?token=abc",
      exception: {
        values: [
          {
            stacktrace: {
              frames: [
                { filename: "app.ts", vars: { password: "secret" } },
                { filename: "other.ts", vars: { email: "owner@example.test" } },
              ],
            },
          },
        ],
      },
    });

    expect(event.transaction).toBe("/dashboard/menu");
    expect(event.exception?.values?.[0]?.stacktrace?.frames).toEqual([
      { filename: "app.ts" },
      { filename: "other.ts" },
    ]);
    expect(JSON.stringify(event)).not.toContain("token=abc");
    expect(JSON.stringify(event)).not.toContain("secret");
  });

  it("scrubs navigation breadcrumb URLs and drops noisy breadcrumbs", () => {
    const event = scrubSentryEvent({
      breadcrumbs: [
        { category: "navigation", data: { from: "/a?utm_source=x", to: "/b?q=1" } },
        { category: "fetch", data: { url: "https://example.test/?token=abc" } },
        { category: "console", message: "owner@example.test" },
        { category: "ui.click", message: "Save for owner@example.test" },
      ],
    });

    expect(event.breadcrumbs).toEqual([
      { category: "navigation", data: { from: "/a", to: "/b" } },
      { category: "ui.click", message: "Save for [redacted]" },
    ]);
    expect(JSON.stringify(event)).not.toContain("token=abc");
    expect(JSON.stringify(event)).not.toContain("owner@example.test");
  });
});

describe("scrubSentryTransaction", () => {
  it("applies the same rules to sampled transactions", () => {
    const event = scrubSentryTransaction({
      type: "transaction",
      transaction: "/m/selam?utm_source=email",
      request: { url: "https://maedmenu.vercel.app/m/selam?utm_source=email" },
      contexts: {
        os: { name: "macOS" },
        trace: { span_id: "abc", trace_id: "def" },
      },
    });

    expect(event.transaction).toBe("/m/selam");
    expect(event.request).toBeUndefined();
    expect(event.contexts?.os).toBeUndefined();
    expect(event.contexts?.trace).toEqual({ span_id: "abc", trace_id: "def" });
  });
});

describe("scrubSentryBreadcrumb", () => {
  it("keeps a navigation breadcrumb without its query string", () => {
    expect(
      scrubSentryBreadcrumb({
        category: "navigation",
        data: { from: "/m/selam?utm_campaign=pilot", to: "/dashboard?next=x" },
      }),
    ).toEqual({
      category: "navigation",
      data: { from: "/m/selam", to: "/dashboard" },
    });
  });

  it("drops fetch, xhr and console breadcrumbs", () => {
    for (const category of ["fetch", "xhr", "console"]) {
      expect(scrubSentryBreadcrumb({ category })).toBeNull();
    }
  });

  it("redacts email addresses from breadcrumb messages", () => {
    expect(
      scrubSentryBreadcrumb({
        category: "ui.click",
        message: "Sign in as owner@example.test",
      }),
    ).toEqual({ category: "ui.click", message: "Sign in as [redacted]" });
  });
});
