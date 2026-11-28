import { describe, expect, it } from "vitest";
import {
  formatPrice,
  tagLabel,
  visibleCategories,
} from "@/app/lib/public-menu/format";

describe("formatPrice", () => {
  it("drops .00 from whole birr prices", () => {
    expect(formatPrice(24_000)).toBe("ETB 240");
    expect(formatPrice(100)).toBe("ETB 1");
  });

  it("keeps meaningful santim without trailing zeros", () => {
    expect(formatPrice(24_050)).toBe("ETB 240.5");
    expect(formatPrice(24_005)).toBe("ETB 240.05");
    expect(formatPrice(1)).toBe("ETB 0.01");
  });

  it("rejects prices outside the schema range", () => {
    expect(() => formatPrice(0)).toThrow(RangeError);
    expect(() => formatPrice(1.5)).toThrow(TypeError);
  });
});

describe("tagLabel", () => {
  it("uses the approved public labels", () => {
    expect(tagLabel("vegetarian")).toBe("Vegetarian");
    expect(tagLabel("vegan")).toBe("Vegan");
    expect(tagLabel("fasting")).toBe("Fasting");
    expect(tagLabel("spicy")).toBe("Spicy");
    expect(tagLabel("gluten_free")).toBe("Gluten-free");
  });
});

describe("visibleCategories", () => {
  it("hides categories with no items and keeps the remaining order", () => {
    const categories = [
      { id: "a", items: [{ id: "1" }] },
      { id: "b", items: [] },
      { id: "c", items: [{ id: "2" }] },
    ];

    expect(visibleCategories(categories).map((category) => category.id)).toEqual([
      "a",
      "c",
    ]);
  });
});
