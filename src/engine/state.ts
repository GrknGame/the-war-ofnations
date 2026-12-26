import {
  BUILDINGS,
  COUNTRY_FACTION_PROFILES,
  GOVERNMENTS,
  HISTORICAL_CHARACTERS,
  LEADER_TRAITS,
  REGIONAL_FACTION_TEMPLATES,
  RELIGIONS,
  RESEARCH_TREE,
  canConstructBuildingInProvince,
  getScenarioCountryMeta,
} from '../data/factionsAndLore';
import {
  getDefaultPeopleForCountry,
  getPeopleById,
  getPeopleLegacyCiv,
} from '../data/peoplesCatalog';
import { initializeWaterAndStraits } from './waterControl';
import { initializeWeaponInventories } from './warfareAdvanced';
import { applyProvincePopulationCatalog } from '../data/provincePopulation';
import {
  ArmyUnit,
  BuildingType,
  Character,
  Country,
  Faction,
  GameState,
  GovernmentType,
  PortraitDNA,
  Province,
  ResourceType,
  ScenarioId,
  StatBlock,
  UnitType,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { generateRandomDNA } from '../visuals/portrait';
import { assignRealDamNamesToProvinces } from '../data/worldWaterAndDams';
import { initializeEconomicChainsAndCompanies } from './industrialEconomy';
import { initializeInternationalTrade } from './internationalTrade';
import { initializeAIPersonalitiesAndMemory } from './worldSystems';
import { initializeArmedGroups } from './armedGroups';
import { injectSpecialStatesIntoState } from '../data/specialStatesCatalog';
import { initStatelessOrgCountryAndState } from './statelessOrg';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getRealCountryParties,
  getScenarioRealLeaderName,
  randomizePartiesOnPoliticalShift,
} from '../data/politicalParties';
import { getRealLeaderFamily, FamilyRelativeDef } from '../data/realLeaderFamilies';
import { loadSavedMapLabels } from '../network/mapLabelsApi';
import { initializeGovernanceForCountry } from './governance';
import { SCENARIO_COUNTRY_RD_PROFILES } from '../data/techCatalog';
import { ensureCountryResearchSystem } from './researchAdvanced';
import { ensurePortAnchorsOnState, hasWaterPortCapability } from './navalAnchors';
import { getCurrencySpecForMeta } from '../data/currencyData';
import { getCentralBankSeed } from '../data/centralBankData';
import { ensureCentralBankState } from './centralBank';
import { computeMonthlyBudget } from './economy';
import { getScenarioYearFromState } from './construction';
import { ensureMunicipalitiesInitialized, ensurePartyAlliances } from './municipalitiesAndAlliances';

export interface WorldMapCountryMeta {
  iso3: string;
  iso2: string;
  rank: number;
  nameTR: string;
  nameEN: string;
  capital: string;
  population: number;
  areaKm2: number;
  currencyCode: string;
  currencyName: string;
  usdRate: number;
  region: string;
  civ: string;
  rel: string;
  gov: GovernmentType;
  color: string;
  labelX?: number;
  labelY?: number;
}

export interface WorldMapRaw {
  width: number;
  height: number;
  countries: WorldMapCountryMeta[];
  countryPolygons: Record<string, number[][][]>;
  provinces: Array<{
    id: number;
    code: string;
    name: string;
    core: string;
    owner: string;
    isCapital: boolean;
    cx: number;
    cy: number;
    labelX?: number;
    labelY?: number;
    poly: number[][];
    polys?: number[][][];
    population: number;
    taxIncome: number;
    resource: ResourceType;
    terrain: Province['terrain'];
    loyalty: number;
    assimilation: number;
    victoryPoints: number;
    strait: string | null;
    riverRole: string | null;
    neighbors: number[];
  }>;
}

export interface CustomExtendedRelative {
  relation: 'uncle_paternal' | 'aunt_paternal' | 'uncle_maternal' | 'aunt_maternal';
  name: string;
  age: number;
  isAlive: boolean;
}

export interface CustomAncestryOptions {
  enabled: boolean;
  fatherName?: string;
  fatherAge?: number;
  fatherAlive?: boolean;
  motherName?: string;
  motherAge?: number;
  motherAlive?: boolean;
  paternalGrandfatherName?: string;
  paternalGrandmotherName?: string;
  maternalGrandfatherName?: string;
  maternalGrandmotherName?: string;
  extendedRelatives?: CustomExtendedRelative[];
}

export interface GameSetupOptions {
  scenarioId: ScenarioId;
  countryId: string;
  useHistoricalLeader: boolean;
  customCountryName?: string;
  customPartyName?: string;
  partyMode?: 'existing' | 'new';
  selectedExistingPartyId?: string;
  leaderName?: string;
  leaderAge?: number;
  gender?: 'male' | 'female';
  civilizationId?: string;
  peopleId?: string;
  religionId: string;
  government: GovernmentType;
  traits: string[];
  dna: PortraitDNA;
  customLeaderImageUrl?: string;
  leaderPortraitPreset?: string;
  customAncestry?: CustomAncestryOptions;
  startAsOpposition?: boolean;
  startAsSectLeader?: boolean;
  orgKind?: 'sect' | 'org';
  orgName?: string;
  orgColor?: string;
  orgBio?: string;
  orgDoctrine?: 'orthodox' | 'reformist' | 'militant' | 'secretive' | 'humanitarian';
  orgTraits?: string[];
  orgStarterEdicts?: Record<string, boolean>;
  preferredMapMode?: 'flat' | 'globe';
  isMultiplayer?: boolean;
  roomCode?: string;
  extraPlayerCountries?: Array<{
    countryId: string;
    leaderName?: string;
    customCountryName?: string;
    government?: GovernmentType;
  }>;
}

let cachedMapData: WorldMapRaw | null = null;

