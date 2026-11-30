import { describe, expect, it } from "vitest";
import {
  formatPriceInput,
  ITEM_DESCRIPTION_MAX,
  itemMeta,
  itemNameError,
  normalizeItemDescription,
  normalizeItemName,
  normalizeItemTags,
  parseItemPrice,
} from "@/lib/item";

describe("normalizeItemName", () => {
  it("trims and collapses internal whitespace", () => {
    expect(normalizeItemName("  Doro   Wat  ")).toBe("Doro Wat");
    expect(normalizeItemName("Hot\n\tCoffee")).toBe("Hot Coffee");
  });
});

describe("itemNameError", () => {
  it("requires a name and enforces the two-to-eighty character limits", () => {
    expect(itemNameError("")).toBe("required");
    expect(itemNameError("   ")).toBe("required");
    expect(itemNameError("A")).toBe("min");
    expect(itemNameError("AB")).toBeNull();
    expect(itemNameError("a".repeat(80))).toBeNull();
    expect(itemNameError("a".repeat(81))).toBe("max");
  });
});

describe("parseItemPrice", () => {
  it("converts decimal ETB into integer santim", () => {
    expect(parseItemPrice("240")).toEqual({ ok: true, santim: 24_000 });
    expect(parseItemPrice("240.5")).toEqual({ ok: true, santim: 24_050 });
    expect(parseItemPrice("240.50")).toEqual({ ok: true, santim: 24_050 });
    expect(parseItemPrice(" 1,200 ")).toEqual({ ok: true, santim: 120_000 });
  });

  it("rejects empty, malformed, zero and too-high prices", () => {
    expect(parseItemPrice("")).toEqual({
      ok: false,
      message: "Add a price.",
    });
    expect(parseItemPrice("12.345")).toEqual({
      ok: false,
      message: "Use a number like 240 or 240.50.",
    });
    expect(parseItemPrice("abc")).toEqual({
      ok: false,
      message: "Use a number like 240 or 240.50.",
    });
    expect(parseItemPrice("0")).toEqual({
      ok: false,
      message: "Price must be more than 0.",
    });
    expect(parseItemPrice("100000")).toEqual({
      ok: false,
      message: "Price looks too high.",
    });
  });

  it("accepts the highest allowed price", () => {
    expect(parseItemPrice("99999.99")).toEqual({
      ok: true,
      santim: 9_999_999,
    });
  });
});

describe("formatPriceInput", () => {
  it("renders santim as an ETB input value without redundant zeros", () => {
    expect(formatPriceInput(38_000)).toBe("380");
    expect(formatPriceInput(24_050)).toBe("240.5");
    expect(formatPriceInput(1)).toBe("0.01");
  });
});

describe("normalizeItemDescription", () => {
  it("trims an optional description and enforces the limit", () => {
    expect(normalizeItemDescription("  Spiced   beef.  ")).toBe(
      "Spiced beef.",
    );
    expect(normalizeItemDescription("   ")).toBeNull();
    expect(normalizeItemDescription("a".repeat(ITEM_DESCRIPTION_MAX))).toHaveLength(
      ITEM_DESCRIPTION_MAX,
    );
  });
});

describe("normalizeItemTags", () => {
  it("keeps only the fixed enum, preserving order and removing duplicates", () => {
    expect(
      normalizeItemTags(["spicy", "vegan", "spicy", "unknown"]),
    ).toEqual(["spicy", "vegan"]);
  });
});

describe("itemMeta", () => {
  it("lists availability and at most two approved tag labels", () => {
    expect(itemMeta(true, [])).toBe("Available");
    expect(itemMeta(false, [])).toBe("Sold out");
    expect(itemMeta(true, ["vegetarian", "vegan", "spicy"])).toBe(
      "Available · Vegetarian, Vegan",
    );
  });
});
