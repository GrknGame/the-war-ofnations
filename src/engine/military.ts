import {
  ActiveBattle,
  ArmyUnit,
  BattleOutcome,
  GameState,
  NewsItem,
  PeaceOfferTerms,
  Province,
  ResourceType,
  UnitType,
  War,
  WeatherType,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryModifiers } from './state';
import { buildDynamicPartiesSet, generateRandomPartyName } from '../data/politicalParties';

export const UNIT_COSTS: Record<
  UnitType,
  {
    cost: number;
    manpower: number;
    power: number;
    mobility: number;
    baseTraining: number;
    nameTR: string;
    nameEN: string;
  }
> = {
  infantry: { cost: 1200, manpower: 12000, power: 1.0, mobility: 28, baseTraining: 72, nameTR: 'Piyade Tümeni', nameEN: 'Infantry Division' },
  armor: { cost: 3400, manpower: 8000, power: 2.3, mobility: 42, baseTraining: 82, nameTR: 'Zırhlı Tank Tugayı', nameEN: 'Armored Brigade' },
  artillery: { cost: 2400, manpower: 7000, power: 1.75, mobility: 20, baseTraining: 78, nameTR: 'Topçu Bataryası', nameEN: 'Artillery Regiment' },
  navy: { cost: 4800, manpower: 6000, power: 2.2, mobility: 38, baseTraining: 80, nameTR: 'Donanma Filosu', nameEN: 'Naval Fleet' },
  air: { cost: 5200, manpower: 4000, power: 2.6, mobility: 68, baseTraining: 88, nameTR: 'Hava / SİHA Filosu', nameEN: 'Air & Drone Wing' },
  paratrooper: { cost: 3200, manpower: 7500, power: 1.85, mobility: 48, baseTraining: 86, nameTR: 'Hava İndirme Komando', nameEN: 'Paratroopers' },
  militia: { cost: 550, manpower: 9000, power: 0.65, mobility: 24, baseTraining: 52, nameTR: 'Halk Milisi', nameEN: 'Militia' },
};

export const TERRAIN_SPEED_MULT: Record<Province['terrain'], number> = {
  plains: 1.28,
  urban: 1.05,
  coastal: 0.96,
  desert: 0.76,
  forest: 0.72,
  mountain: 0.46,
};

export function getProvinceController(p: Province): string {
  return p.occupiedBy || p.owner;
}

export function formatWarDuration(totalDays: number): string {
  const safe = Math.max(0, Math.floor(totalDays));
  const years = Math.floor(safe / 365);
  const months = Math.floor((safe % 365) / 30);
  const days = safe % 30;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} Yıl`);
  if (months > 0) parts.push(`${months} Ay`);
  parts.push(`${days} Gün`);
  return parts.join(' ');
}

export function getProvinceWeather(
  state: GameState,
  prov: Province
): { id: WeatherType; labelTR: string; speedMult: number; combatMult: number } {
  const monthIdx = Math.floor((state.day % 365) / 30);
  const isWinter = monthIdx === 11 || monthIdx === 0 || monthIdx === 1;
  const cycle = Math.floor(state.day / 10);
  const hash = (prov.id * 37 + cycle * 19) % 100;

  if (prov.terrain === 'desert') {
    if (hash < 22) {
      return { id: 'sandstorm', labelTR: 'Kum Fırtınası', speedMult: 0.64, combatMult: 0.85 };
    }
    return { id: 'clear', labelTR: 'Açık & Sıcak', speedMult: 1.0, combatMult: 1.0 };
  }
  if (isWinter && prov.cy < 390) {
    if (hash < 45) {
      return { id: 'snow', labelTR: 'Karlı / Tipi', speedMult: 0.64, combatMult: 0.86 };
    }
    return { id: 'rain', labelTR: 'Soğuk & Yağışlı', speedMult: 0.86, combatMult: 0.94 };
  }
  if (prov.terrain === 'coastal' && hash < 16) {
    return { id: 'storm', labelTR: 'Fırtınalı', speedMult: 0.7, combatMult: 0.88 };
  }
  if (hash < 22) {
    return { id: 'rain', labelTR: 'Yağmurlu', speedMult: 0.84, combatMult: 0.95 };
  }
  return { id: 'clear', labelTR: 'Açık', speedMult: 1.0, combatMult: 1.0 };
}

export function canEnterProvince(state: GameState, countryId: string, prov: Province): boolean {
  const controller = getProvinceController(prov);
  if (prov.owner === countryId || controller === countryId) return true;
  if (countryId.startsWith('REB_') || prov.owner.startsWith('REB_') || controller.startsWith('REB_')) return true;

  const ownerC = state.countries[countryId];
  if (!ownerC) return false;
  const checkAccess = (targetId: string) => {
    const rel = ownerC.relations[targetId];
    return Boolean(
      rel?.atWar ||
        rel?.militaryAccess ||
        (rel?.allianceUntilDay || 0) > state.day ||
        state.countries[targetId]?.vassalOf === countryId
    );
  };

  // If province is occupied by someone, check war/access with both legal owner and current controller
  if (prov.occupiedBy) {
    return checkAccess(prov.occupiedBy) || checkAccess(prov.owner);
  }
  return checkAccess(prov.owner);
}

export function isHostileController(state: GameState, countryId: string, targetId: string): boolean {
  if (!targetId || countryId === targetId) return false;
  if (countryId.startsWith('REB_') || targetId.startsWith('REB_')) return true;
  return Boolean(state.countries[countryId]?.relations[targetId]?.atWar);
}

export function recruitUnit(
  state: GameState,
  countryId: string,
  provinceId: number,
  unitType: UnitType
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  const spec = UNIT_COSTS[unitType];
  if (!c || !p || getProvinceController(p) !== countryId) {
    return { ok: false, msg: 'Sadece kontrol ettiğiniz toprakta birlik kurabilirsiniz.' };
  }
  if (c.isOppositionMode || c.isExileMode) return { ok: false, msg: 'İktidar yetkisi gerekiyor.' };
  if (c.demilitarizedUntilDay && c.demilitarizedUntilDay > state.day) {
    return { ok: false, msg: `Silahsızlandırma antlaşması sürüyor (${c.demilitarizedUntilDay - state.day} gün kaldı).` };
  }
  if (unitType === 'navy' && p.terrain !== 'coastal' && !p.buildings.port) {
    return { ok: false, msg: 'Donanma için kıyı ili veya Askeri Liman gerekir.' };
  }
  if (unitType === 'air' && !p.buildings.airbase && !p.isCapital) {
    return { ok: false, msg: 'Hava filosu için Hava Üssü veya Başkent gerekir.' };
  }
  if (c.economy.treasury < spec.cost) {
    return { ok: false, msg: `Yetersiz hazine (${spec.cost.toLocaleString()} ${c.currencyCode} gerekli).` };
  }

  c.economy.treasury -= spec.cost;
  const id = `ARMY_${Date.now()}_${Math.floor(Math.random() * 9999)}`;
  const generals = Object.values(state.characters).filter(
    (ch) => ch.countryId === countryId && ch.isAlive && (ch.role === 'general' || ch.role === 'marshal')
  );
  const assignedGen = generals.find((g) => !Object.values(state.armies).some((a) => a.generalId === g.id));

  state.armies[id] = {
    id,
    name: `${p.name} ${spec.nameTR}`,
    ownerId: countryId,
    provinceId,
    targetProvinceId: null,
    destinationProvinceId: null,
    routeQueue: [],
    orderType: 'defend',
    moveProgress: 0,
    stance: 'defend',
    unitType,
    manpower: spec.manpower,
    morale: 85,
    supply: 100,
    equipment: 100,
    training: spec.baseTraining,
    generalId: assignedGen?.id || null,
  };

  return { ok: true, msg: `${p.name} ilinde ${spec.nameTR} göreve hazır.` };
}

function findLandPath(
  state: GameState,
  countryId: string,
  startProvId: number,
  goalProvId: number
): number[] | null {
  if (startProvId === goalProvId) return [];
  const startP = state.provinces[startProvId];
  const goalP = state.provinces[goalProvId];
  if (!startP || !goalP) return null;
  if (!canEnterProvince(state, countryId, goalP)) return null;

  const distMap = new Map<number, number>();
  const prevMap = new Map<number, number>();
  const visited = new Set<number>();
  const pq: Array<{ id: number; cost: number }> = [{ id: startProvId, cost: 0 }];
  distMap.set(startProvId, 0);

  let iterations = 0;
  while (pq.length > 0 && iterations < 5500) {
    iterations++;
    // Pop lowest-cost element
    let bestIdx = 0;
    for (let i = 1; i < pq.length; i++) {
      if (pq[i].cost < pq[bestIdx].cost) bestIdx = i;
    }
    const cur = pq[bestIdx];
    pq.splice(bestIdx, 1);

    if (visited.has(cur.id)) continue;
    visited.add(cur.id);

    if (cur.id === goalProvId) {
      const path: number[] = [];
      let trace: number | undefined = goalProvId;
      while (trace !== undefined && trace !== startProvId) {
        path.push(trace);
        trace = prevMap.get(trace);
      }
      path.reverse();
      return path;
    }

    const curP = state.provinces[cur.id];
    if (!curP) continue;
    for (const nId of curP.neighbors) {
      if (visited.has(nId)) continue;
      const np = state.provinces[nId];
      if (!np || !canEnterProvince(state, countryId, np)) continue;
      const edgeDist = Math.max(4, Math.hypot(np.cx - curP.cx, np.cy - curP.cy));
      const tFactor = TERRAIN_SPEED_MULT[np.terrain] || 1;
      const stepCost = edgeDist / tFactor;
      const newCost = cur.cost + stepCost;
      if (newCost < (distMap.get(nId) ?? Infinity)) {
        distMap.set(nId, newCost);
        prevMap.set(nId, cur.id);
        pq.push({ id: nId, cost: newCost });
      }
    }
  }
  return null;
}

function collectReachableProvinces(
  state: GameState,
  countryId: string,
  startProvId: number,
  maxSteps = 900
): Set<number> {
  const visited = new Set<number>([startProvId]);
  const queue: number[] = [startProvId];
  while (queue.length > 0 && visited.size < maxSteps) {
    const cur = queue.shift()!;
    const p = state.provinces[cur];
    if (!p) continue;
    for (const nId of p.neighbors) {
      if (visited.has(nId)) continue;
      const np = state.provinces[nId];
      if (!np || !canEnterProvince(state, countryId, np)) continue;
      visited.add(nId);
      queue.push(nId);
    }
  }
  return visited;
}

export function hasNavalTransportCapacity(state: GameState, countryId: string): boolean {
  const hasNavy = Object.values(state.armies).some((a) => a.ownerId === countryId && a.unitType === 'navy');
  if (hasNavy) return true;
  return Object.values(state.provinces).some((p) => {
    const ctrl = getProvinceController(p);
    if (ctrl === countryId && ((p.buildings.port || 0) > 0 || p.strait)) return true;
    const rel = state.countries[countryId]?.relations[ctrl];
    return Boolean((rel?.allianceUntilDay || 0) > state.day && ((p.buildings.port || 0) > 0 || p.terrain === 'coastal'));
  });
}

export function findArmyPath(
  state: GameState,
  army: ArmyUnit,
  targetProvinceId: number
): { ok: boolean; path: number[]; isNaval: boolean; msg?: string } {
  const fromProv = state.provinces[army.provinceId];
  const toProv = state.provinces[targetProvinceId];
  if (!fromProv || !toProv) return { ok: false, path: [], isNaval: false, msg: 'Geçersiz bölge.' };
  if (army.provinceId === targetProvinceId) return { ok: true, path: [], isNaval: false };

  if (!canEnterProvince(state, army.ownerId, toProv)) {
    const ctrlId = getProvinceController(toProv);
    const ctrlName = state.countries[ctrlId]?.nameTR || state.countries[toProv.owner]?.nameTR || ctrlId;
    return {
      ok: false,
      path: [],
      isNaval: false,
      msg: `${ctrlName} ile savaşta veya askeri geçiş izniniz yok!`,
    };
  }

  // 1. Direct land route
  const landPath = findLandPath(state, army.ownerId, army.provinceId, targetProvinceId);
  if (landPath && landPath.length > 0) {
    return { ok: true, path: landPath, isNaval: false };
  }

  // 2. Airborne units
  if (army.unitType === 'air' || army.unitType === 'paratrooper') {
    return { ok: true, path: [targetProvinceId], isNaval: false };
  }

  // 3. Sea Transport (for coastal/port/navy overseas operations)
  const canSail = army.unitType === 'navy' || hasNavalTransportCapacity(state, army.ownerId);
  if (!canSail) {
    return {
      ok: false,
      path: [],
      isNaval: false,
      msg: 'Kara bağlantısı yok! Deniz aşırı çıkarma için Askeri Liman veya Donanma Filosu gerekiyor.',
    };
  }

  // Find reachable embarkation ports/coasts from start
  const startReachable = collectReachableProvinces(state, army.ownerId, army.provinceId, 600);
  const embarkCandidates = [...startReachable]
    .map((id) => state.provinces[id])
    .filter((p) => p && (p.terrain === 'coastal' || (p.buildings.port || 0) > 0 || p.strait));

  // Find reachable coastal landing zones from target
  const targetReachable = collectReachableProvinces(state, army.ownerId, targetProvinceId, 600);
  const disembarkCandidates = [...targetReachable]
    .map((id) => state.provinces[id])
    .filter((p) => p && (p.terrain === 'coastal' || (p.buildings.port || 0) > 0 || p.strait));

  if (embarkCandidates.length === 0 || disembarkCandidates.length === 0) {
    return {
      ok: false,
      path: [],
      isNaval: false,
      msg: 'Bu bölgeye kara yolu veya deniz çıkarma sahası bulunamadı.',
    };
  }

  // Pick shortest sea crossing pair (preferring friendly ports)
  let bestEmbark: Province | null = null;
  let bestDisembark: Province | null = null;
  let bestScore = Infinity;

  for (const eP of embarkCandidates) {
    const portBonus = (eP.buildings.port || 0) > 0 ? 0.8 : 1.0;
    for (const dP of disembarkCandidates) {
      const seaDist = Math.hypot(dP.cx - eP.cx, dP.cy - eP.cy) * portBonus;
      if (seaDist < bestScore) {
        bestScore = seaDist;
        bestEmbark = eP;
        bestDisembark = dP;
      }
    }
  }

  if (!bestEmbark || !bestDisembark) {
    return { ok: false, path: [], isNaval: false, msg: 'Deniz nakliyesi rotası oluşturulamadı.' };
  }

  const leg1 = bestEmbark.id === army.provinceId ? [] : findLandPath(state, army.ownerId, army.provinceId, bestEmbark.id) || [];
  const leg3 = bestDisembark.id === targetProvinceId ? [] : findLandPath(state, army.ownerId, bestDisembark.id, targetProvinceId) || [];
  const fullPath = [...leg1, bestDisembark.id, ...leg3];
  return { ok: true, path: fullPath, isNaval: true };
}

export function orderArmyMove(
  state: GameState,
  countryId: string,
  armyId: string,
  targetProvinceId: number,
  stance?: 'attack' | 'defend'
): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  const fromProv = army ? state.provinces[army.provinceId] : null;
  const toProv = state.provinces[targetProvinceId];
  if (!army || army.ownerId !== countryId || !fromProv || !toProv) {
    return { ok: false, msg: 'Geçersiz birlik veya hedef.' };
  }
  if (army.provinceId === targetProvinceId) {
    army.targetProvinceId = null;
    army.destinationProvinceId = null;
    army.routeQueue = [];
    army.isNavalTransport = false;
    army.moveProgress = 0;
    if (stance) army.stance = stance;
    army.orderType = army.stance === 'attack' ? 'attack' : 'defend';
    return { ok: true, msg: `${army.name} ${toProv.name} bölgesinde mevzilendi.` };
  }

  const route = findArmyPath(state, army, targetProvinceId);
  if (!route.ok || route.path.length === 0) {
    return { ok: false, msg: route.msg || 'Hedefe ulaşılabilir güzergâh bulunamadı.' };
  }

  // Detach from active battle if ordered away
  if (army.inBattleId && state.battles?.[army.inBattleId]) {
    const b = state.battles[army.inBattleId];
    b.attackerArmyIds = b.attackerArmyIds.filter((id) => id !== army.id);
    b.defenderArmyIds = b.defenderArmyIds.filter((id) => id !== army.id);
    army.inBattleId = null;
  }

  const nextHopId = route.path[0];
  const nextHopProv = state.provinces[nextHopId];
  const isSeaNextHop =
    Boolean(nextHopProv) &&
    !fromProv.neighbors.includes(nextHopId) &&
    army.unitType !== 'air' &&
    army.unitType !== 'paratrooper';

  army.targetProvinceId = nextHopId;
  army.routeQueue = route.path.slice(1);
  army.destinationProvinceId = targetProvinceId;
  army.isNavalTransport = isSeaNextHop;
  army.moveProgress = 0;

  const targetCtrl = getProvinceController(toProv);
  const hostileDest = isHostileController(state, countryId, targetCtrl) || isHostileController(state, countryId, toProv.owner);
  if (stance) {
    army.stance = stance;
  } else if (hostileDest) {
    army.stance = 'attack';
  }
  army.orderType = hostileDest ? 'attack' : 'march';

  return {
    ok: true,
    msg: `${army.name} -> ${toProv.name} (${route.path.length} bölge${route.isNaval ? ', Deniz Nakliyesi' : ''}) harekâtı başladı.`,
  };
}

export function cancelArmyOrder(state: GameState, countryId: string, armyId: string): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) return { ok: false, msg: 'Birlik bulunamadı.' };
  army.targetProvinceId = null;
  army.destinationProvinceId = null;
  army.routeQueue = [];
  army.isNavalTransport = false;
  army.moveProgress = 0;
  army.orderType = 'defend';
  return { ok: true, msg: `${army.name} hareket emri iptal edildi.` };
}

export function splitArmy(state: GameState, countryId: string, armyId: string): { ok: boolean; msg: string; newArmyId?: string } {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) return { ok: false, msg: 'Birlik bulunamadı.' };
  if (army.manpower < 2000) return { ok: false, msg: 'Bölmek için en az 2.000 asker gerekir.' };

  const half = Math.floor(army.manpower / 2);
  army.manpower -= half;
  const newId = `ARMY_SPL_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  state.armies[newId] = {
    ...army,
    id: newId,
    name: `${army.name} (2. Müfreze)`,
    manpower: half,
    targetProvinceId: null,
    destinationProvinceId: null,
    routeQueue: [],
    isNavalTransport: false,
    moveProgress: 0,
    generalId: null,
    inBattleId: null,
  };
  return { ok: true, msg: `${army.name} iki birliğe bölündü.`, newArmyId: newId };
}

