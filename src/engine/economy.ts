import {
  BUILDINGS,
  RESEARCH_TREE,
} from '../data/factionsAndLore';
import {
  BuildingType,
  Country,
  GameState,
  Language,
  NewsItem,
  ResourceType,
  TaxBreakdown,
  TradeContract,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryModifiers } from './state';
import { adjustCharacterRelation } from './relations';
import { getLawModifiers } from './governance';
import { WORLD_LAKES, WORLD_RIVERS } from '../data/worldWaterAndDams';
import { getProvinceLogisticsBonus, processIndustrialChainsMonthly } from './industrialEconomy';
import { addCommodityStock, getCommodityStock, initializeInternationalTrade, isBlockedByEmbargo, isMaritimeOilRouteBlocked, validateTradeExportCapacity } from './internationalTrade';
import { advanceResearchMonthly, startAdvancedTechResearch } from './researchAdvanced';
import { computeArmedGroupCountryImpact } from './armedGroups';
import { FUEL_RATE_PRIORITY_CIVILIAN_SCALE, UNIT_COSTS } from './military';
import { addMoney, formatCurrencyAmount, spendMoney, updateExchangeRatesMonthly } from './currency';
import { getScenarioYearFromState, startConstruction } from './construction';
import { issueBond, processCentralBankMonthly, repayBondOrDebt, resolveCountryDeficitWithFinancing } from './centralBank';

export type TradableResource = Exclude<ResourceType, 'industry'>;

export interface AdvisorRecommendation {
  id: string;
  label: string;
  impact: string;
  apply: (state: GameState) => void;
}

export interface AdvisorReport {
  statusColor: 'emerald' | 'amber' | 'rose';
  headline: string;
  recommendations: AdvisorRecommendation[];
}

const BUILDING_BY_ID: Record<string, (typeof BUILDINGS)[number]> = Object.fromEntries(
  BUILDINGS.map((b) => [b.id, b])
);
const LAKE_BY_ID = new Map(WORLD_LAKES.map((l) => [l.id, l]));
const RIVER_BY_ID = new Map(WORLD_RIVERS.map((r) => [r.id, r]));

export const TAX_SECTOR_WEIGHTS: Record<keyof TaxBreakdown, number> = {
  incomeTax: 0.30,
  corporateTax: 0.22,
  vatTax: 0.22,
  customsTax: 0.10,
  wealthTax: 0.08,
  agriTax: 0.08,
};

export const TAX_SECTOR_LIMITS: Record<keyof TaxBreakdown, { min: number; max: number }> = {
  incomeTax: { min: 5, max: 55 },
  corporateTax: { min: 5, max: 50 },
  vatTax: { min: 0, max: 35 },
  customsTax: { min: 0, max: 45 },
  wealthTax: { min: 0, max: 40 },
  agriTax: { min: 0, max: 35 },
};

export function createDefaultTaxBreakdown(baseRate = 22): TaxBreakdown {
  const scale = Math.max(0.4, Math.min(2.2, (baseRate || 22) / 22));
  return {
    incomeTax: Math.round(Math.max(5, Math.min(55, 22 * scale))),
    corporateTax: Math.round(Math.max(5, Math.min(50, 20 * scale))),
    vatTax: Math.round(Math.max(0, Math.min(35, 18 * scale))),
    customsTax: Math.round(Math.max(0, Math.min(45, 12 * scale))),
    wealthTax: Math.round(Math.max(0, Math.min(40, 10 * scale))),
    agriTax: Math.round(Math.max(0, Math.min(35, 10 * scale))),
  };
}

export function getEffectiveTaxBreakdown(country: Country): TaxBreakdown {
  if (country.economy.taxBreakdown) {
    return country.economy.taxBreakdown;
  }
  return createDefaultTaxBreakdown(country.economy.taxRate);
}

export function computeWeightedTaxRate(bd: TaxBreakdown): number {
  const weighted =
    bd.incomeTax * TAX_SECTOR_WEIGHTS.incomeTax +
    bd.corporateTax * TAX_SECTOR_WEIGHTS.corporateTax +
    bd.vatTax * TAX_SECTOR_WEIGHTS.vatTax +
    bd.customsTax * TAX_SECTOR_WEIGHTS.customsTax +
    bd.wealthTax * TAX_SECTOR_WEIGHTS.wealthTax +
    bd.agriTax * TAX_SECTOR_WEIGHTS.agriTax;
  // Normalize so default breakdown (22/20/18/12/10/10 = 17.76) maps cleanly to ~22% effective headline rate
  return Math.round(Math.max(5, Math.min(55, weighted * (22 / 17.76))));
}

export function setCountryTaxSector(
  country: Country,
  sector: keyof TaxBreakdown,
  value: number
): TaxBreakdown {
  const limits = TAX_SECTOR_LIMITS[sector];
  const current = country.economy.taxBreakdown
    ? { ...country.economy.taxBreakdown }
    : createDefaultTaxBreakdown(country.economy.taxRate);
  current[sector] = Math.round(Math.max(limits.min, Math.min(limits.max, value)));
  country.economy.taxBreakdown = current;
  country.economy.taxRate = computeWeightedTaxRate(current);
  return current;
}

export function computeDetailedTaxEffects(bd: TaxBreakdown): {
  vatInflationDelta: number;
  corpActivityMult: number;
  customsTradeMult: number;
  customsRevenueBonus: number;
  agriFoodMult: number;
  wealthStabilityDelta: number;
  workerHappinessDelta: number;
} {
  // Higher VAT directly pushes consumer price inflation
  const vatInflationDelta = Number(((bd.vatTax - 18) * 0.032).toFixed(3));
  // High corporate tax discourages industrial reinvestment & corporate output
  const corpActivityMult = Math.max(0.76, Math.min(1.12, 1 - (bd.corporateTax - 20) * 0.0065));
  // High customs raise short-term tariff receipts but slow international trade volume
  const customsTradeMult = Math.max(0.68, Math.min(1.1, 1 - (bd.customsTax - 12) * 0.008));
  const customsRevenueBonus = Math.max(0.6, 1 + (bd.customsTax - 12) * 0.025);
  // High agriculture tax reduces farm yield & rural morale
  const agriFoodMult = Math.max(0.72, Math.min(1.1, 1 - (bd.agriTax - 10) * 0.009));
  // Wealth tax above 18% mildly trims stability/elite loyalty via capital flight
  const wealthStabilityDelta = bd.wealthTax > 18 ? -(bd.wealthTax - 18) * 0.035 : (12 - bd.wealthTax) * 0.015;
  // Income tax above 24% wears down working-class happiness
  const workerHappinessDelta = bd.incomeTax > 24 ? -(bd.incomeTax - 24) * 0.055 : (22 - bd.incomeTax) * 0.025;

  return {
    vatInflationDelta,
    corpActivityMult,
    customsTradeMult,
    customsRevenueBonus,
    agriFoodMult,
    wealthStabilityDelta,
    workerHappinessDelta,
  };
}

