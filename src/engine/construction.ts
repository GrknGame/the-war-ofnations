import {
  BUILDINGS,
  BuildingDef,
  MAX_BUILDING_LEVEL,
  canConstructBuildingInProvince,
  getBuildingUpgradeCost,
} from '../data/factionsAndLore';
import { getProvinceDamName } from '../data/worldWaterAndDams';
import { BuildingType, ConstructionProject, GameState, NewsItem, Province } from '../types/game';
import { spendMoney, addMoney, formatCurrencyAmount } from './currency';
import { formatGameDate } from './dynasty';

const MUNICIPAL_ONLY_CATEGORIES = new Set<string>([
  'social',
  'food',
  'mining_energy',
  'infrastructure',
  'science',
]);

export function getScenarioYearFromState(state: GameState): number {
  const baseYear =
    state.scenarioId === '1914'
      ? 1914
      : state.scenarioId === '1920'
      ? 1920
      : state.scenarioId === '1939'
      ? 1939
      : 2026;
  return baseYear + Math.floor(state.day / 365);
}

export function getProvinceActiveConstructionLimit(prov: Province): number {
  const hubBonus = (prov.buildings?.logistics_hub || 0) > 0 ? 1 : 0;
  return 2 + hubBonus;
}

export function getCountryConstructionQueueLimit(state: GameState, countryId: string): number {
  const ownedCount = Object.values(state.provinces).filter((p) => p.owner === countryId).length;
  return Math.max(4, Math.min(20, Math.round(ownedCount * 0.45) + 3));
}

export function getProvinceConstructionDurationDays(
  bDef: BuildingDef,
  targetLevel: number,
  prov: Province
): number {
  const levelMult = targetLevel <= 1 ? 1.0 : targetLevel === 2 ? 1.5 : 2.2;
  let speedFactor = 1.0;

  // Infrastructure & industry bonuses (up to -20%)
  if ((prov.buildings?.highway || 0) > 0) speedFactor -= 0.05;
  if ((prov.buildings?.railway || 0) > 0) speedFactor -= 0.06;
  if ((prov.buildings?.logistics_hub || 0) > 0) speedFactor -= 0.08;
  if ((prov.buildings?.cement_plant || 0) > 0) speedFactor -= 0.05;
  if ((prov.buildings?.timber_mill || 0) > 0) speedFactor -= 0.04;

  // Friction penalties (up to +50%)
  if (prov.terrain === 'mountain' || prov.terrain === 'desert') speedFactor += 0.14;
  if ((prov.loyalty ?? 70) < 40) speedFactor += 0.12;
  if ((prov.unrest || 0) > 35) speedFactor += 0.16;
  if (prov.floodUntilDay && prov.floodUntilDay > 0) speedFactor += 0.08;

  speedFactor = Math.max(0.78, Math.min(1.5, speedFactor));
  return Math.max(10, Math.round(bDef.baseDays * levelMult * speedFactor));
}

export function getProvinceQueueCount(state: GameState, provinceId: number): number {
  return (state.constructionQueue || []).filter((p) => p.provinceId === provinceId).length;
}

export function isProvinceUnderSiegeOrBattle(state: GameState, prov: Province): boolean {
  if (prov.occupiedBy && prov.occupiedBy !== prov.owner) return true;
  if ((prov.occupationProgress || 0) > 5) return true;
  const inBattle = Object.values(state.battles || {}).some((b) => b.provinceId === prov.id);
  if (inBattle) return true;
  return false;
}

