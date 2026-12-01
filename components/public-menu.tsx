import Image from "next/image";
import { cn } from "@/lib/utils";
import type { PublicMenu, PublicMenuCategory } from "@/app/lib/public-menu/menu";
import {
  MENU_NOT_FOUND_COPY,
  POWERED_BY,
  PUBLISHED_EMPTY_BODY,
  PUBLISHED_EMPTY_TITLE,
  UPDATED_LABEL,
  type MenuNotFoundKind,
} from "@/app/lib/public-menu/copy";
import { formatPrice, tagLabel } from "@/app/lib/public-menu/format";
import { MAED_MARK } from "@/app/lib/public-menu/mark";

function MaedMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={MAED_MARK.viewBox}
      width={MAED_MARK.size}
      height={MAED_MARK.size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="5" y="5" width="38" height="38" rx="12" fill={MAED_MARK.background} />
      {MAED_MARK.paths.map((path) => (
        <path
          key={path}
          d={path}
          stroke={MAED_MARK.stroke}
          strokeWidth="3"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

function MenuHeader({ menu }: { menu: PublicMenu }) {
  const cover = menu.coverUrl;
  const logo = menu.logoUrl;
  const instagramHref = menu.instagram?.startsWith("http")
    ? menu.instagram
    : `https://instagram.com/${menu.instagram ?? ""}`;

  return (
    <header className="w-full">
      <div className="relative h-36 w-full overflow-hidden bg-paper-dark sm:h-44">
        {cover ? (
          <Image
            src={cover}
            alt={`${menu.name} cover`}
            fill
            priority
            sizes="(max-width: 640px) 100vw, 720px"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,#fdf3e3,transparent_60%),radial-gradient(circle_at_80%_80%,#fdede8,transparent_55%)]" />
        )}
      </div>

      <div className="px-4">
        <div className="-mt-8 mb-3 inline-flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-paper bg-surface shadow-sm">
          {logo ? (
            <Image
              src={logo}
              alt={`${menu.name} logo`}
              width={64}
              height={64}
              sizes="64px"
              className="h-full w-full object-cover"
            />
          ) : (
            <MaedMark className="h-10 w-10" />
          )}
        </div>

        <h1 className="break-words font-heading text-3xl leading-tight text-coffee sm:text-4xl">
          {menu.name}
        </h1>

        {(menu.address || menu.phone || menu.instagram) && (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-coffee-light">
            {menu.address && <li className="max-w-full break-words">{menu.address}</li>}
            {menu.phone && (
              <li>
                <a className="inline-flex min-h-11 items-center" href={`tel:${menu.phone}`}>
                  {menu.phone}
                </a>
              </li>
            )}
            {menu.instagram && (
              <li>
                <a
                  className="inline-flex min-h-11 items-center"
                  href={instagramHref}
                  rel="noreferrer"
                  target="_blank"
                >
                  {menu.instagram.startsWith("@") ? menu.instagram : `@${menu.instagram}`}
                </a>
              </li>
            )}
          </ul>
        )}
      </div>
    </header>
  );
}

function MenuFooter({ updatedAt }: { updatedAt: Date }) {
  const updated = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(updatedAt);

  return (
    <footer className="mt-10 border-t border-[var(--maed-border)] px-4 py-6 text-center text-sm text-coffee-light">
      <p>
        {UPDATED_LABEL} {updated}
      </p>
      <p className="mt-1 font-medium">{POWERED_BY}</p>
    </footer>
  );
}

function CategoryChips({
  categories,
  preview,
}: {
  categories: PublicMenuCategory[];
  preview?: boolean;
}) {
  return (
    <nav
      aria-label="Menu categories"
      className={`sticky z-20 mt-6 border-y border-[var(--maed-border)] bg-paper/95 backdrop-blur ${
        preview ? "top-12" : "top-0"
      }`}
    >
      <ul className="flex flex-wrap gap-2 px-4 py-2">
        {categories.map((category) => (
          <li key={category.id} className="shrink-0">
            <a
              href={`#category-${category.id}`}
              className="inline-flex min-h-11 items-center rounded-full border border-[var(--maed-border)] bg-surface px-4 text-sm font-medium text-coffee-light no-underline hover:border-accent-dark hover:text-accent-dark"
            >
              {category.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ItemCard({ item }: { item: PublicMenuCategory["items"][number] }) {
  return (
    <article className="relative flex gap-3 py-4">
      {item.photoUrl && (
        <Image
          src={item.photoUrl}
          alt={item.name}
          width={96}
          height={96}
          sizes="96px"
          className="aspect-square h-24 w-24 shrink-0 rounded-xl border border-[var(--maed-border)] object-cover"
        />
      )}

      <div
        className={cn(
          "min-w-0 flex-1",
          !item.isAvailable && "opacity-[0.58]",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="break-words font-heading text-lg leading-snug text-coffee">
            {item.name}
          </h3>
          <span className="shrink-0 whitespace-nowrap font-heading text-lg font-semibold text-accent-dark">
            {formatPrice(item.priceSantim)}
          </span>
        </div>

        {item.description && (
          <p className="mt-1 break-words text-sm leading-relaxed text-coffee-light">
            {item.description}
          </p>
        )}

        {item.tags.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-secondary-light px-2.5 py-1 text-xs font-medium text-secondary-ink"
              >
                {tagLabel(tag)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!item.isAvailable && (
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md border border-sold-out bg-paper/90 px-2.5 py-1 text-[10.5px] font-bold whitespace-nowrap text-sold-out">
          Sold out
        </span>
      )}
    </article>
  );
}

export function PublicMenu({
  menu,
  preview = false,
}: {
  menu: PublicMenu;
  preview?: boolean;
}) {
  return (
    <div className="min-h-dvh bg-paper">
      <main className="mx-auto w-full max-w-[720px] pb-2">
        <MenuHeader menu={menu} />
        <CategoryChips categories={menu.categories} preview={preview} />

        {menu.categories.map((category) => (
          <section
            key={category.id}
            id={`category-${category.id}`}
            className="scroll-mt-24 px-4 pt-8"
          >
            <h2 className="font-heading text-2xl text-coffee">{category.name}</h2>
            {category.description && (
              <p className="mt-1 break-words text-sm text-coffee-light">
                {category.description}
              </p>
            )}
            <ul className="mt-2 divide-y divide-[var(--maed-border)]">
              {category.items.map((item) => (
                <li key={item.id}>
                  <ItemCard item={item} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        <MenuFooter updatedAt={menu.updatedAt} />
      </main>
    </div>
  );
}

export function PublishedEmpty({ menu }: { menu: PublicMenu }) {
  return (
    <div className="min-h-dvh bg-paper">
      <main className="mx-auto w-full max-w-[720px]">
        <MenuHeader menu={menu} />
        <section className="px-4 py-12 text-center">
          <h2 className="font-heading text-2xl text-coffee">
            {PUBLISHED_EMPTY_TITLE}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-coffee-light">
            {PUBLISHED_EMPTY_BODY}
          </p>
        </section>
        <MenuFooter updatedAt={menu.updatedAt} />
      </main>
    </div>
  );
}

export function PublicMenuNotFound({ kind }: { kind: MenuNotFoundKind }) {
  const { title, body } = MENU_NOT_FOUND_COPY[kind];

  return (
    <div className="min-h-dvh bg-paper">
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-12">
        <div className="flex items-center gap-2 font-heading text-xl text-coffee">
          <MaedMark className="h-11 w-11" />
          maed
        </div>
        <h1 className="mt-8 font-heading text-3xl leading-tight text-coffee">
          {title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-coffee-light">{body}</p>
      </main>
      <footer className="border-t border-[var(--maed-border)] px-4 py-6 text-center text-sm text-coffee-light">
        {POWERED_BY}
      </footer>
    </div>
  );
}

export function MenuSkeleton() {
  return (
    <div className="min-h-dvh bg-paper" aria-busy="true" aria-label="Loading menu">
      <div className="mx-auto w-full max-w-[720px]">
        <div className="h-36 w-full animate-pulse bg-paper-dark sm:h-44" />
        <div className="space-y-3 px-4 py-5">
          <div className="h-8 w-2/3 animate-pulse rounded bg-paper-dark" />
          <div className="flex gap-2">
            <div className="h-11 w-24 animate-pulse rounded-full bg-paper-dark" />
            <div className="h-11 w-20 animate-pulse rounded-full bg-paper-dark" />
          </div>
          <div className="h-24 w-full animate-pulse rounded bg-paper-dark" />
          <div className="h-24 w-full animate-pulse rounded bg-paper-dark" />
          <div className="h-24 w-full animate-pulse rounded bg-paper-dark" />
        </div>
      </div>
    </div>
  );
}
