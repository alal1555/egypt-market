import type { Metadata } from "next";
import TermsClient from "./TermsClient";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Use | Yaddii Marketplace",
  description: "Terms of use for Yaddii Marketplace.",
  path: "/terms",
});

export default function TermsPage() {
  return <TermsClient />;
}
