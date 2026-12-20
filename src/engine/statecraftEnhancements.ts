import { Country, GameState, NewsItem } from '../types/game';
import { formatGameDate } from './dynasty';
import { formatCurrencyAmount } from './currency';
import { generateRandomDNA } from '../visuals/portrait';
import { generateRandomPartyLeaderName } from '../data/politicalParties';

export interface AntiCorruptionMeasure {
  id: string;
  labelTR: string;
  labelEN: string;
  descTR: string;
  descEN: string;
  setupCost: number;
  monthlyUpkeep: number;
  corruptionDropPerMonth: number;
}

export const ANTI_CORRUPTION_MEASURES: AntiCorruptionMeasure[] = [
  {
    id: 'audit_office',
    labelTR: 'Bağımsız Sayıştay & Denetim',
    labelEN: 'Independent Audit Office',
    descTR: 'Kamu harcamalarını aylık denetler, kaçakları tespit eder.',
    descEN: 'Audits monthly public spending and exposes leakages.',
    setupCost: 900,
    monthlyUpkeep: 70,
    corruptionDropPerMonth: 0.7,
  },
  {
    id: 'digital_tenders',
    labelTR: 'Açık E-İhale Sistemi',
    labelEN: 'Open E-Procurement System',
    descTR: 'Şeffaf ihalelerle kamu alımlarında rüşveti sert düşürür.',
    descEN: 'Transparent digital tenders sharply reduce kickbacks.',
    setupCost: 1100,
    monthlyUpkeep: 55,
    corruptionDropPerMonth: 0.8,
  },
  {
    id: 'whistleblower_law',
    labelTR: 'İhbarcı Koruma Yasası',
    labelEN: 'Whistleblower Protection Law',
    descTR: 'Yolsuzluğu bildiren memur ve gazetecileri yasal korumaya alır.',
    descEN: 'Legally protects civil servants and reporters exposing graft.',
    setupCost: 650,
    monthlyUpkeep: 35,
    corruptionDropPerMonth: 0.45,
  },
  {
    id: 'judicial_taskforce',
    labelTR: 'Mali Suçlar Savcılık Birimi',
    labelEN: 'Financial Crimes Task Force',
    descTR: 'Üst düzey rüşvet ve kara para ağlarına operasyon düzenler.',
    descEN: 'Prosecutes high-level bribery and laundering networks.',
    setupCost: 1600,
    monthlyUpkeep: 110,
    corruptionDropPerMonth: 1.05,
  },
  {
    id: 'asset_freeze',
    labelTR: 'Mal Varlığı Dondurma Masası',
    labelEN: 'Asset Freeze Directorate',
    descTR: 'Haksız kazançlara el koyup hazineye geri aktarır.',
    descEN: 'Seizes illicit assets and returns funds to the treasury.',
    setupCost: 1400,
    monthlyUpkeep: 95,
    corruptionDropPerMonth: 0.85,
  },
];

export function ensureCorruptionDefaults(c: Country): number {
  if (typeof c.economy.corruptionIndex !== 'number' || !Number.isFinite(c.economy.corruptionIndex)) {
    const govBase =
      c.government === 'republic'
        ? 36
        : c.government === 'monarchy'
        ? 30
        : c.government === 'military_dict'
        ? 54
        : 48;
    const stabAdj = Math.round(((60 - (c.stability || 55)) * 0.35));
    c.economy.corruptionIndex = Math.max(8, Math.min(82, govBase + stabAdj));
  }
  if (!Array.isArray(c.economy.antiCorruptionUnits)) {
    c.economy.antiCorruptionUnits = [];
  }
  if (typeof c.economy.antiCorruptionBudget !== 'number') {
    c.economy.antiCorruptionBudget = 0;
  }
  return c.economy.corruptionIndex;
}

