"use server";

import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import db from "@/app/db";
import { touchVenue } from "@/app/db/touch-venue";
import { category, item, type ItemTagValue } from "@/app/db/schema";
import { deletePublicBlobs } from "@/app/lib/blob";
import { requireActionSession } from "@/app/lib/action-session";
import { getOwnedVenue } from "@/app/lib/guards";
import { revalidateVenue } from "@/app/lib/public-menu/actions";
import { itemCopy } from "@/lib/copy";
import {
  isSessionExpired,
  type SessionExpiredResult,
} from "@/lib/session-expired";
import { nextSortOrder } from "@/lib/sort-order";
import {
  ITEM_TAGS,
  itemNameError,
  normalizeItemDescription,
  normalizeItemName,
  normalizeItemTags,
  parseItemPrice,
} from "@/lib/item";

const itemInputSchema = z.object({
  name: z.string(),
  description: z.string().nullish(),
  price: z.string(),
  tags: z.array(z.enum(ITEM_TAGS)),
  photoUrl: z.string().nullish(),
  isAvailable: z.boolean().optional(),
});

export type ItemField = "name" | "description" | "price" | "tags" | "form";

export type ItemMutationResult =
  | { ok: true; id?: string }
  | { ok: false; error: string; field?: ItemField }
  | SessionExpiredResult;

export type PriceMutationResult =
  | { ok: true; santim: number }
  | { ok: false; error: string }
  | SessionExpiredResult;

type ValidItemInput = {
  name: string;
  description: string | null;
  priceSantim: number;
  tags: ItemTagValue[];
  photoUrl: string | null;
  isAvailable: boolean;
};

type ValidationResult =
  | { ok: true; value: ValidItemInput }
  | { ok: false; error: string; field: ItemField };

const nameIssueCopy: Record<"required" | "min" | "max", string> = {
  required: itemCopy.name.required,
  min: itemCopy.name.min,
  max: itemCopy.name.max,
};

function validateItemInput(input: unknown): ValidationResult {
  const parsed = itemInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: itemCopy.savingError, field: "form" };
  }

  const name = normalizeItemName(parsed.data.name);
  const nameIssue = itemNameError(name);
  if (nameIssue) {
    return { ok: false, error: nameIssueCopy[nameIssue], field: "name" };
  }

  const price = parseItemPrice(parsed.data.price);
  if (!price.ok) {
    return { ok: false, error: price.message, field: "price" };
  }

  return {
    ok: true,
    value: {
      name,
      description: normalizeItemDescription(parsed.data.description),
      priceSantim: price.santim,
      tags: normalizeItemTags(parsed.data.tags),
      photoUrl: parsed.data.photoUrl?.trim() || null,
      isAvailable: parsed.data.isAvailable ?? true,
    },
  };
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
 * must not report an already-committed save as failed, so it is logged for
 * operators instead of rolling back the owner's work.
 */
async function refreshPublicMenu(venueId: string): Promise<void> {
  try {
    await revalidateVenue(venueId);
  } catch (error) {
    console.error("[dashboard] failed to revalidate venue", error);
  }
}

async function findOwnedCategory(
  categoryId: string,
  venueId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: category.id })
    .from(category)
    .where(and(eq(category.id, categoryId), eq(category.venueId, venueId)))
    .limit(1);
  return Boolean(row);
}

type OwnedItem = {
  id: string;
  categoryId: string;
  isAvailable: boolean;
  priceSantim: number;
  photoUrl: string | null;
};

async function findOwnedItem(
  itemId: string,
  venueId: string,
): Promise<OwnedItem | null> {
  const [row] = await db
    .select({
      id: item.id,
      categoryId: item.categoryId,
      isAvailable: item.isAvailable,
      priceSantim: item.priceSantim,
      photoUrl: item.photoUrl,
    })
    .from(item)
    .innerJoin(category, eq(item.categoryId, category.id))
    .where(and(eq(item.id, itemId), eq(category.venueId, venueId)))
    .limit(1);
  return row ?? null;
}

async function findDuplicateName(
  categoryId: string,
  name: string,
  excludeItemId?: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: item.id })
    .from(item)
    .where(and(eq(item.categoryId, categoryId), eq(item.name, name)))
    .limit(1);
  return Boolean(row && row.id !== excludeItemId);
}

async function cleanupBlobs(urls: string[]): Promise<void> {
  const unique = [...new Set(urls.filter(Boolean))];
  if (unique.length === 0) return;
  try {
    await deletePublicBlobs(unique);
  } catch (error) {
    console.error("[dashboard] failed to clean up item photos", error);
  }
}

/** Add an item at the end of the category's append-only sort order. */
export async function createItemAction(
  categoryId: string,
  input: unknown,
): Promise<ItemMutationResult> {
  const session = await requireActionSession("/dashboard/menu");
  if (isSessionExpired(session)) return session;
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: itemCopy.savingError };

  const valid = validateItemInput(input);
  if (!valid.ok) return { ok: false, error: valid.error, field: valid.field };

  if (!(await findOwnedCategory(categoryId, venue.id))) {
    return { ok: false, error: itemCopy.savingError };
  }

  if (await findDuplicateName(categoryId, valid.value.name)) {
    return {
      ok: false,
      error: itemCopy.name.duplicate,
      field: "name",
    };
  }

  try {
    const created = await db.transaction(async (tx) => {
      const [aggregate] = await tx
        .select({ last: max(item.sortOrder) })
        .from(item)
        .where(eq(item.categoryId, categoryId));

      const [row] = await tx
        .insert(item)
        .values({
          categoryId,
          name: valid.value.name,
          description: valid.value.description,
          priceSantim: valid.value.priceSantim,
          photoUrl: valid.value.photoUrl,
          isAvailable: valid.value.isAvailable,
          tags: valid.value.tags,
          sortOrder: nextSortOrder(aggregate?.last),
        })
        .returning({ id: item.id });

      await touchVenue(venue.id, tx);
      return row;
    });

    if (!created) return { ok: false, error: itemCopy.savingError };
    await refreshPublicMenu(venue.id);
    return { ok: true, id: created.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: itemCopy.name.duplicate, field: "name" };
    }
    console.error("[dashboard] failed to create item", error);
    return { ok: false, error: itemCopy.savingError };
  }
}