export function mergeArmiesInProvince(state: GameState, countryId: string, provinceId: number): { ok: boolean; msg: string } {
  const list = Object.values(state.armies).filter(
    (a) => a.ownerId === countryId && a.provinceId === provinceId && !a.inBattleId
  );
  if (list.length < 2) return { ok: false, msg: 'Birleştirmek için aynı ilde en az 2 birlik olmalı.' };
  const primary = list[0];
  let totalWeight = primary.manpower;
  let moraleSum = primary.morale * primary.manpower;
  let equipSum = (primary.equipment ?? 100) * primary.manpower;
  let trainSum = (primary.training ?? 70) * primary.manpower;

  for (let i = 1; i < list.length; i++) {
    const other = list[i];
    totalWeight += other.manpower;
    moraleSum += other.morale * other.manpower;
    equipSum += (other.equipment ?? 100) * other.manpower;
    trainSum += (other.training ?? 70) * other.manpower;
    delete state.armies[other.id];
  }
  primary.manpower = totalWeight;
  primary.morale = Math.round(moraleSum / Math.max(1, totalWeight));
  primary.equipment = Math.round(equipSum / Math.max(1, totalWeight));
  primary.training = Math.round(trainSum / Math.max(1, totalWeight));
  return {
    ok: true,
    msg: `${list.length} birlik ${primary.name} altında birleştirildi (${primary.manpower.toLocaleString()} asker).`,
  };
}

export function mergeSelectedArmies(
  state: GameState,
  countryId: string,
  armyIds: string[]
): { ok: boolean; msg: string; primaryId?: string } {
  const selected = armyIds
    .map((id) => state.armies[id])
    .filter((a): a is ArmyUnit => Boolean(a && a.ownerId === countryId && !a.inBattleId));
  if (selected.length < 2) return { ok: false, msg: 'Birleştirmek için en az 2 birlik seçin.' };

  const pid = selected[0].provinceId;
  const sameProv = selected.filter((a) => a.provinceId === pid);
  if (sameProv.length < 2) {
    return { ok: false, msg: 'Seçili birlikler aynı ilde bulunmalıdır.' };
  }

  const primary = sameProv[0];
  let totalWeight = primary.manpower;
  let moraleSum = primary.morale * primary.manpower;
  let equipSum = (primary.equipment ?? 100) * primary.manpower;
  let trainSum = (primary.training ?? 70) * primary.manpower;

  for (let i = 1; i < sameProv.length; i++) {
    const other = sameProv[i];
    totalWeight += other.manpower;
    moraleSum += other.morale * other.manpower;
    equipSum += (other.equipment ?? 100) * other.manpower;
    trainSum += (other.training ?? 70) * other.manpower;
    delete state.armies[other.id];
  }
  primary.manpower = totalWeight;
  primary.morale = Math.round(moraleSum / Math.max(1, totalWeight));
  primary.equipment = Math.round(equipSum / Math.max(1, totalWeight));
  primary.training = Math.round(trainSum / Math.max(1, totalWeight));
  return {
    ok: true,
    msg: `${sameProv.length} seçili birlik ${primary.name} altında birleştirildi.`,
    primaryId: primary.id,
  };
}

export function assignArmyCommander(
  state: GameState,
  countryId: string,
  armyId: string,
  generalId: string | null
): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) return { ok: false, msg: 'Birlik bulunamadı.' };
  if (generalId) {
    const gen = state.characters[generalId];
    if (!gen || gen.countryId !== countryId || !gen.isAlive) {
      return { ok: false, msg: 'Geçersiz komutan.' };
    }
    for (const a of Object.values(state.armies)) {
      if (a.generalId === generalId && a.id !== armyId) a.generalId = null;
    }
    army.generalId = generalId;
    return { ok: true, msg: `${gen.name}, ${army.name} komutanlığına atandı.` };
  }
  army.generalId = null;
  return { ok: true, msg: `${army.name} komutanı görevden alındı.` };
}

export function setArmyStance(
  state: GameState,
  countryId: string,
  armyId: string,
  stance: 'attack' | 'defend'
): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) return { ok: false, msg: 'Birlik bulunamadı.' };
  army.stance = stance;
  if (!army.targetProvinceId) {
    army.orderType = stance === 'attack' ? 'attack' : 'defend';
  }
  return {
    ok: true,
    msg: `${army.name}: ${stance === 'attack' ? 'Taarruz Emri' : 'Savunma & Tahkim Emri'} verildi.`,
  };
}

export function setMobilization(state: GameState, countryId: string, level: 'none' | 'partial' | 'general') {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode) return;
  c.mobilization = level;
  if (level === 'general') {
    c.stability = Math.max(0, c.stability - 8);
    const cap = Object.values(state.provinces).find((p) => p.owner === countryId && p.isCapital);
    if (cap) {
      const id = `ARMY_MOB_${state.day}_${countryId}`;
      state.armies[id] = {
        id,
        name: `Seferberlik Yedek Tümeni`,
        ownerId: countryId,
        provinceId: cap.id,
        targetProvinceId: null,
        destinationProvinceId: null,
        routeQueue: [],
        orderType: 'defend',
        moveProgress: 0,
        stance: 'defend',
        unitType: 'infantry',
        manpower: 18000,
        morale: 75,
        supply: 90,
        equipment: 90,
        training: 60,
        generalId: null,
      };
    }
  }
}

export function airStrikeProvince(
  state: GameState,
  countryId: string,
  targetProvinceId: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[targetProvinceId];
  if (!c || !p) return { ok: false, msg: 'Hedef bulunamadı.' };
  const hasAir = Object.values(state.armies).some((a) => a.ownerId === countryId && a.unitType === 'air');
  if (!hasAir) return { ok: false, msg: 'Hava / SİHA filonuz yok.' };
  if (c.economy.resources.oil < 15) return { ok: false, msg: 'Hava taarruzu için 15 Petrol gerekli.' };

  c.economy.resources.oil -= 15;
  p.fortLevel = Math.max(0, (p.fortLevel || 0) - 1);
  p.loyalty = Math.max(0, p.loyalty - 8);
  for (const a of Object.values(state.armies)) {
    if (a.provinceId === targetProvinceId && a.ownerId !== countryId) {
      a.manpower = Math.max(500, Math.round(a.manpower * 0.8));
      a.morale = Math.max(10, a.morale - 18);
      a.equipment = Math.max(15, (a.equipment ?? 100) - 15);
    }
  }
  return { ok: true, msg: `${p.name} bölgesine SİHA & hava bombardımanı düzenlendi!` };
}

function hasSupplyConnection(state: GameState, army: ArmyUnit): boolean {
  const startProv = state.provinces[army.provinceId];
  if (!startProv) return false;
  if (startProv.owner === army.ownerId) return true;

  const visited = new Set<number>([army.provinceId]);
  const queue: number[] = [army.provinceId];
  let steps = 0;
  const ownerC = state.countries[army.ownerId];
  while (queue.length > 0 && steps < 120) {
    const cur = queue.shift()!;
    steps++;
    const p = state.provinces[cur];
    if (!p) continue;
    const ctrl = getProvinceController(p);
    if (p.owner === army.ownerId && (p.isCapital || p.terrain === 'coastal' || (p.buildings.port || 0) > 0)) {
      return true;
    }
    for (const nId of p.neighbors) {
      if (visited.has(nId)) continue;
      const np = state.provinces[nId];
      if (!np) continue;
      const nCtrl = getProvinceController(np);
      const rel = ownerC?.relations[nCtrl];
      if (
        nCtrl === army.ownerId ||
        np.owner === army.ownerId ||
        rel?.militaryAccess ||
        (rel?.allianceUntilDay || 0) > state.day
      ) {
        visited.add(nId);
        queue.push(nId);
      }
    }
  }
  return false;
}

