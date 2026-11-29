import { LandingSection } from "./section";

const FEATURES = [
  {
    title: "Live in seconds",
    body: "Change a price or mark a dish sold out. The public menu updates right away — no reprint, no waiting.",
  },
  {
    title: "Every script, rendered properly",
    body: "Amharic, Tigrinya, English, and more, with a font stack built for Ethiopic text.",
  },
  {
    title: "No app for guests",
    body: "The camera opens the menu in the browser. No download, no sign-up, no friction.",
  },
  {
    title: "Beautiful with or without photos",
    body: "A clean, type-led layout when you do not have photography. One photo per dish when you do.",
  },
  {
    title: "Fast on a real phone",
    body: "Mobile-first and built for 4G. Readable at arm’s length, with no horizontal scrolling.",
  },
  {
    title: "QR cards ready to print",
    body: "Download A6, SVG, or PNG. Strong error correction and a quiet zone help the code scan reliably.",
  },
  {
    title: "Tags that fit Ethiopian menus",
    body: "Vegetarian, vegan, fasting, spicy, and gluten-free — visible at a glance.",
  },
  {
    title: "Support in your language",
    body: "WhatsApp us in Amharic or English. A real person replies.",
  },
];

export function Features() {
  return (
    <LandingSection
      id="features"
      eyebrow="Features"
      title="Everything a menu needs. Nothing it doesn’t."
    >
      <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {FEATURES.map((feature) => (
          <div
            key={feature.title}
            className="border-t border-[var(--maed-border)] pt-4"
          >
            <div className="flex gap-3">
              <span
                className="mt-2 size-1.5 shrink-0 rounded-full bg-accent-dark"
                aria-hidden="true"
              />
              <div>
                <h3 className="font-display text-xl leading-snug text-coffee">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-coffee-light">
                  {feature.body}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </LandingSection>
  );
}
