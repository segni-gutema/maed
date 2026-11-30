import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { DashboardFlashToast } from "@/components/dashboard/flash-toast";
import { ItemEditor } from "@/components/dashboard/item-editor";
import { formatPriceInput } from "@/lib/item";

export const metadata: Metadata = {
  title: "Edit dish | maed",
};

export const instant = false;

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ categoryId: string; itemId: string }>;
}) {
  const { categoryId, itemId } = await params;

  const session = await requireDashboard("/dashboard/menu");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

  const [row] = await db
    .select({
      id: item.id,
      categoryId: item.categoryId,
      name: item.name,
      description: item.description,
      priceSantim: item.priceSantim,
      photoUrl: item.photoUrl,
      isAvailable: item.isAvailable,
      tags: item.tags,
    })
    .from(item)
    .innerJoin(category, eq(item.categoryId, category.id))
    .where(
      and(
        eq(item.id, itemId),
        eq(item.categoryId, categoryId),
        eq(category.venueId, venue.id),
      ),
    )
    .limit(1);

  if (!row) redirect(`/dashboard/menu/${categoryId}`);

  return (
    <>
      <DashboardFlashToast />
      <ItemEditor
        mode="edit"
        categoryId={row.categoryId}
        published={Boolean(venue.publishedAt)}
        initial={{
          id: row.id,
          name: row.name,
          description: row.description ?? "",
          price: formatPriceInput(row.priceSantim),
          isAvailable: row.isAvailable,
          tags: row.tags,
          photoUrl: row.photoUrl,
        }}
      />
    </>
  );
}
