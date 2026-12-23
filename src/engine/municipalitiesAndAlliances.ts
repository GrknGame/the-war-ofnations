import {
  BuildingType,
  Country,
  GameState,
  NewsItem,
  PoliticalParty,
  Province,
  RiverBasinId,
} from '../types/game';
import {
  BUILDINGS,
  canConstructBuildingInProvince,
} from '../data/factionsAndLore';
import { formatCurrencyAmount } from './currency';
import { formatGameDate } from './dynasty';
import { riverRoleToBasin } from './waterControl';
import { recruitNewGeneral } from './statecraftEnhancements';

// =========================================================================
// 1. REAL DOMESTIC POLITICAL PARTY ALLIANCES
// =========================================================================
interface AllianceRule {
  id: string;
  nameTR: string;
  nameEN: string;
  color: string;
  match: string[]; // case-insensitive substrings matching party name
}

const COUNTRY_ALLIANCE_RULES: Record<string, AllianceRule[]> = {
  TUR: [
    {
      id: 'cumhur',
      nameTR: 'Cumhur İttifakı',
      nameEN: "People's Alliance",
      color: '#f59e0b',
      match: ['ak parti', 'adalet ve kalkınma', 'mhp', 'milliyetçi hareket', 'bbp', 'büyük birlik', 'hüda par'],
    },
    {
      id: 'millet',
      nameTR: 'Muhalefet / Millet Bloku',
      nameEN: 'Nation / Opposition Bloc',
      color: '#ef4444',
      match: ['chp', 'cumhuriyet halk', 'iyi parti', 'i̇yi parti', 'deva', 'gelecek', 'saadet', 'demokrat parti'],
    },
    {
      id: 'emek',
      nameTR: 'Emek ve Özgürlük İttifakı',
      nameEN: 'Labour and Freedom Alliance',
      color: '#a855f7',
      match: ['dem parti', 'halkların eşitlik', 'tip', 'türkiye işçi', 'türki̇ye işçi'],
    },
    {
      id: 'ata',
      nameTR: 'Ata / Milliyetçi Blok',
      nameEN: 'Nationalist Bloc',
      color: '#06b6d4',
      match: ['zafer', 'vatan'],
    },
    {
      id: 'ucuncu',
      nameTR: 'Üçüncü Yol / Bağımsızlar',
      nameEN: 'Third Way / Independents',
      color: '#10b981',
      match: ['yeniden refah', 'yrp', 'anahtar', 'a parti'],
    },
  ],
  USA: [
    { id: 'gop_coal', nameTR: 'Cumhuriyetçi Koalisyon', nameEN: 'Republican Coalition', color: '#ef4444', match: ['cumhuriyetçi', 'gop', 'republican'] },
    { id: 'dem_coal', nameTR: 'Demokrat Koalisyon', nameEN: 'Democratic Coalition', color: '#3b82f6', match: ['demokrat', 'democratic'] },
    { id: 'us_third', nameTR: 'Bağımsız & Üçüncü Parti', nameEN: 'Third-Party Coalition', color: '#10b981', match: ['liberteryen', 'yeşiller', 'green', 'libertarian'] },
  ],
  DEU: [
    { id: 'de_union', nameTR: 'Union (CDU/CSU)', nameEN: 'Union Bloc', color: '#94a3b8', match: ['cdu', 'csu', 'hiristiyan'] },
    { id: 'de_ampel', nameTR: 'Sosyal-Yeşil İttifak', nameEN: 'Centre-Left & Greens', color: '#22c55e', match: ['spd', 'yeşil', 'grünen', 'fdp', 'sosyal demokrat'] },
    { id: 'de_right', nameTR: 'Sağ / Milliyetçi Blok', nameEN: 'Right Bloc', color: '#38bdf8', match: ['afd', 'almanya için alternatif'] },
    { id: 'de_left', nameTR: 'Sol & Halk İttifakı', nameEN: 'Left Bloc', color: '#ec4899', match: ['linke', 'bsw', 'sol'] },
  ],
  GBR: [
    { id: 'uk_lab', nameTR: 'İşçi Partisi Bloku', nameEN: 'Labour Bloc', color: '#ef4444', match: ['işçi', 'labour'] },
    { id: 'uk_con', nameTR: 'Muhafazakâr & Birlikçiler', nameEN: 'Conservative Unionists', color: '#3b82f6', match: ['muhafazakâr', 'conservative', 'tory'] },
    { id: 'uk_lib', nameTR: 'Liberal & Yeşil Blok', nameEN: 'Lib-Dem & Greens', color: '#f59e0b', match: ['liberal', 'yeşil', 'snp', 'green'] },
    { id: 'uk_ref', nameTR: 'Reform Bloku', nameEN: 'Reform Bloc', color: '#06b6d4', match: ['reform', 'ukip'] },
  ],
  FRA: [
    { id: 'fr_ens', nameTR: 'Ensemble (Merkez İttifak)', nameEN: 'Ensemble Centre', color: '#f59e0b', match: ['renaissance', 'ensemble', 'modem', 'macron'] },
    { id: 'fr_nfp', nameTR: 'Yeni Halk Cephesi (NFP)', nameEN: 'New Popular Front', color: '#ef4444', match: ['lfi', 'sosyalist', 'yeşil', 'komünist', 'boyun eğmeyen'] },
    { id: 'fr_rn', nameTR: 'Ulusal Birlik Bloku', nameEN: 'National Rally Bloc', color: '#1d4ed8', match: ['ulusal birlik', 'rn', 'rassemblement', 'reconquête'] },
    { id: 'fr_lr', nameTR: 'Cumhuriyetçiler (Sağ Merkez)', nameEN: 'Centre-Right (LR)', color: '#38bdf8', match: ['cumhuriyetçiler', 'lr'] },
  ],
  IND: [
    { id: 'in_nda', nameTR: 'NDA İttifakı', nameEN: 'NDA Alliance', color: '#f97316', match: ['bjp', 'bharatiya', 'nda', 'shiv sena'] },
    { id: 'in_india', nameTR: 'I.N.D.I.A. Bloku', nameEN: 'I.N.D.I.A. Bloc', color: '#3b82f6', match: ['inc', 'kongre', 'aap', 'aam aadmi', 'cpi', 'komünist'] },
  ],
  BRA: [
    { id: 'br_fa', nameTR: 'Frente Ampla (Sol-Merkez)', nameEN: 'Broad Front', color: '#ef4444', match: ['pt', 'işçi', 'mdb', 'psb'] },
    { id: 'br_cons', nameTR: 'Muhafazakâr Blok', nameEN: 'Conservative Bloc', color: '#22c55e', match: ['pl', 'liberal', 'união', 'pp'] },
  ],
  JPN: [
    { id: 'jp_gov', nameTR: 'LDP–Komeito İktidar Koalisyonu', nameEN: 'LDP–Komeito Coalition', color: '#ef4444', match: ['ldp', 'komeito'] },
    { id: 'jp_opp', nameTR: 'Anayasal Muhalefet Bloku', nameEN: 'Constitutional Opposition', color: '#3b82f6', match: ['cdp', 'ishin', 'dpfp'] },
  ],
  ITA: [
    { id: 'it_cdx', nameTR: 'Centrodestra (Merkez Sağ)', nameEN: 'Centre-Right', color: '#3b82f6', match: ['fratelli', 'fdi', 'lega', 'forza'] },
    { id: 'it_csx', nameTR: 'Centrosinistra (Merkez Sol)', nameEN: 'Centre-Left', color: '#ef4444', match: ['pd', 'demokrat', 'avs', 'sol'] },
    { id: 'it_m5s', nameTR: 'Beş Yıldız & Üçüncü Kutup', nameEN: 'M5S & Third Pole', color: '#f59e0b', match: ['m5s', 'yıldız', 'azione', 'italia viva'] },
  ],
  ESP: [
    { id: 'es_prog', nameTR: 'İlerici Koalisyon', nameEN: 'Progressive Coalition', color: '#ef4444', match: ['psoe', 'sumar', 'podemos'] },
    { id: 'es_right', nameTR: 'Sağ Blok (PP–Vox)', nameEN: 'Right Bloc (PP–Vox)', color: '#3b82f6', match: ['pp', 'halk partisi', 'vox'] },
  ],
  ISR: [
    { id: 'il_right', nameTR: 'Ulusal Kamp İttifakı', nameEN: 'National Camp', color: '#3b82f6', match: ['likud', 'shas', 'dini siyonizm', 'otzma'] },
    { id: 'il_opp', nameTR: 'Değişim Bloku', nameEN: 'Change Bloc', color: '#22c55e', match: ['yesh atid', 'ulusal birlik', 'işçi', 'demokrat', 'yisrael'] },
  ],
  RUS: [
    { id: 'ru_gov', nameTR: 'Birleşik Rusya Çoğunluğu', nameEN: 'United Russia Majority', color: '#3b82f6', match: ['birleşik rusya', 'yedinaya'] },
    { id: 'ru_sys', nameTR: 'Sistemik Muhalefet', nameEN: 'Systemic Opposition', color: '#ef4444', match: ['komünist', 'kprf', 'ldpr', 'adil rusya'] },
  ],
  IDN: [
    { id: 'id_kim', nameTR: 'KIM Plus Koalisyonu', nameEN: 'KIM Plus Coalition', color: '#f59e0b', match: ['gerindra', 'golkar', 'pan', 'demokrat'] },
    { id: 'id_opp', nameTR: 'Değişim & PDI-P Bloku', nameEN: 'Opposition Bloc', color: '#ef4444', match: ['pdi-p', 'pks', 'nasdem', 'pkb'] },
  ],
  PAK: [
    { id: 'pk_coal', nameTR: 'Hükümet Koalisyonu (PDM)', nameEN: 'Ruling Coalition (PDM)', color: '#22c55e', match: ['pml-n', 'ppp'] },
    { id: 'pk_pti', nameTR: 'PTI & Muhalefet Bloku', nameEN: 'PTI Opposition Bloc', color: '#ef4444', match: ['pti', 'cemaat'] },
  ],
  MEX: [
    { id: 'mx_gov', nameTR: 'Sigamos Haciendo Historia', nameEN: 'MORENA Coalition', color: '#b91c1c', match: ['morena', 'pt', 'pvem'] },
    { id: 'mx_opp', nameTR: 'Fuerza y Corazón (Muhalefet)', nameEN: 'Opposition Front', color: '#2563eb', match: ['pan', 'pri', 'prd'] },
  ],
  EGY: [
    { id: 'eg_gov', nameTR: 'Ulusal Liste Koalisyonu', nameEN: 'National List Coalition', color: '#f59e0b', match: ['ulusun geleceği', 'mostaqbal', 'cumhuriyetçi'] },
    { id: 'eg_opp', nameTR: 'Sivil Muhalefet Bloku', nameEN: 'Civic Opposition', color: '#38bdf8', match: ['vefd', 'el-nur', 'sosyal'] },
  ],
  NGA: [
    { id: 'ng_apc', nameTR: 'İktidar Bloku (APC)', nameEN: 'Ruling Bloc (APC)', color: '#22c55e', match: ['apc'] },
    { id: 'ng_opp', nameTR: 'Muhalefet Koalisyonu', nameEN: 'Opposition Coalition', color: '#3b82f6', match: ['pdp', 'işçi', 'labour', 'nnpp'] },
  ],
};

