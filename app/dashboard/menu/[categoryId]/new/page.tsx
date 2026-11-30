import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import db from "@/app/db";
import { category } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { DashboardFlashToast } from "@/components/dashboard/flash-toast";
import { ItemEditor } from "@/components/dashboard/item-editor";

export const metadata: Metadata = {
  title: "New dish | maed",
};

export const instant = false;

export default async function NewItemPage({
  params,
}: {
  params: Promise<{ categoryId: string }>;
}) {
  const { categoryId } = await params;

  const session = await requireDashboard("/dashboard/menu");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) redirect("/onboarding/step1");

  const [categoryRow] = await db
    .select({ id: category.id })
    .from(category)
    .where(and(eq(category.id, categoryId), eq(category.venueId, venue.id)))
    .limit(1);
  if (!categoryRow) redirect("/dashboard/menu");

  return (
    <>
      <DashboardFlashToast />
      <ItemEditor
        mode="new"
        categoryId={categoryRow.id}
        published={Boolean(venue.publishedAt)}
        initial={{
          name: "",
          description: "",
          price: "",
          isAvailable: true,
          tags: [],
          photoUrl: null,
        }}
      />
    </>
  );
}
