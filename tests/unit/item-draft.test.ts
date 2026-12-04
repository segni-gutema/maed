import { afterEach, describe, expect, it } from "vitest";
import {
  clearItemDraft,
  ITEM_DRAFT_PREFIX,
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

  it("round-trips only the dirty fields", () => {
    installWindow();
    const key = itemDraftKey({ itemId: "item-1", categoryId: "cat-1" });

    saveItemDraft(key, {
      name: "Kitfo",
      description: "Hand-minced beef",
      photoUrl: "https://example.test/photo.webp",
      tags: ["spicy"],
    });

    expect(readItemDraft(key)).toEqual({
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
});