export function ensurePartyAlliances(country: Country, lang: 'tr' | 'en' = 'tr'): void {
  if (!country.parties || country.parties.length === 0) return;
  const rules = COUNTRY_ALLIANCE_RULES[country.id];

  for (const p of country.parties) {
    if (p.allianceId && p.allianceName) continue;
    const nm = (p.name || '').toLocaleLowerCase('tr-TR');
    let matched: AllianceRule | undefined;
    if (rules) {
      matched = rules.find((r) => r.match.some((kw) => nm.includes(kw)));
    }
    if (matched) {
      p.allianceId = `${country.id}_${matched.id}`;
      p.allianceName = lang === 'en' ? matched.nameEN : matched.nameTR;
      p.allianceColor = matched.color;
    } else if (p.isRuling) {
      p.allianceId = `${country.id}_ruling_bloc`;
      p.allianceName = lang === 'en' ? 'Ruling Coalition' : 'İktidar İttifakı';
      p.allianceColor = '#f59e0b';
    } else if (p.ideology === 'nationalist' || p.ideology === 'religious') {
      p.allianceId = `${country.id}_cons_bloc`;
      p.allianceName = lang === 'en' ? 'Conservative / National Bloc' : 'Muhafazakâr / Milliyetçi Blok';
      p.allianceColor = '#38bdf8';
    } else if (p.ideology === 'socialist') {
      p.allianceId = `${country.id}_left_bloc`;
      p.allianceName = lang === 'en' ? 'Progressive / Labour Bloc' : 'Sol / Emek İttifakı';
      p.allianceColor = '#a855f7';
    } else {
      p.allianceId = `${country.id}_civic_bloc`;
      p.allianceName = lang === 'en' ? 'Civic / Reform Alliance' : 'Merkez / Reform İttifakı';
      p.allianceColor = '#10b981';
    }
  }
}

