import * as Sentry from "@sentry/nextjs";

/**
 * Initializes the correct server runtime. Next.js calls `register` once when a
 * server instance starts, before any request is handled.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
