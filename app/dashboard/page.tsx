import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | maed",
};

export default function DashboardHomePage() {
  return (
    <main className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
          Your menu is taking shape
        </h1>
        <p className="mt-1 text-sm text-[var(--maed-muted,#6b5f56)]">
          Draft · only you can see this
        </p>
      </div>

      <section aria-labelledby="checklist-title" className="rounded-2xl border border-[var(--maed-line,#d8cdc0)] bg-white p-5">
        <h2 id="checklist-title" className="text-sm font-semibold uppercase tracking-wide text-[var(--maed-muted,#6b5f56)]">
          Finish when you are ready
        </h2>
        <ul className="mt-3 space-y-3 text-sm">
          <li className="flex items-center justify-between gap-4">
            <span>Add photos and contact details</span>
            <span className="rounded-full bg-[var(--maed-soft,#f5eee6)] px-2 py-1 text-xs">Optional</span>
          </li>
          <li className="flex items-center justify-between gap-4">
            <span>Add your first dish</span>
            <span className="rounded-full bg-[var(--maed-soft,#f5eee6)] px-2 py-1 text-xs">Optional</span>
          </li>
        </ul>
      </section>
    </main>
  );
}