export interface PartyAllianceSummary {
  allianceId: string;
  allianceName: string;
  color: string;
  totalPopularity: number;
  isRuling: boolean;
  parties: PoliticalParty[];
  municipalityCount: number;
}

export function getPartyAllianceSummaries(
  state: GameState,
  country: Country,
  lang: 'tr' | 'en' = 'tr'
): PartyAllianceSummary[] {
  ensurePartyAlliances(country, lang);
  const provs = Object.values(state.provinces).filter((p) => p.owner === country.id);
  const map = new Map<string, PartyAllianceSummary>();

  for (const p of country.parties) {
    const aid = p.allianceId || `${country.id}_indep`;
    const aname = p.allianceName || (lang === 'en' ? 'Independents' : 'Bağımsızlar');
    const acolor = p.allianceColor || '#64748b';
    const cur = map.get(aid) || {
      allianceId: aid,
      allianceName: aname,
      color: acolor,
      totalPopularity: 0,
      isRuling: false,
      parties: [],
      municipalityCount: 0,
    };
    cur.totalPopularity += p.popularity;
    if (p.isRuling) cur.isRuling = true;
    cur.parties.push(p);
    cur.municipalityCount += provs.filter((pr) => pr.mayorPartyId === p.id).length;
    map.set(aid, cur);
  }

  return [...map.values()].sort((a, b) => b.totalPopularity - a.totalPopularity);
}

