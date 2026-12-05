import {
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  scrubSentryTransaction,
  SENTRY_DATA_COLLECTION,
} from "@/lib/sentry-scrub";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
const release = process.env.NEXT_PUBLIC_SENTRY_RELEASE;
const environment =
  process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ||
  process.env.VERCEL_ENV ||
  process.env.NODE_ENV;

/**
 * Settings shared by the browser, Node and edge runtimes.
 *
 * SDK v11 replaced `sendDefaultPii` with `dataCollection`, so the privacy
 * policy is enforced by disabling each collection category and by the
 * `beforeSend` / `beforeSendTransaction` / `beforeBreadcrumb` scrubbing in
 * `lib/sentry-scrub.ts`. Replays and Sentry Logs are off because their
 * integrations are never installed. Errors stay at 100% and traces at the
 * runbook's 10%.
 */
export const sharedSentryOptions = {
  dsn: dsn || undefined,
  enabled: Boolean(dsn),
  environment,
  ...(release ? { release } : {}),
  tracesSampleRate: 0.1,
  dataCollection: SENTRY_DATA_COLLECTION,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryTransaction,
  beforeBreadcrumb: scrubSentryBreadcrumb,
  // The build plugin handles the release and source-map upload.
  debug: false,
};