export function computeTaxEfficiencyMetrics(
  taxRate: number,
  stability: number,
  intelSpending: number
): {
  taxEvasionPct: number;
  collectionEfficiencyPct: number;
  effectiveTaxFactor: number;
  taxActivityDrag: number;
} {
  const clampedRate = Math.max(5, Math.min(100, taxRate || 22));
  const baseEvasion = 0.03;
  const excess = Math.max(0, clampedRate - 22);
  // Progressive tax evasion & capital flight above 22% (peaks effective revenue around ~32-35%, collapses above 42%)
  const evasionSlope = Math.pow(excess / 33, 1.48) * 0.69;
  const stabilityBoost = ((stability || 55) - 50) * 0.0012;
  const intelAuditBoost = ((intelSpending || 35) - 35) * 0.0008;
  const evasionRaw = Math.max(0.02, Math.min(0.78, baseEvasion + evasionSlope - stabilityBoost - intelAuditBoost));
  const collectionEff = 1 - evasionRaw;
  // Normalize against baseline 22% where collectionEff ~0.964
  const effectiveTaxFactor = (clampedRate / 22) * (collectionEff / 0.964);
  // High punitive taxes shrink private enterprise, trade & industrial investment
  const taxActivityDrag =
    clampedRate > 26
      ? Math.max(0.55, 1 - Math.pow((clampedRate - 26) / 29, 1.25) * 0.42)
      : 1.0;

  return {
    taxEvasionPct: Math.round(evasionRaw * 100),
    collectionEfficiencyPct: Math.round(collectionEff * 100),
    effectiveTaxFactor,
    taxActivityDrag,
  };
}

export function getCountryProvinces(state: GameState, countryId: string) {
  return Object.values(state.provinces).filter((p) => p.owner === countryId);
}

export interface EconomyPreIndex {
  owned: GameState['provinces'][number][];
  occupiedByMe: GameState['provinces'][number][];
  armies: GameState['armies'][string][];
  atWar: boolean;
}

