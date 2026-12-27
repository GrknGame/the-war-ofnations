import {
  Country,
  Character,
  GameState,
  GovernmentType,
  PortraitDNA,
  Province,
  StatelessOrgState,
  UnitType,
} from '../types/game';
import { getScenarioRealLeaderName } from '../data/politicalParties';
import { HISTORICAL_CHARACTERS, RELIGIONS } from '../data/factionsAndLore';
import { generateRandomDNA } from '../visuals/portrait';
import { recomputeGlobalRanks } from './state';
import { computeMonthlyBudget } from './economy';
import { initializeArmedGroups } from './armedGroups';

export const STATELESS_ORG_ID = 'ORG_PLR';

export const STATELESS_ORG_ALLOWED_UNITS: UnitType[] = ['militia', 'infantry', 'mg_infantry'];

// Center ownership & rent base pricing (scaled by province size; owning is ~8.5x-10.9x rent)
export const ORG_CENTER_RENT_COST = 950;
export const ORG_CENTER_OWN_COST = 9800;
export const ORG_CENTER_BUYOUT_COST = 8500;
export const ORG_CENTER_MONTHLY_RENT = 390;
export const ORG_CENTER_COST = ORG_CENTER_RENT_COST; // legacy alias

export interface OrgCenterPricing {
  rentCost: number;
  ownCost: number;
  buyoutCost: number;
  monthlyRent: number;
  tierLabelTR: string;
  tierLabelEN: string;
}

export function getCenterPricingForProvince(prov?: Province | null): OrgCenterPricing {
  if (!prov) {
    return {
      rentCost: ORG_CENTER_RENT_COST,
      ownCost: ORG_CENTER_OWN_COST,
      buyoutCost: ORG_CENTER_BUYOUT_COST,
      monthlyRent: ORG_CENTER_MONTHLY_RENT,
      tierLabelTR: 'Orta İl',
      tierLabelEN: 'Medium',
    };
  }
  const pop = prov.population || 0;
  if (prov.isCapital || pop >= 6_000_000) {
    return {
      rentCost: 2200,
      ownCost: 24000,
      buyoutCost: 21000,
      monthlyRent: 980,
      tierLabelTR: 'Metropol / Başkent',
      tierLabelEN: 'Metro / Capital',
    };
  }
  if (pop >= 2_000_000) {
    return {
      rentCost: 1500,
      ownCost: 15500,
      buyoutCost: 13500,
      monthlyRent: 650,
      tierLabelTR: 'Büyük İl',
      tierLabelEN: 'Large',
    };
  }
  if (pop >= 500_000) {
    return {
      rentCost: 950,
      ownCost: 9800,
      buyoutCost: 8500,
      monthlyRent: 390,
      tierLabelTR: 'Orta İl',
      tierLabelEN: 'Medium',
    };
  }
  return {
    rentCost: 650,
    ownCost: 6500,
    buyoutCost: 5600,
    monthlyRent: 240,
    tierLabelTR: 'Küçük İl',
    tierLabelEN: 'Small',
  };
}

export function getCenterSetupDays(prov?: Province | null, ownership: 'rent' | 'own' = 'rent'): number {
  const pop = prov?.population || 0;
  if (ownership === 'own') {
    if (prov?.isCapital || pop >= 6_000_000) return 36;
    if (pop >= 2_000_000) return 28;
    if (pop >= 500_000) return 22;
    return 18;
  }
  if (prov?.isCapital || pop >= 6_000_000) return 14;
  if (pop >= 2_000_000) return 11;
  if (pop >= 500_000) return 9;
  return 7;
}

export function isDesignatedTerrorByCountry(state: GameState, countryId: string): boolean {
  const org = state.statelessOrg;
  if (!org || !org.active || !countryId) return false;
  if (org.designatedTerrorBy?.[countryId] !== undefined) return true;
  const hostC = state.countries[countryId];
  if (hostC?.relations?.[org.orgId]?.atWar) return true;
  if ((hostC?.relations?.[org.orgId]?.score ?? 0) <= -75) return true;
  return false;
}

export function ensureWorldTerrorIncidents(state: GameState): void {
  const org = state.statelessOrg;
  if (!org || !org.active) return;
  if (!org.worldTerrorIncidents) org.worldTerrorIncidents = [];
  if (!org.designatedTerrorBy) org.designatedTerrorBy = {};
  if (org.worldTerrorIncidents.length >= 3) return;

  const pool = Object.values(state.countries).filter((c) => !c.isStatelessOrg && c.id !== org.orgId);
  if (pool.length === 0) return;

  const templates = [
    {
      severity: 'high' as const,
      titleTR: 'Hükümet Binası Yakınında Bombalı Saldırı',
      titleEN: 'Bomb Attack Near Government Building',
    },
    {
      severity: 'medium' as const,
      titleTR: 'Enerji Hattı & Trafo Sabotajı',
      titleEN: 'Power Grid & Substation Sabotage',
    },
    {
      severity: 'medium' as const,
      titleTR: 'Ulaşım Garında Silahlı Eylem',
      titleEN: 'Armed Incident at Transit Terminal',
    },
    {
      severity: 'low' as const,
      titleTR: 'Sınır Karakoluna Taciz Ateşi',
      titleEN: 'Harassment Attack on Border Post',
    },
  ];

  const existingIds = new Set(org.worldTerrorIncidents.map((i) => i.id));
  const usedCountries = new Set(org.worldTerrorIncidents.map((i) => i.countryId));
  let tries = 0;
  while (org.worldTerrorIncidents.length < 4 && tries < 25) {
    tries++;
    const c = pool[Math.floor(((state.day + 17) * 31 + tries * 13) % pool.length)];
    if (!c || usedCountries.has(c.id)) continue;
    const cap = Object.values(state.provinces).find((p) => p.owner === c.id && p.isCapital)
      || Object.values(state.provinces).find((p) => p.owner === c.id);
    const tpl = templates[(tries + state.day) % templates.length];
    const id = `ti_${state.day}_${c.id}_${tries}`;
    if (existingIds.has(id)) continue;
    usedCountries.add(c.id);
    org.worldTerrorIncidents.unshift({
      id,
      countryId: c.id,
      city: cap?.name || c.nameTR,
      day: Math.max(0, state.day - (tries % 5)),
      severity: tpl.severity,
      titleTR: tpl.titleTR,
      titleEN: tpl.titleEN,
      claimedByOrg: false,
    });
  }
}

export function orgClaimTerrorIncident(
  state: GameState,
  incidentId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  ensureWorldTerrorIncidents(state);
  const inc = (org.worldTerrorIncidents || []).find((i) => i.id === incidentId);
  if (!inc) return { ok: false, msgTR: 'Olay bulunamadı.', msgEN: 'Incident not found.' };
  if (inc.claimedByOrg) return { ok: false, msgTR: 'Bu eylem zaten üstlenildi.', msgEN: 'Already claimed.' };

  inc.claimedByOrg = true;
  if (!org.designatedTerrorBy) org.designatedTerrorBy = {};
  const tc = state.countries[inc.countryId];
  const tNameTR = tc?.nameTR || inc.countryId;
  const tNameEN = tc?.nameEN || inc.countryId;

  const pwrGain = inc.severity === 'high' ? 8 : inc.severity === 'medium' ? 5 : 3;
  const heatGain = inc.severity === 'high' ? 22 : inc.severity === 'medium' ? 14 : 8;
  const donorCash = inc.severity === 'high' ? 4200 : inc.severity === 'medium' ? 2600 : 1400;
  const recGain = inc.severity === 'high' ? 6 : 3;

  org.orgPower = Math.min(100, (org.orgPower ?? 15) + pwrGain);
  org.recognition = Math.min(100, (org.recognition ?? 12) + recGain);
  org.heat = Math.min(100, (org.heat ?? 10) + heatGain);
  org.funding += donorCash;
  org.morale = Math.min(100, org.morale + 3);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  // Realistic consequence: target state strongly designates the org as a terrorist organization!
  const designateChance = inc.severity === 'high' ? 0.95 : inc.severity === 'medium' ? 0.72 : 0.45;
  const designated = Math.random() < designateChance;
  if (designated) {
    org.designatedTerrorBy[inc.countryId] = state.day;
    ensureLeaderHasSafeHq(state, inc.countryId);
  }
  if (tc?.relations) {
    tc.relations[org.orgId] = {
      ...(tc.relations[org.orgId] || {
        score: -50,
        atWar: false,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        embargo: true,
        casusBelliUntilDay: state.day + 365,
        truceUntilDay: 0,
        lastEnvoyDay: 0,
      }),
      score: Math.max(-100, (tc.relations[org.orgId]?.score ?? -20) - (inc.severity === 'high' ? 45 : 28)),
      embargo: true,
      casusBelliUntilDay: state.day + 365,
    };
  }

  const msgTR = designated
    ? `${inc.city} (${tNameTR}) eylemi üstlenildi: Güç +${pwrGain}, Bağış +$${donorCash.toLocaleString('tr-TR')}, Dikkat +${heatGain}. ${tNameTR} örgütünüzü TERÖR ÖRGÜTÜ ilan etti!`
    : `${inc.city} (${tNameTR}) eylemi üstlenildi: Güç +${pwrGain}, Bağış +$${donorCash.toLocaleString('tr-TR')}, Dikkat +${heatGain}.`;
  const msgEN = designated
    ? `Claimed ${inc.city} (${tNameEN}) attack: Power +${pwrGain}, Funds +$${donorCash.toLocaleString()}, Heat +${heatGain}. ${tNameEN} designated you a TERRORIST ORGANIZATION!`
    : `Claimed ${inc.city} (${tNameEN}) attack: Power +${pwrGain}, Funds +$${donorCash.toLocaleString()}, Heat +${heatGain}.`;

  logOrg(org, state.day, msgTR, msgEN);
  state.news.unshift({
    id: `news_claim_${state.day}_${inc.countryId}`,
    day: state.day,
    dateStr: formatDayStr(state),
    countryId: inc.countryId,
    category: 'crisis',
    title: `${org.name}, ${inc.city} Eylemini Üstlendi`,
    body: msgTR,
    isHeadline: true,
  });
  return { ok: true, msgTR, msgEN };
}

// Realistic uprising gate thresholds
export const ORG_UPRISING_MIN_RECOGNITION = 40;
export const ORG_UPRISING_MIN_POWER = 35;

export type OrgEquipmentKey = 'rifles' | 'machineGuns' | 'ammoCrates' | 'vests' | 'medkits';

export interface OrgEquipmentSpec {
  key: OrgEquipmentKey;
  nameTR: string;
  nameEN: string;
  bundleQty: number;
  cost: number;
  descTR: string;
  descEN: string;
}

export const ORG_EQUIPMENT_CATALOG: OrgEquipmentSpec[] = [
  {
    key: 'rifles',
    nameTR: 'Piyade Tüfeği',
    nameEN: 'Service Rifles',
    bundleQty: 50,
    cost: 900,
    descTR: 'Milis ve piyade timleri için temel ateş gücü.',
    descEN: 'Core firepower for militia and infantry squads.',
  },
  {
    key: 'machineGuns',
    nameTR: 'Ağır Makineli Tüfek',
    nameEN: 'Machine Guns',
    bundleQty: 10,
    cost: 1250,
    descTR: 'Makineli timi kurmak ve savunma hattını tutmak için.',
    descEN: 'Required for MG teams and holding defensive lines.',
  },
  {
    key: 'ammoCrates',
    nameTR: 'Mühimmat Sandığı',
    nameEN: 'Ammo Crates',
    bundleQty: 25,
    cost: 650,
    descTR: 'Her yeni birlik konuşlandırmasında tüketilir.',
    descEN: 'Consumed whenever a new infantry unit is raised.',
  },
  {
    key: 'vests',
    nameTR: 'Hücum Yeleği & Teçhizat',
    nameEN: 'Tactical Vests & Gear',
    bundleQty: 50,
    cost: 800,
    descTR: 'Piyade koruması, saha dayanıklılığı ve moral.',
    descEN: 'Infantry protection, endurance, and morale.',
  },
  {
    key: 'medkits',
    nameTR: 'Sıhhiye Çantası',
    nameEN: 'Field Medkits',
    bundleQty: 20,
    cost: 500,
    descTR: 'Çatışma sonrası yaralı müdahalesi ve birlik sağlığı.',
    descEN: 'Combat trauma care and squad recovery.',
  },
];

export const ORG_UNIT_GEAR_REQ: Record<
  'militia' | 'infantry' | 'mg_infantry',
  Record<OrgEquipmentKey, number>
> = {
  militia: { rifles: 25, machineGuns: 0, ammoCrates: 5, vests: 10, medkits: 2 },
  infantry: { rifles: 40, machineGuns: 0, ammoCrates: 10, vests: 30, medkits: 5 },
  mg_infantry: { rifles: 25, machineGuns: 6, ammoCrates: 15, vests: 25, medkits: 5 },
};

export const ORG_LIGHT_UNIT_SPECS: Record<
  'militia' | 'infantry' | 'mg_infantry',
  { nameTR: string; nameEN: string; cost: number; militants: number; mp: number; moraleBonus: number }
> = {
  militia: { nameTR: 'Milis Birliği', nameEN: 'Militia Squad', cost: 750, militants: 2000, mp: 2800, moraleBonus: 0 },
  infantry: { nameTR: 'Hücre Piyadesi', nameEN: 'Cell Infantry', cost: 1200, militants: 2800, mp: 3500, moraleBonus: 4 },
  mg_infantry: { nameTR: 'Makineli Timi', nameEN: 'MG Team', cost: 1650, militants: 3200, mp: 3200, moraleBonus: 6 },
};

export type OrgEdictGroup = 'men' | 'women' | 'youth';

export interface OrgEdictDef {
  id: string;
  group: OrgEdictGroup;
  kind?: 'rule' | 'ban';
  titleTR: string;
  titleEN: string;
  descTR?: string;
  descEN?: string;
  effectTR: string;
  effectEN: string;
  combatRatioDelta: number; // e.g. +0.08 means +8% of followers can fight
  followerGrowthMultDelta: number; // e.g. +0.15 means +15% growth
  duesMultDelta: number; // e.g. +0.20 means +20% dues income
  moraleDelta: number; // one-time + target shift
  covertDelta: number; // one-time + passive drift
  recognitionDelta: number; // one-time shift
  monthlyAidCost: number; // recurring monthly cost in USD
}

