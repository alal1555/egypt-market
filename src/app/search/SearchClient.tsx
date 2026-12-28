"use client";

import { useEffect, useState, Suspense, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AdCard from "@/components/AdCard";
import SearchFilters from "@/components/SearchFilters";
import { SlidersHorizontal, X, Gavel, Tag } from "lucide-react";
import { CATEGORY_CONFIG, getAttributesBySlug, getCategoryGroups } from "@/constants/categoryConfig";
import { extractSpecs } from "@/lib/utils";
import { getDisplayPrice } from "@/constants/auction";
import { restCloseExpiredAuctions } from "@/lib/auction";
import { PUBLIC_AD_SELECT } from "@/lib/public-ads";
import { expandSearchTerms, matchingCategorySlugs, textMatchesQuery } from "@/lib/search-query";
import { navigateSearchQuery } from "@/lib/search-navigation";
import { EGYPT_GOVERNORATES, findGovernorate, locationSearchTerms, placeLabel } from "@/lib/egypt-locations";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatLocaleDate } from "@/lib/format-date";
import type { HomeAd } from "@/lib/home-feed";

interface Ad {
  id: string; title: string; price: number; location: string; category_slug: string;
  images: string[]; attributes: Record<string, any>; status?: string; created_at: string;
  listing_type?: string;
  auction_current_bid?: number | null;
  auction_bid_count?: number;
  auction_ends_at?: string | null;
  auction_status?: string | null;
  marked_sold_at?: string | null;
  view_count?: number | null;
}

function sanitizeSearchTerm(raw: string) {
  return raw.replace(/[%_,.()]/g, " ").replace(/\s+/g, " ").trim();
}

function buildKeywordFilter(
  raw: string,
  makes: { id: number; name: string }[],
  models: { id: number; name: string }[],
) {
  const term = sanitizeSearchTerm(raw);
  if (!term) return "";
  const variants = expandSearchTerms(term).map(sanitizeSearchTerm).filter(Boolean);
  const parts: string[] = [];
  for (const variant of variants) {
    parts.push(`title.ilike.%${variant}%`, `description.ilike.%${variant}%`, `location.ilike.%${variant}%`);
  }
  const makeIds = makes.filter((make) => variants.some((variant) => textMatchesQuery(make.name, variant))).map((make) => make.id);
  const modelIds = models.filter((model) => variants.some((variant) => textMatchesQuery(model.name, variant))).map((model) => model.id);
  const categorySlugs = matchingCategorySlugs(term);
  if (makeIds.length) parts.push(`attributes->>make_id.in.(${makeIds.join(",")})`);
  if (modelIds.length) parts.push(`attributes->>model_id.in.(${modelIds.join(",")})`);
  if (categorySlugs.length) parts.push(`category_slug.in.(${categorySlugs.join(",")})`);
  return parts.join(",");
}

function locationFilter(governorate: string, city: string) {
  if (!governorate) return "";
  const terms = locationSearchTerms(governorate, city).map(sanitizeSearchTerm).filter(Boolean);
  const parts = city
    ? [`attributes->>city.eq.${city}`]
    : [`attributes->>governorate.eq.${governorate}`];
  for (const term of terms) parts.push(`location.ilike.%${term}%`);
  return parts.join(",");
}

