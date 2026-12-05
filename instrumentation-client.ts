import * as Sentry from "@sentry/nextjs";
import { sharedSentryOptions } from "./sentry.shared";

try {
  Sentry.init(sharedSentryOptions);
} catch (error) {
  // Telemetry must never break the app, especially if an ad blocker stops the
  // SDK from loading.
  console.error("[sentry] client init failed", error);
}

// Instrument App Router navigations without sending page content.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
