import { randomBytes } from "node:crypto";

/**
 * A valid venue slug: lowercase, numbers, single hyphens, 3–40 characters.
 * Uniqueness comes from the timestamp plus random suffix, so parallel tests
 * never collide on `venue_slug_unique`.
 */
export function uniqueSlug(prefix = "e2e"): string {
  const normalized =
    prefix
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 20) || "e2e";
  const suffix = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;

  return `${normalized}-${suffix}`.slice(0, 40);
}
