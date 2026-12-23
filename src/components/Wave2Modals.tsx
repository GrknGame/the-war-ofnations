import React, { useMemo, useState } from 'react';
import {
  X,
  Coins,
  Search,
  AlertTriangle,
  History,
  Languages,
  Users,
  CheckCircle2,
  Lock,
  Sparkles,
} from 'lucide-react';
import { GameState, Language } from '../types/game';
import {
  formatCurrencyAmount,
  getCurrencyTableSnapshot,
} from '../engine/currency';
import { resolvePlayerDecisionEvent } from '../engine/decisionEvents';
import { resolveLeaderDialogue } from '../engine/leaderDialogues';
import { DECISION_EVENT_CATEGORY_META } from '../data/decisionEvents';
import { issueBond, sellGoldReserve } from '../engine/centralBank';
import { PEOPLES_CATALOG } from '../data/peoplesCatalog';
import { generateSeededPeopleDNA, PortraitRenderStyle } from '../visuals/portrait';
import { PortraitAvatar } from './PortraitAvatar';
import {
  auditTranslationCoverage,
  getCountryNameIntl,
  getMissingTranslationKeys,
  t,
} from '../i18n/translations';

interface Wave2ModalsProps {
  state: GameState;
  lang: Language;
  onUpdateState: (next: GameState) => void;
  showCurrencyTable: boolean;
  onCloseCurrencyTable: () => void;
  showPortraitGallery: boolean;
  onClosePortraitGallery: () => void;
  showMissingTranslations: boolean;
  onCloseMissingTranslations: () => void;
  showDecisionHistory: boolean;
  onCloseDecisionHistory: () => void;
}

