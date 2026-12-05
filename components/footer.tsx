import Link from "next/link";
import { DEMO_MENU_PATH } from "@/app/lib/demo";
import { contactCopy } from "@/lib/copy";
import { Wordmark } from "./wordmark";

export function Footer() {
  return (
    <footer className="border-t border-border bg-paper-dark">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 pb-12 pt-12">
          <div className="flex flex-col gap-2">
            <Wordmark link={false} className="text-coffee font-display text-2xl font-bold tracking-tight" />
            <p className="text-coffee-light text-sm leading-relaxed">
              A better menu for Ethiopian restaurants.{" "}
              <span className="font-ethiopic">
                ምናሌዎ፣ በማዕድዎ ላይ።
              </span>
            </p>
          </div>

          <div className="flex flex-col md:flex-row gap-8 text-sm text-coffee-light">
            <div className="flex flex-col gap-4">
              <h2 className="text-coffee font-medium text-xs tracking-wider uppercase">
                Product
              </h2>
              <ul className="flex flex-col gap-2 list-none p-0 m-0">
                <li>
                  <Link
                    href="/#how-it-works"
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    How it works
                  </Link>
                </li>
                <li>
                  <Link href="/#features" className="inline-flex min-h-11 items-center hover:text-accent transition-colors">
                    Features
                  </Link>
                </li>
                <li>
                  <Link
                    href={DEMO_MENU_PATH}
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    Live demo
                  </Link>
                </li>
                <li>
                  <Link href="/#pricing" className="inline-flex min-h-11 items-center hover:text-accent transition-colors">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/#faq" className="inline-flex min-h-11 items-center hover:text-accent transition-colors">
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-4">
              <h2 className="text-coffee font-medium text-xs tracking-wider uppercase">
                Account
              </h2>
              <ul className="flex flex-col gap-2 list-none p-0 m-0">
                <li>
                  <Link
                    href="/sign-in?mode=signup"
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    Create your free menu
                  </Link>
                </li>
                <li>
                  <Link href="/sign-in" className="inline-flex min-h-11 items-center hover:text-accent transition-colors">
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-4">
              <h2 className="text-coffee font-medium text-xs tracking-wider uppercase">
                Support
              </h2>
              <ul className="flex flex-col gap-2 list-none p-0 m-0">
                <li>
                  <a
                    href={contactCopy.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    WhatsApp: +251 935 969 017
                  </a>
                </li>
                <li>
                  <a
                    href={contactCopy.telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    Telegram: {contactCopy.telegramHandle}
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${contactCopy.email}`}
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    Email: {contactCopy.email}
                  </a>
                </li>
              </ul>
              <p className="text-xs leading-relaxed text-coffee-light">
                We aim to reply within one working day.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <h2 className="text-coffee font-medium text-xs tracking-wider uppercase">
                Legal
              </h2>
              <ul className="flex flex-col gap-2 list-none p-0 m-0">
                <li>
                  <Link
                    href="/privacy"
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    href="/terms"
                    className="inline-flex min-h-11 items-center hover:text-accent transition-colors"
                  >
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="border-t border-border-strong pt-8 pb-12">
          <p className="text-xs text-coffee-light text-center md:text-left">
            maed is operated by Segni Gutema, an individual based in Addis
            Ababa, Ethiopia.
          </p>
          <p className="mt-2 text-xs text-coffee-light text-center md:text-left">
            Support in Amharic and English.{" "}
            <span className="font-ethiopic">
              ድጋፍ በአማርኛ እና በእንግሊዝኛ።
            </span>
          </p>
          <p className="mt-4 text-xs text-coffee-light text-center md:text-left">
            © 2026 Segni Gutema. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
