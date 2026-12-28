import type { Metadata } from "next";
import ContactClient from "./ContactClient";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact us | Yaddii",
  description: "Contact Yaddii support at support@yaddii.com — help with listings, accounts, and feedback.",
  path: "/contact",
});

export default function ContactPage() {
  return <ContactClient />;
}