// =========================================================================
// 2. MUNICIPAL GOVERNANCE (BELEDİYELER) & AUTO CIVIC CONSTRUCTION
// =========================================================================
export const MUNICIPAL_ONLY_CATEGORIES = new Set<string>([
  'social',
  'food',
  'mining_energy',
  'infrastructure',
  'science',
]);

export const MUNICIPAL_BUILDING_IDS = new Set<BuildingType>(
  BUILDINGS.filter((b) => MUNICIPAL_ONLY_CATEGORIES.has(b.category)).map((b) => b.id as BuildingType)
);

export function isMunicipalBuilding(bId: BuildingType): boolean {
  const bDef = BUILDINGS.find((b) => b.id === bId);
  if (bDef && MUNICIPAL_ONLY_CATEGORIES.has(bDef.category)) return true;
  return MUNICIPAL_BUILDING_IDS.has(bId);
}

export function setProvinceMunicipalPriority(
  state: GameState,
  countryId: string,
  provinceId: number,
  priority: 'balanced' | 'social' | 'food' | 'mining_energy' | 'infrastructure' | 'science'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  if (!c || !p || p.owner !== countryId) return { ok: false, msg: 'Geçersiz il seçimi.' };
  p.municipalPriority = priority;
  const labels: Record<string, string> = {
    balanced: 'Dengeli (İhtiyaca Göre)',
    social: 'Halk & Sosyal',
    food: 'Gıda & Tarım',
    mining_energy: 'Maden & Enerji',
    infrastructure: 'Altyapı & Ulaşım',
    science: 'Bilim & Teknoloji',
  };
  return { ok: true, msg: `${p.name} belediye önceliği "${labels[priority]}" olarak güncellendi.` };
}

export function getPlayerControlledPartyId(country: Country): string | null {
  if (!country.isOppositionMode) {
    return country.parties.find((p) => p.isRuling)?.id || country.parties[0]?.id || null;
  }
  const campName = (country.economy.oppositionCampaign?.partyName || country.partyName || '').toLocaleLowerCase('tr-TR');
  const exact = country.parties.find((p) => p.name.toLocaleLowerCase('tr-TR') === campName);
  if (exact) return exact.id;
  const fuzzy = country.parties.find(
    (p) => !p.isRuling && (p.name.toLocaleLowerCase('tr-TR').includes(campName) || campName.includes(p.name.toLocaleLowerCase('tr-TR')))
  );
  if (fuzzy) return fuzzy.id;
  return country.parties.find((p) => !p.isRuling)?.id || null;
}

export function ensureMunicipalitiesInitialized(
  state: GameState,
  country: Country,
  preProvs?: typeof state.provinces[number][]
): void {
  if (!country.parties || country.parties.length === 0) return;
  if (typeof country.economy.municipalBudgetPct !== 'number' || !Number.isFinite(country.economy.municipalBudgetPct)) {
    country.economy.municipalBudgetPct = 10;
  }

  const activeParties = country.parties.filter((p) => !p.isBanned && p.popularity > 0);
  const pool = activeParties.length > 0 ? activeParties : [country.parties[0]];
  const totalWeight = Math.max(1, pool.reduce((s, p) => s + Math.max(1, p.popularity), 0));

  const provList = preProvs ?? Object.values(state.provinces).filter((p) => p.owner === country.id);
  for (const prov of provList) {
    if (prov.mayorPartyId && country.parties.some((p) => p.id === prov.mayorPartyId)) continue;

    // Deterministic weighted assignment so ruling party holds most, opposition holds key cities
    const hash = Math.abs(Math.sin(prov.id * 12.9898 + country.id.charCodeAt(0) * 78.233) * 43758.5453) % 1;
    let roll = hash * totalWeight;
    let picked = pool[0];
    for (const party of pool) {
      roll -= Math.max(1, party.popularity);
      if (roll <= 0) {
        picked = party;
        break;
      }
    }
    prov.mayorPartyId = picked.id;
    prov.mayorPartyName = picked.name;
    prov.municipalBudget = prov.municipalBudget ?? 400;
    prov.municipalBuiltCount = prov.municipalBuiltCount ?? 0;
  }
}

