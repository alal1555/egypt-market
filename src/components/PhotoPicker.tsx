"use client";

import { useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslation } from "@/i18n/LocaleProvider";

export const MAX_AD_PHOTOS = 10;
export const MAX_AD_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type PhotoItem = {
  id: string;
  preview: string;
  file?: File;
  url?: string;
  name: string;
};

export function photoFromFile(file: File): PhotoItem {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
    preview: URL.createObjectURL(file),
    file,
    name: file.name,
  };
}

export function photoFromUrl(url: string, index: number): PhotoItem {
  return {
    id: `url-${index}-${url}`,
    preview: url,
    url,
    name: url.split("/").pop() || `photo-${index + 1}`,
  };
}

export function validatePhotoFiles(files: File[], existingCount: number, t: (key: string, vars?: Record<string, string | number>) => string) {
  if (existingCount + files.length > MAX_AD_PHOTOS) {
    return t("postAd.photoLimit", { max: MAX_AD_PHOTOS });
  }
  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type)) return t("postAd.photoType");
    if (file.size > MAX_AD_PHOTO_BYTES) return t("postAd.photoSize");
  }
  return null;
}

export default function PhotoPicker({
  photos,
  onChange,
}: {
  photos: PhotoItem[];
  onChange: (photos: PhotoItem[]) => void;
}) {
  const { t } = useTranslation();
  const countLabel = useMemo(() => {
    if (photos.length === 1) return t("postAd.oneImageSelected");
    if (photos.length > 1) return t("postAd.imagesSelected", { count: photos.length });
    return t("postAd.uploadPhotos");
  }, [photos.length, t]);

  useEffect(() => {
    return () => {
      photos.forEach((photo) => {
        if (photo.file) URL.revokeObjectURL(photo.preview);
      });
    };
    // Revoke only on unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= photos.length) return;
    const copy = [...photos];
    [copy[index], copy[next]] = [copy[next], copy[index]];
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-orange-500 transition cursor-pointer relative bg-gray-50">
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const files = Array.from(event.target.files || []);
            event.target.value = "";
            const error = validatePhotoFiles(files, photos.length, t);
            if (error) {
              alert(error);
              return;
            }
            onChange([...photos, ...files.map(photoFromFile)]);
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <p className="text-gray-500 font-medium">{countLabel}</p>
        <p className="text-xs text-gray-400 mt-2">{t("postAd.photoGuidance", { max: MAX_AD_PHOTOS })}</p>
      </div>

      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {photos.map((photo, index) => (
            <div key={photo.id} className="rounded-xl border bg-white overflow-hidden">
              <div className="relative h-28 bg-gray-50">
                <img src={photo.preview} alt={photo.name} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => onChange(photos.filter((item) => item.id !== photo.id))}
                  className="absolute top-1 end-1 bg-red-500 text-white p-1 rounded-full"
                  aria-label={t("postAd.removePhoto")}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="px-2 py-2 flex items-center justify-between gap-1">
                <span className="text-[11px] text-gray-500 truncate">{photo.name}</span>
                <span className="flex gap-1">
                  <button type="button" onClick={() => move(index, -1)} className="p-1 rounded border text-gray-600" aria-label={t("postAd.movePhotoEarlier")}>
                    <ChevronLeft size={14} />
                  </button>
                  <button type="button" onClick={() => move(index, 1)} className="p-1 rounded border text-gray-600" aria-label={t("postAd.movePhotoLater")}>
                    <ChevronRight size={14} />
                  </button>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
