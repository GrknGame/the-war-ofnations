import { getCentralBankSeed } from '../data/centralBankData';
import {
  BondInstrument,
  BondKind,
  CentralBankState,
  Country,
  CreditRatingSnapshot,
  GameState,
  NewsItem,
} from '../types/game';
import { computeCreditRatingSummary, getCurrencyUnionInfo } from './centralBankAndRelations';
import { addMoney, formatCurrencyAmount, spendMoney } from './currency';
import { formatGameDate } from './dynasty';

export const BOND_TERM_DAYS: Record<BondKind, { days: number; labelTR: string; labelEN: string; durationSpread: number }> = {
  bill_3m: { days: 90, labelTR: '3 Ay Hazine Bonosu', labelEN: '3M Treasury Bill', durationSpread: 0.2 },
  bill_6m: { days: 180, labelTR: '6 Ay Hazine Bonosu', labelEN: '6M Treasury Bill', durationSpread: 0.45 },
  bill_12m: { days: 360, labelTR: '1 Yıl Hazine Bonosu', labelEN: '1Y Treasury Bill', durationSpread: 0.8 },
  bond_2y: { days: 720, labelTR: '2 Yıl Devlet Tahvili', labelEN: '2Y Gov Bond', durationSpread: 1.25 },
  bond_5y: { days: 1800, labelTR: '5 Yıl Devlet Tahvili', labelEN: '5Y Gov Bond', durationSpread: 1.85 },
  bond_10y: { days: 3600, labelTR: '10 Yıl Devlet Tahvili', labelEN: '10Y Gov Bond', durationSpread: 2.5 },
};

const RATING_SPREADS: Record<CreditRatingSnapshot['grade'], number> = {
  AAA: 0.25,
  AA: 0.65,
  A: 1.25,
  BBB: 2.35,
  BB: 4.5,
  B: 7.4,
  CCC: 12.2,
  D: 24.0,
};

export function ensureCentralBankState(state: GameState, c: Country): CentralBankState {
  if (!state.globalGoldPriceUsd) state.globalGoldPriceUsd = 980;
  if (!state.goldPriceHistory || state.goldPriceHistory.length === 0) {
    state.goldPriceHistory = [920, 932, 945, 938, 950, 962, 958, 970, 965, 974, 977, state.globalGoldPriceUsd];
  }
  if (!c.economy.centralBank) {
    const seed = getCentralBankSeed(c.id, c.globalRank);
    const annualIncome = Math.max(12000, (c.economy.monthlyIncome || 1100) * 12);
    const initialDebt = Math.round(annualIncome * (seed.initialDebtPctOfAnnualIncome / 100));
    if (c.economy.debt === 0 && initialDebt > 0) {
      c.economy.debt = initialDebt;
    }
    const union = getCurrencyUnionInfo(c.id, c.currencyCode);
    const basePolicyRate = union.isShared
      ? c.currencyCode === 'EUR'
        ? 3.0
        : c.currencyCode === 'USD'
        ? 4.5
        : 4.0
      : seed.policyRatePct;

    c.economy.centralBank = {
      policyRatePct: basePolicyRate,
      bonds: [],
      ratingHistory: [],
      lastRatingDay: state.day,
      inDefault: false,
      defaultUntilDay: 0,
      minBudgetBufferBase: 1500,
      autoGoldSaleEnabled: false,
      autoGoldSaleUnits: 5,
      autoBorrowMode: 'ask',
      financingOrder: ['bond', 'gold', 'print'],
      fxDefenseSpentUsd: 0,
      isGoldEstimated: seed.isEstimated,
    };
  }
  const cb = c.economy.centralBank;
  if (cb.ratingHistory.length === 0) {
    const rating = computeCreditRatingSummary(state, c.id);
    cb.ratingHistory.push({
      day: state.day,
      dateStr: formatGameDate(state),
      grade: rating.grade,
      score: rating.score,
      outlookTR: rating.outlookTR,
      reasons: buildRatingReasonsTR(state, c, rating),
    });
  }
  return cb;
}

