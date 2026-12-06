import { Country } from '../types/game';

export interface CurrencySpec {
  code: string;
  symbol: string;
  nameTR: string;
  nameEN: string;
  usdRate: number; // 1 USD = X local currency
  regime: 'float' | 'managed' | 'pegged' | 'eurozone' | 'cfa_west' | 'cfa_central' | 'east_caribbean' | 'dollarized';
  stabilityClass: 'reserve' | 'hard' | 'emerging' | 'volatile';
  isEstimated?: boolean;
  decimals: number;
}

const CURRENCY_SPECS: Record<string, Omit<CurrencySpec, 'usdRate'> & { defaultRate: number }> = {
  USD: { code: 'USD', symbol: '$', nameTR: 'ABD Doları', nameEN: 'US Dollar', defaultRate: 1, regime: 'float', stabilityClass: 'reserve', decimals: 0 },
  EUR: { code: 'EUR', symbol: '€', nameTR: 'Euro', nameEN: 'Euro', defaultRate: 0.92, regime: 'eurozone', stabilityClass: 'reserve', decimals: 0 },
  GBP: { code: 'GBP', symbol: '£', nameTR: 'İngiliz Sterlini', nameEN: 'British Pound', defaultRate: 0.78, regime: 'float', stabilityClass: 'reserve', decimals: 0 },
  CHF: { code: 'CHF', symbol: 'CHF ', nameTR: 'İsviçre Frangı', nameEN: 'Swiss Franc', defaultRate: 0.88, regime: 'float', stabilityClass: 'reserve', decimals: 0 },
  JPY: { code: 'JPY', symbol: '¥', nameTR: 'Japon Yeni', nameEN: 'Japanese Yen', defaultRate: 152.4, regime: 'float', stabilityClass: 'reserve', decimals: 0 },
  CAD: { code: 'CAD', symbol: 'C$', nameTR: 'Kanada Doları', nameEN: 'Canadian Dollar', defaultRate: 1.39, regime: 'float', stabilityClass: 'hard', decimals: 0 },
  AUD: { code: 'AUD', symbol: 'A$', nameTR: 'Avustralya Doları', nameEN: 'Australian Dollar', defaultRate: 1.53, regime: 'float', stabilityClass: 'hard', decimals: 0 },
  NZD: { code: 'NZD', symbol: 'NZ$', nameTR: 'Yeni Zelanda Doları', nameEN: 'New Zealand Dollar', defaultRate: 1.67, regime: 'float', stabilityClass: 'hard', decimals: 0 },
  SGD: { code: 'SGD', symbol: 'S$', nameTR: 'Singapur Doları', nameEN: 'Singapore Dollar', defaultRate: 1.33, regime: 'managed', stabilityClass: 'hard', decimals: 0 },
  NOK: { code: 'NOK', symbol: 'kr ', nameTR: 'Norveç Kronu', nameEN: 'Norwegian Krone', defaultRate: 10.95, regime: 'float', stabilityClass: 'hard', decimals: 0 },
  SEK: { code: 'SEK', symbol: 'kr ', nameTR: 'İsveç Kronu', nameEN: 'Swedish Krona', defaultRate: 10.75, regime: 'float', stabilityClass: 'hard', decimals: 0 },
  DKK: { code: 'DKK', symbol: 'kr ', nameTR: 'Danimarka Kronu', nameEN: 'Danish Krone', defaultRate: 6.86, regime: 'pegged', stabilityClass: 'hard', decimals: 0 },
  KRW: { code: 'KRW', symbol: '₩', nameTR: 'Güney Kore Wonu', nameEN: 'South Korean Won', defaultRate: 1390, regime: 'float', stabilityClass: 'hard', decimals: 0 },
  CNY: { code: 'CNY', symbol: '¥', nameTR: 'Çin Yuanı', nameEN: 'Chinese Yuan', defaultRate: 7.25, regime: 'managed', stabilityClass: 'hard', decimals: 0 },
  ILS: { code: 'ILS', symbol: '₪', nameTR: 'İsrail Şekeli', nameEN: 'Israeli Shekel', defaultRate: 3.74, regime: 'float', stabilityClass: 'hard', decimals: 0 },
  AED: { code: 'AED', symbol: 'د.إ', nameTR: 'BAE Dirhemi', nameEN: 'UAE Dirham', defaultRate: 3.67, regime: 'pegged', stabilityClass: 'hard', decimals: 0 },
  SAR: { code: 'SAR', symbol: '﷼', nameTR: 'Suudi Riyali', nameEN: 'Saudi Riyal', defaultRate: 3.75, regime: 'pegged', stabilityClass: 'hard', decimals: 0 },
  QAR: { code: 'QAR', symbol: 'ر.ق', nameTR: 'Katar Riyali', nameEN: 'Qatari Riyal', defaultRate: 3.64, regime: 'pegged', stabilityClass: 'hard', decimals: 0 },
  KWD: { code: 'KWD', symbol: 'د.ك', nameTR: 'Kuveyt Dinarı', nameEN: 'Kuwaiti Dinar', defaultRate: 0.31, regime: 'pegged', stabilityClass: 'hard', decimals: 0 },
  BHD: { code: 'BHD', symbol: 'ب.د', nameTR: 'Bahreyn Dinarı', nameEN: 'Bahraini Dinar', defaultRate: 0.376, regime: 'pegged', stabilityClass: 'hard', decimals: 0 },
  OMR: { code: 'OMR', symbol: 'ر.ع.', nameTR: 'Umman Riyali', nameEN: 'Omani Rial', defaultRate: 0.38, regime: 'pegged', stabilityClass: 'hard', decimals: 0 },
  PLN: { code: 'PLN', symbol: 'zł ', nameTR: 'Polonya Zlotisi', nameEN: 'Polish Zloty', defaultRate: 4.05, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  CZK: { code: 'CZK', symbol: 'Kč ', nameTR: 'Çek Korunası', nameEN: 'Czech Koruna', defaultRate: 23.6, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  HUF: { code: 'HUF', symbol: 'Ft ', nameTR: 'Macar Forinti', nameEN: 'Hungarian Forint', defaultRate: 378, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  RON: { code: 'RON', symbol: 'lei ', nameTR: 'Romen Leyi', nameEN: 'Romanian Leu', defaultRate: 4.58, regime: 'managed', stabilityClass: 'emerging', decimals: 0 },
  TRY: { code: 'TRY', symbol: '₺', nameTR: 'Türk Lirası', nameEN: 'Turkish Lira', defaultRate: 50.951, regime: 'float', stabilityClass: 'emerging', isEstimated: true, decimals: 0 },
  RUB: { code: 'RUB', symbol: '₽', nameTR: 'Rus Rublesi', nameEN: 'Russian Ruble', defaultRate: 98.5, regime: 'managed', stabilityClass: 'emerging', decimals: 0 },
  UAH: { code: 'UAH', symbol: '₴', nameTR: 'Ukrayna Grivnası', nameEN: 'Ukrainian Hryvnia', defaultRate: 41.3, regime: 'managed', stabilityClass: 'emerging', decimals: 0 },
  INR: { code: 'INR', symbol: '₹', nameTR: 'Hindistan Rupisi', nameEN: 'Indian Rupee', defaultRate: 84.5, regime: 'managed', stabilityClass: 'emerging', decimals: 0 },
  BRL: { code: 'BRL', symbol: 'R$', nameTR: 'Brezilya Reali', nameEN: 'Brazilian Real', defaultRate: 5.8, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  MXN: { code: 'MXN', symbol: 'Mex$', nameTR: 'Meksika Pesosu', nameEN: 'Mexican Peso', defaultRate: 20.1, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  ZAR: { code: 'ZAR', symbol: 'R ', nameTR: 'Güney Afrika Randı', nameEN: 'South African Rand', defaultRate: 18.1, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  IDR: { code: 'IDR', symbol: 'Rp ', nameTR: 'Endonezya Rupiahı', nameEN: 'Indonesian Rupiah', defaultRate: 15850, regime: 'managed', stabilityClass: 'emerging', decimals: 0 },
  MYR: { code: 'MYR', symbol: 'RM ', nameTR: 'Malezya Ringgiti', nameEN: 'Malaysian Ringgit', defaultRate: 4.42, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  THB: { code: 'THB', symbol: '฿', nameTR: 'Tayland Bahtı', nameEN: 'Thai Baht', defaultRate: 34.2, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  AZN: { code: 'AZN', symbol: '₼', nameTR: 'Azerbaycan Manatı', nameEN: 'Azerbaijani Manat', defaultRate: 1.7, regime: 'pegged', stabilityClass: 'emerging', decimals: 0 },
  KZT: { code: 'KZT', symbol: '₸', nameTR: 'Kazakistan Tengesi', nameEN: 'Kazakhstani Tenge', defaultRate: 492, regime: 'float', stabilityClass: 'emerging', decimals: 0 },
  ARS: { code: 'ARS', symbol: 'AR$', nameTR: 'Arjantin Pesosu', nameEN: 'Argentine Peso', defaultRate: 1085, regime: 'managed', stabilityClass: 'volatile', isEstimated: true, decimals: 0 },
  EGP: { code: 'EGP', symbol: 'E£', nameTR: 'Mısır Lirası', nameEN: 'Egyptian Pound', defaultRate: 49.5, regime: 'float', stabilityClass: 'volatile', decimals: 0 },
  NGN: { code: 'NGN', symbol: '₦', nameTR: 'Nijerya Nairası', nameEN: 'Nigerian Naira', defaultRate: 1620, regime: 'float', stabilityClass: 'volatile', decimals: 0 },
  PKR: { code: 'PKR', symbol: 'Rs ', nameTR: 'Pakistan Rupisi', nameEN: 'Pakistani Rupee', defaultRate: 278.5, regime: 'managed', stabilityClass: 'volatile', decimals: 0 },
  IRR: { code: 'IRR', symbol: '﷼', nameTR: 'İran Riyali', nameEN: 'Iranian Rial', defaultRate: 42000, regime: 'managed', stabilityClass: 'volatile', isEstimated: true, decimals: 0 },
  LBP: { code: 'LBP', symbol: 'ل.ل', nameTR: 'Lübnan Lirası', nameEN: 'Lebanese Pound', defaultRate: 89500, regime: 'managed', stabilityClass: 'volatile', isEstimated: true, decimals: 0 },
  SYP: { code: 'SYP', symbol: '£S ', nameTR: 'Suriye Lirası', nameEN: 'Syrian Pound', defaultRate: 13000, regime: 'managed', stabilityClass: 'volatile', isEstimated: true, decimals: 0 },
  VES: { code: 'VES', symbol: 'Bs.', nameTR: 'Venezuela Bolivarı', nameEN: 'Venezuelan Bolívar', defaultRate: 48.5, regime: 'managed', stabilityClass: 'volatile', isEstimated: true, decimals: 0 },
  XOF: { code: 'XOF', symbol: 'CFA ', nameTR: 'Batı Afrika CFA Frangı', nameEN: 'West African CFA Franc', defaultRate: 605, regime: 'cfa_west', stabilityClass: 'emerging', decimals: 0 },
  XAF: { code: 'XAF', symbol: 'FCFA ', nameTR: 'Orta Afrika CFA Frangı', nameEN: 'Central African CFA Franc', defaultRate: 605, regime: 'cfa_central', stabilityClass: 'emerging', decimals: 0 },
  XCD: { code: 'XCD', symbol: 'EC$', nameTR: 'Doğu Karayip Doları', nameEN: 'East Caribbean Dollar', defaultRate: 2.7, regime: 'east_caribbean', stabilityClass: 'hard', decimals: 0 },
};

// Country-level realistic 2026 overrides over world_map.json placeholders
export const COUNTRY_CURRENCY_OVERRIDES: Record<string, { code: string; usdRate: number; symbol?: string; isEstimated?: boolean }> = {
  TUR: { code: 'TRY', usdRate: 50.951, symbol: '₺', isEstimated: true },
  BGR: { code: 'EUR', usdRate: 0.92, symbol: '€' },
  ARG: { code: 'ARS', usdRate: 1085, symbol: 'AR$', isEstimated: true },
  IRN: { code: 'IRR', usdRate: 42000, symbol: '﷼', isEstimated: true },
  SYR: { code: 'SYP', usdRate: 13000, symbol: '£S ', isEstimated: true },
  PRK: { code: 'KPW', usdRate: 900, symbol: '₩', isEstimated: true },
  ZWE: { code: 'ZWG', usdRate: 25.4, symbol: 'ZiG ', isEstimated: true },
  CUB: { code: 'CUP', usdRate: 24, symbol: '₱', isEstimated: true },
};

export function getCurrencySpecForMeta(
  iso3: string,
  fallbackCode?: string,
  fallbackName?: string,
  fallbackRate?: number
): CurrencySpec {
  const ov = COUNTRY_CURRENCY_OVERRIDES[iso3];
  const code = ov?.code || fallbackCode || 'USD';
  const spec = CURRENCY_SPECS[code];
  const usdRate = ov?.usdRate ?? spec?.defaultRate ?? fallbackRate ?? 1;
  return {
    code,
    symbol: ov?.symbol || spec?.symbol || `${code} `,
    nameTR: spec?.nameTR || fallbackName || code,
    nameEN: spec?.nameEN || fallbackName || code,
    usdRate: Math.max(0.01, usdRate),
    regime: spec?.regime || 'float',
    stabilityClass: spec?.stabilityClass || 'emerging',
    isEstimated: ov?.isEstimated ?? spec?.isEstimated ?? (usdRate > 500 || code === 'KPW' || code === 'CUP'),
    decimals: 0,
  };
}

export function getCountryCurrencySymbol(country: Pick<Country, 'id' | 'currencyCode'> | undefined): string {
  if (!country) return '$';
  const ov = COUNTRY_CURRENCY_OVERRIDES[country.id];
  if (ov?.symbol) return ov.symbol;
  const spec = CURRENCY_SPECS[country.currencyCode];
  return spec?.symbol || `${country.currencyCode} `;
}

export function isEstimatedCurrency(country: Pick<Country, 'id' | 'currencyCode' | 'baseUsdRate'> | undefined): boolean {
  if (!country) return false;
  if (COUNTRY_CURRENCY_OVERRIDES[country.id]?.isEstimated) return true;
  const spec = CURRENCY_SPECS[country.currencyCode];
  return Boolean(spec?.isEstimated);
}
