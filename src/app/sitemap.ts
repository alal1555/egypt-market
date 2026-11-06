import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/share-ad";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteOrigin();
  const lastModified = new Date();

  const paths = [
    "",
    "/search",
    "/about",
    "/contact",
    "/pricing",
    "/terms",
    "/privacy",
    "/post-ad",
    "/login",
    "/signup",
  ];

  return paths.map((path) => ({
    url: `${base}${path}`,
    lastModified,
    changeFrequency: path === "" || path === "/search" ? ("daily" as const) : ("weekly" as const),
    priority: path === "" ? 1 : path === "/search" ? 0.95 : 0.7,
  }));
}
