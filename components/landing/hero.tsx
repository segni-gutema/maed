import { Sparkles } from "lucide-react";
import { DEMO_MENU_PATH } from "@/app/lib/demo";
import { CtaLink } from "./cta";
import { PhonePreview } from "./phone-preview";
import { QrCard } from "./qr-card";

export function Hero() {
  return (
    <section className="border-b border-[var(--maed-border)] bg-paper">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-16 lg:pb-24 lg:pt-20">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent-dark/30 bg-accent-light px-3.5 py-1.5 text-xs font-medium text-accent-dark sm:text-sm">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Free pilot · 7 December 2026 – 3 January 2027
          </p>

          <h1 className="mt-6 text-balance font-display text-[clamp(2.35rem,7.2vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.025em] text-coffee">
            Beautiful digital menus for Ethiopian restaurants
          </h1>

          <p className="mt-4 font-ethiopic text-xl leading-snug text-accent-dark sm:text-2xl">
            ምናሌዎ፣ በማዕድዎ ላይ።
          </p>

          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-coffee-light sm:text-lg">
            A live menu your guests scan in seconds. Change a price, mark a dish
            sold out, or add a special — it updates instantly. No app for
            guests. No reprinting. No commission.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <CtaLink
              href="/sign-in?mode=signup"
              label="Create your free menu"
              sublabel="ነጻ ምናሌ ይፍጠሩ"
            />
            <CtaLink
              href={DEMO_MENU_PATH}
              label="See a live menu"
              sublabel="የቀጥታ ምናሌ ይመልከቱ"
              variant="secondary"
            />
          </div>

          <p className="mt-6 text-sm text-coffee-light">
            Free during the pilot · No card · Set up in minutes
          </p>
        </div>

        <div
          role="img"
          aria-label="A phone showing the maed public menu for Selam Kitchen, next to an A6 QR card."
          className="relative mx-auto min-w-0 w-full max-w-[30rem]"
        >
          <div
            aria-hidden="true"
            className="relative flex items-end justify-center gap-3 rounded-[2rem] border border-[var(--maed-border)] bg-paper-dark p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] sm:gap-5 sm:p-8"
          >
            <div className="min-w-0 flex-[1.6]">
              <PhonePreview priority />
            </div>
            <QrCard className="min-w-0 flex-1 -rotate-2" />
          </div>
        </div>
      </div>
    </section>
  );
}
