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
import { RESEARCH_TREE } from '../data/factionsAndLore';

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

export function getUnlockedWeaponSystemsForCountry(country: GameState['countries'][string]): WeaponDesign[] {
  const fromTech: WeaponDesign[] = [];
  for (const techId of country?.completedTechs || []) {
    const node = RESEARCH_TREE.find((t) => t.id === techId);
    if (node?.weaponTier) {
      fromTech.push({
        id: `TECH_WPN_${node.id}`,
        countryId: country.id,
        category: node.weaponTier.category,
        name: node.weaponTier.modelNameTR,
        quality: Math.min(98, 55 + node.weaponTier.bonusPct * 1.5),
        costMultiplier: 1.0,
        powerBonusPct: node.weaponTier.bonusPct,
        createdDay: 0,
      });
    }
  }
  return [...fromTech, ...(country?.weaponDesigns || [])];
}

export function getCountryWeaponDesignBonus(country: GameState['countries'][string], unitType: ArmyUnit['unitType']): number {
  const designs = getUnlockedWeaponSystemsForCountry(country);
  if (!designs || designs.length === 0) return 1.0;
  let cat: WeaponCategory = 'rifle';
  if (unitType === 'armor' || unitType === 'artillery' || unitType === 'mechanized') cat = 'tank';
  else if (unitType === 'air' || unitType === 'bomber' || unitType === 'uav' || unitType === 'helicopter') cat = 'fighter';
  else if (unitType === 'navy' || unitType === 'carrier' || unitType === 'submarine') cat = 'warship';

  const best = designs.filter((d) => d.category === cat).sort((a, b) => b.powerBonusPct - a.powerBonusPct)[0];
  if (!best) return 1.0;
  return 1 + Math.min(0.32, best.powerBonusPct / 100);
}

export function initializeWeaponInventories(state: GameState): void {
  for (const c of Object.values(state.countries)) {
    if (!c.weaponInventory) c.weaponInventory = {};
    const unlocked = getUnlockedWeaponSystemsForCountry(c);
    for (const w of unlocked) {
      if (c.weaponInventory[w.id] === undefined) {
        const base =
          w.category === 'rifle'
            ? c.globalRank <= 15 ? 45 : 22
            : w.category === 'tank' || w.category === 'missile'
            ? c.globalRank <= 15 ? 24 : 12
            : c.globalRank <= 15 ? 14 : 6;
        c.weaponInventory[w.id] = base;
      }
    }
  }
}

export function produceWeaponStock(
  state: GameState,
  countryId: string,
  weaponId: string,
  batchUnits = 10
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const weapon = c ? getUnlockedWeaponSystemsForCountry(c).find((w) => w.id === weaponId) : undefined;
  if (!c || !weapon) return { ok: false, msg: 'Silah modeli bulunamadı.' };
  const unitUsd = weapon.category === 'warship' || weapon.category === 'fighter' ? 140 : weapon.category === 'tank' ? 85 : 32;
  const cost = Math.round(batchUnits * unitUsd * Math.max(0.4, c.usdRate * 0.25));
  if (c.economy.treasury < cost) {
    return { ok: false, msg: `Üretim için ${cost.toLocaleString('tr-TR')} ${c.currencyCode} gerekiyor.` };
  }
  c.economy.treasury -= cost;
  if (!c.weaponInventory) c.weaponInventory = {};
  c.weaponInventory[weapon.id] = (c.weaponInventory[weapon.id] || 0) + batchUnits;
  return { ok: true, msg: `${weapon.name} için +${batchUnits} adet stok üretildi (Mevcut: ${c.weaponInventory[weapon.id]}).` };
}

export function replenishWeaponInventoriesMonthly(state: GameState): void {
  initializeWeaponInventories(state);
  for (const c of Object.values(state.countries)) {
    if (c.isExileMode) continue;
    const unlocked = getUnlockedWeaponSystemsForCountry(c);
    if (unlocked.length === 0 || !c.weaponInventory) continue;
    const milWeight = Math.max(1, Math.round((c.economy.spending.military || 40) / 25));
    for (const w of unlocked) {
      const cap = w.category === 'rifle' ? 120 : 50;
      const cur = c.weaponInventory[w.id] || 0;
      if (cur < cap) {
        c.weaponInventory[w.id] = Math.min(cap, cur + milWeight);
      }
    }
  }
}

