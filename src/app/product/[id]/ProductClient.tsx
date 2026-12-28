"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { MapPin } from "lucide-react";
import SellerContact from "@/components/SellerContact";
import SellerTrustCard from "@/components/SellerTrustCard";
import ReportAdButton from "@/components/ReportAdButton";
import MessageSellerButton from "@/components/MessageSellerButton";
import ListingPhoto from "@/components/ListingPhoto";
import { formatLocaleDate } from "@/lib/format-date";
import { PUBLIC_AD_SELECT } from "@/lib/public-ads";
import AdViewCount from "@/components/AdViewCount";
import { recordAdView } from "@/lib/ad-views";
import AdCard from "@/components/AdCard";
import AuctionPanel from "@/components/AuctionPanel";
import ShareAdMenu from "@/components/ShareAdMenu";
import SoldStampOverlay from "@/components/SoldStampOverlay";
import { extractSpecs, displayAdAttributes } from "@/lib/utils";
import { useTranslation } from "@/i18n/LocaleProvider";
import {
  formatAttributeValue,
  getAttributeLabelForKey,
  localizedAttributeLabel,
  localizedSubCategoryName,
} from "@/i18n/catalog";
import { restCloseExpiredAuctions, type AdWithAuction } from "@/lib/auction";
import { getDisplayPrice, isAuctionListing, isAuctionNoSale, isAuctionWon } from "@/constants/auction";

