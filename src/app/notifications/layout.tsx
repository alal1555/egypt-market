import { noIndexMetadata } from "@/lib/noindex";

export const metadata = noIndexMetadata;

export default function NotificationsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
