import type { ReactNode } from "react";
import Link from "next/link";
import { DashboardTabs } from "@/components/dashboard-tabs";
import { FeedbackTrigger } from "@/components/dashboard/feedback-sheet";
import { signOutAction } from "./actions";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";

// The session and venue checks are request-time reads, not cached shell data.
export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await requireDashboard();
  const venue = await getOwnedVenue(session.user.id);

  return (
    <div className="flex min-h-svh flex-col bg-[var(--maed-paper-dark)] pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-6">
      <header className="sticky top-0 z-20 border-b border-[var(--maed-border)] bg-[var(--maed-paper)]">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-5 py-2">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-1"
          >
            <span className="font-[family-name:var(--font-display)] text-[23px] leading-none font-bold tracking-[-0.02em]">
              maed
            </span>
            <span className="font-[family-name:var(--font-ethiopic)] text-[13px] leading-none font-medium text-[var(--maed-accent-dark)]">
              ማዕድ
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            <FeedbackTrigger
              variant="icon"
              venueName={venue?.name}
              slug={venue?.slug}
            />
            <form action={signOutAction}>
              <button
                type="submit"
                className="min-h-11 rounded-full border border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3 text-[12.5px] font-semibold text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-3xl flex-1 bg-[var(--maed-paper)] px-5 pt-2.5 pb-8 md:my-6 md:rounded-2xl md:border md:border-[var(--maed-border)] md:px-8 md:pt-6">
        {children}
      </div>
      <DashboardTabs qrLocked={!venue?.publishedAt} />
      <span className="sr-only">Signed in as {session.user.name}</span>
    </div>
  );
}