export function computeDailyMoveSpeed(
  state: GameState,
  army: ArmyUnit,
  fromProv: Province,
  toProv: Province,
  isSeaHop: boolean
): number {
  const ownerC = state.countries[army.ownerId];
  const spec = UNIT_COSTS[army.unitType];
  const dist = Math.max(8, Math.hypot(toProv.cx - fromProv.cx, toProv.cy - fromProv.cy));
  const weather = getProvinceWeather(state, toProv);

  let baseSpeed = isSeaHop ? 42 : spec.mobility;
  const oilShortage = ownerC
    ? ownerC.economy.resources.oil <= 0 && (army.unitType === 'armor' || army.unitType === 'air' || army.unitType === 'navy')
    : false;
  if (oilShortage) baseSpeed *= 0.35;

  // 1. Distance normalization (~22 map units is standard neighbor distance)
  const distFactor = Math.max(0.45, Math.min(1.65, 24 / dist));
  // 2. Terrain multiplier (plains fast, mountains slow)
  const terrainFactor = isSeaHop ? 1.0 : TERRAIN_SPEED_MULT[toProv.terrain] || 1.0;
  // 3. Manpower logistics drag
  const sizeFactor = Math.max(0.74, Math.min(1.12, 1.12 - (army.manpower / 1000) * 0.008));
  // 4. Weather impact
  const weatherFactor = weather.speedMult;
  // 5. Road & infrastructure level (derived from urbanization, tax income, ports & buildings)
  const infraFrom = Math.min(5, Math.floor(fromProv.taxIncome / 18) + (fromProv.buildings.port || 0) + (fromProv.buildings.bank || 0));
  const infraTo = Math.min(5, Math.floor(toProv.taxIncome / 18) + (toProv.buildings.port || 0) + (toProv.buildings.bank || 0));
  const infraFactor = 0.9 + ((infraFrom + infraTo) / 10) * 0.35;
  // 6. General & equipment modifier
  const gen = army.generalId ? state.characters[army.generalId] : null;
  let genFactor = 1.0;
  if (gen?.specialty === 'blitzkrieg') genFactor *= 1.25;
  if (gen?.specialty === 'logistics') genFactor *= 1.15;
  const equipFactor = 0.65 + ((army.equipment ?? 100) / 100) * 0.35;

  const finalSpeed = baseSpeed * distFactor * terrainFactor * sizeFactor * weatherFactor * infraFactor * genFactor * equipFactor;
  return Math.max(7, Math.min(95, finalSpeed));
}

function findBattleWarId(state: GameState, cA: string, cB: string): string | null {
  for (const w of Object.values(state.wars)) {
    if (
      (w.attackers.includes(cA) && w.defenders.includes(cB)) ||
      (w.defenders.includes(cA) && w.attackers.includes(cB))
    ) {
      return w.id;
    }
  }
  return null;
}

function getCombatPower(
  state: GameState,
  army: ArmyUnit,
  isDefender: boolean,
  prov: Province,
  isFrontlineBreakthrough = false
): number {
  const c = state.countries[army.ownerId];
  const mods = c ? getCountryModifiers(state, c) : { militaryPower: 1, moraleBonus: 0 };
  const unitSpec = UNIT_COSTS[army.unitType];
  const gen = army.generalId ? state.characters[army.generalId] : null;
  const weather = getProvinceWeather(state, prov);

  const equip = army.equipment ?? 100;
  const train = army.training ?? unitSpec.baseTraining;
  let power =
    (army.manpower / 1000) *
    unitSpec.power *
    (0.45 + army.morale / 150) *
    (0.45 + army.supply / 180) *
    (0.5 + equip / 200) *
    (0.75 + train / 220);

  power *= mods.militaryPower;
  if (c && c.economy.resources.oil <= 0 && (army.unitType === 'armor' || army.unitType === 'air')) {
    power *= 0.45;
  }
  if (gen) {
    power *= 1 + gen.stats.military * 0.008;
    if (isDefender && gen.specialty === 'defense') power *= 1.2;
    if (!isDefender && gen.specialty === 'blitzkrieg') power *= 1.2;
    if (!isDefender && gen.specialty === 'armor' && army.unitType === 'armor') power *= 1.22;
  }
  if (isDefender) {
    power *= 1 + (prov.fortLevel || 0) * 0.22;
    if (prov.terrain === 'mountain') power *= 1.35;
    else if (prov.terrain === 'urban') power *= 1.25;
    else if (prov.terrain === 'forest') power *= 1.2;
    else if (prov.terrain === 'coastal') power *= 1.1;
    if (army.stance === 'defend') power *= 1.12;
  } else if (isFrontlineBreakthrough) {
    power *= 1.18;
  }

  power *= weather.combatMult;
  return Math.max(1, power);
}

function ensureWarStats(c: GameState['countries'][string]) {
  if (!c.warStats) {
    c.warStats = {
      warsFought: 0,
      warsWon: 0,
      warsLost: 0,
      battlesWon: 0,
      battlesLost: 0,
      totalCasualties: 0,
      enemyCasualtiesInflicted: 0,
      provincesOccupied: 0,
    };
  }
  return c.warStats;
}

function recordWarCasualties(
  state: GameState,
  warId: string | null,
  countryA: string,
  lossA: number,
  countryB: string,
  lossB: number
) {
  const cA = state.countries[countryA];
  const cB = state.countries[countryB];
  if (cA) {
    const ws = ensureWarStats(cA);
    ws.totalCasualties += lossA;
    ws.enemyCasualtiesInflicted += lossB;
    cA.warExhaustion = Math.min(100, (cA.warExhaustion || 0) + lossA / 4000);
  }
  if (cB) {
    const ws = ensureWarStats(cB);
    ws.totalCasualties += lossB;
    ws.enemyCasualtiesInflicted += lossA;
    cB.warExhaustion = Math.min(100, (cB.warExhaustion || 0) + lossB / 4000);
  }
  if (warId && state.wars[warId]) {
    const w = state.wars[warId];
    if (w.attackers.includes(countryA)) {
      w.attackerCasualties = (w.attackerCasualties || 0) + lossA;
      w.defenderCasualties = (w.defenderCasualties || 0) + lossB;
    } else {
      w.defenderCasualties = (w.defenderCasualties || 0) + lossA;
      w.attackerCasualties = (w.attackerCasualties || 0) + lossB;
    }
  }
}

export function recalculateWarScore(state: GameState, war: War) {
  let atkTotalVP = 0;
  let defTotalVP = 0;
  let atkOccupiedVP = 0;
  let defOccupiedVP = 0;
  let defProvCount = 0;
  let atkOccupiedCount = 0;

  for (const p of Object.values(state.provinces)) {
    const vp = Math.max(2, p.victoryPoints || 3) * (p.isCapital ? 1.5 : 1);
    if (war.defenders.includes(p.owner)) {
      defTotalVP += vp;
      defProvCount++;
      if (p.occupiedBy && war.attackers.includes(p.occupiedBy)) {
        atkOccupiedVP += vp;
        atkOccupiedCount++;
      }
    } else if (war.attackers.includes(p.owner)) {
      atkTotalVP += vp;
      if (p.occupiedBy && war.defenders.includes(p.occupiedBy)) {
        defOccupiedVP += vp;
      }
    }
  }

  const justBonus = war.justification === 'territory_claim' ? 1.12 : 1.0;
  const atkRatio = atkOccupiedVP / Math.max(1, defTotalVP);
  const defRatio = defOccupiedVP / Math.max(1, atkTotalVP);

  let territoryScore = (atkRatio * 84 - defRatio * 84) * justBonus;
  if (defProvCount > 0 && atkOccupiedCount >= defProvCount) {
    territoryScore = Math.max(territoryScore, 92);
  }
  const battleDiff = (war.attackerBattlesWon || 0) - (war.defenderBattlesWon || 0);
  const battleScore = Math.max(-18, Math.min(18, battleDiff * 4));

  war.warScore = Math.max(-100, Math.min(100, Math.round(territoryScore + battleScore)));
}

function findSafeRetreatProvince(state: GameState, army: ArmyUnit, avoidProvId: number): number | null {
  const curP = state.provinces[army.provinceId];
  if (!curP) return null;
  for (const nId of curP.neighbors) {
    if (nId === avoidProvId) continue;
    const np = state.provinces[nId];
    if (!np) continue;
    const ctrl = getProvinceController(np);
    if (ctrl === army.ownerId || np.owner === army.ownerId) return nId;
  }
  const ownAny = Object.values(state.provinces).find((p) => getProvinceController(p) === army.ownerId && p.id !== avoidProvId);
  return ownAny ? ownAny.id : null;
}

