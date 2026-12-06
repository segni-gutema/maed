"use server";

import { and, eq, max, sql } from "drizzle-orm";
import { z } from "zod";
import db from "@/app/db";
import { touchVenue } from "@/app/db/touch-venue";
import { category } from "@/app/db/schema";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { revalidateVenue } from "@/app/lib/public-menu/actions";
import {
  CATEGORY_DESCRIPTION_MAX,
  categoryNameError,
  normalizeCategoryName,
  type CategoryNameIssue,
} from "@/lib/category";
import { categoryCopy } from "@/lib/copy";
import { nextSortOrder } from "@/lib/sort-order";

const categoryInputSchema = z.object({
  name: z.string(),
  description: z.string().nullish(),
});

export type CategoryField = "name";

export type CategoryMutationResult =
  | { ok: true }
  | { ok: false; error: string; field?: CategoryField };

export type CreateCategoryResult =
  | { ok: true; id: string }
  | { ok: false; error: string; field?: CategoryField };

type ValidCategoryInput =
  | { ok: true; name: string; description: string | null }
  | { ok: false; error: string; field?: CategoryField };

const nameIssueCopy: Record<CategoryNameIssue, string> = {
  required: categoryCopy.name.required,
  min: categoryCopy.name.min,
  max: categoryCopy.name.max,
};

function normalizeDescription(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (trimmed === "") return null;
  return trimmed.slice(0, CATEGORY_DESCRIPTION_MAX);
}

function validateCategoryInput(input: unknown): ValidCategoryInput {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: categoryCopy.saveError, field: "name" };
  }

  const name = normalizeCategoryName(parsed.data.name);
  const issue = categoryNameError(name);
  if (issue) {
    return { ok: false, error: nameIssueCopy[issue], field: "name" };
  }

  const description = normalizeDescription(parsed.data.description);

  return { ok: true, name, description };
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current; depth += 1) {
    if (typeof current !== "object") return false;
    if ("code" in current && current.code === "23505") return true;
    current = "cause" in current ? current.cause : null;
  }
  return false;
}

/**
 * Cache invalidation runs after the transaction commits. A failed tag update
 * must not report the saved category as failed to the owner, so it is logged
 * and the next request revalidates on its own.
 */
async function refreshPublicMenu(venueId: string): Promise<void> {
  try {
    await revalidateVenue(venueId);
  } catch (error) {
    console.error("[dashboard] failed to revalidate venue", error);
  }
}

async function findDuplicateName(
  venueId: string,
  name: string,
  excludeCategoryId?: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: category.id })
    .from(category)
    .where(
      and(
        eq(category.venueId, venueId),
        sql`lower(${category.name}) = lower(${name})`,
      ),
    )
    .limit(1);

  return Boolean(row && row.id !== excludeCategoryId);
}

/** Add a category at the end of the venue's append-only sort order. */
export async function createCategoryAction(
  input: unknown,
): Promise<CreateCategoryResult> {
  const session = await requireDashboard("/dashboard/menu");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: categoryCopy.saveError };

  const valid = validateCategoryInput(input);
  if (!valid.ok) {
    return { ok: false, error: valid.error, field: valid.field };
  }

  if (await findDuplicateName(venue.id, valid.name)) {
    return { ok: false, error: categoryCopy.name.duplicate, field: "name" };
  }

  try {
    const created = await db.transaction(async (tx) => {
      const [aggregate] = await tx
        .select({ last: max(category.sortOrder) })
        .from(category)
        .where(eq(category.venueId, venue.id));

      const [row] = await tx
        .insert(category)
        .values({
          venueId: venue.id,
          name: valid.name,
          description: valid.description,
          sortOrder: nextSortOrder(aggregate?.last),
        })
        .returning({ id: category.id });

      await touchVenue(venue.id, tx);
      return row;
    });

    if (!created) return { ok: false, error: categoryCopy.saveError };

    await refreshPublicMenu(venue.id);
    return { ok: true, id: created.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: categoryCopy.name.duplicate, field: "name" };
    }
    console.error("[dashboard] failed to create category", error);
    return { ok: false, error: categoryCopy.saveError };
  }
}

/** Rename a category (and optionally change its description). */
export async function renameCategoryAction(
  categoryId: string,
  input: unknown,
): Promise<CategoryMutationResult> {
  const session = await requireDashboard("/dashboard/menu");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: categoryCopy.saveError };

  const valid = validateCategoryInput(input);
  if (!valid.ok) {
    return { ok: false, error: valid.error, field: valid.field };
  }

  const [owned] = await db
    .select({ id: category.id })
    .from(category)
    .where(and(eq(category.id, categoryId), eq(category.venueId, venue.id)))
    .limit(1);
  if (!owned) return { ok: false, error: categoryCopy.saveError };

  if (await findDuplicateName(venue.id, valid.name, owned.id)) {
    return { ok: false, error: categoryCopy.name.duplicate, field: "name" };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(category)
        .set({ name: valid.name, description: valid.description })
        .where(and(eq(category.id, owned.id), eq(category.venueId, venue.id)));
      await touchVenue(venue.id, tx);
    });

    await refreshPublicMenu(venue.id);
    return { ok: true };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: categoryCopy.name.duplicate, field: "name" };
    }
    console.error("[dashboard] failed to rename category", error);
    return { ok: false, error: categoryCopy.saveError };
  }
}

/**
 * Delete a category. Items cascade at the database level; the same
 * transaction bumps `venue.updated_at` so the public menu revision changes.
 */
export async function deleteCategoryAction(
  categoryId: string,
): Promise<CategoryMutationResult> {
  const session = await requireDashboard("/dashboard/menu");
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: categoryCopy.saveError };

  try {
    const deleted = await db.transaction(async (tx) => {
      const rows = await tx
        .delete(category)
        .where(and(eq(category.id, categoryId), eq(category.venueId, venue.id)))
        .returning({ id: category.id });

      if (rows.length === 0) return false;

      await touchVenue(venue.id, tx);
      return true;
    });

    if (!deleted) return { ok: false, error: categoryCopy.saveError };

    await refreshPublicMenu(venue.id);
    return { ok: true };
  } catch (error) {
    console.error("[dashboard] failed to delete category", error);
    return { ok: false, error: categoryCopy.saveError };
  }
}