function getWeaponUnitPriceUsd(category: WeaponCategory, quality: number): number {
  const base =
    category === 'warship'
      ? 920
      : category === 'fighter'
      ? 680
      : category === 'tank' || category === 'missile'
      ? 360
      : 95;
  return Math.round(base * (0.75 + quality / 140));
}

function buildArmsOfferForBuyer(
  state: GameState,
  sellerId: string,
  buyerId: string,
  reasonTR: string
) {
  const seller = state.countries[sellerId];
  const buyer = state.countries[buyerId];
  if (!seller || !buyer) return null;
  if (!seller.weaponInventory) initializeWeaponInventories(state);

  const unlocked = getUnlockedWeaponSystemsForCountry(seller).filter(
    (w) => (seller.weaponInventory?.[w.id] || 0) >= 3
  );
  if (unlocked.length === 0) return null;

  const weapon = unlocked[Math.floor(Math.random() * unlocked.length)];
  const availStock = seller.weaponInventory?.[weapon.id] || 0;
  const maxQty = Math.min(availStock, weapon.category === 'rifle' ? 28 : 12);
  const qty = Math.max(2, Math.min(maxQty, Math.floor(3 + Math.random() * maxQty)));
  const unitPriceUsd = getWeaponUnitPriceUsd(weapon.category, weapon.quality);
  const wantsLicense = weapon.category !== 'warship' && Math.random() < 0.25;
  const totalPriceUsd = Math.round(qty * unitPriceUsd * (wantsLicense ? 1.45 : 1.0));
  const buyerCurrencyAmount = Math.round(totalPriceUsd * Math.max(0.25, buyer.usdRate) * 0.25);
  const sellerCurrencyAmount = Math.round(totalPriceUsd * Math.max(0.25, seller.usdRate) * 0.25);

  return {
    id: `AOFF_${buyerId}_${sellerId}_${state.day}_${Math.floor(Math.random() * 9999)}`,
    buyerCountryId: buyerId,
    sellerCountryId: sellerId,
    weaponId: weapon.id,
    weaponName: weapon.name,
    category: weapon.category,
    quantity: qty,
    unitPriceUsd,
    totalPriceUsd,
    buyerCurrencyCode: buyer.currencyCode,
    buyerCurrencyAmount,
    sellerCurrencyCode: seller.currencyCode,
    sellerCurrencyAmount,
    deliveryMonths: wantsLicense ? 12 : 6,
    wantsLicensedProduction: wantsLicense,
    createdDay: state.day,
    expiresDay: state.day + 60,
    reasonTR,
    status: 'pending' as const,
  };
}

