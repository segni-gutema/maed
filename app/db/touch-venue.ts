import { eq } from "drizzle-orm";
import type { DbTransaction } from "./index";
import { venue } from "./schema/venue";

/**
 * Bumps the venue's public "updated" timestamp. Every venue, category, item,
 * tag, or photo mutation must call this inside the same transaction as the
 * write so the public menu never shows a stale timestamp.
 */
export async function touchVenue(
  venueId: string,
  tx: DbTransaction,
): Promise<void> {
  const result = await tx
    .update(venue)
    .set({ updatedAt: new Date() })
    .where(eq(venue.id, venueId));

  if (result.rowCount === 0) {
    throw new Error(`touchVenue: venue not found (id: ${venueId})`);
  }
}
