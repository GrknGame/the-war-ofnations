import { Country, GameState, Language } from '../types/game';
import { getCountryCurrencySymbol, getCurrencySpecForMeta, isEstimatedCurrency } from '../data/currencyData';

const LOCALE_MAP: Record<Language, string> = {
  tr: 'tr-TR',
  en: 'en-US',
};

export function convertBaseToLocal(baseUsdAmount: number, country?: Pick<Country, 'usdRate'>): number {
  const rate = Math.max(0.01, country?.usdRate || 1);
  return baseUsdAmount * rate;
}

export function convertLocalToBase(localAmount: number, country?: Pick<Country, 'usdRate'>): number {
  const rate = Math.max(0.01, country?.usdRate || 1);
  return localAmount / rate;
}

export function getCrossExchangeRate(
  fromCountry?: Pick<Country, 'usdRate'>,
  toCountry?: Pick<Country, 'usdRate'>
): number {
  const rA = Math.max(0.001, fromCountry?.usdRate || 1);
  const rB = Math.max(0.001, toCountry?.usdRate || 1);
  return rB / rA;
}

export function formatCurrencyAmount(
  baseUsdAmount: number,
  country?: Pick<Country, 'id' | 'currencyCode' | 'usdRate' | 'baseUsdRate'>,
  opts?: {
    lang?: Language;
    compact?: boolean;
    signed?: boolean;
    includeEstimatedBadge?: boolean;
    showBaseUsdRef?: boolean;
  }
): string {
  const lang = opts?.lang || 'tr';
  const locale = LOCALE_MAP[lang] || 'tr-TR';
  const code = country?.currencyCode || 'USD';
  const localVal = convertBaseToLocal(baseUsdAmount, country);
  const absLocal = Math.abs(localVal);
  const sign = localVal < 0 ? '-' : opts?.signed && localVal > 0 ? '+' : '';

  let formattedNum: string;
  if (opts?.compact && absLocal >= 1_000_000_000) {
    formattedNum = `${(absLocal / 1_000_000_000).toFixed(2)}B`;
  } else if (opts?.compact && absLocal >= 1_000_000) {
    formattedNum = `${(absLocal / 1_000_000).toFixed(1)}M`;
  } else {
    formattedNum = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
    }).format(Math.round(absLocal));
  }

  const baseStr = `${sign}${formattedNum} ${code}`;
  const estMark = opts?.includeEstimatedBadge && isEstimatedCurrency(country) ? '*' : '';
  if (opts?.showBaseUsdRef && code !== 'USD') {
    const usdFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(Math.abs(baseUsdAmount)));
    return `${baseStr}${estMark} (${sign}$${usdFmt})`;
  }
  return `${baseStr}${estMark}`;
}

export function formatDualCurrencyPreview(
  baseUsdAmount: number,
  playerCountry?: Pick<Country, 'id' | 'currencyCode' | 'usdRate' | 'baseUsdRate'>,
  lang: Language = 'tr'
): string {
  const locale = LOCALE_MAP[lang] || 'tr-TR';
  const usdFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(baseUsdAmount));
  if (!playerCountry || playerCountry.currencyCode === 'USD') {
    return `${usdFmt} USD`;
  }
  const localFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
    Math.round(convertBaseToLocal(baseUsdAmount, playerCountry))
  );
  return `${usdFmt} USD ≈ ${localFmt} ${playerCountry.currencyCode}`;
}

export function formatUnitRate(usdRate: number, currencyCode: string, lang: Language = 'tr'): string {
  const locale = LOCALE_MAP[lang] || 'tr-TR';
  const digits = usdRate >= 100 ? 1 : usdRate >= 10 ? 3 : 2;
  return `1 USD = ${new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(usdRate)} ${currencyCode}`;
}

export function addMoney(state: GameState, countryId: string, baseUsdDelta: number): number {
  const c = state.countries[countryId];
  if (!c) return 0;
  const delta = Math.round(baseUsdDelta);
  c.economy.treasury = Math.round(c.economy.treasury + delta);
  if (state.statelessOrg?.active && state.statelessOrg.orgId === countryId) {
    state.statelessOrg.funding = Math.max(0, c.economy.treasury);
    c.economy.treasury = state.statelessOrg.funding;
  }
  return c.economy.treasury;
}

