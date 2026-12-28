import { noIndexMetadata } from "@/lib/noindex";

export const metadata = noIndexMetadata;

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
