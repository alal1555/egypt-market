import { NextResponse } from "next/server";
import {
  getAdminNotifyEmail,
  isBrevoConfigured,
  sendBrevoEmail,
} from "@/lib/brevo";
import { createSupabaseAdmin, getSiteUrl, getUserFromBearerToken } from "@/lib/supabase-admin";

type AdRow = {
  id: string;
  user_id: string;
  title: string | null;
  category_slug: string | null;
  location: string | null;
  status: string;
  price: number | null;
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

    const body = (await request.json().catch(() => ({}))) as { adId?: string };
    const adId = typeof body.adId === "string" ? body.adId.trim() : "";
    if (!adId) {
      return NextResponse.json({ error: "ad_id_required" }, { status: 400 });
    }

    const admin = createSupabaseAdmin();
    const { data, error } = await admin
      .from("ads")
      .select("id, user_id, title, category_slug, location, status, price")
      .eq("id", adId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const ad = data as AdRow | null;
    if (!ad) {
      return NextResponse.json({ error: "ad_not_found" }, { status: 404 });
    }

    if (ad.user_id !== user.id) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    if (ad.status !== "pending") {
      return NextResponse.json({ ok: true, skipped: "not_pending" });
    }

    const siteUrl = getSiteUrl(request);
    const adminUrl = `${siteUrl}/admin/dashboard`;
    const title = ad.title?.trim() || "(untitled)";
    const category = ad.category_slug || "—";
    const location = ad.location || "—";
    const price =
      typeof ad.price === "number" && Number.isFinite(ad.price)
        ? `${ad.price.toLocaleString("en-EG")} EGP`
        : "—";

    const subject = `Yaddii: new ad pending — ${title}`;
    const textContent = [
      "A new listing is waiting for approval.",
      "",
      `Title: ${title}`,
      `Category: ${category}`,
      `Location: ${location}`,
      `Price: ${price}`,
      `Ad ID: ${ad.id}`,
      "",
      `Review: ${adminUrl}`,
    ].join("\n");

    const htmlContent = `
      <div style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">
        <p><strong>A new listing is waiting for approval.</strong></p>
        <ul>
          <li><strong>Title:</strong> ${escapeHtml(title)}</li>
          <li><strong>Category:</strong> ${escapeHtml(category)}</li>
          <li><strong>Location:</strong> ${escapeHtml(location)}</li>
          <li><strong>Price:</strong> ${escapeHtml(price)}</li>
          <li><strong>Ad ID:</strong> ${escapeHtml(ad.id)}</li>
        </ul>
        <p><a href="${escapeHtml(adminUrl)}">Open admin dashboard</a></p>
      </div>
    `.trim();

    await sendBrevoEmail({
      to: getAdminNotifyEmail(),
      subject,
      htmlContent,
      textContent,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "notify_failed";
    console.error("[notify-pending-ad]", message);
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