export async function loadWorldMapData(): Promise<WorldMapRaw> {
  if (cachedMapData) return cachedMapData;
  const res = await fetch('/data/world_map.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('Dünya haritası verisi yüklenemedi.');
  const raw = (await res.json()) as WorldMapRaw;
  const saved = await loadSavedMapLabels();
  for (const c of raw.countries) {
    const ov = saved.countries[c.iso3];
    if (ov) {
      c.labelX = ov.x;
      c.labelY = ov.y;
    }
  }
  for (const p of raw.provinces) {
    const ov = saved.provinces[p.id];
    if (ov) {
      p.labelX = ov.x;
      p.labelY = ov.y;
    }
  }
  cachedMapData = raw;
  return cachedMapData;
}

export function getCountryModifiers(state: GameState, country: Country) {
  const people = getPeopleById(
    country.peopleId ||
      country.civilizationId ||
      getDefaultPeopleForCountry(country.id, country.region, country.civilizationId).id
  );
  const rel = RELIGIONS.find((r) => r.id === country.religionId);
  const gov = GOVERNMENTS.find((g) => g.id === country.government);

  let taxMult = 1;
  let researchMult = 1;
  let militaryPower = 1;
  let moraleBonus = 0;
  let diplomacyBonus = 0;
  let stabilityBonus = 0;
  let inflationDelta = 0;
  let assimilationMult = 1;
  let resourceMult = 1;

  if (people?.effects) {
    const pe = people.effects;
    if (pe.taxMult) taxMult *= pe.taxMult;
    if (pe.researchMult) researchMult *= pe.researchMult;
    if (pe.militaryPower) militaryPower *= pe.militaryPower;
    if (pe.resourceMult) resourceMult *= pe.resourceMult;
    if (pe.assimilationMult) assimilationMult *= pe.assimilationMult;
    if (pe.moraleBonus) moraleBonus += pe.moraleBonus;
    if (pe.diplomacyBonus) diplomacyBonus += pe.diplomacyBonus;
    if (pe.stabilityBonus) stabilityBonus += pe.stabilityBonus;
  }

  for (const mod of [rel, gov]) {
    if (!mod) continue;
    const e = mod.effects;
    if (e.taxMult) taxMult *= e.taxMult;
    if (e.researchMult) researchMult *= e.researchMult;
    if (e.militaryPower) militaryPower *= e.militaryPower;
    if (e.moraleBonus) moraleBonus += e.moraleBonus;
    if (e.diplomacyBonus) diplomacyBonus += e.diplomacyBonus;
    if (e.stabilityBonus) stabilityBonus += e.stabilityBonus;
    if (e.inflationDelta) inflationDelta += e.inflationDelta;
    if (e.assimilationMult) assimilationMult *= e.assimilationMult;
  }

  for (const techId of country.completedTechs) {
    const t = RESEARCH_TREE.find((x) => x.id === techId);
    if (!t) continue;
    if (t.taxMultBonus) taxMult += t.taxMultBonus;
    if (t.resourceMultBonus) resourceMult += t.resourceMultBonus;
    if (t.militaryBonus) militaryPower += t.militaryBonus;
  }

  return {
    taxMult,
    researchMult,
    militaryPower,
    moraleBonus,
    diplomacyBonus,
    stabilityBonus,
    inflationDelta,
    assimilationMult,
    resourceMult,
  };
}

export function createInitialGameState(opts: GameSetupOptions, mapData: WorldMapRaw): GameState {
  const countries: Record<string, Country> = {};
  const provinces: Record<number, Province> = {};
  const characters: Record<string, Character> = {};
  const armies: Record<string, ArmyUnit> = {};

  // 1. Build provinces indexed by ID and grouped by country
  const provsByCountry: Record<string, number[]> = {};
  for (const rp of mapData.provinces) {
    provinces[rp.id] = {
      ...rp,
      occupiedBy: null,
      occupationProgress: 0,
      buildings: {},
      fortLevel: rp.isCapital ? 1 : 0,
      unrest: 0,
    };
    if (!provsByCountry[rp.owner]) provsByCountry[rp.owner] = [];
    provsByCountry[rp.owner].push(rp.id);
  }

  // Historical capital province swap: 1914 Ottoman Empire capital was Istanbul (611), 1920+ Turkey capital is Ankara (585)
  if (opts.scenarioId === '1914') {
    if (provinces[585]) {
      provinces[585].isCapital = false;
      provinces[585].fortLevel = 0;
    }
    if (provinces[611]) {
      provinces[611].isCapital = true;
      provinces[611].fortLevel = 1;
    }
  } else {
    if (provinces[611]) {
      provinces[611].isCapital = false;
      provinces[611].fortLevel = 0;
    }
    if (provinces[585]) {
      provinces[585].isCapital = true;
      provinces[585].fortLevel = 1;
    }
  }

  // 2. Build all 195 countries
  const scenarioHist = HISTORICAL_CHARACTERS[opts.scenarioId] || {};
  for (const mc of mapData.countries) {
    const isPlayer = mc.iso3 === opts.countryId;
    const isExtraMp = opts.extraPlayerCountries?.find((ep) => ep.countryId === mc.iso3);
    const ownedIds = provsByCountry[mc.iso3] || [];

    const scenarioMeta = getScenarioCountryMeta(mc.iso3, opts.scenarioId, mc);
    const chosenGov: GovernmentType = isPlayer
      ? opts.government
      : isExtraMp?.government || scenarioMeta.government || mc.gov;
    const defaultPeople = getDefaultPeopleForCountry(mc.iso3, mc.region, mc.civ);
    const chosenPeopleId = isPlayer
      ? (opts.peopleId || (opts.civilizationId ? getPeopleById(opts.civilizationId).id : defaultPeople.id))
      : defaultPeople.id;
    const chosenCiv = isPlayer
      ? (opts.civilizationId || getPeopleLegacyCiv(chosenPeopleId))
      : mc.civ;
    const chosenRel = isPlayer ? opts.religionId : mc.rel;

    const isPlayerCustomLeader = isPlayer && !opts.useHistoricalLeader;
    const isCustomCountryName = isPlayer && Boolean(opts.customCountryName?.trim());

    const typedCustomParty = isPlayer ? opts.customPartyName?.trim() : undefined;
    const resolvedCustomLeader = isPlayerCustomLeader
      ? opts.leaderName?.trim() ||
        generateRandomPartyLeaderName({
          countryId: mc.iso3,
          region: mc.region,
          civilizationId: chosenCiv,
          gender: opts.gender,
        })
      : undefined;

    let parties = getRealCountryParties(
      mc.iso3,
      scenarioMeta.nameTR,
      opts.scenarioId,
      undefined,
      undefined,
      mc.region,
      chosenCiv
    );

    if (isPlayerCustomLeader) {
      const partyMode = opts.partyMode || (typedCustomParty ? 'new' : 'existing');
      if (partyMode === 'existing') {
        const chosenIdx = Math.max(
          0,
          parties.findIndex((p) => p.id === opts.selectedExistingPartyId)
        );
        const picked = {
          ...parties[chosenIdx],
          leaderName: resolvedCustomLeader,
          isPlayerCreated: true,
          isRuling: true,
        };
        const others = parties
          .filter((_, idx) => idx !== chosenIdx)
          .map((p) => ({ ...p, isRuling: false }));
        parties = [picked, ...others];
      } else if (isCustomCountryName) {
        const rulingPartyName =
          typedCustomParty ||
          generateRandomPartyName({ kind: 'custom', government: chosenGov });
        parties = randomizePartiesOnPoliticalShift({
          countryId: mc.iso3,
          government: chosenGov,
          kind: 'custom',
          rulingPartyName,
          rulingLeaderName: resolvedCustomLeader,
          isPlayerCreatedRuling: true,
          region: mc.region,
          civilizationId: chosenCiv,
        });
      } else {
        // New player-founded party alongside the country's real opposition parties & leaders
        const rulingPartyName =
          typedCustomParty ||
          generateRandomPartyName({
            kind: 'custom',
            government: chosenGov,
            exclude: parties.map((p) => p.name),
          });
        const newParty = {
          id: `P_${mc.iso3}_CUSTOM`,
          name: rulingPartyName,
          leaderName: resolvedCustomLeader,
          isPlayerCreated: true,
          ideology:
            chosenGov === 'absolute_monarchy' || chosenGov === 'monarchy'
              ? ('religious' as const)
              : chosenGov === 'military_dict' || chosenGov === 'one_party'
                ? ('nationalist' as const)
                : ('center' as const),
          popularity: 42,
          isRuling: true,
          isBanned: false,
        };
        const oppParties = parties.slice(1, 4).map((p) => ({ ...p, isRuling: false }));
        parties = [newParty, ...oppParties];
      }
    } else if (isCustomCountryName) {
      const rulingPartyName =
        typedCustomParty ||
        generateRandomPartyName({ kind: 'custom', government: chosenGov });
      parties = randomizePartiesOnPoliticalShift({
        countryId: mc.iso3,
        government: chosenGov,
        kind: 'custom',
        rulingPartyName,
        rulingLeaderName: getScenarioRealLeaderName(mc.iso3, opts.scenarioId, mc.region, chosenCiv),
        isPlayerCreatedRuling: Boolean(typedCustomParty),
        region: mc.region,
        civilizationId: chosenCiv,
      });
    }
    const partyName = parties[0]?.name || `${scenarioMeta.nameTR} Ulusal Partisi`;

    // Leader creation (20-35 base stats, upgradable up to 100 via Research)
    const histPreset = scenarioHist[mc.iso3]?.leader;
    const scenarioRealLeader = getScenarioRealLeaderName(mc.iso3, opts.scenarioId, mc.region, chosenCiv);
    const leaderId = `LDR_${mc.iso3}`;
    let leaderStats: StatBlock = {
      management: 24 + (mc.rank <= 20 ? 5 : 0),
      admin: 23 + (mc.rank <= 20 ? 4 : 0),
      military: 24 + (mc.rank <= 20 ? 4 : 0),
      finance: 24 + (mc.rank <= 20 ? 5 : 0),
      diplomacy: 25 + (mc.rank <= 20 ? 4 : 0),
      intrigue: 22 + (mc.rank <= 20 ? 4 : 0),
    };

    let leaderTraits = ['charismatic_orator'];
    let secretVaultBonus = 0;

    if (isPlayerCustomLeader) {
      leaderTraits = opts.traits.slice(0, 2);
      for (const trId of leaderTraits) {
        const tr = LEADER_TRAITS.find((x) => x.id === trId);
        if (tr?.stats) {
          for (const [k, v] of Object.entries(tr.stats)) {
            const sk = k as keyof StatBlock;
            leaderStats[sk] = Math.min(100, leaderStats[sk] + (v || 0));
          }
        }
        if (tr?.secretBonus) secretVaultBonus += tr.secretBonus;
      }
    } else if (histPreset) {
      leaderStats = {
        management: histPreset.stats.management || 30,
        admin: histPreset.stats.admin || 30,
        military: histPreset.stats.military || 30,
        finance: histPreset.stats.finance || 28,
        diplomacy: histPreset.stats.diplomacy || 30,
        intrigue: histPreset.stats.intrigue || 30,
      };
      leaderTraits = histPreset.traits;
    }

    const leaderChar: Character = {
      id: leaderId,
      name:
        resolvedCustomLeader ||
        histPreset?.name ||
        scenarioRealLeader ||
        parties[0]?.leaderName ||
        generateRandomPartyLeaderName({
          countryId: mc.iso3,
          region: mc.region,
          civilizationId: chosenCiv,
        }),
      age:
        isPlayerCustomLeader && opts.leaderAge
          ? opts.leaderAge
          : histPreset?.age || 44 + (mc.rank % 15),
      isAlive: true,
      role: 'leader',
      countryId: mc.iso3,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: leaderTraits,
      stats: leaderStats,
      ambition: 60,
      opinionOfLeader: 100,
      memories: {},
      civilizationId: chosenCiv,
      religionId: chosenRel,
      dna:
        isPlayerCustomLeader
          ? opts.dna
          : histPreset?.dna || generateRandomDNA('male', chosenGov === 'military_dict' ? 'military' : 'suit'),
      customPortraitUrl: isPlayerCustomLeader ? opts.customLeaderImageUrl : undefined,
      portraitPreset: isPlayerCustomLeader ? opts.leaderPortraitPreset : undefined,
    };
    characters[leaderId] = leaderChar;

    // Populate authentic family tree for real-world/historical leaders OR custom ancestry for custom leaders
    if (isPlayerCustomLeader) {
      if (opts.customAncestry?.enabled) {
        populateCustomAncestry(characters, mc.iso3, leaderChar, opts.customAncestry, chosenCiv, chosenRel);
      }
    } else {
      populateRealLeaderFamily(characters, mc.iso3, leaderChar, opts.scenarioId, chosenCiv, chosenRel);
    }

    // Historical generals
    const histGens = scenarioHist[mc.iso3]?.generals || [];
    for (const hg of histGens) {
      characters[hg.id] = {
        id: hg.id,
        name: hg.name,
        age: hg.age,
        isAlive: true,
        role: hg.role,
        countryId: mc.iso3,
        fatherId: null,
        motherId: null,
        spouseId: null,
        childrenIds: [],
        specialty: hg.specialty,
        traits: hg.traits,
        stats: {
          management: 26,
          admin: hg.stats.admin || 30,
          military: hg.stats.military || 42,
          finance: 22,
          diplomacy: hg.stats.diplomacy || 28,
          intrigue: hg.stats.intrigue || 26,
        },
        ambition: 55,
        opinionOfLeader: 80,
        memories: {},
        dna: hg.dna,
      };
    }

    // 4 Factions / Sects anchored to regional strongholds
    const fTemplates = COUNTRY_FACTION_PROFILES[mc.iso3] || REGIONAL_FACTION_TEMPLATES[mc.region] || REGIONAL_FACTION_TEMPLATES.west;
    const factions: Faction[] = fTemplates.map((ft, idx) => {
      const sh = ownedIds.length > 0 ? [ownedIds[(idx * 2) % ownedIds.length]] : [];
      return {
        id: `FAC_${mc.iso3}_${idx}`,
        name: ft.name,
        archetype: ft.archetype,
        strongholdProvinces: sh,
        power: 22 + ((idx * 7 + mc.rank) % 18),
        loyalty: 58 + ((idx * 5) % 20),
        hasMinistry: idx === 0 ? ft.demandedMinistry : null,
        isPurged: false,
        demandedMinistry: ft.demandedMinistry,
      };
    });


    const realPowerBase = opts.scenarioId === '2026' ? REAL_2026_POWER_INDEX[mc.iso3] : undefined;
    const effectiveTierRank =
      opts.scenarioId === '2026'
        ? get2026PowerTierRank(mc.iso3, mc.population, ownedIds.length)
        : mc.rank;
    const startTreasury =
      effectiveTierRank <= 10
        ? 12000
        : effectiveTierRank <= 30
        ? 8500
        : effectiveTierRank <= 75
        ? 5500
        : 3400;

    const currSpec = getCurrencySpecForMeta(mc.iso3, mc.currencyCode, mc.currencyName, mc.usdRate);
    const cbSeed = getCentralBankSeed(mc.iso3, effectiveTierRank);

    countries[mc.iso3] = {
      id: mc.iso3,
      iso2: mc.iso2,
      rank: mc.rank,
      nameTR: isPlayer && opts.customCountryName ? opts.customCountryName : scenarioMeta.nameTR,
      nameEN: isPlayer && opts.customCountryName ? opts.customCountryName : scenarioMeta.nameEN,
      partyName,
      capital: scenarioMeta.capital || mc.capital,
      population: mc.population,
      areaKm2: mc.areaKm2,
      currencyCode: currSpec.code,
      currencyName: currSpec.nameTR,
      usdRate: currSpec.usdRate,
      baseUsdRate: currSpec.usdRate,
      color: mc.color,
      region: mc.region,
      civilizationId: chosenCiv,
      peopleId: chosenPeopleId,
      religionId: chosenRel,
      government: chosenGov,
      govLockedUntilDay: 0,
      leaderId,
      isPlayer: isPlayer || Boolean(isExtraMp),
      isOppositionMode: isPlayer && Boolean(opts.startAsOpposition),
      vassalOf: null,
      stability: 64,
      legitimacy: 72,
      mediaControl: chosenGov === 'one_party' || chosenGov === 'military_dict' ? 75 : 35,
      unrest: 8,
      mobilization: 'none',
      doctrine: 'balanced',
      researchPoints: 0,
      completedTechs: [
        ...(SCENARIO_COUNTRY_RD_PROFILES[opts.scenarioId]?.[mc.iso3]?.startingTechs ||
          (opts.scenarioId === '2026' && effectiveTierRank <= 30
            ? ['res_mgmt_1', 'res_adm_1', 'res_fin_1', 'res_mil_1', 'res_adm_2']
            : opts.scenarioId === '1939' && effectiveTierRank <= 25
            ? ['res_mgmt_1', 'res_adm_1', 'res_mil_1']
            : effectiveTierRank <= 20
            ? ['res_adm_1', 'res_mil_1']
            : [])),
      ],
      activeTechId: null,
      techProgress: 0,
      nextElectionDay: isPlayer && opts.startAsOpposition ? 540 : 365 * 5,
      ohalUntilDay: 0,
      powerScore: realPowerBase ?? Math.max(20, Math.round((mc.population / 550000) + ownedIds.length * 10)),
      basePowerScore: realPowerBase,
      initialProvinceCount: Math.max(1, ownedIds.length),
      globalRank: effectiveTierRank,
      economy: {
        treasury: startTreasury,
        secretTreasury: 1200 + secretVaultBonus,
        annualDiverted: 0,
        secretOil: 0,
        secretFood: 0,
        annualDivertedOil: 0,
        annualDivertedFood: 0,
        diversionScandals: 0,
        debt: 0,
        interestRate: cbSeed.policyRatePct,
        inflation: effectiveTierRank <= 15 ? 4.2 : 9.5,
        taxRate: 22,
        taxBreakdown: {
          incomeTax: 22,
          corporateTax: 20,
          vatTax: 18,
          customsTax: 12,
          wealthTax: 10,
          agriTax: 10,
        },
        spending: {
          military: 50,
          welfare: 50,
          research: 40,
          intel: 35,
          media: 30,
        },
        resources: {
          oil: effectiveTierRank <= 20 ? 220 : 95,
          gold: cbSeed.goldUnits,
          silver: 80,
          food: 160 + ownedIds.length * 8,
          iron: 120,
          coal: 110,
          timber: 120,
          uranium: effectiveTierRank <= 10 ? 25 : 4,
          lithium: effectiveTierRank <= 20 ? 30 : 5,
        },
        fuelReserve: effectiveTierRank <= 20 ? 220 : 95,
        industrialChains: {
          steel: effectiveTierRank <= 15 ? 260 : effectiveTierRank <= 45 ? 160 : 95,
          machinery: effectiveTierRank <= 15 ? 180 : effectiveTierRank <= 45 ? 105 : 60,
          fuel: effectiveTierRank <= 20 ? 220 : 95,
          chips: effectiveTierRank <= 15 ? 110 : effectiveTierRank <= 45 ? 55 : 25,
          processedFood: effectiveTierRank <= 20 ? 240 : 130,
          armorHardware: effectiveTierRank <= 15 ? 120 : effectiveTierRank <= 45 ? 65 : 32,
          infantryGear: effectiveTierRank <= 15 ? 280 : effectiveTierRank <= 45 ? 170 : 100,
        },
        militaryFuelPriority: false,
        monthlyIncome: 1100,
        monthlyExpense: 920,
        printedMoneyThisYear: 0,
        fxHistory: [currSpec.usdRate],
        stockDividendMonthly: 0,
        industrialChainRevMonthly: 0,
        corruptionIndex: chosenGov === 'republic' ? 36 : chosenGov === 'monarchy' ? 30 : 50,
        antiCorruptionBudget: 0,
        antiCorruptionUnits: [],
        militaryPayRate: 100,
        peakMilitaryPayRate: 100,
        payCutShock: 0,
        coupRisk: 5,
        intelAutoBudget: {
          enabled: false,
          monthlyUsd: 350,
          focus: 'counter_intel',
          opsReadiness: 20,
          totalInvested: 0,
        },
        oppositionCampaign:
          isPlayer && opts.startAsOpposition
            ? (() => {
                const oppParty =
                  parties.find((p) => p.id === opts.selectedExistingPartyId) ||
                  parties.find((p) => !p.isRuling) ||
                  parties[1];
                return {
                  partyName: opts.customPartyName?.trim() || oppParty?.name || 'Yeni Muhalefet Hareketi',
                  leaderName: opts.leaderName?.trim() || oppParty?.leaderName || leaderChar.name,
                  pollPct: 26,
                  momentum: 3,
                  funds: 3000,
                  alliedCount: 0,
                  lastActionDay: 0,
                  actionsTaken: 0,
                  electionCycleDays: 540,
                };
              })()
            : undefined,
      },
      cabinet: {
        clericId: null,
        clericSkill: 28,
        economistId: null,
        economistSkill: 32,
        marshalId: histGens[0]?.id || null,
        marshalSkill: 35,
        securityChiefSkill: effectiveTierRank <= 15 ? 48 : 28,
      },
      factions,
      parties,
      relations: {},
      sanctionedBy: [],
      blocId: null,
      straitsTollMultiplier: 1.0,
      damCutoffActive: false,
      warExhaustion: 0,
      activeEnvoyTargets: [],
      diplomaticIncidents: [],
      warStats: {
        warsFought: 0,
        warsWon: 0,
        warsLost: 0,
        battlesWon: 0,
        battlesLost: 0,
        totalCasualties: 0,
        enemyCasualtiesInflicted: 0,
        provincesOccupied: 0,
      },
    };

    // Assign religionId on provinces & ensure coastal countries have at least 1 port
    let hasPort = false;
    let firstCoastalId: number | null = null;
    for (const pid of ownedIds) {
      provinces[pid].religionId = chosenRel;
      if (provinces[pid].buildings.port) hasPort = true;
      if (firstCoastalId === null && provinces[pid].terrain === 'coastal') firstCoastalId = pid;
    }
    if (!hasPort && firstCoastalId !== null) {
      provinces[firstCoastalId].buildings.port = 1;
    }

    // Spawn starting military units (Capital + major powers get extra divisions)
    const capId = ownedIds.find((pid) => provinces[pid].isCapital) || ownedIds[0];
    if (capId !== undefined) {
      const unitSlots = effectiveTierRank <= 10 ? 4 : effectiveTierRank <= 35 ? 2 : 1;
      for (let u = 0; u < unitSlots; u++) {
        const targetPid = ownedIds[(u * 3) % ownedIds.length] || capId;
        const uType = u === 1 && opts.scenarioId !== '1914' ? 'armor' : u === 2 ? 'artillery' : 'infantry';
        const aid = `ARMY_INIT_${mc.iso3}_${u}`;
        armies[aid] = {
          id: aid,
          name: `${provinces[targetPid].name} ${u === 0 ? 'Merkez Kolordusu' : 'Sınır Tümeni'}`,
          ownerId: mc.iso3,
          provinceId: targetPid,
          targetProvinceId: null,
          destinationProvinceId: null,
          routeQueue: [],
          orderType: 'defend',
          moveProgress: 0,
          stance: 'defend',
          unitType: uType,
          manpower: effectiveTierRank <= 15 ? 16000 : 11000,
          morale: 85,
          supply: 100,
          equipment: 100,
          training: effectiveTierRank <= 15 ? 82 : 70,
          generalId: histGens[u]?.id || null,
          fuelLevel: 100,
          outOfFuel: false,
        };
      }
      // Spawn authentic starting Air Force squadrons for capable nations in modern eras
      if ((opts.scenarioId === '2026' || (opts.scenarioId as string) === 'coldwar' || opts.scenarioId === '1939') && effectiveTierRank <= 45) {
        const airAid = `AIR_INIT_${mc.iso3}_0`;
        if (!provinces[capId].buildings.airbase) {
          provinces[capId].buildings.airbase = effectiveTierRank <= 12 ? 2 : 1;
        }
        armies[airAid] = {
          id: airAid,
          name: `${provinces[capId].name} Hava Filosu`,
          ownerId: mc.iso3,
          provinceId: capId,
          targetProvinceId: null,
          destinationProvinceId: null,
          routeQueue: [],
          orderType: 'defend',
          moveProgress: 0,
          stance: 'defend',
          unitType: 'air',
          manpower: 3500,
          morale: 88,
          supply: 100,
          equipment: 100,
          training: effectiveTierRank <= 15 ? 88 : 78,
          generalId: null,
          fuelLevel: 100,
          outOfFuel: false,
        };
        if (opts.scenarioId === '2026' && effectiveTierRank <= 22) {
          const uavAid = `AIR_INIT_${mc.iso3}_UAV`;
          armies[uavAid] = {
            id: uavAid,
            name: `${provinces[capId].name} SİHA Filosu`,
            ownerId: mc.iso3,
            provinceId: capId,
            targetProvinceId: null,
            destinationProvinceId: null,
            routeQueue: [],
            orderType: 'defend',
            moveProgress: 0,
            stance: 'defend',
            unitType: 'uav',
            manpower: 2000,
            morale: 90,
            supply: 100,
            equipment: 100,
            training: 90,
            generalId: null,
            fuelLevel: 100,
            outOfFuel: false,
          };
        }
      }
    }
  }

  const state: GameState = {
    version: 1,
    scenarioId: opts.scenarioId,
    day: 0,
    speed: 1,
    playerCountryId: opts.countryId,
    isMultiplayer: Boolean(opts.isMultiplayer),
    roomCode: opts.roomCode,
    countries,
    provinces,
    characters,
    armies,
    battles: {},
    wars: {},
    coalitions: [],
    contracts: [],
    ultimatums: [],
    intrigues: [],
    navalWarnings: [],
    news: [],
    activeCrisis: null,
    globalOilPrice: 78,
    globalFoodPrice: 28,
    globalGoldPriceUsd: 980,
    goldPriceHistory: [920, 932, 945, 938, 950, 962, 958, 970, 965, 974, 977, 980],
    constructionQueue: [],
    aidShipments: [],
    humanitarianPoints: {},
    intelFog: {},
    delayedEventEffects: [],
    decisionHistory: [],
    historyLog: [],
    customEvents: [],
    pendingModals: {},
    tutorialStep: 0,
  };

  // Apply real Turkey 81-province population catalog & normalize uncatalogued provinces
  applyProvincePopulationCatalog(provinces, countries, true);

  // Apply historical scenario alliances & wars
  applyScenarioDiplomacy(state, opts.scenarioId);
  recomputeGlobalRanks(state);

  // Initialize social classes, parliament, cabinet rivalry, state secrets, research institutions & policy state
  for (const country of Object.values(state.countries)) {
    initializeGovernanceForCountry(state, country);
    ensureCountryResearchSystem(state, country);
    ensurePartyAlliances(country);
    ensureMunicipalitiesInitialized(state, country);
  }
  assignRealDamNamesToProvinces(state.provinces);
  initializeEconomicChainsAndCompanies(state);
  for (const country of Object.values(state.countries)) {
    const unifiedOil = Math.max(0, Math.round(country.economy.resources.oil || 0));
    country.economy.fuelReserve = unifiedOil;
    if (country.economy.industrialChains) {
      country.economy.industrialChains.fuel = unifiedOil;
    }
  }
  initializeInternationalTrade(state);
  for (const country of Object.values(state.countries)) {
    const cbSeed = getCentralBankSeed(country.id, country.globalRank);
    if (country.economy.tradeProfile) {
      country.economy.tradeProfile.fxReservesUsd = cbSeed.fxReservesUsd;
    }
    ensureCentralBankState(state, country);
  }
  initializeWaterAndStraits(state);
  initializeWeaponInventories(state);
  initializeAIPersonalitiesAndMemory(state);
  initializeArmedGroups(state);
  ensurePortAnchorsOnState(state);

  // Ensure every genuinely sea-adjacent country starts with a military port and realistic starting fleet
  const SUPER_NAVY_ISOS = new Set(['USA', 'CHN', 'RUS', 'GBR', 'FRA', 'JPN', 'IND', 'ITA', 'KOR']);
  const REGIONAL_NAVY_ISOS = new Set(['TUR', 'DEU', 'ESP', 'GRC', 'BRA', 'AUS', 'CAN', 'NLD', 'NOR', 'SWE', 'EGY', 'SAU', 'IRN', 'ISR', 'IDN', 'SGP', 'PRT', 'ARG', 'CHL', 'PAK', 'AUT']);
  const seaProvsByOwner = new Map<string, Province[]>();
  for (const p of Object.values(state.provinces)) {
    if (!p.occupiedBy && p.portAnchor?.waterKind === 'sea') {
      const arr = seaProvsByOwner.get(p.owner);
      if (arr) arr.push(p);
      else seaProvsByOwner.set(p.owner, [p]);
    }
  }
  for (const country of Object.values(state.countries)) {
    if (country.isExileMode) continue;
    const seaProvs = (seaProvsByOwner.get(country.id) || [])
      .sort((a, b) => (b.strait ? 1000 : 0) + (b.buildings?.port || 0) * 500 + (b.population || 0) / 100000 - ((a.strait ? 1000 : 0) + (a.buildings?.port || 0) * 500 + (a.population || 0) / 100000));
    if (seaProvs.length === 0) continue;

    // Guarantee primary sea port exists for military & shipbuilding
    const primaryPort = seaProvs[0];
    if (!primaryPort.buildings.port) primaryPort.buildings.port = 1;
    if (seaProvs.length > 1 && (SUPER_NAVY_ISOS.has(country.id) || REGIONAL_NAVY_ISOS.has(country.id))) {
      if (!seaProvs[1].buildings.port) seaProvs[1].buildings.port = 1;
    }

    const tier = country.globalRank || 99;
    const fleetSpecs: Array<{ unitType: UnitType; nameSuffix: string; manpower: number; portIdx: number }> = [];
    if (opts.scenarioId === '1920' && country.id === 'TUR') {
      fleetSpecs.push({ unitType: 'naval_transport_light', nameSuffix: 'Karadeniz İkmal Filotillası', manpower: 2000, portIdx: 0 });
    } else if (SUPER_NAVY_ISOS.has(country.id) && !(opts.scenarioId === '1914' && country.id === 'KOR')) {
      fleetSpecs.push({ unitType: 'navy', nameSuffix: '1. Muhrip & Fırkateyn Filosu', manpower: 5500, portIdx: 0 });
      if (opts.scenarioId !== '1914') {
        fleetSpecs.push({ unitType: 'submarine', nameSuffix: 'Denizaltı Filotillası', manpower: 3200, portIdx: Math.min(1, seaProvs.length - 1) });
      }
      if (opts.scenarioId === '2026' && (country.id === 'USA' || country.id === 'CHN' || country.id === 'GBR' || country.id === 'FRA' || country.id === 'IND' || country.id === 'ITA')) {
        fleetSpecs.push({ unitType: 'carrier', nameSuffix: 'Uçak Gemisi Taarruz Grubu', manpower: 7500, portIdx: 0 });
      } else if (opts.scenarioId === '1939' && (country.id === 'USA' || country.id === 'GBR' || country.id === 'JPN')) {
        fleetSpecs.push({ unitType: 'carrier', nameSuffix: 'Uçak Gemisi Filosu', manpower: 6800, portIdx: 0 });
      }
    } else if (REGIONAL_NAVY_ISOS.has(country.id) || tier <= 35) {
      fleetSpecs.push({ unitType: 'navy', nameSuffix: 'Donanma Komutanlığı Filosu', manpower: 5200, portIdx: 0 });
      if (seaProvs.length > 1 && (country.id === 'TUR' || country.id === 'GRC' || country.id === 'DEU' || country.id === 'ESP' || country.id === 'EGY' || country.id === 'BRA')) {
        fleetSpecs.push({
          unitType: opts.scenarioId === '1914' ? 'naval_transport_light' : 'submarine',
          nameSuffix: opts.scenarioId === '1914' ? 'Çıkarma & İkmal Filotillası' : '1. Denizaltı Filotillası',
          manpower: opts.scenarioId === '1914' ? 2000 : 3200,
          portIdx: 1,
        });
      }
    } else if (tier <= 65 && seaProvs.length > 0) {
      fleetSpecs.push({ unitType: 'navy', nameSuffix: 'Kıyı Savunma Filosu', manpower: 4200, portIdx: 0 });
    }

    fleetSpecs.forEach((sp, idx) => {
      const targetPort = seaProvs[sp.portIdx] || primaryPort;
      if (!targetPort?.portAnchor) return;
      const aid = `NAVY_INIT_${opts.scenarioId}_${country.id}_${idx}`;
      if (state.armies[aid]) return;
      const shortName = targetPort.name.replace(/\s+(?:Province|Vilayeti|Eyaleti)$/i, '').trim();
      state.armies[aid] = {
        id: aid,
        name: `${shortName} ${sp.nameSuffix}`,
        ownerId: country.id,
        provinceId: targetPort.id,
        homePortProvinceId: targetPort.id,
        targetProvinceId: null,
        destinationProvinceId: null,
        routeQueue: [],
        orderType: 'defend',
        moveProgress: 0,
        stance: 'defend',
        unitType: sp.unitType,
        manpower: sp.manpower,
        morale: 86,
        supply: 100,
        equipment: 100,
        training: tier <= 15 ? 84 : 74,
        generalId: null,
        fuelLevel: 100,
        outOfFuel: false,
        mapOffset: { dx: Number(((idx % 2 === 0 ? 1 : -1) * (4.5 + idx * 1.8)).toFixed(2)), dy: Number((idx * 3.0).toFixed(2)) },
      };
    });
  }
  state.preferredMapMode = opts.preferredMapMode || 'flat';
  state.recruitmentQueue = [];
  injectSpecialStatesIntoState(state, opts.scenarioId, opts.countryId);

  ensurePortAnchorsOnState(state);
  populateRealisticStartingBuildings(state);

  if (opts.startAsSectLeader) {
    initStatelessOrgCountryAndState(state, {
      hostCountryId: opts.countryId,
      groupKind: opts.orgKind || 'sect',
      orgName: opts.orgName || opts.customPartyName || 'Yeni Şafak Hareketi',
      orgColor: opts.orgColor || (opts.orgKind === 'org' ? '#e11d48' : '#a855f7'),
      leaderName: opts.leaderName || 'Önder',
      leaderAge: opts.leaderAge || 39,
      gender: opts.gender || 'male',
      peopleId: opts.peopleId,
      civilizationId: opts.civilizationId || state.countries[opts.countryId]?.civilizationId || 'west',
      religionId: opts.religionId,
      government: opts.government,
      traits: opts.traits,
      dna: opts.dna,
      customLeaderImageUrl: opts.customLeaderImageUrl,
      leaderPortraitPreset: opts.leaderPortraitPreset,
      bio: opts.orgBio,
      doctrine: opts.orgDoctrine,
      orgTraits: opts.orgTraits,
      starterEdicts: opts.orgStarterEdicts,
    });
  }

  for (const country of Object.values(state.countries)) {
    const initBudget = computeMonthlyBudget(state, country);
    country.economy.monthlyIncome = initBudget.income;
    country.economy.monthlyExpense = initBudget.expense;
  }

  // Initial Chronicle Snapshot
  const activePlayerId = state.playerCountryId;
  const playerC = state.countries[activePlayerId];
  const playerProvs = Object.values(state.provinces).filter((p) => p.owner === activePlayerId);
  state.historyLog.push({
    day: 0,
    dateStr: formatGameDate(state),
    eventTitle: `Hükümdarlık Başladı (${opts.scenarioId})`,
    provinceCount: playerProvs.length,
    treasury: playerC?.economy.treasury || 0,
    stability: playerC?.stability || 64,
  });

  state.news.push({
    id: 'n_start_0',
    day: 0,
    dateStr: formatGameDate(state),
    category: 'politics',
    title:
      opts.scenarioId === '1920'
        ? '23 Nisan 1920: Ankara’da Büyük Millet Meclisi Açıldı!'
        : `${playerC?.nameTR} Yönetiminde Yeni Dönem Başladı`,
    body:
      opts.scenarioId === '1920'
        ? 'Mustafa Kemal Paşa önderliğinde ulusal egemenlik ilan edildi. Anadolu’yu kurtarma mücadelesi başlıyor.'
        : 'Devlet bütçesi, ordu karargahı ve dışişleri makamları emirlerinizi bekliyor.',
    countryId: opts.countryId,
  });

  return state;
}

function setPairRelation(
  state: GameState,
  a: string,
  b: string,
  score: number,
  opts?: { atWar?: boolean; alliance?: boolean; nap?: boolean; casusBelliUntilDay?: number }
) {
  if (a === b) return;
  const cA = state.countries[a];
  const cB = state.countries[b];
  if (!cA || !cB) return;
  const rel = {
    score,
    atWar: Boolean(opts?.atWar),
    allianceUntilDay: opts?.alliance ? 365 * 8 : 0,
    nonAggressionUntilDay: opts?.alliance || opts?.nap ? 365 * 8 : 0,
    militaryAccess: Boolean(opts?.alliance),
    embargo: Boolean(opts?.atWar),
    casusBelliUntilDay: opts?.casusBelliUntilDay || 0,
    truceUntilDay: 0,
    lastEnvoyDay: 0,
  };
  cA.relations[b] = { ...rel };
  cB.relations[a] = { ...rel };
}

function setMutualBlock(
  state: GameState,
  members: string[],
  score: number,
  opts?: { alliance?: boolean; nap?: boolean }
) {
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      setPairRelation(state, members[i], members[j], score, opts);
    }
  }
}

