import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { HomeOverview } from "@/components/dashboard/home-overview";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { siteUrl } from "@/app/lib/public-menu/site-url";

export const metadata: Metadata = {
  title: "Dashboard | maed",
};

// The checklist reflects request-time menu counts, never cached shell data.
export const instant = false;

export default async function DashboardHomePage() {
  const session = await requireDashboard("/dashboard");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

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
      <HomeOverview
        publicUrl={`${siteUrl()}/m/${venue.slug}`}
        published={venue.publishedAt !== null}
        hasPublishedBefore={venue.firstPublishedAt !== null}
        categories={categoryStats?.total ?? 0}
        items={itemStats?.total ?? 0}
        venueName={venue.name}
        slug={venue.slug}
      />
    </main>
  );
}
