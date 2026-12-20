"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getSessionUser } from "@/lib/auth-client";
import { useTranslation } from "@/i18n/LocaleProvider";

type MessageRow = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export default function MessageThreadPage() {
  const params = useParams();
  const threadId = String(params.id || "");
  const { t, locale } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [adId, setAdId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const user = await getSessionUser();
      if (!active) return;
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);
      const thread = await supabase
        .from("message_threads")
        .select("id, ad_id, ads(title)")
        .eq("id", threadId)
        .maybeSingle();
      if (!active) return;
      if (!thread.data) {
        setLoading(false);
        return;
      }
      const ad = Array.isArray(thread.data.ads) ? thread.data.ads[0] : thread.data.ads;
      setTitle(ad?.title || "");
      setAdId(thread.data.ad_id);
      const list = await supabase
        .from("messages")
        .select("id, sender_id, body, created_at")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true });
      if (!active) return;
      setMessages((list.data || []) as MessageRow[]);
      await supabase
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("thread_id", threadId)
        .neq("sender_id", user.id)
        .is("read_at", null);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [threadId]);

  const send = async () => {
    const text = body.trim();
    if (!text || !userId) return;
    setSending(true);
    setError(null);
    const inserted = await supabase
      .from("messages")
      .insert({ thread_id: threadId, sender_id: userId, body: text })
      .select("id, sender_id, body, created_at")
      .single();
    setSending(false);
    if (inserted.error || !inserted.data) {
      setError(t("messages.sendFailed"));
      return;
    }
    setMessages((prev) => [...prev, inserted.data as MessageRow]);
    setBody("");
  };

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center text-gray-500">{t("common.loading")}</div>;
  }

  if (!userId) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-3xl shadow-lg border">
        <h1 className="text-2xl font-bold mb-4">{t("messages.signInTitle")}</h1>
        <Link href={`/login?next=/messages/${threadId}`} className="bg-[#FF6321] text-white px-6 py-3 rounded-xl font-bold">
          {t("messages.login")}
        </Link>
      </div>
    );
  }

  if (!adId) {
    return <div className="min-h-[50vh] flex items-center justify-center text-gray-500">{t("messages.notFound")}</div>;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <Link href="/messages" className="text-sm font-bold text-[#FF6321]">{t("messages.back")}</Link>
      <h1 className="text-2xl font-black text-gray-900 mt-3 mb-1">{title || t("messages.listing")}</h1>
      <Link href={`/product/${adId}`} className="text-sm text-gray-500 hover:text-[#FF6321]">{t("messages.viewListing")}</Link>

      <div className="mt-6 space-y-3">
        {messages.map((message) => {
          const mine = message.sender_id === userId;
          return (
            <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${mine ? "bg-[#FF6321] text-white" : "bg-white border border-gray-100 text-gray-800"}`}>
                <p className="whitespace-pre-wrap">{message.body}</p>
                <p className={`text-[10px] mt-1 ${mine ? "text-orange-100" : "text-gray-400"}`}>
                  {new Date(message.created_at).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 space-y-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("messages.placeholder")}
          className="w-full p-3 border border-gray-200 rounded-xl text-sm min-h-24"
        />
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
        <button
          type="button"
          onClick={() => void send()}
          disabled={sending || !body.trim()}
          className="bg-[#FF6321] text-white font-bold px-5 py-2.5 rounded-xl disabled:opacity-60"
        >
          {sending ? t("auth.processing") : t("messages.send")}
        </button>
      </div>
    </div>
  );
}
