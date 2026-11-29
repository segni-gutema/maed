import { LandingSection } from "./section";

const STEPS = [
  {
    title: "Create your menu",
    body: "Add categories and dishes, set prices in ETB, and write in Amharic, Tigrinya, English, or any script. Add one photo per dish if you have them.",
  },
  {
    title: "Print your QR card",
    body: "Download an A6 card with your name, logo, and QR code. Print it at any print shop and put it on tables, the wall, or takeaway bags.",
  },
  {
    title: "Guests scan and browse",
    body: "No app. The phone camera opens your live menu. Change a price or mark a dish sold out and it updates immediately.",
  },
];

export function HowItWorks() {
  return (
    <LandingSection
      id="how-it-works"
      eyebrow="How it works"
      title="From your kitchen to the table in three steps."
      tone="paper-dark"
    >
      <ol className="mt-10 flex flex-col">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="grid gap-3 border-t border-[var(--maed-border-strong)] py-6 sm:grid-cols-[3.5rem_minmax(0,1fr)] sm:gap-6"
          >
            <span
              className="font-display text-4xl leading-none text-accent-dark/70 sm:text-5xl"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <div>
              <h3 className="font-display text-2xl leading-tight text-coffee">
                {step.title}
              </h3>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-coffee-light sm:text-base">
                {step.body}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-6 text-sm font-medium text-coffee-light">
        No code. No app for guests. No printer required from us.
      </p>
    </LandingSection>
  );
}
