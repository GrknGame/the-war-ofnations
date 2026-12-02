import { Coalition, DiplomaticRelation, GameState, GovernmentType, NewsItem, Ultimatum } from '../types/game';
import { formatGameDate } from './dynasty';
import { generateRandomDNA } from '../visuals/portrait';
import { getCountryModifiers, recomputeGlobalRanks } from './state';
import { adjustCharacterRelation } from './relations';
import { getHistoricalMemoryBias, recordHistoricalMemory } from './worldSystems';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getExcludedPlayerLeaderNames,
  randomizePartiesOnPoliticalShift,
} from '../data/politicalParties';

function ensurePairRelation(state: GameState, aId: string, bId: string): [DiplomaticRelation, DiplomaticRelation] {
  const cA = state.countries[aId];
  const cB = state.countries[bId];
  if (!cA.relations[bId]) {
    cA.relations[bId] = {
      score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
      militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
    };
  }
  if (!cB.relations[aId]) {
    cB.relations[aId] = {
      score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
      militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
    };
  }
  return [cA.relations[bId], cB.relations[aId]];
}

export function recordDiplomaticIncident(
  state: GameState,
  victimCountryId: string,
  actorCountryId: string,
  type: string,
  penalty: number,
  label: string
) {
  const victim = state.countries[victimCountryId];
  if (!victim) return;
  if (!victim.diplomaticIncidents) victim.diplomaticIncidents = [];
  victim.diplomaticIncidents.push({
    day: state.day,
    type,
    actorId: actorCountryId,
    penalty,
    label,
  });
  if (victim.diplomaticIncidents.length > 24) {
    victim.diplomaticIncidents = victim.diplomaticIncidents.slice(-24);
  }
}

export function toggleRelationImprovement(
  state: GameState,
  fromId: string,
  toId: string
): { ok: boolean; active: boolean; msg: string } {
  const fromC = state.countries[fromId];
  const toC = state.countries[toId];
  if (!fromC || !toC || fromId === toId) {
    return { ok: false, active: false, msg: 'Geçersiz ülke.' };
  }
  const [relA] = ensurePairRelation(state, fromId, toId);
  if (relA.atWar) {
    return { ok: false, active: false, msg: `${toC.nameTR} ile savaş halindeyken ilişki geliştirilemez.` };
  }
  if (!fromC.activeEnvoyTargets) fromC.activeEnvoyTargets = [];
  const exists = fromC.activeEnvoyTargets.includes(toId);
  if (exists) {
    fromC.activeEnvoyTargets = fromC.activeEnvoyTargets.filter((id) => id !== toId);
    return { ok: true, active: false, msg: `${toC.nameTR} ile ilişki geliştirme görevi durduruldu.` };
  }
  if (fromC.activeEnvoyTargets.length >= 4) {
    return { ok: false, active: false, msg: 'Aynı anda en fazla 4 ülke ile aktif ilişki geliştirme yürütülebilir.' };
  }
  fromC.activeEnvoyTargets.push(toId);
  relA.lastEnvoyDay = state.day;
  return {
    ok: true,
    active: true,
    msg: `${toC.nameTR} nezdinde kalıcı diplomatik ilişki geliştirme başlatıldı (zamanla artacak).`,
  };
}

export function processDiplomacyDaily(state: GameState) {
  const currentYear = 1914 + Math.floor(state.day / 365);

  for (const c of Object.values(state.countries)) {
    if (c.isExileMode) continue;

    // Decay diplomatic incidents older than 18 months
    if (c.diplomaticIncidents && c.diplomaticIncidents.length > 0) {
      c.diplomaticIncidents = c.diplomaticIncidents.filter((inc) => state.day - inc.day < 540);
    }

    // Active relation improvement missions: gradual daily progress!
    if (c.activeEnvoyTargets && c.activeEnvoyTargets.length > 0) {
      const mods = getCountryModifiers(state, c);
      const leaderA = state.characters[c.leaderId];
      const dipStat = leaderA?.stats.diplomacy || 25;
      const dailyStep = Math.max(0.35, Math.min(1.15, 0.42 + mods.diplomacyBonus * 0.015 + dipStat * 0.004));
      const keptTargets: string[] = [];

      for (const targetId of c.activeEnvoyTargets) {
        const targetC = state.countries[targetId];
        if (!targetC || targetC.isExileMode) continue;
        const [relA, relB] = ensurePairRelation(state, c.id, targetId);
        if (relA.atWar || relA.score >= 100) continue;

        relA.score = +Math.min(100, relA.score + dailyStep).toFixed(2);
        relB.score = +Math.min(100, relB.score + dailyStep * 0.92).toFixed(2);
        relA.lastEnvoyDay = state.day;

        // Every 7 days, leaders also slowly build personal rapport
        if (state.day % 7 === 0 && leaderA) {
          const leaderB = state.characters[targetC.leaderId];
          if (leaderB && leaderB.isAlive) {
            adjustCharacterRelation(leaderA, leaderB, 2, 'Sürekli Diplomatik Temas', currentYear + 2);
          }
        }
        keptTargets.push(targetId);
      }
      c.activeEnvoyTargets = keptTargets;
    }
  }
}

