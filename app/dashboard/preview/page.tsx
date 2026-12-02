import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { X } from "lucide-react";
import {
  PublishedEmpty,
  PublicMenu,
} from "@/components/public-menu";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { getVenueMenu } from "@/app/lib/public-menu/menu";
import { homeCopy } from "@/lib/copy";

export const metadata: Metadata = {
  title: "Preview | maed",
  robots: { index: false, follow: false },
};

// The preview must reflect the owner's latest saved menu, published or not.
export const instant = false;

export default async function DashboardPreviewPage() {
  const session = await requireDashboard("/dashboard/preview");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

  const menu = await getVenueMenu(venue.id);
  if (!menu) redirect("/onboarding/step1");

  // The preview replaces the dashboard chrome entirely: it is a fixed overlay
  // so the public menu renders full-screen exactly as a diner would see it.
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-paper">
      <div className="sticky top-0 z-40 flex min-h-12 items-center justify-between gap-2.5 bg-[var(--maed-coffee)] px-3.5 py-1 text-[var(--maed-paper)]">
        <span className="inline-flex min-h-6 items-center rounded-full bg-[var(--maed-coffee)] px-2.5 text-[11px] font-bold tracking-[0.02em]">
          {menu.publishedAt
            ? homeCopy.livePreviewBadge
            : homeCopy.previewBadge}
        </span>
        <Link
          href="/dashboard"
          aria-label="Close preview"
          className="-mr-1.5 inline-grid size-[38px] shrink-0 place-items-center rounded-full text-[var(--maed-paper)] hover:bg-white/10"
        >
          <X className="size-5" aria-hidden />
        </Link>
      </div>

      {menu.categories.length === 0 ? (
        <PublishedEmpty menu={menu} />
      ) : (
        <PublicMenu menu={menu} preview />
      )}
    </div>
  );
}
