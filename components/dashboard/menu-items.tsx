"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertCircle, Info, Plus, UtensilsCrossed } from "lucide-react";
import {
  setItemAvailabilityAction,
  setItemPriceAction,
} from "@/app/dashboard/menu/[categoryId]/actions";
import type { ItemTagValue } from "@/app/db/schema/menu";
import { DashboardToast } from "@/components/dashboard/flash-toast";
import { formatPrice } from "@/app/lib/public-menu/format";
import { emptyCopy, itemCopy } from "@/lib/copy";
import { formatPriceInput, itemMeta, parseItemPrice } from "@/lib/item";

export type MenuItemRow = {
  id: string;
  name: string;
  description: string | null;
  priceSantim: number;
  photoUrl: string | null;
  isAvailable: boolean;
  tags: ItemTagValue[];
};

type Props = {
  categoryId: string;
  categoryName: string;
  published: boolean;
  items: MenuItemRow[];
};

type Toast = { message: string; error?: boolean };

function itemsFingerprint(items: MenuItemRow[]): string {
  return items
    .map((item) =>
      [
        item.id,
        item.name,
        item.priceSantim,
        item.isAvailable,
        item.photoUrl,
        item.tags.join(","),
      ].join(":"),
    )
    .join("|");
}

/**
 * Dish rows mirror the approved prototype: a thumbnail, name, availability and
 * tags, an inline price that saves on blur or Enter, and an availability
 * switch that saves instantly. Both instant actions are optimistic and roll
 * back on failure; neither takes part in the editor's dirty guard.
 */
