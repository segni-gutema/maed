import { Check } from "lucide-react";
import { CtaLink } from "./cta";
import { LandingSection } from "./section";

const INCLUDED = [
  "Your full menu — categories, dishes, prices, tags, and photos",
  "Live edits and sold-out toggles",
  "A6, SVG, and PNG QR downloads",
  "Amharic and English support on WhatsApp",
];

export function Pricing() {
  return (
    <LandingSection
      id="pricing"
      eyebrow="Pricing"
      title="Free during the pilot."
      tone="accent-light"
    >
      <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-coffee-light sm:text-lg">
        maed is free for every pilot restaurant from 7 December 2026 to
        3 January 2027. Build your menu, publish it, and print your QR cards
        without paying anything.
      </p>

      <div className="mt-9 grid grid-cols-[minmax(0,1fr)] gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <ul className="flex min-w-0 flex-col">
          {INCLUDED.map((item) => (
            <li
              key={item}
              className="flex gap-3 border-t border-accent-dark/15 py-3 text-sm leading-relaxed text-coffee"
            >
              <Check
                className="mt-0.5 size-4 shrink-0 text-accent-dark"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="border-l-2 border-accent-dark pl-5">
          <p className="text-sm leading-relaxed text-coffee-light">
            After the pilot, we will tell you what comes next before the pilot
            ends. If we introduce a paid plan, you will get at least 14 days’
            notice and choose whether to continue. You will never be charged
            without agreeing first.
          </p>

          <CtaLink
            href="/sign-in?mode=signup"
            label="Create your free menu"
            className="mt-6"
          />
          <p className="mt-3 text-xs text-coffee-light">
            No card. No setup fee. No commission.
          </p>
        </div>
      </div>
    </LandingSection>
  );
}