export function getMunicipalitySeatStats(state: GameState, country: Country) {
  ensureMunicipalitiesInitialized(state, country);
  const provs = Object.values(state.provinces).filter((p) => p.owner === country.id);
  const byParty: Record<string, { count: number; population: number }> = {};
  let totalPop = 0;

  for (const p of provs) {
    totalPop += p.population;
    const pid = p.mayorPartyId || '';
    if (!byParty[pid]) byParty[pid] = { count: 0, population: 0 };
    byParty[pid].count += 1;
    byParty[pid].population += p.population;
  }

  return { provs, byParty, totalPop: Math.max(1, totalPop) };
}

export function getMunicipalityPollBonus(state: GameState, country: Country, partyId: string | null): number {
  if (!partyId) return 0;
  const stats = getMunicipalitySeatStats(state, country);
  const held = stats.byParty[partyId];
  if (!held) return 0;
  const popShare = held.population / stats.totalPop;
  return Number(Math.min(4.5, popShare * 6.5).toFixed(2));
}

export function setMunicipalBudgetPct(
  state: GameState,
  countryId: string,
  pct: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const clamped = Math.max(0, Math.min(35, Math.round(pct)));
  c.economy.municipalBudgetPct = clamped;
  return {
    ok: true,
    msg: `Belediye bütçe payı aylık gelirin %${clamped}'i olarak ayarlandı.`,
  };
}

export function transferProvinceMunicipalityBudget(
  state: GameState,
  countryId: string,
  provinceId: number,
  amountUsd: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  if (!c || !p || p.owner !== countryId) return { ok: false, msg: 'Geçersiz il seçimi.' };
  if (amountUsd <= 0 || c.economy.treasury < amountUsd) {
    return { ok: false, msg: `Yetersiz hazine (${formatCurrencyAmount(amountUsd, c)} gerekli).` };
  }
  c.economy.treasury -= amountUsd;
  p.municipalBudget = (p.municipalBudget || 0) + amountUsd;
  return {
    ok: true,
    msg: `${p.name} belediyesine +${formatCurrencyAmount(amountUsd, c)} ek bütçe aktarıldı.`,
  };
}

