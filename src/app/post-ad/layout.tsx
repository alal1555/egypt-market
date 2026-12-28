import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Post an ad",
  description: "Post a free classified ad on Yaddii for cars, property, electronics, and more in Egypt.",
  path: "/post-ad",
});

export default function PostAdLayout({ children }: { children: React.ReactNode }) {
  return children;
}