export function toggleAntiCorruptionMeasure(
  state: GameState,
  countryId: string,
  measureId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const m = ANTI_CORRUPTION_MEASURES.find((x) => x.id === measureId);
  if (!c || !m) return { ok: false, msg: 'Birim bulunamadı.' };
  ensureCorruptionDefaults(c);
  const active = new Set(c.economy.antiCorruptionUnits || []);
  if (active.has(measureId)) {
    active.delete(measureId);
    c.economy.antiCorruptionUnits = [...active];
    return { ok: true, msg: `${m.labelTR} askıya alındı.` };
  }
  if (c.economy.treasury < m.setupCost) {
    return {
      ok: false,
      msg: `Yetersiz hazine (${formatCurrencyAmount(m.setupCost, c)} gerekli).`,
    };
  }
  c.economy.treasury = Math.max(0, c.economy.treasury - m.setupCost);
  active.add(measureId);
  c.economy.antiCorruptionUnits = [...active];
  c.economy.corruptionIndex = Math.max(4, (c.economy.corruptionIndex ?? 35) - 2.5);
  return {
    ok: true,
    msg: `${m.labelTR} kuruldu! (Yolsuzluk -2.5 puan)`,
  };
}

export function runAntiCorruptionCrackdown(
  state: GameState,
  countryId: string,
  costBaseUsd = 1500
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  ensureCorruptionDefaults(c);
  if (c.economy.treasury < costBaseUsd) {
    return { ok: false, msg: `Yetersiz hazine (${formatCurrencyAmount(costBaseUsd, c)} gerekli).` };
  }
  c.economy.treasury = Math.max(0, c.economy.treasury - costBaseUsd);
  const cur = c.economy.corruptionIndex ?? 35;
  const drop = Math.max(3, Math.min(8, cur * 0.14));
  c.economy.corruptionIndex = Math.max(3, Number((cur - drop).toFixed(1)));
  c.legitimacy = Math.min(100, (c.legitimacy || 55) + 3);
  c.stability = Math.min(100, (c.stability || 55) + 1.5);
  const recovered = Math.round(costBaseUsd * (cur / 140));
  if (recovered > 0) c.economy.treasury += recovered;
  return {
    ok: true,
    msg: `Yolsuzluk operasyonu tamamlandı (-${drop.toFixed(1)} puan, +${formatCurrencyAmount(recovered, c)} müsadere).`,
  };
}

export function setAntiCorruptionBudget(
  state: GameState,
  countryId: string,
  monthlyUsd: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  ensureCorruptionDefaults(c);
  c.economy.antiCorruptionBudget = Math.max(0, Math.min(5000, Math.round(monthlyUsd)));
  return {
    ok: true,
    msg: `Aylık yolsuzlukla mücadele bütçesi: ${formatCurrencyAmount(c.economy.antiCorruptionBudget, c)}`,
  };
}

