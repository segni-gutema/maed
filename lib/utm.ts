const UTM_PARAMS = ["source", "medium", "campaign", "content", "term"] as const;
const MAX_UTM_VALUE_LENGTH = 200;

/**
 * Name of the first-party cookie that stores UTM campaign attribution for 30
 * days. Shared by the UTM capture writer and the server-side funnel reader.
 */
export const UTM_COOKIE_NAME = "maed_utm";

export type UtmAttribution = Partial<
  Record<(typeof UTM_PARAMS)[number], string>
>;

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
 * Reads the five approved UTM parameters from a URL search string
 * (e.g. `?utm_source=...&utm_medium=...`). Returns null when none are present.
 */
export function readUtmFromLocation(search: string): UtmAttribution | null {
  const params = new URLSearchParams(search);
  const utm: UtmAttribution = {};
  let has = false;

  for (const key of UTM_PARAMS) {
    const value = params.get(`utm_${key}`);
    if (value) {
      utm[key] = value.trim().slice(0, MAX_UTM_VALUE_LENGTH);
      has = true;
    }
  }

  return has ? utm : null;
}
