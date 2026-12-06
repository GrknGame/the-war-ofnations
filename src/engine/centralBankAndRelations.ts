import { GameState } from '../types/game';
import { computeMonthlyBudget } from './economy';
import { getCouncilMemberRole } from './worldSystems';

export interface CurrencyUnionInfo {
  isShared: boolean;
  institutionNameTR: string;
  noticeTR: string;
  canPrintOwnCurrency: boolean;
}

const EUROZONE_ISO3 = new Set([
  'DEU', 'FRA', 'ITA', 'ESP', 'NLD', 'BEL', 'AUT', 'PRT', 'GRC', 'FIN',
  'IRL', 'SVK', 'SVN', 'EST', 'LVA', 'LTU', 'CYP', 'MLT', 'HRV', 'LUX',
]);

const CFA_WEST_ISO3 = new Set(['SEN', 'CIV', 'MLI', 'BFA', 'NER', 'TGO', 'BEN', 'GNB']);
const CFA_CENTRAL_ISO3 = new Set(['CMR', 'GAB', 'COG', 'TCD', 'CAF', 'GNQ']);
const DOLLARIZED_ISO3 = new Set(['ECU', 'SLV', 'PAN', 'TLS', 'MHL', 'FSM', 'PLW', 'ZWE']);

export function getCurrencyUnionInfo(countryId: string, currencyCode: string): CurrencyUnionInfo {
  if (EUROZONE_ISO3.has(countryId) || (currencyCode === 'EUR' && countryId !== 'EUR')) {
    return {
      isShared: true,
      institutionNameTR: 'Avrupa Merkez Bankası (AMB / ECB)',
      noticeTR: 'Ortak Merkez Bankası: Euro Bölgesi para politikası Frankfurt’taki AMB tarafından belirlenir; tek taraflı karşılıksız emisyon kısıtlıdır.',
      canPrintOwnCurrency: false,
    };
  }
  if (CFA_WEST_ISO3.has(countryId) || currencyCode === 'XOF') {
    return {
      isShared: true,
      institutionNameTR: 'Batı Afrika Devletleri Merkez Bankası (BCEAO)',
      noticeTR: 'Ortak Merkez Bankası: CFA Frankı (XOF) para birliği kapsamında ortak döviz ve rezerv çıpası uygulanmaktadır.',
      canPrintOwnCurrency: false,
    };
  }
  if (CFA_CENTRAL_ISO3.has(countryId) || currencyCode === 'XAF') {
    return {
      isShared: true,
      institutionNameTR: 'Orta Afrika Devletleri Bankası (BEAC)',
      noticeTR: 'Ortak Merkez Bankası: Orta Afrika CFA Frankı (XAF) ortak para kurulu kurallarına tabidir.',
      canPrintOwnCurrency: false,
    };
  }
  if (DOLLARIZED_ISO3.has(countryId) || (currencyCode === 'USD' && countryId !== 'USA')) {
    return {
      isShared: true,
      institutionNameTR: 'Dolarizasyon / FED Endeksli Para Rejimi',
      noticeTR: 'Ortak Para Rejimi: Ülke ABD Doları kullandığı için bağımsız ulusal banknot basımı yerine dış rezerv ve borçlanma disiplinine bağlıdır.',
      canPrintOwnCurrency: false,
    };
  }
  return {
    isShared: false,
    institutionNameTR: 'Ulusal Merkez Bankası',
    noticeTR: 'Bağımsız ulusal para politikası ve rezerv yönetimi aktif.',
    canPrintOwnCurrency: true,
  };
}

export interface CreditRatingSummary {
  grade: 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC' | 'D';
  score: number;
  outlookTR: 'Pozitif' | 'Durağan' | 'Negatif';
  debtToAnnualIncomePct: number;
  borrowingLimit: number;
  remainingBorrowRoom: number;
  goldReserveUnits: number;
  goldReserveUsd: number;
  fxReservesUsd: number;
  totalReserveCoverageMonths: number;
}

