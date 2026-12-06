import Link from "next/link";
import { MobileNav } from "./mobile-nav";
import { Wordmark } from "./wordmark";

const SECTION_LINKS = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
  { label: "Demo", href: "/#demo" },
  { label: "Pricing", href: "/#pricing" },
  { label: "FAQ", href: "/#faq" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-paper/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Wordmark
          link
          className="text-coffee font-display text-2xl font-bold tracking-tight sm:text-3xl"
        />

        <nav
          className="hidden items-center gap-6 text-sm font-medium text-coffee-light md:flex"
          aria-label="Primary"
        >
          {SECTION_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center transition-colors hover:text-accent-dark"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center text-sm font-medium text-coffee transition-colors hover:text-accent-dark"
          >
            Sign in
          </Link>
          <Link
            href="/sign-in?mode=signup"
            className="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-accent-dark bg-accent-dark px-5 py-2 text-xs font-semibold whitespace-nowrap text-paper transition-colors hover:border-accent hover:bg-accent"
          >
            Create your free menu
          </Link>
        </div>

        <MobileNav links={SECTION_LINKS} />
      </div>
    </header>
  );
}