export function processMunicipalitiesMonthly(
  state: GameState,
  country: Country,
  preProvs?: typeof state.provinces[number][]
): NewsItem[] {
  const news: NewsItem[] = [];
  ensurePartyAlliances(country);
  const provs = preProvs ?? Object.values(state.provinces).filter((p) => p.owner === country.id);
  if (provs.length === 0) return news;
  ensureMunicipalitiesInitialized(state, country, provs);

  const pct = country.economy.municipalBudgetPct ?? 10;
  const baseGrantPool = Math.min(
    Math.max(0, country.economy.treasury * 0.08),
    Math.round(Math.max(0, (country.economy.monthlyIncome || 800) * (pct / 100)))
  );

  // Even without extra grant, local cities retain modest self-generated municipal funds
  const totalPop = Math.max(1, provs.reduce((s, p) => s + p.population, 0));
  const grantDeducted = Math.min(baseGrantPool, Math.round(country.economy.treasury * 0.2));
  if (grantDeducted > 0 && !country.isOppositionMode) {
    country.economy.treasury = Math.max(0, country.economy.treasury - grantDeducted);
  }

  let builtThisMonth = 0;
  const maxBuildsPerMonth = country.isPlayer ? 3 : 1;
  const scenarioYear = (Number(state.scenarioId) || 2026) + Math.floor(state.day / 365);

  // Sort richest/highest-budget municipalities first so they build naturally
  const ranked = [...provs].sort((a, b) => (b.municipalBudget || 0) - (a.municipalBudget || 0));

  for (const prov of ranked) {
    const share = (prov.population / totalPop) * grantDeducted;
    const localSelf = 35 + Math.min(140, Math.round((prov.population / 300000) * 22));
    prov.municipalBudget = Math.min(
      25000,
      Math.round((prov.municipalBudget || 0) + share + localSelf)
    );

    if (builtThisMonth >= maxBuildsPerMonth) continue;
    if ((prov.municipalBudget || 0) < 1650) continue;

    // Pick a fitting municipal building based on real city needs & player priority
    const candidates = BUILDINGS.filter((b) => {
      if (!MUNICIPAL_ONLY_CATEGORIES.has(b.category)) return false;
      const curLvl = prov.buildings[b.id as BuildingType] || 0;
      if (curLvl >= (b.maxLevel || 3)) return false;
      if ((b.costTreasury || 2000) > (prov.municipalBudget || 0)) return false;
      return canConstructBuildingInProvince(prov, b.id as BuildingType, country.government, scenarioYear).ok;
    });

    if (candidates.length === 0) continue;

    const prio = prov.municipalPriority || 'balanced';
    const scoreBuilding = (b: (typeof BUILDINGS)[number]): number => {
      const curLvl = prov.buildings[b.id as BuildingType] || 0;
      let score = 40 - curLvl * 18;
      if (prio !== 'balanced' && b.category === prio) score += 38;

      // Dynamic city-need heuristics
      const loyalty = prov.loyalty ?? 70;
      const unrest = prov.unrest ?? 0;
      const infraCount =
        (prov.buildings.highway || 0) + (prov.buildings.railway || 0) + (prov.buildings.logistics_hub || 0);
      const foodCount =
        (prov.buildings.farm || 0) + (prov.buildings.grain_silo || 0) + (prov.buildings.bakery_coop || 0);
      const energyCount =
        (prov.buildings.solar_microgrid || 0) + (prov.buildings.quarry_mine || 0) + (prov.buildings.nuclear_plant || 0);
      const sciCount =
        (prov.buildings.tech_academy || 0) + (prov.buildings.science_center || 0) + (prov.buildings.university || 0);

      if (b.category === 'social' && (loyalty < 65 || unrest > 15)) score += 26;
      if (b.category === 'food' && foodCount < 2) score += 22;
      if (b.category === 'infrastructure' && infraCount < 2) score += 24;
      if (b.category === 'mining_energy' && energyCount < 1) score += 20;
      if (b.category === 'science' && sciCount < 1 && (prov.population || 0) > 250000) score += 20;
      if (b.sizeClass === 'small') score += 6;
      return score;
    };

    candidates.sort((a, b) => scoreBuilding(b) - scoreBuilding(a));
    const pick = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
    const bId = pick.id as BuildingType;

    prov.municipalBudget = Math.max(0, (prov.municipalBudget || 0) - pick.costTreasury);
    prov.buildings[bId] = (prov.buildings[bId] || 0) + 1;
    prov.municipalBuiltCount = (prov.municipalBuiltCount || 0) + 1;
    prov.lastMunicipalBuild = `${pick.nameTR} (Sv.${prov.buildings[bId]})`;
    if (pick.loyaltyBonus) {
      prov.loyalty = Math.min(100, prov.loyalty + Math.min(3, pick.loyaltyBonus * 0.5));
    }
    builtThisMonth += 1;

    if (country.isPlayer) {
      news.push({
        id: `n_muni_${state.day}_${prov.id}_${bId}`,
        day: state.day,
        dateStr: formatGameDate(state),
        category: 'economy',
        title: `${prov.name} Belediyesi: ${pick.nameTR} Tamamlandı`,
        body: `${prov.mayorPartyName || 'Yerel Belediye'} kendi bütçesiyle ${pick.nameTR} (Sv.${prov.buildings[bId]}) yatırımını hizmete aldı.`,
        countryId: country.id,
      });
    }
  }

  return news.slice(0, 2);
}

// =========================================================================
// 3. ONE-CLICK AUTO-ASSIGN GENERALS TO ARMIES
// =========================================================================
export function autoAssignGeneralsToArmies(
  state: GameState,
  countryId: string,
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string; assignedCount: number } {
  const armiesWithoutGen = Object.values(state.armies).filter(
    (a) => a.ownerId === countryId && (!a.generalId || !state.characters[a.generalId]?.isAlive)
  );
  if (armiesWithoutGen.length === 0) {
    return {
      ok: true,
      assignedCount: 0,
      msg:
        lang === 'en'
          ? 'All armies already have a commander assigned.'
          : 'Tüm ordularda zaten general atanmış durumda.',
    };
  }

  const usedIds = new Set(
    Object.values(state.armies)
      .filter((a) => a.ownerId === countryId && a.generalId && state.characters[a.generalId]?.isAlive)
      .map((a) => a.generalId as string)
  );

  const freeGenerals = Object.values(state.characters)
    .filter(
      (ch) =>
        ch.countryId === countryId &&
        ch.isAlive &&
        (ch.role === 'general' || ch.role === 'marshal') &&
        !usedIds.has(ch.id)
    )
    .sort((a, b) => b.stats.military - a.stats.military);

  // If no free generals, recycle top generals only after assigning free ones
  let assignedCount = 0;
  let recruitedCount = 0;
  for (const army of armiesWithoutGen) {
    const pick = freeGenerals.shift();
    if (pick) {
      army.generalId = pick.id;
      assignedCount += 1;
    } else {
      // Try recruiting a fresh general if treasury allows (max 2 auto-recruits per click)
      if (recruitedCount < 2) {
        const rec = recruitNewGeneral(state, countryId, lang);
        if (rec.ok && rec.generalId) {
          army.generalId = rec.generalId;
          assignedCount += 1;
          recruitedCount += 1;
          continue;
        }
      }
      break;
    }
  }

  if (assignedCount === 0) {
    return {
      ok: false,
      assignedCount: 0,
      msg:
        lang === 'en'
          ? 'No free general available and insufficient treasury to recruit one (1.2K needed).'
          : 'Boşta general yok ve yeni general almak için hazine yetersiz (1.2K gerekli).',
    };
  }

  const remaining = armiesWithoutGen.length - assignedCount;
  return {
    ok: true,
    assignedCount,
    msg:
      lang === 'en'
        ? `Assigned commanders to ${assignedCount} army(s)${recruitedCount ? ` (${recruitedCount} newly recruited)` : ''}${remaining ? `. ${remaining} still need generals.` : '.'}`
        : `${assignedCount} orduya general atandı${recruitedCount ? ` (${recruitedCount} yeni atandı)` : ''}${remaining ? `. ${remaining} ordu hâlâ general bekliyor.` : '!'}`,
  };
}

