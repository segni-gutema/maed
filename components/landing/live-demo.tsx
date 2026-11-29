import { DEMO_MENU_PATH, demoMenuUrl } from "@/app/lib/demo";
import { CtaLink } from "./cta";
import { PhonePreview } from "./phone-preview";
import { QrCard } from "./qr-card";
import { LandingSection } from "./section";

export function LiveDemo() {
  return (
    <LandingSection
      id="demo"
      eyebrow="Live demo"
      title="See it the way your guests will."
      tone="paper-dark"
    >
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-center">
        <div className="min-w-0">
          <p className="max-w-xl text-pretty text-base leading-relaxed text-coffee-light sm:text-lg">
            Open the demo menu on your phone. It is the same template your
            guests will see: venue header, category chips, dish cards, prices in
            ETB, and sold-out states.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <CtaLink href={DEMO_MENU_PATH} label="Open the demo menu" />
            <CtaLink
              href="/sign-in?mode=signup"
              label="Create your free menu"
              variant="secondary"
            />
          </div>

          <p className="mt-6 text-sm text-coffee-light">
            Demo venue: Selam Kitchen, a fictional restaurant used for testing.
          </p>
        </div>

        <div className="min-w-0 rounded-[1.75rem] border border-[var(--maed-border)] bg-paper p-5 sm:p-7">
          <div className="flex items-end justify-center gap-4">
            <div className="min-w-0 flex-[1.6]">
              <PhonePreview />
            </div>
            <QrCard className="min-w-0 flex-1 rotate-2" />
          </div>
          <p className="mt-5 text-center text-sm leading-relaxed text-coffee-light">
            Scan to open the demo menu. The QR code encodes{" "}
            <code className="break-all text-xs text-coffee">
              {demoMenuUrl()}
            </code>
            .
          </p>
        </div>
      </div>
    </LandingSection>
  );
}
