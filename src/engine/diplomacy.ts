import {
  Coalition,
  DiplomaticActionDescriptor,
  DiplomaticActionId,
  DiplomaticRelation,
  DiplomaticStateSummary,
  GameState,
  GovernmentType,
  NewsItem,
  Ultimatum,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { formatCurrencyAmount } from './currency';
import { generateRandomDNA } from '../visuals/portrait';
import { getCountryModifiers, recomputeGlobalRanks } from './state';
import { adjustCharacterRelation } from './relations';
import { getHistoricalMemoryBias, recordHistoricalMemory } from './worldSystems';
import { splitCountryContiguous } from './countrySplit';
import { cancelAgreementsOnWarOrEmbargo, terminateAgreement } from './internationalTrade';
import { bumpVisibilityRevision } from './unitVisibility';
import { getScenarioYearFromState } from './construction';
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
  const currentYear = getScenarioYearFromState(state);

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
        relA.improvingProgress = Math.min(100, Math.round(((relA.improvingProgress || 0) + 4) % 100));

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

    // Gradual Casus Belli fabrication, NAP 30-day notice expiry, and 15-day military access withdrawal
    for (const [targetId, relA] of Object.entries(c.relations || {})) {
      const targetC = state.countries[targetId];
      if (!targetC) continue;
      const relB = targetC.relations?.[c.id];

      // Casus belli fabrication (~30 days)
      if (((relA.cbBuildProgress || 0) > 0 || (relA.cbTargetStartDay || 0) > 0) && (relA.cbBuildProgress || 0) < 100) {
        relA.cbBuildProgress = Math.min(100, +(Number(relA.cbBuildProgress || 0) + 3.4).toFixed(1));
        if (relA.cbBuildProgress >= 100) {
          relA.cbTargetStartDay = 0;
          relA.cbBuildProgress = 0;
          relA.casusBelliUntilDay = state.day + 365 * 2;
          relA.score = Math.max(-100, relA.score - 12);
          recordDiplomaticIncident(state, targetId, c.id, 'casus_belli', 16, 'Savaş sebebi dosyası tamamlandı');
          if (c.isPlayer || targetC.isPlayer) {
            state.news.unshift({
              id: `n_cb_ready_${state.day}_${c.id}_${targetId}`,
              day: state.day,
              dateStr: formatGameDate(state),
              category: 'diplomacy',
              title: `Savaş Sebebi Hazır: ${c.nameTR} -> ${targetC.nameTR}`,
              body: `${c.nameTR}, ${targetC.nameTR} aleyhine meşru Casus Belli dosyasını tamamladı (2 yıl geçerli).`,
              countryId: c.id,
            });
          }
        }
      }

      // 30-day NAP termination notice completion
      if (relA.napNoticeUntilDay && state.day >= relA.napNoticeUntilDay) {
        relA.napNoticeUntilDay = 0;
        relA.nonAggressionUntilDay = 0;
        if (relB) {
          relB.napNoticeUntilDay = 0;
          relB.nonAggressionUntilDay = 0;
        }
        recordDiplomaticHistory(state, c.id, targetId, 'break_nap', `${c.nameTR} — 30 günlük ihbar süresi doldu, Saldırmazlık Paktı resmen sona erdi.`);
        if (c.isPlayer || targetC.isPlayer) {
          state.news.unshift({
            id: `n_nap_end_${state.day}_${c.id}_${targetId}`,
            day: state.day,
            dateStr: formatGameDate(state),
            category: 'diplomacy',
            title: `Saldırmazlık Paktı Sona Erdi`,
            body: `${c.nameTR} ile ${targetC.nameTR} arasındaki Saldırmazlık Paktı, 30 günlük ihbar süresinin ardından yürürlükten kalktı.`,
            countryId: c.id,
          });
        }
      }

      // 15-day military access withdrawal grace expiry -> expel remaining foreign armies to nearest home province
      if (relA.accessWithdrawalUntilDay && state.day >= relA.accessWithdrawalUntilDay) {
        relA.accessWithdrawalUntilDay = 0;
        const homeCap =
          Object.values(state.provinces).find((p) => p.owner === targetId && p.isCapital) ||
          Object.values(state.provinces).find((p) => p.owner === targetId);
        if (homeCap) {
          for (const a of Object.values(state.armies)) {
            if (a.ownerId !== targetId) continue;
            const ap = state.provinces[a.provinceId];
            if (ap && ap.owner === c.id && !ap.occupiedBy) {
              a.provinceId = homeCap.id;
              a.targetProvinceId = null;
              a.routeQueue = [];
              a.moveProgress = 0;
            }
          }
        }
        recordDiplomaticHistory(state, c.id, targetId, 'revoke_access', `${targetC.nameTR} birliklerinin 15 günlük çekilme süresi tamamlandı.`);
      }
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
    cancelAgreementsOnWarOrEmbargo(state, fromId, toId, `${fromC.nameTR} ekonomik yaptırım uyguladığı için anlaşmalar iptal edildi.`);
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
    | 'regime_change'
    | 'water_drought';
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
    id: 'water_drought',
    nameTR: 'Su Krizi & Kuraklık Çatışması',
    descTR: 'Aktif kuraklık döneminde su kaynakları ve baraj havzalarını güvenceye almak için açılır.',
    legitimacyDelta: -3,
    globalRelationDelta: -6,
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
    | 'regime_change'
    | 'water_drought' = 'territory_claim'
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

  // Stop any active envoy relation improvement missions & agreements between warring parties
  atk.activeEnvoyTargets = (atk.activeEnvoyTargets || []).filter((id) => id !== defenderId);
  def.activeEnvoyTargets = (def.activeEnvoyTargets || []).filter((id) => id !== attackerId);
  cancelAgreementsOnWarOrEmbargo(state, attackerId, defenderId, `${atk.nameTR} ile ${def.nameTR} arasında savaş çıktığı için anlaşmalar iptal edildi.`);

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
    const isBullyAttack = atk.powerScore > Math.max(100, def.powerScore * 3.0) && !hasCasusBelli;
    let delta = justMeta.globalRelationDelta;
    if (brokeTruce || brokeNap) delta -= 28;
    if (alliedToDef) delta -= 18;
    if (isBullyAttack && other.globalRank <= 25 && (other.relations[attackerId]?.allianceUntilDay || 0) <= state.day) {
      delta -= 14;
    }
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
      // Anti-Steamroll Great-Power Guarantee: if an aggressive superpower attacks a tiny state, major rivals can embargo or step in
      if (
        isBullyAttack &&
        other.globalRank <= 12 &&
        (other.relations[attackerId]?.score ?? 0) <= -30 &&
        !atk.sanctionedBy.includes(other.id) &&
        Math.random() < 0.35
      ) {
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

  bumpVisibilityRevision(state);
  recordDiplomaticHistory(state, attackerId, defenderId, 'declare_war', `${atk.nameTR}, ${def.nameTR} devletine "${justMeta.nameTR}" gerekçesiyle savaş ilan etti.`);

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
    return {
      ok: false,
      success: false,
      msg: `En az ${formatCurrencyAmount(cost, owner, { lang: 'tr' })} bütçe gerekli.`,
    };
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
  }
  if (mode === 'split' && target) {
    const splitRes = splitCountryContiguous(state, targetCountryId, {
      newCountryId: pupId,
      name: config.name || `Doğu ${target.nameTR}`,
      nameEN: config.name || `East ${target.nameEN}`,
      color: config.color || '#14b8a6',
      government: config.government,
      religionId: config.religionId,
      partyName: config.partyName,
      leaderName: chosenLeader,
      leaderCharId: puppetCharId,
      sponsorId: ownerId,
      makeVassal: true,
      targetRatio: 0.48,
    });
    if (!splitRes.ok) {
      // Fallback: if single-province microstate cannot be split in two, transform regime in place
      target.nameTR = config.name || target.nameTR;
      target.nameEN = config.name || target.nameEN;
      target.government = config.government;
      target.religionId = config.religionId;
      target.color = config.color || '#14b8a6';
      target.leaderId = puppetCharId;
      target.vassalOf = ownerId;
    }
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

  bumpVisibilityRevision(state);

  return {
    ok: true,
    warId,
    msg: `${coal.name} (${activeMembers.length} ülke) ${target.nameTR} karşısında ortak savaş başlattı!`,
  };
}

// === CONTEXT-AWARE DIPLOMACY STATE, ACTIONS & LIFECYCLE ===

export function recordDiplomaticHistory(
  state: GameState,
  actorId: string,
  targetId: string,
  action: string,
  summary: string
): void {
  if (!state.diplomaticHistory) state.diplomaticHistory = [];
  state.diplomaticHistory.unshift({
    id: `DH_${state.day}_${actorId}_${targetId}_${Math.random().toString(36).slice(2, 6)}`,
    day: state.day,
    dateStr: formatGameDate(state),
    actorId,
    targetId,
    action,
    summary,
  });
  if (state.diplomaticHistory.length > 120) {
    state.diplomaticHistory.length = 120;
  }
}

export function getDiplomaticState(
  state: GameState,
  actorId: string,
  targetId: string
): DiplomaticStateSummary {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  const relA = actor?.relations?.[targetId];
  const relB = target?.relations?.[actorId];

  const allianceUntil = Math.max(relA?.allianceUntilDay || 0, relB?.allianceUntilDay || 0);
  const napUntil = Math.max(relA?.nonAggressionUntilDay || 0, relB?.nonAggressionUntilDay || 0);
  const napNoticeUntil = Math.max(relA?.napNoticeUntilDay || 0, relB?.napNoticeUntilDay || 0);
  const truceUntil = Math.max(relA?.truceUntilDay || 0, relB?.truceUntilDay || 0);
  const accessWithdrawalUntil = Math.max(relA?.accessWithdrawalUntilDay || 0, relB?.accessWithdrawalUntilDay || 0);

  const accessGiven = Boolean(relA?.militaryAccessGiven ?? relB?.militaryAccessReceived ?? relA?.militaryAccess);
  const accessReceived = Boolean(relA?.militaryAccessReceived ?? relB?.militaryAccessGiven ?? relB?.militaryAccess);

  const hasMilitaryBase = Boolean(
    (state.agreements || []).some(
      (ag) =>
        ag.status === 'active' &&
        ag.type === 'military_base' &&
        ((ag.fromCountryId === actorId && ag.toCountryId === targetId) ||
          (ag.fromCountryId === targetId && ag.toCountryId === actorId))
    )
  );

  const ultimatumPending = Boolean(
    (state.ultimatums || []).some(
      (u) =>
        (u.fromCountryId === actorId && u.toCountryId === targetId) ||
        (u.fromCountryId === targetId && u.toCountryId === actorId)
    )
  );

  return {
    score: Math.round(relA?.score ?? 0),
    atWar: Boolean(relA?.atWar || relB?.atWar),
    hasAlliance: allianceUntil > state.day,
    allianceDaysLeft: Math.max(0, allianceUntil - state.day),
    hasNap: napUntil > state.day,
    napDaysLeft: Math.max(0, napUntil - state.day),
    napNoticeDaysLeft: napNoticeUntil > state.day ? napNoticeUntil - state.day : 0,
    hasTruce: truceUntil > state.day,
    truceDaysLeft: Math.max(0, truceUntil - state.day),
    accessGiven,
    accessReceived,
    accessWithdrawalDaysLeft: accessWithdrawalUntil > state.day ? accessWithdrawalUntil - state.day : 0,
    sanctionedByMe: Boolean(relA?.embargo || target?.sanctionedBy?.includes(actorId)),
    armsEmbargoByMe: Boolean(actor?.armsEmbargoes?.includes(targetId)),
    improvingActive: Boolean(actor?.activeEnvoyTargets?.includes(targetId)),
    improvingProgress: Math.round(relA?.improvingProgress || 0),
    cbActive: Boolean((relA?.casusBelliUntilDay || 0) > state.day),
    cbProgress: Math.round(relA?.cbBuildProgress || 0),
    cbBuilding: Boolean((relA?.cbBuildProgress || 0) > 0 || (relA?.cbTargetStartDay || 0) > 0),
    ultimatumPending,
    hasMilitaryBase,
    isMyVassal: target?.vassalOf === actorId,
    isMyOverlord: actor?.vassalOf === targetId,
  };
}

export function getDiplomacyActions(
  state: GameState,
  actorId: string,
  targetId: string,
  _context: 'general' | 'military' | 'agreements' | 'council' = 'general'
): DiplomaticActionDescriptor[] {
  if (!actorId || !targetId || actorId === targetId) return [];
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) return [];

  const ds = getDiplomaticState(state, actorId, targetId);
  const actions: DiplomaticActionDescriptor[] = [];

  if (ds.atWar) {
    actions.push({
      id: 'propose_peace',
      labelKey: 'dipActProposePeace',
      fallbackLabel: 'Barış Görüşmesi / Masası',
      variant: 'success',
    });
    if (!ds.sanctionedByMe) {
      actions.push({
        id: 'impose_sanction',
        labelKey: 'dipActSanction',
        fallbackLabel: 'Ekonomik Yaptırım Uygula',
        variant: 'warning',
      });
    }
    return actions;
  }

  // 1. Relations improvement toggle
  if (ds.improvingActive) {
    actions.push({
      id: 'stop_improve_relations',
      labelKey: 'dipActStopImprove',
      fallbackLabel: 'İlişki Geliştirmeyi Durdur',
      variant: 'secondary',
      progressPct: ds.improvingProgress,
    });
  } else {
    actions.push({
      id: 'improve_relations',
      labelKey: 'dipActImprove',
      fallbackLabel: 'İlişki Geliştir',
      variant: 'primary',
      disabled: ds.sanctionedByMe,
      disabledReason: ds.sanctionedByMe ? 'Aktif ekonomik yaptırım varken elçi gönderilemez.' : undefined,
    });
  }

  // 2. Non-Aggression Pact
  if (ds.hasNap) {
    const noticeActive = ds.napNoticeDaysLeft > 0;
    actions.push({
      id: 'break_nap',
      labelKey: 'dipActBreakNap',
      fallbackLabel: noticeActive ? `Saldırmazlık İhbarı (${ds.napNoticeDaysLeft}g)` : 'Saldırmazlık Paktını Feshet',
      variant: 'warning',
      disabled: noticeActive,
      disabledReason: noticeActive ? `30 günlük fesih ihbar süresi işliyor (${ds.napNoticeDaysLeft} gün kaldı).` : undefined,
      requiresConfirm: true,
      confirmTitle: `${target.nameTR} — Saldırmazlık Paktı Feshi`,
      confirmPreview: [
        '30 günlük resmi fesih ihbarı başlatılır.',
        'İlişkiler -18 düşer; ihbar süresince saldırı durumunda ağır ihlal cezası sürer.',
      ],
    });
  } else {
    actions.push({
      id: 'propose_nap',
      labelKey: 'dipActProposeNap',
      fallbackLabel: 'Saldırmazlık Paktı Öner',
      variant: 'secondary',
      disabled: ds.sanctionedByMe || ds.score < -45,
      disabledReason: ds.sanctionedByMe
        ? 'Önce ekonomik yaptırımı kaldırmalısınız.'
        : ds.score < -45
          ? 'Saldırmazlık paktı için ilişki en az -45 olmalıdır.'
          : undefined,
    });
  }

  // 3. Alliance
  if (ds.hasAlliance) {
    actions.push({
      id: 'break_alliance',
      labelKey: 'dipActBreakAlliance',
      fallbackLabel: 'İttifaktan Ayrıl',
      variant: 'danger',
      requiresConfirm: true,
      confirmTitle: `${target.nameTR} — İttifakı Sonlandır`,
      confirmPreview: [
        'Askeri ittifak ve otomatik askeri geçiş derhal sona erer.',
        'Erken tek taraflı fesihte Meşruiyet -6, İlişki -28, Güvenilirlik azalır.',
      ],
    });
  } else {
    actions.push({
      id: 'propose_alliance',
      labelKey: 'dipActProposeAlliance',
      fallbackLabel: 'İttifak Kur',
      variant: 'success',
      disabled: ds.sanctionedByMe || ds.score < 20,
      disabledReason: ds.sanctionedByMe
        ? 'Ekonomik yaptırım altındaki ülkeyle ittifak kurulamaz.'
        : ds.score < 20
          ? 'İttifak için ilişki skoru en az +20 olmalıdır.'
          : undefined,
    });
  }

  // 4. Two-way Military Access (Received vs Given)
  if (!ds.hasAlliance) {
    if (ds.accessReceived) {
      actions.push({
        id: 'renounce_access',
        labelKey: 'dipActRenounceAccess',
        fallbackLabel: 'Aldığım Geçiş İzninden Vazgeç',
        variant: 'secondary',
        requiresConfirm: true,
        confirmTitle: 'Askeri Geçiş İzninden Vazgeç',
        confirmPreview: ['Birlikleriniz 15 gün içinde sınırı terk etmelidir.'],
      });
    } else {
      actions.push({
        id: 'request_access',
        labelKey: 'dipActRequestAccess',
        fallbackLabel: 'Askeri Geçiş İste',
        variant: 'secondary',
        disabled: ds.sanctionedByMe,
        disabledReason: ds.sanctionedByMe ? 'Yaptırım yürürlükteyken geçiş izni istenemez.' : undefined,
      });
    }

    if (ds.accessGiven) {
      actions.push({
        id: 'revoke_access',
        labelKey: 'dipActRevokeAccess',
        fallbackLabel: ds.accessWithdrawalDaysLeft > 0 ? `Çekilme Süresi (${ds.accessWithdrawalDaysLeft}g)` : 'Verdiğim Geçiş İznini İptal Et',
        variant: 'warning',
        disabled: ds.accessWithdrawalDaysLeft > 0,
        disabledReason: ds.accessWithdrawalDaysLeft > 0 ? '15 günlük geri çekilme penceresi aktif.' : undefined,
        requiresConfirm: true,
        confirmTitle: `${target.nameTR} Geçiş İznini İptal Et`,
        confirmPreview: ['Yabancı birliklere topraklarınızdan çıkış için 15 gün tanınır.'],
      });
    } else {
      actions.push({
        id: 'grant_access',
        labelKey: 'dipActGrantAccess',
        fallbackLabel: 'Askeri Geçiş İzni Ver',
        variant: 'secondary',
      });
    }
  }

  // 5. Economic Sanctions & Arms Embargo
  if (ds.sanctionedByMe) {
    actions.push({
      id: 'lift_sanction',
      labelKey: 'dipActLiftSanction',
      fallbackLabel: 'Yaptırımı Kaldır',
      variant: 'secondary',
      requiresConfirm: true,
      confirmTitle: 'Ekonomik Yaptırımı Kaldır',
      confirmPreview: ['Ticari kısıtlamalar kalkar ve ilişkiler +10 iyileşir.'],
    });
  } else {
    actions.push({
      id: 'impose_sanction',
      labelKey: 'dipActImposeSanction',
      fallbackLabel: 'Yaptırım Uygula',
      variant: 'warning',
      disabled: ds.hasAlliance,
      disabledReason: ds.hasAlliance ? 'Müttefik ülkeye ekonomik yaptırım konulamaz; önce ittifakı sonlandırın.' : undefined,
      requiresConfirm: true,
      confirmTitle: `${target.nameTR} — Ekonomik Yaptırım`,
      confirmPreview: ['Aktif ticaret anlaşmaları askıya alınır/iptal olur.', 'İlişkiler -25 düşer.'],
    });
  }

  if (ds.armsEmbargoByMe) {
    actions.push({
      id: 'lift_arms_embargo',
      labelKey: 'dipActLiftArmsEmbargo',
      fallbackLabel: 'Silah Ambargosunu Kaldır',
      variant: 'secondary',
    });
  } else {
    actions.push({
      id: 'impose_arms_embargo',
      labelKey: 'dipActImposeArmsEmbargo',
      fallbackLabel: 'Silah Ambargosu Koy',
      variant: 'warning',
    });
  }

  // 6. Military Base Agreement quick close
  if (ds.hasMilitaryBase) {
    actions.push({
      id: 'close_military_base',
      labelKey: 'dipActCloseBase',
      fallbackLabel: 'Askeri Üssü Kapat',
      variant: 'warning',
      requiresConfirm: true,
      confirmTitle: 'Askeri Üs Antlaşmasını Sonlandır',
      confirmPreview: ['Üs kira ödemeleri ve konuşlanma hakkı sona erer.'],
    });
  }

  // 7. Casus Belli gradual build / cancel
  if (ds.cbBuilding) {
    actions.push({
      id: 'cancel_cb',
      labelKey: 'dipActCancelCb',
      fallbackLabel: `Savaş Sebebini İptal Et (%${ds.cbProgress})`,
      variant: 'secondary',
      progressPct: ds.cbProgress,
    });
  } else if (!ds.cbActive) {
    actions.push({
      id: 'build_cb',
      labelKey: 'dipActBuildCb',
      fallbackLabel: 'Savaş Sebebi Üret (30g)',
      variant: 'warning',
      disabled: ds.hasAlliance || ds.hasNap,
      disabledReason: ds.hasAlliance || ds.hasNap ? 'İttifak veya Saldırmazlık Paktı varken savaş sebebi üretilemez.' : undefined,
    });
  }

  // 8. War Declaration (locked cleanly when alliance or NAP is active!)
  actions.push({
    id: 'declare_war',
    labelKey: 'dipActDeclareWar',
    fallbackLabel: 'Savaş İlan Et',
    variant: 'danger',
    disabled: ds.hasAlliance || ds.hasNap || ds.isMyOverlord,
    disabledReason: ds.hasAlliance
      ? 'Müttefike savaş açılamaz: önce İttifaktan Ayrılmalısınız.'
      : ds.hasNap
        ? 'Saldırmazlık Paktı yürürlükteyken savaş açılamaz: önce paktı feshedin.'
        : ds.isMyOverlord
          ? 'Derebeyinize doğrudan savaş açmak için bağımsızlık ilan edin.'
          : undefined,
    requiresConfirm: true,
    confirmTitle: `${target.nameTR} Devletine Savaş İlanı`,
    confirmPreview: [
      ds.hasTruce ? 'DİKKAT: Ateşkes ihlali (-24 Meşruiyet, ağır diplomatik tepki)!' : 'Tüm aktif anlaşmalar ve ticaret hatları kesilir.',
      ds.cbActive ? 'Geçerli Casus Belli mevcut: Meşruiyet kaybı %70 azalır.' : 'Casus Belli yok: Ekstra Meşruiyet ve dünya tepkisi oluşur.',
    ],
  });

  return actions;
}

export function establishTreaty(
  state: GameState,
  actorId: string,
  targetId: string,
  kind: 'nap' | 'alliance' | 'request_access' | 'grant_access'
): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Geçersiz ülke.' };
  const [relA, relB] = ensurePairRelation(state, actorId, targetId);

  if (kind === 'nap') {
    const res = sendDiplomaticEnvoy(state, actorId, targetId, 'nap');
    if (res.ok) {
      relA.napNoticeUntilDay = 0;
      relB.napNoticeUntilDay = 0;
      recordDiplomaticHistory(state, actorId, targetId, 'propose_nap', `${actor.nameTR} ve ${target.nameTR} Saldırmazlık Paktı imzaladı.`);
    }
    return res;
  }

  if (kind === 'alliance') {
    const res = sendDiplomaticEnvoy(state, actorId, targetId, 'alliance');
    if (res.ok) {
      relA.militaryAccessGiven = true;
      relA.militaryAccessReceived = true;
      relB.militaryAccessGiven = true;
      relB.militaryAccessReceived = true;
      bumpVisibilityRevision(state);
      recordDiplomaticHistory(state, actorId, targetId, 'propose_alliance', `${actor.nameTR} ile ${target.nameTR} Askeri İttifak kurdu.`);
    }
    return res;
  }

  if (kind === 'request_access') {
    const ev = evaluateDiplomaticProposal(state, actorId, targetId, 'military_access');
    if (!ev.accepted) return { ok: false, msg: ev.reason };
    relA.militaryAccessReceived = true;
    relA.militaryAccess = true;
    relB.militaryAccessGiven = true;
    relB.militaryAccess = true;
    recordDiplomaticHistory(state, actorId, targetId, 'request_access', `${actor.nameTR}, ${target.nameTR} topraklarından askeri geçiş izni aldı.`);
    return { ok: true, msg: `${target.nameTR} topraklarından askeri geçiş izni alındı.` };
  }

  // grant_access (unilateral goodwill grant)
  relA.militaryAccessGiven = true;
  relA.militaryAccess = true;
  relB.militaryAccessReceived = true;
  relB.militaryAccess = true;
  relA.score = Math.min(100, relA.score + 5);
  relB.score = Math.min(100, relB.score + 5);
  recordDiplomaticHistory(state, actorId, targetId, 'grant_access', `${actor.nameTR}, ${target.nameTR} birliklerine geçiş izni verdi.`);
  return { ok: true, msg: `${target.nameTR} birliklerine askeri geçiş izni verildi (+5 İlişki).` };
}

