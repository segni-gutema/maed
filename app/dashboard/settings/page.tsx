import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { hasCredentialPassword } from "@/app/lib/auth-accounts";
import { siteUrl } from "@/app/lib/public-menu/site-url";
import { SettingsView } from "@/components/dashboard/settings-view";

export const metadata: Metadata = {
  title: "Settings | maed",
};

// Venue details, account state and branding are request-time reads.
export const instant = false;

export default async function DashboardSettingsPage() {
  const session = await requireDashboard("/dashboard/settings");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

  const hasPassword = await hasCredentialPassword(session.user.id);
  const [categoryStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(category)
    .where(eq(category.venueId, venue.id));
  const [itemStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(item)
    .innerJoin(category, eq(item.categoryId, category.id))
    .where(eq(category.venueId, venue.id));

  return (
    <main>
      <SettingsView
        venue={{
          name: venue.name,
          slug: venue.slug,
          logoUrl: venue.logoUrl,
          coverUrl: venue.coverUrl,
          address: venue.address,
          phone: venue.phone,
          instagram: venue.instagram,
          published: venue.publishedAt !== null,
          slugLocked: venue.firstPublishedAt !== null,
        }}
        email={session.user.email}
        hasPassword={hasPassword}
        publicUrl={`${siteUrl()}/m/${venue.slug}`}
        categories={categoryStats?.total ?? 0}
        items={itemStats?.total ?? 0}
      />
    </main>
  );
}