export function MenuItems({ categoryId, categoryName, published, items }: Props) {
  const source = itemsFingerprint(items);
  const [rows, setRows] = useState<MenuItemRow[]>(items);
  const [syncedSource, setSyncedSource] = useState(source);
  const [priceEditId, setPriceEditId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [priceError, setPriceError] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const priceInputRef = useRef<HTMLInputElement | null>(null);
  const cancelledRef = useRef(false);
  const priceInFlightRef = useRef<Set<string>>(new Set());
  const availabilityInFlightRef = useRef<Set<string>>(new Set());

  const addHref = `/dashboard/menu/${categoryId}/new`;
  const empty = emptyCopy.noItems(categoryName);

  // Server refreshes (navigation, revalidation) replace the optimistic rows.
  if (source !== syncedSource) {
    setSyncedSource(source);
    setRows(items);
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!priceEditId) return;
    priceInputRef.current?.focus();
    priceInputRef.current?.select();
  }, [priceEditId]);

  function beginPriceEdit(row: MenuItemRow) {
    if (priceInFlightRef.current.has(row.id)) return;
    cancelledRef.current = false;
    setPriceError(null);
    setPriceDraft(formatPriceInput(row.priceSantim));
    setPriceEditId(row.id);
  }

  function closePriceEdit() {
    setPriceEditId(null);
    setPriceError(null);
  }

  function patchRow(rowId: string, patch: Partial<MenuItemRow>) {
    setRows((current) =>
      current.map((entry) =>
        entry.id === rowId ? { ...entry, ...patch } : entry,
      ),
    );
  }

  async function commitPrice(rowId: string) {
    if (priceInFlightRef.current.has(rowId)) return;
    const row = rows.find((current) => current.id === rowId);
    if (!row) return;

    const parsed = parseItemPrice(priceDraft);
    if (!parsed.ok) {
      setPriceError({ id: rowId, message: parsed.message });
      return;
    }

    closePriceEdit();
    if (parsed.santim === row.priceSantim) return;

    const previous = row.priceSantim;
    priceInFlightRef.current.add(rowId);
    patchRow(rowId, { priceSantim: parsed.santim });

    try {
      const result = await setItemPriceAction(rowId, priceDraft);
      if (!result.ok) {
        patchRow(rowId, { priceSantim: previous });
        setToast({ message: result.error, error: true });
        return;
      }
      patchRow(rowId, { priceSantim: result.santim });
      setToast({ message: itemCopy.priceUpdated(published) });
    } catch {
      patchRow(rowId, { priceSantim: previous });
      setToast({ message: itemCopy.savingError, error: true });
    } finally {
      priceInFlightRef.current.delete(rowId);
    }
  }

  async function toggleAvailability(row: MenuItemRow) {
    if (availabilityInFlightRef.current.has(row.id)) return;
    const next = !row.isAvailable;
    const previous = row.isAvailable;
    availabilityInFlightRef.current.add(row.id);
    patchRow(row.id, { isAvailable: next });

    try {
      const result = await setItemAvailabilityAction(row.id, next);
      if (!result.ok) {
        patchRow(row.id, { isAvailable: previous });
        setToast({ message: result.error, error: true });
        return;
      }
      setToast({
        message: next ? itemCopy.markedAvailable : itemCopy.markedSoldOut,
      });
    } catch {
      patchRow(row.id, { isAvailable: previous });
      setToast({ message: itemCopy.savingError, error: true });
    } finally {
      availabilityInFlightRef.current.delete(row.id);
    }
  }

  return (
    <>
      {rows.length > 0 ? (
        <div className="rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5">
          {rows.map((row) => {
            const href = `/dashboard/menu/${categoryId}/${row.id}`;
            const editingPrice = priceEditId === row.id;
            const error = priceError?.id === row.id ? priceError.message : null;

            return (
              <div
                key={row.id}
                className="flex items-center gap-2.5 border-b border-[var(--maed-border)] py-3 last:border-b-0"
              >
                <Link
                  href={href}
                  className={`flex min-w-0 flex-1 items-center gap-2.5 ${
                    row.isAvailable ? "" : "opacity-[0.62]"
                  }`}
                >
                  <span
                    className="grid size-[54px] shrink-0 place-items-center overflow-hidden rounded-xl bg-[radial-gradient(circle_at_28%_18%,#fdf3e3,transparent_58%),radial-gradient(circle_at_82%_82%,#fdede8,transparent_55%)] bg-[var(--maed-paper-dark)] font-[family-name:var(--font-display)] text-[21px] font-bold text-[var(--maed-sold-out)]"
                    aria-hidden
                  >
                    {row.photoUrl ? (
                      <Image
                        src={row.photoUrl}
                        alt=""
                        width={54}
                        height={54}
                        unoptimized
                        className="aspect-square size-full object-cover"
                      />
                    ) : (
                      row.name.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span
                      className={`truncate text-sm font-semibold ${
                        row.isAvailable
                          ? ""
                          : "line-through decoration-1 decoration-[var(--maed-sold-out)]"
                      }`}
                    >
                      {row.name}
                    </span>
                    <span className="text-[11.5px] leading-[1.3] text-[var(--maed-muted)]">
                      {itemMeta(row.isAvailable, row.tags)}
                    </span>
                  </span>
                </Link>

                <div className="flex shrink-0 flex-col items-end gap-[7px]">
                  {editingPrice ? (
                    <div className="flex flex-col items-end gap-1">
                      <input
                        ref={priceInputRef}
                        type="text"
                        inputMode="decimal"
                        value={priceDraft}
                        onChange={(event) => setPriceDraft(event.target.value)}
                        onBlur={() => {
                          if (cancelledRef.current) {
                            cancelledRef.current = false;
                            return;
                          }
                          void commitPrice(row.id);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            void commitPrice(row.id);
                          } else if (event.key === "Escape") {
                            event.preventDefault();
                            cancelledRef.current = true;
                            closePriceEdit();
                          }
                        }}
                        aria-label={`Price for ${row.name}`}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `price-error-${row.id}` : undefined}
                        className={`h-11 w-[86px] rounded-lg border-[1.5px] bg-[var(--maed-surface)] px-1.5 text-[13px] font-semibold text-[var(--maed-coffee)] outline-none ${
                          error
                            ? "border-[var(--maed-danger)]"
                            : "border-[var(--maed-accent)] focus:shadow-[0_0_0_3px_var(--maed-accent-light)]"
                        }`}
                      />
                      {error ? (
                        <span
                          id={`price-error-${row.id}`}
                          className="flex max-w-[140px] items-start gap-1 text-right text-[10.5px] leading-[1.25] text-[var(--maed-danger)]"
                        >
                          <AlertCircle
                            className="mt-px size-3 shrink-0"
                            aria-hidden
                          />
                          {error}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => beginPriceEdit(row)}
                      aria-label={`Edit price for ${row.name}`}
                      className="min-h-11 rounded-lg border border-dashed border-[var(--maed-border-strong)] bg-[var(--maed-paper)] px-2.5 py-2 text-[12.5px] font-bold whitespace-nowrap text-[var(--maed-coffee)] active:border-[var(--maed-accent)] active:bg-[var(--maed-accent-light)]"
                    >
                      {formatPrice(row.priceSantim)}
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.isAvailable}
                    aria-label={
                      row.isAvailable
                        ? `Mark ${row.name} sold out`
                        : `Mark ${row.name} available`
                    }
                    onClick={() => void toggleAvailability(row)}
                    className="relative h-11 w-12 shrink-0"
                  >
                    <span
                      className={`absolute top-1/2 left-1/2 block h-7 w-[46px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${
                        row.isAvailable
                          ? "bg-[var(--maed-live)]"
                          : "bg-[var(--maed-border-strong)]"
                      }`}
                    >
                      <span
                        className={`absolute top-[3px] size-[22px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.22)] transition-all ${
                          row.isAvailable ? "left-[21px]" : "left-[3px]"
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
          <div className="mb-1 grid size-[58px] place-items-center rounded-full bg-[var(--maed-paper-dark)] text-[var(--maed-accent-dark)]">
            <UtensilsCrossed className="size-[27px]" aria-hidden />
          </div>
          <h2 className="font-[family-name:var(--font-display)] text-[22px] font-semibold">
            {empty.title}
          </h2>
          <p className="max-w-[260px] text-[13px] leading-[1.45] text-[var(--maed-muted)]">
            {empty.body}
          </p>
          <Link
            href={addHref}
            className="mt-2 inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-[var(--maed-accent-dark)] px-5 text-[15px] font-semibold text-white hover:bg-[#a33218]"
          >
            <Plus className="size-[17px]" aria-hidden />
            {empty.action}
          </Link>
        </div>
      )}

      <p className="mt-4 flex items-start gap-1.5 text-[11.5px] leading-[1.45] text-[var(--maed-muted)]">
        <Info className="mt-px size-[15px] shrink-0" aria-hidden />
        <span>{itemCopy.listTip}</span>
      </p>

      {rows.length > 0 ? (
        <Link
          href={addHref}
          aria-label={empty.action}
          className="fixed right-4 bottom-[calc(78px+env(safe-area-inset-bottom))] z-30 inline-flex min-h-12 items-center gap-1.5 rounded-full bg-[var(--maed-accent-dark)] px-4 text-[13.5px] font-semibold text-white shadow-[0_6px_18px_rgba(31,26,23,0.22)] hover:bg-[#a33218] md:right-[max(1rem,calc((100vw-48rem)/2))]"
        >
          <Plus className="size-[17px]" aria-hidden />
          {empty.action}
        </Link>
      ) : null}

      {toast ? (
        <DashboardToast message={toast.message} error={toast.error} />
      ) : null}
    </>
  );
}
