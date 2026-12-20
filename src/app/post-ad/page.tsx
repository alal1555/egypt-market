"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import DynamicAttributes from "@/components/DynamicAttributes";
import { CATEGORY_CONFIG, getCategoryGroups } from "@/constants/categoryConfig";
import {
  AD_POST_PRICE_EGP,
  CanPostResult,
  FREE_LISTINGS_PROMO,
  EMAIL_VERIFY_BONUS_FREE_AUCTIONS,
  SIGNUP_FREE_ADS,
  WELCOME_BALANCE_EGP,
} from "@/lib/wallet";
import { cleanAdAttributes } from "@/lib/utils";
import { readStoredAccessToken } from "@/lib/auth-client";
import { normalizeSupabaseProjectUrl } from "@/lib/supabase-url";
import {
  restCanPostAd,
  restCanPostAuction,
  restConsumeAdCredit,
  restCreateAd,
  restDeleteAd,
  restUploadAdImage,
} from "@/lib/post-ad-api";
import { notifyAdminPendingAd } from "@/lib/notify-pending-ad";
import { useTranslation } from "@/i18n/LocaleProvider";
import { localizedMainCategoryName, localizedSubCategoryName } from "@/i18n/catalog";
import {
  AUCTION_DURATIONS_HOURS,
  DEFAULT_AUCTION_BID_INCREMENT,
  MIN_AUCTION_BID_INCREMENT,
  type AuctionDurationHours,
  type ListingType,
} from "@/constants/auction";
import { mergeAuctionFields } from "@/lib/auction";
import { formatWalletErrorLocalized } from "@/i18n/walletErrors";
import { notifyPendingAdsChanged } from "@/hooks/usePendingAdsCount";
import PhotoPicker, { type PhotoItem, photoFromFile } from "@/components/PhotoPicker";
import LocationFields from "@/components/LocationFields";
import { formatListingLocation } from "@/lib/egypt-locations";
import { clearPostDraft, readDraftPhotos, readPostDraft, writeDraftPhotos, writePostDraft } from "@/lib/post-draft";

