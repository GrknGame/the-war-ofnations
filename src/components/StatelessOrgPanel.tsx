import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Crown,
  Crosshair,
  Flame,
  HandCoins,
  HeartHandshake,
  Lock,
  MapPin,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { GameState, GovernmentType, Language } from '../types/game';
import { GOVERNMENTS, RELIGIONS } from '../data/factionsAndLore';
import {
  ORG_CENTER_COST,
  ORG_LIGHT_UNIT_SPECS,
  foundNationFromOrg,
  getControlledProvsForOrg,
  orgAcquireArms,
  orgCharityCampaign,
  orgCollectDues,
  orgEstablishCenter,
  orgExpandCells,
  orgFundraise,
  orgInterveneAndSeize,
  orgLaunchUprising,
  orgRecruitMilitants,
  orgRecruitUnitAtCenter,
  orgReinforceFront,
  orgSetDuesRate,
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

interface StatelessOrgPanelProps {
  state: GameState;
  lang: Language;
  onUpdateState: (next: GameState) => void;
  onClose?: () => void;
  onFocusProvince?: (provId: number) => void;
  onOpenFoundModal: () => void;
}

export const StatelessOrgPanel: React.FC<StatelessOrgPanelProps> = ({
  state,
  lang,
  onUpdateState,
  onClose,
  onFocusProvince,
  onOpenFoundModal,
}) => {
  const isEn = lang === 'en';
  const org = state.statelessOrg;
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [newCenterProvId, setNewCenterProvId] = useState<string>('');

  const hostProvsWithoutCenter = useMemo(() => {
    if (!org) return [];
    const baseSet = new Set(org.baseProvinceIds || []);
    return Object.values(state.provinces)
      .filter((p) => p.owner === org.hostCountryId && !baseSet.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [state.provinces, org]);

  if (!org || !org.active) return null;

  const baseIds = org.baseProvinceIds || [];
  const targetProv = org.targetProvinceId != null ? state.provinces[org.targetProvinceId] : null;
  const hostC = state.countries[org.hostCountryId];
  const targetOwnerC = targetProv ? state.countries[targetProv.owner] : null;
  const controlled = getControlledProvsForOrg(state, org.orgId);
  const inWar = Boolean(org.activeWarId && state.wars[org.activeWarId]);

  const runAction = (fn: (draft: GameState) => { ok: boolean; msgTR: string; msgEN: string }) => {
    const draft: GameState = {
      ...state,
      countries: { ...state.countries },
      provinces: { ...state.provinces },
      characters: { ...state.characters },
      armies: { ...state.armies },
      wars: { ...state.wars },
      news: [...state.news],
      historyLog: [...state.historyLog],
      statelessOrg: {
        ...org,
        baseProvinceIds: [...(org.baseProvinceIds || [])],
        actionLog: [...org.actionLog],
      },
    };
    if (draft.countries[org.orgId]) {
      draft.countries[org.orgId] = {
        ...draft.countries[org.orgId],
        economy: { ...draft.countries[org.orgId].economy },
        relations: { ...draft.countries[org.orgId].relations },
      };
    }
    if (org.targetProvinceId != null && draft.provinces[org.targetProvinceId]) {
      draft.provinces[org.targetProvinceId] = { ...draft.provinces[org.targetProvinceId] };
    }
    const res = fn(draft);
    setFeedback({ ok: res.ok, text: isEn ? res.msgEN : res.msgTR });
    if (res.ok) {
      onUpdateState(draft);
    }
  };

  const pickProvId = Number(newCenterProvId) || hostProvsWithoutCenter[0]?.id || 0;

  return (
    <aside className="w-[372px] max-w-[92vw] cmd-drawer rounded-xl overflow-hidden text-xs text-slate-200 flex flex-col max-h-[84vh] pointer-events-auto">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/90 flex items-center justify-between gap-2 bg-slate-950/85">
        <div className="min-w-0 flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full shrink-0 border border-white/30"
            style={{ backgroundColor: org.color }}
          />
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-purple-300">
              {org.groupKind === 'sect'
                ? isEn
                  ? 'Stateless Sect'
                  : 'Topraksız Tarikat'
                : isEn
                ? 'Stateless Organization'
                : 'Topraksız Örgüt'}
            </div>
            <div className="font-display text-sm font-bold text-white truncate">{org.name}</div>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-3 space-y-2.5 overflow-y-auto">
        {/* Status Banner */}
        <div className="p-2.5 rounded-lg bg-slate-950/80 border border-purple-500/30 text-[11px] leading-relaxed text-slate-300">
          {controlled.length === 0 ? (
            isEn ? (
              <>
                Operating underground in <b className="text-white">{hostC?.nameEN || org.hostCountryId}</b>. Build centers in provinces to recruit light infantry, then launch an uprising and found your nation!
              </>
            ) : (
              <>
                <b className="text-white">{hostC?.nameTR || org.hostCountryId}</b> içinde topraksız olarak örgütleniyorsun. İllerde merkez kurup piyade bas, ayaklanma başlat ve kendi devletini ilan et!
              </>
            )
          ) : isEn ? (
            <>
              You control <b className="text-emerald-300">{controlled.length} province(s)</b>! Keep fighting or proclaim your sovereign nation now.
            </>
          ) : (
            <>
              <b className="text-emerald-300">{controlled.length} vilayet</b> kontrolünde! İster savaşı sürdür, ister şimdi kendi isim, din ve yönetim şeklinle devletini ilan et.
            </>
          )}
        </div>

        {/* Core KPI Grid */}
        <div className="grid grid-cols-3 gap-1.5 font-mono-num">
          <div className="p-2 rounded-lg cmd-inset text-center">
            <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
              <Swords className="w-2.5 h-2.5 text-rose-400" />
              {isEn ? 'Militants' : 'Militan'}
            </div>
            <div className="text-xs font-bold text-rose-300 mt-0.5">{org.militants.toLocaleString('tr-TR')}</div>
          </div>
          <div className="p-2 rounded-lg cmd-inset text-center">
            <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
              <Users className="w-2.5 h-2.5 text-sky-400" />
              {isEn ? 'Followers' : 'Taraftar'}
            </div>
            <div className="text-xs font-bold text-sky-300 mt-0.5">{org.followers.toLocaleString('tr-TR')}</div>
          </div>
          <div className="p-2 rounded-lg cmd-inset text-center">
            <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
              <Wallet className="w-2.5 h-2.5 text-emerald-400" />
              {isEn ? 'Funds' : 'Gizli Fon'}
            </div>
            <div className="text-xs font-bold text-emerald-300 mt-0.5">${org.funding.toLocaleString('tr-TR')}</div>
          </div>
          <div className="p-2 rounded-lg cmd-inset text-center">
            <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
              <Building2 className="w-2.5 h-2.5 text-purple-300" />
              {isEn ? 'Centers' : 'Merkez'}
            </div>
            <div className="text-xs font-bold text-purple-200 mt-0.5">{baseIds.length}</div>
          </div>
          <div className="p-2 rounded-lg cmd-inset text-center">
            <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
              <Shield className="w-2.5 h-2.5 text-cyan-300" />
              {isEn ? 'Secrecy' : 'Gizlilik'}
            </div>
            <div className="text-xs font-bold text-cyan-200 mt-0.5">%{Math.round(org.covertPower)}</div>
          </div>
          <div className="p-2 rounded-lg cmd-inset text-center">
            <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
              <Flame className="w-2.5 h-2.5 text-amber-400" />
              {isEn ? 'Morale' : 'Moral'}
            </div>
            <div className="text-xs font-bold text-amber-300 mt-0.5">%{Math.round(org.morale)}</div>
          </div>
        </div>

        {/* Founding CTA */}
        {org.canFoundNation && (
          <button
            type="button"
            onClick={onOpenFoundModal}
            className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 transition"
          >
            <Crown className="w-4 h-4" />
            {isEn ? 'Declare & Found Your Nation!' : 'Devletini İlan Et & Kur!'}
          </button>
        )}

        {/* Feedback Toast */}
        {feedback && (
          <div
            className={`px-2.5 py-1.5 rounded-lg border text-[10px] ${
              feedback.ok
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Sect / Org Centers & Light Infantry Recruitment */}
        <div className="p-2.5 rounded-lg cmd-surface space-y-2 border border-purple-500/30">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-purple-300 flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              {org.groupKind === 'sect'
                ? isEn
                  ? 'Sect Centers'
                  : 'Tarikat Merkezleri'
                : isEn
                ? 'Org Centers'
                : 'Örgüt Merkezleri'}
            </span>
            <span className="text-[9px] text-slate-400 font-mono-num">
              {baseIds.length} {isEn ? 'active' : 'aktif'}
            </span>
          </div>

          {/* Establish new center in a host-country province */}
          {hostProvsWithoutCenter.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={pickProvId}
                onChange={(e) => setNewCenterProvId(e.target.value)}
                className="flex-1 min-w-0 px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-100 outline-none focus:border-purple-400"
              >
                {hostProvsWithoutCenter.map((hp) => (
                  <option key={hp.id} value={hp.id}>
                    {hp.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={org.funding < ORG_CENTER_COST}
                onClick={() => runAction((draft) => orgEstablishCenter(draft, pickProvId))}
                className="px-2.5 py-1.5 rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-semibold text-[10px] whitespace-nowrap flex items-center gap-1 transition"
              >
                <Plus className="w-3 h-3" />
                {isEn ? 'Build' : 'Kur'} (${ORG_CENTER_COST.toLocaleString('tr-TR')})
              </button>
            </div>
          )}

          {/* Active centers list + light infantry buttons */}
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
            {baseIds.length === 0 ? (
              <div className="text-[10px] text-slate-400 py-1">
                {isEn
                  ? 'No centers yet. Click a province or pick one above to establish a center.'
                  : 'Henüz merkez yok. Yukarıdan veya haritadan bir il seçip merkez kur.'}
              </div>
            ) : (
              baseIds.map((pid) => {
                const bp = state.provinces[pid];
                if (!bp) return null;
                return (
                  <div
                    key={pid}
                    className="p-2 rounded-lg bg-slate-950/85 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[11px] text-white flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-purple-400 shrink-0" />
                        <span className="truncate">{bp.name}</span>
                      </span>
                      {onFocusProvince && (
                        <button
                          type="button"
                          onClick={() => onFocusProvince(pid)}
                          className="text-[9px] text-sky-300 hover:underline whitespace-nowrap shrink-0"
                        >
                          {isEn ? 'Focus' : 'Göster'}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['militia', 'infantry', 'mg_infantry'] as const).map((ut) => {
                        const sp = ORG_LIGHT_UNIT_SPECS[ut];
                        const canAfford = org.funding >= sp.cost && org.militants >= sp.militants;
                        return (
                          <button
                            key={ut}
                            type="button"
                            disabled={!canAfford}
                            title={`${isEn ? sp.nameEN : sp.nameTR} · $${sp.cost} · ${sp.militants} militan`}
                            onClick={() => runAction((draft) => orgRecruitUnitAtCenter(draft, pid, ut))}
                            className="py-1 px-1 rounded bg-slate-900 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/50 disabled:opacity-35 text-[9px] font-semibold text-slate-200 transition text-center"
                          >
                            <div>{ut === 'militia' ? (isEn ? 'Militia' : 'Milis') : ut === 'infantry' ? (isEn ? 'Infantry' : 'Piyade') : isEn ? 'MG Team' : 'Makineli'}</div>
                            <div className="text-[8px] text-slate-400 font-mono-num">${sp.cost}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[9px] text-amber-300/90 bg-amber-950/30 border border-amber-500/25 rounded px-2 py-1">
            <Lock className="w-3 h-3 shrink-0" />
            <span>
              {isEn
                ? 'Tanks, artillery, air & naval units unlock after founding your nation.'
                : 'Tank, topçu, hava ve deniz birimleri devlet kurunca açılır.'}
            </span>
          </div>
        </div>

        {/* Underground Operations */}
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            {isEn ? 'Underground Operations' : 'Yeraltı Faaliyetleri'}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => runAction(orgExpandCells)}
              className="p-2 rounded-lg cmd-inset hover:bg-slate-800/90 text-left transition border border-slate-700/70"
            >
              <div className="text-[10px] font-semibold text-purple-200">
                {isEn ? 'Expand Cells' : 'Hücre Kur / Genişlet'}
              </div>
              <div className="text-[9px] text-slate-400 font-mono-num">$2.200 · +Taraftar & Gizlilik</div>
            </button>
            <button
              type="button"
              onClick={() => runAction(orgRecruitMilitants)}
              className="p-2 rounded-lg cmd-inset hover:bg-slate-800/90 text-left transition border border-slate-700/70"
            >
              <div className="text-[10px] font-semibold text-rose-200">
                {isEn ? 'Recruit Militants' : 'Militan Topla'}
              </div>
              <div className="text-[9px] text-slate-400 font-mono-num">$2.600 · +4.200+ Militan</div>
            </button>
            <button
              type="button"
              onClick={() => runAction(orgAcquireArms)}
              className="p-2 rounded-lg cmd-inset hover:bg-slate-800/90 text-left transition border border-slate-700/70"
            >
              <div className="text-[10px] font-semibold text-amber-200">
                {isEn ? 'Light Arms Cache' : 'Hafif Silah & İkmal'}
              </div>
              <div className="text-[9px] text-slate-400 font-mono-num">$3.500 · +Moral & Takviye</div>
            </button>
            <button
              type="button"
              onClick={() => runAction(orgFundraise)}
              className="p-2 rounded-lg cmd-inset hover:bg-slate-800/90 text-left transition border border-slate-700/70"
            >
              <div className="text-[10px] font-semibold text-emerald-200">
                {isEn ? 'Raise Funds' : 'Bağış / Dış Destek'}
              </div>
              <div className="text-[9px] text-slate-400 font-mono-num">+$3.200+ · İz Riski</div>
            </button>
          </div>
        </div>

        {/* Target Province & Uprising Trigger */}
        <div className="p-2.5 rounded-lg cmd-surface space-y-2 border border-rose-500/25">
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
                {isEn ? 'Focus on Map' : 'Haritada Göster'}
              </button>
            )}
          </div>
          <div className="text-[11px] font-semibold text-white">
            {targetProv ? (
              <>
                {targetProv.name}{' '}
                <span className="text-slate-400 font-normal">
                  ({targetOwnerC?.nameTR || targetProv.owner})
                </span>
              </>
            ) : isEn ? (
              'Click any province on the map to target it.'
            ) : (
              'Haritada herhangi bir vilayete tıklayıp hedef seçebilirsin.'
            )}
          </div>
          {org.rebelWarId && state.wars[org.rebelWarId] && (
            <div className="text-[10px] px-2 py-1.5 rounded bg-amber-950/45 border border-amber-500/35 text-amber-200 leading-snug">
              {isEn
                ? 'Local citizens are fighting the state army! Strengthen your center and intervene when ready.'
                : 'Bölgede halk devlet ordusuyla çatışıyor! Merkezinde güçlen ve hazır olunca bölgeye müdahale et.'}
            </div>
          )}
          {!inWar && controlled.length === 0 ? (
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={!targetProv || org.funding < 1500}
                onClick={() => runAction((draft) => orgLaunchUprising(draft, targetProv?.id))}
                className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-[11px] flex items-center justify-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isEn ? 'Spark Popular Uprising ($1,500)' : 'Halk Ayaklanması Başlat ($1.500)'}
              </button>
              <button
                type="button"
                disabled={!targetProv || (org.militants < 3000 && !Object.values(state.armies).some((a) => a.ownerId === org.orgId))}
                onClick={() => runAction((draft) => orgInterveneAndSeize(draft, targetProv?.id))}
                className="w-full py-1.5 rounded-lg bg-purple-600/90 hover:bg-purple-500 disabled:opacity-40 text-white font-semibold text-[10px] flex items-center justify-center gap-1.5 transition"
              >
                <Swords className="w-3.5 h-3.5" />
                {isEn ? 'Intervene & Seize Province' : 'Bölgeye Gir & Ele Geçir'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={org.militants < 1500}
                onClick={() => runAction(orgReinforceFront)}
                className="py-1.5 rounded-lg bg-sky-600/80 hover:bg-sky-500 disabled:opacity-45 text-white font-semibold text-[10px] transition"
              >
                {isEn ? 'Deploy Reinforcements' : 'Cepheye Takviye'}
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

        {/* Action Log */}
        {org.actionLog.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
              {isEn ? 'Movement Log' : 'Hareket Günlüğü'}
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
              {org.actionLog.slice(0, 6).map((entry, idx) => (
                <div
                  key={`${entry.day}_${idx}`}
                  className="px-2 py-1.5 rounded bg-slate-950/70 border border-slate-800/80 text-[10px] text-slate-300 leading-snug"
                >
                  <span className="text-slate-500 font-mono-num mr-1.5">G{entry.day}</span>
                  {isEn ? entry.textEN : entry.textTR}
                </div>
              ))}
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
    state.countries[org?.orgId || '']?.religionId || RELIGIONS[0]?.id || 'islam'
  );
  const [government, setGovernment] = useState<GovernmentType>(
    state.countries[org?.orgId || '']?.government || 'republic'
  );
  const [color, setColor] = useState(org?.color || '#10b981');
  const [capitalProvId, setCapitalProvId] = useState<number>(controlled[0]?.id || 0);
  const [endActiveWar, setEndActiveWar] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  if (!org) return null;

  const handleFound = () => {
    if (!nationName.trim()) {
      setErr(isEn ? 'Enter a nation name!' : 'Lütfen bir ülke adı gir!');
      return;
    }
    const draft: GameState = {
      ...state,
      countries: { ...state.countries },
      provinces: { ...state.provinces },
      characters: { ...state.characters },
      wars: { ...state.wars },
      news: [...state.news],
      historyLog: [...state.historyLog],
      statelessOrg: {
        ...org,
        baseProvinceIds: [...(org.baseProvinceIds || [])],
        actionLog: [...org.actionLog],
      },
    };
    if (draft.countries[org.orgId]) {
      draft.countries[org.orgId] = {
        ...draft.countries[org.orgId],
        economy: { ...draft.countries[org.orgId].economy },
        relations: { ...draft.countries[org.orgId].relations },
      };
    }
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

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

  const baseCount = Math.max(1, org.baseProvinceIds?.length || 0);
  const duesRate = org.duesRate || 'normal';
  const duesMult = duesRate === 'high' ? 1.55 : duesRate === 'low' ? 0.65 : 1.0;
  const est5DayIncome = Math.round((160 + baseCount * 95 + Math.min(900, org.followers * 0.004)) * duesMult);
  const estMonthlyIncome = est5DayIncome * 6;
  const duesCooldown = Math.max(0, 15 - (state.day - (org.lastDuesDay ?? -999)));
  const charityCooldown = Math.max(0, 20 - (state.day - (org.lastCharityDay ?? -999)));

  const runFinAction = (fn: (draft: GameState) => { ok: boolean; msgTR: string; msgEN: string }) => {
    const draft: GameState = {
      ...state,
      countries: { ...state.countries },
      statelessOrg: {
        ...org,
        baseProvinceIds: [...(org.baseProvinceIds || [])],
        actionLog: [...org.actionLog],
      },
    };
    if (draft.countries[org.orgId]) {
      draft.countries[org.orgId] = {
        ...draft.countries[org.orgId],
        economy: { ...draft.countries[org.orgId].economy },
      };
    }
    const res = fn(draft);
    const txt = isEn ? res.msgEN : res.msgTR;
    setFeedback({ ok: res.ok, text: txt });
    onNotify?.(txt);
    if (res.ok) onUpdateState(draft);
  };

  return (
    <div className="space-y-3 text-xs text-slate-200">
      <div className="p-3 rounded-xl bg-purple-950/35 border border-purple-500/30 space-y-1.5">
        <div className="font-semibold text-purple-200 flex items-center gap-1.5">
          <Wallet className="w-4 h-4 text-emerald-400" />
          {isEn ? 'Underground Treasury & Donations' : 'Gizli Kasa, Aidat & Yardım Ağı'}
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed">
          {isEn
            ? 'State taxes, national inventory, logistics, and stock exchanges do not apply until you found your nation. Finance your movement through member dues, charity drives, and secret donors.'
            : 'Devlet kurana kadar vergi, envanter, lojistik veya borsa yoktur. Hareketini üyelerden toplanan aidatlar, yardım kampanyaları ve gizli bağışlarla finanse edersin.'}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-2 font-mono-num">
        <div className="p-2.5 rounded-lg cmd-inset">
          <div className="text-[10px] text-slate-400">{isEn ? 'Secret Fund' : 'Gizli Kasa'}</div>
          <div className="text-sm font-bold text-emerald-300 mt-0.5">${org.funding.toLocaleString('tr-TR')}</div>
        </div>
        <div className="p-2.5 rounded-lg cmd-inset">
          <div className="text-[10px] text-slate-400">{isEn ? 'Monthly Dues Est.' : 'Aylık Tahmini Aidat'}</div>
          <div className="text-sm font-bold text-amber-300 mt-0.5">+${estMonthlyIncome.toLocaleString('tr-TR')}</div>
        </div>
        <div className="p-2.5 rounded-lg cmd-inset">
          <div className="text-[10px] text-slate-400">{isEn ? 'Members / Followers' : 'Üye / Taraftar'}</div>
          <div className="text-sm font-bold text-sky-300 mt-0.5">{org.followers.toLocaleString('tr-TR')}</div>
        </div>
        <div className="p-2.5 rounded-lg cmd-inset">
          <div className="text-[10px] text-slate-400">{isEn ? 'Active Centers' : 'Aktif Merkez'}</div>
          <div className="text-sm font-bold text-purple-200 mt-0.5">{baseCount}</div>
        </div>
      </div>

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

      {/* Dues Rate Selector */}
      <div className="p-2.5 rounded-lg cmd-surface space-y-2 border border-slate-800">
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
      <div className="space-y-2">
        <button
          type="button"
          disabled={duesCooldown > 0}
          onClick={() => runFinAction(orgCollectDues)}
          className="w-full p-2.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 disabled:opacity-45 border border-emerald-500/40 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2">
            <HandCoins className="w-4 h-4 text-emerald-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-emerald-200">
                {isEn ? 'Collect Member Dues' : 'Üyelerden Aidat / Para Topla'}
              </div>
              <div className="text-[10px] text-slate-400">
                {duesCooldown > 0
                  ? isEn
                    ? `Ready in ${duesCooldown} day(s)`
                    : `${duesCooldown} gün sonra hazır`
                  : isEn
                  ? `Collect regular dues from ${org.followers.toLocaleString()} followers`
                  : `${org.followers.toLocaleString('tr-TR')} taraftardan düzenli aidat topla`}
              </div>
            </div>
          </div>
          <span className="font-mono-num text-[11px] font-bold text-emerald-300 shrink-0">
            +${Math.round((1600 + org.followers * 0.055) * (duesRate === 'high' ? 1.5 : duesRate === 'low' ? 0.7 : 1.0)).toLocaleString('tr-TR')}
          </span>
        </button>

        <button
          type="button"
          disabled={charityCooldown > 0}
          onClick={() => runFinAction(orgCharityCampaign)}
          className="w-full p-2.5 rounded-lg bg-sky-950/60 hover:bg-sky-900/70 disabled:opacity-45 border border-sky-500/40 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-sky-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-sky-200">
                {isEn ? 'Charity & Public Aid Drive' : 'Yardım & Bağış Kampanyası'}
              </div>
              <div className="text-[10px] text-slate-400">
                {charityCooldown > 0
                  ? isEn
                    ? `Ready in ${charityCooldown} day(s)`
                    : `${charityCooldown} gün sonra hazır`
                  : isEn
                  ? 'Raise donations + recruit new followers (+4 Morale)'
                  : 'Bağış topla, taraftar ve moral kazan (+4 Moral)'}
              </div>
            </div>
          </div>
          <span className="font-mono-num text-[10px] font-bold text-sky-300 shrink-0">
            +Fon / +Üye
          </span>
        </button>

        <button
          type="button"
          onClick={() => runFinAction(orgFundraise)}
          className="w-full p-2.5 rounded-lg bg-purple-950/60 hover:bg-purple-900/70 border border-purple-500/40 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-purple-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-purple-200">
                {isEn ? 'Secret Donors & Foreign Support' : 'Gizli Bağışçılar & Dış Destek'}
              </div>
              <div className="text-[10px] text-slate-400">
                {isEn ? 'Fast cash injection with slight exposure risk' : 'Hızlı nakit akışı, düşük takip edilme riski'}
              </div>
            </div>
          </div>
          <span className="font-mono-num text-[10px] font-bold text-purple-200 shrink-0">+$3.200+</span>
        </button>
      </div>

      {/* Recent Log */}
      {org.actionLog.length > 0 && (
        <div className="space-y-1 pt-1">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            {isEn ? 'Recent Activity' : 'Son Kasa & Hareket Kayıtları'}
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
            {org.actionLog.slice(0, 6).map((entry, idx) => (
              <div
                key={`${entry.day}_${idx}`}
                className="px-2 py-1.5 rounded bg-slate-950/80 border border-slate-800/80 text-[10px] text-slate-300 leading-snug"
              >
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
