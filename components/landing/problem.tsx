import { LandingSection } from "./section";

const PROBLEMS = [
  {
    title: "Stale prices",
    body: "Every change means a reprint — or a scribble guests can see.",
  },
  {
    title: "Sold-out surprises",
    body: "The kitchen runs out, but the menu still says it is available.",
  },
  {
    title: "Hard-to-read menus",
    body: "Small type, the wrong script, or a laminated page that has seen better days.",
  },
];

export function Problem() {
  return (
    <LandingSection
      id="problem"
      eyebrow="The problem"
      title="Paper menus fall behind your kitchen."
    >
      <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-coffee-light sm:text-lg">
        A price changes. A dish runs out. A new special lands. By the time the
        menu is reprinted, it is wrong again. Pen corrections look like
        mistakes, and guests still cannot picture the food.
      </p>

      <div className="mt-10 grid gap-7 border-t border-[var(--maed-border-strong)] pt-7 sm:grid-cols-3 sm:gap-8">
        {PROBLEMS.map((problem) => (
          <div
            key={problem.title}
            className="border-l-2 border-accent-light pl-4"
          >
            <h3 className="font-display text-xl text-coffee">
              {problem.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-coffee-light">
              {problem.body}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-10 max-w-2xl font-display text-2xl leading-snug text-coffee sm:text-3xl">
        Your menu should be as current as your kitchen.
      </p>
    </LandingSection>
  );
}