function applyScenarioDiplomacy(state: GameState, scenarioId: ScenarioId) {
  if (scenarioId === '1914') {
    // Central Powers (Germany, Austria-Hungary, Ottoman Empire; Bulgaria sympathetic)
    setPairRelation(state, 'DEU', 'AUT', 88, { alliance: true });
    setPairRelation(state, 'DEU', 'TUR', 76, { alliance: true });
    setPairRelation(state, 'AUT', 'TUR', 64, { alliance: true });
    setPairRelation(state, 'DEU', 'BGR', 58, { nap: true });
    setPairRelation(state, 'AUT', 'BGR', 54, { nap: true });
    setPairRelation(state, 'TUR', 'BGR', 42, { nap: true });
    // Italy initially neutral under Triple Alliance clause
    setPairRelation(state, 'DEU', 'ITA', 32, { nap: true });
    setPairRelation(state, 'AUT', 'ITA', 18, { nap: true });

    // Triple Entente & Allies
    setMutualBlock(state, ['GBR', 'FRA', 'RUS'], 82, { alliance: true });
    setMutualBlock(state, ['GBR', 'CAN', 'AUS', 'NZL', 'ZAF', 'IND'], 90, { alliance: true });
    setPairRelation(state, 'GBR', 'BEL', 84, { alliance: true });
    setPairRelation(state, 'FRA', 'BEL', 84, { alliance: true });
    setPairRelation(state, 'RUS', 'SRB', 88, { alliance: true });
    setPairRelation(state, 'RUS', 'MNE', 82, { alliance: true });
    setPairRelation(state, 'SRB', 'MNE', 88, { alliance: true });
    setPairRelation(state, 'FRA', 'SRB', 74, { alliance: true });
    setPairRelation(state, 'GBR', 'JPN', 80, { alliance: true });
    setPairRelation(state, 'GBR', 'PRT', 82, { alliance: true });
    setPairRelation(state, 'GRC', 'SRB', 62, { nap: true });
    setPairRelation(state, 'GBR', 'USA', 55);
    setPairRelation(state, 'FRA', 'USA', 52);

    // Pre-war tensions for Ottoman Empire & Balkan rivals
    setPairRelation(state, 'TUR', 'RUS', -55);
    setPairRelation(state, 'TUR', 'GBR', -35);
    setPairRelation(state, 'TUR', 'FRA', -28);
    setPairRelation(state, 'TUR', 'GRC', -50);
    setPairRelation(state, 'BGR', 'SRB', -75);

    // Active July/August 1914 Great War belligerents
    for (const cp of ['DEU', 'AUT']) {
      for (const ent of ['SRB', 'MNE', 'RUS', 'FRA', 'BEL', 'GBR']) {
        setPairRelation(state, cp, ent, -100, { atWar: true });
      }
    }
    state.wars['WAR_1914_GW'] = {
      id: 'WAR_1914_GW',
      name: 'Büyük Savaş (1914)',
      attackers: ['DEU', 'AUT'],
      defenders: ['SRB', 'MNE', 'RUS', 'FRA', 'BEL', 'GBR'],
      startDay: 0,
      warScore: 0,
    };
  } else if (scenarioId === '1920') {
    // April 23, 1920: TBMM Ankara Government, Allied Straits & Anatolian Occupations, Western & Eastern Fronts
    setPairRelation(state, 'TUR', 'GRC', -100, { atWar: true });
    setPairRelation(state, 'TUR', 'ARM', -95, { atWar: true });
    setPairRelation(state, 'TUR', 'GBR', -78);
    setPairRelation(state, 'TUR', 'FRA', -72);
    setPairRelation(state, 'TUR', 'ITA', -22);
    setPairRelation(state, 'TUR', 'RUS', 60, { nap: true });
    setPairRelation(state, 'TUR', 'AZE', 82, { alliance: true });
    setPairRelation(state, 'TUR', 'AFG', 70, { nap: true });

    // Polish-Soviet War & French-Polish / Romanian ties
    setPairRelation(state, 'POL', 'RUS', -100, { atWar: true });
    setPairRelation(state, 'POL', 'FRA', 80, { alliance: true });
    setPairRelation(state, 'POL', 'ROU', 72, { nap: true });

    // Entente & British Commonwealth
    setPairRelation(state, 'GBR', 'FRA', 78, { alliance: true });
    setPairRelation(state, 'FRA', 'BEL', 84, { alliance: true });
    setPairRelation(state, 'GBR', 'BEL', 78, { alliance: true });
    setPairRelation(state, 'GBR', 'JPN', 65, { alliance: true });
    setPairRelation(state, 'GBR', 'PRT', 78, { alliance: true });
    setMutualBlock(state, ['GBR', 'CAN', 'AUS', 'NZL', 'ZAF', 'IND'], 88, { alliance: true });

    // Little Entente (Czechoslovakia, Romania, Kingdom of SCS/Yugoslavia)
    setMutualBlock(state, ['CZE', 'ROU', 'SRB'], 76, { alliance: true });
    setPairRelation(state, 'FRA', 'CZE', 72, { nap: true });
    setPairRelation(state, 'FRA', 'SRB', 70, { nap: true });
    setPairRelation(state, 'DEU', 'FRA', -65);
    setPairRelation(state, 'HUN', 'ROU', -60);
    setPairRelation(state, 'HUN', 'CZE', -55);

    state.wars['WAR_1920_INDEP'] = {
      id: 'WAR_1920_INDEP',
      name: 'Kurtuluş Savaşı (Batı Cephesi)',
      attackers: ['GRC'],
      defenders: ['TUR'],
      startDay: 0,
      warScore: -8,
    };
    state.wars['WAR_1920_EAST'] = {
      id: 'WAR_1920_EAST',
      name: 'Kurtuluş Savaşı (Doğu Cephesi)',
      attackers: ['ARM'],
      defenders: ['TUR'],
      startDay: 0,
      warScore: -5,
    };
    state.wars['WAR_1920_POL_SOV'] = {
      id: 'WAR_1920_POL_SOV',
      name: 'Polonya-Sovyet Savaşı',
      attackers: ['POL'],
      defenders: ['RUS'],
      startDay: 0,
      warScore: 5,
    };

    // Authentic April 1920 Anatolian & Thracian Occupations (keeping p.owner = 'TUR' so liberation & map stripes work cleanly)
    const applyOccupationZone = (provIds: number[], occupierId: string, baseUnrest = 28) => {
      for (const pid of provIds) {
        const p = state.provinces[pid];
        if (p && p.owner === 'TUR') {
          p.occupiedBy = occupierId;
          p.occupationProgress = 0;
          p.unrest = Math.max(p.unrest || 0, baseUnrest);
        }
      }
    };

    // 1. Greek Western Anatolia & Eastern Thrace Occupation Zone
    applyOccupationZone([566, 583, 559, 614, 601, 608], 'GRC', 42);
    // 2. Armenian Eastern Anatolia Zone (Kars, Ardahan, Iğdır)
    applyOccupationZone([610, 625, 591], 'ARM', 34);
    // 3. British Allied Straits & Istanbul Occupation Zone
    applyOccupationZone([611, 617], 'GBR', 30);
    // 4. French Cilicia & Southern Front Occupation Zone
    applyOccupationZone([589, 568, 590, 569, 571, 565, 550, 597], 'FRA', 44);
    // 5. Italian Southwest Anatolia Zone
    applyOccupationZone([584, 557, 578], 'ITA', 18);

    // Replace generic TUR armies so none spawn trapped inside occupied provinces
    for (const aid of Object.keys(state.armies)) {
      if (aid.startsWith('ARMY_INIT_TUR_') || state.armies[aid]?.ownerId === 'TUR') {
        delete state.armies[aid];
      }
    }
    const turGens = Object.values(state.characters).filter(
      (ch) => ch.countryId === 'TUR' && ch.isAlive && (ch.role === 'general' || ch.role === 'marshal')
    );
    const turSpawnSpecs: Array<{ id: string; pid: number; name: string; unitType: UnitType; manpower: number; morale: number; stance: 'defend' | 'attack' }> = [
      { id: 'ARMY_TUR_1920_ANKARA', pid: 585, name: 'Ankara Merkez Muhafız Kolordusu', unitType: 'infantry', manpower: 18000, morale: 90, stance: 'defend' },
      { id: 'ARMY_TUR_1920_ESKISEHIR', pid: 572, name: 'Batı Cephesi Kuvve-i Seyyare', unitType: 'infantry', manpower: 16500, morale: 86, stance: 'defend' },
      { id: 'ARMY_TUR_1920_AFYON', pid: 587, name: 'Afyonkarahisar Güney Tümeni', unitType: 'artillery', manpower: 14000, morale: 84, stance: 'defend' },
      { id: 'ARMY_TUR_1920_ERZURUM', pid: 573, name: '15. Kolordu (Doğu Cephesi)', unitType: 'infantry', manpower: 17500, morale: 92, stance: 'attack' },
      { id: 'ARMY_TUR_1920_SIVAS', pid: 552, name: 'Sivas İhtiyat Kolordusu', unitType: 'infantry', manpower: 13000, morale: 85, stance: 'defend' },
    ];
    turSpawnSpecs.forEach((sp, idx) => {
      const p = state.provinces[sp.pid];
      if (!p || p.occupiedBy) return;
      state.armies[sp.id] = {
        id: sp.id,
        name: sp.name,
        ownerId: 'TUR',
        provinceId: sp.pid,
        targetProvinceId: null,
        destinationProvinceId: null,
        routeQueue: [],
        orderType: sp.stance,
        moveProgress: 0,
        stance: sp.stance,
        unitType: sp.unitType,
        manpower: sp.manpower,
        morale: sp.morale,
        supply: 96,
        equipment: 88,
        training: 82,
        generalId: turGens[idx]?.id || null,
        fuelLevel: 100,
        outOfFuel: false,
      };
    });

    // Ensure TUR starts with workable wartime reserves in 1920
    if (state.countries['TUR']) {
      state.countries['TUR'].economy.resources.oil = 180;
      state.countries['TUR'].economy.fuelReserve = 180;
      state.countries['TUR'].economy.resources.food = Math.max(state.countries['TUR'].economy.resources.food || 0, 380);
    }

    // Occupying Force Deployments
    const spawnOccupierArmy = (id: string, ownerId: string, pid: number, name: string, manpower: number, stance: 'attack' | 'defend') => {
      if (!state.provinces[pid]) return;
      state.armies[id] = {
        id,
        name,
        ownerId,
        provinceId: pid,
        targetProvinceId: null,
        destinationProvinceId: null,
        routeQueue: [],
        orderType: stance,
        moveProgress: 0,
        stance,
        unitType: 'infantry',
        manpower,
        morale: 80,
        supply: 90,
        equipment: 92,
        training: 76,
        generalId: null,
        fuelLevel: 100,
        outOfFuel: false,
      };
    };
    spawnOccupierArmy('ARMY_GRC_1920_IZMIR', 'GRC', 566, 'Küçük Asya Ordusu (İzmir)', 17000, 'attack');
    spawnOccupierArmy('ARMY_GRC_1920_EDIRNE', 'GRC', 614, 'Trakya Tümeni (Edirne)', 11500, 'defend');
    spawnOccupierArmy('ARMY_ARM_1920_KARS', 'ARM', 610, 'Kars Doğu Müfrezesi', 12500, 'defend');
    spawnOccupierArmy('ARMY_GBR_1920_STRAITS', 'GBR', 611, 'İtilaf Boğazlar Garnizonu', 11000, 'defend');
    spawnOccupierArmy('ARMY_FRA_1920_CILICIA', 'FRA', 589, 'Fransız Kilikya Kolordusu', 12000, 'defend');
    spawnOccupierArmy('ARMY_ITA_1920_ANTALYA', 'ITA', 584, 'İtalyan Antalya Garnizonu', 9000, 'defend');
  } else if (scenarioId === '1939') {
    // Axis / Anti-Comintern
    setPairRelation(state, 'DEU', 'ITA', 84, { alliance: true });
    setPairRelation(state, 'DEU', 'JPN', 68, { nap: true });
    setPairRelation(state, 'ITA', 'JPN', 62, { nap: true });
    setPairRelation(state, 'DEU', 'HUN', 66, { nap: true });
    setPairRelation(state, 'DEU', 'ESP', 56, { nap: true });
    setPairRelation(state, 'ITA', 'ESP', 64, { nap: true });
    setPairRelation(state, 'ITA', 'ALB', 76, { alliance: true });

    // Molotov-Ribbentrop Non-Aggression Pact (NOT military alliance)
    setPairRelation(state, 'DEU', 'RUS', 30, { nap: true });
    setPairRelation(state, 'RUS', 'MNG', 78, { alliance: true });

    // Allies & Commonwealth
    setMutualBlock(state, ['GBR', 'FRA', 'POL'], 84, { alliance: true });
    setMutualBlock(state, ['GBR', 'CAN', 'AUS', 'NZL', 'ZAF', 'IND'], 90, { alliance: true });
    setPairRelation(state, 'GBR', 'PRT', 78, { alliance: true });
    setPairRelation(state, 'GBR', 'EGY', 72, { alliance: true });
    setPairRelation(state, 'GBR', 'IRQ', 68, { alliance: true });
    setPairRelation(state, 'GBR', 'USA', 74);
    setPairRelation(state, 'FRA', 'USA', 68);
    setPairRelation(state, 'FRA', 'BEL', 68, { nap: true });

    // Balkan Entente & Saadabad Pact (Turkish neutrality & regional security)
    setMutualBlock(state, ['TUR', 'GRC', 'ROU', 'SRB'], 64, { nap: true });
    setMutualBlock(state, ['TUR', 'IRN', 'IRQ', 'AFG'], 60, { nap: true });
    setPairRelation(state, 'TUR', 'GBR', 52, { nap: true });
    setPairRelation(state, 'TUR', 'FRA', 50, { nap: true });

    // Active Sept 1939 WWII & Sino-Japanese War
    for (const ally of ['POL', 'FRA', 'GBR', 'CAN', 'AUS', 'NZL']) {
      setPairRelation(state, 'DEU', ally, -100, { atWar: true });
    }
    setPairRelation(state, 'JPN', 'CHN', -100, { atWar: true });

    state.wars['WAR_1939_WW2'] = {
      id: 'WAR_1939_WW2',
      name: 'II. Dünya Savaşı',
      attackers: ['DEU'],
      defenders: ['POL', 'FRA', 'GBR', 'CAN', 'AUS', 'NZL'],
      startDay: 0,
      warScore: 15,
    };
    state.wars['WAR_1939_SINO_JPN'] = {
      id: 'WAR_1939_SINO_JPN',
      name: 'İkinci Çin-Japon Savaşı',
      attackers: ['JPN'],
      defenders: ['CHN'],
      startDay: 0,
      warScore: 20,
    };
  } else {
    // 2026 Real-world Alliances & Geopolitics
    const NATO_MEMBERS = [
      'USA', 'GBR', 'FRA', 'DEU', 'ITA', 'ESP', 'POL', 'TUR', 'CAN', 'NLD',
      'BEL', 'NOR', 'DNK', 'PRT', 'GRC', 'CZE', 'HUN', 'ROU', 'BGR', 'FIN',
      'SWE', 'EST', 'LVA', 'LTU', 'SVK', 'SVN', 'HRV', 'ALB', 'MNE', 'MKD',
      'LUX', 'ISL',
    ];
    setMutualBlock(state, NATO_MEMBERS, 68, { alliance: true });
    setPairRelation(state, 'USA', 'GBR', 88, { alliance: true });
    setPairRelation(state, 'USA', 'CAN', 82, { alliance: true });
    setPairRelation(state, 'USA', 'POL', 84, { alliance: true });
    setPairRelation(state, 'GBR', 'FRA', 82, { alliance: true });
    setPairRelation(state, 'DEU', 'FRA', 85, { alliance: true });
    setPairRelation(state, 'TUR', 'GRC', 32, { alliance: true });
    setPairRelation(state, 'TUR', 'HUN', 76, { alliance: true });
    setPairRelation(state, 'TUR', 'POL', 72, { alliance: true });
    setPairRelation(state, 'TUR', 'ESP', 74, { alliance: true });
    setPairRelation(state, 'TUR', 'ITA', 70, { alliance: true });
    setPairRelation(state, 'TUR', 'GBR', 74, { alliance: true });
    setPairRelation(state, 'USA', 'TUR', 48, { alliance: true });

    // US Indo-Pacific, AUKUS & Middle East Allies
    setMutualBlock(state, ['USA', 'GBR', 'AUS'], 88, { alliance: true });
    setPairRelation(state, 'USA', 'NZL', 82, { alliance: true });
    setPairRelation(state, 'AUS', 'NZL', 90, { alliance: true });
    setPairRelation(state, 'USA', 'JPN', 86, { alliance: true });
    setPairRelation(state, 'USA', 'KOR', 84, { alliance: true });
    setPairRelation(state, 'USA', 'PHL', 78, { alliance: true });
    setPairRelation(state, 'AUS', 'JPN', 76, { alliance: true });
    setPairRelation(state, 'JPN', 'KOR', 62, { nap: true });
    setPairRelation(state, 'USA', 'ISR', 86, { alliance: true });
    setPairRelation(state, 'USA', 'QAT', 72, { alliance: true });
    setPairRelation(state, 'USA', 'KWT', 72, { alliance: true });
    setPairRelation(state, 'USA', 'BHR', 70, { alliance: true });
    setPairRelation(state, 'USA', 'JOR', 72, { alliance: true });
    setPairRelation(state, 'USA', 'SAU', 58, { nap: true });
    setPairRelation(state, 'USA', 'ARE', 68, { nap: true });
    setPairRelation(state, 'USA', 'EGY', 60, { nap: true });

    // GCC (Gulf Cooperation Council)
    setMutualBlock(state, ['SAU', 'ARE', 'QAT', 'KWT', 'BHR', 'OMN'], 74, { alliance: true });

    // Turkey's Bilateral Strategic Alliances
    setPairRelation(state, 'TUR', 'AZE', 96, { alliance: true });
    setPairRelation(state, 'TUR', 'PAK', 84, { alliance: true });
    setPairRelation(state, 'TUR', 'QAT', 82, { alliance: true });
    setPairRelation(state, 'AZE', 'PAK', 82, { alliance: true });
    setPairRelation(state, 'TUR', 'KAZ', 72, { nap: true });
    setPairRelation(state, 'TUR', 'UKR', 66, { nap: true });

    // Russia, Belarus, DPRK, CSTO & Strategic Partners
    setPairRelation(state, 'RUS', 'BLR', 88, { alliance: true });
    setPairRelation(state, 'RUS', 'PRK', 78, { alliance: true });
    setMutualBlock(state, ['RUS', 'BLR', 'KAZ', 'KGZ', 'TJK'], 66, { alliance: true });
    setPairRelation(state, 'CHN', 'PRK', 74, { alliance: true });
    setPairRelation(state, 'CHN', 'PAK', 84, { alliance: true });
    setPairRelation(state, 'RUS', 'CHN', 66, { nap: true });
    setPairRelation(state, 'RUS', 'IRN', 68, { nap: true });
    setPairRelation(state, 'CHN', 'IRN', 58, { nap: true });

    // Major 2026 Conflicts & Rivalries (RUS-UKR begins in deep diplomatic crisis, not Day-0 hot war)
    setPairRelation(state, 'RUS', 'UKR', -78, { casusBelliUntilDay: 365 * 3 });
    setPairRelation(state, 'ISR', 'PSE', -95, { atWar: true });
    setPairRelation(state, 'ISR', 'IRN', -90);
    setPairRelation(state, 'USA', 'RUS', -72);
    setPairRelation(state, 'GBR', 'RUS', -75);
    setPairRelation(state, 'POL', 'RUS', -82);
    setPairRelation(state, 'USA', 'IRN', -82);
    setPairRelation(state, 'USA', 'CHN', -42);
    setPairRelation(state, 'KOR', 'PRK', -88);
    setPairRelation(state, 'IND', 'PAK', -64);
    setPairRelation(state, 'IND', 'CHN', -38);
    setPairRelation(state, 'ARM', 'AZE', -45);
  }
}

