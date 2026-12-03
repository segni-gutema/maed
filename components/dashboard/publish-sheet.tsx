"use client";

import { primaryButton, secondaryButton } from "./button-styles";
import { useEffect, useState } from "react";
import { AlertCircle, Check, Info, Loader2, Rocket } from "lucide-react";
import { publishVenueAction } from "@/app/dashboard/publish-actions";
import { menuSummary } from "@/lib/category";
import { publishCopy } from "@/lib/copy";

/**
 * The approved publish sheet, shared by the Home tab and the locked QR tab.
 * The caller owns the overlay and the success step; this component owns the
 * submit state, the minimum 850 ms spinner and the server error copy.
 */


function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

type Props = {
  categories: number;
  items: number;
  link: string;
  showPermanentWarning: boolean;
  onClose: () => void;
  onGate: () => void;
  onPublished: (result: { firstPublish: boolean }) => void;
  /** Lets the sheet shell block dismissal while a publish is in flight. */
  onBusyChange?: (busy: boolean) => void;
};

export function PublishSheet({
  categories,
  items,
  link,
  showPermanentWarning,
  onClose,
  onGate,
  onPublished,
  onBusyChange,
}: Props) {
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Escape closes the sheet only when no publish is in flight.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !publishing) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [publishing, onClose]);

  useEffect(() => {
    onBusyChange?.(publishing);
  }, [publishing, onBusyChange]);

  async function confirm() {
    if (publishing) return;
    setPublishing(true);
    setError(null);
    const startedAt = Date.now();

    // The approved copy requires the publishing spinner to stay visible for at
    // least 850 ms, whether the server succeeds or fails.
    async function waitForMinimumSpinner() {
      const remaining = 850 - (Date.now() - startedAt);
      if (remaining > 0) await delay(remaining);
    }

    try {
      const result = await publishVenueAction();
      await waitForMinimumSpinner();

      if (!result.ok) {
        // A stale client count can reach the server gate. Route to the Menu tab
        // as the gate requires instead of leaving the owner in the sheet.
        if (result.error === publishCopy.gate) {
          onGate();
          return;
        }
        setError(result.error);
        return;
      }

      onPublished(result);
    } catch {
      await waitForMinimumSpinner();
      setError(publishCopy.modal.error);
    } finally {
      setPublishing(false);
    }
  }

  function close() {
    if (publishing) return;
    onClose();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 pt-3 pb-1.5">
        <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-[var(--maed-accent-light)] text-[var(--maed-accent-dark)]">
          <Rocket className="size-[23px]" aria-hidden />
        </span>
        <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
          {publishCopy.modal.title}
        </h2>
        <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
          {publishCopy.modal.subtitle}
        </p>
      </div>

      <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
        <div className="mb-3.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5 py-1">
          <div className="flex min-h-10 items-center gap-3 border-b border-[var(--maed-border)] text-[12.5px]">
            <span className="shrink-0 text-[var(--maed-muted)]">
              {publishCopy.modal.summaryMenu}
            </span>
            <strong className="ml-auto text-right">
              {menuSummary(categories, items)}
            </strong>
          </div>
          <div className="flex min-h-10 items-center gap-3 text-[12.5px]">
            <span className="shrink-0 text-[var(--maed-muted)]">
              {publishCopy.modal.summaryLink}
            </span>
            <strong className="ml-auto min-w-0 text-right break-all text-[var(--maed-accent-dark)]">
              {link}
            </strong>
          </div>
        </div>

        <ul className="mb-3.5 flex flex-col gap-2">
          {publishCopy.modal.checklist.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 text-[12.5px] text-[var(--maed-coffee-light)]"
            >
              <Check
                className="mt-px size-[15px] shrink-0 text-[var(--maed-live)]"
                aria-hidden
              />
              {item}
            </li>
          ))}
        </ul>

        {showPermanentWarning ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-coffee-light)]">
            <Info
              className="mt-px size-[17px] shrink-0 text-[var(--maed-secondary-ink)]"
              aria-hidden
            />
            <div>{publishCopy.modal.permanentWarning}</div>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--maed-danger)]"
          >
            <AlertCircle className="mt-px size-[17px] shrink-0" aria-hidden />
            <span>{error}</span>
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={close}
          disabled={publishing}
          className={`${secondaryButton} flex-1`}
        >
          {publishCopy.modal.ctaSecondary}
        </button>
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={publishing}
          className={`${primaryButton} flex-1`}
        >
          {publishing ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {publishCopy.modal.loading}
            </>
          ) : (
            publishCopy.modal.ctaPrimary
          )}
        </button>
      </div>
    </div>
  );
}
