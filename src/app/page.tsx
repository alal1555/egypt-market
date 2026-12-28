import type { Metadata } from "next";
import HomeClient from "./HomeClient";
import { fetchHomeFeed, type HomeFeedData } from "@/lib/home-feed";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 120;

export const metadata: Metadata = pageMetadata({
  path: "/",
  description:
    "Yaddii is Egypt’s marketplace: browse cars for sale, apartments and houses for sale or rent, phones, electronics, and more. Post free classified ads.",
});

export default async function HomePage() {
  let initial: HomeFeedData | null = null;
  try {
    initial = await fetchHomeFeed({ limit: 36 });
  } catch {
    initial = null;
  }
  return <HomeClient initial={initial} />;
}
