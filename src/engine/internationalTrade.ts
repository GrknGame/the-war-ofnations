import {
  BarterAssetId,
  BlackMarketNetwork,
  Company,
  Country,
  CountryTradeProfile,
  GameState,
  MarketCommodityId,
  NewsItem,
  ScenarioId,
  SectorEmbargo,
  SettlementCurrency,
  TradeContract,
  TradeRouteState,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';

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

export const CONTRABAND_DEFS = [
  { id: 'embargoed_energy', labelTR: 'Ambargolu Petrol & Gaz', baseUsd: 135, resource: 'oil' as MarketCommodityId },
  { id: 'illegal_arms', labelTR: 'Kaçak Silah & Mühimmat', baseUsd: 340, resource: 'weapons' as MarketCommodityId },
  { id: 'rare_minerals', labelTR: 'Nadir Metaller & Altın', baseUsd: 380, resource: 'gold' as MarketCommodityId },
  { id: 'tech_components', labelTR: 'Çip & Teknoloji Parçaları', baseUsd: 360, resource: 'chips' as MarketCommodityId },
  { id: 'emergency_food', labelTR: 'İlaç & Temel Gıda', baseUsd: 68, resource: 'food' as MarketCommodityId },
  { id: 'banned_milgear', labelTR: 'Yasaklı Zırh & Mühimmat', baseUsd: 420, resource: 'weapons' as MarketCommodityId },
  { id: 'contraband_fx', labelTR: 'Kayıt Dışı Döviz & Külçe', baseUsd: 260, resource: 'silver' as MarketCommodityId },
  { id: 'forged_docs', labelTR: 'Sahte Gümrük & Kimlik Belgeleri', baseUsd: 195, resource: 'timber' as MarketCommodityId },
];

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

  if (!state.blackMarketNetworks || state.blackMarketNetworks.length === 0) {
    const seeds: Array<{ id: string; regionNameTR: string; brokerName: string; riskLevel: number; demandMult: number }> = [
      { id: 'BM_MED', regionNameTR: 'Doğu Akdeniz & Karadeniz', brokerName: 'Kaptan İskender Şebekesi', riskLevel: 34, demandMult: 1.25 },
      { id: 'BM_GULF', regionNameTR: 'Körfez & Basra', brokerName: 'Şattülarap Kargo Ağı', riskLevel: 42, demandMult: 1.38 },
      { id: 'BM_BALKAN', regionNameTR: 'Doğu Avrupa & Balkan', brokerName: 'Tuna Gölge Konsorsiyumu', riskLevel: 29, demandMult: 1.22 },
      { id: 'BM_MALACCA', regionNameTR: 'Güney Çin Denizi & Malakka', brokerName: 'Kızıl Fener Armatörleri', riskLevel: 46, demandMult: 1.44 },
      { id: 'BM_LATAM', regionNameTR: 'Latin Amerika', brokerName: 'And & Karayip Kartel Hattı', riskLevel: 51, demandMult: 1.35 },
    ];
    state.blackMarketNetworks = seeds.map((s): BlackMarketNetwork => {
      const localPrices: Record<string, number> = {};
      for (const cd of CONTRABAND_DEFS) {
        localPrices[cd.id] = Math.round(cd.baseUsd * s.demandMult);
      }
      return {
        id: s.id,
        regionNameTR: s.regionNameTR,
        brokerName: s.brokerName,
        riskLevel: s.riskLevel,
        briberyLevel: 20,
        demandMult: s.demandMult,
        isSupportedByPlayer: false,
        raidedUntilDay: 0,
        localPrices,
      };
    });
  }

  if (!state.tradeRoutes || state.tradeRoutes.length === 0) {
    state.tradeRoutes = [
      { id: 'RT_SUEZ', nameTR: 'Süveyş Kanalı & Kızıldeniz Koridoru', kind: 'sea', corridorTag: 'suez', controllerId: state.countries.EGY ? 'EGY' : state.playerCountryId, isClosed: false, piracyRisk: 18, submarineThreat: 8, costMult: 1.0, transitDays: 12, cargoCapacity: 480, escortLevel: 55, tollIncomeMonthly: 1850 },
      { id: 'RT_STRAITS', nameTR: 'Türk Boğazları & Karadeniz Hattı', kind: 'sea', corridorTag: 'turkish_straits', controllerId: state.countries.TUR ? 'TUR' : state.playerCountryId, isClosed: false, piracyRisk: 6, submarineThreat: 5, costMult: 0.92, transitDays: 6, cargoCapacity: 360, escortLevel: 72, tollIncomeMonthly: 1420 },
      { id: 'RT_GIBRALTAR', nameTR: 'Cebelitarık & Akdeniz-Atlantik', kind: 'sea', corridorTag: 'gibraltar', controllerId: state.countries.ESP ? 'ESP' : state.playerCountryId, isClosed: false, piracyRisk: 8, submarineThreat: 6, costMult: 0.96, transitDays: 9, cargoCapacity: 420, escortLevel: 68, tollIncomeMonthly: 1120 },
      { id: 'RT_MALACCA', nameTR: 'Malakka Boğazı & Hint-Pasifik', kind: 'sea', corridorTag: 'malacca', controllerId: state.countries.MYS ? 'MYS' : state.countries.IDN ? 'IDN' : state.playerCountryId, isClosed: false, piracyRisk: 24, submarineThreat: 10, costMult: 1.05, transitDays: 15, cargoCapacity: 560, escortLevel: 60, tollIncomeMonthly: 2150 },
      { id: 'RT_PANAMA', nameTR: 'Panama Kanalı Koridoru', kind: 'sea', corridorTag: 'panama', controllerId: state.countries.PAN ? 'PAN' : state.countries.USA ? 'USA' : state.playerCountryId, isClosed: false, piracyRisk: 9, submarineThreat: 4, costMult: 1.02, transitDays: 10, cargoCapacity: 440, escortLevel: 70, tollIncomeMonthly: 1680 },
      { id: 'RT_MIDDLE_RAIL', nameTR: 'Orta Koridor Demir & Karayolu', kind: 'rail', corridorTag: 'middle_corridor', controllerId: state.countries.TUR ? 'TUR' : state.playerCountryId, isClosed: false, piracyRisk: 4, submarineThreat: 0, costMult: 1.12, transitDays: 14, cargoCapacity: 240, escortLevel: 65, tollIncomeMonthly: 840 },
      { id: 'RT_NATLANTIC', nameTR: 'Kuzey Atlantik Konvoy Hattı', kind: 'sea', corridorTag: 'north_atlantic', controllerId: state.countries.USA ? 'USA' : state.playerCountryId, isClosed: false, piracyRisk: 5, submarineThreat: 14, costMult: 0.95, transitDays: 8, cargoCapacity: 510, escortLevel: 78, tollIncomeMonthly: 1350 },
      { id: 'RT_AIRCARGO', nameTR: 'Kıtalararası Hava Kargo Ağı', kind: 'air', corridorTag: 'red_sea', controllerId: state.countries.DEU ? 'DEU' : state.playerCountryId, isClosed: false, piracyRisk: 2, submarineThreat: 0, costMult: 1.48, transitDays: 2, cargoCapacity: 140, escortLevel: 85, tollIncomeMonthly: 760 },
    ];
  }

  if (!state.sectorEmbargoes) {
    state.sectorEmbargoes = [];
  }

  for (const c of Object.values(state.countries)) {
    if (!c.economy.tradeProfile) {
      c.economy.tradeProfile = getDefaultCountryTradeProfile(c);
    }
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
    country.economy.industrialChains = { steel: 25, machinery: 18, fuel: 30, chips: 10, processedFood: 40, armorHardware: 12 };
  }
  const ch = country.economy.industrialChains;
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
      res[commodity] = Math.max(0, Math.round((res[commodity] || 0) + delta));
      break;
    case 'steel':
      ch.steel = Math.max(0, Math.round(ch.steel + delta));
      break;
    case 'chips':
      ch.chips = Math.max(0, Math.round(ch.chips + delta));
      break;
    case 'gas':
      ch.fuel = Math.max(0, Math.round(ch.fuel + delta));
      break;
    case 'copper':
      res.iron = Math.max(0, Math.round((res.iron || 0) + delta * 0.8));
      break;
    case 'weapons':
      ch.armorHardware = Math.max(0, Math.round(ch.armorHardware + delta));
      break;
  }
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
    const isHoarded = tp?.hoardedCommodities.includes(def.id);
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

    if (isHoarded) mult *= 1.15;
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
      return { blocked: true, reason: 'Bankacılık & SWIFT ödeme kısıtlaması aktif (yalnızca altın/takas/karaborsa).' };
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

  if (direction === 'import') {
    const minAcceptable = Math.round(marketPrice * (0.94 - relDiscount));
    const maxSupply = Math.max(15, Math.round(getCommodityStock(target, commodity) * 0.65));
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

  const evalRes = evaluateBarterFairValue(state, actorId, targetId, offers, requests);
  if (!evalRes.accepted) {
    return { ok: false, msg: evalRes.counterSuggestionTR };
  }

  const cleanInst = Math.max(1, Math.min(24, Math.round(installments)));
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

export function toggleHoardCommodity(state: GameState, countryId: string, commodity: MarketCommodityId): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const tp = state.countries[countryId]?.economy.tradeProfile;
  if (!tp) return { ok: false, msg: 'Ülke bulunamadı.' };
  const idx = tp.hoardedCommodities.indexOf(commodity);
  if (idx >= 0) {
    tp.hoardedCommodities.splice(idx, 1);
    return { ok: true, msg: `${commodity.toUpperCase()} stokçuluk / stratejik tutma kararı kaldırıldı.` };
  }
  tp.hoardedCommodities.push(commodity);
  return { ok: true, msg: `${commodity.toUpperCase()} piyasaya arzdan çekildi (stokçuluk / yüksek iç fiyat).` };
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
  tp.rationingCommodities.push(commodity);
  return { ok: true, msg: `${commodity.toUpperCase()} için karne ile dağıtım başlatıldı (tüketim %30 azalır).` };
}

