import {
  AgreementHistoryItem,
  AgreementProposal,
  AgreementStatus,
  AgreementType,
  BarterAssetId,
  Company,
  Country,
  CountryTradeProfile,
  GameState,
  MarketCommodityId,
  NewsItem,
  ResourceType,
  RiverBasinId,
  ScenarioId,
  SectorEmbargo,
  SettlementCurrency,
  StrategicStraitId,
  TradeContract,
  TradeRouteState,
  TreatyAgreement,
} from '../types/game';
import { formatGameDate } from './dynasty';
import {
  getCanalAvailable,
  getCountryNewspaperProfile,
  projectLonLat,
  WORLD_CANALS,
  WORLD_LAKES,
} from '../data/worldWaterAndDams';
import { computeMonthlyBudget } from './economy';

export interface CommodityTradeCapacity {
  commodity: MarketCommodityId;
  produces: boolean;
  monthlyProd: number;
  monthlyCons: number;
  netSurplus: number;
  committedExports: number;
  availableSurplus: number;
  isCentralBankReserved: boolean;
  reasonTR?: string;
}

const COMMODITY_LABEL_TR_MAP: Record<string, string> = {
  oil: 'Ham Petrol',
  gas: 'Doğal Gaz',
  food: 'Buğday & Gıda',
  iron: 'Demir',
  copper: 'Bakır',
  coal: 'Kömür',
  steel: 'Çelik',
  chips: 'Çip',
  weapons: 'Silah',
  gold: 'Altın',
  silver: 'Gümüş',
  uranium: 'Uranyum',
  lithium: 'Lityum',
  timber: 'Kereste',
};

export function getCountryCommittedExports(
  state: GameState,
  countryId: string,
  commodity: MarketCommodityId
): number {
  let committed = 0;
  for (const ag of state.agreements || []) {
    if (ag.status !== 'active') continue;
    if ((ag.type === 'trade_export' || ag.type === 'energy') && ag.fromCountryId === countryId && ag.resource === commodity) {
      committed += ag.amountPerMonth || 0;
    } else if (ag.type === 'trade_import' && ag.toCountryId === countryId && ag.resource === commodity) {
      committed += ag.amountPerMonth || 0;
    } else if (ag.type === 'barter') {
      if (ag.fromCountryId === countryId && ag.barterGiveResource === commodity) {
        committed += ag.barterGiveAmount || 0;
      } else if (ag.toCountryId === countryId && ag.barterTakeResource === commodity) {
        committed += ag.barterTakeAmount || 0;
      }
    }
  }
  for (const ct of state.contracts || []) {
    if (ct.status === 'breached' || ct.status === 'sanctioned' || (ct.status as string) === 'suspended') continue;
    if (ct.expiresDay <= state.day) continue;
    const ctComm = ct.commodity || ct.resource;
    if (ct.fromCountryId === countryId && ctComm === commodity) {
      committed += ct.amountPerMonth || 0;
    }
  }
  return committed;
}

export function getCountryCommodityTradeCapacity(
  state: GameState,
  countryId: string,
  commodity: MarketCommodityId
): CommodityTradeCapacity {
  const c = state.countries[countryId];
  if (!c) {
    return {
      commodity,
      produces: false,
      monthlyProd: 0,
      monthlyCons: 0,
      netSurplus: 0,
      committedExports: 0,
      availableSurplus: 0,
      isCentralBankReserved: false,
      reasonTR: 'Ülke bulunamadı.',
    };
  }

  const budget = computeMonthlyBudget(state, c);
  const ownedProvs = Object.values(state.provinces).filter((p) => p.owner === countryId && !p.occupiedBy);
  const steelMills = ownedProvs.reduce((s, p) => s + (p.buildings?.steel_mill || 0), 0);
  const machineryPlants = ownedProvs.reduce((s, p) => s + (p.buildings?.machinery_plant || 0), 0);
  const chipFabs = ownedProvs.reduce((s, p) => s + (p.buildings?.chip_fab || 0), 0);
  const tankPlants = ownedProvs.reduce((s, p) => s + (p.buildings?.tank_plant || 0), 0);

  let monthlyProd = 0;
  let monthlyCons = 0;
  let isCentralBankReserved = false;

  switch (commodity) {
    case 'oil':
      monthlyProd = budget.resProd.oil || 0;
      monthlyCons = Math.round(budget.oilNeed || 0);
      break;
    case 'gas':
      monthlyProd = Math.round((budget.resProd.oil || 0) * 0.85);
      monthlyCons = Math.round((budget.oilNeed || 0) * 0.6);
      break;
    case 'food':
      monthlyProd = budget.resProd.food || 0;
      monthlyCons = Math.round(budget.foodNeed || 0);
      break;
    case 'gold':
      // Official Central Bank vault gold (`c.economy.resources.gold`) is NEVER tradable in bilateral agreements!
      // Only newly mined monthly gold surplus above domestic mint/reserve retention can be exported.
      monthlyProd = budget.resProd.gold || 0;
      monthlyCons = monthlyProd > 0 ? Math.max(4, Math.round(ownedProvs.length * 0.35)) : 0;
      isCentralBankReserved = monthlyProd <= monthlyCons;
      break;
    case 'iron':
      monthlyProd = budget.resProd.iron || 0;
      monthlyCons = steelMills * 6;
      break;
    case 'coal':
      monthlyProd = budget.resProd.coal || 0;
      monthlyCons = steelMills * 5;
      break;
    case 'silver':
      monthlyProd = budget.resProd.silver || 0;
      monthlyCons = monthlyProd > 0 ? Math.max(1, Math.round(ownedProvs.length * 0.1)) : 0;
      break;
    case 'copper':
      monthlyProd = Math.round((budget.resProd.iron || 0) * 0.45 + (budget.resProd.silver || 0) * 0.45);
      monthlyCons = chipFabs * 3 + machineryPlants * 2;
      break;
    case 'steel':
      monthlyProd = steelMills * 18 + (c.economy.exportSpecialty === 'steel' ? 24 : 0);
      monthlyCons = machineryPlants * 6 + tankPlants * 6;
      break;
    case 'chips':
      monthlyProd = chipFabs * 12 + (c.economy.exportSpecialty === 'chips' ? 16 : 0);
      monthlyCons = tankPlants * 3;
      break;
    case 'weapons':
      monthlyProd = tankPlants * 10 + ((c.weaponDesigns?.length || 0) > 0 && c.globalRank <= 25 ? 14 : 0);
      monthlyCons = 4;
      break;
    case 'lithium':
      monthlyProd = budget.resProd.lithium || 0;
      monthlyCons = chipFabs * 5;
      break;
    case 'uranium':
      monthlyProd = budget.resProd.uranium || 0;
      monthlyCons = 0;
      break;
    case 'timber':
      monthlyProd = budget.resProd.timber || 0;
      monthlyCons = Math.round(ownedProvs.length * 0.15);
      break;
  }

  const netSurplus = Math.max(0, monthlyProd - monthlyCons);
  const committedExports = getCountryCommittedExports(state, countryId, commodity);
  const availableSurplus = Math.max(0, netSurplus - committedExports);
  const produces = monthlyProd > 0;
  const label = COMMODITY_LABEL_TR_MAP[commodity] || commodity.toUpperCase();

  let reasonTR: string | undefined;
  if (commodity === 'gold' && monthlyProd <= 0) {
    reasonTR = `${c.nameTR} ülkesinde altın üretimi yok (Merkez Bankası altın rezervi ticaret anlaşmalarında satılamaz).`;
  } else if (!produces) {
    reasonTR = `${c.nameTR} bu ülkede ${label} üretmiyor (İthalat stoku geri satılamaz).`;
  } else if (netSurplus <= 0) {
    reasonTR = `${c.nameTR} iç tüketimi üretimi aştığı için ihraç edilebilir ${label} fazlası yok (Üretim: ${monthlyProd}, Tüketim: ${monthlyCons}).`;
  } else if (availableSurplus <= 0) {
    reasonTR = `${c.nameTR} yıllık/aylık ${label} ihraç fazlasının tamamı mevcut anlaşmalarla taahhüt edilmiş (Net fazla: ${netSurplus}/ay).`;
  }

  return {
    commodity,
    produces,
    monthlyProd,
    monthlyCons,
    netSurplus,
    committedExports,
    availableSurplus,
    isCentralBankReserved,
    reasonTR,
  };
}

export function validateTradeExportCapacity(
  state: GameState,
  exporterId: string,
  commodity: MarketCommodityId,
  requestedAmount: number
): { ok: boolean; capacity: CommodityTradeCapacity; reasonTR?: string } {
  const cap = getCountryCommodityTradeCapacity(state, exporterId, commodity);
  const cleanReq = Math.max(1, Math.round(requestedAmount));
  if (cap.availableSurplus < cleanReq) {
    const label = COMMODITY_LABEL_TR_MAP[commodity] || commodity.toUpperCase();
    const msg =
      cap.reasonTR ||
      `${state.countries[exporterId]?.nameTR || exporterId} aylık en fazla ${cap.availableSurplus} br ${label} ihraç edebilir (İstenen: ${cleanReq}).`;
    console.warn(`[TRADE-GUARD] Geçersiz ihracat engellendi (${exporterId} -> ${commodity} x${cleanReq}): ${msg}`);
    return { ok: false, capacity: cap, reasonTR: msg };
  }
  return { ok: true, capacity: cap };
}

export function validateAgreementSupplyCapacity(
  state: GameState,
  actorId: string,
  partnerId: string,
  payload: {
    type: AgreementType;
    resource?: Exclude<ResourceType, 'industry'>;
    amountPerMonth?: number;
    barterGiveResource?: Exclude<ResourceType, 'industry'>;
    barterGiveAmount?: number;
    barterTakeResource?: Exclude<ResourceType, 'industry'>;
    barterTakeAmount?: number;
  }
): { ok: boolean; reasonTR?: string } {
  const qty = Math.max(5, Math.round(payload.amountPerMonth || 20));
  const res = (payload.resource || (payload.type === 'energy' ? 'oil' : 'oil')) as MarketCommodityId;

  if (payload.type === 'trade_import') {
    const check = validateTradeExportCapacity(state, partnerId, res, qty);
    if (!check.ok) return { ok: false, reasonTR: check.reasonTR };
  } else if (payload.type === 'trade_export' || payload.type === 'energy') {
    const check = validateTradeExportCapacity(state, actorId, res, qty);
    if (!check.ok) return { ok: false, reasonTR: check.reasonTR };
  } else if (payload.type === 'barter') {
    const gRes = (payload.barterGiveResource || 'food') as MarketCommodityId;
    const gAmt = Math.max(5, Math.round(payload.barterGiveAmount || qty));
    const tRes = (payload.barterTakeResource || 'oil') as MarketCommodityId;
    const tAmt = Math.max(5, Math.round(payload.barterTakeAmount || qty));

    const giveCheck = validateTradeExportCapacity(state, actorId, gRes, gAmt);
    if (!giveCheck.ok) return { ok: false, reasonTR: giveCheck.reasonTR };
    const takeCheck = validateTradeExportCapacity(state, partnerId, tRes, tAmt);
    if (!takeCheck.ok) return { ok: false, reasonTR: takeCheck.reasonTR };
  }
  return { ok: true };
}