export function spendMoney(state: GameState, countryId: string, baseUsdCost: number): { ok: boolean; remaining: number } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, remaining: 0 };
  const cost = Math.max(0, Math.round(baseUsdCost));
  if (c.economy.treasury < cost) {
    return { ok: false, remaining: c.economy.treasury };
  }
  c.economy.treasury = Math.round(c.economy.treasury - cost);
  if (state.statelessOrg?.active && state.statelessOrg.orgId === countryId) {
    state.statelessOrg.funding = Math.max(0, c.economy.treasury);
    c.economy.treasury = state.statelessOrg.funding;
  }
  return { ok: true, remaining: c.economy.treasury };
}

export function resolveSettlementCode(
  choice: 'USD' | 'EUR' | 'SELLER' | 'BUYER' | undefined,
  seller?: Country,
  buyer?: Country
): { code: string; usdRate: number } {
  if (choice === 'EUR') return { code: 'EUR', usdRate: 0.92 };
  if (choice === 'SELLER' && seller) return { code: seller.currencyCode, usdRate: seller.usdRate };
  if (choice === 'BUYER' && buyer) return { code: buyer.currencyCode, usdRate: buyer.usdRate };
  return { code: 'USD', usdRate: 1 };
}

export function updateExchangeRatesMonthly(state: GameState): void {
  const monthIdx = Math.max(0, Math.floor(state.day / 30));
  for (const c of Object.values(state.countries)) {
    if (c.isExileMode) continue;
    const spec = getCurrencySpecForMeta(c.id, c.currencyCode, c.currencyName, c.baseUsdRate);
    if (!c.economy.fxHistory) {
      c.economy.fxHistory = [c.usdRate];
    }

    // Reserve / pegged regimes behave differently
    if (spec.code === 'USD' || spec.regime === 'dollarized') {
      c.usdRate = 1;
      c.economy.fxHistory = [...c.economy.fxHistory.slice(-23), 1];
      continue;
    }

    const fxRes = c.economy.tradeProfile?.fxReservesUsd || 0;
    const atWar = Object.values(state.wars).some(
      (w) => w.attackers.includes(c.id) || w.defenders.includes(c.id)
    );
    const exportsUsd = c.economy.tradeProfile?.totalExportsUsd || 0;
    const importsUsd = c.economy.tradeProfile?.totalImportsUsd || 0;
    const tradeBalanceRatio =
      exportsUsd + importsUsd > 0 ? (exportsUsd - importsUsd) / Math.max(1000, exportsUsd + importsUsd) : 0;

    // Monthly inflation vs ~2.5% annual anchor (~0.21% monthly)
    const inflDiffAnnual = c.economy.inflation - 3.5;
    const realRate = (c.economy.centralBank?.policyRatePct ?? c.economy.interestRate) - c.economy.inflation;
    const deficitPenalty = c.economy.monthlyIncome > 0 && c.economy.treasury < 0 ? 0.015 : 0;
    const printPenalty = c.economy.printedMoneyThisYear > 0 ? Math.min(0.04, (c.economy.printedMoneyThisYear / Math.max(5000, c.economy.monthlyIncome * 4)) * 0.025) : 0;
    const warPenalty = atWar ? 0.008 : 0;
    const sanctionPenalty = c.sanctionedBy.length > 0 ? Math.min(0.02, c.sanctionedBy.length * 0.004) : 0;
    const reserveDefenseBonus = fxRes > 40000 ? -0.004 : fxRes < 1500 ? 0.009 : 0;

    // Pegged regime stays fixed unless FX reserves collapse
    if ((spec.regime === 'pegged' || spec.regime === 'cfa_west' || spec.regime === 'cfa_central' || spec.regime === 'east_caribbean') && fxRes > 1200) {
      const tinyNoise = (((c.id.charCodeAt(0) + monthIdx) % 3) - 1) * 0.0005;
      c.usdRate = Math.max(0.01, +(c.baseUsdRate * (1 + tinyNoise)).toFixed(c.baseUsdRate < 5 ? 3 : 2));
      c.economy.fxHistory = [...c.economy.fxHistory.slice(-23), c.usdRate];
      continue;
    }

    // Reserve safe-havens (CHF, EUR, JPY, GBP) stay far tighter
    const volScale =
      spec.stabilityClass === 'reserve'
        ? spec.code === 'CHF'
          ? 0.2
          : 0.35
        : spec.stabilityClass === 'hard'
        ? 0.55
        : spec.stabilityClass === 'emerging'
        ? 1.0
        : 1.45;

    // Positive monthlyPct means currency depreciates (more local units per 1 USD)
    let monthlyPct =
      (inflDiffAnnual / 12) * 0.0055 -
      Math.max(-0.008, Math.min(0.012, realRate * 0.0005)) -
      tradeBalanceRatio * 0.008 +
      deficitPenalty +
      printPenalty +
      warPenalty +
      sanctionPenalty +
      reserveDefenseBonus;

    // Deterministic subtle market jitter (+/- 0.35%)
    const seed = ((c.id.charCodeAt(0) * 31 + monthIdx * 17) % 11) - 5;
    monthlyPct += seed * 0.0006;
    monthlyPct *= volScale;

    // Clamp monthly move so currencies don't jump crazily in 1 tick unless crisis
    const maxStep = spec.stabilityClass === 'reserve' ? 0.015 : 0.065;
    monthlyPct = Math.max(-maxStep, Math.min(maxStep, monthlyPct));

    // Safe haven CHF tends to hold or slightly strengthen during global wars/crises
    if (spec.code === 'CHF' && state.activeCrisis) {
      monthlyPct -= 0.004;
    }

    const safeBase = Number.isFinite(c.baseUsdRate) && c.baseUsdRate > 0 ? c.baseUsdRate : (Number.isFinite(c.usdRate) && c.usdRate > 0 ? c.usdRate : 1);
    const safeCur = Number.isFinite(c.usdRate) && c.usdRate > 0 ? c.usdRate : safeBase;
    c.baseUsdRate = safeBase;
    const minBound = Math.max(0.01, safeBase * 0.45);
    const maxBound = safeBase * 8.0;
    const rawNext = safeCur * (1 + monthlyPct);
    const precision = safeBase < 2 ? 3 : safeBase < 100 ? 3 : 1;
    c.usdRate = Math.max(minBound, Math.min(maxBound, Number(rawNext.toFixed(precision))));
    c.economy.fxHistory = [...(c.economy.fxHistory || []).slice(-23), c.usdRate];
  }
}

