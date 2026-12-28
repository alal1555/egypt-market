import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/share-ad";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin/",
        "/auth/",
        "/wallet/",
        "/profile",
        "/my-ads",
        "/messages",
        "/notifications",
        "/favorites",
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
