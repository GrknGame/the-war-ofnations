import { GameState, GovernmentType, NewsItem, Ultimatum } from '../types/game';
import { formatGameDate } from './dynasty';
import { generateRandomDNA } from '../visuals/portrait';
import { getCountryModifiers } from './state';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getExcludedPlayerLeaderNames,
  randomizePartiesOnPoliticalShift,
} from '../data/politicalParties';

export function sendDiplomaticEnvoy(
  state: GameState,
  fromId: string,
  toId: string,
  action: 'improve' | 'trade_pact' | 'nap' | 'alliance' | 'military_access' | 'sanction' | 'casus_belli' | 'break_pact'
): { ok: boolean; msg: string } {
  const fromC = state.countries[fromId];
  const toC = state.countries[toId];
  if (!fromC || !toC || fromId === toId) return { ok: false, msg: 'Geçersiz ülke.' };

  if (!fromC.relations[toId]) {
    fromC.relations[toId] = {
      score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
      militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
    };
  }
  if (!toC.relations[fromId]) {
    toC.relations[fromId] = {
      score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
      militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
    };
  }

  const relA = fromC.relations[toId];
  const relB = toC.relations[fromId];
  const mods = getCountryModifiers(state, fromC);

  if (action === 'improve') {
    const boost = 14 + Math.round(mods.diplomacyBonus * 0.4);
    relA.score = Math.min(100, relA.score + boost);
    relB.score = Math.min(100, relB.score + boost);
    relA.lastEnvoyDay = state.day;
    return { ok: true, msg: `${toC.nameTR} başkentine elçi ulaştı (+${boost} İlişki).` };
  }

  if (action === 'nap') {
    if (relA.score < -10) return { ok: false, msg: 'İlişki -10 altında iken Saldırmazlık Paktı imzalanamaz.' };
    relA.nonAggressionUntilDay = state.day + 365 * 4;
    relB.nonAggressionUntilDay = state.day + 365 * 4;
    relA.score = Math.min(100, relA.score + 10);
    relB.score = Math.min(100, relB.score + 10);
    return { ok: true, msg: `${toC.nameTR} ile 4 yıllık Saldırmazlık Paktı imzalandı.` };
  }

  if (action === 'alliance') {
    const threshold = fromC.government === toC.government ? 35 : 50;
    if (relA.score + mods.diplomacyBonus < threshold) {
      return { ok: false, msg: `İttifak için ilişki en az ${threshold} olmalı (Mevcut: ${relA.score}).` };
    }
    relA.allianceUntilDay = state.day + 365 * 5;
    relB.allianceUntilDay = state.day + 365 * 5;
    relA.militaryAccess = true;
    relB.militaryAccess = true;
    return { ok: true, msg: `${toC.nameTR} ile Askeri İttifak kuruldu!` };
  }

  if (action === 'military_access') {
    if (relA.score < 20) return { ok: false, msg: 'Askeri geçiş için en az +20 ilişki gerekir.' };
    relA.militaryAccess = true;
    return { ok: true, msg: `${toC.nameTR} topraklarından askeri geçiş izni alındı.` };
  }

  if (action === 'sanction') {
    relA.embargo = true;
    if (!toC.sanctionedBy.includes(fromId)) toC.sanctionedBy.push(fromId);
    relA.score = Math.max(-100, relA.score - 25);
    relB.score = Math.max(-100, relB.score - 25);
    return { ok: true, msg: `${toC.nameTR} üzerine ekonomik yaptırım ve ambargo uygulandı.` };
  }

  if (action === 'casus_belli') {
    if (fromC.economy.treasury < 2000) return { ok: false, msg: 'Savaş sebebi üretmek için 2.000 bütçe gerekir.' };
    fromC.economy.treasury -= 2000;
    relA.casusBelliUntilDay = state.day + 365 * 2;
    relA.score = Math.max(-100, relA.score - 20);
    return { ok: true, msg: `${toC.nameTR} aleyhine meşru Savaş Sebebi (Casus Belli) oluşturuldu.` };
  }

  if (action === 'break_pact') {
    relA.allianceUntilDay = 0;
    relB.allianceUntilDay = 0;
    relA.nonAggressionUntilDay = 0;
    relB.nonAggressionUntilDay = 0;
    fromC.legitimacy = Math.max(0, fromC.legitimacy - 8);
    return { ok: true, msg: `${toC.nameTR} ile paktlar tek taraflı feshedildi.` };
  }

  return { ok: true, msg: 'Elçi gönderildi.' };
}

