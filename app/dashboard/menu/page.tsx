import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import {
  MenuCategories,
  type MenuCategory,
} from "@/components/dashboard/menu-categories";

export const metadata: Metadata = {
  title: "Menu | maed",
};

// Category counts are request-time reads, never cached shell data.
export const instant = false;

export default async function DashboardMenuPage() {
  const session = await requireDashboard("/dashboard/menu");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

  const categoryRows = await db
    .select({
      id: category.id,
      name: category.name,
      description: category.description,
    })
    .from(category)
    .where(eq(category.venueId, venue.id))
    .orderBy(category.sortOrder, category.name);

  const itemRows = categoryRows.length
    ? await db
        .select({ categoryId: item.categoryId, isAvailable: item.isAvailable })
        .from(item)
        .where(
          inArray(
            item.categoryId,
            categoryRows.map((row) => row.id),
          ),
        )
    : [];

  const counts = new Map<string, { total: number; soldOut: number }>();
  for (const row of itemRows) {
    const current = counts.get(row.categoryId) ?? { total: 0, soldOut: 0 };
    current.total += 1;
    if (!row.isAvailable) current.soldOut += 1;
    counts.set(row.categoryId, current);
  }

  const categories: MenuCategory[] = categoryRows.map((row) => {
    const count = counts.get(row.id) ?? { total: 0, soldOut: 0 };
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      itemCount: count.total,
      soldOutCount: count.soldOut,
    };
  });

  return (
    <main>
      <MenuCategories
        categories={categories}
        venue={{ slug: venue.slug, published: venue.publishedAt !== null }}
      />
    </main>
  );
}
