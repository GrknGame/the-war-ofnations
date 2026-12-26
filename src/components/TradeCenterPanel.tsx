import React, { useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  Ban,
  BarChart3,
  Building2,
  Coins,
  Eye,
  Lock,
  Landmark,
  Route,
  Scale,
  Search,
  ShieldAlert,
  Ship,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  BarterAssetId,
  GameState,
  MarketCommodityId,
  SectorEmbargo,
  SettlementCurrency,
} from '../types/game';
import {
  BARTER_ASSET_DEFS,
  COMMODITY_DEFS,
  ERA_TRADE_PROFILES,
  computeCountryLocalPrices,
  createAdvancedTradeContract,
  evaluateBarterFairValue,
  executeOneTimeSale,
  getCommodityStock,
  getCountryCommodityTradeCapacity,
  initializeInternationalTrade,
  manageCompanyTradeAction,
  managePaymentAndFx,
  manageSectorEmbargo,
  manageTradeRouteAction,
  negotiateTradeProposal,
  buyPersonalHoard,
  getNonCoreProvincesForRationing,
  proposeMultiBarterDeal,
  runTradeIntelligenceOp,
  sanctionContractBreach,
  sellPersonalHoard,
  setCountryTariffsAndWhitelist,
  terminateAdvancedContract,
  toggleRationing,
} from '../engine/internationalTrade';
import { getCanalAvailable, WORLD_CANALS } from '../data/worldWaterAndDams';
import { formatCurrencyAmount, formatDualCurrencyPreview } from '../engine/currency';
import {
  ensureMunicipalitiesInitialized,
  setMunicipalBudgetPct,
  transferProvinceMunicipalityBudget,
} from '../engine/municipalitiesAndAlliances';

type TradeTabId =
  | 'market'
  | 'contracts'
  | 'barter'
  | 'routes'
  | 'companies'
  | 'embargoes'
  | 'municipalities'
  | 'stats';

interface TradeCenterPanelProps {
  state: GameState;
  onClose: () => void;
  mutate: (fn: (draft: GameState) => string | void) => void;
  selectedProvinceId?: number | null;
}

const CURRENCIES: SettlementCurrency[] = ['USD', 'EUR', 'GOLD', 'LOCAL', 'CLEARING'];

