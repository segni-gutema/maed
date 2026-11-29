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
      const result = validateImageFile(file);
      expect((result as { ok: true }).ok).toBe(true);
    }
  });

  it("rejects files over 10 MB", () => {
    const tooBig = new File(
      [new Uint8Array(10 * 1024 * 1024 + 1)],
      "big.jpg",
      { type: "image/jpeg" },
    );
    const result = validateImageFile(tooBig);
    expect(result.ok).toBe(false);
    expect((result as { code: "too-large" }).code).toBe("too-large");
    expect((result as { message: string }).message).toBe("File too large. Maximum 10 MB.");
  });

  it("accepts a file exactly at 10 MB", () => {
    const atLimit = new File([new Uint8Array(10 * 1024 * 1024)], "limit.jpg", {
      type: "image/jpeg",
    });
    const result = validateImageFile(atLimit);
    expect(result.ok).toBe(true);
  });

  it("rejects unsupported formats by MIME type", () => {
    const file = new File([new Uint8Array([1, 2, 3])], "photo.gif", {
      type: "image/gif",
    });
    const result = validateImageFile(file);
    expect(result.ok).toBe(false);
    expect((result as { code: "bad-format" }).code).toBe("bad-format");
    expect((result as { message: string }).message).toBe("Unsupported format. Use JPEG, PNG, or WebP.");
  });

  it("rejects non-image files", () => {
    const file = new File([new Uint8Array([1, 2, 3])], "notes.txt", {
      type: "text/plain",
    });
    const result = validateImageFile(file);
    expect(result.ok).toBe(false);
    expect((result as { code: "bad-format" }).code).toBe("bad-format");
  });

  it("falls back to the file extension when MIME type is missing", () => {
    const noType = new File([new Uint8Array([1, 2, 3])], "photo.webp");
    const result = validateImageFile(noType);
    expect((result as { ok: true }).ok).toBe(true);

    const badExt = new File([new Uint8Array([1, 2, 3])], "photo.bmp");
    const result2 = validateImageFile(badExt);
    expect(result2.ok).toBe(false);
    expect((result2 as { code: "bad-format" }).code).toBe("bad-format");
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
