import { describe, expect, it } from "vitest";
import { sharedSentryOptions } from "@/sentry.shared";
import { SENTRY_DATA_COLLECTION } from "@/lib/sentry-scrub";

describe("sharedSentryOptions", () => {
  it("uses the approved sampling rates and disables every PII category", () => {
    expect(sharedSentryOptions.tracesSampleRate).toBe(0.1);
    expect(sharedSentryOptions.dataCollection).toEqual(SENTRY_DATA_COLLECTION);
  });

  it("scrubs both error and transaction events", () => {
    expect(sharedSentryOptions.beforeSend).toBeTypeOf("function");
    expect(sharedSentryOptions.beforeSendTransaction).toBeTypeOf("function");
    expect(sharedSentryOptions.beforeBreadcrumb).toBeTypeOf("function");
  });

  it("tags events with the Vercel environment", () => {
    expect(typeof sharedSentryOptions.environment).toBe("string");
    expect(sharedSentryOptions.environment.length).toBeGreaterThan(0);
  });
});