export function processMilitaryDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const dateStr = formatGameDate(state);
  if (!state.battles) state.battles = {};

  // Precompute weak enemy border provinces for frontline breakthrough bonus
  const frontlineInfo = computeWarFrontlines(state);
  const weakProvIds = new Set<number>(frontlineInfo.weakProvinceIds);

  // 1. Daily unit supply, recovery, and march progress
  for (const army of Object.values(state.armies)) {
    if (army.manpower <= 0) {
      delete state.armies[army.id];
      continue;
    }
    if (army.equipment === undefined) army.equipment = 100;
    if (army.training === undefined) army.training = UNIT_COSTS[army.unitType].baseTraining;

    const ownerC = state.countries[army.ownerId];
    const supplied = army.isRebelMilitia ? true : hasSupplyConnection(state, army);

    if (!supplied) {
      army.supply = Math.max(0, army.supply - 10);
      army.morale = Math.max(10, army.morale - 5);
      army.equipment = Math.max(15, army.equipment - 3);
      if (army.supply <= 15) {
        army.manpower = Math.max(0, army.manpower - Math.round(army.manpower * 0.06));
      }
    } else {
      army.supply = Math.min(100, army.supply + 10);
      if (!army.inBattleId) {
        const equipRate = ownerC && ownerC.economy.treasury < 500 ? 1 : 4;
        army.equipment = Math.min(100, army.equipment + equipRate);
        army.morale = Math.min(100, army.morale + (army.targetProvinceId ? 1 : 3));
      }
    }

    // Skip marching if currently locked in active battle
    if (army.inBattleId && state.battles[army.inBattleId]) {
      continue;
    } else if (army.inBattleId) {
      army.inBattleId = null;
    }

    // Check if currently occupying current province before advancing routeQueue
    const curProv = state.provinces[army.provinceId];
    if (curProv) {
      const curCtrl = getProvinceController(curProv);
      const isHostileCurrent =
        isHostileController(state, army.ownerId, curCtrl) ||
        (curProv.owner !== army.ownerId && curProv.occupiedBy !== army.ownerId && isHostileController(state, army.ownerId, curProv.owner));

      const enemyHere = Object.values(state.armies).some(
        (other) => other.provinceId === curProv.id && other.ownerId !== army.ownerId && isHostileController(state, army.ownerId, other.ownerId)
      );

      if (isHostileCurrent && !enemyHere) {
        // Actively sieging / occupying current province -> do not march on until occupied!
        continue;
      }
    }

    // If army has destination/routeQueue waiting after finishing occupation, queue next hop
    if (army.targetProvinceId === null && army.routeQueue && army.routeQueue.length > 0) {
      const nextId = army.routeQueue.shift()!;
      const nextP = state.provinces[nextId];
      if (nextP && canEnterProvince(state, army.ownerId, nextP) && curProv) {
        army.targetProvinceId = nextId;
        army.isNavalTransport =
          !curProv.neighbors.includes(nextId) && army.unitType !== 'air' && army.unitType !== 'paratrooper';
        army.moveProgress = 0;
      } else {
        army.routeQueue = [];
        army.destinationProvinceId = null;
      }
    }

    // Advance march toward targetProvinceId
    if (army.targetProvinceId !== null && curProv) {
      const targetProv = state.provinces[army.targetProvinceId];
      if (!targetProv || !canEnterProvince(state, army.ownerId, targetProv)) {
        army.targetProvinceId = null;
        army.routeQueue = [];
        army.destinationProvinceId = null;
        army.isNavalTransport = false;
        army.moveProgress = 0;
        continue;
      }

      const isSeaHop =
        Boolean(army.isNavalTransport) ||
        (!curProv.neighbors.includes(targetProv.id) && army.unitType !== 'air' && army.unitType !== 'paratrooper');
      const speed = computeDailyMoveSpeed(state, army, curProv, targetProv, isSeaHop);
      army.moveProgress += speed;

      if (army.moveProgress >= 100) {
        army.moveProgress = 0;
        army.isNavalTransport = false;
        army.provinceId = targetProv.id;
        army.targetProvinceId = null;

        // Check enemies in arrived province
        const defenders = Object.values(state.armies).filter(
          (a) =>
            a.provinceId === targetProv.id &&
            a.ownerId !== army.ownerId &&
            isHostileController(state, army.ownerId, a.ownerId)
        );

          if (defenders.length > 0) {
          // Join or start active battle!
          const existingBattle = Object.values(state.battles).find((b) => b.provinceId === targetProv.id);
          if (existingBattle) {
            if (!existingBattle.attackerArmyIds.includes(army.id) && !existingBattle.defenderArmyIds.includes(army.id)) {
              if (existingBattle.attackerCountryId === army.ownerId) {
                existingBattle.attackerArmyIds.push(army.id);
                existingBattle.initialAttackerManpower = (existingBattle.initialAttackerManpower || 0) + army.manpower;
              } else {
                existingBattle.defenderArmyIds.push(army.id);
                existingBattle.initialDefenderManpower = (existingBattle.initialDefenderManpower || 0) + army.manpower;
              }
            }
            army.inBattleId = existingBattle.id;
          } else {
            const defId = defenders[0].ownerId;
            const warId = findBattleWarId(state, army.ownerId, defId);
            const battleId = `BAT_${state.day}_${targetProv.id}_${Math.floor(Math.random() * 999)}`;
            const initAtk = army.manpower;
            const initDef = defenders.reduce((s, d) => s + d.manpower, 0);
            const avgMorale = (army.morale + defenders.reduce((s, d) => s + d.morale, 0) / defenders.length) / 2;
            const estDays = Math.max(8, Math.min(24, Math.round((avgMorale - 16) / 4.2)));
            const bat: ActiveBattle = {
              id: battleId,
              warId,
              provinceId: targetProv.id,
              attackerCountryId: army.ownerId,
              defenderCountryId: defId,
              attackerArmyIds: [army.id],
              defenderArmyIds: defenders.map((d) => d.id),
              startDay: state.day,
              attackerCasualties: 0,
              defenderCasualties: 0,
              phase: 'skirmish',
              initialAttackerManpower: initAtk,
              initialDefenderManpower: initDef,
              lastDayAttackerLoss: 0,
              lastDayDefenderLoss: 0,
              estimatedTotalDays: estDays,
              estimatedRemainingDays: estDays,
              progress: 4,
              balancePct: Math.max(15, Math.min(85, Math.round((initAtk / Math.max(1, initAtk + initDef)) * 100))),
            };
            state.battles[battleId] = bat;
            army.inBattleId = battleId;
            for (const d of defenders) d.inBattleId = battleId;
          }
        }
      }
    }
  }

  // 1b. Ensure any province containing opposing armies immediately engages in battle
  const provArmiesCheck = new Map<number, ArmyUnit[]>();
  for (const a of Object.values(state.armies)) {
    if (!provArmiesCheck.has(a.provinceId)) provArmiesCheck.set(a.provinceId, []);
    provArmiesCheck.get(a.provinceId)!.push(a);
  }
  for (const [pid, units] of provArmiesCheck.entries()) {
    if (units.length < 2) continue;
    const existingBat = Object.values(state.battles).find((b) => b.provinceId === pid);
    if (existingBat) {
      for (const u of units) {
        if (!u.inBattleId) {
          if (u.ownerId === existingBat.attackerCountryId) {
            if (!existingBat.attackerArmyIds.includes(u.id)) existingBat.attackerArmyIds.push(u.id);
            u.inBattleId = existingBat.id;
          } else if (u.ownerId === existingBat.defenderCountryId) {
            if (!existingBat.defenderArmyIds.includes(u.id)) existingBat.defenderArmyIds.push(u.id);
            u.inBattleId = existingBat.id;
          }
        }
      }
      continue;
    }
    const lead = units[0];
    const enemy = units.find((u) => u.ownerId !== lead.ownerId && isHostileController(state, lead.ownerId, u.ownerId));
    if (enemy) {
      const battleId = `BAT_${state.day}_${pid}_${Math.floor(Math.random() * 999)}`;
      const warId = findBattleWarId(state, lead.ownerId, enemy.ownerId);
      const atkList = units.filter((u) => u.ownerId === lead.ownerId);
      const defList = units.filter((u) => u.ownerId === enemy.ownerId);
      const initAtk = atkList.reduce((s, a) => s + a.manpower, 0);
      const initDef = defList.reduce((s, d) => s + d.manpower, 0);
      const avgMorale =
        (atkList.reduce((s, a) => s + a.morale, 0) / Math.max(1, atkList.length) +
          defList.reduce((s, d) => s + d.morale, 0) / Math.max(1, defList.length)) /
        2;
      const estDays = Math.max(8, Math.min(24, Math.round((avgMorale - 16) / 4.2)));
      state.battles[battleId] = {
        id: battleId,
        warId,
        provinceId: pid,
        attackerCountryId: lead.ownerId,
        defenderCountryId: enemy.ownerId,
        attackerArmyIds: atkList.map((u) => u.id),
        defenderArmyIds: defList.map((u) => u.id),
        startDay: state.day,
        attackerCasualties: 0,
        defenderCasualties: 0,
        phase: 'skirmish',
        initialAttackerManpower: initAtk,
        initialDefenderManpower: initDef,
        lastDayAttackerLoss: 0,
        lastDayDefenderLoss: 0,
        estimatedTotalDays: estDays,
        estimatedRemainingDays: estDays,
        progress: 4,
        balancePct: Math.max(15, Math.min(85, Math.round((initAtk / Math.max(1, initAtk + initDef)) * 100))),
      };
      for (const u of [...atkList, ...defList]) u.inBattleId = battleId;
    }
  }

  // 2. Resolve active battles daily (lasts multiple days with clear casualties, progress & remaining forces)
  for (const battle of Object.values(state.battles)) {
    const prov = state.provinces[battle.provinceId];
    if (!prov) {
      delete state.battles[battle.id];
      continue;
    }

    // Re-collect live units in province
    const attackers = Object.values(state.armies).filter(
      (a) => a.provinceId === battle.provinceId && (a.ownerId === battle.attackerCountryId || battle.attackerArmyIds.includes(a.id))
    );
    const defenders = Object.values(state.armies).filter(
      (a) => a.provinceId === battle.provinceId && (a.ownerId === battle.defenderCountryId || battle.defenderArmyIds.includes(a.id))
    );

    if (attackers.length === 0 || defenders.length === 0) {
      for (const u of [...attackers, ...defenders]) u.inBattleId = null;
      delete state.battles[battle.id];
      continue;
    }

    if (!battle.initialAttackerManpower) {
      battle.initialAttackerManpower = attackers.reduce((s, a) => s + a.manpower, 0) + battle.attackerCasualties;
    }
    if (!battle.initialDefenderManpower) {
      battle.initialDefenderManpower = defenders.reduce((s, d) => s + d.manpower, 0) + battle.defenderCasualties;
    }

    const isBreakthrough = weakProvIds.has(prov.id);
    const atkPow = attackers.reduce((s, a) => s + getCombatPower(state, a, false, prov, isBreakthrough), 0);
    const defPow = defenders.reduce((s, d) => s + getCombatPower(state, d, true, prov, false), 0);
    const ratio = atkPow / Math.max(1, defPow);
    const daysElapsed = Math.max(1, state.day - battle.startDay + 1);
    battle.phase = daysElapsed >= 7 ? 'breakthrough' : daysElapsed >= 3 ? 'assault' : 'skirmish';
    battle.balancePct = Math.max(8, Math.min(92, Math.round((atkPow / Math.max(1, atkPow + defPow)) * 100)));

    const atkMoraleDrop = ratio < 1 ? 5.8 : 2.4;
    const defMoraleDrop = ratio > 1 ? 6.2 : 2.5;

    let atkLossToday = 0;
    for (const a of attackers) {
      const pct = Math.min(0.095, 0.036 / Math.max(0.4, ratio));
      const loss = Math.min(a.manpower, Math.max(25, Math.round(a.manpower * pct)));
      a.manpower = Math.max(0, a.manpower - loss);
      a.morale = Math.max(daysElapsed <= 2 && a.manpower > 600 ? 18 : 10, a.morale - atkMoraleDrop);
      a.equipment = Math.max(10, (a.equipment ?? 100) - 2.5);
      a.training = Math.min(100, (a.training ?? 70) + 0.5);
      atkLossToday += loss;
    }

    let defLossToday = 0;
    for (const d of defenders) {
      const pct = Math.min(0.11, 0.042 * Math.min(2.6, ratio));
      const loss = Math.min(d.manpower, Math.max(25, Math.round(d.manpower * pct)));
      d.manpower = Math.max(0, d.manpower - loss);
      d.morale = Math.max(daysElapsed <= 2 && d.manpower > 600 ? 18 : 10, d.morale - defMoraleDrop);
      d.equipment = Math.max(10, (d.equipment ?? 100) - 2.5);
      d.training = Math.min(100, (d.training ?? 70) + 0.5);
      defLossToday += loss;
    }

    battle.lastDayAttackerLoss = atkLossToday;
    battle.lastDayDefenderLoss = defLossToday;
    battle.attackerCasualties += atkLossToday;
    battle.defenderCasualties += defLossToday;
    battle.dailyLog = [
      ...(battle.dailyLog || []),
      { day: daysElapsed, atkLoss: atkLossToday, defLoss: defLossToday, phase: battle.phase },
    ].slice(-6);
    recordWarCasualties(state, battle.warId, battle.attackerCountryId, atkLossToday, battle.defenderCountryId, defLossToday);

    // Estimate remaining battle duration & progress bar percentage
    const maxAtkMorale = attackers.reduce((m, a) => Math.max(m, a.morale), 16);
    const maxDefMorale = defenders.reduce((m, d) => Math.max(m, d.morale), 16);
    const atkDaysToRout = Math.max(0, (maxAtkMorale - 16) / atkMoraleDrop);
    const defDaysToRout = Math.max(0, (maxDefMorale - 16) / defMoraleDrop);
    const estRemDays = Math.max(1, Math.min(26, Math.ceil(Math.min(atkDaysToRout, defDaysToRout))));
    battle.estimatedRemainingDays = estRemDays;
    battle.estimatedTotalDays = daysElapsed + estRemDays;
    battle.progress = Math.min(98, Math.max(6, Math.round((daysElapsed / Math.max(1, battle.estimatedTotalDays)) * 100)));

    // Check destroyed units
    for (const u of [...attackers, ...defenders]) {
      if (u.manpower <= 300) {
        delete state.armies[u.id];
      }
    }

    const aliveAtk = attackers.filter((a) => state.armies[a.id] && a.morale > 16);
    const aliveDef = defenders.filter((d) => state.armies[d.id] && d.morale > 16);

    if (aliveDef.length === 0 && aliveAtk.length > 0) {
      // Attacker wins battle! Surviving routed defenders retreat
      const atkRem = attackers.reduce((s, a) => s + (state.armies[a.id]?.manpower || 0), 0);
      const defRem = defenders.reduce((s, d) => s + (state.armies[d.id]?.manpower || 0), 0);
      for (const d of defenders) {
        if (!state.armies[d.id]) continue;
        d.inBattleId = null;
        const retId = findSafeRetreatProvince(state, d, prov.id);
        if (retId !== null) {
          d.provinceId = retId;
          d.targetProvinceId = null;
          d.routeQueue = [];
          d.orderType = 'retreat';
        } else {
          delete state.armies[d.id];
        }
      }
      for (const a of attackers) {
        if (state.armies[a.id]) a.inBattleId = null;
      }

      const outcome: BattleOutcome = {
        battleId: battle.id,
        provinceId: prov.id,
        provinceName: prov.name,
        attackerCountryId: battle.attackerCountryId,
        defenderCountryId: battle.defenderCountryId,
        winnerCountryId: battle.attackerCountryId,
        attackerCasualties: battle.attackerCasualties,
        defenderCasualties: battle.defenderCasualties,
        attackerRemaining: atkRem,
        defenderRemaining: defRem,
        durationDays: daysElapsed,
        endDay: state.day,
      };
      state.recentBattleOutcomes = [outcome, ...(state.recentBattleOutcomes || [])].slice(0, 8);

      const war = battle.warId ? state.wars[battle.warId] : null;
      if (war) {
        if (war.attackers.includes(battle.attackerCountryId)) war.attackerBattlesWon = (war.attackerBattlesWon || 0) + 1;
        else war.defenderBattlesWon = (war.defenderBattlesWon || 0) + 1;
        recalculateWarScore(state, war);
      }
      if (state.countries[battle.attackerCountryId]) ensureWarStats(state.countries[battle.attackerCountryId]).battlesWon++;
      if (state.countries[battle.defenderCountryId]) ensureWarStats(state.countries[battle.defenderCountryId]).battlesLost++;

      if (state.countries[battle.attackerCountryId]?.isPlayer || state.countries[battle.defenderCountryId]?.isPlayer) {
        news.push({
          id: `n_bat_win_${state.day}_${prov.id}`,
          day: state.day,
          dateStr,
          category: 'war',
          title: `Meydan Muharebesi Zaferi: ${prov.name}`,
          body: `${state.countries[battle.attackerCountryId]?.nameTR || battle.attackerCountryId} kuvvetleri savunmayı yardı! Düşman kaybı: ${battle.defenderCasualties.toLocaleString()}. İşgal harekâtı başladı.`,
          countryId: battle.attackerCountryId,
        });
      }
      delete state.battles[battle.id];
    } else if (aliveAtk.length === 0) {
      // Defender holds! Attackers retreat
      const atkRem = attackers.reduce((s, a) => s + (state.armies[a.id]?.manpower || 0), 0);
      const defRem = defenders.reduce((s, d) => s + (state.armies[d.id]?.manpower || 0), 0);
      for (const a of attackers) {
        if (!state.armies[a.id]) continue;
        a.inBattleId = null;
        const retId = findSafeRetreatProvince(state, a, prov.id);
        if (retId !== null) {
          a.provinceId = retId;
          a.targetProvinceId = null;
          a.routeQueue = [];
          a.orderType = 'retreat';
        } else {
          delete state.armies[a.id];
        }
      }
      for (const d of defenders) {
        if (state.armies[d.id]) d.inBattleId = null;
      }

      const outcome: BattleOutcome = {
        battleId: battle.id,
        provinceId: prov.id,
        provinceName: prov.name,
        attackerCountryId: battle.attackerCountryId,
        defenderCountryId: battle.defenderCountryId,
        winnerCountryId: battle.defenderCountryId,
        attackerCasualties: battle.attackerCasualties,
        defenderCasualties: battle.defenderCasualties,
        attackerRemaining: atkRem,
        defenderRemaining: defRem,
        durationDays: daysElapsed,
        endDay: state.day,
      };
      state.recentBattleOutcomes = [outcome, ...(state.recentBattleOutcomes || [])].slice(0, 8);

      const war = battle.warId ? state.wars[battle.warId] : null;
      if (war) {
        if (war.defenders.includes(battle.defenderCountryId)) war.defenderBattlesWon = (war.defenderBattlesWon || 0) + 1;
        else war.attackerBattlesWon = (war.attackerBattlesWon || 0) + 1;
        recalculateWarScore(state, war);
      }
      if (state.countries[battle.defenderCountryId]) ensureWarStats(state.countries[battle.defenderCountryId]).battlesWon++;
      if (state.countries[battle.attackerCountryId]) ensureWarStats(state.countries[battle.attackerCountryId]).battlesLost++;

      if (state.countries[battle.attackerCountryId]?.isPlayer || state.countries[battle.defenderCountryId]?.isPlayer) {
        news.push({
          id: `n_bat_def_${state.day}_${prov.id}`,
          day: state.day,
          dateStr,
          category: 'war',
          title: `${prov.name} Savunması Dayandı`,
          body: `${state.countries[battle.defenderCountryId]?.nameTR || battle.defenderCountryId} saldırıyı püskürttü.`,
          countryId: battle.defenderCountryId,
        });
      }
      delete state.battles[battle.id];
    }
  }

  // 3. Province Occupation Siege Progress (must contest & occupy each province individually!)
  const armiesByProv = new Map<number, ArmyUnit[]>();
  for (const a of Object.values(state.armies)) {
    if (!armiesByProv.has(a.provinceId)) armiesByProv.set(a.provinceId, []);
    armiesByProv.get(a.provinceId)!.push(a);
  }

  for (const [pid, units] of armiesByProv.entries()) {
    const prov = state.provinces[pid];
    if (!prov) continue;
    const activeBat = Object.values(state.battles).some((b) => b.provinceId === pid);
    if (activeBat) continue;

    const ctrl = getProvinceController(prov);
    const hostileUnits = units.filter((u) => {
      if (u.inBattleId) return false;
      return isHostileController(state, u.ownerId, ctrl) || (prov.owner !== u.ownerId && prov.occupiedBy !== u.ownerId && isHostileController(state, u.ownerId, prov.owner));
    });

    if (hostileUnits.length === 0) {
      if (prov.occupationProgress && prov.occupationProgress > 0) {
        prov.occupationProgress = Math.max(0, prov.occupationProgress - 15);
      }
      continue;
    }

    const totalManpower = hostileUnits.reduce((s, u) => s + u.manpower, 0);
    const leadArmy = hostileUnits[0];
    const progressRate = Math.max(
      14,
      Math.min(
        55,
        28 + totalManpower / 650 - (prov.fortLevel || 0) * 6 - (prov.terrain === 'mountain' ? 8 : 0)
      )
    );

    prov.occupationProgress = Math.min(100, (prov.occupationProgress || 0) + progressRate);
    prov.occupyingArmyId = leadArmy.id;

    if (prov.occupationProgress >= 100) {
      prov.occupationProgress = 0;
      prov.occupyingArmyId = null;

      const prevCtrl = getProvinceController(prov);
      if (prov.owner === leadArmy.ownerId) {
        // Liberating own occupied province!
        prov.occupiedBy = null;
        prov.loyalty = Math.min(100, prov.loyalty + 10);
      } else if (leadArmy.ownerId.startsWith('REB_')) {
        // Rebel occupation creates unrest
        prov.unrest = Math.min(100, (prov.unrest || 0) + 35);
      } else {
        prov.occupiedBy = leadArmy.ownerId;
        prov.loyalty = Math.max(10, prov.loyalty - 25);
        const occC = state.countries[leadArmy.ownerId];
        if (occC) ensureWarStats(occC).provincesOccupied++;
      }

      // Recalculate war score for relevant wars
      for (const war of Object.values(state.wars)) {
        if (
          (war.attackers.includes(leadArmy.ownerId) && (war.defenders.includes(prov.owner) || war.defenders.includes(prevCtrl))) ||
          (war.defenders.includes(leadArmy.ownerId) && (war.attackers.includes(prov.owner) || war.attackers.includes(prevCtrl)))
        ) {
          recalculateWarScore(state, war);
        }
      }

      if (state.countries[leadArmy.ownerId]?.isPlayer || state.countries[prov.owner]?.isPlayer) {
        news.push({
          id: `n_occ_${state.day}_${prov.id}`,
          day: state.day,
          dateStr,
          category: 'war',
          title: prov.owner === leadArmy.ownerId ? `${prov.name} Kurtarıldı!` : `${prov.name} İşgal Edildi!`,
          body: `${leadArmy.name}, ${prov.name} bölgesinde tam askeri kontrol sağladı.`,
          countryId: leadArmy.ownerId,
        });
      }
    }
  }

  // 4. War Exhaustion, Post-War Recovery & 80% War Score Auto-Victory Check
  for (const c of Object.values(state.countries)) {
    const atWarAny = Object.values(state.wars).some((w) => w.attackers.includes(c.id) || w.defenders.includes(c.id));
    if (atWarAny) {
      c.warExhaustion = Math.min(100, (c.warExhaustion || 0) + 0.08);
      if (state.day % 15 === 0 && (c.warExhaustion || 0) > 25) {
        c.stability = Math.max(5, c.stability - 0.5);
        c.unrest = Math.min(100, c.unrest + 0.4);
      }
    } else if (c.postWarRecoveryUntilDay && c.postWarRecoveryUntilDay > state.day) {
      c.warExhaustion = Math.max(0, (c.warExhaustion || 0) - 0.45);
      c.stability = Math.min(90, c.stability + 0.12);
      c.unrest = Math.max(0, c.unrest - 0.15);
    } else if ((c.warExhaustion || 0) > 0) {
      c.warExhaustion = Math.max(0, (c.warExhaustion || 0) - 0.15);
    }
  }

  for (const war of Object.values(state.wars)) {
    recalculateWarScore(state, war);
    if (Math.abs(war.warScore) >= 80 && !war.capitulatedTriggered) {
      war.capitulatedTriggered = true;
      const attackerWon = war.warScore >= 80;
      const winnerId = attackerWon ? war.attackers[0] : war.defenders[0];
      const loserId = attackerWon ? war.defenders[0] : war.attackers[0];
      const playerInvolved =
        war.attackers.includes(state.playerCountryId) || war.defenders.includes(state.playerCountryId);

      if (playerInvolved) {
        const playerWon =
          (attackerWon && war.attackers.includes(state.playerCountryId)) ||
          (!attackerWon && war.defenders.includes(state.playerCountryId));
        state.speed = 0;
        state.pendingModals.peaceVictory = {
          warId: war.id,
          winnerId: playerWon ? state.playerCountryId : winnerId,
          loserId: playerWon ? loserId : state.playerCountryId,
          reason: playerWon
            ? '%80 Savaş Skoruna Ulaşıldı! Düşman barış şartlarınızı ve koşulsuz teslimiyeti kabul etmeye hazır.'
            : 'Düşman %80 Savaş Skoruna Ulaştı! Acil barış görüşmesi gerekiyor.',
        };
        news.push({
          id: `n_80vic_${state.day}_${war.id}`,
          day: state.day,
          dateStr,
          category: 'war',
          title: playerWon ? `ZAFER EŞİĞİ (%80): ${war.name}` : `KRİTİK DURUM (%80): ${war.name}`,
          body: playerWon
            ? 'Savaş skoru %80 sınırını aştı! Barış Konferansında zafer şartlarını belirleyin.'
            : 'Düşman savaş skorunda %80 üstünlüğe ulaştı! Barış masasına oturuluyor.',
          countryId: winnerId,
        });
      } else {
        // AI vs AI war reaches 80% -> automatically resolve peace treaty
        const occupiedForWinner = Object.values(state.provinces)
          .filter((p) => war[attackerWon ? 'defenders' : 'attackers'].includes(p.owner) && p.occupiedBy === winnerId)
          .map((p) => p.id);
        applyPeaceTreaty(state, war.id, winnerId, {
          annexProvinceIds: occupiedForWinner.slice(0, 8),
          returnProvinceIds: [],
          reparations: 4000,
          nonAggressionPact: true,
        });
        news.push({
          id: `n_aipeace_${state.day}_${war.id}`,
          day: state.day,
          dateStr,
          category: 'diplomacy',
          title: `Barış Antlaşması: ${war.name}`,
          body: `${state.countries[winnerId]?.nameTR || winnerId} %80 savaş skoruna ulaşarak zafer kazandı.`,
          countryId: winnerId,
        });
      }
    }
  }

  return news;
}