export const ORG_EDICTS_CATALOG: OrgEdictDef[] = [
  // ERKEKLER
  {
    id: 'men_mandatory_training',
    group: 'men',
    kind: 'rule',
    titleTR: 'Zorunlu Savunma & Disiplin Eğitimi',
    titleEN: 'Mandatory Defense & Drill',
    descTR: 'Her erkek üye haftada iki gün fiziki eğitim, yakın savunma ve disiplin talimine katılır.',
    descEN: 'Male members complete twice-weekly fitness, self-defense, and discipline drills.',
    effectTR: 'Savaşabilir Üye +%10 · Moral +4 · Aidat -%5',
    effectEN: 'Eligible Fighters +10% · Morale +4 · Dues -5%',
    combatRatioDelta: 0.10,
    followerGrowthMultDelta: 0.0,
    duesMultDelta: -0.05,
    moraleDelta: 4,
    covertDelta: 1,
    recognitionDelta: 0,
    monthlyAidCost: 0,
  },
  {
    id: 'men_work_contribution',
    group: 'men',
    kind: 'rule',
    titleTR: 'Düzenli Çalışma & Aidat Yükümlülüğü',
    titleEN: 'Regular Work & Dues Mandate',
    descTR: 'Gelir sahibi erkek üyeler kazançlarının sabit payını örgüt ortak kasasına aktarır.',
    descEN: 'Working male members remit a fixed share of earnings to the common fund.',
    effectTR: 'Aidat Geliri +%24 · Moral -3',
    effectEN: 'Dues Income +24% · Morale -3',
    combatRatioDelta: 0,
    followerGrowthMultDelta: -0.04,
    duesMultDelta: 0.24,
    moraleDelta: -3,
    covertDelta: 0,
    recognitionDelta: 0,
    monthlyAidCost: 0,
  },
  {
    id: 'men_dress_discipline',
    group: 'men',
    kind: 'rule',
    titleTR: 'Görünüm & Kıyafet Disiplini',
    titleEN: 'Dress & Conduct Code',
    descTR: 'Sade, dikkat çekmeyen ve birlik duygusunu pekiştiren kıyafet düzeni uygulanır.',
    descEN: 'Enforces modest, low-profile attire and unified public conduct.',
    effectTR: 'Tanınırlık +4 · Gizlilik +5 · Moral -2',
    effectEN: 'Recognition +4 · Secrecy +5 · Morale -2',
    combatRatioDelta: 0,
    followerGrowthMultDelta: 0.04,
    duesMultDelta: 0,
    moraleDelta: -2,
    covertDelta: 5,
    recognitionDelta: 4,
    monthlyAidCost: 0,
  },
  {
    id: 'men_night_curfew',
    group: 'men',
    kind: 'ban',
    titleTR: 'Gece Hareket & Hücre Gizliliği Yasağı',
    titleEN: 'Night Curfew & Cell Silence',
    descTR: 'İzinsiz gece çıkışı, kalabalık toplantı ve açık haberleşme kesinlikle yasaktır.',
    descEN: 'Unauthorized night movement, public gatherings, and open comms are banned.',
    effectTR: 'Gizlilik +8 · Üye Büyümesi -%8',
    effectEN: 'Secrecy +8 · Member Growth -8%',
    combatRatioDelta: 0,
    followerGrowthMultDelta: -0.08,
    duesMultDelta: 0,
    moraleDelta: -1,
    covertDelta: 8,
    recognitionDelta: 0,
    monthlyAidCost: 0,
  },
  {
    id: 'men_guild_craft',
    group: 'men',
    kind: 'rule',
    titleTR: 'Esnaf & Meslek Dayanışma Ağı',
    titleEN: 'Trade Guild & Craft Mandate',
    descTR: 'Üyeler birbirinin işletmesini destekler; gelir ve topluluk bağlılığı yükselir.',
    descEN: 'Members trade within a mutual guild network, boosting dues and legitimacy.',
    effectTR: 'Aidat +%16 · Tanınırlık +4 · Savaşabilir -%3',
    effectEN: 'Dues +16% · Recognition +4 · Eligible -3%',
    combatRatioDelta: -0.03,
    followerGrowthMultDelta: 0.06,
    duesMultDelta: 0.16,
    moraleDelta: 2,
    covertDelta: 0,
    recognitionDelta: 4,
    monthlyAidCost: 0,
  },
  {
    id: 'men_strict_oath',
    group: 'men',
    kind: 'ban',
    titleTR: 'Sarsılmaz Sadakat & Ayrılış Yasağı',
    titleEN: 'Iron Oath & Defection Ban',
    descTR: 'Yemin etmiş üyelerin izinsiz ayrılması veya başka yapıya geçmesi yasaktır.',
    descEN: 'Sworn members are strictly barred from leaving or joining rival groups.',
    effectTR: 'Gizlilik +7 · Moral -4 · Büyüme -%6',
    effectEN: 'Secrecy +7 · Morale -4 · Growth -6%',
    combatRatioDelta: 0.04,
    followerGrowthMultDelta: -0.06,
    duesMultDelta: 0.06,
    moraleDelta: -4,
    covertDelta: 7,
    recognitionDelta: -3,
    monthlyAidCost: 0,
  },
  {
    id: 'men_vice_ban',
    group: 'men',
    kind: 'ban',
    titleTR: 'Kumar, Alkol & Gösteriş Yasağı',
    titleEN: 'Vice & Luxury Ban',
    descTR: 'Kumar, alkol, gece eğlencesi ve israf harcamaları örgüt içi yaptırımla yasaklanır.',
    descEN: 'Gambling, alcohol, and luxury spending are banned under strict penalties.',
    effectTR: 'Tanınırlık +6 · Aidat +%10 · Moral -2',
    effectEN: 'Recognition +6 · Dues +10% · Morale -2',
    combatRatioDelta: 0,
    followerGrowthMultDelta: 0.05,
    duesMultDelta: 0.10,
    moraleDelta: -2,
    covertDelta: 2,
    recognitionDelta: 6,
    monthlyAidCost: 0,
  },
  {
    id: 'men_state_service_ban',
    group: 'men',
    kind: 'ban',
    titleTR: 'Devlet Memuriyeti & Resmî Görev Yasağı',
    titleEN: 'Ban on State Employment',
    descTR: 'Üyelerin devlet bürokrasisi veya güvenlik kurumlarında görev alması yasaklanır; sızma riski düşer.',
    descEN: 'Bars members from serving in state agencies to cut infiltration risk.',
    effectTR: 'Gizlilik +10 · Aidat -%10 · Tanınırlık -4',
    effectEN: 'Secrecy +10 · Dues -10% · Recognition -4',
    combatRatioDelta: 0.03,
    followerGrowthMultDelta: -0.07,
    duesMultDelta: -0.10,
    moraleDelta: -2,
    covertDelta: 10,
    recognitionDelta: -4,
    monthlyAidCost: 0,
  },
  {
    id: 'men_unapproved_marriage_ban',
    group: 'men',
    kind: 'ban',
    titleTR: 'İzinsiz Dış Evlilik & Akrabalık Yasağı',
    titleEN: 'Ban on Unapproved Marriages',
    descTR: 'Liderlik onayı olmadan örgüt dışı evlilik yapılması yasaktır; iç güvenlik artar ama moral düşer.',
    descEN: 'Requires leadership approval before marrying outside the organization.',
    effectTR: 'Gizlilik +6 · Moral -5 · Büyüme -%9',
    effectEN: 'Secrecy +6 · Morale -5 · Growth -9%',
    combatRatioDelta: 0,
    followerGrowthMultDelta: -0.09,
    duesMultDelta: 0.04,
    moraleDelta: -5,
    covertDelta: 6,
    recognitionDelta: -3,
    monthlyAidCost: 0,
  },
  {
    id: 'men_private_comms_ban',
    group: 'men',
    kind: 'ban',
    titleTR: 'Kişisel Telefon & Konum Paylaşımı Yasağı',
    titleEN: 'Personal Phone & GPS Ban',
    descTR: 'Hücre evlerinde kişisel akıllı telefon, sosyal medya ve konum verisi taşımak yasaktır.',
    descEN: 'Bans personal smartphones, social media, and GPS trackers inside safe houses.',
    effectTR: 'Gizlilik +11 · Büyüme -%5 · Moral -3',
    effectEN: 'Secrecy +11 · Growth -5% · Morale -3',
    combatRatioDelta: 0.02,
    followerGrowthMultDelta: -0.05,
    duesMultDelta: 0,
    moraleDelta: -3,
    covertDelta: 11,
    recognitionDelta: -1,
    monthlyAidCost: 0,
  },

  // KADINLAR
  {
    id: 'women_logistics_role',
    group: 'women',
    kind: 'rule',
    titleTR: 'Lojistik, Sağlık & İaşe Görevlendirmesi',
    titleEN: 'Logistics, Medical & Supply Role',
    descTR: 'Kadın üyeler sahra sağlık, erzak yönetimi ve aile destek birimlerini yürütür.',
    descEN: 'Organizes medical care, supply depots, and family logistics teams.',
    effectTR: 'Moral +5 · Tanınırlık +4 · Savaşabilir +%4',
    effectEN: 'Morale +5 · Recognition +4 · Eligible +4%',
    combatRatioDelta: 0.04,
    followerGrowthMultDelta: 0.08,
    duesMultDelta: 0,
    moraleDelta: 5,
    covertDelta: 2,
    recognitionDelta: 4,
    monthlyAidCost: 0,
  },
  {
    id: 'women_active_combat',
    group: 'women',
    kind: 'rule',
    titleTR: 'Kadın Savunma Birliklerine İzin',
    titleEN: 'Authorize Female Combat Units',
    descTR: 'Gönüllü kadın üyelerin silahlı savunma ve operasyon timlerinde yer almasına izin verir.',
    descEN: 'Allows volunteer female members to join armed defense and field squads.',
    effectTR: 'Savaşabilir Üye +%14 · Tanınırlık -2 · Gizlilik -3',
    effectEN: 'Eligible Fighters +14% · Recognition -2 · Secrecy -3',
    combatRatioDelta: 0.14,
    followerGrowthMultDelta: 0.04,
    duesMultDelta: 0,
    moraleDelta: 2,
    covertDelta: -3,
    recognitionDelta: -2,
    monthlyAidCost: 0,
  },
  {
    id: 'women_strict_seclusion',
    group: 'women',
    kind: 'ban',
    titleTR: 'Katı Mahremiyet & Dış Temas Kısıtı',
    titleEN: 'Strict Seclusion & Contact Limit',
    descTR: 'Yabancılarla sosyal temas ve örgüt dışı toplantılar sıkı şekilde sınırlandırılır.',
    descEN: 'Severely restricts external social contact and outside gatherings.',
    effectTR: 'Gizlilik +8 · Savaşabilir -%6 · Büyüme -%12',
    effectEN: 'Secrecy +8 · Eligible -6% · Growth -12%',
    combatRatioDelta: -0.06,
    followerGrowthMultDelta: -0.12,
    duesMultDelta: 0,
    moraleDelta: -2,
    covertDelta: 8,
    recognitionDelta: -2,
    monthlyAidCost: 0,
  },
  {
    id: 'women_family_support',
    group: 'women',
    kind: 'rule',
    titleTR: 'Aile & Dayanışma Yardım Ağı',
    titleEN: 'Family & Solidarity Support Net',
    descTR: 'Muhtaç ailelere aylık erzak, bakım ve kira desteği sağlayan düzenli yardım ağı kurulur.',
    descEN: 'Runs monthly food, housing, and care stipends for member households.',
    effectTR: 'Üye Büyümesi +%18 · Tanınırlık +6 · Gider $220/ay',
    effectEN: 'Growth +18% · Recognition +6 · Cost $220/mo',
    combatRatioDelta: 0,
    followerGrowthMultDelta: 0.18,
    duesMultDelta: 0,
    moraleDelta: 4,
    covertDelta: 0,
    recognitionDelta: 6,
    monthlyAidCost: 220,
  },
  {
    id: 'women_education_council',
    group: 'women',
    kind: 'rule',
    titleTR: 'Kadın İlim & Toplum Meclisi',
    titleEN: 'Women Scholars & Civic Council',
    descTR: 'Hukuk, sağlık ve eğitim alanında söz sahibi kadın temsilciler meclisi oluşturulur.',
    descEN: 'Establishes a council of female educators, medics, and community leaders.',
    effectTR: 'Tanınırlık +7 · Büyüme +%12 · Gizlilik -2',
    effectEN: 'Recognition +7 · Growth +12% · Secrecy -2',
    combatRatioDelta: 0,
    followerGrowthMultDelta: 0.12,
    duesMultDelta: 0.05,
    moraleDelta: 5,
    covertDelta: -2,
    recognitionDelta: 7,
    monthlyAidCost: 140,
  },
  {
    id: 'women_artisan_coops',
    group: 'women',
    kind: 'rule',
    titleTR: 'Üretim, Dokuma & Ev Ekonomisi Kooperatifi',
    titleEN: 'Women Artisan & Craft Co-op',
    descTR: 'Atölye ve el emeği üretimiyle örgüte düzenli ve meşru gelir kazandırılır.',
    descEN: 'Generates steady licit income through workshops and craft cooperatives.',
    effectTR: 'Aidat +%18 · Moral +3 · Savaşabilir -%2',
    effectEN: 'Dues +18% · Morale +3 · Eligible -2%',
    combatRatioDelta: -0.02,
    followerGrowthMultDelta: 0.06,
    duesMultDelta: 0.18,
    moraleDelta: 3,
    covertDelta: 0,
    recognitionDelta: 3,
    monthlyAidCost: 0,
  },
  {
    id: 'women_intel_couriers',
    group: 'women',
    kind: 'rule',
    titleTR: 'Gizli Haberleşme & Gözetleme Hücreleri',
    titleEN: 'Covert Courier & Watch Cells',
    descTR: 'Düşük profilli kurye ve mahalle gözlem ağlarıyla istihbarat akışı sağlanır.',
    descEN: 'Operates low-profile courier and neighborhood observation networks.',
    effectTR: 'Gizlilik +9 · Moral -1 · Tanınırlık -2',
    effectEN: 'Secrecy +9 · Morale -1 · Recognition -2',
    combatRatioDelta: 0.02,
    followerGrowthMultDelta: -0.04,
    duesMultDelta: 0,
    moraleDelta: -1,
    covertDelta: 9,
    recognitionDelta: -2,
    monthlyAidCost: 0,
  },
  {
    id: 'women_public_work_ban',
    group: 'women',
    kind: 'ban',
    titleTR: 'Dış İşlerde & Karma Ortamlarda Çalışma Yasağı',
    titleEN: 'Ban on External Mixed Workplaces',
    descTR: 'Kadın üyelerin örgüt dışı işletmelerde çalışması yasaklanır; aidat düşer ama gizlilik artar.',
    descEN: 'Prohibits women from working in outside workplaces, raising secrecy but hurting dues.',
    effectTR: 'Gizlilik +7 · Aidat -%12 · Tanınırlık -5',
    effectEN: 'Secrecy +7 · Dues -12% · Recognition -5',
    combatRatioDelta: -0.04,
    followerGrowthMultDelta: -0.10,
    duesMultDelta: -0.12,
    moraleDelta: -4,
    covertDelta: 7,
    recognitionDelta: -5,
    monthlyAidCost: 0,
  },
  {
    id: 'women_solo_travel_ban',
    group: 'women',
    kind: 'ban',
    titleTR: 'Tek Başına Şehir Dışı Seyahat Yasağı',
    titleEN: 'Ban on Unescorted Travel',
    descTR: 'Onaylı refakatçi olmadan il dışı hareket etmek yasaktır.',
    descEN: 'Bars inter-city travel without an approved organization escort.',
    effectTR: 'Gizlilik +6 · Moral -4 · Büyüme -%6',
    effectEN: 'Secrecy +6 · Morale -4 · Growth -6%',
    combatRatioDelta: -0.02,
    followerGrowthMultDelta: -0.06,
    duesMultDelta: 0,
    moraleDelta: -4,
    covertDelta: 6,
    recognitionDelta: -3,
    monthlyAidCost: 0,
  },
  {
    id: 'women_social_media_ban',
    group: 'women',
    kind: 'ban',
    titleTR: 'Kamuya Açık Fotoğraf & Sosyal Medya Yasağı',
    titleEN: 'Social Media & Photo Ban',
    descTR: 'Üyelerin yüz, ev veya toplanma görüntülerini dijital ağlarda paylaşması kesinlikle yasaktır.',
    descEN: 'Strictly bans sharing faces, homes, or meetings on social media.',
    effectTR: 'Gizlilik +8 · Tanınırlık -2 · Moral -2',
    effectEN: 'Secrecy +8 · Recognition -2 · Morale -2',
    combatRatioDelta: 0,
    followerGrowthMultDelta: -0.04,
    duesMultDelta: 0,
    moraleDelta: -2,
    covertDelta: 8,
    recognitionDelta: -2,
    monthlyAidCost: 0,
  },

  // ÇOCUKLAR & GENÇLER
  {
    id: 'youth_education',
    group: 'youth',
    kind: 'rule',
    titleTR: 'Eğitim, Okuma & Maneviyat/Bilim Okulları',
    titleEN: 'Education & Study Circles',
    descTR: 'Gençlere ücretsiz derslik, yabancı dil ve temel ilimler eğitimi sağlanır.',
    descEN: 'Provides free tutoring, language classes, and core study circles.',
    effectTR: 'Tanınırlık +8 · Büyüme +%16 · Gider $250/ay',
    effectEN: 'Recognition +8 · Growth +16% · Cost $250/mo',
    combatRatioDelta: 0,
    followerGrowthMultDelta: 0.16,
    duesMultDelta: 0,
    moraleDelta: 5,
    covertDelta: 0,
    recognitionDelta: 8,
    monthlyAidCost: 250,
  },
  {
    id: 'youth_strict_protection',
    group: 'youth',
    kind: 'ban',
    titleTR: 'Çocuklara Çatışma Yasağı (Koruma İlkesi)',
    titleEN: 'Youth Combat Ban (Protection)',
    descTR: 'Reşit olmayanların silahlı görev ve tehlikeli eylemlere katılması kesinlikle yasaktır.',
    descEN: 'Strictly bans minors from armed roles or dangerous field operations.',
    effectTR: 'Tanınırlık +9 · Moral +4 · Savaşabilir -%4',
    effectEN: 'Recognition +9 · Morale +4 · Eligible -4%',
    combatRatioDelta: -0.04,
    followerGrowthMultDelta: 0.10,
    duesMultDelta: 0,
    moraleDelta: 4,
    covertDelta: 0,
    recognitionDelta: 9,
    monthlyAidCost: 0,
  },
  {
    id: 'youth_scouts',
    group: 'youth',
    kind: 'rule',
    titleTR: 'Gençlik İzci & Haberleşme Teşkilatı',
    titleEN: 'Youth Scouts & Courier Network',
    descTR: 'Gençler doğa eğitimi, ilk yardım ve güvenli mesaj aktarımı görevleri üstlenir.',
    descEN: 'Trains youth in scouting, first aid, and safe local courier work.',
    effectTR: 'Gizlilik +6 · Savaşabilir +%5 · Büyüme +%8',
    effectEN: 'Secrecy +6 · Eligible +5% · Growth +8%',
    combatRatioDelta: 0.05,
    followerGrowthMultDelta: 0.08,
    duesMultDelta: 0,
    moraleDelta: 1,
    covertDelta: 6,
    recognitionDelta: 1,
    monthlyAidCost: 0,
  },
  {
    id: 'youth_media_ban',
    group: 'youth',
    kind: 'ban',
    titleTR: 'Dış Medya, Sokak & Teknoloji Yasağı',
    titleEN: 'External Media & Street Restriction',
    descTR: 'İnternet kafeler, kontrolsüz yayınlar ve örgüt dışı sokak grupları yasaklanır.',
    descEN: 'Bans unmanaged broadcasts, internet cafes, and outside street gangs.',
    effectTR: 'Gizlilik +8 · Moral -4 · Büyüme -%6',
    effectEN: 'Secrecy +8 · Morale -4 · Growth -6%',
    combatRatioDelta: 0,
    followerGrowthMultDelta: -0.06,
    duesMultDelta: 0,
    moraleDelta: -4,
    covertDelta: 8,
    recognitionDelta: -1,
    monthlyAidCost: 0,
  },
  {
    id: 'youth_vocational_apprentice',
    group: 'youth',
    kind: 'rule',
    titleTR: 'Çıraklık, Zanaat & Teknik Eğitim',
    titleEN: 'Apprenticeship & Technical Guilds',
    descTR: 'Gençler tamir, yazılım, elektrik ve marangozluk gibi mesleklere yönlendirilir.',
    descEN: 'Trains youth in mechanics, trades, electronics, and workshop skills.',
    effectTR: 'Aidat +%14 · Büyüme +%10 · Gider $150/ay',
    effectEN: 'Dues +14% · Growth +10% · Cost $150/mo',
    combatRatioDelta: 0,
    followerGrowthMultDelta: 0.10,
    duesMultDelta: 0.14,
    moraleDelta: 3,
    covertDelta: 0,
    recognitionDelta: 5,
    monthlyAidCost: 150,
  },
  {
    id: 'youth_orphan_shelter',
    group: 'youth',
    kind: 'rule',
    titleTR: 'Yetimhane & Ücretsiz Aşevi Programı',
    titleEN: 'Orphan Shelter & Youth Kitchens',
    descTR: 'Kimsesiz ve yoksul çocuklara barınma, sıcak yemek ve okul desteği verilir.',
    descEN: 'Funds shelters, hot meals, and school supplies for vulnerable children.',
    effectTR: 'Tanınırlık +10 · Büyüme +%14 · Gider $280/ay',
    effectEN: 'Recognition +10 · Growth +14% · Cost $280/mo',
    combatRatioDelta: 0,
    followerGrowthMultDelta: 0.14,
    duesMultDelta: -0.04,
    moraleDelta: 6,
    covertDelta: 0,
    recognitionDelta: 10,
    monthlyAidCost: 280,
  },
  {
    id: 'youth_cadre_indoctrination',
    group: 'youth',
    kind: 'rule',
    titleTR: 'Kadro Yetiştirme & Erken Disiplin Kampı',
    titleEN: 'Youth Cadre & Discipline Camps',
    descTR: 'Seçilmiş gençlere yoğun ideolojik ve taktik disiplin eğitimi uygulanır.',
    descEN: 'Runs intensive ideological and tactical camps for selected cadres.',
    effectTR: 'Savaşabilir +%8 · Tanınırlık -6 · Moral -3',
    effectEN: 'Eligible +8% · Recognition -6 · Morale -3',
    combatRatioDelta: 0.08,
    followerGrowthMultDelta: -0.06,
    duesMultDelta: 0,
    moraleDelta: -3,
    covertDelta: 3,
    recognitionDelta: -6,
    monthlyAidCost: 120,
  },
  {
    id: 'youth_state_school_ban',
    group: 'youth',
    kind: 'ban',
    titleTR: 'Devlet Okullarına Gönderme Yasağı',
    titleEN: 'State School Boycott',
    descTR: 'Çocukların resmî müfredat okulları yerine yalnızca örgüt dersliklerine gitmesi şart koşulur.',
    descEN: 'Forbids attending state schools in favor of internal study halls.',
    effectTR: 'Gizlilik +9 · Tanınırlık -7 · Büyüme -%8',
    effectEN: 'Secrecy +9 · Recognition -7 · Growth -8%',
    combatRatioDelta: 0.03,
    followerGrowthMultDelta: -0.08,
    duesMultDelta: -0.05,
    moraleDelta: -3,
    covertDelta: 9,
    recognitionDelta: -7,
    monthlyAidCost: 160,
  },
  {
    id: 'youth_street_gang_ban',
    group: 'youth',
    kind: 'ban',
    titleTR: 'Dış Mahalle & Çete Temas Yasağı',
    titleEN: 'Ban on Street Gang Contact',
    descTR: 'Gençlerin yasa dışı sokak grupları ve rakip örgüt gençliğiyle görüşmesi yasaktır.',
    descEN: 'Bars youth from associating with street gangs or rival youth wings.',
    effectTR: 'Tanınırlık +5 · Gizlilik +5 · Moral -1',
    effectEN: 'Recognition +5 · Secrecy +5 · Morale -1',
    combatRatioDelta: -0.01,
    followerGrowthMultDelta: 0.04,
    duesMultDelta: 0,
    moraleDelta: -1,
    covertDelta: 5,
    recognitionDelta: 5,
    monthlyAidCost: 0,
  },
  {
    id: 'youth_gambling_substance_ban',
    group: 'youth',
    kind: 'ban',
    titleTR: 'Madde, Bahis & Gece Mekanı Yasağı',
    titleEN: 'Substance, Betting & Nightlife Ban',
    descTR: 'Tüm bağımlılık yapıcı maddeler, şans oyunları ve gece mekanları sıfır toleransla yasaktır.',
    descEN: 'Zero-tolerance ban on substances, betting, and late-night venues.',
    effectTR: 'Tanınırlık +7 · Moral +2 · Aidat +%4',
    effectEN: 'Recognition +7 · Morale +2 · Dues +4%',
    combatRatioDelta: 0.02,
    followerGrowthMultDelta: 0.06,
    duesMultDelta: 0.04,
    moraleDelta: 2,
    covertDelta: 2,
    recognitionDelta: 7,
    monthlyAidCost: 0,
  },
];

export type OrgOutreachKind = 'pamphlets' | 'aid_kitchen' | 'neighborhood_talks' | 'guild_solidarity';

export interface OrgOutreachDef {
  kind: OrgOutreachKind;
  nameTR: string;
  nameEN: string;
  descTR: string;
  descEN: string;
  cost: number;
  cooldownDays: number;
  recognitionGain: number;
  powerGain: number;
  baseFollowers: number;
  covertDelta: number;
  moraleDelta: number;
}

export const ORG_OUTREACH_ACTIONS: OrgOutreachDef[] = [
  {
    kind: 'pamphlets',
    nameTR: 'Bildiri & Dijital Propaganda',
    nameEN: 'Pamphlets & Digital Outreach',
    descTR: 'Şehirde farkındalık ve genç sempatizan tabanı oluşturur.',
    descEN: 'Builds public awareness and attracts young sympathizers.',
    cost: 650,
    cooldownDays: 7,
    recognitionGain: 6,
    powerGain: 3,
    baseFollowers: 2200,
    covertDelta: -2,
    moraleDelta: 1,
  },
  {
    kind: 'aid_kitchen',
    nameTR: 'Aşevi & Yoksullara Yardım',
    nameEN: 'Soup Kitchen & Charity Relief',
    descTR: 'Halkın güvenini hızla kazanır; tanınırlık ve sempati artar.',
    descEN: 'Rapidly wins public trust, boosting recognition and morale.',
    cost: 1100,
    cooldownDays: 10,
    recognitionGain: 10,
    powerGain: 5,
    baseFollowers: 4200,
    covertDelta: 0,
    moraleDelta: 4,
  },
  {
    kind: 'neighborhood_talks',
    nameTR: 'Mahalle Sohbetleri & Hücre Toplantısı',
    nameEN: 'Neighborhood Circles & Talks',
    descTR: 'Gizliliği bozmadan örgüt disiplinini ve gücünü büyütür.',
    descEN: 'Strengthens internal discipline and reach without exposure.',
    cost: 800,
    cooldownDays: 8,
    recognitionGain: 5,
    powerGain: 8,
    baseFollowers: 2900,
    covertDelta: 3,
    moraleDelta: 3,
  },
  {
    kind: 'guild_solidarity',
    nameTR: 'Esnaf & Sendika Dayanışması',
    nameEN: 'Merchant & Guild Solidarity',
    descTR: 'Yerel işletmelerle bağ kurarak kalıcı güç ve maddi destek sağlar.',
    descEN: 'Partners with local guilds for lasting influence and funding.',
    cost: 1450,
    cooldownDays: 12,
    recognitionGain: 8,
    powerGain: 10,
    baseFollowers: 5000,
    covertDelta: 1,
    moraleDelta: 2,
  },
];

export type OrgDoctrineId = 'orthodox' | 'reformist' | 'militant' | 'secretive' | 'humanitarian';

export interface OrgDoctrineDef {
  id: OrgDoctrineId;
  nameTR: string;
  nameEN: string;
  descTR: string;
  descEN: string;
  prosTR: string[];
  prosEN: string[];
  consTR: string[];
  consEN: string[];
  recognitionBonus: number;
  powerBonus: number;
  duesMult: number;
  combatRatioBonus: number;
  heatMult: number;
}

export const ORG_DOCTRINES: OrgDoctrineDef[] = [
  {
    id: 'orthodox',
    nameTR: 'Gelenekçi / Muhafazakâr',
    nameEN: 'Orthodox / Traditional',
    descTR: 'Bağlılık ve aidat disiplini yüksek (+%15 Aidat, +%5 Başlangıç Moral).',
    descEN: 'High loyalty and dues discipline (+15% Dues, +5 Starting Morale).',
    prosTR: ['+%15 Üye aidat disiplini', '+5 Başlangıç morali', '+2 Halk tanınırlığı'],
    prosEN: ['+15% Member dues discipline', '+5 Starting morale', '+2 Public recognition'],
    consTR: ['Savaşabilir üye oranı standart kalır', 'Dikkat düşüş avantajı yok'],
    consEN: ['Standard eligible fighter ratio', 'No heat reduction bonus'],
    recognitionBonus: 2,
    powerBonus: 0,
    duesMult: 1.15,
    combatRatioBonus: 0,
    heatMult: 1.0,
  },
  {
    id: 'reformist',
    nameTR: 'Reformcu / Halkçı',
    nameEN: 'Reformist / Populist',
    descTR: 'Geniş kitle desteği sağlar (+8 Başlangıç Tanınırlık, -%10 Dikkat).',
    descEN: 'Broad public appeal (+8 Starting Recognition, -10% Heat).',
    prosTR: ['+8 Başlangıç tanınırlığı', '-%10 Güvenlik dikkati artışı'],
    prosEN: ['+8 Starting recognition', '-10% Security heat gain'],
    consTR: ['Örgüt gücü ve aidat bonusu yok', 'Sert yeraltı eylemlerinde kırılgan'],
    consEN: ['No power or dues bonus', 'Softer underground deterrence'],
    recognitionBonus: 8,
    powerBonus: 0,
    duesMult: 1.0,
    combatRatioBonus: 0,
    heatMult: 0.9,
  },
  {
    id: 'militant',
    nameTR: 'Militan / Sert Çizgi',
    nameEN: 'Militant / Hardline',
    descTR: 'Silahlı kadrosu geniştir (+%8 Savaşabilir Üye, +5 Örgüt Gücü, +%15 Dikkat).',
    descEN: 'Larger combat cadre (+8% Eligible Fighters, +5 Power, +15% Heat).',
    prosTR: ['+%8 Savaşabilir üye oranı', '+5 Başlangıç örgüt gücü'],
    prosEN: ['+8% Eligible fighter ratio', '+5 Starting org power'],
    consTR: ['+%15 Güvenlik dikkati artışı', '-2 Tanınırlık, -%5 Aidat'],
    consEN: ['+15% Security heat gain', '-2 Recognition, -5% Dues'],
    recognitionBonus: -2,
    powerBonus: 5,
    duesMult: 0.95,
    combatRatioBonus: 0.08,
    heatMult: 1.15,
  },
  {
    id: 'secretive',
    nameTR: 'Yeraltı / Gizli Hücre',
    nameEN: 'Secretive / Clandestine',
    descTR: 'Devlet takibinden korunur (-%30 Dikkat artışı, +8 Gizlilik).',
    descEN: 'Evades state surveillance (-30% Heat gain, +8 Secrecy).',
    prosTR: ['-%30 Güvenlik dikkati artışı', '+8 Başlangıç gizlilik', '+3 Örgüt gücü'],
    prosEN: ['-30% Security heat gain', '+8 Starting secrecy', '+3 Org power'],
    consTR: ['-2 Halk tanınırlığı', 'Kitlelere ulaşmak daha yavaş'],
    consEN: ['-2 Public recognition', 'Slower mass outreach'],
    recognitionBonus: -2,
    powerBonus: 3,
    duesMult: 1.05,
    combatRatioBonus: 0.02,
    heatMult: 0.7,
  },
  {
    id: 'humanitarian',
    nameTR: 'Yardım & Dayanışma Odaklı',
    nameEN: 'Humanitarian & Relief',
    descTR: 'Bağış ve toplum kabulü yüksektir (+6 Tanınırlık, +%10 Aidat, -%20 Dikkat).',
    descEN: 'Strong charity appeal (+6 Recognition, +10% Dues, -20% Heat).',
    prosTR: ['+6 Halk tanınırlığı', '+%10 Aidat/bağış verimi', '-%20 Dikkat artışı'],
    prosEN: ['+6 Public recognition', '+10% Dues/charity yield', '-20% Heat gain'],
    consTR: ['-%2 Savaşabilir üye oranı', 'Militan baskı gücü sınırlı'],
    consEN: ['-2% Eligible fighter ratio', 'Limited coercive force'],
    recognitionBonus: 6,
    powerBonus: 0,
    duesMult: 1.1,
    combatRatioBonus: -0.02,
    heatMult: 0.8,
  },
];

export interface OrgTraitDef {
  id: string;
  nameTR: string;
  nameEN: string;
  prosTR: string[];
  prosEN: string[];
  consTR: string[];
  consEN: string[];
  recognitionBonus: number;
  powerBonus: number;
  covertBonus: number;
  moraleBonus: number;
  duesMultDelta: number;
  combatRatioDelta: number;
  heatMultDelta: number;
  illicitYieldMultDelta: number;
  followerGrowthMultDelta: number;
}

export const ORG_TRAITS_CATALOG: OrgTraitDef[] = [
  {
    id: 'cell_secrecy',
    nameTR: 'Bölümlenmiş Hücre Ağı',
    nameEN: 'Compartmentalized Cells',
    prosTR: ['+10 Gizlilik', '-%18 Güvenlik dikkati'],
    prosEN: ['+10 Secrecy', '-18% Security heat'],
    consTR: ['-3 Halk tanınırlığı', '-%6 Üye büyümesi'],
    consEN: ['-3 Recognition', '-6% Member growth'],
    recognitionBonus: -3,
    powerBonus: 2,
    covertBonus: 10,
    moraleBonus: 0,
    duesMultDelta: 0,
    combatRatioDelta: 0,
    heatMultDelta: -0.18,
    illicitYieldMultDelta: 0,
    followerGrowthMultDelta: -0.06,
  },
  {
    id: 'street_charity',
    nameTR: 'Mahalle İaşesi & Aşevi Ağı',
    nameEN: 'Neighborhood Charity Network',
    prosTR: ['+7 Tanınırlık', '+%12 Üye büyümesi'],
    prosEN: ['+7 Recognition', '+12% Member growth'],
    consTR: ['-%8 Aidat net kârı', '-2 Gizlilik'],
    consEN: ['-8% Net dues', '-2 Secrecy'],
    recognitionBonus: 7,
    powerBonus: 0,
    covertBonus: -2,
    moraleBonus: 3,
    duesMultDelta: -0.08,
    combatRatioDelta: 0,
    heatMultDelta: -0.05,
    illicitYieldMultDelta: 0,
    followerGrowthMultDelta: 0.12,
  },
  {
    id: 'iron_discipline',
    nameTR: 'Katı İç Disiplin',
    nameEN: 'Iron Internal Discipline',
    prosTR: ['+6 Örgüt gücü', '+%6 Savaşabilir üye'],
    prosEN: ['+6 Org power', '+6% Eligible fighters'],
    consTR: ['-4 Moral', '-%5 Üye büyümesi'],
    consEN: ['-4 Morale', '-5% Member growth'],
    recognitionBonus: 0,
    powerBonus: 6,
    covertBonus: 2,
    moraleBonus: -4,
    duesMultDelta: 0.05,
    combatRatioDelta: 0.06,
    heatMultDelta: 0,
    illicitYieldMultDelta: 0,
    followerGrowthMultDelta: -0.05,
  },
  {
    id: 'smuggler_ties',
    nameTR: 'Sınır Kaçakçılık Bağlantıları',
    nameEN: 'Border Smuggling Ties',
    prosTR: ['+%22 Karaborsa & tedarik geliri', '+3 Güç'],
    prosEN: ['+22% Black-market & supply yield', '+3 Power'],
    consTR: ['+%18 Güvenlik dikkati', '-3 Tanınırlık'],
    consEN: ['+18% Security heat', '-3 Recognition'],
    recognitionBonus: -3,
    powerBonus: 3,
    covertBonus: 0,
    moraleBonus: 0,
    duesMultDelta: 0,
    combatRatioDelta: 0,
    heatMultDelta: 0.18,
    illicitYieldMultDelta: 0.22,
    followerGrowthMultDelta: 0,
  },
  {
    id: 'zealous_cadre',
    nameTR: 'Adanmış Çekirdek Kadro',
    nameEN: 'Zealous Core Cadre',
    prosTR: ['+8 Moral', '+%5 Savaşabilir üye'],
    prosEN: ['+8 Morale', '+5% Eligible fighters'],
    consTR: ['+%10 Güvenlik dikkati', '-2 Tanınırlık'],
    consEN: ['+10% Security heat', '-2 Recognition'],
    recognitionBonus: -2,
    powerBonus: 3,
    covertBonus: 0,
    moraleBonus: 8,
    duesMultDelta: 0.04,
    combatRatioDelta: 0.05,
    heatMultDelta: 0.1,
    illicitYieldMultDelta: 0,
    followerGrowthMultDelta: 0,
  },
  {
    id: 'double_agents',
    nameTR: 'Çift Taraflı Muhbir Ağı',
    nameEN: 'Double-Agent Network',
    prosTR: ['+8 Gizlilik', '-%12 Dikkat artışı'],
    prosEN: ['+8 Secrecy', '-12% Heat gain'],
    consTR: ['-3 Moral', '-%6 Aidat verimi'],
    consEN: ['-3 Morale', '-6% Dues yield'],
    recognitionBonus: 0,
    powerBonus: 2,
    covertBonus: 8,
    moraleBonus: -3,
    duesMultDelta: -0.06,
    combatRatioDelta: 0,
    heatMultDelta: -0.12,
    illicitYieldMultDelta: 0.06,
    followerGrowthMultDelta: 0,
  },
  {
    id: 'local_roots',
    nameTR: 'Köklü Yerel Akrabalık Ağı',
    nameEN: 'Deep Local Kinship Roots',
    prosTR: ['+%14 Aidat & yerel bağış', '+4 Tanınırlık'],
    prosEN: ['+14% Dues & local support', '+4 Recognition'],
    consTR: ['-4 Gizlilik (kolay takip edilir)'],
    consEN: ['-4 Secrecy (easier to trace)'],
    recognitionBonus: 4,
    powerBonus: 2,
    covertBonus: -4,
    moraleBonus: 2,
    duesMultDelta: 0.14,
    combatRatioDelta: 0,
    heatMultDelta: 0.06,
    illicitYieldMultDelta: 0,
    followerGrowthMultDelta: 0.06,
  },
  {
    id: 'ruthless_pragmatism',
    nameTR: 'Acımasız Pragmatizm',
    nameEN: 'Ruthless Pragmatism',
    prosTR: ['+%18 Karaborsa geliri', '+5 Örgüt gücü'],
    prosEN: ['+18% Black-market yield', '+5 Org power'],
    consTR: ['-6 Tanınırlık', '-3 Moral', '+%12 Dikkat'],
    consEN: ['-6 Recognition', '-3 Morale', '+12% Heat'],
    recognitionBonus: -6,
    powerBonus: 5,
    covertBonus: 2,
    moraleBonus: -3,
    duesMultDelta: 0.05,
    combatRatioDelta: 0.02,
    heatMultDelta: 0.12,
    illicitYieldMultDelta: 0.18,
    followerGrowthMultDelta: -0.05,
  },
];

