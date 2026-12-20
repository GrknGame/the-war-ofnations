import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Flame,
  Send,
  ShieldAlert,
  Trophy,
  Truck,
  X,
} from 'lucide-react';
import { DisasterAidKind, GameState, Language } from '../types/game';
import {
  DISASTER_AID_LABELS,
  HUMANITARIAN_AGENCY_DEFS,
  HumanitarianAgencyId,
  approvePendingAid,
  canAid,
  dismissPendingAid,
  ensureHumanitarianAgencies,
  fundHumanitarianAgency,
  getAgencyDisplayName,
  getDisasterAidLeaderboard,
  sendDisasterAid,
  setAgencyAutoMode,
  triggerDebugDisaster,
} from '../engine/disastersAndAid';
import { formatCurrencyAmount } from '../engine/currency';
import { getCountryNameIntl } from '../i18n/translations';

interface DisastersPanelProps {
  state: GameState;
  lang: Language;
  onClose: () => void;
  mutate: (fn: (draft: GameState) => string | void) => void;
  onFocusProvince?: (provinceId: number) => void;
}

type PanelTab = 'disasters' | 'agencies' | 'logistics';
type FilterMode = 'mine' | 'neighbors' | 'aid_requested' | 'world';

const AID_KINDS: DisasterAidKind[] = ['food', 'shelter', 'medical', 'sar', 'fuel', 'financial'];

