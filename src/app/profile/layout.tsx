import { noIndexMetadata } from "@/lib/noindex";

export const metadata = noIndexMetadata;

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