export function computeMonthlyBudget(state: GameState, country: Country, preIndexed?: EconomyPreIndex) {
  const mods = getCountryModifiers(state, country);
  let owned: (typeof state.provinces)[number][];
  let occupiedByMe: (typeof state.provinces)[number][];
  let atWar: boolean;
  if (preIndexed) {
    owned = preIndexed.owned;
    occupiedByMe = preIndexed.occupiedByMe;
    atWar = preIndexed.atWar;
  } else {
    owned = [];
    occupiedByMe = [];
    for (const p of Object.values(state.provinces)) {
      if (p.owner === country.id) owned.push(p);
      else if (p.occupiedBy === country.id) occupiedByMe.push(p);
    }
    atWar = Object.values(state.wars).some(
      (w) => w.attackers.includes(country.id) || w.defenders.includes(country.id)
    );
  }
  const inRecovery = Boolean(country.postWarRecoveryUntilDay && country.postWarRecoveryUntilDay > state.day);

  const leader = state.characters[country.leaderId];
  const leaderFinance = leader ? leader.stats.finance : 25;
  const economistBonus = Math.max(0.94, Math.min(1.07, 1 + ((country.cabinet.economistSkill || 50) - 50) * 0.0014));
  const taxBd = getEffectiveTaxBreakdown(country);
  const taxSectorFx = computeDetailedTaxEffects(taxBd);
  const effectiveHeadlineRate = country.economy.taxBreakdown
    ? computeWeightedTaxRate(taxBd)
    : country.economy.taxRate;
  const taxMetrics = computeTaxEfficiencyMetrics(
    effectiveHeadlineRate,
    country.stability,
    country.economy.spending.intel
  );

  // Base tax from provinces * Laffer effectiveTaxFactor * leader/civ/tech modifiers
  let baseTax = 0;
  let muniPopBonusTax = 0;
  let buildingRev = 0;
  let buildingUpkeep = 0;
  let tradeBuildingBonusPct = 0;
  let straitBonus = 0;
  const resProd: Record<TradableResource, number> = {
    oil: 0,
    gold: 0,
    silver: 0,
    food: 0,
    iron: 0,
    coal: 0,
    timber: 0,
    uranium: 0,
    lithium: 0,
  };

  for (const p of owned) {
    // Enemy-occupied provinces yield no taxes or resources to the displaced owner
    if (p.occupiedBy) continue;

    const loyaltyFactor = 0.45 + (p.loyalty / 100) * 0.55;
    const unrestPenalty = p.unrest ? Math.max(0.25, 1 - p.unrest / 140) : 1;
    const floodMult = p.floodUntilDay && p.floodUntilDay > state.day ? 0.58 : 1.0;
    const logMult = getProvinceLogisticsBonus(state, p);

    // Nüfus ve il gelişmişliği tabanlı Laffer-dengeli vergi formülü + belediye gelişim katkısı
    const popMillions = Math.max(15000, p.population || 50000) / 1_000_000;
    const popFactor = Math.pow(Math.max(15000, p.population || 50000) / 350000, 0.37);
    const devFactor = Math.pow(Math.max(10, p.taxIncome || 20), 0.46) * 0.95;
    const muniProjects = Math.max(0, p.municipalBuiltCount || 0);
    const muniLevelBonus = Math.min(0.32, muniProjects * 0.035);
    const coreProvTax =
      (devFactor + popFactor * 5.2) *
      taxMetrics.effectiveTaxFactor *
      loyaltyFactor *
      unrestPenalty *
      floodMult *
      (1 + (logMult - 1) * 0.22);
    // Modest additional income as municipalities upgrade and population grows
    const muniAndPopExtra = coreProvTax * muniLevelBonus + popMillions * 1.15 * taxMetrics.effectiveTaxFactor * loyaltyFactor * floodMult;
    baseTax += coreProvTax;
    muniPopBonusTax += muniAndPopExtra;

    // Raw province resource output + freshwater/river agriculture & fishing boosts
    const nearLake = p.lakeNearId ? LAKE_BY_ID.get(p.lakeNearId) : undefined;
    const nearRiver = p.riverNearId ? RIVER_BY_ID.get(p.riverNearId) : undefined;
    if (p.resource !== 'industry') {
      resProd[p.resource] += p.isCapital ? 10 : 5;
    } else {
      buildingRev += 3;
    }
    if (nearLake) {
      const lakeHealth = state.lakeHealth?.[nearLake.id]?.waterLevel ?? 100;
      const healthScale = Math.max(0.35, lakeHealth / 100);
      resProd.food += Math.round(nearLake.freshwaterBonus * 0.35 * healthScale * floodMult);
      if (nearLake.allowsFishingTrade) {
        buildingRev += Math.round(2 * healthScale);
      }
    }
    if (nearRiver) {
      resProd.food += Math.round(3 * floodMult);
      if (nearRiver.navigable) {
        buildingRev += Math.round(2 * floodMult);
      }
    }

    // Strait tolls (balanced)
    if (p.strait) {
      straitBonus += 50 * (country.straitsTollMultiplier || 1);
    }

    for (const [bKey, count] of Object.entries(p.buildings || {})) {
      if (!count || count <= 0) continue;
      const bDef = BUILDING_BY_ID[bKey];
      if (!bDef) continue;
      if (bDef.monthlyRevenue) {
        buildingRev += bDef.monthlyRevenue * count * (0.85 + (logMult - 1) * 0.45) * floodMult;
      }
      if (bDef.monthlyUpkeep) {
        buildingUpkeep += bDef.monthlyUpkeep * count;
      }
      if (bDef.tradeBonusPct) tradeBuildingBonusPct += bDef.tradeBonusPct * count;
      if (bDef.monthlyResource) {
        resProd[bDef.monthlyResource.type] += Math.round(bDef.monthlyResource.amount * count * floodMult);
      }
    }
  }

  // Wartime resource & tax extraction from enemy provinces currently occupied by this country
  for (const op of occupiedByMe) {
    baseTax += op.taxIncome * 0.14;
    if (op.resource !== 'industry') {
      resProd[op.resource] += 3;
    }
  }

  // Scale pre-built & province building cashflow realistically so tax revenue remains the core national income (65-75%)
  const BUILDING_REV_SCALE = 0.055;
  const BUILDING_UPKEEP_SCALE = 0.072;

  const totalResMult = mods.resourceMult * (1 + leaderFinance * 0.0025);
  for (const k of Object.keys(resProd) as TradableResource[]) {
    const sectorFoodMult = k === 'food' ? taxSectorFx.agriFoodMult : 1.0;
    resProd[k] = Math.round(resProd[k] * totalResMult * sectorFoodMult);
  }

  const lawMod = getLawModifiers(country);
  const warEconomyDrag = atWar ? Math.max(0.78, 0.94 - (country.warExhaustion || 0) * 0.002) : inRecovery ? 1.02 : 1.0;
  const sanctionFactor = country.sanctionedBy.length > 0 ? Math.max(0.5, 1 - country.sanctionedBy.length * 0.08) : 1;
  const armedImpact = computeArmedGroupCountryImpact(state, country.id);
  const armedDragFactor = Math.max(0.75, 1 - armedImpact.economicPenaltyPct / 100);
  const classFactor = Math.max(
    0.82,
    Math.min(1.03, 1 + (country.classBonusProductivityPct || 0) - (country.classStrikeOutputPenaltyPct || 0))
  );

  // Sub-linear polygon normalization beyond 24 provinces prevents fine-grained maps (e.g. 81-prov TUR) from inflating 3x vs 16-prov DEU
  const controlledOwnedCount = Math.max(1, owned.filter((p) => !p.occupiedBy).length);
  const polyScale =
    controlledOwnedCount > 24
      ? (24 + (controlledOwnedCount - 24) * 0.45) / controlledOwnedCount
      : 1.0;

  // Tax income is the primary revenue pillar; tight near-break-even baseline rewards growth, trade, and smart budgeting
  const taxMultAll =
    2.12 *
    polyScale *
    mods.taxMult *
    lawMod.taxMult *
    economistBonus *
    (1 + leaderFinance * 0.0025) *
    warEconomyDrag *
    sanctionFactor *
    armedDragFactor *
    classFactor;
  const baseTaxIncomeOnly = baseTax * taxMultAll;
  const muniPopBonusIncome = muniPopBonusTax * taxMultAll;
  const rawTaxIncome = baseTaxIncomeOnly + muniPopBonusIncome;
  const buildingRevOnly =
    buildingRev * BUILDING_REV_SCALE * polyScale * taxSectorFx.corpActivityMult *
    warEconomyDrag *
    sanctionFactor *
    armedDragFactor *
    classFactor *
    taxMetrics.taxActivityDrag;
  const straitTollRevOnly =
    straitBonus * 0.52 *
    warEconomyDrag *
    sanctionFactor *
    armedDragFactor *
    classFactor *
    taxMetrics.taxActivityDrag;
  const scaledBuildingAndStrait = buildingRevOnly + straitTollRevOnly;
  buildingUpkeep = buildingUpkeep * BUILDING_UPKEEP_SCALE * polyScale;
  const taxIncome = rawTaxIncome + scaledBuildingAndStrait;

  // Normalized economic & territorial scale anchored to baseline 22% tax capacity
  const effectiveTaxAt22Baseline = Math.max(
    180,
    (rawTaxIncome + scaledBuildingAndStrait * 0.35) / Math.max(0.25, taxMetrics.effectiveTaxFactor)
  );
  const fiscalScale = Math.max(controlledOwnedCount * 11.0, effectiveTaxAt22Baseline * 0.53);

  // Expenses (balanced military, personnel salaries, fuel logistics, state programs & armed-group drag)
  const armies = preIndexed ? preIndexed.armies : Object.values(state.armies).filter((a) => a.ownerId === country.id);
  const armyCount = armies.length;
  const totalDeployedTroops = armies.reduce((s, a) => s + (a.manpower || 0), 0);
  const fuelUnitsIntensity = armies.reduce((s, a) => {
    const sp = UNIT_COSTS[a.unitType];
    return s + (sp?.usesFuel ? sp.fuelIntensity : 0);
  }, 0);
  const mobilizationMult =
    country.mobilization === 'general' ? 1.72 : country.mobilization === 'partial' ? 1.3 : 1.0;
  const warMaintMult = atWar ? 1.16 : 1.0;

  // Personel maaşları (kamu görevlileri + mevcut asker/subay maaşı, asker maaş katsayısıyla ölçeklenir)
  const milPayMult = Math.max(0.5, Math.min(2.0, (country.economy.militaryPayRate ?? 100) / 100));
  const personnelCost = Math.round(
    (fiscalScale * 0.38 + (totalDeployedTroops / 1000) * 5.0 * milPayMult) * mobilizationMult
  );
  // Askerî bakım & teçhizat gideri
  const milCost = Math.round(
    (armyCount * 42 + (country.economy.spending.military / 100) * Math.max(12, fiscalScale * 0.52)) *
      mobilizationMult *
      warMaintMult
  );
  // Aylık yakıt / lojistik işletim maliyeti (sivil + askeri rafinaj/sevkiyat)
  const baseCivOil = Math.max(1, Math.round(controlledOwnedCount * 0.35));
  const civilianOilNeed = Number(
    (baseCivOil * (country.economy.militaryFuelPriority ? FUEL_RATE_PRIORITY_CIVILIAN_SCALE : 1)).toFixed(1)
  );
  const fuelCost = Math.round(
    (civilianOilNeed * 3.5 + fuelUnitsIntensity * (atWar ? 9 : 3.5)) * Math.max(0.7, (state.globalOilPrice || 78) / 78)
  );

  const welfareCost = Math.round(
    (country.economy.spending.welfare / 100) * Math.max(10, fiscalScale * 0.50) * lawMod.welfareCostMult +
      (country.policyState?.subsidyExpenseMonthly || 0)
  );
  const researchCost = Math.round((country.economy.spending.research / 100) * Math.max(8, fiscalScale * 0.38));
  const intelCost = Math.round((country.economy.spending.intel / 100) * Math.max(6, fiscalScale * 0.28));
  const mediaCostMult = leader?.traits.includes('charismatic_orator') ? 0.7 : 1.0;
  const mediaCost = Math.round((country.mediaControl / 100) * Math.max(6, fiscalScale * 0.20) * mediaCostMult);
  const interestPayment = Math.round((country.economy.debt * (country.economy.interestRate / 100)) / 12);
  const veteranCost = country.veteranPensionActive ? Math.round(65 + controlledOwnedCount * 4) : 0;

  const armsExportIncome = (state.armsContracts || [])
    .filter((ac) => ac.sellerId === country.id && ac.expiresDay > state.day)
    .reduce((s, ac) => s + Math.min(220, ac.monthlyRevenue * 0.3), 0);
  const tradeBoostFactor = 1 + Math.min(0.55, tradeBuildingBonusPct / 100);
  const tradeTariffAndCanal =
    ((country.economy.tradeProfile?.tariffRevenueMonthly || 0) * 0.1 * taxSectorFx.customsRevenueBonus * taxSectorFx.customsTradeMult +
      (country.economy.tradeProfile?.canalRevenueMonthly || 0) * 0.25) *
    tradeBoostFactor *
    taxMetrics.taxActivityDrag;
  const stockAndChainRev =
    ((country.economy.stockDividendMonthly || 0) + (country.economy.industrialChainRevMonthly || 0)) *
    taxMetrics.taxActivityDrag *
    taxSectorFx.corpActivityMult;

  const grossBeforeArmedDrag = rawTaxIncome / Math.max(0.5, armedDragFactor) + scaledBuildingAndStrait / Math.max(0.5, armedDragFactor);
  const armedGroupDragCost = Math.max(0, Math.round(grossBeforeArmedDrag - taxIncome));
  const totalExpense =
    personnelCost + milCost + fuelCost + Math.round(buildingUpkeep) + welfareCost + researchCost + intelCost + mediaCost + interestPayment + veteranCost;

  const totalIncome = Math.round(taxIncome + armsExportIncome + tradeTariffAndCanal + stockAndChainRev);

  return {
    income: totalIncome,
    expense: Math.round(totalExpense),
    net: Math.round(totalIncome - totalExpense),
    resProd,
    oilNeed: civilianOilNeed,
    foodNeed: Math.max(10, Math.round(owned.length * 3.8 + armies.length * (atWar ? 4.2 : 3))),
    taxEvasionPct: taxMetrics.taxEvasionPct,
    collectionEfficiencyPct: taxMetrics.collectionEfficiencyPct,
    breakdown: {
      taxIncome: Math.round(rawTaxIncome),
      baseTaxOnly: Math.round(baseTaxIncomeOnly),
      muniPopBonusIncome: Math.round(muniPopBonusIncome),
      buildingAndStraitRev: Math.round(scaledBuildingAndStrait),
      buildingRevOnly: Math.round(buildingRevOnly),
      straitTollRevOnly: Math.round(straitTollRevOnly),
      tradeIncome: Math.round(armsExportIncome + tradeTariffAndCanal + stockAndChainRev),
      armsExportIncome: Math.round(armsExportIncome),
      tariffAndCanalIncome: Math.round(tradeTariffAndCanal),
      stockAndChainIncome: Math.round(stockAndChainRev),
      personnelCost,
      milCost,
      fuelCost,
      buildingUpkeep: Math.round(buildingUpkeep),
      stateSpendingCost: Math.round(welfareCost + researchCost + intelCost + mediaCost),
      welfareCost: Math.round(welfareCost),
      researchCost: Math.round(researchCost),
      intelCost: Math.round(intelCost),
      mediaCost: Math.round(mediaCost),
      interestAndVetCost: Math.round(interestPayment + veteranCost),
      interestPayment: Math.round(interestPayment),
      veteranCost: Math.round(veteranCost),
      armedGroupDragCost,
    },
  };
}