export function getEdictProsCons(def: OrgEdictDef): {
  prosTR: string[];
  consTR: string[];
  prosEN: string[];
  consEN: string[];
} {
  const prosTR: string[] = [];
  const consTR: string[] = [];
  const prosEN: string[] = [];
  const consEN: string[] = [];
  if (def.combatRatioDelta > 0) {
    prosTR.push(`Savaşabilir üye +%${Math.round(def.combatRatioDelta * 100)}`);
    prosEN.push(`Eligible fighters +${Math.round(def.combatRatioDelta * 100)}%`);
  } else if (def.combatRatioDelta < 0) {
    consTR.push(`Savaşabilir üye -%${Math.round(Math.abs(def.combatRatioDelta) * 100)}`);
    consEN.push(`Eligible fighters -${Math.round(Math.abs(def.combatRatioDelta) * 100)}%`);
  }
  if (def.followerGrowthMultDelta > 0) {
    prosTR.push(`Üye büyümesi +%${Math.round(def.followerGrowthMultDelta * 100)}`);
    prosEN.push(`Member growth +${Math.round(def.followerGrowthMultDelta * 100)}%`);
  } else if (def.followerGrowthMultDelta < 0) {
    consTR.push(`Üye büyümesi -%${Math.round(Math.abs(def.followerGrowthMultDelta) * 100)}`);
    consEN.push(`Member growth -${Math.round(Math.abs(def.followerGrowthMultDelta) * 100)}%`);
  }
  if (def.duesMultDelta > 0) {
    prosTR.push(`Aidat geliri +%${Math.round(def.duesMultDelta * 100)}`);
    prosEN.push(`Dues income +${Math.round(def.duesMultDelta * 100)}%`);
  } else if (def.duesMultDelta < 0) {
    consTR.push(`Aidat geliri -%${Math.round(Math.abs(def.duesMultDelta) * 100)}`);
    consEN.push(`Dues income -${Math.round(Math.abs(def.duesMultDelta) * 100)}%`);
  }
  if (def.moraleDelta > 0) {
    prosTR.push(`Moral +${def.moraleDelta}`);
    prosEN.push(`Morale +${def.moraleDelta}`);
  } else if (def.moraleDelta < 0) {
    consTR.push(`Moral ${def.moraleDelta}`);
    consEN.push(`Morale ${def.moraleDelta}`);
  }
  if (def.covertDelta > 0) {
    prosTR.push(`Gizlilik +${def.covertDelta}`);
    prosEN.push(`Secrecy +${def.covertDelta}`);
  } else if (def.covertDelta < 0) {
    consTR.push(`Gizlilik ${def.covertDelta}`);
    consEN.push(`Secrecy ${def.covertDelta}`);
  }
  if (def.recognitionDelta > 0) {
    prosTR.push(`Halk tanınırlığı +${def.recognitionDelta}`);
    prosEN.push(`Recognition +${def.recognitionDelta}`);
  } else if (def.recognitionDelta < 0) {
    consTR.push(`Halk tanınırlığı ${def.recognitionDelta}`);
    consEN.push(`Recognition ${def.recognitionDelta}`);
  }
  if (def.monthlyAidCost > 0) {
    consTR.push(`Aylık gider -$${def.monthlyAidCost.toLocaleString('tr-TR')}`);
    consEN.push(`Monthly cost -$${def.monthlyAidCost.toLocaleString()}`);
  }
  return { prosTR, consTR, prosEN, consEN };
}

export type SupplySiteKind = 'warehouse' | 'lab_hub' | 'farm_front' | 'distribution_cell';

export interface SupplySiteTemplate {
  kind: SupplySiteKind;
  nameTR: string;
  nameEN: string;
  descTR: string;
  descEN: string;
  prosTR: string;
  prosEN: string;
  consTR: string;
  consEN: string;
  openCost: number;
  baseIncome: number;
  heatPerMonth: number;
  upgradeBaseCost: number;
}

export const SUPPLY_SITE_CATALOG: SupplySiteTemplate[] = [
  {
    kind: 'farm_front',
    nameTR: 'Kırsal Üretim & Örtü Çiftlik',
    nameEN: 'Rural Front Estate',
    descTR: 'Kırsal bölgede tarımsal örtü altında yasaklı ürün tedarik noktası (soyut oyun mekaniği).',
    descEN: 'Rural front site providing illicit supply flow under agricultural cover.',
    prosTR: 'Düşük dikkat · Düzenli hammadde/nakit (+$1.100/ay)',
    prosEN: 'Low heat · Steady supply revenue (+$1,100/mo)',
    consTR: 'Kısa vadeli verim orta düzey · Rakip baskınına açık',
    consEN: 'Moderate short-term yield · Vulnerable to rival raids',
    openCost: 3400,
    baseIncome: 1100,
    heatPerMonth: 4,
    upgradeBaseCost: 2600,
  },
  {
    kind: 'warehouse',
    nameTR: 'Gizli Depo & Aktarma Noktası',
    nameEN: 'Clandestine Transit Depot',
    descTR: 'İller arası sevkiyatı ve stokları yöneten ara lojistik deposu.',
    descEN: 'Transit storage node smoothing inter-province illicit logistics.',
    prosTR: 'İstikrarlı gelir (+$1.450/ay) · Müttefik ortakla +%25 verim',
    prosEN: 'Steady yield (+$1,450/mo) · +25% with allied partner',
    consTR: 'Orta dikkat (+6/ay) · Güvenlik araması riski',
    consEN: 'Moderate heat (+6/mo) · Inspection risk',
    openCost: 4200,
    baseIncome: 1450,
    heatPerMonth: 6,
    upgradeBaseCost: 3100,
  },
  {
    kind: 'lab_hub',
    nameTR: 'Örtülü İşleme Tesisi',
    nameEN: 'Covert Processing Hub',
    descTR: 'Tedarik zincirinden gelen ürünleri yüksek katma değerli karaborsa kalemine çevirir.',
    descEN: 'Converts illicit supply flow into high-margin black-market cash.',
    prosTR: 'Yüksek aylık gelir (+$2.400/ay) · Yüksek kâr marjı',
    prosEN: 'High monthly yield (+$2,400/mo) · High margin',
    consTR: 'Yüksek dikkat (+11/ay) · Ağır baskın & tanınırlık kaybı riski',
    consEN: 'High heat (+11/mo) · Heavy crackdown risk',
    openCost: 6500,
    baseIncome: 2400,
    heatPerMonth: 11,
    upgradeBaseCost: 4600,
  },
  {
    kind: 'distribution_cell',
    nameTR: 'Şehir İçi Dağıtım Hücresi',
    nameEN: 'Urban Distribution Cell',
    descTR: 'Büyük şehirlerde hızlı nakde çevirme ağı; yüksek kâr ama yüksek takip riski.',
    descEN: 'Fast urban liquidation cell; lucrative but draws intense scrutiny.',
    prosTR: 'Hızlı nakit akışı (+$1.850/ay) · Örgüt gücüne katkı',
    prosEN: 'Fast cash flow (+$1,850/mo) · Boosts reach',
    consTR: 'Yüksek dikkat (+9/ay) · Düşman örgütlerle sürtüşme riski',
    consEN: 'High heat (+9/mo) · Rival turf friction risk',
    openCost: 5000,
    baseIncome: 1850,
    heatPerMonth: 9,
    upgradeBaseCost: 3600,
  },
];

export interface BrokerTemplate {
  id: string;
  nameTR: string;
  nameEN: string;
  roleTR: string;
  roleEN: string;
  prosTR: string;
  prosEN: string;
  consTR: string;
  consEN: string;
  feeMonthly: number;
  yieldBonusPct: number;
  heatDelta: number;
}

export const BROKER_CATALOG: BrokerTemplate[] = [
  {
    id: 'brk_customs',
    nameTR: 'Kemal "Gümrükçü" Arslan',
    nameEN: 'Kemal "Customs" Arslan',
    roleTR: 'Sınır Geçiş Aracısı',
    roleEN: 'Border Transit Fixer',
    prosTR: 'Karaborsa & tedarik +%15 verim · Dikkat -2/ay',
    prosEN: 'Trade & supply +15% yield · Heat -2/mo',
    consTR: 'Aylık komisyon -$480',
    consEN: 'Monthly fee -$480',
    feeMonthly: 480,
    yieldBonusPct: 15,
    heatDelta: -2,
  },
  {
    id: 'brk_banker',
    nameTR: 'Selma Karadağ',
    nameEN: 'Selma Karadag',
    roleTR: 'Gölge Finansör / Aklama Uzmanı',
    roleEN: 'Shadow Financier',
    prosTR: 'Tüm yeraltı gelirleri +%18 · Dikkat -4/ay',
    prosEN: 'All illicit yield +18% · Heat -4/mo',
    consTR: 'Yüksek aylık komisyon -$720',
    consEN: 'High monthly fee -$720',
    feeMonthly: 720,
    yieldBonusPct: 18,
    heatDelta: -4,
  },
  {
    id: 'brk_captain',
    nameTR: 'Yorgo Nikolaidis',
    nameEN: 'Yorgo Nikolaidis',
    roleTR: 'Kıyı & Liman Kaptanı',
    roleEN: 'Port & Coastal Captain',
    prosTR: 'Sevkiyat verimi +%22',
    prosEN: 'Logistics yield +22%',
    consTR: 'Aylık ücret -$560 · Dikkat +2/ay',
    consEN: 'Monthly fee -$560 · Heat +2/mo',
    feeMonthly: 560,
    yieldBonusPct: 22,
    heatDelta: 2,
  },
  {
    id: 'brk_lawyer',
    nameTR: 'Av. Tarık Demirci',
    nameEN: 'Tarik Demirci, Esq.',
    roleTR: 'Kriz & Dosya Kapatma Aracısı',
    roleEN: 'Legal Cover Intermediary',
    prosTR: 'Güvenlik dikkati -6/ay (baskın riskini düşürür)',
    prosEN: 'Security heat -6/mo (lowers crackdown risk)',
    consTR: 'Gelir bonusu yok · Aylık ücret -$620',
    consEN: 'No yield bonus · Monthly fee -$620',
    feeMonthly: 620,
    yieldBonusPct: 0,
    heatDelta: -6,
  },
  {
    id: 'brk_fixer',
    nameTR: 'Darius "Karga" Aliyev',
    nameEN: 'Darius "Crow" Aliyev',
    roleTR: 'Yeraltı Bağlantı & Dağıtım Sorumlusu',
    roleEN: 'Underworld Distribution Broker',
    prosTR: 'En yüksek verim artışı (+%26)',
    prosEN: 'Highest yield boost (+26%)',
    consTR: 'Dikkat +4/ay · Aylık ücret -$690',
    consEN: 'Heat +4/mo · Monthly fee -$690',
    feeMonthly: 690,
    yieldBonusPct: 26,
    heatDelta: 4,
  },
];

export interface SmugglingRouteTemplate {
  id: string;
  nameTR: string;
  nameEN: string;
  descTR: string;
  descEN: string;
  openCost: number;
  baseIncome: number;
  heatPerMonth: number;
  upgradeBaseCost: number;
}

export const SMUGGLING_ROUTE_CATALOG: SmugglingRouteTemplate[] = [
  {
    id: 'border_corridor',
    nameTR: 'Sınır Ticaret Koridoru',
    nameEN: 'Border Trade Corridor',
    descTR: 'Gümrük dışı geçiş hattı. İstikrarlı nakit getirir, orta düzey dikkat çeker.',
    descEN: 'Unregulated border transit line. Steady revenue with moderate heat.',
    openCost: 3000,
    baseIncome: 1150,
    heatPerMonth: 5,
    upgradeBaseCost: 2400,
  },
  {
    id: 'port_containers',
    nameTR: 'Liman Konteyner Ağı',
    nameEN: 'Port Container Network',
    descTR: 'Ticari limanlarda gizli yük akışı. Yüksek kâr, yüksek güvenlik takibi.',
    descEN: 'Hidden cargo flow through commercial ports. High profit, higher heat.',
    openCost: 4800,
    baseIncome: 1950,
    heatPerMonth: 8,
    upgradeBaseCost: 3600,
  },
  {
    id: 'underground_havale',
    nameTR: 'Yeraltı Havale Hattı',
    nameEN: 'Underground Remittance Line',
    descTR: 'Kayıt dışı para transferi komisyonu. Düşük dikkat, düzenli gelir.',
    descEN: 'Informal transfer brokerage. Low heat with dependable commission income.',
    openCost: 2600,
    baseIncome: 900,
    heatPerMonth: 3,
    upgradeBaseCost: 2100,
  },
  {
    id: 'coastal_line',
    nameTR: 'Kıyı Kaçakçılık Hattı',
    nameEN: 'Coastal Smuggling Line',
    descTR: 'Gece deniz nakliyatı. Müttefik örgütlerle birlikte +%25 verim sağlar.',
    descEN: 'Nocturnal coastal transport. Allied org partners boost yield by +25%.',
    openCost: 3800,
    baseIncome: 1500,
    heatPerMonth: 6,
    upgradeBaseCost: 3000,
  },
];

export type OrgCovertOpKind =
  | 'assassinate_rival'
  | 'assassinate_official'
  | 'assassinate_broker'
  | 'extortion'
  | 'sabotage'
  | 'bribe_clear_heat';

export interface OrgCovertOpDef {
  kind: OrgCovertOpKind;
  nameTR: string;
  nameEN: string;
  descTR: string;
  descEN: string;
  prosTR: string;
  prosEN: string;
  consTR: string;
  consEN: string;
  cost: number;
  cooldownDays: number;
  baseSuccess: number;
  heatDelta: number;
  needsTargetGroup?: boolean;
}

export const ORG_COVERT_OPS_CATALOG: OrgCovertOpDef[] = [
  {
    kind: 'assassinate_rival',
    nameTR: 'Rakip Örgüt Lideri Tasfiyesi (Suikast)',
    nameEN: 'Rival Org Leader Elimination',
    descTR: 'Bölgedeki güç dengesini bozan rakip örgüt liderine yönelik gizli tasfiye hamlesi.',
    descEN: 'Covert operation targeting a rival organization leader disrupting regional balance.',
    prosTR: 'Rakip gücü -%20 · Örgüt Gücü +6 · Moral +4 · Rakip baskısı geçici düşer',
    prosEN: 'Rival strength -20% · Org Power +6 · Morale +4',
    consTR: 'Dikkat +18 · Kesin düşmanlık (-85) · İfşa olursa Gizlilik -8',
    consEN: 'Heat +18 · Guaranteed rivalry (-85) · Secrecy -8 on failure',
    cost: 4500,
    cooldownDays: 25,
    baseSuccess: 54,
    heatDelta: 18,
    needsTargetGroup: true,
  },
  {
    kind: 'assassinate_official',
    nameTR: 'Soruşturmacı Yetkili Tasfiyesi',
    nameEN: 'Hostile Official Strike',
    descTR: 'Hücrelerinizi hedef alan baskıcı/yozlaşmış yerel yetkiliyi devreden çıkarır; dosyayı yavaşlatır.',
    descEN: 'Neutralizes a hostile local official pursuing your cells and stalls investigations.',
    prosTR: 'Gizlilik +8 · Dikkat artışı soğur (-6) · Örgüt Gücü +5',
    prosEN: 'Secrecy +8 · Cools pursuit (-6) · Power +5',
    consTR: 'Dikkat +24 · Tanınırlık -5 · Ev sahibi devletle yüksek gerilim',
    consEN: 'Heat +24 · Recognition -5 · Severe host state tension',
    cost: 5200,
    cooldownDays: 30,
    baseSuccess: 48,
    heatDelta: 24,
  },
  {
    kind: 'assassinate_broker',
    nameTR: 'Düşman Aracı / Muhbir Tasfiyesi',
    nameEN: 'Hostile Broker / Informant Strike',
    descTR: 'Sızıntı yapan yerel muhbiri veya rakibe çalışan aracıyı ortadan kaldırır; takip riskini düşürür.',
    descEN: 'Eliminates an informant or rival broker leaking logistics routes.',
    prosTR: 'Dikkat -12 · Gizlilik +6 · Baskın riski belirgin azalır',
    prosEN: 'Heat -12 · Secrecy +6 · Lowers crackdown risk',
    consTR: 'Maliyet $2.900 · Başarısızlıkta Gizlilik -6 ve Dikkat +10',
    consEN: 'Cost $2,900 · Failure causes Secrecy -6 and Heat +10',
    cost: 2900,
    cooldownDays: 16,
    baseSuccess: 68,
    heatDelta: -8,
  },
  {
    kind: 'extortion',
    nameTR: 'Haraç & Koruma Ağı',
    nameEN: 'Protection & Extortion Sweep',
    descTR: 'Kontrolsüz ticari noktalardan baskıyla kayıt dışı nakit toplar.',
    descEN: 'Collects coercive protection fees from local commercial hubs.',
    prosTR: 'Hızlı nakit (+$3.200–$5.000) · Örgüt Gücü +3',
    prosEN: 'Fast cash (+$3,200–$5,000) · Org Power +3',
    consTR: 'Dikkat +12 · Halk Tanınırlığı -4 · Moral -2',
    consEN: 'Heat +12 · Recognition -4 · Morale -2',
    cost: 900,
    cooldownDays: 14,
    baseSuccess: 78,
    heatDelta: 12,
  },
  {
    kind: 'sabotage',
    nameTR: 'Ev Sahibi Altyapı Sabotajı',
    nameEN: 'Host Infrastructure Sabotage',
    descTR: 'Enerji veya iletişim hattına müdahale ederek devleti zayıflatır.',
    descEN: 'Disrupts energy or comms lines to undermine host authority.',
    prosTR: 'Ev sahibi istikrarı -4 · Örgüt Gücü +5',
    prosEN: 'Host stability -4 · Org Power +5',
    consTR: 'Dikkat +16 · Tanınırlık -3 · Gizlilik -4',
    consEN: 'Heat +16 · Recognition -3 · Secrecy -4',
    cost: 2100,
    cooldownDays: 18,
    baseSuccess: 66,
    heatDelta: 16,
  },
  {
    kind: 'bribe_clear_heat',
    nameTR: 'Rüşvet & İz Silme Operasyonu',
    nameEN: 'Bribe & Cover Tracks',
    descTR: 'Aracı kanallara ödeme yaparak güvenlik dosyasını soğutur ve dikkati düşürür.',
    descEN: 'Pays intermediaries to cool investigations and reduce heat.',
    prosTR: 'Dikkat -24 · Gizlilik +6',
    prosEN: 'Heat -24 · Secrecy +6',
    consTR: 'Yüksek nakit maliyeti ($2.400)',
    consEN: 'Substantial cash cost ($2,400)',
    cost: 2400,
    cooldownDays: 10,
    baseSuccess: 92,
    heatDelta: -24,
  },
];

export interface StatelessOrgInitOpts {
  hostCountryId: string;
  groupKind: 'sect' | 'org';
  orgName: string;
  orgColor: string;
  leaderName: string;
  leaderAge: number;
  gender: 'male' | 'female';
  peopleId?: string;
  civilizationId: string;
  religionId: string;
  government: GovernmentType;
  traits: string[];
  dna: PortraitDNA;
  customLeaderImageUrl?: string;
  leaderPortraitPreset?: string;
  bio?: string;
  doctrine?: OrgDoctrineId;
  orgTraits?: string[];
  starterEdicts?: Record<string, boolean>;
}

function logOrg(org: StatelessOrgState, day: number, textTR: string, textEN: string): void {
  org.actionLog.unshift({ day, textTR, textEN });
  if (org.actionLog.length > 28) org.actionLog.length = 28;
}

function formatDayStr(state: GameState): string {
  const baseYear = Number(state.scenarioId) || 2026;
  const totalDays = Math.max(0, state.day);
  const year = baseYear + Math.floor(totalDays / 365);
  const rem = totalDays % 365;
  const month = Math.min(12, Math.floor(rem / 30) + 1);
  const day = (rem % 30) + 1;
  return `${day}.${month}.${year}`;
}

export function ensureOrgFields(org: StatelessOrgState): void {
  if (!org.baseProvinceIds) org.baseProvinceIds = [];
  if (!org.baseDetails) {
    org.baseDetails = {};
    for (const pid of org.baseProvinceIds) {
      org.baseDetails[pid] = {
        ownership: 'rent',
        rentMonthly: ORG_CENTER_MONTHLY_RENT,
        establishedDay: 0,
      };
    }
  }
  if (!org.mainHqProvinceIds) org.mainHqProvinceIds = [];
  if (!org.mainHqDetails) org.mainHqDetails = {};
  if (
    (org.leaderLocationProvinceId === undefined || org.leaderLocationProvinceId === null) &&
    org.baseProvinceIds.length > 0
  ) {
    org.leaderLocationProvinceId = org.baseProvinceIds[0];
  }
  if (!org.equipmentStock) {
    org.equipmentStock = {
      rifles: 80,
      machineGuns: 8,
      ammoCrates: 35,
      vests: 60,
      medkits: 16,
    };
  }
  if (!org.edicts) org.edicts = {};
  if (!org.lastOutreachDay) org.lastOutreachDay = {};
  if (typeof org.recognition !== 'number') org.recognition = 12;
  if (typeof org.orgPower !== 'number') org.orgPower = 15;
  if (!org.doctrine) org.doctrine = org.groupKind === 'org' ? 'militant' : 'orthodox';
  if (!Array.isArray(org.orgTraits)) org.orgTraits = [];
  if (typeof org.bio !== 'string') org.bio = '';
  if (typeof org.heat !== 'number') org.heat = 10;
  if (!org.orgRelations) org.orgRelations = {};
  if (!Array.isArray(org.smugglingRoutes)) org.smugglingRoutes = [];
  if (!Array.isArray(org.supplySites)) org.supplySites = [];
  if (!Array.isArray(org.brokers) || org.brokers.length === 0) {
    org.brokers = BROKER_CATALOG.map((b) => ({
      id: b.id,
      nameTR: b.nameTR,
      nameEN: b.nameEN,
      roleTR: b.roleTR,
      roleEN: b.roleEN,
      feeMonthly: b.feeMonthly,
      yieldBonusPct: b.yieldBonusPct,
      heatDelta: b.heatDelta,
      hired: false,
    }));
  }
  if (!org.backchannelCooldownDay) org.backchannelCooldownDay = {};
  if (!Array.isArray(org.rivalryEventsLog)) org.rivalryEventsLog = [];
  if (!org.lastCovertDay) org.lastCovertDay = {};
  if (!Array.isArray(org.ledgerHistory)) org.ledgerHistory = [];
}

export function ensureOrgDiplomacyInitialized(state: GameState): void {
  if (!state.armedGroups || Object.keys(state.armedGroups).length === 0) {
    initializeArmedGroups(state);
  }
  const org = state.statelessOrg;
  if (!org) return;
  ensureOrgFields(org);
  for (const grp of Object.values(state.armedGroups || {})) {
    if (!org.orgRelations![grp.id]) {
      const sameRel = grp.ideology === 'religious' && org.groupKind === 'sect';
      const sameMil = org.groupKind === 'org' && grp.ideology !== 'religious';
      org.orgRelations![grp.id] = {
        score: sameRel ? 12 : sameMil ? 5 : -8,
        status: 'neutral',
        lastMeetDay: -999,
        supportReceived: 0,
      };
    }
  }
}

export function getOrgDoctrine(org: StatelessOrgState): OrgDoctrineDef {
  return ORG_DOCTRINES.find((d) => d.id === org.doctrine) || ORG_DOCTRINES[0];
}

export function computeOrgEdictModifiers(org: StatelessOrgState) {
  const edicts = org.edicts || {};
  let combatRatioDelta = 0;
  let followerGrowthMultDelta = 0;
  let duesMultDelta = 0;
  let monthlyAidCost = 0;
  let activeCount = 0;
  for (const def of ORG_EDICTS_CATALOG) {
    if (!edicts[def.id]) continue;
    activeCount++;
    combatRatioDelta += def.combatRatioDelta;
    followerGrowthMultDelta += def.followerGrowthMultDelta;
    duesMultDelta += def.duesMultDelta;
    monthlyAidCost += def.monthlyAidCost;
  }
  return {
    activeCount,
    combatRatioDelta,
    followerGrowthMult: Math.max(0.55, 1 + followerGrowthMultDelta),
    duesMult: Math.max(0.6, 1 + duesMultDelta),
    monthlyAidCost,
  };
}

