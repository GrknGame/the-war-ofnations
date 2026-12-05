import {
  BUILDINGS,
  MAX_BUILDING_LEVEL,
  RESEARCH_TREE,
  canConstructBuildingInProvince,
  getBuildingUpgradeCost,
} from '../data/factionsAndLore';
import {
  BuildingType,
  Country,
  GameState,
  Language,
  NewsItem,
  ResourceType,
  TradeContract,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryModifiers } from './state';
import { adjustCharacterRelation } from './relations';
import { getLawModifiers } from './governance';
import { WORLD_LAKES, WORLD_RIVERS, getProvinceDamName } from '../data/worldWaterAndDams';
import { getProvinceLogisticsBonus, processIndustrialChainsMonthly } from './industrialEconomy';
import { addCommodityStock, getCommodityStock, initializeInternationalTrade, isBlockedByEmbargo, isMaritimeOilRouteBlocked, validateTradeExportCapacity } from './internationalTrade';
import { advanceResearchMonthly, startAdvancedTechResearch } from './researchAdvanced';
import { computeArmedGroupCountryImpact } from './armedGroups';
import { FUEL_RATE_PRIORITY_CIVILIAN_SCALE, UNIT_COSTS } from './military';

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

export function getCountryProvinces(state: GameState, countryId: string) {
  return Object.values(state.provinces).filter((p) => p.owner === countryId);
}

