import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronRight,
  FileSignature,
  Globe,
  History,
  Inbox,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  AgreementProposal,
  AgreementType,
  GameState,
  Language,
  MarketCommodityId,
  ResourceType,
  RiverBasinId,
  StrategicStraitId,
  TreatyAgreement,
} from '../types/game';
import {
  AGREEMENT_TYPE_LABELS,
  AGREEMENT_TYPE_LABELS_EN,
  canCountryJoinAgreement,
  counterAgreementProposal,
  ensureOrgAgreementsSeeded,
  getAgreementMembers,
  getCountryCommodityTradeCapacity,
  inviteCountryToAgreement,
  isMultilateralAgreementType,
  joinExistingAgreement,
  ORG_NEW_AGREEMENT_OPTIONS,
  proposeAgreementExpulsion,
  proposeNewAgreement,
  proposeNewOrgAgreement,
  respondAgreementProposal,
  terminateAgreement,
  toggleAgreementOpenToJoin,
  voteAgreementExpulsion,
} from '../engine/internationalTrade';
import { cancelTradeContract } from '../engine/economy';
import { STRATEGIC_STRAITS } from '../engine/waterControl';
import { formatCurrencyAmount, formatDualCurrencyPreview } from '../engine/currency';
import { getCountryNameIntl, useTranslation } from '../i18n/translations';
import { ActionButton, PanelCard, PillTabs, StatusBadge, StatusTone } from './ui/DesignPrimitives';
import { DiplomacyActionsBar } from './DiplomacyActionsBar';

type SubTabId = 'active' | 'world' | 'new' | 'proposals' | 'history';
type WorldSubTabId = 'joinable' | 'closed';
type SortMode = 'expiring' | 'impact' | 'partner';

interface AgreementsPanelProps {
  state: GameState;
  lang?: Language;
  showAgreementsOnMap?: boolean;
  onToggleShowOnMap?: () => void;
  onClose: () => void;
  mutate: (fn: (draft: GameState) => string | void) => void;
  onOpenPeace?: (warId: string) => void;
  onRequestWarModal?: (targetId: string) => void;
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

function estimateAgreementMonthlyUsd(
  ag: TreatyAgreement,
  playerId: string,
  oilPrice: number,
  foodPrice: number
): number {
  if (ag.type === 'military_base') {
    const rent = ag.militaryBaseMonthlyUsd || 650;
    return ag.toCountryId === playerId ? rent : -rent;
  }
  if (!ag.amountPerMonth || !ag.resource) return 0;
  const unit =
    ag.pricePerUnitUsd ||
    (ag.resource === 'oil' ? oilPrice : ag.resource === 'food' ? foodPrice : 50);
  const gross = Math.round(ag.amountPerMonth * unit);
  if (ag.type === 'trade_export' || ag.type === 'energy') {
    return ag.fromCountryId === playerId ? gross : -gross;
  }
  if (ag.type === 'trade_import') {
    return ag.fromCountryId === playerId ? -gross : gross;
  }
  return 0;
}

const ExpiryCountdownRing: React.FC<{ daysLeft: number; totalDays?: number }> = ({
  daysLeft,
  totalDays = 30,
}) => {
  const pct = Math.max(0, Math.min(1, daysLeft / Math.max(1, totalDays)));
  const r = 13;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);
  return (
    <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
      <svg className="w-9 h-9 -rotate-90" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r={r} fill="none" stroke="#1e293b" strokeWidth="3" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          stroke={daysLeft <= 7 ? '#f43f5e' : '#f59e0b'}
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[9px] font-mono-num font-bold text-slate-200">
        {Math.max(1, Math.round(daysLeft))}g
      </span>
    </div>
  );
};

