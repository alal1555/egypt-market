"use client";

import { EGYPT_GOVERNORATES, findGovernorate, placeLabel } from "@/lib/egypt-locations";
import { useTranslation } from "@/i18n/LocaleProvider";

export default function LocationFields({
  governorate,
  city,
  neighborhood,
  onChange,
  required = true,
}: {
  governorate: string;
  city: string;
  neighborhood: string;
  required?: boolean;
  onChange: (next: { governorate: string; city: string; neighborhood: string }) => void;
}) {
  const { t, locale } = useTranslation();
  const cities = findGovernorate(governorate)?.cities || [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-bold text-gray-700 mb-1">{t("postAd.governorateLabel")}</label>
        <select
          required={required}
          value={governorate}
          onChange={(e) => onChange({ governorate: e.target.value, city: "", neighborhood })}
          className="w-full p-4 border rounded-lg bg-white"
        >
          <option value="">{t("postAd.selectGovernorate")}</option>
          {EGYPT_GOVERNORATES.map((gov) => (
            <option key={gov.id} value={gov.id}>{placeLabel(gov, locale)}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm font-bold text-gray-700 mb-1">{t("postAd.cityLabel")}</label>
        <select
          required={required}
          value={city}
          disabled={!governorate}
          onChange={(e) => onChange({ governorate, city: e.target.value, neighborhood })}
          className="w-full p-4 border rounded-lg bg-white disabled:opacity-50"
        >
          <option value="">{t("postAd.selectCity")}</option>
          {cities.map((item) => (
            <option key={item.id} value={item.id}>{placeLabel(item, locale)}</option>
          ))}
        </select>
      </div>
      <div className="md:col-span-2">
        <label className="block text-sm font-bold text-gray-700 mb-1">{t("postAd.neighborhoodLabel")}</label>
        <input
          type="text"
          value={neighborhood}
          onChange={(e) => onChange({ governorate, city, neighborhood: e.target.value })}
          placeholder={t("postAd.neighborhoodPlaceholder")}
          className="w-full p-4 border rounded-lg"
        />
      </div>
    </div>
  );
}
