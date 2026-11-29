import Link from "next/link";
import { cn } from "@/lib/utils";

type CtaVariant = "primary" | "secondary" | "inverse" | "inverse-outline";

type CtaLinkProps = {
  href: string;
  label: string;
  sublabel?: string;
  variant?: CtaVariant;
  className?: string;
};

const BASE_CLASS =
  "inline-flex min-h-14 flex-col items-start justify-center rounded-full border-2 px-6 py-3 text-left text-sm font-semibold no-underline transition-colors";

const VARIANT_CLASSES: Record<CtaVariant, string> = {
  primary:
    "border-accent-dark bg-accent-dark text-paper hover:border-accent hover:bg-accent",
  secondary:
    "border-[var(--maed-border-strong)] bg-surface text-coffee hover:border-accent-dark hover:text-accent-dark",
  inverse:
    "border-paper bg-paper text-coffee hover:border-accent-light hover:bg-accent-light",
  "inverse-outline":
    "border-paper/40 text-paper hover:border-paper hover:bg-paper/10",
};

const SUBLABEL_CLASSES: Record<CtaVariant, string> = {
  primary: "text-paper/80",
  secondary: "text-coffee-light",
  inverse: "text-coffee-light",
  "inverse-outline": "text-paper/70",
};

/** Approved marketing CTA with its optional Amharic sublabel. */
export function CtaLink({
  href,
  label,
  sublabel,
  variant = "primary",
  className,
}: CtaLinkProps) {
  return (
    <Link
      href={href}
      className={cn(BASE_CLASS, VARIANT_CLASSES[variant], className)}
    >
      <span>{label}</span>
      {sublabel && (
        <span
          className={cn(
            "mt-0.5 font-ethiopic text-xs font-normal",
            SUBLABEL_CLASSES[variant],
          )}
        >
          {sublabel}
        </span>
      )}
    </Link>
  );
}