export function evaluateDiplomaticProposal(
  state: GameState,
  fromId: string,
  toId: string,
  kind: 'nap' | 'alliance' | 'military_access' | 'coalition'
): { accepted: boolean; reason: string; score: number } {
  const fromC = state.countries[fromId];
  const toC = state.countries[toId];
  if (!fromC || !toC) return { accepted: false, reason: 'Ülke bulunamadı.', score: -100 };
  if (toC.isPlayer) return { accepted: true, reason: 'Oyuncu kararı.', score: 100 };

  const [relA, relB] = ensurePairRelation(state, fromId, toId);
  if (relA.atWar) return { accepted: false, reason: `${toC.nameTR} ile savaş halindesiniz.`, score: -100 };
  if (relA.embargo || relB.embargo) {
    return { accepted: false, reason: `${toC.nameTR} yürürlükteki ekonomik ambargo nedeniyle teklifi reddetti.`, score: -80 };
  }

  const mods = getCountryModifiers(state, fromC);
  const recentIncidents = (toC.diplomaticIncidents || []).filter(
    (inc) => inc.actorId === fromId && state.day - inc.day < 365
  );
  const incidentPenalty = recentIncidents.reduce((s, i) => s + i.penalty, 0);
  const recentTruce = relB.truceUntilDay > state.day;
  const sameGov = fromC.government === toC.government;
  const sameRel = fromC.religionId === toC.religionId;
  const opposingGov =
    (fromC.government === 'republic' && (toC.government === 'military_dict' || toC.government === 'absolute_monarchy')) ||
    (toC.government === 'republic' && (fromC.government === 'military_dict' || fromC.government === 'absolute_monarchy'));

  // Check if target is allied to someone we are currently at war with
  const atWarWithAlly = Object.entries(toC.relations).some(
    ([otherId, r]) => (r.allianceUntilDay || 0) > state.day && fromC.relations[otherId]?.atWar
  );
  if (atWarWithAlly) {
    return {
      accepted: false,
      reason: `${toC.nameTR}, müttefikiyle savaşta olduğunuz için teklifi kesin olarak reddetti.`,
      score: -60,
    };
  }

  let acceptScore = relB.score + mods.diplomacyBonus * 0.6;
  if (sameGov) acceptScore += 10;
  if (sameRel) acceptScore += 8;
  if (opposingGov) acceptScore -= 14;
  if (recentTruce) acceptScore -= 24;
  acceptScore -= incidentPenalty;
  acceptScore += Math.max(-35, Math.min(25, getHistoricalMemoryBias(toC, fromId) * 0.6));
  if (toC.aiPersonality === 'peaceful') acceptScore += 10;
  else if (toC.aiPersonality === 'mercantile' && kind === 'nap') acceptScore += 8;
  else if (toC.aiPersonality === 'expansionist' && kind === 'nap') acceptScore -= 10;
  else if (toC.aiPersonality === 'revanchist') acceptScore -= 8;

  // Power & leader personal relation factor
  const leaderA = state.characters[fromC.leaderId];
  const leaderB = state.characters[toC.leaderId];
  if (leaderA && leaderB) {
    const personal = leaderB.relations?.[leaderA.id] || 0;
    acceptScore += Math.round(personal * 0.25);
  }
  if (toC.globalRank <= 15 && fromC.globalRank > 45 && kind === 'alliance') {
    acceptScore -= 18; // Superpowers reluctant to entangle with much weaker states unless friendly
  }

  const requiredMap: Record<typeof kind, number> = {
    nap: 5,
    military_access: 28,
    alliance: 48,
    coalition: 12,
  };
  const required = requiredMap[kind];

  if (acceptScore < required) {
    const topInc = recentIncidents[recentIncidents.length - 1];
    const reasonParts: string[] = [];
    if (topInc) reasonParts.push(`yakın zamandaki "${topInc.label}" olayı`);
    if (recentTruce) reasonParts.push('henüz taze savaş/ateşkes geçmişi');
    if (opposingGov) reasonParts.push('yönetim ideolojisi uyuşmazlığı');
    if (relB.score < required) reasonParts.push(`yetersiz diplomatik ilişki (${Math.round(relB.score)})`);
    const reasonText = reasonParts.length > 0 ? reasonParts.join(', ') : 'ulusal çıkarlar ve güven eksikliği';
    return {
      accepted: false,
      reason: `${toC.nameTR} teklifi reddetti: ${reasonText} (Kabul Puanı: ${Math.round(acceptScore)} / Gerekli: ${required}).`,
      score: acceptScore,
    };
  }

  return { accepted: true, reason: 'Kabul edildi.', score: acceptScore };
}

