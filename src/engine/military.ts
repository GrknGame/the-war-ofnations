import {
  ActiveBattle,
  ArmyUnit,
  BattleOutcome,
  Country,
  GameState,
  NewsItem,
  PeaceOfferTerms,
  Province,
  ResourceType,
  StrategicStraitId,
  UnitType,
  War,
  WeatherType,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { declareWar } from './diplomacy';
import { getCountryModifiers, recomputeGlobalRanks } from './state';
import { getLawModifiers } from './governance';
import { generateRandomDNA } from '../visuals/portrait';
import { getProvinceLogisticsBonus } from './industrialEconomy';
import { handleBombingOnProvinceConstructions } from './construction';
import { formatCurrencyAmount } from './currency';
import { bumpVisibilityRevision } from './unitVisibility';
import { orgRecruitUnitAtCenter } from './statelessOrg';
import { checkAndApplyStraitViolation } from './globalBankingAndGovernance';
import {
  awardBattleExperience,
  getArmyVeteranMultiplier,
  getCountryWeaponDesignBonus,
  getWarPlanCombatModifier,
} from './warfareAdvanced';
import { splitCountryContiguous } from './countrySplit';
import { ensureCountryResearchSystem } from './researchAdvanced';
import { recordHistoricalMemory } from './worldSystems';
import { checkBorderTroopBuildupDialogue } from './leaderDialogues';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getExcludedPlayerLeaderNames,
  randomizePartiesOnPoliticalShift,
} from '../data/politicalParties';
import { BUILDINGS } from '../data/factionsAndLore';
import {
  getCountryConscriptionStatus,
  syncCountryPopulationFromProvinces,
} from '../data/provincePopulation';
import {
  OCEAN_ONLY_UNIT_TYPES,
  canSpawnNavalInProvince,
  ensurePortAnchorsOnState,
  findNearestCoastalProvince,
  findOpenSeaWaypoints,
  findSeaRoute,
  getNavalWorldPosition,
  hasWaterPortCapability,
  refreshNavalPortOffsets,
  snapToNearestWater,
  spawnNavalUnit,
} from './navalAnchors';

// Tunable Fuel / Oil Logistics Constants
export const FUEL_RATE_PEACE_MULT = 0.04; // Barışta konuşlu beklerken düşük bakım tüketimi (yıllarca yeter)
export const FUEL_RATE_MOVE_MULT = 0.72; // İntikal / devriye sırasında tüketim
export const FUEL_RATE_WAR_MULT = 0.95; // Savaş durumunda yüksek hazırlık tüketimi
export const FUEL_RATE_COMBAT_MULT = 1.55; // Aktif muharebe tüketimi
export const FUEL_RATE_DAILY_BASE = 0.22; // Birim yoğunluk başına günlük temel varil çarpanı
export const FUEL_RATE_PRIORITY_CIVILIAN_SCALE = 0.25; // Askeri yakıt önceliğinde sivil kullanım %75 kısıtlanır
export const EMERGENCY_OIL_PACK_AMOUNT = 60;
export const EMERGENCY_OIL_PACK_COST_USD = 240;

export type UnitBranch = 'land' | 'air' | 'navy';

export interface UnitSpec {
  category: UnitBranch;
  cost: number;
  manpower: number;
  power: number;
  mobility: number;
  baseTraining: number;
  usesFuel: boolean;
  fuelIntensity: number;
  nameTR: string;
  nameEN: string;
  descTR: string;
  navalTransportCapacity?: number;
  airTransportCapacity?: number;
  airStrikePower?: number;
  trainDays?: number;
}

export type IndustrialStockKey = 'steel' | 'machinery' | 'fuel' | 'chips' | 'processedFood' | 'armorHardware' | 'infantryGear';

export const UNIT_EQUIPMENT_COSTS: Record<UnitType, Partial<Record<IndustrialStockKey, number>>> = {
  militia: { infantryGear: 8 },
  infantry: { infantryGear: 16, steel: 4 },
  mg_infantry: { infantryGear: 22, steel: 8 },
  paratrooper: { infantryGear: 24, steel: 8, chips: 2 },
  mechanized: { infantryGear: 18, steel: 18, machinery: 10, armorHardware: 8 },
  armor: { steel: 28, machinery: 16, armorHardware: 22, chips: 4 },
  artillery: { steel: 22, machinery: 14, armorHardware: 8 },
  air: { steel: 24, machinery: 18, chips: 12 },
  bomber: { steel: 36, machinery: 26, chips: 16 },
  helicopter: { steel: 18, machinery: 14, chips: 8 },
  uav: { steel: 10, machinery: 8, chips: 14 },
  air_transport_light: { steel: 20, machinery: 16, chips: 6 },
  air_transport_heavy: { steel: 34, machinery: 24, chips: 10 },
  navy: { steel: 45, machinery: 28, armorHardware: 18, chips: 10 },
  carrier: { steel: 90, machinery: 55, armorHardware: 35, chips: 24 },
  submarine: { steel: 52, machinery: 34, armorHardware: 20, chips: 18 },
  naval_transport_light: { steel: 22, machinery: 12 },
  naval_transport_medium: { steel: 36, machinery: 20 },
  naval_transport_heavy: { steel: 54, machinery: 30 },
};

export const UNIT_TRAIN_DAYS: Record<UnitType, number> = {
  militia: 1,
  infantry: 2,
  mg_infantry: 2,
  paratrooper: 3,
  artillery: 4,
  mechanized: 4,
  armor: 5,
  uav: 3,
  helicopter: 4,
  air_transport_light: 4,
  air: 5,
  air_transport_heavy: 6,
  bomber: 7,
  naval_transport_light: 4,
  naval_transport_medium: 6,
  naval_transport_heavy: 7,
  navy: 8,
  submarine: 9,
  carrier: 10,
};

export const STOCK_LABELS_TR: Record<IndustrialStockKey, string> = {
  steel: 'Çelik',
  machinery: 'Makineler',
  armorHardware: 'Zırh & Tank',
  chips: 'Mikroçip',
  fuel: 'Rafine Yakıt',
  processedFood: 'İşlenmiş Gıda',
  infantryGear: 'Piyade Silah & Teçhizat',
};

export function getUnitEquipmentCost(unitType: UnitType): Partial<Record<IndustrialStockKey, number>> {
  return UNIT_EQUIPMENT_COSTS[unitType] || {};
}

export function getUnitRecruitmentDays(unitType: UnitType): number {
  return Math.max(1, Math.min(10, UNIT_TRAIN_DAYS[unitType] ?? 3));
}

function ensureIndustrialStocksLocal(c: Country) {
  if (!c.economy.industrialChains) {
    c.economy.industrialChains = {
      steel: 140,
      machinery: 90,
      fuel: Math.round(c.economy.resources.oil || 80),
      chips: 45,
      processedFood: 160,
      armorHardware: 55,
      infantryGear: 160,
    };
  }
  if (c.economy.industrialChains.infantryGear === undefined) {
    c.economy.industrialChains.infantryGear = 160;
  }
  return c.economy.industrialChains;
}

export const UNIT_COSTS: Record<UnitType, UnitSpec> = {
  // KARA KUVVETLERİ
  infantry: {
    category: 'land',
    cost: 1400,
    manpower: 12000,
    power: 1.0,
    mobility: 27,
    baseTraining: 70,
    usesFuel: false,
    fuelIntensity: 0,
    nameTR: 'Siper Piyadesi',
    nameEN: 'Trench Infantry',
    descTR: 'Standart hat ve siper savunma piyadesi (Yakıt tüketmez)',
  },
  mg_infantry: {
    category: 'land',
    cost: 1950,
    manpower: 10000,
    power: 1.38,
    mobility: 30,
    baseTraining: 76,
    usesFuel: false,
    fuelIntensity: 0,
    nameTR: 'Makineli Piyade',
    nameEN: 'MG Infantry',
    descTR: 'Yoğun ateş destekli ağır makineli piyade tümeni (Yakıt tüketmez)',
  },
  mechanized: {
    category: 'land',
    cost: 2600,
    manpower: 9500,
    power: 1.78,
    mobility: 39,
    baseTraining: 80,
    usesFuel: true,
    fuelIntensity: 1.8,
    nameTR: 'Mekanize Piyade',
    nameEN: 'Mechanized Infantry',
    descTR: 'Zırhlı personel taşıyıcılı hızlı mekanize birlik',
  },
  armor: {
    category: 'land',
    cost: 4200,
    manpower: 8000,
    power: 2.35,
    mobility: 43,
    baseTraining: 82,
    usesFuel: true,
    fuelIntensity: 3.5,
    nameTR: 'Zırhlı Tank Tümeni',
    nameEN: 'Armored Tank Division',
    descTR: 'Hızlı yarma harekâtı için ağır tank tugayı',
  },
  artillery: {
    category: 'land',
    cost: 2900,
    manpower: 7000,
    power: 1.82,
    mobility: 20,
    baseTraining: 78,
    usesFuel: true,
    fuelIntensity: 1.4,
    nameTR: 'Ağır Topçu Bataryası',
    nameEN: 'Heavy Artillery Regiment',
    descTR: 'Kale yıkıcı uzun menzilli motorize obüs ve topçu ateşi',
  },
  paratrooper: {
    category: 'land',
    cost: 3600,
    manpower: 7500,
    power: 1.9,
    mobility: 46,
    baseTraining: 86,
    usesFuel: false,
    fuelIntensity: 0,
    nameTR: 'Hava İndirme Komando',
    nameEN: 'Airborne Commandos',
    descTR: 'Özel eğitimli taarruz komandoları (Yakıt tüketmez)',
  },
  militia: {
    category: 'land',
    cost: 900,
    manpower: 9000,
    power: 0.65,
    mobility: 24,
    baseTraining: 52,
    usesFuel: false,
    fuelIntensity: 0,
    nameTR: 'Halk Milisi',
    nameEN: 'Militia',
    descTR: 'Düşük maliyetli acil savunma ve garnizon gücü (Yakıt tüketmez)',
  },

  // HAVA KUVVETLERİ
  air: {
    category: 'air',
    cost: 5400,
    manpower: 3500,
    power: 2.55,
    mobility: 70,
    baseTraining: 88,
    usesFuel: true,
    fuelIntensity: 4.4,
    nameTR: 'Avcı Jet Filosu',
    nameEN: 'Fighter Jet Wing',
    descTR: 'Hava üstünlüğü ve taktik yakın hava desteği',
    airStrikePower: 1.0,
  },
  bomber: {
    category: 'air',
    cost: 7200,
    manpower: 4000,
    power: 2.95,
    mobility: 62,
    baseTraining: 86,
    usesFuel: true,
    fuelIntensity: 5.8,
    nameTR: 'Stratejik Bombardıman Filosu',
    nameEN: 'Strategic Bomber Wing',
    descTR: 'Düşman tahkimat ve ordularına ağır hava bombardımanı',
    airStrikePower: 1.65,
  },
  helicopter: {
    category: 'air',
    cost: 4100,
    manpower: 2600,
    power: 2.15,
    mobility: 68,
    baseTraining: 85,
    usesFuel: true,
    fuelIntensity: 3.0,
    nameTR: 'Taarruz Helikopter Filosu',
    nameEN: 'Attack Helicopter Squadron',
    descTR: 'Alçak irtifa tanksavar ve yakın kara ateş desteği',
    airStrikePower: 1.15,
  },
  uav: {
    category: 'air',
    cost: 4500,
    manpower: 2000,
    power: 2.25,
    mobility: 76,
    baseTraining: 90,
    usesFuel: true,
    fuelIntensity: 1.1,
    nameTR: 'SİHA Taarruz Filosu',
    nameEN: 'Armed Drone Squadron',
    descTR: 'Düşük yakıtlı nokta atışı SİHA keşif ve taarruzu',
    airStrikePower: 1.25,
  },
  air_transport_light: {
    category: 'air',
    cost: 3400,
    manpower: 1500,
    power: 0.45,
    mobility: 66,
    baseTraining: 80,
    usesFuel: true,
    fuelIntensity: 2.4,
    nameTR: 'Hafif Nakliye Uçağı Filosu',
    nameEN: 'Light Airlift Wing',
    descTR: 'Bir kara ordusunun içine bağlanarak 6.000 askeri havadan taşır',
    airTransportCapacity: 6000,
  },
  air_transport_heavy: {
    category: 'air',
    cost: 6200,
    manpower: 2000,
    power: 0.6,
    mobility: 64,
    baseTraining: 82,
    usesFuel: true,
    fuelIntensity: 4.2,
    nameTR: 'Ağır Stratejik Nakliye Filosu',
    nameEN: 'Heavy Strategic Airlift Wing',
    descTR: 'Bir kara ordusunun içine bağlanarak 18.000 askeri kıtalararası taşır',
    airTransportCapacity: 18000,
  },

  // DENİZ KUVVETLERİ
  navy: {
    category: 'navy',
    cost: 5200,
    manpower: 5500,
    power: 2.25,
    mobility: 40,
    baseTraining: 80,
    usesFuel: true,
    fuelIntensity: 4.2,
    nameTR: 'Muhrip & Fırkateyn Filosu',
    nameEN: 'Destroyer & Frigate Fleet',
    descTR: 'Açık deniz devriyesi, kıyı ablukası ve deniz muharebesi',
  },
  carrier: {
    category: 'navy',
    cost: 8800,
    manpower: 7500,
    power: 3.1,
    mobility: 36,
    baseTraining: 88,
    usesFuel: true,
    fuelIntensity: 6.8,
    nameTR: 'Uçak Gemisi Taarruz Grubu',
    nameEN: 'Aircraft Carrier Strike Group',
    descTR: 'Denizaşırı hava saldırısı başlatabilen yüzen hava üssü',
    airStrikePower: 1.35,
  },
  submarine: {
    category: 'navy',
    cost: 4800,
    manpower: 3200,
    power: 2.45,
    mobility: 44,
    baseTraining: 86,
    usesFuel: true,
    fuelIntensity: 2.8,
    nameTR: 'Taarruz Denizaltı Filosu',
    nameEN: 'Attack Submarine Flotilla',
    descTR: 'Ticaret yollarına pusu ve düşman donanma avı',
  },
  naval_transport_light: {
    category: 'navy',
    cost: 2600,
    manpower: 2000,
    power: 0.4,
    mobility: 42,
    baseTraining: 72,
    usesFuel: true,
    fuelIntensity: 1.6,
    nameTR: 'Hafif Çıkarma Gemisi',
    nameEN: 'Light Landing Craft',
    descTR: 'Donanma havuzuna +6.000 asker denizaşırı taşıma kapasitesi ekler',
    navalTransportCapacity: 6000,
  },
  naval_transport_medium: {
    category: 'navy',
    cost: 4600,
    manpower: 3000,
    power: 0.55,
    mobility: 39,
    baseTraining: 74,
    usesFuel: true,
    fuelIntensity: 2.6,
    nameTR: 'Orta Asker Nakliye Gemisi',
    nameEN: 'Medium Troopship Convoy',
    descTR: 'Donanma havuzuna +15.000 asker denizaşırı taşıma kapasitesi ekler',
    navalTransportCapacity: 15000,
  },
  naval_transport_heavy: {
    category: 'navy',
    cost: 7600,
    manpower: 4500,
    power: 0.75,
    mobility: 35,
    baseTraining: 78,
    usesFuel: true,
    fuelIntensity: 3.8,
    nameTR: 'Büyük Amfibi Çıkarma Filosu',
    nameEN: 'Heavy Amphibious Fleet',
    descTR: 'Donanma havuzuna +35.000 asker kıtalararası taşıma kapasitesi ekler',
    navalTransportCapacity: 35000,
  },
};

export interface EraUnitInfo {
  available: boolean;
  nameTR: string;
  nameEN: string;
  descTR: string;
  descEN: string;
  reasonTR?: string;
  reasonEN?: string;
}

