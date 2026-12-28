import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/share-ad";

export function absoluteUrl(path: string): string {
  const base = getSiteOrigin().replace(/\/$/, "");
  if (!path || path === "/") return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function pageMetadata(input: {
  title?: string;
  description?: string;
  path: string;
  index?: boolean;
  image?: string | null;
}): Metadata {
  const url = absoluteUrl(input.path);
  const index = input.index !== false;
  const metadata: Metadata = {
    alternates: { canonical: url },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      url,
      ...(input.title ? { title: input.title } : {}),
      ...(input.description ? { description: input.description } : {}),
      ...(input.image ? { images: [{ url: input.image }] } : {}),
    },
  };
  if (input.title) metadata.title = input.title;
  if (input.description) metadata.description = input.description;
  return metadata;
}

export function clipDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}
