import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Menu | maed",
};

export default function DashboardMenuPage() {
  return (
    <main>
      <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
        Menu
      </h1>
      <p className="mt-2 text-sm text-[var(--maed-muted,#6b5f56)]">
        Menu editing arrives in the next step.
      </p>
    </main>
  );
}