const REAL_2026_POWER_INDEX: Record<string, number> = {
  USA: 10000,
  CHN: 9250,
  RUS: 7750,
  IND: 7300,
  KOR: 6450,
  GBR: 6320,
  FRA: 6180,
  JPN: 6040,
  TUR: 5880,
  ITA: 5520,
  BRA: 5250,
  DEU: 5120,
  PAK: 4780,
  IDN: 4620,
  ISR: 4450,
  IRN: 4280,
  AUS: 4100,
  ESP: 3960,
  EGY: 3820,
  UKR: 3680,
  POL: 3520,
  SAU: 3400,
  VNM: 3260,
  CAN: 3150,
  THA: 3000,
  DZA: 2860,
  ARG: 2740,
  NGA: 2620,
  MEX: 2520,
  GRC: 2420,
  SWE: 2320,
  SGP: 2260,
  NLD: 2200,
  NOR: 2120,
  ARE: 2050,
  CHE: 1980,
  MYS: 1920,
  PRK: 1860,
  IRQ: 1780,
  ZAF: 1720,
  COL: 1660,
  ROU: 1600,
  AZE: 1550,
  KAZ: 1500,
  BEL: 1460,
  AUT: 1420,
  CZE: 1380,
  FIN: 1340,
  PHL: 1300,
  BGD: 1260,
  PRT: 1220,
  CHL: 1180,
  PER: 1140,
  MAR: 1100,
  HUN: 1060,
  DNK: 1030,
  QAT: 1000,
  UZB: 960,
  ETH: 890,
  SYR: 850,
  SRB: 820,
  BLR: 790,
  SVK: 750,
  BGR: 720,
  HRV: 690,
};

