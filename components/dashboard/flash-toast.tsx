"use client";

import { useEffect, useSyncExternalStore } from "react";

const FLASH_KEY = "maed:dashboard-toast";

/**
 * Show a success message on the page we navigate to after a mutation. The
 * store lives in the client module so it survives client-side navigation, and
 * in sessionStorage so a full reload still delivers the message once.
 */
let message: string | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readMessage(): string | null {
  if (!initialized) {
    initialized = true;
    if (typeof window !== "undefined") {
      message = window.sessionStorage.getItem(FLASH_KEY);
    }
  }
  return message;
}

function getServerSnapshot(): null {
  return null;
}

export function flashDashboardToast(next: string): void {
  // The message belongs to the page we are navigating to. Do not emit it to
  // the current page: its mounted toast would consume the sessionStorage entry
  // before the navigation lands, and the next page would never see it. Callers
  // must follow with a hard navigation (window.location.replace).
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(FLASH_KEY, next);
  }
}

export function DashboardFlashToast() {
  const current = useSyncExternalStore(subscribe, readMessage, getServerSnapshot);

  useEffect(() => {
    if (!current) return;
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(FLASH_KEY);
    }
    const timer = window.setTimeout(() => {
      message = null;
      emit();
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [current]);

  if (!current) return null;

  return <DashboardToast message={current} />;
}

/** Shared toast chip for both post-navigation flashes and in-editor feedback. */
export function DashboardToast({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-3.5 bottom-[calc(78px+env(safe-area-inset-bottom))] z-[200] flex justify-center"
    >
      <span
        className={`maed-toast-in inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-2.5 text-[12.5px] font-medium text-white shadow-[0_4px_14px_rgba(31,26,23,0.08)] ${
          error ? "bg-[var(--maed-danger-solid)]" : "bg-[var(--maed-live-solid)]"
        }`}
      >
        {message}
      </span>
    </div>
  );
}
