import {
  ArmsContract,
  ArmyUnit,
  GameState,
  NewsItem,
  WarPlan,
  WeaponCategory,
  WeaponDesign,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';

function makeNews(state: GameState, countryId: string, category: NewsItem['category'], title: string, body: string, isHeadline = false): NewsItem {
  const c = state.countries[countryId];
  const prof = getCountryNewspaperProfile(c);
  return {
    id: `n_waradv_${state.day}_${Math.floor(Math.random() * 99999)}`,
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

// ── 1. OPTIONAL WAR PLANNING BOARD ──────────────────────────────────────────

export function createWarPlan(
  state: GameState,
  countryId: string,
  payload: {
    name: string;
    targetCountryId: string;
    primaryAxisProvIds: number[];
    secondaryAxisProvIds: number[];
    defenseLineProvIds: number[];
    targetCityIds: number[];
    reserveArmyIds: string[];
    plannedStartDay: number;
    assignedGeneralId: string | null;
  }
): { ok: boolean; msg: string; plan?: WarPlan } {
  const country = state.countries[countryId];
  if (!country) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (!country.warPlans) country.warPlans = [];

  const plan: WarPlan = {
    id: `PLAN_${countryId}_${Date.now()}`,
    name: payload.name.trim() || `${state.countries[payload.targetCountryId]?.nameTR || 'Cephe'} Harekât Planı`,
    targetCountryId: payload.targetCountryId,
    primaryAxisProvIds: payload.primaryAxisProvIds,
    secondaryAxisProvIds: payload.secondaryAxisProvIds,
    defenseLineProvIds: payload.defenseLineProvIds,
    targetCityIds: payload.targetCityIds,
    reserveArmyIds: payload.reserveArmyIds,
    plannedStartDay: payload.plannedStartDay,
    assignedGeneralId: payload.assignedGeneralId,
    isActive: true,
    createdDay: state.day,
  };
  country.warPlans.unshift(plan);
  return { ok: true, msg: `${plan.name} kurmay masasına eklendi.`, plan };
}

export function toggleWarPlanActive(state: GameState, countryId: string, planId: string): { ok: boolean; msg: string } {
  const country = state.countries[countryId];
  const plan = country?.warPlans?.find((p) => p.id === planId);
  if (!plan) return { ok: false, msg: 'Plan bulunamadı.' };
  plan.isActive = !plan.isActive;
  return { ok: true, msg: plan.isActive ? `${plan.name} aktifleştirildi.` : `${plan.name} beklemeye alındı.` };
}

export function deleteWarPlan(state: GameState, countryId: string, planId: string): void {
  const country = state.countries[countryId];
  if (!country?.warPlans) return;
  country.warPlans = country.warPlans.filter((p) => p.id !== planId);
}

/**
 * Optional combat multiplier from active war plans. Never forces players to plan!
 */
export function getWarPlanCombatModifier(
  state: GameState,
  countryId: string,
  provinceId: number,
  isAttacking: boolean
): number {
  const country = state.countries[countryId];
  if (!country?.warPlans || country.warPlans.length === 0) return 1.0;

  let mult = 1.0;
  for (const plan of country.warPlans) {
    if (!plan.isActive) continue;
    if (state.day < plan.plannedStartDay) continue;
    const generalBonus = plan.assignedGeneralId && state.characters[plan.assignedGeneralId]?.isAlive
      ? ((state.characters[plan.assignedGeneralId].stats.military || 25) * 0.002)
      : 0;

    if (isAttacking) {
      if (plan.primaryAxisProvIds.includes(provinceId) || plan.targetCityIds.includes(provinceId)) {
        mult = Math.max(mult, 1.16 + generalBonus);
      } else if (plan.secondaryAxisProvIds.includes(provinceId)) {
        mult = Math.max(mult, 1.09 + generalBonus);
      }
    } else if (plan.defenseLineProvIds.includes(provinceId)) {
      mult = Math.max(mult, 1.15 + generalBonus);
    }
  }
  return Math.min(1.32, mult);
}

// ── 2. MILITARY EXPERIENCE & VETERANS ───────────────────────────────────────

export function deriveVeteranTier(exp: number): ArmyUnit['veteranTier'] {
  if (exp >= 80) return 'Efsane';
  if (exp >= 50) return 'Gazi';
  if (exp >= 22) return 'Kıdemli';
  return 'Acemi';
}

export function getArmyVeteranMultiplier(army: ArmyUnit): number {
  const exp = army.experience ?? 0;
  return 1 + Math.min(0.35, exp * 0.0035);
}

export function awardBattleExperience(
  state: GameState,
  army: ArmyUnit,
  won: boolean,
  casualtyRatio: number
): void {
  const prev = army.experience ?? 0;
  const gain = won ? 14 : 6;
  army.experience = Math.min(100, Math.round(prev + gain));
  army.veteranTier = deriveVeteranTier(army.experience);

  if (casualtyRatio > 0.28) {
    army.morale = Math.max(10, Math.round(army.morale - casualtyRatio * 18));
  }

  const country = state.countries[army.ownerId];
  if (country) {
    if (country.veteranHappiness === undefined) country.veteranHappiness = 68;
    if (country.veteransInfluence === undefined) country.veteransInfluence = 20;
    country.veteransInfluence = Math.min(90, country.veteransInfluence + (won ? 2.5 : 1.5));
    if (casualtyRatio > 0.35 && !country.veteranPensionActive) {
      country.veteranHappiness = Math.max(15, country.veteranHappiness - 6);
    } else if (won) {
      country.veteranHappiness = Math.min(100, country.veteranHappiness + 1.5);
    }
  }
}

export function toggleVeteranPension(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  c.veteranPensionActive = !c.veteranPensionActive;
  if (c.veteranPensionActive) {
    c.veteranHappiness = Math.min(100, (c.veteranHappiness ?? 60) + 18);
    if (c.socialClasses?.soldiers) c.socialClasses.soldiers.happiness = Math.min(100, c.socialClasses.soldiers.happiness + 10);
    return { ok: true, msg: 'Gazi ve şehit yakını maaşı bağlandı. Ordu & gazilerin sadakati arttı.' };
  }
  c.veteranHappiness = Math.max(10, (c.veteranHappiness ?? 60) - 16);
  if (c.socialClasses?.soldiers) c.socialClasses.soldiers.happiness = Math.max(0, c.socialClasses.soldiers.happiness - 10);
  return { ok: true, msg: 'Gazi ödenekleri kesildi. Askeri çevrelerde huzursuzluk doğabilir.' };
}

// ── 3. FOG OF WAR INTEL ─────────────────────────────────────────────────────

export type IntelVisibility = 'exact' | 'estimate' | 'hidden';

export function getArmyIntelVisibility(state: GameState, viewerCountryId: string, army: ArmyUnit): IntelVisibility {
  if (!viewerCountryId || army.ownerId === viewerCountryId) return 'exact';

  const viewer = state.countries[viewerCountryId];
  if (!viewer) return 'hidden';

  const rel = viewer.relations[army.ownerId];
  if (rel && rel.allianceUntilDay > state.day) return 'exact';

  // Infiltrated mole or sponsored faction in target country
  if (viewer.foreignMoles?.includes(army.ownerId)) return 'exact';
  const target = state.countries[army.ownerId];
  if (target?.factions?.some((f) => f.sponsorCountryId === viewerCountryId && !f.isPurged)) {
    return 'exact';
  }

  // Completed cyber/recon tech or high intel spending
  const hasReconTech = viewer.completedTechs.includes('res_int_1') || viewer.completedTechs.includes('res_int_2');
  if (hasReconTech && viewer.economy.spending.intel >= 55) return 'exact';

  // Friendly UAV / Air / Carrier / Border adjacent army near target province
  const prov = state.provinces[army.provinceId];
  if (prov) {
    for (const u of Object.values(state.armies)) {
      if (u.ownerId !== viewerCountryId || u.manpower <= 0) continue;
      if (u.provinceId === army.provinceId) return 'exact';
      if (u.unitType === 'uav' || u.unitType === 'air' || u.unitType === 'carrier') {
        const uProv = state.provinces[u.provinceId];
        if (uProv && Math.hypot(uProv.cx - prov.cx, uProv.cy - prov.cy) < 90) {
          return 'exact';
        }
      }
      if (prov.neighbors.includes(u.provinceId)) {
        return 'estimate';
      }
    }
  }

  if (viewer.economy.spending.intel >= 45 || hasReconTech) return 'estimate';
  return 'hidden';
}

export function formatMaskedManpower(manpower: number, visibility: IntelVisibility): string {
  if (visibility === 'exact') {
    return manpower >= 1000 ? `${Math.round(manpower / 1000)}K` : String(manpower);
  }
  if (visibility === 'estimate') {
    const lowK = Math.max(1, Math.floor((manpower * 0.72) / 1000));
    const highK = Math.max(lowK + 3, Math.ceil((manpower * 1.32) / 1000));
    return `~${lowK}-${highK}K`;
  }
  return '?';
}

// ── 4. DEFENSE INDUSTRY & ARMS EXPORTS ──────────────────────────────────────

export function designCustomWeapon(
  state: GameState,
  countryId: string,
  category: WeaponCategory,
  name: string,
  qualityFocus: 'budget' | 'balanced' | 'elite'
): { ok: boolean; msg: string; design?: WeaponDesign } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cost = qualityFocus === 'elite' ? 7500 : qualityFocus === 'balanced' ? 4800 : 2800;
  if (c.economy.treasury < cost) return { ok: false, msg: `Ar-Ge tasarımı için ${cost} hazine gerekiyor.` };
  c.economy.treasury -= cost;

  const techBoost = c.completedTechs.length * 4;
  const baseQ = qualityFocus === 'elite' ? 78 : qualityFocus === 'balanced' ? 60 : 44;
  const quality = Math.min(99, baseQ + techBoost + Math.floor(Math.random() * 8));
  const powerBonusPct = Math.round(quality * 0.18);
  const costMultiplier = qualityFocus === 'elite' ? 1.25 : qualityFocus === 'balanced' ? 1.05 : 0.85;

  if (!c.weaponDesigns) c.weaponDesigns = [];
  const design: WeaponDesign = {
    id: `WPN_${countryId}_${Date.now()}`,
    countryId,
    category,
    name: name.trim() || `${c.iso2}-${category.toUpperCase()} Mk.${c.weaponDesigns.length + 1}`,
    quality,
    costMultiplier,
    powerBonusPct,
    createdDay: state.day,
  };
  c.weaponDesigns.unshift(design);

  state.news.unshift(
    makeNews(
      state,
      countryId,
      'war',
      `Yeni Yerli Silah Projesi: ${design.name}`,
      `${c.nameTR} savunma sanayisi ${design.name} modelini tanıttı (Kalite: ${quality}/100, +%${powerBonusPct} muharebe bonusu).`,
      quality >= 80
    )
  );
  return { ok: true, msg: `${design.name} envantere girdi (+%${powerBonusPct} etkinlik).`, design };
}

export function getCountryWeaponDesignBonus(country: GameState['countries'][string], unitType: ArmyUnit['unitType']): number {
  const designs = country?.weaponDesigns;
  if (!designs || designs.length === 0) return 1.0;
  let cat: WeaponCategory = 'rifle';
  if (unitType === 'armor' || unitType === 'artillery') cat = 'tank';
  else if (unitType === 'air' || unitType === 'bomber' || unitType === 'uav') cat = 'fighter';
  else if (unitType === 'navy' || unitType === 'carrier') cat = 'warship';

  const best = designs.filter((d) => d.category === cat).sort((a, b) => b.powerBonusPct - a.powerBonusPct)[0];
  if (!best) return 1.0;
  return 1 + Math.min(0.25, best.powerBonusPct / 100);
}

export function createArmsExportContract(
  state: GameState,
  sellerId: string,
  buyerId: string,
  weaponId: string,
  isLicensed = false
): { ok: boolean; msg: string } {
  const seller = state.countries[sellerId];
  const buyer = state.countries[buyerId];
  const weapon = seller?.weaponDesigns?.find((w) => w.id === weaponId);
  if (!seller || !buyer || !weapon) return { ok: false, msg: 'Silah tasarımı veya alıcı ülke bulunamadı.' };

  if (seller.armsEmbargoes?.includes(buyerId) || buyer.relations[sellerId]?.atWar || buyer.relations[sellerId]?.embargo) {
    return { ok: false, msg: `${buyer.nameTR} ile aktif ambargo veya savaş nedeniyle silah satışı yapılamaz.` };
  }

  const relScore = buyer.relations[sellerId]?.score ?? 0;
  if (relScore < -25 && !buyer.isPlayer) {
    return { ok: false, msg: `${buyer.nameTR} ilişkiler soğuk olduğu için savunma anlaşmasını reddetti.` };
  }

  const monthlyRevenue = Math.round(weapon.quality * (isLicensed ? 28 : 42));
  if (!state.armsContracts) state.armsContracts = [];
  const contract: ArmsContract = {
    id: `ARMS_${sellerId}_${buyerId}_${Date.now()}`,
    sellerId,
    buyerId,
    weaponId: weapon.id,
    weaponName: weapon.name,
    category: weapon.category,
    monthlyRevenue,
    isLicensed,
    expiresDay: state.day + 365 * 2,
  };
  state.armsContracts.push(contract);

  if (isLicensed) {
    if (!buyer.weaponDesigns) buyer.weaponDesigns = [];
    buyer.weaponDesigns.push({ ...weapon, id: `${weapon.id}_LIC_${buyerId}`, countryId: buyerId });
  }

  state.news.unshift(
    makeNews(
      state,
      sellerId,
      'economy',
      `${seller.nameTR} → ${buyer.nameTR} Savunma İhracatı`,
      `${weapon.name} sistemi için ${isLicensed ? 'lisanslı üretim' : 'doğrudan ihracat'} sözleşmesi imzalandı (+${monthlyRevenue}/ay).`
    )
  );
  return { ok: true, msg: `${buyer.nameTR} ile ${weapon.name} ihracat sözleşmesi imzalandı (+${monthlyRevenue}/ay).` };
}

export function toggleArmsEmbargo(state: GameState, actorId: string, targetId: string): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  if (!actor) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (!actor.armsEmbargoes) actor.armsEmbargoes = [];
  if (actor.armsEmbargoes.includes(targetId)) {
    actor.armsEmbargoes = actor.armsEmbargoes.filter((id) => id !== targetId);
    return { ok: true, msg: `${state.countries[targetId]?.nameTR || targetId} üzerindeki silah ambargosu kaldırıldı.` };
  }
  actor.armsEmbargoes.push(targetId);
  if (state.armsContracts) {
    state.armsContracts = state.armsContracts.filter((c) => !(c.sellerId === actorId && c.buyerId === targetId));
  }
  return { ok: true, msg: `${state.countries[targetId]?.nameTR || targetId} için silah satış ambargosu konuldu.` };
}
