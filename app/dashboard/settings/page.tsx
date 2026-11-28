import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VenueSettingsForm } from "@/components/venue-settings-form";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";

export const metadata: Metadata = {
  title: "Settings | maed",
};

// The venue is read for the current owner at request time.
export const instant = false;

export default async function DashboardSettingsPage() {
  const session = await requireDashboard();
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) redirect("/onboarding/step1");

  return (
    <main className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
          Settings
        </h1>
        <p className="mt-2 text-sm text-[var(--maed-muted,#6b5f56)]">
          Keep your venue details current.
        </p>
      </div>
      <VenueSettingsForm
        initialName={owned.name}
        initialSlug={owned.slug}
        slugLocked={Boolean(owned.firstPublishedAt)}
      />
    </main>
  );
}
