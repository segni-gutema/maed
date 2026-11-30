/**
 * Category name rules and list copy. Source of truth: `proposal/screen-flows`
 * §2.1 and §11. The server and the sheet both reuse these helpers so the
 * client cannot drift from the database contract.
 */

export const CATEGORY_NAME_MIN = 2;
export const CATEGORY_NAME_MAX = 40;
export const CATEGORY_DESCRIPTION_MAX = 200;

export type CategoryNameIssue = "required" | "min" | "max";

/** Trim and collapse internal whitespace; the stored name is always tidy. */
export function normalizeCategoryName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function categoryNameError(name: string): CategoryNameIssue | null {
  const normalized = normalizeCategoryName(name);
  if (normalized.length === 0) return "required";
  if (normalized.length < CATEGORY_NAME_MIN) return "min";
  if (normalized.length > CATEGORY_NAME_MAX) return "max";
  return null;
}

/** The detail line under a category name in the list. */
export function categoryDetail(itemCount: number, soldOutCount: number): string {
  const items = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
  return soldOutCount > 0 ? `${items} · ${soldOutCount} sold out` : items;
}

/** The summary line under the Menu title. */
export function menuSummary(categoryCount: number, itemCount: number): string {
  const categories = `${categoryCount} ${
    categoryCount === 1 ? "category" : "categories"
  }`;
  return `${categories} · ${itemCount} ${itemCount === 1 ? "item" : "items"}`;
}
