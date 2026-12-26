import {
  ArmedGroup,
  ArmedGroupActivityLevel,
  ArmedGroupAttackMarker,
  ArmedGroupLeader,
  Country,
  GameState,
  NewsItem,
  Province,
} from '../types/game';
import { getArmedGroupsCatalogForScenario, instantiateArmedGroupFromTemplate } from '../data/armedGroupsCatalog';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';
import { formatGameDate } from './dynasty';
import { convertUsdToCountryTreasury } from './internationalTrade';
import { generateRandomDNA } from '../visuals/portrait';

export type OrgActionType =
  | 'military_raid'
  | 'ambush'
  | 'bombing'
  | 'hostage'
  | 'assassination'
  | 'border_raid'
  | 'maritime_piracy'
  | 'rocket_drone'
  | 'territorial_push'
  | 'fundraise_recruit'
  | 'group_clash';

export type CounterMeasureOpType =
  | 'ground_op'
  | 'airstrike_uav'
  | 'special_forces'
  | 'leader_target'
  | 'border_security'
  | 'financial_disruption'
  | 'soft_power'
  | 'disarmament_talks';

export const ORG_ACTION_LABELS_TR: Record<OrgActionType, string> = {
  military_raid: 'Askerî Üs Baskını',
  ambush: 'Devriye Pususu',
  bombing: 'Stratejik Altyapı Saldırısı',
  hostage: 'Rehine / Lojistik Kaçırma',
  assassination: 'Hedefli Suikast Girişimi',
  border_raid: 'Sınır Ötesi Sızma & Baskın',
  maritime_piracy: 'Deniz Ticaret & Gemi Saldırısı',
  rocket_drone: 'Füze / İHA Saldırısı',
  territorial_push: 'Bölge Kontrolü & Hakimiyet Hamlesi',
  fundraise_recruit: 'Finansman & Militan Toplama',
  group_clash: 'Rakip Örgütlerle Çatışma',
};

