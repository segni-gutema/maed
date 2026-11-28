import "server-only";
import { cookies } from "next/headers";
import db from "@/app/db";
import {
  FUNNEL_EVENT_TYPES,
  funnelEvent,
  type FunnelEventType,
} from "@/app/db/schema/funnel";

const UTM_COOKIE_NAME = "maed_utm";
const UTM_PARAMS = ["source", "medium", "campaign", "content", "term"] as const;
const MAX_UTM_VALUE_LENGTH = 200;

export type UtmAttribution = Partial<
  Record<(typeof UTM_PARAMS)[number], string>
>;

export type FunnelEventInput = {
  venueId?: string | null;
  userId?: string | null;
};

function parseCookieValue(raw: string): Record<string, unknown> | null {
  const candidates = [raw];

  try {
    const decoded = decodeURIComponent(raw);
    if (decoded !== raw) {
      candidates.push(decoded);
    }
  } catch {
    // Keep the raw value; it may not be URI-encoded.
  }

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try the next representation.
    }
  }

  // Tolerate a cookie stored as a query-string style value.
  const params = new URLSearchParams(raw);
  const keys = [...params.keys()];
  return keys.length > 0 ? Object.fromEntries(params) : null;
}

/**
 * Normalizes the UTM cookie value into the five approved campaign fields.
 * Accepts a JSON object (`source` or `utm_source` keys) or a query-string
 * style value. Returns null when nothing usable is present.
 */
export function parseUtmAttribution(
  raw: string | null | undefined,
): UtmAttribution | null {
  if (!raw) {
    return null;
  }

  const parsed = parseCookieValue(raw);
  if (!parsed) {
    return null;
  }

  const utm: UtmAttribution = {};
  for (const key of UTM_PARAMS) {
    const value = parsed[key] ?? parsed[`utm_${key}`];
    if (typeof value === "string" && value.trim().length > 0) {
      utm[key] = value.trim().slice(0, MAX_UTM_VALUE_LENGTH);
    }
  }

  return Object.keys(utm).length > 0 ? utm : null;
}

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