export const WAR_JUSTIFICATIONS: Array<{
  id:
    | 'territory_claim'
    | 'border_dispute'
    | 'resource_seizure'
    | 'independence'
    | 'ideological'
    | 'defensive'
    | 'puppet'
    | 'regime_change';
  nameTR: string;
  descTR: string;
  legitimacyDelta: number;
  globalRelationDelta: number;
}> = [
  {
    id: 'territory_claim',
    nameTR: 'Toprak Talebi',
    descTR: 'Tarihi veya stratejik illerin ilhakını hedefler (+%12 il savaş skoru).',
    legitimacyDelta: -4,
    globalRelationDelta: -8,
  },
  {
    id: 'border_dispute',
    nameTR: 'Sınır Anlaşmazlığı',
    descTR: 'Sınır hattındaki ihtilafları askerî güçle çözer (düşük meşruiyet maliyeti).',
    legitimacyDelta: -2,
    globalRelationDelta: -5,
  },
  {
    id: 'resource_seizure',
    nameTR: 'Kaynak Bölgelerini Ele Geçirme',
    descTR: 'Petrol, altın ve kritik maden sahalarını kontrol altına almayı amaçlar.',
    legitimacyDelta: -6,
    globalRelationDelta: -12,
  },
  {
    id: 'independence',
    nameTR: 'Bağımsızlık Savaşı',
    descTR: 'Egemenlik ve kurtuluş mücadelesi (+6 Meşruiyet, dış baskı yok).',
    legitimacyDelta: 6,
    globalRelationDelta: 0,
  },
  {
    id: 'ideological',
    nameTR: 'İdeolojik Savaş',
    descTR: 'Yönetim doktrini çatışması (barışta rejim değiştirme maliyeti düşer).',
    legitimacyDelta: -3,
    globalRelationDelta: -8,
  },
  {
    id: 'defensive',
    nameTR: 'Savunma Savaşı',
    descTR: 'Önleyici ulusal savunma harekâtı (+3 Meşruiyet, savunma direnci).',
    legitimacyDelta: 3,
    globalRelationDelta: 2,
  },
  {
    id: 'puppet',
    nameTR: 'Kukla Devlet Kurma',
    descTR: 'Hedef ülkeyi bağımlı vasal hâline getirmeyi amaçlar (barışta vasal maliyeti -%28).',
    legitimacyDelta: -7,
    globalRelationDelta: -14,
  },
  {
    id: 'regime_change',
    nameTR: 'Rejim Değiştirme',
    descTR: 'Düşman hükümeti devirip dost bir yönetim kurmayı hedefler.',
    legitimacyDelta: -5,
    globalRelationDelta: -8,
  },
];