export function sendDiplomaticEnvoy(
  state: GameState,
  fromId: string,
  toId: string,
  action: 'improve' | 'trade_pact' | 'nap' | 'alliance' | 'military_access' | 'sanction' | 'casus_belli' | 'break_pact'
): { ok: boolean; msg: string } {
  const fromC = state.countries[fromId];
  const toC = state.countries[toId];
  if (!fromC || !toC || fromId === toId) return { ok: false, msg: 'Geçersiz ülke.' };

  const [relA, relB] = ensurePairRelation(state, fromId, toId);

  if (action === 'improve') {
    const res = toggleRelationImprovement(state, fromId, toId);
    return { ok: res.ok, msg: res.msg };
  }

  if (action === 'nap') {
    const ev = evaluateDiplomaticProposal(state, fromId, toId, 'nap');
    if (!ev.accepted) return { ok: false, msg: ev.reason };
    relA.nonAggressionUntilDay = state.day + 365 * 4;
    relB.nonAggressionUntilDay = state.day + 365 * 4;
    relA.score = Math.min(100, relA.score + 8);
    relB.score = Math.min(100, relB.score + 8);
    return { ok: true, msg: `${toC.nameTR} ile 4 yıllık Saldırmazlık Paktı imzalandı.` };
  }

  if (action === 'alliance') {
    const ev = evaluateDiplomaticProposal(state, fromId, toId, 'alliance');
    if (!ev.accepted) return { ok: false, msg: ev.reason };
    relA.allianceUntilDay = state.day + 365 * 5;
    relB.allianceUntilDay = state.day + 365 * 5;
    relA.militaryAccess = true;
    relB.militaryAccess = true;
    return { ok: true, msg: `${toC.nameTR} ile Askeri İttifak kuruldu!` };
  }

  if (action === 'military_access') {
    const ev = evaluateDiplomaticProposal(state, fromId, toId, 'military_access');
    if (!ev.accepted) return { ok: false, msg: ev.reason };
    relA.militaryAccess = true;
    return { ok: true, msg: `${toC.nameTR} topraklarından askeri geçiş izni alındı.` };
  }

  if (action === 'sanction') {
    relA.embargo = true;
    if (!toC.sanctionedBy.includes(fromId)) toC.sanctionedBy.push(fromId);
    relA.score = Math.max(-100, relA.score - 25);
    relB.score = Math.max(-100, relB.score - 25);
    recordDiplomaticIncident(state, toId, fromId, 'sanction', 20, 'Ekonomik ambargo');
    return { ok: true, msg: `${toC.nameTR} üzerine ekonomik yaptırım ve ambargo uygulandı.` };
  }

  if (action === 'casus_belli') {
    if (fromC.economy.treasury < 2000) return { ok: false, msg: 'Savaş sebebi üretmek için 2.000 bütçe gerekir.' };
    fromC.economy.treasury -= 2000;
    relA.casusBelliUntilDay = state.day + 365 * 2;
    relA.score = Math.max(-100, relA.score - 20);
    recordDiplomaticIncident(state, toId, fromId, 'casus_belli', 18, 'Savaş sebebi kışkırtması');
    return { ok: true, msg: `${toC.nameTR} aleyhine meşru Savaş Sebebi (Casus Belli) oluşturuldu.` };
  }

  if (action === 'break_pact') {
    relA.allianceUntilDay = 0;
    relB.allianceUntilDay = 0;
    relA.nonAggressionUntilDay = 0;
    relB.nonAggressionUntilDay = 0;
    fromC.legitimacy = Math.max(0, fromC.legitimacy - 8);
    recordDiplomaticIncident(state, toId, fromId, 'broken_pact', 26, 'Tek taraflı pakt feshi');
    recordHistoricalMemory(toC, fromId, 'broken_treaty', `${fromC.nameTR} paktı bozdu`, -22, state.day);
    return { ok: true, msg: `${toC.nameTR} ile paktlar tek taraflı feshedildi.` };
  }

  return { ok: true, msg: 'Diplomatik nota iletildi.' };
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
    recordDiplomaticIncident(state, defenderId, attackerId, 'truce_broken', 40, 'Barış/saldırmazlık antlaşması ihlali');
    recordHistoricalMemory(def, attackerId, 'broken_treaty', `${atk.nameTR} ateşkes/saldırmazlık paktını bozdu`, -35, state.day);
  } else {
    recordDiplomaticIncident(state, defenderId, attackerId, 'war_aggression', 25, 'Silahlı saldırı');
    recordHistoricalMemory(def, attackerId, 'occupation', `${atk.nameTR} savaş başlattı`, -18, state.day);
  }

  // Stop any active envoy relation improvement missions between warring parties
  atk.activeEnvoyTargets = (atk.activeEnvoyTargets || []).filter((id) => id !== defenderId);
  def.activeEnvoyTargets = (def.activeEnvoyTargets || []).filter((id) => id !== attackerId);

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
  recordDiplomaticIncident(state, targetCountryId, ownerId, 'failed_coup', 38, 'Deşifre olan darbe girişimi');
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
    // Split in two! Pick a contiguous half of target provinces (away from target's capital) for the new state
    const targetProvs = Object.values(state.provinces).filter((p) => p.owner === targetCountryId);
    const capProv = targetProvs.find((p) => p.isCapital) || targetProvs[0];
    const nonCap = targetProvs.filter((p) => p.id !== capProv?.id);
    const splitCount = Math.max(1, Math.floor(targetProvs.length / 2));

    let splitProvs: typeof targetProvs = [];
    if (nonCap.length > 0) {
      // Seed BFS from province farthest from target capital so the partition is clean & contiguous
      const seedProv = [...nonCap].sort(
        (a, b) =>
          Math.hypot(b.cx - (capProv?.cx || 0), b.cy - (capProv?.cy || 0)) -
          Math.hypot(a.cx - (capProv?.cx || 0), a.cy - (capProv?.cy || 0))
      )[0];
      const seen = new Set<number>([seedProv.id]);
      splitProvs.push(seedProv);
      const queue = [...seedProv.neighbors];
      while (splitProvs.length < splitCount && queue.length > 0) {
        const nid = queue.shift()!;
        if (seen.has(nid)) continue;
        seen.add(nid);
        const np = nonCap.find((p) => p.id === nid);
        if (np) {
          splitProvs.push(np);
          queue.push(...np.neighbors);
        }
      }
      for (const p of nonCap) {
        if (splitProvs.length >= splitCount) break;
        if (!seen.has(p.id)) {
          splitProvs.push(p);
          seen.add(p.id);
        }
      }
    } else if (targetProvs.length > 0) {
      splitProvs = targetProvs.slice(Math.floor(targetProvs.length / 2));
    }

    const sortedSplit = [...splitProvs].sort((a, b) => b.population - a.population);
    const pupCapProv = sortedSplit[0];
    const pupPop = splitProvs.reduce((s, p) => s + p.population, 0);
    const shareRatio = targetProvs.length > 0 ? splitProvs.length / targetProvs.length : 0.5;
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
      capital: pupCapProv?.name || target.capital,
      population: Math.max(100000, pupPop || Math.round(target.population * shareRatio)),
      areaKm2: Math.max(1000, Math.round(target.areaKm2 * shareRatio)),
      initialProvinceCount: Math.max(1, splitProvs.length),
      basePowerScore: target.basePowerScore ? Math.round(target.basePowerScore * shareRatio) : undefined,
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
      p.isCapital = pupCapProv ? p.id === pupCapProv.id : false;
    }
    const targetRemaining = Object.values(state.provinces).filter((p) => p.owner === targetCountryId);
    if (targetRemaining.length > 0) {
      if (!targetRemaining.some((p) => p.isCapital)) {
        const fallbackCap = [...targetRemaining].sort((a, b) => b.population - a.population)[0];
        fallbackCap.isCapital = true;
        target.capital = fallbackCap.name;
      }
      target.population = Math.max(100000, targetRemaining.reduce((s, p) => s + p.population, 0));
      target.areaKm2 = Math.max(1000, Math.round(target.areaKm2 * (1 - shareRatio)));
    }
    if (owner) owner.relations[pupId] = { ...state.countries[pupId].relations[ownerId] };
    recomputeGlobalRanks(state);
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

