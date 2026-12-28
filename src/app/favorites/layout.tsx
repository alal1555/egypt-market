import { noIndexMetadata } from "@/lib/noindex";

export const metadata = noIndexMetadata;

export default function FavoritesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