/**
 * Save the explicitly edited fields. Price and availability are handled by
 * their own instant actions and never make the editor dirty.
 */
export async function updateItemAction(
  itemId: string,
  input: unknown,
): Promise<ItemMutationResult> {
  const session = await requireActionSession("/dashboard/menu");
  if (isSessionExpired(session)) return session;
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: itemCopy.savingError };

  const valid = validateItemInput(input);
  if (!valid.ok) return { ok: false, error: valid.error, field: valid.field };

  const owned = await findOwnedItem(itemId, venue.id);
  if (!owned) return { ok: false, error: itemCopy.savingError };

  if (await findDuplicateName(owned.categoryId, valid.value.name, owned.id)) {
    return {
      ok: false,
      error: itemCopy.name.duplicate,
      field: "name",
    };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(item)
        .set({
          name: valid.value.name,
          description: valid.value.description,
          priceSantim: valid.value.priceSantim,
          tags: valid.value.tags,
          photoUrl: valid.value.photoUrl,
        })
        .where(and(eq(item.id, owned.id), eq(item.categoryId, owned.categoryId)));
      await touchVenue(venue.id, tx);
    });

    if (owned.photoUrl && owned.photoUrl !== valid.value.photoUrl) {
      await cleanupBlobs([owned.photoUrl]);
    }

    await refreshPublicMenu(venue.id);
    return { ok: true, id: owned.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: itemCopy.name.duplicate, field: "name" };
    }
    console.error("[dashboard] failed to save item", error);
    return { ok: false, error: itemCopy.savingError };
  }
}

/** Instant price edit: never part of the dirty-form guard. */
export async function setItemPriceAction(
  itemId: string,
  priceInput: string,
): Promise<PriceMutationResult> {
  const session = await requireActionSession("/dashboard/menu");
  if (isSessionExpired(session)) return session;
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: itemCopy.savingError };

  const parsed = parseItemPrice(priceInput);
  if (!parsed.ok) return { ok: false, error: parsed.message };

  const owned = await findOwnedItem(itemId, venue.id);
  if (!owned) return { ok: false, error: itemCopy.savingError };

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(item)
        .set({ priceSantim: parsed.santim })
        .where(and(eq(item.id, owned.id), eq(item.categoryId, owned.categoryId)));
      await touchVenue(venue.id, tx);
    });
    await refreshPublicMenu(venue.id);
    return { ok: true, santim: parsed.santim };
  } catch (error) {
    console.error("[dashboard] failed to update item price", error);
    return { ok: false, error: itemCopy.savingError };
  }
}

/** Instant availability edit: never part of the dirty-form guard. */
export async function setItemAvailabilityAction(
  itemId: string,
  isAvailable: boolean,
): Promise<ItemMutationResult> {
  const session = await requireActionSession("/dashboard/menu");
  if (isSessionExpired(session)) return session;
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: itemCopy.savingError };

  const parsed = z.boolean().safeParse(isAvailable);
  if (!parsed.success) return { ok: false, error: itemCopy.savingError };

  const owned = await findOwnedItem(itemId, venue.id);
  if (!owned) return { ok: false, error: itemCopy.savingError };

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(item)
        .set({ isAvailable: parsed.data })
        .where(and(eq(item.id, owned.id), eq(item.categoryId, owned.categoryId)));
      await touchVenue(venue.id, tx);
    });
    await refreshPublicMenu(venue.id);
    return { ok: true };
  } catch (error) {
    console.error("[dashboard] failed to update item availability", error);
    return { ok: false, error: itemCopy.savingError };
  }
}

export async function deleteItemAction(
  itemId: string,
): Promise<ItemMutationResult> {
  const session = await requireActionSession("/dashboard/menu");
  if (isSessionExpired(session)) return session;
  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return { ok: false, error: itemCopy.savingError };

  const owned = await findOwnedItem(itemId, venue.id);
  if (!owned) return { ok: false, error: itemCopy.savingError };

  try {
    const deleted = await db.transaction(async (tx) => {
      const rows = await tx
        .delete(item)
        .where(and(eq(item.id, owned.id), eq(item.categoryId, owned.categoryId)))
        .returning({ id: item.id });
      if (rows.length === 0) return false;
      await touchVenue(venue.id, tx);
      return true;
    });

    if (!deleted) return { ok: false, error: itemCopy.savingError };

    if (owned.photoUrl) await cleanupBlobs([owned.photoUrl]);
    await refreshPublicMenu(venue.id);
    return { ok: true };
  } catch (error) {
    console.error("[dashboard] failed to delete item", error);
    return { ok: false, error: itemCopy.savingError };
  }
}
