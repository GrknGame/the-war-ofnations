import {
  Country,
  GameState,
  MinisterRole,
  NewsItem,
  StrategicStraitId,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { STRATEGIC_STRAITS, getActiveTransitTreaty } from './waterControl';
import { computeParliamentSeats, initializeGovernanceForCountry } from './governance';

// =========================================================================
// 1. GLOBAL FINANCIAL INSTITUTIONS (IMF, WORLD BANK, EIB, ADB, IsDB, NDB...)
// =========================================================================
export interface GlobalBankDef {
  id: string;
  code: string;
  nameTR: string;
  nameEN: string;
  hqTR: string;
  hqEN: string;
  descTR: string;
  descEN: string;
  baseRatePct: number;
  maxLoanBase: number;
  termMonths: number;
  conditionTR: string;
  conditionEN: string;
  minRatingScore: number; // 0-100 credit rating threshold
  stabilityDeltaOnTake: number;
  legitimacyDeltaOnTake: number;
  accentColor: string;
}

export const GLOBAL_BANKS_CATALOG: GlobalBankDef[] = [
  {
    id: 'IMF',
    code: 'IMF',
    nameTR: 'Uluslararası Para Fonu (IMF)',
    nameEN: 'International Monetary Fund (IMF)',
    hqTR: 'Washington, D.C.',
    hqEN: 'Washington, D.C.',
    descTR: 'Ödemeler dengesi krizi ve döviz sıkışıklığında büyük ölçekli stand-by kredileri.',
    descEN: 'Large stand-by packages for balance-of-payments and liquidity emergencies.',
    baseRatePct: 5.2,
    maxLoanBase: 45000,
    termMonths: 24,
    conditionTR: 'Mali disiplin şartı (-3 İstikrar, -4 Meşruiyet)',
    conditionEN: 'Austerity condition (-3 Stability, -4 Legitimacy)',
    minRatingScore: 15,
    stabilityDeltaOnTake: -3,
    legitimacyDeltaOnTake: -4,
    accentColor: '#38bdf8',
  },
  {
    id: 'WORLD_BANK',
    code: 'IBRD',
    nameTR: 'Dünya Bankası (World Bank)',
    nameEN: 'World Bank (IBRD)',
    hqTR: 'Washington, D.C.',
    hqEN: 'Washington, D.C.',
    descTR: 'Altyapı, enerji, eğitim ve kalkınma yatırımları için uzun vadeli uygun faizli kredi.',
    descEN: 'Long-term concessional financing for infrastructure, energy, and development.',
    baseRatePct: 3.8,
    maxLoanBase: 32000,
    termMonths: 36,
    conditionTR: 'Şeffaflık & kalkınma raporu (-1 İstikrar)',
    conditionEN: 'Transparency & audit reporting (-1 Stability)',
    minRatingScore: 30,
    stabilityDeltaOnTake: -1,
    legitimacyDeltaOnTake: 0,
    accentColor: '#34d399',
  },
  {
    id: 'EIB',
    code: 'EIB',
    nameTR: 'Avrupa Yatırım Bankası (EIB)',
    nameEN: 'European Investment Bank (EIB)',
    hqTR: 'Lüksemburg',
    hqEN: 'Luxembourg',
    descTR: 'Yeşil dönüşüm, sanayi ve ulaştırma ağları için düşük faizli Avrupa fonu.',
    descEN: 'Low-rate European facility for green transition, industry, and transport.',
    baseRatePct: 3.2,
    maxLoanBase: 26000,
    termMonths: 36,
    conditionTR: 'AB uyumu & orta-yüksek kredi notu gerekir',
    conditionEN: 'Requires moderate-high credit rating',
    minRatingScore: 45,
    stabilityDeltaOnTake: 0,
    legitimacyDeltaOnTake: 1,
    accentColor: '#818cf8',
  },
  {
    id: 'ADB',
    code: 'ADB',
    nameTR: 'Asya Kalkınma Bankası (ADB)',
    nameEN: 'Asian Development Bank (ADB)',
    hqTR: 'Manila',
    hqEN: 'Manila',
    descTR: 'Ticaret koridorları, limanlar ve enerji şebekeleri için bölgesel kalkınma kredisi.',
    descEN: 'Regional development lending for trade corridors, ports, and power grids.',
    baseRatePct: 3.9,
    maxLoanBase: 24000,
    termMonths: 30,
    conditionTR: 'Altyapı verimlilik taahhüdü',
    conditionEN: 'Infrastructure efficiency covenant',
    minRatingScore: 35,
    stabilityDeltaOnTake: 0,
    legitimacyDeltaOnTake: 0,
    accentColor: '#f59e0b',
  },
  {
    id: 'ISDB',
    code: 'IsDB',
    nameTR: 'İslam Kalkınma Bankası (IsDB)',
    nameEN: 'Islamic Development Bank (IsDB)',
    hqTR: 'Cidde',
    hqEN: 'Jeddah',
    descTR: 'Faizsiz/kâr payı ortaklığı esaslı tarım, sağlık ve altyapı finansmanı.',
    descEN: 'Profit-sharing (sukuk) financing for agriculture, health, and infrastructure.',
    baseRatePct: 3.4,
    maxLoanBase: 20000,
    termMonths: 30,
    conditionTR: 'Toplumsal kalkınma & gıda güvencesi şartı',
    conditionEN: 'Social welfare & food security covenant',
    minRatingScore: 25,
    stabilityDeltaOnTake: 1,
    legitimacyDeltaOnTake: 1,
    accentColor: '#10b981',
  },
  {
    id: 'NDB',
    code: 'NDB',
    nameTR: 'Yeni Kalkınma Bankası (BRICS NDB)',
    nameEN: 'New Development Bank (BRICS NDB)',
    hqTR: 'Şanghay',
    hqEN: 'Shanghai',
    descTR: 'Çok kutuplu ticaret ve ağır sanayi hamleleri için alternatif likidite kaynağı.',
    descEN: 'Alternative liquidity window for multipolar trade and heavy industry.',
    baseRatePct: 4.5,
    maxLoanBase: 30000,
    termMonths: 24,
    conditionTR: 'Siyasi şart yok; orta düzey faiz yükü',
    conditionEN: 'No austerity condition; moderate rate',
    minRatingScore: 20,
    stabilityDeltaOnTake: 0,
    legitimacyDeltaOnTake: 0,
    accentColor: '#fb7185',
  },
  {
    id: 'AFDB',
    code: 'AfDB',
    nameTR: 'Afrika Kalkınma Bankası (AfDB)',
    nameEN: 'African Development Bank (AfDB)',
    hqTR: 'Abidjan',
    hqEN: 'Abidjan',
    descTR: 'Tarım, madencilik ve temel altyapı projeleri için bölgesel fon.',
    descEN: 'Regional financing for agriculture, mining, and core infrastructure.',
    baseRatePct: 4.1,
    maxLoanBase: 16000,
    termMonths: 30,
    conditionTR: 'Yerel istihdam & kırsal kalkınma şartı',
    conditionEN: 'Local employment & rural development target',
    minRatingScore: 20,
    stabilityDeltaOnTake: 0,
    legitimacyDeltaOnTake: 1,
    accentColor: '#a78bfa',
  },
];

export interface ActiveExternalLoan {
  id: string;
  lenderType: 'global_bank' | 'country';
  lenderId: string;
  lenderNameTR: string;
  lenderNameEN: string;
  principal: number;
  remaining: number;
  annualRatePct: number;
  monthlyPayment: number;
  monthsLeft: number;
  takenDay: number;
}

function getCountryLoans(c: Country): ActiveExternalLoan[] {
  const econ = c.economy as unknown as { externalLoans?: ActiveExternalLoan[] };
  if (!Array.isArray(econ.externalLoans)) econ.externalLoans = [];
  return econ.externalLoans;
}

export function getExternalLoansForCountry(c: Country): ActiveExternalLoan[] {
  return getCountryLoans(c);
}

export function takeGlobalBankLoan(
  state: GameState,
  countryId: string,
  bankId: string,
  amountUsd: number,
  ratingScore: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const c = state.countries[countryId];
  const bank = GLOBAL_BANKS_CATALOG.find((b) => b.id === bankId);
  if (!c || !bank) return { ok: false, msgTR: 'Ülke veya banka bulunamadı.', msgEN: 'Country or bank not found.' };
  if (c.isOppositionMode || c.isExileMode || c.isStatelessOrg) {
    return { ok: false, msgTR: 'Uluslararası kredi yalnızca egemen devletler içindir.', msgEN: 'Only sovereign states may borrow from global banks.' };
  }
  const amt = Math.round(amountUsd);
  if (amt < 2000 || amt > bank.maxLoanBase) {
    return {
      ok: false,
      msgTR: `${bank.code} kredi limiti: $2.000 – $${bank.maxLoanBase.toLocaleString('tr-TR')}.`,
      msgEN: `${bank.code} loan range: $2,000 – $${bank.maxLoanBase.toLocaleString()}.`,
    };
  }
  if (ratingScore < bank.minRatingScore) {
    return {
      ok: false,
      msgTR: `${bank.code} için en az ${bank.minRatingScore} kredi notu gerekli (Mevcut: ${Math.round(ratingScore)}).`,
      msgEN: `${bank.code} requires credit score ${bank.minRatingScore}+ (Current: ${Math.round(ratingScore)}).`,
    };
  }
  const loans = getCountryLoans(c);
  if (loans.filter((l) => l.lenderId === bankId).length >= 2) {
    return {
      ok: false,
      msgTR: `${bank.code} kurumundan aynı anda en fazla 2 aktif kredi açılabilir.`,
      msgEN: `Maximum 2 active loans allowed from ${bank.code}.`,
    };
  }
  const riskSpread = Math.max(0, (70 - ratingScore) * 0.08);
  const annualRate = Number((bank.baseRatePct + riskSpread).toFixed(2));
  const totalPayback = Math.round(amt * (1 + (annualRate / 100) * (bank.termMonths / 12)));
  const monthlyPayment = Math.round(totalPayback / bank.termMonths);

  loans.push({
    id: `LN_${bank.code}_${state.day}_${Math.floor(Math.random() * 999)}`,
    lenderType: 'global_bank',
    lenderId: bank.id,
    lenderNameTR: bank.nameTR,
    lenderNameEN: bank.nameEN,
    principal: amt,
    remaining: totalPayback,
    annualRatePct: annualRate,
    monthlyPayment,
    monthsLeft: bank.termMonths,
    takenDay: state.day,
  });
  c.economy.treasury += amt;
  c.economy.debt = (c.economy.debt || 0) + amt;
  if (bank.stabilityDeltaOnTake) c.stability = Math.max(5, Math.min(100, c.stability + bank.stabilityDeltaOnTake));
  if (bank.legitimacyDeltaOnTake) c.legitimacy = Math.max(5, Math.min(100, c.legitimacy + bank.legitimacyDeltaOnTake));

  const msgTR = `${bank.nameTR} üzerinden $${amt.toLocaleString('tr-TR')} kredi çekildi (%${annualRate}, ${bank.termMonths} ay, aylık $${monthlyPayment.toLocaleString('tr-TR')}).`;
  const msgEN = `Borrowed $${amt.toLocaleString()} from ${bank.nameEN} (${annualRate}%, ${bank.termMonths}mo, $${monthlyPayment.toLocaleString()}/mo).`;
  state.news.unshift({
    id: `n_gloan_${state.day}_${bank.code}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'economy',
    title: `${c.nameTR}: ${bank.code} Kredi Anlaşması`,
    body: msgTR,
    countryId,
  });
  return { ok: true, msgTR, msgEN };
}

export function requestBilateralCountryLoan(
  state: GameState,
  borrowerId: string,
  lenderId: string,
  amountUsd: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const borrower = state.countries[borrowerId];
  const lender = state.countries[lenderId];
  if (!borrower || !lender || borrowerId === lenderId) {
    return { ok: false, msgTR: 'Geçerli bir ülke seçin.', msgEN: 'Select a valid lender country.' };
  }
  const amt = Math.round(amountUsd);
  if (amt < 2000 || amt > 30000) {
    return { ok: false, msgTR: 'İkili kredi aralığı: $2.000 – $30.000.', msgEN: 'Bilateral loan range: $2,000 – $30,000.' };
  }
  const rel = borrower.relations?.[lenderId];
  if (rel?.atWar) {
    return { ok: false, msgTR: `${lender.nameTR} ile savaş halindeyken kredi alınamaz.`, msgEN: `Cannot borrow from ${lender.nameEN} while at war.` };
  }
  if ((rel?.score ?? 0) < -10) {
    return {
      ok: false,
      msgTR: `${lender.nameTR} kredi talebini reddetti: İlişki puanı yetersiz (${rel?.score ?? 0}, en az -10).`,
      msgEN: `${lender.nameEN} declined: relation too low (${rel?.score ?? 0}, need -10+).`,
    };
  }
  if ((lender.economy.treasury || 0) < amt * 1.15) {
    return {
      ok: false,
      msgTR: `${lender.nameTR} hazinesi bu kredi için yeterli nakde sahip değil.`,
      msgEN: `${lender.nameEN} does not have enough reserve cash for this loan.`,
    };
  }
  const termMonths = 18;
  const relScore = rel?.score ?? 0;
  const annualRate = Number(Math.max(2.5, Math.min(11.5, 7.5 - relScore * 0.045)).toFixed(2));
  const totalPayback = Math.round(amt * (1 + (annualRate / 100) * (termMonths / 12)));
  const monthlyPayment = Math.round(totalPayback / termMonths);

  lender.economy.treasury -= amt;
  borrower.economy.treasury += amt;
  borrower.economy.debt = (borrower.economy.debt || 0) + amt;

  getCountryLoans(borrower).push({
    id: `LN_${lenderId}_${state.day}_${Math.floor(Math.random() * 999)}`,
    lenderType: 'country',
    lenderId,
    lenderNameTR: lender.nameTR,
    lenderNameEN: lender.nameEN,
    principal: amt,
    remaining: totalPayback,
    annualRatePct: annualRate,
    monthlyPayment,
    monthsLeft: termMonths,
    takenDay: state.day,
  });

  if (borrower.relations[lenderId]) {
    borrower.relations[lenderId].score = Math.min(100, borrower.relations[lenderId].score + 6);
  }
  if (lender.relations[borrowerId]) {
    lender.relations[borrowerId].score = Math.min(100, lender.relations[borrowerId].score + 6);
  }

  const msgTR = `${lender.nameTR} ile $${amt.toLocaleString('tr-TR')} ikili devlet kredisi imzalandı (%${annualRate}, ${termMonths} ay, aylık $${monthlyPayment.toLocaleString('tr-TR')}).`;
  const msgEN = `Signed $${amt.toLocaleString()} bilateral loan from ${lender.nameEN} (${annualRate}%, ${termMonths}mo, $${monthlyPayment.toLocaleString()}/mo).`;
  return { ok: true, msgTR, msgEN };
}

export function repayExternalLoan(
  state: GameState,
  countryId: string,
  loanId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msgTR: 'Ülke bulunamadı.', msgEN: 'Country not found.' };
  const loans = getCountryLoans(c);
  const idx = loans.findIndex((l) => l.id === loanId);
  if (idx < 0) return { ok: false, msgTR: 'Kredi bulunamadı.', msgEN: 'Loan not found.' };
  const ln = loans[idx];
  if (c.economy.treasury < ln.remaining) {
    return {
      ok: false,
      msgTR: `Erken kapatma için $${ln.remaining.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${ln.remaining.toLocaleString()} required to pay off this loan.`,
    };
  }
  c.economy.treasury -= ln.remaining;
  c.economy.debt = Math.max(0, (c.economy.debt || 0) - ln.principal);
  if (ln.lenderType === 'country' && state.countries[ln.lenderId]) {
    state.countries[ln.lenderId].economy.treasury += ln.remaining;
  }
  loans.splice(idx, 1);
  return {
    ok: true,
    msgTR: `${ln.lenderNameTR} kredisi tamamen kapatıldı!`,
    msgEN: `Paid off loan from ${ln.lenderNameEN}!`,
  };
}

export function processExternalLoansMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  for (const c of Object.values(state.countries)) {
    const loans = getCountryLoans(c);
    if (loans.length === 0) continue;
    for (let i = loans.length - 1; i >= 0; i--) {
      const ln = loans[i];
      const pay = Math.min(ln.remaining, ln.monthlyPayment);
      c.economy.treasury -= pay;
      ln.remaining = Math.max(0, ln.remaining - pay);
      ln.monthsLeft = Math.max(0, ln.monthsLeft - 1);
      if (ln.lenderType === 'country' && state.countries[ln.lenderId]) {
        state.countries[ln.lenderId].economy.treasury += pay;
      }
      if (ln.remaining <= 0 || ln.monthsLeft <= 0) {
        c.economy.debt = Math.max(0, (c.economy.debt || 0) - ln.principal);
        loans.splice(i, 1);
        if (c.isPlayer) {
          news.push({
            id: `n_lnpaid_${state.day}_${ln.id}`,
            day: state.day,
            dateStr: formatGameDate(state),
            category: 'economy',
            title: `Kredi Kapatıldı: ${ln.lenderNameTR}`,
            body: `${c.nameTR} ülkesinin ${ln.lenderNameTR} borç taksitleri tamamlandı.`,
            countryId: c.id,
          });
        }
      }
    }
  }
  return news;
}

// =========================================================================
// 2. COUNTRY CONSCRIPTION DURATION & CROSS-BORDER DEPLOYMENT BILLS
// =========================================================================
export const BASELINE_CONSCRIPTION_MONTHS: Record<string, number> = {
  TUR: 6,
  KOR: 18,
  PRK: 120,
  ISR: 32,
  RUS: 12,
  UKR: 18,
  GRC: 12,
  FIN: 6,
  NOR: 12,
  SWE: 11,
  DNK: 4,
  CHE: 5,
  AUT: 6,
  EGY: 18,
  IRN: 24,
  SYR: 18,
  BRA: 12,
  MEX: 12,
  SGP: 24,
  TWN: 12,
  THA: 24,
  VNM: 24,
  EST: 8,
  LTU: 9,
  LVA: 11,
  CUB: 24,
  USA: 0,
  GBR: 0,
  FRA: 0,
  DEU: 0,
  ITA: 0,
  ESP: 0,
  JPN: 0,
  CHN: 0,
  IND: 0,
  CAN: 0,
  AUS: 0,
};

export interface CountryConscriptionPolicy {
  months: number; // 0 = professional only, 3..36 = mandatory conscription term
  crossBorderApproved: boolean;
  lastBillDay: number;
}

export function getCountryConscriptionPolicy(c: Country): CountryConscriptionPolicy {
  const holder = c as unknown as { conscriptionPolicy?: CountryConscriptionPolicy };
  if (!holder.conscriptionPolicy) {
    holder.conscriptionPolicy = {
      months: BASELINE_CONSCRIPTION_MONTHS[c.id] ?? (c.government === 'military_dict' ? 18 : 6),
      crossBorderApproved: c.government === 'military_dict' || c.government === 'absolute_monarchy',
      lastBillDay: -999,
    };
  }
  return holder.conscriptionPolicy;
}

export function computeConscriptionPoolBonus(c: Country): number {
  const pol = getCountryConscriptionPolicy(c);
  if (pol.months <= 0) return 0;
  return Math.min(2.2, 0.35 + (pol.months / 12) * 0.75);
}

export interface ParliamentMotionDef {
  id:
    | 'conscription_6'
    | 'conscription_12'
    | 'conscription_18'
    | 'conscription_0'
    | 'cross_border_auth'
    | 'emergency_tax'
    | 'defense_surge'
    | 'foreign_loan_mandate'
    | 'strait_defense_act'
    | 'public_welfare_act'
    | 'tax_relief_act'
    | 'green_energy_act'
    | 'education_reform_act'
    | 'healthcare_expansion_act'
    | 'infrastructure_stimulus_act'
    | 'anti_corruption_act'
    | 'press_freedom_act'
    | 'internal_security_act'
    | 'environment_protection_act'
    | 'affordable_housing_act';
  titleTR: string;
  titleEN: string;
  descTR: string;
  descEN: string;
  difficultyPenalty: number; // seats penalty
  cooldownDays: number;
}

export const PARLIAMENT_MOTIONS_CATALOG: ParliamentMotionDef[] = [
  {
    id: 'conscription_6',
    titleTR: 'Zorunlu Askerlik: 6 Ay Tezkeresi',
    titleEN: 'Conscription Bill: 6 Months',
    descTR: 'Askerlik süresini 6 ay yapar; dengeli piyade havuzu ve düşük halk tepkisi.',
    descEN: 'Sets mandatory service to 6 months; balanced infantry pool.',
    difficultyPenalty: -6,
    cooldownDays: 90,
  },
  {
    id: 'conscription_12',
    titleTR: 'Zorunlu Askerlik: 12 Ay Tezkeresi',
    titleEN: 'Conscription Bill: 12 Months',
    descTR: 'Piyade askere alınabilir insan gücünü ciddi artırır; genç kesim rahatsız olur.',
    descEN: 'Significantly expands eligible infantry manpower pool; lowers youth approval.',
    difficultyPenalty: -18,
    cooldownDays: 90,
  },
  {
    id: 'conscription_18',
    titleTR: 'Zorunlu Askerlik: 18 Ay Olağanüstü Süre',
    titleEN: 'Conscription Bill: 18 Months',
    descTR: 'Savaş/kriz dönemleri için dev piyade seferberlik havuzu açar (-İstikrar).',
    descEN: 'Unlocks massive wartime infantry pool (-Stability).',
    difficultyPenalty: -34,
    cooldownDays: 90,
  },
  {
    id: 'conscription_0',
    titleTR: 'Profesyonel Ordu Yasası (0 Ay)',
    titleEN: 'All-Volunteer Force Act (0 Mo)',
    descTR: 'Zorunlu askerliği kaldırır; halk memnuniyeti ve ekonomi güçlenir.',
    descEN: 'Abolishes mandatory conscription; boosts morale and economy.',
    difficultyPenalty: -10,
    cooldownDays: 90,
  },
  {
    id: 'cross_border_auth',
    titleTR: 'Sınır Ötesi Operasyon & Tezkere Yetkisi',
    titleEN: 'Cross-Border Conscript Deployment Mandate',
    descTR: 'Zorunlu asker piyadelerin ülke dışı harekatlarda görevlendirilmesine izin verir.',
    descEN: 'Authorizes deploying conscript infantry in cross-border wars.',
    difficultyPenalty: -26,
    cooldownDays: 120,
  },
  {
    id: 'emergency_tax',
    titleTR: 'Olağanüstü Mali Kaynak & Ek Vergi Paketi',
    titleEN: 'Emergency Fiscal Revenue Package',
    descTR: 'Hazineye tek seferlik $12.000 aktarır; kısa süreli huzursuzluk doğurur.',
    descEN: 'Injects $12,000 into treasury with minor unrest.',
    difficultyPenalty: -24,
    cooldownDays: 180,
  },
  {
    id: 'defense_surge',
    titleTR: 'Savunma Sanayii Ek Ödeneği',
    titleEN: 'Defense Industry Supplemental Budget',
    descTR: 'Ordunun moral ve savaş hazırlığını güçlendirir (-$6.000 bütçe).',
    descEN: 'Boosts army morale and readiness (-$6,000 treasury).',
    difficultyPenalty: -14,
    cooldownDays: 150,
  },
  {
    id: 'foreign_loan_mandate',
    titleTR: 'Dış Borçlanma & Kalkınma Yetki Yasası',
    titleEN: 'Foreign Sovereign Credit Authorization',
    descTR: 'Ülke meşruiyeti ve istikrarına +4 katkı sağlar; kredi itibarını destekler.',
    descEN: 'Raises legitimacy and stability (+4), supporting international creditworthiness.',
    difficultyPenalty: -12,
    cooldownDays: 180,
  },
  {
    id: 'strait_defense_act',
    titleTR: 'Boğazlar & Deniz Güvenliği Yaptırım Yasası',
    titleEN: 'Straits Sovereignty & Enforcement Act',
    descTR: 'İzinsiz boğaz geçişlerinde uygulanan diplomatik ve mali yaptırımları yasalaştırır.',
    descEN: 'Strengthens legal enforcement and fines for unauthorized strait transits.',
    difficultyPenalty: -16,
    cooldownDays: 180,
  },
  {
    id: 'public_welfare_act',
    titleTR: 'Sosyal Refah & Kamu Hizmeti Reformu',
    titleEN: 'Public Welfare & Services Reform',
    descTR: 'İstikrar +6, Huzursuzluk -6, Meşruiyet +4 (-$5.500).',
    descEN: 'Stability +6, Unrest -6, Legitimacy +4 (-$5,500).',
    difficultyPenalty: -8,
    cooldownDays: 180,
  },
  {
    id: 'tax_relief_act',
    titleTR: 'Vergi İndirimi & Yatırım Teşvik Yasası',
    titleEN: 'Tax Relief & Investment Incentive Act',
    descTR: 'Halk memnuniyetini artırır, huzursuzluğu düşürür; hazineden kısa vadeli feragat sağlar (-$3.000).',
    descEN: 'Boosts approval and reduces unrest (-$3,000 treasury).',
    difficultyPenalty: -4,
    cooldownDays: 150,
  },
  {
    id: 'green_energy_act',
    titleTR: 'Yenilenebilir Enerji & İklim Dönüşüm Paketi',
    titleEN: 'Green Energy & Climate Transition Act',
    descTR: 'Enflasyonu ve dışa bağımlılığı baskılar, uluslararası itibarı yükseltir (-$4.500).',
    descEN: 'Lowers inflation pressure and raises international standing (-$4,500).',
    difficultyPenalty: -10,
    cooldownDays: 180,
  },
  {
    id: 'education_reform_act',
    titleTR: 'Eğitim, Bilim & Teknoloji Seferberliği',
    titleEN: 'Education, Science & Tech Reform',
    descTR: '+35 Bilim Puanı ve +3 İstikrar kazandırır (-$4.000).',
    descEN: 'Grants +35 Research Points and +3 Stability (-$4,000).',
    difficultyPenalty: -6,
    cooldownDays: 180,
  },
  {
    id: 'healthcare_expansion_act',
    titleTR: 'Ücretsiz Sağlık & Hastane Erişim Yasası',
    titleEN: 'Universal Healthcare Expansion Act',
    descTR: 'İstikrar +5, Meşruiyet +4, Huzursuzluk -5 (-$4.500).',
    descEN: 'Stability +5, Legitimacy +4, Unrest -5 (-$4,500).',
    difficultyPenalty: -5,
    cooldownDays: 180,
  },
  {
    id: 'infrastructure_stimulus_act',
    titleTR: 'Ulaşım, Demiryolu & Altyapı Yatırım Yasası',
    titleEN: 'Transport & Infrastructure Stimulus',
    descTR: 'Rastgele 3 ilde refah ve sadakati artırır, ekonomiyi canlandırır (-$5.000).',
    descEN: 'Boosts loyalty & growth across 3 provinces (-$5,000).',
    difficultyPenalty: -8,
    cooldownDays: 180,
  },
  {
    id: 'anti_corruption_act',
    titleTR: 'Şeffaflık & Yolsuzlukla Mücadele Yasası',
    titleEN: 'Transparency & Anti-Corruption Act',
    descTR: 'Meşruiyet +8, İstikrar +3, Hazineye geri kazanım +$4.000 (Bazı çevreler tepki gösterir).',
    descEN: 'Legitimacy +8, Stability +3, recovers $4,000 to treasury.',
    difficultyPenalty: -20,
    cooldownDays: 210,
  },
  {
    id: 'press_freedom_act',
    titleTR: 'Basın Özgürlüğü & İfade Hakları Yasası',
    titleEN: 'Press Freedom & Civil Rights Act',
    descTR: 'Dış ilişkileri (+4) ve meşruiyeti (+5) güçlendirir, huzursuzluğu düşürür.',
    descEN: 'Improves foreign relations (+4) & legitimacy (+5), lowers unrest.',
    difficultyPenalty: -12,
    cooldownDays: 180,
  },
  {
    id: 'internal_security_act',
    titleTR: 'İç Güvenlik & Siber Savunma Yasası',
    titleEN: 'Internal Security & Cyber Defense Act',
    descTR: 'Huzursuzluğu -8 düşürür, güvenlik kapasitesini artırır (-$3.200, -2 Meşruiyet).',
    descEN: 'Reduces unrest by -8 (-$3,200, -2 Legitimacy).',
    difficultyPenalty: -14,
    cooldownDays: 150,
  },
  {
    id: 'environment_protection_act',
    titleTR: 'Su, Tarım & Çevre Koruma Yasası',
    titleEN: 'Water, Agriculture & Environment Act',
    descTR: 'Gıda stokunu (+45) artırır, istikrara +3 katkı verir (-$2.800).',
    descEN: 'Adds +45 food reserve and +3 Stability (-$2,800).',
    difficultyPenalty: -6,
    cooldownDays: 180,
  },
  {
    id: 'affordable_housing_act',
    titleTR: 'Sosyal Konut & Kira Dengeleme Yasası',
    titleEN: 'Affordable Housing & Rent Relief Act',
    descTR: 'Huzursuzluk -7, İstikrar +4, enflasyon baskısı -1.5 puan (-$4.200).',
    descEN: 'Unrest -7, Stability +4, Inflation -1.5 (-$4,200).',
    difficultyPenalty: -7,
    cooldownDays: 180,
  },
];

export function submitParliamentMotion(
  state: GameState,
  countryId: string,
  motionId: ParliamentMotionDef['id'],
  lobbySpend = 0
): { ok: boolean; passed: boolean; msgTR: string; msgEN: string } {
  const c = state.countries[countryId];
  const def = PARLIAMENT_MOTIONS_CATALOG.find((m) => m.id === motionId);
  if (!c || !def) return { ok: false, passed: false, msgTR: 'Teklif bulunamadı.', msgEN: 'Motion not found.' };
  if (c.isOppositionMode || c.isExileMode || c.isStatelessOrg) {
    return { ok: false, passed: false, msgTR: 'Teklif için iktidarda olmalısınız.', msgEN: 'Must be in government.' };
  }
  initializeGovernanceForCountry(state, c);
  const spend = Math.max(0, Math.round(lobbySpend));
  if (spend > 0) {
    if (c.economy.treasury < spend) {
      return { ok: false, passed: false, msgTR: `Lobi harcaması için $${spend.toLocaleString('tr-TR')} gerekli.`, msgEN: `$${spend.toLocaleString()} required for lobbying.` };
    }
    c.economy.treasury -= spend;
  }

  const seats = computeParliamentSeats(c);
  const isParl = c.government === 'republic' || c.government === 'monarchy';
  const lobbyBonus = Math.round((spend / 2000) * 42);
  const stabBonus = Math.round((c.stability - 50) * 0.6);
  const yesSeats = Math.max(
    25,
    Math.min(seats.totalSeats, seats.rulingSeats + lobbyBonus + stabBonus + def.difficultyPenalty)
  );
  const noSeats = seats.totalSeats - yesSeats;
  const passed = !isParl || yesSeats >= Math.floor(seats.totalSeats / 2) + 1;

  if (!passed) {
    c.legitimacy = Math.max(5, c.legitimacy - 2);
    return {
      ok: true,
      passed: false,
      msgTR: `${def.titleTR} Meclis'te reddedildi! (${yesSeats} Evet / ${noSeats} Hayır)`,
      msgEN: `${def.titleEN} rejected in Parliament! (${yesSeats} Yes / ${noSeats} No)`,
    };
  }

  const pol = getCountryConscriptionPolicy(c);
  if (motionId === 'conscription_0') {
    pol.months = 0;
    c.stability = Math.min(100, c.stability + 4);
    c.unrest = Math.max(0, c.unrest - 4);
    if (c.parliament) c.parliament.laws.conscription = 0;
  } else if (motionId === 'conscription_6') {
    pol.months = 6;
    if (c.parliament) c.parliament.laws.conscription = 1;
  } else if (motionId === 'conscription_12') {
    pol.months = 12;
    c.unrest = Math.min(100, c.unrest + 3);
    if (c.parliament) c.parliament.laws.conscription = 1;
  } else if (motionId === 'conscription_18') {
    pol.months = 18;
    c.stability = Math.max(5, c.stability - 4);
    c.unrest = Math.min(100, c.unrest + 7);
    if (c.parliament) c.parliament.laws.conscription = 2;
  } else if (motionId === 'cross_border_auth') {
    pol.crossBorderApproved = true;
    pol.lastBillDay = state.day;
  } else if (motionId === 'emergency_tax') {
    c.economy.treasury += 12000;
    c.unrest = Math.min(100, c.unrest + 5);
    c.stability = Math.max(5, c.stability - 2);
  } else if (motionId === 'defense_surge') {
    if (c.economy.treasury < 6000) {
      return { ok: false, passed: false, msgTR: 'Savunma ödeneği için $6.000 bütçe gerekli.', msgEN: '$6,000 needed for defense surge.' };
    }
    c.economy.treasury -= 6000;
    for (const a of Object.values(state.armies)) {
      if (a.ownerId === countryId) a.morale = Math.min(100, (a.morale || 70) + 10);
    }
  } else if (motionId === 'foreign_loan_mandate') {
    c.legitimacy = Math.min(100, c.legitimacy + 4);
    c.stability = Math.min(100, c.stability + 3);
  } else if (motionId === 'strait_defense_act') {
    c.legitimacy = Math.min(100, c.legitimacy + 2);
    c.straitsTollMultiplier = Math.max(c.straitsTollMultiplier || 1, 1.5);
  } else if (motionId === 'public_welfare_act') {
    if (c.economy.treasury < 5500) {
      return { ok: false, passed: false, msgTR: 'Refah reformu için $5.500 gerekli.', msgEN: '$5,500 needed for welfare reform.' };
    }
    c.economy.treasury -= 5500;
    c.stability = Math.min(100, c.stability + 6);
    c.unrest = Math.max(0, c.unrest - 6);
    c.legitimacy = Math.min(100, c.legitimacy + 4);
  } else if (motionId === 'tax_relief_act') {
    if (c.economy.treasury < 3000) return { ok: false, passed: false, msgTR: 'Vergi indirimi paketi için yeterli bütçe yok.', msgEN: 'Insufficient budget for tax relief.' };
    c.economy.treasury -= 3000;
    c.unrest = Math.max(0, c.unrest - 6);
    c.stability = Math.min(100, c.stability + 4);
    c.legitimacy = Math.min(100, c.legitimacy + 3);
  } else if (motionId === 'green_energy_act') {
    if (c.economy.treasury < 4500) return { ok: false, passed: false, msgTR: 'Yeşil enerji paketi için yeterli bütçe yok.', msgEN: 'Insufficient budget for green energy.' };
    c.economy.treasury -= 4500;
    c.economy.inflation = Math.max(0.5, +(c.economy.inflation - 2.0).toFixed(1));
    c.legitimacy = Math.min(100, c.legitimacy + 4);
  } else if (motionId === 'education_reform_act') {
    if (c.economy.treasury < 4000) return { ok: false, passed: false, msgTR: 'Eğitim reformu için yeterli bütçe yok.', msgEN: 'Insufficient budget for education reform.' };
    c.economy.treasury -= 4000;
    c.researchPoints = (c.researchPoints || 0) + 35;
    c.stability = Math.min(100, c.stability + 3);
  } else if (motionId === 'healthcare_expansion_act') {
    if (c.economy.treasury < 4500) return { ok: false, passed: false, msgTR: 'Sağlık reformu için yeterli bütçe yok.', msgEN: 'Insufficient budget for healthcare reform.' };
    c.economy.treasury -= 4500;
    c.stability = Math.min(100, c.stability + 5);
    c.legitimacy = Math.min(100, c.legitimacy + 4);
    c.unrest = Math.max(0, c.unrest - 5);
  } else if (motionId === 'infrastructure_stimulus_act') {
    if (c.economy.treasury < 5000) return { ok: false, passed: false, msgTR: 'Altyapı paketi için yeterli bütçe yok.', msgEN: 'Insufficient budget for infrastructure stimulus.' };
    c.economy.treasury -= 5000;
    const owned = Object.values(state.provinces).filter((p) => p.owner === countryId).slice(0, 3);
    for (const p of owned) {
      p.loyalty = Math.min(100, (p.loyalty || 70) + 6);
      p.unrest = Math.max(0, (p.unrest || 0) - 5);
    }
    c.stability = Math.min(100, c.stability + 3);
  } else if (motionId === 'anti_corruption_act') {
    c.economy.treasury += 4000;
    c.legitimacy = Math.min(100, c.legitimacy + 8);
    c.stability = Math.min(100, c.stability + 3);
  } else if (motionId === 'press_freedom_act') {
    c.legitimacy = Math.min(100, c.legitimacy + 5);
    c.unrest = Math.max(0, c.unrest - 4);
    for (const rel of Object.values(c.relations)) {
      rel.score = Math.min(100, rel.score + 4);
    }
  } else if (motionId === 'internal_security_act') {
    if (c.economy.treasury < 3200) return { ok: false, passed: false, msgTR: 'İç güvenlik yasası için yeterli bütçe yok.', msgEN: 'Insufficient budget for security act.' };
    c.economy.treasury -= 3200;
    c.unrest = Math.max(0, c.unrest - 8);
    c.legitimacy = Math.max(5, c.legitimacy - 2);
  } else if (motionId === 'environment_protection_act') {
    if (c.economy.treasury < 2800) return { ok: false, passed: false, msgTR: 'Çevre koruma yasası için yeterli bütçe yok.', msgEN: 'Insufficient budget for environment act.' };
    c.economy.treasury -= 2800;
    c.economy.resources.food = (c.economy.resources.food || 0) + 45;
    c.stability = Math.min(100, c.stability + 3);
  } else if (motionId === 'affordable_housing_act') {
    if (c.economy.treasury < 4200) return { ok: false, passed: false, msgTR: 'Sosyal konut yasası için yeterli bütçe yok.', msgEN: 'Insufficient budget for housing act.' };
    c.economy.treasury -= 4200;
    c.unrest = Math.max(0, c.unrest - 7);
    c.stability = Math.min(100, c.stability + 4);
    c.economy.inflation = Math.max(0.5, +(c.economy.inflation - 1.5).toFixed(1));
  }

  pol.lastBillDay = state.day;
  const msgTR = `${def.titleTR} Meclis'ten geçti! (${yesSeats} Evet / ${noSeats} Hayır)`;
  const msgEN = `${def.titleEN} passed in Parliament! (${yesSeats} Yes / ${noSeats} No)`;
  state.news.unshift({
    id: `n_motion_${state.day}_${motionId}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'politics',
    title: `${c.nameTR} Meclisi: ${def.titleTR}`,
    body: msgTR,
    countryId,
  });
  return { ok: true, passed: true, msgTR, msgEN };
}

export function recruitConscriptInfantry(
  state: GameState,
  countryId: string,
  provId: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provId];
  if (!c || !p || p.owner !== countryId) {
    return { ok: false, msgTR: 'Geçerli bir ülke ili seçin.', msgEN: 'Select an owned province.' };
  }
  const pol = getCountryConscriptionPolicy(c);
  if (pol.months <= 0) {
    return {
      ok: false,
      msgTR: 'Bu ülkede zorunlu askerlik yok (0 ay). Önce Meclis’ten zorunlu askerlik teklifi geçirin.',
      msgEN: 'No mandatory conscription active (0 mo). Pass a conscription bill in Parliament first.',
    };
  }
  const cost = 900;
  if (c.economy.treasury < cost) {
    return { ok: false, msgTR: 'Zorunlu piyade tertibi için $900 gerekli.', msgEN: '$900 required to raise conscript infantry.' };
  }
  const mp = Math.min(9500, Math.round(3200 + pol.months * 350));
  c.economy.treasury -= cost;
  const uId = `ARMY_CONS_${state.day}_${Math.floor(Math.random() * 9999)}`;
  state.armies[uId] = {
    id: uId,
    name: `${p.name} Zorunlu Piyade (${pol.months} Ay)`,
    ownerId: countryId,
    provinceId: provId,
    targetProvinceId: null,
    moveProgress: 0,
    stance: 'defend',
    unitType: 'infantry',
    manpower: mp,
    morale: 70,
    supply: 100,
    experience: Math.min(35, 10 + pol.months),
    generalId: null,
  };
  const noteTR = pol.crossBorderApproved
    ? 'Sınır ötesi yetki onaylı.'
    : 'Not: Sınır ötesi görev için Meclis tezkeresi gerekir.';
  const noteEN = pol.crossBorderApproved
    ? 'Cross-border mandate approved.'
    : 'Note: Parliament approval needed for cross-border deployment.';
  return {
    ok: true,
    msgTR: `${p.name} ilinde ${mp.toLocaleString('tr-TR')} kişilik zorunlu piyade kuruldu! ${noteTR}`,
    msgEN: `Raised ${mp.toLocaleString()} conscript infantry in ${p.name}! ${noteEN}`,
  };
}

// =========================================================================
// 3. CABINET (BAKANLAR KURULU) EXECUTIVE DECREES & PUBLIC SERVICES
// =========================================================================
export interface CabinetDirectiveDef {
  id: string;
  role: MinisterRole;
  titleTR: string;
  titleEN: string;
  descTR: string;
  descEN: string;
  cost: number;
  cooldownDays: number;
}

export const CABINET_DIRECTIVES_CATALOG: CabinetDirectiveDef[] = [
  {
    id: 'exec_public_services',
    role: 'interior',
    titleTR: 'Kamu Hizmetleri & Belediye Koordinasyon Genelgesi',
    titleEN: 'Public Services Coordination Decree',
    descTR: 'Asayiş ve temel kamu hizmetlerini güçlendirir (+4 İstikrar, -5 Huzursuzluk).',
    descEN: 'Improves public services and order (+4 Stability, -5 Unrest).',
    cost: 2800,
    cooldownDays: 60,
  },
  {
    id: 'exec_fiscal_policy',
    role: 'economy',
    titleTR: 'Genel Ekonomi & Enflasyonla Mücadele Programı',
    titleEN: 'Macro Fiscal & Anti-Inflation Plan',
    descTR: 'Bütçe verimliliğini artırır (+$4.800 vergi/verimlilik katkısı, +2 Meşruiyet).',
    descEN: 'Improves tax collection and fiscal stability (+$4,800 net recovery, +2 Legitimacy).',
    cost: 1600,
    cooldownDays: 90,
  },
  {
    id: 'exec_defense_readiness',
    role: 'defense',
    titleTR: 'Savunma İkmal & Kışla Modernizasyonu',
    titleEN: 'Defense Logistics & Readiness Decree',
    descTR: 'Tüm orduların ikmalini %100\'e çeker ve +6 moral kazandırır.',
    descEN: 'Restores supply to 100% and adds +6 morale to all armies.',
    cost: 3200,
    cooldownDays: 75,
  },
  {
    id: 'exec_foreign_agenda',
    role: 'foreign',
    titleTR: 'Yüksek Düzey Diplomasi & Bölgesel Zirve',
    titleEN: 'High-Level Diplomacy & Regional Summit',
    descTR: 'Savaşta olunmayan ülkelerle ilişkileri +6 iyileştirir, +3 Meşruiyet.',
    descEN: 'Improves relations by +6 with peaceful nations, +3 Legitimacy.',
    cost: 2600,
    cooldownDays: 90,
  },
  {
    id: 'exec_intel_security',
    role: 'intel',
    titleTR: 'Ulusal Güvenlik & Karşı İstihbarat Direktifi',
    titleEN: 'National Security & Counter-Intel Directive',
    descTR: 'Yurtiçi istihbaratı ve yasa uygulama kapasitesini artırır (-4 Huzursuzluk, +3 İstikrar).',
    descEN: 'Strengthens domestic law enforcement and counter-intel (-4 Unrest, +3 Stability).',
    cost: 2400,
    cooldownDays: 75,
  },
];

export function executeCabinetDirective(
  state: GameState,
  countryId: string,
  directiveId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const c = state.countries[countryId];
  const def = CABINET_DIRECTIVES_CATALOG.find((d) => d.id === directiveId);
  if (!c || !def) return { ok: false, msgTR: 'Kararname bulunamadı.', msgEN: 'Directive not found.' };
  const holder = c as unknown as { cabinetDirectiveCooldowns?: Record<string, number> };
  if (!holder.cabinetDirectiveCooldowns) holder.cabinetDirectiveCooldowns = {};
  const lastDay = holder.cabinetDirectiveCooldowns[directiveId] ?? -999;
  if (state.day - lastDay < def.cooldownDays) {
    const left = def.cooldownDays - (state.day - lastDay);
    return {
      ok: false,
      msgTR: `Bu bakanlık genelgesi ${left} gün sonra yeniden yayımlanabilir.`,
      msgEN: `Directive available again in ${left} days.`,
    };
  }
  if (c.economy.treasury < def.cost) {
    return {
      ok: false,
      msgTR: `Kararname bütçesi için $${def.cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${def.cost.toLocaleString()} required for this directive.`,
    };
  }
  c.economy.treasury -= def.cost;
  holder.cabinetDirectiveCooldowns[directiveId] = state.day;

  if (directiveId === 'exec_public_services') {
    c.stability = Math.min(100, c.stability + 4);
    c.unrest = Math.max(0, c.unrest - 5);
  } else if (directiveId === 'exec_fiscal_policy') {
    c.economy.treasury += 4800;
    c.legitimacy = Math.min(100, c.legitimacy + 2);
  } else if (directiveId === 'exec_defense_readiness') {
    for (const a of Object.values(state.armies)) {
      if (a.ownerId === countryId) {
        a.supply = 100;
        a.morale = Math.min(100, (a.morale || 70) + 6);
      }
    }
  } else if (directiveId === 'exec_foreign_agenda') {
    c.legitimacy = Math.min(100, c.legitimacy + 3);
    for (const rel of Object.values(c.relations || {})) {
      if (!rel.atWar) rel.score = Math.min(100, rel.score + 6);
    }
  } else if (directiveId === 'exec_intel_security') {
    c.unrest = Math.max(0, c.unrest - 4);
    c.stability = Math.min(100, c.stability + 3);
  }

  return {
    ok: true,
    msgTR: `Bakanlar Kurulu kararı yürürlüğe girdi: ${def.titleTR}.`,
    msgEN: `Cabinet directive enacted: ${def.titleEN}.`,
  };
}

// =========================================================================
// 4. UNAUTHORIZED STRAIT PASSAGE SANCTIONS
// =========================================================================
export function checkAndApplyStraitViolation(
  state: GameState,
  ownerId: string,
  armyId: string,
  straitId: StrategicStraitId
): { violated: boolean; msgTR?: string; msgEN?: string } {
  const strait = state.straitStates?.[straitId];
  const def = STRATEGIC_STRAITS.find((s) => s.id === straitId);
  const ownerC = state.countries[ownerId];
  if (!strait || !def || !ownerC) return { violated: false };
  if (strait.controllerIds.includes(ownerId)) return { violated: false };

  // Check if owner has transit treaty or military access with any controller
  const hasTreaty = getActiveTransitTreaty(state, ownerId, strait.controllerIds, straitId);
  if (hasTreaty) return { violated: false };

  const hasMilAccess = strait.controllerIds.some(
    (cid) => state.countries[cid]?.relations?.[ownerId]?.militaryAccess
  );
  if (hasMilAccess) return { violated: false };

  // Check if strait is strictly closed, restricted, or toll-gated
  if (strait.policy === 'open') return { violated: false };

  const fine = Math.round(2800 * Math.max(1, ownerC.straitsTollMultiplier || 1));
  ownerC.economy.treasury = Math.max(-50000, ownerC.economy.treasury - fine);
  ownerC.legitimacy = Math.max(5, ownerC.legitimacy - 5);

  const army = state.armies[armyId];
  if (army && strait.policy === 'closed') {
    army.manpower = Math.max(500, Math.round(army.manpower * 0.88));
    army.morale = Math.max(15, (army.morale || 70) - 10);
  }

  for (const cid of strait.controllerIds) {
    const ctrl = state.countries[cid];
    if (!ctrl) continue;
    ctrl.economy.treasury += Math.round(fine * 0.6);
    if (ctrl.relations[ownerId]) {
      ctrl.relations[ownerId].score = Math.max(-100, ctrl.relations[ownerId].score - 22);
      ctrl.relations[ownerId].casusBelliUntilDay = Math.max(
        ctrl.relations[ownerId].casusBelliUntilDay || 0,
        state.day + 180
      );
    }
    if (ownerC.relations[cid]) {
      ownerC.relations[cid].score = Math.max(-100, ownerC.relations[cid].score - 22);
    }
  }

  const msgTR = `BOĞAZ YAPTIRIMI: ${ownerC.nameTR} izinsiz olarak ${def.nameTR} hattından geçti! -$${fine.toLocaleString('tr-TR')} ceza, -22 ilişki ve -5 meşruiyet uygulandı.`;
  const msgEN = `STRAIT SANCTION: ${ownerC.nameEN} crossed ${def.nameTR} without authorization! -$${fine.toLocaleString()} fine, -22 relation, -5 legitimacy.`;
  state.news.unshift({
    id: `n_strait_viol_${state.day}_${ownerId}_${straitId}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'maritime',
    isHeadline: true,
    title: `Boğaz İhlali & Yaptırım: ${def.nameTR}`,
    body: msgTR,
    countryId: ownerId,
  });
  return { violated: true, msgTR, msgEN };
}

// =========================================================================
// 5. INVITE ALLIES / RIVALS TO JOIN ACTIVE WAR
// =========================================================================
export function inviteCountryToJoinWar(
  state: GameState,
  warId: string,
  inviterId: string,
  targetCountryId: string
): { ok: boolean; joined: boolean; msgTR: string; msgEN: string } {
  const war = state.wars[warId];
  const inviter = state.countries[inviterId];
  const target = state.countries[targetCountryId];
  if (!war || !inviter || !target) {
    return { ok: false, joined: false, msgTR: 'Savaş veya ülke bulunamadı.', msgEN: 'War or country not found.' };
  }
  const onAtk = war.attackers.includes(inviterId);
  const onDef = war.defenders.includes(inviterId);
  if (!onAtk && !onDef) {
    return { ok: false, joined: false, msgTR: 'Bu savaşta taraf değilsiniz.', msgEN: 'You are not part of this war.' };
  }
  if (war.attackers.includes(targetCountryId) || war.defenders.includes(targetCountryId)) {
    return { ok: false, joined: false, msgTR: `${target.nameTR} zaten bu savaşta.`, msgEN: `${target.nameEN} is already in this war.` };
  }
  const enemyIds = onAtk ? war.defenders : war.attackers;
  const mainEnemyId = enemyIds[0];
  const relToInviter = target.relations?.[inviterId]?.score ?? 0;
  const relToEnemy = mainEnemyId ? (target.relations?.[mainEnemyId]?.score ?? 0) : 0;
  const isAlly = (inviter.relations?.[targetCountryId]?.allianceUntilDay || 0) > state.day;
  const isAllyOfEnemy = enemyIds.some(
    (eId) => (target.relations?.[eId]?.allianceUntilDay || 0) > state.day
  );
  const goodWithBothSides =
    (relToInviter >= 15 && relToEnemy >= 15) ||
    enemyIds.every((eId) => (target.relations?.[eId]?.score ?? 0) >= 20);

  // Neutrality right: if the called country has good relations (or an active alliance) with both sides,
  // it can decline the call to war instead of automatically backing an aggressive expansion.
  if (isAllyOfEnemy || (goodWithBothSides && (onAtk || relToEnemy >= 30))) {
    return {
      ok: true,
      joined: false,
      msgTR: `${target.nameTR} her iki ülkeyle de ilişkileri iyi olduğu için tarafsızlık hakkını kullandı ve savaşa katılmadı (${inviter.nameTR}: ${relToInviter}, karşı taraf: ${relToEnemy}).`,
      msgEN: `${target.nameEN} invoked neutrality due to good relations with both sides and declined the call to war (${inviter.nameEN}: ${relToInviter}, opponent: ${relToEnemy}).`,
    };
  }

  const willing = isAlly || (relToInviter >= 25 && relToEnemy <= -15) || relToEnemy <= -45;
  if (!willing) {
    return {
      ok: true,
      joined: false,
      msgTR: `${target.nameTR} savaşa katılmayı reddetti (İlişki: ${relToInviter}, düşmanla ilişki: ${relToEnemy}).`,
      msgEN: `${target.nameEN} declined to join the war (Relation: ${relToInviter}, vs enemy: ${relToEnemy}).`,
    };
  }

  if (onAtk) war.attackers.push(targetCountryId);
  else war.defenders.push(targetCountryId);

  for (const eId of enemyIds) {
    if (target.relations[eId]) target.relations[eId].atWar = true;
    if (state.countries[eId]?.relations[targetCountryId]) {
      state.countries[eId].relations[targetCountryId].atWar = true;
    }
  }
  const msgTR = `${target.nameTR} isteğe bağlı olarak "${war.name}" savaşına katıldı!`;
  const msgEN = `${target.nameEN} joined "${war.name}"!`;
  state.news.unshift({
    id: `n_joinwar_${state.day}_${targetCountryId}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'war',
    isHeadline: true,
    title: `Savaşa Yeni Katılım: ${target.nameTR}`,
    body: msgTR,
    countryId: targetCountryId,
  });
  return { ok: true, joined: true, msgTR, msgEN };
}

// =========================================================================
// 6. GLOBAL WAR OPTIONAL JOIN (ALLIES, HOSTILE RIVALS & STATELESS ORGS)
// =========================================================================
export function checkWarJoinEligibility(
  state: GameState,
  warId: string,
  partyId: string,
  side: 'attackers' | 'defenders'
): { eligible: boolean; reasonTR: string; reasonEN: string } {
  const war = state.wars[warId];
  const party = state.countries[partyId];
  if (!war || !party) {
    return { eligible: false, reasonTR: 'Savaş veya taraf bulunamadı.', reasonEN: 'War or party not found.' };
  }
  if (war.attackers.includes(partyId) || war.defenders.includes(partyId)) {
    return { eligible: false, reasonTR: 'Zaten bu savaşta tarafsınız.', reasonEN: 'Already in this war.' };
  }
  if (party.isStatelessOrg || state.statelessOrg?.active && state.statelessOrg.orgId === partyId) {
    return {
      eligible: true,
      reasonTR: 'Örgüt / Tarikat olarak vekil müdahale hakkı açık.',
      reasonEN: 'Eligible for proxy intervention as a stateless org/sect.',
    };
  }
  const sideIds = side === 'attackers' ? war.attackers : war.defenders;
  const oppIds = side === 'attackers' ? war.defenders : war.attackers;

  const isAllyOfSide = sideIds.some(
    (id) => (party.relations?.[id]?.allianceUntilDay || 0) > state.day || (state.countries[id]?.relations?.[partyId]?.allianceUntilDay || 0) > state.day
  );
  if (isAllyOfSide) {
    return {
      eligible: true,
      reasonTR: 'Bu taraftaki bir ülke ile aktif müttefiksiniz.',
      reasonEN: 'Active alliance with a belligerent on this side.',
    };
  }
  const worstRel = oppIds.reduce((min, id) => Math.min(min, party.relations?.[id]?.score ?? 0), 100);
  if (worstRel <= -25) {
    return {
      eligible: true,
      reasonTR: `Karşı tarafla ilişkiniz kötü (${worstRel}).`,
      reasonEN: `Hostile relations with opposing side (${worstRel}).`,
    };
  }
  return {
    eligible: false,
    reasonTR: 'Müttefiklik veya karşı tarafla kötü ilişki (-25 ve altı) gerekli.',
    reasonEN: 'Requires an active alliance or hostile relation (-25 or lower) vs enemy.',
  };
}

export function joinExistingWarAsParty(
  state: GameState,
  warId: string,
  partyId: string,
  side: 'attackers' | 'defenders'
): { ok: boolean; msgTR: string; msgEN: string } {
  const war = state.wars[warId];
  const party = state.countries[partyId];
  if (!war || !party) return { ok: false, msgTR: 'Savaş bulunamadı.', msgEN: 'War not found.' };
  const elig = checkWarJoinEligibility(state, warId, partyId, side);
  if (!elig.eligible) {
    return { ok: false, msgTR: elig.reasonTR, msgEN: elig.reasonEN };
  }
  const sideArr = side === 'attackers' ? war.attackers : war.defenders;
  const oppArr = side === 'attackers' ? war.defenders : war.attackers;
  sideArr.push(partyId);
  for (const oppId of oppArr) {
    const opp = state.countries[oppId];
    if (party.relations) {
      if (!party.relations[oppId]) {
        party.relations[oppId] = {
          score: -80, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0,
          militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day,
        };
      } else {
        party.relations[oppId].atWar = true;
        party.relations[oppId].score = Math.max(-100, party.relations[oppId].score - 25);
      }
    }
    if (opp?.relations) {
      if (!opp.relations[partyId]) {
        opp.relations[partyId] = {
          score: -80, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0,
          militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day,
        };
      } else {
        opp.relations[partyId].atWar = true;
        opp.relations[partyId].score = Math.max(-100, opp.relations[partyId].score - 25);
      }
    }
  }
  const sideTR = side === 'attackers' ? 'saldıran' : 'savunan';
  const sideEN = side === 'attackers' ? 'attacker' : 'defender';
  const msgTR = `${party.nameTR}, "${war.name}" savaşına ${sideTR} tarafta katıldı!`;
  const msgEN = `${party.nameEN} joined "${war.name}" on the ${sideEN} side!`;
  state.news.unshift({
    id: `n_optjoin_${state.day}_${partyId}_${warId}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'war',
    isHeadline: true,
    title: `Savaşa Katılım: ${party.nameTR}`,
    body: msgTR,
    countryId: partyId,
  });
  return { ok: true, msgTR, msgEN };
}

// =========================================================================
// 7. RARE RANDOM DROUGHTS (ONLY SOURCE OF 'water_drought' WAR REASON)
// =========================================================================
export function processRandomDroughtMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  // Rare ~2% monthly chance globally
  if (Math.random() > 0.022) return news;
  const candidates = Object.values(state.countries).filter(
    (c) => !c.isStatelessOrg && !c.isExileMode && ((c as unknown as { activeDroughtUntilDay?: number }).activeDroughtUntilDay || 0) <= state.day
  );
  if (candidates.length === 0) return news;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  (chosen as unknown as { activeDroughtUntilDay?: number }).activeDroughtUntilDay = state.day + 180;
  chosen.stability = Math.max(10, chosen.stability - 4);
  chosen.unrest = Math.min(100, (chosen.unrest ?? 15) + 5);
  news.push({
    id: `n_drought_${state.day}_${chosen.id}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'crisis',
    isHeadline: chosen.id === state.playerCountryId,
    title: `Kuraklık Krizi: ${chosen.nameTR}`,
    body: `${chosen.nameTR} havzalarında ciddi kuraklık başladı. 6 ay boyunca "Su Krizi & Kuraklık Çatışması" savaş gerekçesi açıldı.`,
    countryId: chosen.id,
  });
  return news;
}

// =========================================================================
// 8. STATE & AI SPONSORED PROXY ORGS / SECTS + MISSIONS
// =========================================================================
export type StateProxyMissionKind = 'sabotage' | 'unrest' | 'intel_leak' | 'border_raid';

export const STATE_PROXY_MISSIONS: Array<{
  id: StateProxyMissionKind;
  titleTR: string;
  titleEN: string;
  costUsd: number;
  descTR: string;
  descEN: string;
}> = [
  { id: 'sabotage', titleTR: 'Altyapı & İkmal Sabotajı', titleEN: 'Infra Sabotage', costUsd: 1800, descTR: 'Hedef ülkede istikrar -6, lojistik hasarı.', descEN: 'Stability -6 and logistics damage on target.' },
  { id: 'unrest', titleTR: 'İç Huzursuzluk & Propaganda', titleEN: 'Unrest & Propaganda', costUsd: 1400, descTR: 'Hedef ülkede huzursuzluk +9, meşruiyet -4.', descEN: 'Unrest +9, legitimacy -4 on target.' },
  { id: 'intel_leak', titleTR: 'Gizli İstihbarat Sızdırma', titleEN: 'Intel Exfiltration', costUsd: 1600, descTR: 'Sponsor ülke için istihbarat avantajı ve +4 ilişki bozulması.', descEN: 'Covert intel edge and target disruption.' },
  { id: 'border_raid', titleTR: 'Sınır Hattı Baskını', titleEN: 'Border Raid', costUsd: 2200, descTR: 'Hedef ülkede -8 istikrar, +6 huzursuzluk, sınır gerilimi.', descEN: 'Stability -8, unrest +6, border tension.' },
];

export const STATE_CREATE_ORG_COST_USD = 3200;

export function stateCreateSponsoredOrg(
  state: GameState,
  sponsorId: string,
  targetCountryId: string,
  customName?: string,
  focus: 'religious_sect' | 'separatist' | 'paramilitary' = 'paramilitary'
): { ok: boolean; groupId?: string; msgTR: string; msgEN: string } {
  const sponsor = state.countries[sponsorId];
  const target = state.countries[targetCountryId];
  if (!sponsor || !target || sponsorId === targetCountryId) {
    return { ok: false, msgTR: 'Geçerli sponsor ve hedef ülke seçin.', msgEN: 'Select valid sponsor and target countries.' };
  }
  if (sponsor.economy.secretTreasury < STATE_CREATE_ORG_COST_USD && sponsor.economy.treasury < STATE_CREATE_ORG_COST_USD) {
    return { ok: false, msgTR: 'Örgüt kurmak için yeterli bütçe yok.', msgEN: 'Insufficient budget to establish proxy org.' };
  }
  if (sponsor.economy.secretTreasury >= STATE_CREATE_ORG_COST_USD) sponsor.economy.secretTreasury -= STATE_CREATE_ORG_COST_USD;
  else sponsor.economy.treasury -= STATE_CREATE_ORG_COST_USD;

  if (!state.armedGroups) state.armedGroups = {};
  const targetProv = Object.values(state.provinces).find((p) => p.owner === targetCountryId);
  const groupId = `PROXY_${sponsorId}_${targetCountryId}_${state.day}_${Math.floor(Math.random() * 999)}`;
  const defaultName =
    focus === 'religious_sect'
      ? `${target.nameTR} Gizli İhyâ Cemaati`
      : focus === 'separatist'
      ? `${target.nameTR} Özgürlük Cephesi`
      : `${target.nameTR} Gölge Tugayı`;
  const grpName = (customName || '').trim() || defaultName;
  state.armedGroups[groupId] = {
    id: groupId,
    name: grpName,
    shortName: grpName.slice(0, 18),
    ideology: focus === 'religious_sect' ? 'fundamentalist' : focus === 'separatist' ? 'separatist' : 'insurgent',
    activityLevel: 'low',
    status: 'active',
    fighters: 1800,
    weaponLevel: 3,
    treasury: 3200,
    morale: 72,
    leader: {
      name: `${sponsor.id}-${Math.floor(100 + Math.random() * 899)}`,
      charisma: 65,
      stealth: 72,
    },
    homeCountryId: targetCountryId,
    hostileStateIds: [targetCountryId],
    sponsorStateIds: [sponsorId],
    provinceInfluence: targetProv ? { [targetProv.id]: 18 } : {},
    lastActionDay: state.day,
    terrorListedByCouncil: false,
    color: '#a855f7',
  } as unknown as NonNullable<GameState['armedGroups']>[string];

  return {
    ok: true,
    groupId,
    msgTR: `${target.nameTR} içinde "${grpName}" adlı vekil yapı gizlice kuruldu.`,
    msgEN: `Covert proxy group "${grpName}" established inside ${target.nameEN}.`,
  };
}

export function stateFundAndTaskOrg(
  state: GameState,
  sponsorId: string,
  groupId: string,
  missionKind: StateProxyMissionKind
): { ok: boolean; msgTR: string; msgEN: string } {
  const sponsor = state.countries[sponsorId];
  const grp = state.armedGroups?.[groupId];
  const spec = STATE_PROXY_MISSIONS.find((m) => m.id === missionKind);
  if (!sponsor || !grp || !spec) {
    return { ok: false, msgTR: 'Ülke, örgüt veya görev bulunamadı.', msgEN: 'Country, org, or mission not found.' };
  }
  if (sponsor.economy.secretTreasury < spec.costUsd && sponsor.economy.treasury < spec.costUsd) {
    return { ok: false, msgTR: 'Görev finansmanı için yetersiz bütçe.', msgEN: 'Insufficient funds for mission.' };
  }
  if (sponsor.economy.secretTreasury >= spec.costUsd) sponsor.economy.secretTreasury -= spec.costUsd;
  else sponsor.economy.treasury -= spec.costUsd;

  if (!grp.sponsorStateIds.includes(sponsorId)) grp.sponsorStateIds.push(sponsorId);
  grp.treasury += spec.costUsd;
  grp.fighters = Math.min(120000, grp.fighters + 450);
  const targetId = grp.hostileStateIds?.[0];
  const target = targetId ? state.countries[targetId] : undefined;
  if (target) {
    if (missionKind === 'sabotage') {
      target.stability = Math.max(5, target.stability - 6);
      target.economy.logisticsScore = Math.max(10, (target.economy.logisticsScore ?? 60) - 8);
    } else if (missionKind === 'unrest') {
      target.unrest = Math.min(100, (target.unrest ?? 15) + 9);
      target.legitimacy = Math.max(5, target.legitimacy - 4);
    } else if (missionKind === 'intel_leak') {
      if (target.relations?.[sponsorId]) target.relations[sponsorId].score = Math.max(-100, target.relations[sponsorId].score - 4);
    } else if (missionKind === 'border_raid') {
      target.stability = Math.max(5, target.stability - 8);
      target.unrest = Math.min(100, (target.unrest ?? 15) + 6);
    }
  }
  return {
    ok: true,
    msgTR: `${grp.shortName} yapısına "${spec.titleTR}" görevi verildi ve finansman sağlandı.`,
    msgEN: `Assigned "${spec.titleEN}" mission and funding to ${grp.shortName}.`,
  };
}

export function processAiStateOrgsAndWarJoinsMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const allCountries = Object.values(state.countries).filter((c) => !c.isStatelessOrg && !c.isExileMode && !c.isPlayer);

  // 1. AI countries occasionally found/fund proxy orgs against bitter rivals (capped cleanly)
  const existingProxyCount = Object.keys(state.armedGroups || {}).filter((id) => id.startsWith('PROXY_')).length;
  if (Math.random() < 0.14 && allCountries.length > 2) {
    const sponsor = allCountries[Math.floor(Math.random() * allCountries.length)];
    if (sponsor.economy.treasury > 15000 && sponsor.globalRank <= 60) {
      const rivalId = Object.entries(sponsor.relations || {}).find(
        ([id, r]) => id !== sponsor.id && !state.countries[id]?.isStatelessOrg && r.score <= -35
      )?.[0];
      if (rivalId) {
        const existingForPair = Object.values(state.armedGroups || {}).find(
          (g) => g.sponsorStateIds?.includes(sponsor.id) && g.hostileStateIds?.includes(rivalId) && g.status !== 'dissolved'
        );
        if (existingForPair) {
          const mission = STATE_PROXY_MISSIONS[Math.floor(Math.random() * STATE_PROXY_MISSIONS.length)];
          stateFundAndTaskOrg(state, sponsor.id, existingForPair.id, mission.id);
        } else if (existingProxyCount < 24) {
          const res = stateCreateSponsoredOrg(state, sponsor.id, rivalId, undefined, Math.random() < 0.4 ? 'religious_sect' : 'paramilitary');
          if (res.ok) {
            news.push({
              id: `n_aiproxy_${state.day}_${sponsor.id}_${rivalId}`,
              day: state.day,
              dateStr: formatGameDate(state),
              category: 'intrigue',
              title: `Gizli Vekil Yapılanma İddiası`,
              body: `${state.countries[rivalId]?.nameTR || rivalId} sınırlarında yabancı destekli yeni bir örgüt/tarikat hücresi tespit edildi.`,
              countryId: rivalId,
            });
          }
        }
      }
    }
  }

  // 2. AI countries with active alliances or severe hostility optionally join ongoing world wars
  const activeWars = Object.values(state.wars || {});
  if (activeWars.length > 0 && Math.random() < 0.25) {
    const war = activeWars[Math.floor(Math.random() * activeWars.length)];
    for (const c of allCountries) {
      if (war.attackers.includes(c.id) || war.defenders.includes(c.id)) continue;
      if (war.attackers.length + war.defenders.length >= 10) break;
      const allyAtk = war.attackers.some((id) => (c.relations?.[id]?.allianceUntilDay || 0) > state.day);
      const allyDef = war.defenders.some((id) => (c.relations?.[id]?.allianceUntilDay || 0) > state.day);
      const goodAtk = war.attackers.some((id) => (c.relations?.[id]?.score ?? 0) >= 15);
      const goodDef = war.defenders.some((id) => (c.relations?.[id]?.score ?? 0) >= 15);
      // AI neutrality: if allied or friendly with both warring sides, stay neutral!
      if ((allyAtk && allyDef) || (goodAtk && goodDef)) continue;
      const hateDef = war.defenders.some((id) => (c.relations?.[id]?.score ?? 0) <= -65);
      const hateAtk = war.attackers.some((id) => (c.relations?.[id]?.score ?? 0) <= -65);
      const side: 'attackers' | 'defenders' | null =
        allyDef ? 'defenders' : allyAtk ? 'attackers' : hateDef ? 'attackers' : hateAtk ? 'defenders' : null;
      if (side && Math.random() < 0.16) {
        const res = joinExistingWarAsParty(state, war.id, c.id, side);
        if (res.ok) {
          news.push({
            id: `n_aijoin_${state.day}_${c.id}_${war.id}`,
            day: state.day,
            dateStr: formatGameDate(state),
            category: 'war',
            title: `Savaşa Katılım: ${c.nameTR}`,
            body: res.msgTR,
            countryId: c.id,
          });
          break;
        }
      }
    }
  }

  return news;
}