export function auditInvalidAgreementsOnSaveLoad(state: GameState): number {
  let suspendedCount = 0;
  for (const ag of state.agreements || []) {
    if (ag.status !== 'active') continue;
    let invalid = false;
    if ((ag.type === 'trade_export' || ag.type === 'energy') && ag.resource) {
      const cap = getCountryCommodityTradeCapacity(state, ag.fromCountryId, ag.resource as MarketCommodityId);
      if (!cap.produces || cap.netSurplus <= 0) invalid = true;
    } else if (ag.type === 'trade_import' && ag.resource) {
      const cap = getCountryCommodityTradeCapacity(state, ag.toCountryId, ag.resource as MarketCommodityId);
      if (!cap.produces || cap.netSurplus <= 0) invalid = true;
    } else if (ag.type === 'barter') {
      if (ag.barterGiveResource) {
        const capA = getCountryCommodityTradeCapacity(state, ag.fromCountryId, ag.barterGiveResource as MarketCommodityId);
        if (!capA.produces || capA.netSurplus <= 0) invalid = true;
      }
      if (ag.barterTakeResource) {
        const capB = getCountryCommodityTradeCapacity(state, ag.toCountryId, ag.barterTakeResource as MarketCommodityId);
        if (!capB.produces || capB.netSurplus <= 0) invalid = true;
      }
    }
    if (invalid) {
      ag.status = 'suspended';
      ag.detailsTR = `${ag.detailsTR} [Askıda: İhracatçı ülkede yeterli üretim fazlası yok]`;
      suspendedCount++;
    }
  }

  for (const ct of state.contracts || []) {
    if (ct.status && ct.status !== 'active') continue;
    if (ct.contractKind === 'barter') continue;
    const comm = (ct.commodity || ct.resource) as MarketCommodityId;
    const cap = getCountryCommodityTradeCapacity(state, ct.fromCountryId, comm);
    if (!cap.produces || cap.netSurplus <= 0) {
      (ct as { status?: string }).status = 'suspended';
      suspendedCount++;
    }
  }

  if (suspendedCount > 0) {
    console.warn(`[TRADE-AUDIT] Eski kayıt yüklenirken üretim fazlası olmayan ${suspendedCount} anlaşma/sözleşme askıya alındı.`);
    state.news.unshift({
      id: `n_trade_audit_${state.day}_${Date.now()}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'economy',
      title: `${suspendedCount} Ticaret Anlaşması Askıya Alındı`,
      body: 'Üretim fazlası bulunmayan kaynaklara veya Merkez Bankası altın rezervine dayalı eski ticaret sözleşmeleri güncellenmiş ticaret kuralları gereği askıya alındı.',
    });
  }
  return suspendedCount;
}

export interface CommodityDef {
  id: MarketCommodityId;
  labelTR: string;
  unitTR: string;
  baseUsd: number;
  category: 'energy' | 'agri' | 'metal' | 'high_tech';
}

export const COMMODITY_DEFS: CommodityDef[] = [
  { id: 'oil', labelTR: 'Ham Petrol', unitTR: 'varil', baseUsd: 84, category: 'energy' },
  { id: 'gas', labelTR: 'Doğal Gaz', unitTR: 'm³', baseUsd: 62, category: 'energy' },
  { id: 'food', labelTR: 'Buğday & Gıda', unitTR: 'ton', baseUsd: 32, category: 'agri' },
  { id: 'iron', labelTR: 'Demir Cevheri', unitTR: 'ton', baseUsd: 44, category: 'metal' },
  { id: 'copper', labelTR: 'Bakır', unitTR: 'ton', baseUsd: 78, category: 'metal' },
  { id: 'coal', labelTR: 'Kömür', unitTR: 'ton', baseUsd: 36, category: 'energy' },
  { id: 'steel', labelTR: 'İşlenmiş Çelik', unitTR: 'ton', baseUsd: 96, category: 'metal' },
  { id: 'chips', labelTR: 'Yarı İletken & Çip', unitTR: 'kasa', baseUsd: 240, category: 'high_tech' },
  { id: 'weapons', labelTR: 'Silah & Mühimmat', unitTR: 'sandık', baseUsd: 210, category: 'high_tech' },
  { id: 'gold', labelTR: 'Altın', unitTR: 'külçe', baseUsd: 290, category: 'metal' },
  { id: 'silver', labelTR: 'Gümüş', unitTR: 'külçe', baseUsd: 115, category: 'metal' },
  { id: 'uranium', labelTR: 'Uranyum', unitTR: 'kg', baseUsd: 265, category: 'energy' },
  { id: 'lithium', labelTR: 'Lityum', unitTR: 'ton', baseUsd: 175, category: 'high_tech' },
  { id: 'timber', labelTR: 'Kereste', unitTR: 'm³', baseUsd: 28, category: 'agri' },
];

export const BARTER_ASSET_DEFS: Array<{ id: BarterAssetId; labelTR: string; unitTR: string; baseUsd: number }> = [
  ...COMMODITY_DEFS.map((c) => ({ id: c.id as BarterAssetId, labelTR: c.labelTR, unitTR: c.unitTR, baseUsd: c.baseUsd })),
  { id: 'tanks', labelTR: 'Zırhlı / Tank', unitTR: 'adet', baseUsd: 480 },
  { id: 'electricity', labelTR: 'Elektrik Enerjisi', unitTR: 'MWh', baseUsd: 54 },
  { id: 'military_tech', labelTR: 'Askeri Teknoloji Paketi', unitTR: 'paket', baseUsd: 950 },
  { id: 'port_rights', labelTR: 'Liman Kullanım Hakkı', unitTR: 'ay', baseUsd: 680 },
  { id: 'base_rights', labelTR: 'Askeri Üs Hakkı', unitTR: 'ay', baseUsd: 920 },
  { id: 'economic_aid', labelTR: 'Ekonomik Destek Paketi', unitTR: 'dilim', baseUsd: 420 },
  { id: 'trade_privilege', labelTR: 'Ticari Ayrıcalık', unitTR: 'hak', baseUsd: 580 },
];

export const AGREEMENT_TYPE_LABELS: Record<AgreementType, string> = {
  trade_import: 'İthalat Anlaşması',
  trade_export: 'İhracat Anlaşması',
  barter: 'Mal Takası Anlaşması',
  free_trade: 'Serbest Ticaret & Gümrük Anlaşması',
  energy: 'Enerji Tedarik Anlaşması',
  water_sharing: 'Su Paylaşım Anlaşması',
  transit_rights: 'Stratejik Geçiş Hakkı',
  military_base: 'Askeri Üs & Ortak Tatbikat',
  defense_alliance: 'Çok Uluslu Savunma İttifakı',
  military_coalition: 'Ortak Askeri Koalisyon',
  non_aggression: 'Saldırmazlık & Barış Paktı',
  economic_union: 'Ekonomik Birlik & Ortak Pazar',
  customs_union: 'Gümrük Birliği Antlaşması',
  research_pact: 'Bilim & Teknoloji Ortaklığı',
  visa_free: 'Vizesiz Seyahat & Kültür Paktı',
  counter_terror_pact: 'Terör & Örgüt Karşıtı Pakt',
  arms_control: 'Silahların Kontrolü Antlaşması',
  maritime_security: 'Deniz Güvenliği Koalisyonu',
  mutual_aid_pact: 'Karşılıklı Yardımlaşma & Dayanışma Paktı',
  intelligence_pact: 'Ortak İstihbarat & Güvenlik Ağı',
  sanctions_shield: 'Ambargo Kalkanı & Serbest Takas Birliği',
  arms_supply_alliance: 'Silah & Lojistik Tedarik İttifakı',
  currency_union: 'Ortak Para & Finans Birliği',
  regional_confederation: 'Bölgesel Konfederasyon & Ortak Cephe',
};

export const AGREEMENT_TYPE_LABELS_EN: Record<AgreementType, string> = {
  trade_import: 'Import Agreement',
  trade_export: 'Export Agreement',
  barter: 'Barter Trade Pact',
  free_trade: 'Free Trade Agreement',
  energy: 'Energy Supply Corridor',
  water_sharing: 'Water Basin Sharing Treaty',
  transit_rights: 'Strategic Transit Rights',
  military_base: 'Military Base & Joint Drills',
  defense_alliance: 'Multilateral Defense Alliance',
  military_coalition: 'Joint Military Coalition',
  non_aggression: 'Non-Aggression & Peace Pact',
  economic_union: 'Economic Union & Common Market',
  customs_union: 'Customs Union Treaty',
  research_pact: 'Science & Tech Research Pact',
  visa_free: 'Visa-Free & Cultural Accord',
  counter_terror_pact: 'Counter-Terror & Anti-Org Pact',
  arms_control: 'Arms Control Treaty',
  maritime_security: 'Maritime Security Coalition',
  mutual_aid_pact: 'Mutual Aid & Solidarity Pact',
  intelligence_pact: 'Joint Intelligence & Security Network',
  sanctions_shield: 'Sanctions Shield & Clearing Union',
  arms_supply_alliance: 'Arms & Logistics Supply Alliance',
  currency_union: 'Common Currency & Monetary Union',
  regional_confederation: 'Regional Confederation & Joint Front',
};

export const MULTILATERAL_AGREEMENT_TYPES = new Set<AgreementType>([
  'defense_alliance',
  'military_coalition',
  'non_aggression',
  'economic_union',
  'customs_union',
  'research_pact',
  'visa_free',
  'counter_terror_pact',
  'arms_control',
  'maritime_security',
  'mutual_aid_pact',
  'intelligence_pact',
  'sanctions_shield',
  'arms_supply_alliance',
  'currency_union',
  'regional_confederation',
  'free_trade',
  'energy',
  'water_sharing',
  'transit_rights',
]);

export function isMultilateralAgreementType(type: AgreementType): boolean {
  return MULTILATERAL_AGREEMENT_TYPES.has(type);
}

export function getAgreementMembers(ag: TreatyAgreement): string[] {
  if (ag.memberCountryIds && ag.memberCountryIds.length > 0) {
    return Array.from(new Set(ag.memberCountryIds));
  }
  return Array.from(new Set([ag.fromCountryId, ag.toCountryId].filter(Boolean)));
}

export interface EraTradeRegime {
  scenarioId: ScenarioId;
  titleTR: string;
  transportNoteTR: string;
  currencyNoteTR: string;
  riskNoteTR: string;
  shippingCostMult: number;
  blockadeRiskBonus: number;
  barterBias: number;
}

export const ERA_TRADE_PROFILES: Record<ScenarioId, EraTradeRegime> = {
  '1914': {
    scenarioId: '1914',
    titleTR: '1914 Altın Standardı & Buharlı Deniz Ticareti',
    transportNoteTR: 'Buharlı şilepler ve uzun demiryolu hatları; kömür ve gıda hayati.',
    currencyNoteTR: 'Altın Standardı ve Sterlin/Mark ağırlıklı kliring.',
    riskNoteTR: 'Deniz ablukaları ve denizaltı baskınları yüksek.',
    shippingCostMult: 1.25,
    blockadeRiskBonus: 18,
    barterBias: 0.9,
  },
  '1920': {
    scenarioId: '1920',
    titleTR: '1920 Savaş Sonrası İmar & Kur Krizleri',
    transportNoteTR: 'Yıpranmış limanlar, acil buğday ve kömür sevkiyatları.',
    currencyNoteTR: 'Yüksek enflasyon ve takas / altın bazlı acil anlaşmalar.',
    riskNoteTR: 'Gümrük boşlukları ve sınır kaçakçılığı yaygın.',
    shippingCostMult: 1.18,
    blockadeRiskBonus: 10,
    barterBias: 1.25,
  },
  '1939': {
    scenarioId: '1939',
    titleTR: '1939 Savaş Ekonomisi, Karne & Konvoy Rejimi',
    transportNoteTR: 'Silahlı refakat konvoyları; krom, demir ve akaryakıt öncelikli.',
    currencyNoteTR: 'Kliring hesapları, karne dağıtımı ve gizli silah anlaşmaları.',
    riskNoteTR: 'Denizaltı ablukaları konvoy eskortu olmadan ağır kayıp verir.',
    shippingCostMult: 1.38,
    blockadeRiskBonus: 26,
    barterBias: 1.3,
  },
  '2026': {
    scenarioId: '2026',
    titleTR: '2026 Küresel Tedarik Zinciri & Finansal Yaptırım Çağı',
    transportNoteTR: 'Konteyner koridorları, boru hatları, hava kargo ve yüksek hızlı demiryolu.',
    currencyNoteTR: 'USD/EUR yanında yerel para, altın ve bankacılık yaptırımları.',
    riskNoteTR: '3. ülke ambargo delme takibi, çip kısıtları ve siber/kanal krizleri.',
    shippingCostMult: 1.0,
    blockadeRiskBonus: 8,
    barterBias: 1.0,
  },
};

function makeNews(state: GameState, countryId: string, category: NewsItem['category'], title: string, body: string, isHeadline = false): NewsItem {
  const c = state.countries[countryId];
  const prof = getCountryNewspaperProfile(c);
  return {
    id: `n_trd_${state.day}_${Math.floor(Math.random() * 99999)}`,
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

function getDefaultCountryTradeProfile(c: Country): CountryTradeProfile {
  const tierFactor = Math.max(1, 35 - Math.min(34, c.globalRank));
  return {
    importTariffPct: 12,
    exportTariffPct: 6,
    whitelistOnly: false,
    whitelistedPartnerIds: [],
    preferredCurrency: c.id === 'USA' ? 'USD' : c.region === 'europe' ? 'EUR' : 'USD',
    transferRestricted: false,
    fxReservesUsd: Math.round(18000 + c.powerScore * 180 + tierFactor * 650),
    tradeCreditLimit: Math.round(12000 + c.powerScore * 120),
    unpaidDebtUsd: 0,
    tradeReliability: 86,
    totalExportsUsd: 0,
    totalImportsUsd: 0,
    tariffRevenueMonthly: 0,
    canalRevenueMonthly: 0,
    cargoShips: c.globalRank <= 15 ? 24 : c.globalRank <= 40 ? 10 : 4,
    portCapacity: c.globalRank <= 15 ? 350 : c.globalRank <= 40 ? 180 : 90,
    hoardedCommodities: [],
    personalHoard: {},
    rationingCommodities: [],
    revealedSecretsOf: [],
  };
}

export function initializeInternationalTrade(state: GameState): void {
  if (!state.worldMarket) {
    const prices = {} as Record<MarketCommodityId, number>;
    const prevPrices = {} as Record<MarketCommodityId, number>;
    const demandIndex = {} as Record<MarketCommodityId, number>;
    const supplyIndex = {} as Record<MarketCommodityId, number>;
    for (const def of COMMODITY_DEFS) {
      const p = def.id === 'oil' ? state.globalOilPrice || def.baseUsd : def.id === 'food' ? state.globalFoodPrice || def.baseUsd : def.baseUsd;
      prices[def.id] = p;
      prevPrices[def.id] = p;
      demandIndex[def.id] = 100;
      supplyIndex[def.id] = 100;
    }
    state.worldMarket = {
      prices,
      prevPrices,
      demandIndex,
      supplyIndex,
      activeShocks: [],
    };
  }

  if (!Array.isArray(state.agreements)) state.agreements = [];
  if (!Array.isArray(state.agreementProposals)) state.agreementProposals = [];
  if (!Array.isArray(state.agreementHistory)) state.agreementHistory = [];

  if (!state.tradeRoutes || state.tradeRoutes.length === 0) {
    state.tradeRoutes = [
      { id: 'RT_SUEZ', nameTR: 'Süveyş Kanalı & Kızıldeniz Koridoru', kind: 'sea', corridorTag: 'suez', controllerId: state.countries.EGY ? 'EGY' : state.playerCountryId, isClosed: false, piracyRisk: 18, submarineThreat: 8, costMult: 1.0, transitDays: 12, cargoCapacity: 480, escortLevel: 55, tollIncomeMonthly: 1850 },
      { id: 'RT_STRAITS', nameTR: 'Türk Boğazları & Karadeniz Hattı', kind: 'sea', corridorTag: 'turkish_straits', controllerId: state.countries.TUR ? 'TUR' : state.playerCountryId, isClosed: false, piracyRisk: 6, submarineThreat: 5, costMult: 0.92, transitDays: 6, cargoCapacity: 360, escortLevel: 72, tollIncomeMonthly: 1420 },
      { id: 'RT_GIBRALTAR', nameTR: 'Cebelitarık & Akdeniz-Atlantik', kind: 'sea', corridorTag: 'gibraltar', controllerId: state.countries.ESP ? 'ESP' : state.playerCountryId, isClosed: false, piracyRisk: 8, submarineThreat: 6, costMult: 0.96, transitDays: 9, cargoCapacity: 420, escortLevel: 68, tollIncomeMonthly: 1120 },
      { id: 'RT_MALACCA', nameTR: 'Malakka Boğazı & Hint-Pasifik', kind: 'sea', corridorTag: 'malacca', controllerId: state.countries.MYS ? 'MYS' : state.countries.IDN ? 'IDN' : state.playerCountryId, isClosed: false, piracyRisk: 24, submarineThreat: 10, costMult: 1.05, transitDays: 15, cargoCapacity: 560, escortLevel: 60, tollIncomeMonthly: 2150 },
      { id: 'RT_PANAMA', nameTR: 'Panama Kanalı Koridoru', kind: 'sea', corridorTag: 'panama', controllerId: state.countries.PAN ? 'PAN' : state.countries.USA ? 'USA' : state.playerCountryId, isClosed: false, piracyRisk: 9, submarineThreat: 4, costMult: 1.02, transitDays: 10, cargoCapacity: 440, escortLevel: 70, tollIncomeMonthly: 1680 },
      { id: 'RT_KIEL', nameTR: 'Kiel Kanalı (Kuzey-Baltık)', kind: 'sea', corridorTag: 'kiel', controllerId: state.countries.DEU ? 'DEU' : state.playerCountryId, isClosed: false, piracyRisk: 3, submarineThreat: 5, costMult: 0.94, transitDays: 4, cargoCapacity: 280, escortLevel: 76, tollIncomeMonthly: 920 },
      { id: 'RT_CORINTH', nameTR: 'Korint Kanalı (Ege-İyon)', kind: 'sea', corridorTag: 'corinth', controllerId: state.countries.GRC ? 'GRC' : state.playerCountryId, isClosed: false, piracyRisk: 4, submarineThreat: 4, costMult: 0.95, transitDays: 3, cargoCapacity: 170, escortLevel: 68, tollIncomeMonthly: 520 },
      { id: 'RT_VOLGA_DON', nameTR: 'Volga-Don Kanalı (Hazar-Azak)', kind: 'sea', corridorTag: 'volga_don', controllerId: state.countries.RUS ? 'RUS' : state.playerCountryId, isClosed: false, piracyRisk: 4, submarineThreat: 2, costMult: 1.04, transitDays: 8, cargoCapacity: 220, escortLevel: 72, tollIncomeMonthly: 690 },
      { id: 'RT_WHITE_SEA', nameTR: 'Beyaz Deniz-Baltık Kanalı', kind: 'sea', corridorTag: 'white_sea_baltic', controllerId: state.countries.RUS ? 'RUS' : state.playerCountryId, isClosed: false, piracyRisk: 3, submarineThreat: 4, costMult: 1.08, transitDays: 9, cargoCapacity: 180, escortLevel: 70, tollIncomeMonthly: 540 },
      { id: 'RT_MIDDLE_RAIL', nameTR: 'Orta Koridor Demir & Karayolu', kind: 'rail', corridorTag: 'middle_corridor', controllerId: state.countries.TUR ? 'TUR' : state.playerCountryId, isClosed: false, piracyRisk: 4, submarineThreat: 0, costMult: 1.12, transitDays: 14, cargoCapacity: 240, escortLevel: 65, tollIncomeMonthly: 840 },
      { id: 'RT_NATLANTIC', nameTR: 'Kuzey Atlantik Konvoy Hattı', kind: 'sea', corridorTag: 'north_atlantic', controllerId: state.countries.USA ? 'USA' : state.playerCountryId, isClosed: false, piracyRisk: 5, submarineThreat: 14, costMult: 0.95, transitDays: 8, cargoCapacity: 510, escortLevel: 78, tollIncomeMonthly: 1350 },
      { id: 'RT_AIRCARGO', nameTR: 'Kıtalararası Hava Kargo Ağı', kind: 'air', corridorTag: 'red_sea', controllerId: state.countries.DEU ? 'DEU' : state.playerCountryId, isClosed: false, piracyRisk: 2, submarineThreat: 0, costMult: 1.48, transitDays: 2, cargoCapacity: 140, escortLevel: 85, tollIncomeMonthly: 760 },
    ];
  }

  if (!state.canalStates) {
    state.canalStates = {};
    for (const cn of WORLD_CANALS) {
      const ctrl = cn.borderCountries.find((id) => Boolean(state.countries[id])) || state.playerCountryId;
      state.canalStates[cn.id] = {
        isClosed: false,
        expanded: false,
        level: 1,
        tollMult: 1.0,
        controllerId: ctrl,
      };
    }
  }

  if (!state.lakeHealth) {
    state.lakeHealth = {};
    for (const lk of WORLD_LAKES) {
      state.lakeHealth[lk.id] = {
        waterLevel: lk.poly2026 && state.scenarioId === '2026' ? 42 : 95,
        pollution: lk.poly2026 && state.scenarioId === '2026' ? 45 : 12,
        droughtUntilDay: 0,
      };
    }
  }

  if (!state.sectorEmbargoes) {
    state.sectorEmbargoes = [];
  }

  for (const c of Object.values(state.countries)) {
    if (!c.economy.tradeProfile) {
      c.economy.tradeProfile = getDefaultCountryTradeProfile(c);
    } else if (!c.economy.tradeProfile.personalHoard) {
      c.economy.tradeProfile.personalHoard = {};
    }
  }

  seedWorldMultilateralAgreements(state);
}

export function seedWorldMultilateralAgreements(state: GameState): void {
  if (!state.agreements) state.agreements = [];
  if (state.agreements.some((a) => a.isGlobalSeed)) return;

  const valid = (ids: string[]) => ids.filter((id) => Boolean(state.countries[id]));
  const addSeed = (spec: {
    id: string;
    type: AgreementType;
    titleTR: string;
    detailsTR: string;
    members: string[];
    openToJoin: boolean;
    minJoinRelation?: number;
    maxMembers?: number;
    years?: number;
  }) => {
    const members = valid(spec.members);
    if (members.length < 2) return;
    if (state.agreements!.some((a) => a.id === spec.id)) return;
    const years = spec.years ?? 10;
    state.agreements!.push({
      id: spec.id,
      type: spec.type,
      fromCountryId: members[0],
      toCountryId: members[1],
      memberCountryIds: members,
      openToJoin: spec.openToJoin,
      minJoinRelation: spec.minJoinRelation ?? (spec.type === 'defense_alliance' || spec.type === 'military_coalition' ? 10 : -15),
      maxMembers: spec.maxMembers ?? (spec.openToJoin ? 16 : members.length),
      durationYears: years,
      durationMonths: years * 12,
      remainingMonths: years * 12,
      createdDay: state.day,
      expiresDay: state.day + years * 365,
      status: 'active',
      titleTR: spec.titleTR,
      detailsTR: spec.detailsTR,
      tariffReductionPct: spec.type === 'free_trade' || spec.type === 'customs_union' || spec.type === 'economic_union' ? 60 : undefined,
      isGlobalSeed: true,
    });
  };

  if (state.scenarioId === '1914') {
    addSeed({
      id: 'SEED_TRIPLE_ENTENTE_1914',
      type: 'defense_alliance',
      titleTR: 'Üçlü İtilaf (Entente) Savunma İttifakı',
      detailsTR: 'İngiltere, Fransa ve Rusya arasında karşılıklı savunma ve seferberlik koordinasyonu.',
      members: ['GBR', 'FRA', 'RUS'],
      openToJoin: true,
      minJoinRelation: 0,
      maxMembers: 14,
    });
    addSeed({
      id: 'SEED_CENTRAL_POWERS_1914',
      type: 'defense_alliance',
      titleTR: 'Üçlü İttifak / İttifak Devletleri Paktı',
      detailsTR: 'Almanya, Avusturya-Macaristan ve Osmanlı ekseninde ortak savunma ve ikmal anlaşması.',
      members: ['DEU', 'AUT', 'TUR'],
      openToJoin: true,
      minJoinRelation: 0,
      maxMembers: 12,
    });
    addSeed({
      id: 'SEED_BALKAN_LEAGUE_1914',
      type: 'mutual_aid_pact',
      titleTR: 'Balkan Antlaşması & Karşılıklı Yardım',
      detailsTR: 'Balkan devletleri arasında sınır güvenliği ve bölgesel dayanışma paktı.',
      members: ['SRB', 'GRC', 'MNE', 'ROU'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 8,
    });
    addSeed({
      id: 'SEED_HAGUE_ARMS_1914',
      type: 'arms_control',
      titleTR: 'Lahey Deniz & Barış Sözleşmesi',
      detailsTR: 'Sivil deniz taşımacılığı, tarafsızlık hukuku ve uluslararası arabuluculuk ilkeleri.',
      members: ['NLD', 'SWE', 'NOR', 'DNK', 'CHE', 'ESP'],
      openToJoin: true,
      minJoinRelation: -20,
      maxMembers: 18,
    });
    addSeed({
      id: 'SEED_LATIN_MONETARY_1914',
      type: 'currency_union',
      titleTR: 'Latin Para Birliği (Altın & Gümüş Standardı)',
      detailsTR: 'Avrupa ülkeleri arasında sabit değerli sikke ve gümrük uyumu anlaşması.',
      members: ['FRA', 'BEL', 'CHE', 'ITA', 'GRC'],
      openToJoin: false,
      maxMembers: 6,
    });
    addSeed({
      id: 'SEED_PAN_AMERICAN_1914',
      type: 'free_trade',
      titleTR: 'Pan-Amerikan Ticaret & Diplomasi Birliği',
      detailsTR: 'Amerika kıtasında ticaret kolaylığı, liman güvenliği ve arabuluculuk forumu.',
      members: ['USA', 'BRA', 'ARG', 'CHL', 'MEX'],
      openToJoin: true,
      minJoinRelation: -15,
      maxMembers: 16,
    });
    addSeed({
      id: 'SEED_ANGLO_JAPAN_1914',
      type: 'maritime_security',
      titleTR: 'İngiliz-Japon Deniz İttifakı',
      detailsTR: 'Pasifik ve Hint Okyanusu için kapalı ikili deniz güvenliği antlaşması.',
      members: ['GBR', 'JPN'],
      openToJoin: false,
      maxMembers: 2,
    });
    addSeed({
      id: 'SEED_SCANDINAVIAN_NEUTRAL_1914',
      type: 'non_aggression',
      titleTR: 'İskandinav Tarafsızlık & Deniz Paktı',
      detailsTR: 'Kuzey Denizi ve Baltık’ta ortak ticaret gemisi güvenliği ve tarafsızlık bloğu.',
      members: ['SWE', 'NOR', 'DNK'],
      openToJoin: false,
      maxMembers: 4,
    });
    addSeed({
      id: 'SEED_TREATY_OF_LONDON_1914',
      type: 'maritime_security',
      titleTR: 'Londra Boğazlar & Belçika Garanti Antlaşması',
      detailsTR: 'Büyük güçlerin stratejik geçitler ve tarafsız devletler üzerindeki diplomatik garantisi.',
      members: ['GBR', 'FRA', 'RUS', 'BEL'],
      openToJoin: false,
      maxMembers: 5,
    });
  } else if (state.scenarioId === '1920') {
    addSeed({
      id: 'SEED_LEAGUE_OF_NATIONS_1920',
      type: 'non_aggression',
      titleTR: 'Milletler Cemiyeti (Cemiyet-i Akvam)',
      detailsTR: 'Savaş sonrası ortak güvenlik, silahsızlanma ve uluslararası diplomasi forumu.',
      members: ['GBR', 'FRA', 'ITA', 'JPN', 'BEL', 'POL', 'BRA', 'CAN'],
      openToJoin: true,
      minJoinRelation: -15,
      maxMembers: 28,
    });
    addSeed({
      id: 'SEED_LITTLE_ENTENTE_1920',
      type: 'defense_alliance',
      titleTR: 'Küçük İtilaf (Little Entente)',
      detailsTR: 'Orta Avrupa sınırlarını koruma amaçlı bölgesel savunma bloğu.',
      members: ['CZE', 'ROU', 'SRB', 'YUG'],
      openToJoin: false,
      maxMembers: 5,
    });
    addSeed({
      id: 'SEED_FRANCO_POLISH_1920',
      type: 'defense_alliance',
      titleTR: 'Fransız-Polonya Askeri İttifakı',
      detailsTR: 'Kıta Avrupası’nda karşılıklı savunma ve subay eğitimi garantisi.',
      members: ['FRA', 'POL', 'BEL'],
      openToJoin: true,
      minJoinRelation: 5,
      maxMembers: 8,
    });
    addSeed({
      id: 'SEED_RECONSTRUCTION_TRADE_1920',
      type: 'free_trade',
      titleTR: 'Atlantik İmar & Savaş Sonrası Ticaret Fonu',
      detailsTR: 'Tahıl, kömür ve liman onarımı için gümrük kolaylığı ve kredi koordinasyonu.',
      members: ['USA', 'GBR', 'FRA', 'CAN'],
      openToJoin: true,
      minJoinRelation: -5,
      maxMembers: 16,
    });
    addSeed({
      id: 'SEED_WASHINGTON_NAVAL_1920',
      type: 'arms_control',
      titleTR: 'Washington Deniz Silahlanması Sınırlama Paktı',
      detailsTR: 'Büyük donanma güçleri arasında zırhlı tonajı ve silahlanma tavanı anlaşması.',
      members: ['USA', 'GBR', 'JPN', 'FRA', 'ITA'],
      openToJoin: false,
      maxMembers: 6,
    });
    addSeed({
      id: 'SEED_GENOA_ECONOMIC_1920',
      type: 'economic_union',
      titleTR: 'Cenova Mali İyileştirme & Gümrük Anlaşması',
      detailsTR: 'Savaş sonrası hiperenflasyona karşı ortak ticaret ve altın rezervi istişare forumu.',
      members: ['GBR', 'FRA', 'ITA', 'BEL', 'NLD', 'CHE'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 16,
    });
    addSeed({
      id: 'SEED_BALTIC_ENTENTE_1920',
      type: 'regional_confederation',
      titleTR: 'Baltık Dayanışma & Bağımsızlık Paktı',
      detailsTR: 'Yeni bağımsızlığını kazanan Baltık ve Kuzey ülkelerinin güvenlik iş birliği.',
      members: ['EST', 'LVA', 'LTU', 'FIN'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 8,
    });
    addSeed({
      id: 'SEED_SAN_REMO_OIL_1920',
      type: 'energy',
      titleTR: 'San Remo Petrol & Enerji Paylaşım Antlaşması',
      detailsTR: 'Orta Doğu petrol imtiyazları ve enerji hatlarına dair kapalı büyük güç anlaşması.',
      members: ['GBR', 'FRA'],
      openToJoin: false,
      maxMembers: 3,
    });
  } else if (state.scenarioId === '1939') {
    addSeed({
      id: 'SEED_ALLIES_1939',
      type: 'military_coalition',
      titleTR: 'Müttefikler (Allies) Ortak Savunma Koalisyonu',
      detailsTR: 'Çok cepheli ortak askeri harekât, deniz ablukası ve lojistik destek ittifakı.',
      members: ['GBR', 'FRA', 'POL', 'CAN', 'AUS', 'NZL', 'ZAF'],
      openToJoin: true,
      minJoinRelation: 5,
      maxMembers: 24,
    });
    addSeed({
      id: 'SEED_STEEL_PACT_1939',
      type: 'defense_alliance',
      titleTR: 'Çelik Paktı — Mihver (Axis) İttifakı',
      detailsTR: 'Ağır sanayi, hammadde ve ortak askeri koordinasyon ekseni.',
      members: ['DEU', 'ITA', 'JPN'],
      openToJoin: true,
      minJoinRelation: 10,
      maxMembers: 10,
    });
    addSeed({
      id: 'SEED_ANTI_COMINTERN_1939',
      type: 'intelligence_pact',
      titleTR: 'Anti-Komintern İstihbarat & Güvenlik Paktı',
      detailsTR: 'Siyasi istihbarat, karşı propaganda ve ortak güvenlik paylaşımı.',
      members: ['DEU', 'JPN', 'ITA', 'ESP', 'HUN'],
      openToJoin: true,
      minJoinRelation: 5,
      maxMembers: 12,
    });
    addSeed({
      id: 'SEED_MOLOTOV_RIBBENTROP_1939',
      type: 'non_aggression',
      titleTR: 'Alman-Sovyet Saldırmazlık Paktı (Gizli)',
      detailsTR: 'Doğu Avrupa etki alanları ve hammadde takasına dair kapalı ikili pakt.',
      members: ['DEU', 'RUS'],
      openToJoin: false,
      maxMembers: 2,
    });
    addSeed({
      id: 'SEED_BALKAN_ENTENTE_1939',
      type: 'defense_alliance',
      titleTR: 'Balkan Antantı (1934–1939)',
      detailsTR: 'Türkiye, Yunanistan, Romanya ve Yugoslavya arasında bölgesel statüko güvencesi.',
      members: ['TUR', 'GRC', 'ROU', 'YUG', 'SRB'],
      openToJoin: true,
      minJoinRelation: -5,
      maxMembers: 8,
    });
    addSeed({
      id: 'SEED_SAADABAD_PACT_1939',
      type: 'non_aggression',
      titleTR: 'Sadabad Paktı (Orta Doğu & İran)',
      detailsTR: 'Türkiye, İran, Irak ve Afganistan arasında saldırmazlık ve sınır güvenliği antlaşması.',
      members: ['TUR', 'IRN', 'IRQ', 'AFG'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 8,
    });
    addSeed({
      id: 'SEED_COMMONWEALTH_1939',
      type: 'customs_union',
      titleTR: 'İngiliz Milletler Topluluğu (Ottawa Ticaret Birliği)',
      detailsTR: 'İmparatorluk ve dominyonlar arası tercihli gümrük ve ham madde arz ortaklığı.',
      members: ['GBR', 'CAN', 'AUS', 'NZL', 'ZAF', 'IND'],
      openToJoin: false,
      maxMembers: 8,
    });
    addSeed({
      id: 'SEED_NEUTRAL_TRADE_1939',
      type: 'customs_union',
      titleTR: 'Tarafsız Ülkeler Konvoy & Ticaret Birliği',
      detailsTR: 'Savaş dışı ülkeler arasında konvoy güvenliği ve temel emtia arz ortaklığı.',
      members: ['CHE', 'SWE', 'ESP', 'PRT', 'TUR'],
      openToJoin: true,
      minJoinRelation: -15,
      maxMembers: 14,
    });
    addSeed({
      id: 'SEED_PAN_AMERICAN_SEC_1939',
      type: 'maritime_security',
      titleTR: 'Panama Tarafsızlık & Kıtasal Güvenlik Kuşağı',
      detailsTR: 'Amerika kıtası sularında ortak devriye ve ticaret güvenliği bildirgesi.',
      members: ['USA', 'BRA', 'ARG', 'MEX', 'CHL'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 18,
    });
  } else {
    // 2026 Modern Era authentic global alliances & treaties (mix of open joinable and closed/exclusive)
    addSeed({
      id: 'SEED_NATO_2026',
      type: 'defense_alliance',
      titleTR: 'NATO — Kuzey Atlantik Antlaşması Örgütü',
      detailsTR: 'Madde 5 toplu savunma garantisi, ortak komuta, tatbikat ve hava/deniz istihbarat paylaşımı.',
      members: ['USA', 'GBR', 'DEU', 'FRA', 'ITA', 'TUR', 'POL', 'ESP', 'CAN', 'NLD', 'NOR', 'GRC', 'SWE', 'FIN'],
      openToJoin: true,
      minJoinRelation: 10,
      maxMembers: 32,
    });
    addSeed({
      id: 'SEED_EU_2026',
      type: 'economic_union',
      titleTR: 'AB — Avrupa Birliği',
      detailsTR: 'Tek pazar, serbest dolaşım, ortak gümrük ve geniş kapsamlı ekonomik entegrasyon birliği.',
      members: ['DEU', 'FRA', 'ITA', 'ESP', 'NLD', 'POL', 'SWE', 'GRC', 'BEL', 'AUT', 'PRT', 'FIN', 'ROU'],
      openToJoin: true,
      minJoinRelation: 5,
      maxMembers: 28,
    });
    addSeed({
      id: 'SEED_BRICS_2026',
      type: 'mutual_aid_pact',
      titleTR: 'BRICS+ — Gelişen Ekonomiler İş Birliği',
      detailsTR: 'Çok kutuplu ticaret, alternatif finansal kalkınma bankası ve stratejik dayanışma bloku.',
      members: ['BRA', 'RUS', 'IND', 'CHN', 'ZAF', 'EGY', 'ETH', 'IRN', 'ARE', 'IDN'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 22,
    });
    addSeed({
      id: 'SEED_TDT_2026',
      type: 'regional_confederation',
      titleTR: 'TDT — Türk Devletleri Teşkilatı',
      detailsTR: 'Ortak savunma, ticaret koridoru, enerji ve kültürel dayanışma hedefleyen genişlemeye açık teşkilat.',
      members: ['TUR', 'AZE', 'KAZ', 'UZB', 'KGZ'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 16,
    });
    addSeed({
      id: 'SEED_SCO_2026',
      type: 'counter_terror_pact',
      titleTR: 'ŞİÖ (SCO) — Şanghay İşbirliği Örgütü',
      detailsTR: 'Avrasya güvenlik, sınır istikrarı ve terör/kaçakçılık ağlarına karşı ortak istihbarat paktı.',
      members: ['CHN', 'RUS', 'IND', 'PAK', 'KAZ', 'UZB', 'KGZ', 'IRN', 'BLR'],
      openToJoin: true,
      minJoinRelation: -5,
      maxMembers: 18,
    });
    addSeed({
      id: 'SEED_ASEAN_2026',
      type: 'free_trade',
      titleTR: 'ASEAN — Güneydoğu Asya Milletler Birliği',
      detailsTR: 'Bölgesel serbest ticaret, gümrük kolaylığı ve Asya-Pasifik tedarik zinciri ortaklığı.',
      members: ['IDN', 'MYS', 'THA', 'VNM', 'PHL', 'SGP'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 14,
    });
    addSeed({
      id: 'SEED_AU_2026',
      type: 'mutual_aid_pact',
      titleTR: 'Afrika Birliği (AU)',
      detailsTR: 'Kıtasal barış, altyapı kalkınması ve Afrika serbest ticaret alanı koordinasyon birliği.',
      members: ['ZAF', 'EGY', 'NGA', 'ETH', 'KEN', 'MAR', 'DZA', 'GHA'],
      openToJoin: true,
      minJoinRelation: -20,
      maxMembers: 28,
    });
    addSeed({
      id: 'SEED_ARAB_LEAGUE_2026',
      type: 'visa_free',
      titleTR: 'Arap Birliği — Bölgesel Diplomasi Konseyi',
      detailsTR: 'Orta Doğu ve Kuzey Afrika ülkeleri arasında siyasi, ticari ve kültürel iş birliği forumu.',
      members: ['EGY', 'SAU', 'ARE', 'JOR', 'IRQ', 'MAR', 'DZA', 'TUN', 'QAT', 'KWT'],
      openToJoin: true,
      minJoinRelation: -15,
      maxMembers: 22,
    });
    addSeed({
      id: 'SEED_MERCOSUR_2026',
      type: 'customs_union',
      titleTR: 'MERCOSUR — Güney Ortak Pazarı',
      detailsTR: 'Güney Amerika gümrük birliği, ortak dış tarife ve tarım/enerji ticaret anlaşması.',
      members: ['BRA', 'ARG', 'URY', 'PRY'],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 12,
    });
    addSeed({
      id: 'SEED_CSTO_2026',
      type: 'defense_alliance',
      titleTR: 'KGAÖ (CSTO) — Kolektif Güvenlik Örgütü',
      detailsTR: 'Avrasya savunma bloku, ortak hava savunma ağı ve karşılıklı askeri destek anlaşması.',
      members: ['RUS', 'BLR', 'KAZ', 'KGZ', 'TJK'],
      openToJoin: false,
      maxMembers: 6,
    });
    addSeed({
      id: 'SEED_G7_CLOSED_2026',
      type: 'research_pact',
      titleTR: 'G7 — Sanayileşmiş Ülkeler Zirvesi',
      detailsTR: 'Dış katılıma kapalı ileri ekonomi, yapay zekâ, çip ve küresel finans koordinasyon grubu.',
      members: ['USA', 'GBR', 'DEU', 'FRA', 'ITA', 'JPN', 'CAN'],
      openToJoin: false,
      maxMembers: 7,
    });
    addSeed({
      id: 'SEED_INTEL_FIVE_EYES_2026',
      type: 'intelligence_pact',
      titleTR: 'Beş Gözler (Five Eyes) İstihbarat Ağı',
      detailsTR: 'Dış katılıma kapalı yüksek düzeyli istihbarat ve siber güvenlik paylaşım ittifakı.',
      members: ['USA', 'GBR', 'CAN', 'AUS', 'NZL'],
      openToJoin: false,
      maxMembers: 5,
    });
    addSeed({
      id: 'SEED_OPEC_PLUS_GULF_2026',
      type: 'energy',
      titleTR: 'OPEC+ Körfez Enerji Koordinasyonu',
      detailsTR: 'Başlıca petrol ve doğalgaz üreticileri arasında kapalı üretim ve fiyat koordinasyon anlaşması.',
      members: ['SAU', 'ARE', 'QAT', 'KWT', 'IRQ', 'RUS'],
      openToJoin: false,
      maxMembers: 6,
    });
    addSeed({
      id: 'SEED_QUAD_MARITIME_2026',
      type: 'maritime_security',
      titleTR: 'QUAD — Hint-Pasifik Güvenlik Diyaloğu',
      detailsTR: 'Hint ve Pasifik Okyanusunda ortak deniz güvenliği ve stratejik devriye koalisyonu.',
      members: ['USA', 'AUS', 'JPN', 'IND'],
      openToJoin: false,
      maxMembers: 4,
    });
    addSeed({
      id: 'SEED_CURRENCY_UNION_CLOSED_2026',
      type: 'currency_union',
      titleTR: 'Avro Bölgesi Merkez Bankaları Birliği',
      detailsTR: 'Sıkı mali kriterlere tabi kapalı ortak para ve merkez bankası koordinasyon anlaşması.',
      members: ['DEU', 'FRA', 'ITA', 'ESP', 'NLD', 'AUT', 'BEL', 'FIN', 'PRT'],
      openToJoin: false,
      maxMembers: 9,
    });
    addSeed({
      id: 'SEED_QUAD_ARMS_2026',
      type: 'arms_control',
      titleTR: 'Stratejik Nükleer & Füze Sınırlama Sözleşmesi',
      detailsTR: 'Büyük güçler arasında özel silahlanma tavanı ve şeffaflık anlaşması.',
      members: ['USA', 'RUS'],
      openToJoin: false,
      maxMembers: 2,
    });
  }
}

export function getCommodityStock(country: Country, commodity: MarketCommodityId): number {
  const res = country.economy.resources;
  const chains = country.economy.industrialChains;
  switch (commodity) {
    case 'oil':
    case 'food':
    case 'iron':
    case 'coal':
    case 'gold':
    case 'silver':
    case 'uranium':
    case 'lithium':
    case 'timber':
      return Math.round(res[commodity] || 0);
    case 'steel':
      return Math.round(chains?.steel ?? res.iron * 0.6);
    case 'chips':
      return Math.round(chains?.chips ?? 15);
    case 'gas':
      return Math.round((chains?.fuel ?? 30) + res.oil * 0.45);
    case 'copper':
      return Math.round(res.iron * 0.55 + res.lithium * 0.6);
    case 'weapons':
      return Math.round(chains?.armorHardware ?? 20);
  }
}

export function addCommodityStock(country: Country, commodity: MarketCommodityId, delta: number): void {
  const res = country.economy.resources;
  if (!country.economy.industrialChains) {
    country.economy.industrialChains = { steel: 25, machinery: 18, fuel: Math.round(res.oil || 0), chips: 10, processedFood: 40, armorHardware: 12, infantryGear: 80 };
  }
  const ch = country.economy.industrialChains!;
  switch (commodity) {
    case 'oil':
      res.oil = Math.max(0, Math.round((res.oil || 0) + delta));
      country.economy.fuelReserve = res.oil;
      ch.fuel = res.oil;
      break;
    case 'food':
    case 'iron':
    case 'coal':
    case 'gold':
    case 'silver':
    case 'uranium':
    case 'lithium':
    case 'timber':
      res[commodity] = Math.max(0, Math.round((res[commodity] || 0) + delta));
      break;
    case 'steel':
      ch.steel = Math.max(0, Math.round(ch.steel + delta));
      break;
    case 'chips':
      ch.chips = Math.max(0, Math.round(ch.chips + delta));
      break;
    case 'gas':
      res.oil = Math.max(0, Math.round((res.oil || 0) + delta * 0.35));
      country.economy.fuelReserve = res.oil;
      ch.fuel = res.oil;
      break;
    case 'copper':
      res.iron = Math.max(0, Math.round((res.iron || 0) + delta * 0.8));
      break;
    case 'weapons':
      ch.armorHardware = Math.max(0, Math.round(ch.armorHardware + delta));
      break;
  }
}

export function isMaritimeOilRouteBlocked(state: GameState, sellerId: string, buyerId: string): { blocked: boolean; reasonTR: string } {
  const buyer = state.countries[buyerId];
  const seller = state.countries[sellerId];
  if (!buyer || !seller) return { blocked: false, reasonTR: '' };

  // 1. Strategic strait closed or blockaded by a hostile power
  const straits = state.straitStates ? Object.values(state.straitStates) : [];
  for (const st of straits) {
    if (st.policy === 'closed' || st.blockadedByCountryId) {
      const hostileToBuyer = st.controllerIds.some((cid) => buyer.relations[cid]?.atWar) || (st.blockadedByCountryId ? buyer.relations[st.blockadedByCountryId]?.atWar : false);
      const hostileToSeller = st.controllerIds.some((cid) => seller.relations[cid]?.atWar) || (st.blockadedByCountryId ? seller.relations[st.blockadedByCountryId]?.atWar : false);
      if (hostileToBuyer || hostileToSeller) {
        return { blocked: true, reasonTR: `${st.nameTR} kapalı/ablukada olduğu için deniz petrol sevkiyatı kesildi` };
      }
    }
  }

  // 2. Hostile naval blockade (trespass / wartime enemy naval fleet stationed in buyer/seller coastal provinces)
  const enemyAtBuyerPort = Object.values(state.armies).some((a) => {
    if (a.manpower <= 0) return false;
    if (a.unitType !== 'navy' && a.unitType !== 'carrier' && a.unitType !== 'submarine') return false;
    const prov = state.provinces[a.provinceId];
    if (!prov) return false;
    return (prov.owner === buyerId || prov.owner === sellerId) && Boolean(buyer.relations[a.ownerId]?.atWar || seller.relations[a.ownerId]?.atWar);
  });
  if (enemyAtBuyerPort) {
    return { blocked: true, reasonTR: 'Düşman donanma ablukası petrol tedarikini kesti' };
  }

  return { blocked: false, reasonTR: '' };
}

export function computeCountryLocalPrices(
  state: GameState,
  countryId: string
): Record<MarketCommodityId, { worldUsd: number; localUsd: number; statusLabel: 'Üretici İndirimi' | 'Dengeli' | 'İthalat Primi' | 'Kıtlık Baskısı' }> {
  initializeInternationalTrade(state);
  const market = state.worldMarket!;
  const c = state.countries[countryId];
  const out = {} as Record<MarketCommodityId, { worldUsd: number; localUsd: number; statusLabel: 'Üretici İndirimi' | 'Dengeli' | 'İthalat Primi' | 'Kıtlık Baskısı' }>;

  const tp = c?.economy.tradeProfile;
  const tariffBoost = 1 + (tp?.importTariffPct ?? 12) * 0.004;
  const fxStress = c ? Math.min(1.35, Math.max(0.9, 1 + (c.economy.inflation - 10) * 0.004)) : 1;

  for (const def of COMMODITY_DEFS) {
    const worldUsd = market.prices[def.id] || def.baseUsd;
    if (!c) {
      out[def.id] = { worldUsd, localUsd: worldUsd, statusLabel: 'Dengeli' };
      continue;
    }
    const stock = getCommodityStock(c, def.id);
    let mult = 1.0;
    let statusLabel: 'Üretici İndirimi' | 'Dengeli' | 'İthalat Primi' | 'Kıtlık Baskısı' = 'Dengeli';
    if (stock >= 180) {
      mult = 0.72;
      statusLabel = 'Üretici İndirimi';
    } else if (stock >= 90) {
      mult = 0.88;
      statusLabel = 'Üretici İndirimi';
    } else if (stock < 22) {
      mult = 1.38;
      statusLabel = 'Kıtlık Baskısı';
    } else if (stock < 55) {
      mult = 1.24;
      statusLabel = 'İthalat Primi';
    }

    if (c.sanctionedBy.length > 0) mult *= 1 + Math.min(0.32, c.sanctionedBy.length * 0.09);

    const localUsd = Math.max(8, Math.round(worldUsd * mult * (statusLabel === 'İthalat Primi' || statusLabel === 'Kıtlık Baskısı' ? tariffBoost : 1) * fxStress));
    out[def.id] = { worldUsd, localUsd, statusLabel };
  }
  return out;
}

export function getCurrencyMultiplier(country: Country, currency: SettlementCurrency): { rateMod: number; labelTR: string } {
  const fxRatio = country.usdRate / Math.max(0.1, country.baseUsdRate);
  switch (currency) {
    case 'USD':
      return { rateMod: 1.0, labelTR: 'USD (Küresel Rezerv)' };
    case 'EUR':
      return { rateMod: 0.96, labelTR: 'EUR (Avrupa Takası)' };
    case 'GOLD':
      return { rateMod: 0.9, labelTR: 'Altın Karşılığı (Sabit Değer)' };
    case 'LOCAL':
      return { rateMod: Math.min(1.45, Math.max(0.72, fxRatio)), labelTR: `Yerel Para (${country.currencyCode})` };
    case 'CLEARING':
      return { rateMod: 0.92, labelTR: 'İkili Kliring Hesabı' };
    default:
      return { rateMod: 1.0, labelTR: 'İkili Para Mutabakatı' };
  }
}

export function isBlockedByEmbargo(state: GameState, aId: string, bId: string, commodity?: MarketCommodityId): { blocked: boolean; reason?: string } {
  const cA = state.countries[aId];
  const cB = state.countries[bId];
  if (cA?.relations[bId]?.embargo || cB?.relations[aId]?.embargo || cA?.relations[bId]?.atWar) {
    return { blocked: true, reason: 'Genel diplomatik ambargo veya savaş hali.' };
  }
  const embargoes = state.sectorEmbargoes || [];
  for (const emb of embargoes) {
    const involvesPair =
      (emb.imposerId === aId && emb.targetId === bId) ||
      (emb.imposerId === bId && emb.targetId === aId) ||
      (emb.allySupporters.includes(aId) && emb.targetId === bId) ||
      (emb.allySupporters.includes(bId) && emb.targetId === aId);
    if (!involvesPair) continue;
    if (emb.scope === 'full') return { blocked: true, reason: 'Tam kapsamlı ambargo aktif.' };
    if (emb.scope === 'oil_gas' && (commodity === 'oil' || commodity === 'gas')) {
      return { blocked: true, reason: 'Petrol & Doğal Gaz sektör ambargosu aktif.' };
    }
    if (emb.scope === 'weapons' && commodity === 'weapons') {
      return { blocked: true, reason: 'Silah & savunma ambargosu aktif.' };
    }
    if (emb.scope === 'tech_chips' && (commodity === 'chips' || commodity === 'lithium')) {
      return { blocked: true, reason: 'Teknoloji & çip ambargosu aktif.' };
    }
    if (emb.scope === 'banking') {
      return { blocked: true, reason: 'Bankacılık & SWIFT ödeme kısıtlaması aktif (yalnızca altın veya mal takası mümkün).' };
    }
  }
  return { blocked: false };
}

export function executeOneTimeSale(
  state: GameState,
  actorId: string,
  targetId: string,
  commodity: MarketCommodityId,
  amount: number,
  direction: 'import' | 'export',
  currency: SettlementCurrency = 'USD',
  isSecret = false
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Geçersiz ticaret ortağı.' };

  if (target.economy.tradeProfile?.whitelistOnly && !target.economy.tradeProfile.whitelistedPartnerIds.includes(actorId)) {
    return { ok: false, msg: `${target.nameTR} yalnızca izin verdiği ülkelerle ticaret yapıyor.` };
  }
  const emb = isBlockedByEmbargo(state, actorId, targetId, commodity);
  if (emb.blocked && currency !== 'GOLD') {
    return { ok: false, msg: `${emb.reason}` };
  }

  const cleanAmt = Math.max(5, Math.min(500, Math.round(amount)));
  const seller = direction === 'export' ? actor : target;
  const buyer = direction === 'export' ? target : actor;
  const supplyCheck = validateTradeExportCapacity(state, seller.id, commodity, cleanAmt);
  if (!supplyCheck.ok) {
    return { ok: false, msg: supplyCheck.reasonTR || `${seller.nameTR} bu malı ihraç edemez.` };
  }
  const avail = getCommodityStock(seller, commodity);
  if (avail < cleanAmt) {
    return { ok: false, msg: `${seller.nameTR} stoğunda yeterli ${commodity.toUpperCase()} yok (Mevcut: ${avail}).` };
  }

  const localPrices = computeCountryLocalPrices(state, seller.id);
  const unitUsd = localPrices[commodity]?.localUsd || state.worldMarket!.prices[commodity];
  const tariffPct = (buyer.economy.tradeProfile?.importTariffPct ?? 12) + (seller.economy.tradeProfile?.exportTariffPct ?? 6);
  const currMod = getCurrencyMultiplier(buyer, currency).rateMod;
  const totalUsd = Math.round(cleanAmt * unitUsd * (1 + tariffPct / 100) * currMod);
  const treasuryCost = Math.round(totalUsd * 0.42);

  if (buyer.economy.treasury < treasuryCost && currency !== 'CLEARING') {
    return { ok: false, msg: `${buyer.nameTR} hazinesi bu spot alım için yetersiz (${treasuryCost} gerekli).` };
  }

  addCommodityStock(seller, commodity, -cleanAmt);
  addCommodityStock(buyer, commodity, cleanAmt);
  buyer.economy.treasury = Math.max(0, buyer.economy.treasury - treasuryCost);
  seller.economy.treasury += Math.round(totalUsd * 0.38);

  const bTp = buyer.economy.tradeProfile!;
  const sTp = seller.economy.tradeProfile!;
  bTp.totalImportsUsd += totalUsd;
  sTp.totalExportsUsd += totalUsd;
  bTp.tariffRevenueMonthly += Math.round(totalUsd * ((bTp.importTariffPct || 10) / 100));
  sTp.tariffRevenueMonthly += Math.round(totalUsd * ((sTp.exportTariffPct || 5) / 100));
  if (currency === 'USD' || currency === 'EUR') {
    sTp.fxReservesUsd += Math.round(totalUsd * 0.35);
    bTp.fxReservesUsd = Math.max(0, bTp.fxReservesUsd - Math.round(totalUsd * 0.25));
  }

  if (isSecret) {
    state.contracts.push({
      id: `tr_once_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      fromCountryId: seller.id,
      toCountryId: buyer.id,
      resource: 'oil',
      commodity,
      contractKind: 'one_time',
      amountPerMonth: cleanAmt,
      pricePerUnitUsd: unitUsd,
      currency,
      isSecret: true,
      discoveredBy: [],
      expiresDay: state.day + 30,
      status: 'active',
    });
  }

  return {
    ok: true,
    msg: `${cleanAmt} br ${COMMODITY_DEFS.find((d) => d.id === commodity)?.labelTR || commodity} tek seferlik ${direction === 'export' ? 'satıldı' : 'satın alındı'} (${totalUsd.toLocaleString('tr-TR')} $ · ${currency}${isSecret ? ' · Gizli' : ''}).`,
  };
}