export function getEraAndCountryUnitInfo(
  state: GameState,
  country: Country | undefined,
  uType: UnitType
): EraUnitInfo {
  const base = UNIT_COSTS[uType];
  const scen = state.scenarioId || '2026';
  const baseYr = scen === '1914' ? 1914 : scen === '1920' ? 1920 : scen === '1939' ? 1939 : 2026;
  const yr = baseYr + Math.floor((state.day || 0) / 365);
  const cid = country?.id || '';
  const isTurkic = cid === 'TUR' || cid === 'OTT' || cid === 'AZE' || cid === 'KAZ' || cid === 'UZB' || cid === 'TKM' || cid === 'KGZ';
  const isEarlyEra = scen === '1914' || scen === '1920' || yr <= 1926;
  const isWw2Era = scen === '1939' || (yr > 1926 && yr <= 1955);

  let nameTR = base.nameTR;
  let nameEN = base.nameEN;
  let descTR = base.descTR;
  let descEN = base.descTR;
  let available = true;
  let reasonTR: string | undefined;
  let reasonEN: string | undefined;

  // Era availability rules
  if (isEarlyEra) {
    if (uType === 'uav' || uType === 'helicopter' || uType === 'air_transport_heavy' || uType === 'carrier') {
      available = false;
      reasonTR = 'Bu dönem teknolojisiyle henüz üretilemez.';
      reasonEN = 'Not available in this historical era.';
    } else if (uType === 'armor' || uType === 'mechanized') {
      const hasTank = Boolean(
        country?.completedTechs?.includes('res_tank_1915') ||
          country?.completedTechs?.includes('res_tank_1920') ||
          yr >= 1917
      );
      if (scen === '1914' && !hasTank) {
        available = false;
        reasonTR = '1915+ İlk Tank Ar-Ge teknolojisi gerekir.';
        reasonEN = 'Requires 1915+ early tank research.';
      }
    }
  } else if (isWw2Era) {
    if (uType === 'uav' || uType === 'helicopter') {
      available = false;
      reasonTR = 'Modern İHA/helikopter teknolojisi bu dönemde yok.';
      reasonEN = 'Drones and attack helicopters are unavailable in this era.';
    }
  }

  // Country & Era-specific naming
  if (uType === 'infantry') {
    if (isEarlyEra) {
      nameTR = isTurkic ? 'Nizamî Piyade Alayı' : cid === 'DEU' ? 'İmparatorluk Piyade Alayı' : cid === 'GBR' ? 'Piyade Taburu' : cid === 'RUS' ? 'Çarlık Piyade Alayı' : 'Siper Piyadesi';
      nameEN = isTurkic ? 'Regular Infantry Regiment' : cid === 'DEU' ? 'Imperial Infantry Regiment' : 'Trench Infantry';
      descTR = 'Hat ve siper savunma piyadesi (Yakıt tüketmez)';
      descEN = 'Frontline & trench infantry (No fuel required)';
    } else if (isWw2Era) {
      nameTR = cid === 'DEU' ? 'Wehrmacht Piyade Tümeni' : cid === 'RUS' || cid === 'SOV' ? 'Kızıl Ordu Tümeni' : cid === 'USA' ? 'ABD Piyade Tümeni' : isTurkic ? 'Millî Piyade Tümeni' : 'Hat Piyade Tümeni';
      nameEN = cid === 'DEU' ? 'Infantry Division' : cid === 'RUS' || cid === 'SOV' ? 'Rifle Division' : 'Line Infantry Division';
      descTR = 'Çok yönlü taarruz ve savunma tümeni (Yakıt tüketmez)';
      descEN = 'All-purpose line infantry division (No fuel)';
    } else {
      nameTR = cid === 'TUR' ? 'Motorlu Piyade & Komando Tugayı' : cid === 'USA' ? 'ABD Muharebe Tugayı' : cid === 'RUS' ? 'Atıcı Tugayı' : cid === 'CHN' ? 'Halk Kurtuluş Tugayı' : cid === 'GBR' ? 'Kraliyet Piyade Tugayı' : 'Modern Piyade Tugayı';
      nameEN = cid === 'USA' ? 'US Infantry Brigade' : 'Modern Infantry Brigade';
      descTR = 'Modern teçhizatlı standart piyade tugayı (Yakıt tüketmez)';
      descEN = 'Modern equipped infantry brigade (No fuel)';
    }
  } else if (uType === 'mg_infantry') {
    nameTR = isEarlyEra ? 'Ağır Makineli Tüfek Birliği' : isWw2Era ? 'Ateş Destek Piyadesi' : 'Ağır Silah & Tanksavar Tugayı';
    nameEN = isEarlyEra ? 'Heavy MG Detachment' : isWw2Era ? 'Support Weapons Infantry' : 'Heavy Weapons & AT Brigade';
    descTR = isEarlyEra ? 'Siper savunmasında etkili Maxim/MG ateş desteği' : isWw2Era ? 'Ağır makineli ve havan destekli savunma gücü' : 'Tanksavar füzeli ve ağır ateş destekli piyade';
    descEN = descTR;
  } else if (uType === 'militia') {
    nameTR = isEarlyEra ? (isTurkic ? 'Redif & Kuva-yı Milliye Birliği' : 'Gönüllü Milis Birliği') : isWw2Era ? 'Halk Savunma Milisi' : 'Yedek & Yerel Muhafız Birliği';
    nameEN = isEarlyEra ? (isTurkic ? 'Volunteer Reserve Militia' : 'Volunteer Militia') : isWw2Era ? 'Home Guard Militia' : 'Reserve Local Guard';
    descTR = 'Düşük maliyetli yerel savunma ve garnizon birliği';
    descEN = 'Low-cost local defense and garrison force';
  } else if (uType === 'mechanized') {
    nameTR = isEarlyEra ? 'Zırhlı Otomobil Bölüğü' : isWw2Era ? (cid === 'DEU' ? 'Panzergrenadier Tümeni' : 'Mekanize Piyade Tümeni') : 'Zırhlı Mekanize Tugay (ZMA)';
    nameEN = isEarlyEra ? 'Armored Car Squadron' : isWw2Era ? 'Mechanized Infantry Division' : 'Mechanized IFV Brigade';
    descTR = isEarlyEra ? 'Yüksek hareketli erken dönem zırhlı araç birliği' : 'Zırhlı personel taşıyıcılı hızlı taarruz birliği';
    descEN = descTR;
  } else if (uType === 'armor') {
    nameTR = isEarlyEra ? 'İlk Nesil Tank Bölüğü' : isWw2Era ? (cid === 'DEU' ? 'Panzer Tümeni' : cid === 'RUS' || cid === 'SOV' ? 'T-34 Tank Kolordusu' : 'Zırhlı Tank Tümeni') : cid === 'TUR' ? 'Altay / M60 Zırhlı Tugayı' : cid === 'USA' ? 'Abrams Zırhlı Tugayı' : cid === 'RUS' ? 'Tank Muhafız Tugayı' : 'Ana Muharebe Tank Tugayı';
    nameEN = isEarlyEra ? 'Early Tank Company' : isWw2Era ? 'Armored Tank Division' : 'Main Battle Tank Brigade';
  } else if (uType === 'artillery') {
    nameTR = isEarlyEra ? 'Sahra & Ağır Obüs Bataryası' : isWw2Era ? 'Motorize Obüs Alayı' : 'Kundağı Motorlu Topçu & ÇNRA';
    nameEN = isEarlyEra ? 'Field & Siege Artillery' : isWw2Era ? 'Motorized Artillery Regiment' : 'Self-Propelled Artillery & MLRS';
  } else if (uType === 'paratrooper') {
    nameTR = isEarlyEra ? 'Hücum & Dağ Komando Taburu' : isWw2Era ? 'Paraşütçü Komando Tugayı' : cid === 'TUR' ? 'Bordo Bereli / Komando Tugayı' : 'Hava İndirme & Özel Kuvvetler';
    nameEN = isEarlyEra ? 'Assault & Mountain Commandos' : 'Airborne & Special Forces';
  } else if (uType === 'air') {
    nameTR = isEarlyEra ? 'Çift Kanatlı Avcı Filosu' : isWw2Era ? 'Pervaneli Avcı Filosu' : cid === 'TUR' ? 'F-16 / KAAN Avcı Filosu' : cid === 'USA' ? 'F-35 / F-22 Avcı Filosu' : 'Jet Avcı Filosu';
    nameEN = isEarlyEra ? 'Biplane Fighter Squadron' : isWw2Era ? 'Prop Fighter Squadron' : 'Fighter Jet Wing';
    descTR = isEarlyEra ? 'Erken dönem hava keşif ve avcı filosu' : isWw2Era ? 'Hava üstünlüğü ve pike bombardıman desteği' : 'Hava üstünlüğü ve taktik yakın hava desteği';
    descEN = descTR;
  } else if (uType === 'bomber') {
    nameTR = isEarlyEra ? 'Zeplin & Hafif Bombardıman' : isWw2Era ? 'Ağır Bombardıman Filosu' : 'Stratejik Bombardıman Filosu';
    nameEN = isEarlyEra ? 'Airship & Light Bomber' : isWw2Era ? 'Heavy Bomber Wing' : 'Strategic Bomber Wing';
  } else if (uType === 'uav') {
    nameTR = cid === 'TUR' ? 'SİHA Filosu (TB2 / Akıncı)' : cid === 'USA' ? 'MQ-9 Reaper SİHA Filosu' : cid === 'IRN' ? 'Taarruz İHA Filosu' : 'SİHA Taarruz Filosu';
    nameEN = cid === 'TUR' ? 'TB2 / Akıncı UCAV Squadron' : 'Armed Drone Squadron';
  } else if (uType === 'navy') {
    nameTR = isEarlyEra ? 'Zırhlı & Kruvazör Filosu' : isWw2Era ? 'Muhrip & Kruvazör Filosu' : 'Fırkateyn & Muhrip Filosu';
    nameEN = isEarlyEra ? 'Battleship & Cruiser Fleet' : isWw2Era ? 'Destroyer & Cruiser Fleet' : 'Frigate & Destroyer Fleet';
  } else if (uType === 'submarine') {
    nameTR = isEarlyEra ? 'Erken Dönem Denizaltı Filotillası' : isWw2Era ? (cid === 'DEU' ? 'U-Boot Denizaltı Filosu' : 'Denizaltı Filosu') : 'Taarruz Denizaltı Filosu';
    nameEN = isEarlyEra ? 'Early Submarine Flotilla' : 'Attack Submarine Flotilla';
  } else if (uType === 'carrier') {
    nameTR = isWw2Era ? 'Filo Uçak Gemisi Grubu' : cid === 'TUR' ? 'LHD / SİHA Gemisi Grubu' : 'Uçak Gemisi Taarruz Grubu';
    nameEN = isWw2Era ? 'Fleet Carrier Group' : 'Aircraft Carrier Strike Group';
  } else if (uType === 'air_transport_light') {
    nameTR = isEarlyEra ? 'Askerî Keşif & Nakliye Filosu' : 'Hafif Nakliye Uçağı Filosu';
    nameEN = isEarlyEra ? 'Military Transport Flight' : 'Light Airlift Wing';
  }

  return { available, nameTR, nameEN, descTR, descEN, reasonTR, reasonEN };
}

export function isNavalUnit(uType: UnitType): boolean {
  return UNIT_COSTS[uType]?.category === 'navy';
}

export function isAirUnit(uType: UnitType): boolean {
  return UNIT_COSTS[uType]?.category === 'air';
}

export function isCombatAirUnit(uType: UnitType): boolean {
  return uType === 'air' || uType === 'bomber' || uType === 'uav' || uType === 'helicopter';
}

export function unitUsesFuel(uType: UnitType): boolean {
  return Boolean(UNIT_COSTS[uType]?.usesFuel);
}

export function getUnitFuelIntensity(uType: UnitType): number {
  return UNIT_COSTS[uType]?.fuelIntensity || 0;
}

export interface CountryFuelProfile {
  oilStock: number;
  dailyMilitaryBurn: number;
  monthlyMilitaryBurn: number;
  monthlyCivilianBurn: number;
  monthlyTotalBurn: number;
  monthlyProduction: number;
  monthlyImport: number;
  netMonthly: number;
  recommendedReserve: number;
  stockRatio: number; // 0-1+ against recommended reserve
  monthsRemaining: number; // 999 if netMonthly >= 0
  fuelUsingUnitsCount: number;
  outOfFuelUnitsCount: number;
  militaryFuelPriority: boolean;
}

export function computeCountryFuelProfile(state: GameState, countryId: string): CountryFuelProfile {
  const c = state.countries[countryId];
  if (!c) {
    return {
      oilStock: 0,
      dailyMilitaryBurn: 0,
      monthlyMilitaryBurn: 0,
      monthlyCivilianBurn: 0,
      monthlyTotalBurn: 0,
      monthlyProduction: 0,
      monthlyImport: 0,
      netMonthly: 0,
      recommendedReserve: 120,
      stockRatio: 0,
      monthsRemaining: 0,
      fuelUsingUnitsCount: 0,
      outOfFuelUnitsCount: 0,
      militaryFuelPriority: false,
    };
  }

  const inWar = Object.values(state.wars).some(
    (w) => w.attackers.includes(countryId) || w.defenders.includes(countryId)
  );
  const priority = Boolean(c.economy.militaryFuelPriority);

  // Batch unit counts/manpower grouped by (unitType + activityBucket)
  let dailyMilitaryBurn = 0;
  let fuelUsingUnitsCount = 0;
  let outOfFuelUnitsCount = 0;

  for (const a of Object.values(state.armies)) {
    if (a.ownerId !== countryId || a.manpower <= 0) continue;
    const spec = UNIT_COSTS[a.unitType];
    if (!spec?.usesFuel) continue;
    fuelUsingUnitsCount += 1;
    if (a.outOfFuel || c.economy.resources.oil <= 0) outOfFuelUnitsCount += 1;

    const actMult = a.inBattleId
      ? FUEL_RATE_COMBAT_MULT
      : a.targetProvinceId !== null
      ? FUEL_RATE_MOVE_MULT
      : inWar
      ? FUEL_RATE_WAR_MULT
      : FUEL_RATE_PEACE_MULT;
    const unitScale = Math.max(0.25, a.manpower / Math.max(1, spec.manpower));
    dailyMilitaryBurn += unitScale * spec.fuelIntensity * actMult * FUEL_RATE_DAILY_BASE;
  }

  const monthlyMilitaryBurn = Number((dailyMilitaryBurn * 30).toFixed(1));
  let ownedCount = 0;
  let rawOilProd = 0;
  const refDef = BUILDINGS.find((b) => b.id === 'oil_refinery');
  const refOut = refDef?.monthlyResource?.type === 'oil' ? refDef.monthlyResource.amount : 18;

  for (const p of Object.values(state.provinces)) {
    if (p.owner !== countryId || p.occupiedBy) continue;
    ownedCount += 1;
    if (p.resource === 'oil') rawOilProd += p.isCapital ? 10 : 5;
    if (p.buildings?.oil_refinery) rawOilProd += p.buildings.oil_refinery * refOut;
  }

  // Monthly civilian industrial/transport demand (reduced if Askeri Yakıt Önceliği active)
  const baseCivBurn = Math.max(2, Math.round(ownedCount * 0.45));
  const monthlyCivilianBurn = Number((baseCivBurn * (priority ? FUEL_RATE_PRIORITY_CIVILIAN_SCALE : 1)).toFixed(1));
  const monthlyTotalBurn = Number((monthlyMilitaryBurn + monthlyCivilianBurn).toFixed(1));

  let monthlyImport = 0;
  for (const ct of state.contracts || []) {
    if (ct.expiresDay <= state.day) continue;
    if (ct.toCountryId === countryId && (ct.resource === 'oil' || ct.commodity === 'oil' || ct.commodity === 'gas')) {
      monthlyImport += ct.amountPerMonth;
    } else if (ct.fromCountryId === countryId && (ct.resource === 'oil' || ct.commodity === 'oil' || ct.commodity === 'gas')) {
      monthlyImport -= ct.amountPerMonth;
    }
  }
  for (const ag of state.agreements || []) {
    if (ag.status !== 'active') continue;
    if (ag.resource !== 'oil') continue;
    const buyerId = ag.type === 'trade_import' ? ag.fromCountryId : ag.toCountryId;
    const sellerId = ag.type === 'trade_import' ? ag.toCountryId : ag.fromCountryId;
    if (buyerId === countryId) monthlyImport += ag.amountPerMonth || 0;
    else if (sellerId === countryId) monthlyImport -= ag.amountPerMonth || 0;
  }

  const monthlyProduction = Math.round(rawOilProd);
  const netMonthly = Number((monthlyProduction + monthlyImport - monthlyTotalBurn).toFixed(1));
  const oilStock = Math.max(0, Number((c.economy.resources.oil || 0).toFixed(1)));
  const recommendedReserve = Math.max(120, Math.round(monthlyTotalBurn * 6));
  const stockRatio = Math.min(1, oilStock / recommendedReserve);
  const monthsRemaining =
    oilStock <= 0
      ? 0
      : netMonthly >= 0
      ? 999
      : Number((oilStock / Math.abs(netMonthly)).toFixed(1));

  return {
    oilStock,
    dailyMilitaryBurn: Number(dailyMilitaryBurn.toFixed(2)),
    monthlyMilitaryBurn,
    monthlyCivilianBurn,
    monthlyTotalBurn,
    monthlyProduction,
    monthlyImport,
    netMonthly,
    recommendedReserve,
    stockRatio,
    monthsRemaining,
    fuelUsingUnitsCount,
    outOfFuelUnitsCount,
    militaryFuelPriority: priority,
  };
}

