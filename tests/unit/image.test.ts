import { describe, expect, it } from "vitest";
import { compressImageFile, validateImageFile } from "@/lib/image";

describe("validateImageFile", () => {
  it("accepts JPEG, PNG and WebP files", () => {
    for (const [name, type] of [
      ["photo.jpg", "image/jpeg"],
      ["photo.jpeg", "image/jpeg"],
      ["photo.png", "image/png"],
      ["photo.webp", "image/webp"],
    ] as const) {
      const file = new File([new Uint8Array([1, 2, 3])], name, { type });
      expect(validateImageFile(file)).toEqual({ ok: true });
    }
  });

  it("rejects files over 10 MB", () => {
    const tooBig = new File(
      [new Uint8Array(10 * 1024 * 1024 + 1)],
      "big.jpg",
      { type: "image/jpeg" },
    );
    expect(validateImageFile(tooBig)).toEqual({
      ok: false,
      code: "too-large",
      message: "File too large. Maximum 10 MB.",
    });
  });

  it("accepts a file exactly at 10 MB", () => {
    const atLimit = new File([new Uint8Array(10 * 1024 * 1024)], "limit.jpg", {
      type: "image/jpeg",
    });
    expect(validateImageFile(atLimit)).toEqual({ ok: true });
  });

  it("rejects unsupported formats by MIME type", () => {
    const file = new File([new Uint8Array([1, 2, 3])], "photo.gif", {
      type: "image/gif",
    });
    expect(validateImageFile(file)).toEqual({
      ok: false,
      code: "bad-format",
      message: "Unsupported format. Use JPEG, PNG, or WebP.",
    });
  });

  it("rejects non-image files", () => {
    const file = new File([new Uint8Array([1, 2, 3])], "notes.txt", {
      type: "text/plain",
    });
    expect(validateImageFile(file).ok).toBe(false);
    expect(validateImageFile(file).code).toBe("bad-format");
  });

  it("falls back to the file extension when MIME type is missing", () => {
    const noType = new File([new Uint8Array([1, 2, 3])], "photo.webp");
    expect(validateImageFile(noType)).toEqual({ ok: true });

    const badExt = new File([new Uint8Array([1, 2, 3])], "photo.bmp");
    expect(validateImageFile(badExt).ok).toBe(false);
  });
});

describe("compressImageFile", () => {
  it("throws outside a browser DOM environment", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "photo.jpg", {
      type: "image/jpeg",
    });
    await expect(compressImageFile(file)).rejects.toThrow(
      /browser DOM environment/,
    );
  });
});
