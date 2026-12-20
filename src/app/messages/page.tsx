"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getSessionUser } from "@/lib/auth-client";
import { formatLocaleDate } from "@/lib/format-date";
import { useTranslation } from "@/i18n/LocaleProvider";

type ThreadRow = {
  id: string;
  ad_id: string;
  buyer_id: string;
  seller_id: string;
  updated_at: string;
  ads: { title: string } | { title: string }[] | null;
};

export default function MessagesPage() {
  const { t, locale } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [threads, setThreads] = useState<ThreadRow[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const user = await getSessionUser();
      if (!active) return;
      if (!user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }
      setSignedIn(true);
      const { data } = await supabase
        .from("message_threads")
        .select("id, ad_id, buyer_id, seller_id, updated_at, ads(title)")
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .order("updated_at", { ascending: false });
      if (!active) return;
      setThreads((data || []) as ThreadRow[]);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center text-gray-500">{t("common.loading")}</div>;
  }

  if (!signedIn) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-3xl shadow-lg border">
        <h1 className="text-2xl font-bold mb-4">{t("messages.signInTitle")}</h1>
        <Link href="/login?next=/messages" className="bg-[#FF6321] text-white px-6 py-3 rounded-xl font-bold">
          {t("messages.login")}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-black text-gray-900 mb-6">{t("messages.title")}</h1>
      {threads.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-3xl border-2 border-dashed">
          <p className="text-gray-600 font-medium">{t("messages.empty")}</p>
          <p className="text-sm text-gray-400 mt-1">{t("messages.emptyHint")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {threads.map((thread) => {
            const ad = Array.isArray(thread.ads) ? thread.ads[0] : thread.ads;
            return (
              <Link
                key={thread.id}
                href={`/messages/${thread.id}`}
                className="block bg-white border border-gray-100 rounded-2xl p-4 hover:border-[#FF6321] transition"
              >
                <p className="font-bold text-gray-900">{ad?.title || t("messages.listing")}</p>
                <p className="text-xs text-gray-500 mt-1">{formatLocaleDate(thread.updated_at, locale)}</p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
