import { sharedSentryOptions } from "./sentry.shared";

type SentryModule = typeof import("@sentry/nextjs");
type RouterTransitionArgs = Parameters<
  SentryModule["captureRouterTransitionStart"]
>;

const MAX_EARLY_ERRORS = 20;

let sentry: SentryModule | null = null;
let loadPromise: Promise<SentryModule | null> | null = null;
const pendingTransitions: RouterTransitionArgs[] = [];
const pendingErrors: unknown[] = [];

/**
 * Load the browser SDK after the initial view is rendered so Sentry stays off
 * the public menu's critical path (#42). Errors that happen before the module
 * arrives are queued and flushed once `init` has run.
 */
function loadSentry(): Promise<SentryModule | null> {
  if (loadPromise) return loadPromise;

  // With no DSN the SDK stays disabled, so there is nothing to download.
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    loadPromise = Promise.resolve(null);
    return loadPromise;
  }

  loadPromise = import("@sentry/nextjs")
    .then((module) => {
      module.init(sharedSentryOptions);
      sentry = module;

      for (const args of pendingTransitions.splice(0)) {
        module.captureRouterTransitionStart(...args);
      }
      for (const error of pendingErrors.splice(0)) {
        module.captureException(error);
      }
      return module;
    })
    .catch((error) => {
      // Telemetry must never break the app, especially if an ad blocker stops
      // the SDK from loading.
      console.error("[sentry] client init failed", error);
      return null;
    });

  return loadPromise;
}

/**
 * Guest surfaces carry the strict first-load budget (#42). They do not load
 * the SDK on the happy path; the error listeners below pull it in only when
 * something actually breaks.
 */
function isGuestSurface(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/account-deleted" ||
    pathname.startsWith("/m/") ||
    pathname.startsWith("/m-view/")
  );
}

function scheduleSentryLoad() {
  if (typeof window === "undefined" || isGuestSurface(window.location.pathname)) {
    return;
  }
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => void loadSentry(), { timeout: 3_000 });
    return;
  }
  window.setTimeout(() => void loadSentry(), 1_500);
}

if (typeof window !== "undefined") {
  window.addEventListener("error", (event) => {
    if (sentry || pendingErrors.length >= MAX_EARLY_ERRORS) return;
    pendingErrors.push(event.error ?? event.message);
    void loadSentry();
  });
  window.addEventListener("unhandledrejection", (event) => {
    if (sentry || pendingErrors.length >= MAX_EARLY_ERRORS) return;
    pendingErrors.push(event.reason);
    void loadSentry();
  });

  scheduleSentryLoad();
}

// Instrument App Router navigations without sending page content.
export function onRouterTransitionStart(...args: RouterTransitionArgs) {
  if (sentry) {
    sentry.captureRouterTransitionStart(...args);
    return;
  }
  if (pendingTransitions.length < MAX_EARLY_ERRORS) {
    pendingTransitions.push(args);
  }
  void loadSentry();
}
