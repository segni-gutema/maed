import { describe, expect, it } from "vitest";
import {
  normalizeInstagram,
  passwordIssue,
  PASSWORD_MAX_LENGTH,
} from "@/lib/settings";

describe("passwordIssue", () => {
  it("requires the current password when changing an existing password", () => {
    expect(
      passwordIssue(
        { current: "", next: "a-good-password", confirm: "a-good-password" },
        "change",
      ),
    ).toBe("currentRequired");
  });

  it("does not ask for the current password when setting a first password", () => {
    expect(
      passwordIssue(
        { current: "", next: "a-good-password", confirm: "a-good-password" },
        "set",
      ),
    ).toBeNull();
  });

  it("uses the approved minimum-length rule", () => {
    expect(
      passwordIssue(
        { current: "old-password", next: "short", confirm: "short" },
        "change",
      ),
    ).toBe("tooShort");
  });

  it("rejects a password longer than the limit", () => {
    const long = "a".repeat(PASSWORD_MAX_LENGTH + 1);
    expect(
      passwordIssue({ current: "old-password", next: long, confirm: long }, "change"),
    ).toBe("tooLong");
  });

  it("requires the confirmation to match", () => {
    expect(
      passwordIssue(
        {
          current: "old-password",
          next: "a-good-password",
          confirm: "a-different-password",
        },
        "change",
      ),
    ).toBe("mismatch");
  });

  it("accepts a valid change and a valid set", () => {
    const values = {
      current: "old-password",
      next: "a-good-password",
      confirm: "a-good-password",
    };
    expect(passwordIssue(values, "change")).toBeNull();
    expect(passwordIssue(values, "set")).toBeNull();
  });
});

describe("normalizeInstagram", () => {
  it("trims and stores null for an empty value", () => {
    expect(normalizeInstagram("   ")).toBeNull();
    expect(normalizeInstagram(null)).toBeNull();
  });

  it("removes a leading @ so the public link is valid", () => {
    expect(normalizeInstagram("  @selam.kitchen ")).toBe("selam.kitchen");
  });

  it("keeps a full URL unchanged", () => {
    expect(normalizeInstagram("https://instagram.com/selam.kitchen")).toBe(
      "https://instagram.com/selam.kitchen",
    );
  });
});
