import Link from "next/link";
import { Wordmark } from "./wordmark";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <Wordmark link className="text-coffee font-display text-2xl font-bold tracking-tight sm:text-3xl" />
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-coffee-light">
          <Link href="/#how-it-works" className="hover:text-accent transition-colors">
            How it works
          </Link>
          <Link href="/#features" className="hover:text-accent transition-colors">
            Features
          </Link>
          <Link href="/m/demo" className="hover:text-accent transition-colors">
            Demo
          </Link>
          <Link href="/#pricing" className="hover:text-accent transition-colors">
            Pricing
          </Link>
          <Link href="/#faq" className="hover:text-accent transition-colors">
            FAQ
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/sign-in"
            className="text-sm font-medium text-coffee hover:text-accent transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/sign-in?mode=signup"
            className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-accent-dark bg-accent-dark px-5 py-2 text-xs font-semibold text-paper whitespace-nowrap transition-colors hover:bg-accent hover:border-accent"
          >
            Create your free menu
          </Link>
        </div>
      </div>
    </header>
  );
}