const MiniSparkline: React.FC<{ values: number[]; width?: number; height?: number }> = ({
  values,
  width = 84,
  height = 22,
}) => {
  if (!values || values.length === 0) return null;
  const pts = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const upGood = pts[pts.length - 1] <= pts[0]; // lower USD rate = stronger local currency
  const coords = pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * (width - 4) + 2;
      const y = height - 3 - ((v - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={width} height={height} className="overflow-visible shrink-0">
      <polyline
        fill="none"
        stroke={upGood ? '#34d399' : '#f43f5e'}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
};

export const Wave2Modals: React.FC<Wave2ModalsProps> = ({
  state,
  lang,
  onUpdateState,
  showCurrencyTable,
  onCloseCurrencyTable,
  showPortraitGallery,
  onClosePortraitGallery,
  showMissingTranslations,
  onCloseMissingTranslations,
  showDecisionHistory,
  onCloseDecisionHistory,
}) => {
  const playerC = state.countries[state.playerCountryId];
  const [fxSearch, setFxSearch] = useState('');
  const [portraitStyle, setPortraitStyle] = useState<PortraitRenderStyle>('realistic');

  const currencyRows = useMemo(() => {
    if (!showCurrencyTable || !playerC) return [];
    const rows = getCurrencyTableSnapshot(state, playerC.id);
    const q = fxSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.countryNameTR.toLowerCase().includes(q) ||
        r.countryNameEN.toLowerCase().includes(q) ||
        r.currencyCode.toLowerCase().includes(q) ||
        r.currencyName.toLowerCase().includes(q)
    );
  }, [showCurrencyTable, state, playerC, fxSearch]);

  const portraitSamples = useMemo(() => {
    if (!showPortraitGallery) return [];
    const samples: Array<{
      id: string;
      peopleName: string;
      age: number;
      gender: 'male' | 'female';
      mood: 'calm' | 'stern' | 'tired' | 'determined';
      dna: ReturnType<typeof generateSeededPeopleDNA>;
    }> = [];
    const ages = [12, 22, 34, 46, 58, 72];
    const moods: Array<'calm' | 'stern' | 'tired' | 'determined'> = ['calm', 'stern', 'tired', 'determined'];
    const outfits: Array<'suit' | 'military' | 'royal' | 'traditional' | 'academy'> = ['suit', 'military', 'royal', 'traditional', 'academy'];
    for (let i = 0; i < 30; i++) {
      const p = PEOPLES_CATALOG[i % PEOPLES_CATALOG.length];
      const gender: 'male' | 'female' = i % 3 === 0 ? 'female' : 'male';
      const age = ages[i % ages.length];
      const outfit = outfits[i % outfits.length];
      const dna = generateSeededPeopleDNA(p.id, gender, outfit, `gallery-${i}-${p.id}`);
      samples.push({
        id: `${p.id}-${i}`,
        peopleName: p.nameTR,
        age,
        gender,
        mood: moods[i % moods.length],
        dna,
      });
    }
    return samples;
  }, [showPortraitGallery]);

  const translationAudit = useMemo(() => {
    if (!showMissingTranslations) return null;
    return {
      coverage: auditTranslationCoverage(),
      runtimeMissing: getMissingTranslationKeys(),
    };
  }, [showMissingTranslations]);

  return (
    <>
      {/* 1. Structured Decision Event Modal */}
      {state.pendingModals.decisionEvent && playerC && (() => {
        const de = state.pendingModals.decisionEvent;
        const meta = DECISION_EVENT_CATEGORY_META[de.category];
        const leader = state.characters[playerC.leaderId];
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-amber-500/60 rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-semibold uppercase tracking-wider">
                    <span>{meta?.icon || '📜'}</span>
                    <span>{lang === 'tr' ? meta?.labelTR : meta?.labelEN || meta?.labelTR}</span>
                  </div>
                  <h3 className="font-display text-lg text-slate-100 mt-1.5 break-words">{de.title}</h3>
                </div>
                {leader && <PortraitAvatar character={leader} size={44} />}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed break-words">{de.body}</p>

              {/* Minister Advice Banner */}
              <div className="p-3 rounded bg-sky-950/40 border border-sky-500/40 text-xs space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Bakan Danışmanlığı ({de.ministerRole.toUpperCase()})
                </div>
                <div className="text-slate-200 leading-relaxed">{de.ministerTip}</div>
              </div>

              <div className="space-y-2">
                {de.options.map((opt) => {
                  const isRecommended = opt.id === de.recommendedOptionId;
                  const locked = Boolean(opt.lockedReason);
                  const costText =
                    opt.budgetCostBase && opt.budgetCostBase > 0
                      ? formatCurrencyAmount(opt.budgetCostBase, playerC, { lang })
                      : lang === 'en'
                      ? 'No Extra Cost'
                      : 'Ek Bütçe Yok';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        const next = structuredClone(state);
                        resolvePlayerDecisionEvent(next, opt.id);
                        onUpdateState(next);
                      }}
                      className={`w-full p-3 rounded border text-left space-y-1.5 transition ${
                        locked
                          ? 'bg-slate-950/60 border-slate-800 opacity-55 cursor-not-allowed'
                          : isRecommended
                          ? 'bg-slate-950 hover:bg-slate-800 border-amber-500/60'
                          : 'bg-slate-950 hover:bg-slate-800 border-slate-700 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-amber-300 break-words">{opt.label}</span>
                          {isRecommended && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-semibold shrink-0 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5" /> Önerilen
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono-num text-slate-400 whitespace-nowrap shrink-0">
                          {costText}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">{opt.desc}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] pt-1">
                        <div className="px-2 py-1 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-300">
                          <b>Artı:</b> {opt.proSummary}
                        </div>
                        <div className="px-2 py-1 rounded bg-rose-950/40 border border-rose-500/30 text-rose-300">
                          <b>Eksi:</b> {opt.conSummary}
                        </div>
                      </div>
                      {locked && (
                        <div className="text-[10px] text-rose-400 flex items-center gap-1 pt-0.5">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>{opt.lockedReason}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 1b. Leader Dialogue & Border Buildup Meeting Modal */}
      {state.pendingModals.leaderDialogue && playerC && (() => {
        const dlg = state.pendingModals.leaderDialogue;
        const partnerC = state.countries[dlg.countryId];
        const isBorderAlarm = dlg.kind === 'border_tension' || dlg.kind === 'war_crisis';
        const kindBadge =
          dlg.kind === 'border_tension'
            ? lang === 'en' ? 'Border Alert & Urgent Summit' : 'Sınır Alarmı & Acil Görüşme'
            : dlg.kind === 'war_crisis'
            ? lang === 'en' ? 'Hot-Line Crisis Summit' : 'Kriz & Sıcak Hat Görüşmesi'
            : dlg.kind === 'treaty_summit'
            ? lang === 'en' ? 'Treaty Implementation Summit' : 'Anlaşma Protokolü Görüşmesi'
            : dlg.kind === 'trade_summit'
            ? lang === 'en' ? 'Trade & Energy Delegation' : 'Ticaret & Tedarik Heyeti'
            : dlg.kind === 'intel_crisis'
            ? lang === 'en' ? 'Covert Operations Channel' : 'Gizli İstihbarat Kanalı'
            : dlg.kind === 'domestic_cabinet'
            ? lang === 'en' ? 'Cabinet & Command Briefing' : 'Kabine & Komuta Brifingi'
            : dlg.kind === 'diplomatic_action'
            ? lang === 'en' ? 'Bilateral Envoy Summit' : 'İkili Diplomasi Görüşmesi'
            : lang === 'en' ? 'Diplomatic Leader Summit' : 'Diplomatik Lider Görüşmesi';
        const isDomestic = dlg.kind === 'domestic_cabinet';
        const relScore = playerC.relations[dlg.countryId]?.score ?? 0;
        const speakerChar = state.characters[dlg.speakerCharId] || {
          id: dlg.speakerCharId,
          name: dlg.speakerName,
          age: dlg.speakerAge ?? 48,
          role: 'leader' as const,
          countryId: dlg.countryId,
          isAlive: true,
          fatherId: null,
          motherId: null,
          spouseId: null,
          childrenIds: [],
          dna: dlg.speakerDna,
          stats: { management: 50, admin: 50, military: 50, finance: 50, diplomacy: 50, intrigue: 50 },
          traits: [],
          ambition: 50,
          opinionOfLeader: relScore,
          memories: {},
        };
        return (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className={`cmd-surface rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl border ${
              isBorderAlarm ? 'border-amber-500/60' : dlg.kind === 'intel_crisis' ? 'border-purple-500/55' : 'border-sky-500/55'
            }`}>
              <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="shrink-0">
                    <PortraitAvatar character={speakerChar} size={56} />
                  </div>
                  <div className="min-w-0">
                    <div className={`text-[10px] font-semibold uppercase tracking-wider flex flex-wrap items-center gap-1.5 ${
                      isBorderAlarm ? 'text-amber-300' : dlg.kind === 'intel_crisis' ? 'text-purple-300' : 'text-sky-300'
                    }`}>
                      <span>{kindBadge}</span>
                      {(dlg.totalStages ?? 1) > 1 && (
                        <span className="text-amber-300/90 font-mono-num">
                          · {lang === 'en' ? `Turn ${dlg.stage ?? 1}/${dlg.totalStages}` : `Tur ${dlg.stage ?? 1}/${dlg.totalStages}`}
                        </span>
                      )}
                      {!isDomestic && (
                        <span>
                          · {lang === 'en' ? 'Relation' : 'İlişki'} {relScore > 0 ? `+${relScore}` : relScore}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-100 mt-0.5 break-words">{dlg.title}</h3>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {dlg.speakerName} — {dlg.speakerTitle}
                    </div>
                  </div>
                </div>
                {partnerC && (
                  <div className="shrink-0 text-right font-mono-num">
                    <div className="text-xs font-bold text-slate-200">{partnerC.iso2}</div>
                    <div className="text-[10px] text-amber-300">
                      {isDomestic
                        ? lang === 'en'
                          ? `Urgency ${dlg.tensionScore}%`
                          : `Aciliyet %${dlg.tensionScore}`
                        : lang === 'en'
                        ? `Tension ${dlg.tensionScore}%`
                        : `Gerilim %${dlg.tensionScore}`}
                    </div>
                    {(dlg.totalStages ?? 1) > 1 && (
                      <div className="flex items-center justify-end gap-1 mt-1.5">
                        {Array.from({ length: dlg.totalStages ?? 1 }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-1.5 rounded-full transition-all ${
                              idx + 1 <= (dlg.stage ?? 1) ? 'w-4 bg-amber-400' : 'w-2 bg-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {(dlg.transcript || []).length > 0 && (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {(dlg.transcript || []).map((entry, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg px-3.5 py-2.5 text-[11px] leading-relaxed border ${
                        entry.isPlayer
                          ? 'bg-sky-950/45 border-sky-500/35 text-sky-100 ml-5'
                          : 'bg-slate-900/80 border-slate-700/70 text-slate-300 mr-5'
                      }`}
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-wide mb-0.5 text-slate-400">
                        {entry.speaker}
                        {entry.roleLabel ? ` · ${entry.roleLabel}` : ''}
                      </div>
                      <div>{entry.text}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="cmd-inset rounded-lg p-4 text-[13px] text-slate-100 leading-relaxed italic border border-amber-500/25">
                {dlg.quote}
              </div>

              <div className="space-y-2">
                {dlg.options.map((opt) => {
                  const isBranching = Boolean(opt.nextStage);
                  const costLabel =
                    opt.budgetCostBase && opt.budgetCostBase > 0
                      ? `-${formatCurrencyAmount(opt.budgetCostBase, playerC, { lang })}`
                      : opt.budgetGainBase && opt.budgetGainBase > 0
                      ? `+${formatCurrencyAmount(opt.budgetGainBase, playerC, { lang })}`
                      : isBranching
                      ? lang === 'en'
                        ? 'Continue →'
                        : 'Görüşmeyi Sürdür →'
                      : lang === 'en'
                      ? 'Budget Neutral'
                      : 'Nötr Bütçe';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        const next = structuredClone(state);
                        resolveLeaderDialogue(next, opt.id);
                        onUpdateState(next);
                      }}
                      className={`w-full p-3 rounded border text-left space-y-1.5 transition ${
                        opt.isRecommended
                          ? 'bg-slate-950/90 hover:bg-slate-800/90 border-amber-500/60'
                          : 'bg-slate-950/80 hover:bg-slate-800/80 border-slate-700/80 hover:border-sky-500/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-amber-300 break-words">{opt.label}</span>
                          {opt.isRecommended && (
                            <span className="text-[9px] font-semibold text-emerald-300 shrink-0 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5" /> {lang === 'en' ? 'Recommended' : 'Önerilen'}
                            </span>
                          )}
                        </div>
                        <span className={`text-[10px] font-mono-num whitespace-nowrap shrink-0 ${
                          opt.budgetGainBase
                            ? 'text-emerald-300'
                            : opt.budgetCostBase
                            ? 'text-rose-300'
                            : isBranching
                            ? 'text-sky-300'
                            : 'text-slate-400'
                        }`}>
                          {costLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">{opt.desc}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] pt-0.5">
                        <div className="px-2 py-1 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-300">
                          <b>{lang === 'en' ? 'Pro:' : 'Artı:'}</b> {opt.proSummary}
                        </div>
                        <div className="px-2 py-1 rounded bg-rose-950/40 border border-rose-500/30 text-rose-300">
                          <b>{lang === 'en' ? 'Con:' : 'Eksi:'}</b> {opt.conSummary}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2. Auto-Borrow / Budget Deficit Prompt Modal */}
      {state.pendingModals.autoBorrowPrompt && playerC && (() => {
        const prompt = state.pendingModals.autoBorrowPrompt;
        const formattedDeficit = formatCurrencyAmount(prompt.deficitBase, playerC, { lang });
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-rose-500/60 rounded-lg max-w-md w-full p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-rose-400">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <h3 className="font-display text-base font-bold">Bütçe Açığı & Acil Finansman</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(state);
                    delete next.pendingModals.autoBorrowPrompt;
                    onUpdateState(next);
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Aylık bütçe açığınız <strong className="text-rose-300 font-mono-num">{formattedDeficit}</strong> seviyesine ulaştı. Açığı kapatmak için Merkez Bankası aracı seçebilirsiniz:
              </p>
              <div className="space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(state);
                    issueBond(next, playerC.id, 'bill_12m', 'LOCAL', Math.max(5000, Math.round(prompt.deficitBase)), false);
                    delete next.pendingModals.autoBorrowPrompt;
                    onUpdateState(next);
                  }}
                  className="w-full py-2 px-3 rounded bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/50 text-amber-200 font-semibold text-left"
                >
                  12 Aylık Devlet Tahvili İhraç Et ({formattedDeficit})
                </button>
                <button
                  type="button"
                  disabled={playerC.economy.resources.gold < 5}
                  onClick={() => {
                    const next = structuredClone(state);
                    sellGoldReserve(next, playerC.id, Math.min(10, Math.max(5, Math.round(playerC.economy.resources.gold * 0.15))));
                    delete next.pendingModals.autoBorrowPrompt;
                    onUpdateState(next);
                  }}
                  className="w-full py-2 px-3 rounded bg-emerald-700/30 hover:bg-emerald-700/45 disabled:opacity-45 border border-emerald-500/50 text-emerald-200 font-semibold text-left"
                >
                  Acil Altın Rezervi Bozdur (Mevcut: {Math.round(playerC.economy.resources.gold)} br)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(state);
                    delete next.pendingModals.autoBorrowPrompt;
                    onUpdateState(next);
                  }}
                  className="w-full py-2 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium"
                >
                  Şimdilik Ertele
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3. Currency Exchange Table Modal ("Kur Tablosu") */}
      {showCurrencyTable && playerC && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/50 rounded-lg max-w-4xl w-full max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
              <div className="flex items-center gap-2 min-w-0">
                <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="font-display text-base text-amber-400 truncate">
                  {t(lang, 'fxTableTitle')} · {getCountryNameIntl(playerC, lang)} ({playerC.currencyCode})
                </h3>
              </div>
              <button type="button" onClick={onCloseCurrencyTable} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/30">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={fxSearch}
                  onChange={(e) => setFxSearch(e.target.value)}
                  placeholder="Ülke veya para birimi ara (TRY, USD, EUR, JPY)..."
                  className="w-full bg-slate-950 border border-slate-700 rounded pl-8 pr-3 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div className="text-[11px] text-slate-400">
                * "tahmini*" rozeti oyun içi sentetik döviz paritesini gösterir.
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3">
              <table className="w-full text-xs font-mono-num">
                <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="text-left py-2 pr-2 font-sans">Ülke</th>
                    <th className="text-left py-2 px-2">Kod</th>
                    <th className="text-right py-2 px-2">1 USD =</th>
                    <th className="text-right py-2 px-2">Çapraz Kur ({playerC.currencyCode})</th>
                    <th className="text-right py-2 px-2">1A %</th>
                    <th className="text-right py-2 px-2">1Y %</th>
                    <th className="text-right py-2 pl-2">12A Grafik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {currencyRows.map((row) => {
                    const c = state.countries[row.countryId];
                    const isPlayer = row.countryId === playerC.id;
                    return (
                      <tr key={row.countryId} className={isPlayer ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'}>
                        <td className="py-2 pr-2 font-sans text-slate-100">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate max-w-[170px] font-medium">
                              {c ? getCountryNameIntl(c, lang) : row.countryNameTR}
                            </span>
                            {row.isEstimated && (
                              <span className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] text-slate-400 shrink-0">
                                tahmini*
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-amber-300 font-semibold">
                          {row.currencyCode} <span className="text-slate-500">{row.symbol}</span>
                        </td>
                        <td className="py-2 px-2 text-right text-slate-200">{row.usdRate}</td>
                        <td className="py-2 px-2 text-right text-sky-300">{row.crossRateToViewer}</td>
                        <td
                          className={`py-2 px-2 text-right ${
                            row.chg1MPct > 0 ? 'text-emerald-400' : row.chg1MPct < 0 ? 'text-rose-400' : 'text-slate-400'
                          }`}
                        >
                          {row.chg1MPct > 0 ? `+${row.chg1MPct}%` : `${row.chg1MPct}%`}
                        </td>
                        <td
                          className={`py-2 px-2 text-right ${
                            row.chg1YPct > 0 ? 'text-emerald-400' : row.chg1YPct < 0 ? 'text-rose-400' : 'text-slate-400'
                          }`}
                        >
                          {row.chg1YPct > 0 ? `+${row.chg1YPct}%` : `${row.chg1YPct}%`}
                        </td>
                        <td className="py-2 pl-2 flex justify-end">
                          <MiniSparkline values={row.history} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Debug Portrait Gallery Modal */}
      {showPortraitGallery && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/50 rounded-lg max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-base text-amber-400">Prosedürel Portre Galerisi (30 Örnek)</h3>
              </div>
              <div className="flex items-center gap-2">
                {(['realistic', 'illustration', 'simple'] as PortraitRenderStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPortraitStyle(st)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold capitalize ${
                      portraitStyle === st ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <button type="button" onClick={onClosePortraitGallery} className="text-slate-400 hover:text-white ml-2">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-2 sm:grid-cols-5 md:grid-cols-6 gap-3">
              {portraitSamples.map((s) => (
                <div key={s.id} className="p-2 rounded bg-slate-950 border border-slate-800 flex flex-col items-center gap-1.5 text-center">
                  <PortraitAvatar dna={s.dna} age={s.age} mood={s.mood} portraitStyle={portraitStyle} size={68} />
                  <div className="text-[11px] font-semibold text-slate-100 truncate w-full">{s.peopleName}</div>
                  <div className="text-[10px] text-slate-400 font-mono-num">
                    {s.age}y · {s.gender === 'female' ? 'K' : 'E'} · {s.mood}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. Missing Translations / i18n Audit Drawer */}
      {showMissingTranslations && translationAudit && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-sky-500/50 rounded-lg max-w-2xl w-full max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sky-300 font-display text-base font-bold">
                <Languages className="w-4 h-4" />
                Çeviri Kapsamı & Eksik Anahtar Denetimi
              </div>
              <button type="button" onClick={onCloseMissingTranslations} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {(['tr', 'en'] as Language[]).map((l) => {
                  const missing = translationAudit.coverage.missingByLang[l] || [];
                  return (
                    <div key={l} className="p-2.5 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] uppercase text-slate-400 font-semibold">{l}</div>
                      <div className={`text-sm font-mono-num font-bold mt-0.5 ${missing.length === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {missing.length} eksik
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Çalışma Zamanı Eksik Anahtarlar ({translationAudit.runtimeMissing.length})
                </div>
                {translationAudit.runtimeMissing.length === 0 ? (
                  <div className="p-3 rounded bg-emerald-950/30 border border-emerald-500/40 text-emerald-300">
                    Tüm aktif dillerde eksik anahtar bulunmadı.
                  </div>
                ) : (
                  <div className="max-h-52 overflow-y-auto p-2.5 rounded bg-slate-950 border border-slate-800 font-mono-num text-[11px] text-rose-300 space-y-1">
                    {translationAudit.runtimeMissing.map((k) => (
                      <div key={k}>{k}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Decision History Drawer */}
      {showDecisionHistory && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/50 rounded-lg max-w-2xl w-full max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400 font-display text-base font-bold">
                <History className="w-4 h-4" />
                Karar Geçmişi ({(state.decisionHistory || []).length})
              </div>
              <button type="button" onClick={onCloseDecisionHistory} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-2 text-xs">
              {(state.decisionHistory || []).length === 0 ? (
                <div className="p-4 rounded bg-slate-950 border border-slate-800 text-slate-400 text-center">
                  Henüz sonuçlandırılmış bir karar olayı bulunmuyor.
                </div>
              ) : (
                (state.decisionHistory || []).slice(0, 60).map((entry) => {
                  const meta = DECISION_EVENT_CATEGORY_META[entry.category];
                  return (
                    <div key={entry.id} className="p-3 rounded bg-slate-950 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="text-amber-300 font-semibold">
                          {meta?.icon || '📜'} {lang === 'tr' ? meta?.labelTR : meta?.labelEN || entry.category}
                        </span>
                        <span className="font-mono-num text-slate-500">{entry.dateStr}</span>
                      </div>
                      <div className="font-semibold text-slate-100">{entry.title}</div>
                      <div className="text-[11px] text-emerald-300">Seçim: {entry.chosenLabel}</div>
                      {entry.outcomeSummary && (
                        <div className="text-[10px] text-slate-400">{entry.outcomeSummary}</div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
