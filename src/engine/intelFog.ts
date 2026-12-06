import { ArmyUnit, Country, GameState, IntelFogEntry, IntelFogLevel } from '../types/game';
import { formatCurrencyAmount, formatDualCurrencyPreview } from './currency';

export type IntelField =
  | 'population'
  | 'treasury'
  | 'income'
  | 'debt'
  | 'gold'
  | 'troops'
  | 'armyCount'
  | 'techCount'
  | 'inflation'
  | 'stability';

export interface VisibleIntelResult {
  value: number | null;
  approxRange?: [number, number];
  displayText: string;
  hidden: boolean;
  level: IntelFogLevel;
  source: string;
  updatedDay: number;
}

function deterministicNoise(viewerId: string, targetId: string, field: string, seedMonth: number): number {
  const str = `${viewerId}|${targetId}|${field}|${seedMonth}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Signed value in [-1, +1]
  return ((h >>> 0) % 2001) / 1000 - 1;
}

function getBuildingCountForCountry(state: GameState, countryId: string, buildingId: string): number {
  let count = 0;
  for (const p of Object.values(state.provinces)) {
    if (p.owner === countryId) {
      count += (p.buildings as Record<string, number>)?.[buildingId] || 0;
    }
  }
  return count;
}

function areCountriesBorderNeighbors(state: GameState, aId: string, bId: string): boolean {
  for (const p of Object.values(state.provinces)) {
    if (p.owner !== aId) continue;
    for (const nId of p.neighbors) {
      if (state.provinces[nId]?.owner === bId) return true;
    }
  }
  return false;
}

export function computeIntelFogEntry(state: GameState, viewerId: string, targetId: string): IntelFogEntry {
  const currentMonth = Math.floor(state.day / 30);
  if (viewerId === targetId) {
    return { level: 3, updatedDay: state.day, seedMonth: currentMonth, source: 'self' };
  }

  const viewer = state.countries[viewerId];
  const target = state.countries[targetId];
  if (!viewer || !target) {
    return { level: 0, updatedDay: state.day, seedMonth: currentMonth, source: 'unknown' };
  }

  if (!state.intelFog) state.intelFog = {};
  if (!state.intelFog[viewerId]) state.intelFog[viewerId] = {};
  const existing = state.intelFog[viewerId][targetId];

  const rel = viewer.relations[targetId];
  const isAlly = Boolean((rel?.allianceUntilDay || 0) > state.day || target.vassalOf === viewerId || viewer.vassalOf === targetId);
  const atWar = Boolean(rel?.atWar);
  const hasMilitaryAccess = Boolean(rel?.militaryAccess);
  const isNeighbor = areCountriesBorderNeighbors(state, viewerId, targetId);

  // Spy operation active boost
  if (existing?.spyBoostUntilDay && existing.spyBoostUntilDay > state.day) {
    return {
      ...existing,
      level: 3,
      seedMonth: currentMonth,
      source: 'spy_op',
    };
  }

  // Compute structural intel penetration vs target counter-intel
  const viewerBudget = viewer.economy.spending.intel || 20;
  const targetCounterBudget = target.economy.spending.intel || 20;
  const viewerAgencies = getBuildingCountForCountry(state, viewerId, 'intel_agency');
  const viewerSpace = getBuildingCountForCountry(state, viewerId, 'space_center');
  const viewerCyber = getBuildingCountForCountry(state, viewerId, 'cyber_command');
  const viewerRadar = getBuildingCountForCountry(state, viewerId, 'radar_station');
  const targetCyber = getBuildingCountForCountry(state, targetId, 'cyber_command');
  const targetAgencies = getBuildingCountForCountry(state, targetId, 'intel_agency');

  let score =
    viewerBudget * 0.55 +
    viewerAgencies * 14 +
    viewerSpace * 24 +
    viewerCyber * 12 +
    viewerRadar * 4 +
    (isNeighbor ? 16 : 0) +
    ((rel?.score || 0) >= 35 ? 12 : 0) +
    (hasMilitaryAccess ? 22 : 0) +
    (atWar ? 18 : 0);

  const counter =
    targetCounterBudget * 0.45 +
    targetAgencies * 10 +
    targetCyber * 14 +
    (target.government === 'military_dict' || target.government === 'absolute_monarchy' || target.government === 'one_party' ? 12 : 0);

  const net = score - counter;
  let computedLevel: IntelFogLevel = 0;
  let source = 'public';

  if (isAlly && hasMilitaryAccess && net >= 15) {
    computedLevel = 3;
    source = 'ally_pact';
  } else if (isAlly) {
    computedLevel = 2;
    source = 'ally';
  } else if (viewerSpace > 0 && net >= 22) {
    computedLevel = 3;
    source = 'satellite';
  } else if (net >= 32) {
    computedLevel = 3;
    source = 'intel_network';
  } else if (atWar || net >= 8 || (isNeighbor && viewerBudget >= 35)) {
    computedLevel = 2;
    source = atWar ? 'war_front' : 'intel_budget';
  } else if (isNeighbor || viewerBudget >= 25 || (rel?.score || 0) >= 0) {
    computedLevel = 1;
    source = 'embassy';
  } else {
    computedLevel = 0;
    source = 'closed';
  }

  // Gentle 60-90 day memory decay if spy boost recently expired
  if (existing && existing.level > computedLevel) {
    const daysSinceUpdate = state.day - existing.updatedDay;
    if (daysSinceUpdate < 75) {
      return {
        ...existing,
        level: Math.max(computedLevel, (existing.level - (daysSinceUpdate > 45 ? 1 : 0)) as IntelFogLevel) as IntelFogLevel,
        seedMonth: currentMonth,
      };
    }
  }

  const entry: IntelFogEntry = {
    level: computedLevel,
    updatedDay: state.day,
    seedMonth: currentMonth,
    source,
  };
  state.intelFog[viewerId][targetId] = entry;
  return entry;
}

export function getIntelLevel(state: GameState, viewerId: string, targetId: string): IntelFogEntry {
  if (viewerId === targetId) {
    return { level: 3, updatedDay: state.day, seedMonth: Math.floor(state.day / 30), source: 'self' };
  }
  const cached = state.intelFog?.[viewerId]?.[targetId];
  if (cached && Math.floor(state.day / 30) === cached.seedMonth && state.day - cached.updatedDay < 30) {
    if (cached.spyBoostUntilDay && cached.spyBoostUntilDay > state.day) {
      return { ...cached, level: 3 };
    }
    return cached;
  }
  return computeIntelFogEntry(state, viewerId, targetId);
}

function getRawIntelMetric(state: GameState, target: Country, field: IntelField): number {
  switch (field) {
    case 'population':
      return target.population;
    case 'treasury':
      return target.economy.treasury;
    case 'income':
      return target.economy.monthlyIncome || 0;
    case 'debt':
      return target.economy.debt || 0;
    case 'gold':
      return target.economy.centralBank?.goldTonnes ?? Math.round((target.economy.resources.gold || 0) * 1.2);
    case 'troops':
      return Object.values(state.armies)
        .filter((a) => a.ownerId === target.id)
        .reduce((s, a) => s + a.manpower, 0);
    case 'armyCount':
      return Object.values(state.armies).filter((a) => a.ownerId === target.id).length;
    case 'techCount':
      return target.completedTechs.length;
    case 'inflation':
      return target.economy.inflation;
    case 'stability':
      return target.stability;
  }
}

function formatMetricValue(val: number, target: Country, field: IntelField, approx = false): string {
  const prefix = approx ? '~' : '';
  if (field === 'treasury' || field === 'income' || field === 'debt') {
    return `${prefix}${formatCurrencyAmount(val, target)}`;
  }
  if (field === 'population' || field === 'troops') {
    if (val >= 1_000_000) return `${prefix}${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${prefix}${Math.round(val / 1_000)}K`;
    return `${prefix}${Math.round(val)}`;
  }
  if (field === 'gold') return `${prefix}${Math.round(val)} t`;
  if (field === 'inflation' || field === 'stability') return `${prefix}%${Math.round(val)}`;
  return `${prefix}${Math.round(val)}`;
}

export function getVisible(
  state: GameState,
  viewerId: string,
  targetId: string,
  field: IntelField
): VisibleIntelResult {
  const target = state.countries[targetId];
  if (!target) {
    return { value: null, displayText: '???', hidden: true, level: 0, source: 'unknown', updatedDay: state.day };
  }
  const intel = getIntelLevel(state, viewerId, targetId);
  const raw = getRawIntelMetric(state, target, field);

  if (intel.level >= 3) {
    const exactText =
      field === 'treasury' || field === 'income' || field === 'debt'
        ? formatDualCurrencyPreview(raw, target, 'tr')
        : formatMetricValue(raw, target, field, false);
    return {
      value: raw,
      displayText: exactText,
      hidden: false,
      level: 3,
      source: intel.source,
      updatedDay: intel.updatedDay,
    };
  }

  if (intel.level === 2) {
    const noise = deterministicNoise(viewerId, targetId, field, intel.seedMonth);
    const est = Math.max(0, Math.round(raw * (1 + noise * 0.16)));
    const low = Math.max(0, Math.round(raw * 0.85));
    const high = Math.max(low, Math.round(raw * 1.15));
    return {
      value: est,
      approxRange: [low, high],
      displayText: formatMetricValue(est, target, field, true),
      hidden: false,
      level: 2,
      source: intel.source,
      updatedDay: intel.updatedDay,
    };
  }

  if (intel.level === 1) {
    const low = Math.max(0, Math.round(raw * 0.65));
    const high = Math.max(low + 1, Math.round(raw * 1.4));
    const label = `${formatMetricValue(low, target, field)} – ${formatMetricValue(high, target, field)}`;
    return {
      value: Math.round((low + high) / 2),
      approxRange: [low, high],
      displayText: label,
      hidden: false,
      level: 1,
      source: intel.source,
      updatedDay: intel.updatedDay,
    };
  }

  return {
    value: null,
    displayText: '???',
    hidden: true,
    level: 0,
    source: intel.source,
    updatedDay: intel.updatedDay,
  };
}

export function launchSpyReconOp(
  state: GameState,
  viewerId: string,
  targetId: string
): { ok: boolean; msg: string } {
  const viewer = state.countries[viewerId];
  const target = state.countries[targetId];
  if (!viewer || !target || viewerId === targetId) {
    return { ok: false, msg: 'Geçersiz istihbarat hedefi.' };
  }
  const costBase = 480;
  if (viewer.economy.treasury < costBase) {
    return { ok: false, msg: `Keşif operasyonu için ${formatCurrencyAmount(costBase, viewer)} gerekli.` };
  }
  viewer.economy.treasury -= costBase;

  if (!state.intelFog) state.intelFog = {};
  if (!state.intelFog[viewerId]) state.intelFog[viewerId] = {};

  const viewerSpy = (viewer.economy.spending.intel || 20) + getBuildingCountForCountry(state, viewerId, 'intel_agency') * 12;
  const targetCounter = (target.economy.spending.intel || 20) + getBuildingCountForCountry(state, targetId, 'cyber_command') * 10;
  const successChance = Math.max(45, Math.min(94, 72 + (viewerSpy - targetCounter) * 0.45));
  const roll = Math.random() * 100;

  if (roll <= successChance) {
    state.intelFog[viewerId][targetId] = {
      level: 3,
      updatedDay: state.day,
      seedMonth: Math.floor(state.day / 30),
      source: 'spy_op',
      spyBoostUntilDay: state.day + 75,
    };
    return {
      ok: true,
      msg: `${target.nameTR} üzerine istihbarat ağı kuruldu! 75 gün boyunca Seviye 3 (Tam Görüş) aktif.`,
    };
  }

  if (target.relations[viewerId]) {
    target.relations[viewerId].score = Math.max(-100, target.relations[viewerId].score - 6);
  }
  return {
    ok: false,
    msg: `${target.nameTR} karşı istihbaratı keşif hücresini engelledi (-6 İlişki).`,
  };
}

export function canSeeForeignArmy(
  state: GameState,
  viewerId: string,
  army: ArmyUnit
): { visible: boolean; exact: boolean; isQuestionMarker: boolean } {
  if (!viewerId || army.ownerId === viewerId) {
    return { visible: true, exact: true, isQuestionMarker: false };
  }
  const viewer = state.countries[viewerId];
  if (!viewer) return { visible: false, exact: false, isQuestionMarker: false };

  const rel = viewer.relations[army.ownerId];
  if ((rel?.allianceUntilDay || 0) > state.day || rel?.militaryAccess) {
    return { visible: true, exact: true, isQuestionMarker: false };
  }
  const prov = state.provinces[army.provinceId];
  if (prov) {
    if (prov.owner === viewerId || prov.occupiedBy === viewerId) {
      return { visible: true, exact: true, isQuestionMarker: false };
    }
    if (rel?.atWar) {
      const adjacentToFriendly = prov.neighbors.some((nid) => {
        const np = state.provinces[nid];
        return np && (np.owner === viewerId || np.occupiedBy === viewerId);
      });
      if (adjacentToFriendly) {
        return { visible: true, exact: true, isQuestionMarker: false };
      }
    }
  }

  const intel = getIntelLevel(state, viewerId, army.ownerId);
  if (intel.level >= 3) {
    return { visible: true, exact: true, isQuestionMarker: false };
  }
  if (intel.level >= 1) {
    return { visible: true, exact: false, isQuestionMarker: true };
  }
  return { visible: false, exact: false, isQuestionMarker: false };
}

export function processIntelFogPeriodic(state: GameState): void {
  if (!state.intelFog) return;
  const currentMonth = Math.floor(state.day / 30);
  for (const [viewerId, targets] of Object.entries(state.intelFog)) {
    for (const [targetId, entry] of Object.entries(targets)) {
      if (entry.spyBoostUntilDay && entry.spyBoostUntilDay <= state.day) {
        computeIntelFogEntry(state, viewerId, targetId);
      } else if (state.day - entry.updatedDay >= 85 && entry.seedMonth !== currentMonth) {
        computeIntelFogEntry(state, viewerId, targetId);
      }
    }
  }
}