export function quickAssignGeneralToArmy(
  state: GameState,
  countryId: string,
  armyId: string,
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) {
    return { ok: false, msg: lang === 'en' ? 'Army not found.' : 'Ordu bulunamadı.' };
  }
  const usedIds = new Set(
    Object.values(state.armies)
      .filter((a) => a.ownerId === countryId && a.id !== armyId && a.generalId && state.characters[a.generalId]?.isAlive)
      .map((a) => a.generalId as string)
  );
  const free = Object.values(state.characters)
    .filter(
      (ch) =>
        ch.countryId === countryId &&
        ch.isAlive &&
        (ch.role === 'general' || ch.role === 'marshal') &&
        !usedIds.has(ch.id)
    )
    .sort((a, b) => b.stats.military - a.stats.military)[0];

  if (free) {
    army.generalId = free.id;
    return {
      ok: true,
      msg:
        lang === 'en'
          ? `${free.name} (Mil ${free.stats.military}) assigned to ${army.name}.`
          : `${free.name} (Askerî ${free.stats.military}) → ${army.name} komutanlığına atandı.`,
    };
  }

  const rec = recruitNewGeneral(state, countryId, lang);
  if (rec.ok && rec.generalId) {
    army.generalId = rec.generalId;
    const g = state.characters[rec.generalId];
    return {
      ok: true,
      msg:
        lang === 'en'
          ? `Recruited & assigned ${g?.name || 'General'} to ${army.name}.`
          : `Yeni general ${g?.name || ''} alındı ve ${army.name} komutanlığına atandı.`,
    };
  }

  return rec;
}

// =========================================================================
// 4. BALANCED, LONG-TERM STRATEGIC DAM CONSTRUCTION
// =========================================================================
export const MAX_NEW_STRATEGIC_DAMS_PER_COUNTRY = 4;
export const STRATEGIC_DAM_COST_USD = 6800;

function inferDamBasin(p: Province): RiverBasinId {
  const parsed = riverRoleToBasin(p.riverRole);
  if (parsed) return parsed.basin;
  const n = (p.riverNearId || p.name || '').toLowerCase();
  if (n.includes('tigris') || n.includes('dicle')) return 'dicle';
  if (n.includes('nile') || n.includes('nil')) return 'nil';
  if (n.includes('yangtze')) return 'yangtze';
  if (n.includes('indus')) return 'indus';
  if (n.includes('danube') || n.includes('tuna')) return 'tuna';
  if (n.includes('parana')) return 'parana';
  if (n.includes('colorado')) return 'colorado';
  return 'firat';
}

export function getCountryBuiltStrategicDamCount(state: GameState, countryId: string): number {
  const c = state.countries[countryId];
  const queued = c?.economy.damBuildQueue?.length || 0;
  const built = Object.values(state.damStates || {}).filter((d) => {
    const prov = state.provinces[d.provinceId];
    return prov && (prov.occupiedBy || prov.owner) === countryId && d.damId.startsWith('DAM_USER_');
  }).length;
  return built + queued;
}

