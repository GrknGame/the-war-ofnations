import { Country, Language, NewsItem } from '../types/game';
import { UI_TRANSLATIONS } from './sections/ui';
import { PANEL_TRANSLATIONS } from './sections/panels';
import { BUILDING_CATEGORY_LABELS, GLOSSARY_ITEMS } from './sections/buildingsAndUnits';

export const TRANSLATIONS: Record<Language, Record<string, string>> = {
  tr: { ...UI_TRANSLATIONS.tr, ...PANEL_TRANSLATIONS.tr },
  en: { ...UI_TRANSLATIONS.en, ...PANEL_TRANSLATIONS.en },
  fr: { ...UI_TRANSLATIONS.fr, ...PANEL_TRANSLATIONS.fr },
  ja: { ...UI_TRANSLATIONS.ja, ...PANEL_TRANSLATIONS.ja },
};

export { BUILDING_CATEGORY_LABELS, GLOSSARY_ITEMS };

const MISSING_KEYS = new Set<string>();

export function getMissingTranslationKeys(): string[] {
  return Array.from(MISSING_KEYS).sort();
}

export function t(lang: Language, key: string, vars?: Record<string, string | number>): string {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.tr;
  let raw = dict[key];
  if (raw === undefined) {
    MISSING_KEYS.add(`${lang}:${key}`);
    raw = TRANSLATIONS.en[key] ?? TRANSLATIONS.tr[key] ?? key;
  }
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function useTranslation(lang: Language = 'tr') {
  return (key: string, vars?: Record<string, string | number>): string => t(lang, key, vars);
}

const LOCALE_MAP: Record<Language, string> = {
  tr: 'tr-TR',
  en: 'en-US',
  fr: 'fr-FR',
  ja: 'ja-JP',
};

export function formatNumberIntl(
  value: number,
  lang: Language = 'tr',
  opts?: Intl.NumberFormatOptions
): string {
  try {
    return new Intl.NumberFormat(LOCALE_MAP[lang] || 'tr-TR', opts).format(value);
  } catch {
    return Math.round(value).toLocaleString();
  }
}

export function formatDateIntl(day: number, scenarioStartYear: number, lang: Language = 'tr'): string {
  const start = new Date(scenarioStartYear, 0, 1);
  start.setDate(start.getDate() + Math.max(0, day));
  try {
    return new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'tr-TR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(start);
  } catch {
    return `${start.getDate()}.${start.getMonth() + 1}.${start.getFullYear()}`;
  }
}

const regionNameCache: Partial<Record<Language, Intl.DisplayNames>> = {};

export function getCountryNameIntl(
  country: Pick<Country, 'id' | 'iso2' | 'iso3' | 'nameTR' | 'nameEN' | 'customName'> | undefined,
  lang: Language = 'tr'
): string {
  if (!country) return '';
  if (country.customName) return country.customName;
  if (lang === 'tr') return country.nameTR || country.nameEN || country.id;
  if (lang === 'en') return country.nameEN || country.nameTR || country.id;

  const iso2 = (country.iso2 || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(iso2) && typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
    try {
      if (!regionNameCache[lang]) {
        regionNameCache[lang] = new Intl.DisplayNames([LOCALE_MAP[lang]], { type: 'region' });
      }
      const resolved = regionNameCache[lang]!.of(iso2);
      if (resolved && resolved !== iso2) return resolved;
    } catch {}
  }
  return country.nameEN || country.nameTR || country.id;
}

export function translateNewsItem(item: NewsItem, lang: Language): { title: string; body: string } {
  if (!item.i18nKey) {
    return { title: item.title, body: item.body };
  }
  const tTitle = t(lang, `${item.i18nKey}.title`, item.i18nParams);
  const tBody = t(lang, `${item.i18nKey}.body`, item.i18nParams);
  return {
    title: tTitle === `${item.i18nKey}.title` ? item.title : tTitle,
    body: tBody === `${item.i18nKey}.body` ? item.body : tBody,
  };
}

export function auditTranslationCoverage(): { totalKeys: number; missingByLang: Record<Language, string[]> } {
  const baseKeys = Object.keys(TRANSLATIONS.tr);
  const missingByLang: Record<Language, string[]> = { tr: [], en: [], fr: [], ja: [] };
  for (const lang of ['tr', 'en', 'fr', 'ja'] as Language[]) {
    for (const k of baseKeys) {
      if (!TRANSLATIONS[lang][k]) missingByLang[lang].push(k);
    }
  }
  return { totalKeys: baseKeys.length, missingByLang };
}
