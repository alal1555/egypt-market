"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import DynamicAttributes from "@/components/DynamicAttributes";
import { cleanAdAttributes } from "@/lib/utils";
import { notifyAdminPendingAd } from "@/lib/notify-pending-ad";
import { readStoredAccessToken } from "@/lib/auth-client";
import { fetchSellerPhone } from "@/lib/seller-phone";
import { PUBLIC_AD_SELECT } from "@/lib/public-ads";
import MyAdModerationNote from "@/components/MyAdModerationNote";
import { useTranslation } from "@/i18n/LocaleProvider";
import PhotoPicker, { photoFromUrl, type PhotoItem } from "@/components/PhotoPicker";
import LocationFields from "@/components/LocationFields";
import { formatListingLocation } from "@/lib/egypt-locations";
import { restUploadAdImage } from "@/lib/post-ad-api";

interface EditAdProps {
  params: Promise<{ id: string }>;
}

export default function EditAdPage({ params }: EditAdProps) {
  const { id } = use(params);
  const router = useRouter();
  const { t } = useTranslation();

  const [formData, setFormData] = useState<any>({
    title: "",
    price: "",
    location: "",
    description: "",
    category_slug: "",
    attributes: {},
    seller_phone: "",
  });

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [governorate, setGovernorate] = useState("");
  const [city, setCity] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [original, setOriginal] = useState<{
    title: string;
    price: string;
    location: string;
    description: string;
    seller_phone: string;
    attributes: string;
    images: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [makes, setMakes] = useState<{ id: number; name: string }[]>([]);
  const [loadingMakes, setLoadingMakes] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [adStatus, setAdStatus] = useState<string | null>(null);
  const [moderationNote, setModerationNote] = useState<{
    id: string;
    moderation_note?: string | null;
    moderation_note_at?: string | null;
  } | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      setLoadingMakes(true);
      const { data: makesData } = await supabase.from("makes").select("*").order("name");
      if (makesData) setMakes(makesData);
      setLoadingMakes(false);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      setUserId(user.id);

      const { data, error } = await supabase
        .from("ads")
        .select(`${PUBLIC_AD_SELECT},moderation_note,moderation_note_at`)
        .eq("id", id)
        .single();

      if (error || data.user_id !== user.id) {
        alert(t("editAd.unauthorized"));
        router.push("/my-ads");
        return;
      }

      const phone = (await fetchSellerPhone(id)) || "";
      setFormData({
        title: data.title,
        price: String(data.price),
        location: data.location,
        description: data.description || "",
        category_slug: data.category_slug,
        attributes: data.attributes || {},
        seller_phone: phone,
      });
      const attrs = (data.attributes || {}) as Record<string, string>;
      setGovernorate(typeof attrs.governorate === "string" ? attrs.governorate : "");
      setCity(typeof attrs.city === "string" ? attrs.city : "");
      setNeighborhood(typeof attrs.neighborhood === "string" ? attrs.neighborhood : "");
      setPhotos((data.images || []).map((url: string, index: number) => photoFromUrl(url, index)));
      setOriginal({
        title: data.title,
        price: String(data.price),
        location: data.location,
        description: data.description || "",
        seller_phone: phone,
        attributes: JSON.stringify(cleanAdAttributes(data.attributes || {})),
        images: JSON.stringify(data.images || []),
      });
      setAdStatus(data.status);
      setModerationNote({
        id,
        moderation_note: data.moderation_note,
        moderation_note_at: data.moderation_note_at,
      });
      setLoading(false);
    }
    init();
  }, [id, router, t]);

  const nextLocation = governorate && city ? formatListingLocation(governorate, city, neighborhood) : formData.location;
  const nextAttributes = cleanAdAttributes({ ...formData.attributes, governorate, city, neighborhood });
  const minorEdit = Boolean(
    original &&
      adStatus === "active" &&
      formData.title === original.title &&
      nextLocation === original.location &&
      formData.seller_phone === original.seller_phone &&
      JSON.stringify(Object.entries(nextAttributes).sort()) === JSON.stringify(Object.entries(JSON.parse(original.attributes)).sort()) &&
      JSON.stringify(photos.map((photo) => photo.url || "")) === original.images &&
      photos.every((photo) => photo.url),
  );

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    if (photos.length === 0) {
      alert(t("postAd.uploadPhotos"));
      return;
    }
    const confirmed = window.confirm(minorEdit ? t("editAd.confirmMinor") : t("editAd.confirmMajor"));
    if (!confirmed) return;
    setUpdating(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const accessToken = session?.access_token ?? readStoredAccessToken();
      if (!accessToken) throw new Error(t("postAd.mustLogin"));

      const imageUrls: string[] = [];
      for (let index = 0; index < photos.length; index++) {
        const photo = photos[index];
        if (photo.url) imageUrls.push(photo.url);
        else if (photo.file) imageUrls.push(await restUploadAdImage(accessToken, userId, photo.file, index));
      }

      const nextStatus = minorEdit ? "active" : "pending";
      const { error } = await supabase
        .from("ads")
        .update({
          title: formData.title,
          price: Number(formData.price),
          location: nextLocation,
          description: formData.description,
          attributes: nextAttributes,
          seller_phone: formData.seller_phone,
          images: imageUrls,
          status: nextStatus,
        })
        .eq("id", id)
        .eq("user_id", userId);

      if (error) throw error;

      if (nextStatus === "pending" && accessToken) notifyAdminPendingAd(accessToken, id);

      const message = minorEdit ? t("editAd.savedMinor") : adStatus === "active" ? t("editAd.savedActive") : t("editAd.savedPending");
      setSavedMessage(message);
      router.push(minorEdit ? "/my-ads" : "/my-ads?updated=1");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("postAd.somethingWrong");
      alert(t("editAd.updateFailed") + message);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="text-center py-20">{t("common.loading")}</div>;

  return (
    <div className="max-w-2xl mx-auto my-10 p-8 bg-white rounded-2xl border shadow-sm">
      <h1 className="text-3xl font-bold mb-4">{t("editAd.title")}</h1>
      {savedMessage ? (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {savedMessage}
        </p>
      ) : null}
      {moderationNote?.moderation_note?.trim() && moderationNote.moderation_note_at ? (
        <div className="mb-6">
          <MyAdModerationNote ad={moderationNote} />
        </div>
      ) : null}
      {adStatus === "active" && (
        <p className="mb-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {minorEdit ? t("editAd.minorWarning") : t("editAd.pendingWarning")}
        </p>
      )}
      <form onSubmit={handleUpdate} className="space-y-6">
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">{t("editAd.titleLabel")}</label>
          <input
            className="w-full px-4 py-3 border rounded-xl"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder={t("editAd.titlePlaceholder")}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">{t("editAd.priceLabel")}</label>
            <input
              className="w-full px-4 py-3 border rounded-xl"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              placeholder={t("editAd.pricePlaceholder")}
              required
            />
          </div>
        </div>

        {!governorate && formData.location ? (
          <p className="text-sm text-gray-500">{t("editAd.locationLabel")}: {formData.location}</p>
        ) : null}
        <LocationFields
          governorate={governorate}
          city={city}
          neighborhood={neighborhood}
          required={!formData.location}
          onChange={(next) => {
            setGovernorate(next.governorate);
            setCity(next.city);
            setNeighborhood(next.neighborhood);
          }}
        />

        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">{t("editAd.descriptionLabel")}</label>
          <textarea
            className="w-full px-4 py-3 border rounded-xl"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder={t("editAd.descriptionPlaceholder")}
            rows={4}
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-700 mb-1">{t("editAd.contactPhone")}</label>
          <input
            type="tel"
            className="w-full px-4 py-3 border rounded-xl"
            value={formData.seller_phone}
            onChange={(e) => setFormData({ ...formData, seller_phone: e.target.value })}
            placeholder={t("editAd.phonePlaceholder")}
            required
          />
        </div>

        <div className="p-4 bg-gray-50 rounded-xl border">
          <h3 className="font-bold text-gray-700 mb-4">{t("editAd.specifications")}</h3>
          <DynamicAttributes
            category={formData.category_slug}
            formData={formData}
            setFormData={setFormData}
            makes={makes}
            loadingMakes={loadingMakes}
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-700 mb-2">{t("editAd.images")}</label>
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </div>

        <button type="submit" disabled={updating} className="w-full bg-orange-600 text-white py-3 rounded-xl font-bold hover:bg-orange-700">
          {updating ? t("editAd.saving") : t("editAd.update")}
        </button>
      </form>
    </div>
  );
}
