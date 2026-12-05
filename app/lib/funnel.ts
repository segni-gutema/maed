import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import db from "@/app/db";
import {
  FUNNEL_EVENT_TYPES,
  funnelEvent,
  type FunnelEventType,
} from "@/app/db/schema/funnel";
import {
  buildFunnelMetadata,
  type FunnelMetadataInput,
} from "@/lib/funnel-metadata";
import {
  parseUtmAttribution,
  type UtmAttribution,
  UTM_COOKIE_NAME,
} from "@/lib/utm";

export type FunnelEventInput = FunnelMetadataInput & {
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
 * built from approved fields only, so callers cannot persist an email address.
 */
export async function logFunnelEvent(
  eventType: FunnelEventType,
  input: FunnelEventInput = {},
): Promise<boolean> {
  if (!FUNNEL_EVENT_TYPES.includes(eventType)) {
    throw new TypeError(`Unknown funnel event type: ${String(eventType)}`);
  }

  try {
    const utm = input.utm === undefined ? await readUtmAttribution() : input.utm;

    await db.insert(funnelEvent).values({
      eventType,
      venueId: input.venueId ?? null,
      userId: input.userId ?? null,
      metadata: buildFunnelMetadata(eventType, {
        method: input.method,
        slug: input.slug,
        format: input.format,
        categoryCount: input.categoryCount,
        itemCount: input.itemCount,
        utm,
      }),
    });

    return true;
  } catch (error) {
    console.error("[funnel] failed to write event", { eventType }, error);
    return false;
  }
}

/**
 * Pilot events are written after the response, never inside the request that
 * creates a user or a venue. If `after` is unavailable outside a request, the
 * best-effort write still runs without blocking the caller.
 */
export function scheduleFunnelEvent(
  eventType: FunnelEventType,
  input: FunnelEventInput = {},
): void {
  try {
    after(() => {
      void logFunnelEvent(eventType, input);
    });
  } catch (error) {
    console.error("[funnel] could not schedule event", { eventType }, error);
    void logFunnelEvent(eventType, input);
  }
}