export function processEconomyMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const dateStr = formatGameDate(state);
  initializeInternationalTrade(state);

  // Active trade contracts transfer
  const activeContracts: TradeContract[] = [];
  for (const c of state.contracts) {
    if (c.expiresDay <= state.day) continue;
    if (c.contractKind === 'barter') {
      activeContracts.push(c);
      continue;
    }
    const seller = state.countries[c.fromCountryId];
    const buyer = state.countries[c.toCountryId];
    if (!seller || !buyer) continue;

    // Embargo or maritime naval blockade / strait closure cuts off oil & trade contracts
    const embCheck = !c.isSecret ? isBlockedByEmbargo(state, seller.id, buyer.id, c.commodity) : { blocked: false };
    if (embCheck.blocked) {
      continue;
    }
    if (c.resource === 'oil' || c.commodity === 'oil' || c.commodity === 'gas') {
      const oilBlock = isMaritimeOilRouteBlocked(state, seller.id, buyer.id);
      if (oilBlock.blocked) {
        c.missedDeliveries = (c.missedDeliveries || 0) + 1;
        activeContracts.push(c);
        continue;
      }
    }

    const comm = c.commodity;
    const avail = comm ? getCommodityStock(seller, comm) : seller.economy.resources[c.resource] || 0;
    const delivered = Math.min(avail, c.amountPerMonth);
    if (delivered > 0) {
      if (comm) addCommodityStock(seller, comm, -delivered);
      else seller.economy.resources[c.resource] -= delivered;

      if (comm) addCommodityStock(buyer, comm, delivered);
      else buyer.economy.resources[c.resource] = (buyer.economy.resources[c.resource] || 0) + delivered;
      if (c.resource === 'oil') {
        seller.economy.fuelReserve = Math.round(seller.economy.resources.oil);
        buyer.economy.fuelReserve = Math.round(buyer.economy.resources.oil);
      }

      if (c.barterResource && c.barterAmount) {
        const bAvail = buyer.economy.resources[c.barterResource] || 0;
        const bPaid = Math.min(bAvail, c.barterAmount);
        buyer.economy.resources[c.barterResource] -= bPaid;
        seller.economy.resources[c.barterResource] = (seller.economy.resources[c.barterResource] || 0) + bPaid;
      } else {
        const usdTotal = Math.round(delivered * c.pricePerUnitUsd);
        buyer.economy.treasury -= usdTotal;
        seller.economy.treasury += usdTotal;
        if (buyer.economy.tradeProfile) {
          buyer.economy.tradeProfile.totalImportsUsd += usdTotal;
        }
        if (seller.economy.tradeProfile) {
          seller.economy.tradeProfile.totalExportsUsd += usdTotal;
        }
      }
    }
    activeContracts.push(c);
  }
  state.contracts = activeContracts;

  // Single-pass indexing across all provinces, armies, and active wars for O(P + A + C) monthly tick
  const provsByOwner: Record<string, (typeof state.provinces)[number][]> = {};
  const provsOccupiedBy: Record<string, (typeof state.provinces)[number][]> = {};
  for (const p of Object.values(state.provinces)) {
    (provsByOwner[p.owner] ||= []).push(p);
    if (p.occupiedBy && p.occupiedBy !== p.owner) {
      (provsOccupiedBy[p.occupiedBy] ||= []).push(p);
    }
  }
  const armiesByOwner: Record<string, (typeof state.armies)[string][]> = {};
  for (const a of Object.values(state.armies)) {
    (armiesByOwner[a.ownerId] ||= []).push(a);
  }
  const warringCountryIds = new Set<string>();
  for (const w of Object.values(state.wars)) {
    for (const id of w.attackers) warringCountryIds.add(id);
    for (const id of w.defenders) warringCountryIds.add(id);
  }

  // Update each country's monthly economy
  for (const country of Object.values(state.countries)) {
    if (country.isExileMode || country.isStatelessOrg) {
      if (country.isExileMode) country.economy.secretTreasury += 650;
      continue;
    }

    const owned = provsByOwner[country.id] || [];
    if (owned.length === 0) continue;

    const myArmies = armiesByOwner[country.id] || [];
    const mods = getCountryModifiers(state, country);
    processIndustrialChainsMonthly(state, country, owned);
    const budget = computeMonthlyBudget(state, country, {
      owned,
      occupiedByMe: provsOccupiedBy[country.id] || [],
      armies: myArmies,
      atWar: warringCountryIds.has(country.id),
    });

    // Apply monthly province-level building bonuses (unrest suppression & pop growth)
    for (const p of owned) {
      let sup = 0;
      let popG = 0;
      for (const [bKey, lvl] of Object.entries(p.buildings || {})) {
        if (!lvl || lvl <= 0) continue;
        const bd = BUILDING_BY_ID[bKey];
        if (!bd) continue;
        if (bd.unrestSuppression) sup += bd.unrestSuppression * lvl;
        if (bd.popGrowthPct) popG += bd.popGrowthPct * lvl;
      }
      if (sup > 0 && p.unrest) {
        p.unrest = Math.max(0, +(p.unrest - sup * 0.45).toFixed(1));
      }
      if (popG > 0) {
        p.population = Math.round(p.population * (1 + popG / 1200));
      }
    }

    country.economy.monthlyIncome = budget.income;
    country.economy.monthlyExpense = budget.expense;
    addMoney(state, country.id, budget.net);
    if (country.economy.tradeProfile) {
      country.economy.tradeProfile.tariffRevenueMonthly = 0;
      country.economy.tradeProfile.canalRevenueMonthly = 0;
    }

    // Central Bank & Auto-Borrow / Deficit Solver
    resolveCountryDeficitWithFinancing(state, country, news);

    // Resource production & civilian consumption (military daily fuel runs in processMilitaryDaily)
    const prevOilBeforeMonthly = country.economy.resources.oil || 0;
    for (const k of Object.keys(budget.resProd) as TradableResource[]) {
      country.economy.resources[k] = Math.max(0, (country.economy.resources[k] || 0) + budget.resProd[k]);
    }
    country.economy.resources.oil = Math.max(0, Number((country.economy.resources.oil - budget.oilNeed).toFixed(2)));
    country.economy.fuelReserve = Math.round(country.economy.resources.oil);
    if (country.economy.industrialChains) {
      country.economy.industrialChains.fuel = country.economy.fuelReserve;
    }
    if (country.economy.resources.oil <= 0 && prevOilBeforeMonthly > 0) {
      for (const army of myArmies) {
        if (UNIT_COSTS[army.unitType]?.usesFuel) {
          army.outOfFuel = true;
          army.fuelLevel = 0;
          army.targetProvinceId = null;
          army.destinationProvinceId = null;
          army.routeQueue = [];
        }
      }
      if (!country.lastFuelCrisisDay || state.day - country.lastFuelCrisisDay >= 30) {
        country.lastFuelCrisisDay = state.day;
        if (country.isPlayer || country.globalRank <= 20) {
          news.push({
            id: `n_fuel_crisis_m_${state.day}_${country.id}`,
            day: state.day,
            dateStr,
            category: 'crisis',
            isHeadline: country.isPlayer,
            title: `YAKIT KRİZİ: ${country.nameTR} Petrol Stoğu Tükendi!`,
            body: `${country.nameTR} sivil ve askerî yakıt tüketimi stokları sıfırladı! Yakıtlı birlikler hareketsiz kaldı.`,
            countryId: country.id,
          });
        }
      }
    }
    country.economy.resources.food = Math.max(0, country.economy.resources.food - budget.foodNeed);

    // River-basin upstream dam cuts are processed accurately in processWaterAndStraitsMonthly(state)

    // Inflation & Exchange Rate dynamics (punitive taxes & high VAT create cost-push inflation)
    const monthTaxBd = getEffectiveTaxBreakdown(country);
    const monthTaxFx = computeDetailedTaxEffects(monthTaxBd);
    const punitiveTaxInfl = country.economy.taxRate > 32 ? (country.economy.taxRate - 32) * 0.065 : 0;
    const baseInflDelta =
      mods.inflationDelta / 12 +
      (country.economy.printedMoneyThisYear > 0 ? 1.1 : -0.15) -
      (country.economy.interestRate > 18 ? 0.35 : 0) +
      (country.economy.taxRate < 15 ? 0.15 : 0) +
      punitiveTaxInfl +
      monthTaxFx.vatInflationDelta;

    country.economy.inflation = Math.max(1, Math.min(400, +(country.economy.inflation + baseInflDelta).toFixed(2)));

    // Advanced Scenario-Gated & TRL 1-9 Research Progress
    advanceResearchMonthly(state, country, news);

    // Public welfare & Yalancı Bahar (False Spring) check!
    const foodShortage = country.economy.resources.food <= 0;
    const priorityRationPenalty = country.economy.militaryFuelPriority ? -0.45 : 0;
    const welfareEffect = (country.economy.spending.welfare - 45) * 0.08;
    const taxExcessOver35 = Math.max(0, country.economy.taxRate - 35);
    const taxHappinessPenalty =
      (country.economy.taxRate - 25) * 0.2 + Math.pow(taxExcessOver35, 1.3) * 0.16;
    const inflPenalty = (country.economy.inflation - 18) * 0.09;

    const realHappinessDelta =
      welfareEffect -
      taxHappinessPenalty -
      inflPenalty -
      (foodShortage ? 8 : 0) +
      priorityRationPenalty +
      monthTaxFx.wealthStabilityDelta +
      monthTaxFx.workerHappinessDelta;
    if (country.mediaControl >= 75 && !foodShortage && country.economy.inflation < 150) {
      // Censorship masks discontent ("Yalancı Bahar")
      country.stability = Math.max(30, Math.min(100, country.stability + realHappinessDelta * 0.2 + 0.4));
    } else {
      country.stability = Math.max(0, Math.min(100, country.stability + realHappinessDelta));
    }
    if (country.economy.taxRate > 34) {
      country.unrest = Math.min(100, +(country.unrest + (country.economy.taxRate - 34) * 0.22).toFixed(1));
      country.legitimacy = Math.max(0, +(country.legitimacy - (country.economy.taxRate - 34) * 0.12).toFixed(1));
    }

    // False Spring Explosion!
    if (country.mediaControl >= 65 && (foodShortage || country.economy.inflation >= 150)) {
      country.mediaControl = Math.max(10, country.mediaControl - 55);
      country.stability = Math.max(5, country.stability - 35);
      country.unrest = Math.min(100, country.unrest + 45);
      country.legitimacy = Math.max(10, country.legitimacy - 22);
      if (country.isPlayer) {
        news.push({
          id: `n_false_spring_${state.day}_${country.id}`,
          day: state.day,
          dateStr,
          category: 'crisis',
          title: `YALANCI BAHAR ÇÖKTÜ: Sansür Yıkıldı!`,
          body: foodShortage
            ? `Gıda stokları sıfırlandı! Medya sansürü patladı ve halk sokaklara döküldü.`
            : `Enflasyon %150'yi aştı! Yapay refah illüzyonu dağıldı, büyük isyan dalgası başladı.`,
          countryId: country.id,
        });
      }
    }

    // Legitimacy drift
    const legTarget = 40 + country.stability * 0.55 - country.unrest * 0.35;
    country.legitimacy = Math.max(0, Math.min(100, country.legitimacy + (legTarget - country.legitimacy) * 0.15));

    // Reset annual trackers every 12 months (on day % 360)
    if (state.day > 0 && state.day % 360 < 30) {
      country.economy.annualDiverted = 0;
      country.economy.annualDivertedOil = 0;
      country.economy.annualDivertedFood = 0;
      country.economy.printedMoneyThisYear = 0;
    }
  }

  // Monthly global FX & Central Bank bond/gold/credit-rating cycle
  updateExchangeRatesMonthly(state);
  processCentralBankMonthly(state, news);

  return news;
}

