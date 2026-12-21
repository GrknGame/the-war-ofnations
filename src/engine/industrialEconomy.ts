import {
  Company,
  CompanyOwnership,
  CompanySector,
  Country,
  GameState,
  NewsItem,
  Province,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';

function makeNews(state: GameState, countryId: string, category: NewsItem['category'], title: string, body: string, isHeadline = false): NewsItem {
  const c = state.countries[countryId];
  const prof = getCountryNewspaperProfile(c);
  return {
    id: `n_ind_${state.day}_${Math.floor(Math.random() * 99999)}`,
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

export function getExportSpecialtyForCountry(country: Country): 'chips' | 'oil' | 'food' | 'steel' | 'machinery' {
  if (country.id === 'TWN' || country.id === 'KOR' || country.id === 'JPN' || country.id === 'USA') return 'chips';
  if (country.id === 'SAU' || country.id === 'RUS' || country.id === 'IRN' || country.id === 'IRQ' || country.id === 'ARE') return 'oil';
  if (country.id === 'DEU' || country.id === 'CHN' || country.id === 'GBR' || country.id === 'FRA') return 'machinery';
  if (country.id === 'TUR' || country.id === 'IND' || country.id === 'ITA') return 'steel';
  if (country.economy.resources.oil > 120) return 'oil';
  if (country.economy.resources.iron > 90) return 'steel';
  return 'food';
}

export function computeCountryLogisticsMetrics(
  state: GameState,
  countryId: string,
  preOwned?: typeof state.provinces[number][]
): {
  logisticsScore: number;
  railCount: number;
  highwayCount: number;
  airportCount: number;
  tradePortCount: number;
  pipelineCount: number;
  disruptedProvinces: number;
} {
  const owned = preOwned ?? Object.values(state.provinces).filter((p) => p.owner === countryId);
  if (owned.length === 0) {
    return { logisticsScore: 40, railCount: 0, highwayCount: 0, airportCount: 0, tradePortCount: 0, pipelineCount: 0, disruptedProvinces: 0 };
  }
  let railCount = 0;
  let highwayCount = 0;
  let airportCount = 0;
  let tradePortCount = 0;
  let pipelineCount = 0;
  let disruptedProvinces = 0;
  let totalProvScore = 0;

  for (const p of owned) {
    const b = p.buildings || {};
    const rail = b.railway || 0;
    const hwy = b.highway || 0;
    const air = b.airport || 0;
    const tport = b.trade_port || 0;
    const pipe = b.pipeline || 0;
    const logHub = b.logistics_hub || 0;
    const bridge = b.bridge_tunnel || 0;
    const cement = b.cement_plant || 0;
    const depot = b.ammo_depot || 0;
    const telecom = b.telecom_tower || 0;
    const timber = b.timber_mill || 0;
    railCount += rail;
    highwayCount += hwy;
    airportCount += air;
    tradePortCount += tport;
    pipelineCount += pipe;

    let provLog =
      32 +
      rail * 14 +
      hwy * 11 +
      air * 12 +
      tport * 13 +
      pipe * 9 +
      logHub * 16 +
      bridge * 12 +
      cement * 6 +
      depot * 7 +
      telecom * 8 +
      timber * 4;
    if (p.occupiedBy && p.occupiedBy !== p.owner) {
      provLog *= 0.45;
      disruptedProvinces += 1;
    }
    if (p.disasterUntilDay && p.disasterUntilDay > state.day) {
      provLog *= 0.65;
      disruptedProvinces += 1;
    }
    totalProvScore += Math.min(100, provLog);
  }

  const c = state.countries[countryId];
  let countryScore = totalProvScore / owned.length;
  if (c && c.sanctionedBy.length > 0) {
    countryScore *= Math.max(0.6, 1 - c.sanctionedBy.length * 0.08);
  }
  if (c && c.completedTechs.includes('res_adm_2')) {
    countryScore += 12;
  }

  return {
    logisticsScore: Math.round(Math.max(15, Math.min(100, countryScore))),
    railCount,
    highwayCount,
    airportCount,
    tradePortCount,
    pipelineCount,
    disruptedProvinces,
  };
}

export function getProvinceLogisticsBonus(state: GameState, prov: Province): number {
  const b = prov.buildings || {};
  let score =
    1.0 +
    (b.railway || 0) * 0.14 +
    (b.highway || 0) * 0.1 +
    (b.airport || 0) * 0.11 +
    (b.trade_port || 0) * 0.12 +
    (b.pipeline || 0) * 0.08 +
    (b.logistics_hub || 0) * 0.18 +
    (b.bridge_tunnel || 0) * 0.12 +
    (b.cement_plant || 0) * 0.05 +
    (b.ammo_depot || 0) * 0.06 +
    (b.telecom_tower || 0) * 0.07 +
    (b.timber_mill || 0) * 0.04;
  if (prov.occupiedBy && prov.occupiedBy !== prov.owner) score *= 0.48;
  if (prov.disasterUntilDay && prov.disasterUntilDay > state.day) score *= 0.68;
  return Math.min(2.35, score);
}

const SECTOR_TEMPLATES: { sector: CompanySector; suffix: string; basePrice: number; defaultOwn: CompanyOwnership; tradeFocus: Company['tradeFocus'] }[] = [
  { sector: 'bank', suffix: 'Merkez & Kalkınma Bankası', basePrice: 120, defaultOwn: 'state', tradeFocus: 'trade_house' },
  { sector: 'oil', suffix: 'Petrolleri A.Ş.', basePrice: 145, defaultOwn: 'state', tradeFocus: 'energy' },
  { sector: 'arms', suffix: 'Savunma Sanayii A.Ş.', basePrice: 110, defaultOwn: 'state', tradeFocus: 'arms' },
  { sector: 'automotive', suffix: 'Otomotiv & Makine', basePrice: 95, defaultOwn: 'private', tradeFocus: 'mining' },
  { sector: 'tech', suffix: 'Teknoloji & Çip Holding', basePrice: 135, defaultOwn: 'private', tradeFocus: 'tech' },
  { sector: 'shipyard', suffix: 'Denizcilik & Lojistik A.Ş.', basePrice: 105, defaultOwn: 'private', tradeFocus: 'shipping' },
];

export function initializeEconomicChainsAndCompanies(state: GameState): void {
  if (!state.globalSupplyHealth) {
    state.globalSupplyHealth = { chips: 88, oil: 85, food: 90, steel: 88, machinery: 86 };
  }
  if (!state.companies) state.companies = [];

  for (const country of Object.values(state.countries)) {
    if (!country.economy.industrialChains) {
      country.economy.industrialChains = {
        steel: Math.round(25 + country.powerScore * 0.15),
        machinery: Math.round(18 + country.powerScore * 0.1),
        fuel: Math.round(country.economy.resources.oil || 0),
        chips: Math.round(10 + (country.completedTechs.length * 4)),
        processedFood: Math.round(40 + (country.economy.resources.food || 0) * 0.2),
        armorHardware: Math.round(12 + country.powerScore * 0.08),
        infantryGear: Math.round(90 + country.powerScore * 0.4),
      };
    }
    if (country.economy.logisticsScore === undefined) {
      country.economy.logisticsScore = computeCountryLogisticsMetrics(state, country.id).logisticsScore;
    }
    const safePow = Number.isFinite(country.powerScore) ? country.powerScore : 20;
    if (!Number.isFinite(country.economy.stockIndexBaseline)) {
      country.economy.stockIndexBaseline = country.id === 'TUR' ? 16000 : 1000 + Math.round(safePow * 2.5);
    }
    if (!Number.isFinite(country.economy.stockIndex)) {
      country.economy.stockIndex = country.economy.stockIndexBaseline;
    }
    if (country.economy.foreignInvestmentAllowed === undefined) {
      country.economy.foreignInvestmentAllowed = country.government === 'republic' || country.government === 'monarchy';
    }
    if (!country.economy.exportSpecialty) {
      country.economy.exportSpecialty = getExportSpecialtyForCountry(country);
    }
    if (country.economy.disasterFund === undefined) {
      country.economy.disasterFund = Math.round(country.economy.treasury * 0.05);
    }

    // Seed companies for major / player countries so stock exchange is immediately active
    const existingCount = state.companies.filter((cp) => cp.countryId === country.id).length;
    if (existingCount === 0 && (country.isPlayer || country.globalRank <= 22)) {
      const shortName = (country.customName || country.nameTR).split(' ')[0];
      for (const tpl of SECTOR_TEMPLATES) {
        const bp = Math.round(tpl.basePrice * (0.75 + Math.min(1.8, country.powerScore / 180)));
        state.companies.push({
          id: `CMP_${country.id}_${tpl.sector}`,
          name: `${shortName} ${tpl.suffix}`,
          countryId: country.id,
          sector: tpl.sector,
          ownership: tpl.defaultOwn,
          sharePrice: bp,
          basePrice: bp,
          prevSharePrice: bp,
          profitMonthly: Math.round(bp * 2.4),
          totalShares: 1000,
          playerShares: 0,
          foreignSharePct: tpl.defaultOwn === 'private' ? 12 : 0,
          subsidized: false,
          foundedDay: 0,
          tradeFocus: tpl.tradeFocus,
          permitted: true,
          taxRatePct: 18,
          foreignBranches: [],
        });
      }
    }
  }
}

export function processIndustrialChainsMonthly(
  state: GameState,
  country: Country,
  preOwned?: typeof state.provinces[number][]
): {
  chainRevenue: number;
  electricitySupply: number;
  electricityDemand: number;
  logisticsScore: number;
} {
  if (!country.economy.industrialChains) {
    country.economy.industrialChains = {
      steel: 140,
      machinery: 90,
      fuel: Math.round(country.economy.resources.oil || 80),
      chips: 45,
      processedFood: 160,
      armorHardware: 55,
      infantryGear: 160,
    };
  }
  if (country.economy.industrialChains.infantryGear === undefined) {
    country.economy.industrialChains.infantryGear = 160;
  }
  const chains = country.economy.industrialChains;
  const flow: Record<keyof typeof chains, { produced: number; consumed: number }> = {
    steel: { produced: 0, consumed: 0 },
    machinery: { produced: 0, consumed: 0 },
    fuel: { produced: 0, consumed: 0 },
    chips: { produced: 0, consumed: 0 },
    processedFood: { produced: 0, consumed: 0 },
    armorHardware: { produced: 0, consumed: 0 },
    infantryGear: { produced: 0, consumed: 0 },
  };
  const ownedProvs = preOwned ?? Object.values(state.provinces).filter((p) => p.owner === country.id);
  const metrics = computeCountryLogisticsMetrics(state, country.id, ownedProvs);
  country.economy.logisticsScore = metrics.logisticsScore;

  let steelMills = 0;
  let machineryPlants = 0;
  let tankPlants = 0;
  let chipFabs = 0;
  let refineries = 0;
  let farms = 0;
  let agroProcessing = 0;
  let highlandDairy = 0;
  let dams = 0;
  let thermalPlants = 0;
  let renewablePlants = 0;
  let nuclearPlants = 0;
  let armsFactories = 0;

  for (const p of ownedProvs) {
    const b = p.buildings || {};
    steelMills += b.steel_mill || 0;
    machineryPlants += b.machinery_plant || 0;
    tankPlants += b.tank_plant || 0;
    chipFabs += b.chip_fab || 0;
    refineries += b.oil_refinery || 0;
    farms += b.farm || 0;
    agroProcessing += b.agro_processing || 0;
    highlandDairy += b.highland_dairy || 0;
    dams += b.dam || 0;
    thermalPlants += b.thermal_plant || 0;
    renewablePlants += b.renewable_plant || 0;
    nuclearPlants += b.nuclear_plant || 0;
    armsFactories += b.arms_factory || 0;
  }

  const logisticsFactor = 0.45 + (metrics.logisticsScore / 100) * 0.85;
  const electricitySupply = Math.round(
    80 +
      dams * 85 +
      thermalPlants * 95 +
      renewablePlants * 75 +
      nuclearPlants * 280 +
      refineries * 24 +
      (country.economy.resources.coal || 0) * 0.8 +
      ownedProvs.length * 10
  );
  const electricityDemand = Math.round(
    45 + steelMills * 22 + machineryPlants * 26 + tankPlants * 30 + chipFabs * 34 + refineries * 15 + agroProcessing * 8
  );
  country.economy.electricitySupply = electricitySupply;
  country.economy.electricityDemand = electricityDemand;

  const powerRatio = electricityDemand > 0 ? Math.min(1.1, Math.max(0.35, electricitySupply / electricityDemand)) : 1;
  const workersMood = country.socialClasses?.workers?.happiness ?? 55;
  const laborFactor = 0.72 + (workersMood / 100) * 0.4;
  const globalHealth = state.globalSupplyHealth || { chips: 88, oil: 85, food: 90, steel: 88, machinery: 86 };
  const chipSupplyFactor = Math.max(0.55, globalHealth.chips / 100);
  const taxActivityDrag =
    country.economy.taxRate > 26
      ? Math.max(0.55, 1 - Math.pow((country.economy.taxRate - 26) / 29, 1.25) * 0.42)
      : 1.0;
  const eff = logisticsFactor * powerRatio * laborFactor * taxActivityDrag;

  let chainRevenue = 0;

  // 1. Iron + Coal -> Steel (only built mills produce bonus chain revenue)
  const steelCap = steelMills * 12;
  const ironAvail = country.economy.resources.iron || 0;
  const coalAvail = country.economy.resources.coal || 0;
  const steelRuns = Math.min(steelCap, Math.floor(ironAvail * 0.28), Math.floor(coalAvail * 0.25));
  if (steelRuns > 0) {
    country.economy.resources.iron = Math.max(0, ironAvail - steelRuns * 0.9);
    country.economy.resources.coal = Math.max(0, coalAvail - steelRuns * 0.8);
    const steelOut = Math.round(steelRuns * 1.35 * eff);
    chains.steel = Math.min(5000, chains.steel + steelOut);
    flow.steel.produced += steelOut;
    chainRevenue += Math.min(48, steelOut * 0.85);
  }

  // 2. Steel + Oil -> Machinery
  const machCap = machineryPlants * 10;
  const machRuns = Math.min(machCap, Math.floor(chains.steel * 0.35));
  if (machRuns > 0 && (country.economy.resources.oil || 0) >= machRuns * 0.4) {
    chains.steel = Math.max(0, chains.steel - machRuns);
    flow.steel.consumed += machRuns;
    const oilUsed = Math.round(machRuns * 0.4);
    country.economy.resources.oil = Math.max(0, country.economy.resources.oil - machRuns * 0.4);
    flow.fuel.consumed += oilUsed;
    const machOut = Math.round(machRuns * 1.2 * eff * (0.85 + 0.15 * chipSupplyFactor));
    chains.machinery = Math.min(4000, chains.machinery + machOut);
    flow.machinery.produced += machOut;
    chainRevenue += Math.min(62, machOut * 1.45);
  }

  // 3. Machinery + Steel -> Armor / Military Hardware
  const tankCap = tankPlants * 8;
  const tankRuns = Math.min(tankCap, Math.floor(chains.machinery * 0.4), Math.floor(chains.steel * 0.3));
  if (tankRuns > 0) {
    chains.machinery = Math.max(0, chains.machinery - tankRuns);
    chains.steel = Math.max(0, chains.steel - tankRuns);
    flow.machinery.consumed += tankRuns;
    flow.steel.consumed += tankRuns;
    const armorOut = Math.round(tankRuns * 1.15 * eff);
    chains.armorHardware = Math.min(3000, chains.armorHardware + armorOut);
    flow.armorHardware.produced += armorOut;
    chainRevenue += Math.min(55, armorOut * 1.9);
  }

  // 3b. Steel -> Infantry Weapons & Gear (from Arms Factories)
  const gearCap = armsFactories * 14;
  const gearRuns = Math.min(gearCap, Math.floor(chains.steel * 0.35));
  if (gearRuns > 0) {
    const steelForGear = Math.max(1, Math.round(gearRuns * 0.5));
    chains.steel = Math.max(0, chains.steel - steelForGear);
    flow.steel.consumed += steelForGear;
    const gearOut = Math.round(gearRuns * 1.35 * eff);
    chains.infantryGear = Math.min(5000, chains.infantryGear + gearOut);
    flow.infantryGear.produced += gearOut;
    chainRevenue += Math.min(38, gearOut * 0.7);
  }

  // 4. Refineries add net fuel yield directly to unified national oil/fuel stock
  if (refineries > 0 || metrics.pipelineCount > 0) {
    const netRefineGain = Math.round((refineries * 4 + metrics.pipelineCount * 2) * eff);
    country.economy.resources.oil = Math.max(0, Math.round((country.economy.resources.oil || 0) + netRefineGain));
    flow.fuel.produced += netRefineGain;
  }
  const syncedFuel = Math.round(country.economy.resources.oil || 0);
  country.economy.fuelReserve = syncedFuel;
  chains.fuel = syncedFuel;

  // 5. Lithium + Uranium -> Microchips
  const chipCap = Math.max(0, chipFabs * 9 + (country.completedTechs.includes('res_int_2') ? 3 : 0));
  const chipRuns = Math.min(chipCap, Math.floor((country.economy.resources.lithium || 0) * 0.45));
  if (chipRuns > 0) {
    country.economy.resources.lithium = Math.max(0, country.economy.resources.lithium - chipRuns * 0.7);
    const chipOut = Math.round(chipRuns * 1.25 * eff);
    chains.chips = Math.min(3000, chains.chips + chipOut);
    flow.chips.produced += chipOut;
  }

  // 6. Food -> Processed Food (bonus revenue strictly from built agro-processing facilities)
  const foodCap = agroProcessing * 14 + highlandDairy * 6 + Math.max(0, farms * 4);
  const foodRuns = Math.min(foodCap, Math.floor((country.economy.resources.food || 0) * 0.22));
  if (foodRuns > 0) {
    country.economy.resources.food = Math.max(0, country.economy.resources.food - foodRuns * 0.45);
    const pfOut = Math.round(foodRuns * 1.3 * eff);
    chains.processedFood = Math.min(6000, chains.processedFood + pfOut);
    flow.processedFood.produced += pfOut;
    if (agroProcessing > 0) {
      chainRevenue += Math.min(32, Math.round(pfOut * 0.5));
    }
  }

  country.economy.industrialChainFlow = flow;

  const cappedChainRev = Math.min(180, Math.round(chainRevenue));
  if (country.economy.industrialChainRevBaseline === undefined) {
    country.economy.industrialChainRevBaseline = cappedChainRev;
  }
  country.economy.industrialChainRevMonthly = Math.max(0, cappedChainRev - country.economy.industrialChainRevBaseline);

  return {
    chainRevenue: cappedChainRev,
    electricitySupply,
    electricityDemand,
    logisticsScore: metrics.logisticsScore,
  };
}

export function processStockMarketMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  initializeEconomicChainsAndCompanies(state);
  const companies = state.companies || [];
  const health = state.globalSupplyHealth!;

  // 1. Update Global Economic Interdependence health from wars/sanctions/disasters
  const activeWars = Object.values(state.wars);
  const majorCountriesAtWar = new Set<string>();
  for (const w of activeWars) {
    for (const id of [...w.attackers, ...w.defenders]) majorCountriesAtWar.add(id);
  }

  let chipShock = 0;
  let oilShock = 0;
  let foodShock = 0;
  let steelShock = 0;
  let machShock = 0;

  for (const c of Object.values(state.countries)) {
    if (c.globalRank > 25 && !c.isPlayer) continue;
    const isHit = majorCountriesAtWar.has(c.id) || c.sanctionedBy.length >= 2 || c.stability < 32;
    if (!isHit) continue;
    const spec = c.economy.exportSpecialty || getExportSpecialtyForCountry(c);
    const weight = c.globalRank <= 5 ? 9 : c.globalRank <= 15 ? 5 : 3;
    if (spec === 'chips') chipShock += weight;
    if (spec === 'oil') oilShock += weight;
    if (spec === 'food') foodShock += weight;
    if (spec === 'steel') steelShock += weight;
    if (spec === 'machinery') machShock += weight;
  }

  health.chips = Math.max(30, Math.min(100, Math.round(health.chips * 0.7 + (95 - chipShock) * 0.3)));
  health.oil = Math.max(30, Math.min(100, Math.round(health.oil * 0.7 + (95 - oilShock) * 0.3)));
  health.food = Math.max(35, Math.min(100, Math.round(health.food * 0.7 + (96 - foodShock) * 0.3)));
  health.steel = Math.max(35, Math.min(100, Math.round(health.steel * 0.7 + (95 - steelShock) * 0.3)));
  health.machinery = Math.max(35, Math.min(100, Math.round(health.machinery * 0.7 + (94 - machShock) * 0.3)));

  if (chipShock >= 12 && Math.random() < 0.35) {
    news.push(
      makeNews(
        state,
        state.playerCountryId,
        'economy',
        'Küresel Çip & Tedarik Zinciri Şoku',
        `Önde gelen teknoloji üreticilerindeki savaş ve yaptırımlar küresel çip arzını %${health.chips} seviyesine düşürdü; sanayi üretimi pahalanıyor.`,
        true
      )
    );
  }

  // 2. Update individual companies and country stock index
  const countrySumByCountry: Record<string, { sum: number; count: number }> = {};
  const stockDividendByCountry: Record<string, number> = {};
  for (const country of Object.values(state.countries)) {
    country.economy.stockDividendMonthly = 0;
  }

  for (const cmp of companies) {
    const c = state.countries[cmp.countryId];
    if (!c) continue;
    cmp.prevSharePrice = cmp.sharePrice;

    const inWar = Object.values(c.relations).some((r) => r.atWar);
    const occupiedRatio = (() => {
      const owned = Object.values(state.provinces).filter((p) => p.owner === c.id);
      if (owned.length === 0) return 0;
      const occ = owned.filter((p) => p.occupiedBy && p.occupiedBy !== c.id).length;
      return occ / owned.length;
    })();
    const logisticsFactor = (c.economy.logisticsScore ?? 60) / 70;
    // Mean-reverting unbiased market walk so share prices stay steady without wars, subsidies, or investments
    const meanRev = ((cmp.basePrice - cmp.sharePrice) / Math.max(10, cmp.basePrice)) * 0.14;
    let deltaPct =
      (c.stability - 60) * 0.0008 +
      (logisticsFactor - 0.95) * 0.015 +
      meanRev +
      (Math.random() - 0.5) * 0.04;

    if (cmp.sector === 'arms') {
      if (inWar) deltaPct += 0.11;
      if ((state.armsContracts || []).some((ac) => ac.sellerId === cmp.countryId)) deltaPct += 0.04;
    } else if (cmp.sector === 'oil') {
      if (c.economy.resources.oil > 120) deltaPct += 0.045;
      if (health.oil < 70) deltaPct += 0.05;
    } else if (cmp.sector === 'tech') {
      deltaPct += (health.chips / 100 - 0.8) * 0.18;
    } else if (cmp.sector === 'bank') {
      deltaPct -= (c.economy.inflation - 10) * 0.003;
    }

    if (c.sanctionedBy.length > 0) {
      deltaPct -= 0.035 * Math.min(4, c.sanctionedBy.length);
    }
    if (occupiedRatio > 0.1) {
      deltaPct -= occupiedRatio * 0.25;
    }
    if (cmp.subsidized) {
      deltaPct += 0.025;
      if (c.isPlayer) {
        stockDividendByCountry[c.id] = (stockDividendByCountry[c.id] || 0) - 220;
      }
    }

    if (cmp.permitted === false) {
      deltaPct -= 0.08;
    }
    const taxDrag = ((cmp.taxRatePct ?? 18) - 18) * 0.002;
    deltaPct -= taxDrag;

    // Foreign branches yield profit or shrink sharply when host country is in political crisis or war
    let branchIncome = 0;
    if (cmp.foreignBranches && cmp.foreignBranches.length > 0) {
      for (const br of cmp.foreignBranches) {
        const host = state.countries[br.hostCountryId];
        if (!host) continue;
        const hostInWar = Object.values(host.relations).some((r) => r.atWar);
        const hostCrisis = host.stability < 38 || host.legitimacy < 35 || hostInWar || host.unrest > 55;
        if (hostCrisis) {
          br.monthlyIncome = Math.round(br.investedUsd * 0.015);
          deltaPct -= 0.025;
        } else {
          br.monthlyIncome = Math.round(br.investedUsd * (0.065 + (host.stability - 50) * 0.001));
          deltaPct += 0.012;
        }
        branchIncome += br.monthlyIncome;
      }
    }

    cmp.sharePrice = Math.max(12, Math.min(cmp.basePrice * 4.5, Number((cmp.sharePrice * (1 + deltaPct)).toFixed(1))));
    const baseProfit = Math.round((cmp.sharePrice - cmp.basePrice * 0.55) * (cmp.ownership === 'state' ? 5.2 : 3.4) * logisticsFactor);
    cmp.profitMonthly = (cmp.permitted === false ? 0 : baseProfit) + branchIncome;
    const taxIncome = Math.min(85, Math.max(0, Math.round(cmp.profitMonthly * ((cmp.taxRatePct ?? 18) / 100) * 0.25)));

    // Only award stock dividends for shares actually owned by the player, newly founded companies, or active foreign branches
    // (Pre-existing Day 0 state/private corporate bases are already reflected in base tax income.)
    if (branchIncome > 0) {
      stockDividendByCountry[c.id] = (stockDividendByCountry[c.id] || 0) + Math.min(110, Math.round(branchIncome * 0.25));
    }
    if (cmp.playerShares > 0 && c.isPlayer) {
      stockDividendByCountry[c.id] =
        (stockDividendByCountry[c.id] || 0) +
        Math.min(110, Math.round((cmp.playerShares / cmp.totalShares) * Math.max(0, cmp.profitMonthly) * 0.14));
    } else if (cmp.foundedDay > 0 && cmp.ownership === 'state' && c.economy.treasury !== undefined) {
      stockDividendByCountry[c.id] =
        (stockDividendByCountry[c.id] || 0) + Math.min(95, Math.round(Math.max(0, cmp.profitMonthly) * 0.08) + taxIncome);
    }

    // Bankruptcy or foreign buyout risk
    if (cmp.sharePrice <= 18 && cmp.ownership !== 'state') {
      cmp.profitMonthly = -Math.abs(cmp.profitMonthly);
      if (c.economy.foreignInvestmentAllowed && cmp.foreignSharePct < 65) {
        cmp.ownership = 'foreign';
        cmp.foreignSharePct = 60;
        cmp.sharePrice = Math.max(24, cmp.sharePrice + 8);
        if (c.isPlayer) {
          news.push(
            makeNews(
              state,
              c.id,
              'economy',
              `Borsa Şoku: ${cmp.name} Yabancı Sermayeye Geçti`,
              `Sert değer kaybı sonrası ${cmp.name} hisselerinin çoğunluğu yabancı yatırımcılar tarafından satın alındı.`
            )
          );
        }
      }
    }

    if (!countrySumByCountry[c.id]) countrySumByCountry[c.id] = { sum: 0, count: 0 };
    countrySumByCountry[c.id].sum += (cmp.sharePrice / cmp.basePrice) * 1000;
    countrySumByCountry[c.id].count += 1;
  }

  for (const [cid, data] of Object.entries(countrySumByCountry)) {
    const c = state.countries[cid];
    if (c && data.count > 0) {
      const safePow = Number.isFinite(c.powerScore) ? c.powerScore : 20;
      const baseline = Number.isFinite(c.economy.stockIndexBaseline) ? (c.economy.stockIndexBaseline as number) : (cid === 'TUR' ? 16000 : 1000 + Math.round(safePow * 2.5));
      c.economy.stockIndexBaseline = baseline;
      c.economy.stockIndex = Math.round((baseline * (data.sum / Math.max(1, data.count))) / 1000);
    }
  }
  for (const [cid, divVal] of Object.entries(stockDividendByCountry)) {
    const c = state.countries[cid];
    if (c) {
      c.economy.stockDividendMonthly = Math.max(-120, Math.min(110, Math.round(divVal * 0.18)));
    }
  }

  return news;
}

export function foundCompany(
  state: GameState,
  countryId: string,
  name: string,
  sector: CompanySector,
  ownership: CompanyOwnership
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cost = ownership === 'state' ? 8500 : 4800;
  if (c.economy.treasury < cost) return { ok: false, msg: `En az ${cost} hazine gerekiyor.` };
  c.economy.treasury -= cost;
  if (!state.companies) state.companies = [];

  const basePrice = 90 + Math.round(c.powerScore * 0.18);
  const tradeFocusMap: Record<CompanySector, Company['tradeFocus']> = {
    bank: 'trade_house',
    oil: 'energy',
    arms: 'arms',
    automotive: 'mining',
    tech: 'tech',
    aviation: 'shipping',
    shipyard: 'shipping',
    food: 'food',
  };
  const cmp: Company = {
    id: `CMP_${countryId}_${sector}_${Date.now()}`,
    name: name.trim() || `${c.nameTR} ${sector.toUpperCase()} A.Ş.`,
    countryId,
    sector,
    ownership,
    sharePrice: basePrice,
    basePrice,
    prevSharePrice: basePrice,
    profitMonthly: Math.round(basePrice * 2.5),
    totalShares: 1000,
    playerShares: ownership === 'state' ? 600 : 250,
    foreignSharePct: ownership === 'foreign' ? 55 : 0,
    subsidized: false,
    foundedDay: state.day,
    tradeFocus: tradeFocusMap[sector],
    permitted: true,
    taxRatePct: 18,
    foreignBranches: [],
  };
  state.companies.push(cmp);
  state.news.unshift(
    makeNews(state, countryId, 'economy', `Yeni Stratejik Şirket: ${cmp.name}`, `${c.nameTR} borsasında ${cmp.name} faaliyete geçti.`)
  );
  return { ok: true, msg: `${cmp.name} kuruldu ve borsaya kote edildi.` };
}

export function buyCompanyShares(
  state: GameState,
  buyerCountryId: string,
  companyId: string,
  shares = 100
): { ok: boolean; msg: string } {
  const buyer = state.countries[buyerCountryId];
  const cmp = (state.companies || []).find((x) => x.id === companyId);
  if (!buyer || !cmp) return { ok: false, msg: 'Şirket bulunamadı.' };
  const target = state.countries[cmp.countryId];
  if (cmp.countryId !== buyerCountryId && !target?.economy.foreignInvestmentAllowed) {
    return { ok: false, msg: `${target?.nameTR || 'Bu ülke'} yabancı hisse alımını yasakladı.` };
  }
  const cost = Math.round(cmp.sharePrice * (shares / 10));
  if (buyer.economy.treasury < cost) return { ok: false, msg: `${cost} hazine gerekiyor.` };
  buyer.economy.treasury -= cost;

  if (cmp.countryId === buyerCountryId) {
    cmp.playerShares = Math.min(cmp.totalShares, cmp.playerShares + shares);
  } else {
    cmp.foreignSharePct = Math.min(100, cmp.foreignSharePct + Math.round((shares / cmp.totalShares) * 100));
    if (cmp.foreignSharePct >= 51) cmp.ownership = 'foreign';
  }
  cmp.sharePrice = Number((cmp.sharePrice * 1.04).toFixed(1));
  return { ok: true, msg: `${cmp.name} şirketinden ${shares} lot hisse alındı (${cost}).` };
}

export function sellCompanyShares(
  state: GameState,
  countryId: string,
  companyId: string,
  shares = 100
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const cmp = (state.companies || []).find((x) => x.id === companyId);
  if (!c || !cmp || cmp.countryId !== countryId) return { ok: false, msg: 'Şirket bulunamadı.' };
  const sellAmt = Math.min(shares, cmp.playerShares);
  if (sellAmt <= 0) return { ok: false, msg: 'Satılacak devlet/oyuncu hissesi yok.' };
  const gain = Math.round(cmp.sharePrice * (sellAmt / 10));
  cmp.playerShares -= sellAmt;
  c.economy.treasury += gain;
  cmp.sharePrice = Math.max(15, Number((cmp.sharePrice * 0.96).toFixed(1)));
  return { ok: true, msg: `${cmp.name} hisselerinden ${sellAmt} lot satıldı (+${gain}).` };
}

export function changeCompanyOwnership(
  state: GameState,
  countryId: string,
  companyId: string,
  mode: 'privatize' | 'nationalize'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const cmp = (state.companies || []).find((x) => x.id === companyId);
  if (!c || !cmp || cmp.countryId !== countryId) return { ok: false, msg: 'Şirket bulunamadı.' };

  if (mode === 'privatize') {
    if (cmp.ownership === 'private') return { ok: false, msg: 'Şirket zaten özel sektörde.' };
    const proceeds = Math.round(cmp.sharePrice * 32);
    c.economy.treasury += proceeds;
    cmp.ownership = 'private';
    cmp.playerShares = Math.min(cmp.playerShares, 200);
    if (c.socialClasses?.business) c.socialClasses.business.happiness = Math.min(100, c.socialClasses.business.happiness + 6);
    if (c.socialClasses?.workers) c.socialClasses.workers.happiness = Math.max(0, c.socialClasses.workers.happiness - 4);
    return { ok: true, msg: `${cmp.name} özelleştirildi (+${proceeds} hazine).` };
  } else {
    if (cmp.ownership === 'state') return { ok: false, msg: 'Şirket zaten kamu kontrolünde.' };
    const cost = Math.round(cmp.sharePrice * 38);
    if (c.economy.treasury < cost) return { ok: false, msg: `Kamulaştırma için ${cost} hazine gerekiyor.` };
    c.economy.treasury -= cost;
    cmp.ownership = 'state';
    cmp.foreignSharePct = 0;
    cmp.playerShares = 700;
    if (c.socialClasses?.workers) c.socialClasses.workers.happiness = Math.min(100, c.socialClasses.workers.happiness + 5);
    if (c.socialClasses?.business) c.socialClasses.business.happiness = Math.max(0, c.socialClasses.business.happiness - 6);
    return { ok: true, msg: `${cmp.name} kamulaştırıldı (-${cost} hazine).` };
  }
}

export function toggleCompanySubsidy(state: GameState, countryId: string, companyId: string): { ok: boolean; msg: string } {
  const cmp = (state.companies || []).find((x) => x.id === companyId && x.countryId === countryId);
  if (!cmp) return { ok: false, msg: 'Şirket bulunamadı.' };
  cmp.subsidized = !cmp.subsidized;
  return { ok: true, msg: cmp.subsidized ? `${cmp.name} stratejik sübvansiyon kapsamına alındı.` : `${cmp.name} sübvansiyonu durduruldu.` };
}

export function toggleForeignInvestmentPolicy(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  c.economy.foreignInvestmentAllowed = !c.economy.foreignInvestmentAllowed;
  return {
    ok: true,
    msg: c.economy.foreignInvestmentAllowed
      ? 'Yabancı yatırımcıların borsada şirket hissesi almasına izin verildi.'
      : 'Stratejik şirketlerde yabancı sermaye alımı durduruldu.',
  };
}
