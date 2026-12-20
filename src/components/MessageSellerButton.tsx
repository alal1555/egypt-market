"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useTranslation } from "@/i18n/LocaleProvider";

export default function MessageSellerButton({
  adId,
  sellerId,
  loggedIn,
  isSeller,
}: {
  adId: string;
  sellerId: string;
  loggedIn: boolean;
  isSeller: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isSeller) return null;

  if (!loggedIn) {
    return (
      <Link
        href={`/login?next=/product/${adId}`}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-sm border border-gray-200 text-gray-700 hover:border-[#FF6321] hover:text-[#FF6321]"
      >
        <MessageCircle size={16} />
        {t("product.messageSeller")}
      </Link>
    );
  }

  const send = async () => {
    const text = body.trim();
    if (!text) return;
    setSaving(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) {
      setError(t("product.messageLogin"));
      setSaving(false);
      return;
    }

    const existing = await supabase
      .from("message_threads")
      .select("id")
      .eq("ad_id", adId)
      .eq("buyer_id", userId)
      .maybeSingle();

    let threadId = existing.data?.id as string | undefined;
    if (!threadId) {
      const created = await supabase
        .from("message_threads")
        .insert({ ad_id: adId, buyer_id: userId, seller_id: sellerId })
        .select("id")
        .single();
      if (created.error || !created.data) {
        setSaving(false);
        setError(t("product.messageFailed"));
        return;
      }
      threadId = created.data.id;
    }

    const sent = await supabase.from("messages").insert({
      thread_id: threadId,
      sender_id: userId,
      body: text,
    });
    setSaving(false);
    if (sent.error) {
      setError(t("product.messageFailed"));
      return;
    }
    router.push(`/messages/${threadId}`);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-sm border border-gray-200 text-gray-700 hover:border-[#FF6321] hover:text-[#FF6321]"
      >
        <MessageCircle size={16} />
        {t("product.messageSeller")}
      </button>
      {open ? (
        <div className="space-y-2">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t("product.messagePlaceholder")}
            className="w-full p-3 border border-gray-200 rounded-xl text-sm min-h-24"
          />
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <button
            type="button"
            onClick={() => void send()}
            disabled={saving || !body.trim()}
            className="w-full bg-[#FF6321] text-white text-sm font-bold py-2.5 rounded-xl disabled:opacity-60"
          >
            {saving ? t("auth.processing") : t("product.messageSend")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