export interface FrontlineSector {
  warId: string;
  friendlyProvId: number;
  enemyProvId: number;
  friendlyTroops: number;
  enemyTroops: number;
  friendlyMorale: number;
  friendlyDefensePower: number;
  isWeak: boolean;
}

export interface FrontlineSummary {
  sectors: FrontlineSector[];
  weakProvinceIds: number[];
  totalFriendlyTroops: number;
  totalEnemyTroops: number;
  avgFriendlyMorale: number;
  totalDefensePower: number;
}

export function computeWarFrontlines(state: GameState, targetWarId?: string, perspectiveCountryId?: string): FrontlineSummary {
  const sectors: FrontlineSector[] = [];
  const weakSet = new Set<number>();
  const friendlyProvSeen = new Set<number>();
  const enemyProvSeen = new Set<number>();

  const armiesByProv = new Map<number, ArmyUnit[]>();
  for (const a of Object.values(state.armies)) {
    if (!armiesByProv.has(a.provinceId)) armiesByProv.set(a.provinceId, []);
    armiesByProv.get(a.provinceId)!.push(a);
  }

  const wars = targetWarId && state.wars[targetWarId] ? [state.wars[targetWarId]] : Object.values(state.wars);
  const pCountry = perspectiveCountryId || state.playerCountryId;

  for (const war of wars) {
    const isAtkSide = war.attackers.includes(pCountry) || !war.defenders.includes(pCountry);
    const friendlyIds = isAtkSide ? war.attackers : war.defenders;
    const enemyIds = isAtkSide ? war.defenders : war.attackers;

    for (const p of Object.values(state.provinces)) {
      const ctrl = getProvinceController(p);
      if (!friendlyIds.includes(ctrl)) continue;

      for (const nId of p.neighbors) {
        const np = state.provinces[nId];
        if (!np) continue;
        const nCtrl = getProvinceController(np);
        if (!enemyIds.includes(nCtrl)) continue;

        const fUnits = (armiesByProv.get(p.id) || []).filter((a) => friendlyIds.includes(a.ownerId));
        const eUnits = (armiesByProv.get(np.id) || []).filter((a) => enemyIds.includes(a.ownerId));

        const fTroops = fUnits.reduce((s, a) => s + a.manpower, 0);
        const eTroops = eUnits.reduce((s, a) => s + a.manpower, 0);
        const fMorale = fUnits.length > 0 ? Math.round(fUnits.reduce((s, a) => s + a.morale, 0) / fUnits.length) : 0;
        const fDef = Math.round(fUnits.reduce((s, a) => s + getCombatPower(state, a, true, p, false), 0));
        const isWeak = fTroops < Math.max(4000, eTroops * 0.6);

        if (isWeak) weakSet.add(p.id);
        friendlyProvSeen.add(p.id);
        enemyProvSeen.add(np.id);

        sectors.push({
          warId: war.id,
          friendlyProvId: p.id,
          enemyProvId: np.id,
          friendlyTroops: fTroops,
          enemyTroops: eTroops,
          friendlyMorale: fMorale,
          friendlyDefensePower: fDef,
          isWeak,
        });
      }
    }
  }

  let totalFriendlyTroops = 0;
  let totalDefensePower = 0;
  let moraleSum = 0;
  let moraleCount = 0;
  for (const pid of friendlyProvSeen) {
    const prov = state.provinces[pid];
    if (!prov) continue;
    for (const a of armiesByProv.get(pid) || []) {
      totalFriendlyTroops += a.manpower;
      totalDefensePower += Math.round(getCombatPower(state, a, true, prov, false));
      moraleSum += a.morale;
      moraleCount++;
    }
  }

  let totalEnemyTroops = 0;
  for (const pid of enemyProvSeen) {
    for (const a of armiesByProv.get(pid) || []) {
      totalEnemyTroops += a.manpower;
    }
  }

  return {
    sectors,
    weakProvinceIds: [...weakSet],
    totalFriendlyTroops,
    totalEnemyTroops,
    avgFriendlyMorale: moraleCount > 0 ? Math.round(moraleSum / moraleCount) : 0,
    totalDefensePower,
  };
}

export interface FrontlineSideMetrics {
  label: string;
  countryIds: string[];
  provinceCount: number;
  lengthKm: number;
  lengthMapUnits: number;
  deployedTroops: number;
  reinforcingTroops: number;
  totalCommittedTroops: number;
  troopDensityPer100Km: number;
  attackEfficiency: number; // 0-100
  defenseEfficiency: number; // 0-100
  avgFortLevel: number;
  unitBreakdown: {
    infantry: number;
    armor: number;
    artillery: number;
    air: number;
    navy: number;
    special: number;
  };
  factors: {
    morale: number;
    supplyAndEquip: number;
    terrainAndForts: number;
    trainingAndCommand: number;
    lineDensity: number;
  };
}

export interface FrontlineSectorAnalysis {
  id: string;
  friendlyProvId: number;
  enemyProvId: number;
  friendlyProvName: string;
  enemyProvName: string;
  fx: number;
  fy: number;
  ex: number;
  ey: number;
  lengthKm: number;
  friendlyTroops: number;
  enemyTroops: number;
  friendlyAttackEff: number;
  friendlyDefenseEff: number;
  enemyAttackEff: number;
  enemyDefenseEff: number;
  friendlyTerrain: Province['terrain'];
  enemyTerrain: Province['terrain'];
  friendlyFortLevel: number;
  enemyFortLevel: number;
  isWeakForFriendly: boolean;
  activeBattleId: string | null;
}

export interface FrontlineAnalysis {
  warId: string;
  totalContactKm: number;
  friendly: FrontlineSideMetrics;
  enemy: FrontlineSideMetrics;
  sectors: FrontlineSectorAnalysis[];
  friendlyNodes: Array<{
    provId: number;
    name: string;
    x: number;
    y: number;
    troops: number;
    fortLevel: number;
    terrain: Province['terrain'];
    isWeak: boolean;
  }>;
  enemyNodes: Array<{
    provId: number;
    name: string;
    x: number;
    y: number;
    troops: number;
    fortLevel: number;
    terrain: Province['terrain'];
  }>;
}

function ptSegDistSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return wx * wx + wy * wy;
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return (px - bx) * (px - bx) + (py - by) * (py - by);
  const t = c1 / c2;
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return dx * dx + dy * dy;
}

function measureBorderSegment(provA: Province, provB: Province): { km: number; mapUnits: number } {
  const midY = (provA.cy + provB.cy) * 0.5;
  const latRad = ((550 - midY) / 550) * (Math.PI / 2);
  const kmPerPxX = (40075 / 2200) * Math.max(0.25, Math.cos(latRad));
  const kmPerPxY = 20004 / 1100;

  let mapUnits = 0;
  let km = 0;

  const polyA = provA.poly;
  const polyB = provB.poly;
  if (polyA.length >= 2 && polyB.length >= 2) {
    const thrSq = 2.5 * 2.5;
    for (let i = 0; i < polyA.length; i++) {
      const p1 = polyA[i];
      const p2 = polyA[(i + 1) % polyA.length];
      let hits = 0;
      for (const t of [0.2, 0.5, 0.8]) {
        const sx = p1[0] + (p2[0] - p1[0]) * t;
        const sy = p1[1] + (p2[1] - p1[1]) * t;
        for (let j = 0; j < polyB.length; j++) {
          const q1 = polyB[j];
          const q2 = polyB[(j + 1) % polyB.length];
          if (ptSegDistSq(sx, sy, q1[0], q1[1], q2[0], q2[1]) <= thrSq) {
            hits++;
            break;
          }
        }
      }
      if (hits > 0) {
        const ratio = hits / 3;
        const sdx = p2[0] - p1[0];
        const sdy = p2[1] - p1[1];
        mapUnits += Math.hypot(sdx, sdy) * ratio;
        km += Math.hypot(sdx * kmPerPxX, sdy * kmPerPxY) * ratio;
      }
    }
  }

  if (km < 8) {
    // Fallback for narrow straits or simplified polygon gaps
    const dx = provB.cx - provA.cx;
    const dy = provB.cy - provA.cy;
    const approxPx = Math.max(2.2, Math.min(28, Math.hypot(dx, dy) * 0.55));
    mapUnits = approxPx;
    km = Math.max(28, Math.round(approxPx * ((kmPerPxX + kmPerPxY) * 0.5)));
  }

  return { km: Math.round(km), mapUnits: Math.round(mapUnits * 10) / 10 };
}

function computeUnitEfficiency(
  state: GameState,
  units: ArmyUnit[],
  prov: Province,
  isDefender: boolean,
  coveredLine: boolean
): { eff: number; morale: number; supplyEquip: number; terrainFort: number; trainCmd: number } {
  const terrainBonus =
    prov.terrain === 'mountain'
      ? 35
      : prov.terrain === 'urban'
        ? 25
        : prov.terrain === 'forest'
          ? 20
          : prov.terrain === 'coastal'
            ? 10
            : 0;
  const fortBonus = (prov.fortLevel || 0) * 22;
  const terrainFortScore = Math.min(100, Math.round(25 + terrainBonus + fortBonus));

  if (units.length === 0) {
    // Local militia / empty frontline baseline
    const baseDef = isDefender ? Math.min(48, Math.round(14 + terrainBonus * 0.45 + fortBonus * 0.55)) : 8;
    return {
      eff: baseDef,
      morale: 30,
      supplyEquip: 35,
      terrainFort: isDefender ? terrainFortScore : 35,
      trainCmd: 25,
    };
  }

  let totalManpower = 0;
  let weightedMorale = 0;
  let weightedSupplyEquip = 0;
  let weightedTrainCmd = 0;
  let rawEffSum = 0;

  for (const u of units) {
    const mp = Math.max(1, u.manpower);
    totalManpower += mp;
    const equip = u.equipment ?? 100;
    const train = u.training ?? UNIT_COSTS[u.unitType].baseTraining;
    const gen = u.generalId ? state.characters[u.generalId] : null;
    const c = state.countries[u.ownerId];
    const mods = c ? getCountryModifiers(state, c) : { militaryPower: 1, moraleBonus: 0 };

    const moraleFactor = 0.45 + u.morale / 150;
    const supplyFactor = 0.45 + u.supply / 180;
    const equipFactor = 0.5 + equip / 200;
    const trainFactor = 0.75 + train / 220;
    const oilPenalty = c && c.economy.resources.oil <= 0 && (u.unitType === 'armor' || u.unitType === 'air') ? 0.55 : 1;

    let roleMult = mods.militaryPower;
    if (!isDefender) {
      if (u.unitType === 'armor') roleMult *= 1.18;
      else if (u.unitType === 'artillery' || u.unitType === 'air') roleMult *= 1.12;
      if (c?.doctrine === 'blitzkrieg') roleMult *= 1.14;
      if (gen) {
        roleMult *= 1 + gen.stats.military * 0.008;
        if (gen.specialty === 'blitzkrieg') roleMult *= 1.18;
        if (gen.specialty === 'armor' && u.unitType === 'armor') roleMult *= 1.2;
      }
      if (u.stance === 'attack') roleMult *= 1.08;
    } else {
      roleMult *= 1 + (prov.fortLevel || 0) * 0.16 + terrainBonus / 140;
      if (c?.doctrine === 'trench') roleMult *= 1.15;
      if (gen) {
        roleMult *= 1 + gen.stats.military * 0.008;
        if (gen.specialty === 'defense') roleMult *= 1.2;
      }
      if (u.stance === 'defend') roleMult *= 1.12;
    }

    const weather = getProvinceWeather(state, prov);
    const unitEff =
      52 * moraleFactor * supplyFactor * equipFactor * trainFactor * roleMult * oilPenalty * weather.combatMult;

    rawEffSum += unitEff * mp;
    weightedMorale += u.morale * mp;
    weightedSupplyEquip += ((u.supply + equip) * 0.5) * mp;
    weightedTrainCmd += Math.min(100, train + (gen ? gen.stats.military * 0.35 : 0)) * mp;
  }

  const coverageMult = coveredLine ? 1 : 0.78;
  const eff = Math.max(8, Math.min(100, Math.round((rawEffSum / totalManpower) * coverageMult)));

  return {
    eff,
    morale: Math.round(weightedMorale / totalManpower),
    supplyEquip: Math.round(weightedSupplyEquip / totalManpower),
    terrainFort: isDefender ? terrainFortScore : Math.min(100, Math.round(50 + (units.some((u) => u.unitType === 'armor' || u.unitType === 'artillery') ? 20 : 0))),
    trainCmd: Math.round(weightedTrainCmd / totalManpower),
  };
}

export function computeFrontlineAnalysis(
  state: GameState,
  warId: string,
  perspectiveCountryId: string
): FrontlineAnalysis | null {
  const war = state.wars[warId];
  if (!war) return null;

  const isAtkSide = war.attackers.includes(perspectiveCountryId) || !war.defenders.includes(perspectiveCountryId);
  const friendlyIds = isAtkSide ? war.attackers : war.defenders;
  const enemyIds = isAtkSide ? war.defenders : war.attackers;

  const armiesByProv = new Map<number, ArmyUnit[]>();
  for (const a of Object.values(state.armies)) {
    if (!armiesByProv.has(a.provinceId)) armiesByProv.set(a.provinceId, []);
    armiesByProv.get(a.provinceId)!.push(a);
  }

  const activeBattleByProv = new Map<number, string>();
  for (const b of Object.values(state.battles || {})) {
    if (!b.warId || b.warId === war.id) {
      activeBattleByProv.set(b.provinceId, b.id);
    }
  }

  const friendlyProvSet = new Set<number>();
  const enemyProvSet = new Set<number>();
  const weakFriendlyProvSet = new Set<number>();
  const sectors: FrontlineSectorAnalysis[] = [];

  let friendlyLengthKm = 0;
  let friendlyLengthMapUnits = 0;
  let enemyLengthKm = 0;
  let enemyLengthMapUnits = 0;

  for (const p of Object.values(state.provinces)) {
    const ctrl = getProvinceController(p);
    if (!friendlyIds.includes(ctrl)) continue;

    for (const nId of p.neighbors) {
      const np = state.provinces[nId];
      if (!np) continue;
      const nCtrl = getProvinceController(np);
      if (!enemyIds.includes(nCtrl)) continue;

      friendlyProvSet.add(p.id);
      enemyProvSet.add(np.id);

      const segF = measureBorderSegment(p, np);
      const segE = measureBorderSegment(np, p);
      friendlyLengthKm += segF.km;
      friendlyLengthMapUnits += segF.mapUnits;
      enemyLengthKm += segE.km;
      enemyLengthMapUnits += segE.mapUnits;

      const fUnits = (armiesByProv.get(p.id) || []).filter((a) => friendlyIds.includes(a.ownerId));
      const eUnits = (armiesByProv.get(np.id) || []).filter((a) => enemyIds.includes(a.ownerId));

      const fTroops = fUnits.reduce((s, a) => s + a.manpower, 0);
      const eTroops = eUnits.reduce((s, a) => s + a.manpower, 0);
      const isWeak = fTroops < Math.max(4000, eTroops * 0.6);
      if (isWeak) weakFriendlyProvSet.add(p.id);

      const fAtk = computeUnitEfficiency(state, fUnits, np, false, fTroops >= 3500);
      const fDef = computeUnitEfficiency(state, fUnits, p, true, !isWeak);
      const eAtk = computeUnitEfficiency(state, eUnits, p, false, eTroops >= 3500);
      const eDef = computeUnitEfficiency(state, eUnits, np, true, eTroops >= Math.max(3500, fTroops * 0.55));

      sectors.push({
        id: `${p.id}_${np.id}`,
        friendlyProvId: p.id,
        enemyProvId: np.id,
        friendlyProvName: p.name,
        enemyProvName: np.name,
        fx: p.cx,
        fy: p.cy,
        ex: np.cx,
        ey: np.cy,
        lengthKm: segF.km,
        friendlyTroops: fTroops,
        enemyTroops: eTroops,
        friendlyAttackEff: fAtk.eff,
        friendlyDefenseEff: fDef.eff,
        enemyAttackEff: eAtk.eff,
        enemyDefenseEff: eDef.eff,
        friendlyTerrain: p.terrain,
        enemyTerrain: np.terrain,
        friendlyFortLevel: p.fortLevel || 0,
        enemyFortLevel: np.fortLevel || 0,
        isWeakForFriendly: isWeak,
        activeBattleId: activeBattleByProv.get(p.id) || activeBattleByProv.get(np.id) || null,
      });
    }
  }

  const buildSideMetrics = (
    label: string,
    sideCountryIds: string[],
    provIds: Set<number>,
    lengthKm: number,
    lengthMapUnits: number,
    isFriendlySide: boolean
  ): FrontlineSideMetrics => {
    const breakdown = { infantry: 0, armor: 0, artillery: 0, air: 0, navy: 0, special: 0 };
    let deployedTroops = 0;
    let fortSum = 0;

    const frontlineUnits: Array<{ unit: ArmyUnit; prov: Province }> = [];
    for (const pid of provIds) {
      const prov = state.provinces[pid];
      if (!prov) continue;
      fortSum += prov.fortLevel || 0;
      for (const a of armiesByProv.get(pid) || []) {
        if (!sideCountryIds.includes(a.ownerId)) continue;
        deployedTroops += a.manpower;
        frontlineUnits.push({ unit: a, prov });
        if (a.unitType === 'infantry' || a.unitType === 'militia') breakdown.infantry += a.manpower;
        else if (a.unitType === 'armor') breakdown.armor += a.manpower;
        else if (a.unitType === 'artillery') breakdown.artillery += a.manpower;
        else if (a.unitType === 'air') breakdown.air += a.manpower;
        else if (a.unitType === 'navy') breakdown.navy += a.manpower;
        else breakdown.special += a.manpower;
      }
    }

    // Also include units on contested battle provinces not yet in provIds
    for (const b of Object.values(state.battles || {})) {
      if (b.warId && b.warId !== war.id) continue;
      const prov = state.provinces[b.provinceId];
      if (!prov) continue;
      for (const a of armiesByProv.get(b.provinceId) || []) {
        if (!sideCountryIds.includes(a.ownerId)) continue;
        if (provIds.has(b.provinceId)) continue;
        deployedTroops += a.manpower;
        frontlineUnits.push({ unit: a, prov });
      }
    }

    let reinforcingTroops = 0;
    for (const a of Object.values(state.armies)) {
      if (!sideCountryIds.includes(a.ownerId)) continue;
      if (provIds.has(a.provinceId)) continue;
      const dest = a.destinationProvinceId ?? a.targetProvinceId;
      if (dest !== null && dest !== undefined && (friendlyProvSet.has(dest) || enemyProvSet.has(dest))) {
        reinforcingTroops += a.manpower;
      }
    }

    const totalCommitted = deployedTroops + reinforcingTroops;
    const coveredCount = Array.from(provIds).filter((pid) =>
      (armiesByProv.get(pid) || []).some((a) => sideCountryIds.includes(a.ownerId) && a.manpower >= 2000)
    ).length;
    const coverageRatio = provIds.size > 0 ? coveredCount / provIds.size : 0;
    const lineDensityFactor = Math.round(Math.min(100, coverageRatio * 75 + Math.min(25, (totalCommitted / Math.max(1, lengthKm / 100)) / 300)));

    let atkEffSum = 0;
    let defEffSum = 0;
    let moraleSum = 0;
    let supSum = 0;
    let terFortSum = 0;
    let trainSum = 0;
    let weightSum = 0;

    if (sectors.length > 0) {
      for (const sec of sectors) {
        const w = Math.max(1, sec.lengthKm);
        weightSum += w;
        atkEffSum += (isFriendlySide ? sec.friendlyAttackEff : sec.enemyAttackEff) * w;
        defEffSum += (isFriendlySide ? sec.friendlyDefenseEff : sec.enemyDefenseEff) * w;
      }
    }

    if (frontlineUnits.length > 0) {
      let mpWeight = 0;
      for (const { unit, prov } of frontlineUnits) {
        const w = Math.max(1, unit.manpower);
        mpWeight += w;
        moraleSum += unit.morale * w;
        supSum += ((unit.supply + (unit.equipment ?? 100)) * 0.5) * w;
        const train = unit.training ?? UNIT_COSTS[unit.unitType].baseTraining;
        const gen = unit.generalId ? state.characters[unit.generalId] : null;
        trainSum += Math.min(100, train + (gen ? gen.stats.military * 0.35 : 0)) * w;
        const tBonus =
          prov.terrain === 'mountain'
            ? 35
            : prov.terrain === 'urban'
              ? 25
              : prov.terrain === 'forest'
                ? 20
                : prov.terrain === 'coastal'
                  ? 10
                  : 0;
        terFortSum += Math.min(100, 25 + tBonus + (prov.fortLevel || 0) * 22) * w;
      }
      moraleSum /= mpWeight;
      supSum /= mpWeight;
      trainSum /= mpWeight;
      terFortSum /= mpWeight;
    }

    const attackEfficiency = weightSum > 0 ? Math.round(atkEffSum / weightSum) : 0;
    const defenseEfficiency = weightSum > 0 ? Math.round(defEffSum / weightSum) : 0;

    return {
      label,
      countryIds: sideCountryIds,
      provinceCount: provIds.size,
      lengthKm: Math.round(lengthKm),
      lengthMapUnits: Math.round(lengthMapUnits * 10) / 10,
      deployedTroops,
      reinforcingTroops,
      totalCommittedTroops: totalCommitted,
      troopDensityPer100Km: lengthKm > 0 ? Math.round(totalCommitted / Math.max(0.4, lengthKm / 100)) : 0,
      attackEfficiency,
      defenseEfficiency,
      avgFortLevel: provIds.size > 0 ? Math.round((fortSum / provIds.size) * 10) / 10 : 0,
      unitBreakdown: breakdown,
      factors: {
        morale: Math.round(moraleSum),
        supplyAndEquip: Math.round(supSum),
        terrainAndForts: Math.round(terFortSum),
        trainingAndCommand: Math.round(trainSum),
        lineDensity: lineDensityFactor,
      },
    };
  };

  const friendly = buildSideMetrics(
    friendlyIds.length > 1 ? 'Müttefik Cephe Hattı' : state.countries[friendlyIds[0]]?.nameTR || 'Müttefik Cephesi',
    friendlyIds,
    friendlyProvSet,
    friendlyLengthKm,
    friendlyLengthMapUnits,
    true
  );
  const enemy = buildSideMetrics(
    enemyIds.length > 1 ? 'Düşman Koalisyon Cephesi' : state.countries[enemyIds[0]]?.nameTR || 'Düşman Cephesi',
    enemyIds,
    enemyProvSet,
    enemyLengthKm,
    enemyLengthMapUnits,
    false
  );

  const friendlyNodes = Array.from(friendlyProvSet)
    .map((pid) => {
      const p = state.provinces[pid];
      if (!p) return null;
      const troops = (armiesByProv.get(pid) || [])
        .filter((a) => friendlyIds.includes(a.ownerId))
        .reduce((s, a) => s + a.manpower, 0);
      return {
        provId: pid,
        name: p.name,
        x: p.cx,
        y: p.cy,
        troops,
        fortLevel: p.fortLevel || 0,
        terrain: p.terrain,
        isWeak: weakFriendlyProvSet.has(pid),
      };
    })
    .filter((n): n is NonNullable<typeof n> => n !== null);

  const enemyNodes = Array.from(enemyProvSet)
    .map((pid) => {
      const p = state.provinces[pid];
      if (!p) return null;
      const troops = (armiesByProv.get(pid) || [])
        .filter((a) => enemyIds.includes(a.ownerId))
        .reduce((s, a) => s + a.manpower, 0);
      return {
        provId: pid,
        name: p.name,
        x: p.cx,
        y: p.cy,
        troops,
        fortLevel: p.fortLevel || 0,
        terrain: p.terrain,
      };
    })
    .filter((n): n is NonNullable<typeof n> => n !== null);

  sectors.sort(
    (a, b) =>
      Number(Boolean(b.activeBattleId)) - Number(Boolean(a.activeBattleId)) ||
      Number(b.isWeakForFriendly) - Number(a.isWeakForFriendly) ||
      b.friendlyTroops + b.enemyTroops - (a.friendlyTroops + a.enemyTroops)
  );

  return {
    warId: war.id,
    totalContactKm: Math.round((friendlyLengthKm + enemyLengthKm) * 0.5),
    friendly,
    enemy,
    sectors,
    friendlyNodes,
    enemyNodes,
  };
}

