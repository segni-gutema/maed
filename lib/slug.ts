import { isReservedSlug } from "./reserved-slugs";

export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 40;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const VENUE_NAME_MIN_LENGTH = 2;
export const VENUE_NAME_MAX_LENGTH = 60;

export type SlugIssue =
  | "required"
  | "min"
  | "max"
  | "format"
  | "hyphen"
  | "reserved";

export type VenueNameIssue = "required" | "min" | "max";

/** Trim and lower-case a typed slug. The server repeats this on every write. */
export function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

/** Trim and collapse internal whitespace in a typed venue name. */
export function normalizeVenueName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Suggest a slug from a venue name. Non-Latin input produces no suggestion so
 * the owner can type a Latin link name themselves.
 */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");
}

/** Pure format/format-adjacent checks. Uniqueness and retirement are server-side. */
export function validateSlug(value: string): SlugIssue | null {
  const slug = normalizeSlug(value);

  if (!slug) return "required";
  if (slug.length < SLUG_MIN_LENGTH) return "min";
  if (slug.length > SLUG_MAX_LENGTH) return "max";
  if (slug.startsWith("-") || slug.endsWith("-")) return "hyphen";
  if (!SLUG_PATTERN.test(slug)) return "format";
  if (isReservedSlug(slug)) return "reserved";
  return null;
}

export function validateVenueName(value: string): VenueNameIssue | null {
  const name = normalizeVenueName(value);

  if (!name) return "required";
  if (name.length < VENUE_NAME_MIN_LENGTH) return "min";
  if (name.length > VENUE_NAME_MAX_LENGTH) return "max";
  return null;
}
