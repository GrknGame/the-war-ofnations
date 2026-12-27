import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Crown,
  Crosshair,
  Flame,
  HandCoins,
  Handshake,
  HeartHandshake,
  Lock,
  MapPin,
  Package,
  Plus,
  Scale,
  ShieldAlert,
  Sparkles,
  Swords,
  TrendingDown,
  TrendingUp,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { GameState, GovernmentType, Language } from '../types/game';
import { GOVERNMENTS, RELIGIONS } from '../data/factionsAndLore';
import {
  BROKER_CATALOG,
  ORG_BACKCHANNEL_CATALOG,
  ORG_COVERT_OPS_CATALOG,
  ORG_DOCTRINES,
  ORG_EDICTS_CATALOG,
  ORG_EQUIPMENT_CATALOG,
  ORG_LIGHT_UNIT_SPECS,
  ORG_MIN_RECRUIT_LOCAL_POWER,
  ORG_OUTREACH_ACTIONS,
  ORG_PROXY_MISSIONS,
  ORG_TRAITS_CATALOG,
  ORG_UNIT_GEAR_REQ,
  ORG_UPRISING_MIN_POWER,
  ORG_UPRISING_MIN_RECOGNITION,
  OrgDoctrineId,
  OrgEdictGroup,
  SMUGGLING_ROUTE_CATALOG,
  SUPPLY_SITE_CATALOG,
  SupplySiteKind,
  computeOrgCombatManpower,
  computeOrgLedger,
  ensureOrgDiplomacyInitialized,
  ensureWorldTerrorIncidents,
  foundNationFromOrg,
  getCenterPricingForProvince,
  getCenterSetupDays,
  getControlledProvsForOrg,
  getEdictProsCons,
  getMainHqCostAndDays,
  getOrgDoctrine,
  getProvinceOrgLocalPower,
  getProvinceRivalFriction,
  isDesignatedTerrorByCountry,
  orgAssignRoutePartner,
  orgAssignSupplyPartner,
  orgBackchannelContact,
  orgBuildMainHq,
  orgBuyEquipment,
  orgBuyOutCenter,
  orgCenterLocalAction,
  orgCharityCampaign,
  orgClaimTerrorIncident,
  orgCloseSmugglingRoute,
  orgCloseSupplySite,
  orgCollectDues,
  orgCovertOp,
  orgEstablishCenter,
  orgExecuteProxyMission,
  orgExpandCells,
  orgFundraise,
  orgGiftGroup,
  orgInterveneAndSeize,
  orgLaunchUprising,
  orgMeetGroup,
  orgOpenSmugglingRoute,
  orgOpenSupplySite,
  orgOutreachAction,
  orgRecruitUnitAtCenter,
  orgReinforceFront,
  orgRelocateLeaderToHq,
  orgRequestGroupSupport,
  orgSetDuesRate,
  orgSetGroupRelation,
  orgToggleBroker,
  orgToggleEdict,
  orgUpdateProfile,
  orgUpgradeMainHq,
  orgUpgradeSmugglingRoute,
  orgUpgradeSupplySite,
} from '../engine/statelessOrg';

export const ORG_COLOR_SWATCHES = [
  '#a855f7',
  '#e11d48',
  '#10b981',
  '#f59e0b',
  '#0ea5e9',
  '#ef4444',
  '#14b8a6',
  '#6366f1',
];

function cloneDraftForOrg(state: GameState): GameState {
  const org = state.statelessOrg;
  const draft: GameState = {
    ...state,
    countries: { ...state.countries },
    provinces: { ...state.provinces },
    characters: { ...state.characters },
    armies: { ...state.armies },
    wars: { ...state.wars },
    armedGroups: state.armedGroups
      ? Object.fromEntries(Object.entries(state.armedGroups).map(([k, v]) => [k, { ...v }]))
      : undefined,
    news: [...state.news],
    historyLog: [...state.historyLog],
    statelessOrg: org
      ? {
          ...org,
          baseProvinceIds: [...(org.baseProvinceIds || [])],
          baseDetails: org.baseDetails
            ? Object.fromEntries(Object.entries(org.baseDetails).map(([k, v]) => [k, { ...v }]))
            : undefined,
          mainHqProvinceIds: [...(org.mainHqProvinceIds || [])],
          mainHqDetails: org.mainHqDetails
            ? Object.fromEntries(Object.entries(org.mainHqDetails).map(([k, v]) => [k, { ...v }]))
            : undefined,
          equipmentStock: org.equipmentStock ? { ...org.equipmentStock } : undefined,
          edicts: org.edicts ? { ...org.edicts } : undefined,
          lastOutreachDay: org.lastOutreachDay ? { ...org.lastOutreachDay } : undefined,
          orgRelations: org.orgRelations
            ? Object.fromEntries(Object.entries(org.orgRelations).map(([k, v]) => [k, { ...v }]))
            : undefined,
          smugglingRoutes: org.smugglingRoutes ? org.smugglingRoutes.map((r) => ({ ...r })) : undefined,
          supplySites: org.supplySites ? org.supplySites.map((s) => ({ ...s })) : undefined,
          brokers: org.brokers ? org.brokers.map((b) => ({ ...b })) : undefined,
          backchannelCooldownDay: org.backchannelCooldownDay ? { ...org.backchannelCooldownDay } : undefined,
          rivalryEventsLog: org.rivalryEventsLog ? org.rivalryEventsLog.map((e) => ({ ...e })) : undefined,
          orgTraits: org.orgTraits ? [...org.orgTraits] : undefined,
          lastCovertDay: org.lastCovertDay ? { ...org.lastCovertDay } : undefined,
          ledgerHistory: org.ledgerHistory ? org.ledgerHistory.map((h) => ({ ...h })) : undefined,
          lastLedger: org.lastLedger
            ? {
                ...org.lastLedger,
                income: { ...org.lastLedger.income },
                expense: { ...org.lastLedger.expense },
              }
            : undefined,
          actionLog: [...org.actionLog],
        }
      : undefined,
  };
  if (org && draft.countries[org.orgId]) {
    draft.countries[org.orgId] = {
      ...draft.countries[org.orgId],
      economy: { ...draft.countries[org.orgId].economy },
      relations: { ...draft.countries[org.orgId].relations },
    };
  }
  if (org && draft.countries[org.hostCountryId]) {
    draft.countries[org.hostCountryId] = { ...draft.countries[org.hostCountryId] };
  }
  if (org?.targetProvinceId != null && draft.provinces[org.targetProvinceId]) {
    draft.provinces[org.targetProvinceId] = { ...draft.provinces[org.targetProvinceId] };
  }
  return draft;
}

export type OrgPanelTab = 'overview' | 'profile' | 'centers' | 'edicts' | 'relations' | 'covert';

interface StatelessOrgPanelProps {
  state: GameState;
  lang: Language;
  onUpdateState: (next: GameState) => void;
  onClose?: () => void;
  onFocusProvince?: (provId: number) => void;
  onOpenFoundModal: () => void;
  initialTab?: OrgPanelTab;
}

