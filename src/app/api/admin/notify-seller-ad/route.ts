import { NextResponse } from "next/server";
import { isBrevoConfigured, sendBrevoEmail } from "@/lib/brevo";
import { createSupabaseAdmin, getSiteUrl, getUserFromBearerToken } from "@/lib/supabase-admin";

type AdRow = {
  id: string;
  user_id: string;
  title: string | null;
  status: string;
  moderation_note: string | null;
};

export async function POST(request: Request) {
  try {
    if (!isBrevoConfigured()) {
      return NextResponse.json({ error: "brevo_not_configured" }, { status: 503 });
    }
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: "server_misconfigured" }, { status: 503 });
    }

    const user = await getUserFromBearerToken(request.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
    }

    const admin = createSupabaseAdmin();
    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role !== "admin" && profile?.role !== "super") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      adId?: string;
      kind?: string;
    };
    const adId = typeof body.adId === "string" ? body.adId.trim() : "";
    const kind = body.kind === "note" ? "note" : body.kind === "approved" ? "approved" : "";
    if (!adId || !kind) {
      return NextResponse.json({ error: "ad_id_required" }, { status: 400 });
    }

    const { data, error } = await admin
      .from("ads")
      .select("id, user_id, title, status, moderation_note")
      .eq("id", adId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const ad = data as AdRow | null;
    if (!ad) {
      return NextResponse.json({ error: "ad_not_found" }, { status: 404 });
    }

    const { data: seller } = await admin.auth.admin.getUserById(ad.user_id);
    const email = seller.user?.email?.trim();
    if (!email) {
      return NextResponse.json({ ok: true, skipped: "no_email" });
    }

    const siteUrl = getSiteUrl(request);
    const title = ad.title?.trim() || "your listing";
    const myAdsUrl = `${siteUrl}/my-ads`;
    const editUrl = `${siteUrl}/my-ads/edit/${ad.id}`;

    if (kind === "approved") {
      const subject = `Yaddii: your ad is live — ${title}`;
      const textContent = [
        "Your listing was approved and is now live on Yaddii.",
        "",
        `Title: ${title}`,
        `View your ads: ${myAdsUrl}`,
      ].join("\n");
      await sendBrevoEmail({
        to: email,
        subject,
        textContent,
        htmlContent: `<p>Your listing was approved and is now live on Yaddii.</p><p><strong>${escapeHtml(title)}</strong></p><p><a href="${escapeHtml(myAdsUrl)}">Open My Ads</a></p>`,
      });
    } else {
      const note = ad.moderation_note?.trim() || "";
      const subject = `Yaddii: note on your ad — ${title}`;
      const textContent = [
        "The Yaddii team left a note on your listing.",
        "",
        `Title: ${title}`,
        note ? `Note: ${note}` : "",
        `Edit your ad: ${editUrl}`,
      ]
        .filter(Boolean)
        .join("\n");
      await sendBrevoEmail({
        to: email,
        subject,
        textContent,
        htmlContent: `<p>The Yaddii team left a note on your listing.</p><p><strong>${escapeHtml(title)}</strong></p>${note ? `<p>${escapeHtml(note)}</p>` : ""}<p><a href="${escapeHtml(editUrl)}">Open the edit page</a></p>`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "notify_failed";
    console.error("[notify-seller-ad]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
