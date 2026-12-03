"use client";

import { ghostButton, primaryButton, secondaryButton } from "./button-styles";
import { Check, Copy, QrCode } from "lucide-react";
import { homeCopy, publishCopy } from "@/lib/copy";

/** Approved "You're live." success step shared by Home and the QR tab. */


export function SuccessSheet({
  link,
  onCopy,
  onQr,
  onPreview,
  onBack,
}: {
  link: string;
  onCopy: () => void;
  onQr: () => void;
  onPreview: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col items-center px-5 pt-4 text-center">
      <span className="grid size-[62px] place-items-center rounded-full bg-[var(--maed-live-bg)] text-[var(--maed-live)]">
        <Check className="size-[29px]" aria-hidden />
      </span>
      <h2 className="mt-0.5 mb-1 font-[family-name:var(--font-display)] text-[27px] leading-[1.15] font-semibold">
        {publishCopy.success.title}
      </h2>
      <p className="max-w-[280px] text-[13px] text-[var(--maed-muted)]">
        {publishCopy.success.subtitle}
      </p>

      <div className="mt-3 mb-1 flex min-h-11 w-full items-center gap-1.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper)] py-1.5 pr-1.5 pl-3">
        <span className="min-w-0 flex-1 truncate text-left text-[12.5px] text-[var(--maed-coffee-light)]">
          {link}
        </span>
        <button
          type="button"
          onClick={onCopy}
          aria-label={homeCopy.copyLink}
          className="inline-grid size-[34px] shrink-0 place-items-center rounded-full text-[var(--maed-accent-dark)] hover:bg-[var(--maed-paper-dark)]"
        >
          <Copy className="size-[17px]" aria-hidden />
        </button>
      </div>

      <div className="flex w-full flex-col gap-2 pt-2.5 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <button type="button" onClick={onQr} className={`${primaryButton} w-full`}>
          <QrCode className="size-[17px]" aria-hidden />
          {publishCopy.success.ctaQr}
        </button>
        <button
          type="button"
          onClick={onPreview}
          className={`${secondaryButton} w-full`}
        >
          {publishCopy.success.ctaPreview}
        </button>
        <button type="button" onClick={onBack} className={`${ghostButton} w-full`}>
          {publishCopy.success.ctaBack}
        </button>
      </div>
    </div>
  );
}
