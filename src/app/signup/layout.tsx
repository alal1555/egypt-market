import { noIndexMetadata } from "@/lib/noindex";

export const metadata = noIndexMetadata;

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