export function getCurrencyTableSnapshot(state: GameState, viewerCountryId: string) {
  const viewer = state.countries[viewerCountryId];
  return Object.values(state.countries)
    .filter((c) => !c.isExileMode)
    .map((c) => {
      const hist = c.economy.fxHistory && c.economy.fxHistory.length > 0 ? c.economy.fxHistory : [c.usdRate];
      const prev1M = hist.length >= 2 ? hist[hist.length - 2] : c.baseUsdRate;
      const prev1Y = hist.length >= 12 ? hist[hist.length - 12] : hist[0];
      // Positive pct means USD gained (local weakened); invert sign for currency value change
      const chg1MPct = prev1M > 0 ? +(((prev1M - c.usdRate) / c.usdRate) * 100).toFixed(2) : 0;
      const chg1YPct = prev1Y > 0 ? +(((prev1Y - c.usdRate) / c.usdRate) * 100).toFixed(2) : 0;
      return {
        countryId: c.id,
        countryNameTR: c.nameTR,
        countryNameEN: c.nameEN,
        currencyCode: c.currencyCode,
        currencyName: c.currencyName,
        symbol: getCountryCurrencySymbol(c),
        usdRate: c.usdRate,
        baseUsdRate: c.baseUsdRate,
        crossRateToViewer: viewer ? getCrossExchangeRate(c, viewer) : c.usdRate,
        chg1MPct,
        chg1YPct,
        history: hist.slice(-12),
        isEstimated: isEstimatedCurrency(c),
      };
    })
    .sort((a, b) => (a.countryId === viewerCountryId ? -1 : b.countryId === viewerCountryId ? 1 : a.countryNameTR.localeCompare(b.countryNameTR, 'tr')));
}
