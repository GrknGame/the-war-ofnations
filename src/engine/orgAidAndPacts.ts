import {
  ArmedGroup,
  GameState,
  NewsItem,
  OppositionOrgPact,
  OppositionPactDemandKind,
  OppositionPactHelpKind,
  WeakStateOrgAidRequest,
} from '../types/game';
import { formatCurrencyAmount } from './currency';
import { formatGameDate } from './dynasty';
import { computeThreatScoreForCountry } from './armedGroups';
import { ensureOppositionCampaign } from './statecraftEnhancements';

function classifyGroupKind(g: ArmedGroup): 'org' | 'sect' {
  if (g.ideology === 'religious') return 'sect';
  return 'org';
}

function getGroupLabel(g: ArmedGroup, lang: 'tr' | 'en' = 'tr'): string {
  const isSect = classifyGroupKind(g) === 'sect';
  if (lang === 'en') return isSect ? 'Sect / Ideological Network' : 'Armed Organization';
  return isSect ? 'Tarikat / İdeolojik Yapı' : 'Silahlı Örgüt';
}

// =========================================================================
// 1. WEAK COUNTRIES REQUESTING HELP AGAINST ARMED ORGS / SECTS
// =========================================================================
export const WEAK_AID_COSTS = {
  intel_finance: { usd: 450, oil: 0 },
  military_aid: { usd: 900, oil: 12 },
  joint_op: { usd: 1400, oil: 20 },
} as const;

export function processWeakStateOrgAidRequestsMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  if (!state.armedGroups) return news;
  const playerC = state.countries[state.playerCountryId];
  if (!playerC || playerC.isOppositionMode || playerC.isExileMode) return news;

  if (!Array.isArray(state.weakStateAidRequests)) {
    state.weakStateAidRequests = [];
  }

  // Expire outdated pending requests
  state.weakStateAidRequests = state.weakStateAidRequests.filter(
    (r) => !(r.status === 'pending' && state.day > r.expiresDay)
  );
  // Trim history
  const pending = state.weakStateAidRequests.filter((r) => r.status === 'pending');
  if (pending.length >= 4) return news;

  // Throttle new requests so they feel realistic & purposeful
  const existingPair = new Set(
    pending.map((r) => `${r.requesterCountryId}::${r.groupId}`)
  );

  // Single-pass index of provinces currently occupied by armed groups/sects
  const occupiedPairSet = new Set<string>();
  for (const p of Object.values(state.provinces)) {
    if (p.occupiedBy && p.occupiedBy.startsWith('REB_ORG_')) {
      occupiedPairSet.add(`${p.owner}::${p.occupiedBy.slice(8)}`);
    }
  }
  const activeGroups = Object.values(state.armedGroups).filter((g) => g.status !== 'dissolved');

  // Pick weaker nations under real org/sect pressure
  const candidates: Array<{ countryId: string; group: ArmedGroup; threat: number; score: number }> = [];
  for (const c of Object.values(state.countries)) {
    if (c.id === playerC.id || c.isExileMode || c.id.startsWith('REB_')) continue;
    // Weak state criteria relative to player or globally fragile
    const isWeaker =
      c.globalRank >= Math.max(30, playerC.globalRank + 8) ||
      (c.powerScore || 0) < Math.max(60, (playerC.powerScore || 100) * 0.72);
    if (!isWeaker) continue;

    // Skip nations currently at war against player
    if (playerC.relations[c.id]?.atWar) continue;

    for (const g of activeGroups) {
      const pairKey = `${c.id}::${g.id}`;
      if (existingPair.has(pairKey)) continue;
      const threat = computeThreatScoreForCountry(state, c.id, g);
      const hasOccupied = occupiedPairSet.has(pairKey);
      if (threat < 28 && !hasOccupied) continue;
      const rel = playerC.relations[c.id]?.score ?? 0;
      const score = threat + (hasOccupied ? 30 : 0) + (rel > -20 ? 15 : -25) + (c.globalRank * 0.15);
      candidates.push({ countryId: c.id, group: g, threat: Math.min(100, threat + (hasOccupied ? 20 : 0)), score });
    }
  }

  if (candidates.length === 0) return news;
  candidates.sort((a, b) => b.score - a.score);

  // Allow at most 1 new request per month, with ~65% probability on active threats (or guaranteed first request)
  const shouldEmit = pending.length === 0 || Math.random() < 0.65;
  if (!shouldEmit) return news;

  const pick = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
  const reqC = state.countries[pick.countryId];
  const gKind = classifyGroupKind(pick.group);
  const appealKind: WeakStateOrgAidRequest['appealKind'] =
    pick.threat >= 68 ? 'joint_op' : pick.threat >= 46 ? 'military' : 'intel_finance';

  const req: WeakStateOrgAidRequest = {
    id: `w_aid_${state.day}_${reqC.id}_${pick.group.id}`,
    requesterCountryId: reqC.id,
    groupId: pick.group.id,
    groupName: pick.group.shortName || pick.group.name,
    groupKind: gKind,
    severity: Math.round(pick.threat),
    appealKind,
    messageTR:
      gKind === 'sect'
        ? `${reqC.nameTR}, radikal tarikat/ideolojik yapı ${pick.group.shortName} tarafından içeride çatışmaya sürüklendi. Destek talep ediyor.`
        : `${reqC.nameTR}, silahlı örgüt ${pick.group.shortName} saldırıları altında zorlanıyor. Acil yardım istiyor.`,
    messageEN:
      gKind === 'sect'
        ? `${reqC.nameEN} is facing escalating conflict from sect/ideological group ${pick.group.shortName} and requests urgent aid.`
        : `${reqC.nameEN} is struggling against armed organization ${pick.group.shortName} and appeals for assistance.`,
    createdDay: state.day,
    expiresDay: state.day + 150,
    status: 'pending',
  };

  state.weakStateAidRequests.unshift(req);
  if (state.weakStateAidRequests.length > 20) {
    state.weakStateAidRequests = state.weakStateAidRequests.slice(0, 20);
  }

  news.push({
    id: `n_waid_${state.day}_${reqC.id}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'diplomacy',
    title: `${reqC.nameTR} Yardım Talebi (${pick.group.shortName})`,
    body: req.messageTR,
    countryId: reqC.id,
    actionTab: 'intrigue',
  });
  return news;
}

export function respondToWeakStateOrgAid(
  state: GameState,
  requestId: string,
  action: 'military_aid' | 'intel_finance' | 'joint_op' | 'decline',
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string } {
  const req = (state.weakStateAidRequests || []).find((r) => r.id === requestId && r.status === 'pending');
  const playerC = state.countries[state.playerCountryId];
  if (!req || !playerC) {
    return { ok: false, msg: lang === 'en' ? 'Request not found.' : 'Yardım talebi bulunamadı.' };
  }
  const reqC = state.countries[req.requesterCountryId];
  const grp = state.armedGroups?.[req.groupId];

  if (!playerC.relations[req.requesterCountryId]) {
    playerC.relations[req.requesterCountryId] = {
      score: 0,
      atWar: false,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      embargo: false,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: 0,
    };
  }

  if (action === 'decline') {
    req.status = 'declined';
    req.resolvedAction = 'decline';
    playerC.relations[req.requesterCountryId].score = Math.max(
      -100,
      playerC.relations[req.requesterCountryId].score - 5
    );
    return {
      ok: true,
      msg:
        lang === 'en'
          ? `Declined ${reqC?.nameEN || req.requesterCountryId}'s aid request.`
          : `${reqC?.nameTR || req.requesterCountryId} yardım talebi reddedildi.`,
    };
  }

  const cost = WEAK_AID_COSTS[action];
  if (playerC.economy.treasury < cost.usd) {
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `Insufficient treasury (${formatCurrencyAmount(cost.usd, playerC)} needed).`
          : `Yetersiz hazine (${formatCurrencyAmount(cost.usd, playerC)} gerekli).`,
    };
  }
  if (cost.oil > 0 && playerC.economy.resources.oil < cost.oil) {
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `Insufficient fuel (${cost.oil} oil needed).`
          : `Yetersiz yakıt/petrol (${cost.oil} petrol gerekli).`,
    };
  }

  playerC.economy.treasury -= cost.usd;
  if (cost.oil > 0) playerC.economy.resources.oil -= cost.oil;
  req.status = 'accepted';
  req.resolvedAction = action;

  let relGain = 12;
  let prestigeGain = 2;

  if (action === 'intel_finance') {
    relGain = 14;
    prestigeGain = 3;
    if (grp) {
      grp.treasury = Math.max(0, grp.treasury - 1500);
      grp.intelStrength = Math.max(10, grp.intelStrength - 4);
    }
    if (!state.countryIntelOnGroups) state.countryIntelOnGroups = {};
    if (!state.countryIntelOnGroups[playerC.id]) state.countryIntelOnGroups[playerC.id] = {};
    state.countryIntelOnGroups[playerC.id][req.groupId] = Math.min(
      100,
      (state.countryIntelOnGroups[playerC.id][req.groupId] || 20) + 14
    );
  } else if (action === 'military_aid') {
    relGain = 24;
    prestigeGain = 6;
    if (grp) {
      grp.fighters = Math.max(200, Math.round(grp.fighters * 0.9));
      grp.morale = Math.max(15, grp.morale - 8);
      for (const pidStr of Object.keys(grp.provinceInfluence)) {
        const p = state.provinces[Number(pidStr)];
        if (p && p.owner === req.requesterCountryId) {
          grp.provinceInfluence[Number(pidStr)] = Math.max(0, grp.provinceInfluence[Number(pidStr)] - 14);
        }
      }
    }
    if (reqC) reqC.stability = Math.min(100, (reqC.stability || 45) + 6);
  } else if (action === 'joint_op') {
    relGain = 34;
    prestigeGain = 10;
    if (grp) {
      grp.fighters = Math.max(150, Math.round(grp.fighters * 0.8));
      grp.morale = Math.max(10, grp.morale - 15);
      for (const pidStr of Object.keys(grp.provinceInfluence)) {
        const p = state.provinces[Number(pidStr)];
        if (p && p.owner === req.requesterCountryId) {
          grp.provinceInfluence[Number(pidStr)] = Math.max(0, grp.provinceInfluence[Number(pidStr)] - 26);
          if (p.occupiedBy === `REB_ORG_${grp.id}`) p.occupiedBy = null;
        }
      }
      if (!grp.hostileStateIds.includes(playerC.id) && Math.random() < 0.45) {
        grp.hostileStateIds.push(playerC.id);
      }
    }
    if (reqC) reqC.stability = Math.min(100, (reqC.stability || 45) + 10);
  }

  playerC.relations[req.requesterCountryId].score = Math.min(
    100,
    playerC.relations[req.requesterCountryId].score + relGain
  );
  playerC.legitimacy = Math.min(100, (playerC.legitimacy || 55) + Math.round(prestigeGain * 0.5));
  if (state.worldCouncil) {
    state.worldCouncil.diplomaticInfluence[playerC.id] =
      (state.worldCouncil.diplomaticInfluence[playerC.id] || 0) + prestigeGain;
  }

  state.news = [
    {
      id: `n_waid_res_${state.day}_${req.requesterCountryId}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'diplomacy' as const,
      title: `${reqC?.nameTR || req.requesterCountryId}'ye ${req.groupName} Karşıtı Destek`,
      body: `Gönderilen destek sayesinde ${req.groupName} unsurları zayıflatıldı (İlişki +${relGain}, İtibar +${prestigeGain}).`,
      countryId: playerC.id,
    },
    ...state.news,
  ].slice(0, 80);

  return {
    ok: true,
    msg:
      lang === 'en'
        ? `Supported ${reqC?.nameEN || req.requesterCountryId} against ${req.groupName} (Relation +${relGain}, Influence +${prestigeGain}).`
        : `${reqC?.nameTR || req.requesterCountryId} ülkesine ${req.groupName}'a karşı destek gönderildi (İlişki +${relGain}, Nüfuz +${prestigeGain}).`,
  };
}

