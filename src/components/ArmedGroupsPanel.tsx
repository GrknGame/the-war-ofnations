import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  DollarSign,
  Eye,
  Flame,
  HeartHandshake,
  Search,
  ShieldAlert,
  Swords,
  UserX,
  X,
} from 'lucide-react';
import {
  ArmedGroupIdeology,
  GameState,
} from '../types/game';
import {
  GROUP_STATUS_LABELS_TR,
  IDEOLOGY_LABELS_TR,
  INCOME_SOURCE_LABELS_TR,
} from '../data/armedGroupsCatalog';
import {
  canOperateCrossBorderAgainstGroup,
  computeArmedGroupCountryImpact,
  computeThreatScoreForCountry,
  CounterMeasureOpType,
  getGroupIntelForCountry,
  investGroupCounterIntel,
  ORG_ACTION_LABELS_TR,
  OrgActionType,
  proposeCounterTerrorCoalition,
  runCounterTerrorOp,
  sponsorArmedGroupSecretly,
  triggerDebugOrgAction,
} from '../engine/armedGroups';
import { PortraitAvatar } from './PortraitAvatar';
import { convertUsdToCountryTreasury } from '../engine/internationalTrade';
import { respondToWeakStateOrgAid, WEAK_AID_COSTS } from '../engine/orgAidAndPacts';

interface ArmedGroupsPanelProps {
  state: GameState;
  showArmedGroupsOverlay: boolean;
  onToggleArmedGroupsOverlay: () => void;
  onFocusProvince?: (provinceId: number) => void;
  embedded?: boolean;
  onClose?: () => void;
  mutate: (fn: (draft: GameState) => string | void) => void;
}