export function declareWar(
  state: GameState,
  attackerId: string,
  defenderId: string,
  justification:
    | 'territory_claim'
    | 'border_dispute'
    | 'resource_seizure'
    | 'independence'
    | 'ideological'
    | 'defensive'
    | 'puppet'
    | 'regime_change' = 'territory_claim'
): { ok: boolean; msg: string } {
  const atk = state.countries[attackerId];
  const def = state.countries[defenderId];
  if (!atk || !def || attackerId === defenderId) return { ok: false, msg: 'Geçersiz hedef.' };
  if (atk.isOppositionMode || atk.isExileMode) return { ok: false, msg: 'Muhalefette savaş açılamaz.' };

  const rel = atk.relations[defenderId];
  if (rel?.atWar) return { ok: false, msg: 'Zaten savaştasınız.' };

  const justMeta = WAR_JUSTIFICATIONS.find((j) => j.id === justification) || WAR_JUSTIFICATIONS[0];
  const brokeTruce = Boolean(rel && rel.truceUntilDay > state.day);
  const brokeNap = Boolean(rel && rel.nonAggressionUntilDay > state.day);
  const hasCasusBelli = Boolean(rel?.casusBelliUntilDay && rel.casusBelliUntilDay >= state.day);

  // Legitimacy & Stability impact
  let legDelta = justMeta.legitimacyDelta;
  if (hasCasusBelli && legDelta < 0) legDelta = Math.round(legDelta * 0.3);
  if (!hasCasusBelli && legDelta < 0) legDelta -= 3;
  atk.legitimacy = Math.max(0, Math.min(100, atk.legitimacy + legDelta));

  // Peace Treaty / Truce Violation Severe Consequences
  if (brokeTruce || brokeNap) {
    atk.legitimacy = Math.max(0, atk.legitimacy - 24);
    atk.stability = Math.max(5, atk.stability - 10);
    atk.unrest = Math.min(100, atk.unrest + 16);
  }

  atk.relations[defenderId] = {
    ...(rel || {
      score: -100,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      embargo: true,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: 0,
    }),
    score: -100,
    atWar: true,
    embargo: true,
    allianceUntilDay: 0,
    nonAggressionUntilDay: 0,
    militaryAccess: false,
    truceUntilDay: 0,
  };
  def.relations[attackerId] = {
    ...(def.relations[attackerId] || {
      score: -100,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      embargo: true,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: 0,
    }),
    score: -100,
    atWar: true,
    embargo: true,
    allianceUntilDay: 0,
    nonAggressionUntilDay: 0,
    militaryAccess: false,
    truceUntilDay: 0,
  };

  // Diplomatic notification & global relation shift across other countries
  for (const other of Object.values(state.countries)) {
    if (other.id === attackerId || other.id === defenderId || other.id.startsWith('REB_')) continue;
    const oRelAtk = other.relations[attackerId];
    const oRelDef = other.relations[defenderId];
    const alliedToDef = (oRelDef?.allianceUntilDay || 0) > state.day;
    let delta = justMeta.globalRelationDelta;
    if (brokeTruce || brokeNap) delta -= 28;
    if (alliedToDef) delta -= 18;
    if (delta !== 0) {
      const curScore = oRelAtk?.score ?? 0;
      other.relations[attackerId] = {
        ...(oRelAtk || {
          score: 0,
          atWar: false,
          allianceUntilDay: 0,
          nonAggressionUntilDay: 0,
          militaryAccess: false,
          embargo: false,
          casusBelliUntilDay: 0,
          truceUntilDay: 0,
          lastEnvoyDay: 0,
        }),
        score: Math.max(-100, Math.min(100, curScore + delta)),
      };
      if ((brokeTruce || brokeNap) && other.globalRank <= 15 && !atk.sanctionedBy.includes(other.id)) {
        atk.sanctionedBy.push(other.id);
      }
    }
  }

  if (!atk.warStats) {
    atk.warStats = {
      warsFought: 0, warsWon: 0, warsLost: 0, battlesWon: 0, battlesLost: 0,
      totalCasualties: 0, enemyCasualtiesInflicted: 0, provincesOccupied: 0,
    };
  }
  if (!def.warStats) {
    def.warStats = {
      warsFought: 0, warsWon: 0, warsLost: 0, battlesWon: 0, battlesLost: 0,
      totalCasualties: 0, enemyCasualtiesInflicted: 0, provincesOccupied: 0,
    };
  }
  atk.warStats.warsFought++;
  def.warStats.warsFought++;

  const warId = `WAR_${state.day}_${attackerId}_${defenderId}`;
  state.wars[warId] = {
    id: warId,
    name: `${atk.nameTR} - ${def.nameTR} Savaşı`,
    justification,
    attackers: [attackerId],
    defenders: [defenderId],
    startDay: state.day,
    warScore: 0,
    attackerCasualties: 0,
    defenderCasualties: 0,
    attackerBattlesWon: 0,
    defenderBattlesWon: 0,
  };

  state.news.unshift({
    id: `n_war_${state.day}_${warId}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'war',
    isHeadline: true,
    title:
      brokeTruce || brokeNap
        ? `BARIŞ İHLALİ & SAVAŞ: ${atk.nameTR} -> ${def.nameTR}`
        : `SAVAŞ İLANI (${justMeta.nameTR}): ${atk.nameTR} -> ${def.nameTR}`,
    body:
      brokeTruce || brokeNap
        ? `${atk.nameTR}, yürürlükteki ateşkes/saldırmazlık antlaşmasını bozarak savaş açtı! Dünya devletleri sert tepki gösterdi.`
        : `Gerekçe: ${justMeta.nameTR}. Diplomatik notalar tüm başkentlere iletildi, cephelerde seferberlik başladı.`,
    countryId: attackerId,
  });

  return {
    ok: true,
    msg:
      brokeTruce || brokeNap
        ? `${def.nameTR} devletine antlaşma ihlaliyle savaş açıldı (-24 Meşruiyet, ağır diplomatik tepki)!`
        : `${def.nameTR} devletine "${justMeta.nameTR}" gerekçesiyle savaş ilan edildi!`,
  };
}

export function sendUltimatum(
  state: GameState,
  fromId: string,
  toId: string,
  demandType: Ultimatum['demandType'],
  targetProvinceId?: number,
  isBluff = false
): { ok: boolean; msg: string } {
  const fromC = state.countries[fromId];
  const toC = state.countries[toId];
  if (!fromC || !toC) return { ok: false, msg: 'Ülke yok.' };

  const ult: Ultimatum = {
    id: `ULT_${Date.now()}`,
    fromCountryId: fromId,
    toCountryId: toId,
    demandType,
    targetProvinceId,
    deadlineDay: state.day + 30,
    isBluff,
  };
  state.ultimatums.push(ult);

  // If target is AI, evaluate immediately with realistic power ratio
  if (!toC.isPlayer) {
    const ratio = fromC.powerScore / Math.max(1, toC.powerScore);
    const acceptChance = ratio > 2.2 ? 0.72 : ratio > 1.3 ? 0.35 : 0.08;
    if (Math.random() < acceptChance) {
      respondUltimatum(state, ult.id, 'accept');
      return { ok: true, msg: `${toC.nameTR} gücünüzden çekindi ve ültimatomu KABUL ETTİ!` };
    } else if (!isBluff && ratio > 1.1) {
      respondUltimatum(state, ult.id, 'reject');
      return { ok: true, msg: `${toC.nameTR} ültimatomu REDDETTİ! Savaş patlak verdi!` };
    } else {
      state.ultimatums = state.ultimatums.filter((u) => u.id !== ult.id);
      return { ok: true, msg: `${toC.nameTR} ültimatomu reddetti ve blöfünüzü gördü.` };
    }
  }

  return { ok: true, msg: `${toC.nameTR} devletine 30 günlük ültimatom iletildi.` };
}

export function respondUltimatum(
  state: GameState,
  ultimatumId: string,
  response: 'accept' | 'reject' | 'guarantor',
  guarantorId?: string
): { ok: boolean; msg: string } {
  const ult = state.ultimatums.find((u) => u.id === ultimatumId);
  if (!ult) return { ok: false, msg: 'Ültimatom bulunamadı.' };
  const fromC = state.countries[ult.fromCountryId];
  const toC = state.countries[ult.toCountryId];
  state.ultimatums = state.ultimatums.filter((u) => u.id !== ultimatumId);
  if (!fromC || !toC) return { ok: false, msg: 'Geçersiz taraflar.' };

  if (response === 'accept') {
    if (ult.demandType === 'territory' && ult.targetProvinceId && state.provinces[ult.targetProvinceId]) {
      state.provinces[ult.targetProvinceId].owner = ult.fromCountryId;
    } else if (ult.demandType === 'vassal') {
      toC.vassalOf = ult.fromCountryId;
    } else if (ult.demandType === 'tribute') {
      const trib = Math.round(toC.economy.treasury * 0.25);
      toC.economy.treasury -= trib;
      fromC.economy.treasury += trib;
    } else if (ult.demandType === 'military_access') {
      if (fromC.relations[toC.id]) fromC.relations[toC.id].militaryAccess = true;
    }
    toC.legitimacy = Math.max(0, toC.legitimacy - 15);
    return { ok: true, msg: `${toC.nameTR} ültimatom şartlarını kabul etti.` };
  }

  if (response === 'guarantor' && guarantorId && state.countries[guarantorId]) {
    const gC = state.countries[guarantorId];
    if (gC.powerScore > fromC.powerScore * 1.1) {
      return { ok: true, msg: `${gC.nameTR} garantörlüğü devreye girdi; ${fromC.nameTR} geri adım attı!` };
    }
  }

  declareWar(state, ult.fromCountryId, ult.toCountryId);
  return { ok: true, msg: `Ültimatom reddedildi — SAVAŞ BAŞLADI!` };
}

export function attemptForeignCoup(
  state: GameState,
  ownerId: string,
  targetCountryId: string,
  budget: number
): { ok: boolean; success: boolean; msg: string } {
  const owner = state.countries[ownerId];
  const target = state.countries[targetCountryId];
  if (!owner || !target) return { ok: false, success: false, msg: 'Hedef ülke bulunamadı.' };
  const cost = Math.max(4000, budget);
  if (owner.economy.secretTreasury < cost && owner.economy.treasury < cost) {
    return { ok: false, success: false, msg: `En az ${cost.toLocaleString()} bütçe gerekli.` };
  }
  if (owner.economy.secretTreasury >= cost) owner.economy.secretTreasury -= cost;
  else owner.economy.treasury -= cost;

  const leaderIntrigue = state.characters[owner.leaderId]?.stats.intrigue || 25;
  const isSuperpower = target.globalRank <= 15;
  let odds = isSuperpower ? 0.07 : 0.34;
  odds += (leaderIntrigue - 25) * 0.004;
  odds += Math.min(0.18, cost / 100000);
  if (target.legitimacy < 45) odds += 0.14;
  if (owner.completedTechs.includes('res_int_2')) odds += 0.10;
  odds = Math.max(0.04, Math.min(0.75, odds));

  if (Math.random() < odds) {
    if (owner.isPlayer) {
      state.pendingModals.foreignCoupSuccess = { targetCountryId };
      state.speed = 0;
    }
    return {
      ok: true,
      success: true,
      msg: `DARBE BAŞARILI! ${target.nameTR} başkenti düştü. Şimdi yeni rejimi tasarlayın!`,
    };
  }

  // Failed! Harsh retaliation if Top-15 Superpower
  if (!owner.relations[targetCountryId]) {
    owner.relations[targetCountryId] = {
      score: -80, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
      militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
    };
  } else {
    owner.relations[targetCountryId].score = -100;
    owner.relations[targetCountryId].embargo = true;
  }
  if (!target.sanctionedBy.includes(ownerId)) {
    owner.sanctionedBy.push(targetCountryId);
  }
  if (isSuperpower) {
    owner.legitimacy = Math.max(0, owner.legitimacy - 14);
    owner.unrest = Math.min(100, owner.unrest + 18);
  }
  return {
    ok: true,
    success: false,
    msg: isSuperpower
      ? `SÜPER GÜÇ KALKANI: ${target.nameTR} (#${target.globalRank}) operasyonu çökertti ve ağır misilleme başlattı!`
      : `Dış darbe girişimi deşifre oldu! İlişkiler sıfırlandı ve yaptırım uygulandı.`,
  };
}

export function resolveForeignCoupRegime(
  state: GameState,
  ownerId: string,
  targetCountryId: string,
  mode: 'transform' | 'split',
  config: {
    name: string;
    partyName: string;
    leaderName: string;
    leaderCharId?: string;
    government: GovernmentType;
    religionId: string;
    color: string;
  }
): NewsItem {
  const target = state.countries[targetCountryId];
  const owner = state.countries[ownerId];
  const dateStr = formatGameDate(state);

  const pupId = `PUP_${targetCountryId}_${state.day}`;
  const destCountryId = mode === 'transform' ? targetCountryId : pupId;
  const existingRel = config.leaderCharId ? state.characters[config.leaderCharId] : undefined;
  const excludedLeaders = getExcludedPlayerLeaderNames(state);

  let puppetCharId: string;
  let chosenLeader: string;

  if (existingRel && existingRel.isAlive) {
    existingRel.originCountryId = existingRel.originCountryId || existingRel.countryId || ownerId;
    existingRel.countryId = destCountryId;
    existingRel.role = 'puppet_ruler';
    existingRel.opinionOfLeader = 95;
    puppetCharId = existingRel.id;
    chosenLeader = existingRel.name;
  } else {
    chosenLeader =
      config.leaderName.trim() ||
      generateRandomPartyLeaderName({
        countryId: targetCountryId,
        region: target?.region,
        civilizationId: target?.civilizationId,
        exclude: excludedLeaders,
      });

    puppetCharId = `CHAR_PUP_${Date.now()}`;
    state.characters[puppetCharId] = {
      id: puppetCharId,
      name: chosenLeader,
      age: 45,
      isAlive: true,
      role: 'puppet_ruler',
      countryId: destCountryId,
      originCountryId: ownerId,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: ['old_general'],
      stats: { management: 26, admin: 25, military: 32, finance: 26, diplomacy: 28, intrigue: 24 },
      ambition: 30,
      opinionOfLeader: 90,
      memories: {},
      dna: generateRandomDNA('male', config.government === 'military_dict' ? 'military' : 'suit'),
    };
  }

  if (mode === 'transform' && target) {
    const chosenParty =
      config.partyName.trim() ||
      generateRandomPartyName({
        kind: 'coup',
        government: config.government,
        exclude: [target.partyName, ...target.parties.map((p) => p.name)],
      });
    target.nameTR = config.name || target.nameTR;
    target.nameEN = config.name || target.nameEN;
    target.partyName = chosenParty;
    target.parties = randomizePartiesOnPoliticalShift({
      countryId: targetCountryId,
      government: config.government,
      kind: 'coup',
      rulingPartyName: chosenParty,
      rulingLeaderName: chosenLeader,
      isPlayerCreatedRuling: Boolean(config.partyName.trim() || config.leaderName.trim() || existingRel),
      region: target.region,
      civilizationId: target.civilizationId,
      existingParties: target.parties,
      excludeLeaderNames: excludedLeaders,
    });
    target.government = config.government;
    target.religionId = config.religionId;
    target.color = config.color || '#10b981';
    target.leaderId = puppetCharId;
    target.vassalOf = ownerId;
    target.relations[ownerId] = {
      score: 95, atWar: false, allianceUntilDay: state.day + 3650,
      nonAggressionUntilDay: state.day + 3650, militaryAccess: true, embargo: false,
      casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day,
    };
    if (owner) {
      owner.relations[targetCountryId] = { ...target.relations[ownerId] };
    }
  } else if (target) {
    // Split in two! Half of target provinces become a brand-new puppet country
    const targetProvs = Object.values(state.provinces).filter((p) => p.owner === targetCountryId);
    const nonCap = targetProvs.filter((p) => !p.isCapital);
    const splitCount = Math.max(1, Math.floor(targetProvs.length / 2));
    const splitProvs = (nonCap.length >= splitCount ? nonCap.slice(-splitCount) : targetProvs.slice(Math.floor(targetProvs.length / 2)));
    const chosenParty =
      config.partyName.trim() ||
      generateRandomPartyName({
        kind: 'split',
        government: config.government,
        exclude: [target.partyName, ...target.parties.map((p) => p.name)],
      });

    state.countries[pupId] = {
      ...target,
      id: pupId,
      iso2: 'PP',
      nameTR: config.name || `Doğu ${target.nameTR}`,
      nameEN: config.name || `New ${target.nameEN}`,
      partyName: chosenParty,
      parties: randomizePartiesOnPoliticalShift({
        countryId: pupId,
        government: config.government,
        kind: 'split',
        rulingPartyName: chosenParty,
        rulingLeaderName: chosenLeader,
        isPlayerCreatedRuling: Boolean(config.partyName.trim() || config.leaderName.trim() || existingRel),
        region: target.region,
        civilizationId: target.civilizationId,
        excludeLeaderNames: excludedLeaders,
        preservePlayerCreatedParties: false,
      }),
      government: config.government,
      religionId: config.religionId,
      color: config.color || '#14b8a6',
      leaderId: puppetCharId,
      isPlayer: false,
      vassalOf: ownerId,
      relations: {
        [ownerId]: {
          score: 95, atWar: false, allianceUntilDay: state.day + 3650,
          nonAggressionUntilDay: state.day + 3650, militaryAccess: true, embargo: false,
          casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day,
        },
        [targetCountryId]: {
          score: -85, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
          militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day,
        },
      },
    };
    for (const p of splitProvs) {
      p.owner = pupId;
      p.occupiedBy = null;
      p.occupationProgress = 0;
    }
    if (owner) owner.relations[pupId] = { ...state.countries[pupId].relations[ownerId] };
  }

  state.pendingModals.foreignCoupSuccess = undefined;
  return {
    id: `n_fcoup_${state.day}_${targetCountryId}`,
    day: state.day,
    dateStr,
    category: 'intrigue',
    title: mode === 'split' ? `${target?.nameTR} İkiye Bölündü: ${config.name || `Doğu ${target?.nameTR}`} Kuruldu!` : `${config.name || target?.nameTR} Rejimi Kuruldu!`,
    body: `${chosenLeader} yeni kukla hükümetin başına geçti ve ${owner?.nameTR} vasalı oldu.`,
    countryId: ownerId,
  };
}
