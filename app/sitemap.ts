import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublishedSlugs } from "@/app/lib/public-menu/menu";
import { siteUrl } from "@/app/lib/public-menu/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const published = await getPublishedSlugs();
  const origin = siteUrl();

  return published.map(({ slug, updatedAt }) => ({
    url: `${origin}/m/${slug}`,
    lastModified: updatedAt,
    changeFrequency: "daily",
    priority: 0.7,
  }));
}
