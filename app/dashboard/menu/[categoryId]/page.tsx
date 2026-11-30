import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, UtensilsCrossed } from "lucide-react";
import db from "@/app/db";
import { category, item } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { formatPrice, tagLabel } from "@/app/lib/public-menu/format";
import type { ItemTagValue } from "@/app/db/schema/menu";
import { emptyCopy } from "@/lib/copy";

export const metadata: Metadata = {
  title: "Category | maed",
};

export const instant = false;

function itemMeta(isAvailable: boolean, tags: ItemTagValue[]): string {
  const availability = isAvailable ? "Available" : "Sold out";
  const labels = tags.slice(0, 2).map((tag) => tagLabel(tag));
  return labels.length ? `${availability} · ${labels.join(", ")}` : availability;
}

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
    .select()
    .from(item)
    .where(eq(item.categoryId, categoryRow.id))
    .orderBy(asc(item.sortOrder), asc(item.name));

  return (
    <main className="pb-6">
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
        {itemRows.length > 0 ? (
          <div className="rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5">
            {itemRows.map((row) => (
              <div
                key={row.id}
                className={`flex items-center gap-2.5 border-b border-[var(--maed-border)] py-3 last:border-b-0 ${
                  row.isAvailable ? "" : "opacity-70"
                }`}
              >
                <span
                  className="grid size-[54px] shrink-0 place-items-center rounded-xl bg-[var(--maed-paper-dark)] font-[family-name:var(--font-display)] text-[21px] font-bold text-[var(--maed-sold-out)]"
                  aria-hidden
                >
                  {row.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span
                    className={`truncate text-sm font-semibold ${
                      row.isAvailable
                        ? ""
                        : "line-through decoration-1 decoration-[var(--maed-sold-out)]"
                    }`}
                  >
                    {row.name}
                  </span>
                  <span className="text-[11.5px] leading-[1.3] text-[var(--maed-muted)]">
                    {itemMeta(row.isAvailable, row.tags)}
                  </span>
                </span>
                <span className="shrink-0 rounded-lg border border-dashed border-[var(--maed-border-strong)] bg-[var(--maed-paper)] px-2.5 py-2 text-[12.5px] font-bold whitespace-nowrap">
                  {formatPrice(row.priceSantim)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
            <div className="mb-1 grid size-[58px] place-items-center rounded-full bg-[var(--maed-paper-dark)] text-[var(--maed-accent-dark)]">
              <UtensilsCrossed className="size-[27px]" aria-hidden />
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-[22px] font-semibold">
              {emptyCopy.noItems(categoryRow.name).title}
            </h2>
            <p className="max-w-[260px] text-[13px] leading-[1.45] text-[var(--maed-muted)]">
              {emptyCopy.noItems(categoryRow.name).body}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