export function breakTreaty(
  state: GameState,
  actorId: string,
  targetId: string,
  kind: 'break_nap' | 'break_alliance' | 'revoke_access' | 'renounce_access' | 'close_military_base',
  opts?: { mutual?: boolean }
): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Geçersiz ülke.' };
  const [relA, relB] = ensurePairRelation(state, actorId, targetId);

  if (kind === 'break_nap') {
    if (opts?.mutual) {
      relA.nonAggressionUntilDay = 0;
      relB.nonAggressionUntilDay = 0;
      relA.napNoticeUntilDay = 0;
      relB.napNoticeUntilDay = 0;
      recordDiplomaticHistory(state, actorId, targetId, 'break_nap', `Saldırmazlık Paktı karşılıklı mutabakatla sonlandırıldı.`);
      return { ok: true, msg: `${target.nameTR} ile Saldırmazlık Paktı cezai yaptırım olmadan sonlandırıldı.` };
    }
    relA.napNoticeUntilDay = state.day + 30;
    relB.napNoticeUntilDay = state.day + 30;
    relA.score = Math.max(-100, relA.score - 18);
    relB.score = Math.max(-100, relB.score - 18);
    recordDiplomaticIncident(state, targetId, actorId, 'nap_notice', 14, 'Saldırmazlık Paktı fesih ihbarı');
    recordDiplomaticHistory(state, actorId, targetId, 'break_nap', `${actor.nameTR} Saldırmazlık Paktı için 30 günlük fesih ihbarı verdi.`);
    return { ok: true, msg: `${target.nameTR} ile Saldırmazlık Paktı için 30 günlük resmi fesih ihbarı başlatıldı.` };
  }

  if (kind === 'break_alliance') {
    const expired = relA.allianceUntilDay <= state.day && relB.allianceUntilDay <= state.day;
    relA.allianceUntilDay = 0;
    relB.allianceUntilDay = 0;
    relA.militaryAccessGiven = false;
    relA.militaryAccessReceived = false;
    relB.militaryAccessGiven = false;
    relB.militaryAccessReceived = false;
    relA.militaryAccess = false;
    relB.militaryAccess = false;
    relA.accessWithdrawalUntilDay = state.day + 15;
    if (!expired && !opts?.mutual) {
      actor.legitimacy = Math.max(0, actor.legitimacy - 6);
      relA.score = Math.max(-100, relA.score - 28);
      relB.score = Math.max(-100, relB.score - 28);
      recordDiplomaticIncident(state, targetId, actorId, 'broken_alliance', 26, 'İttifakın tek taraflı feshi');
      recordHistoricalMemory(target, actorId, 'broken_treaty', `${actor.nameTR} ittifakı bozdu`, -20, state.day);
    }
    bumpVisibilityRevision(state);
    recordDiplomaticHistory(state, actorId, targetId, 'break_alliance', `${actor.nameTR}, ${target.nameTR} ile askeri ittifakı sonlandırdı.`);
    return { ok: true, msg: `${target.nameTR} ile askeri ittifak sonlandırıldı (15 günlük çekilme süresi başladı).` };
  }

  if (kind === 'revoke_access') {
    relA.militaryAccessGiven = false;
    relB.militaryAccessReceived = false;
    relA.militaryAccess = Boolean(relA.militaryAccessReceived);
    relB.militaryAccess = Boolean(relB.militaryAccessGiven);
    relA.accessWithdrawalUntilDay = state.day + 15;
    relA.score = Math.max(-100, relA.score - 8);
    relB.score = Math.max(-100, relB.score - 8);
    recordDiplomaticHistory(state, actorId, targetId, 'revoke_access', `${actor.nameTR} askeri geçiş iznini iptal etti (15 gün çekilme süresi).`);
    return { ok: true, msg: `${target.nameTR} birliklerine verdiğiniz geçiş izni iptal edildi; 15 günlük çekilme penceresi açıldı.` };
  }

  if (kind === 'renounce_access') {
    relA.militaryAccessReceived = false;
    relB.militaryAccessGiven = false;
    relA.militaryAccess = Boolean(relA.militaryAccessGiven);
    relB.militaryAccess = Boolean(relB.militaryAccessReceived);
    relB.accessWithdrawalUntilDay = state.day + 15;
    recordDiplomaticHistory(state, actorId, targetId, 'renounce_access', `${actor.nameTR}, ${target.nameTR} geçiş hakkından vazgeçti.`);
    return { ok: true, msg: `${target.nameTR} topraklarındaki askeri geçiş izninden vazgeçildi.` };
  }

  // close_military_base
  const baseAg = (state.agreements || []).find(
    (ag) =>
      ag.status === 'active' &&
      ag.type === 'military_base' &&
      ((ag.fromCountryId === actorId && ag.toCountryId === targetId) ||
        (ag.fromCountryId === targetId && ag.toCountryId === actorId))
  );
  if (!baseAg) return { ok: false, msg: 'Aktif askeri üs antlaşması bulunamadı.' };
  const res = terminateAgreement(state, actorId, baseAg.id);
  recordDiplomaticHistory(state, actorId, targetId, 'close_military_base', `${target.nameTR} askeri üs antlaşması kapatıldı.`);
  return { ok: res.ok, msg: res.msg };
}

