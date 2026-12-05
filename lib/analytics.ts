import type { BeforeSendEvent } from "@vercel/analytics/next";

/**
 * The seeded demo venue is excluded from pilot metrics, so its page views must
 * not reach Vercel Analytics (see #19 §12). Everything else passes through.
 */
export function isDemoAnalyticsEvent(event: BeforeSendEvent): boolean {
  try {
    const path = new URL(event.url, "https://maed.invalid").pathname;
    return path === "/m/demo" || path.startsWith("/m/demo/");
  } catch {
    return false;
  }
}