// =========================================================================
// 2. OPPOSITION QUID-PRO-QUO SUPPORT FROM ORGANIZATIONS & SECTS
// =========================================================================
export function getAvailableGroupsForOppositionPact(state: GameState, countryId: string): ArmedGroup[] {
  const all = Object.values(state.armedGroups || {}).filter((g) => g.status !== 'dissolved');
  // Prioritize domestic/regional groups & sects first, fallback to active ideological sects
  const scored = all.map((g) => {
    const domestic = g.primaryCountryIds.includes(countryId) || Object.keys(g.provinceInfluence).some((pid) => state.provinces[Number(pid)]?.owner === countryId);
    const hostile = g.hostileStateIds.includes(countryId);
    const isSect = g.ideology === 'religious';
    return { g, score: (domestic ? 50 : 0) + (hostile ? 20 : 0) + (isSect ? 18 : 0) + Math.min(20, g.popularSupport) };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.g);
}

function buildDemandForGroup(g: ArmedGroup, helpKind: OppositionPactHelpKind): {
  demandKind: OppositionPactDemandKind;
  demandTitleTR: string;
  demandTitleEN: string;
  demandCostUsd?: number;
} {
  const isSect = classifyGroupKind(g) === 'sect';
  if (isSect && helpKind === 'mobilization') {
    return {
      demandKind: 'cabinet_quota',
      demandTitleTR: `${g.shortName} Tarikatı: İktidarda kritik bir bakanlık kotası istiyor`,
      demandTitleEN: `${g.shortName} Sect: Demands a key cabinet ministry quota upon victory`,
    };
  }
  if (helpKind === 'funding') {
    const amt = Math.max(1200, Math.min(2600, Math.round(1100 + g.weaponLevel * 180)));
    return {
      demandKind: 'treasury_tender',
      demandTitleTR: `${g.shortName}: İktidarda kamu ihalesi & fon aktarımı (${amt.toLocaleString('tr-TR')} USD taban)`,
      demandTitleEN: `${g.shortName}: Demands public tenders & fund payout (${amt.toLocaleString('en-US')} base USD)`,
      demandCostUsd: amt,
    };
  }
  if (isSect || helpKind === 'propaganda') {
    return {
      demandKind: 'legal_immunity',
      demandTitleTR: `${g.shortName}: Yasal dokunulmazlık & soruşturmaların kapatılması`,
      demandTitleEN: `${g.shortName}: Demands legal immunity & dropping investigations`,
    };
  }
  return {
    demandKind: 'local_autonomy',
    demandTitleTR: `${g.shortName}: Yerel bölgede özerk nüfuz ve kadrolaşma hakkı`,
    demandTitleEN: `${g.shortName}: Demands local autonomy & regional patronage`,
  };
}

export function requestOppositionSupportFromGroup(
  state: GameState,
  countryId: string,
  groupId: string,
  helpKind: OppositionPactHelpKind,
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const g = state.armedGroups?.[groupId];
  if (!c || !c.isOppositionMode || !g) {
    return {
      ok: false,
      msg: lang === 'en' ? 'Opposition pact unavailable.' : 'Muhalefet anlaşması yapılamadı.',
    };
  }

  if (!Array.isArray(state.oppositionOrgPacts)) state.oppositionOrgPacts = [];
  const activeWithSame = state.oppositionOrgPacts.filter(
    (p) => p.countryId === countryId && p.groupId === groupId && (p.status === 'pending_election' || p.status === 'due_now')
  );
  if (activeWithSame.length >= 2) {
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `You already have 2 active commitments with ${g.shortName}.`
          : `${g.shortName} ile zaten 2 aktif taahhüdünüz bulunuyor.`,
    };
  }

  const camp = ensureOppositionCampaign(c, state);
  const demand = buildDemandForGroup(g, helpKind);
  const isSect = classifyGroupKind(g) === 'sect';

  let helpSummaryTR = '';
  let helpSummaryEN = '';
  let exposureRiskPct = isSect ? 22 : 34;

  if (helpKind === 'funding') {
    const grant = isSect ? 1050 : 1400;
    camp.funds += grant;
    helpSummaryTR = `+${formatCurrencyAmount(grant, c)} gizli kampanya fonu`;
    helpSummaryEN = `+${formatCurrencyAmount(grant, c)} covert campaign funds`;
    exposureRiskPct += 8;
  } else if (helpKind === 'mobilization') {
    const pollGain = Number((isSect ? 4.2 : 3.2 + Math.random() * 1.4).toFixed(1));
    camp.pollPct = Math.min(72, Number((camp.pollPct + pollGain).toFixed(1)));
    camp.momentum = Math.min(30, camp.momentum + 4);
    helpSummaryTR = `+%${pollGain} seçim oyu & taban mobilizasyonu`;
    helpSummaryEN = `+${pollGain}% poll boost & grassroots mobilization`;
  } else {
    const pollGain = 2.4;
    camp.pollPct = Math.min(72, Number((camp.pollPct + pollGain).toFixed(1)));
    camp.funds += 500;
    c.legitimacy = Math.max(15, (c.legitimacy || 55) - 2);
    helpSummaryTR = `+%${pollGain} oy & +${formatCurrencyAmount(500, c)} medya propaganda desteği`;
    helpSummaryEN = `+${pollGain}% poll & +${formatCurrencyAmount(500, c)} media campaign`;
    exposureRiskPct += 6;
  }

  const pact: OppositionOrgPact = {
    id: `op_pact_${state.day}_${g.id}_${Math.floor(Math.random() * 999)}`,
    countryId,
    groupId: g.id,
    groupName: g.shortName || g.name,
    groupKind: classifyGroupKind(g),
    helpKind,
    helpSummaryTR,
    helpSummaryEN,
    demandKind: demand.demandKind,
    demandTitleTR: demand.demandTitleTR,
    demandTitleEN: demand.demandTitleEN,
    demandCostUsd: demand.demandCostUsd,
    exposureRiskPct: Math.min(68, exposureRiskPct),
    signedDay: state.day,
    status: 'pending_election',
  };
  state.oppositionOrgPacts.unshift(pact);

  // Small immediate exposure risk roll if player stacks shady deals
  const totalOpen = state.oppositionOrgPacts.filter(
    (p) => p.countryId === countryId && p.status === 'pending_election'
  ).length;
  if (totalOpen >= 2 && Math.random() * 100 < pact.exposureRiskPct) {
    camp.pollPct = Math.max(10, Number((camp.pollPct - 3.5).toFixed(1)));
    pact.status = 'exposed';
    return {
      ok: true,
      msg:
        lang === 'en'
          ? `Support received (${helpSummaryEN}), BUT news leaked! Poll -3.5% and demand remains active.`
          : `Destek alındı (${helpSummaryTR}), ANCAK gizli görüşme basına sızdı! Oy -%3.5 düştü.`,
    };
  }

  return {
    ok: true,
    msg:
      lang === 'en'
        ? `${g.shortName} (${getGroupLabel(g, 'en')}) agreed: ${helpSummaryEN}. Condition: ${demand.demandTitleEN}`
        : `${g.shortName} (${getGroupLabel(g, 'tr')}) desteği alındı: ${helpSummaryTR}. Karşı talep: ${demand.demandTitleTR}`,
  };
}

