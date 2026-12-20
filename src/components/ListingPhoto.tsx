"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { useTranslation } from "@/i18n/LocaleProvider";

type Props = {
  src?: string | null;
  alt: string;
  className?: string;
};

export default function ListingPhoto({ src, alt, className = "" }: Props) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const showPlaceholder = !src || failed;

  if (showPlaceholder) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gray-100 text-gray-400 ${className}`}
        role="img"
        aria-label={t("listing.noPhoto")}
      >
        <ImageOff size={28} aria-hidden />
        <span className="text-xs font-semibold">{t("listing.noPhoto")}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