export const ArmedGroupsPanel: React.FC<ArmedGroupsPanelProps> = ({
  state,
  showArmedGroupsOverlay,
  onToggleArmedGroupsOverlay,
  onFocusProvince,
  embedded = false,
  onClose,
  mutate,
}) => {
  const playerC = state.countries[state.playerCountryId];
  const [searchQuery, setSearchQuery] = useState('');
  const [ideologyFilter, setIdeologyFilter] = useState<ArmedGroupIdeology | 'all'>('all');
  const [threatFilter, setThreatFilter] = useState<'all' | 'domestic' | 'threatening' | 'disbanding'>('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('ISIS');
  const [allowUnauthorized, setAllowUnauthorized] = useState(false);
  const [coalitionPartnerId, setCoalitionPartnerId] = useState<string>('USA');
  const [debugAction, setDebugAction] = useState<OrgActionType>('military_raid');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isGroupInCountry = (g: NonNullable<GameState['armedGroups']>[string], countryId: string) => {
    if (g.primaryCountryIds.includes(countryId)) return true;
    return Object.keys(g.provinceInfluence || {}).some((pid) => state.provinces[Number(pid)]?.owner === countryId);
  };

  const groupsList = useMemo(() => {
    const all = Object.values(state.armedGroups || {});
    const q = searchQuery.trim().toLowerCase();
    return all
      .filter((g) => {
        if (ideologyFilter !== 'all' && g.ideology !== ideologyFilter) return false;
        if (threatFilter === 'domestic' && !isGroupInCountry(g, state.playerCountryId)) {
          return false;
        }
        if (threatFilter === 'threatening' && computeThreatScoreForCountry(state, state.playerCountryId, g) < 20) {
          return false;
        }
        if (threatFilter === 'disbanding' && g.status !== 'disbanding' && g.status !== 'dissolved') {
          return false;
        }
        if (
          q &&
          !g.name.toLowerCase().includes(q) &&
          !g.shortName.toLowerCase().includes(q) &&
          !g.regions.some((r) => r.toLowerCase().includes(q))
        ) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          computeThreatScoreForCountry(state, state.playerCountryId, b) -
          computeThreatScoreForCountry(state, state.playerCountryId, a)
      );
  }, [state, searchQuery, ideologyFilter, threatFilter]);

  const partners = useMemo(
    () =>
      Object.values(state.countries)
        .filter((c) => !c.isExileMode && !c.id.startsWith('REB_') && c.id !== state.playerCountryId)
        .sort((a, b) => a.globalRank - b.globalRank)
        .slice(0, 40),
    [state.countries, state.playerCountryId]
  );

  if (!playerC) return null;

  const countryImpact = computeArmedGroupCountryImpact(state, playerC.id);
  const selectedGroup =
    (state.armedGroups && state.armedGroups[selectedGroupId]) || groupsList[0] || Object.values(state.armedGroups || {})[0];

  const runAction = (fn: (d: GameState) => string | void) => {
    mutate((d) => {
      const msg = fn(d);
      if (typeof msg === 'string') setStatusMsg(msg);
      return msg;
    });
  };

  const intelScore = selectedGroup ? getGroupIntelForCountry(state, playerC.id, selectedGroup.id) : 0;
  const threatScore = selectedGroup ? computeThreatScoreForCountry(state, playerC.id, selectedGroup) : 0;
  const crossCheck = selectedGroup ? canOperateCrossBorderAgainstGroup(state, playerC.id, selectedGroup) : null;
  const intelCost = convertUsdToCountryTreasury(450, playerC);
  const sponsorCost = convertUsdToCountryTreasury(800, playerC);

  const opButtons: Array<{
    op: CounterMeasureOpType;
    label: string;
    usd: number;
    minIntel: number;
    kinetic: boolean;
  }> = [
    { op: 'ground_op', label: 'Kara Operasyonu', usd: 750, minIntel: 0, kinetic: true },
    { op: 'airstrike_uav', label: 'SİHA / Hava Harekâtı', usd: 620, minIntel: 0, kinetic: true },
    { op: 'special_forces', label: 'Özel Kuvvet Baskını', usd: 540, minIntel: 30, kinetic: true },
    { op: 'leader_target', label: 'Lider Hedefleme', usd: 850, minIntel: 50, kinetic: true },
    { op: 'border_security', label: 'Sınır & İç İstihbarat', usd: 480, minIntel: 0, kinetic: false },
    { op: 'financial_disruption', label: 'Finansmanı Kes & Baskı', usd: 420, minIntel: 0, kinetic: false },
    { op: 'soft_power', label: 'Bölgesel Kalkınma & Uyum', usd: 520, minIntel: 0, kinetic: false },
    { op: 'disarmament_talks', label: 'Silahsızlanma Müzakeresi', usd: 300, minIntel: 0, kinetic: false },
  ];

  const ContainerTag = embedded ? 'div' : 'aside';
  return (
    <ContainerTag
      className={
        embedded
          ? 'flex flex-col space-y-2.5 text-xs'
          : 'w-[450px] max-w-[90vw] max-h-full flex flex-col cmd-drawer rounded-xl text-xs overflow-hidden'
      }
    >
      {/* Header */}
      {!embedded ? (
        <div className="shrink-0 px-4 py-3 border-b border-slate-800/80 bg-slate-900/85 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider truncate">
                Devlet Dışı Silahlı Örgütler
              </h3>
              <div className="text-[10px] text-slate-400 truncate">
                Küresel Güvenlik İzleme · Bölgesel Etki & Karşı Tedbirler
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleArmedGroupsOverlay}
              className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                showArmedGroupsOverlay
                  ? 'bg-rose-600 text-white border-rose-400'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="w-3 h-3" /> Harita Katmanı
            </button>
            <button onClick={() => onClose?.()} className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800" title="Kapat">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 p-2.5 cmd-surface">
          <div className="min-w-0">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>İç Güvenlik & Örgüt İstihbaratı</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono-num mt-0.5">
              İç Güvenlik: <b className={countryImpact.internalSecurityScore < 60 ? 'text-rose-400' : 'text-emerald-400'}>%{countryImpact.internalSecurityScore}</b>
              {' · '}Sınır İçi Örgüt: <b className="text-amber-300">{countryImpact.domesticGroupCount}</b>
              {' · '}Ekonomik Etki: <b className={countryImpact.economicPenaltyPct > 0 ? 'text-rose-400' : 'text-slate-300'}>-%{countryImpact.economicPenaltyPct}</b>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleArmedGroupsOverlay}
            className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
              showArmedGroupsOverlay
                ? 'bg-rose-600 text-white border-rose-400'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="w-3 h-3" /> Harita
          </button>
        </div>
      )}

      {/* Filters */}
      <div className={embedded ? 'p-2.5 cmd-surface space-y-1.5' : 'shrink-0 px-4 py-2 border-b border-slate-800 bg-slate-900/40 space-y-1.5'}>
        <div className="flex gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Örgüt veya bölge ara..."
              className="w-full bg-slate-950 border border-slate-700 rounded pl-8 pr-2 py-1.5 text-[11px] text-slate-100"
            />
          </div>
          <select
            value={ideologyFilter}
            onChange={(e) => setIdeologyFilter(e.target.value as ArmedGroupIdeology | 'all')}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 max-w-[140px]"
          >
            <option value="all">Tüm Türler</option>
            {(Object.keys(IDEOLOGY_LABELS_TR) as ArmedGroupIdeology[]).map((k) => (
              <option key={k} value={k}>
                {IDEOLOGY_LABELS_TR[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-4 gap-1 text-[10px]">
          {([
            ['all', `Tümü (${Object.keys(state.armedGroups || {}).length})`],
            ['domestic', `Sınırlarımda`],
            ['threatening', 'Tehdit'],
            ['disbanding', 'Dağılan'],
          ] as const).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setThreatFilter(id)}
              className={`py-1 px-1 rounded font-semibold truncate ${
                threatFilter === id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className={embedded ? 'px-3 py-2 rounded bg-slate-900 border border-amber-500/40 text-amber-200 flex items-center justify-between gap-2 text-[11px]' : 'shrink-0 mx-4 mt-2 px-3 py-2 rounded bg-slate-900 border border-amber-500/40 text-amber-200 flex items-center justify-between gap-2 text-[11px]'}>
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-slate-400 hover:text-white shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Body */}
      <div className={embedded ? 'space-y-3' : 'flex-1 min-h-0 overflow-y-auto p-4 space-y-3'}>
        {/* Weak-State Org/Sect War Aid Requests */}
        {(() => {
          const pendingAid = (state.weakStateAidRequests || []).filter((r) => r.status === 'pending');
          if (pendingAid.length === 0) return null;
          return (
            <div className="p-2.5 rounded-xl bg-rose-950/35 border border-rose-500/40 space-y-2 text-[10px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-rose-200 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>Yardım Talepleri (Örgüt & Tarikat Savaşı)</span>
                </span>
                <span className="font-mono-num text-rose-300 font-bold">{pendingAid.length}</span>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                {pendingAid.map((req) => {
                  const reqC = state.countries[req.requesterCountryId];
                  return (
                    <div key={req.id} className="p-2 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100 truncate">
                          {reqC?.nameTR || req.requesterCountryId} · <span className="text-amber-300">{req.groupName}</span>
                        </span>
                        <span className="font-mono-num text-[9px] text-rose-400 shrink-0">
                          {req.groupKind === 'sect' ? 'Tarikat' : 'Örgüt'} · %{req.severity}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 leading-snug">{req.messageTR}</div>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => runAction((d) => respondToWeakStateOrgAid(d, req.id, 'intel_finance').msg)}
                          className="py-1 px-1.5 rounded bg-sky-900/60 hover:bg-sky-800 text-sky-100 font-semibold whitespace-nowrap"
                        >
                          İstihbarat/Mali ({WEAK_AID_COSTS.intel_finance.usd})
                        </button>
                        <button
                          type="button"
                          onClick={() => runAction((d) => respondToWeakStateOrgAid(d, req.id, 'military_aid').msg)}
                          className="py-1 px-1.5 rounded bg-amber-600/35 hover:bg-amber-600/55 border border-amber-500/40 text-amber-100 font-semibold whitespace-nowrap"
                        >
                          Askerî ({WEAK_AID_COSTS.military_aid.usd}+{WEAK_AID_COSTS.military_aid.oil}P)
                        </button>
                        <button
                          type="button"
                          onClick={() => runAction((d) => respondToWeakStateOrgAid(d, req.id, 'joint_op').msg)}
                          className="py-1 px-1.5 rounded bg-emerald-700/45 hover:bg-emerald-700/65 border border-emerald-500/40 text-emerald-100 font-semibold whitespace-nowrap"
                        >
                          Ortak Op. ({WEAK_AID_COSTS.joint_op.usd}+{WEAK_AID_COSTS.joint_op.oil}P)
                        </button>
                        <button
                          type="button"
                          onClick={() => runAction((d) => respondToWeakStateOrgAid(d, req.id, 'decline').msg)}
                          className="py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold whitespace-nowrap"
                        >
                          Reddet
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Horizontal selector list */}
        <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
          {groupsList.map((g) => {
            const active = selectedGroup?.id === g.id;
            const thr = computeThreatScoreForCountry(state, playerC.id, g);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGroupId(g.id)}
                className={`p-2 rounded border text-left transition ${
                  active
                    ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold truncate">{g.shortName}</span>
                  {thr >= 25 && (
                    <span className="font-mono-num text-[10px] text-rose-400 shrink-0">%{thr}</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {GROUP_STATUS_LABELS_TR[g.status]} · {g.fighters.toLocaleString('tr-TR')}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Armed Group Card */}
        {selectedGroup && (
          <div className="space-y-3">
            {/* Overview & Stats */}
            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-slate-100">{selectedGroup.name}</div>
                  <div className="text-[10px] text-slate-400">
                    {IDEOLOGY_LABELS_TR[selectedGroup.ideology]} · Kuruluş: {selectedGroup.foundedYear}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                    selectedGroup.status === 'active'
                      ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                      : selectedGroup.status === 'disbanding'
                      ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                      : selectedGroup.status === 'dissolved'
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-800 border-slate-600 text-slate-300'
                  }`}
                >
                  {GROUP_STATUS_LABELS_TR[selectedGroup.status]}
                </span>
              </div>
              {selectedGroup.statusNoteTR && (
                <div className="text-[11px] text-amber-200/90 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5">
                  {selectedGroup.statusNoteTR}
                </div>
              )}

              <div className="grid grid-cols-3 gap-1.5 font-mono-num text-[11px]">
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Militan Gücü</div>
                  <div className="text-slate-100 font-bold">{selectedGroup.fighters.toLocaleString('tr-TR')}</div>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Silah & Moral</div>
                  <div className="text-amber-300 font-bold">
                    Sv.{selectedGroup.weaponLevel} · %{selectedGroup.morale}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400">İstihbarat / Tehdit</div>
                  <div className="text-sky-300 font-bold">
                    %{intelScore} / <span className={threatScore >= 35 ? 'text-rose-400' : 'text-slate-300'}>%{threatScore}</span>
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-slate-400 space-y-1 pt-1">
                <div>
                  <strong className="text-slate-300">Gelir Kaynakları:</strong>{' '}
                  {selectedGroup.incomeSources.map((s) => INCOME_SOURCE_LABELS_TR[s]).join(', ')} · Bütçe:{' '}
                  <span className="font-mono-num text-emerald-300">${selectedGroup.treasury.toLocaleString('tr-TR')}</span>
                </div>
                <div>
                  <strong className="text-slate-300">Hedef Ülkeler:</strong>{' '}
                  {selectedGroup.hostileStateIds.length > 0
                    ? selectedGroup.hostileStateIds.map((id) => state.countries[id]?.nameTR || id).join(', ')
                    : 'Belirgin düşman devlet kaydı yok'}
                </div>
                {selectedGroup.sponsorStateIds.length > 0 && (
                  <div>
                    <strong className="text-slate-300">Bilinen/Şüpheli Destekçiler:</strong>{' '}
                    {selectedGroup.sponsorStateIds.map((id) => state.countries[id]?.nameTR || id).join(', ')}
                  </div>
                )}
              </div>

              {/* Controlled & Influenced Provinces */}
              <div className="border-t border-slate-800 pt-2 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  Kontrol & Etki Bölgeleri ({selectedGroup.regions.join(', ')})
                </div>
                {(() => {
                  const entries = Object.entries(selectedGroup.provinceInfluence || {})
                    .map(([pidStr, inf]) => ({ prov: state.provinces[Number(pidStr)], inf }))
                    .filter((x): x is { prov: NonNullable<typeof state.provinces[number]>; inf: number } => Boolean(x.prov && x.inf > 0))
                    .sort((a, b) => b.inf - a.inf)
                    .slice(0, 6);
                  if (entries.length === 0) {
                    return (
                      <div className="text-[10px] text-slate-500">
                        Aktif eyalet hücresi tespit edilmedi · Ana Ülke:{' '}
                        {selectedGroup.primaryCountryIds.map((id) => state.countries[id]?.nameTR || id).join(', ')}
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-1">
                      {entries.map(({ prov, inf }) => {
                        const isOccupiedByOrg = prov.occupiedBy === `REB_ORG_${selectedGroup.id}`;
                        const ownerName = state.countries[prov.owner]?.nameTR || prov.owner;
                        return (
                          <div key={prov.id} className="p-1.5 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-[10px]">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-100 font-semibold truncate">{prov.name}</span>
                                <span className="text-slate-500 truncate">({ownerName})</span>
                                {isOccupiedByOrg && (
                                  <span className="px-1 py-0.5 rounded bg-rose-900/70 border border-rose-500/50 text-rose-200 text-[9px] font-bold shrink-0">
                                    Fiilî Kontrol
                                  </span>
                                )}
                              </div>
                              <div className="h-1 rounded bg-slate-900 overflow-hidden mt-1">
                                <div
                                  className={`h-full ${inf >= 70 ? 'bg-rose-500' : inf >= 40 ? 'bg-amber-400' : 'bg-sky-500'}`}
                                  style={{ width: `${Math.min(100, inf)}%` }}
                                />
                              </div>
                            </div>
                            <span className="font-mono-num text-amber-300 font-bold shrink-0">%{Math.round(inf)}</span>
                            {onFocusProvince && (
                              <button
                                type="button"
                                onClick={() => onFocusProvince(prov.id)}
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 shrink-0"
                              >
                                Odakla
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Leader Card */}
            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                Örgüt Lideri & Komuta Yapısı
              </div>
              <div className="flex items-center gap-2.5">
                <PortraitAvatar dna={selectedGroup.leader.dna} age={selectedGroup.leader.age} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-100 truncate">
                    {selectedGroup.leader.name} ({selectedGroup.leader.age})
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono-num">
                    Karizma: {selectedGroup.leader.traits.charisma} · Gizlilik: {selectedGroup.leader.traits.caution} · Askerî: {selectedGroup.leader.traits.militarySkill}
                  </div>
                  <div className="text-[10px] text-slate-300 mt-0.5">{selectedGroup.leader.bioTR}</div>
                </div>
              </div>
              {selectedGroup.formerLeaders.length > 0 && (
                <div className="text-[10px] text-slate-400 border-t border-slate-800 pt-1.5">
                  Önceki Komutanlar: {selectedGroup.formerLeaders.slice(0, 3).map((fl) => `${fl.name} (${fl.status === 'dead' ? 'Etkisiz' : 'Yakalandı'})`).join(' · ')}
                </div>
              )}
            </div>

            {/* Counter-Measures */}
            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                  Karşı Tedbirler & Operasyonlar
                </span>
                <button
                  type="button"
                  disabled={playerC.economy.treasury < intelCost}
                  onClick={() => runAction((d) => investGroupCounterIntel(d, playerC.id, selectedGroup.id, 450).msg)}
                  className="px-2 py-1 rounded bg-sky-800 hover:bg-sky-700 disabled:opacity-40 text-white text-[10px] font-semibold font-mono-num"
                >
                  +İstihbarat ({intelCost.toLocaleString('tr-TR')})
                </button>
              </div>

              {crossCheck && !crossCheck.allowed && (
                <div className="p-2 rounded bg-amber-950/40 border border-amber-500/30 text-[10px] text-amber-200 space-y-1">
                  <div className="flex items-center gap-1 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {crossCheck.reasonTR}
                  </div>
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                    <input
                      type="checkbox"
                      checked={allowUnauthorized}
                      onChange={(e) => setAllowUnauthorized(e.target.checked)}
                      className="accent-rose-500"
                    />
                    <span>Yetkisiz sınır ötesi müdahale seçeneğini aç (Egemenlik ihlali & kriz)</span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                {opButtons.map((btn) => {
                  const cost = convertUsdToCountryTreasury(btn.usd, playerC);
                  const lackTreasury = playerC.economy.treasury < cost;
                  const lackIntel = intelScore < btn.minIntel;
                  const lackCrossBorder = btn.kinetic && crossCheck && !crossCheck.allowed && !allowUnauthorized;
                  const disabled = selectedGroup.status === 'dissolved' || lackTreasury || lackIntel || Boolean(lackCrossBorder);
                  const disabledReason = selectedGroup.status === 'dissolved'
                    ? 'Örgüt dağıldı'
                    : lackCrossBorder
                    ? crossCheck?.reasonTR
                    : lackIntel
                    ? `İstihbarat puanı yetersiz (En az %${btn.minIntel})`
                    : lackTreasury
                    ? `Bütçe yetersiz (${cost.toLocaleString('tr-TR')} gerekli)`
                    : '';

                  return (
                    <button
                      key={btn.op}
                      type="button"
                      disabled={disabled}
                      title={disabledReason || btn.label}
                      onClick={() =>
                        runAction((d) =>
                          runCounterTerrorOp(d, playerC.id, selectedGroup.id, btn.op, allowUnauthorized).msg
                        )
                      }
                      className="p-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 disabled:opacity-40 text-left space-y-0.5"
                    >
                      <div className="font-semibold text-slate-100 flex items-center justify-between gap-1">
                        <span className="truncate">{btn.label}</span>
                        {btn.op === 'leader_target' ? (
                          <Crosshair className="w-3 h-3 text-rose-400 shrink-0" />
                        ) : btn.op === 'disarmament_talks' ? (
                          <HeartHandshake className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : (
                          <Swords className="w-3 h-3 text-amber-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono-num text-slate-400 truncate">
                        {disabledReason ? (
                          <span className="text-rose-300">{disabledReason}</span>
                        ) : (
                          <span>
                            {cost.toLocaleString('tr-TR')} {playerC.currencyCode}
                            {btn.minIntel > 0 ? ` · Min %${btn.minIntel} İst.` : ''}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Covert Sponsorship & Coalition Diplomacy */}
            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                Örtülü Diplomasi & Güvenlik Koalisyonu
              </div>
              <div className="flex gap-1.5">
                <select
                  value={coalitionPartnerId}
                  onChange={(e) => setCoalitionPartnerId(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.globalRank} {p.nameTR}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    runAction((d) =>
                      proposeCounterTerrorCoalition(d, playerC.id, coalitionPartnerId, selectedGroup.id).msg
                    )
                  }
                  className="px-2.5 py-1 rounded bg-emerald-800 hover:bg-emerald-700 text-white text-[10px] font-semibold whitespace-nowrap shrink-0"
                >
                  Ortak Koalisyon Kur
                </button>
              </div>
              <button
                type="button"
                disabled={(playerC.economy.secretTreasury || 0) < sponsorCost || selectedGroup.status === 'dissolved'}
                onClick={() =>
                  runAction((d) => sponsorArmedGroupSecretly(d, playerC.id, selectedGroup.id, 800).msg)
                }
                className="w-full py-1.5 px-2.5 rounded bg-slate-950 hover:bg-rose-950/50 border border-rose-500/40 disabled:opacity-40 text-rose-200 text-[10px] font-semibold flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-1">
                  <DollarSign className="w-3 h-3" /> Gizli Kasa İle Örtülü Destek (İfşa Riskli)
                </span>
                <span className="font-mono-num">{sponsorCost.toLocaleString('tr-TR')} {playerC.currencyCode}</span>
              </button>
            </div>

            {/* History & Debug Trigger */}
            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Eylem Geçmişi & Test Tetikleyici
                </span>
                <div className="flex items-center gap-1">
                  <select
                    value={debugAction}
                    onChange={(e) => setDebugAction(e.target.value as OrgActionType)}
                    className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-slate-200"
                  >
                    {(Object.keys(ORG_ACTION_LABELS_TR) as OrgActionType[]).map((k) => (
                      <option key={k} value={k}>
                        {ORG_ACTION_LABELS_TR[k]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => runAction((d) => triggerDebugOrgAction(d, selectedGroup.id, debugAction).msg)}
                    className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-[10px] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Flame className="w-3 h-3" /> Örgüt Eylemi Tetikle
                  </button>
                </div>
              </div>

              {selectedGroup.actionHistory.length === 0 ? (
                <div className="text-[10px] text-slate-500">Henüz kayıtlı yeni saha eylemi yok.</div>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {selectedGroup.actionHistory.slice(0, 10).map((h) => (
                    <div key={h.id} className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px]">
                      <div className="text-slate-200">{h.summaryTR}</div>
                      <div className="text-slate-500 font-mono-num">{h.dateStr}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ContainerTag>
  );
};