export const TradeCenterPanel: React.FC<TradeCenterPanelProps> = ({
  state,
  onClose,
  mutate,
  selectedProvinceId = null,
}) => {
  const [tab, setTab] = useState<TradeTabId>('market');
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [intelReport, setIntelReport] = useState<string[]>([]);

  const playerC = state.countries[state.playerCountryId];
  const tradeCountries = useMemo(
    () =>
      Object.values(state.countries)
        .filter((c) => c.id !== state.playerCountryId && !c.isExileMode)
        .sort((a, b) => a.globalRank - b.globalRank),
    [state.countries, state.playerCountryId]
  );

  // Ensure lazy init read safely
  const safeInit = useMemo(() => {
    const cloneMarket = state.worldMarket;
    return Boolean(cloneMarket && playerC?.economy.tradeProfile);
  }, [state.worldMarket, playerC]);

  // Shared partner selector
  const [partnerId, setPartnerId] = useState<string>(() => tradeCountries[0]?.id || 'USA');
  const [spotCommodity, setSpotCommodity] = useState<MarketCommodityId>('oil');
  const [spotQty, setSpotQty] = useState<number>(25);

  // Contracts state
  const [ctDir, setCtDir] = useState<'import' | 'export'>('import');
  const [ctCommodity, setCtCommodity] = useState<MarketCommodityId>('gas');
  const [ctQty, setCtQty] = useState<number>(40);
  const [ctYears, setCtYears] = useState<1 | 3 | 5 | 10>(5);
  const [ctPricing, setCtPricing] = useState<'fixed' | 'floating'>('fixed');
  const [ctCustomPrice, setCtCustomPrice] = useState<number>(60);
  const [ctCurrency, setCtCurrency] = useState<SettlementCurrency>('USD');
  const [ctSecret, setCtSecret] = useState<boolean>(false);
  const [ctTransitId, setCtTransitId] = useState<string>('');
  const [ctMultilateral, setCtMultilateral] = useState<boolean>(false);
  const [ctExtraPartnerId, setCtExtraPartnerId] = useState<string>(() => tradeCountries[1]?.id || 'DEU');
  const [bargainMsg, setBargainMsg] = useState<string | null>(null);

  // Tariff & whitelist state
  const tp = playerC?.economy.tradeProfile;
  const [impTariff, setImpTariff] = useState<number>(tp?.importTariffPct ?? 12);
  const [expTariff, setExpTariff] = useState<number>(tp?.exportTariffPct ?? 6);
  const [whitelistOnly, setWhitelistOnly] = useState<boolean>(tp?.whitelistOnly ?? false);

  // Barter state
  const [offerItems, setOfferItems] = useState<Array<{ asset: BarterAssetId; amount: number }>>([
    { asset: 'food', amount: 100 },
  ]);
  const [requestItems, setRequestItems] = useState<Array<{ asset: BarterAssetId; amount: number }>>([
    { asset: 'oil', amount: 50 },
  ]);
  const [barterInstallments, setBarterInstallments] = useState<number>(1);
  const [barterSecret, setBarterSecret] = useState<boolean>(false);

  // Companies state
  const [branchHostId, setBranchHostId] = useState<string>(() => tradeCountries[0]?.id || 'DEU');

  // Embargo state
  const [embScope, setEmbScope] = useState<SectorEmbargo['scope']>('full');
  const [allyInviteId, setAllyInviteId] = useState<string>(() => tradeCountries[1]?.id || 'GBR');

  // Stats / Intel state
  const [intelTargetId, setIntelTargetId] = useState<string>(() => tradeCountries[0]?.id || 'RUS');

  const runAction = (fn: (draft: GameState) => string | void) => {
    mutate((d) => {
      initializeInternationalTrade(d);
      const res = fn(d);
      if (typeof res === 'string') setLocalMsg(res);
      return res;
    });
  };

  if (!playerC) return null;

  const worldPrices = state.worldMarket?.prices;
  const prevPrices = state.worldMarket?.prevPrices;
  const localPrices = computeCountryLocalPrices(state, playerC.id);
  const eraProfile = ERA_TRADE_PROFILES[state.scenarioId] || ERA_TRADE_PROFILES['2026'];

  const barterEval = evaluateBarterFairValue(state, playerC.id, partnerId, offerItems, requestItems);

  const myContracts = state.contracts.filter(
    (c) => c.fromCountryId === playerC.id || c.toCountryId === playerC.id || c.participantIds?.includes(playerC.id)
  );
  const myCompanies = (state.companies || []).filter((c) => c.countryId === playerC.id);
  const myEmbargoes = (state.sectorEmbargoes || []).filter(
    (e) => e.imposerId === playerC.id || e.targetId === playerC.id
  );

  const tabs: Array<{ id: TradeTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'market', label: 'Dünya Pazarı', icon: TrendingUp },
    { id: 'contracts', label: 'Anlaşmalar', icon: Scale },
    { id: 'barter', label: 'Takas', icon: ArrowLeftRight },
    { id: 'routes', label: 'Ticaret Yolları', icon: Route },
    { id: 'companies', label: 'Şirketler', icon: Building2 },
    { id: 'embargoes', label: 'Ambargolar', icon: Ban },
    { id: 'municipalities', label: 'Belediyeler', icon: Landmark },
    { id: 'stats', label: 'İstatistikler', icon: BarChart3 },
  ];

  const globalPriceIndexPct = useMemo(() => {
    let sumPct = 0;
    let count = 0;
    for (const def of COMMODITY_DEFS) {
      const wp = worldPrices?.[def.id] ?? def.baseUsd;
      const pp = prevPrices?.[def.id] ?? wp;
      if (pp > 0) {
        sumPct += ((wp - pp) / pp) * 100;
        count++;
      }
    }
    return count > 0 ? sumPct / count : 0;
  }, [worldPrices, prevPrices]);

  const nonCoreRationCount = getNonCoreProvincesForRationing(state, playerC.id).length;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-5">
      <div className="w-full max-w-6xl h-[89vh] cmd-drawer rounded-2xl flex flex-col overflow-hidden text-xs text-slate-200 border border-slate-700/60 shadow-2xl shadow-black/60">
        {/* Top Institutional Header */}
        <div className="relative px-5 py-3.5 bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950/40 border-b border-slate-800/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-amber-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0 shadow-inner">
              <Ship className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display font-bold text-sm sm:text-base tracking-wider text-slate-50 uppercase truncate">
                  Uluslararası Ticaret Merkezi
                </h2>
                <span className="text-[10px] font-mono-num uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                  {eraProfile.titleTR}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {eraProfile.transportNoteTR}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!safeInit && (
              <button
                type="button"
                onClick={() => runAction(() => 'Ticaret altyapısı başlatıldı.')}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold whitespace-nowrap shrink-0 transition"
              >
                Piyasayı Başlat
              </button>
            )}
            <div className="hidden md:flex items-center divide-x divide-slate-800 rounded-xl bg-slate-950/70 border border-slate-800/80 font-mono-num text-[11px]">
              <div className="py-1.5 px-3">
                <div className="text-[9px] uppercase tracking-wider text-slate-500">Hazine</div>
                <div className="text-emerald-400 font-bold tabular-nums">
                  {formatCurrencyAmount(playerC.economy.treasury, playerC, { compact: true })}
                </div>
              </div>
              <div className="py-1.5 px-3">
                <div className="text-[9px] uppercase tracking-wider text-slate-500">Döviz Rezervi</div>
                <div className="text-sky-300 font-bold tabular-nums">
                  ${(tp?.fxReservesUsd ?? 0).toLocaleString('tr-TR')}
                </div>
              </div>
              <div className="py-1.5 px-3">
                <div className="text-[9px] uppercase tracking-wider text-slate-500">Güvenilirlik</div>
                <div className="text-amber-300 font-bold tabular-nums">
                  %{tp?.tradeReliability ?? 86}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800/70 hover:bg-slate-700/90 text-slate-300 hover:text-white border border-slate-700/50 transition"
              title="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Crisp Underline Navigation Tabs */}
        <div className="px-4 bg-slate-950/70 border-b border-slate-800/90 shrink-0">
          <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              const badgeCount =
                t.id === 'contracts'
                  ? myContracts.length
                  : t.id === 'companies'
                  ? myCompanies.length
                  : t.id === 'embargoes'
                  ? myEmbargoes.length
                  : 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`relative px-3.5 py-2.5 flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition border-b-2 ${
                    active
                      ? 'border-amber-400 text-amber-300 bg-amber-500/5'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                  {badgeCount > 0 && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.2 rounded text-[9px] font-mono-num tabular-nums ${
                        active ? 'bg-amber-400/20 text-amber-200' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {localMsg && (
          <div className="px-5 py-2 bg-emerald-950/50 border-b border-emerald-500/35 text-emerald-200 text-[11px] flex items-center justify-between gap-2 shrink-0">
            <span className="font-medium">{localMsg}</span>
            <button type="button" onClick={() => setLocalMsg(null)} className="text-emerald-300/70 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-slate-950/40">
          {/* TAB 1: DÜNYA PAZARI */}
          {tab === 'market' && (
            <div className="space-y-5">
              {/* 4-Cell Macro Trade KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">Küresel Fiyat Endeksi</div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono-num tabular-nums">
                    <span className={`text-lg font-bold ${globalPriceIndexPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {globalPriceIndexPct >= 0 ? '+' : ''}
                      {globalPriceIndexPct.toFixed(2)}%
                    </span>
                    <span className="text-[10px] text-slate-500">aylık</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">Aktif Sözleşmeler</div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono-num tabular-nums">
                    <span className="text-lg font-bold text-slate-100">{myContracts.length}</span>
                    <span className="text-[10px] text-slate-500">
                      {myContracts.filter((c) => c.fromCountryId === playerC.id).length} ihr. /{' '}
                      {myContracts.filter((c) => c.toCountryId === playerC.id).length} ith.
                    </span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">Kişisel Kasa (Stokçuluk)</div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono-num tabular-nums">
                    <span className="text-lg font-bold text-amber-300">
                      {formatCurrencyAmount(playerC.economy.secretTreasury || 0, playerC, { compact: true })}
                    </span>
                    <span className="text-[10px] text-slate-500">özel hesap</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">Karne Uygulanan Bölge</div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono-num tabular-nums">
                    <span className="text-lg font-bold text-sky-300">{nonCoreRationCount}</span>
                    <span className="text-[10px] text-slate-500">
                      {tp?.rationingCommodities.length || 0} kalem aktif
                    </span>
                  </div>
                </div>
              </div>

              {state.worldMarket && state.worldMarket.activeShocks.length > 0 && (
                <div className="px-4 py-2.5 rounded-xl bg-rose-950/35 border border-rose-500/35 flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-rose-400">Aktif Piyasa Şoku</span>
                  {state.worldMarket.activeShocks.map((sh) => (
                    <div key={sh.id} className="text-rose-200 text-[11px] font-medium">
                      <span className="font-semibold text-white">{sh.title}</span>{' '}
                      <span className="font-mono-num text-rose-300">
                        ({sh.pctDelta > 0 ? `+${sh.pctDelta}%` : `${sh.pctDelta}%`} · {Math.max(0, sh.expiresDay - state.day)} gün)
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Institutional Spot Order Ticket */}
              <div className="rounded-2xl bg-slate-900/85 border border-slate-800/90 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                      Spot İşlem Masası (Tek Seferlik Alım / Satım)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    Para Birimi: <b className="text-slate-200">{tp?.preferredCurrency || 'USD'}</b>
                  </span>
                </div>

                <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">Ticaret Ortağı</label>
                    <select
                      value={partnerId}
                      onChange={(e) => setPartnerId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 focus:border-amber-500/70 rounded-lg px-2.5 py-2 text-slate-100 outline-none transition"
                    >
                      {tradeCountries.slice(0, 60).map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.globalRank} {c.nameTR}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">Emtia & Fazla Kapasite</label>
                    <select
                      value={spotCommodity}
                      onChange={(e) => setSpotCommodity(e.target.value as MarketCommodityId)}
                      className="w-full bg-slate-950 border border-slate-700/80 focus:border-amber-500/70 rounded-lg px-2.5 py-2 text-slate-100 outline-none transition"
                    >
                      {COMMODITY_DEFS.map((cd) => {
                        const pCap = getCountryCommodityTradeCapacity(state, partnerId, cd.id);
                        const myCap = getCountryCommodityTradeCapacity(state, playerC.id, cd.id);
                        return (
                          <option key={cd.id} value={cd.id}>
                            {cd.labelTR} (Satıcı: {pCap.availableSurplus} · Biz: {myCap.availableSurplus})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">Miktar</label>
                    <input
                      type="number"
                      min={5}
                      max={500}
                      value={spotQty}
                      onChange={(e) => setSpotQty(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700/80 focus:border-amber-500/70 rounded-lg px-2.5 py-2 text-slate-100 font-mono-num tabular-nums outline-none transition"
                    />
                  </div>
                  <div className="md:col-span-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runAction((d) =>
                          executeOneTimeSale(d, playerC.id, partnerId, spotCommodity, spotQty, 'import', tp?.preferredCurrency || 'USD').msg
                        )
                      }
                      className="py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap shrink-0 transition shadow-sm"
                    >
                      Spot Al
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction((d) =>
                          executeOneTimeSale(d, playerC.id, partnerId, spotCommodity, spotQty, 'export', tp?.preferredCurrency || 'USD').msg
                        )
                      }
                      className="py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold whitespace-nowrap shrink-0 transition shadow-sm"
                    >
                      Spot Sat
                    </button>
                  </div>
                </div>

                <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800/70 text-[10px] font-mono-num tabular-nums flex flex-wrap items-center justify-between gap-2">
                  <span className="text-emerald-300">
                    Tahmini İşlem Tutarı: <b className="text-amber-300">{formatDualCurrencyPreview((worldPrices?.[spotCommodity] ?? 50) * spotQty, playerC)}</b>
                  </span>
                  <span className="text-slate-400">
                    Karşı Taraf Değeri:{' '}
                    <b className="text-slate-200">
                      {state.countries[partnerId] ? formatCurrencyAmount((worldPrices?.[spotCommodity] ?? 50) * spotQty, state.countries[partnerId]) : ''}
                    </b>
                  </span>
                </div>
              </div>

              {/* World Commodity Exchange Desk */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                      Emtia Kotasyonları ({COMMODITY_DEFS.length})
                    </span>
                    <span className="text-[10px] text-slate-500">
                      · Stokçuluk işlemleri yalnızca kişisel kasanızı kullanır ({formatCurrencyAmount(playerC.economy.secretTreasury || 0, playerC)})
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Yeşil: Dünya fiyatı yükseldi · Yerel fark gümrük & arz etkisini gösterir
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {COMMODITY_DEFS.map((def) => {
                    const wp = worldPrices?.[def.id] ?? def.baseUsd;
                    const pp = prevPrices?.[def.id] ?? wp;
                    const pct = pp > 0 ? ((wp - pp) / pp) * 100 : 0;
                    const lp = localPrices[def.id];
                    const localUsd = lp?.localUsd ?? wp;
                    const spreadPct = wp > 0 ? ((localUsd - wp) / wp) * 100 : 0;
                    const stock = getCommodityStock(playerC, def.id);
                    const personalHeld = tp?.personalHoard?.[def.id] || 0;
                    const isRationed = tp?.rationingCommodities.includes(def.id);
                    const up = pct >= 0;
                    return (
                      <div
                        key={def.id}
                        className="group p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700/90 transition flex flex-col gap-3"
                      >
                        {/* Top row: name & world quote */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${up ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                              <div className="font-semibold text-[12px] text-slate-100 truncate">{def.labelTR}</div>
                            </div>
                            <div className="mt-1 text-[10px] font-mono-num tabular-nums flex items-center gap-2 text-slate-400">
                              <span>
                                Devlet <b className="text-slate-200">{stock}</b>
                              </span>
                              <span className="text-slate-700">|</span>
                              <span>
                                Kişisel <b className="text-amber-300">{personalHeld}</b> {def.unitTR}
                              </span>
                            </div>
                          </div>
                          <div className="text-right font-mono-num tabular-nums shrink-0">
                            <div className="text-[14px] font-bold text-slate-50 leading-none">${wp}</div>
                            <div
                              className={`mt-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                                up ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {up ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                              <span>
                                {up ? '+' : ''}
                                {pct.toFixed(1)}%
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Middle row: Local vs World Spread Bar */}
                        <div className="pt-2 border-t border-slate-800/70 space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono-num tabular-nums">
                            <span className="text-slate-400">
                              Yerel Fiyat: <b className="text-slate-200">${localUsd}</b>
                            </span>
                            <span className={spreadPct > 2 ? 'text-amber-300' : spreadPct < -2 ? 'text-emerald-300' : 'text-slate-400'}>
                              Fark: {spreadPct >= 0 ? '+' : ''}
                              {spreadPct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                spreadPct > 5 ? 'bg-amber-400' : spreadPct < -5 ? 'bg-emerald-400' : 'bg-sky-400'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(12, 50 + spreadPct * 1.4))}%` }}
                            />
                          </div>
                        </div>

                        {/* Bottom actions */}
                        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() => runAction((d) => buyPersonalHoard(d, playerC.id, def.id, 15).msg)}
                            className="py-1.5 px-1 rounded-lg border font-semibold whitespace-nowrap shrink-0 bg-amber-500/10 border-amber-500/35 text-amber-200 hover:bg-amber-500/20 transition"
                          >
                            Al (+15)
                          </button>
                          <button
                            type="button"
                            disabled={personalHeld <= 0}
                            onClick={() => runAction((d) => sellPersonalHoard(d, playerC.id, def.id, 15).msg)}
                            className={`py-1.5 px-1 rounded-lg border font-semibold whitespace-nowrap shrink-0 transition ${
                              personalHeld > 0
                                ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200 hover:bg-emerald-500/25'
                                : 'bg-slate-950/60 border-slate-800/70 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            Kârla Sat
                          </button>
                          <button
                            type="button"
                            title={
                              nonCoreRationCount === 0
                                ? 'Yalnızca işgal veya fethedilmiş topraklarda karne uygulanabilir'
                                : 'İşgal bölgelerinde karne'
                            }
                            onClick={() => runAction((d) => toggleRationing(d, playerC.id, def.id).msg)}
                            className={`py-1.5 px-1 rounded-lg border font-semibold whitespace-nowrap shrink-0 transition ${
                              isRationed
                                ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                                : nonCoreRationCount > 0
                                ? 'bg-slate-950/70 border-slate-700/80 text-slate-300 hover:bg-slate-800'
                                : 'bg-slate-950/60 border-slate-800/60 text-slate-500'
                            }`}
                          >
                            {isRationed ? 'Karne Aktif' : `Karne (${nonCoreRationCount})`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ANLAŞMALAR */}
          {tab === 'contracts' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 p-3.5 rounded bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-amber-300">Yeni Uluslararası Ticaret Sözleşmesi</h3>
                  <div className="flex gap-1 bg-slate-950 p-0.5 rounded border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setCtDir('import')}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 ${ctDir === 'import' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
                    >
                      İthalat Al
                    </button>
                    <button
                      type="button"
                      onClick={() => setCtDir('export')}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 ${ctDir === 'export' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}
                    >
                      İhracat Sat
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Ortak Ülke</label>
                    <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                      {tradeCountries.slice(0, 60).map((c) => (
                        <option key={c.id} value={c.id}>{c.nameTR}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Kaynak</label>
                    <select
                      value={ctCommodity}
                      onChange={(e) => {
                        const val = e.target.value as MarketCommodityId;
                        setCtCommodity(val);
                        setCtCustomPrice(worldPrices?.[val] ?? 60);
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5"
                    >
                      {COMMODITY_DEFS.map((cd) => {
                        const exporterId = ctDir === 'export' ? playerC.id : partnerId;
                        const cap = getCountryCommodityTradeCapacity(state, exporterId, cd.id);
                        return (
                          <option key={cd.id} value={cd.id} disabled={cap.availableSurplus <= 0}>
                            {cd.labelTR} {cap.availableSurplus > 0 ? `(Maks: ${cap.availableSurplus}/ay)` : '(Üretilmiyor)'}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Süre</label>
                    <select value={ctYears} onChange={(e) => setCtYears(Number(e.target.value) as 1 | 3 | 5 | 10)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-mono-num">
                      <option value={1}>1 Yıllık</option>
                      <option value={3}>3 Yıllık</option>
                      <option value={5}>5 Yıllık</option>
                      <option value={10}>10 Yıllık</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Fiyatlandırma</label>
                    <select value={ctPricing} onChange={(e) => setCtPricing(e.target.value as 'fixed' | 'floating')} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                      <option value="fixed">Sabit Fiyatlı</option>
                      <option value="floating">Dünya Piyasasına Bağlı</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Aylık Miktar</label>
                    <input type="number" min={5} max={400} value={ctQty} onChange={(e) => setCtQty(Number(e.target.value))} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-mono-num" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Birim Teklif ($)</label>
                    <input type="number" min={5} max={900} value={ctCustomPrice} onChange={(e) => setCtCustomPrice(Number(e.target.value))} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-mono-num" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Ödeme Birimi</label>
                    <select value={ctCurrency} onChange={(e) => setCtCurrency(e.target.value as SettlementCurrency)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                      {CURRENCIES.map((cur) => (
                        <option key={cur} value={cur}>{cur}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">3. Ülke Transit</label>
                    <select value={ctTransitId} onChange={(e) => setCtTransitId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                      <option value="">Doğrudan Hat</option>
                      {tradeCountries.slice(0, 35).map((c) => (
                        <option key={c.id} value={c.id}>{c.nameTR}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                  <label className="flex items-center gap-1.5 text-amber-300">
                    <input type="checkbox" checked={ctSecret} onChange={(e) => setCtSecret(e.target.checked)} />
                    <Lock className="w-3.5 h-3.5" /> Gizli Sözleşme (İstihbaratla Deşifre Riski)
                  </label>
                  <label className="flex items-center gap-1.5 text-sky-300">
                    <input type="checkbox" checked={ctMultilateral} onChange={(e) => setCtMultilateral(e.target.checked)} />
                    Çoklu Ülke Ortaklığı
                  </label>
                  {ctMultilateral && (
                    <select value={ctExtraPartnerId} onChange={(e) => setCtExtraPartnerId(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
                      {tradeCountries.filter((c) => c.id !== partnerId).slice(0, 40).map((c) => (
                        <option key={c.id} value={c.id}>3. Ortak: {c.nameTR}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono-num text-emerald-300 flex flex-wrap items-center justify-between gap-2">
                  <span>Aylık Kur Önizleme: {formatDualCurrencyPreview(ctQty * ctCustomPrice, playerC)}</span>
                  <span className="text-slate-400">
                    {state.countries[partnerId]?.nameTR}: {state.countries[partnerId] ? formatCurrencyAmount(ctQty * ctCustomPrice, state.countries[partnerId]) : ''}
                  </span>
                </div>

                {bargainMsg && (
                  <div className="p-2 rounded bg-slate-950 border border-amber-500/40 text-amber-200 text-[11px]">
                    {bargainMsg}
                  </div>
                )}

                {(() => {
                  const exporterId = ctDir === 'export' ? playerC.id : partnerId;
                  const cap = getCountryCommodityTradeCapacity(state, exporterId, ctCommodity);
                  const blocked = cap.availableSurplus <= 0 || ctQty > cap.availableSurplus;
                  return (
                    <>
                      {blocked && (
                        <div className="p-2 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px]">
                          {cap.availableSurplus <= 0
                            ? cap.reasonTR || 'Seçili ülkede bu mal için ihraç fazlası yok.'
                            : `Maksimum aylık ihraç kapasitesi ${cap.availableSurplus} br/ay.`}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const neg = negotiateTradeProposal(state, playerC.id, partnerId, ctCommodity, ctQty, ctCustomPrice, ctDir);
                            setBargainMsg(neg.reasonTR);
                            if (!neg.accepted) {
                              setCtCustomPrice(neg.counterPriceUsd);
                              setCtQty(neg.counterAmount);
                            }
                          }}
                          className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold whitespace-nowrap shrink-0"
                        >
                          Fiyat & Miktar Pazarlığı Yap
                        </button>
                        <button
                          type="button"
                          disabled={blocked}
                          onClick={() =>
                            runAction((d) => {
                              const res = createAdvancedTradeContract(d, {
                                actorId: playerC.id,
                                targetId: partnerId,
                                direction: ctDir,
                                commodity: ctCommodity,
                                amountPerMonth: ctQty,
                                durationYears: ctYears,
                                pricingMode: ctPricing,
                                customPriceUsd: ctCustomPrice,
                                currency: ctCurrency,
                                isSecret: ctSecret,
                                transitCountryId: ctTransitId || null,
                                participantIds: ctMultilateral ? [playerC.id, partnerId, ctExtraPartnerId] : undefined,
                              });
                              return res.msg;
                            })
                          }
                          className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-semibold whitespace-nowrap shrink-0"
                        >
                          Sözleşmeyi İmzala
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Tariff & Whitelist Policy */}
              <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-3">
                <h3 className="font-semibold text-sky-300">Gümrük Vergileri & Ticaret İzni</h3>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span>İthalat Gümrük Vergisi</span>
                    <span className="font-mono-num text-amber-300">%{impTariff}</span>
                  </div>
                  <input type="range" min={0} max={75} value={impTariff} onChange={(e) => setImpTariff(Number(e.target.value))} className="w-full accent-amber-500" />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span>İhracat Vergisi</span>
                    <span className="font-mono-num text-amber-300">%{expTariff}</span>
                  </div>
                  <input type="range" min={0} max={60} value={expTariff} onChange={(e) => setExpTariff(Number(e.target.value))} className="w-full accent-amber-500" />
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-300">
                  <input type="checkbox" checked={whitelistOnly} onChange={(e) => setWhitelistOnly(e.target.checked)} />
                  Yalnızca Seçili İzinli Ülkelerle Ticaret
                </label>
                <button
                  type="button"
                  onClick={() =>
                    runAction((d) =>
                      setCountryTariffsAndWhitelist(d, playerC.id, impTariff, expTariff, whitelistOnly, [partnerId, ctExtraPartnerId]).msg
                    )
                  }
                  className="w-full py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Tarife & İzin Politikasını Kaydet
                </button>
              </div>

              {/* Active Contracts List */}
              <div className="lg:col-span-3 p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                <div className="font-semibold text-slate-200">Aktif Anlaşmalar & Sözleşmeler ({myContracts.length})</div>
                {myContracts.length === 0 ? (
                  <div className="text-slate-500 text-[11px]">Henüz imzalanmış uluslararası ticaret sözleşmesi yok.</div>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {myContracts.map((ct) => {
                      const otherId = ct.fromCountryId === playerC.id ? ct.toCountryId : ct.fromCountryId;
                      const otherName = state.countries[otherId]?.nameTR || otherId;
                      return (
                        <div key={ct.id} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-100">
                              {ct.fromCountryId === playerC.id ? 'İhracat' : 'İthalat'} · {otherName}
                              {ct.isSecret ? ' · [GİZLİ]' : ''}
                              {ct.contractKind === 'multilateral' ? ` · Çoklu (${ct.participantIds?.length})` : ''}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono-num">
                              {(ct.commodity || ct.resource).toUpperCase()} · {ct.amountPerMonth}/ay · ${ct.pricePerUnitUsd} ({ct.pricingMode === 'floating' ? 'Değişken' : 'Sabit'}) · {ct.currency || 'USD'} · Kalan {Math.max(0, ct.expiresDay - state.day)} gün
                              {ct.transitCountryId ? ` · Transit: ${state.countries[ct.transitCountryId]?.nameTR}` : ''}
                              {(ct.missedDeliveries || 0) > 0 ? ` · İhlal: ${ct.missedDeliveries}` : ''}
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => runAction((d) => sanctionContractBreach(d, playerC.id, ct.id).msg)}
                              className="px-2.5 py-1 rounded bg-amber-900/60 hover:bg-amber-800 text-amber-200 font-semibold whitespace-nowrap shrink-0"
                            >
                              İhlal Yaptırımı
                            </button>
                            <button
                              type="button"
                              onClick={() => runAction((d) => terminateAdvancedContract(d, playerC.id, ct.id).msg)}
                              className="px-2.5 py-1 rounded bg-rose-900/60 hover:bg-rose-800 text-rose-200 font-semibold whitespace-nowrap shrink-0"
                            >
                              Feshet
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: TAKAS */}
          {tab === 'barter' && (
            <div className="space-y-4">
              {/* Quick Preset Examples */}
              <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold text-amber-300">Hazır Stratejik Takas Şablonları</div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Buğday ↔ Petrol', off: [{ asset: 'food' as BarterAssetId, amount: 100 }], req: [{ asset: 'oil' as BarterAssetId, amount: 50 }] },
                    { label: 'Tank ↔ Çelik', off: [{ asset: 'tanks' as BarterAssetId, amount: 12 }], req: [{ asset: 'steel' as BarterAssetId, amount: 60 }] },
                    { label: 'Doğal Gaz ↔ Askeri Tek.', off: [{ asset: 'gas' as BarterAssetId, amount: 45 }], req: [{ asset: 'military_tech' as BarterAssetId, amount: 3 }] },
                    { label: 'Elektrik ↔ Gıda', off: [{ asset: 'electricity' as BarterAssetId, amount: 60 }], req: [{ asset: 'food' as BarterAssetId, amount: 100 }] },
                    { label: 'Liman Hakkı ↔ Ticari Ayrıcalık', off: [{ asset: 'port_rights' as BarterAssetId, amount: 2 }], req: [{ asset: 'trade_privilege' as BarterAssetId, amount: 2 }] },
                    { label: 'Askeri Üs ↔ Ekonomik Destek', off: [{ asset: 'base_rights' as BarterAssetId, amount: 2 }], req: [{ asset: 'economic_aid' as BarterAssetId, amount: 4 }] },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setOfferItems(p.off);
                        setRequestItems(p.req);
                      }}
                      className="px-2.5 py-1 rounded bg-slate-950 border border-slate-700 hover:border-amber-400 text-slate-200 text-[11px] whitespace-nowrap shrink-0"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* What We Offer */}
                <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-300">Teklifimiz (Verilen Varlıklar)</span>
                    <button
                      type="button"
                      onClick={() => setOfferItems((prev) => [...prev, { asset: 'steel', amount: 20 }])}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] whitespace-nowrap shrink-0"
                    >
                      + Kalem Ekle
                    </button>
                  </div>
                  {offerItems.map((it, idx) => (
                    <div key={idx} className="flex gap-2">
                      <select
                        value={it.asset}
                        onChange={(e) =>
                          setOfferItems((prev) => prev.map((x, i) => (i === idx ? { ...x, asset: e.target.value as BarterAssetId } : x)))
                        }
                        className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                      >
                        {BARTER_ASSET_DEFS.map((d) => (
                          <option key={d.id} value={d.id}>{d.labelTR} (${d.baseUsd})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={it.amount}
                        onChange={(e) =>
                          setOfferItems((prev) => prev.map((x, i) => (i === idx ? { ...x, amount: Number(e.target.value) } : x)))
                        }
                        className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono-num"
                      />
                      {offerItems.length > 1 && (
                        <button type="button" onClick={() => setOfferItems((prev) => prev.filter((_, i) => i !== idx))} className="px-2 text-rose-400">
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* What We Request */}
                <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-300">Taleplerimiz (Alınan Varlıklar)</span>
                    <button
                      type="button"
                      onClick={() => setRequestItems((prev) => [...prev, { asset: 'gas', amount: 20 }])}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] whitespace-nowrap shrink-0"
                    >
                      + Kalem Ekle
                    </button>
                  </div>
                  {requestItems.map((it, idx) => (
                    <div key={idx} className="flex gap-2">
                      <select
                        value={it.asset}
                        onChange={(e) =>
                          setRequestItems((prev) => prev.map((x, i) => (i === idx ? { ...x, asset: e.target.value as BarterAssetId } : x)))
                        }
                        className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                      >
                        {BARTER_ASSET_DEFS.map((d) => (
                          <option key={d.id} value={d.id}>{d.labelTR} (${d.baseUsd})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={it.amount}
                        onChange={(e) =>
                          setRequestItems((prev) => prev.map((x, i) => (i === idx ? { ...x, amount: Number(e.target.value) } : x)))
                        }
                        className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono-num"
                      />
                      {requestItems.length > 1 && (
                        <button type="button" onClick={() => setRequestItems((prev) => prev.filter((_, i) => i !== idx))} className="px-2 text-rose-400">
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Barter Evaluation & Propose */}
              <div className="p-3.5 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-mono-num text-xs">
                    Teklifimiz: <b className="text-amber-300">${barterEval.offerValueUsd.toLocaleString('tr-TR')}</b> · Talep:{' '}
                    <b className="text-emerald-300">${barterEval.requestValueUsd.toLocaleString('tr-TR')}</b> · Denge:{' '}
                    <b className={barterEval.accepted ? 'text-emerald-400' : 'text-rose-400'}>%{barterEval.ratioPct}</b>
                  </div>
                  <div className="text-[11px] text-slate-300">{barterEval.counterSuggestionTR}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                    {tradeCountries.slice(0, 60).map((c) => (
                      <option key={c.id} value={c.id}>{c.nameTR}</option>
                    ))}
                  </select>
                  <select value={barterInstallments} onChange={(e) => setBarterInstallments(Number(e.target.value))} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-mono-num">
                    <option value={1}>Tek Sefer Teslim</option>
                    <option value={3}>3 Taksit (3 Ay)</option>
                    <option value={6}>6 Taksit (6 Ay)</option>
                    <option value={12}>12 Taksit (1 Yıl)</option>
                  </select>
                  <label className="flex items-center gap-1 text-[11px] text-slate-300">
                    <input type="checkbox" checked={barterSecret} onChange={(e) => setBarterSecret(e.target.checked)} />
                    Gizli
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      runAction((d) =>
                        proposeMultiBarterDeal(d, playerC.id, partnerId, offerItems, requestItems, barterInstallments, barterSecret).msg
                      )
                    }
                    className="px-4 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                  >
                    Takas Anlaşması Sun
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: TİCARET YOLLARI */}
          {tab === 'routes' && (
            <div className="space-y-4">
              <div className="p-3 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono-num flex gap-4">
                  <span>Kargo Gemisi Filosu: <b className="text-sky-300">{tp?.cargoShips ?? 0}</b></span>
                  <span>Liman Kapasitesi: <b className="text-emerald-300">{tp?.portCapacity ?? 0}</b></span>
                  <span>Kanal/Boğaz Geliri: <b className="text-amber-300">+{tp?.canalRevenueMonthly ?? 0}/ay</b></span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => runAction((d) => manageTradeRouteAction(d, playerC.id, 'RT_SUEZ', 'buy_ship').msg)} className="px-3 py-1.5 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold whitespace-nowrap shrink-0">
                    +4 Kargo Gemisi (3.200)
                  </button>
                  <button type="button" onClick={() => runAction((d) => manageTradeRouteAction(d, playerC.id, 'RT_SUEZ', 'upgrade_port').msg)} className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold whitespace-nowrap shrink-0">
                    Liman Kapasitesi +80 (4.200)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(state.tradeRoutes || [])
                  .filter((rt) => {
                    const canalDef = WORLD_CANALS.find((cn) => cn.id === rt.corridorTag);
                    return canalDef ? getCanalAvailable(canalDef, state.scenarioId, state.day) : true;
                  })
                  .map((rt) => {
                    const canalDef = WORLD_CANALS.find((cn) => cn.id === rt.corridorTag);
                    const canalSt = canalDef ? state.canalStates?.[canalDef.id] : undefined;
                    return (
                      <div key={rt.id} className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                              <Anchor className="w-3.5 h-3.5 text-sky-400" />
                              <span>{rt.nameTR}</span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Kontrol: <b>{state.countries[rt.controllerId]?.nameTR || rt.controllerId}</b> · Tür: {rt.kind.toUpperCase()}
                              {canalSt ? ` · Kanal Sv.${canalSt.level}/3` : ''}
                            </div>
                          </div>
                          <span className={`font-semibold text-[11px] ${rt.isClosed ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {rt.isClosed ? 'KAPALI / ABLUKA' : 'AÇIK'}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-[10px] font-mono-num bg-slate-950 p-2 rounded border border-slate-800">
                          <div>Navlun: <b>x{rt.costMult}</b></div>
                          <div>Kapasite: <b>{rt.cargoCapacity}</b></div>
                          <div>Korsan: <b className="text-amber-300">%{rt.piracyRisk}</b></div>
                          <div>Gelir: <b className="text-emerald-300">+{rt.tollIncomeMonthly}</b></div>
                        </div>
                        <div className="flex gap-1.5 text-[10px]">
                          <button type="button" onClick={() => runAction((d) => manageTradeRouteAction(d, playerC.id, rt.id, 'escort').msg)} className="flex-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-200 font-semibold whitespace-nowrap shrink-0">
                            Eskort (2.200)
                          </button>
                          {canalSt && (
                            <button
                              type="button"
                              disabled={canalSt.level >= 3}
                              onClick={() => runAction((d) => manageTradeRouteAction(d, playerC.id, rt.id, 'expand_canal').msg)}
                              className={`flex-1 py-1.5 rounded font-semibold whitespace-nowrap shrink-0 ${
                                canalSt.level >= 3
                                  ? 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                                  : 'bg-amber-950/70 hover:bg-amber-900 border border-amber-500/40 text-amber-200'
                              }`}
                            >
                              {canalSt.level >= 3 ? 'Kanal Azami' : `Genişlet (${(6500 * canalSt.level).toLocaleString('tr-TR')})`}
                            </button>
                          )}
                          <button type="button" onClick={() => runAction((d) => manageTradeRouteAction(d, playerC.id, rt.id, 'toggle_blockade').msg)} className="flex-1 py-1.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 font-semibold whitespace-nowrap shrink-0">
                            {rt.isClosed ? 'Koridoru Aç' : 'Abluka / Kapat'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 6: ŞİRKETLER */}
          {tab === 'companies' && (
            <div className="space-y-3">
              <div className="p-3 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-300">
                  Yurt dışı şubeler istikrarlı ülkelerde yüksek kâr getirir; savaş veya siyasi krizde zarar yazar.
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-400">Şube Hedef Ülkesi:</label>
                  <select value={branchHostId} onChange={(e) => setBranchHostId(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
                    {tradeCountries.slice(0, 50).map((c) => (
                      <option key={c.id} value={c.id}>{c.nameTR}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {myCompanies.map((cmp) => (
                  <div key={cmp.id} className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-100">{cmp.name}</div>
                        <div className="text-[11px] text-slate-400">
                          Sektör: {cmp.sector.toUpperCase()} · Odak: {cmp.tradeFocus || 'trade_house'} · Vergi %{cmp.taxRatePct ?? 18}
                        </div>
                      </div>
                      <div className="text-right font-mono-num">
                        <div className="text-amber-300 font-bold">Hisse {cmp.sharePrice}</div>
                        <div className="text-[11px] text-emerald-400">+{cmp.profitMonthly}/ay</div>
                      </div>
                    </div>

                    {cmp.foreignBranches && cmp.foreignBranches.length > 0 && (
                      <div className="text-[10px] text-sky-300 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                        Dış Şubeler: {cmp.foreignBranches.map((b) => `${state.countries[b.hostCountryId]?.nameTR} (+${b.monthlyIncome})`).join(', ')}
                      </div>
                    )}

                    <div className="grid grid-cols-4 gap-1 text-[10px]">
                      <button type="button" onClick={() => runAction((d) => manageCompanyTradeAction(d, playerC.id, cmp.id, 'toggle_license').msg)} className={`py-1 rounded font-semibold whitespace-nowrap shrink-0 ${cmp.permitted === false ? 'bg-rose-800 text-white' : 'bg-emerald-900/60 text-emerald-200'}`}>
                        {cmp.permitted === false ? 'İzin Askıda' : 'İzinli'}
                      </button>
                      <button type="button" onClick={() => runAction((d) => manageCompanyTradeAction(d, playerC.id, cmp.id, 'set_tax', { taxRatePct: (cmp.taxRatePct ?? 18) >= 28 ? 10 : (cmp.taxRatePct ?? 18) + 8 }).msg)} className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0">
                        Vergi Değiştir
                      </button>
                      <button type="button" onClick={() => runAction((d) => manageCompanyTradeAction(d, playerC.id, cmp.id, 'open_branch', { hostCountryId: branchHostId }).msg)} className="col-span-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold whitespace-nowrap shrink-0">
                        {state.countries[branchHostId]?.nameTR} Şubesi Aç (3.600)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: AMBARGOLAR */}
          {tab === 'embargoes' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Hedef Ülke</label>
                  <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                    {tradeCountries.slice(0, 60).map((c) => (
                      <option key={c.id} value={c.id}>{c.nameTR}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Yaptırım Kapsamı</label>
                  <select value={embScope} onChange={(e) => setEmbScope(e.target.value as SectorEmbargo['scope'])} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                    <option value="full">Tam Ticaret Ambargosu</option>
                    <option value="oil_gas">Petrol & Doğal Gaz</option>
                    <option value="weapons">Silah & Mühimmat</option>
                    <option value="tech_chips">Çip & Yüksek Teknoloji</option>
                    <option value="banking">Bankacılık & Ödeme Sistemi</option>
                  </select>
                </div>
                <button type="button" onClick={() => runAction((d) => manageSectorEmbargo(d, playerC.id, partnerId, 'impose', embScope).msg)} className="py-1.5 px-3 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold whitespace-nowrap shrink-0">
                  Ambargo Uygula
                </button>
                <button type="button" onClick={() => runAction((d) => manageSectorEmbargo(d, playerC.id, partnerId, 'lift').msg)} className="py-1.5 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold whitespace-nowrap shrink-0">
                  Ambargoyu Kaldır
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">Yürürlükteki Sektör Ambargoları ({myEmbargoes.length})</span>
                  <select value={allyInviteId} onChange={(e) => setAllyInviteId(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]">
                    {tradeCountries.filter((c) => c.id !== partnerId).slice(0, 40).map((c) => (
                      <option key={c.id} value={c.id}>Müttefik: {c.nameTR}</option>
                    ))}
                  </select>
                </div>

                {myEmbargoes.length === 0 ? (
                  <div className="p-3 rounded bg-slate-900 border border-slate-800 text-slate-400">Aktif sektörel ambargo bulunmuyor.</div>
                ) : (
                  myEmbargoes.map((emb) => (
                    <div key={emb.id} className="p-3 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-rose-300">
                          {state.countries[emb.imposerId]?.nameTR} → {state.countries[emb.targetId]?.nameTR} ({emb.scope.toUpperCase()})
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Destekleyenler: {emb.allySupporters.map((id) => state.countries[id]?.nameTR).join(', ') || 'Yok'}
                        </div>
                        {emb.detectedBypassVia.length > 0 && (
                          <div className="text-[11px] text-amber-300 flex items-center gap-1 mt-1">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>3. Ülke Delme Tespiti: {emb.detectedBypassVia.map((id) => state.countries[id]?.nameTR).join(', ')}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        {emb.imposerId === playerC.id && (
                          <button type="button" onClick={() => runAction((d) => manageSectorEmbargo(d, playerC.id, emb.targetId, 'invite_ally', emb.scope, allyInviteId).msg)} className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold whitespace-nowrap shrink-0">
                            Müttefik Davet Et
                          </button>
                        )}
                        {emb.detectedBypassVia.map((bId) => (
                          <button key={bId} type="button" onClick={() => runAction((d) => manageSectorEmbargo(d, playerC.id, emb.targetId, 'sanction_bypass', 'banking', bId).msg)} className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold whitespace-nowrap shrink-0">
                            {state.countries[bId]?.nameTR} İkincil Yaptırım
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 8: İSTATİSTİKLER, ÖDEME & TİCARET İSTİHBARATI */}
          {tab === 'stats' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-3">
                <h3 className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Coins className="w-4 h-4" /> Dış Ticaret Dengesi & Ödeme Rejimi
                </h3>
                <div className="grid grid-cols-2 gap-2 font-mono-num text-[11px]">
                  <div className="p-2 rounded bg-slate-950 border border-slate-800">Toplam İhracat: <b className="text-emerald-400">${(tp?.totalExportsUsd ?? 0).toLocaleString('tr-TR')}</b></div>
                  <div className="p-2 rounded bg-slate-950 border border-slate-800">Toplam İthalat: <b className="text-rose-400">${(tp?.totalImportsUsd ?? 0).toLocaleString('tr-TR')}</b></div>
                  <div className="p-2 rounded bg-slate-950 border border-slate-800">Gümrük Vergisi Geliri: <b className="text-amber-300">+{(tp?.tariffRevenueMonthly ?? 0).toLocaleString('tr-TR')}</b></div>
                  <div className="p-2 rounded bg-slate-950 border border-slate-800">Ödenmemiş Ticari Borç: <b className="text-rose-300">${(tp?.unpaidDebtUsd ?? 0).toLocaleString('tr-TR')}</b></div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] text-slate-400">
                    Kur Etkisi: 1 USD = <b className="text-slate-100 font-mono-num">{playerC.usdRate} {playerC.currencyCode}</b> (Yüksek kur ihracatı ucuzlatır, ithalatı pahalandırır)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CURRENCIES.map((cur) => (
                      <button
                        key={cur}
                        type="button"
                        onClick={() => runAction((d) => managePaymentAndFx(d, playerC.id, 'set_currency', cur).msg)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          tp?.preferredCurrency === cur ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-700 text-slate-300'
                        }`}
                      >
                        {cur}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <button type="button" onClick={() => runAction((d) => managePaymentAndFx(d, playerC.id, 'toggle_transfer').msg)} className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0">
                      {tp?.transferRestricted ? 'Transfer Kısıtlı' : 'Transfer Serbest'}
                    </button>
                    <button type="button" onClick={() => runAction((d) => managePaymentAndFx(d, playerC.id, 'fx_intervention').msg)} className="py-1.5 rounded bg-sky-700 hover:bg-sky-600 text-white whitespace-nowrap shrink-0">
                      Döviz Müdahalesi
                    </button>
                    <button type="button" onClick={() => runAction((d) => managePaymentAndFx(d, playerC.id, 'pay_debt').msg)} className="py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white whitespace-nowrap shrink-0">
                      Borç Kapat
                    </button>
                  </div>
                </div>

                <div className="p-2.5 rounded bg-slate-950 border border-slate-800 text-[11px] space-y-1">
                  <div className="font-semibold text-sky-300">Dönem Ticaret Rejimi ({state.scenarioId})</div>
                  <div className="text-slate-300">{eraProfile.currencyNoteTR}</div>
                  <div className="text-slate-400">{eraProfile.riskNoteTR}</div>
                </div>
              </div>

              {/* Ticaret İstihbaratı */}
              <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-3">
                <h3 className="font-semibold text-sky-300 flex items-center gap-1.5">
                  <Eye className="w-4 h-4" /> Ticaret İstihbaratı & Ekonomi Casusluğu
                </h3>
                <select value={intelTargetId} onChange={(e) => setIntelTargetId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                  {tradeCountries.slice(0, 60).map((c) => (
                    <option key={c.id} value={c.id}>{c.nameTR}</option>
                  ))}
                </select>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {[
                    { id: 'reveal_secrets' as const, label: 'Gizli Anlaşmaları Deşifre Et' },
                    { id: 'deficit_scan' as const, label: 'Kaynak Açıklarını Tespit Et' },
                    { id: 'smuggling_trace' as const, label: 'Kaçakçılık & Hat Takibi' },
                    { id: 'steal_tech' as const, label: 'Ticari / Sanayi Sırrı Çal' },
                    { id: 'vuln_report' as const, label: 'Ekonomik Kırılganlık Analizi' },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() =>
                        runAction((d) => {
                          const res = runTradeIntelligenceOp(d, playerC.id, intelTargetId, op.id);
                          if (res.reportLines) setIntelReport((prev) => [...res.reportLines!, ...prev].slice(0, 6));
                          return res.msg;
                        })
                      }
                      className="p-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-left flex items-center gap-1.5 text-slate-200"
                    >
                      <Search className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>{op.label} (1.800)</span>
                    </button>
                  ))}
                </div>
                {intelReport.length > 0 && (
                  <div className="p-2.5 rounded bg-slate-950 border border-sky-500/30 space-y-1 text-[11px] text-sky-200 max-h-40 overflow-y-auto">
                    {intelReport.map((line, i) => (
                      <div key={i}>• {line}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: BELEDİYELER (Moved from Construction Panel) */}
          {tab === 'municipalities' && (() => {
            const ownProvs = Object.values(state.provinces)
              .filter((p) => p.owner === playerC.id)
              .sort((a, b) => (b.isCapital ? 1 : 0) - (a.isCapital ? 1 : 0) || (b.population || 0) - (a.population || 0));
            const rulingParty = playerC.parties?.find((p) => p.isRuling);
            const myMayorCities = ownProvs.filter((p) =>
              playerC.isOppositionMode
                ? p.mayorPartyName === (playerC.economy.oppositionCampaign?.partyName || playerC.partyName)
                : p.mayorPartyId === rulingParty?.id || p.mayorPartyName === playerC.partyName
            );
            const muniBudgetPct = playerC.economy.municipalBudgetPct ?? 10;
            const totalCityFunds = ownProvs.reduce((s, p) => s + (p.municipalBudget || 0), 0);
            const totalAutoBuilt = ownProvs.reduce((s, p) => s + (p.municipalBuiltCount || 0), 0);
            const focusedProv = selectedProvinceId !== null ? state.provinces[selectedProvinceId] : null;

            return (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/40 border border-sky-500/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-amber-300 text-sm flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 text-sky-400" />
                        Belediye Yönetimi & Yerel Bütçe Transferi
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        İller yerel belediyeler tarafından yönetilir; bütçe payı arttıkça şehirler kendi altyapı yatırımlarını otomatik gerçekleştirir.
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 font-mono-num text-sky-300 font-semibold text-[11px]">
                      {myMayorCities.length} / {ownProvs.length} Belediye Bizde
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-num text-[11px]">
                    <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                      <div className="text-slate-400 text-[10px]">Merkezi Bütçe Payı</div>
                      <div className="text-sky-300 font-bold text-sm mt-0.5">%{muniBudgetPct}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                      <div className="text-slate-400 text-[10px]">Toplam Belediye Kasası</div>
                      <div className="text-emerald-400 font-bold text-sm mt-0.5">
                        {formatCurrencyAmount(totalCityFunds, playerC, { compact: true })}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                      <div className="text-slate-400 text-[10px]">Otomatik Tamamlanan Proje</div>
                      <div className="text-amber-300 font-bold text-sm mt-0.5">{totalAutoBuilt}</div>
                    </div>
                  </div>

                  {!playerC.isOppositionMode && (
                    <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 font-medium">Aylık Belediye Bütçe Payı (%)</span>
                        <span className="font-mono-num font-bold text-amber-300">%{muniBudgetPct}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={muniBudgetPct}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          runAction((d) => {
                            ensureMunicipalitiesInitialized(d, d.countries[playerC.id]);
                            return setMunicipalBudgetPct(d, playerC.id, val).msg;
                          });
                        }}
                        className="w-full accent-sky-400"
                      />
                    </div>
                  )}

                  {focusedProv && focusedProv.owner === playerC.id && (
                    <div className="p-3 rounded-lg bg-sky-950/35 border border-sky-500/35 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-100">
                          Seçili İl: {focusedProv.name} ·{' '}
                          <span className="text-sky-300">{focusedProv.mayorPartyName || 'Yerel Meclis'}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          Kasa: {formatCurrencyAmount(focusedProv.municipalBudget || 0, playerC, { compact: true })} ·{' '}
                          {focusedProv.municipalBuiltCount || 0} oto yatırım
                        </div>
                      </div>
                      {!playerC.isOppositionMode && (
                        <button
                          type="button"
                          onClick={() => runAction((d) => transferProvinceMunicipalityBudget(d, playerC.id, focusedProv.id, 500).msg)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600/35 hover:bg-emerald-600/55 border border-emerald-400/40 text-emerald-100 font-semibold text-[11px]"
                        >
                          +{formatCurrencyAmount(500, playerC, { compact: true })} Ödenek Gönder
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                  <div className="font-semibold text-slate-200 text-xs">
                    Şehir & Belediye Listesi ({ownProvs.length})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1">
                    {ownProvs.slice(0, 60).map((p) => (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">
                            {p.isCapital ? '★ ' : ''}
                            {p.name}
                          </div>
                          <div className="text-[10px] text-sky-300 truncate">
                            {p.mayorPartyName || 'Yerel Yönetim'}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            Kasa: {formatCurrencyAmount(p.municipalBudget || 0, playerC, { compact: true })} · Oto: {p.municipalBuiltCount || 0}
                          </div>
                        </div>
                        {!playerC.isOppositionMode && (
                          <button
                            type="button"
                            onClick={() => runAction((d) => transferProvinceMunicipalityBudget(d, playerC.id, p.id, 500).msg)}
                            className="px-2 py-1 rounded bg-emerald-700/40 hover:bg-emerald-600/60 border border-emerald-500/35 text-emerald-100 font-semibold text-[10px] whitespace-nowrap shrink-0"
                          >
                            +{formatCurrencyAmount(500, playerC, { compact: true })}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
