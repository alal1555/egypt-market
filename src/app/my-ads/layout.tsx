import { noIndexMetadata } from "@/lib/noindex";

export const metadata = noIndexMetadata;

export default function MyAdsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