export function buildRatingReasonsTR(
  state: GameState,
  c: Country,
  summary: ReturnType<typeof computeCreditRatingSummary>
): string[] {
  const reasons: string[] = [];
  if (summary.debtToAnnualIncomePct > 120) reasons.push(`Yüksek borç/gelir oranı (%${summary.debtToAnnualIncomePct})`);
  else if (summary.debtToAnnualIncomePct < 45) reasons.push(`Sağlıklı borç yükü (%${summary.debtToAnnualIncomePct})`);
  if (c.economy.inflation > 25) reasons.push(`Yüksek enflasyon baskısı (%${c.economy.inflation.toFixed(1)})`);
  else if (c.economy.inflation < 8) reasons.push('Fiyat istikrarı ve düşük enflasyon');
  if (summary.totalReserveCoverageMonths >= 6) reasons.push(`Güçlü altın/döviz rezervi (${summary.totalReserveCoverageMonths} ay)`);
  else if (summary.totalReserveCoverageMonths < 2.5) reasons.push('Zayıf rezerv tamponu');
  const atWar = Object.values(state.wars).some((w) => w.attackers.includes(c.id) || w.defenders.includes(c.id));
  if (atWar) reasons.push('Aktif savaş ve jeopolitik risk primi');
  if (c.economy.centralBank?.inDefault) reasons.push('Aktif borç temerrüdü (D Notu)');
  if (reasons.length === 0) reasons.push('Dengeli mali görünüm');
  return reasons.slice(0, 4);
}

export function syncTotalDebtFromBonds(c: Country): void {
  const cb = c.economy.centralBank;
  if (!cb) return;
  const activeBondSum = cb.bonds
    .filter((b) => b.status === 'active')
    .reduce((sum, b) => {
      if (b.currency === 'LOCAL') {
        // If local currency weakened vs issue date, USD-base equivalent of local bond drops slightly
        const fxFactor = b.issuedFxRate / Math.max(0.01, c.usdRate);
        return sum + Math.round(b.principalBase * Math.max(0.4, Math.min(1.4, fxFactor)));
      }
      return sum + Math.round(b.principalBase);
    }, 0);
  if (activeBondSum > c.economy.debt) {
    c.economy.debt = activeBondSum;
  }
}

export function estimateBondAuction(
  state: GameState,
  countryId: string,
  kind: BondKind,
  currency: 'LOCAL' | 'USD' | 'EUR'
): {
  yieldPct: number;
  demandScore: number;
  maxIssuableBase: number;
  lockedOut: boolean;
  lockReasonTR?: string;
} {
  const c = state.countries[countryId];
  if (!c) {
    return { yieldPct: 10, demandScore: 0, maxIssuableBase: 0, lockedOut: true, lockReasonTR: 'Ülke bulunamadı.' };
  }
  const cb = ensureCentralBankState(state, c);
  const rating = computeCreditRatingSummary(state, countryId);
  if (cb.inDefault && state.day < cb.defaultUntilDay) {
    return {
      yieldPct: 99,
      demandScore: 0,
      maxIssuableBase: 0,
      lockedOut: true,
      lockReasonTR: `Temerrüt (D) kilidi aktif (${cb.defaultUntilDay - state.day} gün kaldı). Yapılandırma gerekli.`,
    };
  }

  const term = BOND_TERM_DAYS[kind];
  const baseYield = currency === 'USD' ? 4.2 : currency === 'EUR' ? 3.2 : cb.policyRatePct;
  const ratingSpread = RATING_SPREADS[rating.grade];
  const inflPrem = currency === 'LOCAL' ? Math.max(0, (c.economy.inflation - 4) * 0.35) : Math.max(0, (c.economy.inflation - 15) * 0.12);
  const fxRiskPrem = currency !== 'LOCAL' ? (rating.totalReserveCoverageMonths < 3 ? 2.4 : 0.7) : 0;
  const crowdingPrem = Math.min(4.5, (cb.bonds.filter((b) => b.status === 'active').length) * 0.45);
  const yieldPct = +Math.max(1.5, Math.min(55, baseYield + ratingSpread + term.durationSpread + inflPrem + fxRiskPrem + crowdingPrem)).toFixed(2);

  const demandScore = Math.max(
    8,
    Math.min(100, Math.round(rating.score * 0.85 + Math.min(15, rating.totalReserveCoverageMonths * 1.5) - cb.bonds.filter((b) => b.status === 'active').length * 3))
  );
  const maxIssuableBase = Math.max(0, Math.round(rating.remainingBorrowRoom * (demandScore / 100)));

  return { yieldPct, demandScore, maxIssuableBase, lockedOut: false };
}

