"use client";

import Image from "next/image";
import Link from "next/link";
import { Info, Plus, UtensilsCrossed } from "lucide-react";
import type { ItemTagValue } from "@/app/db/schema/menu";
import { formatPrice } from "@/app/lib/public-menu/format";
import { emptyCopy, itemCopy } from "@/lib/copy";
import { itemMeta } from "@/lib/item";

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
  items: MenuItemRow[];
};

/**
 * Dish rows mirror the approved prototype: a thumbnail, name, availability and
 * tags, a price button, and an availability switch. Inline price/availability
 * editing is #11, so both controls open the dish editor today.
 */
export function MenuItems({ categoryId, categoryName, items }: Props) {
  const addHref = `/dashboard/menu/${categoryId}/new`;
  const empty = emptyCopy.noItems(categoryName);

  return (
    <>
      {items.length > 0 ? (
        <div className="rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5">
          {items.map((row) => {
            const href = `/dashboard/menu/${categoryId}/${row.id}`;
            return (
              <div
                key={row.id}
                className={`flex items-center gap-2.5 border-b border-[var(--maed-border)] py-3 last:border-b-0 ${
                  row.isAvailable ? "" : "opacity-70"
                }`}
              >
                <Link href={href} className="flex min-w-0 flex-1 items-center gap-2.5">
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
                        className="size-full object-cover"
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

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Link
                    href={href}
                    aria-label={`Edit price for ${row.name}`}
                    className="min-h-[34px] rounded-lg border border-dashed border-[var(--maed-border-strong)] bg-[var(--maed-paper)] px-2.5 py-2 text-[12.5px] font-bold whitespace-nowrap text-[var(--maed-coffee)] active:border-[var(--maed-accent)] active:bg-[var(--maed-accent-light)]"
                  >
                    {formatPrice(row.priceSantim)}
                  </Link>
                  <Link
                    href={href}
                    role="switch"
                    aria-checked={row.isAvailable}
                    aria-label={
                      row.isAvailable
                        ? `Mark ${row.name} sold out`
                        : `Mark ${row.name} available`
                    }
                    className={`relative h-7 w-[46px] rounded-full transition-colors ${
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
                  </Link>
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

      {items.length > 0 ? (
        <Link
          href={addHref}
          aria-label={empty.action}
          className="fixed right-4 bottom-[calc(78px+env(safe-area-inset-bottom))] z-30 inline-flex min-h-12 items-center gap-1.5 rounded-full bg-[var(--maed-accent-dark)] px-4 text-[13.5px] font-semibold text-white shadow-[0_6px_18px_rgba(31,26,23,0.22)] hover:bg-[#a33218] md:right-[max(1rem,calc((100vw-48rem)/2))]"
        >
          <Plus className="size-[17px]" aria-hidden />
          {empty.action}
        </Link>
      ) : null}
    </>
  );
}