export function startConstruction(
  state: GameState,
  countryId: string,
  provinceId: number,
  buildingType: BuildingType
): { ok: boolean; msg: string; project?: ConstructionProject } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  const bDef = BUILDINGS.find((b) => b.id === buildingType);
  if (!c || !p || !bDef || p.owner !== countryId) {
    return { ok: false, msg: 'Geçersiz şehir veya bina.' };
  }
  if (c.isOppositionMode || c.isExileMode) {
    return { ok: false, msg: 'Muhalefette veya sürgünde inşaat başlatılamaz.' };
  }
  if (p.occupiedBy) {
    return { ok: false, msg: 'İşgal altındaki şehirde inşaat başlatılamaz.' };
  }
  if (MUNICIPAL_ONLY_CATEGORIES.has(bDef.category)) {
    return {
      ok: false,
      msg: `${bDef.nameTR} artık doğrudan belediye yetkisindedir. Belediyeler sekmesinden bütçe ayırarak otomatik inşaatı hızlandırabilirsiniz.`,
    };
  }

  const scenarioYear = getScenarioYearFromState(state);
  const compat = canConstructBuildingInProvince(p, buildingType, c.government, scenarioYear);
  if (!compat.ok) {
    return { ok: false, msg: compat.reason || 'Bu ilde bu yapı kurulamaz.' };
  }

  if (!state.constructionQueue) state.constructionQueue = [];

  // Calculate pending target level including already queued upgrades of same type in same province
  const pendingSameType = state.constructionQueue.filter(
    (q) => q.provinceId === provinceId && q.buildingType === buildingType
  );
  const curLvl = p.buildings[buildingType] || 0;
  const maxLvl = bDef.maxLevel ?? MAX_BUILDING_LEVEL;
  const targetLevel = curLvl + pendingSameType.length + 1;
  if (targetLevel > maxLvl) {
    return { ok: false, msg: `${bDef.nameTR} için maksimum seviye (${maxLvl}) zaten sırada.` };
  }

  const countryQueue = state.constructionQueue.filter((q) => q.countryId === countryId);
  const countryCap = getCountryConstructionQueueLimit(state, countryId);
  if (countryQueue.length >= countryCap) {
    return { ok: false, msg: `Ulusal inşaat kuyruğu dolu (${countryQueue.length}/${countryCap}).` };
  }

  const provActiveCount = state.constructionQueue.filter(
    (q) => q.provinceId === provinceId && !q.isPaused
  ).length;
  const provLimit = getProvinceActiveConstructionLimit(p);

  const cost = getBuildingUpgradeCost(bDef, targetLevel - 1, c.economy.inflation);
  const spent = spendMoney(state, countryId, cost);
  if (!spent.ok) {
    return {
      ok: false,
      msg: `Yetersiz bütçe (Gerekli: ${formatCurrencyAmount(cost, c)}).`,
    };
  }

  const totalDays = getProvinceConstructionDurationDays(bDef, targetLevel, p);
  const isQueuePaused = provActiveCount >= provLimit;
  const project: ConstructionProject = {
    id: `CON_${state.day}_${provinceId}_${buildingType}_${Math.floor(Math.random() * 9999)}`,
    countryId,
    provinceId,
    buildingType,
    targetLevel,
    sizeClass: bDef.sizeClass,
    totalDays,
    daysRemaining: totalDays,
    costPaidBase: cost,
    isPaused: isQueuePaused,
    pauseReason: isQueuePaused ? 'queue' : undefined,
    startedDay: state.day,
  };

  state.constructionQueue.push(project);

  return {
    ok: true,
    project,
    msg: isQueuePaused
      ? `${p.name}: ${bDef.nameTR} (Sv.${targetLevel}) kuyruğa alındı (${totalDays} gün, slot açılınca başlar).`
      : `${p.name}: ${bDef.nameTR} (Sv.${targetLevel}) inşaatı başlatıldı (${totalDays} gün).`,
  };
}

export function cancelConstruction(
  state: GameState,
  countryId: string,
  projectId: string
): { ok: boolean; msg: string } {
  const queue = state.constructionQueue || [];
  const idx = queue.findIndex((q) => q.id === projectId && q.countryId === countryId);
  if (idx === -1) return { ok: false, msg: 'İnşaat projesi bulunamadı.' };
  const proj = queue[idx];
  const refund = Math.round(proj.costPaidBase * 0.5);
  queue.splice(idx, 1);
  addMoney(state, countryId, refund);
  const c = state.countries[countryId];
  const bDef = BUILDINGS.find((b) => b.id === proj.buildingType);
  return {
    ok: true,
    msg: `${bDef?.nameTR || proj.buildingType} iptal edildi (+${formatCurrencyAmount(refund, c)} %50 iade).`,
  };
}

export function rushConstruction(
  state: GameState,
  countryId: string,
  projectId: string
): { ok: boolean; msg: string } {
  const proj = (state.constructionQueue || []).find((q) => q.id === projectId && q.countryId === countryId);
  if (!proj) return { ok: false, msg: 'İnşaat projesi bulunamadı.' };
  if (proj.rushed) return { ok: false, msg: 'Bu yapı zaten bir kez hızlandırıldı.' };
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };

  const rushCost = Math.max(150, Math.round(proj.costPaidBase * 0.25));
  const spent = spendMoney(state, countryId, rushCost);
  if (!spent.ok) {
    return { ok: false, msg: `Hızlandırma için ${formatCurrencyAmount(rushCost, c)} gerekiyor.` };
  }

  proj.rushed = true;
  proj.daysRemaining = Math.max(1, Math.round(proj.daysRemaining * 0.75));
  const bDef = BUILDINGS.find((b) => b.id === proj.buildingType);
  return {
    ok: true,
    msg: `${bDef?.nameTR || proj.buildingType} hızlandırıldı! Kalan süre: ${proj.daysRemaining} gün (-${formatCurrencyAmount(rushCost, c)}).`,
  };
}

