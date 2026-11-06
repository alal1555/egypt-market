import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Almarai } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import Providers from "@/components/Providers";
import { LOCALE_STORAGE_KEY } from "@/i18n/types";
import { getSiteOrigin } from "@/lib/share-ad";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const almarai = Almarai({
  variable: "--font-almarai",
  subsets: ["arabic"],
  weight: ["400", "700", "800"],
});

const siteUrl = getSiteOrigin();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Yaddii — Cars, homes & more for sale & rent in Egypt",
    template: "%s | Yaddii",
  },
  description:
    "Yaddii is Egypt’s marketplace: browse cars for sale, apartments and houses for sale or rent, phones, electronics, and more. Post free classified ads.",
  keywords: [
    "Yaddii",
    "Yaddii Egypt",
    "classifieds Egypt",
    "cars for sale Egypt",
    "used cars Egypt",
    "apartment for sale Cairo",
    "flat for rent Egypt",
    "house for sale Egypt",
    "property for rent Egypt",
    "buy sell Egypt",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_EG",
    alternateLocale: ["ar_EG"],
    url: siteUrl,
    siteName: "Yaddii",
    title: "Yaddii — Classifieds in Egypt (cars, property & more)",
    description:
      "Find cars, flats, houses, rentals, and more on Yaddii. Post your listing and reach buyers across Egypt.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Yaddii — Egypt classifieds marketplace",
    description:
      "Cars, homes, electronics & more for sale or rent. Browse listings on Yaddii.",
  },
  robots: {
    index: true,
    follow: true,
  },
};
export const viewport: Viewport = {
  themeColor: '#ffffff',
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${almarai.variable} antialiased m-0 p-0`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var l=localStorage.getItem("${LOCALE_STORAGE_KEY}");if(l==="ar"){document.documentElement.lang="ar";document.documentElement.dir="rtl";}}catch(e){}})();`,
          }}
        />
      </head>
      <body 
        className="bg-gray-50 text-gray-900 m-0 p-0" 
        style={{ backgroundColor: '#f9fafb', colorScheme: 'light' }}
>
        <Providers>
        {/* Fixed Top Header Layout */}
        <Navbar />
        
        {/* 🌟 THE PERFECT BALANCE:
          We wrap {children} in a container that adds standard navbar clearance (pt-14 md:pt-16).
          This ensures all sub-pages (login, favorites, search) clear the navbar instantly!
          
          Don't worry about the home page—we will adjust its padding in the step below so 
          it doesn't look double-spaced.
        */}
        <div className="pt-[102px] md:pt-[60px] pb-20 md:pb-0 min-h-screen flex flex-col">
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
        {/* Fixed Mobile Bottom Navigation */}
        <BottomNav /> 
        </Providers>
      </body>
    </html>
  );
}