export function negotiateTradeProposal(
  state: GameState,
  actorId: string,
  targetId: string,
  commodity: MarketCommodityId,
  amountPerMonth: number,
  proposedPriceUsd: number,
  direction: 'import' | 'export'
): { accepted: boolean; counterPriceUsd: number; counterAmount: number; reasonTR: string } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) {
    return { accepted: false, counterPriceUsd: proposedPriceUsd, counterAmount: amountPerMonth, reasonTR: 'Ülke bulunamadı.' };
  }
  const marketPrice = state.worldMarket!.prices[commodity] || 50;
  const rel = target.relations[actorId]?.score ?? 0;
  const relDiscount = rel >= 40 ? 0.08 : rel <= -20 ? -0.14 : 0;

  const exporterId = direction === 'import' ? targetId : actorId;
  const supplyCheck = validateTradeExportCapacity(state, exporterId, commodity, amountPerMonth);
  if (!supplyCheck.ok) {
    return {
      accepted: false,
      counterPriceUsd: proposedPriceUsd,
      counterAmount: supplyCheck.capacity.availableSurplus,
      reasonTR: supplyCheck.reasonTR || 'İhracatçıda yeterli üretim fazlası yok.',
    };
  }

  if (direction === 'import') {
    const minAcceptable = Math.round(marketPrice * (0.94 - relDiscount));
    const maxSupply = Math.max(0, supplyCheck.capacity.availableSurplus);
    const counterAmt = Math.min(amountPerMonth, maxSupply);
    if (proposedPriceUsd < minAcceptable || amountPerMonth > maxSupply) {
      return {
        accepted: false,
        counterPriceUsd: Math.max(minAcceptable, proposedPriceUsd + Math.round((minAcceptable - proposedPriceUsd) * 0.7)),
        counterAmount: counterAmt,
        reasonTR: `${target.nameTR} teklifi düşük buldu; ${minAcceptable} $/br fiyat ve aylık en fazla ${counterAmt} br karşı teklif sundu.`,
      };
    }
    return {
      accepted: true,
      counterPriceUsd: proposedPriceUsd,
      counterAmount: amountPerMonth,
      reasonTR: `${target.nameTR} pazarlık koşullarını kabul etti (${proposedPriceUsd} $/br).`,
    };
  } else {
    const maxPayable = Math.round(marketPrice * (1.08 + relDiscount));
    if (proposedPriceUsd > maxPayable) {
      return {
        accepted: false,
        counterPriceUsd: maxPayable,
        counterAmount: amountPerMonth,
        reasonTR: `${target.nameTR} bu fiyatı yüksek buldu; en fazla ${maxPayable} $/br ödeyebileceğini bildirdi.`,
      };
    }
    return {
      accepted: true,
      counterPriceUsd: proposedPriceUsd,
      counterAmount: amountPerMonth,
      reasonTR: `${target.nameTR} ihracat fiyatınızı onayladı.`,
    };
  }
}

