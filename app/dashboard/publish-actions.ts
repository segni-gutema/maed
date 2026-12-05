"use server";

import { and, eq, isNull, isNotNull, sql } from "drizzle-orm";
import db, { touchVenue } from "@/app/db";
import { category, item, venue } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { readUtmAttribution, scheduleFunnelEvent } from "@/app/lib/funnel";
import { revalidateVenueSafely } from "@/app/lib/public-menu/actions";
import { publishCopy } from "@/lib/copy";

export type PublishResult =
  | { ok: true; firstPublish: boolean }
  | { ok: false; error: string };

export type UnpublishResult = { ok: true } | { ok: false; error: string };

/**
 * Publishes the owner's menu. Publishing is gated on at least one item. The
 * first publish sets both timestamps in one transaction and schedules exactly
 * one `first_publish` funnel event; a republish only refreshes `published_at`.
 */
export async function publishVenueAction(): Promise<PublishResult> {
  const session = await requireDashboard("/dashboard");
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) return { ok: false, error: publishCopy.modal.error };

  const [counts] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(item)
    .innerJoin(category, eq(item.categoryId, category.id))
    .where(eq(category.venueId, owned.id));

  if (!counts || counts.total < 1) {
    return { ok: false, error: publishCopy.gate };
  }

  const now = new Date();
  let firstPublish = false;
  const firstPublishCounts = { categories: 0, items: 0 };

  try {
    await db.transaction(async (tx) => {
      // Claim the first publish atomically. A concurrent or retried publish
      // blocks on the row lock, then finds `first_published_at` set and falls
      // through to a plain republish, so the funnel event stays one-per-venue.
      const [claimed] = await tx
        .update(venue)
        .set({ publishedAt: now, firstPublishedAt: now })
        .where(and(eq(venue.id, owned.id), isNull(venue.firstPublishedAt)))
        .returning({ id: venue.id });

      firstPublish = Boolean(claimed);

      if (firstPublish) {
        const [categoryCount] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(category)
          .where(eq(category.venueId, owned.id));
        const [itemCount] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(item)
          .innerJoin(category, eq(item.categoryId, category.id))
          .where(eq(category.venueId, owned.id));

        firstPublishCounts.categories = categoryCount?.total ?? 0;
        firstPublishCounts.items = itemCount?.total ?? 0;
      }

      if (!claimed) {
        await tx
          .update(venue)
          .set({ publishedAt: now })
          .where(eq(venue.id, owned.id));
      }

      await touchVenue(owned.id, tx);
    });
  } catch (error) {
    console.error("[dashboard] failed to publish venue", error);
    return { ok: false, error: publishCopy.modal.error };
  }

  if (firstPublish) {
    scheduleFunnelEvent("first_publish", {
      venueId: owned.id,
      userId: session.user.id,
      slug: owned.slug,
      categoryCount: firstPublishCounts.categories,
      itemCount: firstPublishCounts.items,
      utm: await readUtmAttribution(),
    });
  }

  await revalidateVenueSafely(owned.id);

  return { ok: true, firstPublish };
}

/**
 * Takes the owner's menu out of public view while keeping its permanent slug
 * and first-publish history. Unlike first publish, this is not a funnel event.
 */
export async function unpublishVenueAction(): Promise<UnpublishResult> {
  const session = await requireDashboard("/dashboard/settings");
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) return { ok: false, error: publishCopy.unpublish.error };

  let unpublished = false;

  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(venue)
        .set({ publishedAt: null })
        .where(and(eq(venue.id, owned.id), isNotNull(venue.publishedAt)))
        .returning({ id: venue.id });

      if (!updated) return;

      await touchVenue(owned.id, tx);
      unpublished = true;
    });
  } catch (error) {
    console.error("[dashboard] failed to unpublish venue", error);
    return { ok: false, error: publishCopy.unpublish.error };
  }

  if (!unpublished) return { ok: false, error: publishCopy.unpublish.error };

  await revalidateVenueSafely(owned.id);

  return { ok: true };
}