export function blackMarketAction(
  state: GameState,
  actorId: string,
  networkId: string,
  action: 'buy' | 'sell' | 'bribe' | 'support' | 'raid',
  itemId = 'embargoed_energy',
  qty = 15
): { ok: boolean; msg: string } {
  initializeInternationalTrade(state);
  const actor = state.countries[actorId];
  const net = state.blackMarketNetworks?.find((n) => n.id === networkId);
  if (!actor || !net) return { ok: false, msg: 'Karaborsa ağı bulunamadı.' };

  if (action === 'bribe') {
    if (actor.economy.secretTreasury < 1800 && actor.economy.treasury < 1800) {
      return { ok: false, msg: 'Gümrük rüşveti için 1.800 bütçe gerekiyor.' };
    }
    if (actor.economy.secretTreasury >= 1800) actor.economy.secretTreasury -= 1800;
    else actor.economy.treasury -= 1800;
    net.briberyLevel = Math.min(95, net.briberyLevel + 22);
    net.riskLevel = Math.max(8, net.riskLevel - 14);
    return { ok: true, msg: `${net.regionNameTR} sınır gümrüklerine rüşvet verildi (Yakalanma riski %${net.riskLevel}).` };
  }

  if (action === 'support') {
    if (actor.economy.secretTreasury < 2400) return { ok: false, msg: 'Ağı gizlice desteklemek için 2.400 Gizli Kasa gerekiyor.' };
    actor.economy.secretTreasury -= 2400;
    net.isSupportedByPlayer = !net.isSupportedByPlayer;
    return { ok: true, msg: net.isSupportedByPlayer ? `${net.brokerName} gizlice finanse ediliyor.` : 'Gizli destek çekildi.' };
  }

  if (action === 'raid') {
    if (actor.economy.treasury < 1500) return { ok: false, msg: 'Operasyon için 1.500 hazine gerekiyor.' };
    actor.economy.treasury -= 1500;
    net.raidedUntilDay = state.day + 120;
    net.riskLevel = Math.min(95, net.riskLevel + 25);
    const seizedCash = Math.round(2800 + net.demandMult * 1200);
    actor.economy.treasury += seizedCash;
    actor.legitimacy = Math.min(100, actor.legitimacy + 2);
    return { ok: true, msg: `${net.regionNameTR} kaçakçılık hattına baskın düzenlendi (+${seizedCash} hazine, +2 Meşruiyet).` };
  }

  if (net.raidedUntilDay > state.day) {
    return { ok: false, msg: `${net.regionNameTR} ağı operasyon altında (${net.raidedUntilDay - state.day} gün kapalı).` };
  }

  const def = CONTRABAND_DEFS.find((d) => d.id === itemId) || CONTRABAND_DEFS[0];
  const unitPrice = net.localPrices[def.id] || def.baseUsd;
  const cleanQty = Math.max(5, Math.min(150, Math.round(qty)));
  const cashTotal = Math.round(cleanQty * unitPrice * 0.35);

  if (action === 'buy') {
    const useSecret = actor.economy.secretTreasury >= cashTotal;
    if (!useSecret && actor.economy.treasury < cashTotal) {
      return { ok: false, msg: `Karaborsa alımı için ${cashTotal} bütçe gerekiyor.` };
    }
    if (useSecret) actor.economy.secretTreasury -= cashTotal;
    else actor.economy.treasury -= cashTotal;
    addCommodityStock(actor, def.resource, cleanQty);
    net.demandMult = Math.min(1.9, +(net.demandMult + 0.04).toFixed(2));
    net.localPrices[def.id] = Math.round(def.baseUsd * net.demandMult);
  } else {
    const avail = getCommodityStock(actor, def.resource);
    if (avail < cleanQty) return { ok: false, msg: `Satılacak yeterli ${def.labelTR} stoğu yok.` };
    addCommodityStock(actor, def.resource, -cleanQty);
    actor.economy.secretTreasury += cashTotal;
    net.demandMult = Math.max(1.05, +(net.demandMult - 0.03).toFixed(2));
  }

  // Catch risk check
  const effectiveRisk = Math.max(4, net.riskLevel - net.briberyLevel * 0.35);
  if (Math.random() * 100 < effectiveRisk) {
    actor.legitimacy = Math.max(10, actor.legitimacy - 3);
    state.news.unshift(
      makeNews(state, actorId, 'intrigue', `GÜMRÜK SKANDALI: ${net.regionNameTR} Kaçakçılık İzleri`, `${actor.nameTR} ile ${net.brokerName} arasındaki gizli sevkiyata yönelik sınır soruşturması açıldı.`)
    );
    return { ok: true, msg: `${def.labelTR} işlemi yapıldı ancak gümrük alarmı çaldı (-3 Meşruiyet).` };
  }

  return { ok: true, msg: `${net.regionNameTR} ağında ${cleanQty} br ${def.labelTR} ${action === 'buy' ? 'satın alındı' : 'gizli kasaya satıldı'} (${cashTotal}).` };
}

