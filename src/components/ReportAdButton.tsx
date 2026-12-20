"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useTranslation } from "@/i18n/LocaleProvider";

const REASONS = ["spam", "scam", "wrong_category", "offensive", "other"] as const;

export default function ReportAdButton({
  adId,
  loggedIn,
  isSeller,
}: {
  adId: string;
  loggedIn: boolean;
  isSeller: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]>("spam");
  const [details, setDetails] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isSeller) return null;

  const submit = async () => {
    setSaving(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) {
      setError(t("product.reportLogin"));
      setSaving(false);
      return;
    }
    const { error: insertError } = await supabase.from("ad_reports").insert({
      ad_id: adId,
      reporter_id: userId,
      reason,
      details: details.trim() || null,
    });
    setSaving(false);
    if (insertError) {
      setError(insertError.code === "23505" ? t("product.reportAlready") : t("product.reportFailed"));
      return;
    }
    setDone(true);
  };

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm border border-gray-100">
      {!loggedIn ? (
        <Link href={`/login?next=/product/${adId}`} className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-[#FF6321]">
          <Flag size={16} />
          {t("product.reportAd")}
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-[#FF6321]"
        >
          <Flag size={16} />
          {t("product.reportAd")}
        </button>
      )}

      {open && loggedIn ? (
        <div className="mt-3 space-y-3">
          {done ? (
            <p className="text-sm text-emerald-700">{t("product.reportThanks")}</p>
          ) : (
            <>
              <label className="block text-xs font-bold text-gray-600">
                {t("product.reportReason")}
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as (typeof REASONS)[number])}
                  className="mt-1 w-full p-2.5 border border-gray-200 rounded-xl text-sm"
                >
                  {REASONS.map((item) => (
                    <option key={item} value={item}>
                      {t(`product.reportReason_${item}`)}
                    </option>
                  ))}
                </select>
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t("product.reportDetails")}
                className="w-full p-2.5 border border-gray-200 rounded-xl text-sm min-h-20"
              />
              {error ? <p className="text-xs text-red-600">{error}</p> : null}
              <button
                type="button"
                onClick={() => void submit()}
                disabled={saving}
                className="w-full bg-gray-900 text-white text-sm font-bold py-2.5 rounded-xl disabled:opacity-60"
              >
                {saving ? t("auth.processing") : t("product.reportSubmit")}
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