const REAL_2026_RANK_ORDER = Object.keys(REAL_2026_POWER_INDEX);

function get2026PowerTierRank(iso3: string, population: number, provCount: number): number {
  const idx = REAL_2026_RANK_ORDER.indexOf(iso3);
  if (idx >= 0) return idx + 1;
  const approx = Math.round((Math.log10(Math.max(50000, population)) - 4.7) * 18 + Math.min(20, provCount));
  return Math.max(66, Math.min(195, 160 - approx));
}

export function recomputeGlobalRanks(state: GameState) {
  const list = Object.values(state.countries).filter((c) => !c.isExileMode && !c.isStatelessOrg && !c.id.startsWith('REB_'));
  const provCounts: Record<string, number> = {};
  for (const p of Object.values(state.provinces)) {
    provCounts[p.owner] = (provCounts[p.owner] || 0) + 1;
  }
  const armyPower: Record<string, number> = {};
  for (const a of Object.values(state.armies)) {
    const typeMult =
      a.unitType === 'carrier'
        ? 2.2
        : a.unitType === 'bomber' || a.unitType === 'air'
        ? 1.7
        : a.unitType === 'armor' || a.unitType === 'navy'
        ? 1.45
        : 1.0;
    armyPower[a.ownerId] = (armyPower[a.ownerId] || 0) + (a.manpower / 1000) * typeMult;
  }

  const isModern2026 = state.scenarioId === '2026';

  for (const c of list) {
    const pCount = provCounts[c.id] || 0;
    if (pCount === 0) {
      c.powerScore = 0;
      continue;
    }
    const mPow = armyPower[c.id] || 0;
    const techPow = c.completedTechs.length * 65;
    const econPow = Math.max(0, c.economy.treasury / 2200 + c.economy.monthlyIncome / 110);

    if (isModern2026) {
      const baseIndex =
        c.basePowerScore ??
        REAL_2026_POWER_INDEX[c.id] ??
        Math.round(
          Math.max(40, (Math.log10(Math.max(50000, c.population)) - 4.7) * 180 + Math.sqrt(pCount) * 28)
        );
      const initProvs = Math.max(1, c.initialProvinceCount || pCount);
      const territoryFactor = Math.max(0.28, Math.min(2.6, 0.55 + 0.45 * (pCount / initProvs)));
      c.powerScore = Math.round(baseIndex * territoryFactor + mPow * 3.8 + techPow + econPow);
    } else {
      c.powerScore = Math.round(Math.sqrt(pCount) * 45 + pCount * 6 + mPow * 3.2 + techPow + econPow);
    }
  }

  list.sort((a, b) => b.powerScore - a.powerScore);
  list.forEach((c, idx) => {
    c.globalRank = idx + 1;
  });
}