export function issueBond(
  state: GameState,
  countryId: string,
  kind: BondKind,
  currency: 'LOCAL' | 'USD' | 'EUR',
  amountBase: number,
  rolloverEnabled = false
): { ok: boolean; msg: string; bond?: BondInstrument } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode || c.isExileMode) {
    return { ok: false, msg: 'İhraç yetkisi için iktidarda olmanız gerekiyor.' };
  }
  const cb = ensureCentralBankState(state, c);
  const cleanAmt = Math.max(200, Math.round(amountBase));
  const est = estimateBondAuction(state, countryId, kind, currency);
  if (est.lockedOut) {
    return { ok: false, msg: est.lockReasonTR || 'Tahvil piyasası kilitli.' };
  }
  if (cleanAmt > Math.max(500, est.maxIssuableBase)) {
    return {
      ok: false,
      msg: `Piyasa talebi yetersiz! En fazla ${formatCurrencyAmount(est.maxIssuableBase, c)} ihraç edilebilir (Talep: %${est.demandScore}).`,
    };
  }

  const term = BOND_TERM_DAYS[kind];
  const issuedFxRate = currency === 'LOCAL' ? c.usdRate : currency === 'EUR' ? 0.92 : 1;
  const principalOriginalFx = Math.round(cleanAmt * (currency === 'LOCAL' ? c.usdRate : currency === 'EUR' ? 0.92 : 1));
  const monthlyCouponBase = Math.round((cleanAmt * (est.yieldPct / 100)) / 12);

  const bond: BondInstrument = {
    id: `BND_${state.day}_${Math.floor(Math.random() * 99999)}`,
    kind,
    currency,
    principalBase: cleanAmt,
    principalOriginalFx,
    issuedFxRate,
    annualYieldPct: est.yieldPct,
    monthlyCouponBase,
    issuedDay: state.day,
    maturityDay: state.day + term.days,
    rolloverEnabled,
    status: 'active',
  };

  cb.bonds.push(bond);
  addMoney(state, countryId, cleanAmt);
  c.economy.debt += cleanAmt;
  c.economy.interestRate = +((c.economy.interestRate * 0.7) + (est.yieldPct * 0.3)).toFixed(2);

  return {
    ok: true,
    bond,
    msg: `${term.labelTR} (${currency}) ihraç edildi: +${formatCurrencyAmount(cleanAmt, c)} · Yıllık getiri %${est.yieldPct}.`,
  };
}

export function repayBondOrDebt(
  state: GameState,
  countryId: string,
  amountBase: number,
  bondId?: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cb = ensureCentralBankState(state, c);

  if (bondId) {
    const b = cb.bonds.find((x) => x.id === bondId && x.status === 'active');
    if (!b) return { ok: false, msg: 'Aktif tahvil bulunamadı.' };
    const spent = spendMoney(state, countryId, b.principalBase);
    if (!spent.ok) {
      return { ok: false, msg: `Tahvil itfası için ${formatCurrencyAmount(b.principalBase, c)} gerekiyor.` };
    }
    b.status = 'repaid';
    c.economy.debt = Math.max(0, c.economy.debt - b.principalBase);
    return {
      ok: true,
      msg: `Tahvil vadesinden önce itfa edildi (-${formatCurrencyAmount(b.principalBase, c)}).`,
    };
  }

  const pay = Math.min(Math.max(0, Math.round(amountBase)), c.economy.debt, c.economy.treasury);
  if (pay <= 0) return { ok: false, msg: 'Ödenecek borç veya yeterli nakit yok.' };
  spendMoney(state, countryId, pay);
  c.economy.debt = Math.max(0, c.economy.debt - pay);
  // Settle smallest bonds if paid amount covers them
  let rem = pay;
  for (const b of cb.bonds) {
    if (b.status === 'active' && rem >= b.principalBase) {
      rem -= b.principalBase;
      b.status = 'repaid';
    }
  }
  c.economy.interestRate = Math.max(3.0, +(c.economy.interestRate - 0.5).toFixed(2));
  return { ok: true, msg: `${formatCurrencyAmount(pay, c)} borç ödendi.` };
}