export function getPersonalDiversionCaps(c: Country): {
  moneyCap: number;
  oilCap: number;
  foodCap: number;
} {
  const annualRevenue = Math.max(8000, (c.economy.monthlyIncome || 1500) * 12);
  const moneyCap = Math.max(2000, Math.round(annualRevenue * 0.2));
  const oilBase = Math.max(150, (c.economy.resources.oil || 0) + (c.economy.annualDivertedOil || 0));
  const foodBase = Math.max(200, (c.economy.resources.food || 0) + (c.economy.annualDivertedFood || 0));
  return {
    moneyCap,
    oilCap: Math.round(oilBase * 0.2),
    foodCap: Math.round(foodBase * 0.2),
  };
}

export function divertPersonalResource(
  state: GameState,
  countryId: string,
  kind: 'money' | 'oil' | 'food',
  amount: number,
  forceExceed = false
): { ok: boolean; msg: string; scandalTriggered?: boolean } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode || c.isExileMode) {
    return { ok: false, msg: 'Kişisel servete aktarım için iktidar yetkisi gerekiyor.' };
  }
  if (amount <= 0) return { ok: false, msg: 'Geçersiz miktar.' };

  const caps = getPersonalDiversionCaps(c);
  const currentYear = getScenarioYearFromState(state);
  const dateStr = formatGameDate(state);
  let actual = 0;
  let exceededLimit = false;

  if (kind === 'money') {
    const remaining = Math.max(0, caps.moneyCap - c.economy.annualDiverted);
    if (!forceExceed && remaining <= 0) {
      return {
        ok: false,
        msg: `Yıllık %20 güvenli aktarım sınırına ulaşıldı (${caps.moneyCap.toLocaleString('tr-TR')} ${c.currencyCode}). Sınırı aşarsanız yolsuzluk skandalı patlak verir!`,
      };
    }
    actual = forceExceed
      ? Math.min(amount, Math.max(0, c.economy.treasury))
      : Math.min(amount, remaining, Math.max(0, c.economy.treasury));
    if (actual <= 0) return { ok: false, msg: 'Ulusal bütçede yeterli nakit yok.' };
    c.economy.treasury -= actual;
    c.economy.secretTreasury += actual;
    c.economy.annualDiverted += actual;
    exceededLimit = c.economy.annualDiverted > caps.moneyCap;
  } else if (kind === 'oil') {
    const used = c.economy.annualDivertedOil || 0;
    const remaining = Math.max(0, caps.oilCap - used);
    if (!forceExceed && remaining <= 0) {
      return {
        ok: false,
        msg: `Yıllık %20 petrol aktarım sınırına ulaşıldı (${caps.oilCap} varil). Sınırı aşarsanız skandal çıkar!`,
      };
    }
    actual = forceExceed
      ? Math.min(amount, Math.max(0, c.economy.resources.oil))
      : Math.min(amount, remaining, Math.max(0, c.economy.resources.oil));
    if (actual <= 0) return { ok: false, msg: 'Ulusal stokta yeterli petrol yok.' };
    c.economy.resources.oil -= actual;
    c.economy.secretOil = (c.economy.secretOil || 0) + actual;
    c.economy.annualDivertedOil = used + actual;
    exceededLimit = c.economy.annualDivertedOil > caps.oilCap;
  } else {
    const used = c.economy.annualDivertedFood || 0;
    const remaining = Math.max(0, caps.foodCap - used);
    if (!forceExceed && remaining <= 0) {
      return {
        ok: false,
        msg: `Yıllık %20 gıda aktarım sınırına ulaşıldı (${caps.foodCap} ton). Sınırı aşarsanız halk tepki gösterir!`,
      };
    }
    actual = forceExceed
      ? Math.min(amount, Math.max(0, c.economy.resources.food))
      : Math.min(amount, remaining, Math.max(0, c.economy.resources.food));
    if (actual <= 0) return { ok: false, msg: 'Ulusal stokta yeterli gıda yok.' };
    c.economy.resources.food -= actual;
    c.economy.secretFood = (c.economy.secretFood || 0) + actual;
    c.economy.annualDivertedFood = used + actual;
    exceededLimit = c.economy.annualDivertedFood > caps.foodCap;
  }

  c.legitimacy = Math.max(0, c.legitimacy - 1.2);

  if (exceededLimit) {
    c.economy.diversionScandals = (c.economy.diversionScandals || 0) + 1;
    c.legitimacy = Math.max(0, c.legitimacy - 12);
    c.stability = Math.max(0, c.stability - 8);
    c.unrest = Math.min(100, c.unrest + 12);
    for (const fac of c.factions) {
      if (!fac.isPlayerControlled) {
        fac.loyalty = Math.max(0, fac.loyalty - 10);
      }
    }
    const leader = state.characters[c.leaderId];
    for (const ch of Object.values(state.characters)) {
      if (ch.countryId === countryId && ch.isAlive && ch.id !== c.leaderId) {
        ch.opinionOfLeader = Math.max(-100, ch.opinionOfLeader - 12);
        if (leader) {
          adjustCharacterRelation(leader, ch, -10, 'Kişisel Servet Yolsuzluğu Skandalı', currentYear + 4);
        }
      }
    }
    const labelMap = { money: `${actual.toLocaleString('tr-TR')} ${c.currencyCode}`, oil: `${actual} Petrol`, food: `${actual} Gıda` };
    state.news.unshift({
      id: `n_scandal_${state.day}_${Math.floor(Math.random() * 999)}`,
      day: state.day,
      dateStr,
      category: 'politics',
      isHeadline: true,
      title: `SKANDAL: ${c.nameTR} Liderinin Kişisel Servet Aktarımı Basına Sızdı!`,
      body: `${leader?.name || 'Lider'}, yıllık %20 yasal sınırı aşarak devlet kaynaklarından ${labelMap[kind]} tutarını şahsi servetine geçirdi. Halk sokaklara döküldü, muhalefet ve örgütler sert tepki gösterdi (-12 Meşruiyet, +12 Huzursuzluk).`,
      countryId,
    });
    return {
      ok: true,
      scandalTriggered: true,
      msg: `SKANDAL PATLADI! %20 sınırı aşıldığı için ${labelMap[kind]} aktarımı basına sızdı (-12 Meşruiyet, +12 Huzursuzluk).`,
    };
  }

  const unitLabel = kind === 'money' ? c.currencyCode : kind === 'oil' ? 'Petrol' : 'Gıda';
  return { ok: true, msg: `${actual.toLocaleString('tr-TR')} ${unitLabel} kişisel servete aktarıldı.` };
}

