"use client";

import { useEffect, type ReactNode } from "react";

/**
 * Bottom-sheet shell shared by the publish flow and the locked QR tab:
 * backdrop, scroll lock and the sheet container. Escape handling belongs to
 * the sheet content because only it knows whether a submit is in flight.
 */
export function SheetShell({
  label,
  onClose,
  dismissible = true,
  children,
}: {
  label: string;
  onClose: () => void;
  dismissible?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={dismissible ? onClose : undefined}
        disabled={!dismissible}
        className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px] disabled:cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
      >
        <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />
        {children}
      </div>
    </div>
  );
}
