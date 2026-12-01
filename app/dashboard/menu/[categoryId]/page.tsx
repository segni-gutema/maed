import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { DashboardFlashToast } from "@/components/dashboard/flash-toast";
import { MenuItems } from "@/components/dashboard/menu-items";

export const metadata: Metadata = {
  title: "Category | maed",
};

export const instant = false;

export default async function DashboardCategoryPage({
  params,
}: {
  params: Promise<{ categoryId: string }>;
}) {
  const { categoryId } = await params;

  const session = await requireDashboard("/dashboard/menu");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

  const [categoryRow] = await db
    .select()
    .from(category)
    .where(and(eq(category.id, categoryId), eq(category.venueId, venue.id)))
    .limit(1);

  if (!categoryRow) redirect("/dashboard/menu");

  const itemRows = await db
    .select({
      id: item.id,
      name: item.name,
      description: item.description,
      priceSantim: item.priceSantim,
      photoUrl: item.photoUrl,
      isAvailable: item.isAvailable,
      tags: item.tags,
    })
    .from(item)
    .where(eq(item.categoryId, categoryRow.id))
    .orderBy(asc(item.sortOrder), asc(item.name));

  return (
    <main className="pb-6">
      <DashboardFlashToast />

      <Link
        href="/dashboard/menu"
        aria-label="Back to menu"
        className="-ml-2 inline-flex size-11 items-center justify-center rounded-full text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]"
      >
        <ArrowLeft className="size-5" aria-hidden />
      </Link>

      <div className="mt-1">
        <p className="mb-2 text-[10.5px] font-bold tracking-[0.12em] text-[var(--maed-muted)] uppercase">
          Category
        </p>
        <h1 className="mb-1.5 font-[family-name:var(--font-display)] text-[30px] leading-[1.12] font-semibold tracking-[-0.015em]">
          {categoryRow.name}
        </h1>
        <p className="text-[12.5px] text-[var(--maed-muted)]">
          {itemRows.length} {itemRows.length === 1 ? "item" : "items"}
        </p>
      </div>

      {categoryRow.description ? (
        <p className="mt-4 text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
          {categoryRow.description}
        </p>
      ) : null}

      <div className="mt-4">
        <MenuItems
          categoryId={categoryRow.id}
          categoryName={categoryRow.name}
          published={Boolean(venue.publishedAt)}
          items={itemRows}
        />
      </div>
    </main>
  );
}