export function buyEmergencyOil(
  state: GameState,
  countryId: string,
  amount = EMERGENCY_OIL_PACK_AMOUNT
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const costUsd = Math.round((amount / EMERGENCY_OIL_PACK_AMOUNT) * EMERGENCY_OIL_PACK_COST_USD * (state.globalOilPrice / 78));
  const costTreasury = Math.max(80, Math.round(costUsd));
  if (c.economy.treasury < costTreasury) {
    return { ok: false, msg: `Acil petrol alımı için ${formatCurrencyAmount(costTreasury, c)} gerekli.` };
  }
  c.economy.treasury -= costTreasury;
  c.economy.resources.oil = Math.round((c.economy.resources.oil || 0) + amount);
  c.economy.fuelReserve = c.economy.resources.oil;
  if (c.economy.industrialChains) c.economy.industrialChains.fuel = c.economy.resources.oil;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId === countryId && UNIT_COSTS[a.unitType]?.usesFuel) {
      a.outOfFuel = false;
      a.fuelLevel = 100;
    }
  }
  return {
    ok: true,
    msg: `Acil spot alım: +${amount} Petrol (${formatCurrencyAmount(costTreasury, c)}). Yakıtlı birlikler yeniden göreve hazır.`,
  };
}

export function toggleMilitaryFuelPriority(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  c.economy.militaryFuelPriority = !c.economy.militaryFuelPriority;
  return {
    ok: true,
    msg: c.economy.militaryFuelPriority
      ? 'Askeri Yakıt Önceliği AÇILDI: Sivil yakıt %75 kısıtlandı, ordu ikmali öncelikli.'
      : 'Askeri Yakıt Önceliği KAPATILDI: Sivil ve ekonomik yakıt dağıtımı normale döndü.',
  };
}

export function debugSetOilStock(
  state: GameState,
  countryId: string,
  targetOil = 20
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const clamped = Math.max(0, Math.round(targetOil));
  c.economy.resources.oil = clamped;
  c.economy.fuelReserve = clamped;
  if (c.economy.industrialChains) c.economy.industrialChains.fuel = clamped;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId === countryId && UNIT_COSTS[a.unitType]?.usesFuel) {
      a.outOfFuel = clamped <= 0;
      a.fuelLevel = clamped <= 0 ? 0 : Math.min(100, Math.max(15, clamped));
      if (clamped <= 0) {
        a.targetProvinceId = null;
        a.routeQueue = [];
        a.moveProgress = 0;
      }
    }
  }
  return {
    ok: true,
    msg: `[Test] Petrol stoğu ${clamped} seviyesine ayarlandı.`,
  };
}

export function isAirTransportUnit(uType: UnitType): boolean {
  return (UNIT_COSTS[uType]?.airTransportCapacity || 0) > 0;
}

export function isNavalTransportUnit(uType: UnitType): boolean {
  return (UNIT_COSTS[uType]?.navalTransportCapacity || 0) > 0;
}

export function getCountryNavalTransportCapacity(state: GameState, countryId: string): number {
  let total = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId !== countryId || a.manpower <= 0) continue;
    total += UNIT_COSTS[a.unitType]?.navalTransportCapacity || 0;
  }
  return total;
}

export function getUsedNavalTransportLoad(state: GameState, countryId: string, excludeArmyId?: string): number {
  let used = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId !== countryId || a.id === excludeArmyId || a.manpower <= 0) continue;
    if (UNIT_COSTS[a.unitType]?.category === 'land' && a.isNavalTransport && a.targetProvinceId !== null) {
      used += a.manpower;
    }
  }
  return used;
}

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
  if (controller === countryId) return true;
  if (!prov.occupiedBy && prov.owner === countryId) return true;
  if (countryId.startsWith('REB_') || prov.owner.startsWith('REB_') || controller.startsWith('REB_')) return true;

  // Stateless sect/org cells can move covertly between centers & provinces inside their host country
  const org = state.statelessOrg;
  if (org?.active && countryId === org.orgId) {
    if (prov.owner === org.hostCountryId || org.baseProvinceIds?.includes(prov.id)) return true;
  }

  const ownerC = state.countries[countryId];
  if (!ownerC) return false;
  const checkAccess = (targetId: string) => {
    const rel = ownerC.relations[targetId];
    const targetC = state.countries[targetId];
    const targetRel = targetC?.relations[countryId];
    const withdrawalActive = Boolean(
      (rel?.accessWithdrawalUntilDay && rel.accessWithdrawalUntilDay > state.day) ||
      (targetRel?.accessWithdrawalUntilDay && targetRel.accessWithdrawalUntilDay > state.day)
    );
    return Boolean(
      rel?.atWar ||
        rel?.militaryAccessReceived ||
        targetRel?.militaryAccessGiven ||
        rel?.militaryAccess ||
        withdrawalActive ||
        (rel?.allianceUntilDay || 0) > state.day ||
        targetC?.vassalOf === countryId
    );
  };

  // If occupied by another power, entry requires access/war with the occupying controller
  if (prov.occupiedBy) {
    return checkAccess(prov.occupiedBy);
  }
  return checkAccess(prov.owner);
}

export function isCoastalWatersProvince(p: Province): boolean {
  return hasWaterPortCapability(p);
}

export function isHostileController(state: GameState, countryId: string, targetId: string): boolean {
  if (!targetId || countryId === targetId) return false;
  // Popular uprising spawned by stateless org fights the host army, not the org itself unless at war
  const org = state.statelessOrg;
  if (org?.active && org.rebelFactionId) {
    const isOrgVsUprising =
      (countryId === org.orgId && targetId === org.rebelFactionId) ||
      (targetId === org.orgId && countryId === org.rebelFactionId);
    if (isOrgVsUprising) {
      return Boolean(state.countries[countryId]?.relations[targetId]?.atWar);
    }
  }
  if (countryId.startsWith('REB_') || targetId.startsWith('REB_')) return true;
  return Boolean(state.countries[countryId]?.relations[targetId]?.atWar);
}

export function getUnitRecruitCost(prov: Province | undefined, unitType: UnitType): number {
  const spec = UNIT_COSTS[unitType];
  if (!spec) return 0;
  const barracksLvl = prov?.buildings?.barracks || 0;
  const armsLvl = prov?.buildings?.arms_factory || 0;
  const branchDiscount = isNavalUnit(unitType)
    ? Math.min(0.24, (prov?.buildings?.port || 0) * 0.1)
    : isAirUnit(unitType)
      ? Math.min(0.22, (prov?.buildings?.airbase || 0) * 0.09)
      : Math.min(0.25, barracksLvl * 0.08 + armsLvl * 0.06);
  return Math.max(300, Math.round(spec.cost * (1 - branchDiscount)));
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
  if (!spec) return { ok: false, msg: 'Geçersiz birlik türü.' };
  const isOrgActive = Boolean(c?.isStatelessOrg && state.statelessOrg?.active);
  if (isOrgActive) {
    const res = orgRecruitUnitAtCenter(state, provinceId, unitType);
    return { ok: res.ok, msg: res.msgTR };
  }
  const isOrgCenter = false;
  if (!c || !p || (getProvinceController(p) !== countryId && !isOrgCenter)) {
    return {
      ok: false,
      msg: 'Sadece kontrol ettiğiniz toprakta birlik kurabilirsiniz.',
    };
  }
  if (c.isOppositionMode || c.isExileMode) return { ok: false, msg: 'İktidar yetkisi gerekiyor.' };
  if (c.demilitarizedUntilDay && c.demilitarizedUntilDay > state.day) {
    return { ok: false, msg: `Silahsızlandırma antlaşması sürüyor (${c.demilitarizedUntilDay - state.day} gün kaldı).` };
  }
  if (isNavalUnit(unitType)) {
    const navalCheck = canSpawnNavalInProvince(state, countryId, p, unitType);
    if (!navalCheck.ok) {
      return { ok: false, msg: navalCheck.reasonTR || 'Deniz birimi bu ilde kurulamaz.' };
    }
  }
  if (isAirUnit(unitType) && !p.buildings.airbase) {
    if (unitType === 'bomber' || unitType === 'air_transport_heavy') {
      return { ok: false, msg: `${spec.nameTR} üretmek için ilde Hava Üssü inşa edilmelidir.` };
    }
    if (!p.isCapital) {
      return { ok: false, msg: 'Hava kuvveti kurmak için ilde Hava Üssü inşa edin veya Başkenti seçin.' };
    }
  }
  const barracksLvl = p.buildings.barracks || 0;
  const armsLvl = p.buildings.arms_factory || 0;
  const unitCost = getUnitRecruitCost(p, unitType);

  if (c.economy.treasury < unitCost) {
    return { ok: false, msg: `Yetersiz hazine (${formatCurrencyAmount(unitCost, c)} gerekli).` };
  }
  const eraInfo = getEraAndCountryUnitInfo(state, c, unitType);
  if (!eraInfo.available && (unitType === 'uav' || unitType === 'helicopter' || unitType === 'carrier' || unitType === 'air_transport_heavy')) {
    return {
      ok: false,
      msg: eraInfo.reasonTR || `${eraInfo.nameTR} bu senaryo döneminde üretilemez.`,
    };
  }
  if ((unitType === 'armor' || unitType === 'mechanized') && state.scenarioId === '1914') {
    const rs = ensureCountryResearchSystem(state, c);
    const hasTank =
      (rs.techStates['res_tank_1915'] && rs.techStates['res_tank_1915'].trl >= 8) ||
      (rs.techStates['res_tank_1920'] && rs.techStates['res_tank_1920'].trl >= 8) ||
      c.completedTechs.includes('res_tank_1915') ||
      c.completedTechs.includes('res_tank_1920');
    if (!hasTank) {
      return {
        ok: false,
        msg: '1914 başlangıcında zırhlı/mekanize teknolojisi henüz hazır değil! 1915+ yılında İlk Muharebe Tankı Ar-Ge ve Prototip (TRL 8) tamamlanmalıdır.',
      };
    }
  }

  const lawMod = getLawModifiers(c);
  const effectiveManpower =
    !isNavalUnit(unitType) && !isAirUnit(unitType)
      ? Math.round(spec.manpower * lawMod.militaryManpowerMult)
      : spec.manpower;
  const conscription = getCountryConscriptionStatus(state, countryId);
  if (conscription.remainingPool < effectiveManpower) {
    return {
      ok: false,
      msg: `Askerlik çağı insan gücü havuzu yetersiz! Kalan kapasite: ${conscription.remainingPool.toLocaleString('tr-TR')} / Gerekli: ${effectiveManpower.toLocaleString('tr-TR')}. Seferberlik veya askerlik yasasını artırın.`,
    };
  }

  // Enforce industrial inventory stock requirements (factory-produced equipment)
  const stocks = ensureIndustrialStocksLocal(c);
  const eqCost = getUnitEquipmentCost(unitType);
  const missing: string[] = [];
  for (const [k, req] of Object.entries(eqCost) as Array<[IndustrialStockKey, number]>) {
    if (!req || req <= 0) continue;
    const have = stocks[k] || 0;
    if (have < req) {
      missing.push(`${STOCK_LABELS_TR[k]} (${have}/${req})`);
    }
  }
  if (missing.length > 0) {
    return {
      ok: false,
      msg: `Envanter yetersiz! ${spec.nameTR} için eksik malzeme: ${missing.join(', ')}. İlgili fabrikayı kurarak üretim yapın.`,
    };
  }

  c.economy.treasury -= unitCost;
  if (!c.economy.industrialChainFlow) c.economy.industrialChainFlow = {};
  for (const [k, req] of Object.entries(eqCost) as Array<[IndustrialStockKey, number]>) {
    if (!req || req <= 0) continue;
    stocks[k] = Math.max(0, (stocks[k] || 0) - req);
    const prevFlow = c.economy.industrialChainFlow[k] || { produced: 0, consumed: 0 };
    c.economy.industrialChainFlow[k] = {
      produced: prevFlow.produced,
      consumed: prevFlow.consumed + req,
    };
  }

  const effectiveMorale = Math.max(45, Math.min(100, 85 + lawMod.militaryMoraleDelta + barracksLvl * 3));
  const generals = Object.values(state.characters).filter(
    (ch) => ch.countryId === countryId && ch.isAlive && (ch.role === 'general' || ch.role === 'marshal')
  );
  const assignedGen = generals.find((g) => !Object.values(state.armies).some((a) => a.generalId === g.id));
  const noFuel = spec.usesFuel && (c.economy.resources.oil || 0) <= 0;
  const baseDays = getUnitRecruitmentDays(unitType);
  const speedBonus = Math.min(2, Math.floor((barracksLvl + armsLvl) / 2));
  const trainDays = Math.max(1, Math.min(10, baseDays - speedBonus));

  if (!state.recruitmentQueue) state.recruitmentQueue = [];
  const orderId = `REC_${state.day}_${Date.now()}_${Math.floor(Math.random() * 9999)}`;
  state.recruitmentQueue.push({
    id: orderId,
    countryId,
    provinceId,
    unitType,
    name: `${p.name} ${spec.nameTR}`,
    manpower: effectiveManpower,
    morale: effectiveMorale,
    training: spec.baseTraining,
    generalId: assignedGen?.id || null,
    noFuel,
    startDay: state.day,
    finishDay: state.day + trainDays,
    totalDays: trainDays,
  });

  return {
    ok: true,
    msg: `${p.name} ilinde ${spec.nameTR} üretimi sıraya alındı (${trainDays} gün içinde hazır olacak).`,
  };
}

