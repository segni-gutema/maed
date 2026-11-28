import type { ItemTagValue } from "@/app/db/schema/menu";

const TAG_LABELS: Record<ItemTagValue, string> = {
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  fasting: "Fasting",
  spicy: "Spicy",
  gluten_free: "Gluten-free",
};

/** Prices are stored in santim (ETB × 100) and shown without redundant zeros. */
export function formatPrice(santim: number): string {
  if (!Number.isInteger(santim)) {
    throw new TypeError("Price must be an integer number of santim");
  }
  if (santim < 1 || santim > 9_999_999) {
    throw new RangeError("Price must be between 1 and 9999999 santim");
  }

  const birr = Math.floor(santim / 100);
  const fractional = santim % 100;

  if (fractional === 0) return `ETB ${birr}`;

  const decimals = String(fractional).padStart(2, "0").replace(/0$/, "");
  return `ETB ${birr}.${decimals}`;
}

export function tagLabel(tag: ItemTagValue): string {
  return TAG_LABELS[tag] ?? tag;
}

export function visibleCategories<T extends { items: readonly unknown[] }>(
  categories: readonly T[],
): T[] {
  return categories.filter((category) => category.items.length > 0);
}
