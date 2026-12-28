import { CATEGORY_CONFIG, getCategoryGroups, getSubCategoryLabel } from "@/constants/categoryConfig";
import { getDisplayPrice } from "@/constants/auction";
import { PUBLIC_AD_SELECT_REST } from "@/lib/public-ads";
import { normalizeSupabaseProjectUrl } from "@/lib/supabase-url";
import { clipDescription } from "@/lib/seo";
import type { AdWithAuction } from "@/lib/auction";
import type { HomeAd } from "@/lib/home-feed";

const supabaseUrl = normalizeSupabaseProjectUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

function restHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: supabaseAnonKey,
    Authorization: `Bearer ${supabaseAnonKey}`,
    Accept: "application/json",
    ...extra,
  };
}

function configured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export type SitemapAd = { id: string; created_at: string };

export async function fetchPublicAd(id: string): Promise<AdWithAuction | null> {
  if (!configured() || !id) return null;
  const url =
    `${supabaseUrl}/rest/v1/ads` +
    `?select=${PUBLIC_AD_SELECT_REST}&id=eq.${encodeURIComponent(id)}&status=eq.active&limit=1`;
  const res = await fetch(url, { headers: restHeaders(), next: { revalidate: 300 } });
  if (!res.ok) return null;
  const rows = (await res.json()) as AdWithAuction[];
  return rows[0] ?? null;
}

export async function fetchSitemapAds(): Promise<SitemapAd[]> {
  if (!configured()) return [];
  const url =
    `${supabaseUrl}/rest/v1/ads` +
    `?select=id,created_at&status=eq.active&marked_sold_at=is.null&order=created_at.desc&limit=1000`;
  const res = await fetch(url, { headers: restHeaders(), next: { revalidate: 3600 } });
  if (!res.ok) return [];
  return (await res.json()) as SitemapAd[];
}

export async function fetchSearchListings(input: {
  q?: string;
  mainCat?: string;
  subCat?: string;
  auctions?: boolean;
  limit?: number;
}): Promise<HomeAd[]> {
  if (!configured()) return [];
  const params = new URLSearchParams();
  params.set("select", PUBLIC_AD_SELECT_REST);
  params.set("status", "eq.active");
  params.set("marked_sold_at", "is.null");
  params.set("order", "created_at.desc");
  params.set("limit", String(input.limit ?? 24));
  if (input.auctions) params.set("listing_type", "eq.auction");
  else params.set("or", "(listing_type.eq.fixed,listing_type.is.null)");

  if (input.subCat) {
    params.set("category_slug", `eq.${input.subCat}`);
  } else if (input.mainCat) {
    const subs = getCategoryGroups()[input.mainCat] ?? [];
    if (subs.length) params.set("category_slug", `in.(${subs.join(",")})`);
  }

  const term = (input.q ?? "").replace(/[%_,.()]/g, " ").replace(/\s+/g, " ").trim();
  if (term) {
    const keyword = `title.ilike.*${term}*,description.ilike.*${term}*,location.ilike.*${term}*`;
    const existing = params.get("or");
    if (existing) {
      params.delete("or");
      params.set("and", `(or${existing},or(${keyword}))`);
    } else {
      params.set("or", `(${keyword})`);
    }
  }

  const res = await fetch(`${supabaseUrl}/rest/v1/ads?${params.toString()}`, {
    headers: restHeaders(),
    next: { revalidate: 120 },
  });
  if (!res.ok) return [];
  return (await res.json()) as HomeAd[];
}

export function listingSeo(ad: AdWithAuction): { title: string; description: string; path: string } {
  const price = getDisplayPrice(ad).toLocaleString("en-EG");
  const category = ad.category_slug ? getSubCategoryLabel(ad.category_slug) : "";
  const bits = [ad.title, ad.location, category, `${price} EGP`].filter(Boolean);
  const description = clipDescription(
    ad.description?.trim() ? `${bits.join(" · ")}. ${ad.description}` : bits.join(" · ")
  );
  return {
    title: ad.title,
    description,
    path: `/product/${ad.id}`,
  };
}

export function categoryLabel(mainCat: string, subCat: string): string {
  if (subCat) return getSubCategoryLabel(subCat) || subCat;
  return CATEGORY_CONFIG.find((cat) => cat.slug === mainCat)?.name || "";
}

export function searchPath(input: { q?: string; mainCat?: string; subCat?: string }): string {
  const params = new URLSearchParams();
  if (input.mainCat) params.set("main_cat", input.mainCat);
  if (input.subCat) params.set("sub_cat", input.subCat);
  if (input.q) params.set("q", input.q);
  const qs = params.toString();
  return qs ? `/search?${qs}` : "/search";
}