export function executeDiplomacyAction(
  state: GameState,
  actorId: string,
  targetId: string,
  actionId: DiplomaticActionId,
  warJustification: Parameters<typeof declareWar>[3] = 'territory_claim'
): { ok: boolean; msg: string; openPeaceModal?: boolean } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Geçersiz ülke.' };
  const [relA, relB] = ensurePairRelation(state, actorId, targetId);

  switch (actionId) {
    case 'improve_relations':
    case 'stop_improve_relations': {
      const res = toggleRelationImprovement(state, actorId, targetId);
      if (!res.active) relA.improvingProgress = 0;
      recordDiplomaticHistory(state, actorId, targetId, actionId, res.msg);
      return { ok: res.ok, msg: res.msg };
    }
    case 'propose_nap':
      return establishTreaty(state, actorId, targetId, 'nap');
    case 'propose_alliance':
      return establishTreaty(state, actorId, targetId, 'alliance');
    case 'request_access':
      return establishTreaty(state, actorId, targetId, 'request_access');
    case 'grant_access':
      return establishTreaty(state, actorId, targetId, 'grant_access');
    case 'break_nap':
    case 'break_alliance':
    case 'revoke_access':
    case 'renounce_access':
    case 'close_military_base':
      return breakTreaty(state, actorId, targetId, actionId);
    case 'impose_sanction': {
      const res = sendDiplomaticEnvoy(state, actorId, targetId, 'sanction');
      if (res.ok) recordDiplomaticHistory(state, actorId, targetId, actionId, res.msg);
      return res;
    }
    case 'lift_sanction': {
      relA.embargo = false;
      target.sanctionedBy = (target.sanctionedBy || []).filter((id) => id !== actorId);
      relA.score = Math.min(100, relA.score + 10);
      relB.score = Math.min(100, relB.score + 10);
      recordDiplomaticHistory(state, actorId, targetId, actionId, `${target.nameTR} üzerindeki ekonomik yaptırımlar kaldırıldı.`);
      return { ok: true, msg: `${target.nameTR} üzerindeki ekonomik yaptırımlar kaldırıldı (+10 İlişki).` };
    }
    case 'impose_arms_embargo': {
      if (!actor.armsEmbargoes) actor.armsEmbargoes = [];
      if (!actor.armsEmbargoes.includes(targetId)) actor.armsEmbargoes.push(targetId);
      relA.score = Math.max(-100, relA.score - 8);
      recordDiplomaticHistory(state, actorId, targetId, actionId, `${target.nameTR} ülkesine silah ambargosu uygulandı.`);
      return { ok: true, msg: `${target.nameTR} ülkesine silah ambargosu uygulandı.` };
    }
    case 'lift_arms_embargo': {
      actor.armsEmbargoes = (actor.armsEmbargoes || []).filter((id) => id !== targetId);
      relA.score = Math.min(100, relA.score + 4);
      recordDiplomaticHistory(state, actorId, targetId, actionId, `${target.nameTR} silah ambargosu kaldırıldı.`);
      return { ok: true, msg: `${target.nameTR} üzerindeki silah ambargosu kaldırıldı.` };
    }
    case 'build_cb': {
      if (actor.economy.treasury < 1200) {
        return { ok: false, msg: 'Savaş sebebi dosyası hazırlamak için 1.200 bütçe gerekir.' };
      }
      actor.economy.treasury -= 1200;
      relA.cbTargetStartDay = state.day;
      relA.cbBuildProgress = 5;
      recordDiplomaticHistory(state, actorId, targetId, actionId, `${target.nameTR} aleyhine Casus Belli hazırlığı başlatıldı (30 gün).`);
      return { ok: true, msg: `${target.nameTR} aleyhine 30 günlük Casus Belli dosyası hazırlanıyor.` };
    }
    case 'cancel_cb': {
      relA.cbTargetStartDay = 0;
      relA.cbBuildProgress = 0;
      recordDiplomaticHistory(state, actorId, targetId, actionId, `${target.nameTR} Casus Belli hazırlığı iptal edildi.`);
      return { ok: true, msg: `${target.nameTR} Casus Belli hazırlığı iptal edildi.` };
    }
    case 'declare_war': {
      const ds = getDiplomaticState(state, actorId, targetId);
      if (ds.hasAlliance || ds.hasNap) {
        return { ok: false, msg: 'Aktif ittifak veya saldırmazlık paktı varken savaş açılamaz; önce antlaşmayı sonlandırın.' };
      }
      return declareWar(state, actorId, targetId, warJustification);
    }
    case 'propose_peace':
      return { ok: true, msg: 'Barış Konferansı açılıyor...', openPeaceModal: true };
    default:
      return { ok: false, msg: 'Desteklenmeyen diplomatik işlem.' };
  }
}

