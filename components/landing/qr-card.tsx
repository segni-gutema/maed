import { demoMenuDisplayUrl, demoMenuQrSvg } from "@/app/lib/demo";
import { cn } from "@/lib/utils";

/**
 * A6 QR card preview. The QR code is generated from the demo public URL, so
 * the printed example on the landing page is real, not a decorative
 * placeholder, and follows the deployment origin.
 */
export async function QrCard({ className }: { className?: string }) {
  const qrSvg = await demoMenuQrSvg();

  return (
    <div
      className={cn(
        "flex aspect-[105/148] w-full max-w-[11rem] flex-col rounded-xl border border-[var(--maed-border-strong)] bg-surface p-2 shadow-[0_16px_36px_rgba(31,26,23,0.14)] sm:p-3",
        className,
      )}
    >
      <div className="border-b border-[var(--maed-border)] pb-2">
        <p className="font-display text-xs font-semibold leading-none text-coffee sm:text-sm">
          Selam Kitchen
        </p>
        <p className="mt-1 font-ethiopic text-[8px] leading-none text-coffee-light sm:text-[9px]">
          ሰላም ኩሽና
        </p>
      </div>

      <div
        aria-hidden="true"
        className="flex flex-1 items-center justify-center py-2 [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />

      <p className="text-center text-[8px] font-semibold uppercase tracking-[0.12em] text-coffee sm:text-[9px]">
        Scan for menu
      </p>
      <p className="mt-1 break-all text-center text-[6px] leading-tight text-coffee-light sm:text-[7px]">
        {demoMenuDisplayUrl()}
      </p>
    </div>
  );
}
