import type { Metadata } from "next";
import AboutClient from "./AboutClient";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "About | Yaddii Marketplace",
  description: "About Yaddii — Egypt's classifieds marketplace.",
  path: "/about",
});

export default function AboutPage() {
  return <AboutClient />;
}
