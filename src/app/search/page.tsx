import type { Metadata } from "next";
import SearchClient from "./SearchClient";
import { categoryLabel, fetchSearchListings, searchPath } from "@/lib/seo-ads";
import { pageMetadata } from "@/lib/seo";
import type { HomeAd } from "@/lib/home-feed";

export const revalidate = 120;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const params = await searchParams;
  const q = first(params.q).trim();
  const mainCat = first(params.main_cat);
  const subCat = first(params.sub_cat);
  const label = categoryLabel(mainCat, subCat);
  const title = q
    ? `${q} for sale in Egypt`
    : label
      ? `${label} in Egypt`
      : "Search listings";
  const description = q
    ? `Search results for ${q} on Yaddii, Egypt’s classifieds marketplace.`
    : label
      ? `Browse ${label} listings for sale or rent on Yaddii across Egypt.`
      : "Search cars, property, electronics, and more for sale or rent on Yaddii.";
  return pageMetadata({
    title,
    description,
    path: searchPath({ q, mainCat, subCat }),
  });
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  let initialAds: HomeAd[] | null = null;
  try {
    initialAds = await fetchSearchListings({
      q: first(params.q),
      mainCat: first(params.main_cat),
      subCat: first(params.sub_cat),
      auctions: first(params.listings) === "auction",
    });
  } catch {
    initialAds = null;
  }
  return <SearchClient initialAds={initialAds} />;
}
