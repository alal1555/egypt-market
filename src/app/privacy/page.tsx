import type { Metadata } from "next";
import PrivacyClient from "./PrivacyClient";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy | Yaddii Marketplace",
  description: "Privacy policy for Yaddii Marketplace.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <PrivacyClient />;
}
