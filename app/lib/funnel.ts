import "server-only";
import { cookies } from "next/headers";
import db from "@/app/db";
import {
  FUNNEL_EVENT_TYPES,
  funnelEvent,
  type FunnelEventType,
} from "@/app/db/schema/funnel";
import { parseUtmAttribution, type UtmAttribution } from "@/lib/utm";

const UTM_COOKIE_NAME = "maed_utm";

export type FunnelEventInput = {
  venueId?: string | null;
  userId?: string | null;
};

/**
 * Reads the 30-day first-party UTM cookie. Only the five campaign parameters
 * are returned; every other cookie value is discarded. Missing, malformed, or
 * non-request contexts return null instead of throwing.
 */
export async function readUtmAttribution(): Promise<UtmAttribution | null> {
  try {
    const raw = (await cookies()).get(UTM_COOKIE_NAME)?.value;
    return parseUtmAttribution(raw);
  } catch {
    return null;
  }
}

/**
 * Records one of the four approved pilot milestones. The write is best-effort:
 * a database failure is logged and never blocks the user's action. Metadata is
 * built here from UTM values only, so callers cannot accidentally persist an
 * email address or other PII.
 */
export async function logFunnelEvent(
  eventType: FunnelEventType,
  input: FunnelEventInput = {},
): Promise<boolean> {
  if (!FUNNEL_EVENT_TYPES.includes(eventType)) {
    throw new TypeError(`Unknown funnel event type: ${String(eventType)}`);
  }

  try {
    const utm = await readUtmAttribution();

    await db.insert(funnelEvent).values({
      eventType,
      venueId: input.venueId ?? null,
      userId: input.userId ?? null,
      metadata: utm ? { utm } : null,
    });

    return true;
  } catch (error) {
    console.error("[funnel] failed to write event", { eventType }, error);
    return false;
  }
}
