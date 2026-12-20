"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getSessionUser } from "@/lib/auth-client";
import { formatLocaleDate } from "@/lib/format-date";
import { useTranslation } from "@/i18n/LocaleProvider";

type NotificationRow = {
  id: string;
  kind: "message" | "moderation" | "ad_approved" | "ad_rejected";
  href: string;
  payload: { preview?: string; title?: string } | null;
  read_at: string | null;
  created_at: string;
};

export default function NotificationsPage() {
  const { t, locale } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const user = await getSessionUser();
      if (!active) return;
      if (!user) {
        setLoading(false);
        return;
      }
      setSignedIn(true);
      const { data } = await supabase
        .from("notifications")
        .select("id, kind, href, payload, read_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!active) return;
      setItems((data || []) as NotificationRow[]);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item)));
  };

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center text-gray-500">{t("common.loading")}</div>;
  }

  if (!signedIn) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-3xl shadow-lg border">
        <h1 className="text-2xl font-bold mb-4">{t("notifications.signInTitle")}</h1>
        <Link href="/login?next=/notifications" className="bg-[#FF6321] text-white px-6 py-3 rounded-xl font-bold">
          {t("notifications.login")}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-black text-gray-900 mb-6">{t("notifications.title")}</h1>
      {items.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-3xl border-2 border-dashed">
          <p className="text-gray-600 font-medium">{t("notifications.empty")}</p>
          <p className="text-sm text-gray-400 mt-1">{t("notifications.emptyHint")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              onClick={() => void markRead(item.id)}
              className={`block rounded-2xl border p-4 ${item.read_at ? "bg-white border-gray-100" : "bg-orange-50 border-orange-100"}`}
            >
              <p className="font-bold text-gray-900">{t(`notifications.kind_${item.kind}`)}</p>
              <p className="text-sm text-gray-600 mt-1">
                {item.payload?.preview || item.payload?.title || t("notifications.open")}
              </p>
              <p className="text-xs text-gray-400 mt-2">{formatLocaleDate(item.created_at, locale)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
