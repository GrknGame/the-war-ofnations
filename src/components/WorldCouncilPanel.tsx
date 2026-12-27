import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, ChevronDown, ChevronUp, Landmark, Plus, Scale, Shield, Vote, X } from 'lucide-react';
import {
  CouncilResolutionType,
  GameState,
  Language,
  StrategicStraitId,
} from '../types/game';
import {
  campaignForCouncilSeat,
  getCouncilMemberRole,
  proposeCouncilResolution,
  spendDiplomaticLeverageOnResolution,
  syncWorldCouncilSeats,
  vote,
} from '../engine/worldSystems';
import { STRATEGIC_STRAITS } from '../engine/waterControl';
import { convertUsdToCountryTreasury } from '../engine/internationalTrade';
import { DiplomacyActionsBar } from './DiplomacyActionsBar';

interface WorldCouncilPanelProps {
  state: GameState;
  lang?: Language;
  selectedTargetCountryId?: string | null;
  embedded?: boolean;
  onClose?: () => void;
  mutate: (fn: (draft: GameState) => string | void) => void;
  onOpenPeace?: (warId: string) => void;
  onRequestWarModal?: (targetId: string) => void;
}

export const WorldCouncilPanel: React.FC<WorldCouncilPanelProps> = ({
  state,
  lang = 'tr',
  selectedTargetCountryId,
  embedded = false,
  onClose,
  mutate,
  onOpenPeace,
  onRequestWarModal,
}) => {
  const playerC = state.countries[state.playerCountryId];
  const [subTab, setSubTab] = useState<'votes' | 'members' | 'history'>('votes');
  const [proposeOpen, setProposeOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'mine'>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const sovereigns = useMemo(
    () =>
      Object.values(state.countries)
        .filter((c) => !c.isExileMode && !c.id.startsWith('REB_') && c.id !== state.playerCountryId)
        .sort((a, b) => a.globalRank - b.globalRank),
    [state.countries, state.playerCountryId]
  );

  const armedGroupsList = useMemo(
    () => Object.values(state.armedGroups || {}).filter((g) => g.status !== 'dissolved'),
    [state.armedGroups]
  );

  const [targetCountryId, setTargetCountryId] = useState<string>(
    () =>
      selectedTargetCountryId && selectedTargetCountryId !== state.playerCountryId
        ? selectedTargetCountryId
        : sovereigns[0]?.id || 'USA'
  );
  useEffect(() => {
    if (selectedTargetCountryId && selectedTargetCountryId !== state.playerCountryId && state.countries[selectedTargetCountryId]) {
      setTargetCountryId(selectedTargetCountryId);
    }
  }, [selectedTargetCountryId, state.playerCountryId, state.countries]);

  const [targetGroupId, setTargetGroupId] = useState<string>(() => armedGroupsList[0]?.id || 'ISIS');
  const [targetStraitId, setTargetStraitId] = useState<StrategicStraitId>('bab_el_mandeb');

  if (!playerC) return null;

  const wc = state.worldCouncil || syncWorldCouncilSeats(state, false);
  const permIds = wc.permanentMemberIds || [];
  const termIds = wc.termMemberIds || [];
  const myRole = getCouncilMemberRole(state, playerC.id);
  const myInfluence = wc.diplomaticInfluence[playerC.id] ?? 15;
  const campaignCost = convertUsdToCountryTreasury(900, playerC);
  const lobbyCostTreasury = convertUsdToCountryTreasury(650, playerC);
  const daysToElection = Math.max(0, (wc.nextElectionDay ?? 730) - state.day);

  const runAction = (fn: (d: GameState) => string | void) => {
    mutate((d) => {
      const msg = fn(d);
      if (typeof msg === 'string') setStatusMsg(msg);
      return msg;
    });
  };

  const resolutionBtns: Array<{
    type: CouncilResolutionType;
    label: string;
    targetMode: 'country' | 'group' | 'strait' | 'none';
  }> = [
    { type: 'economic_sanctions', label: 'Ekonomik Yaptırım & Ticaret Askısı', targetMode: 'country' },
    { type: 'peacekeeping_ceasefire', label: 'Acil Ateşkes Çağrısı', targetMode: 'country' },
    { type: 'peacekeeping_force', label: 'Barış Gücü Gönder (%35 Düşük Şiddet)', targetMode: 'country' },
    { type: 'war_crimes_condemnation', label: 'Savaş Suçu Kınaması (Casus Belli)', targetMode: 'country' },
    { type: 'treaty_breach_condemnation', label: 'Anlaşma İhlali Kınaması', targetMode: 'country' },
    { type: 'occupation_recognition', label: 'İşgal Bölgesi Statü Tanınması', targetMode: 'country' },
    { type: 'strait_water_mediation', label: 'Boğaz & Su Krizi Arabuluculuğu', targetMode: 'strait' },
    { type: 'terror_list_designation', label: 'Örgütü Küresel Terör Listesine Al', targetMode: 'group' },
    { type: 'global_trade_accord', label: 'Küresel Tedarik & Gümrük Anlaşması', targetMode: 'none' },
    { type: 'arms_limitation', label: 'Stratejik Silahlanma Sınırlaması', targetMode: 'none' },
  ];

  const activeResolutions = wc.resolutions.filter((r) => r.status === 'voting');
  const archivedResolutions = wc.resolutions.filter((r) => r.status !== 'voting');
  const playerHistory = wc.playerVoteHistory || [];

  const innerContent = (
    <div className="space-y-2.5 text-xs">
      {/* Summary Strip */}
      <div className="grid grid-cols-4 gap-1.5 text-center font-mono-num text-[10px]">
        <div className="cmd-kpi-cell">
          <div className="cmd-section-label">Aktif Oy</div>
          <div className={`font-bold text-xs mt-0.5 ${activeResolutions.length > 0 ? 'text-rose-400' : 'text-slate-200'}`}>
            {activeResolutions.length}
          </div>
        </div>
        <div className="cmd-kpi-cell">
          <div className="cmd-section-label">Üyeliğim</div>
          <div className={`font-bold text-[10px] truncate mt-0.5 ${myRole === 'permanent' ? 'text-amber-300' : myRole === 'term' ? 'text-sky-300' : 'text-slate-300'}`}>
            {myRole === 'permanent' ? 'Daimi Üye' : myRole === 'term' ? 'Dönem Üyesi' : 'Gözlemci'}
          </div>
        </div>
        <div className="cmd-kpi-cell">
          <div className="cmd-section-label">Oy Hakkı</div>
          <div className="font-bold text-[10px] text-emerald-300 mt-0.5">
            {myRole === 'permanent' ? 'Oy + Veto' : myRole === 'term' ? 'Tam Oy' : 'Yok'}
          </div>
        </div>
        <div className="cmd-kpi-cell">
          <div className="cmd-section-label">Nüfuz</div>
          <div className="font-bold text-[10px] text-sky-300 mt-0.5">
            {myInfluence} · {daysToElection}g
          </div>
        </div>
      </div>

      {/* 3 Simple Sections: Aktif Oylamalar / Üyeler / Geçmiş Kararlar */}
      <div className="cmd-subtabs grid grid-cols-3 gap-1 text-[10px]">
        {([
          ['votes', `Aktif Oylamalar (${activeResolutions.length})`],
          ['members', 'Üyeler (15)'],
          ['history', `Geçmiş Kararlar (${archivedResolutions.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`relative py-1.5 px-1 rounded-lg font-semibold whitespace-nowrap truncate transition ${
              subTab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="px-2.5 py-2 cmd-inset border-amber-500/40 text-amber-200 flex items-center justify-between gap-2 text-[11px]">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-slate-400 hover:text-white shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. AKTİF OYLAMALAR (+ Tasarı Sun & Lobi) */}
      {subTab === 'votes' && (
        <div className="space-y-2.5">
          {/* Collapsible Propose Resolution drawer inside Active Votes */}
          <div className="cmd-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setProposeOpen((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-800/70 transition"
            >
              <span className="font-semibold text-amber-300 flex items-center gap-1.5 text-[11px]">
                <Plus className="w-3.5 h-3.5" /> Konseye Yeni Karar Tasarısı Sun (10 Nüfuz)
              </span>
              {proposeOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            {proposeOpen && (
              <div className="p-3 pt-1 border-t border-slate-800 space-y-2">
                {myRole === 'observer' && (
                  <div className="p-2 rounded bg-amber-950/40 border border-amber-500/40 text-amber-200 text-[10px]">
                    Gözlemci statüsündesiniz. Tasarı sunmak için Daimi veya Dönem Üyesi olmanız gerekir (Üyeler sekmesinden seçim kampanyası yürütün).
                  </div>
                )}

                <div className="grid grid-cols-1 gap-1.5">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Hedef Ülke</label>
                    <select
                      value={targetCountryId}
                      onChange={(e) => setTargetCountryId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 text-[11px]"
                    >
                      {sovereigns.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.globalRank} {c.nameTR}
                        </option>
                      ))}
                    </select>
                  </div>
                  {targetCountryId && targetCountryId !== playerC.id && (
                    <div className="p-2 rounded bg-slate-950/70 border border-slate-800">
                      <DiplomacyActionsBar
                        state={state}
                        targetCountryId={targetCountryId}
                        context="council"
                        lang={lang}
                        compact
                        mutate={mutate}
                        onOpenPeace={onOpenPeace}
                        onRequestWarModal={onRequestWarModal}
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Hedef Silahlı Örgüt</label>
                      <select
                        value={targetGroupId}
                        onChange={(e) => setTargetGroupId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 text-[11px]"
                      >
                        {armedGroupsList.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.shortName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Boğaz / Su Hattı</label>
                      <select
                        value={targetStraitId}
                        onChange={(e) => setTargetStraitId(e.target.value as StrategicStraitId)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 text-[11px]"
                      >
                        {STRATEGIC_STRAITS.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.nameTR}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
                  {resolutionBtns.map((rb) => {
                    const isCeasefire = rb.type === 'peacekeeping_ceasefire';
                    const targetC = state.countries[targetCountryId];
                    const targetAtWar = Boolean(
                      targetCountryId &&
                        Object.values(state.wars || {}).some(
                          (w) => w.attackers.includes(targetCountryId) || w.defenders.includes(targetCountryId)
                        )
                    );
                    const targetRecentWar = Boolean(
                      targetC &&
                        Object.values(targetC.relations || {}).some((r) => (r?.truceUntilDay || 0) > state.day)
                    );
                    const ceasefireBlocked = isCeasefire && !targetAtWar && !targetRecentWar;
                    const disabled = myRole === 'observer' || myInfluence < 10 || ceasefireBlocked;
                    return (
                      <button
                        key={rb.type}
                        type="button"
                        disabled={disabled}
                        title={
                          ceasefireBlocked
                            ? 'Ateşkes çağrısı yalnızca savaşta olan veya yakın zamanda savaştan çıkmış ülkeler için verilebilir.'
                            : undefined
                        }
                        onClick={() =>
                          runAction((d) => {
                            const res = proposeCouncilResolution(
                              d,
                              playerC.id,
                              rb.type,
                              rb.targetMode === 'country' || rb.targetMode === 'strait' ? targetCountryId : undefined,
                              {
                                targetGroupId: rb.targetMode === 'group' ? targetGroupId : undefined,
                                targetStraitId: rb.targetMode === 'strait' ? targetStraitId : undefined,
                              }
                            );
                            if (res.ok) setProposeOpen(false);
                            return res.msg;
                          })
                        }
                        className="w-full text-left px-2.5 py-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 disabled:opacity-45 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="min-w-0">
                          <span className="font-medium text-slate-100 truncate block">{rb.label}</span>
                          {ceasefireBlocked && (
                            <span className="text-[9px] text-amber-300/90 block">
                              Savaşta veya ateşkes sürecinde değil
                            </span>
                          )}
                        </span>
                        <span className="font-mono-num text-[10px] text-amber-300 shrink-0">10 Nüfuz</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {activeResolutions.length === 0 ? (
            <div className="p-4 rounded bg-slate-900 border border-slate-800 text-center text-slate-400">
              Şu an aktif Konsey oylaması yok. Yukarıdaki &ldquo;Konseye Yeni Karar Tasarısı Sun&rdquo; menüsünden tasarı başlatabilirsiniz.
            </div>
          ) : (
            activeResolutions.map((res) => {
              const myVote = res.yesVotes.includes(playerC.id)
                ? 'Evet'
                : res.noVotes.includes(playerC.id)
                ? 'Hayır'
                : res.abstainVotes.includes(playerC.id)
                ? 'Çekimser'
                : 'Oy Kullanılmadı';
              const canVote = myRole !== 'observer';
              return (
                <div key={res.id} className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-slate-100 leading-snug">{res.titleTR}</span>
                    <span className="font-mono-num text-[10px] text-amber-300 whitespace-nowrap shrink-0">
                      {Math.max(0, res.deadlineDay - state.day)} gün
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">{res.descTR}</div>
                  <div className="p-2 rounded bg-slate-950 border border-slate-800 font-mono-num text-[11px] flex flex-wrap justify-between gap-2">
                    <span className="text-emerald-400">Evet: {res.yesVotes.length}</span>
                    <span className="text-rose-400">Hayır: {res.noVotes.length}</span>
                    <span className="text-slate-400">Çekimser: {res.abstainVotes.length}</span>
                    <span className="text-sky-300">Oyunuz: {myVote}</span>
                  </div>

                  {!canVote && (
                    <div className="text-[10px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded px-2 py-1">
                      Oy kullanmak için Daimi veya 2 Yıllık Dönem Üyesi olmalısınız.
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      disabled={!canVote}
                      onClick={() => runAction((d) => vote(d, res.id, playerC.id, 'yes').msg)}
                      className="py-1.5 rounded bg-emerald-800/80 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold"
                    >
                      Evet
                    </button>
                    <button
                      type="button"
                      disabled={!canVote}
                      onClick={() => runAction((d) => vote(d, res.id, playerC.id, 'no').msg)}
                      className="py-1.5 rounded bg-rose-800/80 hover:bg-rose-700 disabled:opacity-40 text-white font-semibold"
                    >
                      Hayır
                    </button>
                    <button
                      type="button"
                      disabled={!canVote}
                      onClick={() => runAction((d) => vote(d, res.id, playerC.id, 'abstain').msg)}
                      className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-semibold"
                    >
                      Çekimser
                    </button>
                    <button
                      type="button"
                      disabled={myRole !== 'permanent'}
                      title={myRole !== 'permanent' ? 'Veto yetkisi yalnızca 5 Daimi Üyeye aittir' : 'Daimi Üye Vetosu Kullan'}
                      onClick={() => runAction((d) => vote(d, res.id, playerC.id, 'veto').msg)}
                      className="py-1.5 rounded bg-amber-700 hover:bg-amber-600 disabled:opacity-35 text-white font-bold"
                    >
                      VETO
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px]">
                    <button
                      type="button"
                      disabled={myInfluence < 15}
                      onClick={() => runAction((d) => spendDiplomaticLeverageOnResolution(d, playerC.id, res.id, 'yes', 'influence').msg)}
                      className="py-1 px-2 rounded bg-sky-900/60 hover:bg-sky-800 disabled:opacity-40 text-sky-200"
                    >
                      Kulis Evet (15 Nüfuz)
                    </button>
                    <button
                      type="button"
                      disabled={playerC.economy.treasury < lobbyCostTreasury}
                      onClick={() => runAction((d) => spendDiplomaticLeverageOnResolution(d, playerC.id, res.id, 'yes', 'treasury').msg)}
                      className="py-1 px-2 rounded bg-emerald-900/50 hover:bg-emerald-800 disabled:opacity-40 text-emerald-200 font-mono-num"
                    >
                      Bütçe Lobisi ({lobbyCostTreasury.toLocaleString('tr-TR')})
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. ÜYELER */}
      {subTab === 'members' && (
        <div className="space-y-3">
          {myRole !== 'permanent' && (
            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Vote className="w-3.5 h-3.5" /> 2 Yıllık Konsey Seçim Kampanyası
                </span>
                <span className="font-mono-num text-[10px] text-slate-400">
                  Destek Puanı: +{wc.campaignBoosts?.[playerC.id] ?? 0}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Her 2 yılda bir (730 gün) 10 Dönem Üyesi yeniden seçilir. Diplomatik kampanya seçilme şansınızı artırır.
              </div>
              <button
                type="button"
                disabled={playerC.economy.treasury < campaignCost}
                onClick={() => runAction((d) => campaignForCouncilSeat(d, playerC.id, 900).msg)}
                className="w-full py-1.5 rounded bg-sky-700 hover:bg-sky-600 disabled:opacity-45 text-white font-semibold font-mono-num"
              >
                Konsey Kampanyası Yürüt ({campaignCost.toLocaleString('tr-TR')} {playerC.currencyCode})
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" /> 5 Daimi Üye (Dinamik Güç Sıralaması · Veto Yetkili)
            </div>
            {permIds.map((id) => {
              const c = state.countries[id];
              if (!c) return null;
              return (
                <div key={id} className="px-3 py-2 rounded bg-slate-900 border border-amber-500/30 flex items-center justify-between">
                  <span className="font-semibold text-slate-100">
                    #{c.globalRank} {c.nameTR} {c.isPlayer ? '(Siz)' : ''}
                  </span>
                  <span className="text-[10px] text-amber-300 font-semibold flex items-center gap-1">
                    <Shield className="w-3 h-3" /> Veto
                  </span>
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-sky-300 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" /> 10 Seçilmiş Dönem Üyesi
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {termIds.map((id) => {
                const c = state.countries[id];
                if (!c) return null;
                return (
                  <div key={id} className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px]">
                    <span className="truncate text-slate-200">
                      #{c.globalRank} {c.nameTR} {c.isPlayer ? '★' : ''}
                    </span>
                    <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                      {wc.diplomaticInfluence[id] ?? 15}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. GEÇMİŞ KARARLAR */}
      {subTab === 'history' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded border border-slate-800 text-[10px]">
            <button
              type="button"
              onClick={() => setHistoryFilter('all')}
              className={`py-1 rounded font-semibold ${historyFilter === 'all' ? 'bg-slate-800 text-amber-300' : 'text-slate-400'}`}
            >
              Tüm Konsey Kararları ({archivedResolutions.length})
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('mine')}
              className={`py-1 rounded font-semibold ${historyFilter === 'mine' ? 'bg-slate-800 text-sky-300' : 'text-slate-400'}`}
            >
              Oy Geçmişim ({playerHistory.length})
            </button>
          </div>

          {historyFilter === 'all' ? (
            archivedResolutions.length === 0 ? (
              <div className="p-4 rounded bg-slate-900 border border-slate-800 text-center text-slate-400">
                Henüz sonuçlanmış bir Dünya Konseyi kararı bulunmuyor.
              </div>
            ) : (
              archivedResolutions.map((res) => (
                <div key={res.id} className="p-2.5 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="text-slate-100 font-medium truncate">{res.titleTR}</div>
                    <div className="text-[10px] text-slate-400 font-mono-num">
                      {res.yesVotes.length} Evet · {res.noVotes.length} Hayır · {res.abstainVotes.length} Çekimser
                      {res.vetoedBy ? ` · Veto: ${state.countries[res.vetoedBy]?.nameTR || res.vetoedBy}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                      res.status === 'passed'
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                        : res.status === 'vetoed'
                        ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                        : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {res.status === 'passed' ? 'KABUL' : res.status === 'vetoed' ? 'VETO' : 'RED'}
                  </span>
                </div>
              ))
            )
          ) : playerHistory.length === 0 ? (
            <div className="p-4 rounded bg-slate-900 border border-slate-800 text-center text-slate-400">
              Henüz Konsey oylaması geçmişiniz oluşmadı.
            </div>
          ) : (
            playerHistory.map((h) => (
              <div key={`${h.resolutionId}_${h.day}`} className="p-2.5 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-slate-100 font-medium truncate">{h.titleTR}</div>
                  <div className="text-[10px] text-slate-400 font-mono-num">
                    Gün {h.day} · Oyunuz: {h.vote.toUpperCase()}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-semibold shrink-0 flex items-center gap-1">
                  <Check className="w-3 h-3 text-emerald-400" />
                  {h.outcome ? (h.outcome === 'passed' ? 'Kabul' : h.outcome === 'vetoed' ? 'Veto' : 'Red') : 'Sürüyor'}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <aside className="w-[430px] max-w-[88vw] max-h-full flex flex-col bg-slate-950/95 border border-slate-800 rounded-lg shadow-2xl text-xs overflow-hidden">
      <div className="shrink-0 px-4 py-3 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Landmark className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider truncate">
              Dünya Konseyi
            </h3>
            <div className="text-[10px] text-slate-400 truncate">
              5 Daimi Veto Üyesi + 10 Seçilmiş Dönem Üyesi (2 Yıllık)
            </div>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded" title="Kapat">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-3">{innerContent}</div>
    </aside>
  );
};
