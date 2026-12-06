import { describe, expect, it } from "vitest";
import { nextSortOrder, renumberDense } from "@/lib/sort-order";

describe("nextSortOrder", () => {
  it("starts an empty list at zero", () => {
    expect(nextSortOrder(null)).toBe(0);
    expect(nextSortOrder(undefined)).toBe(0);
  });

  it("appends after the current maximum", () => {
    expect(nextSortOrder(0)).toBe(1);
    expect(nextSortOrder(7)).toBe(8);
  });
});

describe("renumberDense", () => {
  it("keeps the given order and produces a dense zero-based sequence", () => {
    expect(renumberDense(["first", "second", "third"])).toEqual([
      { item: "first", sortOrder: 0 },
      { item: "second", sortOrder: 1 },
      { item: "third", sortOrder: 2 },
    ]);
  });

  it("returns an empty sequence for no siblings", () => {
    expect(renumberDense([])).toEqual([]);
  });
});
