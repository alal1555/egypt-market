import { NextResponse } from "next/server";
import { createSupabaseAdmin, getUserFromBearerToken } from "@/lib/supabase-admin";

function storagePathFromUrl(url: string): string | null {
  const marker = "/ad-images/";
  const idx = url.indexOf(marker);
  if (idx < 0) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

export async function POST(request: Request) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "server_misconfigured" }, { status: 503 });
  }

  const user = await getUserFromBearerToken(request.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const admin = createSupabaseAdmin();
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role === "admin" || profile?.role === "super") {
    return NextResponse.json({ error: "admin_account" }, { status: 403 });
  }

  const { data: ads } = await admin.from("ads").select("images").eq("user_id", user.id);
  const paths = (ads || [])
    .flatMap((ad) => (Array.isArray(ad.images) ? ad.images : []))
    .map((url) => storagePathFromUrl(String(url)))
    .filter((path): path is string => Boolean(path));

  if (paths.length > 0) {
    await admin.storage.from("ad-images").remove(paths);
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    return NextResponse.json({ error: "delete_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