export function sellGoldReserve(
  state: GameState,
  countryId: string,
  units: number
): { ok: boolean; msg: string; proceedsBase: number } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode || c.isExileMode) {
    return { ok: false, msg: 'Merkez Bankası işlemi için iktidarda olmalısınız.', proceedsBase: 0 };
  }
  ensureCentralBankState(state, c);
  const avail = Math.floor(c.economy.resources.gold || 0);
  const qty = Math.max(1, Math.min(avail, Math.floor(units)));
  if (avail <= 0 || qty <= 0) {
    return { ok: false, msg: 'Merkez Bankası altın rezervi yetersiz.', proceedsBase: 0 };
  }

  const share = qty / Math.max(1, avail);
  const discount = share > 0.4 ? 0.05 : share > 0.15 ? 0.035 : 0.02;
  const spotPrice = state.globalGoldPriceUsd || 980;
  const proceedsBase = Math.round(qty * spotPrice * (1 - discount));

  c.economy.resources.gold = Math.max(0, avail - qty);
  addMoney(state, countryId, proceedsBase);

  let warn = '';
  if (c.economy.resources.gold < 6) {
    c.economy.inflation = Math.min(400, +(c.economy.inflation + 0.8).toFixed(2));
    warn = ' Dikkat: Altın rezervi kritik eşik altına düştü!';
  }

  return {
    ok: true,
    proceedsBase,
    msg: `${qty} br altın rezervi (%${Math.round(discount * 100)} acil iskonto ile) satıldı: +${formatCurrencyAmount(proceedsBase, c)}.${warn}`,
  };
}

export function buyGoldReserve(
  state: GameState,
  countryId: string,
  units: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode || c.isExileMode) {
    return { ok: false, msg: 'Merkez Bankası işlemi için iktidarda olmalısınız.' };
  }
  ensureCentralBankState(state, c);
  const qty = Math.max(1, Math.floor(units));
  const spotPrice = state.globalGoldPriceUsd || 980;
  const costBase = Math.round(qty * spotPrice * 1.015);
  const spent = spendMoney(state, countryId, costBase);
  if (!spent.ok) {
    return { ok: false, msg: `Altın alımı için ${formatCurrencyAmount(costBase, c)} gerekiyor.` };
  }
  c.economy.resources.gold = (c.economy.resources.gold || 0) + qty;
  return {
    ok: true,
    msg: `${qty} br resmi altın rezervi satın alındı (-${formatCurrencyAmount(costBase, c)}).`,
  };
}

export function setPolicyInterestRate(
  state: GameState,
  countryId: string,
  targetPct: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode || c.isExileMode) return { ok: false, msg: 'İktidar yetkisi gerekiyor.' };
  const union = getCurrencyUnionInfo(c.id, c.currencyCode);
  if (union.isShared) {
    return {
      ok: false,
      msg: `${union.institutionNameTR} ortak para politikası sebebiyle faiz tek taraflı değiştirilemez.`,
    };
  }
  const cb = ensureCentralBankState(state, c);
  const clean = Math.max(0.5, Math.min(60, Number(targetPct.toFixed(2))));
  cb.policyRatePct = clean;
  c.economy.interestRate = +((c.economy.interestRate * 0.35) + (clean * 0.65)).toFixed(2);
  return { ok: true, msg: `Politika faizi %${clean} olarak güncellendi.` };
}

export function interveneFxMarket(
  state: GameState,
  countryId: string,
  fxSpendUsd: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode) return { ok: false, msg: 'İktidar yetkisi gerekiyor.' };
  const union = getCurrencyUnionInfo(c.id, c.currencyCode);
  if (union.isShared || c.currencyCode === 'USD') {
    return { ok: false, msg: 'Ortak para veya USD kullanan ülkelerde doğrudan kur müdahalesi yapılamaz.' };
  }
  const cb = ensureCentralBankState(state, c);
  const availFx = c.economy.tradeProfile?.fxReservesUsd || 0;
  const spendUsd = Math.min(availFx, Math.max(500, Math.round(fxSpendUsd)));
  if (spendUsd < 500 || !c.economy.tradeProfile) {
    return { ok: false, msg: 'Kur savunması için yeterli döviz rezervi yok.' };
  }
  const localEquiv = Math.round(spendUsd * Math.max(0.01, c.usdRate || 1));
  c.economy.tradeProfile.fxReservesUsd = Math.max(0, availFx - spendUsd);
  cb.fxDefenseSpentUsd += spendUsd;
  const supportStrength = Math.min(0.06, Math.max(0.012, spendUsd / Math.max(25000, availFx * 2)));
  c.usdRate = Math.max(c.baseUsdRate * 0.45, +(c.usdRate * (1 - supportStrength)).toFixed(3));
  return {
    ok: true,
    msg: `$${spendUsd.toLocaleString('tr-TR')} USD (≈ ${localEquiv.toLocaleString('tr-TR')} ${c.currencyCode}) döviz rezerviyle kur savunuldu (${c.currencyCode} +%${(supportStrength * 100).toFixed(1)}).`,
  };
}

