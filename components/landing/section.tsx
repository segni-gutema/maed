import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SectionTone = "paper" | "paper-dark" | "accent-light";

type LandingSectionProps = {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
  tone?: SectionTone;
};

const TONE_CLASSES: Record<SectionTone, string> = {
  paper: "bg-paper",
  "paper-dark": "bg-paper-dark",
  "accent-light": "bg-accent-light",
};

/**
 * Editorial section shell. The eyebrow sits in a narrow left rail on desktop
 * and above the title on mobile, so the page reads like a printed menu rather
 * than a stack of centered marketing blocks.
 */
export function LandingSection({
  id,
  eyebrow,
  title,
  children,
  tone = "paper",
}: LandingSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "scroll-mt-20 border-t border-[var(--maed-border)]",
        TONE_CLASSES[tone],
      )}
    >
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-12">
        <p className="flex min-w-0 items-center gap-2 self-start text-sm font-medium text-accent-dark lg:sticky lg:top-24">
          <span className="h-px w-6 shrink-0 bg-accent-dark" aria-hidden="true" />
          {eyebrow}
        </p>

        <div className="min-w-0">
          <h2
            id={`${id}-title`}
            className="text-balance font-display text-3xl font-semibold leading-[1.08] tracking-tight text-coffee sm:text-4xl lg:text-5xl"
          >
            {title}
          </h2>
          {children}
        </div>
      </div>
    </section>
  );
}