export function computeCreditRatingSummary(state: GameState, countryId: string): CreditRatingSummary {
  const c = state.countries[countryId];
  if (!c) {
    return {
      grade: 'B',
      score: 50,
      outlookTR: 'Durağan',
      debtToAnnualIncomePct: 0,
      borrowingLimit: 0,
      remainingBorrowRoom: 0,
      goldReserveUnits: 0,
      goldReserveUsd: 0,
      fxReservesUsd: 0,
      totalReserveCoverageMonths: 0,
    };
  }

  const budget = computeMonthlyBudget(state, c);
  const annualIncome = Math.max(12000, budget.income * 12);
  const debtRatioPct = Math.round((c.economy.debt / annualIncome) * 100);
  const activeWars = Object.values(state.wars).filter(
    (w) => w.attackers.includes(c.id) || w.defenders.includes(c.id)
  ).length;

  let score = 78;
  score -= Math.min(34, Math.max(0, (debtRatioPct - 45) * 0.28));
  score -= Math.min(28, Math.max(0, (c.economy.inflation - 6) * 0.65));
  score += Math.min(12, Math.max(-18, (c.stability - 55) * 0.35));
  score += Math.min(8, Math.max(-14, (c.legitimacy - 50) * 0.25));
  score -= activeWars * 6;
  if (c.economy.treasury < 0) score -= 12;
  if (c.globalRank <= 15) score += 6;

  score = Math.max(5, Math.min(99, Math.round(score)));

  let grade: CreditRatingSummary['grade'] = 'BBB';
  if (c.economy.centralBank?.inDefault) {
    grade = 'D';
    score = Math.min(score, 15);
  } else if (score >= 90) grade = 'AAA';
  else if (score >= 82) grade = 'AA';
  else if (score >= 73) grade = 'A';
  else if (score >= 62) grade = 'BBB';
  else if (score >= 50) grade = 'BB';
  else if (score >= 38) grade = 'B';
  else if (score >= 22) grade = 'CCC';
  else grade = 'D';

  const outlookTR: CreditRatingSummary['outlookTR'] =
    c.economy.centralBank?.inDefault
      ? 'Negatif'
      : budget.net > 0 && c.economy.inflation < 15 && activeWars === 0
      ? 'Pozitif'
      : c.economy.treasury < 0 || c.economy.inflation > 35 || activeWars > 0
      ? 'Negatif'
      : 'Durağan';

  const borrowingLimit = c.economy.centralBank?.inDefault
    ? 0
    : Math.round(annualIncome * (score >= 73 ? 2.2 : score >= 50 ? 1.5 : 0.9));
  const remainingBorrowRoom = Math.max(0, borrowingLimit - Math.round(c.economy.debt));
  const goldReserveUnits = Math.round(c.economy.resources.gold || 0);
  const goldSpotUsd = state.globalGoldPriceUsd || 980;
  const goldReserveUsd = Math.round(goldReserveUnits * goldSpotUsd);
  const fxReservesUsd = Math.round(c.economy.tradeProfile?.fxReservesUsd || 0);
  const monthlyExpenseUsd = Math.max(800, budget.expense);
  const totalReserveCoverageMonths = Number(
    ((goldReserveUsd + fxReservesUsd) / monthlyExpenseUsd).toFixed(1)
  );

  return {
    grade,
    score,
    outlookTR,
    debtToAnnualIncomePct: debtRatioPct,
    borrowingLimit,
    remainingBorrowRoom,
    goldReserveUnits,
    goldReserveUsd,
    fxReservesUsd,
    totalReserveCoverageMonths,
  };
}

export interface RelationEntry {
  countryId: string;
  countryNameTR: string;
  detailTR: string;
  score?: number;
}

export interface CountryRelationsMapArc {
  fromCountryId: string;
  toCountryId: string;
  kind: 'alliance' | 'vassal' | 'war' | 'trade' | 'agreement';
  labelTR: string;
}

export interface CountryRelationsSummary {
  countryId: string;
  alliances: RelationEntry[];
  vassalLinks: RelationEntry[];
  wars: RelationEntry[];
  topTradePartners: RelationEntry[];
  agreementsAndEmbargoes: RelationEntry[];
  intlMemberships: Array<{ labelTR: string; badgeTR: string }>;
  militaryTies: RelationEntry[];
  mapArcs: CountryRelationsMapArc[];
}

