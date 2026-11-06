import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/share-ad";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/auth/callback", "/wallet/", "/profile"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