function makeFamilyCharacter(opts: {
  id: string;
  name: string;
  age: number;
  gender: 'male' | 'female';
  isAlive: boolean;
  role: Character['role'];
  countryId: string;
  civilizationId: string;
  religionId: string;
  isHistoricalAncestor?: boolean;
  familyRelation?: Character['familyRelation'];
  originCountryId?: string;
  fatherId?: string | null;
  motherId?: string | null;
  spouseId?: string | null;
}): Character {
  return {
    id: opts.id,
    name: opts.name,
    age: opts.age,
    isAlive: opts.isAlive,
    role: opts.role,
    countryId: opts.countryId,
    originCountryId: opts.originCountryId ?? opts.countryId,
    fatherId: opts.fatherId ?? null,
    motherId: opts.motherId ?? null,
    spouseId: opts.spouseId ?? null,
    childrenIds: [],
    traits: [],
    stats: {
      management: 26,
      admin: 26,
      military: 24,
      finance: 25,
      diplomacy: 27,
      intrigue: 24,
    },
    ambition: 42,
    opinionOfLeader: 90,
    memories: {},
    civilizationId: opts.civilizationId,
    religionId: opts.religionId,
    isHistoricalAncestor: opts.isHistoricalAncestor,
    familyRelation: opts.familyRelation,
    dna: generateRandomDNA(opts.gender, opts.role === 'general' ? 'military' : 'suit'),
  };
}