export function computeCountryRelationsSummary(
  state: GameState,
  countryId: string
): CountryRelationsSummary {
  const c = state.countries[countryId];
  const empty: CountryRelationsSummary = {
    countryId,
    alliances: [],
    vassalLinks: [],
    wars: [],
    topTradePartners: [],
    agreementsAndEmbargoes: [],
    intlMemberships: [],
    militaryTies: [],
    mapArcs: [],
  };
  if (!c) return empty;

  const alliances: RelationEntry[] = [];
  const vassalLinks: RelationEntry[] = [];
  const wars: RelationEntry[] = [];
  const agreementsAndEmbargoes: RelationEntry[] = [];
  const militaryTies: RelationEntry[] = [];
  const mapArcs: CountryRelationsMapArc[] = [];
  const seenArcs = new Set<string>();

  const pushArc = (toCountryId: string, kind: CountryRelationsMapArc['kind'], labelTR: string) => {
    if (!toCountryId || toCountryId === countryId || !state.countries[toCountryId]) return;
    const key = `${kind}:${toCountryId}`;
    if (seenArcs.has(key)) return;
    seenArcs.add(key);
    mapArcs.push({ fromCountryId: countryId, toCountryId, kind, labelTR });
  };

  // Vassal / Overlord links
  if (c.vassalOf && state.countries[c.vassalOf]) {
    const ov = state.countries[c.vassalOf];
    vassalLinks.push({
      countryId: ov.id,
      countryNameTR: ov.nameTR,
      detailTR: 'Metbu (Üst Devlet)',
    });
    pushArc(ov.id, 'vassal', `Metbu: ${ov.nameTR}`);
  }
  for (const other of Object.values(state.countries)) {
    if (other.id === countryId || other.isExileMode) continue;
    if (other.vassalOf === countryId) {
      vassalLinks.push({
        countryId: other.id,
        countryNameTR: other.nameTR,
        detailTR: 'Vasal (Bağlı Devlet)',
      });
      pushArc(other.id, 'vassal', `Vasal: ${other.nameTR}`);
    }
  }

  // Bilateral relations (alliances, embargoes, military access)
  for (const [otherId, rel] of Object.entries(c.relations || {})) {
    const other = state.countries[otherId];
    if (!other || other.isExileMode) continue;
    if ((rel.allianceUntilDay || 0) > state.day) {
      alliances.push({
        countryId: otherId,
        countryNameTR: other.nameTR,
        detailTR: `İttifak (${Math.max(1, Math.ceil((rel.allianceUntilDay - state.day) / 30))} ay)`,
        score: rel.score,
      });
      pushArc(otherId, 'alliance', `İttifak: ${other.nameTR}`);
    }
    if ((rel.nonAggressionUntilDay || 0) > state.day) {
      agreementsAndEmbargoes.push({
        countryId: otherId,
        countryNameTR: other.nameTR,
        detailTR: 'Saldırmazlık Paktı',
        score: rel.score,
      });
      pushArc(otherId, 'agreement', `Saldırmazlık: ${other.nameTR}`);
    }
    if (rel.embargo) {
      agreementsAndEmbargoes.push({
        countryId: otherId,
        countryNameTR: other.nameTR,
        detailTR: 'Ticari Ambargo',
        score: rel.score,
      });
    }
    if (rel.militaryAccess) {
      militaryTies.push({
        countryId: otherId,
        countryNameTR: other.nameTR,
        detailTR: 'Askeri Geçiş İzni',
        score: rel.score,
      });
      pushArc(otherId, 'agreement', `Askeri Geçiş: ${other.nameTR}`);
    }
  }

  // Active Wars
  const warOppSeen = new Set<string>();
  for (const w of Object.values(state.wars || {})) {
    const isAtk = w.attackers.includes(countryId);
    const isDef = w.defenders.includes(countryId);
    if (!isAtk && !isDef) continue;
    const opps = isAtk ? w.defenders : w.attackers;
    for (const oppId of opps) {
      const opp = state.countries[oppId];
      if (!opp || warOppSeen.has(oppId)) continue;
      warOppSeen.add(oppId);
      const sideScore = isAtk ? w.warScore : -w.warScore;
      wars.push({
        countryId: oppId,
        countryNameTR: opp.nameTR,
        detailTR: `${w.name} (${sideScore >= 0 ? `+${sideScore}` : sideScore})`,
      });
      pushArc(oppId, 'war', `Savaş: ${opp.nameTR}`);
    }
  }

  // Trade partners & Bilateral agreements
  const tradeVolByPartner: Record<string, number> = {};
  for (const ag of state.agreements || []) {
    if (ag.status !== 'active') continue;
    if (ag.fromCountryId !== countryId && ag.toCountryId !== countryId) continue;
    const otherId = ag.fromCountryId === countryId ? ag.toCountryId : ag.fromCountryId;
    const other = state.countries[otherId];
    if (!other) continue;

    if (
      ag.type === 'trade_import' ||
      ag.type === 'trade_export' ||
      ag.type === 'barter' ||
      ag.type === 'free_trade' ||
      ag.type === 'energy'
    ) {
      const vol = (ag.amountPerMonth || 25) * (ag.pricePerUnitUsd || 55);
      tradeVolByPartner[otherId] = (tradeVolByPartner[otherId] || 0) + vol;
      pushArc(otherId, 'trade', `Ticaret: ${other.nameTR}`);
    }
    if (ag.type === 'military_base' || ag.type === 'transit_rights') {
      militaryTies.push({
        countryId: otherId,
        countryNameTR: other.nameTR,
        detailTR: ag.type === 'military_base' ? 'Askeri Üs Anlaşması' : 'Stratejik Transit Geçişi',
      });
      pushArc(otherId, 'agreement', `Üs/Transit: ${other.nameTR}`);
    } else {
      agreementsAndEmbargoes.push({
        countryId: otherId,
        countryNameTR: other.nameTR,
        detailTR: ag.detailsTR || ag.type,
      });
      pushArc(otherId, 'agreement', `Anlaşma: ${other.nameTR}`);
    }
  }

  for (const ct of state.contracts || []) {
    if (ct.status === 'breached' || ct.status === 'sanctioned' || (ct.status as string) === 'suspended') continue;
    if (ct.expiresDay <= state.day) continue;
    if (ct.fromCountryId !== countryId && ct.toCountryId !== countryId) continue;
    const otherId = ct.fromCountryId === countryId ? ct.toCountryId : ct.fromCountryId;
    const other = state.countries[otherId];
    if (!other) continue;
    const vol = (ct.amountPerMonth || 15) * (ct.pricePerUnitUsd || 50);
    tradeVolByPartner[otherId] = (tradeVolByPartner[otherId] || 0) + vol;
    pushArc(otherId, 'trade', `Ticaret Sözleşmesi: ${other.nameTR}`);
  }

  // Check if any arms offers / weapons contracts tie them
  for (const offer of state.incomingArmsOffers || []) {
    if (offer.sellerCountryId !== countryId && offer.buyerCountryId !== countryId) continue;
    const otherId = offer.sellerCountryId === countryId ? offer.buyerCountryId : offer.sellerCountryId;
    const other = state.countries[otherId];
    if (!other) continue;
    militaryTies.push({
      countryId: otherId,
      countryNameTR: other.nameTR,
      detailTR: `Silah Teklifi: ${offer.quantity}x ${offer.weaponName}`,
    });
  }

  const topTradePartners: RelationEntry[] = Object.entries(tradeVolByPartner)
    .sort((a, b) => b[1] - a[1])
    .map(([otherId, vol]) => ({
      countryId: otherId,
      countryNameTR: state.countries[otherId]?.nameTR || otherId,
      detailTR: `~$${Math.round(vol).toLocaleString('tr-TR')}/ay`,
    }));

  // International memberships (World Council + Coalitions)
  const intlMemberships: Array<{ labelTR: string; badgeTR: string }> = [];
  const wcRole = getCouncilMemberRole(state, countryId);
  intlMemberships.push({
    labelTR: 'Dünya Konseyi',
    badgeTR:
      wcRole === 'permanent'
        ? 'Daimi Veto Üyesi'
        : wcRole === 'term'
        ? 'Seçilmiş Dönem Üyesi'
        : 'Gözlemci',
  });
  for (const col of Object.values(state.coalitions || {})) {
    if (col.memberIds.includes(countryId)) {
      intlMemberships.push({
        labelTR: col.name,
        badgeTR: col.leaderCountryId === countryId ? 'Koalisyon Lideri' : 'Üye',
      });
    }
  }

  return {
    countryId,
    alliances: alliances.sort((a, b) => (b.score || 0) - (a.score || 0)),
    vassalLinks,
    wars,
    topTradePartners,
    agreementsAndEmbargoes,
    intlMemberships,
    militaryTies,
    mapArcs,
  };
}
