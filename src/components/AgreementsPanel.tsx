import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  FileSignature,
  History,
  Inbox,
  MapPin,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  AgreementType,
  GameState,
  MarketCommodityId,
  ResourceType,
  RiverBasinId,
  StrategicStraitId,
} from '../types/game';
import {
  AGREEMENT_TYPE_LABELS,
  counterAgreementProposal,
  getCountryCommodityTradeCapacity,
  proposeNewAgreement,
  respondAgreementProposal,
  terminateAgreement,
} from '../engine/internationalTrade';
import { cancelTradeContract } from '../engine/economy';
import { STRATEGIC_STRAITS } from '../engine/waterControl';
import { formatCurrencyAmount, formatDualCurrencyPreview } from '../engine/currency';
import { getCountryNameIntl } from '../i18n/translations';

type SubTabId = 'new' | 'active' | 'proposals' | 'history';

interface AgreementsPanelProps {
  state: GameState;
  lang?: 'tr' | 'en' | 'fr' | 'ja';
  showAgreementsOnMap?: boolean;
  onToggleShowOnMap?: () => void;
  onClose: () => void;
  mutate: (fn: (draft: GameState) => string | void) => void;
}

const RESOURCES: Array<{ id: Exclude<ResourceType, 'industry'>; labelTR: string }> = [
  { id: 'oil', labelTR: 'Petrol' },
  { id: 'food', labelTR: 'Buğday & Gıda' },
  { id: 'iron', labelTR: 'Demir' },
  { id: 'coal', labelTR: 'Kömür' },
  { id: 'gold', labelTR: 'Altın' },
  { id: 'silver', labelTR: 'Gümüş' },
  { id: 'timber', labelTR: 'Kereste' },
  { id: 'uranium', labelTR: 'Uranyum' },
  { id: 'lithium', labelTR: 'Lityum' },
];

const BASINS: Array<{ id: RiverBasinId; labelTR: string }> = [
  { id: 'firat', labelTR: 'Fırat Havzası (Türkiye - Suriye - Irak)' },
  { id: 'dicle', labelTR: 'Dicle Havzası (Türkiye - Irak)' },
  { id: 'nil', labelTR: 'Nil Havzası (Etiyopya - Sudan - Mısır)' },
  { id: 'indus', labelTR: 'İndus Havzası (Hindistan - Pakistan)' },
  { id: 'tuna', labelTR: 'Tuna Havzası (Avrupa)' },
  { id: 'parana', labelTR: 'Parana Havzası (Brezilya - Arjantin)' },
  { id: 'colorado', labelTR: 'Colorado Havzası (ABD - Meksika)' },
  { id: 'yangtze', labelTR: 'Yangtze Havzası (Çin)' },
];