export default function PostAdPage() {
  const router = useRouter();

  const categoryGroups = useMemo(() => getCategoryGroups(), []);

  const [mainCategory, setMainCategory] = useState("");
  const [category, setCategory] = useState("");
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [governorate, setGovernorate] = useState("");
  const [city, setCity] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sellerPhone, setSellerPhone] = useState("");
  const [postCheck, setPostCheck] = useState<CanPostResult | null>(null);
  const [checkingCredits, setCheckingCredits] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const accessTokenRef = useRef<string | null>(null);
  const { t, locale } = useTranslation();

  const [makes, setMakes] = useState<{ id: number; name: string }[]>([]);
  const [loadingMakes, setLoadingMakes] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    price: 0,
    location: "",
    description: "",
    attributes: {} as Record<string, string>,
  });

  const [listingType, setListingType] = useState<ListingType>("fixed");
  const [bidIncrement, setBidIncrement] = useState(DEFAULT_AUCTION_BID_INCREMENT);
  const [reservePrice, setReservePrice] = useState<number | "">("");
  const [auctionDuration, setAuctionDuration] = useState<AuctionDurationHours>(24);

  const subCategories = useMemo(() => {
    return mainCategory ? categoryGroups[mainCategory] || [] : [];
  }, [mainCategory, categoryGroups]);

  useEffect(() => {
    let active = true;

    async function loadMakes() {
      setLoadingMakes(true);
      try {
        const url = normalizeSupabaseProjectUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
        const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
        const res = await fetch(`${url}/rest/v1/makes?select=id,name&order=name.asc`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(12_000),
        });
        if (active && res.ok) {
          const data = (await res.json()) as { id: number; name: string }[];
          setMakes(data);
        }
      } finally {
        if (active) setLoadingMakes(false);
      }
    }

    const refreshPostCheck = async (accessToken: string, type: ListingType = listingType) => {
      setCheckingCredits(true);
      try {
        const check =
          type === "auction"
            ? await restCanPostAuction(accessToken)
            : await restCanPostAd(accessToken);
        if (active) setPostCheck(check);
      } catch {
        if (active) setPostCheck({ ok: false, error: "wallet_migration_required" });
      } finally {
        if (active) setCheckingCredits(false);
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const user = session?.user ?? null;
      setUserId(user?.id ?? null);
      accessTokenRef.current = session?.access_token ?? null;

      const phone = user?.user_metadata?.phone_number;
      if (typeof phone === "string" && phone) setSellerPhone(phone);

      if (!user || !session?.access_token) {
        accessTokenRef.current = null;
        setPostCheck({ ok: false, error: "not_authenticated" });
        setCheckingCredits(false);
        return;
      }

      void refreshPostCheck(session.access_token);
    });

    void loadMakes();

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const token = accessTokenRef.current;
    if (!token || !userId) return;
    void refreshPostCheckForType(token, listingType);

    async function refreshPostCheckForType(accessToken: string, type: ListingType) {
      setCheckingCredits(true);
      try {
        const check =
          type === "auction"
            ? await restCanPostAuction(accessToken)
            : await restCanPostAd(accessToken);
        setPostCheck(check);
      } catch {
        setPostCheck({ ok: false, error: "wallet_migration_required" });
      } finally {
        setCheckingCredits(false);
      }
    }
  }, [listingType, userId]);

  useEffect(() => {
    let active = true;
    const draft = readPostDraft();
    queueMicrotask(() => {
      if (!active || !draft) return;
      setMainCategory(draft.mainCategory || "");
      setCategory(draft.category || "");
      setFormData({
        title: draft.title || "",
        price: Number(draft.price) || 0,
        location: "",
        description: draft.description || "",
        attributes: draft.attributes || {},
      });
      setGovernorate(draft.governorate || "");
      setCity(draft.city || "");
      setNeighborhood(draft.neighborhood || "");
      setSellerPhone(draft.sellerPhone || "");
      setListingType(draft.listingType === "auction" ? "auction" : "fixed");
      setBidIncrement(draft.bidIncrement || DEFAULT_AUCTION_BID_INCREMENT);
      setReservePrice(draft.reservePrice ?? "");
      if (draft.auctionDuration) setAuctionDuration(draft.auctionDuration as AuctionDurationHours);
    });
    void readDraftPhotos()
      .then((files) => {
        if (active && files.length) setPhotos(files.map(photoFromFile));
      })
      .finally(() => {
        if (active) setDraftReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    const draft = {
      mainCategory,
      category,
      title: formData.title,
      price: String(formData.price || ""),
      governorate,
      city,
      neighborhood,
      description: formData.description,
      sellerPhone,
      listingType,
      bidIncrement,
      reservePrice,
      auctionDuration,
      attributes: formData.attributes,
    };
    const dirty = Boolean(draft.title || draft.category || draft.description || photos.length || governorate);
    if (!dirty) return;
    writePostDraft(draft);
    void writeDraftPhotos(photos.map((photo) => photo.file).filter((file): file is File => Boolean(file)));
  }, [draftReady, mainCategory, category, formData, governorate, city, neighborhood, sellerPhone, listingType, bidIncrement, reservePrice, auctionDuration, photos]);

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!formData.title && !photos.length && !category) return;
      event.preventDefault();
      event.returnValue = t("postAd.discardDraft");
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [formData.title, photos.length, category, t]);

  const goToLogin = (mode: "login" | "signup") => {
    writePostDraft({
      mainCategory,
      category,
      title: formData.title,
      price: String(formData.price || ""),
      governorate,
      city,
      neighborhood,
      description: formData.description,
      sellerPhone,
      listingType,
      bidIncrement,
      reservePrice,
      auctionDuration,
      attributes: formData.attributes,
    });
    void writeDraftPhotos(photos.map((photo) => photo.file).filter((file): file is File => Boolean(file)));
    router.push(`/login?${mode === "signup" ? "mode=signup&" : ""}next=${encodeURIComponent("/post-ad")}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      goToLogin("login");
      return;
    }
    setUploading(true);

    try {
      const accessToken = accessTokenRef.current ?? readStoredAccessToken();
      const uid = userId;
      if (!accessToken || !uid) throw new Error(t("postAd.mustLogin"));

      if (listingType === "auction") {
        if (!postCheck?.ok) {
          const canPost = await restCanPostAuction(accessToken);
          if (!canPost.ok) {
            throw new Error(formatWalletErrorLocalized(canPost.error, t));
          }
        }
      } else if (!postCheck?.ok) {
        const canPost = await restCanPostAd(accessToken);
        if (!canPost.ok) {
          throw new Error(formatWalletErrorLocalized(canPost.error, t));
        }
      }

      const files = photos.map((photo) => photo.file).filter((file): file is File => Boolean(file));
      if (files.length === 0) throw new Error(t("postAd.uploadPhotos"));
      const uploadedUrls = await Promise.all(
        files.map((file, index) => restUploadAdImage(accessToken, uid, file, index)),
      );

      const adPayload = mergeAuctionFields(
        {
          user_id: uid,
          title: formData.title,
          price: Number(formData.price),
          location: formatListingLocation(governorate, city, neighborhood),
          description: formData.description,
          category_slug: category,
          attributes: cleanAdAttributes({ ...formData.attributes, governorate, city, neighborhood }),
          images: uploadedUrls,
          seller_phone: sellerPhone,
          status: "pending",
        },
        listingType,
        {
          bidIncrement: Number(bidIncrement),
          reservePrice: reservePrice === "" ? null : Number(reservePrice),
          durationHours: auctionDuration,
        },
      );

      const ad = await restCreateAd(accessToken, adPayload as Parameters<typeof restCreateAd>[1]);

      const consumed = await restConsumeAdCredit(accessToken, ad.id);
      if (!consumed.ok) {
        await restDeleteAd(accessToken, ad.id);
        throw new Error(formatWalletErrorLocalized(consumed.error, t));
      }

      notifyAdminPendingAd(accessToken, ad.id);

      setUploading(false);
      notifyPendingAdsChanged();
      clearPostDraft();
      router.replace("/my-ads?posted=1");
      return;
    } catch (err: unknown) {
      let message = err instanceof Error ? err.message : t("postAd.somethingWrong");
      if (err instanceof DOMException && err.name === "TimeoutError") {
        message = t("postAd.publishTimeout");
      }
      if (message === "not_authenticated") {
        alert(t("postAd.errorPrefix") + t("postAd.mustLogin"));
      } else {
        alert(t("postAd.errorPrefix") + message);
      }
    } finally {
      setUploading(false);
    }
  };

  const renderCreditBanner = () => {
    if (checkingCredits) {
      return (
        <div className="mb-6 p-4 rounded-xl bg-gray-50 border text-sm text-gray-500 text-center">
          {t("postAd.checkingCredits")}
        </div>
      );
    }
    if (!postCheck?.ok) {
      return (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          <p className="font-bold mb-1">{t("postAd.cannotPost")}</p>
          <p>{formatWalletErrorLocalized(postCheck?.error, t)}</p>
          {postCheck?.error === "phone_not_verified" && (
            <Link href="/profile" className="inline-block mt-2 font-bold text-[#FF6321] underline">
              {t("postAd.verifyPhoneLink")}
            </Link>
          )}
          {postCheck?.error === "email_not_verified" && (
            <Link href="/profile" className="inline-block mt-2 font-bold text-[#FF6321] underline">
              {t("postAd.verifyEmailLink")}
            </Link>
          )}
        </div>
      );
    }
    if (postCheck.type === "admin_waiver" || FREE_LISTINGS_PROMO) {
      return (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {postCheck.type === "admin_waiver" ? t("postAd.adminFree") : t("postAd.freePromo")}
        </div>
      );
    }
    if (postCheck.type === "free_auction") {
      return (
        <div className="mb-6 p-4 rounded-xl bg-orange-50 border border-orange-100 text-sm text-gray-700">
          {t("postAd.useFreeAuction", { remaining: postCheck.free_auctions_remaining ?? 0 })}
        </div>
      );
    }
    if (postCheck.type === "free_ad") {
      return (
        <div className="mb-6 p-4 rounded-xl bg-orange-50 border border-orange-100 text-sm text-gray-700">
          {t("postAd.useFreeAd", { remaining: postCheck.free_ads_remaining ?? 0 })}
          {typeof postCheck.balance === "number" && postCheck.balance > 0 && (
            <span>{t("postAd.balanceLeft", { balance: postCheck.balance })}</span>
          )}
        </div>
      );
    }
    return (
      <div className="mb-6 p-4 rounded-xl bg-orange-50 border border-orange-100 text-sm text-gray-700">
        {listingType === "auction"
          ? t("postAd.auctionCostsFromBalance", { price: AD_POST_PRICE_EGP, balance: postCheck.balance ?? 0 })
          : t("postAd.costsFromBalance", { price: AD_POST_PRICE_EGP, balance: postCheck.balance ?? 0 })}
      </div>
    );
  };

  const canSubmit = !uploading && (!userId || Boolean(postCheck?.ok));

  return (
    <div className="max-w-3xl mx-auto p-8 bg-white shadow-xl rounded-2xl my-10 border border-gray-100">
      <h1 className="text-3xl font-bold text-gray-800 mb-4 text-center">{t("postAd.title")}</h1>
      <p className="text-center text-sm text-gray-500 mb-6">
        {FREE_LISTINGS_PROMO
          ? t("postAd.pricingHintPromo")
          : t("postAd.pricingHint", {
              price: AD_POST_PRICE_EGP,
              signupFreeAds: SIGNUP_FREE_ADS,
              bonusFreeAuctions: EMAIL_VERIFY_BONUS_FREE_AUCTIONS,
              welcomeBalance: WELCOME_BALANCE_EGP,
            })}{" "}
        {!FREE_LISTINGS_PROMO && (
          <Link href="/pricing" className="text-[#FF6321] font-bold hover:underline">
            {t("postAd.fullPriceList")}
          </Link>
        )}
      </p>

      {!userId ? (
        <div className="mb-6 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-950">
          <p className="font-bold">{t("postAd.guestPrompt")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => goToLogin("login")} className="rounded-xl bg-[#FF6321] px-4 py-2 font-bold text-white">
              {t("postAd.guestLogin")}
            </button>
            <button type="button" onClick={() => goToLogin("signup")} className="rounded-xl border border-[#FF6321] px-4 py-2 font-bold text-[#FF6321]">
              {t("postAd.guestSignup")}
            </button>
          </div>
        </div>
      ) : (
        renderCreditBanner()
      )}
      {draftReady && (formData.title || category) ? (
        <p className="mb-4 text-center text-xs text-gray-500">{t("postAd.draftSaved")}</p>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-gray-50 rounded-xl">
          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-600 uppercase">{t("postAd.mainCategory")}</label>
            <select
              value={mainCategory}
              onChange={(e) => {
                setMainCategory(e.target.value);
                setCategory("");
              }}
              className="w-full p-4 border rounded-lg bg-white"
            >
              <option value="">{t("postAd.selectMain")}</option>
              {CATEGORY_CONFIG.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {localizedMainCategoryName(cat.slug, locale)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-600 uppercase">{t("postAd.subCategory")}</label>
            <select
              value={category}
              disabled={!mainCategory}
              onChange={(e) => {
                setCategory(e.target.value);
                setFormData((prev) => ({ ...prev, attributes: {} }));
              }}
              className="w-full p-4 border rounded-lg bg-white"
            >
              <option value="">{t("postAd.selectSub")}</option>
              {subCategories.map((subSlug) => (
                <option key={subSlug} value={subSlug}>
                  {localizedSubCategoryName(subSlug, locale)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {category && (
          <div className="p-6 bg-orange-50 rounded-xl border border-orange-100">
            <h3 className="font-bold text-orange-800 mb-4 uppercase text-sm tracking-widest">
              {t("postAd.specificDetails")}
            </h3>
            <DynamicAttributes
              category={category}
              formData={formData}
              setFormData={setFormData}
              makes={makes}
              loadingMakes={loadingMakes}
            />
          </div>
        )}

        <div className="space-y-4">
          <label className="block text-lg font-semibold text-gray-700">{t("postAd.titleLabel")}</label>
          <input
            type="text"
            value={formData.title}
            placeholder={t("postAd.titlePlaceholder")}
            className="w-full p-4 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            required
          />
        </div>

        <div className="space-y-4">
          <label className="block text-lg font-semibold text-gray-700">{t("postAd.photos")}</label>
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </div>

        <div className="space-y-4 p-6 bg-gray-50 rounded-xl border border-gray-100">
          <label className="block text-sm font-bold text-gray-600 uppercase">{t("postAd.listingTypeLabel")}</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition ${
                listingType === "fixed"
                  ? "border-[#FF6321] bg-orange-50"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <input
                type="radio"
                name="listingType"
                value="fixed"
                checked={listingType === "fixed"}
                onChange={() => setListingType("fixed")}
                className="mt-1"
              />
              <span>
                <span className="block font-bold text-gray-900">{t("postAd.fixedPriceOption")}</span>
              </span>
            </label>
            <label
              className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition ${
                listingType === "auction"
                  ? "border-[#FF6321] bg-orange-50"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <input
                type="radio"
                name="listingType"
                value="auction"
                checked={listingType === "auction"}
                onChange={() => setListingType("auction")}
                className="mt-1"
              />
              <span>
                <span className="block font-bold text-gray-900">{t("postAd.auctionOption")}</span>
                <span className="block text-xs text-gray-500 mt-1">{t("postAd.auctionHint")}</span>
              </span>
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">
            {listingType === "auction" ? t("postAd.startingPricePlaceholder") : t("postAd.priceLabel")}
          </label>
          <input
            type="number"
            value={formData.price || ""}
            placeholder={
              listingType === "auction"
                ? t("postAd.startingPricePlaceholder")
                : t("postAd.pricePlaceholder")
            }
            className="w-full p-4 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
            onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
            required
            min={1}
          />
        </div>

        <LocationFields
          governorate={governorate}
          city={city}
          neighborhood={neighborhood}
          onChange={(next) => {
            setGovernorate(next.governorate);
            setCity(next.city);
            setNeighborhood(next.neighborhood);
          }}
        />

        {listingType === "auction" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6 bg-orange-50/50 rounded-xl border border-orange-100">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t("postAd.bidIncrementLabel")}</label>
              <input
                type="number"
                min={MIN_AUCTION_BID_INCREMENT}
                value={bidIncrement}
                onChange={(e) => setBidIncrement(Number(e.target.value) || DEFAULT_AUCTION_BID_INCREMENT)}
                className="w-full p-4 border rounded-lg bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t("postAd.durationLabel")}</label>
              <select
                value={auctionDuration}
                onChange={(e) => setAuctionDuration(Number(e.target.value) as AuctionDurationHours)}
                className="w-full p-4 border rounded-lg bg-white"
              >
                {AUCTION_DURATIONS_HOURS.map((hours) => (
                  <option key={hours} value={hours}>
                    {t("postAd.durationHours", { hours })}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-gray-700 mb-2">{t("postAd.reservePriceLabel")}</label>
              <input
                type="number"
                min={0}
                value={reservePrice}
                onChange={(e) =>
                  setReservePrice(e.target.value === "" ? "" : Number(e.target.value))
                }
                placeholder="—"
                className="w-full p-4 border rounded-lg bg-white"
              />
              <p className="text-xs text-gray-500 mt-2">{t("postAd.reserveHint")}</p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-lg font-semibold text-gray-700">{t("postAd.contactPhone")}</label>
          <input
            type="tel"
            placeholder="01XXXXXXXXX"
            value={sellerPhone}
            onChange={(e) => setSellerPhone(e.target.value)}
            className="w-full p-4 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
            required
          />
        </div>

        <div>
          <label className="block text-lg font-semibold text-gray-700 mb-2">{t("postAd.descriptionLabel")}</label>
          <textarea
            value={formData.description}
            placeholder={t("postAd.descriptionPlaceholder")}
            rows={4}
            className="w-full p-4 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          />
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className={`w-full py-4 rounded-xl font-bold text-white text-xl transition-all ${
            !canSubmit
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-orange-600 hover:bg-orange-700 hover:shadow-lg active:scale-95"
          }`}
        >
          {uploading ? t("postAd.publishing") : userId ? t("postAd.postNow") : t("postAd.guestLogin")}
        </button>
      </form>
    </div>
  );
}
