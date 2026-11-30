/**
 * Item rules and list copy. Source of truth: `proposal/screen-flows` §2.1,
 * §6 and §11. The server, editor and list all reuse these helpers so the
 * client cannot drift from the database contract.
 */

import type { ItemTagValue } from "@/app/db/schema/menu";
import { formatPrice, tagLabel } from "@/app/lib/public-menu/format";

export const ITEM_NAME_MIN = 2;
export const ITEM_NAME_MAX = 80;
export const ITEM_DESCRIPTION_MAX = 200;
export const ITEM_PRICE_MAX_SANTIM = 9_999_999;

export const ITEM_TAGS: readonly ItemTagValue[] = [
  "vegetarian",
  "vegan",
  "fasting",
  "spicy",
  "gluten_free",
];

export type ItemNameIssue = "required" | "min" | "max";
export type PriceResult =
  | { ok: true; santim: number }
  | { ok: false; message: string };

/** Trim and collapse internal whitespace; the stored name is always tidy. */
export function normalizeItemName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function itemNameError(name: string): ItemNameIssue | null {
  const normalized = normalizeItemName(name);
  if (normalized.length === 0) return "required";
  if (normalized.length < ITEM_NAME_MIN) return "min";
  if (normalized.length > ITEM_NAME_MAX) return "max";
  return null;
}

/** Descriptions are optional and silently normalized, never rejected. */
export function normalizeItemDescription(
  value: string | null | undefined,
): string | null {
  const normalized = value?.trim().replace(/\s+/g, " ") ?? "";
  if (normalized === "") return null;
  return normalized.slice(0, ITEM_DESCRIPTION_MAX);
}

/** ETB input → integer santim, with the approved inline error messages. */
export function parseItemPrice(value: string): PriceResult {
  const cleaned = String(value ?? "").replace(/,/g, "").trim();
  if (cleaned === "") return { ok: false, message: "Add a price." };
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    return {
      ok: false,
      message: "Use a number like 240 or 240.50.",
    };
  }

  const santim = Math.round(Number(cleaned) * 100);
  if (santim <= 0) return { ok: false, message: "Price must be more than 0." };
  if (santim > ITEM_PRICE_MAX_SANTIM) {
    return { ok: false, message: "Price looks too high." };
  }
  return { ok: true, santim };
}

/** santim → the plain ETB value used in price inputs. */
export function formatPriceInput(santim: number): string {
  return formatPrice(santim).replace(/^ETB\s/, "");
}

/** Keep only the fixed enum, in the order chosen by the owner. */
export function normalizeItemTags(tags: readonly unknown[]): ItemTagValue[] {
  const result: ItemTagValue[] = [];
  for (const tag of tags) {
    if (!ITEM_TAGS.includes(tag as ItemTagValue)) continue;
    if (result.includes(tag as ItemTagValue)) continue;
    result.push(tag as ItemTagValue);
  }
  return result;
}

/** The detail line under an item name in the list: two tags at most. */
export function itemMeta(
  isAvailable: boolean,
  tags: readonly ItemTagValue[],
): string {
  const availability = isAvailable ? "Available" : "Sold out";
  const labels = tags.slice(0, 2).map(tagLabel);
  return labels.length ? `${availability} · ${labels.join(", ")}` : availability;
}
