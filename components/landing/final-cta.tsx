import { DEMO_MENU_PATH } from "@/app/lib/demo";
import { CtaLink } from "./cta";

export function FinalCta() {
  return (
    <section className="bg-coffee text-paper">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="max-w-3xl">
          <h2 className="text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Put your menu on the table tonight.
          </h2>
          <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-paper/75 sm:text-lg">
            Create your free menu, publish it, and download your QR card. Your
            guests can scan it before the next service.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <CtaLink
              href="/sign-in?mode=signup"
              label="Create your free menu"
              sublabel="ነጻ ምናሌ ይፍጠሩ"
              variant="inverse"
            />
            <CtaLink
              href={DEMO_MENU_PATH}
              label="See a live menu"
              variant="inverse-outline"
            />
          </div>

          <p className="mt-7 text-sm text-paper/75">
            Your menu and photos stay yours. Unpublish or delete them anytime.
          </p>
          <p className="mt-2 text-xs text-paper/55">
            Free during the pilot · No card · Amharic and English support
          </p>
        </div>
      </div>
    </section>
  );
}
