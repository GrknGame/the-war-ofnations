import {
  CIVILIZATIONS,
  COUNTRY_FACTION_PROFILES,
  GOVERNMENTS,
  HISTORICAL_CHARACTERS,
  LEADER_TRAITS,
  REGIONAL_FACTION_TEMPLATES,
  RELIGIONS,
  RESEARCH_TREE,
} from '../data/factionsAndLore';
import {
  ArmyUnit,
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
} from '../types/game';
import { formatGameDate } from './dynasty';
import { generateRandomDNA } from '../visuals/portrait';
import {
  buildDynamicPartiesSet,
  generateRandomPartyName,
  getRealCountryParties,
} from '../data/politicalParties';
import { loadSavedMapLabels } from '../network/mapLabelsApi';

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

export interface GameSetupOptions {
  scenarioId: ScenarioId;
  countryId: string;
  useHistoricalLeader: boolean;
  customCountryName?: string;
  customPartyName?: string;
  leaderName?: string;
  leaderAge?: number;
  gender?: 'male' | 'female';
  civilizationId: string;
  religionId: string;
  government: GovernmentType;
  traits: string[];
  dna: PortraitDNA;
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
  const civ = CIVILIZATIONS.find((c) => c.id === country.civilizationId);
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

  for (const mod of [civ, rel, gov]) {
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
      buildings: rp.isCapital ? { bank: 1, farm: 1, ...(rp.terrain === 'coastal' ? { port: 1 } : {}) } : {},
      fortLevel: rp.isCapital ? 1 : 0,
      unrest: 0,
    };
    if (!provsByCountry[rp.owner]) provsByCountry[rp.owner] = [];
    provsByCountry[rp.owner].push(rp.id);
  }

  // 2. Build all 195 countries
  const scenarioHist = HISTORICAL_CHARACTERS[opts.scenarioId] || {};
  for (const mc of mapData.countries) {
    const isPlayer = mc.iso3 === opts.countryId;
    const isExtraMp = opts.extraPlayerCountries?.find((ep) => ep.countryId === mc.iso3);
    const ownedIds = provsByCountry[mc.iso3] || [];

    const chosenGov: GovernmentType = isPlayer
      ? opts.government
      : isExtraMp?.government || mc.gov;
    const chosenCiv = isPlayer ? opts.civilizationId : mc.civ;
    const chosenRel = isPlayer ? opts.religionId : mc.rel;

    // Leader creation (20-35 base stats, upgradable up to 100 via Research)
    const histPreset = scenarioHist[mc.iso3]?.leader;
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

    if (isPlayer && !opts.useHistoricalLeader) {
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
        isPlayer && !opts.useHistoricalLeader && opts.leaderName
          ? opts.leaderName
          : histPreset?.name || `${mc.nameEN} Leader`,
      age:
        isPlayer && !opts.useHistoricalLeader && opts.leaderAge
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
      dna:
        isPlayer && !opts.useHistoricalLeader
          ? opts.dna
          : histPreset?.dna || generateRandomDNA('male', chosenGov === 'military_dict' ? 'military' : 'suit'),
    };
    characters[leaderId] = leaderChar;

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

    // Political parties: real-world parties for existing nations, random party for custom player creations
    const isCustomCreation =
      isPlayer && (!opts.useHistoricalLeader || Boolean(opts.customCountryName?.trim()));
    const typedCustomParty = isPlayer ? opts.customPartyName?.trim() : undefined;

    let parties = getRealCountryParties(mc.iso3, mc.nameTR, opts.scenarioId, typedCustomParty);
    if (isCustomCreation) {
      const rulingPartyName =
        typedCustomParty ||
        generateRandomPartyName({ kind: 'custom', government: chosenGov });
      parties = buildDynamicPartiesSet(mc.iso3, rulingPartyName, chosenGov, 'custom');
    }
    const partyName = parties[0]?.name || `${mc.nameTR} Ulusal Partisi`;

    const startTreasury = Math.round(
      Math.max(8500, Math.min(280000, (mc.population / 2200) * (mc.rank <= 15 ? 1.8 : 1)))
    );

    countries[mc.iso3] = {
      id: mc.iso3,
      iso2: mc.iso2,
      rank: mc.rank,
      nameTR: isPlayer && opts.customCountryName ? opts.customCountryName : mc.nameTR,
      nameEN: isPlayer && opts.customCountryName ? opts.customCountryName : mc.nameEN,
      partyName,
      capital: mc.capital,
      population: mc.population,
      areaKm2: mc.areaKm2,
      currencyCode: mc.currencyCode,
      currencyName: mc.currencyName,
      usdRate: mc.usdRate,
      baseUsdRate: mc.usdRate,
      color: mc.color,
      region: mc.region,
      civilizationId: chosenCiv,
      religionId: chosenRel,
      government: chosenGov,
      govLockedUntilDay: 0,
      leaderId,
      isPlayer: isPlayer || Boolean(isExtraMp),
      vassalOf: null,
      stability: 64,
      legitimacy: 72,
      mediaControl: chosenGov === 'one_party' || chosenGov === 'military_dict' ? 75 : 35,
      unrest: 8,
      mobilization: 'none',
      doctrine: 'balanced',
      researchPoints: 0,
      completedTechs: [],
      activeTechId: null,
      techProgress: 0,
      nextElectionDay: 365 * 5,
      ohalUntilDay: 0,
      powerScore: Math.max(10, Math.round(mc.population / 500000 + ownedIds.length * 8)),
      globalRank: mc.rank,
      economy: {
        treasury: startTreasury,
        secretTreasury: Math.round(startTreasury * 0.12) + secretVaultBonus,
        annualDiverted: 0,
        debt: 0,
        interestRate: mc.rank <= 15 ? 6.5 : 11.5,
        inflation: mc.rank <= 15 ? 4.2 : 9.5,
        taxRate: 22,
        spending: {
          military: 50,
          welfare: 50,
          research: 40,
          intel: 35,
          media: 30,
        },
        resources: {
          oil: mc.rank <= 20 ? 180 : 60,
          gold: mc.rank <= 20 ? 90 : 30,
          silver: 80,
          food: 160 + ownedIds.length * 8,
          iron: 120,
          coal: 110,
          timber: 120,
          uranium: mc.rank <= 10 ? 25 : 4,
          lithium: mc.rank <= 20 ? 30 : 5,
        },
        monthlyIncome: Math.round(startTreasury * 0.12),
        monthlyExpense: Math.round(startTreasury * 0.08),
        printedMoneyThisYear: 0,
      },
      cabinet: {
        clericId: null,
        clericSkill: 28,
        economistId: null,
        economistSkill: 32,
        marshalId: histGens[0]?.id || null,
        marshalSkill: 35,
        securityChiefSkill: mc.rank <= 15 ? 48 : 28,
      },
      factions,
      parties,
      relations: {},
      sanctionedBy: [],
      blocId: null,
      straitsTollMultiplier: 1.0,
      damCutoffActive: false,
      warExhaustion: 0,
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
      const unitSlots = mc.rank <= 10 ? 4 : mc.rank <= 35 ? 2 : 1;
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
          manpower: mc.rank <= 15 ? 16000 : 11000,
          morale: 85,
          supply: 100,
          equipment: 100,
          training: mc.rank <= 15 ? 82 : 70,
          generalId: histGens[u]?.id || null,
        };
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
    contracts: [],
    ultimatums: [],
    intrigues: [],
    news: [],
    activeCrisis: null,
    globalOilPrice: 78,
    globalFoodPrice: 28,
    historyLog: [],
    customEvents: [],
    pendingModals: {},
    tutorialStep: 0,
  };

  // Apply historical scenario alliances & wars
  applyScenarioDiplomacy(state, opts.scenarioId);
  recomputeGlobalRanks(state);

  // Initial Chronicle Snapshot
  const playerC = state.countries[opts.countryId];
  const playerProvs = Object.values(state.provinces).filter((p) => p.owner === opts.countryId);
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
        : 'Devlet hazinesi, ordu karargahı ve dışişleri makamları emirlerinizi bekliyor.',
    countryId: opts.countryId,
  });

  return state;
}

