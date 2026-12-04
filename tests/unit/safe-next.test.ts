import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("accepts application-relative paths", () => {
    expect(safeNext("/dashboard")).toBe("/dashboard");
    expect(safeNext("/dashboard/menu/cat-1/item-1")).toBe(
      "/dashboard/menu/cat-1/item-1",
    );
    expect(safeNext("/dashboard/menu/cat-1/new")).toBe(
      "/dashboard/menu/cat-1/new",
    );
  });

  it("uses the first value when an array is supplied", () => {
    expect(safeNext(["/dashboard/menu", "/evil"])).toBe("/dashboard/menu");
  });

  it("rejects absolute, protocol-relative, and scheme URLs", () => {
    expect(safeNext("https://evil.com")).toBeUndefined();
    expect(safeNext("//evil.com")).toBeUndefined();
    expect(safeNext("javascript:alert(1)")).toBeUndefined();
    expect(safeNext("data:text/html,x")).toBeUndefined();
    expect(safeNext("dashboard")).toBeUndefined();
  });

  it("rejects backslash and control-character tricks", () => {
    expect(safeNext("/\\evil.com")).toBeUndefined();
    expect(safeNext("/\tevil")).toBeUndefined();
  });

  it("returns undefined for missing values", () => {
    expect(safeNext(undefined)).toBeUndefined();
    expect(safeNext("")).toBeUndefined();
    expect(safeNext([])).toBeUndefined();
  });
});