export function createAdvancedTradeContract(
  state: GameState,
  opts: {
    actorId: string;
    targetId: string;
    direction: 'import' | 'export';
    commodity: MarketCommodityId;
    amountPerMonth: number;
    durationYears: 1 | 3 | 5 | 10;
    pricingMode: 'fixed' | 'floating';
    customPriceUsd?: number;
    currency: SettlementCurrency;
    isSecret?: boolean;
    transitCountryId?: string | null;
    participantIds?: string[];
  }
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const actor = state.countries[opts.actorId];
  const target = state.countries[opts.targetId];
  if (!actor || !target || opts.actorId === opts.targetId) {
    return { ok: false, msg: 'Geçersiz sözleşme tarafı.' };
  }

  const fromId = opts.direction === 'export' ? actor.id : target.id;
  const toId = opts.direction === 'export' ? target.id : actor.id;
  const emb = isBlockedByEmbargo(state, fromId, toId, opts.commodity);
  if (emb.blocked && !opts.isSecret) {
    return { ok: false, msg: `${emb.reason}` };
  }
  if (target.economy.tradeProfile?.whitelistOnly && !target.economy.tradeProfile.whitelistedPartnerIds.includes(actor.id)) {
    return { ok: false, msg: `${target.nameTR} ticaret beyaz listesinde değilsiniz.` };
  }

  const worldP = state.worldMarket!.prices[opts.commodity] || 60;
  const priceUsd = Math.max(5, Math.round(opts.customPriceUsd || worldP));
  const cleanQty = Math.max(5, Math.min(400, Math.round(opts.amountPerMonth)));
  const supplyCheck = validateTradeExportCapacity(state, fromId, opts.commodity, cleanQty);
  if (!supplyCheck.ok) {
    return { ok: false, msg: supplyCheck.reasonTR || 'İhracatçı ülke bu malı üretecek kapasiteye sahip değil.' };
  }
  const isMultilateral = Boolean(opts.participantIds && opts.participantIds.length >= 3);

  const mappedRes: TradeContract['resource'] =
    opts.commodity === 'gas' || opts.commodity === 'chips' || opts.commodity === 'weapons' || opts.commodity === 'steel' || opts.commodity === 'copper'
      ? opts.commodity === 'gas'
        ? 'oil'
        : 'iron'
      : opts.commodity;

  state.contracts.push({
    id: `tr_adv_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    fromCountryId: fromId,
    toCountryId: toId,
    resource: mappedRes,
    commodity: opts.commodity,
    contractKind: isMultilateral ? 'multilateral' : 'recurring',
    pricingMode: opts.pricingMode,
    durationYears: opts.durationYears,
    currency: opts.currency,
    isSecret: Boolean(opts.isSecret),
    transitCountryId: opts.transitCountryId || null,
    participantIds: isMultilateral ? opts.participantIds : undefined,
    amountPerMonth: cleanQty,
    pricePerUnitUsd: priceUsd,
    expiresDay: state.day + opts.durationYears * 365,
    status: 'active',
    discoveredBy: [],
  });

  if (opts.transitCountryId && state.countries[opts.transitCountryId]?.relations[actor.id]) {
    state.countries[opts.transitCountryId].relations[actor.id].score = Math.min(100, state.countries[opts.transitCountryId].relations[actor.id].score + 2);
  }

  const label = COMMODITY_DEFS.find((c) => c.id === opts.commodity)?.labelTR || opts.commodity;
  return {
    ok: true,
    msg: `${opts.durationYears} yıllık ${opts.pricingMode === 'fixed' ? 'sabit' : 'piyasa değişken'} fiyatlı ${label} sözleşmesi imzalandı (${cleanQty}/ay · ${opts.currency}${opts.isSecret ? ' · GİZLİ' : ''}${isMultilateral ? ` · ${opts.participantIds!.length} Ülke` : ''}).`,
  };
}

export function terminateAdvancedContract(state: GameState, actorId: string, contractId: string): { ok: boolean; msg: string } {
  const idx = state.contracts.findIndex((c) => c.id === contractId && (c.fromCountryId === actorId || c.toCountryId === actorId || c.participantIds?.includes(actorId)));
  if (idx === -1) return { ok: false, msg: 'Sözleşme bulunamadı.' };
  const removed = state.contracts[idx];
  state.contracts.splice(idx, 1);

  const actor = state.countries[actorId];
  const otherId = removed.fromCountryId === actorId ? removed.toCountryId : removed.fromCountryId;
  const other = state.countries[otherId];
  if (actor?.economy.tradeProfile) {
    actor.economy.tradeProfile.tradeReliability = Math.max(10, actor.economy.tradeProfile.tradeReliability - 8);
  }
  if (other?.relations[actorId]) {
    other.relations[actorId].score = Math.max(-100, other.relations[actorId].score - 10);
  }
  return { ok: true, msg: `${other?.nameTR || otherId} ile ticaret anlaşması feshedildi (-8 Ticaret Güvenilirliği).` };
}

export function sanctionContractBreach(state: GameState, actorId: string, contractId: string): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const ct = state.contracts.find((c) => c.id === contractId);
  if (!ct) return { ok: false, msg: 'Anlaşma bulunamadı.' };
  const violatorId = ct.fromCountryId === actorId ? ct.toCountryId : ct.fromCountryId;
  const violator = state.countries[violatorId];
  if (!violator) return { ok: false, msg: 'İhlal eden ülke bulunamadı.' };

  ct.status = 'sanctioned';
  if (!violator.sanctionedBy.includes(actorId)) violator.sanctionedBy.push(actorId);
  if (violator.economy.tradeProfile) {
    violator.economy.tradeProfile.tradeReliability = Math.max(5, violator.economy.tradeProfile.tradeReliability - 15);
  }
  state.sectorEmbargoes!.push({
    id: `EMB_BR_${Date.now()}`,
    imposerId: actorId,
    targetId: violatorId,
    scope: 'full',
    startedDay: state.day,
    allySupporters: [],
    detectedBypassVia: [],
  });
  state.news.unshift(
    makeNews(state, actorId, 'diplomacy', `SÖZLEŞME İHLALİ YAPTIRIMI: ${violator.nameTR}`, `${state.countries[actorId]?.nameTR}, ticaret taahhüdünü ihlal eden ${violator.nameTR} ülkesine karşı tazminat ve yaptırım kararı aldı.`, true)
  );
  return { ok: true, msg: `${violator.nameTR} sözleşme ihlali nedeniyle yaptırım listesine alındı.` };
}

export function evaluateBarterFairValue(
  state: GameState,
  actorId: string,
  targetId: string,
  offers: Array<{ asset: BarterAssetId; amount: number }>,
  requests: Array<{ asset: BarterAssetId; amount: number }>
): { offerValueUsd: number; requestValueUsd: number; ratioPct: number; accepted: boolean; counterSuggestionTR: string } {
  initializeInternationalTrade(state);
  const market = state.worldMarket!;
  const valOf = (items: Array<{ asset: BarterAssetId; amount: number }>) =>
    items.reduce((sum, item) => {
      const mPrice = (market.prices as Record<string, number>)[item.asset];
      const def = BARTER_ASSET_DEFS.find((d) => d.id === item.asset);
      return sum + Math.max(0, item.amount) * (mPrice || def?.baseUsd || 50);
    }, 0);

  const offerValueUsd = Math.round(valOf(offers));
  const requestValueUsd = Math.round(valOf(requests));
  const eraBias = ERA_TRADE_PROFILES[state.scenarioId]?.barterBias ?? 1;
  const target = state.countries[targetId];
  const rel = target?.relations[actorId]?.score ?? 0;
  const minRatio = Math.max(76, Math.round((92 - rel * 0.14) / eraBias));
  const ratioPct = requestValueUsd > 0 ? Math.round((offerValueUsd / requestValueUsd) * 100) : 100;
  const accepted = offerValueUsd > 0 && requestValueUsd > 0 && ratioPct >= minRatio;

  const gapUsd = Math.max(0, Math.round((requestValueUsd * minRatio) / 100 - offerValueUsd));
  const counterSuggestionTR = accepted
    ? `Adil Takas (%${ratioPct}): ${target?.nameTR || targetId} teklifi kabul etmeye hazır.`
    : `Teklif değeri yetersiz (%${ratioPct}, gereken %${minRatio}). Yaklaşık ${gapUsd.toLocaleString('tr-TR')} $ ek kaynak veya taksit ekleyin.`;

  return { offerValueUsd, requestValueUsd, ratioPct, accepted, counterSuggestionTR };
}

export function proposeMultiBarterDeal(
  state: GameState,
  actorId: string,
  targetId: string,
  offers: Array<{ asset: BarterAssetId; amount: number }>,
  requests: Array<{ asset: BarterAssetId; amount: number }>,
  installments = 1,
  isSecret = false
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Geçersiz takas ortağı.' };

  const cleanInst = Math.max(1, Math.min(24, Math.round(installments)));
  for (const it of offers) {
    if (COMMODITY_DEFS.some((cd) => cd.id === it.asset)) {
      const perSlice = Math.max(1, Math.round(it.amount / cleanInst));
      const chk = validateTradeExportCapacity(state, actorId, it.asset as MarketCommodityId, perSlice);
      if (!chk.ok) return { ok: false, msg: chk.reasonTR || 'Teklif ettiğiniz kaynağı üretmiyorsunuz.' };
    }
  }
  for (const it of requests) {
    if (COMMODITY_DEFS.some((cd) => cd.id === it.asset)) {
      const perSlice = Math.max(1, Math.round(it.amount / cleanInst));
      const chk = validateTradeExportCapacity(state, targetId, it.asset as MarketCommodityId, perSlice);
      if (!chk.ok) return { ok: false, msg: chk.reasonTR || 'Hedef ülke talep edilen kaynağı üretmiyor.' };
    }
  }

  const evalRes = evaluateBarterFairValue(state, actorId, targetId, offers, requests);
  if (!evalRes.accepted) {
    return { ok: false, msg: evalRes.counterSuggestionTR };
  }
  const applyBarterSlice = (fromC: Country, toC: Country, items: Array<{ asset: BarterAssetId; amount: number }>, frac: number) => {
    for (const it of items) {
      const slice = Math.max(1, Math.round(it.amount * frac));
      const isCommodity = COMMODITY_DEFS.some((cd) => cd.id === it.asset);
      if (isCommodity) {
        const cid = it.asset as MarketCommodityId;
        addCommodityStock(fromC, cid, -Math.min(getCommodityStock(fromC, cid), slice));
        addCommodityStock(toC, cid, slice);
      } else if (it.asset === 'tanks') {
        if (fromC.economy.industrialChains) fromC.economy.industrialChains.armorHardware = Math.max(0, fromC.economy.industrialChains.armorHardware - slice);
        if (toC.economy.industrialChains) toC.economy.industrialChains.armorHardware += slice;
      } else if (it.asset === 'military_tech') {
        toC.researchPoints += slice * 35;
      } else if (it.asset === 'economic_aid') {
        const cash = slice * 180;
        fromC.economy.treasury = Math.max(0, fromC.economy.treasury - cash);
        toC.economy.treasury += cash;
      } else if (it.asset === 'electricity') {
        toC.economy.electricitySupply = (toC.economy.electricitySupply || 100) + slice;
      } else if (it.asset === 'port_rights' || it.asset === 'base_rights' || it.asset === 'trade_privilege') {
        if (fromC.relations[toC.id]) fromC.relations[toC.id].score = Math.min(100, fromC.relations[toC.id].score + 6);
        if (toC.relations[fromC.id]) toC.relations[fromC.id].score = Math.min(100, toC.relations[fromC.id].score + 6);
      }
    }
  };

  if (cleanInst === 1) {
    applyBarterSlice(actor, target, offers, 1);
    applyBarterSlice(target, actor, requests, 1);
    return {
      ok: true,
      msg: `${target.nameTR} ile çoklu takas tamamlandı (${evalRes.offerValueUsd.toLocaleString('tr-TR')} $ ↔ ${evalRes.requestValueUsd.toLocaleString('tr-TR')} $).`,
    };
  }

  state.contracts.push({
    id: `tr_barter_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    fromCountryId: actorId,
    toCountryId: targetId,
    resource: 'food',
    contractKind: 'barter',
    amountPerMonth: Math.max(10, Math.round(offers[0]?.amount / cleanInst || 10)),
    pricePerUnitUsd: 0,
    barterOfferItems: offers.map((o) => ({ ...o, amount: Math.max(1, Math.round(o.amount / cleanInst)) })),
    barterRequestItems: requests.map((r) => ({ ...r, amount: Math.max(1, Math.round(r.amount / cleanInst)) })),
    installmentsRemaining: cleanInst,
    isSecret,
    expiresDay: state.day + cleanInst * 30,
    status: 'active',
  });

  return {
    ok: true,
    msg: `${target.nameTR} ile ${cleanInst} taksitli takas anlaşması imzalandı!`,
  };
}

export function setCountryTariffsAndWhitelist(
  state: GameState,
  countryId: string,
  importTariffPct: number,
  exportTariffPct: number,
  whitelistOnly: boolean,
  whitelistedPartnerIds: string[]
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const c = state.countries[countryId];
  if (!c?.economy.tradeProfile) return { ok: false, msg: 'Ülke bulunamadı.' };
  c.economy.tradeProfile.importTariffPct = Math.max(0, Math.min(75, Math.round(importTariffPct)));
  c.economy.tradeProfile.exportTariffPct = Math.max(0, Math.min(60, Math.round(exportTariffPct)));
  c.economy.tradeProfile.whitelistOnly = whitelistOnly;
  c.economy.tradeProfile.whitelistedPartnerIds = whitelistedPartnerIds;
  return {
    ok: true,
    msg: `Gümrük tarifeleri güncellendi (İthalat %${c.economy.tradeProfile.importTariffPct} · İhracat %${c.economy.tradeProfile.exportTariffPct}).`,
  };
}

export function buyPersonalHoard(
  state: GameState,
  countryId: string,
  commodity: MarketCommodityId,
  qty = 15
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const c = state.countries[countryId];
  const tp = c?.economy.tradeProfile;
  if (!c || !tp) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (!tp.personalHoard) tp.personalHoard = {};

  const cleanQty = Math.max(5, Math.min(100, Math.round(qty)));
  const worldUsd = state.worldMarket?.prices[commodity] || 50;
  const cost = Math.round(cleanQty * worldUsd * 0.4);
  if (c.economy.secretTreasury < cost) {
    return {
      ok: false,
      msg: `Kişisel kasanızda yeterli bakiye yok (${cost.toLocaleString('tr-TR')} gerekli, mevcut: ${c.economy.secretTreasury.toLocaleString('tr-TR')}).`,
    };
  }

  c.economy.secretTreasury -= cost;
  tp.personalHoard[commodity] = (tp.personalHoard[commodity] || 0) + cleanQty;
  if (commodity === 'oil') c.economy.secretOil = (c.economy.secretOil || 0) + cleanQty;
  if (commodity === 'food') c.economy.secretFood = (c.economy.secretFood || 0) + cleanQty;
  if (!tp.hoardedCommodities.includes(commodity)) tp.hoardedCommodities.push(commodity);

  return {
    ok: true,
    msg: `Kişisel hesabınıza ${cleanQty} br ${commodity.toUpperCase()} stoklandı (-${cost.toLocaleString('tr-TR')} Kişisel Kasa).`,
  };
}

export function sellPersonalHoard(
  state: GameState,
  countryId: string,
  commodity: MarketCommodityId,
  qty = 15
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const c = state.countries[countryId];
  const tp = c?.economy.tradeProfile;
  if (!c || !tp) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (!tp.personalHoard) tp.personalHoard = {};

  const held = tp.personalHoard[commodity] || 0;
  if (held <= 0) {
    return { ok: false, msg: `Kişisel stoğunuzda satılacak ${commodity.toUpperCase()} bulunmuyor.` };
  }
  const sellQty = Math.min(held, Math.max(5, Math.round(qty)));
  const worldUsd = state.worldMarket?.prices[commodity] || 50;
  const revenue = Math.round(sellQty * worldUsd * 0.44);

  tp.personalHoard[commodity] = held - sellQty;
  if (commodity === 'oil') c.economy.secretOil = Math.max(0, (c.economy.secretOil || 0) - sellQty);
  if (commodity === 'food') c.economy.secretFood = Math.max(0, (c.economy.secretFood || 0) - sellQty);
  c.economy.secretTreasury += revenue;
  tp.lastHoardSaleDay = state.day;

  if ((tp.personalHoard[commodity] || 0) <= 0) {
    tp.hoardedCommodities = tp.hoardedCommodities.filter((x) => x !== commodity);
  }

  return {
    ok: true,
    msg: `Kişisel stoktan ${sellQty} br ${commodity.toUpperCase()} satıldı (+${revenue.toLocaleString('tr-TR')} Kişisel Kasa kârı).`,
  };
}

export function toggleHoardCommodity(state: GameState, countryId: string, commodity: MarketCommodityId): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const tp = state.countries[countryId]?.economy.tradeProfile;
  if (!tp) return { ok: false, msg: 'Ülke bulunamadı.' };
  const held = tp.personalHoard?.[commodity] || 0;
  if (held > 0) {
    return sellPersonalHoard(state, countryId, commodity, held);
  }
  return buyPersonalHoard(state, countryId, commodity, 15);
}

export function getNonCoreProvincesForRationing(state: GameState, countryId: string) {
  return Object.values(state.provinces).filter(
    (p) => (p.occupiedBy === countryId && p.owner !== countryId) || (p.owner === countryId && p.core !== countryId)
  );
}

export function toggleRationing(state: GameState, countryId: string, commodity: MarketCommodityId): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const tp = state.countries[countryId]?.economy.tradeProfile;
  if (!tp) return { ok: false, msg: 'Ülke bulunamadı.' };
  const idx = tp.rationingCommodities.indexOf(commodity);
  if (idx >= 0) {
    tp.rationingCommodities.splice(idx, 1);
    return { ok: true, msg: `${commodity.toUpperCase()} karne rejimi sona erdi.` };
  }
  const nonCoreProvs = getNonCoreProvincesForRationing(state, countryId);
  if (nonCoreProvs.length === 0) {
    return {
      ok: false,
      msg: 'Karne uygulaması yalnızca işgal edilmiş veya ana vatan dışındaki fethedilmiş topraklarda uygulanabilir.',
    };
  }
  tp.rationingCommodities.push(commodity);
  return {
    ok: true,
    msg: `${nonCoreProvs.length} işgal/fetih bölgesinde ${commodity.toUpperCase()} karne ile dağıtıma alındı.`,
  };
}

// Black market system removed permanently; trade agreements managed via Agreements system below.

const CORRIDOR_ANCHORS: Record<string, { lon: number; lat: number; canalId?: string }> = {
  suez: { lon: 32.33, lat: 30.58, canalId: 'suez' },
  turkish_straits: { lon: 29.0, lat: 41.1 },
  gibraltar: { lon: -5.6, lat: 35.95 },
  malacca: { lon: 100.8, lat: 2.6 },
  panama: { lon: -79.75, lat: 9.15, canalId: 'panama' },
  kiel: { lon: 9.66, lat: 54.18, canalId: 'kiel' },
  corinth: { lon: 22.98, lat: 37.93, canalId: 'corinth' },
  volga_don: { lon: 44.0, lat: 48.58, canalId: 'volga_don' },
  white_sea_baltic: { lon: 32.85, lat: 61.85, canalId: 'white_sea_baltic' },
  middle_corridor: { lon: 45.0, lat: 40.5 },
  north_atlantic: { lon: -35.0, lat: 48.0 },
  red_sea: { lon: 38.6, lat: 20.5 },
};

function hasCorridorControlOrFleet(state: GameState, actorId: string, corridorTag: string): boolean {
  const anc = CORRIDOR_ANCHORS[corridorTag];
  if (!anc) return false;
  const [ax, ay] = projectLonLat(anc.lon, anc.lat);

  const controlsAdjacentLand = Object.values(state.provinces).some((p) => {
    const ctrl = p.occupiedBy || p.owner;
    return ctrl === actorId && Math.hypot(p.cx - ax, p.cy - ay) < 46;
  });
  if (controlsAdjacentLand) return true;

  const hasNearbyCombatNavy = Object.values(state.armies).some((a) => {
    if (a.ownerId !== actorId) return false;
    if (a.unitType !== 'navy' && a.unitType !== 'carrier') return false;
    const p = state.provinces[a.provinceId];
    return Boolean(p && Math.hypot(p.cx - ax, p.cy - ay) < 74);
  });
  return hasNearbyCombatNavy;
}

