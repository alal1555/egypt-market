export type PlaceName = { id: string; en: string; ar: string };

export type Governorate = PlaceName & { cities: PlaceName[] };

export const EGYPT_GOVERNORATES: Governorate[] = [
  { id: "cairo", en: "Cairo", ar: "القاهرة", cities: [
    { id: "cairo-city", en: "Cairo", ar: "القاهرة" },
    { id: "nasr-city", en: "Nasr City", ar: "مدينة نصر" },
    { id: "maadi", en: "Maadi", ar: "المعادي" },
    { id: "heliopolis", en: "Heliopolis", ar: "مصر الجديدة" },
    { id: "new-cairo", en: "New Cairo", ar: "القاهرة الجديدة" },
    { id: "shorouk", en: "El Shorouk", ar: "الشروق" },
    { id: "rehab", en: "El Rehab", ar: "الرحاب" },
    { id: "helwan", en: "Helwan", ar: "حلوان" },
  ]},
  { id: "giza", en: "Giza", ar: "الجيزة", cities: [
    { id: "giza-city", en: "Giza", ar: "الجيزة" },
    { id: "dokki", en: "Dokki", ar: "الدقي" },
    { id: "mohandessin", en: "Mohandessin", ar: "المهندسين" },
    { id: "haram", en: "Haram", ar: "الهرم" },
    { id: "faisal", en: "Faisal", ar: "فيصل" },
    { id: "6th-october", en: "6th of October", ar: "السادس من أكتوبر" },
    { id: "sheikh-zayed", en: "Sheikh Zayed", ar: "الشيخ زايد" },
  ]},
  { id: "alexandria", en: "Alexandria", ar: "الإسكندرية", cities: [
    { id: "alexandria-city", en: "Alexandria", ar: "الإسكندرية" },
    { id: "miami", en: "Miami", ar: "ميامي" },
    { id: "smouha", en: "Smouha", ar: "سموحة" },
    { id: "borg-el-arab", en: "Borg El Arab", ar: "برج العرب" },
  ]},
  { id: "qalyubia", en: "Qalyubia", ar: "القليوبية", cities: [
    { id: "banha", en: "Banha", ar: "بنها" },
    { id: "shubra-el-kheima", en: "Shubra El Kheima", ar: "شبرا الخيمة" },
    { id: "obour", en: "Obour", ar: "العبور" },
  ]},
  { id: "sharqia", en: "Sharqia", ar: "الشرقية", cities: [
    { id: "zagazig", en: "Zagazig", ar: "الزقازيق" },
    { id: "10th-ramadan", en: "10th of Ramadan", ar: "العاشر من رمضان" },
  ]},
  { id: "dakahlia", en: "Dakahlia", ar: "الدقهلية", cities: [
    { id: "mansoura", en: "Mansoura", ar: "المنصورة" },
    { id: "talkha", en: "Talkha", ar: "طلخا" },
  ]},
  { id: "beheira", en: "Beheira", ar: "البحيرة", cities: [
    { id: "damanhour", en: "Damanhour", ar: "دمنهور" },
    { id: "kafr-el-dawwar", en: "Kafr El Dawwar", ar: "كفر الدوار" },
  ]},
  { id: "gharbia", en: "Gharbia", ar: "الغربية", cities: [
    { id: "tanta", en: "Tanta", ar: "طنطا" },
    { id: "mahalla", en: "El Mahalla El Kubra", ar: "المحلة الكبرى" },
  ]},
  { id: "monufia", en: "Monufia", ar: "المنوفية", cities: [
    { id: "shibin-el-kom", en: "Shibin El Kom", ar: "شبين الكوم" },
    { id: "sadat", en: "Sadat City", ar: "مدينة السادات" },
  ]},
  { id: "kafr-el-sheikh", en: "Kafr El Sheikh", ar: "كفر الشيخ", cities: [
    { id: "kafr-el-sheikh-city", en: "Kafr El Sheikh", ar: "كفر الشيخ" },
    { id: "desouk", en: "Desouk", ar: "دسوق" },
  ]},
  { id: "damietta", en: "Damietta", ar: "دمياط", cities: [
    { id: "damietta-city", en: "Damietta", ar: "دمياط" },
    { id: "new-damietta", en: "New Damietta", ar: "دمياط الجديدة" },
  ]},
  { id: "port-said", en: "Port Said", ar: "بورسعيد", cities: [
    { id: "port-said-city", en: "Port Said", ar: "بورسعيد" },
  ]},
  { id: "ismailia", en: "Ismailia", ar: "الإسماعيلية", cities: [
    { id: "ismailia-city", en: "Ismailia", ar: "الإسماعيلية" },
  ]},
  { id: "suez", en: "Suez", ar: "السويس", cities: [
    { id: "suez-city", en: "Suez", ar: "السويس" },
  ]},
  { id: "north-sinai", en: "North Sinai", ar: "شمال سيناء", cities: [
    { id: "arish", en: "Arish", ar: "العريش" },
  ]},
  { id: "south-sinai", en: "South Sinai", ar: "جنوب سيناء", cities: [
    { id: "sharm", en: "Sharm El Sheikh", ar: "شرم الشيخ" },
    { id: "dahab", en: "Dahab", ar: "دهب" },
  ]},
  { id: "red-sea", en: "Red Sea", ar: "البحر الأحمر", cities: [
    { id: "hurghada", en: "Hurghada", ar: "الغردقة" },
    { id: "marsa-alam", en: "Marsa Alam", ar: "مرسى علم" },
  ]},
  { id: "faiyum", en: "Faiyum", ar: "الفيوم", cities: [
    { id: "faiyum-city", en: "Faiyum", ar: "الفيوم" },
  ]},
  { id: "beni-suef", en: "Beni Suef", ar: "بني سويف", cities: [
    { id: "beni-suef-city", en: "Beni Suef", ar: "بني سويف" },
  ]},
  { id: "minya", en: "Minya", ar: "المنيا", cities: [
    { id: "minya-city", en: "Minya", ar: "المنيا" },
  ]},
  { id: "asyut", en: "Asyut", ar: "أسيوط", cities: [
    { id: "asyut-city", en: "Asyut", ar: "أسيوط" },
  ]},
  { id: "sohag", en: "Sohag", ar: "سوهاج", cities: [
    { id: "sohag-city", en: "Sohag", ar: "سوهاج" },
  ]},
  { id: "qena", en: "Qena", ar: "قنا", cities: [
    { id: "qena-city", en: "Qena", ar: "قنا" },
  ]},
  { id: "luxor", en: "Luxor", ar: "الأقصر", cities: [
    { id: "luxor-city", en: "Luxor", ar: "الأقصر" },
  ]},
  { id: "aswan", en: "Aswan", ar: "أسوان", cities: [
    { id: "aswan-city", en: "Aswan", ar: "أسوان" },
  ]},
  { id: "new-valley", en: "New Valley", ar: "الوادي الجديد", cities: [
    { id: "kharga", en: "Kharga", ar: "الخارجة" },
  ]},
  { id: "matrouh", en: "Matrouh", ar: "مطروح", cities: [
    { id: "marsa-matrouh", en: "Marsa Matrouh", ar: "مرسى مطروح" },
  ]},
];

export function findGovernorate(id: string) {
  return EGYPT_GOVERNORATES.find((gov) => gov.id === id);
}

export function findCity(governorateId: string, cityId: string) {
  return findGovernorate(governorateId)?.cities.find((city) => city.id === cityId);
}

export function placeLabel(place: PlaceName, locale: "en" | "ar") {
  return locale === "ar" ? place.ar : place.en;
}

export function formatListingLocation(governorateId: string, cityId: string, neighborhood: string) {
  const gov = findGovernorate(governorateId);
  const city = findCity(governorateId, cityId);
  const parts = [neighborhood.trim(), city?.en, gov?.en].filter(Boolean);
  return [...new Set(parts)].join(", ");
}

export function locationSearchTerms(governorateId: string, cityId: string) {
  const gov = findGovernorate(governorateId);
  const city = cityId ? findCity(governorateId, cityId) : undefined;
  const terms = city ? [city.en, city.ar] : gov ? [gov.en, gov.ar, ...gov.cities.flatMap((item) => [item.en, item.ar])] : [];
  return [...new Set(terms.filter(Boolean))];
}