export function resolveOppositionOrgPact(
  state: GameState,
  pactId: string,
  decision: 'honor' | 'refuse',
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string } {
  const pact = (state.oppositionOrgPacts || []).find((p) => p.id === pactId);
  if (!pact || (pact.status !== 'due_now' && pact.status !== 'pending_election' && pact.status !== 'exposed')) {
    return { ok: false, msg: lang === 'en' ? 'Pact not active.' : 'Aktif taahhüt bulunamadı.' };
  }
  const c = state.countries[pact.countryId];
  const g = state.armedGroups?.[pact.groupId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };

  if (decision === 'honor') {
    if (pact.demandKind === 'treasury_tender' && pact.demandCostUsd) {
      if (c.economy.treasury < pact.demandCostUsd) {
        return {
          ok: false,
          msg:
            lang === 'en'
              ? `Insufficient treasury (${formatCurrencyAmount(pact.demandCostUsd, c)} needed).`
              : `Yetersiz hazine (${formatCurrencyAmount(pact.demandCostUsd, c)} gerekli).`,
        };
      }
      c.economy.treasury -= pact.demandCostUsd;
      if (g) g.treasury += pact.demandCostUsd;
      c.economy.corruptionIndex = Math.min(95, (c.economy.corruptionIndex ?? 35) + 5);
    } else if (pact.demandKind === 'cabinet_quota') {
      c.economy.corruptionIndex = Math.min(95, (c.economy.corruptionIndex ?? 35) + 4);
      c.legitimacy = Math.max(15, (c.legitimacy || 55) - 6);
    } else if (pact.demandKind === 'legal_immunity') {
      c.economy.corruptionIndex = Math.min(95, (c.economy.corruptionIndex ?? 35) + 6);
      c.legitimacy = Math.max(15, (c.legitimacy || 55) - 5);
      if (g) g.hostileStateIds = g.hostileStateIds.filter((x) => x !== c.id);
    } else if (pact.demandKind === 'local_autonomy') {
      c.stability = Math.max(15, (c.stability || 55) - 6);
      if (g) {
        for (const pidStr of Object.keys(g.provinceInfluence)) {
          const p = state.provinces[Number(pidStr)];
          if (p && p.owner === c.id) {
            g.provinceInfluence[Number(pidStr)] = Math.min(95, g.provinceInfluence[Number(pidStr)] + 18);
          }
        }
      }
    }
    pact.status = 'honored';
    return {
      ok: true,
      msg:
        lang === 'en'
          ? `Honored commitment to ${pact.groupName}. Their network remains calm.`
          : `${pact.groupName} talebi yerine getirildi. Anlaşma kapatıldı (risk/yolsuzluk bedeli ödendi).`,
    };
  }

  // Refuse / Break commitment → backlash!
  pact.status = 'broken';
  c.legitimacy = Math.max(10, (c.legitimacy || 55) - 8);
  c.unrest = Math.min(100, (c.unrest || 10) + 10);
  c.stability = Math.max(10, (c.stability || 55) - 5);
  c.economy.coupRisk = Math.min(100, (c.economy.coupRisk || 5) + 6);
  if (g && !g.hostileStateIds.includes(c.id)) {
    g.hostileStateIds.push(c.id);
  }
  state.news = [
    {
      id: `n_pact_break_${state.day}_${pact.groupId}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'crisis' as const,
      title: `KRİZ: ${pact.groupName} İfşa & Misilleme Başlattı!`,
      body: `Söz verilen talebin reddedilmesi üzerine ${pact.groupName} gizli anlaşmaları sızdırdı ve huzursuzluğu tırmandırdı.`,
      countryId: c.id,
    },
    ...state.news,
  ].slice(0, 80);

  return {
    ok: true,
    msg:
      lang === 'en'
        ? `Refused ${pact.groupName}'s demand! Scandal leaked (-8% legitimacy, +10 unrest, group turned hostile).`
        : `${pact.groupName} talebi reddedildi! İfşa ve misilleme başladı (Meşruiyet -8, Huzursuzluk +10).`,
  };
}

export function markOppositionPactsDueOnVictory(state: GameState, countryId: string): number {
  let count = 0;
  for (const p of state.oppositionOrgPacts || []) {
    if (p.countryId === countryId && (p.status === 'pending_election' || p.status === 'exposed')) {
      p.status = 'due_now';
      count++;
    }
  }
  return count;
}