export function manageTradeRouteAction(
  state: GameState,
  actorId: string,
  routeId: string,
  action: 'buy_ship' | 'upgrade_port' | 'escort' | 'toggle_blockade' | 'expand_canal'
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const tp = actor?.economy.tradeProfile;
  if (!actor || !tp) return { ok: false, msg: 'Ülke bulunamadı.' };

  if (action === 'buy_ship') {
    if (actor.economy.treasury < 3200) return { ok: false, msg: 'Kargo gemisi için 3.200 hazine gerekiyor.' };
    actor.economy.treasury -= 3200;
    tp.cargoShips += 4;
    return { ok: true, msg: `4 yeni ticaret gemisi filoya eklendi (Toplam: ${tp.cargoShips}).` };
  }
  if (action === 'upgrade_port') {
    if (actor.economy.treasury < 4200) return { ok: false, msg: 'Liman kapasitesi için 4.200 hazine gerekiyor.' };
    actor.economy.treasury -= 4200;
    tp.portCapacity += 80;
    return { ok: true, msg: `Ulusal liman yükleme kapasitesi +80 artırıldı (${tp.portCapacity}).` };
  }

  const route = state.tradeRoutes?.find((r) => r.id === routeId);
  if (!route) return { ok: false, msg: 'Ticaret yolu bulunamadı.' };

  if (action === 'escort') {
    if (actor.economy.treasury < 2200) return { ok: false, msg: 'Konvoy eskortu için 2.200 hazine gerekiyor.' };
    actor.economy.treasury -= 2200;
    route.escortLevel = Math.min(100, route.escortLevel + 18);
    route.piracyRisk = Math.max(1, route.piracyRisk - 7);
    route.submarineThreat = Math.max(0, route.submarineThreat - 6);
    return { ok: true, msg: `${route.nameTR} konvoy koruması %${route.escortLevel} seviyesine çıkarıldı.` };
  }

  if (action === 'expand_canal') {
    const canalId = CORRIDOR_ANCHORS[route.corridorTag]?.canalId;
    if (!canalId || !state.canalStates?.[canalId]) {
      return { ok: false, msg: 'Yalnızca yapay su kanalları genişletilebilir.' };
    }
    if (route.controllerId !== actorId && !hasCorridorControlOrFleet(state, actorId, route.corridorTag)) {
      return { ok: false, msg: `Kanal genişletmesi için ${state.countries[route.controllerId]?.nameTR || route.controllerId} kontrolü gerekir.` };
    }
    const cState = state.canalStates[canalId];
    if (cState.level >= 3) {
      return { ok: false, msg: `${route.nameTR} zaten azami genişlikte (Sv.3/3).` };
    }
    const expCost = 6500 * cState.level;
    if (actor.economy.treasury < expCost) {
      return { ok: false, msg: `Kanal genişletmesi için ${expCost.toLocaleString('tr-TR')} hazine gerekiyor.` };
    }
    actor.economy.treasury -= expCost;
    cState.level += 1;
    cState.expanded = true;
    route.cargoCapacity += 140;
    route.tollIncomeMonthly = Math.round(route.tollIncomeMonthly * 1.32);
    return {
      ok: true,
      msg: `${route.nameTR} Sv.${cState.level}/3 genişletildi (Kapasite: ${route.cargoCapacity}, Geçiş Geliri: +${route.tollIncomeMonthly}/ay).`,
    };
  }

  // toggle_blockade: strictly requires route control, adjacent land control, or deployed naval combat fleet near corridor
  const canBlockade = route.controllerId === actorId || hasCorridorControlOrFleet(state, actorId, route.corridorTag);
  if (!canBlockade) {
    return {
      ok: false,
      msg: `Bu koridora abluka koymak için koridorun kontrolüne, kıyı topraklarına veya yakında konuşlu bir savaş donanmasına sahip olmalısınız.`,
    };
  }
  route.isClosed = !route.isClosed;
  const canalId = CORRIDOR_ANCHORS[route.corridorTag]?.canalId;
  if (canalId && state.canalStates?.[canalId]) {
    state.canalStates[canalId].isClosed = route.isClosed;
  }
  if (route.isClosed) {
    route.costMult = Number((route.costMult * 1.45).toFixed(2));
    route.transitDays = Math.round(route.transitDays * 1.6);
    state.news.unshift(
      makeNews(state, actorId, 'maritime', `TİCARET KORİDORU KAPANDI: ${route.nameTR}`, `${route.nameTR} savaş/abluka nedeniyle trafiğe kapatıldı; küresel navlun maliyetleri ve teslim süreleri sert yükseldi!`, true)
    );
  } else {
    route.costMult = Math.max(0.9, Number((route.costMult / 1.45).toFixed(2)));
    route.transitDays = Math.max(2, Math.round(route.transitDays / 1.6));
  }
  return { ok: true, msg: route.isClosed ? `${route.nameTR} kapatıldı (navlun ve teslim süreleri arttı).` : `${route.nameTR} yeniden ticarete açıldı.` };
}

export function manageCompanyTradeAction(
  state: GameState,
  actorId: string,
  companyId: string,
  action: 'toggle_license' | 'set_tax' | 'open_branch',
  payload?: { taxRatePct?: number; hostCountryId?: string }
): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const cmp = state.companies?.find((c) => c.id === companyId && c.countryId === actorId);
  if (!actor || !cmp) return { ok: false, msg: 'Şirket bulunamadı.' };

  if (action === 'toggle_license') {
    cmp.permitted = cmp.permitted === false;
    return { ok: true, msg: cmp.permitted ? `${cmp.name} ticaret izni onaylandı.` : `${cmp.name} faaliyet izni askıya alındı.` };
  }
  if (action === 'set_tax') {
    cmp.taxRatePct = Math.max(5, Math.min(45, Math.round(payload?.taxRatePct ?? 18)));
    return { ok: true, msg: `${cmp.name} kurumlar vergisi %${cmp.taxRatePct} yapıldı.` };
  }
  const hostId = payload?.hostCountryId;
  const host = hostId ? state.countries[hostId] : null;
  if (!host || host.id === actorId) return { ok: false, msg: 'Geçerli bir yabancı ülke seçin.' };
  if (actor.economy.treasury < 3600) return { ok: false, msg: 'Yurt dışı şube yatırımı için 3.600 hazine gerekiyor.' };
  actor.economy.treasury -= 3600;
  if (!cmp.foreignBranches) cmp.foreignBranches = [];
  cmp.foreignBranches.push({ hostCountryId: host.id, investedUsd: 3600, monthlyIncome: 240 });
  return { ok: true, msg: `${cmp.name}, ${host.nameTR} pazarında yeni ticaret şubesi açtı.` };
}

