import type { Metadata } from "next";
import ProductClient from "./ProductClient";
import { fetchPublicAd, listingSeo } from "@/lib/seo-ads";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 300;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const ad = await fetchPublicAd(id);
  if (!ad) {
    return pageMetadata({
      title: "Listing not found",
      description: "This Yaddii listing is no longer available.",
      path: `/product/${id}`,
      index: false,
    });
  }
  const seo = listingSeo(ad);
  return pageMetadata({
    title: seo.title,
    description: seo.description,
    path: seo.path,
    image: ad.images?.[0] ?? null,
  });
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const ad = await fetchPublicAd(id);
  return <ProductClient initialAd={ad} />;
}