export function sendArmiesToFrontline(
  state: GameState,
  countryId: string,
  warId: string,
  armyIds?: string[]
): { ok: boolean; msg: string } {
  const war = state.wars[warId];
  if (!war) return { ok: false, msg: 'Aktif savaş bulunamadı.' };
  const summary = computeWarFrontlines(state, warId, countryId);
  if (summary.sectors.length === 0) {
    // Fallback: march toward any enemy province
    const enemyIds = war.attackers.includes(countryId) ? war.defenders : war.attackers;
    const enemyProv = Object.values(state.provinces).find((p) => enemyIds.includes(getProvinceController(p)));
    if (!enemyProv) return { ok: false, msg: 'Hedef cephe bölgesi bulunamadı.' };
    const candidates = (armyIds && armyIds.length > 0
      ? armyIds.map((id) => state.armies[id]).filter(Boolean)
      : Object.values(state.armies).filter((a) => a.ownerId === countryId && !a.targetProvinceId)
    ) as ArmyUnit[];
    let sent = 0;
    for (const a of candidates) {
      if (orderArmyMove(state, countryId, a.id, enemyProv.id, 'attack').ok) sent++;
    }
    return sent > 0
      ? { ok: true, msg: `${sent} birlik ${enemyProv.name} yönüne sevk edildi.` }
      : { ok: false, msg: 'Cepheye ulaşılabilecek uygun birlik veya rota yok.' };
  }

  const prioritizedTargets = [
    ...summary.sectors.filter((s) => s.isWeak).map((s) => s.friendlyProvId),
    ...summary.sectors.map((s) => s.enemyProvId),
  ];

  const pool = (armyIds && armyIds.length > 0
    ? armyIds.map((id) => state.armies[id]).filter(Boolean)
    : Object.values(state.armies).filter((a) => a.ownerId === countryId && !a.targetProvinceId)
  ) as ArmyUnit[];

  if (pool.length === 0) return { ok: false, msg: 'Sevk edilecek uygun birlik bulunamadı.' };

  let sent = 0;
  pool.forEach((a, idx) => {
    const tgtId = prioritizedTargets[idx % prioritizedTargets.length];
    if (tgtId !== undefined && a.provinceId !== tgtId) {
      const res = orderArmyMove(state, countryId, a.id, tgtId, 'attack');
      if (res.ok) sent++;
    }
  });

  return sent > 0
    ? { ok: true, msg: `${sent} birlik cephe hattına sevk edildi!` }
    : { ok: false, msg: 'Seçili birlikler zaten cephe hattında mevzili.' };
}

export function evaluatePeaceOffer(
  state: GameState,
  warId: string,
  proposerId: string,
  terms: PeaceOfferTerms
): { accepted: boolean; offerCost: number; aiWillingness: number; reason: string } {
  const war = state.wars[warId];
  if (!war) {
    return { accepted: false, offerCost: 0, aiWillingness: 0, reason: 'Savaş kaydı bulunamadı.' };
  }

  const proposerIsAttacker = war.attackers.includes(proposerId);
  const enemyIds = proposerIsAttacker ? war.defenders : war.attackers;
  const enemyMain = state.countries[enemyIds[0]];
  const perspectiveScore = proposerIsAttacker ? war.warScore : -war.warScore;

  const enemyProvs = Object.values(state.provinces).filter((p) => enemyIds.includes(p.owner));
  const enemyTotalVP = Math.max(10, enemyProvs.reduce((s, p) => s + Math.max(2, p.victoryPoints), 0));
  const occupiedProvs = enemyProvs.filter((p) => p.occupiedBy && (proposerIsAttacker ? war.attackers : war.defenders).includes(p.occupiedBy));

  let offerCost = 0;
  for (const pid of terms.annexProvinceIds) {
    const p = state.provinces[pid];
    if (!p || !enemyIds.includes(p.owner)) continue;
    const baseWeight = (Math.max(2, p.victoryPoints) / enemyTotalVP) * 70;
    const occMult = p.occupiedBy === proposerId ? 1.0 : 1.75;
    const capMult = p.isCapital ? 1.35 : 1.0;
    offerCost += Math.max(4, Math.round(baseWeight * occMult * capMult));
  }

  // Returning provinces softens offer
  offerCost -= terms.returnProvinceIds.length * 10;

  if (terms.reparations > 0) {
    offerCost += Math.min(24, Math.round(terms.reparations / 2200));
  }
  if (terms.resourcePayment && terms.resourcePayment.amount > 0) {
    offerCost += Math.min(14, Math.round(terms.resourcePayment.amount / 18));
  }
  if (terms.vassalizeTargetId) {
    offerCost += war.justification === 'puppet' ? 36 : 50;
  }
  if (terms.recognizeIndependence) {
    const proposerIsVassal = Boolean(state.countries[proposerId]?.vassalOf);
    offerCost += proposerIsVassal ? 24 : -12;
  }
  if (terms.demilitarize) offerCost += 18;
  if (terms.nonAggressionPact) offerCost -= 5;
  if (terms.regimeChange) {
    offerCost += war.justification === 'regime_change' || war.justification === 'ideological' ? 12 : 24;
  }
  if (terms.unconditionalSurrender) {
    offerCost = Math.max(offerCost, 76);
  }

  offerCost = Math.max(0, offerCost);

  const enemyExhaustion = enemyMain?.warExhaustion || 0;
  const myCas = proposerIsAttacker ? war.attackerCasualties || 0 : war.defenderCasualties || 0;
  const enemyCas = proposerIsAttacker ? war.defenderCasualties || 0 : war.attackerCasualties || 0;
  const casBonus = enemyCas > myCas * 1.25 ? 10 : 0;
  const occBonus = Math.round((occupiedProvs.length / Math.max(1, enemyProvs.length)) * 18);

  const aiWillingness = Math.round(perspectiveScore + enemyExhaustion * 0.28 + casBonus + occBonus);

  if (perspectiveScore >= 80) {
    return {
      accepted: true,
      offerCost,
      aiWillingness: Math.max(85, aiWillingness),
      reason: '%80+ savaş skoru üstünlüğü nedeniyle düşman barış şartlarını kabul ediyor.',
    };
  }

  if (terms.unconditionalSurrender && perspectiveScore < 75) {
    return {
      accepted: false,
      offerCost,
      aiWillingness,
      reason: 'Koşulsuz teslimiyet için savaş skorunun en az %75-80 seviyesine ulaşması gerekir.',
    };
  }

  if (aiWillingness >= offerCost) {
    return {
      accepted: true,
      offerCost,
      aiWillingness,
      reason: 'Düşman hükümeti ağır kayıplar ve mevcut cephe durumu nedeniyle teklifi kabul etmeye hazır.',
    };
  }

  return {
    accepted: false,
    offerCost,
    aiWillingness,
    reason: `Teklif reddedildi: Talep ağırlığı (${offerCost}), düşmanın barış isteğini (${aiWillingness}) aşıyor. Daha fazla il işgal edin veya şartları yumuşatın.`,
  };
}