export function restructureDefaultedDebt(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cb = ensureCentralBankState(state, c);
  if (!cb.inDefault) return { ok: false, msg: 'Aktif temerrüt bulunmuyor.' };

  c.economy.debt = Math.round(c.economy.debt * 0.72);
  for (const b of cb.bonds) {
    if (b.status === 'active' || b.status === 'defaulted') {
      b.principalBase = Math.round(b.principalBase * 0.72);
      b.status = 'active';
      b.maturityDay = Math.max(b.maturityDay, state.day + 720);
    }
  }
  cb.inDefault = false;
  cb.defaultUntilDay = 0;
  c.economy.inflation = Math.min(400, +(c.economy.inflation + 7.5).toFixed(1));
  c.legitimacy = Math.max(5, c.legitimacy - 10);
  for (const rel of Object.values(c.relations)) {
    rel.score = Math.max(-100, rel.score - 12);
  }
  return {
    ok: true,
    msg: 'Borç yapılandırması imzalandı (%28 anapara indirimi, vadeler uzatıldı; piyasa erişimi kademeli açılıyor).',
  };
}

export function resolveCountryDeficitWithFinancing(
  state: GameState,
  c: Country,
  news: NewsItem[]
): void {
  const cb = ensureCentralBankState(state, c);
  if (c.economy.treasury >= 0) return;

  const deficit = Math.abs(Math.round(c.economy.treasury));
  const dateStr = formatGameDate(state);

  // Auto-gold sale buffer rule
  if (cb.autoGoldSaleEnabled && (c.economy.resources.gold || 0) > 0) {
    const res = sellGoldReserve(state, c.id, Math.max(1, cb.autoGoldSaleUnits));
    if (res.ok && c.economy.treasury >= 0) return;
  }

  const union = getCurrencyUnionInfo(c.id, c.currencyCode);
  const mode = c.isPlayer ? cb.autoBorrowMode : 'auto';

  if (mode === 'off') {
    // Enter emergency debt directly without selling bonds/gold
    c.economy.debt += Math.abs(c.economy.treasury);
    c.economy.treasury = 0;
    c.economy.interestRate = Math.min(45, +(c.economy.interestRate + 0.45).toFixed(2));
    return;
  }

  if (mode === 'ask' && c.isPlayer && !state.pendingModals.autoBorrowPrompt) {
    state.pendingModals.autoBorrowPrompt = {
      deficitBase: deficit,
      suggestedKind: cb.financingOrder[0] || 'bond',
    };
  }

  // Execute preferred financing order automatically (default for AI or auto mode)
  for (const step of cb.financingOrder) {
    if (c.economy.treasury >= 0) break;
    const needed = Math.abs(Math.round(c.economy.treasury));
    if (step === 'bond' && !cb.inDefault) {
      const issued = issueBond(state, c.id, 'bill_12m', 'LOCAL', needed, false);
      if (issued.ok) continue;
    } else if (step === 'gold' && (c.economy.resources.gold || 0) >= 2) {
      const unitNeed = Math.ceil(needed / Math.max(500, (state.globalGoldPriceUsd || 980) * 0.95));
      const sold = sellGoldReserve(state, c.id, Math.min(unitNeed, Math.floor(c.economy.resources.gold)));
      if (sold.ok && c.economy.treasury >= 0) continue;
    } else if (step === 'print' && union.canPrintOwnCurrency) {
      c.economy.treasury += needed;
      c.economy.printedMoneyThisYear += needed;
      c.economy.inflation = Math.min(400, +(c.economy.inflation + Math.min(18, Math.max(1.5, needed / 2500))).toFixed(2));
      continue;
    }
  }

  // Fallback emergency arrears if still negative
  if (c.economy.treasury < 0) {
    const rem = Math.abs(Math.round(c.economy.treasury));
    c.economy.debt += rem;
    c.economy.treasury = 0;
    c.economy.interestRate = Math.min(45, +(c.economy.interestRate + 0.5).toFixed(2));
    if (c.economy.debt > (c.economy.monthlyIncome || 1000) * 32 && !cb.inDefault) {
      cb.inDefault = true;
      cb.defaultUntilDay = state.day + 360;
      news.push({
        id: `n_default_${state.day}_${c.id}`,
        day: state.day,
        dateStr,
        category: 'economy',
        isHeadline: c.isPlayer,
        title: `TEMERRÜT KRİZİ: ${c.nameTR} Kredi Notu D Seviyesine Düştü!`,
        body: `${c.nameTR} hazinesi vadesi gelen borç yükümlülüklerini karşılayamadı. Tahvil piyasaları 12 ay kapandı; borç yapılandırması gerekiyor.`,
        countryId: c.id,
        actionTab: 'politics',
      });
    }
  }
}

