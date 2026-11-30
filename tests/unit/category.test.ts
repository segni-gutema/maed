import { describe, expect, it } from "vitest";
import {
  categoryDetail,
  categoryNameError,
  menuSummary,
  normalizeCategoryName,
} from "@/lib/category";

describe("normalizeCategoryName", () => {
  it("trims and collapses internal whitespace", () => {
    expect(normalizeCategoryName("  Mains   &  Grills ")).toBe("Mains & Grills");
  });

  it("collapses tabs and newlines the same way", () => {
    expect(normalizeCategoryName("Hot\n\tDrinks")).toBe("Hot Drinks");
  });

  it("leaves an already-normalized name alone", () => {
    expect(normalizeCategoryName("Desserts")).toBe("Desserts");
  });
});

describe("categoryNameError", () => {
  it("requires a name", () => {
    expect(categoryNameError("")).toBe("required");
    expect(categoryNameError("   ")).toBe("required");
  });

  it("rejects a one-character name", () => {
    expect(categoryNameError("A")).toBe("min");
  });

  it("accepts the two-character minimum and the forty-character maximum", () => {
    expect(categoryNameError("AB")).toBeNull();
    expect(categoryNameError("a".repeat(40))).toBeNull();
  });

  it("rejects a name over forty characters", () => {
    expect(categoryNameError("a".repeat(41))).toBe("max");
  });
});

describe("categoryDetail", () => {
  it("pluralizes the item count", () => {
    expect(categoryDetail(0, 0)).toBe("0 items");
    expect(categoryDetail(1, 0)).toBe("1 item");
    expect(categoryDetail(3, 0)).toBe("3 items");
  });

  it("appends the sold-out count only when something is sold out", () => {
    expect(categoryDetail(3, 1)).toBe("3 items · 1 sold out");
    expect(categoryDetail(3, 3)).toBe("3 items · 3 sold out");
  });
});

describe("menuSummary", () => {
  it("counts categories and items", () => {
    expect(menuSummary(0, 0)).toBe("0 categories · 0 items");
    expect(menuSummary(1, 1)).toBe("1 category · 1 item");
    expect(menuSummary(3, 7)).toBe("3 categories · 7 items");
  });
});