export function manageTradeRouteAction(
  state: GameState,
  actorId: string,
  routeId: string,
  action: 'buy_ship' | 'upgrade_port' | 'escort' | 'toggle_blockade'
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

  // toggle_blockade
  if (route.controllerId !== actorId && actor.powerScore < 220) {
    return { ok: false, msg: `Bu koridorun kontrolü ${state.countries[route.controllerId]?.nameTR || route.controllerId} elinde.` };
  }
  route.isClosed = !route.isClosed;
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
  if (tp.fxReservesUsd < 4000) return { ok: false, msg: 'Müdahale için en az 4.000 $ döviz rezervi gerekiyor.' };
  tp.fxReservesUsd -= 4000;
  c.usdRate = Math.max(c.baseUsdRate * 0.85, Number((c.usdRate * 0.94).toFixed(2)));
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

  // 3. Process Trade Route Tolls
  for (const rt of state.tradeRoutes || []) {
    const ctrl = state.countries[rt.controllerId];
    if (!ctrl?.economy.tradeProfile) continue;
    const toll = rt.isClosed ? 0 : Math.round(rt.tollIncomeMonthly * (ctrl.straitsTollMultiplier || 1));
    ctrl.economy.treasury += toll;
    ctrl.economy.tradeProfile.canalRevenueMonthly = toll;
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

  // 5. Country rationing & famine check + FX competitiveness
  for (const c of Object.values(state.countries)) {
    const tp = c.economy.tradeProfile;
    if (!tp) continue;
    if (tp.rationingCommodities.includes('food')) {
      c.economy.resources.food += 12;
      c.stability = Math.max(10, c.stability - 0.6);
    }
    if (c.economy.resources.food <= 5 && c.isPlayer) {
      news.push(makeNews(state, c.id, 'crisis', `KITLIK ALARMI: ${c.nameTR} Gıda Stokları Tükendi`, `Acil tahıl ithalatı veya karne rejimi uygulanmazsa halk refahı sert düşecek.`));
    }
  }

  return news;
}