function SearchResults({ initialAds }: { initialAds: HomeAd[] | null }) {
  const searchParams = useSearchParams();

  const query = searchParams.get("q") || "";
  const mainCatFilter = searchParams.get("main_cat") || "";
  const subCatFilter = searchParams.get("sub_cat") || "";
  const listingsMode = searchParams.get("listings") === "auction" ? "auction" : "fixed";
  const sort = searchParams.get("sort") || "newest";
  const minPrice = searchParams.get("min_price") || "";
  const maxPrice = searchParams.get("max_price") || "";
  const governorate = searchParams.get("governorate") || "";
  const city = searchParams.get("city") || "";

  const [ads, setAds] = useState<Ad[]>((initialAds as Ad[] | null) ?? []);
  const [loadedKey, setLoadedKey] = useState<string | null>(initialAds ? "__initial__" : null);
  const initialSearchKeyRef = useRef<string | null>(null);
  const keptInitialAdsRef = useRef((initialAds?.length ?? 0) > 0);
  const [allMakes, setAllMakes] = useState<{ id: number; name: string }[]>([]);
  const [allModels, setAllModels] = useState<{ id: number; name: string; make_id: number }[]>([]);
  const [makesMap, setMakesMap] = useState<Record<number, string>>({});
  const [modelsMap, setModelsMap] = useState<Record<number, string>>({});
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const { t, locale } = useTranslation();

  const subCategoryAttributes = useMemo(() => getAttributesBySlug(subCatFilter), [subCatFilter]);
  const selectedMainCategoryObj = useMemo(() => CATEGORY_CONFIG.find((c) => c.slug === mainCatFilter), [mainCatFilter]);

  useEffect(() => {
    async function fetchMetadata() {
      const [makesRes, modelsRes] = await Promise.all([
        supabase.from("makes").select("id, name").order("name"),
        supabase.from("models").select("id, name, make_id"),
      ]);
      if (makesRes.data) {
        setAllMakes(makesRes.data);
        setMakesMap(Object.fromEntries(makesRes.data.map((m) => [m.id, m.name])));
      }
      if (modelsRes.data) {
        setAllModels(modelsRes.data);
        setModelsMap(Object.fromEntries(modelsRes.data.map((m) => [m.id, m.name])));
      }
    }
    fetchMetadata();
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileFiltersOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileFiltersOpen]);

  const activeAttrs = useMemo(() => {
    const filters: Record<string, string[]> = {};
    subCategoryAttributes.forEach((field) => {
      const val = searchParams.get(field.key);
      if (val) filters[field.key] = val.split(",");
    });
    return filters;
  }, [searchParams, subCategoryAttributes]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (mainCatFilter) count++;
    if (subCatFilter) count++;
    if (query) count++;
    if (minPrice || maxPrice) count++;
    if (governorate) count++;
    if (city) count++;
    if (sort !== "newest") count++;
    count += Object.keys(activeAttrs).length;
    return count;
  }, [mainCatFilter, subCatFilter, query, activeAttrs, minPrice, maxPrice, governorate, city, sort]);

  const searchKey = `${query}|${mainCatFilter}|${subCatFilter}|${listingsMode}|${sort}|${minPrice}|${maxPrice}|${governorate}|${city}|${JSON.stringify(activeAttrs)}`;
  if (initialSearchKeyRef.current === null) initialSearchKeyRef.current = searchKey;
  const loading = loadedKey !== searchKey && loadedKey !== "__initial__";

  const updateURL = (updatedParams: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updatedParams).forEach(([key, value]) => {
      value === null || value === "" ? params.delete(key) : params.set(key, value);
    });
    const qs = params.toString();
    navigateSearchQuery(qs ? `/search?${qs}` : "/search");
  };

  const clearFiltersKeepListingMode = () => {
    const params = new URLSearchParams();
    if (listingsMode === "auction") params.set("listings", "auction");
    const qs = params.toString();
    navigateSearchQuery(qs ? `/search?${qs}` : "/search");
  };

  useEffect(() => {
    let cancelled = false;

    async function executeSearch() {
      await restCloseExpiredAuctions();

      let makes = allMakes;
      let models = allModels;
      if (query && (makes.length === 0 || models.length === 0)) {
        const [makesRes, modelsRes] = await Promise.all([
          supabase.from("makes").select("id, name").order("name"),
          supabase.from("models").select("id, name, make_id"),
        ]);
        if (makesRes.data) makes = makesRes.data;
        if (modelsRes.data) models = modelsRes.data;
      }
      if (cancelled) return;

      let q = supabase.from("ads").select(PUBLIC_AD_SELECT).eq("status", "active").is("marked_sold_at", null);

      if (listingsMode === "auction") {
        q = q.eq("listing_type", "auction");
      } else {
        q = q.or("listing_type.eq.fixed,listing_type.is.null");
      }

      if (subCatFilter) {
        q = q.eq("category_slug", subCatFilter);
      } else if (mainCatFilter) {
        const subs = getCategoryGroups()[mainCatFilter];
        if (subs?.length) q = q.in("category_slug", subs);
      }
      const keywordFilter = buildKeywordFilter(query, makes, models);
      if (keywordFilter) q = q.or(keywordFilter);
      if (minPrice && !Number.isNaN(Number(minPrice))) q = q.gte("price", Number(minPrice));
      if (maxPrice && !Number.isNaN(Number(maxPrice))) q = q.lte("price", Number(maxPrice));
      const placeFilter = locationFilter(governorate, city);
      if (placeFilter) q = q.or(placeFilter);

      Object.entries(activeAttrs).forEach(([key, values]) => {
        if (values.length === 0) return;

        const field = subCategoryAttributes.find((f) => f.key === key);
        const isRangeValue = values.length === 1 && values[0].includes("-");

        if (field?.type === "range" || isRangeValue) {
          const [minStr, maxStr] = values[0].split("-");
          if (minStr !== "" && !isNaN(Number(minStr))) q = q.gte(`attributes->${key}`, Number(minStr));
          if (maxStr !== "" && !isNaN(Number(maxStr))) q = q.lte(`attributes->${key}`, Number(maxStr));
        } else if (field?.type === "text") {
          const term = values[0]?.trim();
          if (term) q = q.ilike(`attributes->>${key}`, `%${term}%`);
        } else if (field?.type === "select" || key === "make_id" || key === "model_id") {
          q = q.in(`attributes->>${key}`, values);
        } else if (values.length === 1) {
          q = q.eq(`attributes->>${key}`, values[0]);
        } else {
          q = q.in(`attributes->>${key}`, values);
        }
      });

      const ordered =
        sort === "price_asc"
          ? q.order("price", { ascending: true })
          : sort === "price_desc"
            ? q.order("price", { ascending: false })
            : q.order("created_at", { ascending: false });

      const { data, error } = await ordered;
      if (cancelled) return;
      if (error) {
        console.error("Search Error:", error);
        const keepInitial = keptInitialAdsRef.current && initialSearchKeyRef.current === searchKey;
        if (!keepInitial) setAds([]);
        setLoadedKey(searchKey);
        return;
      }
      keptInitialAdsRef.current = false;
      setAds(data || []);
      setLoadedKey(searchKey);
    }

    executeSearch().catch((error) => {
      console.error("Search Error:", error);
      if (!cancelled) {
        const keepInitial = keptInitialAdsRef.current && initialSearchKeyRef.current === searchKey;
        if (!keepInitial) setAds([]);
        setLoadedKey(searchKey);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [query, mainCatFilter, subCatFilter, activeAttrs, subCategoryAttributes, listingsMode, searchKey, sort, minPrice, maxPrice, governorate, city]);

  const filterProps = {
    mainCatFilter,
    subCatFilter,
    selectedMainCategoryObj,
    subCategoryAttributes,
    activeAttrs,
    allMakes,
    allModels,
    updateURL,
  };

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="w-full max-w-7xl mx-auto px-3 md:px-4 py-4 md:py-10">
      {/* Desktop category bar + listing type toggle */}
      <div className="hidden md:block bg-white p-6 rounded-2xl border mb-6 shadow-sm space-y-5">
        <SearchFilters {...filterProps} showCategories showAttributes={false} />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={sort} onChange={(e) => updateURL({ sort: e.target.value === "newest" ? null : e.target.value })} className="p-3 bg-gray-50 rounded-xl border text-sm">
            <option value="newest">{t("search.newest")}</option>
            <option value="price_asc">{t("search.priceLow")}</option>
            <option value="price_desc">{t("search.priceHigh")}</option>
          </select>
          <input type="number" min={0} placeholder={t("search.min")} value={minPrice} onChange={(e) => updateURL({ min_price: e.target.value || null })} className="p-3 bg-gray-50 rounded-xl border text-sm" aria-label={t("search.priceRange")} />
          <input type="number" min={0} placeholder={t("search.max")} value={maxPrice} onChange={(e) => updateURL({ max_price: e.target.value || null })} className="p-3 bg-gray-50 rounded-xl border text-sm" aria-label={t("search.priceRange")} />
          <select value={governorate} onChange={(e) => updateURL({ governorate: e.target.value || null, city: null })} className="p-3 bg-gray-50 rounded-xl border text-sm">
            <option value="">{t("search.allGovernorates")}</option>
            {EGYPT_GOVERNORATES.map((gov) => <option key={gov.id} value={gov.id}>{placeLabel(gov, locale)}</option>)}
          </select>
          <select value={city} disabled={!governorate} onChange={(e) => updateURL({ city: e.target.value || null })} className="p-3 bg-gray-50 rounded-xl border text-sm disabled:opacity-50">
            <option value="">{t("search.allCities")}</option>
            {(findGovernorate(governorate)?.cities || []).map((item) => <option key={item.id} value={item.id}>{placeLabel(item, locale)}</option>)}
          </select>
        </div>
        <div className="flex rounded-xl border border-gray-200 p-1 bg-gray-50 w-full max-w-md">
          <button
            type="button"
            onClick={() => updateURL({ listings: null })}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition ${
              listingsMode === "fixed"
                ? "bg-white text-[#FF6321] shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <Tag size={16} />
            {t("searchPage.viewFixed")}
          </button>
          <button
            type="button"
            onClick={() => updateURL({ listings: "auction" })}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition ${
              listingsMode === "auction"
                ? "bg-white text-[#FF6321] shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <Gavel size={16} />
            {t("searchPage.viewAuctions")}
          </button>
        </div>
      </div>

      <div className="flex gap-8 items-start">
        {/* Desktop sidebar filters */}
        {subCategoryAttributes.length > 0 ? (
          <aside className="hidden md:block w-[260px] shrink-0 bg-white p-6 rounded-2xl border shadow-sm h-fit sticky top-24">
            <SearchFilters {...filterProps} showCategories={false} showAttributes />
          </aside>
        ) : null}

        <main className="flex-1 min-w-0">
          {/* Mobile listing type toggle */}
          <div className="md:hidden flex rounded-xl border border-gray-200 p-1 bg-gray-50 mb-4">
            <button
              type="button"
              onClick={() => updateURL({ listings: null })}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition ${
                listingsMode === "fixed"
                  ? "bg-white text-[#FF6321] shadow-sm"
                  : "text-gray-600"
              }`}
            >
              <Tag size={15} />
              {t("searchPage.viewFixed")}
            </button>
            <button
              type="button"
              onClick={() => updateURL({ listings: "auction" })}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition ${
                listingsMode === "auction"
                  ? "bg-white text-[#FF6321] shadow-sm"
                  : "text-gray-600"
              }`}
            >
              <Gavel size={15} />
              {t("searchPage.viewAuctions")}
            </button>
          </div>

          <div className="mb-4 md:mb-6 flex justify-between items-center gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="md:hidden flex items-center gap-2 shrink-0 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm font-bold text-gray-700 hover:border-[#FF6321] hover:text-[#FF6321] transition-colors"
              >
                <SlidersHorizontal size={16} />
                {t("search.filters")}
                {activeFilterCount > 0 && (
                  <span className="bg-[#FF6321] text-white text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
              <h2 className="text-base md:text-xl font-bold text-gray-900 truncate">
                {loading
                  ? t("searchPage.loading")
                  : listingsMode === "auction"
                    ? t("searchPage.auctionsFound", { count: ads.length })
                    : t("searchPage.adsFound", { count: ads.length })}
              </h2>
            </div>
            {hasActiveFilters && (
              <button
                onClick={clearFiltersKeepListingMode}
                className="text-sm text-gray-500 hover:text-[#FF6321] underline shrink-0"
              >
                {t("searchPage.clearAll")}
              </button>
            )}
          </div>

          {query && (
            <p className="mb-4 text-sm text-gray-500 md:hidden">
              {t("searchPage.resultsFor")} &ldquo;<span className="font-semibold text-gray-700">{query}</span>&rdquo;
            </p>
          )}

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6" aria-busy="true" aria-live="polite">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-72 rounded-2xl bg-gray-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
                {ads.map((ad) => (
                  <AdCard
                    key={ad.id}
                    id={ad.id}
                    title={ad.title}
                    price={String(getDisplayPrice(ad))}
                    location={ad.location}
                    category={ad.category_slug}
                    imageUrl={ad.images?.[0]}
                    specs={extractSpecs(ad.attributes)}
                    makeName={makesMap[ad.attributes?.make_id]}
                    modelName={modelsMap[ad.attributes?.model_id]}
                    postedDate={formatLocaleDate(ad.created_at, locale)}
                    listing_type={ad.listing_type}
                    auction_current_bid={ad.auction_current_bid}
                    auction_bid_count={ad.auction_bid_count}
                    auction_ends_at={ad.auction_ends_at}
                    auction_status={ad.auction_status}
                    marked_sold_at={ad.marked_sold_at}
                    view_count={ad.view_count}
                  />
                ))}
              </div>

              {ads.length === 0 && (
                <div className="text-center py-16 text-gray-500">
                  {listingsMode === "auction" ? t("searchPage.noAuctions") : t("searchPage.noMatch")}
                  {listingsMode !== "auction" ? <p className="text-sm mt-1">{t("searchPage.noMatchHint")}</p> : null}
                  {hasActiveFilters && (
                    <button
                      onClick={clearFiltersKeepListingMode}
                      className="block mx-auto mt-3 text-sm text-[#FF6321] font-bold underline"
                    >
                      {t("searchPage.clearFilters")}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile filter sheet */}
      {mobileFiltersOpen && (
        <div className="md:hidden fixed inset-0 z-[60]">
          <button
            type="button"
            aria-label={t("searchPage.closeFilters")}
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100 shrink-0">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <SlidersHorizontal size={18} />
                {t("search.filters")}
              </h3>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500"
                aria-label={t("searchPage.closeFilters")}
              >
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-4 flex-1 space-y-3">
              <SearchFilters {...filterProps} showCategories />
              <select value={sort} onChange={(e) => updateURL({ sort: e.target.value === "newest" ? null : e.target.value })} className="w-full p-3 bg-gray-50 rounded-xl border text-sm">
                <option value="newest">{t("search.newest")}</option>
                <option value="price_asc">{t("search.priceLow")}</option>
                <option value="price_desc">{t("search.priceHigh")}</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={0} placeholder={t("search.min")} value={minPrice} onChange={(e) => updateURL({ min_price: e.target.value || null })} className="p-3 bg-gray-50 rounded-xl border text-sm" />
                <input type="number" min={0} placeholder={t("search.max")} value={maxPrice} onChange={(e) => updateURL({ max_price: e.target.value || null })} className="p-3 bg-gray-50 rounded-xl border text-sm" />
              </div>
              <select value={governorate} onChange={(e) => updateURL({ governorate: e.target.value || null, city: null })} className="w-full p-3 bg-gray-50 rounded-xl border text-sm">
                <option value="">{t("search.allGovernorates")}</option>
                {EGYPT_GOVERNORATES.map((gov) => <option key={gov.id} value={gov.id}>{placeLabel(gov, locale)}</option>)}
              </select>
              <select value={city} disabled={!governorate} onChange={(e) => updateURL({ city: e.target.value || null })} className="w-full p-3 bg-gray-50 rounded-xl border text-sm disabled:opacity-50">
                <option value="">{t("search.allCities")}</option>
                {(findGovernorate(governorate)?.cities || []).map((item) => <option key={item.id} value={item.id}>{placeLabel(item, locale)}</option>)}
              </select>
            </div>

            <div className="shrink-0 p-4 border-t border-gray-100 pb-6">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full py-3 rounded-xl bg-[#FF6321] text-white font-bold hover:bg-[#e85a1e] transition-colors"
              >
                {loading ? t("searchPage.loading") : t("searchPage.showResults", { count: ads.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SearchClient({ initialAds }: { initialAds: HomeAd[] | null }) {
  return (
    <Suspense fallback={<div className="text-center py-20">Loading...</div>}>
      <SearchResults initialAds={initialAds} />
    </Suspense>
  );
}