export const AgreementsPanel: React.FC<AgreementsPanelProps> = ({
  state,
  lang = 'tr',
  showAgreementsOnMap = false,
  onToggleShowOnMap,
  onClose,
  mutate,
}) => {
  const [subTab, setSubTab] = useState<SubTabId>('new');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const playerC = state.countries[state.playerCountryId];

  const partners = useMemo(
    () =>
      Object.values(state.countries)
        .filter((c) => c.id !== state.playerCountryId && !c.isExileMode)
        .sort((a, b) => a.globalRank - b.globalRank),
    [state.countries, state.playerCountryId]
  );

  // New Agreement Form
  const [partnerId, setPartnerId] = useState<string>(() => partners[0]?.id || 'USA');
  const [agType, setAgType] = useState<AgreementType>('trade_import');
  const [resource, setResource] = useState<Exclude<ResourceType, 'industry'>>('oil');
  const [amountPerMonth, setAmountPerMonth] = useState<number>(20);
  const [durationYears, setDurationYears] = useState<number>(3);
  const [pricingMode, setPricingMode] = useState<'fixed' | 'floating'>('fixed');
  const [barterGiveRes, setBarterGiveRes] = useState<Exclude<ResourceType, 'industry'>>('food');
  const [barterGiveAmt, setBarterGiveAmt] = useState<number>(25);
  const [barterTakeRes, setBarterTakeRes] = useState<Exclude<ResourceType, 'industry'>>('oil');
  const [barterTakeAmt, setBarterTakeAmt] = useState<number>(20);
  const [riverBasin, setRiverBasin] = useState<RiverBasinId>('firat');
  const [waterQuotaPct, setWaterQuotaPct] = useState<number>(45);
  const [selectedStrait, setSelectedStrait] = useState<StrategicStraitId>('istanbul_canakkale');
  const [settlementCurrency, setSettlementCurrency] = useState<'USD' | 'EUR' | 'SELLER' | 'BUYER'>('USD');

  // Counter-offer state for incoming proposals
  const [counterId, setCounterId] = useState<string | null>(null);
  const [counterAmt, setCounterAmt] = useState<number>(25);
  const [counterPriceUsd, setCounterPriceUsd] = useState<number>(75);
  const [counterYears, setCounterYears] = useState<number>(3);

  if (!playerC) return null;

  const selectedPartner = state.countries[partnerId];
  const partnerRel = selectedPartner ? playerC.relations[selectedPartner.id] : undefined;
  const estUnitUsd = resource === 'oil' ? state.globalOilPrice || 78 : resource === 'food' ? state.globalFoodPrice || 28 : 50;
  const estUsdTotal = amountPerMonth * estUnitUsd;

  const isResourceAgreement = agType === 'trade_import' || agType === 'trade_export' || agType === 'energy';
  const tradeExporterId = agType === 'trade_export' ? playerC.id : partnerId;
  const selectedResCapacity = isResourceAgreement
    ? getCountryCommodityTradeCapacity(state, tradeExporterId, resource as MarketCommodityId)
    : null;
  const barterGiveCapacity =
    agType === 'barter'
      ? getCountryCommodityTradeCapacity(state, playerC.id, barterGiveRes as MarketCommodityId)
      : null;
  const barterTakeCapacity =
    agType === 'barter'
      ? getCountryCommodityTradeCapacity(state, partnerId, barterTakeRes as MarketCommodityId)
      : null;

  const supplyBlockedMsg =
    isResourceAgreement && selectedResCapacity
      ? selectedResCapacity.availableSurplus <= 0
        ? selectedResCapacity.reasonTR || 'Bu ülkede ihraç edilebilir üretim fazlası yok.'
        : amountPerMonth > selectedResCapacity.availableSurplus
        ? `Maksimum aylık ihraç kapasitesi ${selectedResCapacity.availableSurplus} br/ay.`
        : null
      : agType === 'barter'
      ? barterGiveCapacity && barterGiveCapacity.availableSurplus < barterGiveAmt
        ? barterGiveCapacity.availableSurplus <= 0
          ? barterGiveCapacity.reasonTR || 'Teklif ettiğiniz kaynağı üretmiyorsunuz.'
          : `Kendi ${barterGiveRes.toUpperCase()} ihraç fazlası sınırınız: ${barterGiveCapacity.availableSurplus} br/ay.`
        : barterTakeCapacity && barterTakeCapacity.availableSurplus < barterTakeAmt
        ? barterTakeCapacity.availableSurplus <= 0
          ? barterTakeCapacity.reasonTR || 'Karşı ülke talep ettiğiniz kaynağı üretmiyor.'
          : `${selectedPartner?.nameTR || partnerId} ${barterTakeRes.toUpperCase()} ihraç fazlası sınırı: ${barterTakeCapacity.availableSurplus} br/ay.`
        : null
      : null;

  const myAgreements = (state.agreements || []).filter(
    (a) => a.fromCountryId === playerC.id || a.toCountryId === playerC.id
  );
  const myProposals = (state.agreementProposals || []).filter((p) => p.toCountryId === playerC.id);
  const myHistory = (state.agreementHistory || []).filter(
    (h) => h.fromCountryId === playerC.id || h.toCountryId === playerC.id
  );
  const legacyContracts = state.contracts.filter(
    (c) => c.fromCountryId === playerC.id || c.toCountryId === playerC.id
  );

  const runAction = (fn: (d: GameState) => string | void) => {
    mutate((d) => {
      const msg = fn(d);
      if (typeof msg === 'string') setStatusBanner(msg);
      return msg;
    });
  };

  const tabs: Array<{ id: SubTabId; label: string; count?: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'new', label: 'Yeni Anlaşma', icon: Plus },
    { id: 'active', label: 'Aktif Anlaşmalar', count: myAgreements.length + legacyContracts.length, icon: FileSignature },
    { id: 'proposals', label: 'Gelen Teklifler', count: myProposals.length, icon: Inbox },
    { id: 'history', label: 'Geçmiş', count: myHistory.length, icon: History },
  ];

  const statusLabels: Record<string, { label: string; cls: string }> = {
    active: { label: 'Aktif', cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50' },
    suspended: { label: 'Askıda', cls: 'text-amber-300 border-amber-500/40 bg-amber-950/50' },
    breached: { label: 'İhlal', cls: 'text-rose-300 border-rose-500/40 bg-rose-950/50' },
    expired: { label: 'Süresi Doldu', cls: 'text-slate-300 border-slate-600 bg-slate-900' },
    terminated: { label: 'Feshedildi', cls: 'text-amber-300 border-amber-500/40 bg-amber-950/40' },
    rejected: { label: 'Reddedildi', cls: 'text-rose-300 border-rose-500/40 bg-rose-950/40' },
    cancelled_war: { label: 'Savaş/Ambargo İptali', cls: 'text-rose-400 border-rose-500/40 bg-rose-950/50' },
  };

  return (
    <aside className="w-[450px] max-w-[88vw] max-h-full bg-slate-950/95 border border-slate-800 rounded-lg shadow-2xl flex flex-col overflow-hidden text-xs text-slate-200">
      {/* Header */}
      <div className="px-4 py-3 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <FileSignature className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider truncate">
              Anlaşmalar — {playerC.nameTR}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Ticaret, Mal Takası, Serbest Gümrük, Su & Geçiş
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleShowOnMap && (
            <button
              type="button"
              onClick={onToggleShowOnMap}
              className={`px-2 py-1 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                showAgreementsOnMap
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="Aktif ikili anlaşma hatlarını haritada göster"
            >
              <MapPin className="w-3 h-3" /> Haritada Göster
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white shrink-0"
            title="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

        {/* Sub-Tabs Strip */}
        <div className="px-4 py-2 bg-slate-900/60 border-b border-slate-800 flex flex-wrap gap-1.5 shrink-0">
          {tabs.map((tb) => {
            const Icon = tb.icon;
            const active = subTab === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => setSubTab(tb.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tb.label}</span>
                {typeof tb.count === 'number' && tb.count > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num ${
                      active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {tb.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {statusBanner && (
          <div className="mx-4 mt-3 px-3 py-2 rounded bg-slate-900 border border-amber-500/40 text-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span>{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 1. YENİ ANLAŞMA */}
          {subTab === 'new' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-7 p-4 rounded bg-slate-900 border border-slate-800 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Yeni Anlaşma Taslağı
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Muhatap Ülke</label>
                    <select
                      value={partnerId}
                      onChange={(e) => setPartnerId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                    >
                      {partners.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.globalRank} {c.nameTR} ({c.currencyCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Anlaşma Türü</label>
                    <select
                      value={agType}
                      onChange={(e) => setAgType(e.target.value as AgreementType)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                    >
                      {(Object.keys(AGREEMENT_TYPE_LABELS) as AgreementType[]).map((k) => (
                        <option key={k} value={k}>
                          {AGREEMENT_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(agType === 'trade_import' || agType === 'trade_export' || agType === 'energy') && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Kaynak</label>
                        <select
                          value={resource}
                          onChange={(e) => setResource(e.target.value as Exclude<ResourceType, 'industry'>)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                        >
                          {RESOURCES.map((r) => {
                            const cap = getCountryCommodityTradeCapacity(state, tradeExporterId, r.id as MarketCommodityId);
                            const ok = cap.availableSurplus > 0;
                            return (
                              <option key={r.id} value={r.id} disabled={!ok}>
                                {r.labelTR} {ok ? `(Maks: ${cap.availableSurplus}/ay)` : '(Bu ülkede üretilmiyor)'}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">
                          Aylık Miktar {selectedResCapacity && selectedResCapacity.availableSurplus > 0 ? `(Maks ${selectedResCapacity.availableSurplus})` : ''}
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={Math.max(5, selectedResCapacity?.availableSurplus || 160)}
                          value={amountPerMonth}
                          onChange={(e) => setAmountPerMonth(Math.max(5, Math.min(160, Number(e.target.value) || 5)))}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Fiyatlandırma</label>
                        <select
                          value={pricingMode}
                          onChange={(e) => setPricingMode(e.target.value as 'fixed' | 'floating')}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                        >
                          <option value="fixed">Sabit Fiyat (${estUnitUsd}/br)</option>
                          <option value="floating">Dünya Piyasasına Endeksli</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Anlaşma Ödeme Birimi</label>
                        <select
                          value={settlementCurrency}
                          onChange={(e) => setSettlementCurrency(e.target.value as 'USD' | 'EUR' | 'SELLER' | 'BUYER')}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                        >
                          <option value="USD">USD (Amerikan Doları)</option>
                          <option value="EUR">EUR (Euro)</option>
                          <option value="SELLER">Satıcının Para Birimi</option>
                          <option value="BUYER">Alıcının Para Birimi</option>
                        </select>
                      </div>
                      <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono-num text-amber-300 truncate">
                        {formatDualCurrencyPreview(estUsdTotal, playerC, lang)}
                      </div>
                    </div>
                    {selectedResCapacity && selectedResCapacity.availableSurplus > 0 && (
                      <div className="text-[10px] font-mono-num text-emerald-300/90">
                        İhracatçı Üretim: {selectedResCapacity.monthlyProd} · İç Tüketim: {selectedResCapacity.monthlyCons} · Kalan İhraç Fazlası: {selectedResCapacity.availableSurplus} br/ay
                      </div>
                    )}
                  </div>
                )}

                {agType === 'barter' && (
                  <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Parasal Ödeme Olmadan Kaynak Takası</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Vereceğimiz Kaynak</label>
                        <select
                          value={barterGiveRes}
                          onChange={(e) => setBarterGiveRes(e.target.value as Exclude<ResourceType, 'industry'>)}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
                        >
                          {RESOURCES.map((r) => {
                            const cap = getCountryCommodityTradeCapacity(state, playerC.id, r.id as MarketCommodityId);
                            const ok = cap.availableSurplus > 0;
                            return (
                              <option key={r.id} value={r.id} disabled={!ok}>
                                {r.labelTR} {ok ? `(Maks: ${cap.availableSurplus}/ay)` : '(Üretilmiyor)'}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Aylık Miktar (Verilen)</label>
                        <input
                          type="number"
                          min={5}
                          max={160}
                          value={barterGiveAmt}
                          onChange={(e) => setBarterGiveAmt(Math.max(5, Number(e.target.value) || 5))}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Alacağımız Kaynak</label>
                        <select
                          value={barterTakeRes}
                          onChange={(e) => setBarterTakeRes(e.target.value as Exclude<ResourceType, 'industry'>)}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
                        >
                          {RESOURCES.map((r) => {
                            const cap = getCountryCommodityTradeCapacity(state, partnerId, r.id as MarketCommodityId);
                            const ok = cap.availableSurplus > 0;
                            return (
                              <option key={r.id} value={r.id} disabled={!ok}>
                                {r.labelTR} {ok ? `(Maks: ${cap.availableSurplus}/ay)` : '(Bu ülkede üretilmiyor)'}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Aylık Miktar (Alınan)</label>
                        <input
                          type="number"
                          min={5}
                          max={160}
                          value={barterTakeAmt}
                          onChange={(e) => setBarterTakeAmt(Math.max(5, Number(e.target.value) || 5))}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono-num"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {agType === 'water_sharing' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Nehir Havzası & Baraj Bağlantısı</label>
                      <select
                        value={riverBasin}
                        onChange={(e) => setRiverBasin(e.target.value as RiverBasinId)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                      >
                        {BASINS.map((b) => (
                          <option key={b.id} value={b.id}>{b.labelTR}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Asgari Su Akış Kotası (%{waterQuotaPct})</label>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        step={5}
                        value={waterQuotaPct}
                        onChange={(e) => setWaterQuotaPct(Number(e.target.value))}
                        className="w-full accent-sky-500 mt-2"
                      />
                    </div>
                  </div>
                )}

                {agType === 'transit_rights' && (
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Öncelikli Geçiş Boğazı / Koridor</label>
                    <select
                      value={selectedStrait}
                      onChange={(e) => setSelectedStrait(e.target.value as StrategicStraitId)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                    >
                      {STRATEGIC_STRAITS.map((s) => (
                        <option key={s.id} value={s.id}>{s.nameTR}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Sözleşme Süresi</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 3, 5, 10].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setDurationYears(yr)}
                        className={`py-1.5 rounded font-mono-num font-semibold border whitespace-nowrap shrink-0 ${
                          durationYears === yr
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {yr} Yıl
                      </button>
                    ))}
                  </div>
                </div>

                {supplyBlockedMsg && (
                  <div className="p-2 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-[11px]">
                    {supplyBlockedMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={Boolean(supplyBlockedMsg)}
                  onClick={() =>
                    runAction((d) => {
                      const res = proposeNewAgreement(d, playerC.id, {
                        partnerId,
                        type: agType,
                        resource,
                        amountPerMonth,
                        pricingMode,
                        durationYears,
                        barterGiveResource: barterGiveRes,
                        barterGiveAmount: barterGiveAmt,
                        barterTakeResource: barterTakeRes,
                        barterTakeAmount: barterTakeAmt,
                        riverBasinId: riverBasin,
                        waterQuotaPct,
                        straitIds: [selectedStrait],
                        settlementCurrency,
                      });
                      if (res.ok) setSubTab('active');
                      return res.msg;
                    })
                  }
                  className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-bold text-xs whitespace-nowrap shrink-0"
                >
                  Resmi Anlaşma Teklifi Gönder
                </button>
              </div>

              {/* Right preview */}
              <div className="md:col-span-5 p-4 rounded bg-slate-900 border border-slate-800 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Muhatap & Kur Dönüşüm Özeti
                </div>
                {selectedPartner && (
                  <div className="space-y-2 text-[11px]">
                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400 shrink-0">Ülke</span>
                          <span className="font-semibold text-slate-100 truncate">{getCountryNameIntl(selectedPartner, lang)}</span>
                        </div>
                        <div className="flex justify-between font-mono-num">
                          <span className="text-slate-400">Diplomatik İlişki</span>
                          <span className={(partnerRel?.score ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            {Math.round(partnerRel?.score ?? 0)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Durum</span>
                          <span className="text-slate-200">
                            {partnerRel?.atWar
                              ? 'Savaşta (Engelli)'
                              : partnerRel?.embargo
                              ? 'Ambargolu (Engelli)'
                              : (partnerRel?.allianceUntilDay || 0) > state.day
                              ? 'Müttefik'
                              : 'Diplomatik Temas Açık'}
                          </span>
                        </div>
                      </div>

                      {(agType === 'trade_import' || agType === 'trade_export' || agType === 'energy') && (
                        <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1 font-mono-num">
                          <div className="text-[10px] text-slate-400 font-sans">Aylık Kur Dönüşümü ({settlementCurrency})</div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">USD Baz Tutar</span>
                            <span className="text-amber-300">${estUsdTotal.toLocaleString('tr-TR')}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Bütçe Karşılığı ({playerC.currencyCode})</span>
                            <span className="text-slate-100">{formatCurrencyAmount(estUsdTotal, playerC, { lang })}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Karşı Taraf ({selectedPartner.currencyCode})</span>
                            <span className="text-slate-300">{formatCurrencyAmount(estUsdTotal, selectedPartner, { lang })}</span>
                          </div>
                          <div className="pt-1 border-t border-slate-800 text-[10px] text-emerald-300 truncate">
                            {formatDualCurrencyPreview(estUsdTotal, playerC, lang)}
                          </div>
                        </div>
                      )}

                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-400 leading-relaxed">
                      Not: Savaş ilanı veya ekonomik ambargo durumunda ilgili ülkeyle yürürlükteki tüm anlaşmalar otomatik feshedilip Geçmiş sekmesine aktarılır.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. AKTİF ANLAŞMALAR */}
          {subTab === 'active' && (
            <div className="space-y-3">
              {myAgreements.length === 0 && legacyContracts.length === 0 ? (
                <div className="p-6 rounded bg-slate-900 border border-slate-800 text-center text-slate-400">
                  Şu an yürürlükte olan aktif devlet anlaşmanız bulunmuyor.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {myAgreements.map((ag) => {
                    const otherId = ag.fromCountryId === playerC.id ? ag.toCountryId : ag.fromCountryId;
                    const otherC = state.countries[otherId];
                    const stMeta = statusLabels[ag.status] || statusLabels.active;
                    return (
                      <div key={ag.id} className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-100 truncate">
                              {otherC?.nameTR || otherId} · {AGREEMENT_TYPE_LABELS[ag.type]}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{ag.detailsTR}</div>
                          </div>
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold shrink-0 ${stMeta.cls}`}>
                            {stMeta.label}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400 pt-1 border-t border-slate-800">
                          <span>Kalan Süre: <b className="text-amber-300">{ag.remainingMonths} ay</b></span>
                          <button
                            type="button"
                            onClick={() => runAction((d) => terminateAgreement(d, playerC.id, ag.id).msg)}
                            className="px-2.5 py-1 rounded bg-rose-900/60 hover:bg-rose-800 border border-rose-500/40 text-rose-100 font-sans font-semibold whitespace-nowrap shrink-0"
                          >
                            Anlaşmayı Fesih Et
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {legacyContracts.map((ct) => {
                    const isSeller = ct.fromCountryId === playerC.id;
                    const otherId = isSeller ? ct.toCountryId : ct.fromCountryId;
                    const otherC = state.countries[otherId];
                    const remMonths = Math.max(1, Math.round((ct.expiresDay - state.day) / 30));
                    return (
                      <div key={ct.id} className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-100">
                              {otherC?.nameTR || otherId} · {isSeller ? 'İhracat Sözleşmesi' : 'İthalat Sözleşmesi'}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono-num">
                              {ct.amountPerMonth} {(ct.commodity || ct.resource).toUpperCase()}/ay
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded border text-[10px] font-semibold text-emerald-300 border-emerald-500/40 bg-emerald-950/50">
                            Aktif
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400 pt-1 border-t border-slate-800">
                          <span>Kalan: <b className="text-amber-300">{remMonths} ay</b></span>
                          <button
                            type="button"
                            onClick={() => runAction((d) => cancelTradeContract(d, playerC.id, ct.id).msg)}
                            className="px-2.5 py-1 rounded bg-rose-900/60 hover:bg-rose-800 border border-rose-500/40 text-rose-100 font-sans font-semibold whitespace-nowrap shrink-0"
                          >
                            Fesih Et
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. GELEN TEKLİFLER */}
          {subTab === 'proposals' && (
            <div className="space-y-3">
              {myProposals.length === 0 ? (
                <div className="p-6 rounded bg-slate-900 border border-slate-800 text-center text-slate-400">
                  Şu an bekleyen diplomatik anlaşma teklifi yok.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {myProposals.map((p) => {
                    const sender = state.countries[p.fromCountryId];
                    const isCounterOpen = counterId === p.id;
                    return (
                      <div key={p.id} className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-amber-300">
                              {sender?.nameTR || p.fromCountryId} — {AGREEMENT_TYPE_LABELS[p.type]}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{p.reasonTR}</div>
                          </div>
                          <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                            {p.durationYears} Yıl
                          </span>
                        </div>

                        <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono-num flex flex-wrap gap-3">
                          {p.resource && (
                            <span>Kaynak: <b className="text-slate-100">{p.amountPerMonth} {p.resource.toUpperCase()}/ay</b></span>
                          )}
                          {p.pricePerUnitUsd && (
                            <span>Birim: <b className="text-amber-300">${p.pricePerUnitUsd}</b></span>
                          )}
                        </div>

                        {isCounterOpen && (
                          <div className="p-2.5 rounded bg-slate-950 border border-sky-500/40 space-y-2">
                            <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                              <div>
                                <label className="text-slate-400 block">Miktar/ay</label>
                                <input
                                  type="number"
                                  value={counterAmt}
                                  onChange={(e) => setCounterAmt(Number(e.target.value) || 10)}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono-num"
                                />
                              </div>
                              <div>
                                <label className="text-slate-400 block">Fiyat ($)</label>
                                <input
                                  type="number"
                                  value={counterPriceUsd}
                                  onChange={(e) => setCounterPriceUsd(Number(e.target.value) || 20)}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono-num"
                                />
                              </div>
                              <div>
                                <label className="text-slate-400 block">Süre (Yıl)</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={counterYears}
                                  onChange={(e) => setCounterYears(Number(e.target.value) || 3)}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono-num"
                                />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                runAction((d) => {
                                  const res = counterAgreementProposal(d, playerC.id, p.id, {
                                    amountPerMonth: counterAmt,
                                    pricePerUnitUsd: counterPriceUsd,
                                    durationYears: counterYears,
                                  });
                                  setCounterId(null);
                                  return res.msg;
                                })
                              }
                              className="w-full py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                            >
                              Revize Teklifi İlet
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => runAction((d) => respondAgreementProposal(d, playerC.id, p.id, 'accept').msg)}
                            className="py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" /> Kabul
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCounterId(isCounterOpen ? null : p.id);
                              setCounterAmt(p.amountPerMonth || 20);
                              setCounterPriceUsd(p.pricePerUnitUsd || 60);
                              setCounterYears(p.durationYears || 3);
                            }}
                            className="py-1.5 rounded bg-sky-800 hover:bg-sky-700 text-sky-100 font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <RefreshCw className="w-3 h-3" /> Karşı Teklif
                          </button>
                          <button
                            type="button"
                            onClick={() => runAction((d) => respondAgreementProposal(d, playerC.id, p.id, 'reject').msg)}
                            className="py-1.5 rounded bg-rose-900/70 hover:bg-rose-800 text-rose-100 font-semibold whitespace-nowrap shrink-0"
                          >
                            Reddet
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. GEÇMİŞ */}
          {subTab === 'history' && (
            <div className="space-y-2">
              {myHistory.length === 0 ? (
                <div className="p-6 rounded bg-slate-900 border border-slate-800 text-center text-slate-400">
                  Henüz sona ermiş veya iptal edilmiş anlaşma kaydı bulunmuyor.
                </div>
              ) : (
                myHistory.map((h) => {
                  const stMeta = statusLabels[h.status] || statusLabels.expired;
                  return (
                    <div key={h.id} className="p-3 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100 truncate">{h.summaryTR}</div>
                        <div className="text-[11px] text-slate-400 truncate">{h.endReasonTR}</div>
                      </div>
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0 ${stMeta.cls}`}>
                        {stMeta.label}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
    </aside>
  );
};