export function computeMonthlyBudget(state: GameState, country: Country) {
  const mods = getCountryModifiers(state, country);
  const owned = getCountryProvinces(state, country.id);
  const occupiedByMe = Object.values(state.provinces).filter(
    (p) => p.occupiedBy === country.id && p.owner !== country.id
  );
  const atWar = Object.values(state.wars).some(
    (w) => w.attackers.includes(country.id) || w.defenders.includes(country.id)
  );
  const inRecovery = Boolean(country.postWarRecoveryUntilDay && country.postWarRecoveryUntilDay > state.day);

  const leader = state.characters[country.leaderId];
  const leaderFinance = leader ? leader.stats.finance : 25;
  const economistBonus = 1 + (country.cabinet.economistSkill || 20) * 0.004;

  // Base tax from provinces * taxRate * leader/civ/tech modifiers
  let baseTax = 0;
  let buildingRev = 0;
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
    // Enemy-occupied provinces yield no taxes or resources to the defeated owner
    if (p.occupiedBy) continue;

    const loyaltyFactor = 0.45 + (p.loyalty / 100) * 0.55;
    const unrestPenalty = p.unrest ? Math.max(0.25, 1 - p.unrest / 140) : 1;
    const floodMult = p.floodUntilDay && p.floodUntilDay > state.day ? 0.58 : 1.0;
    const logMult = getProvinceLogisticsBonus(state, p);

    // Nüfus ve il gelişmişliği tabanlı dengeli vergi formülü (tüm ülkelerde aynı kural)
    const popFactor = Math.pow(Math.max(10000, p.population || 50000) / 250000, 0.34);
    const devFactor = Math.pow(Math.max(10, p.taxIncome || 20), 0.56) * 2.1;
    const provTax =
      (devFactor + popFactor * 16) *
      (country.economy.taxRate / 22) *
      loyaltyFactor *
      unrestPenalty *
      floodMult *
      (1 + (logMult - 1) * 0.25);
    baseTax += provTax;

    // Raw province resource output + freshwater/river agriculture & fishing boosts
    const nearLake = p.lakeNearId ? WORLD_LAKES.find((l) => l.id === p.lakeNearId) : null;
    const nearRiver = p.riverNearId ? WORLD_RIVERS.find((r) => r.id === p.riverNearId) : null;
    if (p.resource !== 'industry') {
      resProd[p.resource] += p.isCapital ? 10 : 5;
    } else {
      buildingRev += 14;
    }
    if (nearLake) {
      const lakeHealth = state.lakeHealth?.[nearLake.id]?.waterLevel ?? 100;
      const healthScale = Math.max(0.35, lakeHealth / 100);
      resProd.food += Math.round(nearLake.freshwaterBonus * 0.4 * healthScale * floodMult);
      if (nearLake.allowsFishingTrade) {
        buildingRev += Math.round(14 * healthScale);
      }
    }
    if (nearRiver) {
      resProd.food += Math.round(4 * floodMult);
      if (nearRiver.navigable) {
        buildingRev += Math.round(12 * floodMult);
      }
    }

    // Strait tolls
    if (p.strait) {
      straitBonus += 110 * (country.straitsTollMultiplier || 1);
    }

    for (const [bKey, count] of Object.entries(p.buildings || {})) {
      if (!count || count <= 0) continue;
      const bDef = BUILDINGS.find((b) => b.id === bKey);
      if (!bDef) continue;
      if (bDef.monthlyRevenue) buildingRev += bDef.monthlyRevenue * count * logMult * 0.48 * floodMult;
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

  const totalResMult = mods.resourceMult * (1 + leaderFinance * 0.0025);
  for (const k of Object.keys(resProd) as TradableResource[]) {
    resProd[k] = Math.round(resProd[k] * totalResMult);
  }

  const lawMod = getLawModifiers(country);
  const warEconomyDrag = atWar ? Math.max(0.72, 0.92 - (country.warExhaustion || 0) * 0.002) : inRecovery ? 1.02 : 1.0;
  const sanctionFactor = country.sanctionedBy.length > 0 ? Math.max(0.5, 1 - country.sanctionedBy.length * 0.08) : 1;
  const armedImpact = computeArmedGroupCountryImpact(state, country.id);
  const armedDragFactor = Math.max(0.75, 1 - armedImpact.economicPenaltyPct / 100);

  const rawTaxIncome = baseTax * mods.taxMult * lawMod.taxMult * economistBonus * (1 + leaderFinance * 0.003) * warEconomyDrag * sanctionFactor * armedDragFactor;
  const scaledBuildingAndStrait = (buildingRev + straitBonus) * warEconomyDrag * sanctionFactor * armedDragFactor;
  const taxIncome = rawTaxIncome + scaledBuildingAndStrait;

  // Expenses (balanced military, personnel salaries, fuel logistics, state programs & armed-group drag)
  const armies = Object.values(state.armies).filter((a) => a.ownerId === country.id);
  const armyCount = armies.length;
  const totalDeployedTroops = armies.reduce((s, a) => s + (a.manpower || 0), 0);
  const fuelUnitsIntensity = armies.reduce((s, a) => {
    const sp = UNIT_COSTS[a.unitType];
    return s + (sp?.usesFuel ? sp.fuelIntensity : 0);
  }, 0);
  const mobilizationMult =
    country.mobilization === 'general' ? 1.75 : country.mobilization === 'partial' ? 1.32 : 1.0;
  const warMaintMult = atWar ? 1.25 : 1.0;

  // Personel maaşları (kamu görevlileri + mevcut asker/subay maaşı)
  const personnelCost = Math.round(
    (owned.length * 14 + (totalDeployedTroops / 1000) * 10.5) * mobilizationMult
  );
  // Askerî bakım & teçhizat gideri
  const milCost = Math.round(
    (armyCount * 110 + (country.economy.spending.military / 100) * Math.max(95, owned.length * 24)) *
      mobilizationMult *
      warMaintMult
  );
  // Aylık yakıt / lojistik işletim maliyeti (sivil + askeri rafinaj/sevkiyat)
  const baseCivOil = Math.max(1, Math.round(owned.length * 0.4));
  const civilianOilNeed = Number(
    (baseCivOil * (country.economy.militaryFuelPriority ? FUEL_RATE_PRIORITY_CIVILIAN_SCALE : 1)).toFixed(1)
  );
  const fuelCost = Math.round(
    (civilianOilNeed * 6 + fuelUnitsIntensity * (atWar ? 14 : 6)) * Math.max(0.7, (state.globalOilPrice || 78) / 78)
  );

  const welfareCost = Math.round(
    (country.economy.spending.welfare / 100) * Math.max(85, owned.length * 21) * lawMod.welfareCostMult +
      (country.policyState?.subsidyExpenseMonthly || 0)
  );
  const researchCost = Math.round((country.economy.spending.research / 100) * Math.max(65, owned.length * 17));
  const intelCost = Math.round((country.economy.spending.intel / 100) * Math.max(45, owned.length * 13));
  const mediaCostMult = leader?.traits.includes('charismatic_orator') ? 0.7 : 1.0;
  const mediaCost = Math.round((country.mediaControl / 100) * Math.max(35, owned.length * 11) * mediaCostMult);
  const interestPayment = Math.round((country.economy.debt * (country.economy.interestRate / 100)) / 12);
  const veteranCost = country.veteranPensionActive ? Math.round(90 + owned.length * 10) : 0;

  const armsExportIncome = (state.armsContracts || [])
    .filter((ac) => ac.sellerId === country.id && ac.expiresDay > state.day)
    .reduce((s, ac) => s + Math.min(380, ac.monthlyRevenue * 0.45), 0);
  const tradeTariffAndCanal =
    (country.economy.tradeProfile?.tariffRevenueMonthly || 0) * 0.14 +
    (country.economy.tradeProfile?.canalRevenueMonthly || 0) * 0.42;

  const grossBeforeArmedDrag = rawTaxIncome / Math.max(0.5, armedDragFactor) + scaledBuildingAndStrait / Math.max(0.5, armedDragFactor);
  const armedGroupDragCost = Math.max(0, Math.round(grossBeforeArmedDrag - taxIncome));
  const totalExpense =
    personnelCost + milCost + fuelCost + welfareCost + researchCost + intelCost + mediaCost + interestPayment + veteranCost;

  const totalIncome = Math.round(taxIncome + armsExportIncome + tradeTariffAndCanal);

  return {
    income: totalIncome,
    expense: Math.round(totalExpense),
    net: Math.round(totalIncome - totalExpense),
    resProd,
    oilNeed: civilianOilNeed,
    foodNeed: Math.max(10, Math.round(owned.length * 3.8 + armies.length * (atWar ? 4.2 : 3))),
    breakdown: {
      taxIncome: Math.round(rawTaxIncome),
      buildingAndStraitRev: Math.round(scaledBuildingAndStrait),
      tradeIncome: Math.round(armsExportIncome + tradeTariffAndCanal),
      personnelCost,
      milCost,
      fuelCost,
      stateSpendingCost: Math.round(welfareCost + researchCost + intelCost + mediaCost),
      interestAndVetCost: Math.round(interestPayment + veteranCost),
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
        const usdTotal = delivered * c.pricePerUnitUsd;
        const buyerCost = usdTotal * buyer.usdRate * 0.25;
        const sellerGain = usdTotal * seller.usdRate * 0.25;
        buyer.economy.treasury -= Math.round(buyerCost);
        seller.economy.treasury += Math.round(sellerGain);
        if (buyer.economy.tradeProfile) {
          buyer.economy.tradeProfile.totalImportsUsd += Math.round(usdTotal);
        }
        if (seller.economy.tradeProfile) {
          seller.economy.tradeProfile.totalExportsUsd += Math.round(usdTotal);
        }
      }
    }
    activeContracts.push(c);
  }
  state.contracts = activeContracts;

  // Update each country's monthly economy
  for (const country of Object.values(state.countries)) {
    if (country.isExileMode) {
      // Exile monthly stipend from host country
      country.economy.secretTreasury += 650;
      continue;
    }

    const owned = getCountryProvinces(state, country.id);
    if (owned.length === 0) continue;

    const mods = getCountryModifiers(state, country);
    const budget = computeMonthlyBudget(state, country);
    const chainRes = processIndustrialChainsMonthly(state, country);

    country.economy.monthlyIncome = budget.income + chainRes.chainRevenue;
    country.economy.monthlyExpense = budget.expense;
    country.economy.treasury += budget.net + chainRes.chainRevenue;

    // Auto-borrow if negative treasury
    if (country.economy.treasury < 0) {
      const deficit = Math.abs(country.economy.treasury);
      country.economy.debt += deficit;
      country.economy.treasury = 0;
      country.economy.interestRate = Math.min(45, +(country.economy.interestRate + 0.35).toFixed(2));
    }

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
      for (const army of Object.values(state.armies)) {
        if (army.ownerId === country.id && UNIT_COSTS[army.unitType]?.usesFuel) {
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

    // Inflation & Exchange Rate dynamics
    const baseInflDelta =
      mods.inflationDelta / 12 +
      (country.economy.printedMoneyThisYear > 0 ? 1.1 : -0.15) -
      (country.economy.interestRate > 18 ? 0.35 : 0) +
      (country.economy.taxRate < 15 ? 0.15 : 0);

    country.economy.inflation = Math.max(1, Math.min(400, +(country.economy.inflation + baseInflDelta).toFixed(2)));
    // Dynamic USD rate responds to inflation & debt
    const ratePressure = 1 + Math.max(-0.02, (country.economy.inflation - 8) * 0.0025);
    country.usdRate = Math.max(
      country.baseUsdRate * 0.5,
      +(country.usdRate * ratePressure).toFixed(country.baseUsdRate < 5 ? 2 : 1)
    );

    // Advanced Scenario-Gated & TRL 1-9 Research Progress
    advanceResearchMonthly(state, country, news);

    // Public welfare & Yalancı Bahar (False Spring) check!
    const foodShortage = country.economy.resources.food <= 0;
    const priorityRationPenalty = country.economy.militaryFuelPriority ? -0.45 : 0;
    const welfareEffect = (country.economy.spending.welfare - 45) * 0.08;
    const taxHappinessPenalty = (country.economy.taxRate - 25) * 0.14;
    const inflPenalty = (country.economy.inflation - 18) * 0.09;

    const realHappinessDelta = welfareEffect - taxHappinessPenalty - inflPenalty - (foodShortage ? 8 : 0) + priorityRationPenalty;
    if (country.mediaControl >= 75 && !foodShortage && country.economy.inflation < 150) {
      // Censorship masks discontent ("Yalancı Bahar")
      country.stability = Math.max(30, Math.min(100, country.stability + realHappinessDelta * 0.2 + 0.4));
    } else {
      country.stability = Math.max(0, Math.min(100, country.stability + realHappinessDelta));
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
  const currentYear = 1914 + Math.floor(state.day / 365);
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
  c.economy.treasury += amount;
  c.economy.printedMoneyThisYear += amount;
  const ratio = amount / Math.max(10000, c.economy.monthlyIncome * 4);
  const inflJump = Math.max(2.5, Math.min(28, ratio * 12));
  c.economy.inflation = Math.min(400, +(c.economy.inflation + inflJump).toFixed(1));
  c.usdRate = +(c.usdRate * (1 + inflJump * 0.012)).toFixed(2);
  return {
    ok: true,
    msg: `${amount.toLocaleString()} ${c.currencyCode} basıldı. Enflasyon +%${inflJump.toFixed(1)} arttı!`,
  };
}

export function takeLoan(state: GameState, countryId: string, amount: number) {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode) return;
  c.economy.treasury += amount;
  c.economy.debt += amount;
  c.economy.interestRate = Math.min(40, +(c.economy.interestRate + 1.2).toFixed(1));
}

export function repayDebt(state: GameState, countryId: string, amount: number) {
  const c = state.countries[countryId];
  if (!c) return;
  const pay = Math.min(amount, c.economy.debt, c.economy.treasury);
  if (pay <= 0) return;
  c.economy.treasury -= pay;
  c.economy.debt -= pay;
  c.economy.interestRate = Math.max(4, +(c.economy.interestRate - 0.8).toFixed(1));
}

export function constructBuilding(
  state: GameState,
  countryId: string,
  provinceId: number,
  buildingType: BuildingType
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  const bDef = BUILDINGS.find((b) => b.id === buildingType);
  if (!c || !p || !bDef || p.owner !== countryId) return { ok: false, msg: 'Geçersiz şehir veya bina.' };
  if (c.isOppositionMode) return { ok: false, msg: 'Muhalefette inşaat yapılamaz.' };

  const compat = canConstructBuildingInProvince(p, buildingType, c.government);
  if (!compat.ok) {
    return { ok: false, msg: compat.reason || 'Bu ilde bu yapı kurulamaz.' };
  }

  const curLvl = p.buildings[buildingType] || 0;
  const cost = getBuildingUpgradeCost(bDef, curLvl, c.economy.inflation);
  if (c.economy.treasury < cost) {
    return { ok: false, msg: `Yetersiz bütçe (Gerekli: ${cost.toLocaleString()} ${c.currencyCode}).` };
  }
  c.economy.treasury -= cost;
  p.buildings[buildingType] = curLvl + 1;
  if (buildingType === 'fortress') p.fortLevel = (p.fortLevel || 0) + 1;
  if (buildingType === 'dam') {
    if (!p.riverRole) p.riverRole = `${c.id}_upstream`;
    if (!p.damName) p.damName = getProvinceDamName(p);
  }
  if (bDef.loyaltyBonus) p.loyalty = Math.min(100, p.loyalty + bDef.loyaltyBonus);
  const newLvl = p.buildings[buildingType];
  return {
    ok: true,
    msg:
      buildingType === 'dam'
        ? `${p.name} iline ${p.damName} (Sv.${newLvl}/${bDef.maxLevel ?? MAX_BUILDING_LEVEL}) inşa edildi.`
        : `${p.name} şehrine ${bDef.nameTR} (Sv.${newLvl}/${bDef.maxLevel ?? MAX_BUILDING_LEVEL}) kuruldu.`,
  };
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
