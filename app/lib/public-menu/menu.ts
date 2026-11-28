import "server-only";

import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import db from "@/app/db";
import { category, item, venue } from "@/app/db/schema";
import type { ItemTagValue } from "@/app/db/schema/menu";
import { visibleCategories } from "./format";

export const VENUE_INDEX_TAG = "venue-index";

export function venueTag(venueId: string): string {
  return `venue:${venueId}`;
}

export type PublicMenuItem = {
  id: string;
  name: string;
  description: string | null;
  priceSantim: number;
  photoUrl: string | null;
  isAvailable: boolean;
  tags: ItemTagValue[];
};

export type PublicMenuCategory = {
  id: string;
  name: string;
  description: string | null;
  items: PublicMenuItem[];
};

export type PublicMenu = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  coverUrl: string | null;
  address: string | null;
  phone: string | null;
  instagram: string | null;
  publishedAt: Date;
  updatedAt: Date;
  categories: PublicMenuCategory[];
};

/**
 * The cached public read. No analytics or funnel writes happen here.
 * Tagging happens after the venue lookup so every published menu entry is
 * invalidated by its own venue id.
 */
export async function getPublishedMenu(slug: string): Promise<PublicMenu | null> {
  "use cache";

  cacheLife("hours");

  const [venueRow] = await db
    .select()
    .from(venue)
    .where(and(eq(venue.slug, slug), isNotNull(venue.publishedAt)))
    .limit(1);

  if (!venueRow?.publishedAt) return null;

  cacheTag(venueTag(venueRow.id));

  const categoryRows = await db
    .select()
    .from(category)
    .where(eq(category.venueId, venueRow.id))
    .orderBy(asc(category.sortOrder), asc(category.name));

  const itemRows = categoryRows.length
    ? await db
        .select()
        .from(item)
        .where(
          inArray(
            item.categoryId,
            categoryRows.map((row) => row.id),
          ),
        )
        .orderBy(asc(item.sortOrder), asc(item.name))
    : [];

  const categories = categoryRows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    items: itemRows
      .filter((entry) => entry.categoryId === row.id)
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        description: entry.description,
        priceSantim: entry.priceSantim,
        photoUrl: entry.photoUrl,
        isAvailable: entry.isAvailable,
        tags: entry.tags,
      })),
  }));

  return {
    id: venueRow.id,
    name: venueRow.name,
    slug: venueRow.slug,
    logoUrl: venueRow.logoUrl,
    coverUrl: venueRow.coverUrl,
    address: venueRow.address,
    phone: venueRow.phone,
    instagram: venueRow.instagram,
    publishedAt: venueRow.publishedAt,
    updatedAt: venueRow.updatedAt,
    categories: visibleCategories(categories),
  };
}

/** Slugs that appear in the sitemap; also tagged for invalidation. */
export async function getPublishedSlugs(): Promise<
  { slug: string; updatedAt: Date }[]
> {
  "use cache";

  cacheLife("hours");
  cacheTag(VENUE_INDEX_TAG);

  return db
    .select({ slug: venue.slug, updatedAt: venue.updatedAt })
    .from(venue)
    .where(isNotNull(venue.publishedAt))
    .orderBy(asc(venue.slug));
}
