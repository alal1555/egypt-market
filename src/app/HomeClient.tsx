"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import AdCard from "@/components/AdCard";
import CategoryBar from "@/components/CategoryBar";
import { extractSpecs } from "@/lib/utils";
import { getDisplayPrice } from "@/constants/auction";
import { restCloseExpiredAuctions } from "@/lib/auction";
import { HOME_REFRESH_EVENT } from "@/lib/home";
import { fetchHomeFeed, type HomeAd, type HomeFeedData } from "@/lib/home-feed";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatLocaleDate } from "@/lib/format-date";

/** Latest active ads shown on home — full catalog lives on /search */
const HOME_RECENT_LIMIT = 36;
const FETCH_TIMEOUT_MS = 15_000;

interface Ad extends HomeAd {}

function HomeContent({ initial }: { initial: HomeFeedData | null }) {
  const [ads, setAds] = useState<Ad[]>(initial?.ads ?? []);
  const [totalActive, setTotalActive] = useState(initial?.totalActive ?? 0);
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(!initial);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [makesMap, setMakesMap] = useState<Record<number, string>>(initial?.makesMap ?? {});
  const [modelsMap, setModelsMap] = useState<Record<number, string>>(initial?.modelsMap ?? {});
  const loadIdRef = useRef(0);
  const hasAdsRef = useRef((initial?.ads.length ?? 0) > 0);
  const { t, locale } = useTranslation();
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    setWelcome(new URLSearchParams(window.location.search).get("welcome") === "1");
  }, []);

  // Refetch when navigating to home, on logo re-click, or after refreshKey bump
  useEffect(() => {
    if (pathname !== "/") return;

    const loadId = ++loadIdRef.current;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    const loadHomeData = async () => {
      setLoading(!hasAdsRef.current);
      setFetchError(null);

      try {
        await restCloseExpiredAuctions();
        const data = await fetchHomeFeed({
          limit: HOME_RECENT_LIMIT,
          signal: controller.signal,
        });

        if (loadId !== loadIdRef.current) return;

        setAds(data.ads);
        hasAdsRef.current = data.ads.length > 0;
        setTotalActive(data.totalActive);
        setMakesMap(data.makesMap);
        setModelsMap(data.modelsMap);
      } catch (err: unknown) {
        if (loadId !== loadIdRef.current) return;
        if (hasAdsRef.current) return;
        if (controller.signal.aborted) {
          setFetchError(t("home.requestTimedOut"));
          return;
        }
        setFetchError(t("home.loadError"));
      } finally {
        window.clearTimeout(timeoutId);
        if (loadId === loadIdRef.current) setLoading(false);
      }
    };

    void loadHomeData();

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [pathname, refreshKey]);

  // Logo click while already on home
  useEffect(() => {
    const onRefresh = () => setRefreshKey((k) => k + 1);
    window.addEventListener(HOME_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(HOME_REFRESH_EVENT, onRefresh);
  }, []);

  // Browser back/forward cache can restore the page without re-running effects
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && pathname === "/") setRefreshKey((k) => k + 1);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname]);

  const hasMore = totalActive > ads.length;
  const showFullLoading = loading && ads.length === 0 && !fetchError;

  return (
    <div className="mt-[60px] pt-6 md:mt-16 md:pt-5 w-full min-h-screen">
      <CategoryBar
        onSelect={(main, sub) => router.push(`/search?main_cat=${main}&sub_cat=${sub}`)}
        onSelectMain={(main) => router.push(`/search?main_cat=${main}`)}
      />

      <section className="bg-white px-4 py-4 border-b border-gray-100 text-center">
        <h1 className="text-3xl font-black text-gray-900">
          {t("home.heroPrefix")}{" "}
          <span className="text-[#FF6321]">{t("home.country")}</span>
        </h1>
      </section>

      <main className="mx-auto max-w-[1400px] w-full px-3 py-8 min-h-screen">
        {welcome ? (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {t("home.welcome")}
          </div>
        ) : null}
        {!loading && !fetchError && ads.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 px-1">
            <div>
              <h3 className="text-lg font-black text-gray-900">{t("home.recentListings")}</h3>
              {hasMore && (
                <p className="text-sm text-gray-500 mt-0.5">
                  {t("home.showingLatest", { count: ads.length, total: totalActive })}
                </p>
              )}
            </div>
            <Link
              href="/search"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#FF6321] text-white text-sm font-bold hover:bg-[#e85a1e] transition-colors shrink-0"
            >
              {hasMore ? t("home.seeAllListings", { total: totalActive }) : t("home.browseAll")}
            </Link>
          </div>
        )}

        {showFullLoading ? (
          <div className="text-center py-20 text-gray-400">{t("home.loading")}</div>
        ) : !fetchError && ads.length > 0 ? (
          <>
            {loading && (
              <p className="text-center text-xs text-gray-400 mb-4">{t("home.updating")}</p>
            )}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6 items-stretch">
            {ads.map((ad) => (
              <AdCard
                key={ad.id}
                id={ad.id}
                title={ad.title}
                price={String(getDisplayPrice(ad))}
                location={ad.location}
                category={ad.category_slug}
                imageUrl={ad.images?.[0]}
                specs={ad.attributes ? extractSpecs(ad.attributes) : {}}
                postedDate={formatLocaleDate(ad.created_at, locale)}
                makeName={
                  ad.attributes?.make_id
                    ? makesMap[Number(ad.attributes.make_id)]
                    : undefined
                }
                modelName={
                  ad.attributes?.model_id
                    ? modelsMap[Number(ad.attributes.model_id)]
                    : undefined
                }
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
          </>
        ) : null}

        {!loading && fetchError && ads.length === 0 && (
          <div className="text-center py-16 text-gray-500">
            <p className="mb-4">{t("home.loadError")}</p>
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#FF6321] text-white text-sm font-bold hover:bg-[#e85a1e]"
            >
              {t("home.retry")}
            </button>
          </div>
        )}

        {!loading && !fetchError && ads.length === 0 && (
          <div className="text-center py-16 text-gray-500">
            <p className="mb-1 font-medium text-gray-600">{t("home.noListings")}</p>
            <p className="mb-4 text-sm">{t("home.noListingsHint")}</p>
            <Link
              href="/post-ad"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#FF6321] text-white text-sm font-bold hover:bg-[#e85a1e]"
            >
              {t("home.postAd")}
            </Link>
          </div>
        )}

        {!loading && !fetchError && ads.length > 0 && hasMore && (
          <div className="text-center mt-10">
            <Link
              href="/search"
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl border-2 border-[#FF6321] text-[#FF6321] text-sm font-bold hover:bg-orange-50 transition-colors"
            >
              {t("home.seeAll")}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

export default function HomeClient({ initial }: { initial: HomeFeedData | null }) {
  return (
    <Suspense fallback={<div className="text-center py-20 text-gray-400">Loading...</div>}>
      <HomeContent initial={initial} />
    </Suspense>
  );
}