function setPairRelation(
  state: GameState,
  a: string,
  b: string,
  score: number,
  opts?: { atWar?: boolean; alliance?: boolean }
) {
  const cA = state.countries[a];
  const cB = state.countries[b];
  if (!cA || !cB) return;
  const rel = {
    score,
    atWar: Boolean(opts?.atWar),
    allianceUntilDay: opts?.alliance ? 365 * 8 : 0,
    nonAggressionUntilDay: opts?.alliance ? 365 * 8 : 0,
    militaryAccess: Boolean(opts?.alliance),
    embargo: Boolean(opts?.atWar),
    casusBelliUntilDay: 0,
    truceUntilDay: 0,
    lastEnvoyDay: 0,
  };
  cA.relations[b] = { ...rel };
  cB.relations[a] = { ...rel };
}

function applyScenarioDiplomacy(state: GameState, scenarioId: ScenarioId) {
  if (scenarioId === '1914') {
    setPairRelation(state, 'DEU', 'TUR', 75, { alliance: true });
    setPairRelation(state, 'DEU', 'AUT', 85, { alliance: true });
    setPairRelation(state, 'GBR', 'FRA', 85, { alliance: true });
    setPairRelation(state, 'FRA', 'RUS', 80, { alliance: true });
    setPairRelation(state, 'DEU', 'FRA', -100, { atWar: true });
    setPairRelation(state, 'DEU', 'RUS', -100, { atWar: true });
    state.wars['WAR_1914_GW'] = {
      id: 'WAR_1914_GW',
      name: 'Büyük Savaş (1914)',
      attackers: ['DEU', 'AUT'],
      defenders: ['FRA', 'RUS', 'GBR'],
      startDay: 0,
      warScore: 0,
    };
  } else if (scenarioId === '1920') {
    // 1920 Turkish War of Independence
    setPairRelation(state, 'TUR', 'GRC', -100, { atWar: true });
    setPairRelation(state, 'TUR', 'GBR', -75);
    setPairRelation(state, 'TUR', 'FRA', -65);
    setPairRelation(state, 'TUR', 'RUS', 45);
    state.wars['WAR_1920_INDEP'] = {
      id: 'WAR_1920_INDEP',
      name: 'Kurtuluş Savaşı (Batı Cephesi)',
      attackers: ['GRC'],
      defenders: ['TUR'],
      startDay: 0,
      warScore: -10,
    };
    // Assign Izmir (west Anatolia) initially occupied by GRC in 1920 if available
    const izmir = Object.values(state.provinces).find(
      (p) => p.core === 'TUR' && (p.name.toLowerCase().includes('izmir') || p.name.toLowerCase().includes('aydin'))
    );
    if (izmir) {
      izmir.owner = 'GRC';
      state.armies['ARMY_GRC_1920'] = {
        id: 'ARMY_GRC_1920',
        name: 'Küçük Asya Ordusu',
        ownerId: 'GRC',
        provinceId: izmir.id,
        targetProvinceId: null,
        moveProgress: 0,
        stance: 'attack',
        unitType: 'infantry',
        manpower: 16000,
        morale: 80,
        supply: 90,
        generalId: null,
      };
    }
  } else if (scenarioId === '1939') {
    setPairRelation(state, 'DEU', 'ITA', 80, { alliance: true });
    setPairRelation(state, 'GBR', 'FRA', 85, { alliance: true });
    setPairRelation(state, 'DEU', 'POL', -100, { atWar: true });
    setPairRelation(state, 'DEU', 'FRA', -90, { atWar: true });
    setPairRelation(state, 'DEU', 'GBR', -90, { atWar: true });
    state.wars['WAR_1939_WW2'] = {
      id: 'WAR_1939_WW2',
      name: 'II. Dünya Savaşı',
      attackers: ['DEU'],
      defenders: ['POL', 'FRA', 'GBR'],
      startDay: 0,
      warScore: 15,
    };
  } else {
    // 2026 modern tensions
    setPairRelation(state, 'USA', 'GBR', 85, { alliance: true });
    setPairRelation(state, 'USA', 'DEU', 72, { alliance: true });
    setPairRelation(state, 'TUR', 'AZE', 95, { alliance: true });
    setPairRelation(state, 'USA', 'CHN', -45);
    setPairRelation(state, 'USA', 'RUS', -65);
    setPairRelation(state, 'RUS', 'UKR', -100, { atWar: true });
    state.wars['WAR_2026_EE'] = {
      id: 'WAR_2026_EE',
      name: 'Doğu Avrupa Cephesi',
      attackers: ['RUS'],
      defenders: ['UKR'],
      startDay: 0,
      warScore: 5,
    };
  }
}

export function recomputeGlobalRanks(state: GameState) {
  const list = Object.values(state.countries).filter((c) => !c.isExileMode && !c.id.startsWith('REB_'));
  const provCounts: Record<string, number> = {};
  for (const p of Object.values(state.provinces)) {
    provCounts[p.owner] = (provCounts[p.owner] || 0) + 1;
  }
  const armyPower: Record<string, number> = {};
  for (const a of Object.values(state.armies)) {
    armyPower[a.ownerId] = (armyPower[a.ownerId] || 0) + a.manpower / 1000;
  }

  for (const c of list) {
    const pCount = provCounts[c.id] || 0;
    const mPow = armyPower[c.id] || 0;
    const techPow = c.completedTechs.length * 40;
    const econPow = Math.max(0, c.economy.treasury / 2500 + c.economy.monthlyIncome / 120);
    c.powerScore = Math.round(pCount * 12 + mPow * 2.5 + techPow + econPow);
  }

  list.sort((a, b) => b.powerScore - a.powerScore);
  list.forEach((c, idx) => {
    c.globalRank = idx + 1;
  });
}
