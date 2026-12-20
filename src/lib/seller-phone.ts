import { supabase } from "@/lib/supabase";

/** Reveal a seller phone only after the visitor asks. Guests never call this. */
export async function fetchSellerPhone(adId: string): Promise<string | null> {
  const rpc = await supabase.rpc("get_ad_seller_phone", { p_ad_id: adId });
  if (!rpc.error && typeof rpc.data === "string" && rpc.data.trim()) {
    return rpc.data.trim();
  }

  // Before supabase/seller-phone-privacy.sql is applied, the column is still readable.
  const fallback = await supabase.from("ads").select("seller_phone").eq("id", adId).maybeSingle();
  const phone = fallback.data?.seller_phone;
  return typeof phone === "string" && phone.trim() ? phone.trim() : null;
}

export function maskSellerPhone(): string {
  return "01••• ••• ••";
}