export function getEligibleDamProvinces(state: GameState, countryId: string): Province[] {
  const c = state.countries[countryId];
  if (!c) return [];
  const existingDamProvs = new Set(Object.values(state.damStates || {}).map((d) => d.provinceId));
  const queuedDamProvs = new Set((c.economy.damBuildQueue || []).map((q) => q.provinceId));

  return Object.values(state.provinces)
    .filter((p) => {
      if (p.owner !== countryId) return false;
      if (existingDamProvs.has(p.id) || queuedDamProvs.has(p.id)) return false;
      if (p.terrain === 'desert') return false;
      // Only suitable river/mountain/basin provinces (not random coastal cities)
      const isRiverBasin = Boolean(p.riverRole || p.riverNearId || p.lakeNearId);
      const isMountainInland = p.terrain === 'mountain' && !p.isSeaCoast;
      return isRiverBasin || isMountainInland;
    })
    .sort((a, b) => {
      const aScore = (a.riverRole ? 3 : 0) + (a.riverNearId ? 2 : 0) + (a.terrain === 'mountain' ? 1 : 0);
      const bScore = (b.riverRole ? 3 : 0) + (b.riverNearId ? 2 : 0) + (b.terrain === 'mountain' ? 1 : 0);
      return bScore - aScore || b.population - a.population;
    })
    .slice(0, 12);
}

export function startStrategicDamProject(
  state: GameState,
  countryId: string,
  provinceId: number,
  customName?: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  if (!c || !p || p.owner !== countryId) {
    return { ok: false, msg: 'Geçersiz il seçimi.' };
  }
  const used = getCountryBuiltStrategicDamCount(state, countryId);
  if (used >= MAX_NEW_STRATEGIC_DAMS_PER_COUNTRY) {
    return {
      ok: false,
      msg: `Ülke başına en fazla ${MAX_NEW_STRATEGIC_DAMS_PER_COUNTRY} yeni stratejik baraj projesi yapılabilir.`,
    };
  }
  const eligible = getEligibleDamProvinces(state, countryId);
  if (!eligible.some((x) => x.id === provinceId)) {
    return {
      ok: false,
      msg: 'Bu il yeni bir stratejik baraj için uygun nehir/havza koşuluna sahip değil.',
    };
  }
  if (c.economy.treasury < STRATEGIC_DAM_COST_USD) {
    return {
      ok: false,
      msg: `Yetersiz hazine (${formatCurrencyAmount(STRATEGIC_DAM_COST_USD, c)} gerekli).`,
    };
  }

  c.economy.treasury -= STRATEGIC_DAM_COST_USD;
  const durationDays = 270 + (p.terrain === 'mountain' ? 90 : 30);
  const damName = (customName && customName.trim()) || `${p.name} Barajı & HES`;
  const parsed = riverRoleToBasin(p.riverRole);
  const riverBasinId = inferDamBasin(p);
  const upstreamRole = parsed?.role || (p.terrain === 'mountain' ? 'up' : 'mid');

  if (!c.economy.damBuildQueue) c.economy.damBuildQueue = [];
  c.economy.damBuildQueue.push({
    id: `DAM_Q_${state.day}_${p.id}`,
    provinceId: p.id,
    damName,
    riverBasinId,
    upstreamRole,
    startedDay: state.day,
    finishDay: state.day + durationDays,
    costUsd: STRATEGIC_DAM_COST_USD,
  });

  return {
    ok: true,
    msg: `${damName} inşası başlatıldı (${durationDays} gün sürecek).`,
  };
}

export function processDamProjectsMonthly(state: GameState, country: Country): NewsItem[] {
  const queue = country.economy.damBuildQueue;
  if (!queue || queue.length === 0) return [];
  const news: NewsItem[] = [];
  const remaining: typeof queue = [];

  for (const q of queue) {
    if (state.day >= q.finishDay) {
      const prov = state.provinces[q.provinceId];
      if (prov) {
        if (!state.damStates) state.damStates = {};
        const damId = `DAM_USER_${prov.id}`;
        state.damStates[damId] = {
          damId,
          damName: q.damName,
          provinceId: prov.id,
          riverBasinId: q.riverBasinId,
          upstreamRole: q.upstreamRole,
          flowMode: 'open',
          integrity: 100,
          sabotagedUntilDay: 0,
          lastActionDay: state.day,
        };
        prov.damName = q.damName;
        prov.buildings.dam = Math.min(3, (prov.buildings.dam || 0) + 1);
        country.economy.electricitySupply = (country.economy.electricitySupply || 100) + 85;
        country.economy.resources.food = Math.round(country.economy.resources.food + 35);
        news.push({
          id: `n_dam_done_${state.day}_${prov.id}`,
          day: state.day,
          dateStr: formatGameDate(state),
          category: 'maritime',
          title: `${q.damName} Tamamlandı!`,
          body: `${prov.name} havzasındaki uzun süreli baraj projesi devreye girdi (+85 MW elektrik, su rezervi ve tarımsal sulama).`,
          countryId: country.id,
          isHeadline: country.isPlayer,
        });
      }
    } else {
      remaining.push(q);
    }
  }
  country.economy.damBuildQueue = remaining;
  return news;
}
