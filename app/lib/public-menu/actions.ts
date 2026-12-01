"use server";

import { updateTag } from "next/cache";
import { venueTag, VENUE_INDEX_TAG } from "./menu";

/** Call from venue mutations after commit for read-your-own-writes. */
export async function revalidateVenue(venueId: string): Promise<void> {
  updateTag(venueTag(venueId));
  updateTag(VENUE_INDEX_TAG);
}

/**
 * Revalidate after a venue mutation without failing the saved change if the
 * tag update fails. The next request refreshes on its own.
 */
export async function revalidateVenueSafely(venueId: string): Promise<void> {
  try {
    await revalidateVenue(venueId);
  } catch (error) {
    console.error("[dashboard] failed to revalidate venue", error);
  }
}