export default function ProductClient({ initialAd }: { initialAd: AdWithAuction | null }) {
  const params = useParams();
  const [ad, setAd] = useState<AdWithAuction | null>(initialAd);
  const [relatedAds, setRelatedAds] = useState<any[]>([]);
  const [loading, setLoading] = useState(!initialAd);
  const [activeImage, setActiveImage] = useState<string | null>(initialAd?.images?.[0] ?? null);

  const [makesMap, setMakesMap] = useState<Record<number, string>>({});
  const [modelsMap, setModelsMap] = useState<Record<number, string>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [soldUpdating, setSoldUpdating] = useState(false);
  const { t, locale } = useTranslation();

  const patchAd = useCallback((patch: Partial<AdWithAuction>) => {
    setAd((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  useEffect(() => {
    const fetchFullData = async () => {
      if (!params.id) return;
      setLoading((wasLoading) => wasLoading || !initialAd);

      await restCloseExpiredAuctions();

      const { data: sessionData } = await supabase.auth.getSession();
      const sessionUserId = sessionData.session?.user?.id ?? null;
      if (sessionUserId) setUserId(sessionUserId);

      const [adRes, makesRes, modelsRes] = await Promise.all([
        supabase.from("ads").select(PUBLIC_AD_SELECT).eq("id", params.id).eq("status", "active").maybeSingle(),
        supabase.from("makes").select("id, name"),
        supabase.from("models").select("id, name"),
      ]);

      if (makesRes.data) setMakesMap(Object.fromEntries(makesRes.data.map((m) => [m.id, m.name])));
      if (modelsRes.data) setModelsMap(Object.fromEntries(modelsRes.data.map((m) => [m.id, m.name])));

      let listing = adRes.data as AdWithAuction | null;
      if (!listing && sessionUserId) {
        const ownRes = await supabase.from("ads").select(PUBLIC_AD_SELECT).eq("id", params.id).maybeSingle();
        const own = ownRes.data as AdWithAuction | null;
        if (own && own.user_id === sessionUserId && own.status === "pending") listing = own;
      }

      if (listing) {
        setAd(listing);
        if (listing.images && listing.images.length > 0) setActiveImage(listing.images[0]);

        if (listing.status === "active") {
          const { data: relatedData } = await supabase
            .from("ads")
            .select(PUBLIC_AD_SELECT)
            .eq("category_slug", listing.category_slug)
            .eq("status", "active")
            .is("marked_sold_at", null)
            .not("id", "eq", listing.id)
            .limit(4);

          setRelatedAds(relatedData || []);
        }
      }
      setLoading(false);
    };

    fetchFullData();
  }, [params.id, initialAd]);

  useEffect(() => {
    if (!ad?.id || ad.status !== "active") return;
    void recordAdView(ad.id).then((next) => {
      if (next != null) patchAd({ view_count: next });
    });
  }, [ad?.id, ad?.status, patchAd]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user?.id ?? null);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center">{t("common.loading")}</div>;
  if (!ad) return <div className="min-h-[60vh] flex items-center justify-center">{t("product.notFound")}</div>;

  const getAttributeDisplay = (key: string, value: unknown) => {
    const enLabel = getAttributeLabelForKey(ad.category_slug, key);
    const label = localizedAttributeLabel(enLabel, locale);
    const val = formatAttributeValue(value, locale, t, key, makesMap, modelsMap);
    return { label, val };
  };

  const auction = isAuctionListing(ad);
  const displayPrice = getDisplayPrice(ad);
  const isSeller = userId === ad.user_id;
  const isWinner = Boolean(userId && ad.auction_winner_id && userId === ad.auction_winner_id);
  const auctionContactMode =
    !auction || isSeller
      ? null
      : isAuctionNoSale(ad)
        ? ("negotiate" as const)
        : isAuctionWon(ad)
          ? isWinner
            ? ("winner" as const)
            : ("inquire" as const)
          : null;
  const showContact = Boolean(!auction || auctionContactMode);
  const isMarkedSold = Boolean(ad.marked_sold_at);

  const handleToggleSold = async () => {
    if (!ad || !isSeller || auction) return;
    const marking = !ad.marked_sold_at;
    if (marking && !window.confirm(t("myAds.markSoldConfirm"))) return;
    setSoldUpdating(true);
    const { error } = await supabase
      .from("ads")
      .update({ marked_sold_at: marking ? new Date().toISOString() : null })
      .eq("id", ad.id);
    setSoldUpdating(false);
    if (error) {
      alert(error.message);
      return;
    }
    patchAd({ marked_sold_at: marking ? new Date().toISOString() : null });
  };

  const isPendingPreview = ad.status === "pending";

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-8">
        {isPendingPreview ? (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-bold">{t("product.pendingReview")}</p>
            <p className="mt-1">{t("product.pendingOwnerHint")}</p>
            <a href={`/my-ads/edit/${ad.id}`} className="mt-2 inline-block font-bold text-[#FF6321] underline">
              {t("product.editListing")}
            </a>
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl bg-white p-4 shadow-sm border border-gray-100">
              <div className="relative rounded-2xl overflow-hidden bg-gray-50">
                <ListingPhoto src={activeImage} alt={ad.title} className="w-full h-96 object-contain" />
                {isMarkedSold ? <SoldStampOverlay size="hero" /> : null}
              </div>
              <div className="flex gap-2 mt-4 overflow-x-auto">
                {ad.images?.map((img: string, idx: number) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`w-20 h-20 rounded-lg overflow-hidden border-2 ${activeImage === img ? "border-[#FF6321]" : "border-transparent"}`}
                  >
                    <ListingPhoto src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-white p-8 shadow-sm border border-gray-100 space-y-6">
              <h2 className="text-2xl font-bold">{t("product.description")}</h2>
              <p className="text-gray-600 whitespace-pre-wrap">{ad.description}</p>

              {ad.attributes && Object.keys(displayAdAttributes(ad.attributes)).length > 0 && (
                <div className="border-t pt-6">
                  <h3 className="font-bold text-gray-900 mb-4">{t("product.specifications")}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {Object.entries(displayAdAttributes(ad.attributes)).map(([key, value]) => {
                      const { label, val } = getAttributeDisplay(key, value);
                      return (
                        <div key={key} className="bg-gray-50 p-3 rounded-lg">
                          <span className="block text-xs text-gray-500">{label}</span>
                          <span className="font-semibold">{val}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            {auction ? (
              <AuctionPanel ad={ad} onAdUpdate={patchAd} />
            ) : (
              <div className="rounded-3xl bg-white p-8 shadow-sm border border-gray-100 sticky top-24">
                <h1 className="text-4xl font-black text-[#FF6321] mb-2">
                  {displayPrice.toLocaleString()} {t("common.egp")}
                </h1>
                <h2 className="text-2xl font-bold mb-4">{ad.title}</h2>
                {ad.category_slug && (
                  <p className="text-xs font-bold text-[#FF6321] uppercase mb-2">
                    {localizedSubCategoryName(ad.category_slug, locale)}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-gray-500 mb-6 text-sm">
                  <span className="inline-flex items-center gap-2">
                    <MapPin size={18} /> {ad.location}
                  </span>
                  <AdViewCount count={ad.view_count} iconSize={16} className="text-gray-600 font-semibold" />
                </div>

                <div className="space-y-3">
                  {isSeller && !auction && !isPendingPreview ? (
                    <button
                      type="button"
                      onClick={handleToggleSold}
                      disabled={soldUpdating}
                      className={`w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-sm transition disabled:opacity-60 ${
                        isMarkedSold
                          ? "bg-gray-100 text-gray-800 hover:bg-gray-200"
                          : "bg-red-50 text-red-700 border-2 border-red-300 hover:bg-red-100"
                      }`}
                    >
                      {soldUpdating
                        ? t("myAds.soldUpdating")
                        : isMarkedSold
                          ? t("myAds.unmarkSold")
                          : t("myAds.markSold")}
                    </button>
                  ) : null}
                  {!isPendingPreview ? <SellerContact adId={ad.id} loggedIn={Boolean(userId)} sold={isMarkedSold} /> : null}
                  {!isPendingPreview && !isMarkedSold ? (
                    <MessageSellerButton
                      adId={ad.id}
                      sellerId={ad.user_id}
                      loggedIn={Boolean(userId)}
                      isSeller={isSeller}
                    />
                  ) : null}
                </div>
              </div>
            )}

            {auction && (
              <div className="rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
                <h2 className="text-xl font-bold mb-2">{ad.title}</h2>
                {ad.category_slug && (
                  <p className="text-xs font-bold text-[#FF6321] uppercase mb-2">
                    {localizedSubCategoryName(ad.category_slug, locale)}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-gray-500 mb-4 text-sm">
                  <span className="inline-flex items-center gap-2">
                    <MapPin size={18} /> {ad.location}
                  </span>
                  <AdViewCount count={ad.view_count} iconSize={16} className="text-gray-600 font-semibold" />
                </div>
                {showContact && (
                  <div className="space-y-3 border-t pt-4">
                    {auctionContactMode === "negotiate" && (
                      <p className="text-sm text-gray-600 bg-amber-50 rounded-xl p-3 leading-relaxed">
                        {t("product.negotiateHint")}
                      </p>
                    )}
                    {auctionContactMode === "inquire" && (
                      <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3 leading-relaxed">
                        {t("product.soldInquireHint")}
                      </p>
                    )}
                    <SellerContact
                      adId={ad.id}
                      loggedIn={Boolean(userId)}
                      callLabel={
                        auctionContactMode === "negotiate"
                          ? t("product.contactToNegotiate")
                          : t("product.callSeller")
                      }
                      whatsappLabel={
                        auctionContactMode === "negotiate"
                          ? t("product.whatsappNegotiate")
                          : t("product.whatsapp")
                      }
                    />
                    <MessageSellerButton
                      adId={ad.id}
                      sellerId={ad.user_id}
                      loggedIn={Boolean(userId)}
                      isSeller={isSeller}
                    />
                  </div>
                )}
              </div>
            )}

            <SellerTrustCard adId={ad.id} />

            <ReportAdButton adId={ad.id} loggedIn={Boolean(userId)} isSeller={isSeller} />

            <div className="rounded-3xl bg-white p-4 shadow-sm border border-gray-100">
              <ShareAdMenu
                ad={ad}
                makesMap={makesMap}
                modelsMap={modelsMap}
                className="w-full [&>button]:w-full"
              />
            </div>
          </div>
        </div>

        <div className="mt-16 rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
          <h2 className="text-2xl font-bold mb-4">{t("product.safetyTitle")}</h2>
          <ul className="space-y-2 text-sm text-gray-700 leading-relaxed list-disc ps-5">
            <li>{t("product.safetyMeet")}</li>
            <li>{t("product.safetyPay")}</li>
            <li>{t("product.safetyPlatform")}</li>
          </ul>
        </div>

        {ad.status === "active" && (
          <div className="mt-16">
            <h2 className="text-2xl font-bold mb-8">{t("product.relatedItems")}</h2>
            {relatedAds.length === 0 ? (
              <p className="text-sm text-gray-500">{t("product.relatedEmpty")}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                {relatedAds.map((item) => (
                  <AdCard
                    key={item.id}
                    {...item}
                    price={String(getDisplayPrice(item))}
                    category={item.category_slug}
                    imageUrl={item.images?.[0]}
                    status={item.status}
                    listing_type={item.listing_type}
                    auction_current_bid={item.auction_current_bid}
                    auction_bid_count={item.auction_bid_count}
                    auction_ends_at={item.auction_ends_at}
                    auction_status={item.auction_status}
                    specs={extractSpecs(item.attributes)}
                    makeName={item.attributes?.make_id ? makesMap[item.attributes.make_id] : undefined}
                    modelName={item.attributes?.model_id ? modelsMap[item.attributes.model_id] : undefined}
                    postedDate={item.created_at ? formatLocaleDate(item.created_at, locale) : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