export const AgreementsPanel: React.FC<AgreementsPanelProps> = ({
  state,
  lang = 'tr',
  showAgreementsOnMap = false,
  onToggleShowOnMap,
  onClose,
  mutate,
  onOpenPeace,
  onRequestWarModal,
}) => {
  const t = useTranslation(lang);
  const [subTab, setSubTab] = useState<SubTabId>('active');
  const [worldSubTab, setWorldSubTab] = useState<WorldSubTabId>('joinable');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Active filters & detail drawer
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('expiring');
  const [highImpactOnly, setHighImpactOnly] = useState(false);
  const [partnerChipFilter, setPartnerChipFilter] = useState<string | null>(null);
  const [selectedAgreementId, setSelectedAgreementId] = useState<string | null>(null);
  const [confirmTerminateId, setConfirmTerminateId] = useState<string | null>(null);
  const [inviteTargetId, setInviteTargetId] = useState<string>('');

  const playerC = state.countries[state.playerCountryId];

  const partners = useMemo(
    () =>
      Object.values(state.countries)
        .filter((c) => c.id !== state.playerCountryId && !c.isExileMode)
        .sort((a, b) => a.globalRank - b.globalRank),
    [state.countries, state.playerCountryId]
  );

  // 4-Step New Agreement Wizard state
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [partnerSearch, setPartnerSearch] = useState('');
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
  const [openToJoin, setOpenToJoin] = useState<boolean>(true);

  // Counter-offer state for incoming proposals
  const [counterId, setCounterId] = useState<string | null>(null);
  const [counterAmt, setCounterAmt] = useState<number>(25);
  const [counterPriceUsd, setCounterPriceUsd] = useState<number>(75);
  const [counterYears, setCounterYears] = useState<number>(3);

  const typeLabel = (tp: AgreementType) => (lang === 'en' ? AGREEMENT_TYPE_LABELS_EN[tp] : AGREEMENT_TYPE_LABELS[tp]);

  const isOrgPlayer = Boolean(state.statelessOrg?.active && playerC?.isStatelessOrg);
  const orgPartnerList = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    return Object.values(state.armedGroups || {})
      .filter((g) => !q || g.name.toLowerCase().includes(q) || g.id.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.armedGroups, partnerSearch]);
  const [orgPartnerId, setOrgPartnerId] = useState<string>('');
  const [orgAgType, setOrgAgType] = useState<AgreementType>('arms_supply_alliance');
  const activeOrgPartnerId = orgPartnerId && state.armedGroups?.[orgPartnerId]
    ? orgPartnerId
    : orgPartnerList[0]?.id || '';
  const activeOrgPartner = activeOrgPartnerId ? state.armedGroups?.[activeOrgPartnerId] : undefined;
  const activeOrgOption = ORG_NEW_AGREEMENT_OPTIONS.find((o) => o.type === orgAgType) || ORG_NEW_AGREEMENT_OPTIONS[0];

  const myAgreements = useMemo(
    () =>
      (state.agreements || []).filter((a) => getAgreementMembers(a).includes(state.playerCountryId)),
    [state.agreements, state.playerCountryId]
  );
  const worldJoinableAgreements = useMemo(
    () =>
      (state.agreements || []).filter(
        (a) =>
          a.status === 'active' &&
          Boolean(a.openToJoin) &&
          (isOrgPlayer ? Boolean(a.isOrgAgreement) : !a.isOrgAgreement)
      ),
    [state.agreements, isOrgPlayer]
  );
  const worldClosedAgreements = useMemo(
    () =>
      (state.agreements || []).filter(
        (a) =>
          a.status === 'active' &&
          !a.openToJoin &&
          (isOrgPlayer ? Boolean(a.isOrgAgreement) : !a.isOrgAgreement)
      ),
    [state.agreements, isOrgPlayer]
  );

  // Auto-seed org-to-org treaties when an organization player opens Agreements panel
  React.useEffect(() => {
    if (isOrgPlayer && !(state.agreements || []).some((a) => a.isOrgAgreement)) {
      mutate((d) => {
        ensureOrgAgreementsSeeded(d);
        return lang === 'en'
          ? 'Underground organization treaties loaded.'
          : 'Tarikat ve örgütler arası anlaşmalar yüklendi.';
      });
    }
  }, [isOrgPlayer]);
  const myProposals = useMemo(
    () =>
      (state.agreementProposals || []).filter(
        (p) => p.toCountryId === state.playerCountryId || p.fromCountryId === state.playerCountryId
      ),
    [state.agreementProposals, state.playerCountryId]
  );
  const myHistory = useMemo(
    () =>
      (state.agreementHistory || []).filter(
        (h) => h.fromCountryId === state.playerCountryId || h.toCountryId === state.playerCountryId
      ),
    [state.agreementHistory, state.playerCountryId]
  );
  const legacyContracts = useMemo(
    () =>
      state.contracts.filter(
        (c) => c.fromCountryId === state.playerCountryId || c.toCountryId === state.playerCountryId
      ),
    [state.contracts, state.playerCountryId]
  );

  // Top-5 trading partners derived from active agreements & contracts
  const topPartners = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ag of myAgreements) {
      const other = ag.fromCountryId === state.playerCountryId ? ag.toCountryId : ag.fromCountryId;
      counts.set(other, (counts.get(other) || 0) + 1);
    }
    for (const ct of legacyContracts) {
      const other = ct.fromCountryId === state.playerCountryId ? ct.toCountryId : ct.fromCountryId;
      counts.set(other, (counts.get(other) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, count]) => ({ id, count, country: state.countries[id] }))
      .filter((x) => Boolean(x.country));
  }, [myAgreements, legacyContracts, state.countries, state.playerCountryId]);

  const monthlyNetUsd = useMemo(() => {
    const oilP = state.globalOilPrice || 78;
    const foodP = state.globalFoodPrice || 28;
    let total = 0;
    for (const ag of myAgreements) {
      if (ag.status !== 'active') continue;
      total += estimateAgreementMonthlyUsd(ag, state.playerCountryId, oilP, foodP);
    }
    for (const ct of legacyContracts) {
      const unit = ct.pricePerUnitUsd || 50;
      const val = ct.amountPerMonth * unit;
      total += ct.fromCountryId === state.playerCountryId ? val : -val;
    }
    return total;
  }, [myAgreements, legacyContracts, state.globalOilPrice, state.globalFoodPrice, state.playerCountryId]);

  const filteredAgreements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const oilP = state.globalOilPrice || 78;
    const foodP = state.globalFoodPrice || 28;
    const list = myAgreements.filter((ag) => {
      const otherId = ag.fromCountryId === state.playerCountryId ? ag.toCountryId : ag.fromCountryId;
      const otherName = (state.countries[otherId]?.nameTR || otherId).toLowerCase();
      if (partnerChipFilter && otherId !== partnerChipFilter) return false;
      if (q && !otherName.includes(q) && !ag.titleTR.toLowerCase().includes(q) && !ag.detailsTR.toLowerCase().includes(q)) {
        return false;
      }
      if (highImpactOnly && Math.abs(estimateAgreementMonthlyUsd(ag, state.playerCountryId, oilP, foodP)) < 400) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'expiring') return a.remainingMonths - b.remainingMonths;
      if (sortMode === 'impact') {
        const va = Math.abs(estimateAgreementMonthlyUsd(a, state.playerCountryId, oilP, foodP));
        const vb = Math.abs(estimateAgreementMonthlyUsd(b, state.playerCountryId, oilP, foodP));
        return vb - va;
      }
      const oa = a.fromCountryId === state.playerCountryId ? a.toCountryId : a.fromCountryId;
      const ob = b.fromCountryId === state.playerCountryId ? b.toCountryId : b.fromCountryId;
      return (state.countries[oa]?.nameTR || oa).localeCompare(state.countries[ob]?.nameTR || ob);
    });
  }, [myAgreements, searchQuery, sortMode, highImpactOnly, partnerChipFilter, state.countries, state.playerCountryId, state.globalOilPrice, state.globalFoodPrice]);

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
          ? `${t('agMaxLimit')}: ${selectedResCapacity.availableSurplus} br/ay.`
          : null
      : agType === 'barter'
        ? barterGiveCapacity && barterGiveCapacity.availableSurplus < barterGiveAmt
          ? barterGiveCapacity.availableSurplus <= 0
            ? barterGiveCapacity.reasonTR || 'Teklif ettiğiniz kaynağı üretmiyorsunuz.'
            : `${t('agMaxLimit')}: ${barterGiveCapacity.availableSurplus} br/ay.`
          : barterTakeCapacity && barterTakeCapacity.availableSurplus < barterTakeAmt
            ? barterTakeCapacity.availableSurplus <= 0
              ? barterTakeCapacity.reasonTR || 'Karşı ülke talep ettiğiniz kaynağı üretmiyor.'
              : `${selectedPartner?.nameTR || partnerId} ${t('agMaxLimit')}: ${barterTakeCapacity.availableSurplus} br/ay.`
            : null
        : null;

  const estimatedAcceptOdds = (() => {
    if (!selectedPartner || !partnerRel) return 55;
    if (partnerRel.atWar || partnerRel.embargo) return 0;
    let base = 52 + (partnerRel.score || 0) * 0.45;
    if ((partnerRel.allianceUntilDay || 0) > state.day) base += 22;
    if ((partnerRel.nonAggressionUntilDay || 0) > state.day) base += 10;
    if (selectedPartner.aiPersonality === 'mercantile') base += 10;
    return Math.max(5, Math.min(98, Math.round(base)));
  })();

  const runAction = (fn: (d: GameState) => string | void) => {
    mutate((d) => {
      const msg = fn(d);
      if (typeof msg === 'string') setStatusBanner(msg);
      return msg;
    });
  };

  const selectedAgreement = selectedAgreementId
    ? myAgreements.find((a) => a.id === selectedAgreementId) || null
    : null;

  const statusMeta: Record<string, { label: string; tone: StatusTone }> = {
    active: { label: 'Aktif', tone: 'success' },
    suspended: { label: 'Askıda', tone: 'warning' },
    breached: { label: 'İhlal', tone: 'danger' },
    expired: { label: 'Süresi Doldu', tone: 'neutral' },
    terminated: { label: 'Feshedildi', tone: 'warning' },
    rejected: { label: 'Reddedildi', tone: 'danger' },
    cancelled_war: { label: 'Savaş/Ambargo', tone: 'danger' },
  };

  const tabItems = [
    { id: 'active' as const, label: t('agTabActive'), count: myAgreements.length + legacyContracts.length, icon: FileSignature },
    { id: 'world' as const, label: lang === 'en' ? 'World' : 'Dünya', count: worldJoinableAgreements.length + worldClosedAgreements.length, icon: Globe },
    { id: 'new' as const, label: t('agTabNew'), icon: Plus },
    { id: 'proposals' as const, label: t('agTabOffers'), count: myProposals.length, icon: Inbox },
    { id: 'history' as const, label: t('agTabHistory'), count: myHistory.length, icon: History },
  ];

  const wizardPartners = partners.filter((c) => {
    const q = partnerSearch.trim().toLowerCase();
    if (!q) return true;
    return c.nameTR.toLowerCase().includes(q) || c.nameEN.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
  });

  const renderProposalCard = (p: AgreementProposal) => {
    const isIncoming = p.toCountryId === playerC.id;
    const otherId = isIncoming ? p.fromCountryId : p.toCountryId;
    const otherC = state.countries[otherId];
    const isCounterOpen = counterId === p.id;
    const daysLeft = Math.max(1, p.expiresDay - state.day);

    return (
      <PanelCard key={p.id} className="p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <ExpiryCountdownRing daysLeft={daysLeft} totalDays={30} />
            <div className="min-w-0">
              <div className="font-semibold text-slate-100 truncate">
                {otherC ? getCountryNameIntl(otherC, lang) : otherId} · {AGREEMENT_TYPE_LABELS[p.type]}
              </div>
              <div className="text-[11px] text-slate-400 line-clamp-2">{p.reasonTR}</div>
            </div>
          </div>
          <StatusBadge tone={isIncoming ? 'warning' : 'info'}>
            {isIncoming ? 'Gelen' : 'Giden'} · {p.durationYears}Y
          </StatusBadge>
        </div>

        <div className="px-2.5 py-2 rounded-lg bg-[#0b1220] border border-slate-800 text-[11px] font-mono-num flex flex-wrap gap-3">
          {p.resource && (
            <span>
              <b className="text-slate-100">{p.amountPerMonth}</b> {p.resource.toUpperCase()}/ay
            </span>
          )}
          {p.pricePerUnitUsd && (
            <span>
              <b className="text-amber-300">${p.pricePerUnitUsd}</b>/br
            </span>
          )}
        </div>

        {isIncoming && isCounterOpen && (
          <div className="p-2.5 rounded-lg bg-[#0b1220] border border-sky-500/40 space-y-2">
            <div className="grid grid-cols-3 gap-2 text-[10px]">
              <div>
                <label className="text-slate-400 block mb-0.5">Miktar/ay</label>
                <input
                  type="number"
                  value={counterAmt}
                  onChange={(e) => setCounterAmt(Number(e.target.value) || 10)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 font-mono-num text-slate-100"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-0.5">Fiyat ($)</label>
                <input
                  type="number"
                  value={counterPriceUsd}
                  onChange={(e) => setCounterPriceUsd(Number(e.target.value) || 20)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 font-mono-num text-slate-100"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-0.5">Süre (Yıl)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={counterYears}
                  onChange={(e) => setCounterYears(Number(e.target.value) || 3)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 font-mono-num text-slate-100"
                />
              </div>
            </div>
            <ActionButton
              variant="primary"
              className="w-full"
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
            >
              Revize Teklifi İlet
            </ActionButton>
          </div>
        )}

        {isIncoming && (
          <div className="grid grid-cols-3 gap-1.5">
            <ActionButton
              variant="success"
              onClick={() => runAction((d) => respondAgreementProposal(d, playerC.id, p.id, 'accept').msg)}
            >
              <Check className="w-3.5 h-3.5" /> {t('agAcceptOffer')}
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={() => {
                setCounterId(isCounterOpen ? null : p.id);
                setCounterAmt(p.amountPerMonth || 20);
                setCounterPriceUsd(p.pricePerUnitUsd || 60);
                setCounterYears(p.durationYears || 3);
              }}
            >
              <RefreshCw className="w-3 h-3" /> {t('agCounterOffer')}
            </ActionButton>
            <ActionButton
              variant="danger"
              onClick={() => runAction((d) => respondAgreementProposal(d, playerC.id, p.id, 'reject').msg)}
            >
              {t('agRejectOffer')}
            </ActionButton>
          </div>
        )}
      </PanelCard>
    );
  };

  return (
    <aside className="relative w-full md:w-[548px] max-w-[94vw] max-h-full cmd-drawer rounded-xl flex flex-col overflow-hidden text-xs text-slate-200">
      {/* Header */}
      <div className="px-4 py-3.5 bg-slate-900/80 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <FileSignature className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-amber-400 tracking-wide truncate">
              {t('agTitle')}
            </h2>
            <p className="text-[11px] text-slate-400 truncate">{t('agSubtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleShowOnMap && (
            <ActionButton
              size="xs"
              variant={showAgreementsOnMap ? 'success' : 'secondary'}
              onClick={onToggleShowOnMap}
              title="Haritada ikili ticaret hatlarını göster"
            >
              <MapPin className="w-3 h-3" /> {t('mapAgreements')}
            </ActionButton>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="px-4 pt-3 pb-2 grid grid-cols-3 gap-2 shrink-0">
        <PanelCard className="p-2.5">
          <div className="text-[10px] text-slate-400 truncate">{t('agKpiActive')}</div>
          <div className="text-base font-bold font-mono-num text-slate-100 mt-0.5">
            {myAgreements.filter((a) => a.status === 'active').length + legacyContracts.length}
          </div>
        </PanelCard>
        <PanelCard className="p-2.5">
          <div className="text-[10px] text-slate-400 truncate">{t('agKpiNetMonthly')}</div>
          <div
            className={`text-base font-bold font-mono-num mt-0.5 truncate ${
              monthlyNetUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {monthlyNetUsd >= 0 ? '+' : ''}
            {formatCurrencyAmount(monthlyNetUsd, playerC, { lang })}
          </div>
        </PanelCard>
        <PanelCard className="p-2.5">
          <div className="text-[10px] text-slate-400 truncate">{t('agKpiPending')}</div>
          <div className="text-base font-bold font-mono-num text-amber-300 mt-0.5">
            {myProposals.length}
          </div>
        </PanelCard>
      </div>

      {/* Pill Navigation */}
      <div className="px-4 pb-2.5 border-b border-slate-800 shrink-0">
        <PillTabs items={tabItems} activeId={subTab} onSelect={(id) => setSubTab(id)} />
      </div>

      {statusBanner && (
        <div className="mx-4 mt-2.5 px-3 py-2 rounded-lg bg-[#131c31] border border-amber-500/40 text-amber-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px]">{statusBanner}</span>
          <button type="button" onClick={() => setStatusBanner(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* === ACTIVE AGREEMENTS TAB === */}
        {subTab === 'active' && (
          <>
            {/* Top-5 Partners Strip */}
            {topPartners.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('agTopPartners')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {topPartners.map((tp) => {
                    const active = partnerChipFilter === tp.id;
                    return (
                      <button
                        key={tp.id}
                        type="button"
                        onClick={() => setPartnerChipFilter(active ? null : tp.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition-colors ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#131c31] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span>{tp.country.nameTR}</span>
                        <span className="font-mono-num text-[10px] text-amber-400">{tp.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Search & Sort Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('agSearchPlaceholder')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0b1220] border border-slate-800 text-slate-100 text-[11px]"
                />
              </div>
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="bg-[#0b1220] border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200"
              >
                <option value="expiring">{t('agSortExpiring')}</option>
                <option value="impact">{t('agSortImpact')}</option>
                <option value="partner">{t('agSortPartner')}</option>
              </select>
              <ActionButton
                size="xs"
                variant={highImpactOnly ? 'primary' : 'secondary'}
                onClick={() => setHighImpactOnly((v) => !v)}
              >
                <TrendingUp className="w-3 h-3" /> {highImpactOnly ? t('agFilterMine') : t('agFilterAll')}
              </ActionButton>
            </div>

            {filteredAgreements.length === 0 && legacyContracts.length === 0 ? (
              <PanelCard className="p-6 text-center space-y-2">
                <p className="text-slate-400">{t('agEmptyActive')}</p>
                <ActionButton variant="primary" onClick={() => setSubTab('new')}>
                  <Plus className="w-3.5 h-3.5" /> {t('agTabNew')}
                </ActionButton>
              </PanelCard>
            ) : (
              <div className="space-y-2.5">
                {filteredAgreements.map((ag) => {
                  const otherId = ag.fromCountryId === playerC.id ? ag.toCountryId : ag.fromCountryId;
                  const otherC = state.countries[otherId];
                  const sm = statusMeta[ag.status] || statusMeta.active;
                  const monthlyUsd = estimateAgreementMonthlyUsd(
                    ag,
                    playerC.id,
                    state.globalOilPrice || 78,
                    state.globalFoodPrice || 28
                  );
                  const isConfirming = confirmTerminateId === ag.id;

                  const members = getAgreementMembers(ag);
                  const memberNames = ag.isOrgAgreement && ag.orgNames?.length
                    ? ag.orgNames.slice(0, 6).join(' · ')
                    : members
                        .map((id) => state.countries[id]?.iso2 || state.armedGroups?.[id]?.name || id)
                        .slice(0, 6)
                        .join(' · ');

                  return (
                    <PanelCard key={ag.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">
                            {members.length > 2 ? ag.titleTR : `${otherC ? getCountryNameIntl(otherC, lang) : otherId} · ${typeLabel(ag.type)}`}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{ag.detailsTR}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-slate-500 font-mono-num">
                            <span className="text-sky-300/90">{members.length} {lang === 'en' ? 'members' : 'üye'} ({memberNames}{members.length > 6 ? '…' : ''})</span>
                            <span>·</span>
                            <span className={ag.openToJoin ? 'text-emerald-400' : 'text-slate-400'}>
                              {ag.openToJoin ? (lang === 'en' ? 'Open to Join' : 'Katılıma Açık') : (lang === 'en' ? 'Closed' : 'Kapalı')}
                            </span>
                          </div>
                        </div>
                        <StatusBadge tone={sm.tone}>{sm.label}</StatusBadge>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                        <div className="flex items-center gap-3 font-mono-num">
                          <span className="text-slate-400">
                            <b className="text-amber-300">{ag.remainingMonths}</b> ay
                          </span>
                          {monthlyUsd !== 0 && (
                            <span className={monthlyUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {monthlyUsd >= 0 ? '+' : ''}
                              {formatCurrencyAmount(monthlyUsd, playerC, { lang })}/ay
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <ActionButton
                            size="xs"
                            variant="secondary"
                            onClick={() => setSelectedAgreementId(ag.id)}
                          >
                            {t('agDetailsBtn')} <ChevronRight className="w-3 h-3" />
                          </ActionButton>
                          {!isConfirming ? (
                            <ActionButton
                              size="xs"
                              variant="danger"
                              onClick={() => setConfirmTerminateId(ag.id)}
                            >
                              {t('agTerminateBtn')}
                            </ActionButton>
                          ) : (
                            <ActionButton
                              size="xs"
                              variant="danger"
                              onClick={() =>
                                runAction((d) => {
                                  setConfirmTerminateId(null);
                                  return terminateAgreement(d, playerC.id, ag.id).msg;
                                })
                              }
                            >
                              {t('confirm')}
                            </ActionButton>
                          )}
                        </div>
                      </div>
                    </PanelCard>
                  );
                })}

                {legacyContracts.map((ct) => {
                  const isSeller = ct.fromCountryId === playerC.id;
                  const otherId = isSeller ? ct.toCountryId : ct.fromCountryId;
                  const otherC = state.countries[otherId];
                  const remMonths = Math.max(1, Math.round((ct.expiresDay - state.day) / 30));
                  return (
                    <PanelCard key={ct.id} className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-100">
                            {otherC ? getCountryNameIntl(otherC, lang) : otherId} · {isSeller ? 'İhracat' : 'İthalat'}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {ct.amountPerMonth} {(ct.commodity || ct.resource).toUpperCase()}/ay
                          </div>
                        </div>
                        <StatusBadge tone="success">Aktif</StatusBadge>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
                        <span className="font-mono-num text-slate-400">
                          <b className="text-amber-300">{remMonths}</b> ay
                        </span>
                        <ActionButton
                          size="xs"
                          variant="danger"
                          onClick={() => runAction((d) => cancelTradeContract(d, playerC.id, ct.id).msg)}
                        >
                          {t('agTerminateBtn')}
                        </ActionButton>
                      </div>
                    </PanelCard>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* === WORLD AGREEMENTS TAB (JOINABLE / CLOSED) === */}
        {subTab === 'world' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0b1220] border border-slate-800">
              <button
                type="button"
                onClick={() => setWorldSubTab('joinable')}
                className={`py-2 px-2 rounded-md text-[10px] font-semibold transition-colors leading-snug ${
                  worldSubTab === 'joinable'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lang === 'en'
                  ? `Joinable Treaties (${worldJoinableAgreements.length})`
                  : `Katılınabilir Anlaşma & Sözleşmeler (${worldJoinableAgreements.length})`}
              </button>
              <button
                type="button"
                onClick={() => setWorldSubTab('closed')}
                className={`py-2 px-2 rounded-md text-[10px] font-semibold transition-colors leading-snug ${
                  worldSubTab === 'closed'
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lang === 'en'
                  ? `Closed Treaties (${worldClosedAgreements.length})`
                  : `Katılınamaz Anlaşma & Sözleşmeler (${worldClosedAgreements.length})`}
              </button>
            </div>

            {worldSubTab === 'joinable' ? (
              worldJoinableAgreements.length === 0 ? (
                <PanelCard className="p-6 text-center text-slate-400">
                  {lang === 'en'
                    ? 'No open-to-join agreements exist in the world right now.'
                    : 'Dünyada şu anda katılıma açık anlaşma bulunmuyor.'}
                </PanelCard>
              ) : (
                <div className="space-y-2.5">
                  {worldJoinableAgreements.map((ag) => {
                    const members = getAgreementMembers(ag);
                    const isMember = members.includes(playerC.id);
                    const check = canCountryJoinAgreement(state, ag, playerC.id);
                    const memberLabels = ag.isOrgAgreement && ag.orgNames?.length
                      ? ag.orgNames.slice(0, 8).join(', ')
                      : members
                          .slice(0, 8)
                          .map((id) => state.countries[id]?.nameTR || state.armedGroups?.[id]?.name || id)
                          .join(', ');
                    return (
                      <PanelCard key={ag.id} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-100 leading-snug">{ag.titleTR}</div>
                            <div className="text-[10px] text-amber-300/90 mt-0.5">
                              {typeLabel(ag.type)} · {ag.remainingMonths} {lang === 'en' ? 'mo left' : 'ay kaldı'}
                            </div>
                          </div>
                          <span className="font-mono-num tabular-nums text-[10px] text-emerald-300 shrink-0 flex items-center gap-1">
                            <Users className="w-3 h-3" /> {members.length}/{ag.maxMembers || 16}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{ag.detailsTR}</p>
                        <div className="pt-2 border-t border-slate-800/80 space-y-2">
                          <div className="text-[10px] text-slate-400">
                            <b className="text-slate-300">{t('agMembersLabel')}:</b> {memberLabels}
                            {members.length > 8 ? ` +${members.length - 8}` : ''}
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[10px] ${isMember ? 'text-sky-300' : check.ok ? 'text-emerald-400' : 'text-rose-300'}`}>
                              {isMember
                                ? (lang === 'en' ? 'You are a member' : 'Bu anlaşmanın üyesisiniz')
                                : lang === 'en'
                                ? check.reasonEN
                                : check.reasonTR}
                            </span>
                            {isMember ? (
                              <ActionButton
                                size="xs"
                                variant="secondary"
                                onClick={() => runAction((d) => toggleAgreementOpenToJoin(d, playerC.id, ag.id).msg)}
                              >
                                {lang === 'en' ? 'Close Entry' : 'Katılıma Kapat'}
                              </ActionButton>
                            ) : (
                              <ActionButton
                                size="xs"
                                variant="success"
                                disabled={!check.ok}
                                onClick={() => runAction((d) => joinExistingAgreement(d, playerC.id, ag.id).msg)}
                              >
                                {t('agJoinBtn')}
                              </ActionButton>
                            )}
                          </div>
                        </div>
                      </PanelCard>
                    );
                  })}
                </div>
              )
            ) : worldClosedAgreements.length === 0 ? (
              <PanelCard className="p-6 text-center text-slate-400">
                {lang === 'en'
                  ? 'No closed/exclusive agreements found.'
                  : 'Kapalı veya özel anlaşma bulunmuyor.'}
              </PanelCard>
            ) : (
              <div className="space-y-2.5">
                {worldClosedAgreements.map((ag) => {
                  const members = getAgreementMembers(ag);
                  const isMember = members.includes(playerC.id);
                  const memberLabels = members
                    .slice(0, 8)
                    .map((id) => state.countries[id]?.nameTR || id)
                    .join(', ');
                  return (
                    <PanelCard key={ag.id} className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 flex items-center gap-1.5 leading-snug">
                            <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{ag.titleTR}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {typeLabel(ag.type)} · {ag.remainingMonths} {lang === 'en' ? 'mo left' : 'ay kaldı'}
                          </div>
                        </div>
                        <span className="font-mono-num tabular-nums text-[10px] text-slate-400 shrink-0">
                          {members.length} {lang === 'en' ? 'members' : 'üye'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{ag.detailsTR}</p>
                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-500 truncate">
                          {memberLabels}
                        </span>
                        {isMember ? (
                          <ActionButton
                            size="xs"
                            variant="secondary"
                            onClick={() => runAction((d) => toggleAgreementOpenToJoin(d, playerC.id, ag.id).msg)}
                          >
                            {lang === 'en' ? 'Open Entry' : 'Katılıma Aç'}
                          </ActionButton>
                        ) : (
                          <span className="text-[10px] text-rose-300/80 shrink-0">
                            {lang === 'en' ? 'Closed to join' : 'Katılım kapalı'}
                          </span>
                        )}
                      </div>
                    </PanelCard>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* === NEW AGREEMENT 4-STEP WIZARD === */}
        {subTab === 'new' && isOrgPlayer && (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { s: 1 as const, label: lang === 'en' ? '1. Pact' : '1. Tür' },
                { s: 2 as const, label: lang === 'en' ? '2. Group' : '2. Örgüt' },
                { s: 3 as const, label: lang === 'en' ? '3. Terms' : '3. Koşullar' },
                { s: 4 as const, label: lang === 'en' ? '4. Sign' : '4. Onay' },
              ].map((st) => (
                <button
                  key={st.s}
                  type="button"
                  onClick={() => setWizardStep(st.s)}
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border text-center transition-colors ${
                    wizardStep === st.s
                      ? 'bg-purple-500 text-white border-purple-400'
                      : wizardStep > st.s
                        ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
                        : 'bg-[#0b1220] text-slate-400 border-slate-800'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {wizardStep === 1 && (
              <PanelCard className="p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-purple-300">
                  {lang === 'en' ? 'Choose Organization Pact Type' : 'Tarikat / Örgüt Anlaşma Türünü Seç'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ORG_NEW_AGREEMENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => {
                        setOrgAgType(opt.type);
                        setDurationYears(opt.defaultYears);
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        orgAgType === opt.type
                          ? 'bg-purple-500/20 border-purple-400 text-purple-100'
                          : 'bg-[#0b1220] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-semibold text-[11px]">{lang === 'en' ? opt.labelEN : opt.labelTR}</div>
                      <div className="text-[9.5px] text-slate-400 mt-1 leading-snug">
                        {lang === 'en' ? opt.descEN : opt.descTR}
                      </div>
                    </button>
                  ))}
                </div>
                <div className="flex justify-end pt-1">
                  <ActionButton variant="primary" onClick={() => setWizardStep(2)}>
                    {t('agWizardNext')} <ArrowRight className="w-3.5 h-3.5" />
                  </ActionButton>
                </div>
              </PanelCard>
            )}

            {wizardStep === 2 && (
              <PanelCard className="p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-purple-300">
                  {lang === 'en' ? 'Select Partner Organization / Sect' : 'Muhatap Tarikat / Örgüt Seç'}
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={partnerSearch}
                    onChange={(e) => setPartnerSearch(e.target.value)}
                    placeholder={lang === 'en' ? 'Search organization...' : 'Örgüt veya tarikat ara...'}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0b1220] border border-slate-800 text-slate-100 text-[11px]"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                  {orgPartnerList.length === 0 ? (
                    <div className="text-[11px] text-slate-400 text-center py-4">
                      {lang === 'en' ? 'No matching organizations found.' : 'Uygun örgüt/tarikat bulunamadı.'}
                    </div>
                  ) : (
                    orgPartnerList.slice(0, 60).map((g) => {
                      const rel = state.statelessOrg?.orgRelations?.[g.id];
                      const sc = rel?.score ?? 5;
                      const st = rel?.status ?? 'neutral';
                      const selected = activeOrgPartnerId === g.id;
                      const stLabel =
                        st === 'ally'
                          ? lang === 'en' ? 'Ally' : 'Müttefik'
                          : st === 'pact'
                          ? lang === 'en' ? 'Pact' : 'Pakt'
                          : st === 'rival'
                          ? lang === 'en' ? 'Rival' : 'Rakip'
                          : lang === 'en' ? 'Neutral' : 'Nötr';
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setOrgPartnerId(g.id)}
                          className={`w-full px-3 py-2 rounded-lg border flex items-center justify-between gap-2 text-left transition-colors ${
                            selected
                              ? 'bg-purple-500/20 border-purple-400 text-slate-100'
                              : 'bg-[#0b1220] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[11px] truncate">{g.name}</div>
                            <div className="text-[9.5px] text-slate-400">{stLabel}</div>
                          </div>
                          <span className={`font-mono-num text-[10px] shrink-0 ${sc >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {sc >= 0 ? '+' : ''}{Math.round(sc)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="flex justify-between pt-1">
                  <ActionButton variant="secondary" onClick={() => setWizardStep(1)}>
                    <ArrowLeft className="w-3.5 h-3.5" /> {t('agWizardPrev')}
                  </ActionButton>
                  <ActionButton variant="primary" disabled={!activeOrgPartner} onClick={() => setWizardStep(3)}>
                    {t('agWizardNext')} <ArrowRight className="w-3.5 h-3.5" />
                  </ActionButton>
                </div>
              </PanelCard>
            )}

            {wizardStep === 3 && (
              <PanelCard className="p-3.5 space-y-3">
                <div className="text-xs font-semibold text-purple-300">
                  {lang === 'en' ? 'Pact Duration & Entry' : 'Anlaşma Süresi & Katılım'}
                </div>
                <div className="p-2.5 rounded-lg bg-[#0b1220] border border-purple-500/30 text-[10.5px] text-slate-300 leading-relaxed">
                  <div className="font-semibold text-purple-200 mb-0.5">
                    {lang === 'en' ? activeOrgOption.labelEN : activeOrgOption.labelTR}
                  </div>
                  {lang === 'en' ? activeOrgOption.descEN : activeOrgOption.descTR}
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    {lang === 'en' ? 'Duration' : 'Süre'}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 3, 5, 10].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setDurationYears(yr)}
                        className={`py-1.5 rounded-lg font-mono-num font-semibold border ${
                          durationYears === yr
                            ? 'bg-purple-500 text-white border-purple-400'
                            : 'bg-[#0b1220] border-slate-800 text-slate-300'
                        }`}
                      >
                        {yr} {lang === 'en' ? 'Yr' : 'Yıl'}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#0b1220] border border-slate-800 cursor-pointer hover:border-emerald-500/50 transition-colors">
                  <input
                    type="checkbox"
                    checked={openToJoin}
                    onChange={(e) => setOpenToJoin(e.target.checked)}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <div className="text-[11px]">
                    <div className="font-semibold text-slate-100">
                      {lang === 'en' ? 'Open to other organizations' : 'Diğer örgüt/tarikatların katılımına aç'}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {lang === 'en'
                        ? 'Appears in World → Joinable for underground factions.'
                        : 'Dünya → Katılınabilir sekmesinde diğer örgütlere açık olarak listelenir.'}
                    </div>
                  </div>
                </label>
                <div className="flex justify-between pt-1">
                  <ActionButton variant="secondary" onClick={() => setWizardStep(2)}>
                    <ArrowLeft className="w-3.5 h-3.5" /> {t('agWizardPrev')}
                  </ActionButton>
                  <ActionButton variant="primary" onClick={() => setWizardStep(4)}>
                    {t('agWizardNext')} <ArrowRight className="w-3.5 h-3.5" />
                  </ActionButton>
                </div>
              </PanelCard>
            )}

            {wizardStep === 4 && activeOrgPartner && (
              <PanelCard className="p-3.5 space-y-3">
                <div className="text-xs font-semibold text-purple-300">
                  {lang === 'en' ? 'Confirm Underground Pact' : 'Örgüt Anlaşmasını Onayla'}
                </div>
                <div className="p-3 rounded-lg bg-[#0b1220] border border-slate-800 space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">{lang === 'en' ? 'Type' : 'Tür'}</span>
                    <span className="font-semibold text-purple-200">{lang === 'en' ? activeOrgOption.labelEN : activeOrgOption.labelTR}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{lang === 'en' ? 'Partner' : 'Muhatap Örgüt'}</span>
                    <span className="font-semibold text-slate-100">{activeOrgPartner.name}</span>
                  </div>
                  <div className="flex justify-between font-mono-num">
                    <span className="text-slate-400">{lang === 'en' ? 'Duration' : 'Süre'}</span>
                    <span className="text-amber-300">{durationYears} {lang === 'en' ? 'Yr' : 'Yıl'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{lang === 'en' ? 'Open to Join' : 'Diğer Örgütlere Açık'}</span>
                    <span className={`font-semibold ${openToJoin ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {openToJoin ? (lang === 'en' ? 'Yes' : 'Açık') : (lang === 'en' ? 'No' : 'Kapalı')}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between gap-2">
                  <ActionButton variant="secondary" onClick={() => setWizardStep(3)}>
                    <ArrowLeft className="w-3.5 h-3.5" /> {t('agWizardPrev')}
                  </ActionButton>
                  <ActionButton
                    variant="primary"
                    className="flex-1"
                    onClick={() =>
                      runAction((d) => {
                        const res = proposeNewOrgAgreement(d, {
                          partnerOrgId: activeOrgPartner.id,
                          type: orgAgType,
                          durationYears,
                          openToJoin,
                        });
                        if (res.ok) {
                          setWizardStep(1);
                          setSubTab('active');
                        }
                        return res.msg;
                      })
                    }
                  >
                    {lang === 'en' ? 'Propose Pact' : 'Örgüt Anlaşmasını İmzala'}
                  </ActionButton>
                </div>
              </PanelCard>
            )}
          </div>
        )}

        {subTab === 'new' && !isOrgPlayer && (
          <div className="space-y-3">
            {/* Step Progress Bar */}
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { s: 1 as const, label: t('agWizardStep1') },
                { s: 2 as const, label: t('agWizardStep2') },
                { s: 3 as const, label: t('agWizardStep3') },
                { s: 4 as const, label: t('agWizardStep4') },
              ].map((st) => (
                <button
                  key={st.s}
                  type="button"
                  onClick={() => setWizardStep(st.s)}
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border text-center transition-colors ${
                    wizardStep === st.s
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : wizardStep > st.s
                        ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
                        : 'bg-[#0b1220] text-slate-400 border-slate-800'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {wizardStep === 1 && (
              <PanelCard className="p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-amber-300">{t('agWizardStep1')}</div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(AGREEMENT_TYPE_LABELS) as AgreementType[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setAgType(k);
                        setOpenToJoin(isMultilateralAgreementType(k));
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        agType === k
                          ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                          : 'bg-[#0b1220] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-semibold text-[11px]">{typeLabel(k)}</div>
                      {isMultilateralAgreementType(k) && (
                        <div className="text-[9px] text-slate-400 mt-0.5">
                          {lang === 'en' ? 'Supports multiple nations' : 'Çok uluslu ittifak destekler'}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end pt-1">
                  <ActionButton variant="primary" onClick={() => setWizardStep(2)}>
                    {t('agWizardNext')} <ArrowRight className="w-3.5 h-3.5" />
                  </ActionButton>
                </div>
              </PanelCard>
            )}

            {wizardStep === 2 && (
              <PanelCard className="p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-amber-300">{t('agWizardStep2')}</div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={partnerSearch}
                    onChange={(e) => setPartnerSearch(e.target.value)}
                    placeholder={t('searchCountry')}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0b1220] border border-slate-800 text-slate-100 text-[11px]"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                  {wizardPartners.slice(0, 60).map((c) => {
                    const rel = playerC.relations[c.id];
                    const selected = partnerId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setPartnerId(c.id)}
                        className={`w-full px-3 py-2 rounded-lg border flex items-center justify-between gap-2 text-left transition-colors ${
                          selected
                            ? 'bg-amber-500/15 border-amber-400 text-slate-100'
                            : 'bg-[#0b1220] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-mono-num text-[10px] text-slate-400 mr-1.5">#{c.globalRank}</span>
                          <span className="font-semibold text-[11px]">{getCountryNameIntl(c, lang)}</span>
                        </div>
                        <span
                          className={`font-mono-num text-[10px] ${
                            (rel?.score ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {(rel?.score ?? 0) >= 0 ? '+' : ''}
                          {Math.round(rel?.score ?? 0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-between pt-1">
                  <ActionButton variant="secondary" onClick={() => setWizardStep(1)}>
                    <ArrowLeft className="w-3.5 h-3.5" /> {t('agWizardPrev')}
                  </ActionButton>
                  <ActionButton variant="primary" onClick={() => setWizardStep(3)}>
                    {t('agWizardNext')} <ArrowRight className="w-3.5 h-3.5" />
                  </ActionButton>
                </div>
              </PanelCard>
            )}

            {wizardStep === 3 && (
              <PanelCard className="p-3.5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">{t('agWizardStep3')}</div>

                {isResourceAgreement && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Kaynak</label>
                        <select
                          value={resource}
                          onChange={(e) => setResource(e.target.value as Exclude<ResourceType, 'industry'>)}
                          className="w-full bg-[#0b1220] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
                        >
                          {RESOURCES.map((r) => {
                            const cap = getCountryCommodityTradeCapacity(state, tradeExporterId, r.id as MarketCommodityId);
                            return (
                              <option key={r.id} value={r.id} disabled={cap.availableSurplus <= 0}>
                                {r.labelTR} {cap.availableSurplus > 0 ? `(${t('agMaxLimit')}: ${cap.availableSurplus}/ay)` : '(Yok)'}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">
                          Aylık Miktar ({t('agMaxLimit')}: {selectedResCapacity?.availableSurplus || 0})
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={Math.max(5, selectedResCapacity?.availableSurplus || 160)}
                          value={amountPerMonth}
                          onChange={(e) => setAmountPerMonth(Math.max(5, Math.min(160, Number(e.target.value) || 5)))}
                          className="w-full bg-[#0b1220] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 font-mono-num"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Fiyatlandırma</label>
                        <select
                          value={pricingMode}
                          onChange={(e) => setPricingMode(e.target.value as 'fixed' | 'floating')}
                          className="w-full bg-[#0b1220] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
                        >
                          <option value="fixed">Sabit (${estUnitUsd}/br)</option>
                          <option value="floating">Endeksli</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Para Birimi</label>
                        <select
                          value={settlementCurrency}
                          onChange={(e) => setSettlementCurrency(e.target.value as 'USD' | 'EUR' | 'SELLER' | 'BUYER')}
                          className="w-full bg-[#0b1220] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
                        >
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                          <option value="SELLER">Satıcı Birimi</option>
                          <option value="BUYER">Alıcı Birimi</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {agType === 'barter' && (
                  <div className="p-2.5 rounded-lg bg-[#0b1220] border border-slate-800 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                      <ArrowLeftRight className="w-3.5 h-3.5" /> Parasal Ödemesiz Mal Takası
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Verilecek Kaynak</label>
                        <select
                          value={barterGiveRes}
                          onChange={(e) => setBarterGiveRes(e.target.value as Exclude<ResourceType, 'industry'>)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-slate-100"
                        >
                          {RESOURCES.map((r) => (
                            <option key={r.id} value={r.id}>{r.labelTR}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Miktar/ay</label>
                        <input
                          type="number"
                          min={5}
                          max={160}
                          value={barterGiveAmt}
                          onChange={(e) => setBarterGiveAmt(Math.max(5, Number(e.target.value) || 5))}
                          className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 font-mono-num text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Alınacak Kaynak</label>
                        <select
                          value={barterTakeRes}
                          onChange={(e) => setBarterTakeRes(e.target.value as Exclude<ResourceType, 'industry'>)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-slate-100"
                        >
                          {RESOURCES.map((r) => (
                            <option key={r.id} value={r.id}>{r.labelTR}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Miktar/ay</label>
                        <input
                          type="number"
                          min={5}
                          max={160}
                          value={barterTakeAmt}
                          onChange={(e) => setBarterTakeAmt(Math.max(5, Number(e.target.value) || 5))}
                          className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1 font-mono-num text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {agType === 'water_sharing' && (
                  <div className="space-y-2">
                    <select
                      value={riverBasin}
                      onChange={(e) => setRiverBasin(e.target.value as RiverBasinId)}
                      className="w-full bg-[#0b1220] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
                    >
                      {BASINS.map((b) => (
                        <option key={b.id} value={b.id}>{b.labelTR}</option>
                      ))}
                    </select>
                    <div>
                      <label className="text-[10px] text-slate-400 block">Akış Kotası: %{waterQuotaPct}</label>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        step={5}
                        value={waterQuotaPct}
                        onChange={(e) => setWaterQuotaPct(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                  </div>
                )}

                {agType === 'transit_rights' && (
                  <select
                    value={selectedStrait}
                    onChange={(e) => setSelectedStrait(e.target.value as StrategicStraitId)}
                    className="w-full bg-[#0b1220] border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
                  >
                    {STRATEGIC_STRAITS.map((s) => (
                      <option key={s.id} value={s.id}>{s.nameTR}</option>
                    ))}
                  </select>
                )}

                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Sözleşme Süresi</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 3, 5, 10].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setDurationYears(yr)}
                        className={`py-1.5 rounded-lg font-mono-num font-semibold border ${
                          durationYears === yr
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0b1220] border-slate-800 text-slate-300'
                        }`}
                      >
                        {yr} Yıl
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#0b1220] border border-slate-800 cursor-pointer hover:border-emerald-500/50 transition-colors">
                  <input
                    type="checkbox"
                    checked={openToJoin}
                    onChange={(e) => setOpenToJoin(e.target.checked)}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <div className="text-[11px]">
                    <div className="font-semibold text-slate-100">{t('agOpenToggleLabel')}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {lang === 'en'
                        ? 'Appears in World Treaties → Joinable so AI and player nations can join.'
                        : 'Dünyadaki Anlaşmalar → Katılınabilir listesinde görünür; oyuncu ve yapay zeka katılabilir.'}
                    </div>
                  </div>
                </label>

                {supplyBlockedMsg && (
                  <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px]">
                    {supplyBlockedMsg}
                  </div>
                )}

                <div className="flex justify-between pt-1">
                  <ActionButton variant="secondary" onClick={() => setWizardStep(2)}>
                    <ArrowLeft className="w-3.5 h-3.5" /> {t('agWizardPrev')}
                  </ActionButton>
                  <ActionButton variant="primary" onClick={() => setWizardStep(4)}>
                    {t('agWizardNext')} <ArrowRight className="w-3.5 h-3.5" />
                  </ActionButton>
                </div>
              </PanelCard>
            )}

            {wizardStep === 4 && selectedPartner && (
              <PanelCard className="p-3.5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">{t('agWizardStep4')}</div>
                <div className="p-3 rounded-lg bg-[#0b1220] border border-slate-800 space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Tür</span>
                    <span className="font-semibold text-slate-100">{typeLabel(agType)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{lang === 'en' ? 'Open to Join' : 'Diğer Ülkeler Katılımı'}</span>
                    <span className={`font-semibold ${openToJoin ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {openToJoin ? (lang === 'en' ? 'Open' : 'Açık') : (lang === 'en' ? 'Closed' : 'Kapalı')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Muhatap</span>
                    <span className="font-semibold text-slate-100">{getCountryNameIntl(selectedPartner, lang)}</span>
                  </div>
                  <div className="flex justify-between font-mono-num">
                    <span className="text-slate-400">Süre</span>
                    <span className="text-amber-300">{durationYears} Yıl</span>
                  </div>
                  {isResourceAgreement && (
                    <div className="flex justify-between font-mono-num">
                      <span className="text-slate-400">Aylık Hacim</span>
                      <span className="text-emerald-300">{formatDualCurrencyPreview(estUsdTotal, playerC, lang)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-1.5 border-t border-slate-800">
                    <span className="text-slate-400">{t('agPartnerAcceptance')}</span>
                    <StatusBadge tone={estimatedAcceptOdds >= 60 ? 'success' : estimatedAcceptOdds >= 30 ? 'warning' : 'danger'}>
                      %{estimatedAcceptOdds}
                    </StatusBadge>
                  </div>
                </div>

                {supplyBlockedMsg && (
                  <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px]">
                    {supplyBlockedMsg}
                  </div>
                )}

                <div className="flex justify-between gap-2">
                  <ActionButton variant="secondary" onClick={() => setWizardStep(3)}>
                    <ArrowLeft className="w-3.5 h-3.5" /> {t('agWizardPrev')}
                  </ActionButton>
                  <ActionButton
                    variant="primary"
                    className="flex-1"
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
                          openToJoin,
                        });
                        if (res.ok) {
                          setWizardStep(1);
                          setSubTab('active');
                        }
                        return res.msg;
                      })
                    }
                  >
                    {t('agWizardSubmit')}
                  </ActionButton>
                </div>
              </PanelCard>
            )}
          </div>
        )}

        {/* === PROPOSALS / OFFERS TAB === */}
        {subTab === 'proposals' && (
          <div className="space-y-2.5">
            {myProposals.length === 0 ? (
              <PanelCard className="p-6 text-center text-slate-400">{t('agEmptyOffers')}</PanelCard>
            ) : (
              myProposals.map(renderProposalCard)
            )}
          </div>
        )}

        {/* === HISTORY TIMELINE TAB === */}
        {subTab === 'history' && (
          <div className="space-y-2">
            {myHistory.length === 0 ? (
              <PanelCard className="p-6 text-center text-slate-400">{t('agEmptyHistory')}</PanelCard>
            ) : (
              <div className="relative pl-4 border-l border-slate-800 space-y-2.5">
                {myHistory.map((h) => {
                  const sm = statusMeta[h.status] || statusMeta.expired;
                  return (
                    <PanelCard key={h.id} className="p-3 relative">
                      <span className="w-2 h-2 rounded-full bg-amber-400 absolute -left-[21px] top-4 ring-4 ring-[#0f172a]" />
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">{h.summaryTR}</div>
                          <div className="text-[11px] text-slate-400">{h.endReasonTR}</div>
                        </div>
                        <StatusBadge tone={sm.tone}>{sm.label}</StatusBadge>
                      </div>
                    </PanelCard>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* === SLIDE-OVER DETAIL DRAWER === */}
      {selectedAgreement && (
        <div className="absolute inset-0 bg-[#0f172a] z-20 flex flex-col">
          <div className="px-4 py-3 bg-[#131c31] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <ActionButton size="xs" variant="ghost" onClick={() => setSelectedAgreementId(null)}>
              <ArrowLeft className="w-3.5 h-3.5" /> {t('back')}
            </ActionButton>
            <div className="font-semibold text-xs text-amber-300 truncate">{selectedAgreement.titleTR}</div>
            <button
              type="button"
              onClick={() => setSelectedAgreementId(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <PanelCard className="p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-[11px]">Durum</span>
                <StatusBadge tone={(statusMeta[selectedAgreement.status] || statusMeta.active).tone}>
                  {(statusMeta[selectedAgreement.status] || statusMeta.active).label}
                </StatusBadge>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{selectedAgreement.detailsTR}</p>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 font-mono-num text-[11px]">
                <div>
                  <span className="text-slate-400 block text-[10px]">Kalan Süre</span>
                  <b className="text-amber-300">
                    {selectedAgreement.remainingMonths} / {selectedAgreement.durationMonths} ay
                  </b>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Ödeme Birimi</span>
                  <b className="text-slate-100">{selectedAgreement.settlementCode || selectedAgreement.settlementCurrency || 'USD'}</b>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-300 font-semibold">
                    {t('agMembersLabel')} ({getAgreementMembers(selectedAgreement).length}/{selectedAgreement.maxMembers || 16})
                  </span>
                  <ActionButton
                    size="xs"
                    variant="secondary"
                    onClick={() => runAction((d) => toggleAgreementOpenToJoin(d, playerC.id, selectedAgreement.id).msg)}
                  >
                    {selectedAgreement.openToJoin
                      ? (lang === 'en' ? 'Close Entry' : 'Yeni Katılıma Kapat')
                      : (lang === 'en' ? 'Open Entry' : 'Diğer Ülkelere Aç')}
                  </ActionButton>
                </div>

                {/* Member list with expulsion vote controls */}
                {(() => {
                  const members = getAgreementMembers(selectedAgreement);
                  const canExpel = members.length > 2;
                  const inviteCandidates = partners.filter((c) => !members.includes(c.id));
                  const activeInviteId = inviteTargetId && !members.includes(inviteTargetId)
                    ? inviteTargetId
                    : inviteCandidates[0]?.id || '';
                  return (
                    <>
                      <div className="max-h-44 overflow-y-auto divide-y divide-slate-800/70 rounded-lg bg-[#0b1220] border border-slate-800">
                        {members.map((mId) => {
                          const mc = state.countries[mId];
                          const isMe = mId === playerC.id;
                          const ev = selectedAgreement.expulsionVotes?.[mId];
                          return (
                            <div key={mId} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10.5px]">
                              <div className="min-w-0">
                                <div className="text-slate-100 font-medium truncate">
                                  {mc ? getCountryNameIntl(mc, lang) : mId}
                                  {isMe && <span className="ml-1.5 text-[9.5px] text-amber-300">{lang === 'en' ? '(You)' : '(Siz)'}</span>}
                                </div>
                                {ev && (
                                  <div className="text-[9.5px] font-mono-num text-rose-300 mt-0.5">
                                    {lang === 'en'
                                      ? `Expel vote: ${ev.yesVotes.length}/${ev.requiredVotes} Yes · ${ev.noVotes.length} No`
                                      : `İhraç oylaması: ${ev.yesVotes.length}/${ev.requiredVotes} Evet · ${ev.noVotes.length} Hayır`}
                                  </div>
                                )}
                              </div>
                              {!isMe && canExpel && (
                                ev ? (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => runAction((d) => voteAgreementExpulsion(d, playerC.id, selectedAgreement.id, mId, true).msg)}
                                      className="px-1.5 py-0.5 rounded bg-rose-700 hover:bg-rose-600 text-white text-[9.5px] font-semibold"
                                    >
                                      {lang === 'en' ? 'Expel' : 'Evet'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => runAction((d) => voteAgreementExpulsion(d, playerC.id, selectedAgreement.id, mId, false).msg)}
                                      className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 text-[9.5px] font-semibold"
                                    >
                                      {lang === 'en' ? 'Keep' : 'Hayır'}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => runAction((d) => proposeAgreementExpulsion(d, playerC.id, selectedAgreement.id, mId).msg)}
                                    className="px-2 py-0.5 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-[9.5px] font-semibold shrink-0 transition"
                                  >
                                    {lang === 'en' ? 'Vote Expel' : 'Atma Oyu'}
                                  </button>
                                )
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Invite new country to active agreement */}
                      {inviteCandidates.length > 0 && (
                        <div className="pt-1 flex items-center gap-1.5">
                          <select
                            value={activeInviteId}
                            onChange={(e) => setInviteTargetId(e.target.value)}
                            className="flex-1 min-w-0 bg-[#0b1220] border border-slate-700 rounded-lg px-2 py-1.5 text-[10.5px] text-slate-100 outline-none"
                          >
                            {inviteCandidates.slice(0, 80).map((ic) => (
                              <option key={ic.id} value={ic.id}>
                                #{ic.globalRank} {getCountryNameIntl(ic, lang)}
                              </option>
                            ))}
                          </select>
                          <ActionButton
                            size="xs"
                            variant="success"
                            onClick={() =>
                              activeInviteId &&
                              runAction((d) => inviteCountryToAgreement(d, playerC.id, selectedAgreement.id, activeInviteId).msg)
                            }
                          >
                            <Plus className="w-3 h-3" /> {lang === 'en' ? 'Invite' : 'Katılım Teklif Et'}
                          </ActionButton>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </PanelCard>

            {/* 6-Month Delivery / Cashflow SVG Chart */}
            <PanelCard className="p-3.5 space-y-2">
              <div className="text-[11px] font-semibold text-slate-300">{t('agDeliveryChart')}</div>
              {(() => {
                const monthly = Math.abs(
                  estimateAgreementMonthlyUsd(
                    selectedAgreement,
                    playerC.id,
                    state.globalOilPrice || 78,
                    state.globalFoodPrice || 28
                  )
                ) || 500;
                const bars = [0.88, 0.94, 1.0, 0.96, 1.04, 1.0].map((m, idx) => ({
                  label: `A-${5 - idx}`,
                  val: Math.round(monthly * m),
                }));
                const maxV = Math.max(...bars.map((b) => b.val), 1);
                return (
                  <svg viewBox="0 0 280 76" className="w-full h-20">
                    {bars.map((b, i) => {
                      const h = Math.max(8, Math.round((b.val / maxV) * 44));
                      const x = 10 + i * 45;
                      const y = 54 - h;
                      return (
                        <g key={b.label}>
                          <rect x={x} y={y} width="26" height={h} rx="4" fill="#f59e0b" fillOpacity="0.82" />
                          <text x={x + 13} y="69" textAnchor="middle" fill="#94a3b8" fontSize="9">
                            {b.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </PanelCard>

            {/* Partner Diplomatic Status & Quick Actions */}
            <PanelCard className="p-3.5 space-y-2">
              <div className="text-[11px] font-semibold text-slate-300">İkili Diplomatik Durum</div>
              <DiplomacyActionsBar
                state={state}
                targetCountryId={
                  selectedAgreement.fromCountryId === playerC.id
                    ? selectedAgreement.toCountryId
                    : selectedAgreement.fromCountryId
                }
                context="agreements"
                lang={lang}
                compact
                mutate={mutate}
                onOpenPeace={onOpenPeace}
                onRequestWarModal={onRequestWarModal}
              />
            </PanelCard>

            {/* Early Termination Confirmation Box */}
            <PanelCard className="p-3.5 border-rose-500/30 space-y-2">
              <div className="flex items-center gap-1.5 text-rose-300 font-semibold text-xs">
                <ShieldAlert className="w-4 h-4" />
                <span>{t('agConfirmTerminate')}</span>
              </div>
              <ActionButton
                variant="danger"
                className="w-full"
                onClick={() =>
                  runAction((d) => {
                    const res = terminateAgreement(d, playerC.id, selectedAgreement.id);
                    setSelectedAgreementId(null);
                    return res.msg;
                  })
                }
              >
                {t('agTerminateBtn')}
              </ActionButton>
            </PanelCard>
          </div>
        </div>
      )}
    </aside>
  );
};
