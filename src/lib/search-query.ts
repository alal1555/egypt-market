import { CATEGORY_CONFIG } from "@/constants/categoryConfig";
import { mainCategoriesAr, subCategoriesAr } from "@/i18n/messages/catalog.ar";

const MAKE_ALIASES: Record<string, string[]> = {
  hyundai: ["هيونداي", "هيونداى", "هونداي"],
  toyota: ["تويوتا"],
  kia: ["كيا"],
  nissan: ["نيسان"],
  chevrolet: ["شيفروليه", "شيفرولية"],
  bmw: ["بي ام", "بي إم"],
  mercedes: ["مرسيدس", "مرسيدس بنز"],
  "mercedes-benz": ["مرسيدس"],
};

const WORD_SYNONYMS: string[][] = [
  ["apartment", "flat", "شقة", "شقه"],
  ["villa", "فيلا"],
  ["car", "cars", "سيارة", "سيارات", "عربيه", "عربية"],
  ["phone", "mobile", "موبايل", "هاتف"],
  ["laptop", "لابتوب"],
];

export function normalizeArabic(value: string) {
  return value
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

function arabicVariants(value: string) {
  const base = value.trim();
  if (!base) return [];
  const swapped = base.replace(/ي/g, "ى").replace(/ه/g, "ة");
  const normalized = base.replace(/ى/g, "ي").replace(/ة/g, "ه");
  return [...new Set([base, swapped, normalized])];
}

function synonymGroupFor(term: string) {
  const needle = normalizeArabic(term);
  const groups = [
    ...WORD_SYNONYMS,
    ...Object.entries(MAKE_ALIASES).map(([en, ar]) => [en, ...ar]),
    ...CATEGORY_CONFIG.flatMap((cat) => [
      [cat.name, mainCategoriesAr[cat.slug] || cat.name],
      ...cat.subs.map((sub) => [sub.name, subCategoriesAr[sub.slug] || sub.name]),
    ]),
  ];
  return groups.find((group) => group.some((item) => normalizeArabic(item) === needle)) || [term];
}

export function expandSearchTerms(raw: string) {
  const term = raw.trim();
  if (!term) return [];
  const expanded = new Set<string>();
  for (const item of synonymGroupFor(term)) {
    for (const variant of arabicVariants(item)) expanded.add(variant);
    expanded.add(item);
  }
  for (const variant of arabicVariants(term)) expanded.add(variant);
  return [...expanded].filter(Boolean).slice(0, 12);
}

export function textMatchesQuery(haystack: string, raw: string) {
  const needle = normalizeArabic(raw);
  if (!needle) return false;
  const hay = normalizeArabic(haystack);
  if (hay.includes(needle)) return true;
  return expandSearchTerms(raw).some((term) => hay.includes(normalizeArabic(term)));
}

export function matchingCategorySlugs(raw: string) {
  const slugs: string[] = [];
  for (const cat of CATEGORY_CONFIG) {
    if (textMatchesQuery(cat.name, raw) || textMatchesQuery(mainCategoriesAr[cat.slug] || "", raw)) {
      slugs.push(...cat.subs.map((sub) => sub.slug));
    }
    for (const sub of cat.subs) {
      if (textMatchesQuery(sub.name, raw) || textMatchesQuery(subCategoriesAr[sub.slug] || "", raw)) {
        slugs.push(sub.slug);
      }
    }
  }
  return [...new Set(slugs)];
}