function populateRealLeaderFamily(
  characters: Record<string, Character>,
  countryId: string,
  leader: Character,
  scenarioId: ScenarioId,
  civilizationId: string,
  religionId: string
) {
  const def = getRealLeaderFamily(leader.name, scenarioId);
  if (!def) return;

  const addRel = (
    suffix: string,
    rel: FamilyRelativeDef | undefined,
    role: Character['role'],
    isAncestor = false,
    familyRelation?: Character['familyRelation']
  ): Character | null => {
    if (!rel?.name?.trim()) return null;
    const id = `FAM_${countryId}_${suffix}`;
    const ch = makeFamilyCharacter({
      id,
      name: rel.name.trim(),
      age: rel.age,
      gender: rel.gender,
      isAlive: rel.isAlive ?? true,
      role,
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: isAncestor,
      familyRelation,
    });
    characters[id] = ch;
    return ch;
  };

  const spouse = addRel('SPOUSE', def.spouse, 'spouse', false);
  if (spouse) {
    leader.spouseId = spouse.id;
    spouse.spouseId = leader.id;
  }

  const father = addRel('FATHER', def.father, 'civilian', true, 'father');
  const mother = addRel('MOTHER', def.mother, 'civilian', true, 'mother');
  if (father && mother) {
    father.spouseId = mother.id;
    mother.spouseId = father.id;
  }
  if (father) {
    leader.fatherId = father.id;
    father.childrenIds.push(leader.id);
  }
  if (mother) {
    leader.motherId = mother.id;
    mother.childrenIds.push(leader.id);
  }

  const pGF = addRel('PGF', def.paternalGrandfather, 'civilian', true, 'paternal_grandfather');
  const pGM = addRel('PGM', def.paternalGrandmother, 'civilian', true, 'paternal_grandmother');
  if (pGF && pGM) {
    pGF.spouseId = pGM.id;
    pGM.spouseId = pGF.id;
  }
  if (father) {
    if (pGF) {
      father.fatherId = pGF.id;
      pGF.childrenIds.push(father.id);
    }
    if (pGM) {
      father.motherId = pGM.id;
      pGM.childrenIds.push(father.id);
    }
  }

  const mGF = addRel('MGF', def.maternalGrandfather, 'civilian', true, 'maternal_grandfather');
  const mGM = addRel('MGM', def.maternalGrandmother, 'civilian', true, 'maternal_grandmother');
  if (mGF && mGM) {
    mGF.spouseId = mGM.id;
    mGM.spouseId = mGF.id;
  }
  if (mother) {
    if (mGF) {
      mother.fatherId = mGF.id;
      mGF.childrenIds.push(mother.id);
    }
    if (mGM) {
      mother.motherId = mGM.id;
      mGM.childrenIds.push(mother.id);
    }
  }

  if (def.children && def.children.length > 0) {
    const leaderIsFemale = leader.dna?.gender === 'female';
    def.children.slice(0, 4).forEach((cDef, idx) => {
      const childRole: Character['role'] =
        cDef.role || (idx === 0 ? 'heir' : 'civilian');
      const cid = `FAM_${countryId}_CHILD_${idx}`;
      const child = makeFamilyCharacter({
        id: cid,
        name: cDef.name,
        age: cDef.age,
        gender: cDef.gender,
        isAlive: cDef.isAlive ?? true,
        role: childRole,
        countryId,
        originCountryId: countryId,
        civilizationId,
        religionId,
        fatherId: leaderIsFemale ? spouse?.id || null : leader.id,
        motherId: leaderIsFemale ? leader.id : spouse?.id || null,
      });
      child.education = cDef.age < 18 ? 'economics' : undefined;
      characters[cid] = child;
      leader.childrenIds.push(cid);
      if (spouse) spouse.childrenIds.push(cid);
    });
  }
}

function populateCustomAncestry(
  characters: Record<string, Character>,
  countryId: string,
  leader: Character,
  ancestry: CustomAncestryOptions,
  civilizationId: string,
  religionId: string
) {
  let father: Character | null = null;
  let mother: Character | null = null;
  let pgf: Character | null = null;
  let pgm: Character | null = null;
  let mgf: Character | null = null;
  let mgm: Character | null = null;

  if (ancestry.fatherName?.trim()) {
    father = makeFamilyCharacter({
      id: `ANC_${countryId}_FATHER`,
      name: ancestry.fatherName.trim(),
      age: ancestry.fatherAge ?? Math.min(92, leader.age + 26),
      gender: 'male',
      isAlive: ancestry.fatherAlive ?? false,
      role: ancestry.fatherAlive ? 'minister' : 'civilian',
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: true,
      familyRelation: 'father',
    });
    characters[father.id] = father;
    leader.fatherId = father.id;
    father.childrenIds.push(leader.id);
  }

  if (ancestry.motherName?.trim()) {
    mother = makeFamilyCharacter({
      id: `ANC_${countryId}_MOTHER`,
      name: ancestry.motherName.trim(),
      age: ancestry.motherAge ?? Math.min(90, leader.age + 24),
      gender: 'female',
      isAlive: ancestry.motherAlive ?? false,
      role: ancestry.motherAlive ? 'minister' : 'civilian',
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: true,
      familyRelation: 'mother',
    });
    characters[mother.id] = mother;
    leader.motherId = mother.id;
    mother.childrenIds.push(leader.id);
  }

  if (father && mother) {
    father.spouseId = mother.id;
    mother.spouseId = father.id;
  }

  if (ancestry.paternalGrandfatherName?.trim()) {
    pgf = makeFamilyCharacter({
      id: `ANC_${countryId}_PGF`,
      name: ancestry.paternalGrandfatherName.trim(),
      age: Math.min(96, (father?.age || leader.age + 26) + 25),
      gender: 'male',
      isAlive: false,
      role: 'civilian',
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: true,
      familyRelation: 'paternal_grandfather',
    });
    characters[pgf.id] = pgf;
    if (father) {
      father.fatherId = pgf.id;
      pgf.childrenIds.push(father.id);
    }
  }

  if (ancestry.paternalGrandmotherName?.trim()) {
    pgm = makeFamilyCharacter({
      id: `ANC_${countryId}_PGM`,
      name: ancestry.paternalGrandmotherName.trim(),
      age: Math.min(94, (father?.age || leader.age + 26) + 23),
      gender: 'female',
      isAlive: false,
      role: 'civilian',
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: true,
      familyRelation: 'paternal_grandmother',
    });
    characters[pgm.id] = pgm;
    if (father) {
      father.motherId = pgm.id;
      pgm.childrenIds.push(father.id);
    }
  }

  if (pgf && pgm) {
    pgf.spouseId = pgm.id;
    pgm.spouseId = pgf.id;
  }

  if (ancestry.maternalGrandfatherName?.trim()) {
    mgf = makeFamilyCharacter({
      id: `ANC_${countryId}_MGF`,
      name: ancestry.maternalGrandfatherName.trim(),
      age: Math.min(96, (mother?.age || leader.age + 24) + 25),
      gender: 'male',
      isAlive: false,
      role: 'civilian',
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: true,
      familyRelation: 'maternal_grandfather',
    });
    characters[mgf.id] = mgf;
    if (mother) {
      mother.fatherId = mgf.id;
      mgf.childrenIds.push(mother.id);
    }
  }

  if (ancestry.maternalGrandmotherName?.trim()) {
    mgm = makeFamilyCharacter({
      id: `ANC_${countryId}_MGM`,
      name: ancestry.maternalGrandmotherName.trim(),
      age: Math.min(94, (mother?.age || leader.age + 24) + 23),
      gender: 'female',
      isAlive: false,
      role: 'civilian',
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: true,
      familyRelation: 'maternal_grandmother',
    });
    characters[mgm.id] = mgm;
    if (mother) {
      mother.motherId = mgm.id;
      mgm.childrenIds.push(mother.id);
    }
  }

  if (mgf && mgm) {
    mgf.spouseId = mgm.id;
    mgm.spouseId = mgf.id;
  }

  // Extended relatives (Amca, Hala, Dayı, Teyze)
  const rels = ancestry.extendedRelatives || [];
  rels.forEach((rel, idx) => {
    const cleanName = rel.name?.trim();
    if (!cleanName) return;
    const isPaternal = rel.relation === 'uncle_paternal' || rel.relation === 'aunt_paternal';
    const isMale = rel.relation === 'uncle_paternal' || rel.relation === 'uncle_maternal';
    const parentF = isPaternal ? pgf : mgf;
    const parentM = isPaternal ? pgm : mgm;

    const ch = makeFamilyCharacter({
      id: `ANC_${countryId}_EXT_${idx}`,
      name: cleanName,
      age: Math.max(18, Math.min(95, rel.age || (isPaternal ? (father?.age || leader.age + 22) - 3 : (mother?.age || leader.age + 20) - 3))),
      gender: isMale ? 'male' : 'female',
      isAlive: rel.isAlive,
      role: rel.isAlive ? 'minister' : 'civilian',
      countryId,
      originCountryId: countryId,
      civilizationId,
      religionId,
      isHistoricalAncestor: false,
      familyRelation: rel.relation,
      fatherId: parentF?.id || null,
      motherId: parentM?.id || null,
    });
    ch.stats = {
      management: 29,
      admin: 28,
      military: isMale ? 30 : 25,
      finance: 28,
      diplomacy: 31,
      intrigue: 29,
    };
    characters[ch.id] = ch;
    if (parentF) parentF.childrenIds.push(ch.id);
    if (parentM) parentM.childrenIds.push(ch.id);
  });
}

export function getFamilyRelationLabelTR(
  char: Character,
  leader?: Character | null
): string {
  if (char.familyRelation === 'uncle_paternal') return 'Amca';
  if (char.familyRelation === 'aunt_paternal') return 'Hala';
  if (char.familyRelation === 'uncle_maternal') return 'Dayı';
  if (char.familyRelation === 'aunt_maternal') return 'Teyze';
  if (char.familyRelation === 'father' || (leader?.fatherId && char.id === leader.fatherId)) return 'Baba';
  if (char.familyRelation === 'mother' || (leader?.motherId && char.id === leader.motherId)) return 'Anne';
  if (char.familyRelation === 'paternal_grandfather') return 'Baba Tarafı Dede';
  if (char.familyRelation === 'paternal_grandmother') return 'Baba Tarafı Babaanne';
  if (char.familyRelation === 'maternal_grandfather') return 'Anne Tarafı Dede';
  if (char.familyRelation === 'maternal_grandmother') return 'Anne Tarafı Anneanne';
  if (leader?.childrenIds?.includes(char.id) || char.role === 'heir') {
    return char.role === 'heir' ? 'Çocuk / Varis' : 'Çocuk';
  }
  if ((leader?.spouseId && char.id === leader.spouseId) || char.role === 'spouse') return 'Eş';
  if (char.role === 'general' || char.role === 'marshal') return 'General';
  if (char.role === 'minister') return 'Bakan / Yönetici';
  if (char.role === 'puppet_ruler') return 'Kukla Devlet Lideri';
  return 'Aile Üyesi';
}

export function getLivingFamilyCandidates(
  state: GameState,
  countryId: string
): Array<{ char: Character; label: string }> {
  const country = state.countries[countryId];
  if (!country) return [];
  const leader = state.characters[country.leaderId];
  const childSet = new Set(leader?.childrenIds || []);

  const priority = (ch: Character): number => {
    if (
      ch.familyRelation === 'uncle_paternal' ||
      ch.familyRelation === 'uncle_maternal' ||
      ch.familyRelation === 'aunt_paternal' ||
      ch.familyRelation === 'aunt_maternal'
    ) {
      return 0;
    }
    if (childSet.has(ch.id) || ch.role === 'heir') return 1;
    if (ch.id === leader?.fatherId || ch.id === leader?.motherId || ch.familyRelation === 'father' || ch.familyRelation === 'mother') {
      return 2;
    }
    if (ch.id === leader?.spouseId || ch.role === 'spouse') return 3;
    if (ch.role === 'general' || ch.role === 'marshal') return 4;
    if (ch.role === 'minister') return 5;
    return 6;
  };

  return Object.values(state.characters)
    .filter((ch) => {
      if (!ch.isAlive || ch.id === country.leaderId) return false;
      const belongsToPlayer = ch.countryId === countryId || ch.originCountryId === countryId;
      if (!belongsToPlayer) return false;
      // Don't offer someone who is already ruling another country unless they are still available at home
      if (ch.role === 'puppet_ruler' && ch.countryId !== countryId) return false;
      return true;
    })
    .sort((a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name, 'tr'))
    .map((ch) => ({ char: ch, label: getFamilyRelationLabelTR(ch, leader) }));
}