export function generateAiArmsOffers(state: GameState): void {
  initializeWeaponInventories(state);
  if (!state.incomingArmsOffers) state.incomingArmsOffers = [];

  // Clean expired/embargoed offers
  const seller = state.countries[state.playerCountryId];
  if (!seller) return;

  state.incomingArmsOffers = state.incomingArmsOffers.filter((off) => {
    if (off.status !== 'pending') return false;
    if (off.expiresDay <= state.day) return false;
    if (seller.armsEmbargoes?.includes(off.buyerCountryId)) return false;
    if (seller.relations[off.buyerCountryId]?.atWar || seller.relations[off.buyerCountryId]?.embargo) return false;
    return Boolean(state.countries[off.buyerCountryId]);
  });

  if (state.incomingArmsOffers.length >= 4) return;

  const unlocked = getUnlockedWeaponSystemsForCountry(seller).filter(
    (w) => (seller.weaponInventory?.[w.id] || 0) >= 3
  );
  if (unlocked.length === 0) return;

  // Find eligible AI buyers based on war, tension, relations & treasury
  const candidates = Object.values(state.countries).filter((c) => {
    if (c.isPlayer || c.isExileMode || c.id.startsWith('REB_')) return false;
    if (seller.armsEmbargoes?.includes(c.id)) return false;
    const rel = c.relations[seller.id];
    if (rel?.atWar || rel?.embargo) return false;
    if ((rel?.score ?? 0) < -25) return false;
    if (c.economy.treasury < 3000) return false;
    if (state.incomingArmsOffers?.some((o) => o.buyerCountryId === c.id && o.status === 'pending')) return false;
    return true;
  });

  const prioritized = candidates
    .map((c) => {
      const atWar = Object.values(c.relations || {}).some((r) => r.atWar);
      const tenseNeighbor = Object.values(c.relations || {}).some((r) => r.score <= -30);
      const rel = c.relations[seller.id]?.score ?? 0;
      const weight = (atWar ? 50 : 0) + (tenseNeighbor ? 20 : 0) + Math.max(0, rel * 0.4) + (c.globalRank <= 60 ? 12 : 0);
      const reasonTR = atWar
        ? 'Aktif savaş cephesinde acil mühimmat ve sistem ihtiyacı'
        : tenseNeighbor
        ? 'Sınır gerilimi nedeniyle caydırıcı silah tedariki'
        : 'Savunma modernizasyonu ve ikili askeri işbirliği';
      return { country: c, weight, reasonTR };
    })
    .sort((a, b) => b.weight - a.weight);

  const pick = prioritized.slice(0, 8)[Math.floor(Math.random() * Math.min(8, prioritized.length))];
  if (!pick) return;

  const offer = buildArmsOfferForBuyer(state, seller.id, pick.country.id, pick.reasonTR);
  if (offer) {
    state.incomingArmsOffers.unshift(offer);
    state.news.unshift(
      makeNews(
        state,
        seller.id,
        'diplomacy',
        `${pick.country.nameTR} Savunma Alım Teklifi İletti`,
        `${pick.country.nameTR}, ${offer.quantity} adet ${offer.weaponName} için talep gönderdi (${offer.sellerCurrencyAmount.toLocaleString('tr-TR')} ${offer.sellerCurrencyCode}).`
      )
    );
  }
}

export function triggerDebugArmsOffer(state: GameState, sellerId: string): { ok: boolean; msg: string } {
  initializeWeaponInventories(state);
  const seller = state.countries[sellerId];
  if (!seller) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (!state.incomingArmsOffers) state.incomingArmsOffers = [];

  // Ensure at least one weapon has stock if testing early
  const unlocked = getUnlockedWeaponSystemsForCountry(seller);
  if (unlocked.length === 0) {
    return { ok: false, msg: 'Önce en az bir silah tasarımı veya silah teknolojisi açılmalı.' };
  }
  const hasStock = unlocked.some((w) => (seller.weaponInventory?.[w.id] || 0) >= 3);
  if (!hasStock) {
    if (!seller.weaponInventory) seller.weaponInventory = {};
    seller.weaponInventory[unlocked[0].id] = 15;
  }

  const eligible = Object.values(state.countries)
    .filter(
      (c) =>
        !c.isPlayer &&
        !c.isExileMode &&
        !seller.armsEmbargoes?.includes(c.id) &&
        !c.relations[sellerId]?.atWar &&
        !c.relations[sellerId]?.embargo &&
        (c.relations[sellerId]?.score ?? 0) >= -20
    )
    .sort((a, b) => (b.relations[sellerId]?.score ?? 0) - (a.relations[sellerId]?.score ?? 0));

  const buyer = eligible[0];
  if (!buyer) return { ok: false, msg: 'Ambargosuz ve uygun ilişkili alıcı ülke bulunamadı.' };

  const offer = buildArmsOfferForBuyer(
    state,
    sellerId,
    buyer.id,
    'Savunma modernizasyonu ve stratejik tedarik talebi'
  );
  if (!offer) return { ok: false, msg: 'Stok veya teklif oluşturma koşulları sağlanamadı.' };

  state.incomingArmsOffers.unshift(offer);
  return {
    ok: true,
    msg: `${buyer.nameTR} ülkesinden ${offer.quantity} adet ${offer.weaponName} talebi geldi.`,
  };
}