export function injectPersonalResourceToState(
  state: GameState,
  countryId: string,
  kind: 'money' | 'oil' | 'food',
  amount: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (kind === 'money') {
    const actual = Math.min(amount, Math.max(0, c.economy.secretTreasury));
    if (actual <= 0) return { ok: false, msg: 'Kişisel kasada yeterli nakit yok.' };
    c.economy.secretTreasury -= actual;
    c.economy.treasury += actual;
    c.legitimacy = Math.min(100, c.legitimacy + 2);
    return { ok: true, msg: `Kişisel servetten devlet bütçesine +${actual.toLocaleString('tr-TR')} ${c.currencyCode} bağışlandı.` };
  }
  if (kind === 'oil') {
    const actual = Math.min(amount, Math.max(0, c.economy.secretOil || 0));
    if (actual <= 0) return { ok: false, msg: 'Kişisel stokta petrol yok.' };
    c.economy.secretOil = (c.economy.secretOil || 0) - actual;
    c.economy.resources.oil += actual;
    return { ok: true, msg: `Kişisel stoktan devlet depolarına +${actual} Petrol aktarıldı.` };
  }
  const actual = Math.min(amount, Math.max(0, c.economy.secretFood || 0));
  if (actual <= 0) return { ok: false, msg: 'Kişisel stokta gıda yok.' };
  c.economy.secretFood = (c.economy.secretFood || 0) - actual;
  c.economy.resources.food += actual;
  c.stability = Math.min(100, c.stability + 1.5);
  return { ok: true, msg: `Kişisel stoktan halka +${actual} Gıda dağıtıldı (+1.5 Refah).` };
}

