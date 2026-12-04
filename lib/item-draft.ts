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

/** Broad prefix used to wipe every item draft on account deletion. */
export const ITEM_DRAFT_KEY_PREFIX = "maed:item-draft";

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

/**
 * The only photo hosts a draft may reference. Production writes to Vercel
 * Blob; E2E/dev writes to the app origin, which callers pass explicitly.
 */
const BLOB_PHOTO_HOST = "public.blob.vercel-storage.com";

/**
 * A restored draft photo must be an absolute http(s) URL on an expected host:
 * the app's own origin (passed by the caller) or a Vercel Blob public host.
 * Rejects `javascript:`, `data:`, relative paths and arbitrary third-party
 * origins.
 */
export function isAllowedPhotoUrl(
  url: string | null,
  allowedOrigins: readonly string[] = [],
): boolean {
  if (url === null) return true;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }
  if (allowedOrigins.some((origin) => parsed.origin === origin)) {
    return true;
  }
  return (
    parsed.hostname === BLOB_PHOTO_HOST ||
    parsed.hostname.endsWith(`.${BLOB_PHOTO_HOST}`)
  );
}

export function readItemDraft(
  key: string,
  allowedOrigins: readonly string[] = [],
): ItemDraft | null {
  try {
    const raw = storage()?.getItem(key);
    if (!raw) return null;

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Malformed JSON is a corrupt draft: drop the key and ignore it.
      clearItemDraft(key);
      return null;
    }
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as Record<string, unknown>).name !== "string" ||
      typeof (parsed as Record<string, unknown>).description !== "string" ||
      !Array.isArray((parsed as Record<string, unknown>).tags)
    ) {
      clearItemDraft(key);
      return null;
    }

    const fields = parsed as Record<string, unknown>;
    const rawPhotoUrl = fields.photoUrl;
    if (rawPhotoUrl !== null && typeof rawPhotoUrl !== "string") {
      clearItemDraft(key);
      return null;
    }
    if (!isAllowedPhotoUrl(rawPhotoUrl, allowedOrigins)) {
      // An unexpected photo origin is a corrupt draft, not a restorable one.
      clearItemDraft(key);
      return null;
    }

    return {
      name: fields.name as string,
      description: fields.description as string,
      photoUrl: rawPhotoUrl as string | null,
      tags: normalizeItemTags(fields.tags as unknown[]),
    };
  } catch {
    clearItemDraft(key);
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

/** Account deletion clears every item draft this owner left behind in the tab,
 * without touching unrelated sessionStorage values. */
export function clearAllItemDrafts(): void {
  try {
    const store = storage();
    if (!store) return;

    for (let index = store.length - 1; index >= 0; index -= 1) {
      const key = store.key(index);
      if (key?.startsWith(ITEM_DRAFT_KEY_PREFIX)) store.removeItem(key);
    }
  } catch {
    // Storage may be disabled; there is nothing to clear.
  }
}
