import type { ItemTagValue } from "@/app/db/schema/menu";
import { normalizeItemTags } from "@/lib/item";

/**
 * Unsaved item-editor fields kept across a session expiry. Price and
 * availability save instantly and are deliberately never stored here.
 */
export type ItemDraft = {
  name: string;
  description: string;
  photoUrl: string | null;
  tags: ItemTagValue[];
};

export const ITEM_DRAFT_PREFIX = "maed:item-draft:";
export const ITEM_DRAFT_FORM = "item-editor";

export function itemDraftKey(input: {
  itemId?: string;
  categoryId: string;
}): string {
  const target = input.itemId
    ? `item:${input.itemId}`
    : `new:${input.categoryId}`;
  return `${ITEM_DRAFT_PREFIX}${ITEM_DRAFT_FORM}:${target}`;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    // Storage can be disabled by the browser; draft restore is best effort.
    return null;
  }
}

export function saveItemDraft(key: string, draft: ItemDraft): void {
  try {
    storage()?.setItem(key, JSON.stringify(draft));
  } catch {
    // A full or disabled store must never block the redirect to sign-in.
  }
}

export function readItemDraft(key: string): ItemDraft | null {
  try {
    const raw = storage()?.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof parsed.name !== "string" ||
      typeof parsed.description !== "string" ||
      (parsed.photoUrl !== null && typeof parsed.photoUrl !== "string") ||
      !Array.isArray(parsed.tags)
    ) {
      return null;
    }

    return {
      name: parsed.name,
      description: parsed.description,
      photoUrl: parsed.photoUrl,
      tags: normalizeItemTags(parsed.tags),
    };
  } catch {
    return null;
  }
}

export function clearItemDraft(key: string): void {
  try {
    storage()?.removeItem(key);
  } catch {
    // Storage may be disabled; there is nothing to clear.
  }
}
