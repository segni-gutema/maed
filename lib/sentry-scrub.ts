import type { Breadcrumb, Event } from "@sentry/nextjs";

/**
 * Sentry privacy helpers. The pilot policy allows page, error details, browser
 * type, trace context, environment and release only. Everything that could
 * identify an owner or guest (user, cookies, headers, query strings, request
 * bodies, local variables and menu content) is dropped before an event leaves
 * the server or the browser.
 */

/**
 * Disables every collection category Sentry would otherwise populate by
 * default. This replaces the older `sendDefaultPii: false` switch in SDK v11.
 */
export const SENTRY_DATA_COLLECTION = {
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
};

const DROPPED_BREADCRUMB_CATEGORIES = new Set(["console", "fetch", "xhr"]);

const URL_LIKE_KEYS = new Set(["url", "from", "to", "path"]);

const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

/**
 * Contexts Sentry needs to keep working: the trace context links spans and
 * transactions, and the browser context is the one non-identifying context the
 * pilot policy allows. OS, device and runtime contexts are removed.
 */
const ALLOWED_CONTEXT_KEYS = new Set(["browser", "trace"]);

function stripQueryAndHash(value: string): string {
  const query = value.indexOf("?");
  const hash = value.indexOf("#");
  const cut = [query, hash].filter((index) => index >= 0).sort((a, b) => a - b)[0];

  return cut === undefined ? value : value.slice(0, cut);
}

function redactEmails(value: string): string {
  return value.replace(EMAIL_PATTERN, "[redacted]");
}

function scrubUrlFields(data: Record<string, unknown>): Record<string, unknown> {
  const scrubbed: Record<string, unknown> = { ...data };

  for (const [key, value] of Object.entries(scrubbed)) {
    if (typeof value === "string" && URL_LIKE_KEYS.has(key)) {
      scrubbed[key] = stripQueryAndHash(value);
    }
  }

  return scrubbed;
}

/**
 * Drops noisy or sensitive breadcrumbs. Console, fetch and XHR breadcrumbs can
 * carry request bodies, response data and full URLs, so they are removed
 * entirely. Navigation breadcrumbs keep their route but lose query strings.
 */
export function scrubSentryBreadcrumb(
  breadcrumb: Breadcrumb,
): Breadcrumb | null {
  if (
    breadcrumb.category &&
    DROPPED_BREADCRUMB_CATEGORIES.has(breadcrumb.category)
  ) {
    return null;
  }

  if (breadcrumb.data) {
    breadcrumb.data = scrubUrlFields(breadcrumb.data);
  }

  if (breadcrumb.message) {
    breadcrumb.message = redactEmails(breadcrumb.message);
  }

  return breadcrumb;
}

/**
 * Removes user, request, extra and sensitive contexts, strips query strings
 * from transaction names, redacts email addresses and deletes stack-frame
 * variables. Mutates and returns the event so it can be used directly as
 * `beforeSend` and `beforeSendTransaction`.
 */
export function scrubSentryEvent<T extends Event>(event: T): T {
  delete event.user;
  delete event.request;
  delete event.extra;

  if (typeof event.transaction === "string") {
    event.transaction = stripQueryAndHash(event.transaction);
  }

  if (typeof event.message === "string") {
    event.message = redactEmails(event.message);
  }

  if (event.logentry?.message) {
    event.logentry.message = redactEmails(event.logentry.message);
  }

  if (event.contexts) {
    for (const key of Object.keys(event.contexts)) {
      if (!ALLOWED_CONTEXT_KEYS.has(key)) {
        delete event.contexts[key];
      }
    }
  }

  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .map((breadcrumb) => scrubSentryBreadcrumb(breadcrumb))
      .filter((breadcrumb): breadcrumb is Breadcrumb => Boolean(breadcrumb));
  }

  for (const exception of event.exception?.values ?? []) {
    if (exception.value) {
      exception.value = redactEmails(exception.value);
    }
    for (const frame of exception.stacktrace?.frames ?? []) {
      delete frame.vars;
    }
  }

  return event;
}

/** Applies the error scrubbing rules to sampled transaction events too. */
export function scrubSentryTransaction<T extends Event>(event: T): T {
  return scrubSentryEvent(event);
}
