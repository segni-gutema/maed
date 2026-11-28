"use server";

import { updateTag } from "next/cache";
import { venueTag, VENUE_INDEX_TAG } from "./menu";

/** Call from venue mutations after commit for read-your-own-writes. */
export async function revalidateVenue(venueId: string): Promise<void> {
  updateTag(venueTag(venueId));
  updateTag(VENUE_INDEX_TAG);
}
