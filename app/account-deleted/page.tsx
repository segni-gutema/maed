import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { deleteAccountCopy } from "@/lib/copy";

export const metadata: Metadata = {
  title: "Account deleted | maed",
  robots: { index: false, follow: false },
};

export default function AccountDeletedPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-[var(--maed-paper)] px-6 py-12 text-[var(--maed-coffee)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] p-7 text-center shadow-[0_10px_40px_rgba(31,26,23,0.08)] sm:p-9">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--maed-live-bg)] text-[var(--maed-live)]">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <h1 className="mt-4 font-[family-name:var(--font-display)] text-[27px] leading-[1.15] font-semibold">
          {deleteAccountCopy.deletedPage.title}
        </h1>
        <p className="mt-2.5 text-[13px] leading-[1.55] text-[var(--maed-coffee-light)]">
          {deleteAccountCopy.deletedPage.body}
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--maed-accent-dark)] px-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#a33218]"
        >
          {deleteAccountCopy.deletedPage.cta}
        </Link>
      </div>
      <p className="mt-6 font-[family-name:var(--font-display)] text-[18px] font-semibold">
        maed
      </p>
    </main>
  );
}