function makeOrgNews(
  state: GameState,
  countryId: string | undefined,
  category: NewsItem['category'],
  title: string,
  body: string,
  isHeadline = false
): NewsItem {
  const c = countryId ? state.countries[countryId] : undefined;
  const prof = getCountryNewspaperProfile(c);
  return {
    id: `n_org_${state.day}_${Math.floor(Math.random() * 99999)}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category,
    title,
    body,
    countryId,
    isHeadline,
    newspaperMasthead: prof.masthead,
    editorialTone: prof.toneLabel,
  };
}

function getCountryProvinces(state: GameState, countryId: string): Province[] {
  return Object.values(state.provinces).filter((p) => p.owner === countryId);
}

export function initializeArmedGroups(state: GameState): void {
  if (!state.armedGroups) state.armedGroups = {};
  if (!Array.isArray(state.armedGroupAttackMarkers)) state.armedGroupAttackMarkers = [];
  if (!state.countryIntelOnGroups) state.countryIntelOnGroups = {};

  const catalog = getArmedGroupsCatalogForScenario(state.scenarioId);
  for (const tpl of catalog) {
    if (!state.armedGroups[tpl.id]) {
      const grp = instantiateArmedGroupFromTemplate(tpl);
      // Seed provinceInfluence onto primary countries' border/rural provinces
      let seeded = 0;
      for (const cId of tpl.primaryCountryIds) {
        const provs = getCountryProvinces(state, cId);
        // Pick up to 3 border/rural provinces per primary country
        const sorted = provs
          .slice()
          .sort((a, b) => (a.isCapital ? 1 : 0) - (b.isCapital ? 1 : 0) || a.loyalty - b.loyalty);
        for (const p of sorted.slice(0, 3)) {
          const baseInf = tpl.status === 'active' ? 42 : tpl.status === 'disbanding' ? 24 : 30;
          grp.provinceInfluence[p.id] = Math.min(85, baseInf + ((p.id * 7) % 24));
          seeded++;
        }
      }
      if (seeded === 0) {
        const anyProv = Object.values(state.provinces)[0];
        if (anyProv) grp.provinceInfluence[anyProv.id] = 20;
      }
      state.armedGroups[tpl.id] = grp;
    }
  }

  // Ensure baseline intel map exists for player & major countries
  const pId = state.playerCountryId;
  if (pId && !state.countryIntelOnGroups[pId]) {
    state.countryIntelOnGroups[pId] = {};
    const pc = state.countries[pId];
    const baseIntel = Math.round(18 + ((pc?.economy.spending.intel || 20) * 0.45));
    for (const grp of Object.values(state.armedGroups)) {
      const hasPresenceHere = Object.keys(grp.provinceInfluence).some(
        (pid) => state.provinces[Number(pid)]?.owner === pId
      );
      const isHostile = grp.hostileStateIds.includes(pId);
      state.countryIntelOnGroups[pId][grp.id] = Math.min(
        85,
        baseIntel + (hasPresenceHere ? 26 : 0) + (isHostile ? 12 : 0)
      );
    }
  }
}

export function getGroupIntelForCountry(state: GameState, countryId: string, groupId: string): number {
  const cached = state.countryIntelOnGroups?.[countryId]?.[groupId];
  if (typeof cached === 'number') return cached;
  const c = state.countries[countryId];
  const grp = state.armedGroups?.[groupId];
  if (!c || !grp) return 15;
  const hasHere = Object.keys(grp.provinceInfluence).some((pid) => state.provinces[Number(pid)]?.owner === countryId);
  return Math.min(80, Math.round(18 + (c.economy.spending.intel || 20) * 0.4 + (hasHere ? 22 : 0)));
}

export function computeThreatScoreForCountry(
  state: GameState,
  countryId: string,
  grp: ArmedGroup
): number {
  if (grp.status === 'dissolved') return 0;
  let score = 0;
  if (grp.hostileStateIds.includes(countryId)) score += 32;
  if (grp.primaryCountryIds.includes(countryId)) score += 24;
  let localInfMax = 0;
  let localCount = 0;
  for (const [pidStr, inf] of Object.entries(grp.provinceInfluence)) {
    const p = state.provinces[Number(pidStr)];
    if (p && p.owner === countryId && inf > 5) {
      localCount++;
      localInfMax = Math.max(localInfMax, inf);
    }
  }
  score += Math.min(35, localCount * 8 + localInfMax * 0.25);
  if (grp.maritimeZone === 'red_sea' && ['EGY', 'SAU', 'ISR', 'TUR', 'GBR', 'USA', 'ARE'].includes(countryId)) {
    score += 14;
  }
  if (grp.status === 'disbanding') score = Math.round(score * 0.55);
  if (grp.status === 'weakened') score = Math.round(score * 0.78);
  return Math.max(0, Math.min(100, Math.round(score)));
}

export interface ArmedGroupCountryImpact {
  domesticGroupCount: number;
  activeGroupCount: number;
  maxThreat: number;
  economicPenaltyPct: number; // 0-18% drag on tax & commerce
  internalSecurityScore: number; // 0-100
  stabilityDrag: number;
  unrestPressure: number;
}

export function computeArmedGroupCountryImpact(state: GameState, countryId: string): ArmedGroupCountryImpact {
  const groups = Object.values(state.armedGroups || {});
  if (groups.length === 0) {
    return {
      domesticGroupCount: 0,
      activeGroupCount: 0,
      maxThreat: 0,
      economicPenaltyPct: 0,
      internalSecurityScore: 95,
      stabilityDrag: 0,
      unrestPressure: 0,
    };
  }

  let domesticGroupCount = 0;
  let activeGroupCount = 0;
  let maxThreat = 0;
  let totalInfluenceWeight = 0;

  for (const g of groups) {
    if (g.status === 'dissolved') continue;
    const thr = computeThreatScoreForCountry(state, countryId, g);
    if (thr > maxThreat) maxThreat = thr;

    let domesticProvInf = 0;
    let occupiedDomestic = 0;
    for (const [pidStr, inf] of Object.entries(g.provinceInfluence || {})) {
      const p = state.provinces[Number(pidStr)];
      if (!p) continue;
      if (p.owner === countryId) {
        domesticProvInf += inf;
        if (p.occupiedBy === `REB_ORG_${g.id}`) occupiedDomestic++;
      }
    }

    const isInside = g.primaryCountryIds.includes(countryId) || domesticProvInf > 0;
    if (isInside) {
      domesticGroupCount++;
      if (g.status === 'active') activeGroupCount++;
      const statusWeight = g.status === 'active' ? 1.0 : g.status === 'weakened' ? 0.55 : 0.25;
      totalInfluenceWeight +=
        (Math.min(180, domesticProvInf) * 0.14 + Math.min(25, thr * 0.28) + occupiedDomestic * 14) * statusWeight;
    }
  }

  const c = state.countries[countryId];
  const intelShield = c ? (c.economy.spending.intel || 30) * 0.18 + (c.cabinet?.securityChiefSkill || 25) * 0.15 : 10;
  const rawDrag = Math.max(0, totalInfluenceWeight - intelShield * 0.35);
  const economicPenaltyPct = Math.min(18, Math.round(rawDrag * 0.32));
  const internalSecurityScore = Math.max(12, Math.min(99, Math.round(96 - rawDrag * 1.15 + intelShield * 0.2)));
  const stabilityDrag = +(Math.min(2.2, rawDrag * 0.032)).toFixed(2);
  const unrestPressure = +(Math.min(2.6, rawDrag * 0.04)).toFixed(2);

  return {
    domesticGroupCount,
    activeGroupCount,
    maxThreat,
    economicPenaltyPct,
    internalSecurityScore,
    stabilityDrag,
    unrestPressure,
  };
}

export interface CrossBorderCheckResult {
  allowed: boolean;
  domesticOnly: boolean;
  hasCrossBorderPermission: boolean;
  hostCountryIds: string[];
  reasonTR: string;
}

export function canOperateCrossBorderAgainstGroup(
  state: GameState,
  actorCountryId: string,
  grp: ArmedGroup
): CrossBorderCheckResult {
  const actor = state.countries[actorCountryId];
  if (!actor) {
    return {
      allowed: false,
      domesticOnly: false,
      hasCrossBorderPermission: false,
      hostCountryIds: [],
      reasonTR: 'Operasyon yapacak ülke bulunamadı.',
    };
  }

  const activeProvOwners = new Set<string>();
  for (const [pidStr, inf] of Object.entries(grp.provinceInfluence)) {
    if (inf < 10) continue;
    const p = state.provinces[Number(pidStr)];
    if (p && !p.owner.startsWith('REB_')) activeProvOwners.add(p.owner);
  }
  for (const cid of grp.primaryCountryIds) {
    if (state.countries[cid]) activeProvOwners.add(cid);
  }

  const hasDomesticPresence = activeProvOwners.has(actorCountryId);
  const foreignHosts = Array.from(activeProvOwners).filter((id) => id !== actorCountryId);

  if (hasDomesticPresence && foreignHosts.length === 0) {
    return {
      allowed: true,
      domesticOnly: true,
      hasCrossBorderPermission: true,
      hostCountryIds: [],
      reasonTR: 'Ülke içi meşru güvenlik operasyonu.',
    };
  }

  const permittedHosts: string[] = [];
  const unpermittedHosts: string[] = [];
  for (const hostId of foreignHosts) {
    const rel = actor.relations[hostId];
    const hasMilitaryBase = (state.agreements || []).some(
      (ag) =>
        ag.status === 'active' &&
        ag.type === 'military_base' &&
        ((ag.fromCountryId === actorCountryId && ag.toCountryId === hostId) ||
          (ag.toCountryId === actorCountryId && ag.fromCountryId === hostId))
    );
    const permitted = Boolean(
      rel?.atWar ||
        rel?.militaryAccess ||
        (rel?.allianceUntilDay || 0) > state.day ||
        hasMilitaryBase
    );
    if (permitted) permittedHosts.push(hostId);
    else unpermittedHosts.push(hostId);
  }

  if (hasDomesticPresence || permittedHosts.length > 0) {
    return {
      allowed: true,
      domesticOnly: hasDomesticPresence && permittedHosts.length === 0,
      hasCrossBorderPermission: permittedHosts.length > 0,
      hostCountryIds: foreignHosts,
      reasonTR: hasDomesticPresence
        ? 'Yurt içi + izinli sınır hattı operasyonu.'
        : `Sınır ötesi erişim izni mevcut (${permittedHosts.map((id) => state.countries[id]?.nameTR || id).join(', ')}).`,
    };
  }

  const hostNames = unpermittedHosts.map((id) => state.countries[id]?.nameTR || id).join(', ');
  return {
    allowed: false,
    domesticOnly: false,
    hasCrossBorderPermission: false,
    hostCountryIds: unpermittedHosts,
    reasonTR: `Sınır ötesi izin yok (${hostNames || 'Ev sahibi devlet'} askerî geçiş/üs onayı vermedi).`,
  };
}

function ensureGroupRebelCountry(state: GameState, grp: ArmedGroup, baseProvince: Province): string {
  const rebelId = `REB_ORG_${grp.id}`;
  if (!state.countries[rebelId]) {
    const host = state.countries[baseProvince.owner] || Object.values(state.countries)[0];
    state.countries[rebelId] = {
      ...host,
      id: rebelId,
      iso2: 'RB',
      rank: 199,
      globalRank: 199,
      nameTR: `${grp.shortName} Kontrol Bölgesi`,
      nameEN: `${grp.shortName} Held Zone`,
      partyName: grp.name,
      color: '#dc2626',
      capital: baseProvince.name,
      population: baseProvince.population,
      areaKm2: host?.areaKm2 || 15000,
      government: 'military_dict',
      stability: 30,
      legitimacy: 12,
      unrest: 70,
      mobilization: 'general',
      doctrine: 'asymmetric',
      leaderId: grp.leader.id,
      parties: [],
      factions: [],
      relations: {},
      vassalOf: null,
      sanctionedBy: ['WORLD_COUNCIL'],
      armsEmbargoes: [],
      isPlayer: false,
      powerScore: 10,
      economy: {
        ...host.economy,
        treasury: grp.treasury,
        secretTreasury: Math.round(grp.treasury * 0.2),
        debt: 0,
        taxRate: 15,
        inflation: 22,
        monthlyIncome: 400,
        monthlyExpense: 380,
      },
    };
  }
  return rebelId;
}

function addMarker(
  state: GameState,
  grp: ArmedGroup,
  provinceId: number,
  kind: ArmedGroupAttackMarker['kind']
): void {
  if (!state.armedGroupAttackMarkers) state.armedGroupAttackMarkers = [];
  state.armedGroupAttackMarkers.unshift({
    id: `OGM_${state.day}_${grp.id}_${Math.floor(Math.random() * 9999)}`,
    groupId: grp.id,
    groupName: grp.shortName,
    provinceId,
    kind,
    day: state.day,
    expiresDay: state.day + 22,
  });
  if (state.armedGroupAttackMarkers.length > 36) {
    state.armedGroupAttackMarkers.length = 36;
  }
}

function pickGroupTargetProvince(state: GameState, grp: ArmedGroup, preferredCountryId?: string): Province | undefined {
  const infEntries = Object.entries(grp.provinceInfluence)
    .map(([pid, inf]) => ({ prov: state.provinces[Number(pid)], inf }))
    .filter((x): x is { prov: Province; inf: number } => Boolean(x.prov));

  if (preferredCountryId) {
    const directMatch = infEntries.find((x) => x.prov.owner === preferredCountryId);
    if (directMatch) return directMatch.prov;
    const countryProvs = getCountryProvinces(state, preferredCountryId);
    if (countryProvs.length > 0) {
      return countryProvs.find((p) => !p.isCapital) || countryProvs[0];
    }
  }

  if (infEntries.length > 0) {
    infEntries.sort((a, b) => b.inf - a.inf);
    const pool = infEntries.slice(0, Math.min(3, infEntries.length));
    return pool[Math.floor(Math.random() * pool.length)].prov;
  }

  for (const cid of [...grp.hostileStateIds, ...grp.primaryCountryIds]) {
    const cp = getCountryProvinces(state, cid);
    if (cp.length > 0) return cp[0];
  }
  return undefined;
}

function generateSuccessorLeader(grp: ArmedGroup, day: number, radicalize: boolean): ArmedGroupLeader {
  const codeNum = 10 + Math.floor(Math.random() * 89);
  return {
    id: `LDR_ORG_${grp.id}_${day}`,
    name: grp.leader.isNameUnknown || Math.random() < 0.72 ? 'Lider: Gizli/Bilinmiyor' : `Komutan Kod-${codeNum}`,
    isNameUnknown: true,
    age: 34 + Math.floor(Math.random() * 22),
    dna: generateRandomDNA('male', grp.ideology === 'pmc' ? 'military' : 'suit'),
    traits: {
      charisma: Math.max(32, Math.min(90, grp.leader.traits.charisma + (radicalize ? 8 : -12))),
      caution: Math.max(45, Math.min(96, grp.leader.traits.caution + 6)),
      militarySkill: Math.max(35, Math.min(92, grp.leader.traits.militarySkill + (radicalize ? 12 : -10))),
    },
    status: 'hiding',
    bioTR: radicalize
      ? 'Önceki liderin saf dışı kalmasının ardından komuta devralan daha sertlik yanlısı yeni halef.'
      : 'Liderlik kaybı sonrası geçici koordinasyonu üstlenen yeni saha yöneticisi.',
    appointedDay: day,
  };
}

function maybeSpawnSplinterGroup(state: GameState, parent: ArmedGroup): ArmedGroup | null {
  const splinterId = `${parent.id}_SPLINTER`;
  if (state.armedGroups?.[splinterId]) return null;
  if (parent.fighters < 2400 || Object.keys(state.armedGroups || {}).length >= 30) return null;

  const splitFighters = Math.round(parent.fighters * 0.28);
  parent.fighters = Math.max(300, parent.fighters - splitFighters);

  const splinter: ArmedGroup = {
    ...parent,
    id: splinterId,
    name: `${parent.shortName} Ayrılıkçı Kanadı`,
    shortName: `${parent.shortName}-AK`,
    foundedYear: 2026,
    status: 'active',
    statusNoteTR: `${parent.name} içindeki liderlik krizi sonrası kopan hizip.`,
    fighters: splitFighters,
    treasury: Math.round(parent.treasury * 0.22),
    morale: Math.min(82, parent.morale + 10),
    popularSupport: Math.max(5, Math.round(parent.popularSupport * 0.65)),
    allyGroupIds: [],
    rivalGroupIds: [parent.id],
    parentGroupId: parent.id,
    formerLeaders: [],
    actionHistory: [],
    provinceInfluence: { ...parent.provinceInfluence },
    leader: {
      id: `LDR_ORG_${splinterId}_${state.day}`,
      name: 'Lider: Gizli/Bilinmiyor',
      isNameUnknown: true,
      age: 39,
      dna: generateRandomDNA('male', 'military'),
      traits: { charisma: 58, caution: 78, militarySkill: 70 },
      status: 'hiding',
      bioTR: 'Örgüt içi bölünme sonucu ayrılıkçı kanadın başına geçen saha komutanı.',
      appointedDay: state.day,
    },
  };
  parent.rivalGroupIds = Array.from(new Set([...parent.rivalGroupIds, splinterId]));
  state.armedGroups![splinterId] = splinter;
  return splinter;
}

/**
 * Central armed-group action dispatcher shared by simulation AI & debug triggers.
 */
export function orgAction(
  state: GameState,
  orgId: string,
  actionType: OrgActionType,
  targetCountryId?: string
): { ok: boolean; msg: string } {
  initializeArmedGroups(state);
  const grp = state.armedGroups?.[orgId];
  if (!grp) return { ok: false, msg: 'Silahlı örgüt bulunamadı.' };
  if (grp.status === 'dissolved') return { ok: false, msg: `${grp.name} dağılmış durumda.` };

  const targetProv = pickGroupTargetProvince(state, grp, targetCountryId);
  const targetCId = targetCountryId || targetProv?.owner || grp.hostileStateIds[0] || grp.primaryCountryIds[0];
  const targetC = targetCId ? state.countries[targetCId] : undefined;
  const dateStr = formatGameDate(state);

  const pushHist = (summaryTR: string, markerKind?: ArmedGroupAttackMarker['kind']) => {
    grp.lastActionDay = state.day;
    grp.actionHistory.unshift({
      id: `AGH_${state.day}_${Math.floor(Math.random() * 9999)}`,
      day: state.day,
      dateStr,
      type: actionType,
      targetCountryId: targetC?.id,
      targetProvinceId: targetProv?.id,
      summaryTR,
    });
    if (grp.actionHistory.length > 25) grp.actionHistory.length = 25;
    if (markerKind && targetProv) addMarker(state, grp, targetProv.id, markerKind);
  };

  if (actionType === 'fundraise_recruit') {
    const rev = Math.round(650 + grp.weaponLevel * 140 + (grp.terrorListedByCouncil ? 0 : 350));
    const recruits = Math.round(80 + grp.popularSupport * 5 + Math.random() * 140);
    grp.treasury += rev;
    grp.fighters = Math.min(140_000, grp.fighters + recruits);
    grp.morale = Math.min(95, grp.morale + 2);
    const summary = `${grp.shortName}, finansman ve saha katılımıyla +${recruits} militan ve +$${rev} kaynak sağladı.`;
    pushHist(summary);
    return { ok: true, msg: summary };
  }

  if (actionType === 'maritime_piracy') {
    const routeIds = grp.maritimeZone === 'red_sea' ? ['RT_SUEZ'] : grp.maritimeZone === 'horn_of_africa' ? ['RT_SUEZ', 'RT_MALACCA'] : ['RT_NATLANTIC'];
    for (const rId of routeIds) {
      const rt = (state.tradeRoutes || []).find((r) => r.id === rId);
      if (rt) {
        rt.piracyRisk = Math.min(95, rt.piracyRisk + 12);
        rt.costMult = +(Math.min(2.1, rt.costMult + 0.08)).toFixed(2);
      }
    }
    if (grp.maritimeZone === 'red_sea' && state.straitStates?.bab_el_mandeb) {
      state.straitStates.bab_el_mandeb.tollMultiplier = Math.min(2.2, +(state.straitStates.bab_el_mandeb.tollMultiplier + 0.15).toFixed(2));
    }
    grp.treasury += 1400;
    const summary = `${grp.name}, deniz ticaret koridorunda ticari gemilere yönelik saldırı/taciz gerçekleştirdi; navlun ve sigorta riski arttı.`;
    pushHist(summary, 'maritime');
    state.news.unshift(
      makeOrgNews(state, targetC?.id || state.playerCountryId, 'maritime', `Deniz Güvenliği Alarmı: ${grp.shortName} Gemi Saldırısı`, summary, true)
    );
    return { ok: true, msg: summary };
  }

  if (actionType === 'group_clash') {
    const rivalId = grp.rivalGroupIds.find((id) => state.armedGroups?.[id] && state.armedGroups[id].status !== 'dissolved');
    const rival = rivalId ? state.armedGroups![rivalId] : undefined;
    if (!rival) return { ok: false, msg: 'Çatışacak aktif rakip örgüt bulunamadı.' };
    const lossA = Math.round(60 + Math.random() * 140);
    const lossB = Math.round(70 + Math.random() * 160);
    grp.fighters = Math.max(100, grp.fighters - lossA);
    rival.fighters = Math.max(100, rival.fighters - lossB);
    const summary = `${grp.shortName} ile ${rival.shortName} güçleri arasında saha hakimiyeti çatışması yaşandı.`;
    pushHist(summary, 'raid');
    return { ok: true, msg: summary };
  }

  if (actionType === 'territorial_push' && targetProv && targetC && !targetC.id.startsWith('REB_')) {
    const curInf = grp.provinceInfluence[targetProv.id] ?? 25;
    grp.provinceInfluence[targetProv.id] = Math.min(100, curInf + 18);
    targetProv.unrest = Math.min(100, (targetProv.unrest ?? 0) + 8);
    targetProv.loyalty = Math.max(5, targetProv.loyalty - 7);
    let flipped = false;
    if (grp.provinceInfluence[targetProv.id] >= 74 && (targetC.stability < 38 || (targetProv.unrest ?? 0) > 62) && !targetProv.isCapital) {
      const rebelId = ensureGroupRebelCountry(state, grp, targetProv);
      targetProv.occupiedBy = rebelId;
      flipped = true;
    }
    const summary = flipped
      ? `${grp.name}, zayıf otoriteden yararlanarak ${targetProv.name} (${targetC.nameTR}) bölgesinde fiilî kontrol kurdu!`
      : `${grp.name}, ${targetProv.name} (${targetC.nameTR}) kırsalında saha etkinliğini %${grp.provinceInfluence[targetProv.id]} düzeyine çıkardı.`;
    pushHist(summary, 'territory');
    if (targetC.isPlayer || flipped) {
      state.news.unshift(
        makeOrgNews(state, targetC.id, 'crisis', `${grp.shortName} Saha Hakimiyeti Baskısı: ${targetProv.name}`, summary, flipped)
      );
    }
    return { ok: true, msg: summary };
  }

  // Strategic military / infrastructure / security actions (explicitly non-civilian military & infra framing)
  if (targetProv && targetC) {
    grp.provinceInfluence[targetProv.id] = Math.min(100, (grp.provinceInfluence[targetProv.id] ?? 20) + 6);
    targetC.stability = Math.max(8, targetC.stability - (actionType === 'assassination' ? 3 : 2));
    targetProv.unrest = Math.min(100, (targetProv.unrest ?? 0) + 5);

    // Damage garrison or strategic infra in province
    const localArmy = Object.values(state.armies).find(
      (a) => a.provinceId === targetProv.id && a.ownerId === targetC.id
    );
    if (localArmy && (actionType === 'military_raid' || actionType === 'ambush' || actionType === 'border_raid' || actionType === 'rocket_drone')) {
      const dmg = Math.min(localArmy.manpower - 300, Math.round(120 + grp.weaponLevel * 45));
      if (dmg > 0) localArmy.manpower -= dmg;
      localArmy.morale = Math.max(15, localArmy.morale - 4);
    }
    if (actionType === 'bombing' || actionType === 'rocket_drone') {
      targetC.economy.treasury = Math.max(0, targetC.economy.treasury - convertUsdToCountryTreasury(220, targetC));
    }

    const markerKind: ArmedGroupAttackMarker['kind'] =
      actionType === 'ambush'
        ? 'ambush'
        : actionType === 'bombing' || actionType === 'rocket_drone'
        ? 'bombing'
        : 'raid';

    const label = ORG_ACTION_LABELS_TR[actionType] || 'Güvenlik Olayı';
    const summary = `${grp.name}, ${targetC.nameTR} / ${targetProv.name} hattında ${label.toLowerCase()} düzenledi.`;
    pushHist(summary, markerKind);

    if (targetC.isPlayer || actionType === 'assassination' || actionType === 'rocket_drone' || targetC.globalRank <= 20) {
      state.news.unshift(
        makeOrgNews(state, targetC.id, 'crisis', `${grp.shortName} Eylemi: ${targetProv.name} (${label})`, summary, targetC.isPlayer)
      );
    }
    return { ok: true, msg: summary };
  }

  return { ok: false, msg: 'Hedef bölge bulunamadı.' };
}

export function runOrgTick(
  state: GameState,
  activityLevel: ArmedGroupActivityLevel = 'normal'
): NewsItem[] {
  const news: NewsItem[] = [];
  initializeArmedGroups(state);

  // Decay old map pulse markers
  state.armedGroupAttackMarkers = (state.armedGroupAttackMarkers || []).filter(
    (m) => m.expiresDay > state.day
  );

  if (state.speed === 0 || activityLevel === 'off') return news;

  // Run substantive org simulation weekly/monthly (every 10 days) for performance & clarity
  if (state.day % 10 !== 0) return news;

  const actMult = activityLevel === 'low' ? 0.45 : activityLevel === 'high' ? 1.65 : 1.0;

  for (const grp of Object.values(state.armedGroups || {})) {
    if (grp.status === 'dissolved') continue;

    // Disbanding groups gradually wind down unless destabilized
    if (grp.status === 'disbanding') {
      grp.fighters = Math.max(0, Math.round(grp.fighters * 0.985));
      grp.morale = Math.max(10, grp.morale - 1);
      if (grp.fighters <= 120) {
        grp.status = 'dissolved';
        grp.statusNoteTR = 'Silah bırakma ve örgütsel fesih süreci tamamlandı.';
        news.push(
          makeOrgNews(state, grp.primaryCountryIds[0], 'politics', `${grp.name} Tamamen Dağıldı`, `${grp.name} unsurları silah bırakma sürecini tamamladı.`, true)
        );
        continue;
      }
    }

    if (grp.ceasefireUntilDay && grp.ceasefireUntilDay > state.day) {
      continue;
    }

    // Dynamic status evolution over time based on manpower, morale, and funding
    if (grp.status === 'active' && (grp.fighters < 850 || grp.morale < 28 || grp.treasury < 250)) {
      grp.status = 'weakened';
      grp.statusNoteTR = 'Ağır kayıp ve kaynak darlığı nedeniyle örgüt zayıfladı.';
    } else if (grp.status === 'weakened') {
      if (grp.fighters >= 1650 && grp.morale >= 48 && grp.treasury >= 1400) {
        grp.status = 'active';
        grp.statusNoteTR = 'Yeniden toparlanan militan ve finansmanla aktif eylem safhasına döndü.';
      } else if (grp.fighters < 340 && grp.morale < 20) {
        grp.status = 'disbanding';
        grp.statusNoteTR = 'Sürekli baskı altında kadroları eriyen yapı çözülme sürecine girdi.';
      }
    }

    // Periodic fundraising & passive domestic security / intel evolution
    if (state.day % 30 === 0) {
      const monthlyCash =
        (grp.incomeSources.length * 420 + grp.fighters * 0.06) *
        (grp.terrorListedByCouncil ? 0.65 : 1.0);
      grp.treasury += Math.round(monthlyCash);
      for (const spId of grp.sponsorStateIds) {
        const sp = state.countries[spId];
        if (sp && !sp.isExileMode) {
          grp.treasury += 900;
        }
      }

      // Host countries with strong intelligence & security spending track & slowly contain domestic cells
      state.countryIntelOnGroups = state.countryIntelOnGroups || {};
      const hostIds = new Set<string>([...grp.primaryCountryIds, ...grp.hostileStateIds]);
      for (const pidStr of Object.keys(grp.provinceInfluence || {})) {
        const p = state.provinces[Number(pidStr)];
        if (p) hostIds.add(p.owner);
      }
      for (const cId of hostIds) {
        const c = state.countries[cId];
        if (!c || c.isExileMode) continue;
        state.countryIntelOnGroups[cId] = state.countryIntelOnGroups[cId] || {};
        const intelEffort = (c.economy.spending.intel || 30) / 100;
        const passiveIntelGain = Math.max(1, Math.round(intelEffort * 6 + (c.cabinet?.securityChiefSkill || 25) * 0.04));
        const curIntel = getGroupIntelForCountry(state, cId, grp.id);
        state.countryIntelOnGroups[cId][grp.id] = Math.min(100, curIntel + passiveIntelGain);

        if (intelEffort >= 0.55) {
          for (const pidStr of Object.keys(grp.provinceInfluence || {})) {
            const p = state.provinces[Number(pidStr)];
            if (p && p.owner === cId && grp.provinceInfluence[p.id] > 8) {
              grp.provinceInfluence[p.id] = Math.max(5, grp.provinceInfluence[p.id] - 2);
            }
          }
        }
      }
    }

    // Apply gradual domestic stability & public order pressure on host countries
    if (state.day % 30 === 0 && grp.status === 'active') {
      const affectedCountries = new Set<string>();
      for (const pidStr of Object.keys(grp.provinceInfluence || {})) {
        const pid = Number(pidStr);
        const p = state.provinces[pid];
        const inf = grp.provinceInfluence[pid] || 0;
        if (p && inf >= 22) {
          affectedCountries.add(p.owner);
          p.unrest = Math.min(100, (p.unrest ?? 0) + (inf >= 55 ? 2 : 1));
        }
      }
      for (const cId of affectedCountries) {
        const host = state.countries[cId];
        if (!host || host.isExileMode) continue;
        const impact = computeArmedGroupCountryImpact(state, cId);
        host.stability = Math.max(8, +(host.stability - impact.stabilityDrag * 0.55).toFixed(1));
        host.unrest = Math.min(100, +(host.unrest + impact.unrestPressure * 0.65).toFixed(1));
      }
    }

    // Decide probabilistic action
    const baseChance =
      (grp.status === 'disbanding' ? 0.035 : grp.status === 'weakened' ? 0.075 : 0.14) * actMult;
    if (Math.random() > baseChance) continue;

    let action: OrgActionType = 'military_raid';
    const roll = Math.random();
    if (grp.maritimeZone && grp.maritimeZone !== 'none' && roll < 0.34) {
      action = 'maritime_piracy';
    } else if (grp.rivalGroupIds.length > 0 && roll < 0.44) {
      action = 'group_clash';
    } else if (roll < 0.58) {
      action = 'fundraise_recruit';
    } else if (roll < 0.72) {
      action = Math.random() < 0.5 ? 'ambush' : 'border_raid';
    } else if (roll < 0.86) {
      action = grp.weaponLevel >= 7 ? 'rocket_drone' : 'bombing';
    } else if (roll < 0.94) {
      action = 'territorial_push';
    } else {
      action = 'assassination';
    }

    const beforeLen = state.news.length;
    orgAction(state, grp.id, action);
    if (state.news.length > beforeLen) {
      // Keep daily news clean; orgAction already pushes onto state.news, so don't duplicate
    }
  }

  return news;
}

export function investGroupCounterIntel(
  state: GameState,
  countryId: string,
  groupId: string,
  budgetUsd = 450
): { ok: boolean; msg: string } {
  initializeArmedGroups(state);
  const c = state.countries[countryId];
  const grp = state.armedGroups?.[groupId];
  if (!c || !grp) return { ok: false, msg: 'Ülke veya örgüt bulunamadı.' };

  const cost = convertUsdToCountryTreasury(budgetUsd, c);
  if (c.economy.treasury < cost) {
    return {
      ok: false,
      msg: `İstihbarat bütçesi için ${cost.toLocaleString('tr-TR')} ${c.currencyCode} gerekiyor.`,
    };
  }
  c.economy.treasury -= cost;
  state.countryIntelOnGroups = state.countryIntelOnGroups || {};
  state.countryIntelOnGroups[countryId] = state.countryIntelOnGroups[countryId] || {};
  const cur = getGroupIntelForCountry(state, countryId, groupId);
  const next = Math.min(100, cur + 18);
  state.countryIntelOnGroups[countryId][groupId] = next;
  return {
    ok: true,
    msg: `${grp.shortName} istihbarat kapsama oranı %${next} düzeyine çıkarıldı (-${cost.toLocaleString('tr-TR')} ${c.currencyCode}).`,
  };
}

export function runCounterTerrorOp(
  state: GameState,
  countryId: string,
  groupId: string,
  opType: CounterMeasureOpType,
  allowUnauthorizedCrossBorder = false
): { ok: boolean; msg: string } {
  initializeArmedGroups(state);
  const c = state.countries[countryId];
  const grp = state.armedGroups?.[groupId];
  if (!c || !grp) return { ok: false, msg: 'Ülke veya örgüt bulunamadı.' };
  if (grp.status === 'dissolved') return { ok: false, msg: `${grp.name} zaten dağılmış.` };

  const intel = getGroupIntelForCountry(state, countryId, groupId);
  const crossCheck = canOperateCrossBorderAgainstGroup(state, countryId, grp);

  const kineticOps: CounterMeasureOpType[] = ['ground_op', 'airstrike_uav', 'special_forces', 'leader_target'];
  if (kineticOps.includes(opType) && !crossCheck.allowed && !allowUnauthorizedCrossBorder) {
    return { ok: false, msg: `Operasyon engellendi: ${crossCheck.reasonTR}` };
  }

  // Minimum intel thresholds
  if (opType === 'special_forces' && intel < 30) {
    return { ok: false, msg: 'İstihbarat puanı yetersiz (Özel Kuvvet baskını için en az %30 istihbarat gerekli).' };
  }
  if (opType === 'leader_target' && intel < 50) {
    return { ok: false, msg: 'İstihbarat puanı yetersiz (Lider hedefleme için en az %50 istihbarat gerekli).' };
  }

  const usdCosts: Record<CounterMeasureOpType, number> = {
    ground_op: 750,
    airstrike_uav: 620,
    special_forces: 540,
    leader_target: 850,
    border_security: 480,
    financial_disruption: 420,
    soft_power: 520,
    disarmament_talks: 300,
  };
  const cost = convertUsdToCountryTreasury(usdCosts[opType], c);
  if (c.economy.treasury < cost) {
    return { ok: false, msg: `Operasyon bütçesi yetersiz (${cost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli).` };
  }
  c.economy.treasury -= cost;

  // Unauthorized cross-border diplomatic fallout
  if (kineticOps.includes(opType) && !crossCheck.allowed && allowUnauthorizedCrossBorder) {
    for (const hId of crossCheck.hostCountryIds) {
      const host = state.countries[hId];
      if (!host) continue;
      if (c.relations[hId]) {
        c.relations[hId].score = Math.max(-100, c.relations[hId].score - 38);
      }
      if (host.relations[countryId]) {
        host.relations[countryId].score = Math.max(-100, host.relations[countryId].score - 42);
        host.relations[countryId].casusBelliUntilDay = state.day + 240;
      }
    }
    c.legitimacy = Math.max(10, c.legitimacy - 6);
  }

  const dateStr = formatGameDate(state);
  const recordOpHistory = (text: string) => {
    grp.actionHistory.unshift({
      id: `OP_${state.day}_${Math.floor(Math.random() * 9999)}`,
      day: state.day,
      dateStr,
      type: `counter_${opType}`,
      targetCountryId: countryId,
      summaryTR: text,
    });
  };

  if (opType === 'border_security') {
    for (const [pidStr] of Object.entries(grp.provinceInfluence)) {
      const p = state.provinces[Number(pidStr)];
      if (p && p.owner === countryId) {
        grp.provinceInfluence[p.id] = Math.max(0, (grp.provinceInfluence[p.id] || 0) - 18);
        p.unrest = Math.max(0, (p.unrest ?? 0) - 6);
      }
    }
    state.countryIntelOnGroups![countryId][groupId] = Math.min(100, intel + 8);
    const msg = `${c.nameTR}, sınır güvenliği ve iç istihbarat kalkanını güçlendirdi (${grp.shortName} sızma etkisi düştü).`;
    recordOpHistory(msg);
    return { ok: true, msg };
  }

  if (opType === 'financial_disruption') {
    const drain = Math.round(grp.treasury * 0.28);
    grp.treasury = Math.max(0, grp.treasury - drain);
    grp.morale = Math.max(15, grp.morale - 6);
    for (const spId of grp.sponsorStateIds) {
      const sp = state.countries[spId];
      if (sp) sp.legitimacy = Math.max(12, sp.legitimacy - 4);
    }
    const msg = `${grp.shortName} finansman ağlarına darbe vuruldu (-$${drain.toLocaleString('tr-TR')} örgütsel bütçe).`;
    recordOpHistory(msg);
    return { ok: true, msg };
  }

  if (opType === 'soft_power') {
    grp.popularSupport = Math.max(2, grp.popularSupport - 9);
    for (const [pidStr] of Object.entries(grp.provinceInfluence)) {
      const p = state.provinces[Number(pidStr)];
      if (p && p.owner === countryId) {
        p.loyalty = Math.min(100, p.loyalty + 7);
        grp.provinceInfluence[p.id] = Math.max(0, (grp.provinceInfluence[p.id] || 0) - 12);
      }
    }
    const msg = `Bölgesel kalkınma ve toplumsal uyum programı başlatıldı (${grp.shortName} taban desteği -%9).`;
    recordOpHistory(msg);
    return { ok: true, msg };
  }

  if (opType === 'disarmament_talks') {
    const canDisarm =
      grp.status === 'disbanding' ||
      grp.morale <= 48 ||
      grp.fighters <= 1800 ||
      grp.popularSupport <= 15;
    if (canDisarm) {
      grp.status = grp.status === 'disbanding' ? 'dissolved' : 'disbanding';
      grp.ceasefireUntilDay = state.day + 180;
      grp.fighters = Math.round(grp.fighters * 0.65);
      grp.statusNoteTR =
        grp.status === 'dissolved'
          ? `${c.nameTR} ile yürütülen silahsızlanma müzakeresi sonucu örgüt dağıldı.`
          : `${c.nameTR} ile silah bırakma ve tasfiye takvimi üzerinde anlaşmaya varıldı.`;
      recordOpHistory(grp.statusNoteTR);
      state.news.unshift(makeOrgNews(state, countryId, 'politics', `Tarihi Gelişme: ${grp.name} Silah Bırakma Süreci`, grp.statusNoteTR, true));
      return { ok: true, msg: grp.statusNoteTR };
    }
    grp.ceasefireUntilDay = state.day + 45;
    const msg = `${grp.shortName} ile geçici çatışmasızlık/müzakere kanalı açıldı (45 gün ateşkes); kalıcı fesih için baskı artırılmalı.`;
    recordOpHistory(msg);
    return { ok: true, msg };
  }

  if (opType === 'leader_target') {
    const cautionFactor = grp.leader.traits.caution;
    const hitProb = Math.max(0.22, Math.min(0.88, (intel - cautionFactor * 0.38 + 30) / 100));
    const targetProv = pickGroupTargetProvince(state, grp, countryId);
    if (targetProv) addMarker(state, grp, targetProv.id, 'leader_op');

    if (Math.random() <= hitProb) {
      const oldLeader = { ...grp.leader, status: (Math.random() < 0.72 ? 'dead' : 'captured') as 'dead' | 'captured' };
      grp.formerLeaders.unshift(oldLeader);
      grp.morale = Math.max(12, grp.morale - 24);
      grp.fighters = Math.max(200, Math.round(grp.fighters * 0.86));
      grp.ceasefireUntilDay = state.day + 25;

      const radicalize = Math.random() < 0.45;
      grp.leader = generateSuccessorLeader(grp, state.day, radicalize);
      const splinter = grp.morale < 46 ? maybeSpawnSplinterGroup(state, grp) : null;

      // Civilian risk if caution is very high
      const collateral = cautionFactor > 80 && Math.random() < 0.35;
      if (collateral) {
        c.legitimacy = Math.max(10, c.legitimacy - 5);
      }

      const msg = `${grp.shortName} liderlik kadrosuna yönelik nokta operasyon başarıyla sonuçlandı (${oldLeader.status === 'dead' ? 'Etkisiz hale getirildi' : 'Yakalandı'}).${splinter ? ` Örgüt içi bölünme sonucu ${splinter.shortName} koptu!` : ''}${collateral ? ' Operasyonda sivil çevre hasarı uluslararası tepki çekti.' : ''}`;
      recordOpHistory(msg);
      state.news.unshift(makeOrgNews(state, countryId, 'war', `Liderlik Operasyonu: ${grp.shortName} Komutası Vuruldu`, msg, true));
      return { ok: true, msg };
    } else {
      c.legitimacy = Math.max(10, c.legitimacy - 2);
      const msg = `${grp.shortName} liderini hedef alan operasyon, yüksek gizlilik tedbirleri nedeniyle başarısız oldu.`;
      recordOpHistory(msg);
      return { ok: false, msg };
    }
  }

  // ground_op, airstrike_uav, special_forces
  const powerMult = opType === 'ground_op' ? 1.15 : opType === 'airstrike_uav' ? 0.95 : 1.25;
  const fighterLoss = Math.min(grp.fighters - 100, Math.round((240 + intel * 7) * powerMult));
  if (fighterLoss > 0) grp.fighters -= fighterLoss;
  grp.morale = Math.max(12, grp.morale - Math.round(7 * powerMult));
  for (const pidStr of Object.keys(grp.provinceInfluence)) {
    const pid = Number(pidStr);
    const p = state.provinces[pid];
    if (p && (p.owner === countryId || crossCheck.hostCountryIds.includes(p.owner))) {
      grp.provinceInfluence[pid] = Math.max(0, (grp.provinceInfluence[pid] || 0) - 14);
      if (p.occupiedBy === `REB_ORG_${grp.id}` && grp.provinceInfluence[pid] < 45) {
        p.occupiedBy = null;
      }
    }
  }
  const targetProv = pickGroupTargetProvince(state, grp, countryId);
  if (targetProv) addMarker(state, grp, targetProv.id, opType === 'airstrike_uav' ? 'airstrike' : 'raid');

  if (grp.fighters <= 250 && grp.morale <= 22) {
    grp.status = 'weakened';
  }
  const opName = opType === 'ground_op' ? 'Kara Operasyonu' : opType === 'airstrike_uav' ? 'SİHA / Hava Harekâtı' : 'Özel Kuvvet Baskını';
  const msg = `${c.nameTR} tarafından ${grp.shortName} hedeflerine ${opName} icra edildi (-${Math.max(0, fighterLoss)} unsur).`;
  recordOpHistory(msg);
  return { ok: true, msg };
}

export function sponsorArmedGroupSecretly(
  state: GameState,
  sponsorCountryId: string,
  groupId: string,
  usdAmount = 800
): { ok: boolean; msg: string } {
  initializeArmedGroups(state);
  const c = state.countries[sponsorCountryId];
  const grp = state.armedGroups?.[groupId];
  if (!c || !grp) return { ok: false, msg: 'Ülke veya örgüt bulunamadı.' };
  if (grp.status === 'dissolved') return { ok: false, msg: 'Dağılmış bir örgüt desteklenemez.' };

  const cost = convertUsdToCountryTreasury(usdAmount, c);
  if ((c.economy.secretTreasury || 0) < cost) {
    return {
      ok: false,
      msg: `Gizli Kasa bakiyesi yetersiz (${cost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli).`,
    };
  }
  c.economy.secretTreasury -= cost;
  if (!grp.sponsorStateIds.includes(sponsorCountryId)) grp.sponsorStateIds.push(sponsorCountryId);
  grp.treasury += usdAmount * 2;
  grp.fighters = Math.min(140_000, grp.fighters + 320);
  grp.weaponLevel = Math.min(10, grp.weaponLevel + (Math.random() < 0.3 ? 1 : 0));

  // Exposure check
  const exposeProb = grp.terrorListedByCouncil ? 0.34 : 0.18;
  const exposed = Math.random() < exposeProb;
  if (exposed) {
    c.legitimacy = Math.max(8, c.legitimacy - 14);
    if (!c.sanctionedBy.includes('WORLD_COUNCIL')) c.sanctionedBy.push('WORLD_COUNCIL');
    for (const hId of grp.hostileStateIds) {
      const hc = state.countries[hId];
      if (!hc) continue;
      if (hc.relations[sponsorCountryId]) {
        hc.relations[sponsorCountryId].score = Math.max(-100, hc.relations[sponsorCountryId].score - 40);
        hc.relations[sponsorCountryId].casusBelliUntilDay = state.day + 365;
      }
    }
    state.news.unshift(
      makeOrgNews(
        state,
        sponsorCountryId,
        'intrigue',
        `İFŞA SKANDALI: ${c.nameTR} Gizli Kasasından ${grp.shortName} Desteği!`,
        `Uluslararası istihbarat raporları ${c.nameTR} yönetiminin ${grp.name} yapısına gizli finansman aktardığını ortaya çıkardı.`,
        true
      )
    );
    return {
      ok: true,
      msg: `DİKKAT: Gizli destek ifşa oldu! Meşruiyet -14, Konsey yaptırımı ve hedef devletlere Casus Belli tetiklendi.`,
    };
  }

  return {
    ok: true,
    msg: `Gizli Kasa üzerinden ${grp.shortName} yapısına +$${usdAmount * 2} örtülü finansman aktarıldı.`,
  };
}

export function proposeCounterTerrorCoalition(
  state: GameState,
  proposerId: string,
  partnerId: string,
  groupId: string
): { ok: boolean; msg: string } {
  initializeArmedGroups(state);
  const p = state.countries[proposerId];
  const partner = state.countries[partnerId];
  const grp = state.armedGroups?.[groupId];
  if (!p || !partner || !grp) return { ok: false, msg: 'Ülke veya örgüt bulunamadı.' };
  const rel = p.relations[partnerId];
  if (rel?.atWar || (rel?.score ?? 0) < -30) {
    return { ok: false, msg: `${partner.nameTR} ile diplomatik ilişki yetersiz.` };
  }

  if (!p.relations[partnerId]) {
    p.relations[partnerId] = {
      score: 12,
      atWar: false,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: true,
      embargo: false,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: state.day,
    };
  } else {
    p.relations[partnerId].score = Math.min(100, p.relations[partnerId].score + 12);
    p.relations[partnerId].militaryAccess = true;
  }
  if (partner.relations[proposerId]) {
    partner.relations[proposerId].score = Math.min(100, partner.relations[proposerId].score + 12);
    partner.relations[proposerId].militaryAccess = true;
  }

  // Share intel
  const pIntel = getGroupIntelForCountry(state, proposerId, groupId);
  state.countryIntelOnGroups = state.countryIntelOnGroups || {};
  state.countryIntelOnGroups[proposerId] = state.countryIntelOnGroups[proposerId] || {};
  state.countryIntelOnGroups[proposerId][groupId] = Math.min(100, pIntel + 15);

  return {
    ok: true,
    msg: `${partner.nameTR} ile ${grp.shortName} karşıtı Ortak Güvenlik & İstihbarat Koalisyonu kuruldu (+15 İstihbarat, Sınır Ötesi Geçiş Açıldı).`,
  };
}

export function triggerDebugOrgAction(
  state: GameState,
  groupId: string,
  actionType: OrgActionType,
  targetCountryId?: string
): { ok: boolean; msg: string } {
  return orgAction(state, groupId, actionType, targetCountryId);
}

/**
 * Monthly evaluation across ALL scenarios:
 * When an armed group / sect reaches >=90% influence in a host country's province(s)
 * (or >=90% combined strength proxy), it can spark a rare civil war — especially
 * in weak/unstable states. Strong stable states remain resilient.
 */
export function processArmedGroupsMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  if (!state.armedGroups) return news;

  // Build quick lookup of existing civil wars
  const activeWarKeys = new Set<string>();
  for (const w of Object.values(state.wars || {})) {
    for (const id of w.attackers) activeWarKeys.add(id);
    for (const id of w.defenders) activeWarKeys.add(id);
  }

  for (const grp of Object.values(state.armedGroups)) {
    if (!grp || grp.status === 'dissolved') continue;

    // Slight organic growth/decay in weak vs strong host provinces
    const infEntries = Object.entries(grp.provinceInfluence || {}).filter(([, val]) => val > 0);
    if (infEntries.length === 0) continue;

    // Group high-influence provinces by owner country
    const byCountry = new Map<string, Array<{ provId: number; inf: number }>>();
    for (const [pidStr, rawVal] of infEntries) {
      const provId = Number(pidStr);
      const prov = state.provinces[provId];
      if (!prov) continue;
      const hostId = prov.owner;
      const hostC = state.countries[hostId];
      if (!hostC || hostC.isStatelessOrg || hostC.isExileMode || hostId.startsWith('REB_')) continue;
      let val = rawVal;
      if (hostC.stability < 45 || (hostC.unrest ?? 0) > 45) {
        val = Math.min(100, val + (hostC.stability < 30 ? 2 : 1));
        grp.provinceInfluence[provId] = val;
      } else if (hostC.stability > 78 && (hostC.unrest ?? 0) < 20) {
        val = Math.max(0, val - 1);
        grp.provinceInfluence[provId] = val;
      }
      if (val >= 90) {
        let arr = byCountry.get(hostId);
        if (!arr) {
          arr = [];
          byCountry.set(hostId, arr);
        }
        arr.push({ provId, inf: val });
      }
    }

    for (const [hostId, strongProvs] of byCountry.entries()) {
      const hostC = state.countries[hostId];
      if (!hostC) continue;
      const rebId = `REB_ORG_${grp.id}`;
      // Skip if this group already wages a civil war
      if (activeWarKeys.has(rebId)) continue;
      // Avoid piling civil wars onto already collapsing countries if they already have one
      if (activeWarKeys.has(hostId) && Object.values(state.wars || {}).some((w) => w.isCivilWar && w.targetCountryId === hostId)) {
        continue;
      }

      // Only realistic when the host country is weak/vulnerable (stability < 58 or unrest >= 38)
      const isWeak = hostC.stability < 58 || (hostC.unrest ?? 0) >= 38;
      if (!isWeak) continue;

      // Require host to have at least 2 provinces so civil war splits territory cleanly
      const hostAllProvs = Object.values(state.provinces).filter((p) => p.owner === hostId);
      if (hostAllProvs.length < 2) continue;

      // Rare, difficult monthly probability (scaled by weakness: ~2.5% to ~6%)
      const weaknessFactor = Math.max(0, (58 - hostC.stability) / 58) + Math.max(0, ((hostC.unrest ?? 0) - 38) / 100);
      const triggerChance = Math.min(0.06, 0.02 + weaknessFactor * 0.032);
      if (Math.random() > triggerChance) continue;

      // Pick up to 2 highest-influence non-capital provinces
      const sorted = strongProvs
        .map((e) => ({ ...e, prov: state.provinces[e.provId] }))
        .filter((e) => e.prov && !e.prov.isCapital)
        .sort((a, b) => b.inf - a.inf)
        .slice(0, Math.min(2, hostAllProvs.length - 1));
      if (sorted.length === 0) continue;

      const mainProv = sorted[0].prov!;
      const clonedHost: Country = JSON.parse(JSON.stringify(hostC));
      state.countries[rebId] = {
        ...clonedHost,
        id: rebId,
        iso2: 'RB',
        iso3: rebId,
        nameTR: `${grp.shortName} İsyancıları`,
        nameEN: `${grp.shortName} Insurgents`,
        customName: `${grp.shortName} İsyancıları`,
        color: '#b91c1c',
        isPlayer: false,
        isStatelessOrg: false,
        isOppositionMode: false,
        isExileMode: false,
        capital: mainProv.name,
        population: Math.max(30000, sorted.reduce((s, x) => s + (x.prov!.population || 0), 0)),
        stability: 50,
        legitimacy: 42,
        relations: {
          [hostId]: {
            score: -100,
            atWar: true,
            embargo: false,
            truceUntilDay: 0,
            allianceUntilDay: 0,
            nonAggressionUntilDay: 0,
            militaryAccess: false,
            casusBelliUntilDay: 0,
            lastEnvoyDay: -999,
          },
        },
        economy: {
          ...clonedHost.economy,
          treasury: Math.max(8000, Math.round((grp.treasury || 4000) * 0.6)),
          debt: 0,
        },
      };

      hostC.relations[rebId] = {
        score: -100,
        atWar: true,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      };
      hostC.stability = Math.max(5, hostC.stability - 12);
      hostC.unrest = Math.min(100, (hostC.unrest ?? 20) + 18);

      for (const item of sorted) {
        const p = item.prov!;
        p.owner = rebId;
        p.occupiedBy = null;
        p.unrest = Math.min(100, (p.unrest || 25) + 30);
        const unitId = `ARMY_ORG_CW_${state.day}_${p.id}`;
        state.armies[unitId] = {
          id: unitId,
          name: `${grp.shortName} ${p.name} Milisi`,
          ownerId: rebId,
          provinceId: p.id,
          targetProvinceId: null,
          moveProgress: 0,
          stance: 'defend',
          unitType: 'militia',
          manpower: Math.max(4500, Math.min(14000, Math.round((grp.fighters || 8000) * 0.5))),
          morale: 80,
          supply: 100,
          experience: 28,
          generalId: null,
          isRebelMilitia: true,
        };
      }

      const warId = `WAR_ORG_CW_${state.day}_${grp.id}`;
      state.wars[warId] = {
        id: warId,
        name: `${hostC.nameTR} — ${grp.shortName} İç Savaşı`,
        attackers: [rebId],
        defenders: [hostId],
        warScore: 10,
        startDay: state.day,
        attackerBattlesWon: 0,
        defenderBattlesWon: 0,
        isCivilWar: true,
        targetCountryId: hostId,
      };

      activeWarKeys.add(rebId);
      activeWarKeys.add(hostId);
      grp.status = 'active';
      grp.provinceInfluence[mainProv.id] = 75;

      news.push(
        makeOrgNews(
          state,
          hostId,
          'war',
          `İÇ SAVAŞ: ${grp.shortName} ${hostC.nameTR} Topraklarında Ayaklandı!`,
          `${grp.name}, %90'ın üzerinde güç kazandığı ${sorted.map((s) => s.prov!.name).join(', ')} bölgesinde kontrolü ele geçirerek ${hostC.nameTR} yönetimine karşı iç savaş başlattı.`,
          true
        )
      );
      break;
    }
  }

  return news;
}

