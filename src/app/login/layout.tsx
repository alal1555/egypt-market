import { noIndexMetadata } from "@/lib/noindex";

export const metadata = noIndexMetadata;

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
