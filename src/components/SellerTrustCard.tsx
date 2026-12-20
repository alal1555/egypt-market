"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Calendar } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatLocaleDate } from "@/lib/format-date";
import { useTranslation } from "@/i18n/LocaleProvider";

type SellerCard = {
  seller_id: string;
  full_name: string | null;
  member_since: string | null;
  phone_verified: boolean;
};

export default function SellerTrustCard({ adId }: { adId: string }) {
  const { t, locale } = useTranslation();
  const [card, setCard] = useState<SellerCard | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.rpc("get_public_seller_card", { p_ad_id: adId }).then(({ data }) => {
      if (!active) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (row) setCard(row as SellerCard);
    });
    return () => {
      active = false;
    };
  }, [adId]);

  if (!card) return null;

  const name = card.full_name || t("product.sellerFallback");
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const since = card.member_since ? formatLocaleDate(card.member_since, locale) : "";

  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm border border-gray-100">
      <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-3">{t("product.seller")}</p>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-orange-50 text-[#FF6321] flex items-center justify-center text-lg font-black">
          {initial}
        </div>
        <div>
          <p className="font-bold text-gray-900">{name}</p>
          {since ? (
            <p className="text-xs text-gray-500 inline-flex items-center gap-1 mt-0.5">
              <Calendar size={12} />
              {t("profile.memberSince", { date: since })}
            </p>
          ) : null}
        </div>
      </div>
      {card.phone_verified ? (
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
          <BadgeCheck size={14} />
          {t("product.verifiedSeller")}
        </p>
      ) : (
        <p className="mt-3 text-xs text-gray-500">{t("product.unverifiedSeller")}</p>
      )}
    </div>
  );
}
