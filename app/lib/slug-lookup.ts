import "server-only";

import { and, eq, ne } from "drizzle-orm";
import db from "@/app/db";
import { retiredSlug, venue } from "@/app/db/schema";

export type SlugLookup = {
  venue: { id: string; publishedAt: Date | null } | null;
  retired: boolean;
};

/**
 * The one database lookup behind both slug availability and the public-menu
 * gate. An excluded venue is the owner's own current slug during an update.
 */
export async function lookupSlug(
  slug: string,
  options: { excludeVenueId?: string } = {},
): Promise<SlugLookup> {
  const slugFilter = options.excludeVenueId
    ? and(eq(venue.slug, slug), ne(venue.id, options.excludeVenueId))
    : eq(venue.slug, slug);

  const [[venueRow], [retiredRow]] = await Promise.all([
    db
      .select({ id: venue.id, publishedAt: venue.publishedAt })
      .from(venue)
      .where(slugFilter)
      .limit(1),
    db
      .select({ slug: retiredSlug.slug })
      .from(retiredSlug)
      .where(eq(retiredSlug.slug, slug))
      .limit(1),
  ]);

  return { venue: venueRow ?? null, retired: Boolean(retiredRow) };
}
