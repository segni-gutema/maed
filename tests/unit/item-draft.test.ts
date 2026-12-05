import { afterEach, describe, expect, it } from "vitest";
import {
  clearAllItemDrafts,
  clearItemDraft,
  ITEM_DRAFT_KEY_PREFIX,
  ITEM_DRAFT_PREFIX,
  isAllowedPhotoUrl,
  itemDraftKey,
  readItemDraft,
  saveItemDraft,
} from "@/lib/item-draft";

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.store.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

type WindowOverride = { window?: { sessionStorage: Storage } };

function installWindow(): MemoryStorage {
  const sessionStorage = new MemoryStorage();
  (globalThis as unknown as WindowOverride).window = { sessionStorage };
  return sessionStorage;
}

afterEach(() => {
  delete (globalThis as unknown as WindowOverride).window;
});

describe("item drafts", () => {
  it("keys edit and new drafts by item and form", () => {
    expect(itemDraftKey({ itemId: "item-1", categoryId: "cat-1" })).toBe(
      `${ITEM_DRAFT_PREFIX}item-editor:item:item-1`,
    );
    expect(itemDraftKey({ categoryId: "cat-1" })).toBe(
      `${ITEM_DRAFT_PREFIX}item-editor:new:cat-1`,
    );
  });

  it("validates photo URLs by protocol and host", () => {
    expect(isAllowedPhotoUrl(null)).toBe(true);
    expect(isAllowedPhotoUrl("https://example.test/photo.webp", ["https://example.test"])).toBe(true);
    expect(
      isAllowedPhotoUrl(
        "https://store1.public.blob.vercel-storage.com/x.webp",
      ),
    ).toBe(true);
    expect(isAllowedPhotoUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedPhotoUrl("data:text/html,x")).toBe(false);
    expect(isAllowedPhotoUrl("//evil.com/x.webp")).toBe(false);
    expect(isAllowedPhotoUrl("/relative.webp")).toBe(false);
    expect(isAllowedPhotoUrl("https://evil.test/x.webp", ["https://example.test"])).toBe(false);
  });

  it("round-trips only the dirty fields", () => {
    installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });

    saveItemDraft(key, {
      name: "Kitfo",
      description: "Hand-minced beef",
      photoUrl: "https://example.test/photo.webp",
      tags: ["spicy"],
    });

    expect(readItemDraft(key, ["https://example.test"])).toEqual({
      name: "Kitfo",
      description: "Hand-minced beef",
      photoUrl: "https://example.test/photo.webp",
      tags: ["spicy"],
    });
  });

  it("ignores corrupt drafts and unknown tags", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ categoryId: "cat-1" });

    sessionStorage.setItem(key, "{not json");
    expect(readItemDraft(key)).toBeNull();

    sessionStorage.setItem(
      key,
      JSON.stringify({
        name: "Salata",
        description: "",
        photoUrl: null,
        tags: ["vegan", "bogus"],
        price: "180",
        isAvailable: false,
      }),
    );
    expect(readItemDraft(key)).toEqual({
      name: "Salata",
      description: "",
      photoUrl: null,
      tags: ["vegan"],
    });
  });

  it("clears a draft without touching other storage", () => {
    const sessionStorage = installWindow();
    const first = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });
    const second = itemDraftKey({ categoryId: "cat-1" });

    saveItemDraft(first, {
      name: "Kitfo",
      description: "",
      photoUrl: null,
      tags: [],
    });
    saveItemDraft(second, {
      name: "Salata",
      description: "",
      photoUrl: null,
      tags: [],
    });
    sessionStorage.setItem("maed:dashboard-toast", "Saved");

    clearItemDraft(first);
    expect(readItemDraft(first)).toBeNull();
    expect(readItemDraft(second)).not.toBeNull();
    expect(sessionStorage.getItem("maed:dashboard-toast")).toBe("Saved");
  });

  it("removes malformed JSON drafts instead of returning them", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });
    sessionStorage.setItem(key, "{not json");

    expect(readItemDraft(key)).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("removes structurally invalid drafts instead of returning them", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });

    sessionStorage.setItem(
      key,
      JSON.stringify({ name: 123, description: "", tags: [] }),
    );
    expect(readItemDraft(key)).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("treats a draft with an unsafe photo URL as corrupt", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });

    for (const unsafe of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "ftp://files.example.test/x.jpg",
      "/etc/passwd",
      "relative/path.webp",
      "//evil.com/x.webp",
      "https://evil.example.test/__e2e__/blob/item-photo-1.webp",
    ]) {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          name: "Kitfo",
          description: "",
          photoUrl: unsafe,
          tags: [],
        }),
      );
      expect(readItemDraft(key)).toBeNull();
      expect(sessionStorage.getItem(key)).toBeNull();
    }
  });

  it("restores a valid photo URL on an allowed origin", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });
    const photoUrl = "https://example.test/__e2e__/blob/item-photo-1.webp";

    sessionStorage.setItem(
      key,
      JSON.stringify({
        name: "Kitfo",
        description: "",
        photoUrl,
        tags: ["spicy"],
      }),
    );

    expect(readItemDraft(key, ["https://example.test"])).toEqual({
      name: "Kitfo",
      description: "",
      photoUrl,
      tags: ["spicy"],
    });
    expect(sessionStorage.getItem(key)).not.toBeNull();
  });

  it("accepts Vercel Blob photo hosts without an explicit origin", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });
    const photoUrl =
      "https://store1.public.blob.vercel-storage.com/venues/v1/item-photo-1.webp";

    sessionStorage.setItem(
      key,
      JSON.stringify({ name: "Kitfo", description: "", photoUrl, tags: [] }),
    );

    expect(readItemDraft(key)?.photoUrl).toBe(photoUrl);
  });

  it("drops a photo URL outside the allowed origins", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ categoryId: "cat-1" });
    const origin = "https://app.example.test";

    sessionStorage.setItem(
      key,
      JSON.stringify({
        name: "Kitfo",
        description: "",
        photoUrl: "https://app.example.test/__e2e__/blob/item-photo-1.webp",
        tags: [],
      }),
    );
    expect(
      readItemDraft(key, [origin])?.photoUrl,
    ).toBe("https://app.example.test/__e2e__/blob/item-photo-1.webp");

    sessionStorage.setItem(
      key,
      JSON.stringify({
        name: "Kitfo",
        description: "",
        photoUrl: "https://evil.example.test/__e2e__/blob/item-photo-1.webp",
        tags: [],
      }),
    );
    expect(readItemDraft(key, [origin])).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("never stores or restores price or availability", () => {
    const sessionStorage = installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });

    saveItemDraft(key, {
      name: "Kitfo",
      description: "",
      photoUrl: null,
      tags: [],
    });
    const stored = sessionStorage.getItem(key);
    expect(JSON.parse(stored!)).not.toHaveProperty("price");
    expect(JSON.parse(stored!)).not.toHaveProperty("isAvailable");

    sessionStorage.setItem(
      key,
      JSON.stringify({
        name: "Kitfo",
        description: "",
        photoUrl: null,
        tags: [],
        price: "180",
        isAvailable: false,
      }),
    );
    expect(readItemDraft(key)).toEqual({
      name: "Kitfo",
      description: "",
      photoUrl: null,
      tags: [],
    });
  });

  it("clears all item drafts while preserving unrelated storage", () => {
    const sessionStorage = installWindow();
    const first = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });
    const second = itemDraftKey({ categoryId: "cat-1" });

    saveItemDraft(first, { name: "Kitfo", description: "", photoUrl: null, tags: [] });
    saveItemDraft(second, { name: "Salata", description: "", photoUrl: null, tags: [] });
    sessionStorage.setItem("maed:dashboard-toast", "Saved");
    sessionStorage.setItem("maed:other-app-key", "value");

    clearAllItemDrafts();

    expect(readItemDraft(first)).toBeNull();
    expect(readItemDraft(second)).toBeNull();
    expect(sessionStorage.getItem("maed:dashboard-toast")).toBe("Saved");
    expect(sessionStorage.getItem("maed:other-app-key")).toBe("value");

    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index);
      expect(key?.startsWith(ITEM_DRAFT_KEY_PREFIX)).toBe(false);
    }
  });
});