export function applyCompletedBuildingToProvince(
  state: GameState,
  prov: Province,
  buildingType: BuildingType,
  targetLevel?: number
): void {
  const c = state.countries[prov.owner];
  const bDef = BUILDINGS.find((b) => b.id === buildingType);
  if (!bDef) return;

  const cur = prov.buildings[buildingType] || 0;
  const maxLvl = bDef.maxLevel ?? MAX_BUILDING_LEVEL;
  const nextLvl = Math.min(maxLvl, targetLevel ? Math.max(cur + 1, targetLevel) : cur + 1);
  prov.buildings[buildingType] = nextLvl;

  if (buildingType === 'fortress' || buildingType === 'border_watch' || buildingType === 'outpost_tower') {
    prov.fortLevel = Math.min(6, (prov.fortLevel || 0) + 1);
  }
  if (buildingType === 'dam') {
    if (c && !prov.riverRole) prov.riverRole = `${c.id}_upstream`;
    if (!prov.damName) prov.damName = getProvinceDamName(prov);
  }
  if (bDef.loyaltyBonus) {
    prov.loyalty = Math.min(100, (prov.loyalty || 65) + bDef.loyaltyBonus);
  }
  if (bDef.unrestSuppression && prov.unrest) {
    prov.unrest = Math.max(0, prov.unrest - bDef.unrestSuppression * 2);
  }
  if (c && buildingType === 'cyber_command') {
    c.cyberDefense = Math.min(100, (c.cyberDefense || 35) + 12);
  }
  if (c && bDef.researchPerMonth) {
    c.researchPoints = (c.researchPoints || 0) + Math.round(bDef.researchPerMonth * 0.5);
  }
}

export function handleBombingOnProvinceConstructions(state: GameState, provinceId: number): number {
  let slowed = 0;
  for (const proj of state.constructionQueue || []) {
    if (proj.provinceId === provinceId && !proj.isPaused) {
      proj.daysRemaining = Math.min(proj.totalDays + 30, proj.daysRemaining + 10);
      slowed++;
    }
  }
  return slowed;
}

export function processConstructionDaily(state: GameState): NewsItem[] {
  const queue = state.constructionQueue;
  if (!queue || queue.length === 0) return [];

  const news: NewsItem[] = [];
  const dateStr = formatGameDate(state);
  const activeCountByProv = new Map<number, number>();

  // First pass: check occupation cancellations & pause status
  const surviving: ConstructionProject[] = [];
  for (const proj of queue) {
    const prov = state.provinces[proj.provinceId];
    const owner = state.countries[proj.countryId];
    if (!prov || !owner || prov.owner !== proj.countryId || (prov.occupiedBy && prov.occupiedBy !== proj.countryId)) {
      // Cancelled on occupation / ownership loss without refund
      continue;
    }

    if (isProvinceUnderSiegeOrBattle(state, prov)) {
      proj.isPaused = true;
      proj.pauseReason = 'siege';
      surviving.push(proj);
      continue;
    }

    const limit = getProvinceActiveConstructionLimit(prov);
    const activeInProv = activeCountByProv.get(prov.id) || 0;
    if (activeInProv < limit) {
      proj.isPaused = false;
      proj.pauseReason = undefined;
      activeCountByProv.set(prov.id, activeInProv + 1);
    } else {
      proj.isPaused = true;
      proj.pauseReason = 'queue';
    }
    surviving.push(proj);
  }

  // Second pass: advance active constructions by 1 day and complete finished items
  const remaining: ConstructionProject[] = [];
  for (const proj of surviving) {
    if (!proj.isPaused) {
      proj.daysRemaining = Math.max(0, proj.daysRemaining - 1);
    }
    if (proj.daysRemaining <= 0) {
      const prov = state.provinces[proj.provinceId];
      const c = state.countries[proj.countryId];
      const bDef = BUILDINGS.find((b) => b.id === proj.buildingType);
      if (prov && bDef) {
        applyCompletedBuildingToProvince(state, prov, proj.buildingType, proj.targetLevel);
        if (c?.isPlayer) {
          news.push({
            id: `n_build_${state.day}_${prov.id}_${proj.buildingType}`,
            day: state.day,
            dateStr,
            category: 'economy',
            title: `İnşaat Tamamlandı: ${bDef.nameTR}`,
            body: `${prov.name} ilinde ${bDef.nameTR} (Sv.${prov.buildings[proj.buildingType]}) hizmete girdi.`,
            countryId: c.id,
            actionTab: 'construction',
          });
        }
      }
    } else {
      remaining.push(proj);
    }
  }

  state.constructionQueue = remaining;
  return news;
}