export function processCentralBankMonthly(state: GameState, news: NewsItem[]): void {
  const activeWarsCount = Object.keys(state.wars || {}).length;
  const baseGold = state.globalGoldPriceUsd || 980;
  const crisisBoost = state.activeCrisis ? 1.022 : 1.0;
  const warDrift = activeWarsCount > 2 ? 1.008 : 0.998;
  const cycle = Math.sin(state.day / 180) * 14;
  state.globalGoldPriceUsd = Math.max(
    740,
    Math.min(1850, Math.round(baseGold * crisisBoost * warDrift + cycle * 0.35))
  );
  state.goldPriceHistory = [...(state.goldPriceHistory || []).slice(-11), state.globalGoldPriceUsd];

  const dateStr = formatGameDate(state);
  const isQuarterTick = state.day > 0 && state.day % 90 < 30;

  for (const c of Object.values(state.countries)) {
    if (c.isExileMode) continue;
    const cb = ensureCentralBankState(state, c);

    // Clear default timer if expired
    if (cb.inDefault && state.day >= cb.defaultUntilDay) {
      cb.inDefault = false;
    }

    // Policy rate inflation effect (tight monetary policy cools inflation slightly)
    if (cb.policyRatePct > c.economy.inflation + 2) {
      c.economy.inflation = Math.max(1, +(c.economy.inflation - 0.35).toFixed(2));
    }

    // Matured bonds settlement
    for (const b of cb.bonds) {
      if (b.status !== 'active') continue;
      if (state.day >= b.maturityDay) {
        if (b.rolloverEnabled && !cb.inDefault) {
          const est = estimateBondAuction(state, c.id, b.kind, b.currency);
          b.issuedDay = state.day;
          b.maturityDay = state.day + BOND_TERM_DAYS[b.kind].days;
          b.annualYieldPct = est.yieldPct;
          b.monthlyCouponBase = Math.round((b.principalBase * (est.yieldPct / 100)) / 12);
        } else if (c.economy.treasury >= b.principalBase) {
          spendMoney(state, c.id, b.principalBase);
          c.economy.debt = Math.max(0, c.economy.debt - b.principalBase);
          b.status = 'matured';
        } else {
          // Missed maturity -> trigger default if foreign or very large
          b.status = 'defaulted';
          if (b.currency !== 'LOCAL' || b.principalBase > (c.economy.monthlyIncome || 1000) * 4) {
            cb.inDefault = true;
            cb.defaultUntilDay = state.day + 270;
          }
        }
      }
    }

    // Auto gold sale buffer guard
    if (cb.autoGoldSaleEnabled && c.economy.treasury < cb.minBudgetBufferBase && (c.economy.resources.gold || 0) >= 1) {
      sellGoldReserve(state, c.id, Math.max(1, cb.autoGoldSaleUnits));
    }

    // Quarterly credit rating history snapshot
    if (isQuarterTick && state.day - cb.lastRatingDay >= 85) {
      cb.lastRatingDay = state.day;
      const summary = computeCreditRatingSummary(state, c.id);
      const effectiveGrade = cb.inDefault ? 'D' : summary.grade;
      const reasons = buildRatingReasonsTR(state, c, summary);
      const prevGrade = cb.ratingHistory[cb.ratingHistory.length - 1]?.grade;
      cb.ratingHistory.push({
        day: state.day,
        dateStr,
        grade: effectiveGrade,
        score: cb.inDefault ? 12 : summary.score,
        outlookTR: cb.inDefault ? 'Negatif' : summary.outlookTR,
        reasons,
      });
      if (cb.ratingHistory.length > 20) cb.ratingHistory.shift();

      if (c.isPlayer && prevGrade && prevGrade !== effectiveGrade) {
        news.push({
          id: `n_rating_${state.day}_${c.id}`,
          day: state.day,
          dateStr,
          category: 'economy',
          title: `Kredi Notu Güncellendi: ${prevGrade} → ${effectiveGrade}`,
          body: `${c.nameTR} egemen kredi notu ${effectiveGrade} (${summary.outlookTR}) olarak güncellendi. Nedenler: ${reasons.join(', ')}.`,
          countryId: c.id,
          actionTab: 'politics',
        });
      }
    }
  }
}
