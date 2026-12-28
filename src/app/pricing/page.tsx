import type { Metadata } from "next";
import PricingClient from "./PricingClient";
import { FREE_LISTINGS_PROMO } from "@/constants/adPricing";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = FREE_LISTINGS_PROMO
  ? pageMetadata({
      title: "Free listings | Yaddii",
      description: "Post classified ads on Yaddii for free — all categories on yaddii.com.",
      path: "/pricing",
    })
  : pageMetadata({
      title: "Ad Pricing | Yaddii Marketplace",
      description:
        "Yaddii ad posting prices — free starter ads, welcome wallet balance, and standard listing fees in EGP.",
      path: "/pricing",
    });

export default function PricingPage() {
  return <PricingClient />;
}