export function divertToSecretTreasury(
  state: GameState,
  countryId: string,
  amount: number
): { ok: boolean; msg: string } {
  return divertPersonalResource(state, countryId, 'money', amount, false);
}

export function printUnbackedMoney(state: GameState, countryId: string, amount: number): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode) return { ok: false, msg: 'İktidarda değilsiniz.' };
  const safeBaseUsd = Math.max(250, Math.min(2500, Math.round(amount)));
  const beforeTreasury = c.economy.treasury;
  addMoney(state, countryId, safeBaseUsd);
  const actualAddedBase = c.economy.treasury - beforeTreasury;
  c.economy.printedMoneyThisYear += actualAddedBase;
  const ratio = actualAddedBase / Math.max(5000, (c.economy.monthlyIncome || 1500) * 3);
  const inflJump = Math.max(1.2, Math.min(12, ratio * 6.5));
  c.economy.inflation = Math.min(400, +(c.economy.inflation + inflJump).toFixed(1));
  // Show exact local currency added BEFORE inflating FX rate so button label matches credited amount 1:1
  const creditedStr = formatCurrencyAmount(actualAddedBase, c, { showBaseUsdRef: true });
  c.usdRate = +(c.usdRate * (1 + inflJump * 0.008)).toFixed(3);
  return {
    ok: true,
    msg: `${creditedStr} emisyon yapıldı. Enflasyon +%${inflJump.toFixed(1)} arttı.`,
  };
}

export function takeLoan(state: GameState, countryId: string, amount: number) {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode) return;
  const res = issueBond(state, countryId, 'bond_2y', 'LOCAL', amount, false);
  if (!res.ok) {
    // Emergency bank credit fallback if market demand limit reached
    addMoney(state, countryId, amount);
    c.economy.debt += amount;
    c.economy.interestRate = Math.min(40, +(c.economy.interestRate + 1.2).toFixed(1));
  }
}

export function repayDebt(state: GameState, countryId: string, amount: number) {
  repayBondOrDebt(state, countryId, amount);
}

export function constructBuilding(
  state: GameState,
  countryId: string,
  provinceId: number,
  buildingType: BuildingType
): { ok: boolean; msg: string } {
  return startConstruction(state, countryId, provinceId, buildingType);
}

export function startTechResearch(
  state: GameState,
  countryId: string,
  techId: string
): { ok: boolean; msg: string } {
  return startAdvancedTechResearch(state, countryId, techId);
}

export function getResourceUnitPrice(state: GameState, resource: TradableResource): number {
  if (resource === 'oil') return state.globalOilPrice;
  if (resource === 'food') return state.globalFoodPrice;
  if (resource === 'gold') return 145;
  if (resource === 'uranium') return 180;
  if (resource === 'lithium') return 120;
  if (resource === 'silver') return 72;
  if (resource === 'iron') return 44;
  if (resource === 'coal') return 36;
  return 32;
}

export function getBarterSuggestedAmount(
  state: GameState,
  targetResource: TradableResource,
  targetAmount: number,
  offeredResource: TradableResource
): number {
  const targetVal = getResourceUnitPrice(state, targetResource) * Math.max(1, targetAmount);
  const offeredPrice = Math.max(10, getResourceUnitPrice(state, offeredResource));
  return Math.max(2, Math.round(targetVal / offeredPrice));
}

