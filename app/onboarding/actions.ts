"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import db from "@/app/db";
import { venue } from "@/app/db/schema";
import { getOwnedVenue, requireSession } from "@/app/lib/guards";
import { readUtmAttribution, scheduleFunnelEvent } from "@/app/lib/funnel";
import { checkSlugAvailability } from "@/app/lib/slug-availability";
import { authErrorCopy, slugCopy, venueNameCopy } from "@/lib/copy";
import { normalizeSlug, normalizeVenueName, validateVenueName } from "@/lib/slug";

const venueInputSchema = z.object({
  name: z.string().max(200),
  slug: z.string().max(200),
});

export type VenueResult =
  | { ok: true; slug: string }
  | { ok: false; error: string; field?: "name" | "slug" };

export type CreateVenueResult = VenueResult;
export type UpdateVenueResult = VenueResult;

type ValidVenueInput =
  | { ok: true; name: string; slug: string }
  | { ok: false; error: string; field: "name" | "slug" };

async function validateVenueInput(
  input: unknown,
  options: { excludeVenueId?: string } = {},
): Promise<ValidVenueInput> {
  const parsed = venueInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: authErrorCopy.generic, field: "name" };
  }

  const name = normalizeVenueName(parsed.data.name);
  const nameIssue = validateVenueName(name);
  if (nameIssue) {
    return { ok: false, error: venueNameCopy[nameIssue], field: "name" };
  }

  const slug = normalizeSlug(parsed.data.slug);
  // The browser check is advisory; every check is repeated here before a write.
  const availability = await checkSlugAvailability(slug, options);
  if (availability.status !== "available") {
    return { ok: false, error: availability.message, field: "slug" };
  }

  return { ok: true, name, slug };
}

/** Step 1 is the only gate: this action creates the owner's one venue. */
export async function createVenueAction(
  input: unknown,
): Promise<CreateVenueResult> {
  const session = await requireSession("/onboarding/step1");

  const valid = await validateVenueInput(input);
  if (!valid.ok) return { ok: false, error: valid.error, field: valid.field };

  const existing = await getOwnedVenue(session.user.id);
  if (existing) return { ok: true, slug: existing.slug };

  try {
    const [created] = await db
      .insert(venue)
      .values({ ownerId: session.user.id, name: valid.name, slug: valid.slug })
      .returning({ id: venue.id });

    if (!created) return { ok: false, error: authErrorCopy.generic };

    scheduleFunnelEvent("venue_created", {
      venueId: created.id,
      userId: session.user.id,
      slug: valid.slug,
      utm: await readUtmAttribution(),
    });

    return { ok: true, slug: valid.slug };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const retry = await checkSlugAvailability(valid.slug);
      return {
        ok: false,
        error: retry.status === "retired" ? retry.message : slugCopy.taken,
        field: "slug",
      };
    }
    console.error("[onboarding] failed to create venue", error);
    return { ok: false, error: authErrorCopy.generic };
  }
}

/**
 * The venue name stays editable forever; the menu link is editable only until
 * the first publish, when printed QR codes start pointing at it.
 */
export async function updateVenueAction(
  input: unknown,
): Promise<UpdateVenueResult> {
  const session = await requireSession("/dashboard/settings");
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) return { ok: false, error: authErrorCopy.generic };

  const requested = venueInputSchema.safeParse(input);
  if (!requested.success) {
    return { ok: false, error: authErrorCopy.generic, field: "name" };
  }
  if (
    owned.firstPublishedAt &&
    normalizeSlug(requested.data.slug) !== owned.slug
  ) {
    return { ok: false, error: slugCopy.locked, field: "slug" };
  }

  const valid = await validateVenueInput(requested.data, {
    excludeVenueId: owned.id,
  });
  if (!valid.ok) return { ok: false, error: valid.error, field: valid.field };

  try {
    await db
      .update(venue)
      .set({ name: valid.name, slug: valid.slug })
      .where(and(eq(venue.id, owned.id), eq(venue.ownerId, session.user.id)));
    return { ok: true, slug: valid.slug };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const retry = await checkSlugAvailability(valid.slug, {
        excludeVenueId: owned.id,
      });
      return {
        ok: false,
        error: retry.status === "retired" ? retry.message : slugCopy.taken,
        field: "slug",
      };
    }
    console.error("[dashboard] failed to update venue", error);
    return { ok: false, error: authErrorCopy.generic };
  }
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505",
  );
}