export function respondArmsOffer(
  state: GameState,
  sellerId: string,
  offerId: string,
  decision: 'accept' | 'decline' | 'counter',
  counterOpts?: { quantity?: number; totalPriceUsd?: number }
): { ok: boolean; msg: string } {
  if (!state.incomingArmsOffers) state.incomingArmsOffers = [];
  const idx = state.incomingArmsOffers.findIndex((o) => o.id === offerId && o.sellerCountryId === sellerId);
  if (idx === -1) return { ok: false, msg: 'Silah talebi bulunamadı veya süresi doldu.' };

  const offer = state.incomingArmsOffers[idx];
  const seller = state.countries[sellerId];
  const buyer = state.countries[offer.buyerCountryId];
  if (!seller || !buyer) {
    state.incomingArmsOffers.splice(idx, 1);
    return { ok: false, msg: 'Alıcı ülke geçersiz.' };
  }

  if (decision === 'decline') {
    state.incomingArmsOffers.splice(idx, 1);
    if (buyer.relations[sellerId]) {
      buyer.relations[sellerId].score = Math.max(-100, buyer.relations[sellerId].score - 4);
    }
    return { ok: true, msg: `${buyer.nameTR} silah talebi reddedildi (İlişki -4).` };
  }

  if (decision === 'counter') {
    const newQty = Math.max(1, Math.round(counterOpts?.quantity ?? offer.quantity));
    const newUsd = Math.max(100, Math.round(counterOpts?.totalPriceUsd ?? offer.totalPriceUsd));
    const avail = seller.weaponInventory?.[offer.weaponId] || 0;
    if (newQty > avail) {
      return { ok: false, msg: `Stok yetersiz! Envanterde yalnızca ${avail} adet ${offer.weaponName} bulunuyor.` };
    }
    const priceRatio = newUsd / Math.max(1, offer.totalPriceUsd);
    const buyerRel = buyer.relations[sellerId]?.score ?? 0;
    const maxAcceptableRatio = buyerRel >= 40 ? 1.28 : 1.16;
    if (priceRatio > maxAcceptableRatio) {
      state.incomingArmsOffers.splice(idx, 1);
      if (buyer.relations[sellerId]) {
        buyer.relations[sellerId].score = Math.max(-100, buyer.relations[sellerId].score - 5);
      }
      return { ok: false, msg: `${buyer.nameTR}, %${Math.round((priceRatio - 1) * 100)} zamlı karşı teklifinizi yüksek bularak masadan kalktı.` };
    }
    offer.quantity = newQty;
    offer.totalPriceUsd = newUsd;
    offer.unitPriceUsd = Math.round(newUsd / newQty);
    offer.buyerCurrencyAmount = Math.round(newUsd * Math.max(0.25, buyer.usdRate) * 0.25);
    offer.sellerCurrencyAmount = Math.round(newUsd * Math.max(0.25, seller.usdRate) * 0.25);
    offer.isCountered = true;
    // Counter accepted -> fall through to finalize sale immediately!
  }

  // ACCEPT / FINALIZE SALE
  if (seller.armsEmbargoes?.includes(buyer.id) || buyer.relations[sellerId]?.atWar || buyer.relations[sellerId]?.embargo) {
    state.incomingArmsOffers.splice(idx, 1);
    return { ok: false, msg: `${buyer.nameTR} ile aktif ambargo veya savaş nedeniyle satış iptal edildi.` };
  }

  const avail = seller.weaponInventory?.[offer.weaponId] || 0;
  if (avail < offer.quantity) {
    return { ok: false, msg: `Yetersiz stok! ${offer.weaponName} envanteriniz: ${avail}, talep: ${offer.quantity}.` };
  }

  // Deduct stock
  if (!seller.weaponInventory) seller.weaponInventory = {};
  seller.weaponInventory[offer.weaponId] = avail - offer.quantity;

  // Currency conversion into seller treasury & buyer treasury deduction
  const buyerCost = Math.round(offer.totalPriceUsd * Math.max(0.25, buyer.usdRate) * 0.25);
  const sellerGain = Math.round(offer.totalPriceUsd * Math.max(0.25, seller.usdRate) * 0.25);
  buyer.economy.treasury = Math.max(0, buyer.economy.treasury - buyerCost);
  seller.economy.treasury += sellerGain;

  // Improve buyer relations
  buyer.relations[sellerId] = {
    ...(buyer.relations[sellerId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
    score: Math.min(100, (buyer.relations[sellerId]?.score ?? 0) + 12),
  };
  seller.relations[buyer.id] = {
    ...(seller.relations[buyer.id] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
    score: Math.min(100, (seller.relations[buyer.id]?.score ?? 0) + 8),
  };

  // Check diplomatic/reputation fallout if selling to an ally's enemy
  let allyWarning = '';
  for (const ally of Object.values(state.countries)) {
    if (ally.id === sellerId || ally.id === buyer.id) continue;
    const isAlly = (seller.relations[ally.id]?.allianceUntilDay || 0) > state.day;
    if (isAlly && (ally.relations[buyer.id]?.atWar || (ally.relations[buyer.id]?.score ?? 0) <= -55)) {
      if (ally.relations[sellerId]) {
        ally.relations[sellerId].score = Math.max(-100, ally.relations[sellerId].score - 10);
      }
      seller.legitimacy = Math.max(10, seller.legitimacy - 3);
      allyWarning = ` (Müttefik ${ally.nameTR} bu satışa tepki gösterdi: -10 ilişki)`;
    }
  }

  // Record export contract / royalties if licensed production
  if (!state.armsContracts) state.armsContracts = [];
  const monthlyRoyalty = offer.wantsLicensedProduction ? Math.round(offer.totalPriceUsd * 0.04) : 0;
  state.armsContracts.push({
    id: `ARMS_${sellerId}_${buyer.id}_${Date.now()}`,
    sellerId,
    buyerId: buyer.id,
    weaponId: offer.weaponId,
    weaponName: offer.weaponName,
    category: offer.category as WeaponCategory,
    monthlyRevenue: monthlyRoyalty,
    isLicensed: offer.wantsLicensedProduction,
    expiresDay: state.day + offer.deliveryMonths * 30,
  });

  if (offer.wantsLicensedProduction) {
    seller.techLeakRisk = Math.min(100, (seller.techLeakRisk || 0) + 8);
    seller.licensedRoyaltiesMonthly = (seller.licensedRoyaltiesMonthly || 0) + monthlyRoyalty;
    const baseDesign = getUnlockedWeaponSystemsForCountry(seller).find((w) => w.id === offer.weaponId);
    if (baseDesign) {
      if (!buyer.weaponDesigns) buyer.weaponDesigns = [];
      buyer.weaponDesigns.push({ ...baseDesign, id: `${baseDesign.id}_LIC_${buyer.id}`, countryId: buyer.id });
    }
  }

  state.incomingArmsOffers.splice(idx, 1);

  state.news.unshift(
    makeNews(
      state,
      sellerId,
      'economy',
      `Silah İhracatı İmzalandı: ${seller.nameTR} → ${buyer.nameTR}`,
      `${offer.quantity} adet ${offer.weaponName}${offer.wantsLicensedProduction ? ' (Lisanslı Üretim dahil)' : ''} satışı tamamlandı. Gelir: +${sellerGain.toLocaleString('tr-TR')} ${seller.currencyCode}.${allyWarning}`,
      true
    )
  );

  return {
    ok: true,
    msg: `${buyer.nameTR} ile ${offer.quantity}x ${offer.weaponName} satışı tamamlandı (+${sellerGain.toLocaleString('tr-TR')} ${seller.currencyCode})${allyWarning}.`,
  };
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
  if (state.incomingArmsOffers) {
    state.incomingArmsOffers = state.incomingArmsOffers.filter((o) => o.buyerCountryId !== targetId);
  }
  return { ok: true, msg: `${state.countries[targetId]?.nameTR || targetId} için silah satış ambargosu konuldu.` };
}
