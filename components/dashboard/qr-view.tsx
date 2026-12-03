"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Download, Info, Lock, WifiOff } from "lucide-react";
import { DashboardToast } from "./flash-toast";
import { PublishSheet } from "./publish-sheet";
import { publishCopy, qrCopy } from "@/lib/copy";
import type { QrDownloadFormat } from "@/lib/qr";

type Props = {
  venueName: string;
  publicUrl: string;
  published: boolean;
  hasPublishedBefore: boolean;
  categories: number;
  items: number;
  qrSvg: string;
};

const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55";
const primaryButton =
  `${buttonBase} bg-[var(--maed-accent-dark)] text-white hover:bg-[#a33218]`;
const secondaryButton =
  `${buttonBase} border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;
const ghostButton =
  `${buttonBase} bg-transparent text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;

export function QrView({
  venueName,
  publicUrl,
  published,
  hasPublishedBefore,
  categories,
  items,
  qrSvg,
}: Props) {
  const router = useRouter();
  const [publishing, setPublishing] = useState(false);
  const [online, setOnline] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const displayLink = publicUrl.replace(/^https?:\/\//, "");

  useEffect(() => {
    function update() {
      setOnline(navigator.onLine);
    }
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!publishing) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [publishing]);

  useEffect(() => {
    if (!publishing) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setPublishing(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [publishing]);

  function openPublish() {
    if (items < 1) {
      setToast(publishCopy.gate);
      window.setTimeout(() => router.push("/dashboard/menu"), 1100);
      return;
    }
    setPublishing(true);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setToast(publishCopy.copied);
    } catch {
      setToast(publishCopy.copyError);
    }
  }

  function downloaded(format: QrDownloadFormat) {
    try {
      window.localStorage.setItem("qrDownloaded", "true");
    } catch {
      // Storage can be unavailable in private modes; the flag is best-effort.
    }
    setToast(qrCopy.downloaded(format));
  }

  return (
    <>
      <div className="pt-2 pb-6">
        <h1 className="mb-1 font-[family-name:var(--font-display)] text-[30px] leading-[1.12] font-semibold tracking-[-0.015em]">
          {qrCopy.title}
        </h1>

        {!published ? (
          <>
            <div className="flex flex-col items-center gap-[7px] px-[18px] pt-[34px] pb-6 text-center">
              <span className="mb-1 grid size-16 place-items-center rounded-full bg-[var(--maed-paper-dark)] text-[var(--maed-coffee-light)]">
                <Lock className="size-7" aria-hidden />
              </span>
              <h2 className="font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
                {qrCopy.lockedTitle}
              </h2>
              <p className="max-w-[280px] text-[13px] leading-[1.5] text-[var(--maed-muted)]">
                {qrCopy.lockedBody}
              </p>
              <button
                type="button"
                onClick={openPublish}
                disabled={publishing}
                className={`${primaryButton} mt-2 min-w-[220px]`}
              >
                {qrCopy.publishAction}
              </button>
              <Link
                href="/dashboard/preview"
                className={`${ghostButton} mt-2 min-w-[220px]`}
              >
                {qrCopy.previewAction}
              </Link>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-coffee-light)]">
              <Info
                className="mt-px size-[17px] shrink-0 text-[var(--maed-secondary-ink)]"
                aria-hidden
              />
              <div>{qrCopy.lockedNote}</div>
            </div>
          </>
        ) : !online ? (
          <div className="flex flex-col items-center gap-[7px] px-[18px] pt-[34px] pb-6 text-center">
            <span className="mb-1 grid size-16 place-items-center rounded-full bg-[var(--maed-paper-dark)] text-[var(--maed-coffee-light)]">
              <WifiOff className="size-7" aria-hidden />
            </span>
            <h2 className="font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
              {qrCopy.offlineTitle}
            </h2>
            <p className="max-w-[280px] text-[13px] leading-[1.5] text-[var(--maed-muted)]">
              {qrCopy.offlineBody}
            </p>
            <button
              type="button"
              onClick={() => router.refresh()}
              className={`${primaryButton} mt-2 min-w-[220px]`}
            >
              {qrCopy.tryAgain}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-1.5 mb-3.5 flex flex-col items-center rounded-2xl border border-[var(--maed-border)] bg-white px-[18px] pt-4 pb-3.5 shadow-[0_1px_2px_rgba(31,26,23,0.06)]">
              <div className="mb-2.5 flex w-full items-baseline justify-between gap-2.5">
                <span className="inline-flex items-baseline gap-1 text-[#1f1a17]">
                  <span className="font-[family-name:var(--font-display)] text-[18px] leading-none font-bold tracking-[-0.02em]">
                    maed
                  </span>
                  <span className="font-[family-name:var(--font-ethiopic)] text-[10px] leading-none font-medium text-[var(--maed-accent-dark)]">
                    ማዕድ
                  </span>
                </span>
                <span className="truncate text-right text-[11px] text-[#7a6a60]">
                  {venueName}
                </span>
              </div>

              <div
                aria-label="QR code preview"
                role="img"
                className="w-[min(220px,68%)] rounded-lg border border-[var(--maed-border)] bg-white p-2 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />

              <p className="mt-2.5 mb-px font-[family-name:var(--font-display)] text-base font-semibold text-[#1f1a17]">
                {qrCopy.scanLabel}
              </p>
              <p className="text-center text-[10.5px] break-all text-[#7a6a60]">
                {displayLink}
              </p>
            </div>

            <div className="mb-3.5 flex flex-col gap-2">
              <div className="flex gap-2">
                <DownloadLink
                  format="SVG"
                  href="/dashboard/qr/download/svg"
                  onDownload={() => downloaded("SVG")}
                  className={`${secondaryButton} flex-1`}
                />
                <DownloadLink
                  format="PNG"
                  href="/dashboard/qr/download/png"
                  onDownload={() => downloaded("PNG")}
                  className={`${secondaryButton} flex-1`}
                />
              </div>
              <button
                type="button"
                onClick={() => void copyLink()}
                className={`${ghostButton} w-full`}
              >
                <Copy className="size-4" aria-hidden />
                {qrCopy.copyLink}
              </button>
            </div>

            <div className="mb-3 rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-4 py-3.5 shadow-[0_1px_2px_rgba(31,26,23,0.06)]">
              <h2 className="mb-1.5 text-sm font-semibold">
                {qrCopy.instructionTitle}
              </h2>
              <ol className="mb-2 list-decimal pl-[18px] text-[12.5px] leading-[1.6] text-[var(--maed-coffee-light)]">
                {qrCopy.instruction.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
                {qrCopy.permanence}
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-coffee-light)]">
              <Info
                className="mt-px size-[17px] shrink-0 text-[var(--maed-secondary-ink)]"
                aria-hidden
              />
              <div>
                <strong className="text-[var(--maed-coffee)]">
                  Print shop tip:
                </strong>{" "}
                {qrCopy.printTip}
              </div>
            </div>
          </>
        )}
      </div>

      {publishing ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => setPublishing(false)}
            className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={publishCopy.modal.title}
            className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
          >
            <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />
            <PublishSheet
              categories={categories}
              items={items}
              link={displayLink}
              showPermanentWarning={!hasPublishedBefore}
              onClose={() => setPublishing(false)}
              onGate={() => {
                setPublishing(false);
                router.push("/dashboard/menu");
              }}
              onPublished={(result) => {
                setPublishing(false);
                if (!result.firstPublish) setToast(publishCopy.republishToast);
                router.refresh();
              }}
            />
          </div>
        </div>
      ) : null}

      {toast ? <DashboardToast message={toast} /> : null}
    </>
  );
}

function DownloadLink({
  format,
  href,
  onDownload,
  className,
}: {
  format: QrDownloadFormat;
  href: string;
  onDownload: () => void;
  className: string;
}) {
  return (
    <a
      href={href}
      download
      aria-label={qrCopy.downloadLabel(format)}
      onClick={onDownload}
      className={className}
    >
      <Download className="size-4" aria-hidden />
      {format}
    </a>
  );
}