import type { MetadataRoute } from "next";
import { CATEGORY_CONFIG } from "@/constants/categoryConfig";
import { fetchSitemapAds } from "@/lib/seo-ads";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/search"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/about"), lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/contact"), lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/pricing"), lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/terms"), lastModified: now, changeFrequency: "weekly", priority: 0.4 },
    { url: absoluteUrl("/privacy"), lastModified: now, changeFrequency: "weekly", priority: 0.4 },
  ];

  for (const category of CATEGORY_CONFIG) {
    pages.push({
      url: absoluteUrl(`/search?main_cat=${category.slug}`),
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    });
  }

  const ads = await fetchSitemapAds();
  for (const ad of ads) {
    pages.push({
      url: absoluteUrl(`/product/${ad.id}`),
      lastModified: ad.created_at ? new Date(ad.created_at) : now,
      changeFrequency: "daily",
      priority: 0.7,
    });
  }

  return pages;
}
