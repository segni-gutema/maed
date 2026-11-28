import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  MenuSkeleton,
  PublishedEmpty,
  PublicMenu,
} from "@/components/public-menu";
import {
  getPublishedMenu,
  type PublicMenu as PublicMenuData,
} from "@/app/lib/public-menu/menu";
import { siteUrl } from "@/app/lib/public-menu/site-url";

type MenuPageProps = PageProps<"/m/[slug]">;

export async function generateMetadata({
  params,
}: MenuPageProps): Promise<Metadata> {
  const { slug } = await params;
  const menu = await getPublishedMenu(slug);
  const origin = siteUrl();

  if (!menu) {
    return {
      robots: { index: false, follow: false },
      title: "Menu unavailable | maed",
    };
  }

  const canonical = `${origin}/m/${menu.slug}`;
  const image = menu.coverUrl ?? menu.logoUrl ?? `${origin}/default-card.svg`;

  return {
    metadataBase: new URL(origin),
    title: `${menu.name} | maed menu`,
    description: `Browse the menu from ${menu.name} on maed. No app needed.`,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${menu.name} | maed menu`,
      description: `Browse the menu from ${menu.name} on maed. No app needed.`,
      url: canonical,
      type: "website",
      images: [{ url: image, width: 1200, height: 630, alt: menu.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${menu.name} | maed menu`,
      description: `Browse the menu from ${menu.name} on maed.`,
      images: [image],
    },
  };
}

async function MenuContent({ params }: { params: MenuPageProps["params"] }) {
  const { slug } = await params;
  const menu: PublicMenuData | null = await getPublishedMenu(slug);

  if (!menu) notFound();

  if (menu.categories.length === 0) return <PublishedEmpty menu={menu} />;
  return <PublicMenu menu={menu} />;
}

export default function MenuPage({ params }: MenuPageProps) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuContent params={params} />
    </Suspense>
  );
}
