"use client";

import { useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { settingsCopy } from "@/lib/copy";

// Route-level failure: the approved inline banner with a retry button
// (`proposal/screen-flows` §4) rather than a blank screen.
export default function SettingsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3.5 py-3 text-[12.5px] leading-[1.4] text-[var(--maed-danger)]"
    >
      <AlertCircle className="size-[18px] shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{settingsCopy.loadErrorBody}</span>
      <button
        type="button"
        onClick={reset}
        className="min-h-11 rounded-lg border-[1.5px] border-current px-3 text-[12.5px] font-semibold"
      >
        {settingsCopy.tryAgain}
      </button>
    </div>
  );
}