export function computeOrgTraitModifiers(org: StatelessOrgState) {
  let recognitionBonus = 0;
  let powerBonus = 0;
  let covertBonus = 0;
  let moraleBonus = 0;
  let duesMultDelta = 0;
  let combatRatioDelta = 0;
  let heatMultDelta = 0;
  let illicitYieldMultDelta = 0;
  let followerGrowthMultDelta = 0;
  for (const tid of org.orgTraits || []) {
    const def = ORG_TRAITS_CATALOG.find((t) => t.id === tid);
    if (!def) continue;
    recognitionBonus += def.recognitionBonus;
    powerBonus += def.powerBonus;
    covertBonus += def.covertBonus;
    moraleBonus += def.moraleBonus;
    duesMultDelta += def.duesMultDelta;
    combatRatioDelta += def.combatRatioDelta;
    heatMultDelta += def.heatMultDelta;
    illicitYieldMultDelta += def.illicitYieldMultDelta;
    followerGrowthMultDelta += def.followerGrowthMultDelta;
  }
  return {
    recognitionBonus,
    powerBonus,
    covertBonus,
    moraleBonus,
    duesMult: Math.max(0.65, 1 + duesMultDelta),
    combatRatioDelta,
    heatMult: Math.max(0.5, 1 + heatMultDelta),
    illicitYieldMult: Math.max(0.6, 1 + illicitYieldMultDelta),
    followerGrowthMult: Math.max(0.65, 1 + followerGrowthMultDelta),
  };
}

export function getProvinceRivalFriction(
  state: GameState,
  provId: number
): {
  hostileGroups: Array<{ id: string; name: string; influence: number; score: number; status: string }>;
  growthPenaltyPct: number;
} {
  const org = state.statelessOrg;
  if (!org || !org.active) return { hostileGroups: [], growthPenaltyPct: 0 };
  const hostileGroups: Array<{ id: string; name: string; influence: number; score: number; status: string }> = [];
  for (const grp of Object.values(state.armedGroups || {})) {
    const inf = grp.provinceInfluence?.[provId] || 0;
    if (inf <= 0) continue;
    const rel = org.orgRelations?.[grp.id];
    const score = rel?.score ?? 0;
    const status = rel?.status ?? 'neutral';
    if (status === 'rival' || score < 0) {
      hostileGroups.push({ id: grp.id, name: grp.name, influence: inf, score, status });
    }
  }
  if (hostileGroups.length === 0) return { hostileGroups: [], growthPenaltyPct: 0 };
  const maxPenalty = Math.min(60, 28 + hostileGroups.length * 14);
  return { hostileGroups, growthPenaltyPct: maxPenalty };
}

export function computeOrgCombatManpower(state: GameState): {
  eligibleTotal: number;
  deployed: number;
  available: number;
  ratioPct: number;
} {
  const org = state.statelessOrg;
  if (!org || !org.active) return { eligibleTotal: 0, deployed: 0, available: 0, ratioPct: 0 };
  ensureOrgFields(org);
  const mods = computeOrgEdictModifiers(org);
  const tMods = computeOrgTraitModifiers(org);
  const doc = getOrgDoctrine(org);
  const baseRatio = org.groupKind === 'org' ? 0.28 : 0.18;
  const ratio = Math.max(
    0.08,
    Math.min(0.65, baseRatio + mods.combatRatioDelta + doc.combatRatioBonus + tMods.combatRatioDelta)
  );
  const eligibleTotal = Math.max(0, Math.round((org.followers || 0) * ratio));
  const deployed = Object.values(state.armies)
    .filter((a) => a.ownerId === org.orgId)
    .reduce((sum, a) => sum + Math.max(0, a.manpower || 0), 0);
  const available = Math.max(0, eligibleTotal - deployed);
  return {
    eligibleTotal,
    deployed,
    available,
    ratioPct: Math.round(ratio * 100),
  };
}

export function computeOrgLedger(state: GameState): {
  income: { dues: number; donations: number; external: number; smuggling: number; supplySites: number; total: number };
  expense: { rent: number; upkeep: number; aid: number; gear: number; brokers: number; total: number };
  net: number;
  rentedCount: number;
  ownedCount: number;
  rentItems: Array<{ provId: number; name: string; rent: number }>;
  annualProjection: { income: number; expense: number; net: number };
  smugglingHeatMonthly: number;
  brokerHeatDelta: number;
} {
  const org = state.statelessOrg;
  if (!org || !org.active) {
    return {
      income: { dues: 0, donations: 0, external: 0, smuggling: 0, supplySites: 0, total: 0 },
      expense: { rent: 0, upkeep: 0, aid: 0, gear: 0, brokers: 0, total: 0 },
      net: 0,
      rentedCount: 0,
      ownedCount: 0,
      rentItems: [],
      annualProjection: { income: 0, expense: 0, net: 0 },
      smugglingHeatMonthly: 0,
      brokerHeatDelta: 0,
    };
  }
  ensureOrgFields(org);
  const mods = computeOrgEdictModifiers(org);
  const tMods = computeOrgTraitModifiers(org);
  const doc = getOrgDoctrine(org);
  const duesRateMult = org.duesRate === 'high' ? 1.5 : org.duesRate === 'low' ? 0.7 : 1.0;

  let rentedCount = 0;
  let ownedCount = 0;
  let totalRent = 0;
  const rentItems: Array<{ provId: number; name: string; rent: number }> = [];
  for (const pid of org.baseProvinceIds || []) {
    const info = org.baseDetails?.[pid];
    const prov = state.provinces[pid];
    const provName = prov?.name || `#${pid}`;
    if (!info || info.ownership === 'rent') {
      const rent = info?.rentMonthly ?? getCenterPricingForProvince(prov).monthlyRent;
      rentedCount++;
      totalRent += rent;
      rentItems.push({ provId: pid, name: provName, rent });
    } else {
      ownedCount++;
    }
  }

  let brokerFeeTotal = 0;
  let brokerYieldBonusPct = 0;
  let brokerHeatDelta = 0;
  for (const br of org.brokers || []) {
    if (!br.hired) continue;
    brokerFeeTotal += br.feeMonthly;
    brokerYieldBonusPct += br.yieldBonusPct;
    brokerHeatDelta += br.heatDelta;
  }
  const illicitMult = tMods.illicitYieldMult * (1 + brokerYieldBonusPct / 100);
  const effectiveHeatMult = doc.heatMult * tMods.heatMult;

  let smugglingIncome = 0;
  let smugglingHeatMonthly = 0;
  for (const rt of org.smugglingRoutes || []) {
    const rel = rt.partnerGroupId ? org.orgRelations?.[rt.partnerGroupId] : undefined;
    const mult = rel?.status === 'ally' ? 1.25 : rel?.status === 'rival' ? 0.65 : 1.0;
    smugglingIncome += Math.round(rt.monthlyIncome * mult * illicitMult);
    smugglingHeatMonthly += Math.round(rt.heatPerMonth * effectiveHeatMult);
  }

  let supplySitesIncome = 0;
  for (const site of org.supplySites || []) {
    const rel = site.partnerGroupId ? org.orgRelations?.[site.partnerGroupId] : undefined;
    const partnerMult = rel?.status === 'ally' ? 1.25 : rel?.status === 'rival' ? 0.6 : 1.0;
    const friction = getProvinceRivalFriction(state, site.provinceId);
    const frictionMult = friction.hostileGroups.length > 0 ? Math.max(0.5, 1 - friction.growthPenaltyPct / 140) : 1.0;
    supplySitesIncome += Math.round(site.monthlyIncome * partnerMult * frictionMult * illicitMult);
    smugglingHeatMonthly += Math.round(site.heatPerMonth * effectiveHeatMult);
  }

  const recognition = org.recognition ?? 12;
  const orgPower = org.orgPower ?? 15;
  const dues = Math.round(
    (420 + (org.followers || 0) * 0.022) * duesRateMult * mods.duesMult * doc.duesMult * tMods.duesMult
  );
  const donations = Math.round(280 + recognition * 16 + Math.min(2600, (org.followers || 0) * 0.008));
  const external = Math.round(180 + orgPower * 14 + (org.covertPower || 0) * 5);
  const totalIncome = dues + donations + external + smugglingIncome + supplySitesIncome;

  const deployedMp = Object.values(state.armies)
    .filter((a) => a.ownerId === org.orgId)
    .reduce((sum, a) => sum + Math.max(0, a.manpower || 0), 0);
  const upkeep = Math.round(deployedMp * 0.055 + (org.baseProvinceIds?.length || 0) * 110);
  const aid = Math.round(mods.monthlyAidCost + recognition * 4);
  const stock = org.equipmentStock!;
  const gear = Math.round(stock.rifles * 0.35 + stock.machineGuns * 2.5 + stock.ammoCrates * 0.8);
  const totalExpense = totalRent + upkeep + aid + gear + brokerFeeTotal;
  const net = totalIncome - totalExpense;

  return {
    income: {
      dues,
      donations,
      external,
      smuggling: smugglingIncome,
      supplySites: supplySitesIncome,
      total: totalIncome,
    },
    expense: { rent: totalRent, upkeep, aid, gear, brokers: brokerFeeTotal, total: totalExpense },
    net,
    rentedCount,
    ownedCount,
    rentItems,
    annualProjection: { income: totalIncome * 12, expense: totalExpense * 12, net: net * 12 },
    smugglingHeatMonthly: Math.max(0, smugglingHeatMonthly + brokerHeatDelta),
    brokerHeatDelta,
  };
}

export function getControlledProvsForOrg(state: GameState, orgId = STATELESS_ORG_ID): Province[] {
  return Object.values(state.provinces).filter((p) => p.owner === orgId || p.occupiedBy === orgId);
}

export function getOwnedProvsForOrg(state: GameState, orgId = STATELESS_ORG_ID): Province[] {
  return Object.values(state.provinces).filter((p) => p.owner === orgId);
}

export function initStatelessOrgCountryAndState(state: GameState, opts: StatelessOrgInitOpts): void {
  const hostC = state.countries[opts.hostCountryId];
  if (!hostC) return;

  hostC.isPlayer = false;
  hostC.isOppositionMode = false;
  const existingHostLeader = state.characters[hostC.leaderId];
  if (existingHostLeader && existingHostLeader.name === opts.leaderName) {
    const histPreset = HISTORICAL_CHARACTERS[state.scenarioId]?.[hostC.id]?.leader;
    const aiName =
      histPreset?.name || getScenarioRealLeaderName(hostC.id, state.scenarioId, hostC.region, hostC.civilizationId);
    const aiLeaderId = `CHAR_HOST_${hostC.id}`;
    const aiLeader: Character = {
      id: aiLeaderId,
      name: aiName,
      age: histPreset?.age || 48,
      isAlive: true,
      role: 'leader',
      countryId: hostC.id,
      originCountryId: hostC.id,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: ['statesman'],
      stats: { management: 62, admin: 62, military: 58, finance: 56, diplomacy: 60, intrigue: 52 },
      ambition: 60,
      opinionOfLeader: 0,
      memories: {},
      civilizationId: hostC.civilizationId,
      religionId: hostC.religionId,
      dna: histPreset?.dna || generateRandomDNA('male', 'suit'),
    };
    state.characters[aiLeaderId] = aiLeader;
    hostC.leaderId = aiLeaderId;
  }

  const hostProvs = Object.values(state.provinces)
    .filter((p) => p.owner === hostC.id)
    .sort((a, b) => Number(a.isCapital) - Number(b.isCapital) || (a.population || 0) - (b.population || 0));
  const defaultTarget = hostProvs[0]?.id ?? null;

  const cleanName =
    opts.orgName.trim() ||
    (opts.groupKind === 'sect' ? 'Yeni Şafak Tarikatı' : 'Özgürlük Cephesi Örgütü');
  const orgColor = opts.orgColor || (opts.groupKind === 'sect' ? '#a855f7' : '#e11d48');
  const chosenReligion = opts.religionId || hostC.religionId;

  const leaderId = `CHAR_ORG_LEADER_${STATELESS_ORG_ID}`;
  const leaderChar: Character = {
    id: leaderId,
    name: opts.leaderName.trim() || 'Önder',
    age: Math.max(18, Math.min(85, opts.leaderAge || 39)),
    isAlive: true,
    role: 'leader',
    countryId: STATELESS_ORG_ID,
    originCountryId: hostC.id,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    traits: Array.isArray(opts.traits) && opts.traits.length > 0 ? opts.traits.slice(0, 3) : ['charismatic_orator'],
    stats: {
      management: 68,
      admin: 64,
      military: opts.groupKind === 'org' ? 76 : 62,
      finance: 58,
      diplomacy: 62,
      intrigue: 78,
    },
    ambition: 92,
    opinionOfLeader: 100,
    memories: {},
    civilizationId: opts.civilizationId || hostC.civilizationId,
    religionId: chosenReligion,
    dna: opts.dna || generateRandomDNA(opts.gender, 'suit'),
    portraitPreset: opts.leaderPortraitPreset,
    customPortraitUrl: opts.customLeaderImageUrl,
  };
  state.characters[leaderId] = leaderChar;

  const clonedHost: Country = JSON.parse(JSON.stringify(hostC));
  const orgCountry: Country = {
    ...clonedHost,
    id: STATELESS_ORG_ID,
    iso2: 'OR',
    iso3: STATELESS_ORG_ID,
    rank: 220,
    globalRank: 220,
    powerScore: 0,
    initialProvinceCount: 0,
    nameTR: cleanName,
    nameEN: cleanName,
    customName: cleanName,
    partyName: cleanName,
    capital: opts.groupKind === 'sect' ? 'Gizli Dergâh' : 'Yeraltı Karargâhı',
    population: 48000,
    areaKm2: 0,
    currencyCode: 'USD',
    currencyName: 'US Dollar',
    usdRate: 1,
    baseUsdRate: 1,
    color: orgColor,
    civilizationId: opts.civilizationId || hostC.civilizationId,
    peopleId: opts.peopleId || hostC.peopleId,
    religionId: chosenReligion,
    government: opts.government || (opts.groupKind === 'sect' ? 'theocracy' : 'military_dict'),
    govLockedUntilDay: 0,
    leaderId,
    regentId: null,
    isPlayer: true,
    isOppositionMode: false,
    isExileMode: false,
    isStatelessOrg: true,
    stability: 68,
    legitimacy: 20,
    warExhaustion: 0,
    relations: {
      [hostC.id]: {
        score: -55,
        atWar: false,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      },
    },
    completedTechs: [],
    activeTechId: null,
    techProgress: 0,
    economy: {
      ...clonedHost.economy,
      treasury: 18500,
      debt: 0,
      inflation: 4,
      monthlyIncome: 0,
      monthlyExpense: 0,
      secretTreasury: 8000,
    },
  };

  if (hostC.relations) {
    hostC.relations[STATELESS_ORG_ID] = {
      score: -55,
      atWar: false,
      embargo: false,
      truceUntilDay: 0,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      casusBelliUntilDay: 0,
      lastEnvoyDay: -999,
    };
  }

  state.countries[STATELESS_ORG_ID] = orgCountry;
  state.playerCountryId = STATELESS_ORG_ID;

  const baseDetails: Record<number, { ownership: 'rent' | 'own'; rentMonthly: number; establishedDay: number }> = {};
  if (defaultTarget != null) {
    const initPricing = getCenterPricingForProvince(state.provinces[defaultTarget]);
    baseDetails[defaultTarget] = {
      ownership: 'rent',
      rentMonthly: initPricing.monthlyRent,
      establishedDay: 0,
    };
  }

  const initDoctrine: OrgDoctrineId = opts.doctrine || (opts.groupKind === 'org' ? 'militant' : 'orthodox');
  const docDef = ORG_DOCTRINES.find((d) => d.id === initDoctrine) || ORG_DOCTRINES[0];
  const initOrgTraits = Array.isArray(opts.orgTraits)
    ? Array.from(new Set(opts.orgTraits)).slice(0, 3)
    : [];
  const initTraitBonus = { recognition: 0, power: 0, covert: 0, morale: 0 };
  for (const tid of initOrgTraits) {
    const td = ORG_TRAITS_CATALOG.find((t) => t.id === tid);
    if (!td) continue;
    initTraitBonus.recognition += td.recognitionBonus;
    initTraitBonus.power += td.powerBonus;
    initTraitBonus.covert += td.covertBonus;
    initTraitBonus.morale += td.moraleBonus;
  }
  const initEdicts: Record<string, boolean> = opts.starterEdicts ? { ...opts.starterEdicts } : {};
  let initEdictMorale = 0;
  let initEdictCovert = 0;
  let initEdictRec = 0;
  for (const ed of ORG_EDICTS_CATALOG) {
    if (!initEdicts[ed.id]) continue;
    initEdictMorale += ed.moraleDelta;
    initEdictCovert += ed.covertDelta;
    initEdictRec += ed.recognitionDelta;
  }

  const statelessOrg: StatelessOrgState = {
    active: true,
    orgId: STATELESS_ORG_ID,
    groupKind: opts.groupKind,
    name: cleanName,
    hostCountryId: hostC.id,
    militants: 14000,
    followers: 48000,
    covertPower: Math.max(10, Math.min(100, 64 + (initDoctrine === 'secretive' ? 8 : 0) + initTraitBonus.covert + initEdictCovert)),
    morale: Math.max(20, Math.min(100, 76 + (initDoctrine === 'orthodox' ? 5 : 0) + initTraitBonus.morale + initEdictMorale)),
    funding: 18500,
    color: orgColor,
    targetProvinceId: defaultTarget,
    baseProvinceIds: defaultTarget != null ? [defaultTarget] : [],
    baseDetails,
    equipmentStock: {
      rifles: 80,
      machineGuns: 8,
      ammoCrates: 35,
      vests: 60,
      medkits: 16,
    },
    edicts: initEdicts,
    lastOutreachDay: {},
    recognition: Math.max(4, Math.min(100, 12 + docDef.recognitionBonus + initTraitBonus.recognition + initEdictRec)),
    orgPower: Math.max(5, Math.min(100, 15 + docDef.powerBonus + initTraitBonus.power)),
    religionId: chosenReligion,
    bio: (opts.bio || '').trim(),
    doctrine: initDoctrine,
    orgTraits: initOrgTraits,
    heat: 10,
    orgRelations: {},
    smugglingRoutes: [],
    supplySites: [],
    brokers: BROKER_CATALOG.map((b) => ({
      id: b.id,
      nameTR: b.nameTR,
      nameEN: b.nameEN,
      roleTR: b.roleTR,
      roleEN: b.roleEN,
      feeMonthly: b.feeMonthly,
      yieldBonusPct: b.yieldBonusPct,
      heatDelta: b.heatDelta,
      hired: false,
    })),
    backchannelCooldownDay: {},
    rivalryEventsLog: [],
    lastCovertDay: {},
    ledgerHistory: [],
    inWarWithHostId: null,
    activeWarId: null,
    uprisingStartedDay: null,
    uprisingProvinceId: null,
    rebelFactionId: null,
    rebelWarId: null,
    duesRate: 'normal',
    lastDuesDay: -999,
    lastCharityDay: -999,
    canFoundNation: false,
    foundedCountryId: null,
    actionLog: [
      {
        day: 0,
        textTR: `${cleanName}, ${hostC.nameTR} topraklarında ilk kiralık merkezini kurdu. Halk tanınırlığını (%${ORG_UPRISING_MIN_RECOGNITION}+) ve örgüt gücünü (%${ORG_UPRISING_MIN_POWER}+) büyüterek halkı ayaklandır!`,
        textEN: `${cleanName} opened its first rented cell inside ${hostC.nameEN}. Raise public recognition (${ORG_UPRISING_MIN_RECOGNITION}%+) and org power (${ORG_UPRISING_MIN_POWER}%+) to spark a popular uprising!`,
      },
    ],
  };

  state.statelessOrg = statelessOrg;
  ensureOrgDiplomacyInitialized(state);
  const initLedger = computeOrgLedger(state);
  statelessOrg.lastLedger = {
    day: 0,
    income: {
      dues: initLedger.income.dues,
      donations: initLedger.income.donations,
      external: initLedger.income.external,
      smuggling: initLedger.income.smuggling,
      supplySites: initLedger.income.supplySites,
    },
    expense: {
      rent: initLedger.expense.rent,
      upkeep: initLedger.expense.upkeep,
      aid: initLedger.expense.aid,
      gear: initLedger.expense.gear,
      brokers: initLedger.expense.brokers,
    },
    net: initLedger.net,
  };
  statelessOrg.ledgerHistory = [
    {
      day: 0,
      income: initLedger.income.total,
      expense: initLedger.expense.total,
      net: initLedger.net,
      rent: initLedger.expense.rent,
    },
  ];

  state.news.unshift({
    id: `n_org_start_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'politics',
    isHeadline: true,
    title: `${cleanName}: Yeraltı Hareketi Başladı`,
    body: `${leaderChar.name} liderliğindeki ${opts.groupKind === 'sect' ? 'dini tarikat' : 'askeri örgüt'}, ${hostC.nameTR} içinde topraksız bir hareket olarak örgütleniyor.`,
    countryId: STATELESS_ORG_ID,
  });
}

export function syncOrgCanFoundStatus(state: GameState): void {
  const org = state.statelessOrg;
  if (!org || !org.active) return;
  const controlled = getControlledProvsForOrg(state, org.orgId);
  const owned = getOwnedProvsForOrg(state, org.orgId);
  org.canFoundNation = owned.length >= 1 || controlled.length >= 1;
}

export function processStatelessOrgDaily(state: GameState): void {
  const org = state.statelessOrg;
  if (!org || !org.active) return;
  const orgC = state.countries[org.orgId];
  if (!orgC) return;

  ensureOrgFields(org);
  const mods = computeOrgEdictModifiers(org);

  // Complete pending rented/purchased centers once setup duration finishes
  if (org.baseDetails) {
    for (const [pidStr, info] of Object.entries(org.baseDetails)) {
      if (info.readyDay !== undefined && info.readyDay === state.day) {
        const pn = state.provinces[Number(pidStr)]?.name || `#${pidStr}`;
        logOrg(
          org,
          state.day,
          `${pn} merkezi kurulumu tamamlandı ve faaliyete geçti! Artık yerel üye kazanma eylemleri yapılabilir.`,
          `${pn} center setup completed and is now active! Local member-building actions are unlocked.`
        );
      }
    }
  }

  // Complete pending Main HQ compounds & ensure leader always has a safe headquarters
  if (org.mainHqDetails) {
    for (const [pidStr, hq] of Object.entries(org.mainHqDetails)) {
      if (hq.readyDay === state.day) {
        const pid = Number(pidStr);
        const pn = state.provinces[pid]?.name || `#${pidStr}`;
        logOrg(
          org,
          state.day,
          `${pn} Ana ${org.groupKind === 'sect' ? 'Tarikat' : 'Örgüt'} Binası tamamlandı! Lider ve ${hq.commanderCapacity} komutan/general için hazır.`,
          `${pn} Main ${org.groupKind === 'sect' ? 'Sect' : 'Org'} HQ is ready! Quarters prepared for leader & ${hq.commanderCapacity} commanders.`
        );
      }
    }
  }
  ensureLeaderHasSafeHq(state);

  // Generate occasional global terror incidents that org players can claim
  if (state.day > 0 && state.day % 18 === 0) {
    ensureWorldTerrorIncidents(state);
    if ((org.worldTerrorIncidents?.length || 0) > 8) {
      org.worldTerrorIncidents = org.worldTerrorIncidents!.slice(0, 8);
    }
  }

  // Follower growth scales authentically with recognition, org power, traits, terror-designation & rival province friction
  if (state.day % 5 === 0) {
    const tMods = computeOrgTraitModifiers(org);
    const activeBases = (org.baseProvinceIds || []).filter((pid) => {
      const rd = org.baseDetails?.[pid]?.readyDay;
      return rd === undefined || rd <= state.day;
    });
    const baseCount = Math.max(1, activeBases.length);
    let maxFriction = 0;
    for (const pid of activeBases) {
      const fr = getProvinceRivalFriction(state, pid);
      if (fr.growthPenaltyPct > maxFriction) maxFriction = fr.growthPenaltyPct;
    }
    const hostDesignatedPenalty = isDesignatedTerrorByCountry(state, org.hostCountryId) ? 0.35 : 1.0;
    const frictionMult = Math.max(0.25, 1 - maxFriction / 100) * hostDesignatedPenalty;
    const rec = org.recognition ?? 12;
    const pwr = org.orgPower ?? 15;
    const duesPenalty = org.duesRate === 'high' ? 0.65 : org.duesRate === 'low' ? 1.25 : 1.0;
    const followerGrowth = Math.round(
      (60 + baseCount * 80 + rec * 14 + pwr * 12 + org.covertPower * 2) *
        duesPenalty *
        mods.followerGrowthMult *
        tMods.followerGrowthMult *
        frictionMult
    );
    org.followers = Math.min(5_000_000, org.followers + Math.max(10, followerGrowth));
  }

  // Special rivalry events when holding a center inside a province contested by hostile/rival orgs
  if (state.day > 0 && state.day % 12 === 0 && (org.baseProvinceIds?.length || 0) > 0) {
    const contested: Array<{ pid: number; grpId: string; grpName: string }> = [];
    for (const pid of org.baseProvinceIds || []) {
      const fr = getProvinceRivalFriction(state, pid);
      for (const h of fr.hostileGroups) {
        contested.push({ pid, grpId: h.id, grpName: h.name });
      }
    }
    if (contested.length > 0 && Math.random() < 0.6) {
      const pick = contested[Math.floor(Math.random() * contested.length)];
      const provName = state.provinces[pick.pid]?.name || `#${pick.pid}`;
      const r = Math.random();
      let kind: 'ambush' | 'propaganda' | 'truce_offer' | 'shipment_hit' | 'turf_clash' = 'turf_clash';
      let titleTR = '';
      let titleEN = '';
      let detailTR = '';
      let detailEN = '';
      if (r < 0.25) {
        kind = 'ambush';
        const cashLoss = Math.min(org.funding, 800 + Math.floor(Math.random() * 900));
        org.funding -= cashLoss;
        org.morale = Math.max(15, org.morale - 3);
        org.covertPower = Math.max(10, org.covertPower - 2);
        titleTR = `Pusuya Düşen Merkez (${provName})`;
        titleEN = `Center Ambush (${provName})`;
        detailTR = `${pick.grpName} unsurları ${provName} merkezimize saldırdı: -$${cashLoss.toLocaleString('tr-TR')}, Moral -3, Gizlilik -2.`;
        detailEN = `${pick.grpName} hit our cell in ${provName}: -$${cashLoss.toLocaleString()}, Morale -3, Secrecy -2.`;
      } else if (r < 0.5) {
        kind = 'propaganda';
        org.recognition = Math.max(0, (org.recognition ?? 12) - 3);
        org.orgPower = Math.max(0, (org.orgPower ?? 15) - 2);
        titleTR = `Karalama & Propaganda Savaşı (${provName})`;
        titleEN = `Propaganda Clash (${provName})`;
        detailTR = `${pick.grpName}, ${provName} çevresinde karşı propaganda başlattı: Tanınırlık -3, Örgüt Gücü -2.`;
        detailEN = `${pick.grpName} ran counter-propaganda in ${provName}: Recognition -3, Org Power -2.`;
      } else if (r < 0.72) {
        kind = 'shipment_hit';
        const hitLoss = Math.min(org.funding, 600 + Math.floor(Math.random() * 1100));
        org.funding -= hitLoss;
        org.heat = Math.min(100, (org.heat ?? 10) + 4);
        titleTR = `Sevkiyat Engellendi (${provName})`;
        titleEN = `Shipment Intercepted (${provName})`;
        detailTR = `${pick.grpName} yerel hattımıza müdahale etti: -$${hitLoss.toLocaleString('tr-TR')}, Dikkat +4.`;
        detailEN = `${pick.grpName} intercepted a local shipment in ${provName}: -$${hitLoss.toLocaleString()}, Heat +4.`;
      } else if (r < 0.88) {
        kind = 'turf_clash';
        org.orgPower = Math.min(100, (org.orgPower ?? 15) + 2);
        org.heat = Math.min(100, (org.heat ?? 10) + 5);
        titleTR = `Bölge Hakimiyeti Çatışması (${provName})`;
        titleEN = `Turf Skirmish (${provName})`;
        detailTR = `${provName} mahallelerinde ${pick.grpName} ile sürtüşme yaşandı: Güç +2, Dikkat +5.`;
        detailEN = `Clashed with ${pick.grpName} for control in ${provName}: Power +2, Heat +5.`;
      } else {
        kind = 'truce_offer';
        const rel = org.orgRelations?.[pick.grpId];
        if (rel) {
          rel.score = Math.min(100, rel.score + 10);
          if (rel.score >= 0 && rel.status === 'rival') rel.status = 'neutral';
        }
        titleTR = `Geçici Ateşkes Çağrısı (${provName})`;
        titleEN = `Turf Truce Offer (${provName})`;
        detailTR = `${pick.grpName} çatışmadan yorulup aracılarla temas kurdu: İlişki +10.`;
        detailEN = `${pick.grpName} sent a backchannel truce signal in ${provName}: Relation +10.`;
      }
      org.rivalryEventsLog!.unshift({
        day: state.day,
        provinceId: pick.pid,
        groupId: pick.grpId,
        kind,
        titleTR,
        titleEN,
        detailTR,
        detailEN,
      });
      if (org.rivalryEventsLog!.length > 20) org.rivalryEventsLog!.length = 20;
      logOrg(org, state.day, `${titleTR}: ${detailTR}`, `${titleEN}: ${detailEN}`);
      orgC.economy.treasury = Math.max(0, Math.round(org.funding));
    }
  }

  // Monthly cash ledger settlement (every 30 days)
  if (state.day > 0 && state.day % 30 === 0) {
    const ledger = computeOrgLedger(state);
    org.funding = Math.max(0, Math.round(org.funding + ledger.net));
    orgC.economy.treasury = org.funding;
    orgC.economy.monthlyIncome = ledger.income.total;
    orgC.economy.monthlyExpense = ledger.expense.total;
    org.lastLedger = {
      day: state.day,
      income: {
        dues: ledger.income.dues,
        donations: ledger.income.donations,
        external: ledger.income.external,
        smuggling: ledger.income.smuggling,
        supplySites: ledger.income.supplySites,
      },
      expense: {
        rent: ledger.expense.rent,
        upkeep: ledger.expense.upkeep,
        aid: ledger.expense.aid,
        gear: ledger.expense.gear,
        brokers: ledger.expense.brokers,
      },
      net: ledger.net,
    };
    org.ledgerHistory!.unshift({
      day: state.day,
      income: ledger.income.total,
      expense: ledger.expense.total,
      net: ledger.net,
      rent: ledger.expense.rent,
    });
    if (org.ledgerHistory!.length > 12) org.ledgerHistory!.length = 12;

    // Update heat from active black-market routes/sites + brokers or passive cooling
    if (ledger.smugglingHeatMonthly > 0) {
      org.heat = Math.min(100, Math.max(0, (org.heat ?? 10) + ledger.smugglingHeatMonthly - 2));
    } else {
      org.heat = Math.max(0, (org.heat ?? 10) - 4 + Math.min(0, ledger.brokerHeatDelta));
    }

    // High heat triggers security crackdown risk
    if ((org.heat ?? 0) >= 65 && Math.random() < Math.min(0.65, ((org.heat ?? 0) - 55) * 0.015)) {
      const fine = Math.min(org.funding, Math.round(1400 + (org.heat ?? 0) * 28));
      org.funding -= fine;
      orgC.economy.treasury = org.funding;
      org.covertPower = Math.max(10, org.covertPower - 6);
      org.heat = Math.max(30, (org.heat ?? 0) - 10);
      logOrg(
        org,
        state.day,
        `Güvenlik baskını! Yüksek dikkat seviyesi nedeniyle -$${fine.toLocaleString('tr-TR')} kayıp ve Gizlilik -6.`,
        `Security crackdown! High heat caused -$${fine.toLocaleString()} loss and Secrecy -6.`
      );
    }

    const sign = ledger.net >= 0 ? '+' : '';
    logOrg(
      org,
      state.day,
      `Aylık bilanço: Gelir +$${ledger.income.total.toLocaleString('tr-TR')} · Gider -$${ledger.expense.total.toLocaleString('tr-TR')} · Net ${sign}$${ledger.net.toLocaleString('tr-TR')} (Kira: $${ledger.expense.rent.toLocaleString('tr-TR')}, Karaborsa/Tedarik: +$${(ledger.income.smuggling + ledger.income.supplySites).toLocaleString('tr-TR')}, Aracılar: -$${ledger.expense.brokers.toLocaleString('tr-TR')}).`,
      `Monthly ledger: Income +$${ledger.income.total.toLocaleString()} · Expense -$${ledger.expense.total.toLocaleString()} · Net ${sign}$${ledger.net.toLocaleString()} (Rent: $${ledger.expense.rent.toLocaleString()}, Illicit: +$${(ledger.income.smuggling + ledger.income.supplySites).toLocaleString()}, Brokers: -$${ledger.expense.brokers.toLocaleString()}).`
    );
  }

  // Keep USD currency locked 1:1 while landless org
  orgC.currencyCode = 'USD';
  orgC.currencyName = 'US Dollar';
  orgC.usdRate = 1;
  orgC.baseUsdRate = 1;

  if (state.day % 7 === 0 && org.morale < 95) {
    if (org.duesRate === 'high' && org.morale > 65) {
      org.morale = Math.max(40, org.morale - 1);
    } else {
      org.morale = Math.min(100, org.morale + 1);
    }
  }
  if (state.day % 10 === 0 && !org.inWarWithHostId && org.covertPower < 90) {
    org.covertPower = Math.min(100, org.covertPower + 1);
  }

  orgC.economy.treasury = Math.max(0, Math.round(org.funding));
  orgC.population = org.followers;

  if (org.rebelWarId && !state.wars[org.rebelWarId]) {
    org.rebelWarId = null;
    org.rebelFactionId = null;
    logOrg(
      org,
      state.day,
      'Bölgedeki halk ayaklanması sona erdi.',
      'The local popular uprising has concluded.'
    );
  }

  if (org.activeWarId && !state.wars[org.activeWarId]) {
    const owned = getOwnedProvsForOrg(state, org.orgId);
    org.activeWarId = null;
    org.inWarWithHostId = null;
    if (owned.length >= 1) {
      org.canFoundNation = true;
      logOrg(
        org,
        state.day,
        `Savaş kazanıldı! ${owned.length} vilayet kontrolümüzde. Artık kendi devletimizi kurabiliriz!`,
        `War won! We control ${owned.length} province(s). You can now found your own nation!`
      );
    } else {
      org.morale = Math.max(35, org.morale - 15);
      org.militants = Math.max(4000, Math.round(org.militants * 0.65));
      logOrg(
        org,
        state.day,
        'Ayaklanma geri püskürtüldü. Hareket yeniden yeraltına çekildi; toparlanıp tekrar saldır.',
        'The uprising was pushed back. The movement went underground again; regroup and strike back.'
      );
    }
  }

  syncOrgCanFoundStatus(state);
}

