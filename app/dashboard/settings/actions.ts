"use server";

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { APIError } from "better-auth/api";
import db, { touchVenue } from "@/app/db";
import { venue } from "@/app/db/schema";
import { auth } from "@/app/lib/auth";
import { deletePublicBlobs } from "@/app/lib/blob";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { revalidateVenueSafely } from "@/app/lib/public-menu/actions";
import { checkSlugAvailability } from "@/app/lib/slug-availability";
import {
  authErrorCopy,
  settingsCopy,
  slugCopy,
  venueNameCopy,
} from "@/lib/copy";
import {
  normalizeInstagram,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/settings";
import {
  normalizeSlug,
  normalizeVenueName,
  SLUG_MAX_LENGTH,
  VENUE_NAME_MAX_LENGTH,
  validateVenueName,
} from "@/lib/slug";

const venueSettingsSchema = z.object({
  name: z.string().max(VENUE_NAME_MAX_LENGTH),
  slug: z.string().max(SLUG_MAX_LENGTH),
  logoUrl: z.string().url().nullish(),
  coverUrl: z.string().url().nullish(),
  address: z.string().max(120).nullish(),
  phone: z.string().max(30).nullish(),
  instagram: z.string().max(40).nullish(),
});

export type VenueSettingsField = "name" | "slug" | "form";

export type UpdateVenueSettingsResult =
  | { ok: true }
  | { ok: false; error: string; field?: VenueSettingsField };

function isVenueBlob(url: string, venueId: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    return parsed.pathname.includes(`/venues/${venueId}/`);
  } catch {
    return false;
  }
}

function optionalText(value: string | null | undefined): string | null {
  const trimmed = String(value ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505",
  );
}

/**
 * One explicit Save for the venue editor. Name, slug and branding are written
 * together so `venue.updated_at` and the public cache move once. The slug may
 * only change before the first publish; the disabled field is not the guard.
 */
export async function updateVenueSettingsAction(
  input: unknown,
): Promise<UpdateVenueSettingsResult> {
  const session = await requireDashboard("/dashboard/settings");
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) return { ok: false, error: authErrorCopy.generic };

  const parsed = venueSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: settingsCopy.venueSheet.saveError, field: "form" };
  }

  const name = normalizeVenueName(parsed.data.name);
  const nameIssue = validateVenueName(name);
  if (nameIssue) {
    return { ok: false, error: venueNameCopy[nameIssue], field: "name" };
  }

  const slug = normalizeSlug(parsed.data.slug);
  if (owned.firstPublishedAt && slug !== owned.slug) {
    return { ok: false, error: slugCopy.lockedError, field: "slug" };
  }

  if (slug !== owned.slug) {
    const availability = await checkSlugAvailability(slug, {
      excludeVenueId: owned.id,
    });
    if (availability.status !== "available") {
      return { ok: false, error: availability.message, field: "slug" };
    }
  }

  const logoUrl = parsed.data.logoUrl?.trim() || null;
  const coverUrl = parsed.data.coverUrl?.trim() || null;

  // The client may only reuse the saved value or point at a blob this venue
  // uploaded, so a crafted save cannot delete another venue's image.
  const acceptsImage = (next: string | null, current: string | null) =>
    next === null || next === current || isVenueBlob(next, owned.id);
  if (!acceptsImage(logoUrl, owned.logoUrl) || !acceptsImage(coverUrl, owned.coverUrl)) {
    return { ok: false, error: settingsCopy.venueSheet.saveError, field: "form" };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(venue)
        .set({
          name,
          slug,
          logoUrl,
          coverUrl,
          address: optionalText(parsed.data.address),
          phone: optionalText(parsed.data.phone),
          instagram: normalizeInstagram(parsed.data.instagram),
        })
        .where(and(eq(venue.id, owned.id), eq(venue.ownerId, session.user.id)));

      await touchVenue(owned.id, tx);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: slugCopy.taken, field: "slug" };
    }
    console.error("[settings] failed to update venue", error);
    return { ok: false, error: settingsCopy.venueSheet.saveError, field: "form" };
  }

  const replaced = [
    owned.logoUrl &&
    owned.logoUrl !== logoUrl &&
    isVenueBlob(owned.logoUrl, owned.id)
      ? owned.logoUrl
      : null,
    owned.coverUrl &&
    owned.coverUrl !== coverUrl &&
    isVenueBlob(owned.coverUrl, owned.id)
      ? owned.coverUrl
      : null,
  ].filter((url): url is string => Boolean(url));
  if (replaced.length > 0) {
    try {
      await deletePublicBlobs(replaced);
    } catch (error) {
      // The database write is committed; an orphaned blob is acceptable.
      console.error("[settings] failed to clean up venue images", error);
    }
  }

  await revalidateVenueSafely(owned.id);
  return { ok: true };
}

const changePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string(),
});

const setPasswordSchema = z.object({
  newPassword: z.string(),
});

export type PasswordResult = { ok: true } | { ok: false; error: string };

function passwordError(error: unknown): PasswordResult {
  if (error instanceof APIError) {
    const code =
      typeof error.body?.code === "string" ? error.body.code : null;
    if (code === "INVALID_PASSWORD") {
      return { ok: false, error: settingsCopy.password.wrongCurrent };
    }
    if (code === "PASSWORD_TOO_SHORT") {
      return { ok: false, error: settingsCopy.password.tooShort };
    }
    if (code === "PASSWORD_TOO_LONG") {
      return { ok: false, error: settingsCopy.password.tooLong };
    }
    if (code === "PASSWORD_ALREADY_SET") {
      return { ok: false, error: settingsCopy.password.error };
    }
  }
  console.error("[settings] password change failed", error);
  return { ok: false, error: settingsCopy.password.error };
}

function invalidNewPassword(password: string): PasswordResult | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, error: settingsCopy.password.tooShort };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { ok: false, error: settingsCopy.password.tooLong };
  }
  return null;
}

/** Change an existing credential password using Better Auth's endpoint. */
export async function changePasswordAction(
  input: unknown,
): Promise<PasswordResult> {
  await requireDashboard("/dashboard/settings");

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: settingsCopy.password.currentRequired };
  }
  if (!parsed.data.currentPassword) {
    return { ok: false, error: settingsCopy.password.currentRequired };
  }
  const invalid = invalidNewPassword(parsed.data.newPassword);
  if (invalid) return invalid;

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: false,
      },
      headers: await headers(),
    });
    return { ok: true };
  } catch (error) {
    return passwordError(error);
  }
}

/** Add a first password for a Google-only account. */
export async function setPasswordAction(
  input: unknown,
): Promise<PasswordResult> {
  await requireDashboard("/dashboard/settings");

  const parsed = setPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: settingsCopy.password.tooShort };
  }
  const invalid = invalidNewPassword(parsed.data.newPassword);
  if (invalid) return invalid;

  try {
    await auth.api.setPassword({
      body: { newPassword: parsed.data.newPassword },
      headers: await headers(),
    });
    return { ok: true };
  } catch (error) {
    return passwordError(error);
  }
}
