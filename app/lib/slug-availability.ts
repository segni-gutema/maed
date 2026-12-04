import "server-only";

import { onboardingCopy, slugCopy, deleteAccountCopy } from "@/lib/copy";
import { normalizeSlug, validateSlug, type SlugIssue } from "@/lib/slug";
import { lookupSlug } from "./slug-lookup";

export type SlugStatus =
  | "available"
  | "reserved"
  | "taken"
  | "retired"
  | "invalid";

export type SlugAvailability = {
  status: SlugStatus;
  message: string;
  slug: string;
};

function invalidResult(issue: SlugIssue, slug: string): SlugAvailability {
  return {
    status: issue === "reserved" ? "reserved" : "invalid",
    message: slugCopy[issue],
    slug,
  };
}

/**
 * Source of truth for slug availability. The browser calls this through
 * `/api/slug/check` for fast feedback; every mutation repeats the check before
 * writing, so a stale client can never claim a slug.
 */
export async function checkSlugAvailability(
  rawSlug: string,
  options: { excludeVenueId?: string } = {},
): Promise<SlugAvailability> {
  const slug = normalizeSlug(rawSlug);
  const issue = validateSlug(slug);
  if (issue) return invalidResult(issue, slug);

  const lookup = await lookupSlug(slug, options);
  if (lookup.venue) return { status: "taken", message: slugCopy.taken, slug };
  if (lookup.retired) return { status: "retired", message: deleteAccountCopy.slugRetired, slug };

  return { status: "available", message: onboardingCopy.available, slug };
}
