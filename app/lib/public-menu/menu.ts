import "server-only";

import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import db from "@/app/db";
import { category, item, venue, type Venue } from "@/app/db/schema";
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
  /** Null only in the owner-facing preview of an unpublished venue. */
  publishedAt: Date | null;
  updatedAt: Date;
  categories: PublicMenuCategory[];
};

/**
 * The public read. No analytics or funnel writes happen here.
 *
 * The venue revision is read before the cached scope and passed in as an
 * argument, so it becomes part of the cache key. A seed rerun bumps
 * `venue.updated_at`, which makes the next request see the new menu without
 * needing a Server Action to invalidate the tag.
 */
export async function getPublishedMenu(slug: string): Promise<PublicMenu | null> {
  // The revision lookup uses the pooled pg client, whose idle timer calls
  // Date.now(); keep it out of prerendering. MenuContent sits in Suspense.
  await connection();

  const [venueLookup] = await db
    .select({ updatedAt: venue.updatedAt })
    .from(venue)
    .where(and(eq(venue.slug, slug), isNotNull(venue.publishedAt)))
    .limit(1);

  return readPublishedMenu(
    slug,
    venueLookup?.updatedAt.toISOString() ?? "unpublished",
  );
}

async function readPublishedMenu(
  slug: string,
  venueRevision: string,
): Promise<PublicMenu | null> {
  "use cache";

  cacheLife("hours");

  const [venueRow] = await db
    .select()
    .from(venue)
    .where(and(eq(venue.slug, slug), isNotNull(venue.publishedAt)))
    .limit(1);

  if (!venueRow?.publishedAt) return null;

  cacheTag(venueTag(venueRow.id));
  cacheTag(`${venueTag(venueRow.id)}:revision:${venueRevision}`);

  return loadMenu(venueRow);
}

/**
 * The owner preview read. It is deliberately uncached so an unpublished venue
 * can be rendered and edits are visible immediately while the owner works.
 */
export async function getVenueMenu(venueId: string): Promise<PublicMenu | null> {
  await connection();

  const [venueRow] = await db
    .select()
    .from(venue)
    .where(eq(venue.id, venueId))
    .limit(1);

  if (!venueRow) return null;
  return loadMenu(venueRow);
}

async function loadMenu(venueRow: Venue): Promise<PublicMenu> {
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
