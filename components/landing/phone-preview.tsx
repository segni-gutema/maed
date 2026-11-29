import Image from "next/image";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/app/lib/public-menu/format";

type PreviewItem = {
  name: string;
  priceSantim: number;
  photoUrl?: string;
  soldOut?: boolean;
  tag?: string;
};

const CATEGORIES = ["Breakfast", "Mains", "Vegetarian", "Drinks"];

const ITEMS: PreviewItem[] = [
  {
    name: "Doro Wat / ዶሮ ወጥ",
    priceSantim: 42_000,
    photoUrl: "/demo/doro-wat.webp",
    tag: "Spicy",
  },
  {
    name: "Kitfo / ክትፎ",
    priceSantim: 38_000,
    soldOut: true,
  },
  {
    name: "Tibs / ጥብስ",
    priceSantim: 35_000,
    photoUrl: "/demo/tibs.webp",
  },
  {
    name: "Misir Wat / ምስር ወጥ",
    priceSantim: 17_000,
    photoUrl: "/demo/misir-wat.webp",
  },
];

/**
 * A small, honest preview of the real public menu template. Content mirrors
 * the seeded Selam Kitchen demo so the landing page never shows a fictional
 * layout the product does not render.
 */
export function PhonePreview({ priority = false }: { priority?: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-[15.5rem] rounded-[2.1rem] border-[5px] border-coffee bg-coffee shadow-[0_26px_60px_rgba(31,26,23,0.24)]">
      <div className="absolute left-1/2 top-1.5 z-10 h-1 w-12 -translate-x-1/2 rounded-full bg-paper/35" />
      <div className="overflow-hidden rounded-[1.7rem] bg-paper">
        <div className="relative h-24 overflow-hidden">
          <Image
            src="/demo/doro-wat.webp"
            alt=""
            fill
            priority={priority}
            sizes="(max-width: 640px) 180px, 260px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-t from-coffee/70 via-coffee/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-3 text-paper">
            <p className="font-display text-lg leading-none">Selam Kitchen</p>
            <p className="mt-1 font-ethiopic text-[10px] leading-none text-paper/85">
              ሰላም ኩሽና
            </p>
          </div>
        </div>

        <div className="px-3 pb-3 pt-2.5">
          <div className="flex gap-1.5 overflow-hidden">
            {CATEGORIES.map((category, index) => (
              <span
                key={category}
                className={cn(
                  "shrink-0 rounded-full border px-2 py-1 text-[8px] font-medium",
                  index === 0
                    ? "border-accent-dark bg-accent-light text-accent-dark"
                    : "border-[var(--maed-border)] bg-surface text-coffee-light",
                )}
              >
                {category}
              </span>
            ))}
          </div>

          <div className="mt-2.5 flex flex-col divide-y divide-[var(--maed-border)]">
            {ITEMS.map((item) => (
              <div key={item.name} className="flex gap-2 py-2 first:pt-1 last:pb-0">
                {item.photoUrl ? (
                  <Image
                    src={item.photoUrl}
                    alt=""
                    width={40}
                    height={40}
                    sizes="40px"
                    className="size-10 shrink-0 rounded-lg border border-[var(--maed-border)] object-cover"
                  />
                ) : (
                  <div
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-dashed border-[var(--maed-border-strong)] bg-paper-dark text-[8px] text-coffee-light"
                    aria-hidden="true"
                  >
                    {item.soldOut ? "—" : "maed"}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-1.5">
                    <p
                      className={cn(
                        "line-clamp-2 text-[9px] font-medium leading-tight text-coffee",
                        item.soldOut && "text-sold-out",
                      )}
                    >
                      {item.name}
                    </p>
                    <p
                      className={cn(
                        "shrink-0 text-[9px] font-semibold leading-tight text-accent-dark",
                        item.soldOut && "text-sold-out",
                      )}
                    >
                      {formatPrice(item.priceSantim)}
                    </p>
                  </div>
                  {item.tag && (
                    <span className="mt-1 inline-block rounded-full bg-secondary-light px-1.5 py-0.5 text-[7px] font-medium text-secondary-ink">
                      {item.tag}
                    </span>
                  )}
                  {item.soldOut && (
                    <span className="mt-1 inline-block text-[7px] font-semibold uppercase tracking-wide text-sold-out">
                      Sold out
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