function populateRealisticStartingBuildings(state: GameState): void {
  const scenarioYear = getScenarioYearFromState(state);
  const trySeed = (prov: Province, bType: Parameters<typeof canConstructBuildingInProvince>[1], gov: Country['government']) => {
    if ((prov.buildings[bType] || 0) > 0) return;
    const def = BUILDINGS.find((b) => b.id === bType);
    if (!def || def.sizeClass === 'mega') return;
    if (canConstructBuildingInProvince(prov, bType, gov, scenarioYear).ok) {
      prov.buildings[bType] = 1;
    }
  };

  for (const prov of Object.values(state.provinces)) {
    const country = state.countries[prov.owner];
    if (!country) continue;
    const gov = country.government;
    const tier = country.globalRank || 80;
    const pop = prov.population || 0;
    const hasPortCap = hasWaterPortCapability(prov);

    if (prov.isCapital) {
      trySeed(prov, 'bank', gov);
      trySeed(prov, 'courthouse', gov);
      trySeed(prov, 'police_station', gov);
      trySeed(prov, 'fortress', gov);
      trySeed(prov, 'barracks', gov);
      if (pop >= 180_000) trySeed(prov, 'hospital', gov);
      else trySeed(prov, 'rural_clinic', gov);
      if (scenarioYear >= 1914 && pop >= 220_000) trySeed(prov, 'railway', gov);
      if (scenarioYear >= 1939 && pop >= 400_000 && tier <= 55) trySeed(prov, 'university', gov);
      if (scenarioYear >= 1960 && pop >= 380_000 && tier <= 65) trySeed(prov, 'highway', gov);
      if (hasPortCap) trySeed(prov, 'port', gov);
      // Capitals with arable land/river get a farm; highland capitals get dairy/market
      trySeed(prov, 'farm', gov);
      if (!prov.buildings.farm) trySeed(prov, 'market_bazaar', gov);
    } else if (pop >= 700_000 || prov.terrain === 'urban') {
      trySeed(prov, 'bank', gov);
      trySeed(prov, 'courthouse', gov);
      trySeed(prov, 'police_station', gov);
      trySeed(prov, 'hospital', gov);
      trySeed(prov, 'market_bazaar', gov);
      if (scenarioYear >= 1914 && tier <= 65) trySeed(prov, 'railway', gov);
      if (scenarioYear >= 1960 && tier <= 50) trySeed(prov, 'highway', gov);
      if (scenarioYear >= 1950 && tier <= 45) trySeed(prov, 'trade_chamber', gov);
      if (pop >= 1_200_000 && tier <= 35 && scenarioYear >= 1950) trySeed(prov, 'university', gov);
      if (hasPortCap) {
        trySeed(prov, 'trade_port', gov);
        if (tier <= 35) trySeed(prov, 'port', gov);
      }
    } else if (pop >= 250_000) {
      trySeed(prov, 'rural_clinic', gov);
      trySeed(prov, 'market_bazaar', gov);
      if (pop >= 400_000 && tier <= 60) trySeed(prov, 'police_station', gov);
      if (scenarioYear >= 1920 && pop >= 420_000 && tier <= 45) trySeed(prov, 'railway', gov);
      if (hasPortCap) {
        if (pop >= 450_000 && tier <= 50) trySeed(prov, 'port', gov);
        else trySeed(prov, 'fishery', gov);
      }
    } else {
      // Smaller rural / highland / desert provinces start with modest era-valid local infrastructure
      trySeed(prov, 'rural_clinic', gov);
      if (hasPortCap) trySeed(prov, 'fishery', gov);
      if (prov.terrain === 'mountain') {
        trySeed(prov, 'outpost_tower', gov);
      }
    }

    // Terrain & agriculture baselines (strictly adhering to regional geographic logic)
    if (prov.terrain === 'mountain') {
      trySeed(prov, 'highland_dairy', gov);
      if (prov.resource === 'industry' || prov.resource === 'coal' || prov.resource === 'iron' || pop >= 120_000) {
        trySeed(prov, 'quarry_mine', gov);
      }
      if (pop >= 550_000) {
        trySeed(prov, 'farm', gov);
      }
    } else if (prov.terrain === 'plains' || prov.resource === 'food' || prov.riverNearId || prov.lakeNearId) {
      trySeed(prov, 'farm', gov);
      if (pop >= 350_000 && tier <= 50) trySeed(prov, 'grain_silo', gov);
    } else if (prov.terrain === 'forest') {
      trySeed(prov, 'timber_mill', gov);
      if (pop >= 120_000) trySeed(prov, 'highland_dairy', gov);
    }

    // Resource cluster extractors (non-mega only)
    if (prov.resource === 'oil' && scenarioYear >= 1920 && (tier <= 60 || pop >= 200_000)) {
      trySeed(prov, 'oil_refinery', gov);
    } else if (prov.resource === 'coal') {
      trySeed(prov, 'coal_mine', gov);
    } else if (prov.resource === 'iron') {
      trySeed(prov, 'iron_mine', gov);
      if (pop >= 550_000 && tier <= 30) trySeed(prov, 'steel_mill', gov);
    } else if (prov.resource === 'gold' && (tier <= 55 || pop >= 180_000)) {
      trySeed(prov, 'gold_mine', gov);
    } else if (prov.resource === 'silver') {
      trySeed(prov, 'silver_mine', gov);
    } else if (prov.resource === 'lithium' && scenarioYear >= 1995 && tier <= 45) {
      trySeed(prov, 'lithium_mine', gov);
    } else if (prov.resource === 'industry' && pop >= 200_000) {
      trySeed(prov, 'artisan_workshop', gov);
      if (pop >= 450_000 && tier <= 40) trySeed(prov, 'textile_factory', gov);
    }

    if (prov.strait && hasPortCap) {
      trySeed(prov, 'port', gov);
      trySeed(prov, 'customs_gate', gov);
    }
  }

  // Ensure every country starts with 1 to 3 inventory-producing factories scaled by size/power
  const invFactoryTypes: Array<'arms_factory' | 'steel_mill' | 'machinery_plant'> = [
    'arms_factory',
    'steel_mill',
    'machinery_plant',
  ];
  const provsByCountry = new Map<string, Province[]>();
  for (const p of Object.values(state.provinces)) {
    const arr = provsByCountry.get(p.owner);
    if (arr) arr.push(p);
    else provsByCountry.set(p.owner, [p]);
  }
  for (const country of Object.values(state.countries)) {
    const owned = provsByCountry.get(country.id);
    if (!owned || owned.length === 0) continue;
    const rank = country.globalRank || 99;
    const targetFactories =
      rank <= 20 || owned.length >= 8
        ? 3
        : rank <= 60 || owned.length >= 3
        ? 2
        : 1;
    let existing = 0;
    for (const p of owned) {
      const b = p.buildings;
      existing += (b.arms_factory || 0) + (b.steel_mill || 0) + (b.machinery_plant || 0) + (b.tank_plant || 0) + (b.chip_fab || 0);
    }
    if (existing >= targetFactories) continue;

    // Sort candidate provinces: capital first, then largest population
    const sorted = [...owned].sort(
      (a, b) => (b.isCapital ? 1 : 0) - (a.isCapital ? 1 : 0) || (b.population || 0) - (a.population || 0)
    );
    let added = 0;
    const need = targetFactories - existing;
    for (let idx = 0; idx < invFactoryTypes.length && added < need; idx++) {
      const fType = invFactoryTypes[idx];
      if (owned.some((p) => (p.buildings[fType] || 0) > 0)) continue;
      const targetProv = sorted[idx % sorted.length];
      targetProv.buildings[fType] = (targetProv.buildings[fType] || 0) + 1;
      added++;
    }
  }

  // Complete every province (including special/exile microstates) to EXACTLY 14 context- and era-appropriate starting buildings
  const TARGET_START_BUILDINGS = 14;
  const isEraAllowed = (id: BuildingType): boolean => {
    if (id === 'solar_microgrid' || id === 'renewable_plant') return scenarioYear >= 1975;
    if (id === 'telecom_tower') return scenarioYear >= 1985;
    if (id === 'technopark' || id === 'tech_academy') return scenarioYear >= 1995;
    if (id === 'nuclear_plant') return scenarioYear >= 1954;
    if (id === 'chip_fab') return scenarioYear >= 1965;
    if (id === 'highway') return scenarioYear >= 1935;
    if (id === 'airport') return scenarioYear >= 1920;
    if (id === 'tourism_resort') return scenarioYear >= 1925;
    return true;
  };
  const balancedPool: BuildingType[] = [
    'market_bazaar',
    'bakery_coop',
    'artisan_workshop',
    'railway',
    'highway',
    'logistics_warehouse',
    'trade_chamber',
    'customs_gate',
    'housing_complex',
    'courthouse',
    'hospital',
    'rural_clinic',
    'bank',
    'happiness_center',
    'park_plaza',
    'police_station',
    'religious_site',
    'grain_silo',
    'weather_observatory',
    'cement_plant',
    'textile_factory',
    'logistics_hub',
    'solar_microgrid',
    'tourism_resort',
    'telecom_tower',
    'tech_academy',
    'barracks',
    'ammo_depot',
    'outpost_tower',
    'border_watch',
    'science_center',
    'university',
    'quarry_mine',
    'bridge_tunnel',
    'agro_processing',
    'highland_dairy',
    'timber_mill',
    'farm',
    'fortress',
    'research_lab',
  ];
  for (const prov of Object.values(state.provinces)) {
    if (!prov.buildings) prov.buildings = {};
    const existingKeys = (Object.keys(prov.buildings) as BuildingType[]).filter((k) => (prov.buildings[k] || 0) > 0);
    const chosen = new Set<BuildingType>(existingKeys);
    if (chosen.size >= TARGET_START_BUILDINGS) continue;

    const add = (id: BuildingType) => {
      if (chosen.size >= TARGET_START_BUILDINGS || chosen.has(id) || !isEraAllowed(id)) return;
      chosen.add(id);
      prov.buildings[id] = 1;
    };

    const hasWaterPort = hasWaterPortCapability(prov);
    const hasFreshWater = Boolean(prov.riverNearId || prov.lakeNearId || prov.riverRole || prov.damName);
    const isCap = Boolean(prov.isCapital);
    const isUrban = isCap || prov.terrain === 'urban' || (prov.population || 0) >= 600_000;

    // Resource-specific priority
    if (prov.resource === 'oil') { add('oil_refinery'); add('pipeline'); }
    else if (prov.resource === 'coal') { add('coal_mine'); add('thermal_plant'); }
    else if (prov.resource === 'iron') { add('iron_mine'); add('steel_mill'); }
    else if (prov.resource === 'gold') { add('gold_mine'); add('market_bazaar'); }
    else if (prov.resource === 'silver') { add('silver_mine'); add('quarry_mine'); }
    else if (prov.resource === 'uranium') { add(scenarioYear >= 1954 ? 'nuclear_plant' : 'research_lab'); add('quarry_mine'); }
    else if (prov.resource === 'lithium') { add('lithium_mine'); add('chip_fab'); }
    else if (prov.resource === 'timber') { add('timber_mill'); add('artisan_workshop'); }
    else if (prov.resource === 'food') { if (prov.terrain !== 'desert' || hasFreshWater) add('farm'); add('grain_silo'); add('agro_processing'); }
    else if (prov.resource === 'industry') { add('textile_factory'); add('cement_plant'); add('machinery_plant'); }

    // Geography & water priority
    if (hasWaterPort) { add('trade_port'); add('fishery'); add('port'); }
    if (hasFreshWater) {
      if (prov.damName || prov.riverRole === 'up') add('dam');
      add('irrigation_canal');
      if (prov.lakeNearId && !hasWaterPort) add('fishery');
      add('bridge_tunnel');
    }
    if (prov.terrain === 'mountain') { add('highland_dairy'); add('quarry_mine'); }
    else if (prov.terrain === 'forest') { add('timber_mill'); add('highland_dairy'); }
    else if (prov.terrain === 'desert') { add('solar_microgrid'); add('renewable_plant'); }
    else if (prov.terrain === 'plains') { add('farm'); add('bakery_coop'); }

    // Capital / urban priority
    if (isCap) {
      add('bank'); add('university'); add('courthouse'); add('hospital');
      add('airport'); add('stock_exchange'); add('telecom_tower'); add('technopark');
    } else if (isUrban) {
      add('hospital'); add('housing_complex'); add('courthouse'); add('trade_chamber');
      add('bank'); add('telecom_tower');
    }

    // Balanced civic & economy completion pool (keeps monthly budget healthy across all nations)
    for (const candidate of balancedPool) {
      if (chosen.size >= TARGET_START_BUILDINGS) break;
      add(candidate);
    }
  }
}

