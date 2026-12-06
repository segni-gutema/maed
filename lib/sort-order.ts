/**
 * Append-only ordering shared by categories (within a venue) and items
 * (within a category). v1 has no reorder UI; when one arrives, `renumberDense`
 * gives the siblings a fresh dense sequence in one transaction.
 */

/** The next dense position after the current maximum, or 0 for an empty list. */
export function nextSortOrder(last: number | null | undefined): number {
  return (last ?? -1) + 1;
}

/** Map items in their intended display order to dense `sortOrder` values. */
export function renumberDense<T>(
  items: readonly T[],
): Array<{ item: T; sortOrder: number }> {
  return items.map((item, index) => ({ item, sortOrder: index }));
}