export const StatelessOrgPanel: React.FC<StatelessOrgPanelProps> = ({
  state,
  lang,
  onUpdateState,
  onClose,
  onFocusProvince,
  onOpenFoundModal,
  initialTab,
}) => {
  const isEn = lang === 'en';
  const org = state.statelessOrg;
  const [subTab, setSubTab] = useState<OrgPanelTab>(initialTab || 'overview');
  const [edictGroup, setEdictGroup] = useState<OrgEdictGroup>('men');
  const [edictKindFilter, setEdictKindFilter] = useState<'all' | 'rule' | 'ban'>('all');
  const [ownershipMode, setOwnershipMode] = useState<'rent' | 'own'>('rent');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [newCenterProvId, setNewCenterProvId] = useState<string>('');
  const [targetGroupId, setTargetGroupId] = useState<string>('');
  const [supplyProvId, setSupplyProvId] = useState<string>('');
  const [supplyKind, setSupplyKind] = useState<SupplySiteKind>('farm_front');
  const [backchannelCountryId, setBackchannelCountryId] = useState<string>('');
  const [proxySponsorId, setProxySponsorId] = useState<string>('');
  const [proxyTargetId, setProxyTargetId] = useState<string>('');

  useEffect(() => {
    if (initialTab) setSubTab(initialTab);
  }, [initialTab]);

  // Editable profile draft fields
  const [profName, setProfName] = useState(org?.name || '');
  const [profBio, setProfBio] = useState(org?.bio || '');
  const [profDoctrine, setProfDoctrine] = useState<OrgDoctrineId>(org?.doctrine || 'orthodox');
  const [profReligionId, setProfReligionId] = useState(org?.religionId || RELIGIONS[0]?.id || 'islam');
  const [profColor, setProfColor] = useState(org?.color || '#a855f7');

  useEffect(() => {
    if (!org) return;
    setProfName(org.name);
    setProfBio(org.bio || '');
    setProfDoctrine(org.doctrine || (org.groupKind === 'org' ? 'militant' : 'orthodox'));
    setProfReligionId(org.religionId || state.countries[org.orgId]?.religionId || RELIGIONS[0]?.id || 'islam');
    setProfColor(org.color || '#a855f7');
  }, [org?.name, org?.bio, org?.doctrine, org?.religionId, org?.color, subTab]);

  // Ensure world org diplomacy catalog & terror incidents are ready when opening relations or covert tab
  useEffect(() => {
    if ((subTab === 'relations' || subTab === 'covert') && org?.active) {
      const needGroups =
        !state.armedGroups ||
        Object.keys(state.armedGroups).length === 0 ||
        !org.orgRelations ||
        Object.keys(org.orgRelations).length === 0;
      const needIncidents =
        subTab === 'covert' && (!org.worldTerrorIncidents || org.worldTerrorIncidents.length < 3);
      if (needGroups || needIncidents) {
        const draft = cloneDraftForOrg(state);
        if (needGroups) ensureOrgDiplomacyInitialized(draft);
        if (needIncidents) ensureWorldTerrorIncidents(draft);
        onUpdateState(draft);
      }
    }
  }, [subTab]);

  const hostProvsWithoutCenter = useMemo(() => {
    if (!org) return [];
    const baseSet = new Set(org.baseProvinceIds || []);
    return Object.values(state.provinces)
      .filter((p) => p.owner === org.hostCountryId && !baseSet.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [state.provinces, org]);

  const worldGroups = useMemo(() => {
    return Object.values(state.armedGroups || {}).slice(0, 12);
  }, [state.armedGroups]);

  const alliedGroups = useMemo(() => {
    if (!org) return [];
    return worldGroups.filter((g) => org.orgRelations?.[g.id]?.status === 'ally');
  }, [worldGroups, org]);

  const supplyCandidateProvs = useMemo(() => {
    if (!org) return [];
    return Object.values(state.provinces)
      .filter((p) => p.owner === org.hostCountryId || (org.baseProvinceIds || []).includes(p.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [state.provinces, org]);

  const backchannelStates = useMemo(() => {
    if (!org) return [];
    const list = Object.values(state.countries).filter((c) => c.id !== org.orgId && !c.isStatelessOrg);
    const host = list.find((c) => c.id === org.hostCountryId);
    const others = list
      .filter((c) => c.id !== org.hostCountryId)
      .sort((a, b) => (a.rank || 999) - (b.rank || 999))
      .slice(0, 12);
    return host ? [host, ...others] : others;
  }, [state.countries, org]);

  if (!org || !org.active) return null;

  const baseIds = org.baseProvinceIds || [];
  const targetProv = org.targetProvinceId != null ? state.provinces[org.targetProvinceId] : null;
  const hostC = state.countries[org.hostCountryId];
  const targetOwnerC = targetProv ? state.countries[targetProv.owner] : null;
  const controlled = getControlledProvsForOrg(state, org.orgId);
  const inWar = Boolean(org.activeWarId && state.wars[org.activeWarId]);
  const pool = computeOrgCombatManpower(state);
  const recognition = Math.round(org.recognition ?? 12);
  const orgPower = Math.round(org.orgPower ?? 15);
  const heat = Math.round(org.heat ?? 10);
  const canSparkUprising =
    recognition >= ORG_UPRISING_MIN_RECOGNITION && orgPower >= ORG_UPRISING_MIN_POWER;
  const stock = org.equipmentStock || { rifles: 0, machineGuns: 0, ammoCrates: 0, vests: 0, medkits: 0 };
  const relObj = RELIGIONS.find((r) => r.id === (org.religionId || state.countries[org.orgId]?.religionId));
  const activeDoctrine = getOrgDoctrine(org);
  const orientationText =
    org.groupKind === 'sect'
      ? isEn
        ? `Sect · ${relObj?.nameEN || ''}`
        : `Tarikat · ${relObj?.nameTR || ''}`
      : isEn
      ? 'Armed Organization'
      : 'Askeri Örgüt';

  const runAction = (fn: (draft: GameState) => { ok: boolean; msgTR: string; msgEN: string }) => {
    const draft = cloneDraftForOrg(state);
    const res = fn(draft);
    setFeedback({ ok: res.ok, text: isEn ? res.msgEN : res.msgTR });
    if (res.ok) onUpdateState(draft);
  };

  const pickProvId = Number(newCenterProvId) || hostProvsWithoutCenter[0]?.id || 0;
  const pickPricing = getCenterPricingForProvince(state.provinces[pickProvId]);
  const pickSupplyProvId = Number(supplyProvId) || baseIds[0] || supplyCandidateProvs[0]?.id || 0;
  const pickBackchannelId = backchannelCountryId || org.hostCountryId;
  const establishCost = ownershipMode === 'own' ? pickPricing.ownCost : pickPricing.rentCost;
  const pickedTargetGroupId = targetGroupId || worldGroups[0]?.id || '';

  const estMen = Math.round((org.followers || 0) * (org.groupKind === 'org' ? 0.56 : 0.44));
  const estWomen = Math.round((org.followers || 0) * (org.groupKind === 'org' ? 0.30 : 0.38));
  const estYouth = Math.max(0, (org.followers || 0) - estMen - estWomen);
  const activeRules = ORG_EDICTS_CATALOG.filter((e) => org.edicts?.[e.id]);
  const activeTraitDefs = ORG_TRAITS_CATALOG.filter((t) => (org.orgTraits || []).includes(t.id));

  return (
    <aside className="w-[452px] max-w-[95vw] cmd-drawer rounded-2xl overflow-hidden text-xs text-slate-200 flex flex-col max-h-[87vh] pointer-events-auto shadow-2xl border border-slate-700/70">
      {/* Header with subtle organization crest band */}
      <div
        className="px-4 py-3 border-b border-slate-800/90 flex items-center justify-between gap-3 relative overflow-hidden"
        style={{
          background:
            initialTab === 'relations'
              ? 'linear-gradient(125deg, rgba(124,58,237,0.34) 0%, rgba(15,23,42,0.96) 55%, rgba(7,12,24,0.99) 100%)'
              : `linear-gradient(125deg, ${org.color}24 0%, rgba(7,12,24,0.96) 52%, rgba(7,12,24,0.98) 100%)`,
        }}
      >
        <div className="min-w-0 flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl shrink-0 border border-white/20 flex items-center justify-center shadow-lg font-display font-bold text-sm text-white"
            style={{ backgroundColor: initialTab === 'relations' ? 'rgba(139,92,246,0.82)' : `${org.color}cc` }}
          >
            {initialTab === 'relations' ? (
              <Handshake className="w-4 h-4 text-white" />
            ) : (
              (org.name || 'Ö').slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[9.5px] uppercase tracking-[0.14em] font-semibold text-amber-300/90 truncate">
              {initialTab === 'relations'
                ? isEn
                  ? 'Underground Diplomacy Network'
                  : 'Yeraltı Diplomasi & Bağlantı Ağı'
                : `${orientationText} · ${isEn ? activeDoctrine.nameEN : activeDoctrine.nameTR}`}
            </div>
            <div className="font-display text-[15px] font-bold text-white tracking-wide truncate leading-tight">
              {initialTab === 'relations' ? (isEn ? 'Organization Diplomacy' : 'Örgüt Diplomasisi') : org.name}
            </div>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Sub-navigation: Diplomacy only lives in the dedicated sidebar button */}
      {initialTab !== 'relations' && (
        <div className="grid grid-cols-5 border-b border-slate-800/90 bg-slate-950/75 text-[10px] font-semibold">
          {([
            ['overview', isEn ? 'Home' : 'Genel'],
            ['profile', isEn ? 'Profile' : 'Profil'],
            ['centers', isEn ? 'Bases' : 'Merkez'],
            ['edicts', isEn ? 'Rules' : 'Kurallar'],
            ['covert', isEn ? 'Covert' : 'Gizli'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`py-2.5 px-1 border-b-2 transition whitespace-nowrap truncate ${
                subTab === key
                  ? 'border-amber-400 text-amber-200 bg-amber-500/8'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="p-3.5 space-y-3.5 overflow-y-auto">
        {/* Founding CTA */}
        {org.canFoundNation && (
          <button
            type="button"
            onClick={onOpenFoundModal}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition"
          >
            <Crown className="w-4 h-4" />
            {isEn ? 'Declare & Found Your Nation!' : 'Devletini İlan Et & Kur!'}
          </button>
        )}

        {/* Feedback */}
        {feedback && (
          <div
            className={`px-3 py-2 rounded-xl border text-[10.5px] leading-snug ${
              feedback.ok
                ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/35 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* ============ OVERVIEW ============ */}
        {subTab === 'overview' && (
          <>
            <div className="grid grid-cols-3 gap-px bg-slate-800/70 rounded-xl overflow-hidden border border-slate-800/90 font-mono-num">
              <div className="bg-slate-950/90 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Members' : 'Üye'}</div>
                <div className="text-[13px] font-bold text-sky-300 mt-0.5">{org.followers.toLocaleString('tr-TR')}</div>
              </div>
              <div className="bg-slate-950/90 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Fighters' : 'Savaşabilir'}</div>
                <div className="text-[13px] font-bold text-rose-300 mt-0.5">
                  {pool.available.toLocaleString('tr-TR')}
                  <span className="text-[9px] text-slate-500 font-normal ml-0.5">(%{pool.ratioPct})</span>
                </div>
              </div>
              <div className="bg-slate-950/90 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Treasury' : 'Kasa (USD)'}</div>
                <div className="text-[13px] font-bold text-emerald-300 mt-0.5">${org.funding.toLocaleString('tr-TR')}</div>
              </div>
              <div className="bg-slate-950/90 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Recognition' : 'Tanınırlık'}</div>
                <div className="text-[13px] font-bold text-amber-300 mt-0.5">%{recognition}</div>
              </div>
              <div className="bg-slate-950/90 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Org Power' : 'Örgüt Gücü'}</div>
                <div className="text-[13px] font-bold text-purple-300 mt-0.5">%{orgPower}</div>
              </div>
              <div className="bg-slate-950/90 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Heat / Secrecy' : 'Dikkat / Gizlilik'}</div>
                <div className={`text-[13px] font-bold mt-0.5 ${heat >= 65 ? 'text-rose-400' : heat >= 40 ? 'text-amber-300' : 'text-cyan-200'}`}>
                  %{heat}<span className="text-slate-600 mx-0.5">/</span>%{Math.round(org.covertPower)}
                </div>
              </div>
            </div>

            {/* Growth Progress toward Uprising */}
            <div className="space-y-2 pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-300 font-semibold">
                  {isEn ? 'Readiness for Popular Uprising' : 'Halk Ayaklanması Hazırlığı'}
                </span>
                <span className={canSparkUprising ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
                  {canSparkUprising ? (isEn ? 'Ready' : 'Hazır') : isEn ? 'Building Support' : 'Güçleniliyor'}
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[9px] text-slate-400 mb-0.5 font-mono-num">
                    <span>
                      {isEn ? 'Public Recognition' : 'Halk Tanınırlığı'}{' '}
                      <span className="text-amber-300/90">({isEn ? `min %${ORG_UPRISING_MIN_RECOGNITION}` : `hedef %${ORG_UPRISING_MIN_RECOGNITION}`})</span>
                    </span>
                    <span className={recognition >= ORG_UPRISING_MIN_RECOGNITION ? 'text-emerald-300 font-semibold' : ''}>
                      %{recognition} / %100
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-slate-800 overflow-visible">
                    <div
                      className={`h-full rounded-full transition-all ${recognition >= ORG_UPRISING_MIN_RECOGNITION ? 'bg-emerald-400' : 'bg-amber-400'}`}
                      style={{ width: `${Math.min(100, recognition)}%` }}
                    />
                    <span
                      title={isEn ? `Uprising threshold: ${ORG_UPRISING_MIN_RECOGNITION}%` : `Ayaklanma eşiği: %${ORG_UPRISING_MIN_RECOGNITION}`}
                      className="absolute -top-0.5 -bottom-0.5 w-[2px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)] rounded-full pointer-events-none"
                      style={{ left: `${ORG_UPRISING_MIN_RECOGNITION}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[9px] text-slate-400 mb-0.5 font-mono-num">
                    <span>
                      {isEn ? 'Organizational Power' : 'Örgüt Gücü'}{' '}
                      <span className="text-purple-300/90">({isEn ? `min %${ORG_UPRISING_MIN_POWER}` : `hedef %${ORG_UPRISING_MIN_POWER}`})</span>
                    </span>
                    <span className={orgPower >= ORG_UPRISING_MIN_POWER ? 'text-emerald-300 font-semibold' : ''}>
                      %{orgPower} / %100
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-slate-800 overflow-visible">
                    <div
                      className={`h-full rounded-full transition-all ${orgPower >= ORG_UPRISING_MIN_POWER ? 'bg-emerald-400' : 'bg-purple-400'}`}
                      style={{ width: `${Math.min(100, orgPower)}%` }}
                    />
                    <span
                      title={isEn ? `Uprising threshold: ${ORG_UPRISING_MIN_POWER}%` : `Ayaklanma eşiği: %${ORG_UPRISING_MIN_POWER}`}
                      className="absolute -top-0.5 -bottom-0.5 w-[2px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)] rounded-full pointer-events-none"
                      style={{ left: `${ORG_UPRISING_MIN_POWER}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Outreach & Growth Actions */}
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                {isEn ? 'Strengthen & Win the Public' : 'Güçlenme & Halkla İlişkiler'}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {ORG_OUTREACH_ACTIONS.map((act) => {
                  const last = org.lastOutreachDay?.[act.kind] ?? -999;
                  const wait = Math.max(0, act.cooldownDays - (state.day - last));
                  const disabled = wait > 0 || org.funding < act.cost;
                  return (
                    <button
                      key={act.kind}
                      type="button"
                      disabled={disabled}
                      onClick={() => runAction((d) => orgOutreachAction(d, act.kind))}
                      className="w-full py-2 px-2.5 rounded-lg bg-slate-900/75 hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 disabled:opacity-45 text-left transition flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-slate-100 truncate">
                          {isEn ? act.nameEN : act.nameTR}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {wait > 0
                            ? isEn
                              ? `Cooldown: ${wait}d`
                              : `${wait} gün sonra hazır`
                            : isEn
                            ? `Rec +${act.recognitionGain} · Power +${act.powerGain} · +Members`
                            : `Tanınırlık +${act.recognitionGain} · Güç +${act.powerGain} · +Üye`}
                        </div>
                      </div>
                      <span className="font-mono-num text-[10px] font-bold text-amber-300 shrink-0">
                        ${act.cost.toLocaleString('tr-TR')}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={org.funding < 2200}
                  onClick={() => runAction(orgExpandCells)}
                  className="w-full py-2 px-2.5 rounded-lg bg-slate-900/75 hover:bg-slate-800/90 border border-slate-800 hover:border-purple-500/40 disabled:opacity-45 text-left transition flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-[11px] font-semibold text-purple-200">
                      {isEn ? 'Expand Underground Cells' : 'Gizli Hücre Ağını Genişlet'}
                    </div>
                    <div className="text-[9px] text-slate-400">
                      {isEn ? 'Power +5 · Secrecy +6 · +6.5K Members' : 'Güç +5 · Gizlilik +6 · +6.500 Üye'}
                    </div>
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-purple-300 shrink-0">$2.200</span>
                </button>
              </div>
            </div>

            {/* Target Province & Uprising Trigger */}
            <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-rose-300 flex items-center gap-1">
                  <Crosshair className="w-3.5 h-3.5" />
                  {isEn ? 'Uprising Target' : 'Ayaklanma Hedefi'}
                </span>
                {targetProv && onFocusProvince && (
                  <button
                    type="button"
                    onClick={() => onFocusProvince(targetProv.id)}
                    className="text-[10px] text-sky-300 hover:underline"
                  >
                    {isEn ? 'Focus' : 'Göster'}
                  </button>
                )}
              </div>
              <div className="text-[11px] font-semibold text-white">
                {targetProv ? (
                  <>
                    {targetProv.name}{' '}
                    <span className="text-slate-400 font-normal">
                      ({targetOwnerC?.nameTR || hostC?.nameTR || targetProv.owner})
                    </span>
                  </>
                ) : isEn ? (
                  'Click any province on the map to target it.'
                ) : (
                  'Haritada herhangi bir ile tıklayarak hedef seç.'
                )}
              </div>

              {!inWar && controlled.length === 0 ? (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    disabled={!targetProv || !canSparkUprising || org.funding < 1500}
                    onClick={() => runAction((draft) => orgLaunchUprising(draft, targetProv?.id))}
                    className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-[11px] flex items-center justify-center gap-1.5 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {canSparkUprising
                      ? isEn
                        ? 'Spark Popular Uprising ($1,500)'
                        : 'Halk Ayaklanması Başlat ($1.500)'
                      : isEn
                      ? `Need Rec ${ORG_UPRISING_MIN_RECOGNITION}% & Power ${ORG_UPRISING_MIN_POWER}%`
                      : `Tanınırlık %${ORG_UPRISING_MIN_RECOGNITION} ve Güç %${ORG_UPRISING_MIN_POWER} Gerekli`}
                  </button>
                  <button
                    type="button"
                    disabled={
                      !targetProv ||
                      (pool.available < 2500 &&
                        !Object.values(state.armies).some((a) => a.ownerId === org.orgId))
                    }
                    onClick={() => runAction((draft) => orgInterveneAndSeize(draft, targetProv?.id))}
                    className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-40 text-slate-100 font-semibold text-[10px] flex items-center justify-center gap-1.5 transition"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    {isEn ? 'Intervene & Seize Province' : 'Bölgeye Gir & Ele Geçir'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={pool.available < 1500}
                    onClick={() => runAction(orgReinforceFront)}
                    className="py-1.5 rounded-lg bg-sky-600/80 hover:bg-sky-500 disabled:opacity-45 text-white font-semibold text-[10px] transition"
                  >
                    {isEn ? 'Reinforce Front' : 'Cepheye Takviye'}
                  </button>
                  <button
                    type="button"
                    onClick={() => runAction((draft) => orgInterveneAndSeize(draft, targetProv?.id))}
                    disabled={!targetProv || targetProv.owner === org.orgId}
                    className="py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 disabled:opacity-45 text-white font-semibold text-[10px] transition"
                  >
                    {isEn ? 'Push New Front' : 'Yeni Cephe Aç'}
                  </button>
                </div>
              )}
            </div>

            {org.actionLog.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-1">
                <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                  {isEn ? 'Movement Log' : 'Hareket Günlüğü'}
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {org.actionLog.slice(0, 5).map((entry, idx) => (
                    <div key={`${entry.day}_${idx}`} className="text-[10px] text-slate-300 leading-snug">
                      <span className="text-slate-500 font-mono-num mr-1.5">G{entry.day}</span>
                      {isEn ? entry.textEN : entry.textTR}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ============ PROFILE & INFO ============ */}
        {subTab === 'profile' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-amber-300">
              <UserCog className="w-3.5 h-3.5" />
              {isEn ? 'Movement Profile & Identity' : 'Tarikat / Örgüt Profili & Kimlik'}
            </div>

            <div className="grid grid-cols-3 gap-2 pb-2.5 border-b border-slate-800/80 font-mono-num text-[10px]">
              <div>
                <div className="text-slate-400">{isEn ? 'Men (est.)' : 'Erkek Üye'}</div>
                <div className="text-slate-100 font-bold">{estMen.toLocaleString('tr-TR')}</div>
              </div>
              <div>
                <div className="text-slate-400">{isEn ? 'Women (est.)' : 'Kadın Üye'}</div>
                <div className="text-slate-100 font-bold">{estWomen.toLocaleString('tr-TR')}</div>
              </div>
              <div>
                <div className="text-slate-400">{isEn ? 'Youth (est.)' : 'Genç / Çocuk'}</div>
                <div className="text-slate-100 font-bold">{estYouth.toLocaleString('tr-TR')}</div>
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                  {isEn ? 'Organization Name' : 'Tarikat / Örgüt Adı'}
                </label>
                <input
                  type="text"
                  value={profName}
                  maxLength={48}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white text-[11px]"
                />
              </div>

              <div>
                <label className="block text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                  {isEn ? 'Manifesto / Description' : 'Tanıtım & Amaç (Manifesto)'}
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={profBio}
                  onChange={(e) => setProfBio(e.target.value)}
                  placeholder={isEn ? 'Describe your movement goals...' : 'Hareketin amacını ve ilkelerini yaz...'}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white text-[11px] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                    {isEn ? 'Doctrine' : 'Doktrin'}
                  </label>
                  <select
                    value={profDoctrine}
                    onChange={(e) => setProfDoctrine(e.target.value as OrgDoctrineId)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white text-[10px]"
                  >
                    {ORG_DOCTRINES.map((d) => (
                      <option key={d.id} value={d.id}>
                        {isEn ? d.nameEN : d.nameTR}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                    {isEn ? 'Faith / Religion' : 'Din / İnanç'}
                  </label>
                  <select
                    value={profReligionId}
                    onChange={(e) => setProfReligionId(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white text-[10px]"
                  >
                    {RELIGIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {isEn ? r.nameEN : r.nameTR}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const previewDoc = ORG_DOCTRINES.find((d) => d.id === profDoctrine);
                if (!previewDoc) return null;
                return (
                  <div className="space-y-0.5 text-[9.5px] leading-snug pt-0.5">
                    <div className="text-emerald-400">+ {(isEn ? previewDoc.prosEN : previewDoc.prosTR).join(' · ')}</div>
                    <div className="text-rose-400">− {(isEn ? previewDoc.consEN : previewDoc.consTR).join(' · ')}</div>
                  </div>
                );
              })()}

              {/* Selected Organization Traits with Pros / Cons */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
                  {isEn ? 'Movement Traits' : 'Örgüt / Tarikat Özellikleri'}
                </div>
                {activeTraitDefs.length === 0 ? (
                  <div className="text-[10px] text-slate-500">
                    {isEn ? 'No traits selected at start.' : 'Özel nitelik seçilmemiş.'}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {activeTraitDefs.map((tr) => (
                      <div key={tr.id} className="pb-1.5 border-b border-slate-800/60 space-y-0.5">
                        <div className="text-[10.5px] font-semibold text-amber-200">
                          {isEn ? tr.nameEN : tr.nameTR}
                        </div>
                        <div className="text-[9.5px] text-emerald-400">+ {(isEn ? tr.prosEN : tr.prosTR).join(' · ')}</div>
                        <div className="text-[9.5px] text-rose-400">− {(isEn ? tr.consEN : tr.consTR).join(' · ')}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                  {isEn ? 'Banner Color' : 'Harita & Bayrak Rengi'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ORG_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      onClick={() => setProfColor(sw)}
                      className={`w-5 h-5 rounded-full border-2 transition ${
                        profColor === sw ? 'border-white scale-110' : 'border-slate-700 opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: sw }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  runAction((d) =>
                    orgUpdateProfile(d, {
                      name: profName,
                      bio: profBio,
                      doctrine: profDoctrine,
                      religionId: profReligionId,
                      color: profColor,
                    })
                  )
                }
                className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition"
              >
                {isEn ? 'Save Profile Changes' : 'Profil Bilgilerini Kaydet'}
              </button>
            </div>

            {/* Active Rules Summary */}
            <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="uppercase tracking-wider font-semibold text-slate-400">
                  {isEn ? 'Active Rules & Codes' : 'Yürürlükteki Kurallar'}
                </span>
                <button
                  type="button"
                  onClick={() => setSubTab('edicts')}
                  className="text-amber-300 hover:underline font-semibold"
                >
                  {isEn ? 'Edit' : 'Düzenle'}
                </button>
              </div>
              {activeRules.length === 0 ? (
                <div className="text-[10px] text-slate-500">
                  {isEn ? 'No member rules enacted yet.' : 'Henüz aktif kural veya yaptırım yok.'}
                </div>
              ) : (
                <div className="space-y-1">
                  {activeRules.map((r) => (
                    <div key={r.id} className="text-[10px] text-slate-200 flex items-center justify-between gap-2 py-1 border-b border-slate-800/60">
                      <span className="truncate">{isEn ? r.titleEN : r.titleTR}</span>
                      <span className="text-[9px] text-slate-500 shrink-0">
                        {r.group === 'men' ? (isEn ? 'Men' : 'Erkek') : r.group === 'women' ? (isEn ? 'Women' : 'Kadın') : isEn ? 'Youth' : 'Genç'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============ CENTERS & GEAR ============ */}
        {subTab === 'centers' && (
          <>
            <div className="pb-2 border-b border-slate-800/80 flex items-center justify-between text-[10px] font-mono-num">
              <span className="text-slate-400">
                {isEn ? 'Combat-Eligible Pool' : 'Savaşabilir Üye Limiti'}
              </span>
              <span className="text-slate-100">
                <b className="text-emerald-300">{pool.available.toLocaleString('tr-TR')}</b>
                <span className="text-slate-500"> / {pool.eligibleTotal.toLocaleString('tr-TR')}</span>
                <span className="text-slate-500 ml-1">({isEn ? 'used' : 'mevcut'} {pool.deployed.toLocaleString('tr-TR')})</span>
              </span>
            </div>

            {/* Ana Tarikat / Örgüt Binası & Lider Konumu */}
            {(() => {
              const hqIds = org.mainHqProvinceIds || [];
              const hqDetails = org.mainHqDetails || {};
              const leaderPid = org.leaderLocationProvinceId ?? baseIds[0] ?? null;
              const leaderProv = leaderPid != null ? state.provinces[leaderPid] : undefined;
              const leaderCountry = leaderProv ? state.countries[leaderProv.owner] : undefined;
              const leaderInTerror = Boolean(leaderProv && isDesignatedTerrorByCountry(state, leaderProv.owner));
              const leaderAtHq = Boolean(leaderPid != null && hqIds.includes(leaderPid));
              const aliveGenerals = Object.values(state.characters).filter(
                (ch) => ch.countryId === org.orgId && ch.isAlive && ch.role === 'general'
              ).length;
              const buildableCenters = baseIds.filter(
                (pid) => !hqIds.includes(pid) && state.provinces[pid] && !isDesignatedTerrorByCountry(state, state.provinces[pid].owner)
              );

              return (
                <div className="p-2.5 rounded-xl bg-slate-950/85 border border-amber-500/35 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-amber-300 flex items-center gap-1">
                      <Crown className="w-3.5 h-3.5" />
                      {org.groupKind === 'sect'
                        ? isEn ? 'Main Sect HQ & Leader' : 'Ana Tarikat Binası & Lider'
                        : isEn ? 'Main Org HQ & Leader' : 'Ana Örgüt Binası & Lider'}
                    </span>
                    <span className="text-[9px] font-mono-num text-slate-400">
                      {isEn ? `Commanders: ${aliveGenerals}` : `Komutan: ${aliveGenerals}`}
                    </span>
                  </div>

                  {/* Current Leader Location */}
                  <div className={`px-2 py-1.5 rounded-lg border text-[10px] flex items-center justify-between gap-2 ${
                    leaderInTerror
                      ? 'bg-rose-950/60 border-rose-500/50 text-rose-200'
                      : 'bg-slate-900/90 border-slate-800 text-slate-200'
                  }`}>
                    <div className="min-w-0">
                      <div className="text-[8.5px] uppercase tracking-wider text-slate-400">
                        {isEn ? 'Leader Stationed At' : 'Liderin Bulunduğu Yer'}
                      </div>
                      <div className="font-semibold truncate">
                        {leaderProv
                          ? `${leaderProv.name} (${leaderCountry?.nameTR || leaderProv.owner})`
                          : isEn ? 'Unassigned (Build HQ!)' : 'Geçici Hücrede (Ana Bina Kurun!)'}
                      </div>
                    </div>
                    <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                      leaderInTerror
                        ? 'bg-rose-500/20 text-rose-300'
                        : leaderAtHq
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {leaderInTerror
                        ? isEn ? 'Danger!' : 'Tehlikede!'
                        : leaderAtHq
                        ? isEn ? 'Main HQ' : 'Ana Bina'
                        : isEn ? 'Field Cell' : 'Geçici Merkez'}
                    </span>
                  </div>

                  {/* Existing Main HQs */}
                  {hqIds.length > 0 && (
                    <div className="space-y-1.5">
                      {hqIds.map((pid) => {
                        const hp = state.provinces[pid];
                        const hd = hqDetails[pid];
                        if (!hp || !hd) return null;
                        const remDays = Math.max(0, hd.readyDay - state.day);
                        const isCompromised = isDesignatedTerrorByCountry(state, hp.owner);
                        const isLeaderHere = leaderPid === pid;
                        const upgSpec = hd.level < 3 ? getMainHqCostAndDays(hp, hd.level + 1) : null;
                        return (
                          <div key={pid} className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1 text-[9.5px]">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-semibold text-white truncate">{hp.name}</span>
                                <span className="ml-1.5 font-mono-num text-amber-300">Sv.{hd.level}</span>
                                <span className="ml-1.5 text-slate-400 font-mono-num">
                                  ({isEn ? `Cap ${hd.commanderCapacity} cmd` : `${hd.commanderCapacity} komutan odası`})
                                </span>
                              </div>
                              {isCompromised ? (
                                <span className="text-[9px] text-rose-400 font-semibold shrink-0">
                                  {isEn ? 'Compromised!' : 'İfşa / Terör!'}
                                </span>
                              ) : remDays > 0 ? (
                                <span className="text-[9px] text-amber-300 font-mono-num shrink-0">
                                  ⏱ {remDays}{isEn ? 'd' : 'g'}
                                </span>
                              ) : isLeaderHere ? (
                                <span className="text-[9px] text-emerald-300 font-semibold shrink-0">
                                  {isEn ? 'Leader Here' : 'Lider Burada'}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {remDays === 0 && !isCompromised && !isLeaderHere && (
                                <button
                                  type="button"
                                  onClick={() => runAction((d) => orgRelocateLeaderToHq(d, pid))}
                                  className="px-2 py-0.5 rounded bg-sky-600/80 hover:bg-sky-500 text-white font-semibold text-[9px]"
                                >
                                  {isEn ? 'Send Leader Here' : 'Lideri Buraya Gönder'}
                                </button>
                              )}
                              {remDays === 0 && upgSpec && (
                                <button
                                  type="button"
                                  disabled={org.funding < upgSpec.cost}
                                  onClick={() => runAction((d) => orgUpgradeMainHq(d, pid))}
                                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-amber-200 border border-slate-700 font-semibold text-[9px]"
                                >
                                  {isEn
                                    ? `Upgrade Lv.${hd.level + 1} ($${upgSpec.cost.toLocaleString()})`
                                    : `Geliştir Sv.${hd.level + 1} ($${upgSpec.cost.toLocaleString('tr-TR')})`}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Quick Build Main HQ on existing safe center */}
                  {buildableCenters.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[9px] text-slate-400">
                        {isEn
                          ? 'Build a modest Main HQ compound at one of your safe centers (quarters for leader & commanders):'
                          : 'Güvenli bir merkezinize lider ve komutanlar (generaller) için Ana Bina inşa edin:'}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {buildableCenters.slice(0, 4).map((pid) => {
                          const hp = state.provinces[pid];
                          if (!hp) return null;
                          const spec = getMainHqCostAndDays(hp, 1);
                          return (
                            <button
                              key={pid}
                              type="button"
                              disabled={org.funding < spec.cost}
                              onClick={() => runAction((d) => orgBuildMainHq(d, pid))}
                              className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/45 text-amber-200 disabled:opacity-40 text-[9px] font-semibold transition"
                            >
                              + {hp.name} (${spec.cost.toLocaleString('tr-TR')} · {spec.days}{isEn ? 'd' : 'g'})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-2 pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="uppercase tracking-wider font-semibold flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-purple-300" />
                  {org.groupKind === 'sect'
                    ? isEn ? 'Establish Sect Center' : 'Yeni Tarikat Merkezi'
                    : isEn ? 'Establish Org Center' : 'Yeni Örgüt Merkezi'}
                </span>
                {pickProvId > 0 && (
                  <span className="text-[9.5px] font-mono-num text-amber-300/90">
                    {isEn ? pickPricing.tierLabelEN : pickPricing.tierLabelTR}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setOwnershipMode('rent')}
                  className={`py-1.5 px-2 rounded-lg border text-left transition ${
                    ownershipMode === 'rent'
                      ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[10px] font-semibold flex items-center justify-between">
                    <span>{isEn ? 'Rented' : 'Kiralık Merkez'}</span>
                    <span className="text-[9px] font-mono-num text-amber-300">
                      ⏱ {getCenterSetupDays(state.provinces[pickProvId], 'rent')}{isEn ? 'd' : 'g'}
                    </span>
                  </div>
                  <div className="text-[9px] font-mono-num text-slate-400">
                    ${pickPricing.rentCost.toLocaleString('tr-TR')} + ${pickPricing.monthlyRent.toLocaleString('tr-TR')}/{isEn ? 'mo' : 'ay'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOwnershipMode('own')}
                  className={`py-1.5 px-2 rounded-lg border text-left transition ${
                    ownershipMode === 'own'
                      ? 'bg-emerald-500/15 border-emerald-400/70 text-emerald-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[10px] font-semibold flex items-center justify-between">
                    <span>{isEn ? 'Purchased' : 'Satılık / Mülk'}</span>
                    <span className="text-[9px] font-mono-num text-emerald-300">
                      ⏱ {getCenterSetupDays(state.provinces[pickProvId], 'own')}{isEn ? 'd' : 'g'}
                    </span>
                  </div>
                  <div className="text-[9px] font-mono-num text-slate-400">
                    ${pickPricing.ownCost.toLocaleString('tr-TR')} · {isEn ? 'No rent' : 'Kirasız'}
                  </div>
                </button>
              </div>
              {pickProvId > 0 && isDesignatedTerrorByCountry(state, state.provinces[pickProvId]?.owner || '') && (
                <div className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 border border-rose-500/45 text-rose-200 text-[9.5px] flex items-start gap-1.5 leading-snug">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    {isEn
                      ? 'Terrorist designation active here! Owned centers are blocked and covert safehouses cost 2.2x (+10d setup, requires 45% secrecy).'
                      : 'Bu ülke örgütünüzü terör örgütü olarak görüyor! Mülk merkez kurulamaz; kiralık gizli hücre 2,2x maliyet, +10g kurulum ve en az %45 Gizlilik gerektirir.'}
                  </span>
                </div>
              )}

              {hostProvsWithoutCenter.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={pickProvId}
                    onChange={(e) => setNewCenterProvId(e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-slate-100 outline-none focus:border-amber-400"
                  >
                    {hostProvsWithoutCenter.map((hp) => (
                      <option key={hp.id} value={hp.id}>
                        {hp.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={org.funding < establishCost}
                    onClick={() => runAction((d) => orgEstablishCenter(d, pickProvId, ownershipMode))}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-[10px] whitespace-nowrap flex items-center gap-1 transition"
                  >
                    <Plus className="w-3 h-3" />
                    {isEn ? 'Open' : 'Kur'} (${establishCost.toLocaleString('tr-TR')})
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
              {baseIds.length === 0 ? (
                <div className="text-[10px] text-slate-400 py-1">
                  {isEn ? 'No centers established yet.' : 'Henüz kurulmuş merkez yok.'}
                </div>
              ) : (
                baseIds.map((pid) => {
                  const bp = state.provinces[pid];
                  if (!bp) return null;
                  const bpPricing = getCenterPricingForProvince(bp);
                  const info = org.baseDetails?.[pid];
                  const isOwned = info?.ownership === 'own';
                  const monthlyRent = info?.rentMonthly ?? bpPricing.monthlyRent;
                  const friction = getProvinceRivalFriction(state, pid);
                  return (
                    <div key={pid} className="pb-2 border-b border-slate-800/70 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-purple-400 shrink-0" />
                          <span className="font-semibold text-[11px] text-white truncate">{bp.name}</span>
                          <span className={`text-[9px] font-mono-num shrink-0 ${isOwned ? 'text-emerald-400' : 'text-amber-300'}`}>
                            {isOwned
                              ? isEn ? 'Owned' : 'Mülk'
                              : isEn
                              ? `Rent $${monthlyRent.toLocaleString()}/mo`
                              : `Kira $${monthlyRent.toLocaleString('tr-TR')}/ay`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!isOwned && (
                            <button
                              type="button"
                              disabled={org.funding < bpPricing.buyoutCost}
                              onClick={() => runAction((d) => orgBuyOutCenter(d, pid))}
                              className="text-[9px] text-emerald-300 hover:underline disabled:opacity-40 whitespace-nowrap"
                            >
                              {isEn
                                ? `Buy ($${bpPricing.buyoutCost.toLocaleString()})`
                                : `Satın Al ($${bpPricing.buyoutCost.toLocaleString('tr-TR')})`}
                            </button>
                          )}
                          {onFocusProvince && (
                            <button
                              type="button"
                              onClick={() => onFocusProvince(pid)}
                              className="text-[9px] text-sky-300 hover:underline whitespace-nowrap"
                            >
                              {isEn ? 'Focus' : 'Göster'}
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Setup countdown or active local supporter-growth actions */}
                      {(() => {
                        const readyDay = info?.readyDay;
                        const remSetup = readyDay !== undefined ? Math.max(0, readyDay - state.day) : 0;
                        const localSup = info?.localSupport ?? 12;
                        const localWait = Math.max(0, 7 - (state.day - (info?.lastCenterOpDay ?? -999)));
                        const terrorHere = isDesignatedTerrorByCountry(state, bp.owner);
                        if (remSetup > 0) {
                          return (
                            <div className="px-2 py-1 rounded-lg bg-amber-950/50 border border-amber-500/35 text-amber-200 text-[9.5px] font-mono-num flex items-center justify-between">
                              <span>{isEn ? 'Setting up center…' : 'Merkez kuruluyor…'}</span>
                              <span className="font-bold">{remSetup} {isEn ? 'd left' : 'g kaldı'}</span>
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[9px] font-mono-num text-slate-400">
                              <span>
                                {isEn ? 'Local Power' : 'Yerel Güç'}: <b className={terrorHere ? 'text-rose-300' : localSup >= ORG_MIN_RECRUIT_LOCAL_POWER ? 'text-emerald-300' : 'text-amber-300'}>%{localSup}</b>
                                <span className="text-slate-500 ml-1">({isEn ? `recruit ≥${ORG_MIN_RECRUIT_LOCAL_POWER}%` : `ordu için ≥%${ORG_MIN_RECRUIT_LOCAL_POWER}`})</span>
                                {terrorHere && <span className="ml-1 text-rose-400">({isEn ? 'Crackdown' : 'Baskı'})</span>}
                              </span>
                              {localWait > 0 && <span className="text-amber-300">{localWait}{isEn ? 'd cd' : 'g bekleme'}</span>}
                            </div>
                            <div className="relative h-1.5 rounded-full bg-slate-800 overflow-visible">
                              <div
                                className={`h-full rounded-full transition-all ${terrorHere ? 'bg-rose-400' : localSup >= ORG_MIN_RECRUIT_LOCAL_POWER ? 'bg-emerald-400' : 'bg-amber-400'}`}
                                style={{ width: `${Math.min(100, localSup)}%` }}
                              />
                              <span
                                title={isEn ? 'Minimum 40% local power to recruit troops' : 'Ordu basmak için en az %40 yerel güç gerekir'}
                                className="absolute -top-0.5 -bottom-0.5 w-[2px] bg-white/90 rounded-full pointer-events-none"
                                style={{ left: `${ORG_MIN_RECRUIT_LOCAL_POWER}%` }}
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-1 text-[8.5px] font-semibold">
                              <button
                                type="button"
                                disabled={localWait > 0 || org.funding < 500}
                                onClick={() => runAction((d) => orgCenterLocalAction(d, pid, 'recruit'))}
                                className="py-1 px-1 rounded bg-sky-950/60 hover:bg-sky-900/70 border border-sky-700/45 text-sky-200 disabled:opacity-40 truncate transition"
                              >
                                {isEn ? 'Recruit $500' : 'Üye Kazan $500'}
                              </button>
                              <button
                                type="button"
                                disabled={localWait > 0 || org.funding < 850}
                                onClick={() => runAction((d) => orgCenterLocalAction(d, pid, 'charity'))}
                                className="py-1 px-1 rounded bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-700/45 text-emerald-200 disabled:opacity-40 truncate transition"
                              >
                                {isEn ? 'Aid $850' : 'Yardım $850'}
                              </button>
                              <button
                                type="button"
                                disabled={localWait > 0 || org.funding < 1200}
                                onClick={() => runAction((d) => orgCenterLocalAction(d, pid, 'cell_expand'))}
                                className="py-1 px-1 rounded bg-purple-950/60 hover:bg-purple-900/70 border border-purple-700/45 text-purple-200 disabled:opacity-40 truncate transition"
                              >
                                {isEn ? 'Cells $1.2K' : 'Hücre $1.2K'}
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                      {friction.hostileGroups.length > 0 && (
                        <div className="text-[9.5px] text-rose-300 flex items-start gap-1 leading-snug">
                          <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0 mt-0.5" />
                          <span>
                            {isEn
                              ? `Rival friction (-${friction.growthPenaltyPct}% growth): ${friction.hostileGroups.map((g) => g.name).join(', ')}`
                              : `Rakip baskısı (-%${friction.growthPenaltyPct} büyüme): ${friction.hostileGroups.map((g) => g.name).join(', ')}`}
                          </span>
                        </div>
                      )}
                      <div className="grid grid-cols-3 gap-1">
                        {(['militia', 'infantry', 'mg_infantry'] as const).map((ut) => {
                          const sp = ORG_LIGHT_UNIT_SPECS[ut];
                          const req = ORG_UNIT_GEAR_REQ[ut];
                          const hasGear = ORG_EQUIPMENT_CATALOG.every(
                            (eq) => (stock[eq.key] || 0) >= req[eq.key]
                          );
                          const localPwr = getProvinceOrgLocalPower(state, pid);
                          const readyNow = (info?.readyDay === undefined || info.readyDay <= state.day);
                          const powerOk = localPwr >= ORG_MIN_RECRUIT_LOCAL_POWER;
                          const canRaise = readyNow && powerOk && org.funding >= sp.cost && pool.available >= sp.mp && hasGear;
                          return (
                            <button
                              key={ut}
                              type="button"
                              disabled={!canRaise}
                              title={!readyNow
                                ? (isEn ? 'Center setup in progress' : 'Merkez kurulumu devam ediyor')
                                : !powerOk
                                ? (isEn ? `Need ≥${ORG_MIN_RECRUIT_LOCAL_POWER}% local power (current ${localPwr}%)` : `En az %${ORG_MIN_RECRUIT_LOCAL_POWER} yerel güç gerekir (mevcut %${localPwr})`)
                                : `${isEn ? sp.nameEN : sp.nameTR} · $${sp.cost.toLocaleString('tr-TR')} · ${sp.mp.toLocaleString('tr-TR')} ${isEn ? 'troops' : 'asker'} · ${req.rifles} tüfek / ${req.ammoCrates} mühimmat`}
                              onClick={() => runAction((d) => orgRecruitUnitAtCenter(d, pid, ut))}
                              className="py-1 px-1 rounded bg-slate-900 hover:bg-rose-950/70 border border-slate-800 hover:border-rose-500/40 disabled:opacity-35 text-[9px] font-semibold text-slate-200 transition text-center"
                            >
                              <div>
                                {ut === 'militia'
                                  ? isEn ? 'Militia' : 'Milis'
                                  : ut === 'infantry'
                                  ? isEn ? 'Infantry' : 'Piyade'
                                  : isEn ? 'MG Team' : 'Makineli'}
                              </div>
                              <div className="text-[8px] text-slate-400 font-mono-num">${sp.cost.toLocaleString('tr-TR')}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {org.rivalryEventsLog && org.rivalryEventsLog.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                <div className="text-[10px] uppercase tracking-wider font-semibold text-rose-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {isEn ? 'Recent Rival Turf Events' : 'Bölgesel Rakip Olayları'}
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {org.rivalryEventsLog.slice(0, 6).map((ev, idx) => (
                    <div key={`${ev.day}_${idx}`} className="text-[9.5px] text-slate-300 pb-1 border-b border-slate-800/50 leading-snug">
                      <span className="text-rose-300 font-semibold mr-1">
                        G{ev.day} · {isEn ? ev.titleEN : ev.titleTR}:
                      </span>
                      {isEn ? ev.detailEN : ev.detailTR}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 text-amber-300" />
                  {isEn ? 'Infantry Arms & Equipment' : 'Piyade Silah & Teçhizat Pazarı'}
                </span>
                <span className="text-[9px] text-slate-500">
                  {isEn ? 'Buy with cash' : 'Para ile temin'}
                </span>
              </div>
              <div className="space-y-1">
                {ORG_EQUIPMENT_CATALOG.map((eq) => (
                  <div
                    key={eq.key}
                    className="py-1.5 px-2 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold text-slate-100 truncate">
                        {isEn ? eq.nameEN : eq.nameTR}{' '}
                        <span className="font-mono-num text-emerald-300 font-bold ml-1">
                          {stock[eq.key] || 0}
                        </span>
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">
                        +{eq.bundleQty} {isEn ? 'per order' : 'adet'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={org.funding < eq.cost}
                      onClick={() => runAction((d) => orgBuyEquipment(d, eq.key, 1))}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-35 text-[9px] font-bold text-amber-300 font-mono-num whitespace-nowrap transition"
                    >
                      ${eq.cost.toLocaleString('tr-TR')}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[9px] text-slate-400 pt-1">
              <Lock className="w-3 h-3 text-amber-400 shrink-0" />
              <span>
                {isEn
                  ? 'Heavy armor, artillery, air & naval units unlock after founding your nation.'
                  : 'Tank, topçu, hava ve deniz birimleri kendi devletini kurunca açılır.'}
              </span>
            </div>
          </>
        )}

        {/* ============ MEMBER RULES & BANS ============ */}
        {subTab === 'edicts' && (
          <div className="space-y-2.5">
            <div className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
              <Scale className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Enact expectations, rules, and strict bans for male, female, and youth members. Active edicts directly shape fighters, growth, secrecy, and monthly costs.'
                  : 'Erkek, kadın ve çocuk/genç üyeler için kurallar, yaptırımlar ve yasaklar belirleyin. Her karar savaşabilir üyeyi, büyümeyi, gizliliği ve giderleri doğrudan etkiler.'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              {([
                ['men', isEn ? 'Men' : 'Erkekler'],
                ['women', isEn ? 'Women' : 'Kadınlar'],
                ['youth', isEn ? 'Youth' : 'Çocuk / Genç'],
              ] as const).map(([g, label]) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setEdictGroup(g)}
                  className={`py-1.5 rounded text-[10px] font-semibold transition ${
                    edictGroup === g ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              {([
                ['all', isEn ? 'All' : 'Tümü'],
                ['rule', isEn ? 'Rules' : 'Kurallar'],
                ['ban', isEn ? 'Bans' : 'Yasaklar'],
              ] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEdictKindFilter(k)}
                  className={`flex-1 py-1 rounded-lg border transition ${
                    edictKindFilter === k
                      ? k === 'ban'
                        ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                        : 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              {ORG_EDICTS_CATALOG.filter(
                (e) => e.group === edictGroup && (edictKindFilter === 'all' || (e.kind || 'rule') === edictKindFilter)
              ).map((edict) => {
                const active = Boolean(org.edicts?.[edict.id]);
                const isBan = edict.kind === 'ban';
                const pc = getEdictProsCons(edict);
                const pros = isEn ? pc.prosEN : pc.prosTR;
                const cons = isEn ? pc.consEN : pc.consTR;
                return (
                  <button
                    key={edict.id}
                    type="button"
                    onClick={() => runAction((d) => orgToggleEdict(d, edict.id))}
                    className={`w-full p-2.5 rounded-xl border text-left transition flex items-start justify-between gap-2.5 ${
                      active
                        ? isBan
                          ? 'bg-rose-500/10 border-rose-400/55 text-white'
                          : 'bg-amber-500/12 border-amber-400/55 text-white'
                        : 'bg-slate-950/60 border-slate-800/90 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[8.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                            isBan
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-sky-500/15 text-sky-300'
                          }`}
                        >
                          {isBan ? (isEn ? 'BAN' : 'YASAK') : isEn ? 'RULE' : 'KURAL'}
                        </span>
                        <span className="text-[11px] font-semibold leading-snug">
                          {isEn ? edict.titleEN : edict.titleTR}
                        </span>
                      </div>
                      {(edict.descTR || edict.descEN) && (
                        <div className="text-[9.5px] text-slate-400 leading-snug">
                          {isEn ? edict.descEN : edict.descTR}
                        </div>
                      )}
                      {pros.length > 0 && (
                        <div className="text-[9.5px] text-emerald-400 leading-snug">
                          + {pros.join(' · ')}
                        </div>
                      )}
                      {cons.length > 0 && (
                        <div className="text-[9.5px] text-rose-400 leading-snug">
                          − {cons.join(' · ')}
                        </div>
                      )}
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md border shrink-0 flex items-center justify-center mt-0.5 ${
                        active
                          ? isBan
                            ? 'bg-rose-400 border-rose-400 text-slate-950'
                            : 'bg-amber-400 border-amber-400 text-slate-950'
                          : 'border-slate-600 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ============ ORG DIPLOMACY (ALLIANCES & RIVALRIES) ============ */}
        {subTab === 'relations' && (
          <div className="space-y-3">
            {/* Modern Diplomacy KPI Strip */}
            <div className="grid grid-cols-3 gap-px bg-slate-800/70 rounded-xl overflow-hidden border border-purple-500/25 font-mono-num">
              <div className="bg-slate-950/90 px-2.5 py-2 text-center">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Allies' : 'Müttefik'}</div>
                <div className="text-sm font-bold text-emerald-300 mt-0.5">{alliedGroups.length}</div>
              </div>
              <div className="bg-slate-950/90 px-2.5 py-2 text-center">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Pacts' : 'Pakt'}</div>
                <div className="text-sm font-bold text-sky-300 mt-0.5">
                  {worldGroups.filter((g) => org.orgRelations?.[g.id]?.status === 'pact').length}
                </div>
              </div>
              <div className="bg-slate-950/90 px-2.5 py-2 text-center">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{isEn ? 'Rivals' : 'Rakip'}</div>
                <div className="text-sm font-bold text-rose-400 mt-0.5">
                  {worldGroups.filter((g) => org.orgRelations?.[g.id]?.status === 'rival').length}
                </div>
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-800/90 flex items-start gap-2 text-[10px] text-slate-300 leading-snug">
              <Handshake className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Meet rival movement leaders, form pacts or alliances, request conditional cash or arms support, and boost black-market yield (+25% with allies).'
                  : 'Diğer tarikat ve örgüt liderleriyle görüş, pakt veya ittifak kur, şartlı nakit/silah desteği iste ve karaborsa gelirini artır (müttefikle +%25).'}
              </span>
            </div>

            {worldGroups.length === 0 ? (
              <div className="text-[10px] text-slate-500 py-2">
                {isEn ? 'Loading factions...' : 'Örgüt listesi hazırlanıyor...'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {worldGroups.map((grp) => {
                  const rel = org.orgRelations?.[grp.id] || {
                    score: 0,
                    status: 'neutral' as const,
                    lastMeetDay: -999,
                    supportReceived: 0,
                  };
                  const statusColor =
                    rel.status === 'ally'
                      ? 'text-emerald-300'
                      : rel.status === 'pact'
                      ? 'text-sky-300'
                      : rel.status === 'rival'
                      ? 'text-rose-400'
                      : 'text-slate-400';
                  const statusLabel =
                    rel.status === 'ally'
                      ? isEn ? 'Ally' : 'Müttefik'
                      : rel.status === 'pact'
                      ? isEn ? 'Pact' : 'Pakt'
                      : rel.status === 'rival'
                      ? isEn ? 'Rival' : 'Rakip'
                      : isEn ? 'Neutral' : 'Tarafsız';
                  const meetWait = Math.max(0, 10 - (state.day - rel.lastMeetDay));
                  const supWait = Math.max(0, 30 - (state.day - (org.lastCovertDay?.[`sup_${grp.id}`] ?? -999)));
                  return (
                    <div
                      key={grp.id}
                      className="p-2.5 rounded-xl bg-gradient-to-br from-slate-900/90 to-slate-950/90 border border-slate-800/90 hover:border-purple-500/35 space-y-2 transition shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-purple-950/70 border border-purple-500/30 flex items-center justify-center text-[11px] font-bold text-purple-200 shrink-0">
                            {(grp.name || 'Ö').slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-100 truncate">{grp.name}</div>
                            <div className="text-[9px] text-slate-400 truncate">
                              {grp.leader.name} · {(grp.fighters || 0).toLocaleString('tr-TR')} {isEn ? 'fighters' : 'militan'}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className={`text-[10px] font-bold ${statusColor}`}>{statusLabel}</div>
                          <div className={`text-[9px] font-semibold ${rel.score >= 20 ? 'text-emerald-300' : rel.score <= -20 ? 'text-rose-400' : 'text-slate-400'}`}>
                            {rel.score > 0 ? `+${rel.score}` : rel.score}
                          </div>
                        </div>
                      </div>
                      <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${rel.score >= 45 ? 'bg-emerald-400' : rel.score >= 15 ? 'bg-sky-400' : rel.score <= -20 ? 'bg-rose-500' : 'bg-slate-500'}`}
                          style={{ width: `${Math.max(5, Math.min(100, (rel.score + 100) / 2))}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap gap-1 text-[9px] font-semibold">
                        <button
                          type="button"
                          disabled={meetWait > 0}
                          onClick={() => runAction((d) => orgMeetGroup(d, grp.id))}
                          className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-40 text-slate-200 transition"
                        >
                          {meetWait > 0 ? `${meetWait}g` : isEn ? 'Meet' : 'Görüş'}
                        </button>
                        <button
                          type="button"
                          disabled={org.funding < 600}
                          onClick={() => runAction((d) => orgGiftGroup(d, grp.id))}
                          className="px-2 py-1 rounded bg-slate-900 hover:bg-amber-950/60 border border-slate-700 disabled:opacity-40 text-amber-300 font-mono-num transition"
                        >
                          {isEn ? 'Gift $600' : 'Hediye $600'}
                        </button>
                        {rel.status !== 'pact' && rel.status !== 'ally' && (
                          <button
                            type="button"
                            disabled={rel.score < 20}
                            onClick={() => runAction((d) => orgSetGroupRelation(d, grp.id, 'pact'))}
                            className="px-2 py-1 rounded bg-sky-950/60 hover:bg-sky-900/70 border border-sky-700/50 disabled:opacity-35 text-sky-200 transition"
                          >
                            {isEn ? 'Pact (+20)' : 'Pakt (+20)'}
                          </button>
                        )}
                        {rel.status !== 'ally' && (
                          <button
                            type="button"
                            disabled={rel.score < 45}
                            onClick={() => runAction((d) => orgSetGroupRelation(d, grp.id, 'ally'))}
                            className="px-2 py-1 rounded bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-700/50 disabled:opacity-35 text-emerald-200 transition"
                          >
                            {isEn ? 'Ally (+45)' : 'İttifak (+45)'}
                          </button>
                        )}
                        {rel.status !== 'rival' ? (
                          <button
                            type="button"
                            onClick={() => runAction((d) => orgSetGroupRelation(d, grp.id, 'rival'))}
                            className="px-2 py-1 rounded bg-rose-950/50 hover:bg-rose-900/70 border border-rose-700/50 text-rose-300 transition"
                          >
                            {isEn ? 'Rival' : 'Rakip'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => runAction((d) => orgSetGroupRelation(d, grp.id, 'neutral'))}
                            className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 transition"
                          >
                            {isEn ? 'Truce' : 'Tarafsız'}
                          </button>
                        )}
                        {rel.status !== 'rival' && (
                          <>
                            <button
                              type="button"
                              disabled={supWait > 0 || rel.score < (rel.status === 'ally' ? 25 : 35)}
                              onClick={() => runAction((d) => orgRequestGroupSupport(d, grp.id, 'cash'))}
                              className="px-2 py-1 rounded bg-emerald-950/50 border border-emerald-700/40 disabled:opacity-35 text-emerald-300 transition"
                            >
                              {isEn ? 'Aid $' : 'Nakit İste'}
                            </button>
                            <button
                              type="button"
                              disabled={supWait > 0 || rel.score < (rel.status === 'ally' ? 25 : 35)}
                              onClick={() => runAction((d) => orgRequestGroupSupport(d, grp.id, 'gear'))}
                              className="px-2 py-1 rounded bg-purple-950/50 border border-purple-700/40 disabled:opacity-35 text-purple-200 transition"
                            >
                              {isEn ? 'Aid Arms' : 'Silah İste'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Detailed Restricted State Backchannel Diplomacy (7 Ops) */}
            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                <Lock className="w-3.5 h-3.5" />
                {isEn ? 'Covert State Backchannel' : 'Kısıtlı Gizli Devlet Teması'}
              </div>
              <p className="text-[9.5px] text-slate-400 leading-snug">
                {isEn
                  ? 'Formal embassies & state treaties unlock after founding a nation. Until then, use 7 covert intermediary operations with foreign regimes.'
                  : 'Resmî elçilikler ve antlaşmalar devlet kurunca açılır. Öncesinde yabancı devletlerle 7 farklı gizli aracı operasyonu yürütebilirsin.'}
              </p>
              <select
                value={pickBackchannelId}
                onChange={(e) => setBackchannelCountryId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[10.5px] text-slate-100 outline-none"
              >
                {backchannelStates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isEn ? c.nameEN : c.nameTR}
                    {c.id === org.hostCountryId ? (isEn ? ' (Host)' : ' (Ev Sahibi)') : ''}
                  </option>
                ))}
              </select>
              <div className="space-y-1.5">
                {ORG_BACKCHANNEL_CATALOG.map((op) => {
                  const cdKey = `${pickBackchannelId}_${op.id}`;
                  const wait = Math.max(0, op.cooldownDays - (state.day - (org.backchannelCooldownDay?.[cdKey] ?? -999)));
                  return (
                    <div
                      key={op.id}
                      className="p-2 rounded-xl bg-slate-950/70 border border-slate-800/90 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-semibold text-slate-100 truncate">
                          {isEn ? op.titleEN : op.titleTR}
                        </div>
                        <div className="text-[9px] text-slate-400 leading-snug">
                          {isEn ? op.descEN : op.descTR}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={wait > 0 || org.funding < op.cost}
                        onClick={() => runAction((d) => orgBackchannelContact(d, pickBackchannelId, op.id))}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 disabled:opacity-40 text-[9.5px] font-bold text-amber-300 font-mono-num whitespace-nowrap shrink-0 transition"
                      >
                        {wait > 0 ? `${wait}g` : `$${op.cost.toLocaleString('tr-TR')}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Foreign State Proxy Support Missions */}
            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-rose-300">
                <Crosshair className="w-3.5 h-3.5" />
                {isEn ? 'Proxy Support Requests' : 'Vekil Eylem & Destek Talepleri'}
              </div>
              <p className="text-[9.5px] text-slate-400 leading-snug">
                {isEn
                  ? 'Accept covert proxy assignments from a sponsor state against a rival country to earn cash, rifles, ammo, and organizational power.'
                  : 'Sponsor devletlerin rakip ülkelere karşı gizli eylem taleplerini üstlenerek nakit fon, silah, mühimmat ve güç kazan.'}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="text-[9px] text-slate-400 space-y-0.5">
                  <span>{isEn ? 'Sponsor State' : 'Sponsor Devlet'}</span>
                  <select
                    value={proxySponsorId || backchannelStates.find((c) => c.id !== org.hostCountryId)?.id || backchannelStates[0]?.id || ''}
                    onChange={(e) => setProxySponsorId(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-slate-100 outline-none"
                  >
                    {backchannelStates.map((c) => (
                      <option key={c.id} value={c.id}>{isEn ? c.nameEN : c.nameTR}</option>
                    ))}
                  </select>
                </label>
                <label className="text-[9px] text-slate-400 space-y-0.5">
                  <span>{isEn ? 'Target State' : 'Hedef Ülke'}</span>
                  <select
                    value={proxyTargetId || org.hostCountryId}
                    onChange={(e) => setProxyTargetId(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-slate-100 outline-none"
                  >
                    {backchannelStates.map((c) => (
                      <option key={c.id} value={c.id}>{isEn ? c.nameEN : c.nameTR}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="space-y-1.5">
                {ORG_PROXY_MISSIONS.map((m) => {
                  const sponsorVal = proxySponsorId || backchannelStates.find((c) => c.id !== org.hostCountryId)?.id || backchannelStates[0]?.id || '';
                  const targetVal = proxyTargetId || org.hostCountryId;
                  const wait = Math.max(0, m.cooldownDays - (state.day - (org.backchannelCooldownDay?.[`proxy_${m.id}`] ?? -999)));
                  return (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-xl bg-rose-950/20 border border-rose-900/45 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[10.5px] font-semibold text-rose-100">{isEn ? m.titleEN : m.titleTR}</div>
                        <div className="text-[9px] text-slate-400 leading-snug">{isEn ? m.descEN : m.descTR}</div>
                        <div className="text-[9px] text-emerald-300 font-mono-num">
                          +${m.rewardUsd.toLocaleString('tr-TR')} · +{m.rewardRifles} {isEn ? 'Rifles' : 'Tüfek'} · +{m.rewardAmmo} {isEn ? 'Ammo' : 'Mühimmat'} · <span className="text-rose-400">{isEn ? 'Heat' : 'Dikkat'} +{m.heatGain}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={wait > 0 || !sponsorVal || !targetVal || sponsorVal === targetVal}
                        onClick={() => runAction((d) => orgExecuteProxyMission(d, sponsorVal, targetVal, m.id))}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 disabled:opacity-35 text-[9.5px] font-bold text-white whitespace-nowrap shrink-0 transition"
                      >
                        {wait > 0 ? `${wait}g` : isEn ? 'Accept' : 'Üstlen'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============ COVERT OPS & BLACK-MARKET NETWORKS ============ */}
        {subTab === 'covert' && (
          <div className="space-y-3">
            {/* Heat / Wanted Meter */}
            <div className="pb-2.5 border-b border-slate-800/80 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold text-amber-300 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  {isEn ? 'Security Heat (Wanted Risk)' : 'Güvenlik Dikkati (Aranma Riski)'}
                </span>
                <span className={`font-mono-num font-bold ${heat >= 65 ? 'text-rose-400' : heat >= 40 ? 'text-amber-300' : 'text-emerald-300'}`}>
                  %{heat}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all ${heat >= 65 ? 'bg-rose-500' : heat >= 40 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                  style={{ width: `${Math.min(100, heat)}%` }}
                />
              </div>
              <div className="text-[9px] text-slate-400">
                {heat >= 65
                  ? isEn
                    ? 'Critical risk! Crackdowns may hit treasury & secrecy each month.'
                    : 'Kritik risk! Yüksek dikkat aylık güvenlik baskınına ve para kaybına yol açabilir.'
                  : isEn
                  ? 'Keep heat below 65% to avoid monthly security crackdowns.'
                  : 'Baskın riskinden kaçınmak için dikkati %65 altında tut.'}
              </div>
            </div>

            {/* Terror Designation Alerts */}
            {org.designatedTerrorBy && Object.keys(org.designatedTerrorBy).length > 0 && (
              <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/45 space-y-1 text-[10px]">
                <div className="font-bold text-rose-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  {isEn ? 'Designated as Terrorist Organization By' : 'Terör Örgütü İlan Eden Ülkeler'}
                </div>
                <div className="flex flex-wrap gap-1 text-[9.5px] text-rose-100">
                  {Object.keys(org.designatedTerrorBy).map((cid) => (
                    <span key={cid} className="px-1.5 py-0.5 rounded bg-rose-900/70 border border-rose-500/40">
                      {state.countries[cid]?.nameTR || cid}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Global Terror Incidents — Claim Responsibility */}
            <div className="space-y-2 pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center justify-between">
                <div className="text-[10px] uppercase tracking-wider font-semibold text-rose-300 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" />
                  {isEn ? 'Global Terror Incidents (Claim)' : 'Küresel Terör Olayları — Üstlen'}
                </div>
              </div>
              <div className="space-y-1.5">
                {(org.worldTerrorIncidents || []).map((inc) => {
                  const tc = state.countries[inc.countryId];
                  const cName = isEn ? tc?.nameEN || inc.countryId : tc?.nameTR || inc.countryId;
                  return (
                    <div key={inc.id} className="p-2 rounded-lg bg-slate-900/75 border border-slate-800 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-semibold text-slate-100 truncate">
                          {inc.city}, {cName}
                        </div>
                        <div className="text-[9.5px] text-slate-400 truncate">
                          {isEn ? inc.titleEN : inc.titleTR}
                        </div>
                      </div>
                      {inc.claimedByOrg ? (
                        <span className="text-[9px] font-semibold text-emerald-400 shrink-0">
                          {isEn ? 'Claimed' : 'Üstlenildi'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => runAction((d) => orgClaimTerrorIncident(d, inc.id))}
                          className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-[9.5px] font-bold shrink-0 transition"
                        >
                          {isEn ? 'Claim' : 'Üstlen'}
                        </button>
                      )}
                    </div>
                  );
                })}
                {(!org.worldTerrorIncidents || org.worldTerrorIncidents.length === 0) && (
                  <div className="text-[10px] text-slate-500">
                    {isEn ? 'No unclaimed incidents reported right now.' : 'Şu an üstlenilebilir küresel olay raporlanmadı.'}
                  </div>
                )}
              </div>
            </div>

            {/* Black-Market Smuggling Corridors */}
            <div className="space-y-2 pb-2.5 border-b border-slate-800/80">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-emerald-300">
                {isEn ? 'Black-Market Trade Corridors' : 'Karaborsa & Kaçakçılık Ağları'}
              </div>
              <div className="space-y-1.5">
                {SMUGGLING_ROUTE_CATALOG.map((tpl) => {
                  const activeRt = org.smugglingRoutes?.find((r) => r.id === tpl.id);
                  const upgCost = activeRt ? Math.round(tpl.upgradeBaseCost * activeRt.level) : 0;
                  return (
                    <div key={tpl.id} className="p-2 rounded-lg bg-slate-900/65 border border-slate-800/90 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-slate-100 truncate">
                            {isEn ? tpl.nameEN : tpl.nameTR}{' '}
                            {activeRt && (
                              <span className="text-[9px] text-emerald-300 font-mono-num ml-1">
                                {isEn ? `Lv.${activeRt.level}` : `Sv.${activeRt.level}`}
                              </span>
                            )}
                          </div>
                          <div className="text-[9px] text-slate-400 leading-snug">
                            {isEn ? tpl.descEN : tpl.descTR}
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="text-[10px] font-bold text-emerald-300">
                            +${(activeRt ? activeRt.monthlyIncome : tpl.baseIncome).toLocaleString('tr-TR')}/{isEn ? 'mo' : 'ay'}
                          </div>
                          <div className="text-[9px] text-rose-300">
                            +{activeRt ? activeRt.heatPerMonth : tpl.heatPerMonth}% {isEn ? 'heat' : 'dikkat'}
                          </div>
                        </div>
                      </div>

                      {!activeRt ? (
                        <button
                          type="button"
                          disabled={org.funding < tpl.openCost}
                          onClick={() => runAction((d) => orgOpenSmugglingRoute(d, tpl.id))}
                          className="w-full py-1.5 rounded bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold text-[10px] font-mono-num transition"
                        >
                          {isEn ? `Open Corridor ($${tpl.openCost.toLocaleString()})` : `Hattı Aç ($${tpl.openCost.toLocaleString('tr-TR')})`}
                        </button>
                      ) : (
                        <div className="space-y-1.5">
                          {alliedGroups.length > 0 && (
                            <select
                              value={activeRt.partnerGroupId || ''}
                              onChange={(e) =>
                                runAction((d) => orgAssignRoutePartner(d, tpl.id, e.target.value || null))
                              }
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[9px] text-slate-200 outline-none"
                            >
                              <option value="">{isEn ? 'Solo operation (+0%)' : 'Tek başına (+%0)'}</option>
                              {alliedGroups.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name} ({isEn ? 'Ally +25%' : 'Müttefik +%25'})
                                </option>
                              ))}
                            </select>
                          )}
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={activeRt.level >= 5 || org.funding < upgCost}
                              onClick={() => runAction((d) => orgUpgradeSmugglingRoute(d, tpl.id))}
                              className="py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 disabled:opacity-40 text-amber-200 font-semibold text-[9px] font-mono-num transition"
                            >
                              {activeRt.level >= 5
                                ? isEn ? 'Max Lv' : 'Maks Sv'
                                : isEn ? `Upgrade ($${upgCost.toLocaleString()})` : `Büyüt ($${upgCost.toLocaleString('tr-TR')})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => runAction((d) => orgCloseSmugglingRoute(d, tpl.id))}
                              className="py-1 rounded bg-slate-950 hover:bg-rose-950/60 border border-slate-700 text-rose-300 font-semibold text-[9px] transition"
                            >
                              {isEn ? 'Close (-5% heat)' : 'Kapat (-%5 dikkat)'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Illicit Supply & Production Sites (Province-Based) */}
            <div className="space-y-2 pb-2.5 border-b border-slate-800/80">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                {isEn ? 'Underworld Supply & Front Sites' : 'Yasaklı Madde & Tedarik Yerleri'}
              </div>
              <div className="text-[9px] text-slate-400 leading-snug">
                {isEn
                  ? 'Abstract province-level front hubs. Ally partner orgs add +25% yield; rival presence reduces yield & risks raids.'
                  : 'Soyut vilayet düzeyinde üretim/tedarik noktaları. Müttefik örgütler +%25 verim sağlar; düşman örgütler gelir kaybına yol açar.'}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={pickSupplyProvId}
                  onChange={(e) => setSupplyProvId(e.target.value)}
                  className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[9.5px] text-slate-100 outline-none"
                >
                  {supplyCandidateProvs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={supplyKind}
                  onChange={(e) => setSupplyKind(e.target.value as SupplySiteKind)}
                  className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[9.5px] text-slate-100 outline-none"
                >
                  {SUPPLY_SITE_CATALOG.map((s) => (
                    <option key={s.kind} value={s.kind}>
                      {isEn ? s.nameEN : s.nameTR} (${s.openCost.toLocaleString('tr-TR')})
                    </option>
                  ))}
                </select>
              </div>
              {(() => {
                const tpl = SUPPLY_SITE_CATALOG.find((s) => s.kind === supplyKind);
                if (!tpl) return null;
                return (
                  <div className="space-y-1">
                    <div className="text-[9px] text-emerald-400">+ {isEn ? tpl.prosEN : tpl.prosTR}</div>
                    <div className="text-[9px] text-rose-400">− {isEn ? tpl.consEN : tpl.consTR}</div>
                    <button
                      type="button"
                      disabled={!pickSupplyProvId || org.funding < tpl.openCost}
                      onClick={() => runAction((d) => orgOpenSupplySite(d, pickSupplyProvId, supplyKind, null))}
                      className="w-full py-1.5 rounded bg-amber-500/85 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-[10px] font-mono-num transition"
                    >
                      {isEn ? `Establish Site ($${tpl.openCost.toLocaleString()})` : `Nokta Kur ($${tpl.openCost.toLocaleString('tr-TR')})`}
                    </button>
                  </div>
                );
              })()}

              {(org.supplySites || []).length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {(org.supplySites || []).map((site) => {
                    const tpl = SUPPLY_SITE_CATALOG.find((s) => s.kind === site.kind);
                    const pName = state.provinces[site.provinceId]?.name || `#${site.provinceId}`;
                    const upgCost = Math.round((tpl?.upgradeBaseCost || 3000) * site.level);
                    return (
                      <div key={site.id} className="p-2 rounded-lg bg-slate-900/65 border border-slate-800/90 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10.5px] font-semibold text-white truncate">
                              {pName} · {isEn ? tpl?.nameEN || site.kind : tpl?.nameTR || site.kind}
                            </div>
                            <div className="text-[9px] text-slate-400 font-mono-num">
                              {isEn ? `Lv.${site.level}` : `Sv.${site.level}`} · +${site.monthlyIncome.toLocaleString('tr-TR')}/{isEn ? 'mo' : 'ay'} · +{site.heatPerMonth}% {isEn ? 'heat' : 'dikkat'}
                            </div>
                          </div>
                        </div>
                        {worldGroups.length > 0 && (
                          <select
                            value={site.partnerGroupId || ''}
                            onChange={(e) => runAction((d) => orgAssignSupplyPartner(d, site.id, e.target.value || null))}
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[9px] text-slate-200 outline-none"
                          >
                            <option value="">{isEn ? 'Independent (+0%)' : 'Bağımsız işlet (+%0)'}</option>
                            {worldGroups.map((g) => {
                              const st = org.orgRelations?.[g.id]?.status;
                              const tag =
                                st === 'ally'
                                  ? isEn ? 'Ally +25%' : 'Müttefik +%25'
                                  : st === 'rival'
                                  ? isEn ? 'Rival -40%' : 'Rakip -%40'
                                  : isEn ? 'Neutral' : 'Tarafsız';
                              return (
                                <option key={g.id} value={g.id}>
                                  {g.name} ({tag})
                                </option>
                              );
                            })}
                          </select>
                        )}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            disabled={site.level >= 5 || org.funding < upgCost}
                            onClick={() => runAction((d) => orgUpgradeSupplySite(d, site.id))}
                            className="py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 disabled:opacity-40 text-amber-200 font-semibold text-[9px] font-mono-num transition"
                          >
                            {site.level >= 5 ? (isEn ? 'Max Lv' : 'Maks Sv') : `${isEn ? 'Upgrade' : 'Büyüt'} ($${upgCost.toLocaleString('tr-TR')})`}
                          </button>
                          <button
                            type="button"
                            onClick={() => runAction((d) => orgCloseSupplySite(d, site.id))}
                            className="py-1 rounded bg-slate-950 hover:bg-rose-950/60 border border-slate-700 text-rose-300 font-semibold text-[9px] transition"
                          >
                            {isEn ? 'Close (-5% heat)' : 'Kapat (-%5 dikkat)'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Intermediary Brokers / Contacts */}
            <div className="space-y-2 pb-2.5 border-b border-slate-800/80">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-sky-300">
                {isEn ? 'Underworld Brokers & Contacts' : 'Aracı Kişiler & Bağlantılar'}
              </div>
              <div className="space-y-1.5">
                {BROKER_CATALOG.map((bt) => {
                  const inst = org.brokers?.find((b) => b.id === bt.id);
                  const hired = Boolean(inst?.hired);
                  return (
                    <div
                      key={bt.id}
                      className={`p-2 rounded-lg border flex items-start justify-between gap-2 ${
                        hired ? 'bg-sky-950/25 border-sky-500/50' : 'bg-slate-900/60 border-slate-800/90'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[10.5px] font-semibold text-white truncate">
                          {isEn ? bt.nameEN : bt.nameTR}{' '}
                          <span className="text-[9px] text-slate-400 font-normal">· {isEn ? bt.roleEN : bt.roleTR}</span>
                        </div>
                        <div className="text-[9px] text-emerald-400">+ {isEn ? bt.prosEN : bt.prosTR}</div>
                        <div className="text-[9px] text-rose-400">− {isEn ? bt.consEN : bt.consTR}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!hired && org.funding < bt.feeMonthly}
                        onClick={() => runAction((d) => orgToggleBroker(d, bt.id))}
                        className={`px-2 py-1 rounded text-[9px] font-bold shrink-0 whitespace-nowrap transition ${
                          hired
                            ? 'bg-rose-950/60 border border-rose-700/50 text-rose-300 hover:bg-rose-900/70'
                            : 'bg-sky-600/80 hover:bg-sky-500 disabled:opacity-40 text-white'
                        }`}
                      >
                        {hired ? (isEn ? 'Drop' : 'Çıkar') : `$${bt.feeMonthly}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Covert Operations */}
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-rose-300 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                {isEn ? 'Covert Operations' : 'Gizli Operasyonlar'}
              </div>

              {worldGroups.length > 0 && (
                <div>
                  <label className="block text-[9px] text-slate-400 mb-1">
                    {isEn ? 'Target Rival Org (for elimination ops)' : 'Hedef Örgüt (Tasfiye / Suikast için)'}
                  </label>
                  <select
                    value={pickedTargetGroupId}
                    onChange={(e) => setTargetGroupId(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-slate-100 outline-none"
                  >
                    {worldGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.leader.name})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                {ORG_COVERT_OPS_CATALOG.map((op) => {
                  const last = org.lastCovertDay?.[op.kind] ?? -999;
                  const wait = Math.max(0, op.cooldownDays - (state.day - last));
                  const chance = Math.min(96, Math.max(20, op.baseSuccess + Math.round((org.covertPower - 50) * 0.45)));
                  const blocked =
                    wait > 0 ||
                    org.funding < op.cost ||
                    (Boolean(op.needsTargetGroup) && !pickedTargetGroupId);
                  return (
                    <div key={op.kind} className="p-2 rounded-lg bg-slate-900/65 border border-slate-800/90 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-slate-100 leading-snug">
                            {isEn ? op.nameEN : op.nameTR}
                          </div>
                          <div className="text-[9px] text-emerald-300/90">+ {isEn ? op.prosEN : op.prosTR}</div>
                          <div className="text-[9px] text-rose-300/90">− {isEn ? op.consEN : op.consTR}</div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="text-[10px] font-bold text-amber-300">${op.cost.toLocaleString('tr-TR')}</div>
                          <div className="text-[9px] text-slate-400">%{chance}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => runAction((d) => orgCovertOp(d, op.kind, pickedTargetGroupId))}
                        className="w-full py-1.5 rounded bg-slate-800 hover:bg-rose-900/80 border border-slate-700 disabled:opacity-40 text-slate-100 font-semibold text-[10px] transition"
                      >
                        {wait > 0
                          ? isEn ? `Cooldown: ${wait}d` : `${wait} gün bekle`
                          : isEn ? `Execute ($${op.cost.toLocaleString()})` : `Operasyonu Başlat ($${op.cost.toLocaleString('tr-TR')})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

interface FoundNationModalProps {
  state: GameState;
  lang: Language;
  onUpdateState: (next: GameState) => void;
  onClose: () => void;
}

export const FoundNationModal: React.FC<FoundNationModalProps> = ({
  state,
  lang,
  onUpdateState,
  onClose,
}) => {
  const isEn = lang === 'en';
  const org = state.statelessOrg;
  const controlled = useMemo(
    () => (org ? getControlledProvsForOrg(state, org.orgId) : []),
    [state, org]
  );

  const [nationName, setNationName] = useState(
    org?.name ? org.name.replace(/\s+(Tarikatı|Örgütü|Hareketi|Cephesi)$/i, '').trim() || org.name : ''
  );
  const [religionId, setReligionId] = useState(
    org?.religionId || state.countries[org?.orgId || '']?.religionId || RELIGIONS[0]?.id || 'islam'
  );
  const [government, setGovernment] = useState<GovernmentType>(
    state.countries[org?.orgId || '']?.government || 'republic'
  );
  const [color, setColor] = useState(org?.color || '#10b981');
  const [capitalProvId, setCapitalProvId] = useState<number>(controlled[0]?.id || 0);
  const [endActiveWar, setEndActiveWar] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!org) return null;

  const handleFound = () => {
    if (!nationName.trim()) {
      setErr(isEn ? 'Enter a nation name!' : 'Lütfen bir ülke adı gir!');
      return;
    }
    const draft = cloneDraftForOrg(state);
    const leaderId = draft.countries[org.orgId]?.leaderId;
    if (leaderId && draft.characters[leaderId]) {
      draft.characters[leaderId] = { ...draft.characters[leaderId] };
    }
    for (const p of controlled) {
      if (draft.provinces[p.id]) draft.provinces[p.id] = { ...draft.provinces[p.id] };
    }
    const res = foundNationFromOrg(draft, {
      name: nationName.trim(),
      religionId,
      government,
      color,
      capitalProvinceId: capitalProvId || controlled[0]?.id || 0,
      endActiveWar,
    });
    if (!res.ok) {
      setErr(isEn ? res.msgEN : res.msgTR);
      return;
    }
    onUpdateState(draft);
    onClose();
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl cmd-drawer border border-amber-500/40 shadow-2xl overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-950/90">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-400" />
            <h3 className="font-display font-bold text-sm text-amber-300">
              {isEn ? 'Found Your Sovereign Nation' : 'Yeni Devletini İlan Et'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Kapat'}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
              {isEn ? 'Nation Name' : 'Ülke Adı'}
            </label>
            <input
              type="text"
              value={nationName}
              onChange={(e) => setNationName(e.target.value)}
              placeholder={isEn ? 'e.g. Republic of New Dawn' : 'Örn: Yeni Şafak Cumhuriyeti'}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                {isEn ? 'Official Religion' : 'Resmi Din'}
              </label>
              <select
                value={religionId}
                onChange={(e) => setReligionId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white text-[11px]"
              >
                {RELIGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isEn ? r.nameEN : r.nameTR}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                {isEn ? 'Government Type' : 'Yönetim Şekli'}
              </label>
              <select
                value={government}
                onChange={(e) => setGovernment(e.target.value as GovernmentType)}
                className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white text-[11px]"
              >
                {GOVERNMENTS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {isEn ? g.nameEN : g.nameTR}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {controlled.length > 0 && (
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                {isEn ? 'Capital Province' : 'Başkent Vilayeti'}
              </label>
              <select
                value={capitalProvId || controlled[0].id}
                onChange={(e) => setCapitalProvId(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-white text-[11px]"
              >
                {controlled.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
              {isEn ? 'Map Color' : 'Harita & Bayrak Rengi'}
            </label>
            <div className="flex flex-wrap gap-2">
              {ORG_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  onClick={() => setColor(sw)}
                  className={`w-7 h-7 rounded-full border-2 transition ${
                    color === sw ? 'border-white scale-110 shadow-lg' : 'border-slate-700 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: sw }}
                />
              ))}
            </div>
          </div>

          {org.activeWarId && state.wars[org.activeWarId] && (
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={endActiveWar}
                onChange={(e) => setEndActiveWar(e.target.checked)}
                className="rounded border-slate-600 accent-amber-500"
              />
              {isEn
                ? 'Sign ceasefire & peace (2-year truce) upon founding'
                : 'Devleti kurunca ateşkes & 2 yıllık barış imzala'}
            </label>
          )}

          {err && <div className="text-[11px] text-rose-400 font-semibold">{err}</div>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs"
            >
              {isEn ? 'Cancel' : 'Vazgeç'}
            </button>
            <button
              type="button"
              onClick={handleFound}
              className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <Crown className="w-3.5 h-3.5" />
              {isEn ? 'Proclaim Nation!' : 'Devleti İlan Et!'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StatelessOrgEconomyViewProps {
  state: GameState;
  lang: Language;
  onUpdateState: (next: GameState) => void;
  onNotify?: (msg: string) => void;
}

export const StatelessOrgEconomyView: React.FC<StatelessOrgEconomyViewProps> = ({
  state,
  lang,
  onUpdateState,
  onNotify,
}) => {
  const isEn = lang === 'en';
  const org = state.statelessOrg;
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  if (!org || !org.active) return null;

  const duesRate = org.duesRate || 'normal';
  const ledger = computeOrgLedger(state);
  const heat = Math.round(org.heat ?? 10);
  const duesCooldown = Math.max(0, 15 - (state.day - (org.lastDuesDay ?? -999)));
  const charityCooldown = Math.max(0, 20 - (state.day - (org.lastCharityDay ?? -999)));
  const history = org.ledgerHistory || [];

  const runFinAction = (fn: (draft: GameState) => { ok: boolean; msgTR: string; msgEN: string }) => {
    const draft = cloneDraftForOrg(state);
    const res = fn(draft);
    const txt = isEn ? res.msgEN : res.msgTR;
    setFeedback({ ok: res.ok, text: txt });
    onNotify?.(txt);
    if (res.ok) onUpdateState(draft);
  };

  return (
    <div className="space-y-3.5 text-xs text-slate-200">
      {/* Top KPI Row */}
      <div className="grid grid-cols-4 gap-2 pb-3 border-b border-slate-800 font-mono-num">
        <div>
          <div className="text-[10px] text-slate-400">{isEn ? 'Cash (USD)' : 'Gizli Kasa'}</div>
          <div className="text-sm font-bold text-emerald-300 mt-0.5">${org.funding.toLocaleString('tr-TR')}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">{isEn ? 'Monthly Net' : 'Aylık Net'}</div>
          <div className={`text-sm font-bold mt-0.5 ${ledger.net >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
            {ledger.net >= 0 ? '+' : ''}${ledger.net.toLocaleString('tr-TR')}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">{isEn ? 'Annual Est.' : 'Yıllık Tahmin'}</div>
          <div className={`text-sm font-bold mt-0.5 ${ledger.annualProjection.net >= 0 ? 'text-sky-300' : 'text-rose-400'}`}>
            {ledger.annualProjection.net >= 0 ? '+' : ''}${ledger.annualProjection.net.toLocaleString('tr-TR')}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">{isEn ? 'Heat Risk' : 'Dikkat Riski'}</div>
          <div className={`text-sm font-bold mt-0.5 flex items-center gap-1 ${heat >= 65 ? 'text-rose-400' : heat >= 40 ? 'text-amber-300' : 'text-emerald-300'}`}>
            {heat >= 65 && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
            %{heat}
          </div>
        </div>
      </div>

      {/* Itemized Income & Expense Ledger */}
      <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-800 font-mono-num">
        <div className="space-y-1.5">
          <div className="text-[10px] font-sans uppercase tracking-wider font-semibold text-emerald-300 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            {isEn ? 'Monthly Income' : 'Aylık Gelirler'}
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Member Dues' : 'Üye Aidatları'}</span>
            <span className="text-emerald-300">+${ledger.income.dues.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Donations' : 'Yardım / Bağış'}</span>
            <span className="text-emerald-300">+${ledger.income.donations.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'External Aid' : 'Dış Destek'}</span>
            <span className="text-emerald-300">+${ledger.income.external.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Black-Market' : 'Karaborsa Ağı'}</span>
            <span className="text-purple-300">+${ledger.income.smuggling.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Supply Sites' : 'Tedarik Noktaları'}</span>
            <span className="text-amber-300">+${ledger.income.supplySites.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px] font-bold pt-1 border-t border-slate-800/80">
            <span className="font-sans text-slate-200">{isEn ? 'Total' : 'Toplam Gelir'}</span>
            <span className="text-emerald-300">+${ledger.income.total.toLocaleString('tr-TR')}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-sans uppercase tracking-wider font-semibold text-rose-300 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5" />
            {isEn ? 'Monthly Expenses' : 'Aylık Giderler'}
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Center Rent' : 'Merkez Kiraları'}</span>
            <span className="text-rose-300">-${ledger.expense.rent.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Troop Upkeep' : 'Birlik Bakımı'}</span>
            <span className="text-rose-300">-${ledger.expense.upkeep.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Aid & Outreach' : 'Yardım / Kural'}</span>
            <span className="text-rose-300">-${ledger.expense.aid.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Gear Maint.' : 'Teçhizat Bakımı'}</span>
            <span className="text-rose-300">-${ledger.expense.gear.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="font-sans text-slate-400">{isEn ? 'Brokers' : 'Aracı Ücretleri'}</span>
            <span className="text-rose-300">-${ledger.expense.brokers.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex justify-between text-[11px] font-bold pt-1 border-t border-slate-800/80">
            <span className="font-sans text-slate-200">{isEn ? 'Total' : 'Toplam Gider'}</span>
            <span className="text-rose-300">-${ledger.expense.total.toLocaleString('tr-TR')}</span>
          </div>
        </div>
      </div>

      {/* Per-center rent itemization */}
      {ledger.rentItems.length > 0 && (
        <div className="space-y-1 pb-2.5 border-b border-slate-800">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            {isEn ? 'Rented Centers Breakdown' : 'Kiralık Merkez Detayı'} ({ledger.rentedCount})
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-num text-[10px]">
            {ledger.rentItems.map((ri) => (
              <div key={ri.provId} className="flex justify-between gap-2">
                <span className="font-sans text-slate-300 truncate">{ri.name}</span>
                <span className="text-rose-300 shrink-0">-${ri.rent.toLocaleString('tr-TR')}/{isEn ? 'mo' : 'ay'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`px-2.5 py-1.5 rounded-lg border text-[11px] ${
            feedback.ok
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Dues Policy */}
      <div className="space-y-2">
        <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
          {isEn ? 'Member Dues Policy' : 'Üye Aidat Politikası'}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ['low', isEn ? 'Low' : 'Düşük', isEn ? '+Growth' : '+Hızlı Katılım'],
            ['normal', isEn ? 'Normal' : 'Normal', isEn ? 'Balanced' : 'Dengeli'],
            ['high', isEn ? 'High' : 'Yüksek', isEn ? '+Cash -Morale' : '+Gelir -Moral'],
          ] as const).map(([val, lbl, hint]) => (
            <button
              key={val}
              type="button"
              onClick={() => runFinAction((d) => orgSetDuesRate(d, val))}
              className={`py-2 px-1.5 rounded-lg border text-center transition ${
                duesRate === val
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-[11px]">{lbl}</div>
              <div className="text-[9px] text-slate-400 mt-0.5">{hint}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Fundraising Actions */}
      <div className="space-y-1.5">
        <button
          type="button"
          disabled={duesCooldown > 0}
          onClick={() => runFinAction(orgCollectDues)}
          className="w-full p-2.5 rounded-lg bg-slate-900/80 hover:bg-emerald-950/50 disabled:opacity-45 border border-slate-800 hover:border-emerald-500/40 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2">
            <HandCoins className="w-4 h-4 text-emerald-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-emerald-200">
                {isEn ? 'Collect Member Dues' : 'Üyelerden Aidat / Para Topla'}
              </div>
              <div className="text-[10px] text-slate-400">
                {duesCooldown > 0
                  ? isEn ? `Ready in ${duesCooldown}d` : `${duesCooldown} gün sonra hazır`
                  : isEn ? `Collect from ${org.followers.toLocaleString()} members` : `${org.followers.toLocaleString('tr-TR')} üyeden tahsilat`}
              </div>
            </div>
          </div>
          <span className="font-mono-num text-[11px] font-bold text-emerald-300 shrink-0">+Aidat</span>
        </button>

        <button
          type="button"
          disabled={charityCooldown > 0}
          onClick={() => runFinAction(orgCharityCampaign)}
          className="w-full p-2.5 rounded-lg bg-slate-900/80 hover:bg-sky-950/50 disabled:opacity-45 border border-slate-800 hover:border-sky-500/40 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-sky-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-sky-200">
                {isEn ? 'Charity & Public Aid Drive' : 'Yardım & Bağış Kampanyası'}
              </div>
              <div className="text-[10px] text-slate-400">
                {charityCooldown > 0
                  ? isEn ? `Ready in ${charityCooldown}d` : `${charityCooldown} gün sonra hazır`
                  : isEn ? 'Funds + Members + Recognition +4' : 'Bağış + Üye + Tanınırlık +4'}
              </div>
            </div>
          </div>
          <span className="font-mono-num text-[10px] font-bold text-sky-300 shrink-0">+Fon / +Üye</span>
        </button>

        <button
          type="button"
          onClick={() => runFinAction(orgFundraise)}
          className="w-full p-2.5 rounded-lg bg-slate-900/80 hover:bg-purple-950/50 border border-slate-800 hover:border-purple-500/40 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-purple-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-purple-200">
                {isEn ? 'Secret Donors & Foreign Support' : 'Gizli Bağışçılar & Dış Destek'}
              </div>
              <div className="text-[10px] text-slate-400">
                {isEn ? 'Fast cash injection with slight exposure risk' : 'Hızlı nakit akışı, düşük iz sürülme riski'}
              </div>
            </div>
          </div>
          <span className="font-mono-num text-[10px] font-bold text-purple-200 shrink-0">+$2.800+</span>
        </button>
      </div>

      {/* 12-Month Ledger History Table */}
      {history.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-800">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            {isEn ? 'Monthly Ledger History (Last 12)' : 'Aylık Bilanço Geçmişi (Son 12 Ay)'}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[10px] font-mono-num">
              <thead className="text-slate-500 border-b border-slate-800">
                <tr>
                  <th className="text-left py-1 font-sans">{isEn ? 'Day' : 'Gün'}</th>
                  <th className="text-right py-1 font-sans">{isEn ? 'Income' : 'Gelir'}</th>
                  <th className="text-right py-1 font-sans">{isEn ? 'Expense' : 'Gider'}</th>
                  <th className="text-right py-1 font-sans">{isEn ? 'Rent' : 'Kira'}</th>
                  <th className="text-right py-1 font-sans">{isEn ? 'Net' : 'Net'}</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 12).map((row, i) => (
                  <tr key={`${row.day}_${i}`} className="border-b border-slate-800/40">
                    <td className="py-1 text-slate-400">G{row.day}</td>
                    <td className="py-1 text-right text-emerald-300">+${row.income.toLocaleString('tr-TR')}</td>
                    <td className="py-1 text-right text-rose-300">-${row.expense.toLocaleString('tr-TR')}</td>
                    <td className="py-1 text-right text-amber-300">-${row.rent.toLocaleString('tr-TR')}</td>
                    <td className={`py-1 text-right font-bold ${row.net >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                      {row.net >= 0 ? '+' : ''}${row.net.toLocaleString('tr-TR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Log */}
      {org.actionLog.length > 0 && (
        <div className="space-y-1 pt-1 border-t border-slate-800">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            {isEn ? 'Recent Ledger & Activity' : 'Son Kasa & Hareket Kayıtları'}
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
            {org.actionLog.slice(0, 6).map((entry, idx) => (
              <div key={`${entry.day}_${idx}`} className="text-[10px] text-slate-300 leading-snug">
                <span className="text-slate-500 font-mono-num mr-1.5">G{entry.day}</span>
                {isEn ? entry.textEN : entry.textTR}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