export function orgOutreachAction(
  state: GameState,
  kind: OrgOutreachKind
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const def = ORG_OUTREACH_ACTIONS.find((a) => a.kind === kind);
  if (!def) return { ok: false, msgTR: 'Geçersiz faaliyet.', msgEN: 'Invalid action.' };

  const lastDay = org.lastOutreachDay?.[kind] ?? -999;
  const wait = def.cooldownDays - (state.day - lastDay);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `"${def.nameTR}" için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) before repeating "${def.nameEN}".`,
    };
  }
  if (org.funding < def.cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon (${def.cost.toLocaleString('tr-TR')} $ gerekli).`,
      msgEN: `Insufficient funds ($${def.cost.toLocaleString()} required).`,
    };
  }

  const mods = computeOrgEdictModifiers(org);
  const tMods = computeOrgTraitModifiers(org);
  let maxFriction = 0;
  for (const pid of org.baseProvinceIds || []) {
    const fr = getProvinceRivalFriction(state, pid);
    if (fr.growthPenaltyPct > maxFriction) maxFriction = fr.growthPenaltyPct;
  }
  const isTerrorListed = isDesignatedTerrorByCountry(state, org.hostCountryId);
  const terrorMult = isTerrorListed ? 0.35 : 1.0;
  const frictionMult = Math.max(0.25, 1 - maxFriction / 100) * terrorMult;

  org.funding -= def.cost;
  org.lastOutreachDay![kind] = state.day;
  const recGain = Math.max(1, Math.round(def.recognitionGain * frictionMult));
  const pwrGain = Math.max(1, Math.round(def.powerGain * frictionMult));
  org.recognition = Math.min(100, (org.recognition ?? 12) + recGain);
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + pwrGain);
  org.covertPower = Math.max(10, Math.min(100, org.covertPower + def.covertDelta));
  org.morale = Math.max(15, Math.min(100, org.morale + def.moraleDelta));
  if (isTerrorListed) {
    org.heat = Math.min(100, (org.heat ?? 10) + 6);
  }

  const followerGain = Math.round(
    (def.baseFollowers + (org.recognition ?? 0) * 65 + (org.orgPower ?? 0) * 55) *
      mods.followerGrowthMult *
      tMods.followerGrowthMult *
      frictionMult
  );
  org.followers = Math.min(5_000_000, org.followers + followerGain);

  const orgC = state.countries[org.orgId];
  if (orgC) {
    orgC.economy.treasury = org.funding;
    orgC.population = org.followers;
  }

  const terrorNoteTR = isTerrorListed ? ' [Terör örgütü ilanı nedeniyle ciddi güvenlik baskısı!]' : '';
  const terrorNoteEN = isTerrorListed ? ' [Heavy crackdown due to terror designation!]' : '';
  const penaltyNoteTR = maxFriction > 0 ? ` (Rakip örgüt baskısı -%${maxFriction})` : '';
  const penaltyNoteEN = maxFriction > 0 ? ` (-${maxFriction}% due to rival org presence)` : '';
  const msgTR = `${def.nameTR} tamamlandı: Tanınırlık +${recGain}, Güç +${pwrGain}, +${followerGain.toLocaleString('tr-TR')} üye${penaltyNoteTR}${terrorNoteTR}.`;
  const msgEN = `${def.nameEN} completed: Recognition +${recGain}, Power +${pwrGain}, +${followerGain.toLocaleString()} members${penaltyNoteEN}${terrorNoteEN}.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgToggleEdict(
  state: GameState,
  edictId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const def = ORG_EDICTS_CATALOG.find((e) => e.id === edictId);
  if (!def) return { ok: false, msgTR: 'Kural bulunamadı.', msgEN: 'Rule not found.' };

  const wasActive = Boolean(org.edicts![edictId]);
  org.edicts![edictId] = !wasActive;
  const dir = wasActive ? -1 : 1;

  org.morale = Math.max(15, Math.min(100, org.morale + dir * def.moraleDelta));
  org.covertPower = Math.max(10, Math.min(100, org.covertPower + dir * def.covertDelta));
  org.recognition = Math.max(0, Math.min(100, (org.recognition ?? 12) + dir * def.recognitionDelta));

  const msgTR = wasActive
    ? `Kural kaldırıldı: ${def.titleTR}.`
    : `Yeni kural yürürlükte: ${def.titleTR} (${def.effectTR}).`;
  const msgEN = wasActive
    ? `Rule repealed: ${def.titleEN}.`
    : `Rule enacted: ${def.titleEN} (${def.effectEN}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgBuyEquipment(
  state: GameState,
  key: OrgEquipmentKey,
  bundles = 1
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const spec = ORG_EQUIPMENT_CATALOG.find((e) => e.key === key);
  if (!spec) return { ok: false, msgTR: 'Teçhizat bulunamadı.', msgEN: 'Equipment not found.' };
  const qty = Math.max(1, Math.floor(bundles));
  const totalCost = spec.cost * qty;
  if (org.funding < totalCost) {
    return {
      ok: false,
      msgTR: `${spec.nameTR} için ${totalCost.toLocaleString('tr-TR')} $ gerekli.`,
      msgEN: `$${totalCost.toLocaleString()} required for ${spec.nameEN}.`,
    };
  }
  const gained = spec.bundleQty * qty;
  org.funding -= totalCost;
  org.equipmentStock![key] = (org.equipmentStock![key] || 0) + gained;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  const msgTR = `+${gained} ${spec.nameTR} satın alındı (-${totalCost.toLocaleString('tr-TR')} $).`;
  const msgEN = `Purchased +${gained} ${spec.nameEN} (-$${totalCost.toLocaleString()}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgExpandCells(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const cost = 2200;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon (${cost.toLocaleString('tr-TR')} $ gerekli).`,
      msgEN: `Insufficient funds ($${cost.toLocaleString()} required).`,
    };
  }

  org.funding -= cost;
  const gainFollowers = 6500 + Math.round(org.covertPower * 90);
  org.followers += gainFollowers;
  org.covertPower = Math.min(100, org.covertPower + 6);
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + 5);
  org.recognition = Math.min(100, (org.recognition ?? 12) + 3);
  org.morale = Math.min(100, org.morale + 2);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `Gizli hücreler genişletildi: +${gainFollowers.toLocaleString('tr-TR')} üye, Güç +5, Gizlilik +6.`;
  const msgEN = `Underground cells expanded: +${gainFollowers.toLocaleString()} members, Power +5, Secrecy +6.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgRecruitMilitants(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const cost = 2000;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon (${cost.toLocaleString('tr-TR')} $ gerekli).`,
      msgEN: `Insufficient funds ($${cost.toLocaleString()} required).`,
    };
  }
  const pool = computeOrgCombatManpower(state);
  if (pool.available < 2000) {
    return {
      ok: false,
      msgTR: `Savaşabilir üye havuzu yetersiz (Kalan: ${pool.available.toLocaleString('tr-TR')}). Önce tanınırlığı artırıp yeni üye kazan!`,
      msgEN: `Insufficient combat-eligible members (Available: ${pool.available.toLocaleString()}). Grow your membership first!`,
    };
  }

  org.funding -= cost;
  const gainMil = Math.min(pool.available, 3600 + Math.round(org.morale * 20));
  org.militants += gainMil;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `${gainMil.toLocaleString('tr-TR')} savaşabilir üye militan kadrosuna alındı.`;
  const msgEN = `${gainMil.toLocaleString()} combat-eligible members joined the militant reserve.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgAcquireArms(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const cost = 2600;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon (${cost.toLocaleString('tr-TR')} $ gerekli).`,
      msgEN: `Insufficient funds ($${cost.toLocaleString()} required).`,
    };
  }

  org.funding -= cost;
  org.equipmentStock!.rifles += 60;
  org.equipmentStock!.ammoCrates += 25;
  org.equipmentStock!.vests += 40;
  org.equipmentStock!.medkits += 10;
  org.morale = Math.min(100, org.morale + 5);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = 'Toplu piyade paketi temin edildi: +60 Tüfek, +25 Mühimmat, +40 Yelek, +10 Sıhhiye.';
  const msgEN = 'Infantry bundle acquired: +60 Rifles, +25 Ammo Crates, +40 Vests, +10 Medkits.';
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgFundraise(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);

  const gain = Math.round(2800 + (org.orgPower ?? 15) * 45 + org.followers * 0.032 + Math.random() * 1400);
  org.funding += gain;
  const exposureRisk = Math.max(0.08, (100 - org.covertPower) * 0.005);
  let raided = false;
  if (Math.random() < exposureRisk) {
    org.covertPower = Math.max(15, org.covertPower - 7);
    raided = true;
  }
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = raided
    ? `Gizli bağışçılardan +${gain.toLocaleString('tr-TR')} $ toplandı, ancak güvenlik güçleri iz sürdü (Gizlilik -7).`
    : `Gizli bağışçılardan +${gain.toLocaleString('tr-TR')} $ kasaya aktarıldı.`;
  const msgEN = raided
    ? `Raised +$${gain.toLocaleString()} from secret backers, but security traced a cell (Secrecy -7).`
    : `Raised +$${gain.toLocaleString()} from secret backers.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgSetDuesRate(
  state: GameState,
  rate: 'low' | 'normal' | 'high'
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  org.duesRate = rate;
  const labelTR = rate === 'high' ? 'Yüksek' : rate === 'low' ? 'Düşük' : 'Normal';
  const labelEN = rate === 'high' ? 'High' : rate === 'low' ? 'Low' : 'Normal';
  const msgTR = `Üye aidat oranı "${labelTR}" olarak güncellendi.`;
  const msgEN = `Member dues rate set to "${labelEN}".`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCollectDues(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const last = org.lastDuesDay ?? -999;
  const wait = 15 - (state.day - last);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `Üyelerden yeniden aidat toplamak için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) before collecting member dues again.`,
    };
  }
  const mods = computeOrgEdictModifiers(org);
  const mult = (org.duesRate === 'high' ? 1.5 : org.duesRate === 'low' ? 0.7 : 1.0) * mods.duesMult;
  const gain = Math.round((1500 + org.followers * 0.048) * mult);
  org.funding += gain;
  org.lastDuesDay = state.day;
  if (org.duesRate === 'high') {
    org.morale = Math.max(25, org.morale - 3);
  } else if (org.duesRate === 'low') {
    org.morale = Math.min(100, org.morale + 2);
  }
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `Üye aidatlarından +${gain.toLocaleString('tr-TR')} $ toplandı.`;
  const msgEN = `Collected +$${gain.toLocaleString()} in member dues.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCharityCampaign(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const last = org.lastCharityDay ?? -999;
  const wait = 20 - (state.day - last);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `Yeni bir yardım kampanyası için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) before starting another charity drive.`,
    };
  }
  const gain = Math.round(1900 + (org.baseProvinceIds?.length || 1) * 650 + (org.recognition ?? 12) * 35);
  const newFollowers = Math.round(2200 + org.morale * 26);
  org.funding += gain;
  org.followers += newFollowers;
  org.recognition = Math.min(100, (org.recognition ?? 12) + 4);
  org.morale = Math.min(100, org.morale + 4);
  org.covertPower = Math.max(15, org.covertPower - 2);
  org.lastCharityDay = state.day;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `Yardım kampanyası tamamlandı: +${gain.toLocaleString('tr-TR')} $, +${newFollowers.toLocaleString('tr-TR')} üye, Tanınırlık +4.`;
  const msgEN = `Charity drive completed: +$${gain.toLocaleString()}, +${newFollowers.toLocaleString()} members, Recognition +4.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgSetTargetProvince(state: GameState, provId: number): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const p = state.provinces[provId];
  if (!p) return { ok: false, msgTR: 'Vilayet bulunamadı.', msgEN: 'Province not found.' };
  if (p.owner === org.orgId) return { ok: false, msgTR: 'Bu vilayet zaten kontrolümüzde.', msgEN: 'You already control this province.' };

  org.targetProvinceId = provId;
  const ownerName = state.countries[p.owner]?.nameTR || p.owner;
  const msgTR = `Hedef vilayet seçildi: ${p.name} (${ownerName}).`;
  const msgEN = `Target province set: ${p.name} (${state.countries[p.owner]?.nameEN || p.owner}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgEstablishCenter(
  state: GameState,
  provId: number,
  ownership: 'rent' | 'own' = 'rent'
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const p = state.provinces[provId];
  if (!p) return { ok: false, msgTR: 'İl bulunamadı.', msgEN: 'Province not found.' };
  if (org.baseProvinceIds!.includes(provId)) {
    return { ok: false, msgTR: `${p.name} ilinde zaten bir merkez mevcut.`, msgEN: `A center already exists in ${p.name}.` };
  }
  const ownerC = state.countries[p.owner];
  const isTerrorBlocked = isDesignatedTerrorByCountry(state, p.owner);
  const pricing = getCenterPricingForProvince(p);
  const baseCost = ownership === 'own' ? pricing.ownCost : pricing.rentCost;
  // If designated as terrorist organization by that country, require much higher covert cost and secrecy
  if (isTerrorBlocked && (org.covertPower < 45 || ownership === 'own')) {
    return {
      ok: false,
      msgTR: `${ownerC?.nameTR || p.owner} örgütünüzü terör örgütü olarak görüyor! Açık/mülk merkez kurulamaz; kiralık gizli hücre için en az %45 Gizlilik gerekir.`,
      msgEN: `${ownerC?.nameEN || p.owner} designated you a terrorist organization! Owned centers are blocked; covert safehouses require 45% secrecy.`,
    };
  }
  const cost = isTerrorBlocked ? Math.round(baseCost * 2.2) : baseCost;
  const setupDays = getCenterSetupDays(p, ownership) + (isTerrorBlocked ? 10 : 0);
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `${p.name} (${pricing.tierLabelTR}) ${isTerrorBlocked ? 'gizli hücre' : ownership === 'own' ? 'satılık' : 'kiralık'} merkezi için ${cost.toLocaleString('tr-TR')} $ gerekli.`,
      msgEN: `$${cost.toLocaleString()} required for a ${isTerrorBlocked ? 'covert safehouse' : ownership === 'own' ? 'purchased' : 'rented'} center in ${p.name} (${pricing.tierLabelEN}).`,
    };
  }
  org.funding -= cost;
  org.baseProvinceIds!.push(provId);
  org.baseDetails![provId] = {
    ownership,
    rentMonthly: ownership === 'own' ? 0 : pricing.monthlyRent,
    establishedDay: state.day,
    readyDay: state.day + setupDays,
    localSupport: isTerrorBlocked ? 6 : ownership === 'own' ? 18 : 12,
    lastCenterOpDay: -999,
  };
  if (isTerrorBlocked) {
    org.heat = Math.min(100, (org.heat ?? 10) + 14);
  }
  org.followers += isTerrorBlocked ? 900 : ownership === 'own' ? 4200 : 2500;
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + (isTerrorBlocked ? 2 : ownership === 'own' ? 6 : 3));
  org.recognition = Math.min(100, (org.recognition ?? 12) + (isTerrorBlocked ? 1 : 2));
  org.covertPower = Math.min(100, org.covertPower + (ownership === 'own' ? 4 : 2));
  org.morale = Math.min(100, org.morale + 2);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  const labelTR = org.groupKind === 'sect' ? 'Tarikat Merkezi' : 'Örgüt Merkezi';
  const labelEN = org.groupKind === 'sect' ? 'Sect Center' : 'Org Cell Center';
  const ownTR = ownership === 'own'
    ? `satın alındı ($${cost.toLocaleString('tr-TR')}, kira yok · ${setupDays} gün kurulum)`
    : `kiralandı ($${cost.toLocaleString('tr-TR')} · $${pricing.monthlyRent.toLocaleString('tr-TR')}/ay · ${setupDays} gün kurulum)`;
  const ownEN = ownership === 'own'
    ? `purchased ($${cost.toLocaleString()}, no rent · ${setupDays}d setup)`
    : `rented ($${cost.toLocaleString()} · $${pricing.monthlyRent.toLocaleString()}/mo · ${setupDays}d setup)`;
  const extraTR = isTerrorBlocked ? ' [Terör baskısı: Yüksek maliyet ve +14 Dikkat]' : '';
  const extraEN = isTerrorBlocked ? ' [Terror crackdown: Heavy cost & +14 Heat]' : '';
  const msgTR = `${p.name} (${pricing.tierLabelTR}) ilinde ${labelTR} ${ownTR}!${extraTR}`;
  const msgEN = `${labelEN} ${ownEN} in ${p.name} (${pricing.tierLabelEN})!${extraEN}`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCenterLocalAction(
  state: GameState,
  provId: number,
  action: 'recruit' | 'charity' | 'cell_expand'
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const p = state.provinces[provId];
  if (!p || !org.baseProvinceIds!.includes(provId)) {
    return { ok: false, msgTR: 'Bu ilde kurulu merkez bulunmuyor.', msgEN: 'No center established in this province.' };
  }
  const detail = org.baseDetails![provId] || { ownership: 'rent', rentMonthly: 390, establishedDay: state.day };
  if (detail.readyDay !== undefined && detail.readyDay > state.day) {
    const rem = detail.readyDay - state.day;
    return {
      ok: false,
      msgTR: `${p.name} merkezi henüz kurulum aşamasında (${rem} gün kaldı).`,
      msgEN: `${p.name} center is still being set up (${rem} day(s) left).`,
    };
  }
  const wait = Math.max(0, 7 - (state.day - (detail.lastCenterOpDay ?? -999)));
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `${p.name} merkezinde yeni yerel faaliyet için ${wait} gün beklemelisiniz.`,
      msgEN: `Wait ${wait} day(s) before running another local action in ${p.name}.`,
    };
  }
  const cost = action === 'recruit' ? 500 : action === 'charity' ? 850 : 1200;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon ($${cost.toLocaleString('tr-TR')} gerekli).`,
      msgEN: `Insufficient funds ($${cost.toLocaleString()} required).`,
    };
  }
  const isTerror = isDesignatedTerrorByCountry(state, p.owner);
  const fr = getProvinceRivalFriction(state, provId);
  const effMult = Math.max(0.25, (1 - fr.growthPenaltyPct / 100) * (isTerror ? 0.4 : 1.0));

  org.funding -= cost;
  detail.lastCenterOpDay = state.day;
  const supGain = Math.max(1, Math.round((action === 'charity' ? 10 : action === 'cell_expand' ? 8 : 6) * effMult));
  detail.localSupport = Math.min(100, (detail.localSupport ?? 12) + supGain);
  org.baseDetails![provId] = detail;

  const memGain = Math.round((action === 'recruit' ? 2800 : action === 'charity' ? 2100 : 1800) * effMult);
  const pwrGain = Math.max(1, Math.round((action === 'cell_expand' ? 4 : 2) * effMult));
  const recGain = action === 'charity' ? Math.max(1, Math.round(3 * effMult)) : 1;
  org.followers = Math.min(5_000_000, org.followers + memGain);
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + pwrGain);
  org.recognition = Math.min(100, (org.recognition ?? 12) + recGain);
  if (action === 'cell_expand') {
    org.covertPower = Math.min(100, org.covertPower + 4);
  }
  if (isTerror) {
    org.heat = Math.min(100, (org.heat ?? 10) + 7);
  } else if (action === 'charity') {
    org.heat = Math.max(0, (org.heat ?? 10) - 3);
  }
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  const actTR = action === 'recruit' ? 'Üye Kazanma' : action === 'charity' ? 'Yerel Yardım Kampanyası' : 'Hücre Genişletme';
  const actEN = action === 'recruit' ? 'Member Drive' : action === 'charity' ? 'Local Aid Drive' : 'Cell Expansion';
  const msgTR = `${p.name} — ${actTR}: Destek +%${supGain}, +${memGain.toLocaleString('tr-TR')} üye, Güç +${pwrGain}${isTerror ? ' (Terör baskısı altında!)' : ''}.`;
  const msgEN = `${p.name} — ${actEN}: Support +${supGain}%, +${memGain.toLocaleString()} members, Power +${pwrGain}${isTerror ? ' (Under crackdown!)' : ''}.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgBuyOutCenter(
  state: GameState,
  provId: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const p = state.provinces[provId];
  if (!p || !org.baseProvinceIds!.includes(provId)) {
    return { ok: false, msgTR: 'Bu ilde kiralık merkez yok.', msgEN: 'No rented center in this province.' };
  }
  const detail = org.baseDetails![provId];
  if (detail && detail.ownership === 'own') {
    return { ok: false, msgTR: 'Bu merkez zaten mülkümüz.', msgEN: 'You already own this center.' };
  }
  const pricing = getCenterPricingForProvince(p);
  if (org.funding < pricing.buyoutCost) {
    return {
      ok: false,
      msgTR: `${p.name} (${pricing.tierLabelTR}) merkezini satın almak için ${pricing.buyoutCost.toLocaleString('tr-TR')} $ gerekli.`,
      msgEN: `$${pricing.buyoutCost.toLocaleString()} required to buy out ${p.name} (${pricing.tierLabelEN}) center.`,
    };
  }
  org.funding -= pricing.buyoutCost;
  org.baseDetails![provId] = {
    ownership: 'own',
    rentMonthly: 0,
    establishedDay: detail?.establishedDay ?? state.day,
  };
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + 3);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `${p.name} (${pricing.tierLabelTR}) merkezinin tapusu $${pricing.buyoutCost.toLocaleString('tr-TR')} karşılığında satın alındı!`;
  const msgEN = `Purchased the deed for ${p.name} (${pricing.tierLabelEN}) center for $${pricing.buyoutCost.toLocaleString()}!`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgRecruitUnitAtCenter(
  state: GameState,
  provId: number,
  unitType: UnitType
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  if (!STATELESS_ORG_ALLOWED_UNITS.includes(unitType)) {
    return {
      ok: false,
      msgTR: 'Tarikat/Örgüt olarak tank, topçu, hava veya deniz birimi üretilemez! Sadece hafif piyade birimleri kurulabilir.',
      msgEN: 'Heavy armor, artillery, air, and naval units are locked until you found a nation! Only light infantry is allowed.',
    };
  }
  const p = state.provinces[provId];
  if (!p) return { ok: false, msgTR: 'İl bulunamadı.', msgEN: 'Province not found.' };
  const isBase = Boolean(org.baseProvinceIds?.includes(provId));
  const isOwned = p.owner === org.orgId || p.occupiedBy === org.orgId;
  if (!isBase && !isOwned) {
    return {
      ok: false,
      msgTR: 'Bu ilde asker basmak için önce Tarikat/Örgüt Merkezi kurmalısın!',
      msgEN: 'Establish a Sect/Org Center in this province first to recruit units!',
    };
  }
  const centerInfo = org.baseDetails?.[provId];
  if (isBase && !isOwned && centerInfo?.readyDay !== undefined && centerInfo.readyDay > state.day) {
    const rem = centerInfo.readyDay - state.day;
    return {
      ok: false,
      msgTR: `${p.name} merkezi henüz kurulum aşamasında (${rem} gün kaldı).`,
      msgEN: `${p.name} center is still being set up (${rem} day(s) left).`,
    };
  }
  const localPower = getProvinceOrgLocalPower(state, provId);
  if (localPower < ORG_MIN_RECRUIT_LOCAL_POWER) {
    return {
      ok: false,
      msgTR: `${p.name} ilinde ordu kurmak için yerel örgüt gücü en az %${ORG_MIN_RECRUIT_LOCAL_POWER} olmalı! (Mevcut: %${localPower})`,
      msgEN: `Local org power in ${p.name} must be at least ${ORG_MIN_RECRUIT_LOCAL_POWER}% to raise troops! (Current: ${localPower}%)`,
    };
  }

  const lt = unitType as 'militia' | 'infantry' | 'mg_infantry';
  const spec = ORG_LIGHT_UNIT_SPECS[lt];
  const reqGear = ORG_UNIT_GEAR_REQ[lt];

  if (org.funding < spec.cost) {
    return {
      ok: false,
      msgTR: `${spec.nameTR} için ${spec.cost.toLocaleString('tr-TR')} $ gerekli.`,
      msgEN: `$${spec.cost.toLocaleString()} required for ${spec.nameEN}.`,
    };
  }

  // Enforce combat-eligible member pool cap
  const pool = computeOrgCombatManpower(state);
  if (pool.available < spec.mp) {
    return {
      ok: false,
      msgTR: `Savaşabilir üye sayısı yetersiz! (${spec.mp.toLocaleString('tr-TR')} gerekli, Kalan: ${pool.available.toLocaleString('tr-TR')})`,
      msgEN: `Insufficient combat-eligible members! (${spec.mp.toLocaleString()} needed, Available: ${pool.available.toLocaleString()})`,
    };
  }

  // Enforce infantry weapon & equipment stock
  const stock = org.equipmentStock!;
  for (const eq of ORG_EQUIPMENT_CATALOG) {
    const need = reqGear[eq.key];
    if (need > 0 && (stock[eq.key] || 0) < need) {
      return {
        ok: false,
        msgTR: `Eksik teçhizat: ${eq.nameTR} (${need} gerekli, Stok: ${stock[eq.key] || 0}). Önce para ile temin et!`,
        msgEN: `Missing gear: ${eq.nameEN} (${need} needed, Stock: ${stock[eq.key] || 0}). Purchase it first!`,
      };
    }
  }

  org.funding -= spec.cost;
  org.militants = Math.max(0, org.militants - Math.min(org.militants, spec.militants));
  for (const eq of ORG_EQUIPMENT_CATALOG) {
    stock[eq.key] = Math.max(0, (stock[eq.key] || 0) - reqGear[eq.key]);
  }
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  const uId = `ARMY_ORG_CTR_${state.day}_${Math.floor(Math.random() * 99999)}`;
  state.armies[uId] = {
    id: uId,
    name: `${org.name} ${spec.nameTR}`,
    ownerId: org.orgId,
    provinceId: provId,
    targetProvinceId: null,
    moveProgress: 0,
    stance: 'defend',
    unitType: lt,
    manpower: spec.mp,
    morale: Math.min(100, Math.max(66, org.morale + spec.moraleBonus)),
    supply: 100,
    experience: lt === 'mg_infantry' ? 36 : lt === 'infantry' ? 28 : 20,
    generalId: null,
    isRebelMilitia: lt === 'militia',
  };

  const msgTR = `${p.name} merkezinde ${spec.nameTR} (${spec.mp.toLocaleString('tr-TR')} asker) teçhizatlandırılarak kuruldu.`;
  const msgEN = `Equipped and recruited ${spec.nameEN} (${spec.mp.toLocaleString()} troops) at ${p.name} center.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export const ORG_MIN_RECRUIT_LOCAL_POWER = 40;

export function getProvinceOrgLocalPower(state: GameState, provId: number): number {
  const org = state.statelessOrg;
  if (!org || !org.active) return 0;
  const p = state.provinces[provId];
  if (!p) return 0;
  if (p.owner === org.orgId || p.occupiedBy === org.orgId) return 100;
  const detail = org.baseDetails?.[provId];
  if (!detail) return 0;
  return Math.max(0, Math.min(100, Math.round(detail.localSupport ?? 12)));
}

export function getMainHqCostAndDays(
  prov: Province | undefined,
  level = 1
): { cost: number; days: number; commanderCapacity: number } {
  const rent = prov ? getCenterPricingForProvince(prov).rentCost : 900;
  const isMajor = rent >= 1200;
  const isMedium = !isMajor && rent >= 800;
  const baseCost = isMajor ? 7200 : isMedium ? 5600 : 4200;
  const baseDays = isMajor ? 21 : isMedium ? 16 : 12;
  if (level <= 1) return { cost: baseCost, days: baseDays, commanderCapacity: 3 };
  if (level === 2) return { cost: Math.round(baseCost * 0.72), days: 12, commanderCapacity: 5 };
  return { cost: Math.round(baseCost * 1.15), days: 15, commanderCapacity: 7 };
}

export function ensureLeaderHasSafeHq(state: GameState, triggerCountryId?: string): boolean {
  const org = state.statelessOrg;
  if (!org || !org.active) return false;
  ensureOrgFields(org);
  const hqIds = org.mainHqProvinceIds || [];
  const details = org.mainHqDetails || {};

  // Update compromised flags based on terror designations
  for (const pid of hqIds) {
    const p = state.provinces[pid];
    if (p && details[pid]) {
      details[pid].compromised = isDesignatedTerrorByCountry(state, p.owner);
    }
  }

  const readySafeHqs = hqIds
    .filter((pid) => {
      const p = state.provinces[pid];
      const d = details[pid];
      if (!p || !d) return false;
      return d.readyDay <= state.day && !isDesignatedTerrorByCountry(state, p.owner);
    })
    .sort((a, b) => (details[b]?.level || 1) - (details[a]?.level || 1));

  const curPid = org.leaderLocationProvinceId;
  const curProv = curPid != null ? state.provinces[curPid] : undefined;
  const curIsTerror = Boolean(curProv && isDesignatedTerrorByCountry(state, curProv.owner));
  const curIsValidBase = Boolean(
    curPid != null &&
      (hqIds.includes(curPid) || (org.baseProvinceIds || []).includes(curPid)) &&
      !curIsTerror
  );
  const curIsHq = Boolean(curPid != null && hqIds.includes(curPid) && details[curPid]?.readyDay <= state.day);

  // If leader is at a compromised HQ/province or idle/missing, relocate immediately to safest HQ
  if (curIsTerror || !curIsValidBase || (!curIsHq && readySafeHqs.length > 0)) {
    const oldName = curProv?.name || '';
    const oldCountry = curProv ? state.countries[curProv.owner]?.nameTR || curProv.owner : triggerCountryId || '';
    if (readySafeHqs.length > 0) {
      const destPid = readySafeHqs[0];
      const destProv = state.provinces[destPid];
      org.leaderLocationProvinceId = destPid;
      if (curIsTerror && oldName && destPid !== curPid) {
        const msgTR = `ACİL TAHLİYE: ${oldCountry} örgütümüzü terör örgütü ilan etti! Lider, ${oldName} binasından kaçarak güvenli ${destProv?.name || destPid} Ana Binasına geçti.`;
        const msgEN = `EMERGENCY EVACUATION: ${oldCountry} designated us a terrorist group! Leader fled ${oldName} compound to safe ${destProv?.name || destPid} Main HQ.`;
        logOrg(org, state.day, msgTR, msgEN);
        state.news.unshift({
          id: `n_org_evac_${state.day}_${destPid}`,
          day: state.day,
          dateStr: formatDayStr(state),
          countryId: org.orgId,
          category: 'crisis',
          title: `${org.name} Lideri Güvenli Binaya Kaçtı`,
          body: msgTR,
          isHeadline: true,
        });
      }
      return true;
    }
    // No safe completed Main HQ yet — fall back to a safe active center so leader is never left idle
    const safeCenter = (org.baseProvinceIds || []).find((pid) => {
      const p = state.provinces[pid];
      return p && !isDesignatedTerrorByCountry(state, p.owner);
    });
    if (safeCenter !== undefined && safeCenter !== curPid) {
      org.leaderLocationProvinceId = safeCenter;
      if (curIsTerror) {
        const destName = state.provinces[safeCenter]?.name || `#${safeCenter}`;
        logOrg(
          org,
          state.day,
          `TEHLİKE: ${oldName || oldCountry} terör baskısı nedeniyle lider geçici olarak ${destName} merkezine çekildi! Güvenli bir Ana Bina kurun.`,
          `ALERT: Due to terror crackdown in ${oldName || oldCountry}, leader fell back to ${destName} center! Build a safe Main HQ.`
        );
      }
      return true;
    }
    // Last resort: keep assigned to first known base (never null if any exists)
    if (org.leaderLocationProvinceId == null && (org.baseProvinceIds || []).length > 0) {
      org.leaderLocationProvinceId = org.baseProvinceIds![0];
    }
  }
  return false;
}

export function orgBuildMainHq(
  state: GameState,
  provId: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const p = state.provinces[provId];
  if (!p) return { ok: false, msgTR: 'İl bulunamadı.', msgEN: 'Province not found.' };
  if (!(org.baseProvinceIds || []).includes(provId)) {
    return {
      ok: false,
      msgTR: `Ana bina kurmak için önce ${p.name} ilinde bir örgüt merkezi bulunmalı.`,
      msgEN: `Establish an organization center in ${p.name} before building a Main HQ.`,
    };
  }
  if ((org.mainHqProvinceIds || []).includes(provId)) {
    return { ok: false, msgTR: `${p.name} ilinde zaten bir Ana Bina var.`, msgEN: `A Main HQ already exists in ${p.name}.` };
  }
  if (isDesignatedTerrorByCountry(state, p.owner)) {
    const cname = state.countries[p.owner]?.nameTR || p.owner;
    return {
      ok: false,
      msgTR: `${cname} örgütünüzü terör örgütü olarak görüyor; burada Ana Bina inşa edilemez!`,
      msgEN: `${cname} designated you as a terrorist group; cannot build a Main HQ there!`,
    };
  }
  const spec = getMainHqCostAndDays(p, 1);
  if (org.funding < spec.cost) {
    return {
      ok: false,
      msgTR: `Ana Bina için $${spec.cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${spec.cost.toLocaleString()} required to build a Main HQ.`,
    };
  }
  org.funding -= spec.cost;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  org.mainHqProvinceIds!.push(provId);
  org.mainHqDetails![provId] = {
    builtDay: state.day,
    readyDay: state.day + spec.days,
    level: 1,
    commanderCapacity: spec.commanderCapacity,
    compromised: false,
  };
  const labelTR = org.groupKind === 'sect' ? 'Ana Tarikat Binası' : 'Ana Örgüt Binası';
  const labelEN = org.groupKind === 'sect' ? 'Main Sect HQ' : 'Main Org HQ';
  const msgTR = `${p.name} ilinde ${labelTR} inşaatı başladı ($${spec.cost.toLocaleString('tr-TR')} · ${spec.days} gün · Lider + ${spec.commanderCapacity} komutan odası).`;
  const msgEN = `${labelEN} construction started in ${p.name} ($${spec.cost.toLocaleString()} · ${spec.days}d · Leader + ${spec.commanderCapacity} commander quarters).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgUpgradeMainHq(
  state: GameState,
  provId: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const p = state.provinces[provId];
  const d = org.mainHqDetails?.[provId];
  if (!p || !d) return { ok: false, msgTR: 'Ana Bina bulunamadı.', msgEN: 'Main HQ not found.' };
  if (d.readyDay > state.day) {
    return { ok: false, msgTR: 'Ana Bina henüz inşaat aşamasında.', msgEN: 'Main HQ is still under construction.' };
  }
  if (d.level >= 3) {
    return { ok: false, msgTR: 'Ana Bina zaten azami seviyede (Sv.3).', msgEN: 'Main HQ is already at max level (Lv.3).' };
  }
  const nextLv = d.level + 1;
  const spec = getMainHqCostAndDays(p, nextLv);
  if (org.funding < spec.cost) {
    return {
      ok: false,
      msgTR: `Sv.${nextLv} geliştirme için $${spec.cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${spec.cost.toLocaleString()} required for Lv.${nextLv} upgrade.`,
    };
  }
  org.funding -= spec.cost;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  d.level = nextLv;
  d.commanderCapacity = spec.commanderCapacity;
  d.readyDay = state.day + Math.max(5, Math.round(spec.days * 0.5));
  org.morale = Math.min(100, org.morale + 3);
  org.covertPower = Math.min(100, org.covertPower + 3);
  const msgTR = `${p.name} Ana Binası Sv.${nextLv} seviyesine genişletiliyor (${spec.commanderCapacity} komutan/general kapasitesi).`;
  const msgEN = `${p.name} Main HQ upgrading to Lv.${nextLv} (${spec.commanderCapacity} commander capacity).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgRelocateLeaderToHq(
  state: GameState,
  provId: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const p = state.provinces[provId];
  const d = org.mainHqDetails?.[provId];
  if (!p || !d || !(org.mainHqProvinceIds || []).includes(provId)) {
    return { ok: false, msgTR: 'Önce bu ilde bir Ana Bina inşa etmelisiniz.', msgEN: 'Build a Main HQ in this province first.' };
  }
  if (d.readyDay > state.day) {
    const rem = d.readyDay - state.day;
    return { ok: false, msgTR: `${p.name} Ana Binası henüz tamamlanmadı (${rem} gün kaldı).`, msgEN: `${p.name} Main HQ is not finished yet (${rem}d left).` };
  }
  if (isDesignatedTerrorByCountry(state, p.owner)) {
    return {
      ok: false,
      msgTR: `${p.name} bulunan ülke sizi terör örgütü ilan etti; lider oraya gönderilemez!`,
      msgEN: `The country holding ${p.name} designated you a terrorist group; leader cannot move there!`,
    };
  }
  org.leaderLocationProvinceId = provId;
  const msgTR = `Lider ve yakın komutan heyeti ${p.name} Ana Binasına yerleşti.`;
  const msgEN = `Leader and inner circle relocated to ${p.name} Main HQ.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgLaunchUprising(state: GameState, explicitProvId?: number): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const rec = org.recognition ?? 12;
  const pwr = org.orgPower ?? 15;
  if (rec < ORG_UPRISING_MIN_RECOGNITION || pwr < ORG_UPRISING_MIN_POWER) {
    return {
      ok: false,
      msgTR: `Halk henüz hareketi yeterince tanımıyor! Gerekli: Tanınırlık %${ORG_UPRISING_MIN_RECOGNITION} (Mevcut: %${Math.round(rec)}) ve Güç %${ORG_UPRISING_MIN_POWER} (Mevcut: %${Math.round(pwr)}).`,
      msgEN: `The public does not yet know your movement! Required: Recognition ${ORG_UPRISING_MIN_RECOGNITION}% (${Math.round(rec)}%) and Power ${ORG_UPRISING_MIN_POWER}% (${Math.round(pwr)}%).`,
    };
  }
  const targetId = explicitProvId ?? org.targetProvinceId;
  if (targetId == null || !state.provinces[targetId]) {
    return { ok: false, msgTR: 'Önce haritadan bir hedef vilayet seç!', msgEN: 'Select a target province first!' };
  }
  const targetProv = state.provinces[targetId];
  const hostId = targetProv.owner;
  const hostC = state.countries[hostId];
  const orgC = state.countries[org.orgId];
  if (!hostC || !orgC || hostId === org.orgId || hostId.startsWith('REB_')) {
    return { ok: false, msgTR: 'Geçersiz hedef ülke.', msgEN: 'Invalid target country.' };
  }
  if (org.funding < 1500) {
    return { ok: false, msgTR: 'Halk ayaklanması örgütlemek için en az 1.500 $ gerekli.', msgEN: 'At least $1,500 required to spark a popular uprising.' };
  }

  org.funding -= 1500;
  orgC.economy.treasury = org.funding;

  const rebId = `REB_UPR_${hostId}_${state.day}`;
  const clonedHost: Country = JSON.parse(JSON.stringify(hostC));
  state.countries[rebId] = {
    ...clonedHost,
    id: rebId,
    iso2: 'RB',
    iso3: rebId,
    nameTR: `${targetProv.name} Halk İsyancıları`,
    nameEN: `${targetProv.name} Popular Rebels`,
    customName: `${targetProv.name} Halk İsyancıları`,
    color: '#dc2626',
    isPlayer: false,
    isStatelessOrg: false,
    isOppositionMode: false,
    isExileMode: false,
    capital: targetProv.name,
    population: Math.max(25000, Math.round((targetProv.population || 50000) * 0.4)),
    stability: 45,
    legitimacy: 40,
    relations: {
      [hostId]: {
        score: -95,
        atWar: true,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      },
      [org.orgId]: {
        score: 35,
        atWar: false,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: true,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      },
    },
    economy: {
      ...clonedHost.economy,
      treasury: 6000,
      debt: 0,
    },
  };
  hostC.relations[rebId] = {
    score: -95,
    atWar: true,
    embargo: false,
    truceUntilDay: 0,
    allianceUntilDay: 0,
    nonAggressionUntilDay: 0,
    militaryAccess: false,
    casusBelliUntilDay: 0,
    lastEnvoyDay: -999,
  };
  orgC.relations[rebId] = {
    score: 35,
    atWar: false,
    embargo: false,
    truceUntilDay: 0,
    allianceUntilDay: 0,
    nonAggressionUntilDay: 0,
    militaryAccess: true,
    casusBelliUntilDay: 0,
    lastEnvoyDay: -999,
  };

  targetProv.unrest = Math.min(100, (targetProv.unrest || 20) + 55);
  targetProv.loyalty = Math.max(5, (targetProv.loyalty || 50) - 45);
  const rebMp = Math.max(4500, Math.min(14000, Math.round(5200 + rec * 45 + org.followers * 0.03)));
  const rebUnitId = `ARMY_REB_UPR_${state.day}_${Math.floor(Math.random() * 999)}`;
  state.armies[rebUnitId] = {
    id: rebUnitId,
    name: `${targetProv.name} İsyancı Halk Milisi`,
    ownerId: rebId,
    provinceId: targetProv.id,
    targetProvinceId: null,
    moveProgress: 0,
    stance: 'defend',
    unitType: 'militia',
    manpower: rebMp,
    morale: 76,
    supply: 100,
    experience: 18,
    generalId: null,
    isRebelMilitia: true,
  };

  const rebWarId = `WAR_REB_UPR_${state.day}_${hostId}`;
  state.wars[rebWarId] = {
    id: rebWarId,
    name: `${targetProv.name} Halk Ayaklanması`,
    attackers: [rebId],
    defenders: [hostId],
    warScore: 5,
    startDay: state.day,
    attackerBattlesWon: 0,
    defenderBattlesWon: 0,
    isCivilWar: true,
    targetCountryId: hostId,
  };

  if (!org.baseProvinceIds!.includes(targetProv.id)) {
    const uprPricing = getCenterPricingForProvince(targetProv);
    org.baseProvinceIds!.push(targetProv.id);
    org.baseDetails![targetProv.id] = {
      ownership: 'rent',
      rentMonthly: uprPricing.monthlyRent,
      establishedDay: state.day,
    };
  }

  org.uprisingStartedDay = state.day;
  org.uprisingProvinceId = targetProv.id;
  org.targetProvinceId = targetProv.id;
  org.rebelFactionId = rebId;
  org.rebelWarId = rebWarId;
  org.morale = Math.min(100, org.morale + 5);
  syncOrgCanFoundStatus(state);

  state.news.unshift({
    id: `n_uprising_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'war',
    isHeadline: true,
    title: `${targetProv.name} Bölgesinde Halk Ayaklandı!`,
    body: `${hostC.nameTR} ordusuna karşı halk sokaklara döküldü (${rebMp.toLocaleString('tr-TR')} milis). Hareketiniz bu bölgede merkezini kurdu; güçlenip doğru anda bölgeyi ele geçirebilirsiniz.`,
    countryId: rebId,
  });

  const msgTR = `${targetProv.name} ilinde halk ayaklanması başladı (${rebMp.toLocaleString('tr-TR')} isyancı ${hostC.nameTR} ordusuyla savaşıyor)!`;
  const msgEN = `Popular uprising ignited in ${targetProv.name} (${rebMp.toLocaleString()} citizens fighting ${hostC.nameEN})!`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgInterveneAndSeize(
  state: GameState,
  explicitProvId?: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const targetId = explicitProvId ?? org.uprisingProvinceId ?? org.targetProvinceId;
  if (targetId == null || !state.provinces[targetId]) {
    return { ok: false, msgTR: 'Önce haritadan bir hedef vilayet seç!', msgEN: 'Select a target province first!' };
  }
  const targetProv = state.provinces[targetId];
  const hostId = org.hostCountryId;
  const hostC = state.countries[hostId];
  const orgC = state.countries[org.orgId];
  if (!hostC || !orgC) {
    return { ok: false, msgTR: 'Geçersiz hedef ülke.', msgEN: 'Invalid target country.' };
  }
  const existingOrgArmies = Object.values(state.armies).filter((a) => a.ownerId === org.orgId);
  const pool = computeOrgCombatManpower(state);
  if (existingOrgArmies.length === 0 && pool.available < 2500) {
    return {
      ok: false,
      msgTR: `Müdahale için en az 2.500 savaşabilir üye veya hazır bir piyade birliği gerekli! (Kalan: ${pool.available.toLocaleString('tr-TR')})`,
      msgEN: `At least 2,500 eligible members or an active unit required! (Available: ${pool.available.toLocaleString()})`,
    };
  }

  if (pool.available >= 2500 && org.militants >= 2500) {
    const deploy = Math.min(pool.available, org.militants, 4500);
    org.militants -= deploy;
    const uId = `ARMY_ORG_INT_${state.day}_${Math.floor(Math.random() * 9999)}`;
    state.armies[uId] = {
      id: uId,
      name: `${org.name} Öncü Piyadesi`,
      ownerId: org.orgId,
      provinceId: targetProv.id,
      targetProvinceId: null,
      moveProgress: 0,
      stance: 'attack',
      unitType: 'infantry',
      manpower: deploy,
      morale: Math.max(72, org.morale),
      supply: 100,
      experience: 34,
      generalId: null,
      isRebelMilitia: false,
    };
  }

  if (targetProv.owner !== org.orgId) {
    targetProv.occupiedBy = org.orgId;
    targetProv.occupationProgress = 100;
    targetProv.loyalty = Math.max(55, targetProv.loyalty || 55);
  }

  if (!org.activeWarId || !state.wars[org.activeWarId]) {
    const warId = `WAR_ORG_${state.day}_${hostId}`;
    state.wars[warId] = {
      id: warId,
      name: `${org.name} Kurtuluş Savaşı`,
      attackers: [org.orgId],
      defenders: [hostId],
      warScore: 15,
      startDay: state.day,
      attackerBattlesWon: 0,
      defenderBattlesWon: 0,
      isCivilWar: false,
      isFactionCivilWar: true,
      targetCountryId: hostId,
    };
    org.activeWarId = warId;
  }

  orgC.relations[hostId] = {
    ...(orgC.relations[hostId] || {
      score: -95,
      embargo: false,
      truceUntilDay: 0,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      casusBelliUntilDay: 0,
      lastEnvoyDay: -999,
    }),
    score: -95,
    atWar: true,
  };
  hostC.relations[org.orgId] = {
    ...(hostC.relations[org.orgId] || {
      score: -95,
      embargo: false,
      truceUntilDay: 0,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      casusBelliUntilDay: 0,
      lastEnvoyDay: -999,
    }),
    score: -95,
    atWar: true,
  };

  org.inWarWithHostId = hostId;
  org.targetProvinceId = targetProv.id;
  syncOrgCanFoundStatus(state);

  state.news.unshift({
    id: `n_org_int_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'war',
    isHeadline: true,
    title: `${org.name} Çatışmaya Girdi: ${targetProv.name}!`,
    body: `Örgüt birlikleri ${targetProv.name} iline girerek ${hostC.nameTR} ordusuna karşı bağımsız cephe açtı.`,
    countryId: org.orgId,
  });

  const msgTR = `${org.name} birlikleri ${targetProv.name} bölgesine girip kontrolü ele almaya başladı!`;
  const msgEN = `${org.name} forces entered ${targetProv.name} and opened an independent front against ${hostC.nameEN}!`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgReinforceFront(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const owned = getOwnedProvsForOrg(state, org.orgId);
  const centerProv = (org.baseProvinceIds || []).map((id) => state.provinces[id]).find(Boolean);
  const deployProv = owned[0] || centerProv || (org.uprisingProvinceId != null ? state.provinces[org.uprisingProvinceId] : undefined);
  if (!deployProv) return { ok: false, msgTR: 'Önce bir merkez kur veya vilayet ele geçir.', msgEN: 'Establish a center or seize a province first.' };
  const pool = computeOrgCombatManpower(state);
  if (pool.available < 1500) {
    return {
      ok: false,
      msgTR: `Savaşabilir üye yetersiz (Kalan: ${pool.available.toLocaleString('tr-TR')}).`,
      msgEN: `Insufficient eligible members (Available: ${pool.available.toLocaleString()}).`,
    };
  }

  const send = Math.min(pool.available, Math.max(1500, org.militants), 4000);
  org.militants = Math.max(0, org.militants - Math.min(org.militants, send));
  const uId = `ARMY_ORG_REINF_${state.day}_${Math.floor(Math.random() * 999)}`;
  state.armies[uId] = {
    id: uId,
    name: `${org.name} Takviye Birliği`,
    ownerId: org.orgId,
    provinceId: deployProv.id,
    targetProvinceId: null,
    moveProgress: 0,
    stance: 'defend',
    unitType: 'infantry',
    manpower: send,
    morale: Math.max(68, org.morale),
    supply: 100,
    experience: 28,
    generalId: null,
  };
  const msgTR = `${deployProv.name} cephesine ${send.toLocaleString('tr-TR')} kişilik takviye birliği konuşlandı.`;
  const msgEN = `Deployed ${send.toLocaleString()} reinforcements to ${deployProv.name}.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export interface FoundNationOpts {
  name: string;
  religionId: string;
  government: GovernmentType;
  color: string;
  capitalProvinceId: number;
  endActiveWar?: boolean;
}

export function foundNationFromOrg(
  state: GameState,
  opts: FoundNationOpts
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Kurulacak hareket yok.', msgEN: 'No active movement to found from.' };

  const controlled = getOwnedProvsForOrg(state, org.orgId);
  for (const p of Object.values(state.provinces)) {
    if (p.occupiedBy === org.orgId) {
      p.owner = org.orgId;
      p.occupiedBy = null;
      p.occupationProgress = 0;
      if (!controlled.some((x) => x.id === p.id)) controlled.push(p);
    }
  }
  if (controlled.length === 0) {
    return {
      ok: false,
      msgTR: 'Devlet kurmak için en az 1 vilayeti ele geçirmelisin!',
      msgEN: 'You must control at least 1 province to found a nation!',
    };
  }

  const orgC = state.countries[org.orgId];
  if (!orgC) return { ok: false, msgTR: 'Örgüt kaydı bulunamadı.', msgEN: 'Organization record missing.' };

  const cleanName = opts.name.trim() || org.name;
  const relObj = RELIGIONS.find((r) => r.id === (opts.religionId || org.religionId));
  const capProv = controlled.find((p) => p.id === opts.capitalProvinceId) || controlled[0];

  orgC.isStatelessOrg = false;
  orgC.nameTR = cleanName;
  orgC.nameEN = cleanName;
  orgC.customName = cleanName;
  orgC.partyName = `${cleanName} İktidar Hareketi`;
  orgC.religionId = relObj ? relObj.id : orgC.religionId;
  orgC.government = opts.government;
  orgC.color = opts.color || org.color;
  orgC.capital = capProv.name;
  orgC.legitimacy = 68;
  orgC.stability = 72;
  orgC.initialProvinceCount = controlled.length;
  orgC.population = controlled.reduce((sum, p) => sum + (p.population || 0), 0) || 120000;
  orgC.areaKm2 = controlled.length * 14000;
  orgC.economy.treasury = Math.max(orgC.economy.treasury, Math.round(org.funding + 25000));
  orgC.economy.debt = 0;

  for (const p of controlled) {
    p.isCapital = p.id === capProv.id;
    p.loyalty = Math.max(p.loyalty || 50, 74);
    p.unrest = Math.min(p.unrest || 20, 12);
    p.religionId = orgC.religionId;
  }

  const leader = state.characters[orgC.leaderId];
  if (leader) {
    leader.religionId = orgC.religionId;
  }

  if (opts.endActiveWar !== false && org.activeWarId && state.wars[org.activeWarId]) {
    const war = state.wars[org.activeWarId];
    for (const defId of war.defenders) {
      const defC = state.countries[defId];
      if (defC && defC.relations[org.orgId]) {
        defC.relations[org.orgId] = {
          ...defC.relations[org.orgId],
          atWar: false,
          truceUntilDay: state.day + 365 * 2,
          score: -35,
        };
      }
      if (orgC.relations[defId]) {
        orgC.relations[defId] = {
          ...orgC.relations[defId],
          atWar: false,
          truceUntilDay: state.day + 365 * 2,
          score: -35,
        };
      }
    }
    delete state.wars[org.activeWarId];
  }

  const initBudget = computeMonthlyBudget(state, orgC);
  orgC.economy.monthlyIncome = initBudget.income;
  orgC.economy.monthlyExpense = initBudget.expense;

  org.active = false;
  org.foundedCountryId = org.orgId;
  org.activeWarId = null;
  org.inWarWithHostId = null;

  recomputeGlobalRanks(state);

  state.news.unshift({
    id: `n_founded_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'politics',
    isHeadline: true,
    title: `Tarihi İlan: ${cleanName} Kuruldu!`,
    body: `${leader?.name || 'Lider'} önderliğindeki ${org.name}, zaferini ilan ederek ${capProv.name} başkentli yeni bir egemen devlet kurdu!`,
    countryId: org.orgId,
  });

  state.historyLog.push({
    day: state.day,
    dateStr: formatDayStr(state),
    eventTitle: `${cleanName} Devleti Kuruldu`,
    provinceCount: controlled.length,
    treasury: orgC.economy.treasury,
    stability: orgC.stability,
  });

  return {
    ok: true,
    msgTR: `${cleanName} resmen kuruldu! Artık tam yetkili bir devlet liderisin.`,
    msgEN: `${cleanName} has been officially founded! You are now a sovereign head of state.`,
  };
}

export function orgUpdateProfile(
  state: GameState,
  patch: {
    name?: string;
    bio?: string;
    doctrine?: OrgDoctrineId;
    religionId?: string;
    color?: string;
  }
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const orgC = state.countries[org.orgId];

  if (patch.name && patch.name.trim()) {
    org.name = patch.name.trim().slice(0, 48);
    if (orgC) {
      orgC.nameTR = org.name;
      orgC.nameEN = org.name;
      orgC.customName = org.name;
      orgC.partyName = org.name;
    }
  }
  if (typeof patch.bio === 'string') {
    org.bio = patch.bio.trim().slice(0, 300);
  }
  if (patch.doctrine && ORG_DOCTRINES.some((d) => d.id === patch.doctrine)) {
    org.doctrine = patch.doctrine;
  }
  if (patch.religionId && RELIGIONS.some((r) => r.id === patch.religionId)) {
    org.religionId = patch.religionId;
    if (orgC) {
      orgC.religionId = patch.religionId;
      const leader = state.characters[orgC.leaderId];
      if (leader) leader.religionId = patch.religionId;
    }
  }
  if (patch.color && /^#[0-9a-fA-F]{6}$/.test(patch.color)) {
    org.color = patch.color;
    if (orgC) orgC.color = patch.color;
  }

  const msgTR = 'Örgüt profili ve ilkeleri güncellendi.';
  const msgEN = 'Organization profile and doctrine updated.';
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgOpenSmugglingRoute(
  state: GameState,
  routeId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const tpl = SMUGGLING_ROUTE_CATALOG.find((r) => r.id === routeId);
  if (!tpl) return { ok: false, msgTR: 'Hat bulunamadı.', msgEN: 'Route not found.' };
  if (org.smugglingRoutes!.some((r) => r.id === routeId)) {
    return { ok: false, msgTR: 'Bu karaborsa hattı zaten açık.', msgEN: 'This black-market route is already active.' };
  }
  if (org.funding < tpl.openCost) {
    return {
      ok: false,
      msgTR: `${tpl.nameTR} için $${tpl.openCost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${tpl.openCost.toLocaleString()} required to open ${tpl.nameEN}.`,
    };
  }
  org.funding -= tpl.openCost;
  org.smugglingRoutes!.push({
    id: tpl.id,
    nameTR: tpl.nameTR,
    nameEN: tpl.nameEN,
    level: 1,
    monthlyIncome: tpl.baseIncome,
    heatPerMonth: tpl.heatPerMonth,
    partnerGroupId: null,
  });
  org.heat = Math.min(100, (org.heat ?? 10) + 4);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `${tpl.nameTR} açıldı (-$${tpl.openCost.toLocaleString('tr-TR')}, +$${tpl.baseIncome.toLocaleString('tr-TR')}/ay).`;
  const msgEN = `${tpl.nameEN} opened (-$${tpl.openCost.toLocaleString()}, +$${tpl.baseIncome.toLocaleString()}/mo).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgUpgradeSmugglingRoute(
  state: GameState,
  routeId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const tpl = SMUGGLING_ROUTE_CATALOG.find((r) => r.id === routeId);
  const rt = org.smugglingRoutes!.find((r) => r.id === routeId);
  if (!tpl || !rt) return { ok: false, msgTR: 'Aktif hat bulunamadı.', msgEN: 'Active route not found.' };
  if (rt.level >= 5) return { ok: false, msgTR: 'Hat maksimum seviyede (Sv.5).', msgEN: 'Route is already at max level (Lv.5).' };
  const cost = Math.round(tpl.upgradeBaseCost * rt.level);
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yükseltme için $${cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${cost.toLocaleString()} required to upgrade.`,
    };
  }
  org.funding -= cost;
  rt.level += 1;
  rt.monthlyIncome = Math.round(tpl.baseIncome * (1 + (rt.level - 1) * 0.65));
  rt.heatPerMonth = Math.round(tpl.heatPerMonth + (rt.level - 1) * 2);
  org.heat = Math.min(100, (org.heat ?? 10) + 3);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `${rt.nameTR} Sv.${rt.level} oldu (+$${rt.monthlyIncome.toLocaleString('tr-TR')}/ay, -$${cost.toLocaleString('tr-TR')}).`;
  const msgEN = `${rt.nameEN} upgraded to Lv.${rt.level} (+$${rt.monthlyIncome.toLocaleString()}/mo, -$${cost.toLocaleString()}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCloseSmugglingRoute(
  state: GameState,
  routeId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const idx = org.smugglingRoutes!.findIndex((r) => r.id === routeId);
  if (idx < 0) return { ok: false, msgTR: 'Hat bulunamadı.', msgEN: 'Route not found.' };
  const removed = org.smugglingRoutes!.splice(idx, 1)[0];
  org.heat = Math.max(0, (org.heat ?? 10) - 5);
  const msgTR = `${removed.nameTR} kapatıldı (Dikkat -5).`;
  const msgEN = `${removed.nameEN} shut down (Heat -5).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgAssignRoutePartner(
  state: GameState,
  routeId: string,
  partnerGroupId: string | null
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const rt = org.smugglingRoutes!.find((r) => r.id === routeId);
  if (!rt) return { ok: false, msgTR: 'Hat bulunamadı.', msgEN: 'Route not found.' };
  if (partnerGroupId && org.orgRelations?.[partnerGroupId]?.status !== 'ally') {
    return {
      ok: false,
      msgTR: 'Ortaklık için önce ilgili örgütle ittifak kurmalısın!',
      msgEN: 'Form an alliance with that organization first!',
    };
  }
  rt.partnerGroupId = partnerGroupId || null;
  const grpName = partnerGroupId ? state.armedGroups?.[partnerGroupId]?.name || partnerGroupId : '';
  const msgTR = partnerGroupId
    ? `${rt.nameTR} için ${grpName} ile ortaklık kuruldu (+%25 gelir).`
    : `${rt.nameTR} ortaklığı sonlandırıldı.`;
  const msgEN = partnerGroupId
    ? `Partnered with ${grpName} on ${rt.nameEN} (+25% yield).`
    : `Ended partner sharing on ${rt.nameEN}.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgMeetGroup(
  state: GameState,
  groupId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const grp = state.armedGroups?.[groupId];
  const rel = org.orgRelations?.[groupId];
  if (!grp || !rel) return { ok: false, msgTR: 'Örgüt bulunamadı.', msgEN: 'Organization not found.' };
  const wait = 10 - (state.day - rel.lastMeetDay);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `${grp.name} lideriyle yeniden görüşmek için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) before meeting ${grp.name} again.`,
    };
  }
  rel.lastMeetDay = state.day;
  const gain = 10 + Math.round(Math.random() * 6);
  rel.score = Math.min(100, rel.score + gain);
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + 1);
  const msgTR = `${grp.name} (${grp.leader.name}) ile gizli görüşme yapıldı: İlişki +${gain} (${rel.score}).`;
  const msgEN = `Met with ${grp.name} (${grp.leader.name}): Relation +${gain} (${rel.score}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgGiftGroup(
  state: GameState,
  groupId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const grp = state.armedGroups?.[groupId];
  const rel = org.orgRelations?.[groupId];
  if (!grp || !rel) return { ok: false, msgTR: 'Örgüt bulunamadı.', msgEN: 'Organization not found.' };
  const cost = 600;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Hediye/destek paketi için $${cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${cost.toLocaleString()} required for gift package.`,
    };
  }
  org.funding -= cost;
  rel.score = Math.min(100, rel.score + 16);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `${grp.name} liderliğine $${cost.toLocaleString('tr-TR')} gönderildi (İlişki +16 -> ${rel.score}).`;
  const msgEN = `Sent $${cost.toLocaleString()} gift to ${grp.name} (Relation +16 -> ${rel.score}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgSetGroupRelation(
  state: GameState,
  groupId: string,
  status: 'neutral' | 'pact' | 'ally' | 'rival'
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const grp = state.armedGroups?.[groupId];
  const rel = org.orgRelations?.[groupId];
  if (!grp || !rel) return { ok: false, msgTR: 'Örgüt bulunamadı.', msgEN: 'Organization not found.' };

  if (status === 'pact' && rel.score < 20) {
    return {
      ok: false,
      msgTR: `Pakt için en az +20 ilişki gerekli (Mevcut: ${rel.score}).`,
      msgEN: `Relation +20 required for a pact (Current: ${rel.score}).`,
    };
  }
  if (status === 'ally' && rel.score < 45) {
    return {
      ok: false,
      msgTR: `İttifak için en az +45 ilişki gerekli (Mevcut: ${rel.score}).`,
      msgEN: `Relation +45 required for an alliance (Current: ${rel.score}).`,
    };
  }
  rel.status = status;
  if (status === 'rival') {
    rel.score = Math.min(rel.score, -45);
    // Clear any smuggling partnership with new rival
    for (const rt of org.smugglingRoutes || []) {
      if (rt.partnerGroupId === groupId) rt.partnerGroupId = null;
    }
    const msgTR = `${grp.name} düşman / rakip ilan edildi!`;
    const msgEN = `Declared rivalry/hostility against ${grp.name}!`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  if (status === 'ally') {
    org.orgPower = Math.min(100, (org.orgPower ?? 15) + 4);
    const msgTR = `${grp.name} ile gizli ittifak kuruldu! (Örgüt Gücü +4)`;
    const msgEN = `Formed covert alliance with ${grp.name}! (Org Power +4)`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  if (status === 'pact') {
    const msgTR = `${grp.name} ile saldırmazlık ve bilgi paktı imzalandı.`;
    const msgEN = `Signed non-aggression & intel pact with ${grp.name}.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  const msgTR = `${grp.name} ile ilişkiler tarafsız seviyeye çekildi.`;
  const msgEN = `Relations with ${grp.name} reset to neutral.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgRequestGroupSupport(
  state: GameState,
  groupId: string,
  kind: 'cash' | 'gear'
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const grp = state.armedGroups?.[groupId];
  const rel = org.orgRelations?.[groupId];
  if (!grp || !rel) return { ok: false, msgTR: 'Örgüt bulunamadı.', msgEN: 'Organization not found.' };
  if (rel.status === 'rival') {
    return { ok: false, msgTR: 'Rakip örgütten destek istenemez.', msgEN: 'Cannot request aid from a rival.' };
  }
  const needScore = rel.status === 'ally' ? 25 : 35;
  if (rel.score < needScore) {
    return {
      ok: false,
      msgTR: `Destek için en az +${needScore} ilişki şart (Mevcut: ${rel.score}).`,
      msgEN: `Relation +${needScore} required to request support (Current: ${rel.score}).`,
    };
  }
  if (state.day - rel.lastMeetDay < 0) rel.lastMeetDay = -999;
  const cdKey = `sup_${groupId}`;
  const lastSup = org.lastCovertDay?.[cdKey] ?? -999;
  const wait = 30 - (state.day - lastSup);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `${grp.name} yeni destek için ${wait} gün bekletiyor.`,
      msgEN: `${grp.name} requires ${wait} more day(s) before another aid shipment.`,
    };
  }
  org.lastCovertDay![cdKey] = state.day;
  rel.supportReceived += 1;
  rel.score = Math.max(-100, rel.score - 8);
  org.heat = Math.min(100, (org.heat ?? 10) + 5);

  if (kind === 'cash') {
    const amount = rel.status === 'ally' ? 3200 : 1850;
    org.funding += amount;
    const orgC = state.countries[org.orgId];
    if (orgC) orgC.economy.treasury = org.funding;
    const msgTR = `${grp.name} maddi destek yolladı: +$${amount.toLocaleString('tr-TR')} (İlişki -8, Dikkat +5).`;
    const msgEN = `${grp.name} wired financial aid: +$${amount.toLocaleString()} (Relation -8, Heat +5).`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }

  const rifles = rel.status === 'ally' ? 50 : 25;
  const ammo = rel.status === 'ally' ? 20 : 10;
  org.equipmentStock!.rifles += rifles;
  org.equipmentStock!.ammoCrates += ammo;
  const msgTR = `${grp.name} teçhizat yolladı: +${rifles} Tüfek, +${ammo} Mühimmat (İlişki -8, Dikkat +5).`;
  const msgEN = `${grp.name} shipped gear: +${rifles} Rifles, +${ammo} Ammo Crates (Relation -8, Heat +5).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCovertOp(
  state: GameState,
  kind: OrgCovertOpKind,
  targetGroupId?: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const def = ORG_COVERT_OPS_CATALOG.find((o) => o.kind === kind);
  if (!def) return { ok: false, msgTR: 'Geçersiz operasyon.', msgEN: 'Invalid operation.' };

  const last = org.lastCovertDay?.[kind] ?? -999;
  const wait = def.cooldownDays - (state.day - last);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `"${def.nameTR}" için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) before repeating "${def.nameEN}".`,
    };
  }
  if (org.funding < def.cost) {
    return {
      ok: false,
      msgTR: `${def.nameTR} için $${def.cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${def.cost.toLocaleString()} required for ${def.nameEN}.`,
    };
  }
  if (def.needsTargetGroup && (!targetGroupId || !state.armedGroups?.[targetGroupId])) {
    return {
      ok: false,
      msgTR: 'Önce hedef alınacak bir örgüt seç!',
      msgEN: 'Select a target organization first!',
    };
  }

  org.funding -= def.cost;
  org.lastCovertDay![kind] = state.day;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  const chance = Math.min(96, Math.max(20, def.baseSuccess + Math.round((org.covertPower - 50) * 0.45)));
  const roll = Math.random() * 100;
  const success = roll <= chance;

  org.heat = Math.max(0, Math.min(100, (org.heat ?? 10) + def.heatDelta));

  if (kind === 'bribe_clear_heat') {
    org.covertPower = Math.min(100, org.covertPower + 6);
    const msgTR = `Rüşvet ağı çalıştı (-$${def.cost.toLocaleString('tr-TR')}): Dikkat -24, Gizlilik +6.`;
    const msgEN = `Bribe network succeeded (-$${def.cost.toLocaleString()}): Heat -24, Secrecy +6.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }

  if (kind === 'extortion') {
    if (success) {
      const gain = Math.round(3200 + (org.orgPower ?? 15) * 35 + Math.random() * 1200);
      org.funding += gain;
      if (orgC) orgC.economy.treasury = org.funding;
      org.orgPower = Math.min(100, (org.orgPower ?? 15) + 3);
      org.recognition = Math.max(0, (org.recognition ?? 12) - 4);
      org.morale = Math.max(15, org.morale - 2);
      const net = gain - def.cost;
      const msgTR = `Haraç ağı tamamlandı: Brüt +$${gain.toLocaleString('tr-TR')} (Net ${net >= 0 ? '+' : ''}$${net.toLocaleString('tr-TR')}), Dikkat +12, Tanınırlık -4.`;
      const msgEN = `Extortion sweep succeeded: Gross +$${gain.toLocaleString()} (Net ${net >= 0 ? '+' : ''}$${net.toLocaleString()}), Heat +12, Recognition -4.`;
      logOrg(org, state.day, msgTR, msgEN);
      return { ok: true, msgTR, msgEN };
    }
    org.covertPower = Math.max(10, org.covertPower - 5);
    const msgTR = `Haraç operasyonu bozuldu (-$${def.cost.toLocaleString('tr-TR')}), Gizlilik -5, Dikkat +12.`;
    const msgEN = `Extortion sweep failed (-$${def.cost.toLocaleString()}), Secrecy -5, Heat +12.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }

  if (kind === 'sabotage') {
    const hostC = state.countries[org.hostCountryId];
    if (success) {
      if (hostC) hostC.stability = Math.max(10, hostC.stability - 4);
      org.orgPower = Math.min(100, (org.orgPower ?? 15) + 5);
      org.recognition = Math.max(0, (org.recognition ?? 12) - 3);
      const msgTR = `Sabotaj başarılı (-$${def.cost.toLocaleString('tr-TR')}): ${hostC?.nameTR || ''} istikrarı -4, Güç +5, Dikkat +16.`;
      const msgEN = `Sabotage succeeded (-$${def.cost.toLocaleString()}): Host stability -4, Power +5, Heat +16.`;
      logOrg(org, state.day, msgTR, msgEN);
      return { ok: true, msgTR, msgEN };
    }
    org.covertPower = Math.max(10, org.covertPower - 7);
    const msgTR = `Sabotaj ekibi yakalandı (-$${def.cost.toLocaleString('tr-TR')}): Gizlilik -7, Dikkat +16.`;
    const msgEN = `Sabotage team intercepted (-$${def.cost.toLocaleString()}): Secrecy -7, Heat +16.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }

  if (kind === 'assassinate_official') {
    if (success) {
      org.covertPower = Math.min(100, org.covertPower + 8);
      org.orgPower = Math.min(100, (org.orgPower ?? 15) + 5);
      org.recognition = Math.max(0, (org.recognition ?? 12) - 5);
      const msgTR = `Yetkili tasfiyesi başarılı (-$${def.cost.toLocaleString('tr-TR')}): Gizlilik +8, Güç +5, Dikkat +24.`;
      const msgEN = `Official strike succeeded (-$${def.cost.toLocaleString()}): Secrecy +8, Power +5, Heat +24.`;
      logOrg(org, state.day, msgTR, msgEN);
      return { ok: true, msgTR, msgEN };
    }
    org.covertPower = Math.max(10, org.covertPower - 10);
    org.morale = Math.max(15, org.morale - 4);
    const msgTR = `Suikast girişimi başarısız (-$${def.cost.toLocaleString('tr-TR')}): Gizlilik -10, Moral -4, Dikkat +24!`;
    const msgEN = `Operation failed (-$${def.cost.toLocaleString()}): Secrecy -10, Morale -4, Heat +24!`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }

  if (kind === 'assassinate_broker') {
    if (success) {
      org.heat = Math.max(0, (org.heat ?? 10) - 4); // extra cooling beyond def.heatDelta (-8) -> total -12
      org.covertPower = Math.min(100, org.covertPower + 6);
      const msgTR = `Muhbir/düşman aracı tasfiyesi başarılı (-$${def.cost.toLocaleString('tr-TR')}): Dikkat -12, Gizlilik +6.`;
      const msgEN = `Hostile broker eliminated (-$${def.cost.toLocaleString()}): Heat -12, Secrecy +6.`;
      logOrg(org, state.day, msgTR, msgEN);
      return { ok: true, msgTR, msgEN };
    }
    org.heat = Math.min(100, (org.heat ?? 10) + 18); // net +10 over -8
    org.covertPower = Math.max(10, org.covertPower - 6);
    const msgTR = `Muhbir operasyonu açığa çıktı (-$${def.cost.toLocaleString('tr-TR')}): Gizlilik -6, Dikkat +10.`;
    const msgEN = `Broker strike compromised (-$${def.cost.toLocaleString()}): Secrecy -6, Heat +10.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }

  // assassinate_rival
  const grp = state.armedGroups![targetGroupId!];
  const rel = org.orgRelations![targetGroupId!];
  rel.status = 'rival';
  rel.score = -85;
  if (success) {
    grp.fighters = Math.max(500, Math.round(grp.fighters * 0.8));
    org.orgPower = Math.min(100, (org.orgPower ?? 15) + 6);
    org.morale = Math.min(100, org.morale + 4);
    const msgTR = `${grp.name} lider kadrosu hedef alındı (-$${def.cost.toLocaleString('tr-TR')}): Rakip gücü -%20, Güç +6, Dikkat +18.`;
    const msgEN = `${grp.name} leadership struck (-$${def.cost.toLocaleString()}): Rival strength -20%, Power +6, Heat +18.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  org.covertPower = Math.max(10, org.covertPower - 8);
  const msgTR = `${grp.name} suikastı başarısız oldu (-$${def.cost.toLocaleString('tr-TR')}): Gizlilik -8, düşmanlık başladı, Dikkat +18!`;
  const msgEN = `Strike on ${grp.name} failed (-$${def.cost.toLocaleString()}): Secrecy -8, open rivalry declared, Heat +18!`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgOpenSupplySite(
  state: GameState,
  provinceId: number,
  kind: SupplySiteKind,
  partnerGroupId?: string | null
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const prov = state.provinces[provinceId];
  if (!prov) return { ok: false, msgTR: 'Vilayet bulunamadı.', msgEN: 'Province not found.' };
  const tpl = SUPPLY_SITE_CATALOG.find((s) => s.kind === kind);
  if (!tpl) return { ok: false, msgTR: 'Geçersiz tesis türü.', msgEN: 'Invalid site kind.' };
  if (org.supplySites!.some((s) => s.provinceId === provinceId && s.kind === kind)) {
    return {
      ok: false,
      msgTR: `${prov.name} ilinde bu türden bir tesis zaten mevcut.`,
      msgEN: `A ${tpl.nameEN} already exists in ${prov.name}.`,
    };
  }
  if (org.funding < tpl.openCost) {
    return {
      ok: false,
      msgTR: `${tpl.nameTR} için $${tpl.openCost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${tpl.openCost.toLocaleString()} required to open ${tpl.nameEN}.`,
    };
  }
  org.funding -= tpl.openCost;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  org.supplySites!.push({
    id: `SITE_${provinceId}_${kind}_${state.day}`,
    provinceId,
    kind,
    level: 1,
    monthlyIncome: tpl.baseIncome,
    heatPerMonth: tpl.heatPerMonth,
    partnerGroupId: partnerGroupId || null,
  });
  const msgTR = `${prov.name} ilinde ${tpl.nameTR} kuruldu (-$${tpl.openCost.toLocaleString('tr-TR')}).`;
  const msgEN = `Opened ${tpl.nameEN} in ${prov.name} (-$${tpl.openCost.toLocaleString()}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgUpgradeSupplySite(
  state: GameState,
  siteId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const site = org.supplySites!.find((s) => s.id === siteId);
  if (!site) return { ok: false, msgTR: 'Tesis bulunamadı.', msgEN: 'Site not found.' };
  if (site.level >= 5) return { ok: false, msgTR: 'Maksimum seviye (5).', msgEN: 'Max level (5) reached.' };
  const tpl = SUPPLY_SITE_CATALOG.find((s) => s.kind === site.kind);
  const cost = Math.round((tpl?.upgradeBaseCost || 3000) * site.level);
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Geliştirme için $${cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${cost.toLocaleString()} required to upgrade.`,
    };
  }
  org.funding -= cost;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  site.level += 1;
  site.monthlyIncome = Math.round(site.monthlyIncome * 1.4);
  site.heatPerMonth += 2;
  const provName = state.provinces[site.provinceId]?.name || `#${site.provinceId}`;
  const msgTR = `${provName} (${tpl?.nameTR || site.kind}) Sv.${site.level} seviyesine yükseltildi (-$${cost.toLocaleString('tr-TR')}).`;
  const msgEN = `${provName} (${tpl?.nameEN || site.kind}) upgraded to Lv.${site.level} (-$${cost.toLocaleString()}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCloseSupplySite(
  state: GameState,
  siteId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const idx = org.supplySites!.findIndex((s) => s.id === siteId);
  if (idx < 0) return { ok: false, msgTR: 'Tesis bulunamadı.', msgEN: 'Site not found.' };
  const removed = org.supplySites![idx];
  org.supplySites!.splice(idx, 1);
  const provName = state.provinces[removed.provinceId]?.name || `#${removed.provinceId}`;
  org.heat = Math.max(0, (org.heat ?? 10) - 5);
  const msgTR = `${provName} tedarik noktası kapatıldı (Dikkat -5).`;
  const msgEN = `Closed supply site in ${provName} (Heat -5).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgAssignSupplyPartner(
  state: GameState,
  siteId: string,
  groupId: string | null
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgDiplomacyInitialized(state);
  const site = org.supplySites!.find((s) => s.id === siteId);
  if (!site) return { ok: false, msgTR: 'Tesis bulunamadı.', msgEN: 'Site not found.' };
  site.partnerGroupId = groupId || null;
  const provName = state.provinces[site.provinceId]?.name || `#${site.provinceId}`;
  if (!groupId) {
    const msgTR = `${provName} tesisi artık bağımsız çalışıyor.`;
    const msgEN = `${provName} site now operates independently.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  const grpName = state.armedGroups?.[groupId]?.name || groupId;
  const status = org.orgRelations?.[groupId]?.status;
  const noteTR =
    status === 'ally'
      ? 'Müttefik avantajı: +%25 gelir.'
      : status === 'rival'
      ? 'Uyarı: Rakip ortak gelir kaybına (-%40) yol açar.'
      : 'İttifak kurulursa +%25 verim sağlar.';
  const noteEN =
    status === 'ally'
      ? 'Allied bonus: +25% yield.'
      : status === 'rival'
      ? 'Warning: Rival partner causes -40% yield loss.'
      : 'Allying boosts yield by +25%.';
  const msgTR = `${provName} tesisi ${grpName} ile eşleştirildi. ${noteTR}`;
  const msgEN = `${provName} site paired with ${grpName}. ${noteEN}`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgToggleBroker(
  state: GameState,
  brokerId: string
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const br = org.brokers!.find((b) => b.id === brokerId);
  if (!br) return { ok: false, msgTR: 'Aracı bulunamadı.', msgEN: 'Broker not found.' };
  if (!br.hired) {
    if (org.funding < br.feeMonthly) {
      return {
        ok: false,
        msgTR: `${br.nameTR} ile anlaşmak için ilk ay ücreti $${br.feeMonthly.toLocaleString('tr-TR')} gerekli.`,
        msgEN: `$${br.feeMonthly.toLocaleString()} required for first month with ${br.nameEN}.`,
      };
    }
    org.funding -= br.feeMonthly;
    const orgC = state.countries[org.orgId];
    if (orgC) orgC.economy.treasury = org.funding;
    br.hired = true;
    const msgTR = `${br.nameTR} (${br.roleTR}) anlaşmaya bağlandı (-$${br.feeMonthly.toLocaleString('tr-TR')} ilk ay).`;
    const msgEN = `Hired ${br.nameEN} (${br.roleEN}) (-$${br.feeMonthly.toLocaleString()} upfront).`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  br.hired = false;
  const msgTR = `${br.nameTR} ile bağlantı sonlandırıldı.`;
  const msgEN = `Dismissed broker ${br.nameEN}.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export type OrgBackchannelAction =
  | 'intel_feel'
  | 'secret_funding'
  | 'truce_whisper'
  | 'bribe_official'
  | 'safe_passage'
  | 'arms_blackmarket'
  | 'false_flag';

export interface OrgBackchannelSpec {
  id: OrgBackchannelAction;
  titleTR: string;
  titleEN: string;
  descTR: string;
  descEN: string;
  cost: number;
  cooldownDays: number;
  heatDelta: number;
}

export const ORG_BACKCHANNEL_CATALOG: OrgBackchannelSpec[] = [
  {
    id: 'intel_feel',
    titleTR: 'Gizli Nabız & İstihbarat Yoklaması',
    titleEN: 'Intelligence Probe',
    descTR: 'Aracı diplomatlarla güvenlik riskini ölçer (+4 Gizlilik, +2 Tanınırlık).',
    descEN: 'Measures state security posture via backchannel envoys (+4 Secrecy, +2 Recognition).',
    cost: 500,
    cooldownDays: 16,
    heatDelta: 0,
  },
  {
    id: 'truce_whisper',
    titleTR: 'Dolaylı Yumuşama & Ateşkes Sinyali',
    titleEN: 'De-Escalation Signal',
    descTR: 'Hedef devletle gerilimi düşürür (-10 Dikkat, +8 İlişki).',
    descEN: 'Sends indirect calming signals (-10 Heat, +8 Relation).',
    cost: 1200,
    cooldownDays: 22,
    heatDelta: -10,
  },
  {
    id: 'bribe_official',
    titleTR: 'Bürokrat & Emniyet Rüşvet Ağı',
    titleEN: 'Bribe Local Officials',
    descTR: 'Bölgesel operasyonları kolaylaştırır (+7 Gizlilik, -12 Dikkat, düşük ifşa riski).',
    descEN: 'Smooths local cell operations (+7 Secrecy, -12 Heat, slight exposure risk).',
    cost: 1600,
    cooldownDays: 25,
    heatDelta: -12,
  },
  {
    id: 'safe_passage',
    titleTR: 'Gizli Sınır Geçiş Koridoru Anlaşması',
    titleEN: 'Border Safe-Passage Deal',
    descTR: 'Sevkiyat ve kaçış hatlarını açar (+6 Güç, +5 Gizlilik, -6 Dikkat).',
    descEN: 'Secures cross-border courier corridors (+6 Power, +5 Secrecy, -6 Heat).',
    cost: 1450,
    cooldownDays: 28,
    heatDelta: -6,
  },
  {
    id: 'secret_funding',
    titleTR: 'Örtülü Dış Devlet Fonu Talebi',
    titleEN: 'Request Covert Funding',
    descTR: 'Yabancı istihbarattan gizli nakit desteği ister (+$2.800–$5.200 olasılığı).',
    descEN: 'Requests hidden backing from a foreign intelligence channel ($2.8k–$5.2k chance).',
    cost: 800,
    cooldownDays: 24,
    heatDelta: 6,
  },
  {
    id: 'arms_blackmarket',
    titleTR: 'Karanlık Silah & Mühimmat Temini',
    titleEN: 'Covert Arms Transfer',
    descTR: 'Devlet stoklarından gayriresmî piyade tüfeği ve cephane alır (+40 Tüfek, +15 Sandık).',
    descEN: 'Acquires off-book rifles and ammo (+40 Rifles, +15 Ammo Crates).',
    cost: 1950,
    cooldownDays: 30,
    heatDelta: 10,
  },
  {
    id: 'false_flag',
    titleTR: 'Provokasyon & Dezenformasyon Dosyası',
    titleEN: 'False-Flag & Disinfo Leak',
    descTR: 'Hedef devletin rakibine baskı oluşturur (+8 Güç, +6 Tanınırlık, yüksek dikkat).',
    descEN: 'Leaks crafted dossier against a rival regime (+8 Power, +6 Recognition, high heat).',
    cost: 1350,
    cooldownDays: 32,
    heatDelta: 14,
  },
];

export function orgBackchannelContact(
  state: GameState,
  targetCountryId: string,
  action: OrgBackchannelAction
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const targetC = state.countries[targetCountryId];
  if (!targetC || targetC.id === org.orgId) {
    return { ok: false, msgTR: 'Geçerli bir devlet seç.', msgEN: 'Select a valid state.' };
  }
  const spec = ORG_BACKCHANNEL_CATALOG.find((x) => x.id === action) || ORG_BACKCHANNEL_CATALOG[0];
  const cdKey = `${targetCountryId}_${action}`;
  const lastDay = org.backchannelCooldownDay![cdKey] ?? -999;
  const wait = spec.cooldownDays - (state.day - lastDay);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `Bu gizli kanal için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) for this backchannel.`,
    };
  }
  if (org.funding < spec.cost) {
    return {
      ok: false,
      msgTR: `Aracı masrafı için $${spec.cost.toLocaleString('tr-TR')} gerekli.`,
      msgEN: `$${spec.cost.toLocaleString()} required for intermediary costs.`,
    };
  }
  org.funding -= spec.cost;
  org.backchannelCooldownDay![cdKey] = state.day;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  if (action === 'intel_feel') {
    org.covertPower = Math.min(100, org.covertPower + 4);
    org.recognition = Math.min(100, (org.recognition ?? 12) + 2);
    const msgTR = `${targetC.nameTR} diplomatik çevresiyle gizli nabız yoklaması yapıldı (-$${spec.cost.toLocaleString('tr-TR')}): Gizlilik +4, Tanınırlık +2.`;
    const msgEN = `Secret probe with ${targetC.nameEN} intermediaries (-$${spec.cost.toLocaleString()}): Secrecy +4, Recognition +2.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  if (action === 'truce_whisper') {
    org.heat = Math.max(0, (org.heat ?? 10) - 10);
    if (targetC.relations?.[org.orgId]) {
      targetC.relations[org.orgId].score = Math.min(100, targetC.relations[org.orgId].score + 8);
    }
    const msgTR = `${targetC.nameTR} ile dolaylı yumuşama teması (-$${spec.cost.toLocaleString('tr-TR')}): Dikkat -10, İlişki +8.`;
    const msgEN = `Indirect de-escalation signal sent to ${targetC.nameEN} (-$${spec.cost.toLocaleString()}): Heat -10, Relation +8.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  if (action === 'bribe_official') {
    org.covertPower = Math.min(100, org.covertPower + 7);
    org.heat = Math.max(0, (org.heat ?? 10) - 12);
    const exposed = Math.random() < 0.14;
    if (exposed) {
      org.heat = Math.min(100, (org.heat ?? 10) + 18);
      const msgTR = `${targetC.nameTR} rüşvet girişimi kısmen sızdı (-$${spec.cost.toLocaleString('tr-TR')}): Gizlilik +7 ama Dikkat +18!`;
      const msgEN = `Bribery attempt in ${targetC.nameEN} partially leaked: Secrecy +7, Heat +18!`;
      logOrg(org, state.day, msgTR, msgEN);
      return { ok: true, msgTR, msgEN };
    }
    const msgTR = `${targetC.nameTR} yerel bürokrasisiyle gizli anlaşma sağlandı (-$${spec.cost.toLocaleString('tr-TR')}): Gizlilik +7, Dikkat -12.`;
    const msgEN = `Bribed officials in ${targetC.nameEN}: Secrecy +7, Heat -12.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  if (action === 'safe_passage') {
    org.orgPower = Math.min(100, (org.orgPower ?? 15) + 6);
    org.covertPower = Math.min(100, org.covertPower + 5);
    org.heat = Math.max(0, (org.heat ?? 10) - 6);
    const msgTR = `${targetC.nameTR} sınır hattında güvenli geçiş koridoru açıldı (-$${spec.cost.toLocaleString('tr-TR')}): Güç +6, Gizlilik +5, Dikkat -6.`;
    const msgEN = `Safe-passage corridor opened via ${targetC.nameEN}: Power +6, Secrecy +5, Heat -6.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  if (action === 'arms_blackmarket') {
    const stock = org.equipmentStock!;
    stock.rifles = (stock.rifles || 0) + 40;
    stock.ammoCrates = (stock.ammoCrates || 0) + 15;
    stock.vests = (stock.vests || 0) + 12;
    org.heat = Math.min(100, (org.heat ?? 10) + 10);
    const msgTR = `${targetC.nameTR} karaborsa kanalından +40 Tüfek, +15 Mühimmat, +12 Yelek temin edildi (-$${spec.cost.toLocaleString('tr-TR')}, Dikkat +10).`;
    const msgEN = `Received +40 Rifles, +15 Ammo, +12 Vests via ${targetC.nameEN} channel (-$${spec.cost.toLocaleString()}, Heat +10).`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  if (action === 'false_flag') {
    org.orgPower = Math.min(100, (org.orgPower ?? 15) + 8);
    org.recognition = Math.min(100, (org.recognition ?? 12) + 6);
    org.heat = Math.min(100, (org.heat ?? 10) + 14);
    targetC.stability = Math.max(5, targetC.stability - 4);
    const msgTR = `${targetC.nameTR} üzerinde gizli dezenformasyon & provokasyon uygulandı: Güç +8, Tanınırlık +6, Dikkat +14.`;
    const msgEN = `Covert disinfo campaign launched on ${targetC.nameEN}: Power +8, Recognition +6, Heat +14.`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  // secret_funding
  const isHost = targetCountryId === org.hostCountryId;
  const okChance = isHost ? 20 : 65;
  if (Math.random() * 100 <= okChance) {
    const grant = Math.round(2800 + Math.random() * 2600);
    org.funding += grant;
    if (orgC) orgC.economy.treasury = org.funding;
    org.heat = Math.min(100, (org.heat ?? 10) + 6);
    const net = grant - spec.cost;
    const msgTR = `${targetC.nameTR} gizli fon sağladı: +$${grant.toLocaleString('tr-TR')} (Net +$${net.toLocaleString('tr-TR')}, Dikkat +6).`;
    const msgEN = `${targetC.nameEN} sent covert backing: +$${grant.toLocaleString()} (Net +$${net.toLocaleString()}, Heat +6).`;
    logOrg(org, state.day, msgTR, msgEN);
    return { ok: true, msgTR, msgEN };
  }
  org.heat = Math.min(100, (org.heat ?? 10) + 5);
  const msgTR = `${targetC.nameTR} gizli destek talebini reddetti (-$${spec.cost.toLocaleString('tr-TR')}, Dikkat +5).`;
  const msgEN = `${targetC.nameEN} declined covert funding (-$${spec.cost.toLocaleString()}, Heat +5).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

// =========================================================================
// FOREIGN STATE PROXY SUPPORT REQUESTS (Vekil Eylem & Destek Talepleri)
// =========================================================================
export type OrgProxyMissionKind = 'intel_leak' | 'sabotage_depot' | 'border_pressure' | 'supply_disrupt';

export interface OrgProxyMissionSpec {
  id: OrgProxyMissionKind;
  titleTR: string;
  titleEN: string;
  descTR: string;
  descEN: string;
  rewardUsd: number;
  rewardRifles: number;
  rewardAmmo: number;
  heatGain: number;
  cooldownDays: number;
  powerGain: number;
}

export const ORG_PROXY_MISSIONS: OrgProxyMissionSpec[] = [
  {
    id: 'intel_leak',
    titleTR: 'Hedef Ülke İstihbarat Sızdırma',
    titleEN: 'Intel Exfiltration Mission',
    descTR: 'Sponsor devlet adına karşı devletin askeri/siyasi dosyalarını sızdır.',
    descEN: 'Leak military/political dossiers of a rival state for a foreign sponsor.',
    rewardUsd: 4200,
    rewardRifles: 10,
    rewardAmmo: 5,
    heatGain: 10,
    cooldownDays: 25,
    powerGain: 4,
  },
  {
    id: 'sabotage_depot',
    titleTR: 'Lojistik Depo & Altyapı Sabotajı',
    titleEN: 'Depot & Infra Sabotage',
    descTR: 'Yabancı devletin rakibine ait ikmal hatlarına gizli sabotaj düzenle.',
    descEN: 'Conduct covert sabotage against a rival state logistics node.',
    rewardUsd: 6800,
    rewardRifles: 25,
    rewardAmmo: 12,
    heatGain: 18,
    cooldownDays: 35,
    powerGain: 7,
  },
  {
    id: 'border_pressure',
    titleTR: 'Sınır Hattı Vekil Baskı Eylemi',
    titleEN: 'Cross-Border Proxy Pressure',
    descTR: 'Sınır karakolları ve ticaret yolları üzerinde baskı oluştur.',
    descEN: 'Apply irregular pressure along border crossings and trade arteries.',
    rewardUsd: 5400,
    rewardRifles: 20,
    rewardAmmo: 10,
    heatGain: 14,
    cooldownDays: 30,
    powerGain: 6,
  },
  {
    id: 'supply_disrupt',
    titleTR: 'Sevkiyat & Konvoy Engelleme',
    titleEN: 'Convoy & Supply Disruption',
    descTR: 'Hedef ülkenin enerji veya mühimmat sevkiyatlarını aksat.',
    descEN: 'Disrupt enemy energy or munitions convoys for hefty sponsor payout.',
    rewardUsd: 8200,
    rewardRifles: 30,
    rewardAmmo: 18,
    heatGain: 22,
    cooldownDays: 40,
    powerGain: 9,
  },
];

export function orgExecuteProxyMission(
  state: GameState,
  sponsorCountryId: string,
  targetCountryId: string,
  missionId: OrgProxyMissionKind
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  ensureOrgFields(org);
  const sponsor = state.countries[sponsorCountryId];
  const target = state.countries[targetCountryId];
  const spec = ORG_PROXY_MISSIONS.find((m) => m.id === missionId);
  if (!sponsor || !target || !spec || sponsorCountryId === targetCountryId) {
    return { ok: false, msgTR: 'Geçerli bir sponsor ve hedef ülke seç.', msgEN: 'Select valid sponsor and target countries.' };
  }
  const cdKey = `proxy_${missionId}`;
  const lastDay = org.backchannelCooldownDay![cdKey] ?? -999;
  const wait = spec.cooldownDays - (state.day - lastDay);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `Bu vekil eylem için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} day(s) for this proxy mission.`,
    };
  }
  org.backchannelCooldownDay![cdKey] = state.day;
  org.funding += spec.rewardUsd;
  org.equipmentStock!.rifles = (org.equipmentStock!.rifles || 0) + spec.rewardRifles;
  org.equipmentStock!.ammoCrates = (org.equipmentStock!.ammoCrates || 0) + spec.rewardAmmo;
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + spec.powerGain);
  org.heat = Math.min(100, (org.heat ?? 10) + spec.heatGain);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  target.stability = Math.max(5, target.stability - 3);
  target.unrest = Math.min(100, (target.unrest ?? 20) + 4);
  if (sponsor.relations?.[targetCountryId]) {
    sponsor.relations[targetCountryId].score = Math.max(-100, sponsor.relations[targetCountryId].score - 5);
  }
  if (sponsor.relations?.[org.orgId]) {
    sponsor.relations[org.orgId].score = Math.min(100, sponsor.relations[org.orgId].score + 10);
  }

  const msgTR = `${sponsor.nameTR} adına ${target.nameTR} hedefinde "${spec.titleTR}" tamamlandı! +$${spec.rewardUsd.toLocaleString('tr-TR')}, +${spec.rewardRifles} Tüfek, +${spec.rewardAmmo} Mühimmat, Güç +${spec.powerGain}, Dikkat +${spec.heatGain}.`;
  const msgEN = `Completed "${spec.titleEN}" against ${target.nameEN} for ${sponsor.nameEN}! +$${spec.rewardUsd.toLocaleString()}, +${spec.rewardRifles} Rifles, +${spec.rewardAmmo} Ammo, Power +${spec.powerGain}, Heat +${spec.heatGain}.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

