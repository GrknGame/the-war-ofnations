import React, { useMemo, useState } from 'react';
import { Flame, Send, ShieldAlert, Trophy, Truck, X } from 'lucide-react';
import { DisasterAidKind, GameState, Language } from '../types/game';
import {
  DISASTER_AID_LABELS,
  canAid,
  getDisasterAidLeaderboard,
  sendDisasterAid,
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

  const leaderboard = useMemo(() => getDisasterAidLeaderboard(state).slice(0, 5), [state]);

  if (!playerC) return null;

  const gate = activeDisaster
    ? canAid(state, playerC.id, activeDisaster.id, aidKind, aidAmount)
    : null;

  const allDisasters = state.activeDisasters || [];
  const urgentCount = allDisasters.filter((d) => d.aidRequested || d.severity >= 60).length;

  return (
    <aside className="w-[428px] max-w-[90vw] max-h-full cmd-drawer rounded-xl flex flex-col overflow-hidden text-xs text-slate-200">
      <div className="px-4 py-3 bg-slate-900/85 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/40 flex items-center justify-center text-orange-400 shrink-0">
            <Flame className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider truncate">
              Küresel Doğal Afetler & Yardım
            </h3>
            <div className="text-[10px] text-slate-400 truncate">
              Acil Lojistik · İnsani Yardım Koridorları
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
        {/* 3-KPI Command Strip */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="cmd-kpi-cell">
            <div className="cmd-section-label">Aktif Afet</div>
            <div className="font-mono-num text-xs font-bold text-amber-300 mt-0.5">{allDisasters.length}</div>
          </div>
          <div className="cmd-kpi-cell">
            <div className="cmd-section-label">Acil Çağrı</div>
            <div className={`font-mono-num text-xs font-bold mt-0.5 ${urgentCount > 0 ? 'text-rose-400' : 'text-slate-200'}`}>
              {urgentCount}
            </div>
          </div>
          <div className="cmd-kpi-cell">
            <div className="cmd-section-label">Konvoylarım</div>
            <div className="font-mono-num text-xs font-bold text-sky-300 mt-0.5">{shipments.length}</div>
          </div>
        </div>

        {/* 4 Filters */}
        <div className="cmd-subtabs grid grid-cols-4 gap-1 text-[10px]">
          {(
            [
              ['mine', 'Benim Ülkem'],
              ['neighbors', 'Komşular'],
              ['aid_requested', 'Acil Çağrı'],
              ['world', 'Tüm Dünya'],
            ] as [FilterMode, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`py-1.5 px-1 rounded-lg font-semibold whitespace-nowrap truncate transition ${
                filter === id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Active Disasters List */}
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {disasters.length === 0 ? (
            <div className="p-3 cmd-inset text-slate-400 text-center">
              Bu filtrede aktif doğal afet bulunmuyor.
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
                      className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold shrink-0 ${
                        dis.severity >= 70
                          ? 'bg-rose-600/30 border border-rose-500/60 text-rose-200'
                          : 'bg-amber-500/20 border border-amber-500/40 text-amber-200'
                      }`}
                    >
                      Şiddet %{dis.severity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>{targetC ? getCountryNameIntl(targetC, lang) : dis.countryId}</span>
                    <span className="font-mono-num">{daysLeft} gün kaldı</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Disaster 6-Need Bars + Aid Dispatch */}
        {activeDisaster && (
          <div className="p-3 cmd-surface space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-orange-300">
                {activeDisaster.provinceName} İnsani İhtiyaç Durumu
              </span>
              {activeDisaster.aidRequested && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[9px] font-semibold">
                  ACİL ÇAĞRI
                </span>
              )}
            </div>

          <div className="grid grid-cols-2 gap-1.5">
            {AID_KINDS.map((kind) => {
              const need = activeDisaster.needs?.[kind] || 0;
              const done = activeDisaster.fulfilled?.[kind] || 0;
              const pct = need > 0 ? Math.min(100, Math.round((done / need) * 100)) : 100;
              const label = lang === 'tr' ? DISASTER_AID_LABELS[kind].tr : DISASTER_AID_LABELS[kind].en;
              return (
                <div key={kind} className="p-1.5 rounded bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-300 truncate">{label}</span>
                    <span className="font-mono-num text-amber-300">{pct}%</span>
                  </div>
                  <div className="h-1 rounded bg-slate-800 overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Yardım Türü</label>
              <select
                value={aidKind}
                onChange={(e) => setAidKind(e.target.value as DisasterAidKind)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
              >
                {AID_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {lang === 'tr' ? DISASTER_AID_LABELS[k].tr : DISASTER_AID_LABELS[k].en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">
                Miktar ({DISASTER_AID_LABELS[aidKind].unitTR})
              </label>
              <input
                type="number"
                min={5}
                max={200}
                step={5}
                value={aidAmount}
                onChange={(e) => setAidAmount(Math.max(1, Number(e.target.value) || 10))}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono-num text-slate-100"
              />
            </div>
          </div>

          {gate && (
            <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-400">Tahmini Maliyet & Lojistik:</span>
                <span className="text-amber-300">
                  {formatCurrencyAmount(gate.costUsd, playerC, { lang })} · {gate.transitDays} gün ({gate.mode.toUpperCase()})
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
            className="w-full py-2 px-3 rounded bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-45 text-white font-semibold flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            İnsani Yardım Konvoyu Gönder
          </button>
        </div>
      )}

      {/* Active Aid Shipments */}
      {shipments.length > 0 && (
        <div className="p-2.5 cmd-surface space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5" /> Aktif Yardım Konvoyları ({shipments.length})
          </div>
          {shipments.map((s) => {
            const targetC = state.countries[s.targetCountryId];
            const elapsed = Math.max(0, state.day - s.startedDay);
            const pct = Math.min(100, Math.round((elapsed / Math.max(1, s.totalDays)) * 100));
            const eta = Math.max(0, s.arrivalDay - state.day);
            return (
              <div key={s.id} className="p-2 cmd-inset space-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-slate-200 font-medium">
                    {DISASTER_AID_LABELS[s.kind].tr} ({s.amount}) → {targetC ? getCountryNameIntl(targetC, lang) : s.targetCountryId}
                  </span>
                  <span className="font-mono-num text-amber-300">{eta}g</span>
                </div>
                <div className="h-1 rounded bg-slate-800 overflow-hidden">
                  <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                </div>
                {(s.interceptedPct || 0) > 0 && (
                  <div className="text-rose-400">Riskli koridor kesintisi: %{s.interceptedPct}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Humanitarian Leaderboard & Debug Trigger */}
      <div className="p-2.5 cmd-surface space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5" /> İnsani Yardım Sıralaması
          </span>
          <button
            type="button"
            onClick={() => mutate((d) => triggerDebugDisaster(d, playerC.id).msg)}
            className="px-2 py-0.5 rounded bg-orange-600/25 hover:bg-orange-600/40 border border-orange-500/40 text-orange-200 text-[10px] font-semibold whitespace-nowrap"
          >
            + Test Afeti
          </button>
        </div>
        {leaderboard.length === 0 ? (
          <div className="text-[10px] text-slate-500">Henüz küresel insani yardım puanı kaydedilmedi.</div>
        ) : (
          leaderboard.map((row, idx) => (
            <div key={row.countryId} className="flex items-center justify-between text-[11px] py-0.5">
              <span className="text-slate-200 truncate">
                <span className="text-slate-500 font-mono-num mr-1">#{idx + 1}</span>
                {row.name}
              </span>
              <span className="font-mono-num text-emerald-400 font-semibold">{row.points} puan</span>
            </div>
          ))
        )}
      </div>
      </div>
    </aside>
  );
};
