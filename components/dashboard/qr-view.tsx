"use client";

import { ghostButton, primaryButton, secondaryButton } from "./button-styles";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Download, Info, Loader2, Lock, WifiOff } from "lucide-react";
import { DashboardToast } from "./flash-toast";
import { PublishSheet } from "./publish-sheet";
import { SuccessSheet } from "./publish-success";
import { SheetShell } from "./sheet";
import { publishCopy, qrCopy } from "@/lib/copy";
import type { QrDownloadFormat } from "@/lib/qr";
import type { QrCardOrientation } from "@/lib/qr-card";

type Props = {
  publicUrl: string;
  published: boolean;
  hasPublishedBefore: boolean;
  categories: number;
  items: number;
  qrCards: Record<QrCardOrientation, string>;
};

type Sheet = "publish" | "success" | null;

type SymbolFormat = Exclude<QrDownloadFormat, "A6">;

const SYMBOL_DOWNLOAD_PATH: Record<SymbolFormat, string> = {
  SVG: "/dashboard/qr/download/svg",
  PNG: "/dashboard/qr/download/png",
};

const ORIENTATIONS: QrCardOrientation[] = ["portrait", "landscape"];

export function QrView({
  publicUrl,
  published,
  hasPublishedBefore,
  categories,
  items,
  qrCards,
}: Props) {
  const router = useRouter();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [online, setOnline] = useState(true);
  const [orientation, setOrientation] =
    useState<QrCardOrientation>("portrait");
  const [downloading, setDownloading] = useState<QrDownloadFormat | null>(null);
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

  function openPublish() {
    if (items < 1) {
      setToast(publishCopy.gate);
      window.setTimeout(() => router.push("/dashboard/menu"), 1100);
      return;
    }
    setSheet("publish");
  }

  function closeSheet() {
    if (sheetBusy) return;
    // A first publish only re-renders the locked tab after a refresh.
    if (sheet === "success") router.refresh();
    setSheet(null);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setToast(publishCopy.copied);
    } catch {
      setToast(publishCopy.copyError);
    }
  }

  function downloadPath(format: QrDownloadFormat): string {
    if (format === "A6") {
      return `/dashboard/qr/download/a6?orientation=${orientation}`;
    }
    return SYMBOL_DOWNLOAD_PATH[format];
  }

  async function download(format: QrDownloadFormat) {
    if (downloading) return;
    setDownloading(format);

    try {
      const response = await fetch(downloadPath(format));
      if (!response.ok) throw new Error(`download failed: ${response.status}`);

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download =
        filenameFrom(response) ??
        (format === "A6"
          ? `maed-a6-${orientation}.png`
          : `maed-qr.${format.toLowerCase()}`);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      try {
        window.localStorage.setItem("qrDownloaded", "true");
      } catch {
        // Storage can be unavailable in private modes; the flag is best-effort.
      }
      setToast(qrCopy.downloaded(format));
    } catch {
      setToast(qrCopy.downloadError);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <>
      <div className="pt-2 pb-6">
        <h1 className="mb-1 font-[family-name:var(--font-display)] text-[30px] leading-[1.12] font-semibold tracking-[-0.015em]">
          {qrCopy.title}
        </h1>

        {!online ? (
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
        ) : !published ? (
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
              <p>{qrCopy.lockedNote}</p>
            </div>
          </>
        ) : (
          <>
            <div className="mt-1.5 mb-3.5 flex flex-col items-center rounded-2xl border border-[var(--maed-border)] bg-white px-[18px] pt-4 pb-3.5 shadow-[0_1px_2px_rgba(31,26,23,0.06)]">
              <div className="mb-3 flex w-full items-center justify-between gap-3">
                <span className="text-[10px] font-semibold tracking-[0.12em] text-[var(--maed-muted)] uppercase">
                  {qrCopy.a6Label}
                </span>
                <div
                  role="group"
                  aria-label={qrCopy.orientationLabel}
                  className="inline-flex rounded-full border border-[var(--maed-border)] bg-[var(--maed-paper)] p-0.5"
                >
                  {ORIENTATIONS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setOrientation(value)}
                      aria-pressed={orientation === value}
                      className={`min-h-11 rounded-full px-3 text-[11px] font-semibold capitalize transition-colors ${
                        orientation === value
                          ? "bg-white text-[var(--maed-coffee)] shadow-[0_1px_2px_rgba(31,26,23,0.08)]"
                          : "text-[var(--maed-muted)]"
                      }`}
                    >
                      {qrCopy.orientations[value]}
                    </button>
                  ))}
                </div>
              </div>

              <div
                role="img"
                aria-label="QR code preview"
                data-orientation={orientation}
                className={`w-full [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${
                  orientation === "portrait"
                    ? "max-w-[230px]"
                    : "max-w-[340px]"
                }`}
                dangerouslySetInnerHTML={{ __html: qrCards[orientation] }}
              />

              <p className="mt-3 mb-px text-center text-[10.5px] text-[#7a6a60]">
                {qrCopy.a6Dimensions}
              </p>
            </div>

            <div className="mb-3.5 flex flex-col gap-2">
              <a
                href={downloadPath("A6")}
                download
                aria-label={qrCopy.a6Download}
                aria-busy={downloading === "A6"}
                onClick={(event) => {
                  event.preventDefault();
                  void download("A6");
                }}
                className={`${primaryButton} w-full`}
              >
                {downloading === "A6" ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Download className="size-4" aria-hidden />
                )}
                {qrCopy.a6Download}
              </a>
              <div className="flex gap-2">
                <DownloadLink
                  format="SVG"
                  downloading={downloading === "SVG"}
                  onDownload={() => void download("SVG")}
                  className={`${secondaryButton} flex-1`}
                />
                <DownloadLink
                  format="PNG"
                  downloading={downloading === "PNG"}
                  onDownload={() => void download("PNG")}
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
                  {qrCopy.printTipLabel}
                </strong>{" "}
                {qrCopy.printTip}
              </div>
            </div>
          </>
        )}
      </div>

      {sheet === "publish" ? (
        <SheetShell
          label={publishCopy.modal.title}
          onClose={closeSheet}
          dismissible={!sheetBusy}
        >
          <PublishSheet
            categories={categories}
            items={items}
            link={displayLink}
            showPermanentWarning={!hasPublishedBefore}
            onClose={closeSheet}
            onGate={() => {
              setSheet(null);
              router.push("/dashboard/menu");
            }}
            onPublished={(result) => {
              setSheetBusy(false);
              if (result.firstPublish) {
                setSheet("success");
              } else {
                setSheet(null);
                setToast(publishCopy.republishToast);
                router.refresh();
              }
            }}
            onBusyChange={setSheetBusy}
          />
        </SheetShell>
      ) : null}

      {sheet === "success" ? (
        <SheetShell
          label={publishCopy.success.title}
          onClose={closeSheet}
        >
          <SuccessSheet
            link={displayLink}
            onCopy={() => void copyLink()}
            onQr={closeSheet}
            onPreview={() => router.push("/dashboard/preview")}
            onBack={() => router.push("/dashboard")}
          />
        </SheetShell>
      ) : null}

      {toast ? <DashboardToast message={toast} /> : null}
    </>
  );
}

function filenameFrom(response: Response): string | null {
  const disposition = response.headers.get("Content-Disposition");
  return /filename="([^"]+)"/.exec(disposition ?? "")?.[1] ?? null;
}

function DownloadLink({
  format,
  downloading,
  onDownload,
  className,
}: {
  format: SymbolFormat;
  downloading: boolean;
  onDownload: () => void;
  className: string;
}) {
  return (
    <a
      href={SYMBOL_DOWNLOAD_PATH[format]}
      download
      aria-label={qrCopy.downloadLabel(format)}
      aria-busy={downloading}
      onClick={(event) => {
        event.preventDefault();
        onDownload();
      }}
      className={className}
    >
      {downloading ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        <Download className="size-4" aria-hidden />
      )}
      {format}
    </a>
  );
}