export const DisastersPanel: React.FC<DisastersPanelProps> = ({
  state,
  lang,
  onClose,
  mutate,
  onFocusProvince,
}) => {
  const playerC = state.countries[state.playerCountryId];
  const [panelTab, setPanelTab] = useState<PanelTab>('disasters');
  const [filter, setFilter] = useState<FilterMode>('world');
  const [selectedDisasterId, setSelectedDisasterId] = useState<string>('');
  const [aidKind, setAidKind] = useState<DisasterAidKind>('food');
  const [aidAmount, setAidAmount] = useState<number>(20);

  const neighborIds = useMemo(() => {
    const set = new Set<string>();
    if (!playerC) return set;
    for (const p of Object.values(state.provinces)) {
      if (p.owner !== playerC.id) continue;
      for (const adjId of p.neighbors || []) {
        const adj = state.provinces[adjId];
        if (adj && adj.owner && adj.owner !== playerC.id) set.add(adj.owner);
      }
    }
    return set;
  }, [state.provinces, playerC]);

  const disasters = useMemo(() => {
    const all = [...(state.activeDisasters || [])].sort((a, b) => b.severity - a.severity);
    if (!playerC) return all;
    if (filter === 'mine') return all.filter((d) => d.countryId === playerC.id);
    if (filter === 'neighbors') return all.filter((d) => neighborIds.has(d.countryId));
    if (filter === 'aid_requested') return all.filter((d) => d.aidRequested || d.severity >= 60);
    return all;
  }, [state.activeDisasters, filter, playerC, neighborIds]);

  const activeDisaster =
    disasters.find((d) => d.id === selectedDisasterId) || disasters[0] || null;

  const shipments = useMemo(() => {
    if (!playerC) return [];
    return (state.aidShipments || []).filter(
      (s) => s.senderCountryId === playerC.id || s.targetCountryId === playerC.id
    );
  }, [state.aidShipments, playerC]);

  const leaderboard = useMemo(() => getDisasterAidLeaderboard(state).slice(0, 6), [state]);

  const agencyStates = useMemo(() => {
    const map = new Map<
      HumanitarianAgencyId,
      { budgetUsd: number; autoMode: 'approval' | 'auto'; totalDispatchedUsd: number; operationsCount: number }
    >();
    const list = state.humanitarianAgencies || [];
    for (const a of list) map.set(a.id, a);
    return map;
  }, [state.humanitarianAgencies]);

  if (!playerC) return null;

  const gate = activeDisaster
    ? canAid(state, playerC.id, activeDisaster.id, aidKind, aidAmount)
    : null;

  const allDisasters = state.activeDisasters || [];
  const pendingApprovals = state.pendingAidApprovals || [];
  const totalAgencyBudget = (state.humanitarianAgencies || []).reduce((s, a) => s + a.budgetUsd, 0);
  const isTr = lang !== 'en';

  return (
    <aside className="w-[432px] max-w-[92vw] max-h-full cmd-drawer rounded-xl flex flex-col overflow-hidden text-xs text-slate-200">
      <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/40 flex items-center justify-center text-orange-400 shrink-0">
            <Flame className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider truncate">
              {isTr ? 'Küresel Afetler & Yardım' : 'Global Disasters & Aid'}
            </h3>
            <div className="text-[10px] text-slate-400 truncate">
              {isTr
                ? 'Kızılay · AFAD · IFRC · UN OCHA · WHO · WFP'
                : 'Red Crescent · AFAD · IFRC · UN OCHA · WHO · WFP'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {/* 3-KPI Strip */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="cmd-kpi-cell">
            <div className="cmd-section-label">{isTr ? 'Aktif Afet' : 'Active'}</div>
            <div className="font-mono-num text-sm font-bold text-amber-300 mt-0.5">{allDisasters.length}</div>
          </div>
          <div className="cmd-kpi-cell">
            <div className="cmd-section-label">{isTr ? 'Onay Bekleyen' : 'Approvals'}</div>
            <div className={`font-mono-num text-sm font-bold mt-0.5 ${pendingApprovals.length > 0 ? 'text-rose-400' : 'text-slate-200'}`}>
              {pendingApprovals.length}
            </div>
          </div>
          <div className="cmd-kpi-cell">
            <div className="cmd-section-label">{isTr ? 'Kurum Bütçesi' : 'Agency Pool'}</div>
            <div className="font-mono-num text-xs font-bold text-emerald-400 mt-0.5 truncate">
              {formatCurrencyAmount(totalAgencyBudget, playerC, { lang })}
            </div>
          </div>
        </div>

        {/* 3 Sub-Tabs */}
        <div className="cmd-subtabs grid grid-cols-3 gap-1 text-[10px]">
          {(
            [
              ['disasters', isTr ? 'Afetler' : 'Disasters'],
              ['agencies', isTr ? 'Kurumlar & Fon' : 'Agencies & Fund'],
              ['logistics', isTr ? 'Konvoylar & Sıra' : 'Convoys & Rank'],
            ] as [PanelTab, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPanelTab(id)}
              className={`py-1.5 px-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 transition flex items-center justify-center gap-1 ${
                panelTab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>{lbl}</span>
              {id === 'agencies' && pendingApprovals.length > 0 && (
                <span className="px-1 rounded bg-rose-600 text-white font-mono-num text-[9px] leading-tight">
                  {pendingApprovals.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Pending Approval Requests Banner (visible on any sub-tab when active!) */}
        {pendingApprovals.length > 0 && (
          <div className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-500/50 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              {isTr
                ? `Kurum Yardım Onayı (${pendingApprovals.length})`
                : `Agency Aid Approvals (${pendingApprovals.length})`}
            </div>
            {pendingApprovals.map((req) => {
              const def = HUMANITARIAN_AGENCY_DEFS.find((d) => d.id === req.agencyId);
              const kindLbl = isTr ? DISASTER_AID_LABELS[req.kind].tr : DISASTER_AID_LABELS[req.kind].en;
              return (
                <div key={req.id} className="p-2 rounded-lg bg-slate-950/85 border border-slate-800 space-y-1.5 text-[10px]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100 truncate">
                        {def ? getAgencyDisplayName(def, state, isTr) : req.agencyId}
                      </div>
                      <div className="text-slate-400">
                        {req.provinceName} ({req.disasterName}) · {req.amount} {DISASTER_AID_LABELS[req.kind].unitTR} {kindLbl}
                      </div>
                    </div>
                    <span className="font-mono-num text-amber-300 font-semibold shrink-0">
                      {formatCurrencyAmount(req.costUsd, playerC, { lang })}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => mutate((d) => approvePendingAid(d, req.id).msg)}
                      className="flex-1 py-1 rounded bg-emerald-600/85 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <Check className="w-3 h-3 shrink-0" />
                      {isTr ? 'Onayla ve Gönder' : 'Approve & Send'}
                    </button>
                    <button
                      type="button"
                      onClick={() => mutate((d) => dismissPendingAid(d, req.id).msg)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 whitespace-nowrap"
                    >
                      {isTr ? 'Reddet' : 'Dismiss'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 1: DISASTERS */}
        {panelTab === 'disasters' && (
          <div className="space-y-3">
            <div className="cmd-subtabs grid grid-cols-4 gap-1 text-[10px]">
              {(
                [
                  ['mine', isTr ? 'Ülkem' : 'Domestic'],
                  ['neighbors', isTr ? 'Komşular' : 'Neighbors'],
                  ['aid_requested', isTr ? 'Acil' : 'Urgent'],
                  ['world', isTr ? 'Dünya' : 'Global'],
                ] as [FilterMode, string][]
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`py-1 px-1 rounded-lg font-semibold whitespace-nowrap shrink-0 transition ${
                    filter === id ? 'bg-slate-700 text-amber-300' : 'text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {disasters.length === 0 ? (
                <div className="p-3 cmd-inset text-slate-400 text-center">
                  {isTr ? 'Bu filtrede aktif doğal afet bulunmuyor.' : 'No active disasters match this filter.'}
                </div>
              ) : (
                disasters.map((dis) => {
                  const targetC = state.countries[dis.countryId];
                  const selected = activeDisaster?.id === dis.id;
                  const daysLeft = Math.max(0, dis.expiresDay - state.day);
                  return (
                    <button
                      key={dis.id}
                      type="button"
                      onClick={() => {
                        setSelectedDisasterId(dis.id);
                        onFocusProvince?.(dis.provinceId);
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left space-y-1 transition ${
                        selected
                          ? 'bg-slate-900 border-orange-500/70'
                          : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100 truncate">
                          {dis.nameTR} · {dis.provinceName}
                        </span>
                        <span
                          className={`font-mono-num text-[10px] font-bold shrink-0 ${
                            dis.severity >= 70 ? 'text-rose-400' : 'text-amber-300'
                          }`}
                        >
                          %{dis.severity}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{targetC ? getCountryNameIntl(targetC, lang) : dis.countryId}</span>
                        <span className="font-mono-num">{isTr ? `${daysLeft} gün kaldı` : `${daysLeft}d left`}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {activeDisaster && (
              <div className="p-3 cmd-surface space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-orange-300 truncate">
                    {activeDisaster.provinceName} — {isTr ? 'İhtiyaç Tablosu' : 'Relief Needs'}
                  </span>
                  {activeDisaster.aidRequested && (
                    <span className="text-rose-400 font-semibold text-[10px] uppercase tracking-wider shrink-0">
                      {isTr ? 'Acil Çağrı' : 'Urgent'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {AID_KINDS.map((kind) => {
                    const need = activeDisaster.needs?.[kind] || 0;
                    const done = activeDisaster.fulfilled?.[kind] || 0;
                    const pct = need > 0 ? Math.min(100, Math.round((done / need) * 100)) : 100;
                    const label = isTr ? DISASTER_AID_LABELS[kind].tr : DISASTER_AID_LABELS[kind].en;
                    return (
                      <div key={kind} className="p-2 rounded-lg bg-slate-950/85 border border-slate-800/90 space-y-1">
                        <div className="flex justify-between text-[10px] gap-1">
                          <span className="text-slate-300 truncate">{label}</span>
                          <span className="font-mono-num text-amber-300 shrink-0">{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all ${pct >= 80 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-400' : 'bg-rose-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">{isTr ? 'Yardım Türü' : 'Aid Type'}</label>
                    <select
                      value={aidKind}
                      onChange={(e) => setAidKind(e.target.value as DisasterAidKind)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-100"
                    >
                      {AID_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {isTr ? DISASTER_AID_LABELS[k].tr : DISASTER_AID_LABELS[k].en}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">
                      {isTr ? 'Miktar' : 'Amount'} ({DISASTER_AID_LABELS[aidKind].unitTR})
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={200}
                      step={5}
                      value={aidAmount}
                      onChange={(e) => setAidAmount(Math.max(1, Number(e.target.value) || 10))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] font-mono-num text-slate-100"
                    />
                  </div>
                </div>

                {gate && (
                  <div className="p-2 rounded-lg bg-slate-950/90 border border-slate-800 text-[10px] space-y-1">
                    <div className="flex justify-between font-mono-num gap-2">
                      <span className="text-slate-400">{isTr ? 'Maliyet & Süre' : 'Cost & ETA'}</span>
                      <span className="text-amber-300 shrink-0">
                        {formatCurrencyAmount(gate.costUsd, playerC, { lang })} · {gate.transitDays}{isTr ? 'g' : 'd'} ({gate.mode.toUpperCase()})
                      </span>
                    </div>
                    {!gate.allowed && gate.reason && (
                      <div className="text-rose-400 flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3 shrink-0" />
                        <span>{gate.reason}</span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!gate?.allowed}
                  onClick={() =>
                    mutate((d) => sendDisasterAid(d, playerC.id, activeDisaster.id, aidKind, aidAmount).msg)
                  }
                  className="w-full py-2 px-3 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 disabled:opacity-45 text-white font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>{isTr ? 'Doğrudan Yardım Gönder' : 'Dispatch Direct Aid'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REAL HUMANITARIAN AGENCIES & BUDGET FUNDING */}
        {panelTab === 'agencies' && (
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[10px] text-slate-300 leading-relaxed">
              {isTr
                ? 'Gerçek yardım kurumlarına bütçe aktarın. Afet çıktığında kurumlar onayınızı ister; dilerseniz "Otomatik" modda doğrudan kendi bütçesinden sevk eder.'
                : 'Fund real humanitarian agencies. When disasters strike, agencies request your approval—or switch them to Auto mode to dispatch straight from their budget.'}
            </div>

            {HUMANITARIAN_AGENCY_DEFS.map((def) => {
              const st = agencyStates.get(def.id) || {
                budgetUsd: 0,
                autoMode: 'approval' as const,
                totalDispatchedUsd: 0,
                operationsCount: 0,
              };
              const opCost = Math.round(def.defaultAmount * def.unitCostUsd);
              const kindLbl = isTr ? DISASTER_AID_LABELS[def.primaryKind].tr : DISASTER_AID_LABELS[def.primaryKind].en;
              return (
                <div key={def.id} className="p-2.5 cmd-surface space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100 text-[11px] truncate">
                        {getAgencyDisplayName(def, state, isTr)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {isTr ? def.focusTR : def.focusEN}
                      </div>
                      <div className="text-[10px] text-sky-300/90 mt-0.5 font-mono-num">
                        {kindLbl} · {isTr ? `Sevk: ${formatCurrencyAmount(opCost, playerC, { lang })}` : `Op: ${formatCurrencyAmount(opCost, playerC, { lang })}`}
                        {def.domesticOnly ? (isTr ? ' · Yurt İçi' : ' · Domestic') : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[9px] text-slate-400 uppercase">{isTr ? 'Bütçe' : 'Budget'}</div>
                      <div className={`font-mono-num text-xs font-bold ${st.budgetUsd >= opCost ? 'text-emerald-400' : 'text-slate-300'}`}>
                        {formatCurrencyAmount(st.budgetUsd, playerC, { lang })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1">
                      {[250, 1000, 2500].map((localAmt) => (
                        <button
                          key={localAmt}
                          type="button"
                          onClick={() =>
                            mutate((d) => {
                              ensureHumanitarianAgencies(d);
                              const rate = Math.max(0.01, playerC.usdRate || 1);
                              const usdEquiv = localAmt / rate;
                              return fundHumanitarianAgency(d, playerC.id, def.id, usdEquiv, localAmt).msg;
                            })
                          }
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-emerald-700/70 text-[10px] font-mono-num text-slate-100 whitespace-nowrap transition"
                        >
                          +{localAmt >= 1000 ? `${localAmt / 1000}K` : localAmt} {playerC.currencyCode}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => mutate((d) => setAgencyAutoMode(d, def.id, 'approval').msg)}
                        className={`px-2 py-0.5 rounded font-semibold whitespace-nowrap transition ${
                          st.autoMode === 'approval' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {isTr ? 'Onaylı' : 'Ask'}
                      </button>
                      <button
                        type="button"
                        onClick={() => mutate((d) => setAgencyAutoMode(d, def.id, 'auto').msg)}
                        className={`px-2 py-0.5 rounded font-semibold whitespace-nowrap transition ${
                          st.autoMode === 'auto' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {isTr ? 'Otomatik' : 'Auto'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: CONVOYS & LEADERBOARD */}
        {panelTab === 'logistics' && (
          <div className="space-y-3">
            <div className="p-3 cmd-surface space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 shrink-0" /> {isTr ? 'Aktif Konvoylar' : 'Active Convoys'} ({shipments.length})
              </div>
              {shipments.length === 0 ? (
                <div className="text-[10px] text-slate-500">
                  {isTr ? 'Şu anda yolda yardım konvoyu bulunmuyor.' : 'No active aid convoys in transit.'}
                </div>
              ) : (
                shipments.map((s) => {
                  const targetC = state.countries[s.targetCountryId];
                  const elapsed = Math.max(0, state.day - s.startedDay);
                  const pct = Math.min(100, Math.round((elapsed / Math.max(1, s.totalDays)) * 100));
                  const eta = Math.max(0, s.arrivalDay - state.day);
                  return (
                    <div key={s.id} className="p-2 cmd-inset space-y-1 text-[10px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-200 font-medium truncate">
                          {isTr ? DISASTER_AID_LABELS[s.kind].tr : DISASTER_AID_LABELS[s.kind].en} ({s.amount}) →{' '}
                          {targetC ? getCountryNameIntl(targetC, lang) : s.targetCountryId}
                        </span>
                        <span className="font-mono-num text-amber-300 shrink-0">{eta}{isTr ? 'g' : 'd'}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                      </div>
                      {(s.interceptedPct || 0) > 0 && (
                        <div className="text-rose-400">
                          {isTr ? `Koridor kesintisi: %${s.interceptedPct}` : `Corridor loss: ${s.interceptedPct}%`}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 cmd-surface space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 shrink-0" /> {isTr ? 'İnsani Yardım Sıralaması' : 'Aid Leaderboard'}
                </span>
                <button
                  type="button"
                  onClick={() => mutate((d) => triggerDebugDisaster(d, playerC.id).msg)}
                  className="px-2 py-0.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-200 text-[10px] font-semibold whitespace-nowrap shrink-0 transition"
                >
                  {isTr ? '+ Test Afeti' : '+ Test'}
                </button>
              </div>
              {leaderboard.length === 0 ? (
                <div className="text-[10px] text-slate-500">
                  {isTr ? 'Henüz küresel insani yardım puanı kaydedilmedi.' : 'No humanitarian points recorded yet.'}
                </div>
              ) : (
                leaderboard.map((row, idx) => (
                  <div key={row.countryId} className="flex items-center justify-between text-[11px] py-0.5">
                    <span className="text-slate-200 truncate">
                      <span className="text-slate-500 font-mono-num mr-1">#{idx + 1}</span>
                      {row.name}
                    </span>
                    <span className="font-mono-num text-emerald-400 font-semibold shrink-0">
                      {row.points} {isTr ? 'puan' : 'pts'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
