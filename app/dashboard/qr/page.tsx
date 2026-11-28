import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "QR | maed",
};

export default function DashboardQrPage() {
  return (
    <main>
      <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
        QR code
      </h1>
      <p className="mt-2 text-sm text-[var(--maed-muted,#6b5f56)]">
        Publish your menu first to get a QR code.
      </p>
    </main>
  );
}
