import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { siteUrl } from "@/app/lib/public-menu/site-url";
import { QrView } from "@/components/dashboard/qr-view";
import { publicMenuUrl, renderQrSvg } from "@/lib/qr";

export const metadata: Metadata = {
  title: "QR | maed",
};

// The publish state and venue name are request-time reads, never cached shell
// data: publishing or unpublishing must flip the locked state immediately.
export const instant = false;

export default async function DashboardQrPage() {
  const session = await requireDashboard("/dashboard/qr");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

  const publicUrl = publicMenuUrl(siteUrl(), venue.slug);
  const published = venue.publishedAt !== null;

  const [categoryStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(category)
    .where(eq(category.venueId, venue.id));
  const [itemStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(item)
    .innerJoin(category, eq(item.categoryId, category.id))
    .where(eq(category.venueId, venue.id));

  // Only generate the symbol for a live menu; a draft has nothing to scan yet.
  const qrSvg = published ? (await renderQrSvg(publicUrl)).markup : "";

  return (
    <main>
      <QrView
        venueName={venue.name}
        publicUrl={publicUrl}
        published={published}
        hasPublishedBefore={venue.firstPublishedAt !== null}
        categories={categoryStats?.total ?? 0}
        items={itemStats?.total ?? 0}
        qrSvg={qrSvg}
      />
    </main>
  );
}