export function processRecruitmentQueueDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const queue = state.recruitmentQueue;
  if (!queue || queue.length === 0) return news;

  const remaining: typeof queue = [];
  for (const order of queue) {
    if (state.day < order.finishDay) {
      remaining.push(order);
      continue;
    }
    const c = state.countries[order.countryId];
    const p = state.provinces[order.provinceId];
    if (!c || !p) continue;
    const spec = UNIT_COSTS[order.unitType];
    if (!spec) continue;

    if (isNavalUnit(order.unitType)) {
      const spawned = spawnNavalUnit(state, order.countryId, order.provinceId, order.unitType, {
        name: order.name,
        manpower: order.manpower,
        morale: order.morale,
        training: order.training,
        generalId: order.generalId,
        noFuel: order.noFuel,
      });
      if (!spawned.ok) {
        c.economy.treasury += Math.max(300, Math.round(spec.cost));
        continue;
      }
    } else {
      const id = `ARMY_${state.day}_${Math.floor(Math.random() * 99999)}`;
      state.armies[id] = {
        id,
        name: order.name,
        ownerId: order.countryId,
        provinceId: order.provinceId,
        targetProvinceId: null,
        destinationProvinceId: null,
        routeQueue: [],
        orderType: 'defend',
        moveProgress: 0,
        stance: 'defend',
        unitType: order.unitType,
        manpower: order.manpower,
        morale: order.morale,
        supply: 100,
        equipment: 100,
        training: order.training,
        generalId: order.generalId,
        fuelLevel: order.noFuel ? 0 : 100,
        outOfFuel: order.noFuel,
      };
    }

    if (order.countryId === state.playerCountryId) {
      news.push({
        id: `n_rec_${order.id}`,
        day: state.day,
        dateStr: formatGameDate(state),
        category: 'war',
        title: `Birlik Hazır: ${order.name}`,
        body: `${p.name} bölgesindeki ${spec.nameTR} eğitimi ve teçhizatı tamamlandı (${order.totalDays} gün).`,
        countryId: order.countryId,
      });
    }
  }
  state.recruitmentQueue = remaining;
  return news;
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
  const heap: Array<{ id: number; cost: number }> = [{ id: startProvId, cost: 0 }];
  distMap.set(startProvId, 0);

  const heapPush = (node: { id: number; cost: number }) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].cost <= heap[i].cost) break;
      const tmp = heap[parent];
      heap[parent] = heap[i];
      heap[i] = tmp;
      i = parent;
    }
  };
  const heapPop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const len = heap.length;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < len && heap[l].cost < heap[smallest].cost) smallest = l;
        if (r < len && heap[r].cost < heap[smallest].cost) smallest = r;
        if (smallest === i) break;
        const tmp = heap[i];
        heap[i] = heap[smallest];
        heap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  let iterations = 0;
  while (heap.length > 0 && iterations < 5500) {
    iterations++;
    const cur = heapPop();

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
        heapPush({ id: nId, cost: newCost });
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
  let head = 0;
  while (head < queue.length && visited.size < maxSteps) {
    const cur = queue[head++];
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
  return getCountryNavalTransportCapacity(state, countryId) > 0;
}

export function assignAirTransportToArmy(
  state: GameState,
  countryId: string,
  airUnitId: string,
  targetArmyId: string
): { ok: boolean; msg: string } {
  const airUnit = state.armies[airUnitId];
  const targetArmy = state.armies[targetArmyId];
  if (!airUnit || !targetArmy || airUnit.ownerId !== countryId || targetArmy.ownerId !== countryId) {
    return { ok: false, msg: 'Hava nakliye birimi veya hedef kara ordusu bulunamadı.' };
  }
  if (airUnit.id === targetArmy.id) {
    return { ok: false, msg: 'Aynı birlik kendi içine bağlanamaz.' };
  }
  const cap = UNIT_COSTS[airUnit.unitType]?.airTransportCapacity || 0;
  if (cap <= 0) {
    return { ok: false, msg: 'Sadece Hava Nakliye Uçağı filoları kara ordusuna bağlanabilir.' };
  }
  if (UNIT_COSTS[targetArmy.unitType]?.category !== 'land') {
    return { ok: false, msg: 'Hava nakliye uçağı sadece bir kara ordusunun içine entegre edilebilir.' };
  }
  targetArmy.attachedAirCapacity = (targetArmy.attachedAirCapacity || 0) + cap;
  targetArmy.attachedAirModelName = UNIT_COSTS[airUnit.unitType].nameTR;
  delete state.armies[airUnit.id];
  return {
    ok: true,
    msg: `${UNIT_COSTS[airUnit.unitType].nameTR} (+${cap.toLocaleString('tr-TR')} kapasite) ${targetArmy.name} ordusuna entegre edildi!`,
  };
}

export function findArmyPath(
  state: GameState,
  army: ArmyUnit,
  targetProvinceId: number
): { ok: boolean; path: number[]; isNaval: boolean; isAirlift?: boolean; msg?: string } {
  const fromProv = state.provinces[army.provinceId];
  const toProv = state.provinces[targetProvinceId];
  if (!fromProv || !toProv) return { ok: false, path: [], isNaval: false, msg: 'Geçersiz bölge.' };
  if (army.provinceId === targetProvinceId) return { ok: true, path: [], isNaval: false };

  // Naval fleets navigate along water/coastal waypoints — never across inland landmasses
  if (isNavalUnit(army.unitType)) {
    if (!isCoastalWatersProvince(toProv)) {
      return {
        ok: false,
        path: [],
        isNaval: false,
        msg: 'Deniz birimleri sadece kıyı illerine, boğazlara veya büyük göl limanlarına seyredebilir.',
      };
    }
    ensurePortAnchorsOnState(state);
    if ((toProv.isLakePortOnly || toProv.portAnchor?.waterKind === 'lake') && OCEAN_ONLY_UNIT_TYPES.has(army.unitType)) {
      return {
        ok: false,
        path: [],
        isNaval: false,
        msg: 'Açık deniz savaş filoları kapalı iç göllere giremez.',
      };
    }
    const seaPath = findSeaRoute(state, army.provinceId, targetProvinceId);
    if (seaPath && seaPath.length > 0) {
      return { ok: true, path: seaPath, isNaval: true };
    }
    if (
      fromProv.portAnchor?.waterKind === 'lake' ||
      toProv.portAnchor?.waterKind === 'lake'
    ) {
      return {
        ok: false,
        path: [],
        isNaval: false,
        msg: 'Kapalı göl ile açık deniz arasında doğrudan su yolu bağlantısı yok.',
      };
    }
    return { ok: true, path: [targetProvinceId], isNaval: true };
  }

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

  // Air Force wings & air transports relocate directly by air
  if (isAirUnit(army.unitType)) {
    return { ok: true, path: [targetProvinceId], isNaval: false, isAirlift: true };
  }

  // 1. Direct land route
  const landPath = findLandPath(state, army.ownerId, army.provinceId, targetProvinceId);
  if (landPath && landPath.length > 0) {
    return { ok: true, path: landPath, isNaval: false };
  }

  // 2. Overseas Airlift (requires Air Transport unit attached INSIDE this land army!)
  const attachedAirCap = army.attachedAirCapacity || 0;
  if (attachedAirCap >= army.manpower) {
    return { ok: true, path: [targetProvinceId], isNaval: false, isAirlift: true };
  }

  // 3. Overseas Sea Transport (requires global Naval Troop Carrier capacity pool across fleet)
  const navalPoolTotal = getCountryNavalTransportCapacity(state, army.ownerId);
  const navalPoolUsed = getUsedNavalTransportLoad(state, army.ownerId, army.id);
  const navalPoolAvail = Math.max(0, navalPoolTotal - navalPoolUsed);

  if (navalPoolTotal <= 0) {
    return {
      ok: false,
      path: [],
      isNaval: false,
      msg: 'Kara bağlantısı yok! Denizaşırı sevkiyat için Deniz Asker Taşıma Gemisi üretin veya bu ordunun içine Hava Nakliye Uçağı bağlayın.',
    };
  }

  if (army.manpower > navalPoolAvail) {
    return {
      ok: false,
      path: [],
      isNaval: false,
      msg: `Yetersiz Deniz Asker Taşıma Kapasitesi! Boş deniz kapasitesi: ${navalPoolAvail.toLocaleString('tr-TR')} / ${navalPoolTotal.toLocaleString('tr-TR')} asker (Bu ordu: ${army.manpower.toLocaleString('tr-TR')}).`,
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

/**
 * Orders a naval fleet to sail freely to ANY open-sea world coordinate (wx, wy).
 * Uses fast O(1) spatial grid + bounded coarse A* so it NEVER freezes the browser.
 */
export function orderNavalMoveToCoord(
  state: GameState,
  countryId: string,
  armyId: string,
  targetX: number,
  targetY: number,
  dockProvinceId?: number
): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) {
    return { ok: false, msg: 'Geçersiz birlik.' };
  }
  if (!isNavalUnit(army.unitType)) {
    return { ok: false, msg: 'Yalnızca deniz birimleri açık denize sevk edilebilir.' };
  }

  const moveSpec = UNIT_COSTS[army.unitType];
  const ownerFuelC = state.countries[countryId];
  if (moveSpec?.usesFuel && (army.outOfFuel || (ownerFuelC && ownerFuelC.economy.resources.oil <= 0))) {
    return {
      ok: false,
      msg: `Yakıt stoğu tükendi! ${army.name} yakıt olmadan denize açılamaz.`,
    };
  }

  ensurePortAnchorsOnState(state);
  const startProv = state.provinces[army.provinceId];
  if (
    startProv &&
    (startProv.isLakePortOnly || startProv.portAnchor?.waterKind === 'lake') &&
    OCEAN_ONLY_UNIT_TYPES.has(army.unitType)
  ) {
    return { ok: false, msg: 'Kapalı göl filosu açık denize çıkamaz.' };
  }

  const waterDest = snapToNearestWater(state, targetX, targetY, 22);
  if (!waterDest) {
    return {
      ok: false,
      msg: 'Seçilen nokta kara içinde; deniz birimleri yalnızca deniz/okyanus veya kıyı noktalarına sevk edilebilir.',
    };
  }

  const curPos = getNavalWorldPosition(army, state);
  const waypoints = findOpenSeaWaypoints(state, curPos.x, curPos.y, waterDest.x, waterDest.y);
  if (waypoints.length === 0) {
    return { ok: true, msg: `${army.name} zaten bu deniz koordinatında.` };
  }

  // Detach from active battle if sailing away
  if (army.inBattleId && state.battles?.[army.inBattleId]) {
    const b = state.battles[army.inBattleId];
    b.attackerArmyIds = b.attackerArmyIds.filter((id) => id !== army.id);
    b.defenderArmyIds = b.defenderArmyIds.filter((id) => id !== army.id);
    army.inBattleId = null;
  }

  army.seaX = curPos.x;
  army.seaY = curPos.y;
  army.isAtOpenSea = true;
  army.targetSeaX = waterDest.x;
  army.targetSeaY = waterDest.y;
  army.seaWaypoints = waypoints;
  army.targetProvinceId = null;
  army.destinationProvinceId = dockProvinceId ?? null;
  army.routeQueue = [];
  army.isNavalTransport = true;
  army.moveProgress = 0;
  army.orderType = 'march';

  let totalDist = 0;
  let px = curPos.x;
  let py = curPos.y;
  for (const wp of waypoints) {
    totalDist += Math.hypot(wp.x - px, wp.y - py);
    px = wp.x;
    py = wp.y;
  }
  const speedPerDay = army.unitType === 'submarine' ? 28 : army.unitType === 'carrier' ? 24 : army.unitType === 'navy' ? 26 : 20;
  const etaDays = Math.max(1, Math.ceil(totalDist / speedPerDay));
  army.moveDaysRemaining = etaDays;

  const dockName = dockProvinceId && state.provinces[dockProvinceId]
    ? `${state.provinces[dockProvinceId].name} açıkları`
    : 'Açık Deniz';

  if (countryId === state.playerCountryId) {
    const warnProvId =
      dockProvinceId ?? findNearestCoastalProvince(state, waterDest.x, waterDest.y, 48)?.id;
    if (warnProvId !== undefined) {
      checkBorderTroopBuildupDialogue(state, countryId, warnProvId, undefined, true);
    }
  }

  return {
    ok: true,
    msg: `${army.name} → ${dockName} (${etaDays} gün) seyir rotası çizildi.`,
  };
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

  // Naval fleets use fast open-sea waypoint sailing directly to target portAnchor (zero freeze!)
  if (isNavalUnit(army.unitType)) {
    if (!isCoastalWatersProvince(toProv)) {
      return {
        ok: false,
        msg: 'Deniz birimleri kara içine giremez. Açık denizde herhangi bir noktaya veya bir kıyı iline tıklayın.',
      };
    }
    ensurePortAnchorsOnState(state);
    if ((toProv.isLakePortOnly || toProv.portAnchor?.waterKind === 'lake') && OCEAN_ONLY_UNIT_TYPES.has(army.unitType)) {
      return { ok: false, msg: 'Açık deniz savaş filoları kapalı iç göllere giremez.' };
    }
    if (toProv.portAnchor) {
      if (stance) army.stance = stance;
      return orderNavalMoveToCoord(state, countryId, armyId, toProv.portAnchor.x, toProv.portAnchor.y, toProv.id);
    }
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

  const moveSpec = UNIT_COSTS[army.unitType];
  const ownerFuelC = state.countries[countryId];
  if (moveSpec?.usesFuel && (army.outOfFuel || (ownerFuelC && ownerFuelC.economy.resources.oil <= 0))) {
    return {
      ok: false,
      msg: `Yakıt stoğu tükendi! ${army.name} yakıt olmadan hareket veya taarruz edemez (Piyade birlikleri etkilenmez).`,
    };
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
  const hasAirlift = route.isAirlift || isAirUnit(army.unitType) || (army.attachedAirCapacity || 0) >= army.manpower;
  const isSeaNextHop =
    route.isNaval ||
    (Boolean(nextHopProv) &&
      !fromProv.neighbors.includes(nextHopId) &&
      !hasAirlift);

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

  const trespassWarning =
    isNavalUnit(army.unitType) && !canEnterProvince(state, countryId, toProv)
      ? ` (Uyarı: ${state.countries[toProv.owner]?.nameTR || toProv.owner} karasuları izinsiz!)`
      : '';

  const transitTag = route.isNaval
    ? ', Deniz Nakliyesi'
    : route.isAirlift && !isAirUnit(army.unitType)
      ? ', Hava Köprüsü'
      : '';

  if (countryId === state.playerCountryId && !isNavalUnit(army.unitType) && !hostileDest) {
    checkBorderTroopBuildupDialogue(state, countryId, targetProvinceId);
  }

  return {
    ok: true,
    msg: `${army.name} -> ${toProv.name} (${route.path.length} bölge${transitTag}) harekâtı başladı.${trespassWarning}`,
  };
}

export function cancelArmyOrder(state: GameState, countryId: string, armyId: string): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) return { ok: false, msg: 'Birlik bulunamadı.' };
  army.targetProvinceId = null;
  army.destinationProvinceId = null;
  army.routeQueue = [];
  army.targetSeaX = null;
  army.targetSeaY = null;
  army.seaWaypoints = [];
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
  const landFirst = list.find((a) => UNIT_COSTS[a.unitType]?.category === 'land');
  const primary = landFirst || list[0];
  const others = list.filter((a) => a.id !== primary.id);
  let totalWeight = primary.manpower;
  let moraleSum = primary.morale * primary.manpower;
  let equipSum = (primary.equipment ?? 100) * primary.manpower;
  let trainSum = (primary.training ?? 70) * primary.manpower;
  let airCap = primary.attachedAirCapacity || 0;
  let airModel = primary.attachedAirModelName;

  for (const other of others) {
    const airSpecCap = UNIT_COSTS[other.unitType]?.airTransportCapacity || 0;
    if (UNIT_COSTS[primary.unitType]?.category === 'land' && airSpecCap > 0) {
      airCap += airSpecCap;
      airModel = UNIT_COSTS[other.unitType].nameTR;
    } else {
      totalWeight += other.manpower;
      moraleSum += other.morale * other.manpower;
      equipSum += (other.equipment ?? 100) * other.manpower;
      trainSum += (other.training ?? 70) * other.manpower;
      airCap += other.attachedAirCapacity || 0;
      if (other.attachedAirModelName && !airModel) airModel = other.attachedAirModelName;
    }
    delete state.armies[other.id];
  }
  primary.manpower = totalWeight;
  primary.morale = Math.round(moraleSum / Math.max(1, totalWeight));
  primary.equipment = Math.round(equipSum / Math.max(1, totalWeight));
  primary.training = Math.round(trainSum / Math.max(1, totalWeight));
  if (airCap > 0) {
    primary.attachedAirCapacity = airCap;
    primary.attachedAirModelName = airModel;
  }
  return {
    ok: true,
    msg: `${list.length} birlik ${primary.name} altında birleştirildi (${primary.manpower.toLocaleString()} asker${airCap > 0 ? ` · Hava Nakliye: ${airCap.toLocaleString()}` : ''}).`,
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

  const landFirst = sameProv.find((a) => UNIT_COSTS[a.unitType]?.category === 'land');
  const primary = landFirst || sameProv[0];
  const others = sameProv.filter((a) => a.id !== primary.id);
  let totalWeight = primary.manpower;
  let moraleSum = primary.morale * primary.manpower;
  let equipSum = (primary.equipment ?? 100) * primary.manpower;
  let trainSum = (primary.training ?? 70) * primary.manpower;
  let airCap = primary.attachedAirCapacity || 0;
  let airModel = primary.attachedAirModelName;

  for (const other of others) {
    const airSpecCap = UNIT_COSTS[other.unitType]?.airTransportCapacity || 0;
    if (UNIT_COSTS[primary.unitType]?.category === 'land' && airSpecCap > 0) {
      airCap += airSpecCap;
      airModel = UNIT_COSTS[other.unitType].nameTR;
    } else {
      totalWeight += other.manpower;
      moraleSum += other.morale * other.manpower;
      equipSum += (other.equipment ?? 100) * other.manpower;
      trainSum += (other.training ?? 70) * other.manpower;
      airCap += other.attachedAirCapacity || 0;
      if (other.attachedAirModelName && !airModel) airModel = other.attachedAirModelName;
    }
    delete state.armies[other.id];
  }
  primary.manpower = totalWeight;
  primary.morale = Math.round(moraleSum / Math.max(1, totalWeight));
  primary.equipment = Math.round(equipSum / Math.max(1, totalWeight));
  primary.training = Math.round(trainSum / Math.max(1, totalWeight));
  if (airCap > 0) {
    primary.attachedAirCapacity = airCap;
    primary.attachedAirModelName = airModel;
  }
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

export function getAirStrikeRangeStatus(
  state: GameState,
  countryId: string,
  targetProvinceId: number,
  airArmyId?: string
): {
  inRange: boolean;
  hasCombatAir: boolean;
  hasAirbaseOrCarrier: boolean;
  bestAirPower: number;
  baseProvinceName: string;
  dist: number;
  maxRange: number;
} {
  const targetP = state.provinces[targetProvinceId];
  const strikeUnits = Object.values(state.armies).filter(
    (a) =>
      a.ownerId === countryId &&
      a.manpower > 0 &&
      (isCombatAirUnit(a.unitType) || a.unitType === 'carrier') &&
      (!airArmyId || a.id === airArmyId)
  );
  if (!targetP || strikeUnits.length === 0) {
    return {
      inRange: false,
      hasCombatAir: false,
      hasAirbaseOrCarrier: false,
      bestAirPower: 0,
      baseProvinceName: '',
      dist: 9999,
      maxRange: 0,
    };
  }

  const airbases = Object.values(state.provinces).filter(
    (p) => getProvinceController(p) === countryId && ((p.buildings.airbase || 0) > 0 || p.isCapital)
  );
  const carriers = strikeUnits.filter((a) => a.unitType === 'carrier');

  let bestDist = Infinity;
  let bestMaxRange = 0;
  let bestBaseName = '';
  let bestPower = 1.0;

  for (const su of strikeUnits) {
    const specPower = UNIT_COSTS[su.unitType]?.airStrikePower || 1.0;
    if (su.unitType === 'carrier') {
      const cp = state.provinces[su.provinceId];
      if (!cp) continue;
      const d = Math.hypot(targetP.cx - cp.cx, targetP.cy - cp.cy);
      const r = 330;
      if (d <= r && specPower >= bestPower - 0.1) {
        bestDist = Math.min(bestDist, d);
        bestMaxRange = Math.max(bestMaxRange, r);
        bestBaseName = cp.name;
        bestPower = Math.max(bestPower, specPower);
      } else if (d < bestDist) {
        bestDist = d;
        bestMaxRange = r;
        bestBaseName = cp.name;
        bestPower = specPower;
      }
      continue;
    }

    // Combat air units operate from owned airbases or their current stationed province
    const launchBases = airbases.length > 0 ? airbases : [state.provinces[su.provinceId]].filter(Boolean);
    for (const baseP of launchBases) {
      if (!baseP) continue;
      const lvl = baseP.buildings.airbase || 0;
      if (lvl <= 0 && !baseP.isCapital) continue;
      const d = Math.hypot(targetP.cx - baseP.cx, targetP.cy - baseP.cy);
      const maxR = (su.unitType === 'bomber' ? 420 : 310) + lvl * 115;
      const pwr = specPower * (1 + lvl * 0.18);
      if (d <= maxR && (bestDist > bestMaxRange || pwr > bestPower)) {
        bestDist = d;
        bestMaxRange = maxR;
        bestBaseName = baseP.name;
        bestPower = pwr;
      } else if (bestDist === Infinity || d < bestDist) {
        bestDist = d;
        bestMaxRange = maxR;
        bestBaseName = baseP.name;
        bestPower = pwr;
      }
    }
  }

  return {
    inRange: bestDist <= bestMaxRange,
    hasCombatAir: strikeUnits.length > 0,
    hasAirbaseOrCarrier: airbases.some((b) => (b.buildings.airbase || 0) > 0) || carriers.length > 0 || airbases.length > 0,
    bestAirPower: bestPower,
    baseProvinceName: bestBaseName,
    dist: Math.round(bestDist),
    maxRange: Math.round(bestMaxRange),
  };
}

export function isCountryAtWarWithProvince(state: GameState, countryId: string, prov: Province): boolean {
  const ctrl = getProvinceController(prov);
  if (ctrl === countryId && prov.owner === countryId) return false;
  return isHostileController(state, countryId, ctrl) || (prov.owner !== countryId && isHostileController(state, countryId, prov.owner));
}

export function canAirStrikeProvince(
  state: GameState,
  countryId: string,
  targetProvinceId: number,
  airArmyId?: string
): { ok: boolean; reason: string; rangeCheck?: ReturnType<typeof getAirStrikeRangeStatus> } {
  const c = state.countries[countryId];
  const p = state.provinces[targetProvinceId];
  if (!c || !p) return { ok: false, reason: 'Hedef il bulunamadı.' };
  if (!isCountryAtWarWithProvince(state, countryId, p)) {
    return {
      ok: false,
      reason: 'Sadece aktif savaş hâlinde olduğunuz düşman ülkelerin illerine hava/SİHA saldırısı düzenlenebilir.',
    };
  }
  const strikeUnits = Object.values(state.armies).filter(
    (a) =>
      a.ownerId === countryId &&
      a.manpower > 0 &&
      (isCombatAirUnit(a.unitType) || a.unitType === 'carrier') &&
      (!airArmyId || a.id === airArmyId)
  );
  if (strikeUnits.length === 0) {
    return { ok: false, reason: 'Hava saldırısı için Avcı Jet, Taarruz Helikopteri, Bombardıman, SİHA veya Uçak Gemisi filonuz olmalı.' };
  }
  if (c.economy.resources.oil < 15 || strikeUnits.every((u) => u.outOfFuel)) {
    return { ok: false, reason: 'Yakıt stoğu yetersiz (min. 15 Petrol gerekli) — hava araçları havalanamıyor!' };
  }
  const rangeCheck = getAirStrikeRangeStatus(state, countryId, targetProvinceId, airArmyId);
  if (!rangeCheck.inRange) {
    return {
      ok: false,
      reason: `Hedef menzil dışında! (${rangeCheck.baseProvinceName || 'Üs'} → ${p.name}: ${rangeCheck.dist} km, Maks: ${rangeCheck.maxRange} km).`,
      rangeCheck,
    };
  }
  return { ok: true, reason: '', rangeCheck };
}

export function airStrikeProvince(
  state: GameState,
  countryId: string,
  targetProvinceId: number,
  airArmyId?: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[targetProvinceId];
  if (!c || !p) return { ok: false, msg: 'Hedef bulunamadı.' };

  const gate = canAirStrikeProvince(state, countryId, targetProvinceId, airArmyId);
  if (!gate.ok || !gate.rangeCheck) {
    return { ok: false, msg: gate.reason };
  }
  const rangeCheck = gate.rangeCheck;

  c.economy.resources.oil = Math.max(0, c.economy.resources.oil - 15);
  c.economy.fuelReserve = Math.round(c.economy.resources.oil);
  if (c.economy.industrialChains) c.economy.industrialChains.fuel = c.economy.fuelReserve;

  const samLevel = p.buildings?.missile_battery || 0;
  const radarLevel = p.buildings?.radar_station || 0;
  const airDefenseMitigation = Math.max(0.32, 1 - samLevel * 0.18 - radarLevel * 0.08);
  const effectiveAirPower = rangeCheck.bestAirPower * airDefenseMitigation;

  const fortDamage = effectiveAirPower >= 1.35 ? 2 : 1;
  p.fortLevel = Math.max(0, (p.fortLevel || 0) - fortDamage);
  p.loyalty = Math.max(0, p.loyalty - Math.round(7 * effectiveAirPower));
  const slowedProjects = handleBombingOnProvinceConstructions(state, targetProvinceId);

  // Küçük çaplı sivil/bölgesel nüfus kaybı ve ülke toplam nüfus senkronizasyonu
  const civLoss = Math.min(Math.round(p.population * 0.004), Math.round(650 * effectiveAirPower));
  if (civLoss > 0 && p.population > 5000) {
    p.population = Math.max(5000, p.population - civLoss);
    syncCountryPopulationFromProvinces(state, p.owner);
  }

  let hitCount = 0;
  let totalCasualties = 0;
  const killRatio = Math.min(0.36, 0.14 * effectiveAirPower);
  for (const a of Object.values(state.armies)) {
    if (a.provinceId === targetProvinceId && a.ownerId !== countryId) {
      const before = a.manpower;
      a.manpower = Math.max(400, Math.round(a.manpower * (1 - killRatio)));
      totalCasualties += Math.max(0, before - a.manpower);
      a.morale = Math.max(10, a.morale - Math.round(14 * effectiveAirPower));
      a.equipment = Math.max(15, (a.equipment ?? 100) - Math.round(12 * effectiveAirPower));
      hitCount++;
    }
  }
  return {
    ok: true,
    msg: `${rangeCheck.baseProvinceName} üssünden ${p.name} hedefine hava taarruzu!${hitCount > 0 ? ` ${hitCount} düşman birliğine ${totalCasualties.toLocaleString('tr-TR')} zayiat verdirildi.` : ' Bölge tahkimatı ve altyapısı vuruldu.'}${slowedProjects > 0 ? ` (${slowedProjects} inşaat projesi +10 gün gecikti)` : ''}${samLevel > 0 ? ' [Hava savunma hasarı kısmen kesti]' : ''}`,
  };
}

function hasSupplyConnection(state: GameState, army: ArmyUnit): boolean {
  const startProv = state.provinces[army.provinceId];
  if (!startProv) return false;
  if (startProv.owner === army.ownerId || startProv.occupiedBy === army.ownerId) return true;

  // Stateless sect/org cells draw local underground supply from their centers and host territory
  const org = state.statelessOrg;
  if (org?.active && army.ownerId === org.orgId) {
    if (org.baseProvinceIds?.includes(army.provinceId)) return true;
    if (startProv.owner === org.hostCountryId && !org.inWarWithHostId) return true;
    if (org.rebelFactionId && startProv.owner === org.rebelFactionId) return true;
    if (org.baseProvinceIds && org.baseProvinceIds.length > 0 && startProv.owner === org.hostCountryId) {
      return true;
    }
  }

  const visited = new Set<number>([army.provinceId]);
  const queue: number[] = [army.provinceId];
  let head = 0;
  let steps = 0;
  const ownerC = state.countries[army.ownerId];
  while (head < queue.length && steps < 120) {
    const cur = queue[head++];
    steps++;
    const p = state.provinces[cur];
    if (!p) continue;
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

  const isAirlifted = isAirUnit(army.unitType) || (!isSeaHop && !fromProv.neighbors.includes(toProv.id) && (army.attachedAirCapacity || 0) >= army.manpower);
  let baseSpeed = isSeaHop ? 42 : isAirlifted ? 62 : spec.mobility;
  const oilShortage = Boolean(ownerC && spec.usesFuel && (army.outOfFuel || ownerC.economy.resources.oil <= 0));
  if (oilShortage) return 0;

  // 1. Distance normalization (~22 map units is standard neighbor distance)
  const distFactor = Math.max(0.45, Math.min(1.65, 24 / dist));
  // 2. Terrain multiplier (plains fast, mountains slow)
  const terrainFactor = isSeaHop ? 1.0 : TERRAIN_SPEED_MULT[toProv.terrain] || 1.0;
  // 3. Manpower logistics drag
  const sizeFactor = Math.max(0.74, Math.min(1.12, 1.12 - (army.manpower / 1000) * 0.008));
  // 4. Weather impact
  const weatherFactor = weather.speedMult;
  // 5. Road & infrastructure level (derived from urbanization, tax income, ports, railways & highways)
  const infraFrom = Math.min(5, Math.floor(fromProv.taxIncome / 18) + (fromProv.buildings.port || 0) + (fromProv.buildings.bank || 0));
  const infraTo = Math.min(5, Math.floor(toProv.taxIncome / 18) + (toProv.buildings.port || 0) + (toProv.buildings.bank || 0));
  const logFactor = (getProvinceLogisticsBonus(state, fromProv) + getProvinceLogisticsBonus(state, toProv)) * 0.5;
  const infraFactor = (0.9 + ((infraFrom + infraTo) / 10) * 0.35) * Math.min(1.35, logFactor);
  // 6. General & equipment modifier
  const gen = army.generalId ? state.characters[army.generalId] : null;
  let genFactor = 1.0;
  if (gen?.specialty === 'blitzkrieg') genFactor *= 1.25;
  if (gen?.specialty === 'logistics') genFactor *= 1.15;
  const equipFactor = 0.65 + ((army.equipment ?? 100) / 100) * 0.35;

  const finalSpeed = baseSpeed * distFactor * terrainFactor * sizeFactor * weatherFactor * infraFactor * genFactor * equipFactor;
  const hydroPenalty =
    (toProv.bridgeDestroyed ? 0.58 : 1.0) *
    (toProv.floodUntilDay && toProv.floodUntilDay > state.day ? 0.65 : 1.0) *
    (toProv.lakeNearId && !isAirUnit(army.unitType) ? 0.92 : 1.0);
  return Math.max(6, Math.min(95, finalSpeed * hydroPenalty));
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
  power *= getArmyVeteranMultiplier(army);
  if (c) {
    power *= getCountryWeaponDesignBonus(c, army.unitType);
    power *= getWarPlanCombatModifier(state, c.id, prov.id, !isDefender);
  }
  if (c && unitSpec.usesFuel && (army.outOfFuel || c.economy.resources.oil <= 0)) {
    power *= 0.32;
  }
  if (gen) {
    power *= 1 + gen.stats.military * 0.008;
    if (isDefender && gen.specialty === 'defense') power *= 1.2;
    if (!isDefender && gen.specialty === 'blitzkrieg') power *= 1.2;
    if (!isDefender && gen.specialty === 'armor' && army.unitType === 'armor') power *= 1.22;
  }
  if (isDefender) {
    const pb = prov.buildings || {};
    const facilityDefenseBonus =
      (pb.radar_station || 0) * 0.10 +
      (pb.missile_battery || 0) * 0.18 +
      (pb.ammo_depot || 0) * 0.06 +
      (pb.border_watch || 0) * 0.10;
    power *= 1 + (prov.fortLevel || 0) * 0.22 + facilityDefenseBonus;
    if (prov.terrain === 'mountain') power *= 1.38;
    else if (prov.terrain === 'urban') power *= 1.25;
    else if (prov.terrain === 'forest') power *= 1.2;
    else if (prov.terrain === 'coastal') power *= 1.1;
    if (prov.riverNearId || prov.riverRole) {
      power *= prov.bridgeDestroyed ? 1.42 : 1.20;
    }
    if (prov.lakeNearId) {
      power *= 1.12;
    }
    if (prov.strait) {
      power *= 1.18;
    }
    if (army.stance === 'defend') power *= 1.12;
    // Anti-steamroll Homeland Guerrilla & Mobilization Resistance for smaller defenders
    if (c && prov.owner === c.id) {
      const defProvCount = Object.values(state.provinces).filter((pr) => pr.owner === c.id).length;
      if (defProvCount <= 5) {
        power *= 1.24;
      }
    }
  } else {
    if (isFrontlineBreakthrough) power *= 1.18;
    if (prov.floodUntilDay && prov.floodUntilDay > state.day && !isAirUnit(army.unitType)) {
      power *= 0.82;
    }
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
  const navalOnly = isNavalUnit(army.unitType);
  for (const nId of curP.neighbors) {
    if (nId === avoidProvId) continue;
    const np = state.provinces[nId];
    if (!np) continue;
    if (navalOnly && !isCoastalWatersProvince(np)) continue;
    const ctrl = getProvinceController(np);
    if (ctrl === army.ownerId) return nId;
  }
  const ownAny = Object.values(state.provinces).find(
    (p) =>
      getProvinceController(p) === army.ownerId &&
      p.id !== avoidProvId &&
      (!navalOnly || isCoastalWatersProvince(p))
  );
  return ownAny ? ownAny.id : null;
}

export function processMilitaryDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const dateStr = formatGameDate(state);
  if (!state.battles) state.battles = {};

  // 0. Batched Daily Fuel / Oil Logistics Pass (single pass grouped per country)
  const countriesAtWar = new Set<string>();
  for (const w of Object.values(state.wars)) {
    for (const id of w.attackers) countriesAtWar.add(id);
    for (const id of w.defenders) countriesAtWar.add(id);
  }
  const dailyFuelBurnByCountry = new Map<string, number>();
  for (const army of Object.values(state.armies)) {
    if (army.manpower <= 0) continue;
    const spec = UNIT_COSTS[army.unitType];
    if (!spec?.usesFuel) {
      army.outOfFuel = false;
      army.dailyFuelUse = 0;
      continue;
    }
    const actMult = army.inBattleId
      ? FUEL_RATE_COMBAT_MULT
      : army.targetProvinceId !== null || (army.seaWaypoints && army.seaWaypoints.length > 0)
      ? FUEL_RATE_MOVE_MULT
      : countriesAtWar.has(army.ownerId)
      ? FUEL_RATE_WAR_MULT
      : FUEL_RATE_PEACE_MULT;
    const unitScale = Math.max(0.25, army.manpower / Math.max(1, spec.manpower));
    const burn = unitScale * spec.fuelIntensity * actMult * FUEL_RATE_DAILY_BASE;
    army.dailyFuelUse = Number(burn.toFixed(2));
    dailyFuelBurnByCountry.set(army.ownerId, (dailyFuelBurnByCountry.get(army.ownerId) || 0) + burn);
  }
  for (const [cid, totalBurn] of dailyFuelBurnByCountry.entries()) {
    const c = state.countries[cid];
    if (!c) continue;
    const prevOil = c.economy.resources.oil || 0;
    const nextOil = Math.max(0, Number((prevOil - totalBurn).toFixed(2)));
    c.economy.resources.oil = nextOil;
    c.economy.fuelReserve = Math.round(nextOil);
    if (c.economy.industrialChains) c.economy.industrialChains.fuel = c.economy.fuelReserve;

    if (nextOil <= 0 && (prevOil > 0 || !c.lastFuelCrisisDay || state.day - c.lastFuelCrisisDay >= 30)) {
      c.lastFuelCrisisDay = state.day;
      if (c.isPlayer || c.globalRank <= 20) {
        news.push({
          id: `n_fuel_crisis_${state.day}_${cid}`,
          day: state.day,
          dateStr,
          category: 'crisis',
          isHeadline: c.isPlayer,
          title: `YAKIT KRİZİ: ${c.nameTR} Petrol Stoğu Tükendi!`,
          body: `${c.nameTR} ordusunun yakıt/petrol stoğu sıfırlandı! Tank, mekanize, topçu, hava ve deniz kuvvetleri yakıtsız kalarak durdu. Piyade birlikleri etkilenmedi.`,
          countryId: cid,
        });
      }
    }
  }

  // Precompute weak enemy border provinces & per-province army index (avoids O(A^2) scans)
  const frontlineInfo = computeWarFrontlines(state);
  const weakProvIds = new Set<number>(frontlineInfo.weakProvinceIds);
  const preArmiesByProv = new Map<number, ArmyUnit[]>();
  for (const a of Object.values(state.armies)) {
    let arr = preArmiesByProv.get(a.provinceId);
    if (!arr) {
      arr = [];
      preArmiesByProv.set(a.provinceId, arr);
    }
    arr.push(a);
  }
  const battleByProv = new Map<number, ActiveBattle>();
  for (const b of Object.values(state.battles)) {
    battleByProv.set(b.provinceId, b);
  }

  // 1. Daily unit supply, fuel grounding, recovery, and march progress
  let needNavalPortRefresh = false;
  for (const army of Object.values(state.armies)) {
    if (army.manpower <= 0) {
      delete state.armies[army.id];
      continue;
    }
    if (army.equipment === undefined) army.equipment = 100;
    if (army.training === undefined) army.training = UNIT_COSTS[army.unitType].baseTraining;

    // Safeguard: Naval fleets must strictly remain in coastal/port/strait waters or open sea, never inland
    if (isNavalUnit(army.unitType) && !army.isAtOpenSea) {
      const curCheck = state.provinces[army.provinceId];
      if (curCheck && !isCoastalWatersProvince(curCheck)) {
        const seaFallback = Object.values(state.provinces).find(
          (p) => getProvinceController(p) === army.ownerId && isCoastalWatersProvince(p)
        );
        if (seaFallback) {
          army.provinceId = seaFallback.id;
          army.targetProvinceId = null;
          army.routeQueue = [];
          army.moveProgress = 0;
          needNavalPortRefresh = true;
        } else {
          delete state.armies[army.id];
          continue;
        }
      }
    }

    const ownerC = state.countries[army.ownerId];
    const unitSpec = UNIT_COSTS[army.unitType];
    if (unitSpec?.usesFuel && ownerC) {
      const noOil = ownerC.economy.resources.oil <= 0;
      army.outOfFuel = noOil;
      army.fuelLevel = noOil ? 0 : Math.min(100, Math.round(ownerC.economy.resources.oil >= 20 ? 100 : ownerC.economy.resources.oil * 4.5));
      if (noOil) {
        army.targetProvinceId = null;
        army.routeQueue = [];
        army.seaWaypoints = [];
        army.targetSeaX = null;
        army.targetSeaY = null;
        army.moveProgress = 0;
        army.morale = Math.max(10, army.morale - 2);
      }
    } else {
      army.outOfFuel = false;
      army.fuelLevel = 100;
    }

    // Free open-sea sailing advancement (smooth world-coordinate travel across oceans/seas)
    if (isNavalUnit(army.unitType) && army.seaWaypoints && army.seaWaypoints.length > 0 && !army.outOfFuel) {
      let curPos = getNavalWorldPosition(army, state);
      let remMove = army.unitType === 'submarine' ? 28 : army.unitType === 'carrier' ? 24 : army.unitType === 'navy' ? 26 : 20;
      while (remMove > 0 && army.seaWaypoints.length > 0) {
        const nextWp = army.seaWaypoints[0];
        const dx = nextWp.x - curPos.x;
        const dy = nextWp.y - curPos.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= remMove) {
          curPos = { x: nextWp.x, y: nextWp.y };
          remMove -= dist;
          army.seaWaypoints.shift();
        } else {
          const frac = remMove / dist;
          curPos = {
            x: Number((curPos.x + dx * frac).toFixed(2)),
            y: Number((curPos.y + dy * frac).toFixed(2)),
          };
          remMove = 0;
        }
      }
      army.seaX = curPos.x;
      army.seaY = curPos.y;
      army.isAtOpenSea = true;

      if (army.seaWaypoints.length === 0) {
        army.targetSeaX = null;
        army.targetSeaY = null;
        army.isNavalTransport = false;
        army.orderType = 'defend';
        army.moveDaysRemaining = 0;
        const dockId = army.destinationProvinceId;
        army.destinationProvinceId = null;
        if (dockId !== null && dockId !== undefined && state.provinces[dockId]?.portAnchor) {
          const dp = state.provinces[dockId];
          if (Math.hypot(dp.portAnchor!.x - curPos.x, dp.portAnchor!.y - curPos.y) <= 10) {
            army.provinceId = dockId;
            army.isAtOpenSea = false;
            needNavalPortRefresh = true;
          }
        } else {
          const nearestCoast = findNearestCoastalProvince(state, curPos.x, curPos.y, 40);
          if (nearestCoast) {
            army.provinceId = nearestCoast.id;
            if (nearestCoast.portAnchor && Math.hypot(nearestCoast.portAnchor.x - curPos.x, nearestCoast.portAnchor.y - curPos.y) <= 7) {
              army.isAtOpenSea = false;
              needNavalPortRefresh = true;
            }
          }
        }
        if (army.ownerId === state.playerCountryId) {
          checkBorderTroopBuildupDialogue(state, army.ownerId, army.provinceId, undefined, true);
        }
      } else {
        let totalLeft = 0;
        let lx = curPos.x;
        let ly = curPos.y;
        for (const wp of army.seaWaypoints) {
          totalLeft += Math.hypot(wp.x - lx, wp.y - ly);
          lx = wp.x;
          ly = wp.y;
        }
        const spd = army.unitType === 'submarine' ? 28 : army.unitType === 'carrier' ? 24 : army.unitType === 'navy' ? 26 : 20;
        army.moveDaysRemaining = Math.max(1, Math.ceil(totalLeft / spd));
      }
      army.supply = Math.min(100, army.supply + 2);
      continue;
    }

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

      const enemyHere = (preArmiesByProv.get(curProv.id) || []).some(
        (other) => other.ownerId !== army.ownerId && isHostileController(state, army.ownerId, other.ownerId)
      );

      if (isHostileCurrent && !enemyHere) {
        // Actively sieging / occupying current province -> do not march on until occupied!
        continue;
      }
    }

    // If army has destination/routeQueue waiting after finishing occupation, queue next hop
    const canUnitMoveTo = (p: Province) =>
      isNavalUnit(army.unitType) ? isCoastalWatersProvince(p) : canEnterProvince(state, army.ownerId, p);

    const hasAirliftCap = isAirUnit(army.unitType) || (army.attachedAirCapacity || 0) >= army.manpower;

    if (army.targetProvinceId === null && army.routeQueue && army.routeQueue.length > 0) {
      const nextId = army.routeQueue.shift()!;
      const nextP = state.provinces[nextId];
      if (nextP && canUnitMoveTo(nextP) && curProv) {
        army.targetProvinceId = nextId;
        army.isNavalTransport =
          isNavalUnit(army.unitType) || (!curProv.neighbors.includes(nextId) && !hasAirliftCap);
        army.moveProgress = 0;
      } else {
        army.routeQueue = [];
        army.destinationProvinceId = null;
      }
    }

    // Advance march toward targetProvinceId
    if (army.targetProvinceId !== null && curProv) {
      const targetProv = state.provinces[army.targetProvinceId];
      if (!targetProv || !canUnitMoveTo(targetProv)) {
        army.targetProvinceId = null;
        army.routeQueue = [];
        army.destinationProvinceId = null;
        army.isNavalTransport = false;
        army.moveProgress = 0;
        continue;
      }

      const isSeaHop =
        Boolean(army.isNavalTransport) ||
        (!curProv.neighbors.includes(targetProv.id) && !hasAirliftCap);
      const speed = computeDailyMoveSpeed(state, army, curProv, targetProv, isSeaHop);
      army.moveProgress += speed;

      if (army.moveProgress >= 100) {
        army.moveProgress = 0;
        army.isNavalTransport = false;
        army.provinceId = targetProv.id;
        army.targetProvinceId = null;
        if (isNavalUnit(army.unitType)) {
          needNavalPortRefresh = true;
          if (targetProv.strait) {
            const viol = checkAndApplyStraitViolation(
              state,
              army.ownerId,
              army.id,
              targetProv.strait as StrategicStraitId
            );
            if (viol.violated && (viol.msgTR || viol.msgEN)) {
              news.push({
                id: `STRAIT_VIOL_${state.day}_${army.id}`,
                day: state.day,
                dateStr: formatGameDate(state),
                title: viol.msgTR || viol.msgEN || '',
                body: viol.msgEN || viol.msgTR || '',
                category: 'maritime',
                countryId: army.ownerId,
              });
            }
          }
        } else if (army.ownerId === state.playerCountryId) {
          checkBorderTroopBuildupDialogue(state, army.ownerId, targetProv.id);
        }

        // Check enemies in arrived province
        const defenders = (preArmiesByProv.get(targetProv.id) || []).filter(
          (a) =>
            a.ownerId !== army.ownerId &&
            isHostileController(state, army.ownerId, a.ownerId)
        );

          if (defenders.length > 0) {
          // Join or start active battle!
          const existingBattle = battleByProv.get(targetProv.id);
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
  if (needNavalPortRefresh) {
    refreshNavalPortOffsets(state);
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

    // Re-collect live units in province via pre-indexed map when available
    const battleUnits = Object.values(state.armies).filter((a) => a.provinceId === battle.provinceId);
    const attackers = battleUnits.filter(
      (a) => a.ownerId === battle.attackerCountryId || battle.attackerArmyIds.includes(a.id)
    );
    const defenders = battleUnits.filter(
      (a) => a.ownerId === battle.defenderCountryId || battle.defenderArmyIds.includes(a.id)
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

    const hasPeacekeepers = Boolean(
      battle.warId && (state.worldCouncil?.activePeacekeepingWarIds || []).includes(battle.warId)
    );
    const intensityMult = hasPeacekeepers ? 0.65 : 1.0;

    const atkMoraleDrop = (ratio < 1 ? 5.8 : 2.4) * intensityMult;
    const defMoraleDrop = (ratio > 1 ? 6.2 : 2.5) * intensityMult;

    let atkLossToday = 0;
    for (const a of attackers) {
      const pct = Math.min(0.095, 0.036 / Math.max(0.4, ratio)) * intensityMult;
      const loss = Math.min(a.manpower, Math.max(25, Math.round(a.manpower * pct)));
      a.manpower = Math.max(0, a.manpower - loss);
      a.morale = Math.max(daysElapsed <= 2 && a.manpower > 600 ? 18 : 10, a.morale - atkMoraleDrop);
      a.equipment = Math.max(10, (a.equipment ?? 100) - 2.5 * intensityMult);
      a.training = Math.min(100, (a.training ?? 70) + 0.5);
      atkLossToday += loss;
    }

    let defLossToday = 0;
    for (const d of defenders) {
      const pct = Math.min(0.11, 0.042 * Math.min(2.6, ratio)) * intensityMult;
      const loss = Math.min(d.manpower, Math.max(25, Math.round(d.manpower * pct)));
      d.manpower = Math.max(0, d.manpower - loss);
      d.morale = Math.max(daysElapsed <= 2 && d.manpower > 600 ? 18 : 10, d.morale - defMoraleDrop);
      d.equipment = Math.max(10, (d.equipment ?? 100) - 2.5 * intensityMult);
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
    // Muharebe yaşanan ilde sivil/demografik kayıp ve ülke nüfusu senkronizasyonu
    const warProvPopDrop = Math.min(Math.round(prov.population * 0.002), Math.round((atkLossToday + defLossToday) * 0.12));
    if (warProvPopDrop > 0 && prov.population > 5000) {
      prov.population = Math.max(5000, prov.population - warProvPopDrop);
      syncCountryPopulationFromProvinces(state, prov.owner);
    }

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
        if (state.armies[a.id]) {
          a.inBattleId = null;
          awardBattleExperience(state, state.armies[a.id], true, battle.attackerCasualties / Math.max(1, battle.initialAttackerManpower || 10000));
        }
      }
      for (const d of defenders) {
        if (state.armies[d.id]) {
          awardBattleExperience(state, state.armies[d.id], false, battle.defenderCasualties / Math.max(1, battle.initialDefenderManpower || 10000));
        }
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
        if (state.armies[d.id]) {
          d.inBattleId = null;
          awardBattleExperience(state, state.armies[d.id], true, battle.defenderCasualties / Math.max(1, battle.initialDefenderManpower || 10000));
        }
      }
      for (const a of attackers) {
        if (state.armies[a.id]) {
          awardBattleExperience(state, state.armies[a.id], false, battle.attackerCasualties / Math.max(1, battle.initialAttackerManpower || 10000));
        }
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

  // 3b. Naval Territorial Waters Trespass Warnings & 15-Day Countdown Resolution
  if (!state.navalWarnings) state.navalWarnings = [];
  for (const army of Object.values(state.armies)) {
    if (!isNavalUnit(army.unitType) || army.manpower <= 0) continue;
    const p = state.provinces[army.provinceId];
    if (!p) continue;
    const watersOwnerId = p.owner;
    if (
      !watersOwnerId ||
      watersOwnerId === army.ownerId ||
      watersOwnerId.startsWith('REB_') ||
      army.ownerId.startsWith('REB_') ||
      !state.countries[watersOwnerId]
    ) {
      continue;
    }
    if (canEnterProvince(state, army.ownerId, p)) continue;

    const alreadyWarned = state.navalWarnings.some(
      (w) => w.trespasserCountryId === army.ownerId && w.ownerCountryId === watersOwnerId
    );
    if (!alreadyWarned) {
      const warnId = `NW_${state.day}_${army.ownerId}_${watersOwnerId}`;
      const deadlineDay = state.day + 15;
      state.navalWarnings.push({
        id: warnId,
        trespasserCountryId: army.ownerId,
        ownerCountryId: watersOwnerId,
        armyId: army.id,
        provinceId: p.id,
        provinceName: p.name,
        issuedDay: state.day,
        deadlineDay,
      });
      const watersC = state.countries[watersOwnerId];
      if (watersC) {
        if (!watersC.diplomaticIncidents) watersC.diplomaticIncidents = [];
        watersC.diplomaticIncidents.push({
          day: state.day,
          type: 'naval_trespass',
          actorId: army.ownerId,
          penalty: 16,
          label: `${p.name} karasuları ihlali`,
        });
      }
      if (army.ownerId === state.playerCountryId || watersOwnerId === state.playerCountryId) {
        const ownerName = state.countries[watersOwnerId]?.nameTR || watersOwnerId;
        const tresName = state.countries[army.ownerId]?.nameTR || army.ownerId;
        news.push({
          id: `n_nw_issue_${state.day}_${army.ownerId}_${watersOwnerId}`,
          day: state.day,
          dateStr,
          category: 'maritime',
          isHeadline: true,
          title: `KARASULARI İHLALİ UYARISI: ${ownerName}`,
          body: `${tresName} donanması (${army.name}), ${p.name} açıklarında ${ownerName} karasularına izinsiz girdi! 15 gün içinde çekilmez, Askeri Geçiş İzni veya İttifak imzalanmazsa savaş açılabilir.`,
          countryId: watersOwnerId,
        });
      }
    }
  }

  const remainingWarnings = [];
  for (const w of state.navalWarnings) {
    const ownerC = state.countries[w.ownerCountryId];
    const tresC = state.countries[w.trespasserCountryId];
    if (!ownerC || !tresC) continue;

    const relAB = tresC.relations[w.ownerCountryId];
    const relBA = ownerC.relations[w.trespasserCountryId];
    const atWarAlready = Boolean(relAB?.atWar || relBA?.atWar);
    if (atWarAlready) continue;

    const pactGranted = Boolean(
      relAB?.militaryAccess ||
        relBA?.militaryAccess ||
        (relAB?.allianceUntilDay || 0) > state.day ||
        (relBA?.allianceUntilDay || 0) > state.day ||
        ownerC.vassalOf === w.trespasserCountryId
    );
    if (pactGranted) {
      if (w.trespasserCountryId === state.playerCountryId || w.ownerCountryId === state.playerCountryId) {
        news.push({
          id: `n_nw_pact_${state.day}_${w.id}`,
          day: state.day,
          dateStr,
          category: 'maritime',
          isHeadline: true,
          title: `KARASULARI KRİZİ AŞILDI: ${ownerC.nameTR}`,
          body: `Askeri geçiş izni veya ittifak antlaşması imzalandığı için ${ownerC.nameTR} deniz uyarısı iptal edildi.`,
          countryId: w.ownerCountryId,
        });
      }
      continue;
    }

    const stillInside = Object.values(state.armies).some((a) => {
      if (a.ownerId !== w.trespasserCountryId || !isNavalUnit(a.unitType) || a.manpower <= 0) return false;
      const ap = state.provinces[a.provinceId];
      return Boolean(ap && ap.owner === w.ownerCountryId && !canEnterProvince(state, w.trespasserCountryId, ap));
    });

    if (!stillInside) {
      if (w.trespasserCountryId === state.playerCountryId || w.ownerCountryId === state.playerCountryId) {
        news.push({
          id: `n_nw_left_${state.day}_${w.id}`,
          day: state.day,
          dateStr,
          category: 'maritime',
          title: `Donanma Karasularından Çekildi (${ownerC.nameTR})`,
          body: `${tresC.nameTR} filosu uyarı süresi dolmadan ${ownerC.nameTR} karasularını terk etti.`,
          countryId: w.trespasserCountryId,
        });
      }
      continue;
    }

    if (state.day >= w.deadlineDay) {
      declareWar(state, w.ownerCountryId, w.trespasserCountryId, 'border_dispute');
      news.push({
        id: `n_nw_war_${state.day}_${w.id}`,
        day: state.day,
        dateStr,
        category: 'maritime',
        isHeadline: true,
        title: `KARASULARI SAVAŞI: ${ownerC.nameTR} Savaş İlan Etti!`,
        body: `15 günlük çıkış süresine uyulmadı ve anlaşma sağlanamadı! ${ownerC.nameTR}, ${w.provinceName} sularındaki donanma ihlali nedeniyle savaş açtı.`,
        countryId: w.ownerCountryId,
      });
      continue;
    }

    remainingWarnings.push(w);
  }
  state.navalWarnings = remainingWarnings;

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
    const oilPenalty =
      c && UNIT_COSTS[u.unitType]?.usesFuel && (u.outOfFuel || c.economy.resources.oil <= 0)
        ? 0.32
        : 1;

    let roleMult = mods.militaryPower;
    if (!isDefender) {
      if (u.unitType === 'armor') roleMult *= 1.18;
      else if (u.unitType === 'artillery' || isCombatAirUnit(u.unitType) || u.unitType === 'mg_infantry') roleMult *= 1.12;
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
        if (a.unitType === 'infantry' || a.unitType === 'mg_infantry' || a.unitType === 'militia') breakdown.infantry += a.manpower;
        else if (a.unitType === 'armor' || a.unitType === 'mechanized') breakdown.armor += a.manpower;
        else if (a.unitType === 'artillery') breakdown.artillery += a.manpower;
        else if (isAirUnit(a.unitType)) breakdown.air += a.manpower;
        else if (isNavalUnit(a.unitType)) breakdown.navy += a.manpower;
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
): { accepted: boolean; offerCost: number; aiWillingness: number; worldAcceptancePct: number; reason: string } {
  const war = state.wars[warId];
  if (!war) {
    return { accepted: false, offerCost: 0, aiWillingness: 0, worldAcceptancePct: 0, reason: 'Savaş kaydı bulunamadı.' };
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
  if (terms.splitIntoPuppet) {
    offerCost += war.justification === 'puppet' ? 24 : 32;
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

  // World Acceptance / Infamy Tension % (>100% triggers high intervention probability from Top-15 global powers)
  const annexedRatio = enemyProvs.length > 0 ? terms.annexProvinceIds.length / enemyProvs.length : 0;
  const enemyGlobalFactor = enemyMain && enemyMain.globalRank <= 20 ? 18 : enemyMain && enemyMain.globalRank <= 45 ? 10 : 0;
  const justDiscount =
    war.justification === 'defensive' ? 14 : war.justification === 'territory_claim' ? 8 : war.justification === 'independence' ? 16 : 0;
  const worldAcceptancePct = Math.max(
    0,
    Math.round(
      offerCost * 1.15 +
        annexedRatio * 52 +
        enemyGlobalFactor +
        (terms.vassalizeTargetId ? 22 : 0) +
        (terms.unconditionalSurrender ? 18 : 0) +
        (terms.splitIntoPuppet ? 12 : 0) -
        terms.returnProvinceIds.length * 8 -
        justDiscount -
        (terms.nonAggressionPact ? 4 : 0)
    )
  );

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
      worldAcceptancePct,
      reason: '%80+ savaş skoru üstünlüğü nedeniyle düşman barış şartlarını kabul ediyor.',
    };
  }

  if (terms.unconditionalSurrender && perspectiveScore < 75) {
    return {
      accepted: false,
      offerCost,
      aiWillingness,
      worldAcceptancePct,
      reason: 'Koşulsuz teslimiyet için savaş skorunun en az %75-80 seviyesine ulaşması gerekir.',
    };
  }

  if (aiWillingness >= offerCost) {
    return {
      accepted: true,
      offerCost,
      aiWillingness,
      worldAcceptancePct,
      reason: 'Düşman hükümeti ağır kayıplar ve mevcut cephe durumu nedeniyle teklifi kabul etmeye hazır.',
    };
  }

  return {
    accepted: false,
    offerCost,
    aiWillingness,
    worldAcceptancePct,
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
): { ok: boolean; msg: string; coalitionWarsTriggered?: string[] } {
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

  const peaceEvaluation = evaluatePeaceOffer(state, warId, winnerId, terms);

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
    recordHistoricalMemory(
      lC,
      winnerId,
      annexedCount > 0 ? 'lost_territory' : 'war_loss',
      annexedCount > 0 ? `${winnerC?.nameTR || winnerId} ${annexedCount} ili ilhak etti` : `${winnerC?.nameTR || winnerId} karşısında savaş yenilgisi`,
      annexedCount > 0 ? -24 : -14,
      state.day
    );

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
      lC.parties = randomizePartiesOnPoliticalShift({
        countryId: lId,
        government: winnerC.government,
        kind: 'coup',
        rulingPartyName: newParty,
        region: lC.region,
        civilizationId: lC.civilizationId,
        existingParties: lC.parties,
        excludeLeaderNames: getExcludedPlayerLeaderNames(state),
      });
      if (state.characters[lC.leaderId] && lC.parties[0]?.leaderName) {
        state.characters[lC.leaderId].name = lC.parties[0].leaderName;
      }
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

    // Clean up defeated rebel factions or check total defeat / civil-war defeat exile
    const remainingOwnedCount = Object.values(state.provinces).filter((p) => p.owner === lId).length;
    const lostCivilWarAsPlayer = Boolean(war.isCivilWar && lC.isPlayer);

    if (lId.startsWith('REB_') || (lId.startsWith('CIV_') && remainingOwnedCount === 0)) {
      delete state.countries[lId];
      for (const a of Object.values(state.armies)) {
        if (a.ownerId === lId) delete state.armies[a.id];
      }
    } else if (lC.isStatelessOrg && state.statelessOrg?.active && remainingOwnedCount === 0) {
      // Return stateless org underground instead of forcing exile
      state.statelessOrg.activeWarId = null;
      state.statelessOrg.inWarWithHostId = null;
      state.statelessOrg.canFoundNation = false;
      state.statelessOrg.militants = Math.max(4000, Math.round(state.statelessOrg.militants * 0.7));
      state.statelessOrg.morale = Math.max(35, state.statelessOrg.morale - 15);
      for (const a of Object.values(state.armies)) {
        if (a.ownerId === lId) delete state.armies[a.id];
      }
    } else if (remainingOwnedCount === 0 || lostCivilWarAsPlayer) {
      if (lC.isPlayer) {
        // If player lost a civil war while still holding residual provinces, hand them to victor and escape
        if (lostCivilWarAsPlayer && remainingOwnedCount > 0 && winnerC) {
          for (const p of Object.values(state.provinces)) {
            if (p.owner === lId) {
              p.owner = winnerId;
              p.occupiedBy = null;
              p.occupationProgress = 0;
            }
          }
          for (const a of Object.values(state.armies)) {
            if (a.ownerId === lId) delete state.armies[a.id];
          }
        }
        const leaderChar = state.characters[lC.leaderId];
        const allyBonus = Object.values(state.characters).some(
          (ch) => ch.isAlive && ch.electionPactCountryId === lId
        )
          ? 0.2
          : 0;
        const escapeOdds = Math.min(
          0.96,
          0.72 + ((leaderChar?.stats.intrigue || 25) * 0.004) + (lC.economy.secretTreasury >= 2500 ? 0.12 : 0) + allyBonus
        );
        const escaped = Math.random() < escapeOdds || lC.economy.secretTreasury >= 1500;
        if (escaped) {
          lC.isOppositionMode = false;
          lC.isExileMode = true;
          const pactHostIds = new Set(
            Object.values(state.characters)
              .filter((ch) => ch.isAlive && ch.electionPactCountryId === lId && ch.countryId !== lId)
              .map((ch) => ch.countryId)
          );
          const hostOptions = Object.values(state.countries)
            .filter((x) => !x.isExileMode && x.id !== winnerId && x.id !== lId && !x.id.startsWith('REB_'))
            .sort((a, b) => {
              const aPact = pactHostIds.has(a.id) ? 80 : 0;
              const bPact = pactHostIds.has(b.id) ? 80 : 0;
              return (bPact + (b.relations[lId]?.score || 0)) - (aPact + (a.relations[lId]?.score || 0));
            })
            .slice(0, 4)
            .map((x) => x.id);
          state.speed = 0;
          state.pendingModals.exileChoice = {
            countryId: lId,
            hostOptions,
          };
          state.news.unshift({
            id: `n_exile_esc_${state.day}`,
            day: state.day,
            dateStr,
            category: 'crisis',
            isHeadline: true,
            title: `İÇ SAVAŞ KAYBEDİLDİ — LİDER YAKALANMADAN SÜRGÜNE KAÇTI!`,
            body: `${leaderChar?.name || lC.nameTR} ele geçirilmeden yurt dışına sığındı. Kişisel servetiyle sığındığı ülkede örgüt kurup mücadeleyi sürdürebilir.`,
            countryId: lId,
          });
        } else {
          state.speed = 0;
          state.pendingModals.reignEnded = {
            reason: 'İç savaşı kaybettiniz ve kaçış yolu tutulduğu için yakalandınız.',
          };
        }
      }
    }
  }

  // 3b. Split defeated country into a new puppet/vassal state if requested
  let splitCreatedNotice = '';
  if (terms.splitIntoPuppet && winnerC) {
    const primaryLoserId = loserIds[0];
    const loserC = primaryLoserId ? state.countries[primaryLoserId] : undefined;
    const loserRemaining = primaryLoserId
      ? Object.values(state.provinces).filter((p) => p.owner === primaryLoserId)
      : [];
    const prefProvs =
      loserRemaining.length >= 2
        ? undefined
        : terms.annexProvinceIds
            .map((pid) => state.provinces[pid])
            .filter((p): p is Province => Boolean(p));

    if (primaryLoserId && loserC && loserRemaining.length >= 2) {
      const pupId = `PUP_WAR_${primaryLoserId}_${state.day}`;
      const splitName = terms.splitIntoPuppet.name?.trim() || `Doğu ${loserC.nameTR}`;
      const splitRes = splitCountryContiguous(state, primaryLoserId, {
        newCountryId: pupId,
        name: splitName,
        nameEN: splitName,
        color: terms.splitIntoPuppet.color || '#6366f1',
        government: winnerC.government,
        religionId: loserC.religionId,
        leaderName: terms.splitIntoPuppet.leaderName,
        leaderCharId: terms.splitIntoPuppet.leaderCharId,
        sponsorId: winnerId,
        makeVassal: true,
        targetRatio: 0.45,
        preferredProvinces: prefProvs,
      });
      if (splitRes.ok) {
        const pupLeaderName =
          state.characters[state.countries[pupId]?.leaderId]?.name ||
          terms.splitIntoPuppet.leaderName ||
          'Yeni Yönetim';
        splitCreatedNotice = ` ${splitName} (${pupLeaderName} yönetiminde, başkent ${splitRes.newCapitalName}) yeni vasal devlet olarak kuruldu!`;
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
  const findNearestHomeProv = (ownerId: string, fromX: number, fromY: number, navalOnly: boolean): number | null => {
    const owned = Object.values(state.provinces).filter(
      (p) => p.owner === ownerId && (!navalOnly || isCoastalWatersProvince(p))
    );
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
    const navalOnly = isNavalUnit(army.unitType);
    if (!canEnterProvince(state, army.ownerId, curP) || (navalOnly && !isCoastalWatersProvince(curP))) {
      const cacheKey = `${army.ownerId}_${curP.id}_${navalOnly ? 'sea' : 'land'}`;
      const fallbackId =
        ownedBorderCache[cacheKey] ?? findNearestHomeProv(army.ownerId, curP.cx, curP.cy, navalOnly);
      ownedBorderCache[cacheKey] = fallbackId;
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
  for (const cid of [...winnerSide, ...loserIds]) {
    if (state.countries[cid]) syncCountryPopulationFromProvinces(state, cid);
  }
  if (state.pendingModals.peaceVictory?.warId === warId) {
    state.pendingModals.peaceVictory = undefined;
  }

  state.news.unshift({
    id: `n_peace_${state.day}_${warId}`,
    day: state.day,
    dateStr,
    category: 'diplomacy',
    title: `BARIŞ ANTLAŞMASI: ${war.name}`,
    body: `${winnerC?.nameTR || winnerId} ile barış imzalandı (${annexedCount} il devredildi).${splitCreatedNotice} Sınırlar yeniden düzenlendi ve toparlanma süreci başladı.`,
    countryId: winnerId,
  });

  recomputeGlobalRanks(state);

  if (winnerC?.isPlayer && terms.annexProvinceIds.length > 0 && !terms.splitIntoPuppet) {
    state.pendingModals.occupationChoice = {
      countryId: winnerId,
      provinceIds: terms.annexProvinceIds,
    };
  }

  // 5. World Acceptance > 100% triggers high-probability military intervention from Top-15 Global Powers!
  const coalitionWarsTriggered: string[] = [];
  if (peaceEvaluation.worldAcceptancePct > 100 && winnerC) {
    const excess = peaceEvaluation.worldAcceptancePct - 100;
    const warChance = Math.min(0.88, 0.42 + excess * 0.012);
    const top15Candidates = Object.values(state.countries)
      .filter(
        (gp) =>
          gp.globalRank <= 15 &&
          gp.id !== winnerId &&
          !winnerSide.includes(gp.id) &&
          !loserIds.includes(gp.id) &&
          !gp.isOppositionMode &&
          !gp.isExileMode &&
          !gp.vassalOf &&
          !gp.relations[winnerId]?.atWar &&
          (gp.relations[winnerId]?.allianceUntilDay || 0) <= state.day &&
          (gp.relations[winnerId]?.truceUntilDay || 0) <= state.day
      )
      .sort((a, b) => a.globalRank - b.globalRank);

    for (const gp of top15Candidates) {
      if (coalitionWarsTriggered.length >= 3) break;
      const roll = Math.random();
      const guaranteedFirst = coalitionWarsTriggered.length === 0 && excess >= 20;
      if (guaranteedFirst || roll < warChance) {
        const res = declareWar(state, gp.id, winnerId, 'ideological');
        if (res.ok) {
          coalitionWarsTriggered.push(gp.nameTR);
        }
      }
    }

    if (coalitionWarsTriggered.length > 0) {
      state.news.unshift({
        id: `n_coalition_${state.day}_${warId}`,
        day: state.day,
        dateStr,
        category: 'war',
        isHeadline: true,
        title: `DÜNYA MÜDAHALESİ: İlk 15 Güçten ${coalitionWarsTriggered.join(', ')} Savaş Açtı!`,
        body: `${war.name} barış antlaşmasının Dünya Kabul Edilebilirliği (%${peaceEvaluation.worldAcceptancePct}) sınırını aşması nedeniyle ${coalitionWarsTriggered.join(', ')} saldırgan genişlemeye karşı ${winnerC.nameTR} üzerine savaş ilan etti!`,
        countryId: winnerId,
      });
    }
  }

  const coalitionNote =
    coalitionWarsTriggered.length > 0
      ? ` DİKKAT: Dünya Kabul Edilebilirliği %${peaceEvaluation.worldAcceptancePct} olduğu için ${coalitionWarsTriggered.join(', ')} savaş açtı!`
      : '';

  bumpVisibilityRevision(state);

  return {
    ok: true,
    coalitionWarsTriggered,
    msg: `Barış Antlaşması imzalandı (${annexedCount} il ilhak edildi, birlikler yeni sınırlara çekildi).${splitCreatedNotice}${coalitionNote}`,
  };
}

export function applyOccupationPolicy(
  state: GameState,
  countryId: string,
  provinceIds: number[],
  policy: 'reconcile' | 'assimilate' | 'martial' | 'vassal',
  vassalConfig?: {
    name?: string;
    leaderCharId?: string;
    leaderName?: string;
    color?: string;
  }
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
    const excludedLeaders = getExcludedPlayerLeaderNames(state);
    const vasParty = generateRandomPartyName({
      kind: 'split',
      government: c.government,
      exclude: [c.partyName],
    });

    const existingRel = vassalConfig?.leaderCharId ? state.characters[vassalConfig.leaderCharId] : undefined;
    let vasLeaderId: string;
    let vasLeaderName: string;

    if (existingRel && existingRel.isAlive) {
      existingRel.originCountryId = existingRel.originCountryId || existingRel.countryId || countryId;
      existingRel.countryId = vasId;
      existingRel.role = 'puppet_ruler';
      existingRel.opinionOfLeader = 95;
      vasLeaderId = existingRel.id;
      vasLeaderName = existingRel.name;
    } else {
      vasLeaderId = `LDR_${vasId}`;
      vasLeaderName =
        vassalConfig?.leaderName?.trim() ||
        generateRandomPartyLeaderName({
          countryId: vasId,
          region: c.region,
          civilizationId: c.civilizationId,
          exclude: excludedLeaders,
        });
      state.characters[vasLeaderId] = {
        id: vasLeaderId,
        name: vasLeaderName,
        age: 44,
        isAlive: true,
        role: 'puppet_ruler',
        countryId: vasId,
        originCountryId: countryId,
        fatherId: null,
        motherId: null,
        spouseId: null,
        childrenIds: [],
        traits: ['master_diplomat'],
        stats: { management: 26, admin: 26, military: 24, finance: 26, diplomacy: 30, intrigue: 24 },
        ambition: 35,
        opinionOfLeader: 85,
        memories: {},
        dna: generateRandomDNA('male', c.government === 'military_dict' ? 'military' : 'suit'),
      };
    }

    const vasParties = randomizePartiesOnPoliticalShift({
      countryId: vasId,
      government: c.government,
      kind: 'split',
      rulingPartyName: vasParty,
      rulingLeaderName: vasLeaderName,
      isPlayerCreatedRuling: Boolean(existingRel || vassalConfig?.leaderName?.trim()),
      region: c.region,
      civilizationId: c.civilizationId,
      excludeLeaderNames: excludedLeaders,
      preservePlayerCreatedParties: false,
    });

    const vasName = vassalConfig?.name?.trim() || `${firstProv?.name || 'Bölge'} Özerk Devleti`;

    state.countries[vasId] = {
      ...c,
      id: vasId,
      iso2: 'VS',
      leaderId: vasLeaderId,
      nameTR: vasName,
      nameEN: vasName,
      partyName: vasParty,
      parties: vasParties,
      color: vassalConfig?.color || '#6366f1',
      isPlayer: false,
      vassalOf: countryId,
      relations: {
        [countryId]: {
          score: 85,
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
    c.relations[vasId] = { ...state.countries[vasId].relations[countryId] };
    for (let idx = 0; idx < provinceIds.length; idx++) {
      const pr = state.provinces[provinceIds[idx]];
      if (pr) {
        pr.owner = vasId;
        pr.occupiedBy = null;
        pr.isCapital = idx === 0;
      }
    }
    if (firstProv) state.countries[vasId].capital = firstProv.name;
    state.countries[vasId].population = Math.max(
      100000,
      provinceIds.reduce((s, pid) => s + (state.provinces[pid]?.population || 0), 0)
    );
    state.countries[vasId].initialProvinceCount = Math.max(1, provinceIds.length);
    recomputeGlobalRanks(state);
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
    (p) =>
      p.owner === countryId &&
      (p.riverRole?.endsWith('_up') || p.riverRole?.endsWith('_upstream') || (p.buildings?.dam || 0) > 0)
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

export function destroyBridge(state: GameState, countryId: string, provinceId: number): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  if (!c || !p) return { ok: false, msg: 'İl bulunamadı.' };
  if (p.owner !== countryId && p.occupiedBy !== countryId) {
    return { ok: false, msg: 'Sadece kontrol ettiğiniz nehir illerindeki köprüleri yıkabilirsiniz.' };
  }
  if (!p.riverNearId && !p.riverRole) {
    return { ok: false, msg: 'Bu ilde stratejik nehir köprüsü bulunmuyor.' };
  }
  if (p.bridgeDestroyed) return { ok: false, msg: `${p.name} köprüsü zaten yıkılmış durumda.` };
  p.bridgeDestroyed = true;
  return {
    ok: true,
    msg: `${p.name} nehri üzerindeki köprü stratejik savunma için yıkıldı (Savunma +%42, Geçiş Hızı -%42).`,
  };
}

export function rebuildBridge(state: GameState, countryId: string, provinceId: number): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = state.provinces[provinceId];
  if (!c || !p || (p.owner !== countryId && p.occupiedBy !== countryId)) {
    return { ok: false, msg: 'Geçersiz il.' };
  }
  if (!p.bridgeDestroyed) return { ok: false, msg: 'Bu ilde yıkılmış köprü yok.' };
  if (c.economy.treasury < 1800) return { ok: false, msg: 'Köprü onarımı için 1.800 hazine gerekiyor.' };
  c.economy.treasury -= 1800;
  p.bridgeDestroyed = false;
  return { ok: true, msg: `${p.name} nehir köprüsü yeniden inşa edildi.` };
}

export function toggleArmiesAiControl(
  state: GameState,
  countryId: string,
  armyIds: string[],
  enabled?: boolean,
  mode?: 'balanced' | 'aggressive' | 'defensive'
): { ok: boolean; msg: string; count: number; active: boolean } {
  const targets = armyIds
    .map((id) => state.armies[id])
    .filter((a): a is ArmyUnit => Boolean(a && a.ownerId === countryId));
  if (targets.length === 0) {
    return { ok: false, msg: 'Kontrol edilecek seçili birlik bulunamadı.', count: 0, active: false };
  }
  const nextActive = enabled !== undefined ? enabled : !targets.every((a) => Boolean(a.aiControlled));
  for (const a of targets) {
    a.aiControlled = nextActive;
    if (mode) a.aiAutoMode = mode;
    else if (!a.aiAutoMode) a.aiAutoMode = 'balanced';
  }
  const modeLabel =
    (mode || targets[0].aiAutoMode) === 'aggressive'
      ? 'Taarruz'
      : (mode || targets[0].aiAutoMode) === 'defensive'
      ? 'Savunma'
      : 'Dengeli';
  return {
    ok: true,
    count: targets.length,
    active: nextActive,
    msg: nextActive
      ? `${targets.length} birlik Yapay Zeka Komutasına verildi (${modeLabel}).`
      : `${targets.length} birlik manuel komutaya geri alındı.`,
  };
}

export function runPlayerAutoArmies(state: GameState): void {
  const autoArmies = Object.values(state.armies).filter((a) => a.aiControlled);
  if (autoArmies.length === 0) return;

  const byOwner = new Map<string, ArmyUnit[]>();
  for (const a of autoArmies) {
    const c = state.countries[a.ownerId];
    if (!c || c.isExileMode) continue;
    let arr = byOwner.get(a.ownerId);
    if (!arr) {
      arr = [];
      byOwner.set(a.ownerId, arr);
    }
    arr.push(a);
  }
  if (byOwner.size === 0) return;

  for (const [countryId, controlledArmies] of byOwner.entries()) {
    const c = state.countries[countryId];
    if (!c) continue;
    const myWars = Object.values(state.wars).filter(
      (w) => w.attackers.includes(countryId) || w.defenders.includes(countryId)
    );
    const hasOil = (c.economy.resources.oil || 0) > 0;
    const homeProvs = Object.values(state.provinces).filter(
      (p) => p.owner === countryId && !p.occupiedBy
    );
    const occupiedHome = Object.values(state.provinces).filter(
      (p) => p.owner === countryId && p.occupiedBy && p.occupiedBy !== countryId
    );
    const homeCapital = homeProvs.find((p) => p.isCapital) || homeProvs[0];

    const idleArmies = controlledArmies.filter((a) => !a.targetProvinceId && !a.inBattleId);
    if (idleArmies.length === 0) continue;

    // 1. Low-morale units automatically fall back to friendly rear
    for (const a of idleArmies) {
      if (a.morale < 26 && homeCapital && a.provinceId !== homeCapital.id) {
        orderArmyMove(state, countryId, a.id, homeCapital.id, 'defend');
      }
    }

    // 2. If at peace, reclaim any occupied homeland or remain on defensive guard
    if (myWars.length === 0) {
      if (occupiedHome.length > 0) {
        for (const a of idleArmies) {
          if (a.morale < 30 || isNavalUnit(a.unitType)) continue;
          if (UNIT_COSTS[a.unitType]?.usesFuel && (a.outOfFuel || !hasOil)) continue;
          const targetP = occupiedHome[0];
          orderArmyMove(state, countryId, a.id, targetP.id, 'attack');
        }
      }
      continue;
    }

    // 3. Wartime autonomous coordination across active fronts
    const allSectors: Array<ReturnType<typeof computeWarFrontlines>['sectors'][number]> = [];
    const enemyIds = new Set<string>();
    for (const w of myWars) {
      const summary = computeWarFrontlines(state, w.id, countryId);
      allSectors.push(...summary.sectors);
      const enemies = w.attackers.includes(countryId) ? w.defenders : w.attackers;
      enemies.forEach((eid) => enemyIds.add(eid));
    }

    const sectorByFriendly = new Map<number, (typeof allSectors)[number]>();
    for (const s of allSectors) {
      if (!sectorByFriendly.has(s.friendlyProvId)) {
        sectorByFriendly.set(s.friendlyProvId, s);
      }
    }
    const weakSectors = allSectors.filter((s) => s.isWeak);
    const enemyCoastTargets = Object.values(state.provinces).filter(
      (p) => enemyIds.has(getProvinceController(p)) && isCoastalWatersProvince(p)
    );

    let stepIdx = 0;
    for (const a of idleArmies) {
      if (a.morale < 32) continue;
      const spec = UNIT_COSTS[a.unitType];
      if (spec?.usesFuel && (a.outOfFuel || !hasOil)) continue;
      const curP = state.provinces[a.provinceId];
      if (!curP) continue;
      const mode = a.aiAutoMode || 'balanced';

      // Naval fleets patrol or intercept coastal targets
      if (isNavalUnit(a.unitType)) {
        if (enemyCoastTargets.length > 0 && mode !== 'defensive') {
          const target = enemyCoastTargets[stepIdx % enemyCoastTargets.length];
          if (orderArmyMove(state, countryId, a.id, target.id, 'attack').ok) {
            stepIdx++;
          }
        }
        continue;
      }

      // First rescue occupied homeland provinces when nearby
      if (occupiedHome.length > 0 && mode !== 'aggressive') {
        const sortedHome = [...occupiedHome].sort(
          (x, y) => Math.hypot(x.cx - curP.cx, x.cy - curP.cy) - Math.hypot(y.cx - curP.cx, y.cy - curP.cy)
        );
        if (orderArmyMove(state, countryId, a.id, sortedHome[0].id, 'attack').ok) {
          stepIdx++;
          continue;
        }
      }

      // Defend weak frontline sectors first in defensive or balanced mode
      if (weakSectors.length > 0 && (mode === 'defensive' || (mode === 'balanced' && stepIdx % 2 === 1))) {
        const weak = weakSectors[stepIdx % weakSectors.length];
        if (curP.id !== weak.friendlyProvId && orderArmyMove(state, countryId, a.id, weak.friendlyProvId, 'defend').ok) {
          stepIdx++;
          continue;
        }
      }

      // If currently positioned on the frontline
      const sectorHere = sectorByFriendly.get(curP.id);
      if (sectorHere) {
        const atkRatio = mode === 'aggressive' ? 0.85 : mode === 'defensive' ? 1.55 : 1.1;
        if (sectorHere.enemyTroops === 0 || a.manpower >= sectorHere.enemyTroops * atkRatio) {
          if (orderArmyMove(state, countryId, a.id, sectorHere.enemyProvId, 'attack').ok) {
            stepIdx++;
            continue;
          }
        }
        a.stance = 'defend';
        continue;
      }

      // Attack directly adjacent enemy province if any
      const adjEnemies = curP.neighbors
        .map((nid) => state.provinces[nid])
        .filter((np): np is Province => Boolean(np && enemyIds.has(getProvinceController(np))));
      if (adjEnemies.length > 0 && mode !== 'defensive') {
        const targetAdj = adjEnemies[stepIdx % adjEnemies.length];
        if (orderArmyMove(state, countryId, a.id, targetAdj.id, 'attack').ok) {
          stepIdx++;
          continue;
        }
      }

      // Otherwise march toward nearest frontline sector
      if (allSectors.length > 0) {
        const sortedSectors = [...allSectors].sort((s1, s2) => {
          const p1 = state.provinces[s1.enemyProvId];
          const p2 = state.provinces[s2.enemyProvId];
          if (!p1 || !p2) return 0;
          return Math.hypot(p1.cx - curP.cx, p1.cy - curP.cy) - Math.hypot(p2.cx - curP.cx, p2.cy - curP.cy);
        });
        const picked = sortedSectors[0];
        const destId = mode === 'defensive' ? picked.friendlyProvId : picked.enemyProvId;
        const stance = mode === 'defensive' ? 'defend' : 'attack';
        if (orderArmyMove(state, countryId, a.id, destId, stance).ok) {
          stepIdx++;
        }
      }
    }
  }
}

