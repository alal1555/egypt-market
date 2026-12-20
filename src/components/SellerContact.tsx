"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";
import { fetchSellerPhone, maskSellerPhone } from "@/lib/seller-phone";
import { formatPhoneForLink } from "@/lib/utils";
import { useTranslation } from "@/i18n/LocaleProvider";

type Props = {
  adId: string;
  loggedIn: boolean;
  sold?: boolean;
  callLabel?: string;
  whatsappLabel?: string;
};

export default function SellerContact({
  adId,
  loggedIn,
  sold = false,
  callLabel,
  whatsappLabel,
}: Props) {
  const { t } = useTranslation();
  const [phone, setPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (sold) {
    return (
      <p className="text-center text-sm font-bold text-gray-700 bg-gray-100 rounded-2xl py-4">
        {t("product.soldNoContact")}
      </p>
    );
  }

  const reveal = async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchSellerPhone(adId);
      if (!next) {
        setError(t("product.noPhone"));
        return;
      }
      setPhone(next);
    } catch {
      setError(t("product.phoneRevealFailed"));
    } finally {
      setLoading(false);
    }
  };

  if (!phone) {
    return (
      <div className="space-y-3">
        <p className="text-center text-lg font-black tracking-wide text-gray-800" dir="ltr">
          {maskSellerPhone()}
        </p>
        {loggedIn ? (
          <button
            type="button"
            onClick={() => void reveal()}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-[#FF6321] py-4 rounded-2xl font-bold text-white hover:bg-[#e85a1e] disabled:opacity-60"
          >
            <Phone size={20} />
            {loading ? t("product.showingNumber") : t("product.showNumber")}
          </button>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent(`/product/${adId}`)}`}
            className="w-full flex items-center justify-center gap-3 bg-[#FF6321] py-4 rounded-2xl font-bold text-white hover:bg-[#e85a1e]"
          >
            <Phone size={20} /> {t("product.loginToShowNumber")}
          </Link>
        )}
        {error ? <p className="text-center text-sm text-red-600">{error}</p> : null}
      </div>
    );
  }

  const phoneLink = formatPhoneForLink(phone);

  return (
    <div className="space-y-3">
      <p className="text-center text-lg font-black text-gray-900" dir="ltr">
        {phone}
      </p>
      <a
        href={`tel:+${phoneLink}`}
        className="w-full flex items-center justify-center gap-3 bg-[#FF6321] py-4 rounded-2xl font-bold text-white hover:bg-[#e85a1e]"
      >
        <Phone size={20} /> {callLabel ?? t("product.callSeller")}
      </a>
      <a
        href={`https://wa.me/${phoneLink}`}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full flex items-center justify-center gap-3 border-2 border-[#FF6321] py-4 rounded-2xl font-bold text-[#FF6321] hover:bg-orange-50"
      >
        <MessageCircle size={20} /> {whatsappLabel ?? t("product.whatsapp")}
      </a>
    </div>
  );
}
