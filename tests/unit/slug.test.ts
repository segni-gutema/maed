import { describe, expect, it } from "vitest";
import {
  normalizeSlug,
  normalizeVenueName,
  slugify,
  validateSlug,
  validateVenueName,
} from "@/lib/slug";

describe("slugify", () => {
  it("turns a Latin venue name into a lower-case hyphenated slug", () => {
    expect(slugify("Selam Restaurant")).toBe("selam-restaurant");
  });

  it("removes diacritics before collapsing non-alphanumerics", () => {
    expect(slugify("Café de l'Aube")).toBe("cafe-de-l-aube");
  });

  it("collapses whitespace and punctuation", () => {
    expect(slugify("  Addis   Kitchen & Bar!  ")).toBe("addis-kitchen-bar");
  });

  it("returns an empty string for a non-Latin name", () => {
    expect(slugify("ሰላም ኩሽና")).toBe("");
  });

  it("never starts or ends with a hyphen and caps at 40 characters", () => {
    const long = slugify(`-${"a".repeat(60)}-`);
    expect(long).toHaveLength(40);
    expect(long).toBe("a".repeat(40));
  });
});

describe("normalizeSlug", () => {
  it("trims and lower-cases input", () => {
    expect(normalizeSlug("  Selam-Restaurant  ")).toBe("selam-restaurant");
  });
});

describe("validateSlug", () => {
  it("accepts a valid slug", () => {
    expect(validateSlug("selam-restaurant-1")).toBeNull();
  });

  it("normalizes uppercase input before validating", () => {
    expect(validateSlug("  Selam-Restaurant  ")).toBeNull();
  });

  it.each([
    ["", "required"],
    ["ab", "min"],
    ["a".repeat(41), "max"],
    ["se lam", "format"],
    ["selam_1", "format"],
    ["-selam", "hyphen"],
    ["selam-", "hyphen"],
    ["api", "reserved"],
    ["dashboard", "reserved"],
    ["account-deleted", "reserved"],
  ])("rejects %j with %j", (slug, issue) => {
    expect(validateSlug(slug)).toBe(issue);
  });
});

describe("venue names", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizeVenueName("  Selam   Kitchen  ")).toBe("Selam Kitchen");
  });

  it.each([
    ["", "required"],
    ["a", "min"],
    ["a".repeat(61), "max"],
  ])("rejects %j with %j", (name, issue) => {
    expect(validateVenueName(name)).toBe(issue);
  });

  it("accepts a name at each boundary", () => {
    expect(validateVenueName("ab")).toBeNull();
    expect(validateVenueName("a".repeat(60))).toBeNull();
  });
});