export function manageSectorEmbargo(
  state: GameState,
  actorId: string,
  targetId: string,
  action: 'impose' | 'lift' | 'invite_ally' | 'sanction_bypass',
  scope: SectorEmbargo['scope'] = 'full',
  allyOrBypassId?: string
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Hedef ülke geçersiz.' };

  if (action === 'impose') {
    const existing = state.sectorEmbargoes!.find((e) => e.imposerId === actorId && e.targetId === targetId && e.scope === scope);
    if (existing) return { ok: false, msg: 'Bu kapsamda ambargo zaten yürürlükte.' };
    state.sectorEmbargoes!.push({
      id: `EMB_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      imposerId: actorId,
      targetId,
      scope,
      startedDay: state.day,
      allySupporters: [],
      detectedBypassVia: [],
    });
    if (scope === 'full' && actor.relations[targetId]) actor.relations[targetId].embargo = true;
    if (!target.sanctionedBy.includes(actorId)) target.sanctionedBy.push(actorId);
    if (target.relations[actorId]) target.relations[actorId].score = Math.max(-100, target.relations[actorId].score - 18);
    state.news.unshift(makeNews(state, actorId, 'diplomacy', `AMBARGO İLANI: ${target.nameTR}`, `${actor.nameTR}, ${target.nameTR} ülkesine karşı ${scope.toUpperCase()} ticaret yaptırımı başlattı.`));
    return { ok: true, msg: `${target.nameTR} ülkesine ${scope.toUpperCase()} ambargosu uygulandı.` };
  }

  if (action === 'lift') {
    state.sectorEmbargoes = state.sectorEmbargoes!.filter((e) => !(e.imposerId === actorId && e.targetId === targetId));
    if (actor.relations[targetId]) actor.relations[targetId].embargo = false;
    target.sanctionedBy = target.sanctionedBy.filter((x) => x !== actorId);
    return { ok: true, msg: `${target.nameTR} üzerindeki ambargolar kaldırıldı.` };
  }

  if (action === 'invite_ally' && allyOrBypassId) {
    const emb = state.sectorEmbargoes!.find((e) => e.imposerId === actorId && e.targetId === targetId);
    const ally = state.countries[allyOrBypassId];
    if (!emb || !ally) return { ok: false, msg: 'Aktif ambargo veya müttefik bulunamadı.' };
    if ((ally.relations[actorId]?.score ?? 0) < 15) {
      return { ok: false, msg: `${ally.nameTR} diplomatik yakınlık yetersiz olduğu için ambargoya katılmadı.` };
    }
    if (!emb.allySupporters.includes(ally.id)) emb.allySupporters.push(ally.id);
    if (!target.sanctionedBy.includes(ally.id)) target.sanctionedBy.push(ally.id);
    return { ok: true, msg: `${ally.nameTR}, ${target.nameTR} ambargosuna katıldı!` };
  }

  if (action === 'sanction_bypass' && allyOrBypassId) {
    const bypasser = state.countries[allyOrBypassId];
    if (!bypasser) return { ok: false, msg: 'Ülke bulunamadı.' };
    state.sectorEmbargoes!.push({
      id: `EMB_BYP_${Date.now()}`,
      imposerId: actorId,
      targetId: allyOrBypassId,
      scope: 'banking',
      startedDay: state.day,
      allySupporters: [],
      detectedBypassVia: [],
    });
    if (!bypasser.sanctionedBy.includes(actorId)) bypasser.sanctionedBy.push(actorId);
    return { ok: true, msg: `Ambargoyu delen ${bypasser.nameTR} ülkesine ikincil bankacılık yaptırımı uygulandı!` };
  }

  return { ok: false, msg: 'İşlem tamamlanamadı.' };
}

export function managePaymentAndFx(
  state: GameState,
  actorId: string,
  action: 'set_currency' | 'toggle_transfer' | 'pay_debt' | 'fx_intervention',
  currency?: SettlementCurrency
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const c = state.countries[actorId];
  const tp = c?.economy.tradeProfile;
  if (!c || !tp) return { ok: false, msg: 'Ülke bulunamadı.' };

  if (action === 'set_currency' && currency) {
    tp.preferredCurrency = currency;
    return { ok: true, msg: `Uluslararası ticaret ödeme para birimi ${currency} olarak ayarlandı.` };
  }
  if (action === 'toggle_transfer') {
    tp.transferRestricted = !tp.transferRestricted;
    return { ok: true, msg: tp.transferRestricted ? 'Döviz & sermaye transfer kısıtlaması getirildi.' : 'Sermaye transferleri serbest bırakıldı.' };
  }
  if (action === 'pay_debt') {
    const amt = Math.min(tp.unpaidDebtUsd, c.economy.treasury);
    if (amt <= 0) return { ok: false, msg: 'Ödenecek ticari borç yok veya hazine yetersiz.' };
    c.economy.treasury -= amt;
    tp.unpaidDebtUsd -= amt;
    tp.tradeReliability = Math.min(100, tp.tradeReliability + 5);
    return { ok: true, msg: `${amt.toLocaleString('tr-TR')} $ ticari borç kapatıldı (+5 Ticaret Güvenilirliği).` };
  }
  // fx_intervention
  if (tp.fxReservesUsd < 2000) return { ok: false, msg: 'Müdahale için en az 2.000 $ döviz rezervi gerekiyor.' };
  const spend = Math.min(tp.fxReservesUsd, 4000);
  tp.fxReservesUsd -= spend;
  c.usdRate = Math.max(c.baseUsdRate * 0.45, Number((c.usdRate * 0.95).toFixed(3)));
  return { ok: true, msg: `Merkez döviz rezervi müdahalesi ile kur baskısı düşürüldü (1 USD = ${c.usdRate} ${c.currencyCode}).` };
}

export function runTradeIntelligenceOp(
  state: GameState,
  actorId: string,
  targetId: string,
  opType: 'reveal_secrets' | 'deficit_scan' | 'smuggling_trace' | 'steal_tech' | 'vuln_report'
): { ok: boolean; msg: string; reportLines?: string[] } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Hedef ülke bulunamadı.' };
  if (actor.economy.treasury < 1800) return { ok: false, msg: 'Ticaret istihbaratı için 1.800 hazine gerekiyor.' };
  actor.economy.treasury -= 1800;

  const tp = actor.economy.tradeProfile!;
  const reportLines: string[] = [];

  if (opType === 'reveal_secrets') {
    const secrets = state.contracts.filter((ct) => ct.isSecret && (ct.fromCountryId === targetId || ct.toCountryId === targetId));
    for (const sc of secrets) {
      if (!sc.discoveredBy) sc.discoveredBy = [];
      if (!sc.discoveredBy.includes(actorId)) sc.discoveredBy.push(actorId);
    }
    if (!tp.revealedSecretsOf.includes(targetId)) tp.revealedSecretsOf.push(targetId);
    reportLines.push(
      secrets.length > 0
        ? `${target.nameTR} ülkesine ait ${secrets.length} gizli ticaret anlaşması deşifre edildi.`
        : `${target.nameTR} adına kayıtlı aktif gizli anlaşmaya rastlanmadı.`
    );
    return { ok: true, msg: reportLines[0], reportLines };
  }

  if (opType === 'deficit_scan') {
    const lowList = COMMODITY_DEFS.filter((cd) => getCommodityStock(target, cd.id) < 45).map((cd) => `${cd.labelTR} (${getCommodityStock(target, cd.id)})`);
    const line = lowList.length > 0 ? `${target.nameTR} Kritik Stok Açıkları: ${lowList.join(', ')}` : `${target.nameTR} temel stoklarında acil açık görünmüyor.`;
    return { ok: true, msg: line, reportLines: [line] };
  }

  if (opType === 'smuggling_trace') {
    const routes = (state.tradeRoutes || []).filter((r) => r.controllerId === targetId || r.piracyRisk > 15).map((r) => `${r.nameTR} (Risk %${r.piracyRisk})`);
    const line = `${target.nameTR} bağlantılı koridor & kaçakçılık izleri: ${routes.slice(0, 3).join(' · ') || 'Sınırlı akış'}`;
    return { ok: true, msg: line, reportLines: [line] };
  }

  if (opType === 'steal_tech') {
    const gain = 18 + Math.round((state.characters[actor.leaderId]?.stats.intrigue || 25) * 0.4);
    actor.researchPoints += gain;
    if (actor.economy.industrialChains) actor.economy.industrialChains.chips += 4;
    const line = `${target.nameTR} şirketlerinden ticari/sanayi sırları ele geçirildi (+${gain} Bilim Puanı, +4 Çip).`;
    return { ok: true, msg: line, reportLines: [line] };
  }

  // vuln_report
  const tTp = target.economy.tradeProfile;
  const line = `${target.nameTR} Kırılganlık Analizi: Enflasyon %${target.economy.inflation}, Döviz Rezervi $${(tTp?.fxReservesUsd || 0).toLocaleString('tr-TR')}, Güvenilirlik %${tTp?.tradeReliability || 80}, Yaptırım Sayısı: ${target.sanctionedBy.length}.`;
  return { ok: true, msg: line, reportLines: [line] };
}

export function processWorldMarketAndTradeMonthly(state: GameState): NewsItem[] {
  initializeInternationalTrade(state);
  const news: NewsItem[] = [];
  const market = state.worldMarket!;
  const era = ERA_TRADE_PROFILES[state.scenarioId] || ERA_TRADE_PROFILES['2026'];

  // 1. Expire old shocks and trigger realistic world market shocks occasionally
  market.activeShocks = market.activeShocks.filter((s) => s.expiresDay > state.day);
  const activeWarCount = Object.values(state.wars).length;
  if (market.activeShocks.length === 0 && Math.random() < (activeWarCount > 0 ? 0.35 : 0.18)) {
    const shockPool: Array<{ title: string; commodity: MarketCommodityId | 'all'; pctDelta: number }> = [
      { title: 'Büyük Savaş Tedarik Sıçraması (Petrol & Silah)', commodity: 'weapons', pctDelta: 24 },
      { title: 'Küresel Kuraklık & Tahıl Darboğazı', commodity: 'food', pctDelta: 28 },
      { title: 'Enerji Karteli Petrol Kısıntısı', commodity: 'oil', pctDelta: 26 },
      { title: 'Yeni Nesil Çip & Teknoloji Atılımı', commodity: 'chips', pctDelta: -18 },
      { title: 'Yeni Lityum & Bakır Madeni Keşfi', commodity: 'lithium', pctDelta: -16 },
      { title: 'Küresel Ticaret & Liman Yavaşlaması', commodity: 'all', pctDelta: 12 },
    ];
    const pick = shockPool[Math.floor(Math.random() * shockPool.length)];
    market.activeShocks.push({
      id: `SHK_${state.day}`,
      title: pick.title,
      commodity: pick.commodity,
      pctDelta: pick.pctDelta,
      expiresDay: state.day + 120,
    });
    news.push(
      makeNews(
        state,
        state.playerCountryId,
        'economy',
        `DÜNYA PİYASASI ŞOKU: ${pick.title}`,
        `Küresel emtia borsalarında fiyatlar ${pick.pctDelta > 0 ? `+%${pick.pctDelta}` : `%${pick.pctDelta}`} yönünde yeniden fiyatlandı.`,
        true
      )
    );
  }

  // 2. Dynamic Supply & Demand world pricing
  for (const def of COMMODITY_DEFS) {
    market.prevPrices[def.id] = market.prices[def.id];
    let shockFactor = 1.0;
    for (const sh of market.activeShocks) {
      if (sh.commodity === 'all' || sh.commodity === def.id) {
        shockFactor *= 1 + sh.pctDelta / 100;
      }
    }
    if (activeWarCount > 0 && (def.id === 'oil' || def.id === 'steel' || def.id === 'weapons')) {
      shockFactor *= 1 + Math.min(0.22, activeWarCount * 0.05);
    }
    const noise = 0.95 + Math.random() * 0.1;
    const targetP = Math.round(def.baseUsd * shockFactor * noise);
    market.prices[def.id] = Math.max(Math.round(def.baseUsd * 0.45), Math.min(Math.round(def.baseUsd * 2.8), Math.round(market.prices[def.id] * 0.65 + targetP * 0.35)));
  }
  state.globalOilPrice = market.prices.oil;
  state.globalFoodPrice = market.prices.food;

  // 3. Process Trade Route & Canal Tolls (era-gated canals only; settled once inside monthly budget)
  for (const c of Object.values(state.countries)) {
    if (c.economy.tradeProfile) c.economy.tradeProfile.canalRevenueMonthly = 0;
  }
  for (const rt of state.tradeRoutes || []) {
    const canalId = CORRIDOR_ANCHORS[rt.corridorTag]?.canalId;
    if (canalId) {
      const canalDef = WORLD_CANALS.find((c) => c.id === canalId);
      if (canalDef && !getCanalAvailable(canalDef, state.scenarioId, state.day)) continue;
    }
    const ctrl = state.countries[rt.controllerId];
    if (!ctrl?.economy.tradeProfile) continue;
    const toll = rt.isClosed ? 0 : Math.min(380, Math.round(rt.tollIncomeMonthly * 0.45 * (ctrl.straitsTollMultiplier || 1)));
    ctrl.economy.tradeProfile.canalRevenueMonthly += toll;
  }

  // 4. Process Advanced Contracts (floating pricing, transit, installments, breaches, embargo bypass detection)
  const kept: TradeContract[] = [];
  for (const ct of state.contracts) {
    if (ct.expiresDay <= state.day) continue;
    const seller = state.countries[ct.fromCountryId];
    const buyer = state.countries[ct.toCountryId];
    if (!seller || !buyer) continue;

    // Barter installment processing
    if (ct.contractKind === 'barter' && ct.barterOfferItems && ct.barterRequestItems) {
      if ((ct.installmentsRemaining ?? 0) > 0) {
        for (const item of ct.barterOfferItems) {
          if (COMMODITY_DEFS.some((cd) => cd.id === item.asset)) {
            addCommodityStock(seller, item.asset as MarketCommodityId, -Math.min(getCommodityStock(seller, item.asset as MarketCommodityId), item.amount));
            addCommodityStock(buyer, item.asset as MarketCommodityId, item.amount);
          }
        }
        for (const item of ct.barterRequestItems) {
          if (COMMODITY_DEFS.some((cd) => cd.id === item.asset)) {
            addCommodityStock(buyer, item.asset as MarketCommodityId, -Math.min(getCommodityStock(buyer, item.asset as MarketCommodityId), item.amount));
            addCommodityStock(seller, item.asset as MarketCommodityId, item.amount);
          }
        }
        ct.installmentsRemaining = (ct.installmentsRemaining || 1) - 1;
      }
      if ((ct.installmentsRemaining ?? 0) > 0) kept.push(ct);
      continue;
    }

    // Transit route blockade or piracy check
    const transitC = ct.transitCountryId ? state.countries[ct.transitCountryId] : null;
    if (transitC && (transitC.relations[seller.id]?.atWar || transitC.relations[buyer.id]?.atWar)) {
      ct.missedDeliveries = (ct.missedDeliveries || 0) + 1;
      ct.status = 'breached';
      kept.push(ct);
      continue;
    }

    // Update floating price
    if (ct.pricingMode === 'floating' && ct.commodity) {
      ct.pricePerUnitUsd = market.prices[ct.commodity] || ct.pricePerUnitUsd;
    }

    // Check shipping convoy interception in wartime / high-risk era
    const highRiskRoute = (state.tradeRoutes || []).find((r) => r.isClosed || r.piracyRisk + era.blockadeRiskBonus > 45);
    if (highRiskRoute && Math.random() < 0.06) {
      ct.missedDeliveries = (ct.missedDeliveries || 0) + 1;
    }

    // Embargo bypass detection: if A embargoes B, and B buys from C while C recently bought from A
    for (const emb of state.sectorEmbargoes || []) {
      if (emb.targetId === buyer.id && seller.id !== emb.imposerId) {
        if (!emb.detectedBypassVia.includes(seller.id) && Math.random() < 0.35) {
          emb.detectedBypassVia.push(seller.id);
          if (emb.imposerId === state.playerCountryId) {
            news.push(
              makeNews(
                state,
                emb.imposerId,
                'diplomacy',
                `AMBARGO DELME TESPİTİ: ${seller.nameTR}`,
                `İstihbarat, ${buyer.nameTR} ülkesinin ambargoyu ${seller.nameTR} üzerinden deldiğini tespit etti!`,
                true
              )
            );
          }
        }
      }
    }

    // Unpaid / delayed payment simulation when buyer treasury is empty
    const bTp = buyer.economy.tradeProfile;
    if (bTp && buyer.economy.treasury <= 0 && ct.currency !== 'CLEARING') {
      ct.paymentDelayed = true;
      bTp.unpaidDebtUsd += Math.round(ct.amountPerMonth * ct.pricePerUnitUsd * 0.25);
      bTp.tradeReliability = Math.max(10, bTp.tradeReliability - 3);
    }

    kept.push(ct);
  }
  state.contracts = kept;

  // 5. Country non-core rationing & famine check
  for (const c of Object.values(state.countries)) {
    const tp = c.economy.tradeProfile;
    if (!tp) continue;
    if (tp.rationingCommodities.length > 0) {
      const nonCoreProvs = getNonCoreProvincesForRationing(state, c.id);
      if (nonCoreProvs.length === 0) {
        tp.rationingCommodities = [];
      } else {
        if (tp.rationingCommodities.includes('food')) {
          c.economy.resources.food += Math.min(18, nonCoreProvs.length * 3);
        }
        for (const p of nonCoreProvs) {
          p.loyalty = Math.max(5, p.loyalty - 0.8);
        }
      }
    }
    if (c.economy.resources.food <= 5 && c.isPlayer) {
      news.push(makeNews(state, c.id, 'crisis', `KITLIK ALARMI: ${c.nameTR} Gıda Stokları Tükendi`, `Acil tahıl ithalatı veya gıda anlaşması yapılmazsa halk refahı sert düşecek.`));
    }
  }

  return news;
}

// ── PACK A: CENTRALIZED ANLAŞMALAR (TREATY & TRADE AGREEMENTS) SYSTEM ────────

export function convertUsdToCountryTreasury(usdAmount: number, _country?: Country): number {
  return Math.round(usdAmount);
}

export function convertCurrencyBetweenCountries(amount: number, fromCountry: Country, toCountry: Country): number {
  return Number((amount * (Math.max(0.01, toCountry.usdRate) / Math.max(0.01, fromCountry.usdRate))).toFixed(2));
}

function getAgreementResourcePriceUsd(state: GameState, resource: Exclude<ResourceType, 'industry'>): number {
  const mk = state.worldMarket?.prices;
  if (mk && (mk as Record<string, number>)[resource]) return (mk as Record<string, number>)[resource];
  const def = COMMODITY_DEFS.find((c) => c.id === resource);
  if (def) return def.baseUsd;
  return resource === 'oil' ? state.globalOilPrice || 78 : resource === 'food' ? state.globalFoodPrice || 28 : 48;
}

function pushAgreementHistory(
  state: GameState,
  ag: Pick<TreatyAgreement, 'id' | 'type' | 'fromCountryId' | 'toCountryId' | 'createdDay' | 'titleTR'>,
  status: AgreementStatus,
  endReasonTR: string
) {
  if (!state.agreementHistory) state.agreementHistory = [];
  state.agreementHistory.unshift({
    id: `HIST_${ag.id}_${state.day}`,
    type: ag.type,
    fromCountryId: ag.fromCountryId,
    toCountryId: ag.toCountryId,
    status,
    startedDay: ag.createdDay,
    endedDay: state.day,
    summaryTR: ag.titleTR,
    endReasonTR,
  });
  if (state.agreementHistory.length > 80) state.agreementHistory = state.agreementHistory.slice(0, 80);
}

export function evaluateAiAgreementAcceptance(
  state: GameState,
  proposerId: string,
  partnerId: string,
  payload: {
    type: AgreementType;
    resource?: Exclude<ResourceType, 'industry'>;
    amountPerMonth?: number;
    barterGiveResource?: Exclude<ResourceType, 'industry'>;
    barterGiveAmount?: number;
    barterTakeResource?: Exclude<ResourceType, 'industry'>;
    barterTakeAmount?: number;
    durationYears: number;
  }
): { accepted: boolean; reasonTR: string } {
  const proposer = state.countries[proposerId];
  const partner = state.countries[partnerId];
  if (!proposer || !partner) return { accepted: false, reasonTR: 'Ülke bulunamadı.' };

  const rel = partner.relations[proposerId];
  if (rel?.atWar || proposer.relations[partnerId]?.atWar) {
    return { accepted: false, reasonTR: `${partner.nameTR} ile savaş halindeyken anlaşma yapılamaz.` };
  }
  if (rel?.embargo || proposer.relations[partnerId]?.embargo) {
    return { accepted: false, reasonTR: `${partner.nameTR} ile aktif ticaret ambargosu anlaşmayı engelliyor.` };
  }
  const hasSectorEmbargo = (state.sectorEmbargoes || []).some(
    (e) =>
      ((e.imposerId === partnerId && e.targetId === proposerId) ||
        (e.imposerId === proposerId && e.targetId === partnerId)) &&
      (e.scope === 'full' || (e.scope === 'oil_gas' && (payload.resource === 'oil' || payload.type === 'energy')))
  );
  if (hasSectorEmbargo) {
    return { accepted: false, reasonTR: 'Aktif sektör ambargosu bu anlaşmayı yasaklıyor.' };
  }

  if (partner.isPlayer) return { accepted: true, reasonTR: 'Oyuncu onayı bekleniyor.' };

  const score = rel?.score ?? 0;
  const isAllied = (rel?.allianceUntilDay || 0) > state.day;
  const effectiveScore = score + (isAllied ? 30 : 0) + (partner.religionId === proposer.religionId ? 5 : 0);

  if (payload.type === 'military_base' && effectiveScore < 28 && !isAllied) {
    return { accepted: false, reasonTR: `${partner.nameTR}, askeri üs / ortak tatbikat için daha yüksek güven (ilişki +28 veya ittifak) istiyor.` };
  }
  if (payload.type === 'free_trade' && effectiveScore < 10) {
    return { accepted: false, reasonTR: `${partner.nameTR}, Serbest Ticaret Anlaşması için en az +10 ilişki talep ediyor.` };
  }
  if (payload.type === 'water_sharing' && effectiveScore < -15) {
    return { accepted: false, reasonTR: `${partner.nameTR}, su paylaşım kotasını siyasi gerilim nedeniyle reddetti.` };
  }
  if (payload.type === 'transit_rights' && effectiveScore < -10) {
    return { accepted: false, reasonTR: `${partner.nameTR}, boğaz/liman geçiş hakkı imtiyazını onaylamadı.` };
  }
  if (effectiveScore < -20) {
    return { accepted: false, reasonTR: `${partner.nameTR} ilişkiler soğuk olduğu için teklifi reddetti (İlişki: ${Math.round(score)}).` };
  }

  // Strict production-surplus & Central Bank gold reserve validation for exporter(s)
  const supplyCheck = validateAgreementSupplyCapacity(state, proposerId, partnerId, payload);
  if (!supplyCheck.ok) {
    return { accepted: false, reasonTR: supplyCheck.reasonTR || 'Yeterli ihraç edilebilir üretim fazlası yok.' };
  }

  return { accepted: true, reasonTR: `${partner.nameTR} anlaşma şartlarını uygun buldu ve onayladı.` };
}

export function proposeNewAgreement(
  state: GameState,
  actorId: string,
  payload: {
    partnerId: string;
    type: AgreementType;
    resource?: Exclude<ResourceType, 'industry'>;
    amountPerMonth?: number;
    barterGiveResource?: Exclude<ResourceType, 'industry'>;
    barterGiveAmount?: number;
    barterTakeResource?: Exclude<ResourceType, 'industry'>;
    barterTakeAmount?: number;
    pricePerUnitUsd?: number;
    settlementCurrency?: 'USD' | 'EUR' | 'SELLER' | 'BUYER';
    pricingMode?: 'fixed' | 'floating';
    durationYears: number;
    riverBasinId?: RiverBasinId;
    waterQuotaPct?: number;
    straitIds?: StrategicStraitId[];
    openToJoin?: boolean;
    maxMembers?: number;
  }
): { ok: boolean; msg: string; agreement?: TreatyAgreement } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const partner = state.countries[payload.partnerId];
  if (!actor || !partner || actorId === payload.partnerId) {
    return { ok: false, msg: 'Geçersiz taraf seçimi.' };
  }

  const years = Math.max(1, Math.min(10, Math.round(payload.durationYears || 2)));
  const totalMonths = years * 12;
  const qty = Math.max(5, Math.min(160, Math.round(payload.amountPerMonth || 20)));
  const res = payload.resource || (payload.type === 'energy' ? 'oil' : 'oil');
  const unitUsd = payload.pricePerUnitUsd || getAgreementResourcePriceUsd(state, res);

  // Central production-surplus guard (protects against invalid UI or direct engine calls)
  const directSupplyCheck = validateAgreementSupplyCapacity(state, actorId, payload.partnerId, {
    type: payload.type,
    resource: res,
    amountPerMonth: qty,
    barterGiveResource: payload.barterGiveResource,
    barterGiveAmount: payload.barterGiveAmount,
    barterTakeResource: payload.barterTakeResource,
    barterTakeAmount: payload.barterTakeAmount,
  });
  if (!directSupplyCheck.ok) {
    return { ok: false, msg: directSupplyCheck.reasonTR || 'Üretim fazlası yetersiz.' };
  }

  const evalRes = evaluateAiAgreementAcceptance(state, actorId, payload.partnerId, {
    type: payload.type,
    resource: res,
    amountPerMonth: qty,
    barterGiveResource: payload.barterGiveResource,
    barterGiveAmount: payload.barterGiveAmount,
    barterTakeResource: payload.barterTakeResource,
    barterTakeAmount: payload.barterTakeAmount,
    durationYears: years,
  });

  const baseTitle = `${AGREEMENT_TYPE_LABELS[payload.type]} (${actor.iso2} ↔ ${partner.iso2})`;

  if (!evalRes.accepted) {
    pushAgreementHistory(
      state,
      {
        id: `AG_${Date.now()}`,
        type: payload.type,
        fromCountryId: actorId,
        toCountryId: payload.partnerId,
        createdDay: state.day,
        titleTR: baseTitle,
      },
      'rejected',
      evalRes.reasonTR
    );
    return { ok: false, msg: evalRes.reasonTR };
  }

  let detailsTR = '';
  if (payload.type === 'trade_import') {
    detailsTR = `${partner.nameTR} → ${actor.nameTR}: Aylık ${qty} ${res.toUpperCase()} ithalatı (${years} yıl)`;
  } else if (payload.type === 'trade_export') {
    detailsTR = `${actor.nameTR} → ${partner.nameTR}: Aylık ${qty} ${res.toUpperCase()} ihracatı (${years} yıl)`;
  } else if (payload.type === 'barter') {
    const gRes = payload.barterGiveResource || 'food';
    const gAmt = Math.max(5, Math.round(payload.barterGiveAmount || qty));
    const tRes = payload.barterTakeResource || 'oil';
    const tAmt = Math.max(5, Math.round(payload.barterTakeAmount || qty));
    detailsTR = `Takas: ${gAmt} ${gRes.toUpperCase()} karşılığı ${tAmt} ${tRes.toUpperCase()} (${years} yıl)`;
  } else if (payload.type === 'free_trade') {
    detailsTR = `Karşılıklı gümrük indirimi (%60) ve ticaret kolaylığı (${years} yıl)`;
  } else if (payload.type === 'energy') {
    detailsTR = `Uzun vadeli aylık ${qty} ${res.toUpperCase()} enerji koridoru (${years} yıl)`;
  } else if (payload.type === 'water_sharing') {
    const q = Math.max(20, Math.min(80, payload.waterQuotaPct || 45));
    const b = (payload.riverBasinId || 'firat').toUpperCase();
    detailsTR = `${b} Havzası için %${q} su akışı güvencesi (${years} yıl)`;
  } else if (payload.type === 'transit_rights') {
    detailsTR = `Boğaz, liman ve hava sahası öncelikli geçiş hakkı (${years} yıl)`;
  } else if (payload.type === 'defense_alliance') {
    detailsTR = `Çok uluslu karşılıklı savunma garantisi ve askeri koordinasyon (${years} yıl)`;
  } else if (payload.type === 'military_coalition') {
    detailsTR = `Ortak harekât ve lojistik destek sağlayan askeri koalisyon (${years} yıl)`;
  } else if (payload.type === 'non_aggression') {
    detailsTR = `Karşılıklı saldırmazlık ve diplomatik barış taahhüdü (${years} yıl)`;
  } else if (payload.type === 'economic_union') {
    detailsTR = `Ortak pazar, sermaye dolaşımı ve aylık hazine büyüme katkısı (${years} yıl)`;
  } else if (payload.type === 'customs_union') {
    detailsTR = `Dış gümrük uyumu ve üyeler arası düşük tarife avantajı (${years} yıl)`;
  } else if (payload.type === 'research_pact') {
    detailsTR = `Üyeler arası ortak Ar-Ge ve aylık bilim puanı katkısı (${years} yıl)`;
  } else if (payload.type === 'visa_free') {
    detailsTR = `Vizesiz seyahat, turizm ve istikrar artırıcı kültür paktı (${years} yıl)`;
  } else if (payload.type === 'counter_terror_pact') {
    detailsTR = `Silahlı örgüt ve kaçakçılığa karşı ortak istihbarat iş birliği (${years} yıl)`;
  } else if (payload.type === 'arms_control') {
    detailsTR = `Silahlanma kısıtlaması ve uluslararası gerilimi düşüren anlaşma (${years} yıl)`;
  } else if (payload.type === 'maritime_security') {
    detailsTR = `Deniz ticareti hatlarında ortak devriye ve güvenlik koalisyonu (${years} yıl)`;
  } else if (payload.type === 'mutual_aid_pact') {
    detailsTR = `Kriz anında karşılıklı maddi destek, ikmal ve dayanışma paktı (${years} yıl)`;
  } else if (payload.type === 'intelligence_pact') {
    detailsTR = `Üyeler arası istihbarat paylaşımı, erken uyarı ve güvenlik koordinasyonu (${years} yıl)`;
  } else if (payload.type === 'sanctions_shield') {
    detailsTR = `Ambargo ve yaptırımlara karşı ortak takas ve finansal kalkan anlaşması (${years} yıl)`;
  } else if (payload.type === 'arms_supply_alliance') {
    detailsTR = `Mühimmat, silah ve lojistik öncelik sağlayan çok uluslu tedarik ittifakı (${years} yıl)`;
  } else if (payload.type === 'currency_union') {
    detailsTR = `Ortak finansal istikrar, düşük kur riski ve aylık hazine getirisi (${years} yıl)`;
  } else if (payload.type === 'regional_confederation') {
    detailsTR = `Ortak savunma, siyasi uyum ve genişleme odaklı bölgesel konfederasyon (${years} yıl)`;
  } else {
    detailsTR = `Ortak askeri tatbikat ve üs lojistik erişimi (${years} yıl)`;
  }

  const isMultiType = isMultilateralAgreementType(payload.type);
  const openToJoin = Boolean(payload.openToJoin);
  const ag: TreatyAgreement = {
    id: `AG_${actorId}_${partner.id}_${state.day}_${Math.floor(Math.random() * 9999)}`,
    type: payload.type,
    fromCountryId: actorId,
    toCountryId: partner.id,
    memberCountryIds: [actorId, partner.id],
    openToJoin,
    minJoinRelation: payload.type === 'defense_alliance' || payload.type === 'military_coalition' ? 10 : -15,
    maxMembers: payload.maxMembers ?? (openToJoin || isMultiType ? 14 : 2),
    resource: res,
    amountPerMonth: qty,
    barterGiveResource: payload.barterGiveResource,
    barterGiveAmount: payload.barterGiveAmount ? Math.max(5, Math.round(payload.barterGiveAmount)) : qty,
    barterTakeResource: payload.barterTakeResource,
    barterTakeAmount: payload.barterTakeAmount ? Math.max(5, Math.round(payload.barterTakeAmount)) : qty,
    pricePerUnitUsd: unitUsd,
    settlementCurrency: payload.settlementCurrency || 'USD',
    settlementCode:
      payload.settlementCurrency === 'EUR'
        ? 'EUR'
        : payload.settlementCurrency === 'SELLER'
        ? (payload.type === 'trade_import' ? partner.currencyCode : actor.currencyCode)
        : payload.settlementCurrency === 'BUYER'
        ? (payload.type === 'trade_import' ? actor.currencyCode : partner.currencyCode)
        : 'USD',
    pricingMode: payload.pricingMode || 'fixed',
    durationYears: years,
    durationMonths: totalMonths,
    remainingMonths: totalMonths,
    createdDay: state.day,
    expiresDay: state.day + years * 365,
    status: 'active',
    titleTR: baseTitle,
    detailsTR,
    riverBasinId: payload.riverBasinId || 'firat',
    waterQuotaPct: payload.waterQuotaPct || 45,
    straitIds: payload.straitIds || ['istanbul_canakkale', 'suez'],
    tariffReductionPct:
      payload.type === 'free_trade' || payload.type === 'customs_union' || payload.type === 'economic_union'
        ? 60
        : undefined,
    militaryBaseMonthlyUsd: payload.type === 'military_base' ? 650 : undefined,
    transitFeeDiscountPct: payload.type === 'transit_rights' ? 50 : undefined,
  };

  if (!state.agreements) state.agreements = [];
  state.agreements.unshift(ag);

  // Diplomatic & immediate structural bonuses
  const relGain =
    payload.type === 'defense_alliance' ||
    payload.type === 'military_coalition' ||
    payload.type === 'regional_confederation' ||
    payload.type === 'arms_supply_alliance'
      ? 14
      : payload.type === 'free_trade' ||
        payload.type === 'military_base' ||
        payload.type === 'economic_union' ||
        payload.type === 'currency_union'
      ? 8
      : 5;
  const grantAlliance =
    payload.type === 'defense_alliance' ||
    payload.type === 'military_coalition' ||
    payload.type === 'regional_confederation' ||
    payload.type === 'arms_supply_alliance';
  const grantNap = payload.type === 'non_aggression' || payload.type === 'arms_control';
  const expiry = state.day + years * 365;
  if (!actor.relations) actor.relations = {};
  if (!partner.relations) partner.relations = {};
  actor.relations[partner.id] = {
    ...(actor.relations[partner.id] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
    score: Math.min(100, (actor.relations[partner.id]?.score ?? 0) + relGain),
    militaryAccess: payload.type === 'military_base' || grantAlliance ? true : Boolean(actor.relations[partner.id]?.militaryAccess),
    allianceUntilDay: grantAlliance ? Math.max(actor.relations[partner.id]?.allianceUntilDay || 0, expiry) : (actor.relations[partner.id]?.allianceUntilDay || 0),
    nonAggressionUntilDay: grantNap ? Math.max(actor.relations[partner.id]?.nonAggressionUntilDay || 0, expiry) : (actor.relations[partner.id]?.nonAggressionUntilDay || 0),
  };
  partner.relations[actorId] = {
    ...(partner.relations[actorId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
    score: Math.min(100, (partner.relations[actorId]?.score ?? 0) + relGain),
    militaryAccess: payload.type === 'military_base' || grantAlliance ? true : Boolean(partner.relations[actorId]?.militaryAccess),
    allianceUntilDay: grantAlliance ? Math.max(partner.relations[actorId]?.allianceUntilDay || 0, expiry) : (partner.relations[actorId]?.allianceUntilDay || 0),
    nonAggressionUntilDay: grantNap ? Math.max(partner.relations[actorId]?.nonAggressionUntilDay || 0, expiry) : (partner.relations[actorId]?.nonAggressionUntilDay || 0),
  };

  state.news.unshift(
    makeNews(state, actorId, 'diplomacy', `${baseTitle} İmzalandı`, `${detailsTR}${openToJoin ? ' (Diğer ülkelerin katılımına açık).' : '.'}`, payload.type === 'free_trade' || payload.type === 'water_sharing' || grantAlliance)
  );
  return { ok: true, msg: `${partner.nameTR} ile ${AGREEMENT_TYPE_LABELS[payload.type]} imzalandı!`, agreement: ag };
}

export function respondAgreementProposal(
  state: GameState,
  actorId: string,
  proposalId: string,
  decision: 'accept' | 'reject'
): { ok: boolean; msg: string } {
  if (!state.agreementProposals) state.agreementProposals = [];
  const idx = state.agreementProposals.findIndex((p) => p.id === proposalId && p.toCountryId === actorId);
  if (idx === -1) return { ok: false, msg: 'Anlaşma teklifi bulunamadı.' };

  const prop = state.agreementProposals[idx];
  const sender = state.countries[prop.fromCountryId];
  const receiver = state.countries[actorId];
  state.agreementProposals.splice(idx, 1);

  if (!sender || !receiver) return { ok: false, msg: 'Ülke verisi geçersiz.' };

  if (decision === 'reject') {
    if (sender.relations[actorId]) {
      sender.relations[actorId].score = Math.max(-100, sender.relations[actorId].score - 4);
    }
    pushAgreementHistory(
      state,
      {
        id: prop.id,
        type: prop.type,
        fromCountryId: prop.fromCountryId,
        toCountryId: prop.toCountryId,
        createdDay: prop.createdDay,
        titleTR: `${AGREEMENT_TYPE_LABELS[prop.type]} (${sender.iso2} → ${receiver.iso2})`,
      },
      'rejected',
      `${receiver.nameTR} teklifi reddetti.`
    );
    return { ok: true, msg: `${sender.nameTR} anlaşma teklifi reddedildi.` };
  }

  // Flip perspective if AI proposed to buy/sell cleanly
  const res = proposeNewAgreement(state, actorId, {
    partnerId: prop.fromCountryId,
    type: prop.type,
    resource: prop.resource,
    amountPerMonth: prop.amountPerMonth,
    barterGiveResource: prop.barterTakeResource,
    barterGiveAmount: prop.barterTakeAmount,
    barterTakeResource: prop.barterGiveResource,
    barterTakeAmount: prop.barterGiveAmount,
    pricePerUnitUsd: prop.pricePerUnitUsd,
    durationYears: prop.durationYears,
    riverBasinId: prop.riverBasinId,
    waterQuotaPct: prop.waterQuotaPct,
    straitIds: prop.straitIds,
  });
  return res;
}

export function counterAgreementProposal(
  state: GameState,
  actorId: string,
  proposalId: string,
  counter: { amountPerMonth?: number; pricePerUnitUsd?: number; durationYears?: number }
): { ok: boolean; msg: string } {
  if (!state.agreementProposals) state.agreementProposals = [];
  const idx = state.agreementProposals.findIndex((p) => p.id === proposalId && p.toCountryId === actorId);
  if (idx === -1) return { ok: false, msg: 'Anlaşma teklifi bulunamadı.' };

  const prop = state.agreementProposals[idx];
  const sender = state.countries[prop.fromCountryId];
  if (!sender) {
    state.agreementProposals.splice(idx, 1);
    return { ok: false, msg: 'Ülke bulunamadı.' };
  }

  const baseAmt = prop.amountPerMonth || 20;
  const newAmt = Math.max(5, Math.min(160, Math.round(counter.amountPerMonth ?? baseAmt)));
  const basePrice = prop.pricePerUnitUsd || 60;
  const newPrice = Math.max(10, Math.round(counter.pricePerUnitUsd ?? basePrice));
  const newYears = Math.max(1, Math.min(10, Math.round(counter.durationYears ?? prop.durationYears)));

  const priceDeltaRatio = Math.abs(newPrice - basePrice) / Math.max(1, basePrice);
  const amtDeltaRatio = Math.abs(newAmt - baseAmt) / Math.max(1, baseAmt);
  const rel = sender.relations[actorId]?.score ?? 0;

  state.agreementProposals.splice(idx, 1);
  if (priceDeltaRatio > (rel > 20 ? 0.35 : 0.22) || amtDeltaRatio > 0.65) {
    if (sender.relations[actorId]) sender.relations[actorId].score = Math.max(-100, sender.relations[actorId].score - 3);
    pushAgreementHistory(
      state,
      {
        id: prop.id,
        type: prop.type,
        fromCountryId: prop.fromCountryId,
        toCountryId: prop.toCountryId,
        createdDay: prop.createdDay,
        titleTR: `${AGREEMENT_TYPE_LABELS[prop.type]} (${sender.iso2} ↔ ${state.countries[actorId]?.iso2 || actorId})`,
      },
      'rejected',
      `${sender.nameTR} karşı teklifi aşırı bularak geri çevirdi.`
    );
    return { ok: false, msg: `${sender.nameTR} karşı teklif şartlarınızı kabul etmedi.` };
  }

  return proposeNewAgreement(state, actorId, {
    partnerId: prop.fromCountryId,
    type: prop.type,
    resource: prop.resource,
    amountPerMonth: newAmt,
    barterGiveResource: prop.barterTakeResource,
    barterGiveAmount: prop.barterTakeAmount,
    barterTakeResource: prop.barterGiveResource,
    barterTakeAmount: prop.barterGiveAmount,
    pricePerUnitUsd: newPrice,
    durationYears: newYears,
    riverBasinId: prop.riverBasinId,
    waterQuotaPct: prop.waterQuotaPct,
    straitIds: prop.straitIds,
  });
}

export function terminateAgreement(state: GameState, actorId: string, agreementId: string): { ok: boolean; msg: string } {
  if (!state.agreements) return { ok: false, msg: 'Anlaşma bulunamadı.' };
  const idx = state.agreements.findIndex(
    (a) => a.id === agreementId && (a.fromCountryId === actorId || a.toCountryId === actorId)
  );
  if (idx === -1) return { ok: false, msg: 'Aktif anlaşma bulunamadı.' };

  const ag = state.agreements[idx];
  state.agreements.splice(idx, 1);

  const actor = state.countries[actorId];
  const partnerId = ag.fromCountryId === actorId ? ag.toCountryId : ag.fromCountryId;
  const partner = state.countries[partnerId];

  if (partner?.relations[actorId]) {
    partner.relations[actorId].score = Math.max(-100, partner.relations[actorId].score - 10);
  }
  if (actor?.economy.tradeProfile) {
    actor.economy.tradeProfile.tradeReliability = Math.max(10, actor.economy.tradeProfile.tradeReliability - 6);
  }

  pushAgreementHistory(state, ag, 'terminated', `${actor?.nameTR || actorId} tarafından erken feshedildi.`);
  state.news.unshift(
    makeNews(state, actorId, 'diplomacy', `Anlaşma Feshedildi: ${ag.titleTR}`, `${actor?.nameTR || actorId}, ${partner?.nameTR || partnerId} ile olan anlaşmayı tek taraflı sonlandırdı (-10 İlişki, -6 Ticaret Güvenilirliği).`)
  );
  return { ok: true, msg: `${ag.titleTR} feshedildi (İlişki -10, Güvenilirlik -6).` };
}

export function cancelAgreementsOnWarOrEmbargo(
  state: GameState,
  countryA: string,
  countryB: string,
  reasonLabel = 'Savaş veya ambargo nedeniyle otomatik iptal'
): void {
  if (state.agreements) {
    const kept: TreatyAgreement[] = [];
    for (const ag of state.agreements) {
      const matches =
        (ag.fromCountryId === countryA && ag.toCountryId === countryB) ||
        (ag.fromCountryId === countryB && ag.toCountryId === countryA);
      if (matches) {
        pushAgreementHistory(state, ag, 'cancelled_war', reasonLabel);
        state.news.unshift(
          makeNews(state, countryA, 'diplomacy', `Anlaşma İptal Oldu: ${ag.titleTR}`, reasonLabel)
        );
      } else {
        kept.push(ag);
      }
    }
    state.agreements = kept;
  }

  if (state.agreementProposals) {
    state.agreementProposals = state.agreementProposals.filter(
      (p) =>
        !(
          (p.fromCountryId === countryA && p.toCountryId === countryB) ||
          (p.fromCountryId === countryB && p.toCountryId === countryA)
        )
    );
  }
}

export function generateAiAgreementProposals(state: GameState): void {
  initializeInternationalTrade(state);
  const player = state.countries[state.playerCountryId];
  if (!player) return;

  if (!state.agreementProposals) state.agreementProposals = [];
  state.agreementProposals = state.agreementProposals.filter((p) => {
    if (p.expiresDay <= state.day) return false;
    const rel = player.relations[p.fromCountryId];
    if (rel?.atWar || rel?.embargo) return false;
    return Boolean(state.countries[p.fromCountryId]);
  });

  if (state.agreementProposals.length >= 4) return;

  const candidates = Object.values(state.countries).filter((c) => {
    if (c.isPlayer || c.isExileMode || c.id.startsWith('REB_')) return false;
    const rel = c.relations[player.id];
    if (rel?.atWar || rel?.embargo) return false;
    if ((rel?.score ?? 0) < -5) return false;
    if (state.agreementProposals?.some((p) => p.fromCountryId === c.id)) return false;
    return c.globalRank <= 75;
  });

  if (candidates.length === 0 || Math.random() > 0.35) return;
  const sender = candidates[Math.floor(Math.random() * candidates.length)];

  const resources: Array<Exclude<ResourceType, 'industry'>> = ['oil', 'food', 'iron', 'coal', 'silver', 'timber'];
  let pickedType: AgreementType = (['trade_import', 'trade_export', 'barter', 'free_trade', 'energy', 'transit_rights'] as AgreementType[])[
    Math.floor(Math.random() * 6)
  ];
  let res: Exclude<ResourceType, 'industry'> = resources[Math.floor(Math.random() * resources.length)];
  let amt = Math.round(12 + Math.random() * 20);
  let barterGiveRes: Exclude<ResourceType, 'industry'> = res;
  let barterTakeRes: Exclude<ResourceType, 'industry'> = res === 'food' ? 'oil' : 'food';
  let barterTakeAmt = Math.max(8, Math.round(amt * 0.85));

  // Ensure commodity-bearing AI proposals ONLY offer commodities with real export surplus
  if (pickedType === 'trade_import' || pickedType === 'trade_export' || pickedType === 'energy' || pickedType === 'barter') {
    const senderSurplus = resources
      .map((r) => ({ r, cap: getCountryCommodityTradeCapacity(state, sender.id, r as MarketCommodityId) }))
      .filter((x) => x.cap.availableSurplus >= 8);
    const playerSurplus = resources
      .map((r) => ({ r, cap: getCountryCommodityTradeCapacity(state, player.id, r as MarketCommodityId) }))
      .filter((x) => x.cap.availableSurplus >= 8);

    if (pickedType === 'trade_export' || pickedType === 'energy') {
      // Sender exports to player -> check sender's surplus
      if (senderSurplus.length > 0) {
        const pick = senderSurplus[Math.floor(Math.random() * senderSurplus.length)];
        res = pick.r;
        amt = Math.min(amt, pick.cap.availableSurplus);
      } else {
        pickedType = 'free_trade';
      }
    } else if (pickedType === 'trade_import') {
      // Sender wants to import from player -> check player's surplus
      if (playerSurplus.length > 0) {
        const pick = playerSurplus[Math.floor(Math.random() * playerSurplus.length)];
        res = pick.r;
        amt = Math.min(amt, pick.cap.availableSurplus);
      } else {
        pickedType = 'transit_rights';
      }
    } else if (pickedType === 'barter') {
      if (senderSurplus.length > 0 && playerSurplus.length > 0) {
        const givePick = senderSurplus[Math.floor(Math.random() * senderSurplus.length)];
        const takePick = playerSurplus[Math.floor(Math.random() * playerSurplus.length)];
        barterGiveRes = givePick.r;
        res = givePick.r;
        amt = Math.min(amt, givePick.cap.availableSurplus);
        barterTakeRes = takePick.r;
        barterTakeAmt = Math.min(barterTakeAmt, takePick.cap.availableSurplus);
      } else {
        pickedType = 'free_trade';
      }
    }
  }

  const unitUsd = getAgreementResourcePriceUsd(state, res);

  const proposal: AgreementProposal = {
    id: `APROP_${sender.id}_${player.id}_${state.day}_${Math.floor(Math.random() * 999)}`,
    fromCountryId: sender.id,
    toCountryId: player.id,
    type: pickedType,
    resource: res,
    amountPerMonth: amt,
    barterGiveResource: barterGiveRes,
    barterGiveAmount: amt,
    barterTakeResource: barterTakeRes,
    barterTakeAmount: barterTakeAmt,
    pricePerUnitUsd: unitUsd,
    durationYears: pickedType === 'energy' || pickedType === 'free_trade' ? 5 : 3,
    createdDay: state.day,
    expiresDay: state.day + 60,
    reasonTR: `${sender.nameTR}, ikili ticaret hacmini büyütmek ve stratejik tedarik güvenliği kurmak istiyor.`,
    status: 'pending',
  };

  state.agreementProposals.unshift(proposal);
}

export function processAgreementsMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  initializeInternationalTrade(state);
  if (!state.agreements) state.agreements = [];

  const kept: TreatyAgreement[] = [];

  for (const ag of state.agreements) {
    const actorA = state.countries[ag.fromCountryId];
    const actorB = state.countries[ag.toCountryId];
    if (!actorA || !actorB) {
      pushAgreementHistory(state, ag, 'expired', 'Taraflardan biri artık mevcut değil.');
      continue;
    }

    // Automatic cancellation on war or embargo
    const relAB = actorA.relations[actorB.id];
    const relBA = actorB.relations[actorA.id];
    if (relAB?.atWar || relBA?.atWar || relAB?.embargo || relBA?.embargo) {
      pushAgreementHistory(state, ag, 'cancelled_war', 'Savaş veya ambargo nedeniyle otomatik iptal edildi.');
      news.push(makeNews(state, actorA.id, 'diplomacy', `Anlaşma Sona Erdi: ${ag.titleTR}`, `${actorA.nameTR} ile ${actorB.nameTR} arasındaki savaş/ambargo sebebiyle anlaşma iptal edildi.`));
      continue;
    }

    if (ag.status === 'active') {
      if ((ag.type === 'trade_import' || ag.type === 'trade_export' || ag.type === 'energy') && ag.resource && ag.amountPerMonth) {
        // For trade_import: actorA is buyer importing from actorB (seller)
        // For trade_export / energy: actorA is seller exporting to actorB (buyer)
        const seller = ag.type === 'trade_import' ? actorB : actorA;
        const buyer = ag.type === 'trade_import' ? actorA : actorB;
        const resKey = ag.resource;
        if (resKey === 'oil') {
          const blockade = isMaritimeOilRouteBlocked(state, seller.id, buyer.id);
          if (blockade.blocked) {
            ag.remainingMonths = Math.max(0, ag.remainingMonths - 1);
            if (buyer.isPlayer) {
              news.push(makeNews(state, buyer.id, 'maritime', `Petrol Sevkiyatı Kesildi: ${ag.titleTR}`, `${blockade.reasonTR}.`));
            }
            kept.push(ag);
            continue;
          }
        }
        const avail = seller.economy.resources[resKey] || 0;
        const delivered = Math.min(avail, ag.amountPerMonth);
        if (delivered > 0) {
          seller.economy.resources[resKey] = Math.max(0, seller.economy.resources[resKey] - delivered);
          buyer.economy.resources[resKey] = (buyer.economy.resources[resKey] || 0) + delivered;
          if (resKey === 'oil') {
            seller.economy.fuelReserve = Math.round(seller.economy.resources.oil);
            buyer.economy.fuelReserve = Math.round(buyer.economy.resources.oil);
          }

          const unitUsd = ag.pricingMode === 'floating' ? getAgreementResourcePriceUsd(state, resKey) : (ag.pricePerUnitUsd || getAgreementResourcePriceUsd(state, resKey));
          const usdTotal = delivered * unitUsd;
          // Settlement currency FX impact: hard-currency (USD/EUR) shifts FX reserves; local currency spares buyer's USD reserves
          const settleCur = ag.settlementCurrency || 'USD';
          let buyerCostUsd = usdTotal;
          let sellerGainUsd = usdTotal;
          if (settleCur === 'SELLER') {
            // Seller invoices in own currency -> if seller's currency depreciated vs base, buyer pays slightly less in USD terms; seller saves FX swap fee
            const sellerRatio = Math.max(0.75, Math.min(1.25, (seller.baseUsdRate || 1) / Math.max(0.01, seller.usdRate || 1)));
            buyerCostUsd = Math.round(usdTotal * (0.85 + 0.15 * sellerRatio));
            sellerGainUsd = Math.round(usdTotal * 1.02);
          } else if (settleCur === 'BUYER') {
            // Buyer pays in own currency -> spares buyer FX reserves, seller accepts small FX conversion discount
            const buyerRatio = Math.max(0.75, Math.min(1.25, (buyer.baseUsdRate || 1) / Math.max(0.01, buyer.usdRate || 1)));
            buyerCostUsd = Math.round(usdTotal * 0.98);
            sellerGainUsd = Math.round(usdTotal * (0.85 + 0.15 * buyerRatio));
          } else {
            // USD / EUR hard-currency settlement transfers central bank FX reserves
            if (seller.economy.centralBank) {
              seller.economy.centralBank.fxReservesUsd = Math.round((seller.economy.centralBank.fxReservesUsd || 0) + usdTotal * 0.35);
            }
            if (buyer.economy.centralBank) {
              buyer.economy.centralBank.fxReservesUsd = Math.max(0, Math.round((buyer.economy.centralBank.fxReservesUsd || 0) - usdTotal * 0.2));
            }
            if (seller.economy.tradeProfile) seller.economy.tradeProfile.fxReservesUsd += Math.round(usdTotal * 0.35);
            if (buyer.economy.tradeProfile) buyer.economy.tradeProfile.fxReservesUsd = Math.max(0, buyer.economy.tradeProfile.fxReservesUsd - Math.round(usdTotal * 0.2));
          }
          const buyerCost = convertUsdToCountryTreasury(buyerCostUsd, buyer);
          const sellerGain = convertUsdToCountryTreasury(sellerGainUsd, seller);

          buyer.economy.treasury = Math.max(0, buyer.economy.treasury - buyerCost);
          seller.economy.treasury += sellerGain;
          if (buyer.economy.tradeProfile) buyer.economy.tradeProfile.totalImportsUsd += Math.round(usdTotal);
          if (seller.economy.tradeProfile) seller.economy.tradeProfile.totalExportsUsd += Math.round(usdTotal);
        }
      } else if (ag.type === 'barter' && ag.barterGiveResource && ag.barterTakeResource) {
        const giveAmt = Math.min(actorA.economy.resources[ag.barterGiveResource] || 0, ag.barterGiveAmount || 10);
        const takeAmt = Math.min(actorB.economy.resources[ag.barterTakeResource] || 0, ag.barterTakeAmount || 10);
        if (giveAmt > 0 && takeAmt > 0) {
          actorA.economy.resources[ag.barterGiveResource] -= giveAmt;
          actorB.economy.resources[ag.barterGiveResource] = (actorB.economy.resources[ag.barterGiveResource] || 0) + giveAmt;
          actorB.economy.resources[ag.barterTakeResource] -= takeAmt;
          actorA.economy.resources[ag.barterTakeResource] = (actorA.economy.resources[ag.barterTakeResource] || 0) + takeAmt;
        }
      } else if (ag.type === 'free_trade') {
        const boostA = convertUsdToCountryTreasury(240, actorA);
        const boostB = convertUsdToCountryTreasury(240, actorB);
        actorA.economy.treasury += boostA;
        actorB.economy.treasury += boostB;
      } else if (ag.type === 'transit_rights') {
        const feeUsd = 180;
        actorB.economy.treasury += convertUsdToCountryTreasury(feeUsd, actorB);
      } else if (ag.type === 'military_base') {
        const rentUsd = ag.militaryBaseMonthlyUsd || 650;
        const payA = convertUsdToCountryTreasury(rentUsd, actorA);
        if (actorA.economy.treasury >= payA) {
          actorA.economy.treasury -= payA;
          actorB.economy.treasury += convertUsdToCountryTreasury(rentUsd, actorB);
        }
      } else if (ag.type === 'economic_union' || ag.type === 'customs_union') {
        const members = getAgreementMembers(ag);
        const perMemberUsd = ag.type === 'economic_union' ? 320 : 210;
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.economy.treasury += convertUsdToCountryTreasury(perMemberUsd, mc);
        }
      } else if (ag.type === 'research_pact') {
        const members = getAgreementMembers(ag);
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.researchPoints = (mc.researchPoints || 0) + 6;
        }
      } else if (ag.type === 'visa_free') {
        const members = getAgreementMembers(ag);
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.economy.treasury += convertUsdToCountryTreasury(95, mc);
          mc.stability = Math.min(100, (mc.stability || 50) + 0.12);
        }
      } else if (ag.type === 'counter_terror_pact') {
        const members = getAgreementMembers(ag);
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.stability = Math.min(100, (mc.stability || 50) + 0.18);
        }
      } else if (ag.type === 'maritime_security') {
        const members = getAgreementMembers(ag);
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.economy.treasury += convertUsdToCountryTreasury(130, mc);
        }
      } else if (ag.type === 'mutual_aid_pact' || ag.type === 'sanctions_shield') {
        const members = getAgreementMembers(ag);
        const perUsd = ag.type === 'sanctions_shield' ? 190 : 140;
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.economy.treasury += convertUsdToCountryTreasury(perUsd, mc);
          mc.stability = Math.min(100, (mc.stability || 50) + 0.14);
        }
      } else if (ag.type === 'currency_union') {
        const members = getAgreementMembers(ag);
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.economy.treasury += convertUsdToCountryTreasury(360, mc);
        }
      } else if (ag.type === 'intelligence_pact') {
        const members = getAgreementMembers(ag);
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.stability = Math.min(100, (mc.stability || 50) + 0.2);
          mc.researchPoints = (mc.researchPoints || 0) + 2;
        }
      } else if (ag.type === 'arms_supply_alliance' || ag.type === 'regional_confederation') {
        const members = getAgreementMembers(ag);
        for (const mId of members) {
          const mc = state.countries[mId];
          if (!mc || mc.isExileMode) continue;
          mc.economy.treasury += convertUsdToCountryTreasury(160, mc);
          mc.stability = Math.min(100, (mc.stability || 50) + 0.16);
        }
      }
    }

    ag.remainingMonths = Math.max(0, ag.remainingMonths - 1);
    if (ag.remainingMonths <= 0 || ag.expiresDay <= state.day + 1) {
      pushAgreementHistory(state, ag, 'expired', 'Sözleşme süresi başarıyla tamamlandı.');
      news.push(makeNews(state, actorA.id, 'diplomacy', `Anlaşma Süresi Doldu: ${ag.titleTR}`, `${ag.detailsTR} vadesini tamamladı.`));
    } else {
      kept.push(ag);
    }
  }

  state.agreements = kept;
  return news;
}

export function ensureOrgAgreementsSeeded(state: GameState): void {
  if (!state.agreements) state.agreements = [];
  if (state.agreements.some((a) => a.isOrgAgreement)) return;
  const groups = Object.values(state.armedGroups || {}).slice(0, 6);
  const gName = (i: number, fallback: string) => groups[i]?.name || fallback;
  const seeds: TreatyAgreement[] = [
    {
      id: 'org_ag_smugglers',
      type: 'arms_supply_alliance',
      fromCountryId: groups[0]?.id || 'ORG_SEED_1',
      toCountryId: groups[1]?.id || 'ORG_SEED_2',
      memberCountryIds: [groups[0]?.id || 'ORG_SEED_1', groups[1]?.id || 'ORG_SEED_2'],
      orgNames: [gName(0, 'Kızıl Hilal Ağı'), gName(1, 'Doğu Lojistik Cephesi')],
      openToJoin: true,
      minJoinRelation: -20,
      maxMembers: 10,
      durationYears: 10,
      durationMonths: 120,
      remainingMonths: 120,
      createdDay: state.day,
      expiresDay: state.day + 3650,
      status: 'active',
      titleTR: 'Yeraltı İkmal & Kaçakçılık Koalisyonu',
      detailsTR: 'Tarikat ve örgütler arası gizli sınır geçişi, mühimmat ve finans koridoru anlaşması.',
      tariffReductionPct: 25,
      isGlobalSeed: true,
      isOrgAgreement: true,
    },
    {
      id: 'org_ag_sanctuary',
      type: 'non_aggression',
      fromCountryId: groups[1]?.id || 'ORG_SEED_2',
      toCountryId: groups[2]?.id || 'ORG_SEED_3',
      memberCountryIds: [groups[1]?.id || 'ORG_SEED_2', groups[2]?.id || 'ORG_SEED_3'],
      orgNames: [gName(1, 'Doğu Lojistik Cephesi'), gName(2, 'Gölge Kardeşliği')],
      openToJoin: true,
      minJoinRelation: -25,
      maxMembers: 12,
      durationYears: 8,
      durationMonths: 96,
      remainingMonths: 96,
      createdDay: state.day,
      expiresDay: state.day + 2880,
      status: 'active',
      titleTR: 'Örgütler Arası Saldırmazlık & Sığınak Paktı',
      detailsTR: 'Aynı şehirlerde faaliyet gösteren örgütlerin çatışmadan çekilmesi ve güvenli ev paylaşımı.',
      isGlobalSeed: true,
      isOrgAgreement: true,
    },
    {
      id: 'org_ag_charity_front',
      type: 'mutual_aid_pact',
      fromCountryId: groups[2]?.id || 'ORG_SEED_3',
      toCountryId: groups[3]?.id || 'ORG_SEED_4',
      memberCountryIds: [groups[2]?.id || 'ORG_SEED_3', groups[3]?.id || 'ORG_SEED_4'],
      orgNames: [gName(2, 'Gölge Kardeşliği'), gName(3, 'Kuzey Yardımlaşma Cemiyeti')],
      openToJoin: true,
      minJoinRelation: -15,
      maxMembers: 10,
      durationYears: 6,
      durationMonths: 72,
      remainingMonths: 72,
      createdDay: state.day,
      expiresDay: state.day + 2160,
      status: 'active',
      titleTR: 'Ortak Bağış Havuzu & Dayanışma Fonu',
      detailsTR: 'Üye tarikat ve örgütler arasında şartlı bağış ve kriz fonu aktarımı sağlar.',
      isGlobalSeed: true,
      isOrgAgreement: true,
    },
    {
      id: 'org_ag_doctrine',
      type: 'intelligence_pact',
      fromCountryId: groups[0]?.id || 'ORG_SEED_1',
      toCountryId: groups[3]?.id || 'ORG_SEED_4',
      memberCountryIds: [groups[0]?.id || 'ORG_SEED_1', groups[3]?.id || 'ORG_SEED_4'],
      orgNames: [gName(0, 'Kızıl Hilal Ağı'), gName(3, 'Kuzey Yardımlaşma Cemiyeti')],
      openToJoin: true,
      minJoinRelation: -10,
      maxMembers: 8,
      durationYears: 5,
      durationMonths: 60,
      remainingMonths: 60,
      createdDay: state.day,
      expiresDay: state.day + 1800,
      status: 'active',
      titleTR: 'İstihbarat & Baskın Erken Uyarı Ağı',
      detailsTR: 'Devlet güvenlik operasyonlarına karşı üyeler arasında erken istihbarat paylaşımı.',
      isGlobalSeed: true,
      isOrgAgreement: true,
    },
  ];
  state.agreements.push(...seeds);
}

export interface OrgAgreementOption {
  type: AgreementType;
  labelTR: string;
  labelEN: string;
  descTR: string;
  descEN: string;
  defaultYears: number;
  tariffReductionPct?: number;
}

export const ORG_NEW_AGREEMENT_OPTIONS: OrgAgreementOption[] = [
  {
    type: 'arms_supply_alliance',
    labelTR: 'Yeraltı Silah & İkmal Paktı',
    labelEN: 'Underground Arms & Supply Pact',
    descTR: 'Ortak mühimmat geçişi, kaçak ikmal hatları ve düşük tedarik maliyeti.',
    descEN: 'Shared ammo transit, covert supply routes, and lower procurement cost.',
    defaultYears: 5,
    tariffReductionPct: 25,
  },
  {
    type: 'non_aggression',
    labelTR: 'Saldırmazlık & Güvenli Sığınak',
    labelEN: 'Non-Aggression & Safe Sanctuary',
    descTR: 'Aynı şehirlerde çatışmama garantisi ve baskın anında güvenli ev paylaşımı.',
    descEN: 'No turf clashes in shared cities and safe-house refuge during raids.',
    defaultYears: 5,
  },
  {
    type: 'mutual_aid_pact',
    labelTR: 'Ortak Bağış Havuzu & Dayanışma',
    labelEN: 'Shared Funding & Solidarity Pool',
    descTR: 'Kriz anlarında şartlı bağış ve ortak lojistik destek fonu.',
    descEN: 'Emergency donor transfers and mutual logistics support fund.',
    defaultYears: 3,
  },
  {
    type: 'intelligence_pact',
    labelTR: 'İstihbarat & Baskın Erken Uyarı',
    labelEN: 'Intel & Raid Early Warning',
    descTR: 'Devlet güvenlik operasyonlarına karşı istihbarat ve haber paylaşımı.',
    descEN: 'Early warnings and intelligence sharing against state security raids.',
    defaultYears: 3,
  },
  {
    type: 'military_coalition',
    labelTR: 'Ortak Eylem & Cephe Koalisyonu',
    labelEN: 'Joint Action & Front Coalition',
    descTR: 'İç savaş ve ayaklanmalarda koordineli militan desteği.',
    descEN: 'Coordinated militant support during uprisings and civil wars.',
    defaultYears: 3,
  },
  {
    type: 'sanctions_shield',
    labelTR: 'Kaçakçılık & Finans Koridoru',
    labelEN: 'Smuggling & Finance Corridor',
    descTR: 'Sınır ötesi para transferi ve mal sevkiyatında ortak ağ.',
    descEN: 'Shared cross-border money transfer and contraband shipping network.',
    defaultYears: 5,
  },
];

export function proposeNewOrgAgreement(
  state: GameState,
  payload: {
    partnerOrgId: string;
    type: AgreementType;
    durationYears: number;
    openToJoin?: boolean;
  }
): { ok: boolean; msg: string; agreement?: TreatyAgreement } {
  const org = state.statelessOrg;
  if (!org || !org.active) {
    return { ok: false, msg: 'Etkin bir Tarikat/Örgüt bulunamadı.' };
  }
  const partner = state.armedGroups?.[payload.partnerOrgId];
  if (!partner) {
    return { ok: false, msg: 'Geçersiz muhatap örgüt seçimi.' };
  }
  if (!org.orgRelations) org.orgRelations = {};
  const rel = org.orgRelations[partner.id] || {
    score: 5,
    status: 'neutral' as const,
    lastMeetDay: 0,
    supportReceived: 0,
  };
  if (rel.score <= -55 || rel.status === 'rival') {
    const chance = Math.max(8, 30 + Math.round(rel.score * 0.4));
    if (Math.random() * 100 > chance) {
      return {
        ok: false,
        msg: `${partner.name} mevcut düşmanlık nedeniyle anlaşma teklifinizi reddetti (İlişki: ${rel.score}).`,
      };
    }
  }
  const opt = ORG_NEW_AGREEMENT_OPTIONS.find((o) => o.type === payload.type) || ORG_NEW_AGREEMENT_OPTIONS[0];
  const years = Math.max(1, Math.min(10, Math.round(payload.durationYears || opt.defaultYears)));
  const totalMonths = years * 12;
  const ag: TreatyAgreement = {
    id: `org_ag_${state.day}_${Math.floor(Math.random() * 9999)}`,
    type: opt.type,
    fromCountryId: org.orgId,
    toCountryId: partner.id,
    memberCountryIds: [org.orgId, partner.id],
    orgNames: [org.name, partner.name],
    openToJoin: Boolean(payload.openToJoin),
    minJoinRelation: -20,
    maxMembers: payload.openToJoin ? 10 : 2,
    durationYears: years,
    durationMonths: totalMonths,
    remainingMonths: totalMonths,
    createdDay: state.day,
    expiresDay: state.day + years * 365,
    status: 'active',
    titleTR: `${opt.labelTR} (${org.name} ↔ ${partner.name})`,
    detailsTR: `${opt.descTR} (${years} yıl)`,
    tariffReductionPct: opt.tariffReductionPct,
    isOrgAgreement: true,
  };
  if (!state.agreements) state.agreements = [];
  state.agreements.unshift(ag);
  rel.score = Math.min(100, rel.score + 10);
  if (rel.status === 'neutral' && rel.score >= 20) rel.status = 'pact';
  rel.lastMeetDay = state.day;
  org.orgRelations[partner.id] = rel;
  org.orgPower = Math.min(100, (org.orgPower ?? 15) + 2);
  org.actionLog.unshift({
    day: state.day,
    textTR: `${partner.name} ile "${opt.labelTR}" (${years} yıl) imzalandı.`,
    textEN: `Signed "${opt.labelEN}" (${years}y) with ${partner.name}.`,
  });
  return {
    ok: true,
    msg: `${partner.name} ile "${opt.labelTR}" anlaşması imzalandı!`,
    agreement: ag,
  };
}

export function canCountryJoinAgreement(
  state: GameState,
  ag: TreatyAgreement,
  countryId: string
): { ok: boolean; reasonTR: string; reasonEN: string } {
  const c = state.countries[countryId];
  if (!c || c.isExileMode) {
    return { ok: false, reasonTR: 'Geçersiz ülke.', reasonEN: 'Invalid country.' };
  }
  const isStatelessActor = Boolean(c.isStatelessOrg && state.statelessOrg?.active);
  if (isStatelessActor && !ag.isOrgAgreement) {
    return {
      ok: false,
      reasonTR: 'Tarikat/Örgüt liderleri yalnızca diğer örgütlerin yaptığı anlaşmalara katılabilir; devlet anlaşmalarına giremez.',
      reasonEN: 'Stateless organizations can only join organization treaties, not sovereign state agreements.',
    };
  }
  if (!isStatelessActor && ag.isOrgAgreement) {
    return {
      ok: false,
      reasonTR: 'Bu anlaşma yalnızca tarikat ve örgütler arasıdır.',
      reasonEN: 'This treaty is exclusively for stateless organizations.',
    };
  }
  if (ag.status !== 'active') {
    return { ok: false, reasonTR: 'Anlaşma artık yürürlükte değil.', reasonEN: 'Treaty is no longer active.' };
  }
  if (!ag.openToJoin) {
    return {
      ok: false,
      reasonTR: 'Kapalı anlaşma: Yeni ülke katılımına kapalı.',
      reasonEN: 'Closed treaty: Not open to new members.',
    };
  }
  const members = getAgreementMembers(ag);
  if (members.includes(countryId)) {
    return { ok: false, reasonTR: 'Zaten bu anlaşmanın üyesisiniz.', reasonEN: 'Already a member of this treaty.' };
  }
  const maxMembers = ag.maxMembers ?? 16;
  if (members.length >= maxMembers) {
    return {
      ok: false,
      reasonTR: `Üye kapasitesi dolu (${members.length}/${maxMembers}).`,
      reasonEN: `Member cap reached (${members.length}/${maxMembers}).`,
    };
  }
  for (const mId of members) {
    const rel = c.relations[mId];
    if (rel?.atWar || rel?.embargo) {
      return {
        ok: false,
        reasonTR: `Üyelerden biriyle (${state.countries[mId]?.nameTR || mId}) savaş veya ambargo var.`,
        reasonEN: `At war or embargoed with member ${state.countries[mId]?.nameEN || mId}.`,
      };
    }
  }
  const minRel = ag.minJoinRelation ?? -15;
  const hostRel = c.relations[ag.fromCountryId]?.score ?? 0;
  if (hostRel < minRel) {
    return {
      ok: false,
      reasonTR: `Kurucu ülke ile en az ${minRel} ilişki gerekli (mevcut: ${Math.round(hostRel)}).`,
      reasonEN: `Requires at least ${minRel} relation with founder (current: ${Math.round(hostRel)}).`,
    };
  }
  return { ok: true, reasonTR: 'Katılım şartları sağlanıyor.', reasonEN: 'Eligible to join.' };
}

export function joinExistingAgreement(
  state: GameState,
  countryId: string,
  agreementId: string
): { ok: boolean; msg: string } {
  if (!state.agreements) return { ok: false, msg: 'Anlaşma bulunamadı.' };
  const ag = state.agreements.find((a) => a.id === agreementId);
  const c = state.countries[countryId];
  if (!ag || !c) return { ok: false, msg: 'Anlaşma veya ülke bulunamadı.' };
  const check = canCountryJoinAgreement(state, ag, countryId);
  if (!check.ok) return { ok: false, msg: check.reasonTR };

  const members = getAgreementMembers(ag);
  members.push(countryId);
  ag.memberCountryIds = members;
  if (ag.isOrgAgreement && c.isStatelessOrg) {
    ag.orgNames = [...(ag.orgNames || []), c.nameTR || state.statelessOrg?.name || countryId];
  }

  const expiry = Math.max(state.day + 180, ag.expiresDay);
  const grantAlliance =
    ag.type === 'defense_alliance' ||
    ag.type === 'military_coalition' ||
    ag.type === 'regional_confederation' ||
    ag.type === 'arms_supply_alliance';
  const grantNap = ag.type === 'non_aggression' || ag.type === 'arms_control';
  if (!c.relations) c.relations = {};

  for (const mId of members) {
    if (mId === countryId) continue;
    const m = state.countries[mId];
    if (!m) continue;
    if (!m.relations) m.relations = {};
    const relGain = grantAlliance ? 10 : 5;
    c.relations[mId] = {
      ...(c.relations[mId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
      score: Math.min(100, (c.relations[mId]?.score ?? 0) + relGain),
      allianceUntilDay: grantAlliance ? Math.max(c.relations[mId]?.allianceUntilDay || 0, expiry) : (c.relations[mId]?.allianceUntilDay || 0),
      nonAggressionUntilDay: grantNap ? Math.max(c.relations[mId]?.nonAggressionUntilDay || 0, expiry) : (c.relations[mId]?.nonAggressionUntilDay || 0),
      militaryAccess: grantAlliance ? true : Boolean(c.relations[mId]?.militaryAccess),
    };
    m.relations[countryId] = {
      ...(m.relations[countryId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
      score: Math.min(100, (m.relations[countryId]?.score ?? 0) + relGain),
      allianceUntilDay: grantAlliance ? Math.max(m.relations[countryId]?.allianceUntilDay || 0, expiry) : (m.relations[countryId]?.allianceUntilDay || 0),
      nonAggressionUntilDay: grantNap ? Math.max(m.relations[countryId]?.nonAggressionUntilDay || 0, expiry) : (m.relations[countryId]?.nonAggressionUntilDay || 0),
      militaryAccess: grantAlliance ? true : Boolean(m.relations[countryId]?.militaryAccess),
    };
  }

  state.news.unshift(
    makeNews(state, countryId, 'diplomacy', `${c.nameTR}, "${ag.titleTR}" Anlaşmasına Katıldı`, `${ag.titleTR} artık ${members.length} üyeli çok uluslu yapıya ulaştı.`, grantAlliance)
  );
  return { ok: true, msg: `${c.nameTR}, "${ag.titleTR}" anlaşmasına katıldı (${members.length} üye)!` };
}

export function toggleAgreementOpenToJoin(
  state: GameState,
  actorId: string,
  agreementId: string
): { ok: boolean; msg: string } {
  const ag = (state.agreements || []).find((a) => a.id === agreementId);
  if (!ag) return { ok: false, msg: 'Anlaşma bulunamadı.' };
  const members = getAgreementMembers(ag);
  if (!members.includes(actorId)) {
    return { ok: false, msg: 'Yalnızca üye taraflar katılım iznini değiştirebilir.' };
  }
  ag.openToJoin = !ag.openToJoin;
  if (ag.openToJoin && (!ag.maxMembers || ag.maxMembers <= members.length)) {
    ag.maxMembers = Math.max(12, members.length + 6);
  }
  return {
    ok: true,
    msg: ag.openToJoin
      ? `"${ag.titleTR}" artık diğer ülke ve örgütlerin katılımına AÇIK.`
      : `"${ag.titleTR}" yeni katılıma KAPATILDI.`,
  };
}

export function processAiOpenAgreementsMonthly(state: GameState): void {
  if (!state.agreements) return;
  const openAgreements = state.agreements.filter((a) => a.status === 'active' && a.openToJoin);
  const aiCountries = Object.values(state.countries).filter(
    (c) => !c.isPlayer && !c.isExileMode && !c.isStatelessOrg && !c.id.startsWith('REB_') && c.globalRank <= 120
  );
  if (aiCountries.length === 0) return;

  // 1. Up to 1 AI nation may join an existing open agreement per month
  if (openAgreements.length > 0 && Math.random() < 0.72) {
    const ag = openAgreements[Math.floor(Math.random() * openAgreements.length)];
    const candidates = aiCountries.filter((c) => canCountryJoinAgreement(state, ag, c.id).ok);
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      joinExistingAgreement(state, pick.id, ag.id);
    }
  }

  // 2. Occasionally AI powers found a brand-new open multilateral pact (cap at 22 open pacts)
  if (openAgreements.length < 22 && Math.random() < 0.25) {
    const founder = aiCountries[Math.floor(Math.random() * Math.min(50, aiCountries.length))];
    const partnerPool = aiCountries.filter(
      (c) => c.id !== founder.id && !founder.relations[c.id]?.atWar && !founder.relations[c.id]?.embargo && (founder.relations[c.id]?.score ?? 0) >= 5
    );
    if (partnerPool.length > 0) {
      const partner = partnerPool[Math.floor(Math.random() * partnerPool.length)];
      const pTypes: AgreementType[] = [
        'defense_alliance',
        'military_coalition',
        'economic_union',
        'customs_union',
        'research_pact',
        'visa_free',
        'counter_terror_pact',
        'non_aggression',
        'mutual_aid_pact',
        'intelligence_pact',
        'sanctions_shield',
        'arms_supply_alliance',
        'regional_confederation',
      ];
      const chosenType = pTypes[Math.floor(Math.random() * pTypes.length)];
      proposeNewAgreement(state, founder.id, {
        partnerId: partner.id,
        type: chosenType,
        durationYears: 5,
        openToJoin: true,
        maxMembers: 16,
      });
    }
  }
}

export function proposeAgreementExpulsion(
  state: GameState,
  actorId: string,
  agreementId: string,
  targetCountryId: string
): { ok: boolean; expelled?: boolean; msg: string } {
  const ag = (state.agreements || []).find((a) => a.id === agreementId);
  const actor = state.countries[actorId];
  const target = state.countries[targetCountryId];
  if (!ag || !actor || !target) return { ok: false, msg: 'Anlaşma veya ülke bulunamadı.' };
  const members = getAgreementMembers(ag);
  if (!members.includes(actorId)) return { ok: false, msg: 'Yalnızca üye ülkeler atma oylaması başlatabilir.' };
  if (!members.includes(targetCountryId)) return { ok: false, msg: 'Hedef ülke bu anlaşmada yer almıyor.' };
  if (actorId === targetCountryId) return { ok: false, msg: 'Kendinizi oylamayla atamazsınız; feshetme/ayrılma seçeneğini kullanın.' };
  if (members.length <= 2) {
    return { ok: false, msg: 'İkili anlaşmalarda atma oylaması yerine anlaşmayı feshedebilirsiniz.' };
  }
  if (!ag.expulsionVotes) ag.expulsionVotes = {};
  if (ag.expulsionVotes[targetCountryId]) {
    return { ok: false, msg: `${target.nameTR} için zaten aktif bir ihraç oylaması sürüyor.` };
  }

  const eligibleVoters = members.filter((id) => id !== targetCountryId);
  const requiredVotes = Math.max(2, Math.floor(eligibleVoters.length / 2) + 1);
  const yesVotes: string[] = [actorId];
  const noVotes: string[] = [];

  // AI members immediately cast votes based on relations to initiator & target
  for (const vId of eligibleVoters) {
    if (vId === actorId) continue;
    if (vId === state.playerCountryId) continue;
    const vc = state.countries[vId];
    if (!vc) continue;
    const relTarget = vc.relations?.[targetCountryId]?.score ?? 0;
    const relActor = vc.relations?.[actorId]?.score ?? 0;
    if (vc.relations?.[targetCountryId]?.atWar || relTarget <= -20 || (relTarget < 10 && relActor >= 25)) {
      yesVotes.push(vId);
    } else {
      noVotes.push(vId);
    }
  }

  ag.expulsionVotes[targetCountryId] = {
    targetCountryId,
    initiatedBy: actorId,
    yesVotes,
    noVotes,
    requiredVotes,
    createdDay: state.day,
  };

  // Resolve immediately if threshold reached or mathematically impossible
  if (yesVotes.length >= requiredVotes) {
    return finalizeExpulsionVote(state, ag, targetCountryId, true);
  }
  if (eligibleVoters.length - noVotes.length < requiredVotes) {
    return finalizeExpulsionVote(state, ag, targetCountryId, false);
  }
  return {
    ok: true,
    expelled: false,
    msg: `${target.nameTR} için ihraç oylaması başlatıldı (${yesVotes.length}/${requiredVotes} Evet, ${noVotes.length} Hayır).`,
  };
}

export function voteAgreementExpulsion(
  state: GameState,
  voterId: string,
  agreementId: string,
  targetCountryId: string,
  supportExpel: boolean
): { ok: boolean; expelled?: boolean; msg: string } {
  const ag = (state.agreements || []).find((a) => a.id === agreementId);
  if (!ag || !ag.expulsionVotes?.[targetCountryId]) {
    return { ok: false, msg: 'Aktif ihraç oylaması bulunamadı.' };
  }
  const members = getAgreementMembers(ag);
  if (!members.includes(voterId) || voterId === targetCountryId) {
    return { ok: false, msg: 'Bu oylamada oy kullanma yetkiniz yok.' };
  }
  const vote = ag.expulsionVotes[targetCountryId];
  vote.yesVotes = vote.yesVotes.filter((id) => id !== voterId);
  vote.noVotes = vote.noVotes.filter((id) => id !== voterId);
  if (supportExpel) vote.yesVotes.push(voterId);
  else vote.noVotes.push(voterId);

  const eligibleCount = members.filter((id) => id !== targetCountryId).length;
  if (vote.yesVotes.length >= vote.requiredVotes) {
    return finalizeExpulsionVote(state, ag, targetCountryId, true);
  }
  if (eligibleCount - vote.noVotes.length < vote.requiredVotes) {
    return finalizeExpulsionVote(state, ag, targetCountryId, false);
  }
  return {
    ok: true,
    expelled: false,
    msg: `Oyunuz kaydedildi (${vote.yesVotes.length}/${vote.requiredVotes} Evet, ${vote.noVotes.length} Hayır).`,
  };
}

function finalizeExpulsionVote(
  state: GameState,
  ag: TreatyAgreement,
  targetCountryId: string,
  passed: boolean
): { ok: boolean; expelled: boolean; msg: string } {
  const target = state.countries[targetCountryId];
  const tName = target?.nameTR || targetCountryId;
  if (ag.expulsionVotes) delete ag.expulsionVotes[targetCountryId];

  if (!passed) {
    return {
      ok: true,
      expelled: false,
      msg: `${tName} ihraç oylaması reddedildi; ülke "${ag.titleTR}" içinde kaldı.`,
    };
  }

  const nextMembers = getAgreementMembers(ag).filter((id) => id !== targetCountryId);
  ag.memberCountryIds = nextMembers;
  if (ag.fromCountryId === targetCountryId && nextMembers[0]) ag.fromCountryId = nextMembers[0];
  if (ag.toCountryId === targetCountryId && nextMembers[1]) ag.toCountryId = nextMembers[1];

  // Penalty with target
  if (target?.relations) {
    for (const mId of nextMembers) {
      if (target.relations[mId]) target.relations[mId].score = Math.max(-100, target.relations[mId].score - 15);
      const mc = state.countries[mId];
      if (mc?.relations?.[targetCountryId]) {
        mc.relations[targetCountryId].score = Math.max(-100, mc.relations[targetCountryId].score - 10);
      }
    }
  }
  state.news.unshift(
    makeNews(
      state,
      targetCountryId,
      'diplomacy',
      `${tName}, "${ag.titleTR}" Anlaşmasından İhraç Edildi`,
      `Üye ülkelerin çoğunluk oyuyla ${tName} birlikten çıkarıldı (Kalan üye: ${nextMembers.length}).`,
      true
    )
  );
  return {
    ok: true,
    expelled: true,
    msg: `${tName} çoğunluk oyuyla "${ag.titleTR}" anlaşmasından ihraç edildi!`,
  };
}

export function inviteCountryToAgreement(
  state: GameState,
  inviterId: string,
  agreementId: string,
  targetCountryId: string
): { ok: boolean; accepted: boolean; msg: string } {
  const ag = (state.agreements || []).find((a) => a.id === agreementId);
  const inviter = state.countries[inviterId];
  const target = state.countries[targetCountryId];
  if (!ag || !inviter || !target) return { ok: false, accepted: false, msg: 'Anlaşma veya ülke bulunamadı.' };
  const members = getAgreementMembers(ag);
  if (!members.includes(inviterId)) {
    return { ok: false, accepted: false, msg: 'Yalnızca mevcut üyeler yeni ülke davet edebilir.' };
  }
  if (members.includes(targetCountryId)) {
    return { ok: false, accepted: false, msg: `${target.nameTR} zaten bu anlaşmanın üyesi.` };
  }
  if (ag.maxMembers && members.length >= ag.maxMembers) {
    ag.maxMembers = members.length + 4;
  }
  if (members.some((mId) => target.relations?.[mId]?.atWar)) {
    return { ok: false, accepted: false, msg: `${target.nameTR} mevcut üyelerden biriyle savaş halinde olduğu için katılamaz.` };
  }

  const relToInviter = target.relations?.[inviterId]?.score ?? 0;
  const avgRel =
    members.reduce((sum, mId) => sum + (target.relations?.[mId]?.score ?? 0), 0) / Math.max(1, members.length);
  const isAllied = (target.relations?.[inviterId]?.allianceUntilDay || 0) > state.day;
  const accepts =
    targetCountryId === state.playerCountryId
      ? false
      : isAllied || relToInviter >= 10 || avgRel >= 5 || (relToInviter >= -5 && members.length >= 4);

  if (targetCountryId === state.playerCountryId) {
    if (!ag.pendingInvites) ag.pendingInvites = [];
    if (!ag.pendingInvites.some((pi) => pi.countryId === targetCountryId)) {
      ag.pendingInvites.push({ countryId: targetCountryId, invitedBy: inviterId, day: state.day });
    }
    return {
      ok: true,
      accepted: false,
      msg: `${inviter.nameTR}, sizi "${ag.titleTR}" anlaşmasına davet etti.`,
    };
  }

  if (!accepts) {
    return {
      ok: true,
      accepted: false,
      msg: `${target.nameTR}, "${ag.titleTR}" katılım teklifini reddetti (İlişki: ${Math.round(relToInviter)}).`,
    };
  }

  // Add directly even if agreement is closed (member invitation overrides openToJoin)
  members.push(targetCountryId);
  ag.memberCountryIds = members;
  if (!target.relations) target.relations = {};
  const grantAlliance =
    ag.type === 'defense_alliance' ||
    ag.type === 'military_coalition' ||
    ag.type === 'regional_confederation' ||
    ag.type === 'arms_supply_alliance';
  const expiry = Math.max(state.day + 180, ag.expiresDay);
  for (const mId of members) {
    if (mId === targetCountryId) continue;
    const mc = state.countries[mId];
    if (!mc) continue;
    if (!mc.relations) mc.relations = {};
    target.relations[mId] = {
      ...(target.relations[mId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
      score: Math.min(100, (target.relations[mId]?.score ?? 0) + (grantAlliance ? 10 : 5)),
      allianceUntilDay: grantAlliance ? Math.max(target.relations[mId]?.allianceUntilDay || 0, expiry) : (target.relations[mId]?.allianceUntilDay || 0),
    };
    mc.relations[targetCountryId] = {
      ...(mc.relations[targetCountryId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
      score: Math.min(100, (mc.relations[targetCountryId]?.score ?? 0) + (grantAlliance ? 10 : 5)),
      allianceUntilDay: grantAlliance ? Math.max(mc.relations[targetCountryId]?.allianceUntilDay || 0, expiry) : (mc.relations[targetCountryId]?.allianceUntilDay || 0),
    };
  }
  state.news.unshift(
    makeNews(
      state,
      targetCountryId,
      'diplomacy',
      `${target.nameTR} Davetle "${ag.titleTR}" Anlaşmasına Katıldı`,
      `${inviter.nameTR} tarafından davet edilen ${target.nameTR}, anlaşmanın ${members.length}. üyesi oldu.`,
      grantAlliance
    )
  );
  return {
    ok: true,
    accepted: true,
    msg: `${target.nameTR} teklifi kabul etti ve "${ag.titleTR}" anlaşmasına katıldı (${members.length} üye)!`,
  };
}