// === KOALİSYON SİSTEMİ ===

export function createCoalition(
  state: GameState,
  founderId: string,
  targetId: string,
  customName?: string
): { ok: boolean; msg: string; coalitionId?: string } {
  const founder = state.countries[founderId];
  const target = state.countries[targetId];
  if (!founder || !target || founderId === targetId) {
    return { ok: false, msg: 'Geçersiz koalisyon hedefi.' };
  }
  if (founder.isOppositionMode || founder.isExileMode) {
    return { ok: false, msg: 'Koalisyon kurmak için iktidarda olmalısınız.' };
  }
  if (!state.coalitions) state.coalitions = [];

  const existing = state.coalitions.find((co) => co.targetCountryId === targetId && !co.activeWarId);
  if (existing) {
    return joinCoalition(state, founderId, existing.id);
  }

  const colId = `COAL_${state.day}_${founderId}_${targetId}`;
  const colName = customName?.trim() || `${target.nameTR} Karşıtı Güvenlik Koalisyonu`;
  const coal: Coalition = {
    id: colId,
    name: colName,
    leaderCountryId: founderId,
    targetCountryId: targetId,
    memberIds: [founderId],
    createdDay: state.day,
  };
  state.coalitions.push(coal);
  const [relA, relB] = ensurePairRelation(state, founderId, targetId);
  relA.score = Math.max(-100, relA.score - 15);
  relB.score = Math.max(-100, relB.score - 15);

  state.news.unshift({
    id: `n_coal_${state.day}_${colId}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'diplomacy',
    isHeadline: true,
    title: `KOALİSYON KURULDU: ${colName}`,
    body: `${founder.nameTR}, ${target.nameTR} etkisini dengelemek için uluslararası bir koalisyon başlattı.`,
    countryId: founderId,
  });

  return { ok: true, coalitionId: colId, msg: `${colName} kuruldu! Ülkeleri davet edebilirsiniz.` };
}

export function joinCoalition(
  state: GameState,
  countryId: string,
  coalitionId: string
): { ok: boolean; msg: string } {
  if (!state.coalitions) state.coalitions = [];
  const coal = state.coalitions.find((c) => c.id === coalitionId);
  const c = state.countries[countryId];
  if (!coal || !c) return { ok: false, msg: 'Koalisyon bulunamadı.' };
  if (countryId === coal.targetCountryId) {
    return { ok: false, msg: 'Hedef ülke kendi karşıtı koalisyona katılamaz.' };
  }
  if (coal.memberIds.includes(countryId)) {
    return { ok: false, msg: `${c.nameTR} zaten bu koalisyonun üyesi.` };
  }
  coal.memberIds.push(countryId);
  return { ok: true, msg: `${c.nameTR}, ${coal.name} koalisyonuna katıldı.` };
}

export function leaveCoalition(
  state: GameState,
  countryId: string,
  coalitionId: string
): { ok: boolean; msg: string } {
  if (!state.coalitions) return { ok: false, msg: 'Koalisyon bulunamadı.' };
  const coal = state.coalitions.find((c) => c.id === coalitionId);
  if (!coal) return { ok: false, msg: 'Koalisyon bulunamadı.' };
  coal.memberIds = coal.memberIds.filter((id) => id !== countryId);
  if (coal.memberIds.length === 0) {
    state.coalitions = state.coalitions.filter((c) => c.id !== coalitionId);
  } else if (coal.leaderCountryId === countryId) {
    coal.leaderCountryId = coal.memberIds[0];
  }
  return { ok: true, msg: `${coal.name} koalisyonundan ayrıldınız.` };
}

export function inviteToCoalition(
  state: GameState,
  inviterId: string,
  guestId: string,
  coalitionId: string
): { ok: boolean; msg: string } {
  if (!state.coalitions) return { ok: false, msg: 'Koalisyon bulunamadı.' };
  const coal = state.coalitions.find((c) => c.id === coalitionId);
  const guest = state.countries[guestId];
  const target = coal ? state.countries[coal.targetCountryId] : null;
  if (!coal || !guest || !target) return { ok: false, msg: 'Koalisyon veya davet edilecek ülke yok.' };
  if (guestId === coal.targetCountryId) return { ok: false, msg: 'Hedef ülke davet edilemez.' };
  if (coal.memberIds.includes(guestId)) return { ok: false, msg: `${guest.nameTR} zaten koalisyon üyesi.` };

  if (!guest.isPlayer) {
    const ev = evaluateDiplomaticProposal(state, inviterId, guestId, 'coalition');
    const relToTarget = guest.relations[coal.targetCountryId]?.score ?? 0;
    const isTargetAlly = (guest.relations[coal.targetCountryId]?.allianceUntilDay || 0) > state.day;
    if (isTargetAlly) {
      return { ok: false, msg: `${guest.nameTR}, ${target.nameTR} ile müttefik olduğu için koalisyon davetini reddetti.` };
    }
    const coalitionDesire = ev.score - relToTarget * 0.6 + (coal.targetCountryId === state.playerCountryId ? 10 : 0);
    if (!ev.accepted && coalitionDesire < 14) {
      return {
        ok: false,
        msg: `${guest.nameTR} koalisyon davetini reddetti (${target.nameTR} ile ilişki: ${Math.round(relToTarget)}).`,
      };
    }
  }

  coal.memberIds.push(guestId);
  return { ok: true, msg: `${guest.nameTR}, ${coal.name} koalisyonuna katıldı!` };
}

export function launchCoalitionWar(
  state: GameState,
  leaderId: string,
  coalitionId: string
): { ok: boolean; msg: string; warId?: string } {
  if (!state.coalitions) return { ok: false, msg: 'Koalisyon bulunamadı.' };
  const coal = state.coalitions.find((c) => c.id === coalitionId);
  if (!coal) return { ok: false, msg: 'Koalisyon bulunamadı.' };
  if (coal.leaderCountryId !== leaderId && !coal.memberIds.includes(leaderId)) {
    return { ok: false, msg: 'Bu koalisyonun savaş başlatma yetkisi yok.' };
  }
  const target = state.countries[coal.targetCountryId];
  if (!target || target.isExileMode) return { ok: false, msg: 'Koalisyon hedefi geçersiz.' };

  const activeMembers = coal.memberIds.filter(
    (id) => state.countries[id] && !state.countries[id].isExileMode && !state.countries[id].isOppositionMode
  );
  if (activeMembers.length === 0) return { ok: false, msg: 'Savaşa hazır koalisyon üyesi yok.' };

  // Pull target's direct allies into defenders too
  const defenders = [target.id];
  for (const [otherId, rel] of Object.entries(target.relations)) {
    if (
      (rel.allianceUntilDay || 0) > state.day &&
      !activeMembers.includes(otherId) &&
      state.countries[otherId] &&
      !state.countries[otherId].isExileMode
    ) {
      defenders.push(otherId);
    }
  }

  for (const aId of activeMembers) {
    const aC = state.countries[aId];
    if (!aC) continue;
    aC.legitimacy = Math.max(0, aC.legitimacy - 2);
    for (const dId of defenders) {
      const [rA, rB] = ensurePairRelation(state, aId, dId);
      rA.score = -100;
      rB.score = -100;
      rA.atWar = true;
      rB.atWar = true;
      rA.embargo = true;
      rB.embargo = true;
      rA.allianceUntilDay = 0;
      rB.allianceUntilDay = 0;
      rA.nonAggressionUntilDay = 0;
      rB.nonAggressionUntilDay = 0;
      rA.truceUntilDay = 0;
      rB.truceUntilDay = 0;
    }
  }

  const warId = `WAR_COAL_${state.day}_${coal.id}`;
  state.wars[warId] = {
    id: warId,
    name: `${coal.name} Savaşı`,
    justification: 'ideological',
    attackers: activeMembers,
    defenders,
    startDay: state.day,
    warScore: 0,
    attackerCasualties: 0,
    defenderCasualties: 0,
    attackerBattlesWon: 0,
    defenderBattlesWon: 0,
  };
  coal.activeWarId = warId;

  state.news.unshift({
    id: `n_coalwar_${state.day}_${coal.id}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'war',
    isHeadline: true,
    title: `KOALİSYON SAVAŞI PATLAK VERDİ: ${coal.name}!`,
    body: `${activeMembers.length} ülkeden oluşan ${coal.name}, ${target.nameTR} devletine karşı ortak askerî harekât başlattı.`,
    countryId: leaderId,
  });

  return {
    ok: true,
    warId,
    msg: `${coal.name} (${activeMembers.length} ülke) ${target.nameTR} karşısında ortak savaş başlattı!`,
  };
}

