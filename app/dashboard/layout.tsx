import type { ReactNode } from "react";
import { DashboardTabs } from "@/components/dashboard-tabs";
import { signOutAction } from "./actions";
import { requireDashboard } from "@/app/lib/guards";

// The session and venue checks are request-time reads, not cached shell data.
export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await requireDashboard();

  return (
    <div className="flex min-h-svh flex-col pb-14 md:pb-0">
      <header className="border-b border-[var(--maed-line,#d8cdc0)] bg-white">
        <div className="container-narrow flex items-center justify-between px-4 py-3">
          <span className="font-[family-name:var(--font-display)] text-lg font-semibold">
            maed · dashboard
          </span>
          <form action={signOutAction}>
            <button
              type="submit"
              className="rounded-lg border border-[var(--maed-line,#d8cdc0)] px-3 py-2 text-sm"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>
      <div className="container-narrow flex-1 px-4 py-8">{children}</div>
      <DashboardTabs />
      <span className="sr-only">Signed in as {session.user.name}</span>
    </div>
  );
}