export function applyPeaceTreaty(
  state: GameState,
  warId: string,
  winnerId: string,
  termsOrAnnexed: PeaceOfferTerms | number[],
  reparationsArg = 0,
  vassalizeTargetArg?: string
): { ok: boolean; msg: string } {
  const war = state.wars[warId];
  if (!war) return { ok: false, msg: 'Savaş kaydı bulunamadı.' };

  const terms: PeaceOfferTerms = Array.isArray(termsOrAnnexed)
    ? {
        annexProvinceIds: termsOrAnnexed,
        returnProvinceIds: [],
        reparations: reparationsArg,
        vassalizeTargetId: vassalizeTargetArg,
      }
    : termsOrAnnexed;

  const winnerIsAttacker = war.attackers.includes(winnerId);
  const winnerSide = winnerIsAttacker ? war.attackers : war.defenders;
  const loserIds = winnerIsAttacker ? war.defenders : war.attackers;
  const winnerC = state.countries[winnerId];
  const dateStr = formatGameDate(state);

  // 1. Transfer annexed provinces permanently
  let annexedCount = 0;
  for (const pid of terms.annexProvinceIds) {
    const p = state.provinces[pid];
    if (p && loserIds.includes(p.owner)) {
      p.owner = winnerId;
      p.occupiedBy = null;
      p.occupationProgress = 0;
      p.loyalty = 35;
      p.assimilation = 15;
      annexedCount++;
    }
  }

  // 2. Return explicitly returned provinces & clear any remaining wartime occupation flags
  const returnSet = new Set(terms.returnProvinceIds);
  for (const p of Object.values(state.provinces)) {
    if (returnSet.has(p.id) && loserIds.includes(p.owner)) {
      p.occupiedBy = null;
      p.occupationProgress = 0;
      p.loyalty = Math.min(100, p.loyalty + 8);
    } else if (
      (winnerSide.includes(p.occupiedBy || '') && loserIds.includes(p.owner)) ||
      (loserIds.includes(p.occupiedBy || '') && winnerSide.includes(p.owner))
    ) {
      // Unceded occupied territory reverts to sovereign owner upon peace
      p.occupiedBy = null;
      p.occupationProgress = 0;
    }
  }

  // 3. Apply reparations, resources, vassal, independence, demilitarization, NAP, regime change
  for (const wId of winnerSide) {
    const wc = state.countries[wId];
    if (!wc) continue;
    ensureWarStats(wc).warsWon++;
    wc.postWarRecoveryUntilDay = state.day + 180;
  }

  for (const lId of loserIds) {
    const lC = state.countries[lId];
    if (!lC) continue;
    ensureWarStats(lC).warsLost++;
    lC.postWarRecoveryUntilDay = state.day + 210;

    if (terms.reparations > 0 && winnerC) {
      const pay = Math.min(lC.economy.treasury, terms.reparations);
      lC.economy.treasury -= pay;
      winnerC.economy.treasury += pay;
    }

    if (terms.resourcePayment && terms.resourcePayment.amount > 0 && winnerC) {
      const resKey = terms.resourcePayment.resource as Exclude<ResourceType, 'industry'>;
      const avail = lC.economy.resources[resKey] || 0;
      const take = Math.min(avail, terms.resourcePayment.amount);
      lC.economy.resources[resKey] = avail - take;
      winnerC.economy.resources[resKey] = (winnerC.economy.resources[resKey] || 0) + take;
    }

    if (terms.vassalizeTargetId === lId) {
      lC.vassalOf = winnerId;
    }

    if (terms.recognizeIndependence && winnerC?.vassalOf === lId) {
      winnerC.vassalOf = null;
      winnerC.legitimacy = Math.min(100, winnerC.legitimacy + 12);
    }

    if (terms.demilitarize) {
      lC.demilitarizedUntilDay = state.day + 365 * 3;
      const enemyArmies = Object.values(state.armies).filter((a) => a.ownerId === lId);
      const disbandCount = Math.floor(enemyArmies.length * 0.6);
      for (let i = 0; i < disbandCount; i++) {
        delete state.armies[enemyArmies[i].id];
      }
      for (const a of Object.values(state.armies)) {
        if (a.ownerId === lId) a.manpower = Math.max(1500, Math.round(a.manpower * 0.65));
      }
    }

    if (terms.regimeChange && winnerC) {
      lC.government = winnerC.government;
      const newParty = generateRandomPartyName({
        kind: 'coup',
        government: winnerC.government,
        exclude: [lC.partyName, winnerC.partyName],
      });
      lC.partyName = newParty;
      lC.parties = buildDynamicPartiesSet(lId, newParty, winnerC.government, 'coup');
      lC.stability = Math.max(25, lC.stability - 8);
    }

    if (winnerC) {
      const napDays = terms.nonAggressionPact ? state.day + 365 * 5 : 0;
      const relShift = terms.returnProvinceIds.length > 0 && annexedCount === 0 ? -15 : -45;
      winnerC.relations[lId] = {
        ...(winnerC.relations[lId] || {
          score: relShift,
          allianceUntilDay: 0,
          nonAggressionUntilDay: 0,
          militaryAccess: false,
          embargo: false,
          casusBelliUntilDay: 0,
          lastEnvoyDay: 0,
        }),
        score: Math.max(-100, Math.min(40, (winnerC.relations[lId]?.score ?? -60) + (terms.nonAggressionPact ? 25 : 10))),
        atWar: false,
        embargo: false,
        nonAggressionUntilDay: Math.max(winnerC.relations[lId]?.nonAggressionUntilDay || 0, napDays),
        truceUntilDay: state.day + 365 * 3,
      };
      lC.relations[winnerId] = {
        ...(lC.relations[winnerId] || {
          score: relShift,
          allianceUntilDay: 0,
          nonAggressionUntilDay: 0,
          militaryAccess: false,
          embargo: false,
          casusBelliUntilDay: 0,
          lastEnvoyDay: 0,
        }),
        score: Math.max(-100, Math.min(40, (lC.relations[winnerId]?.score ?? -60) + (terms.nonAggressionPact ? 25 : 10))),
        atWar: false,
        embargo: false,
        nonAggressionUntilDay: Math.max(lC.relations[winnerId]?.nonAggressionUntilDay || 0, napDays),
        truceUntilDay: state.day + 365 * 3,
      };
    }

    // Clean up defeated rebel factions or check total defeat exile
    if (lId.startsWith('REB_')) {
      delete state.countries[lId];
      for (const a of Object.values(state.armies)) {
        if (a.ownerId === lId) delete state.armies[a.id];
      }
    } else if (Object.values(state.provinces).filter((p) => p.owner === lId).length === 0) {
      if (lC.isPlayer) {
        const hostOptions = Object.values(state.countries)
          .filter((x) => !x.isExileMode && x.id !== winnerId && x.id !== lId)
          .sort((a, b) => (b.relations[lId]?.score || 0) - (a.relations[lId]?.score || 0))
          .slice(0, 3)
          .map((x) => x.id);
        state.pendingModals.exileChoice = {
          countryId: lId,
          hostOptions,
        };
      }
    }
  }

  // 4. Clear battles belonging to this war & redeploy stranded armies to new borders!
  if (state.battles) {
    for (const [bId, bat] of Object.entries(state.battles)) {
      if (bat.warId === warId) delete state.battles[bId];
    }
  }

  const ownedBorderCache: Record<string, number | null> = {};
  const findNearestHomeProv = (ownerId: string, fromX: number, fromY: number): number | null => {
    const owned = Object.values(state.provinces).filter((p) => p.owner === ownerId);
    if (owned.length === 0) return null;
    let best: Province = owned[0];
    let bestD = Infinity;
    for (const op of owned) {
      const d = Math.hypot(op.cx - fromX, op.cy - fromY);
      if (d < bestD) {
        bestD = d;
        best = op;
      }
    }
    return best.id;
  };

  for (const army of Object.values(state.armies)) {
    army.inBattleId = null;
    const curP = state.provinces[army.provinceId];
    if (!curP) continue;
    if (!canEnterProvince(state, army.ownerId, curP)) {
      const fallbackId =
        ownedBorderCache[`${army.ownerId}_${curP.id}`] ?? findNearestHomeProv(army.ownerId, curP.cx, curP.cy);
      ownedBorderCache[`${army.ownerId}_${curP.id}`] = fallbackId;
      if (fallbackId !== null) {
        army.provinceId = fallbackId;
      }
    }
    if (army.targetProvinceId !== null) {
      const tp = state.provinces[army.targetProvinceId];
      if (!tp || !canEnterProvince(state, army.ownerId, tp)) {
        army.targetProvinceId = null;
        army.destinationProvinceId = null;
        army.routeQueue = [];
        army.isNavalTransport = false;
        army.moveProgress = 0;
        army.orderType = 'defend';
      }
    }
  }

  delete state.wars[warId];
  if (state.pendingModals.peaceVictory?.warId === warId) {
    state.pendingModals.peaceVictory = undefined;
  }

  state.news.unshift({
    id: `n_peace_${state.day}_${warId}`,
    day: state.day,
    dateStr,
    category: 'diplomacy',
    title: `BARIŞ ANTLAŞMASI: ${war.name}`,
    body: `${winnerC?.nameTR || winnerId} ile barış imzalandı (${annexedCount} il devredildi). Sınırlar yeniden düzenlendi ve toparlanma süreci başladı.`,
    countryId: winnerId,
  });

  if (winnerC?.isPlayer && terms.annexProvinceIds.length > 0) {
    state.pendingModals.occupationChoice = {
      countryId: winnerId,
      provinceIds: terms.annexProvinceIds,
    };
  }

  return {
    ok: true,
    msg: `Barış Antlaşması imzalandı (${annexedCount} il ilhak edildi, birlikler yeni sınırlara çekildi).`,
  };
}

export function applyOccupationPolicy(
  state: GameState,
  countryId: string,
  provinceIds: number[],
  policy: 'reconcile' | 'assimilate' | 'martial' | 'vassal'
) {
  const c = state.countries[countryId];
  if (!c) return;

  if (policy === 'reconcile') {
    for (const pid of provinceIds) {
      const p = state.provinces[pid];
      if (p) {
        p.loyalty = Math.min(100, p.loyalty + 30);
        p.unrest = 0;
      }
    }
    c.legitimacy = Math.min(100, c.legitimacy + 6);
  } else if (policy === 'assimilate') {
    for (const pid of provinceIds) {
      const p = state.provinces[pid];
      if (p) {
        p.isAssimilating = true;
        p.isConvertingReligion = true;
        p.unrest = (p.unrest || 0) + 18;
      }
    }
  } else if (policy === 'martial') {
    for (const pid of provinceIds) {
      const p = state.provinces[pid];
      if (p) {
        p.fortLevel = (p.fortLevel || 0) + 1;
        p.unrest = 0;
        p.taxIncome = Math.max(5, Math.round(p.taxIncome * 0.75));
      }
    }
  } else if (policy === 'vassal') {
    const vasId = `VAS_${countryId}_${state.day}`;
    const firstProv = state.provinces[provinceIds[0]];
    const vasParty = generateRandomPartyName({
      kind: 'split',
      government: c.government,
      exclude: [c.partyName],
    });
    state.countries[vasId] = {
      ...c,
      id: vasId,
      iso2: 'VS',
      nameTR: `${firstProv?.name || 'Bölge'} Özerk Devleti`,
      nameEN: `${firstProv?.name || 'Region'} Protectorate`,
      partyName: vasParty,
      parties: buildDynamicPartiesSet(vasId, vasParty, c.government, 'split'),
      color: '#6366f1',
      isPlayer: false,
      vassalOf: countryId,
      relations: {
        [countryId]: {
          score: 80,
          atWar: false,
          allianceUntilDay: state.day + 3650,
          nonAggressionUntilDay: state.day + 3650,
          militaryAccess: true,
          embargo: false,
          casusBelliUntilDay: 0,
          truceUntilDay: 0,
          lastEnvoyDay: state.day,
        },
      },
    };
    for (const pid of provinceIds) {
      if (state.provinces[pid]) state.provinces[pid].owner = vasId;
    }
  }

  state.pendingModals.occupationChoice = undefined;
}

export function setStraitsToll(state: GameState, countryId: string, mult: number): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke yok.' };
  const hasStrait = Object.values(state.provinces).some((p) => p.owner === countryId && p.strait);
  if (!hasStrait) return { ok: false, msg: 'Stratejik boğaz veya kanal kontrol etmiyorsunuz.' };
  c.straitsTollMultiplier = Math.max(0.5, Math.min(4.0, mult));
  if (mult >= 2.5) {
    c.legitimacy = Math.max(0, c.legitimacy - 3);
  }
  return { ok: true, msg: `Boğaz geçiş ücreti çarpanı ${c.straitsTollMultiplier}x olarak ayarlandı.` };
}

export function toggleDamCutoff(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke yok.' };
  const hasUpstream = Object.values(state.provinces).some(
    (p) => p.owner === countryId && p.riverRole?.endsWith('_upstream')
  );
  if (!hasUpstream) return { ok: false, msg: 'Büyük nehir kaynağı/barajı kontrol etmiyorsunuz.' };
  c.damCutoffActive = !c.damCutoffActive;
  return {
    ok: true,
    msg: c.damCutoffActive
      ? 'SU SAVAŞI BAŞLADI: Baraj kapakları kapatıldı! Aşağı havza komşularında kıtlık başlayacak.'
      : 'Baraj kapakları yeniden açıldı.',
  };
}

export function retreatFromBattle(
  state: GameState,
  countryId: string,
  battleId: string
): { ok: boolean; msg: string } {
  const battle = state.battles?.[battleId];
  if (!battle) return { ok: false, msg: 'Aktif muharebe bulunamadı.' };
  const units = Object.values(state.armies).filter(
    (a) => a.provinceId === battle.provinceId && a.ownerId === countryId
  );
  if (units.length === 0) return { ok: false, msg: 'Bu muharebede size ait birlik yok.' };

  let moved = 0;
  for (const u of units) {
    const retId = findSafeRetreatProvince(state, u, battle.provinceId);
    if (retId !== null) {
      u.inBattleId = null;
      u.provinceId = retId;
      u.targetProvinceId = null;
      u.destinationProvinceId = null;
      u.routeQueue = [];
      u.orderType = 'retreat';
      u.moveProgress = 0;
      moved++;
    }
  }
  if (moved === 0) return { ok: false, msg: 'Güvenli geri çekilme bölgesi bulunamadı!' };

  battle.attackerArmyIds = battle.attackerArmyIds.filter((id) => state.armies[id]?.provinceId === battle.provinceId);
  battle.defenderArmyIds = battle.defenderArmyIds.filter((id) => state.armies[id]?.provinceId === battle.provinceId);
  if (battle.attackerArmyIds.length === 0 || battle.defenderArmyIds.length === 0) {
    for (const remId of [...battle.attackerArmyIds, ...battle.defenderArmyIds]) {
      if (state.armies[remId]) state.armies[remId].inBattleId = null;
    }
    delete state.battles![battleId];
  }
  return { ok: true, msg: `${moved} birlik güvenli bölgeye geri çekildi.` };
}