export function createTradeContract(
  state: GameState,
  fromId: string,
  toId: string,
  resource: TradableResource,
  amountPerMonth: number,
  years: number,
  isBarter = false,
  barterResource?: TradableResource,
  barterAmount?: number
): { ok: boolean; msg: string } {
  const seller = state.countries[fromId];
  const buyer = state.countries[toId];
  if (!seller || !buyer || fromId === toId) return { ok: false, msg: 'Geçersiz ticaret ortağı.' };
  const cleanQty = Math.max(5, Math.min(120, Math.round(amountPerMonth)));
  const cleanYears = Math.max(1, Math.min(10, Math.round(years)));

  if (seller.relations[toId]?.atWar || seller.relations[toId]?.embargo) {
    return { ok: false, msg: 'Savaşta veya ambargo altındaki ülkelerle ticaret anlaşması yapılamaz.' };
  }
  const supplyCheck = validateTradeExportCapacity(state, fromId, resource, cleanQty);
  if (!supplyCheck.ok) {
    return { ok: false, msg: supplyCheck.reasonTR || `${seller.nameTR} bu kaynağı ihraç edemez.` };
  }
  if (isBarter && barterResource) {
    const bAmt = barterAmount && barterAmount > 0 ? Math.round(barterAmount) : getBarterSuggestedAmount(state, resource, cleanQty, barterResource);
    const bCheck = validateTradeExportCapacity(state, toId, barterResource, bAmt);
    if (!bCheck.ok) {
      return { ok: false, msg: bCheck.reasonTR || `${buyer.nameTR} takas kaynağını üretemiyor.` };
    }
  }
  const partner = seller.isPlayer ? buyer : seller;
  const actor = seller.isPlayer ? seller : buyer;
  if (!partner.isPlayer) {
    const relScore = partner.relations[actor.id]?.score ?? 0;
    const incPenalty = (partner.diplomaticIncidents || [])
      .filter((i) => i.actorId === actor.id && state.day - i.day < 365)
      .reduce((s, i) => s + i.penalty, 0);
    const effective = relScore - incPenalty * 0.8 + (partner.religionId === actor.religionId ? 5 : 0);
    if (effective < -15) {
      return {
        ok: false,
        msg: `${partner.nameTR} ticaret teklifini reddetti (İlişki: ${Math.round(relScore)}${incPenalty > 0 ? ', son gerginlikler nedeniyle güvensizlik' : ''}).`,
      };
    }
  }
  const baseUsd = getResourceUnitPrice(state, resource);
  const resolvedBarterRes = isBarter ? barterResource || 'food' : undefined;
  const resolvedBarterAmt =
    isBarter && resolvedBarterRes
      ? barterAmount && barterAmount > 0
        ? Math.round(barterAmount)
        : getBarterSuggestedAmount(state, resource, cleanQty, resolvedBarterRes)
      : undefined;

  state.contracts.push({
    id: `tr_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    fromCountryId: fromId,
    toCountryId: toId,
    resource,
    amountPerMonth: cleanQty,
    pricePerUnitUsd: baseUsd,
    barterResource: resolvedBarterRes,
    barterAmount: resolvedBarterAmt,
    expiresDay: state.day + cleanYears * 365,
  });
  return {
    ok: true,
    msg: `${cleanYears} yıllık ${seller.isPlayer ? 'ihracat' : 'ithalat'} sözleşmesi imzalandı (${cleanQty} ${resource.toUpperCase()}/ay).`,
  };
}

export function cancelTradeContract(
  state: GameState,
  countryId: string,
  contractId: string
): { ok: boolean; msg: string } {
  const idx = state.contracts.findIndex(
    (ct) => ct.id === contractId && (ct.fromCountryId === countryId || ct.toCountryId === countryId)
  );
  if (idx === -1) return { ok: false, msg: 'Sözleşme bulunamadı.' };
  const removed = state.contracts[idx];
  state.contracts.splice(idx, 1);
  const otherId = removed.fromCountryId === countryId ? removed.toCountryId : removed.fromCountryId;
  const otherC = state.countries[otherId];
  const actorC = state.countries[countryId];
  if (otherC && actorC && otherC.relations[countryId]) {
    otherC.relations[countryId].score = Math.max(-100, otherC.relations[countryId].score - 4);
  }
  return {
    ok: true,
    msg: `${otherC?.nameTR || otherId} ile ${removed.resource.toUpperCase()} sözleşmesi feshedildi.`,
  };
}

export function generateAdvisorReport(state: GameState, countryId: string, lang: Language): AdvisorReport {
  const c = state.countries[countryId];
  if (!c) {
    return { statusColor: 'emerald', headline: '', recommendations: [] };
  }
  const budget = computeMonthlyBudget(state, c);
  const recs: AdvisorRecommendation[] = [];

  let statusColor: 'emerald' | 'amber' | 'rose' = 'emerald';
  let headline =
    lang === 'tr'
      ? `Bütçe Dengeli (+${budget.net.toLocaleString()} ${c.currencyCode}/ay). Enflasyon %${c.economy.inflation.toFixed(1)}.`
      : `Budget Healthy (+${budget.net.toLocaleString()} ${c.currencyCode}/mo). Inflation ${c.economy.inflation.toFixed(1)}%.`;

  if (budget.net < 0 || c.economy.inflation > 35 || c.economy.resources.food < 20) {
    statusColor = budget.net < -1500 || c.economy.inflation > 80 || c.economy.resources.food <= 0 ? 'rose' : 'amber';
    headline =
      lang === 'tr'
        ? `Mali Uyarı: Aylık fark ${budget.net.toLocaleString()} ${c.currencyCode}, Enflasyon %${c.economy.inflation.toFixed(1)}, Gıda ${c.economy.resources.food}.`
        : `Fiscal Warning: Net ${budget.net.toLocaleString()} ${c.currencyCode}/mo, Inflation ${c.economy.inflation.toFixed(1)}%.`;
  }

  if (budget.net < 0 && c.economy.taxRate < 38) {
    recs.push({
      id: 'adv_tax',
      label: lang === 'tr' ? 'Vergiyi %32 seviyesine çıkar' : 'Raise tax rate to 32%',
      impact: lang === 'tr' ? 'Aylık geliri yaklaşık +%30 artırır' : '+30% monthly tax income',
      apply: (st) => {
        const tc = st.countries[countryId];
        if (tc) tc.economy.taxRate = 32;
      },
    });
  }

  if (c.economy.inflation > 25 && c.economy.interestRate < 22) {
    recs.push({
      id: 'adv_rate',
      label: lang === 'tr' ? 'Politika faizini %22 yap' : 'Raise interest rate to 22%',
      impact: lang === 'tr' ? 'Enflasyon ateşini ve kur sıçramasını frenler' : 'Cools inflation & currency drop',
      apply: (st) => {
        const tc = st.countries[countryId];
        if (tc) tc.economy.interestRate = 22;
      },
    });
  }

  if (c.economy.resources.food < 40) {
    recs.push({
      id: 'adv_farm',
      label: lang === 'tr' ? 'Başkente Tarım Kompleksi kur' : 'Build Agro-Complex in Capital',
      impact: lang === 'tr' ? 'Aylık +45 Yiyecek üretir (kıtlığı önler)' : '+45 Food/mo',
      apply: (st) => {
        const cap = Object.values(st.provinces).find((p) => p.owner === countryId && p.isCapital) ||
          Object.values(st.provinces).find((p) => p.owner === countryId);
        if (cap) constructBuilding(st, countryId, cap.id, 'farm');
      },
    });
  }

  if (recs.length < 3 && budget.net > 1200) {
    recs.push({
      id: 'adv_bank',
      label: lang === 'tr' ? 'Ekonomik büyüme için Ulusal Banka inşa et' : 'Build National Bank',
      impact: lang === 'tr' ? 'Aylık +650 kalıcı gelir' : '+650/mo permanent revenue',
      apply: (st) => {
        const cap = Object.values(st.provinces).find((p) => p.owner === countryId && p.isCapital) ||
          Object.values(st.provinces).find((p) => p.owner === countryId);
        if (cap) constructBuilding(st, countryId, cap.id, 'bank');
      },
    });
  }

  return {
    statusColor,
    headline,
    recommendations: recs.slice(0, 3),
  };
}