export function processCorruptionMonthly(state: GameState, c: Country): NewsItem[] {
  const news: NewsItem[] = [];
  const cur = ensureCorruptionDefaults(c);
  const activeIds = c.economy.antiCorruptionUnits || [];
  let drop = 0;
  let upkeep = 0;

  for (const id of activeIds) {
    const def = ANTI_CORRUPTION_MEASURES.find((x) => x.id === id);
    if (def) {
      drop += def.corruptionDropPerMonth;
      upkeep += def.monthlyUpkeep;
    }
  }

  const extraBudget = Math.max(0, c.economy.antiCorruptionBudget || 0);
  const totalAntiCost = upkeep + extraBudget;
  if (totalAntiCost > 0) {
    if (c.economy.treasury >= totalAntiCost) {
      c.economy.treasury -= totalAntiCost;
      drop += (extraBudget / 400) * 0.7;
    } else {
      // Insufficient funds weakens anti-corruption drive
      drop *= 0.25;
    }
  }

  // Natural upward drift when unchecked or high unrest
  const drift = 0.28 + (c.unrest > 45 ? 0.25 : 0) + (c.stability < 45 ? 0.2 : 0);
  const next = Math.max(4, Math.min(92, cur + drift - drop));
  c.economy.corruptionIndex = Number(next.toFixed(1));

  // Direct fiscal drain from corruption (capped so it stays balanced & playable)
  const corruptionLeak = Math.round(Math.max(0, (c.economy.monthlyIncome || 0) * ((next / 100) * 0.08)));
  if (corruptionLeak > 0 && c.economy.treasury > corruptionLeak) {
    c.economy.treasury -= corruptionLeak;
  }

  if (next >= 70 && c.isPlayer && state.day % 90 === 0) {
    news.push({
      id: `n_corrupt_${state.day}_${c.id}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'crisis',
      title: `Yolsuzluk Krizi Büyüyor (%${Math.round(next)})`,
      body: `Yüksek yolsuzluk kamu gelirlerini eritiyor ve halk güvenini sarsıyor. Denetim birimleri kurup bütçe ayırın.`,
      countryId: c.id,
    });
  }
  return news;
}

// =========================================================================
// MILITARY PAY RATE, MORALE & COUP RISK
// =========================================================================
export function ensureMilitaryPayDefaults(c: Country) {
  if (typeof c.economy.militaryPayRate !== 'number' || !Number.isFinite(c.economy.militaryPayRate)) {
    c.economy.militaryPayRate = 100;
  }
  if (typeof c.economy.peakMilitaryPayRate !== 'number' || !Number.isFinite(c.economy.peakMilitaryPayRate)) {
    c.economy.peakMilitaryPayRate = Math.max(100, c.economy.militaryPayRate);
  }
  if (typeof c.economy.payCutShock !== 'number' || !Number.isFinite(c.economy.payCutShock)) {
    c.economy.payCutShock = 0;
  }
  if (typeof c.economy.coupRisk !== 'number' || !Number.isFinite(c.economy.coupRisk)) {
    c.economy.coupRisk = 5;
  }
}

export function setMilitaryPayRate(
  state: GameState,
  countryId: string,
  nextRateRaw: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  ensureMilitaryPayDefaults(c);

  const prev = c.economy.militaryPayRate ?? 100;
  const peak = c.economy.peakMilitaryPayRate ?? prev;
  const next = Math.max(50, Math.min(200, Math.round(nextRateRaw)));
  c.economy.militaryPayRate = next;

  const atWar = Object.values(state.wars).some(
    (w) => w.attackers.includes(countryId) || w.defenders.includes(countryId)
  );

  if (next > peak) {
    c.economy.peakMilitaryPayRate = next;
  }

  // Sharp cut relative to previous/peak pay triggers morale collapse & coup risk!
  const dropFromPrev = prev - next;
  const dropFromPeak = (c.economy.peakMilitaryPayRate ?? 100) - next;
  if (dropFromPrev >= 10 || dropFromPeak >= 25) {
    const warMult = atWar ? 1.65 : 1.0;
    const shockAdd = Math.min(48, (Math.max(dropFromPrev, dropFromPeak * 0.65) * 0.65) * warMult);
    c.economy.payCutShock = Math.min(100, (c.economy.payCutShock || 0) + shockAdd);
    c.economy.coupRisk = Math.min(100, (c.economy.coupRisk || 0) + shockAdd * 0.72);

    // Immediate morale drop on player's armies
    const moraleHit = Math.min(28, shockAdd * 0.45);
    for (const a of Object.values(state.armies)) {
      if (a.ownerId === countryId) {
        a.morale = Math.max(15, a.morale - moraleHit);
      }
    }
    if (c.isPlayer) {
      state.news = [
        {
          id: `n_paycut_${state.day}_${countryId}`,
          day: state.day,
          dateStr: formatGameDate(state),
          category: 'crisis' as const,
          title: atWar
            ? `SAVAŞTA ASKER MAAŞI KESİLDİ! Darbe Riski %${Math.round(c.economy.coupRisk)}`
            : `Asker Maaşlarında Sert Kesinti! (Darbe Riski %${Math.round(c.economy.coupRisk)})`,
          body: `Maaş oranı %${prev} → %${next} düşürüldü. Cephe morali sarsıldı (${Math.round(moraleHit)} puan kayıp).`,
          countryId,
        },
        ...state.news,
      ].slice(0, 60);
    }
    return {
      ok: true,
      msg: `Dikkat! Asker maaşı %${next}'e indirildi. Moral düştü, darbe riski %${Math.round(c.economy.coupRisk)}!`,
    };
  }

  return {
    ok: true,
    msg: `Asker maaş oranı %${next} olarak ayarlandı.`,
  };
}

export function processMilitaryPayAndCoupMonthly(
  state: GameState,
  c: Country,
  preArmies?: typeof state.armies[string][],
  preAtWar?: boolean
): NewsItem[] {
  const news: NewsItem[] = [];
  ensureMilitaryPayDefaults(c);

  const pay = c.economy.militaryPayRate ?? 100;
  const peak = c.economy.peakMilitaryPayRate ?? 100;
  const atWar =
    preAtWar !== undefined
      ? preAtWar
      : Object.values(state.wars).some(
          (w) => w.attackers.includes(c.id) || w.defenders.includes(c.id)
        );

  let moraleDelta = 0;
  if (pay >= 110) {
    moraleDelta = Math.min(4.5, (pay - 100) * 0.065);
    c.economy.payCutShock = Math.max(0, (c.economy.payCutShock || 0) - 6);
  } else if (pay < 90) {
    moraleDelta = -Math.min(7, (95 - pay) * 0.14 * (atWar ? 1.5 : 1));
    c.economy.payCutShock = Math.min(100, (c.economy.payCutShock || 0) + (90 - pay) * 0.25);
  } else {
    c.economy.payCutShock = Math.max(0, (c.economy.payCutShock || 0) - 3.5);
  }

  // Slowly forget old peak if pay stays steady
  if (peak > pay) {
    c.economy.peakMilitaryPayRate = Math.max(pay, Number((peak - 1.5).toFixed(1)));
  }

  const myArmies = preArmies ?? Object.values(state.armies).filter((a) => a.ownerId === c.id);
  for (const a of myArmies) {
    a.morale = Math.max(12, Math.min(100, a.morale + moraleDelta));
  }

  const shock = c.economy.payCutShock || 0;
  const legitPenalty = c.legitimacy < 40 ? (40 - c.legitimacy) * 0.35 : -1.2;
  const unrestBoost = c.unrest > 45 ? (c.unrest - 45) * 0.22 : -0.6;
  const paySafety = pay >= 120 ? -4 : pay < 85 ? (85 - pay) * 0.3 : -1.2;
  const warTension = atWar && shock > 20 ? 3.5 : 0;

  const nextRisk = Math.max(
    0,
    Math.min(100, (c.economy.coupRisk || 5) + (shock * 0.08 + legitPenalty * 0.18 + unrestBoost * 0.15 + paySafety + warTension))
  );
  c.economy.coupRisk = Number(nextRisk.toFixed(1));

  if (c.isPlayer && !c.isOppositionMode && nextRisk >= 82 && state.day % 60 === 0) {
    news.push({
      id: `n_coup_risk_${state.day}_${c.id}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'crisis',
      title: `YÜKSEK DARBE RİSKİ (%${Math.round(nextRisk)}): Kışlalarda Huzursuzluk!`,
      body: `Askerî maaşlar ve düşük moral orduda darbe söylentilerini büyütüyor. Maaşları artırın veya istikrarı güçlendirin.`,
      countryId: c.id,
    });
  }

  return news;
}

export function recruitNewGeneral(
  state: GameState,
  countryId: string,
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string; generalId?: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: lang === 'en' ? 'Country not found.' : 'Ülke bulunamadı.' };
  const cost = 1200;
  if (c.economy.treasury < cost) {
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `Insufficient treasury (${formatCurrencyAmount(cost, c)} needed).`
          : `Yetersiz hazine (${formatCurrencyAmount(cost, c)} gerekli).`,
    };
  }
  c.economy.treasury = Math.max(0, c.economy.treasury - cost);
  const id = `GEN_${countryId}_${state.day}_${Math.floor(Math.random() * 9999)}`;
  const name = generateRandomPartyLeaderName({
    countryId,
    region: c.region,
    civilizationId: c.civilizationId,
    gender: 'male',
  });
  const baseMil = 48 + Math.floor(Math.random() * 34);
  const specialties = ['blitzkrieg', 'defense', 'logistics', 'armor'] as const;
  state.characters[id] = {
    id,
    name,
    age: 38 + Math.floor(Math.random() * 20),
    isAlive: true,
    role: 'general',
    countryId,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    education: 'military',
    specialty: specialties[Math.floor(Math.random() * specialties.length)],
    traits: ['disciplined'],
    stats: {
      management: 25 + Math.floor(Math.random() * 25),
      admin: 20 + Math.floor(Math.random() * 30),
      military: baseMil,
      finance: 15 + Math.floor(Math.random() * 25),
      diplomacy: 20 + Math.floor(Math.random() * 25),
      intrigue: 20 + Math.floor(Math.random() * 25),
    },
    ambition: 30 + Math.floor(Math.random() * 35),
    opinionOfLeader: 70 + Math.floor(Math.random() * 20),
    memories: {},
    dna: generateRandomDNA('male', 'military'),
  };
  return {
    ok: true,
    generalId: id,
    msg:
      lang === 'en'
        ? `General ${name} (Military ${baseMil}) recruited.`
        : `General ${name} (Askerî Yetenek ${baseMil}) kadroya katıldı.`,
  };
}

// =========================================================================
// AUTOMATED CONTINUOUS INTELLIGENCE BUDGET
// =========================================================================
export function ensureIntelAutoDefaults(c: Country) {
  if (!c.economy.intelAutoBudget) {
    c.economy.intelAutoBudget = {
      enabled: false,
      monthlyUsd: 350,
      focus: 'counter_intel',
      opsReadiness: 20,
      totalInvested: 0,
    };
  }
  return c.economy.intelAutoBudget;
}

export function setIntelAutoBudget(
  state: GameState,
  countryId: string,
  patch: Partial<NonNullable<Country['economy']['intelAutoBudget']>>
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cfg = ensureIntelAutoDefaults(c);
  if (patch.enabled !== undefined) cfg.enabled = patch.enabled;
  if (patch.monthlyUsd !== undefined) cfg.monthlyUsd = Math.max(50, Math.min(8000, Math.round(patch.monthlyUsd)));
  if (patch.focus) cfg.focus = patch.focus;
  return {
    ok: true,
    msg: cfg.enabled
      ? `Otomatik İstihbarat Aktif (${formatCurrencyAmount(cfg.monthlyUsd, c)}/ay)`
      : 'Otomatik istihbarat bütçesi duraklatıldı.',
  };
}

export function processIntelAutoBudgetMonthly(state: GameState, c: Country): NewsItem[] {
  const cfg = c.economy.intelAutoBudget;
  if (!cfg || !cfg.enabled || cfg.monthlyUsd <= 0) return [];
  if (c.economy.treasury < cfg.monthlyUsd) return [];

  c.economy.treasury -= cfg.monthlyUsd;
  cfg.totalInvested += cfg.monthlyUsd;
  cfg.lastRunDay = state.day;

  const powerGain = Math.min(18, 4 + cfg.monthlyUsd / 140);
  cfg.opsReadiness = Math.min(100, Number((cfg.opsReadiness + powerGain).toFixed(1)));

  // Passive real effects based on chosen agency focus
  if (cfg.focus === 'counter_intel') {
    c.economy.coupRisk = Math.max(0, (c.economy.coupRisk || 0) - 2.5);
    c.economy.corruptionIndex = Math.max(4, (c.economy.corruptionIndex ?? 35) - 0.6);
  } else if (cfg.focus === 'espionage') {
    // Boost secret treasury & real fog-of-war spyBoostUntilDay against neighboring/rival states
    c.economy.secretTreasury = Math.round(c.economy.secretTreasury + cfg.monthlyUsd * 0.14);
    if (c.cabinet) {
      c.cabinet.securityChiefSkill = Math.min(99, (c.cabinet.securityChiefSkill || 40) + 0.5);
    }
    if (!state.intelFog) state.intelFog = {};
    const myFog = state.intelFog[c.id] || (state.intelFog[c.id] = {});
    for (const other of Object.values(state.countries)) {
      if (other.id === c.id) continue;
      if (other.rank <= 20 || c.relations[other.id]?.atWar) {
        const cur = myFog[other.id];
        const nextLevel: 0 | 1 | 2 | 3 = cur && typeof cur.level === 'number' ? (Math.min(3, Math.max(cur.level, 2)) as 0 | 1 | 2 | 3) : 2;
        myFog[other.id] = {
          level: nextLevel,
          updatedDay: state.day,
          seedMonth: Math.floor(state.day / 30),
          source: 'Otomatik İstihbarat Ağı',
          spyBoostUntilDay: state.day + 45,
        };
      }
    }
  } else if (cfg.focus === 'sabotage') {
    c.economy.secretTreasury = Math.round(c.economy.secretTreasury + cfg.monthlyUsd * 0.2);
  } else if (cfg.focus === 'influence') {
    c.legitimacy = Math.min(100, (c.legitimacy || 55) + 0.8);
    c.mediaControl = Math.min(100, (c.mediaControl || 50) + 1.0);
  }
  return [];
}

// =========================================================================
// OPPOSITION PARTY START & ELECTION CAMPAIGN LOOP
// =========================================================================
export type OppositionActionId =
  | 'rally'
  | 'media_blitz'
  | 'grassroots'
  | 'audit_expose'
  | 'fundraise'
  | 'coalition_talk';

export function ensureOppositionCampaign(c: Country, state: GameState) {
  if (!c.economy.oppositionCampaign) {
    c.economy.oppositionCampaign = {
      partyName: c.partyName,
      leaderName: state.characters[c.leaderId]?.name || c.partyName,
      pollPct: 24,
      momentum: 2,
      funds: 2500,
      alliedCount: 0,
      lastActionDay: state.day - 30,
      actionsTaken: 0,
      electionCycleDays: Math.max(90, c.nextElectionDay - state.day),
    };
  }
  return c.economy.oppositionCampaign;
}

export function runOppositionCampaignAction(
  state: GameState,
  countryId: string,
  action: OppositionActionId
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.isOppositionMode) return { ok: false, msg: 'Aktif muhalefet kampanyası yok.' };
  const camp = ensureOppositionCampaign(c, state);

  const costs: Record<OppositionActionId, number> = {
    rally: 450,
    media_blitz: 650,
    grassroots: 380,
    audit_expose: 300,
    fundraise: 0,
    coalition_talk: 500,
  };
  const cost = costs[action];
  if (camp.funds < cost) {
    return { ok: false, msg: `Yetersiz kampanya fonu (${formatCurrencyAmount(cost, c)} gerekli). Bağış toplayın!` };
  }
  camp.funds -= cost;
  camp.actionsTaken += 1;
  camp.lastActionDay = state.day;

  if (action === 'rally') {
    const gain = 2.6 + Math.random() * 1.8;
    camp.pollPct = Math.min(72, Number((camp.pollPct + gain).toFixed(1)));
    camp.momentum = Math.min(30, camp.momentum + 3);
    return { ok: true, msg: `Büyük meydan mitingi düzenlendi! Oy oranı +%${gain.toFixed(1)} arttı.` };
  }
  if (action === 'media_blitz') {
    const gain = 3.2 + Math.random() * 2.2;
    camp.pollPct = Math.min(72, Number((camp.pollPct + gain).toFixed(1)));
    camp.momentum = Math.min(30, camp.momentum + 4);
    return { ok: true, msg: `Medya & sosyal medya kampanyası yayında! Oy +%${gain.toFixed(1)}.` };
  }
  if (action === 'grassroots') {
    const gain = 2.0 + Math.random() * 1.4;
    camp.pollPct = Math.min(72, Number((camp.pollPct + gain).toFixed(1)));
    camp.momentum = Math.min(30, camp.momentum + 2.5);
    return { ok: true, msg: `İl-ilçe teşkilat çalışmaları güçlendirildi! Oy +%${gain.toFixed(1)}.` };
  }
  if (action === 'audit_expose') {
    const corr = c.economy.corruptionIndex ?? 35;
    const gain = 1.8 + (corr / 45) * 2.8;
    camp.pollPct = Math.min(72, Number((camp.pollPct + gain).toFixed(1)));
    c.legitimacy = Math.max(15, (c.legitimacy || 55) - 2.5);
    return { ok: true, msg: `İktidar yolsuzluk & ekonomi raporu açıklandı! Oy +%${gain.toFixed(1)}.` };
  }
  if (action === 'fundraise') {
    const raised = 550 + Math.round(camp.pollPct * 14);
    camp.funds += raised;
    return { ok: true, msg: `Kampanya bağışı toplandı (+${formatCurrencyAmount(raised, c)}).` };
  }
  if (action === 'coalition_talk') {
    const gain = 4.2 + Math.random() * 2.0;
    camp.pollPct = Math.min(75, Number((camp.pollPct + gain).toFixed(1)));
    camp.alliedCount += 1;
    return { ok: true, msg: `Muhalefet ittifakı kuruldu! Ortak oy +%${gain.toFixed(1)}.` };
  }
  return { ok: false, msg: 'İşlem geçersiz.' };
}

export function processOppositionCampaignMonthly(state: GameState, c: Country): NewsItem[] {
  if (!c.isOppositionMode || !c.economy.oppositionCampaign) return [];
  const camp = c.economy.oppositionCampaign;
  // Natural poll movement based on ruling party inflation, stability & municipalities governed
  const govWeak = Math.max(0, (c.economy.inflation - 10) * 0.08 + (55 - c.stability) * 0.06);
  const campNameLower = (camp.partyName || '').toLocaleLowerCase('tr-TR');
  const campParty =
    c.parties.find((p) => p.name.toLocaleLowerCase('tr-TR') === campNameLower) ||
    c.parties.find((p) => !p.isRuling);
  let muniBonus = 0;
  if (campParty) {
    const ownProvs = Object.values(state.provinces).filter((p) => p.owner === c.id);
    const totalPop = Math.max(1, ownProvs.reduce((s, p) => s + p.population, 0));
    const heldPop = ownProvs
      .filter((p) => p.mayorPartyId === campParty.id)
      .reduce((s, p) => s + p.population, 0);
    muniBonus = Math.min(0.45, (heldPop / totalPop) * 0.9);
  }
  camp.pollPct = Math.max(8, Math.min(75, Number((camp.pollPct + govWeak + muniBonus + camp.momentum * 0.08).toFixed(1))));
  camp.momentum = Math.max(-10, Number((camp.momentum * 0.85).toFixed(1)));
  camp.funds += 160 + Math.round(camp.pollPct * 4);

  if (state.day >= c.nextElectionDay) {
    const won = camp.pollPct >= 48 || (camp.pollPct >= 42 && Math.random() < 0.55);
    if (won) {
      c.isOppositionMode = false;
      c.oppositionWaitUntilDay = undefined;
      c.legitimacy = Math.max(64, Math.round(camp.pollPct + 16));
      c.stability = Math.max(55, c.stability + 6);
      c.partyName = camp.partyName;
      c.nextElectionDay = state.day + 365 * 4;
      c.economy.oppositionCampaign = undefined;
      let dueCount = 0;
      for (const p of state.oppositionOrgPacts || []) {
        if (p.countryId === c.id && (p.status === 'pending_election' || p.status === 'exposed')) {
          p.status = 'due_now';
          dueCount++;
        }
      }
      return [
        {
          id: `n_opp_victory_${state.day}_${c.id}`,
          day: state.day,
          dateStr: formatGameDate(state),
          category: 'politics',
          title: `SANDIK ZAFERİ! ${camp.leaderName} İktidarda (%${camp.pollPct.toFixed(1)})`,
          body:
            dueCount > 0
              ? `${camp.partyName} seçimleri kazandı! Dikkat: Kampanya sırasında örgüt/tarikatlarla yapılan ${dueCount} gizli anlaşmanın talepleri vadesi geldi (Siyaset sekmesi).`
              : `${camp.partyName} seçimleri kazandı ve ülke yönetimini devraldı! Artık tüm devlet yetkileri sizde.`,
          countryId: c.id,
        },
      ];
    } else {
      c.nextElectionDay = state.day + 365 * 2;
      camp.pollPct = Math.max(18, Number((camp.pollPct - 6).toFixed(1)));
      camp.momentum = 0;
      return [
        {
          id: `n_opp_retry_${state.day}_${c.id}`,
          day: state.day,
          dateStr: formatGameDate(state),
          category: 'politics',
          title: `Seçim Kıl Payı Kaybedildi (%${camp.pollPct.toFixed(1)})`,
          body: `${camp.partyName} bir sonraki erken seçim için muhalefet mücadelesine devam ediyor.`,
          countryId: c.id,
        },
      ];
    }
  }
  return [];
}
