import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { siteUrl } from "@/app/lib/public-menu/site-url";
import { QrView } from "@/components/dashboard/qr-view";
import { publicMenuUrl } from "@/lib/qr";
import {
  loadA6CardLogo,
  renderA6CardSvg,
  type QrCardOrientation,
} from "@/lib/qr-card";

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

  // Only compose cards for a live menu; a draft has nothing to scan yet. Both
  // orientations are rendered from the same source so switching is instant.
  let qrCards: Record<QrCardOrientation, string> = {
    portrait: "",
    landscape: "",
  };
  if (published) {
    const logoDataUrl = await loadA6CardLogo(venue.logoUrl);
    const [portrait, landscape] = await Promise.all(
      (["portrait", "landscape"] as const).map((orientation) =>
        renderA6CardSvg({
          url: publicUrl,
          venueName: venue.name,
          orientation,
          logoDataUrl,
        }),
      ),
    );
    qrCards = { portrait: portrait.svg, landscape: landscape.svg };
  }

  return (
    <main>
      <QrView
        publicUrl={publicUrl}
        published={published}
        hasPublishedBefore={venue.firstPublishedAt !== null}
        categories={categoryStats?.total ?? 0}
        items={itemStats?.total ?? 0}
        qrCards={qrCards}
      />
    </main>
  );
}
