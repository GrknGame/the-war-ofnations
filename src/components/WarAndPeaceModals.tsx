import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Flag,
  MapPin,
  Scale,
  Shield,
  Swords,
  X,
  XCircle,
} from 'lucide-react';
import {
  GameState,
  PeaceOfferTerms,
  ResourceType,
  War,
  WarJustificationId,
} from '../types/game';
import { WAR_JUSTIFICATIONS } from '../engine/diplomacy';
import { getLivingFamilyCandidates } from '../engine/state';
import {
  computeWarFrontlines,
  evaluatePeaceOffer,
  formatWarDuration,
  sendArmiesToFrontline,
} from '../engine/military';
import { FrontlineAnalysisPanel } from './FrontlineAnalysisPanel';

interface WarDeclarationModalProps {
  state: GameState;
  targetCountryId: string;
  onConfirm: (justification: WarJustificationId) => void;
  onCancel: () => void;
}

export const WarDeclarationModal: React.FC<WarDeclarationModalProps> = ({
  state,
  targetCountryId,
  onConfirm,
  onCancel,
}) => {
  const playerC = state.countries[state.playerCountryId];
  const targetC = state.countries[targetCountryId];
  const [justification, setJustification] = useState<WarJustificationId>('territory_claim');

  if (!playerC || !targetC) return null;

  const rel = playerC.relations[targetC.id];
  const activeTruce = Boolean(rel?.truceUntilDay && rel.truceUntilDay > state.day);
  const activeNap = Boolean(rel?.nonAggressionUntilDay && rel.nonAggressionUntilDay > state.day);
  const activeAlliance = Boolean(rel?.allianceUntilDay && rel.allianceUntilDay > state.day);

  const myTroops = Object.values(state.armies)
    .filter((a) => a.ownerId === playerC.id)
    .reduce((s, a) => s + a.manpower, 0);
  const enemyTroops = Object.values(state.armies)
    .filter((a) => a.ownerId === targetC.id)
    .reduce((s, a) => s + a.manpower, 0);
  const myProvs = Object.values(state.provinces).filter((p) => p.owner === playerC.id).length;
  const enemyProvs = Object.values(state.provinces).filter((p) => p.owner === targetC.id).length;

  const selectedJust = WAR_JUSTIFICATIONS.find((j) => j.id === justification) || WAR_JUSTIFICATIONS[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-slate-950 border border-rose-500/60 rounded-lg max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-rose-950/30">
          <div className="flex items-center gap-2 text-rose-400 font-display font-bold text-base">
            <Swords className="w-5 h-5" />
            Savaş İlanı Onayı — {targetC.customName || targetC.nameTR}
          </div>
          <button onClick={onCancel} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Force Comparison */}
          <div className="grid grid-cols-2 gap-3 font-mono-num">
            <div className="p-3 rounded bg-slate-900 border border-slate-800">
              <div className="text-amber-400 font-semibold">{playerC.nameTR} (#{playerC.globalRank})</div>
              <div className="text-slate-300 mt-1">
                Asker: <b>{(myTroops / 1000).toFixed(1)}K</b> · İl: <b>{myProvs}</b>
              </div>
              <div className="text-slate-400 text-[11px]">Güç Puanı: {Math.round(playerC.powerScore)}</div>
            </div>
            <div className="p-3 rounded bg-slate-900 border border-rose-900/60">
              <div className="text-rose-400 font-semibold">{targetC.nameTR} (#{targetC.globalRank})</div>
              <div className="text-slate-300 mt-1">
                Asker: <b>{(enemyTroops / 1000).toFixed(1)}K</b> · İl: <b>{enemyProvs}</b>
              </div>
              <div className="text-slate-400 text-[11px]">Güç Puanı: {Math.round(targetC.powerScore)}</div>
            </div>
          </div>

          {/* Treaty Violation Warning */}
          {(activeTruce || activeNap || activeAlliance) && (
            <div className="p-3 rounded bg-amber-950/60 border border-amber-500/70 text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Antlaşma İhlali Uyarısı!</div>
                <div className="text-[11px] text-amber-300 mt-0.5">
                  {activeTruce && 'Aktif Barış Ateşkesi sürüyor. '}
                  {activeNap && 'Saldırmazlık Paktı yürürlükte. '}
                  {activeAlliance && 'Askeri İttifak bağınız var. '}
                  Bu savaşı başlatırsanız Meşruiyet (-18), İstikrar (-14) ve tüm dünya ülkeleriyle ilişkiler (-22) ağır darbe alacak!
                </div>
              </div>
            </div>
          )}

          {/* Selectable War Justifications (water_drought appears only during active drought!) */}
          {(() => {
            const actorDrought = ((state.countries[state.playerCountryId] as unknown as { activeDroughtUntilDay?: number })?.activeDroughtUntilDay || 0) > state.day;
            const targetDrought = ((state.countries[targetCountryId] as unknown as { activeDroughtUntilDay?: number })?.activeDroughtUntilDay || 0) > state.day;
            const hasDrought = actorDrought || targetDrought;
            const visibleJusts = WAR_JUSTIFICATIONS.filter((j) => j.id !== 'water_drought' || hasDrought);
            return (
              <div className="space-y-2">
                <div className="font-semibold text-slate-200">Savaş Gerekçesi Seçin ({visibleJusts.length})</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {visibleJusts.map((j) => {
                    const active = j.id === justification;
                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => setJustification(j.id)}
                        className={`p-2.5 rounded border text-left transition ${
                          active
                            ? 'bg-rose-950/60 border-rose-500 text-rose-100'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>{j.nameTR}</span>
                          <span className="font-mono-num text-[10px] text-amber-300">
                            Küresel İlişki {j.globalRelationDelta > 0 ? `+${j.globalRelationDelta}` : j.globalRelationDelta}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{j.descTR}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Diplomatic Fallout Preview */}
          <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-1 text-[11px] text-slate-300">
            <div className="font-semibold text-slate-200">Diplomatik & Ekonomik Sonuçlar</div>
            <div>
              · Seçili Gerekçe: <b className="text-amber-300">{selectedJust.nameTR}</b> (Meşruiyet {selectedJust.legitimacyDelta > 0 ? `+${selectedJust.legitimacyDelta}` : selectedJust.legitimacyDelta} · Küresel İlişki {selectedJust.globalRelationDelta > 0 ? `+${selectedJust.globalRelationDelta}` : selectedJust.globalRelationDelta})
            </div>
            <div>· Savaş ilanı tüm dünya başkentlerine diplomatik bildirim olarak iletilir ve komşu ülkeler tepki verir.</div>
            <div>· Düşman topraklarına girdiğinizde her il ayrı muharebe ve kuşatma ile işgal edilir; %80 savaş skorunda zafer kazanılır.</div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/70 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
          >
            Vazgeç
          </button>
          <button
            onClick={() => onConfirm(justification)}
            className="px-5 py-2 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Swords className="w-3.5 h-3.5" />
            Savaşı Resmen Başlat
          </button>
        </div>
      </div>
    </div>
  );
};

interface WarScreenModalProps {
  state: GameState;
  war: War;
  onUpdateState: (next: GameState) => void;
  onOpenPeace: (warId: string) => void;
  onOpenClashBattle?: (battleId: string) => void;
  onClose: () => void;
}

export const WarScreenModal: React.FC<WarScreenModalProps> = ({
  state,
  war,
  onUpdateState,
  onOpenPeace,
  onOpenClashBattle,
  onClose,
}) => {
  const [warTab, setWarTab] = useState<'overview' | 'frontline'>('overview');
  const [feedback, setFeedback] = useState<string | null>(null);
  const playerId = state.playerCountryId;
  const isAttacker = war.attackers.includes(playerId);
  const playerScore = isAttacker ? war.warScore : -war.warScore;
  const mySide = isAttacker ? war.attackers : war.defenders;
  const enemySide = isAttacker ? war.defenders : war.attackers;

  const myCas = isAttacker ? war.attackerCasualties || 0 : war.defenderCasualties || 0;
  const enemyCas = isAttacker ? war.defenderCasualties || 0 : war.attackerCasualties || 0;
  const justDef = WAR_JUSTIFICATIONS.find((j) => j.id === war.justification);

  const frontlines = useMemo(
    () => computeWarFrontlines(state, war.id, playerId),
    [state, war.id, playerId]
  );

  const occupiedByMe = useMemo(
    () =>
      Object.values(state.provinces).filter(
        (p) => enemySide.includes(p.owner) && p.occupiedBy && mySide.includes(p.occupiedBy)
      ),
    [state.provinces, enemySide, mySide]
  );
  const occupiedByEnemy = useMemo(
    () =>
      Object.values(state.provinces).filter(
        (p) => mySide.includes(p.owner) && p.occupiedBy && enemySide.includes(p.occupiedBy)
      ),
    [state.provinces, enemySide, mySide]
  );

  const activeBattles = useMemo(
    () => Object.values(state.battles || {}).filter((b) => b.warId === war.id),
    [state.battles, war.id]
  );

  const durationText = formatWarDuration(state.day - war.startDay);
  const barPct = Math.max(0, Math.min(100, (playerScore + 100) / 2));

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-slate-950 border border-slate-700 rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div>
            <div className="font-display font-bold text-base text-rose-400 flex items-center gap-2">
              <Swords className="w-4 h-4" />
              {war.name}
            </div>
            <div className="text-[11px] text-slate-400 font-mono-num mt-0.5">
              Süre: {durationText} · Gerekçe: {justDef?.nameTR || 'Toprak Talebi'}
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive War Screen Tabs */}
        <div className="px-5 py-2 border-b border-slate-800 bg-slate-900/50 flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setWarTab('overview')}
            className={`px-4 py-2 rounded font-semibold transition ${
              warTab === 'overview'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            Genel Savaş Durumu
          </button>
          <button
            type="button"
            onClick={() => setWarTab('frontline')}
            className={`px-4 py-2 rounded font-semibold transition ${
              warTab === 'frontline'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            Cephe Hattı Analizi
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {warTab === 'frontline' ? (
            <FrontlineAnalysisPanel
              state={state}
              war={war}
              onUpdateState={onUpdateState}
              onOpenClashBattle={onOpenClashBattle}
            />
          ) : (
            <>
          {/* War Score Progress Bar with 80% Victory Threshold */}
          <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between font-mono-num">
              <span className="text-slate-300 font-semibold">Genel Savaş Durumu & Zafer Eşiği</span>
              <span
                className={`text-sm font-bold ${
                  playerScore >= 80 ? 'text-emerald-400' : playerScore >= 0 ? 'text-amber-300' : 'text-rose-400'
                }`}
              >
                {playerScore > 0 ? `+${playerScore}%` : `${playerScore}%`} (Hedef: %80)
              </span>
            </div>
            <div className="relative h-3 rounded bg-slate-950 border border-slate-800 overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-600 z-10" />
              <div className="absolute left-[90%] top-0 bottom-0 w-0.5 bg-emerald-400 z-10" title="%80 Zafer Sınırı" />
              <div className="absolute left-[10%] top-0 bottom-0 w-0.5 bg-rose-500 z-10" title="-%80 Yenilgi Sınırı" />
              <div
                className={`h-full transition-all ${
                  playerScore >= 0 ? 'bg-emerald-500' : 'bg-rose-600'
                }`}
                style={{ width: `${barPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono-num text-slate-500">
              <span>Düşman Zaferi (-%80)</span>
              <span>Denge (%0)</span>
              <span>Mutlak Zafer (+%80)</span>
            </div>
          </div>

          {/* Casualties & Occupied Land Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num">
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Verilen Kayıp</div>
              <div className="text-emerald-400 font-bold text-sm mt-0.5">{enemyCas.toLocaleString('tr-TR')}</div>
            </div>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Kendi Kaybımız</div>
              <div className="text-rose-400 font-bold text-sm mt-0.5">{myCas.toLocaleString('tr-TR')}</div>
            </div>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">İşgal Ettiğimiz İl</div>
              <div className="text-amber-300 font-bold text-sm mt-0.5">{occupiedByMe.length} İl</div>
            </div>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[10px] text-slate-400">Kaybedilen İl</div>
              <div className="text-rose-300 font-bold text-sm mt-0.5">{occupiedByEnemy.length} İl</div>
            </div>
          </div>

          {/* Frontline Power & Status */}
          <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Shield className="w-4 h-4" />
                Cephe Hatları ({frontlines.sectors.length} Temas Bölgesi)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWarTab('frontline')}
                  className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold text-[11px]"
                >
                  Cephe Hattı Analizi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = structuredClone(state);
                    const res = sendArmiesToFrontline(next, playerId, war.id);
                    onUpdateState(next);
                    setFeedback(res.msg);
                  }}
                  className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px]"
                >
                  Cepheye Asker Gönder
                </button>
              </div>
            </div>

            {feedback && (
              <div className="px-2.5 py-1.5 rounded bg-slate-950 border border-amber-500/40 text-amber-200 text-[11px]">
                {feedback}
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 font-mono-num text-[11px]">
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Cephe Askerimiz</div>
                <div className="text-sky-300 font-semibold">{(frontlines.totalFriendlyTroops / 1000).toFixed(1)}K</div>
              </div>
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Karşı Düşman</div>
                <div className="text-rose-300 font-semibold">{(frontlines.totalEnemyTroops / 1000).toFixed(1)}K</div>
              </div>
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Ort. Moral</div>
                <div className="text-emerald-300 font-semibold">%{frontlines.avgFriendlyMorale}</div>
              </div>
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Savunma Gücü</div>
                <div className="text-amber-300 font-semibold">{frontlines.totalDefensePower}</div>
              </div>
            </div>

            {frontlines.weakProvinceIds.length > 0 && (
              <div className="text-[11px] text-rose-300 bg-rose-950/40 border border-rose-800/60 px-2.5 py-1.5 rounded">
                Zayıf Cephe Uyarısı: {frontlines.weakProvinceIds.map((id) => state.provinces[id]?.name).filter(Boolean).slice(0, 5).join(', ')} bölgesinde savunma yetersiz (düşman yarma şansı yüksek)!
              </div>
            )}
          </div>

          {/* Active Battles & Occupied Provinces Lists */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="font-semibold text-slate-200">Aktif Çatışmalar ({activeBattles.length})</div>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {activeBattles.length === 0 ? (
                  <div className="text-slate-500 text-[11px]">Şu an süren aktif meydan muharebesi yok.</div>
                ) : (
                  activeBattles.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => onOpenClashBattle?.(b.id)}
                      className="w-full p-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between font-mono-num text-[11px] text-left transition"
                    >
                      <span className="text-amber-300 font-semibold">{state.provinces[b.provinceId]?.name}</span>
                      <span className="text-slate-400">
                        %{b.progress ?? 10} · Kayıp: {b.attackerCasualties.toLocaleString()} / {b.defenderCasualties.toLocaleString()}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="font-semibold text-slate-200">Kazanılan / İşgal Edilen İller ({occupiedByMe.length})</div>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {occupiedByMe.length === 0 ? (
                  <div className="text-slate-500 text-[11px]">Henüz tamamen işgal edilmiş düşman ili yok.</div>
                ) : (
                  occupiedByMe.map((p) => (
                    <div key={p.id} className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between text-[11px]">
                      <span className="text-emerald-300">{p.name}</span>
                      <span className="font-mono-num text-slate-400">{p.victoryPoints} VP · {p.resource.toUpperCase()}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/70 flex justify-between items-center">
          <button onClick={onClose} className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs">
            Kapat
          </button>
          <button
            onClick={() => {
              onClose();
              onOpenPeace(war.id);
            }}
            className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
          >
            <Scale className="w-3.5 h-3.5" />
            Barış Teklifi Gönder
          </button>
        </div>
      </div>
    </div>
  );
};

interface PeaceNegotiationModalProps {
  state: GameState;
  war: War;
  victoryNotice?: string;
  controlledAnnexIds?: number[];
  onChangeAnnexIds?: (ids: number[]) => void;
  mapPickMode?: boolean;
  onToggleMapPickMode?: (active: boolean) => void;
  onAcceptPeace: (warId: string, terms: PeaceOfferTerms) => void;
  onClose: () => void;
}

export const PeaceNegotiationModal: React.FC<PeaceNegotiationModalProps> = ({
  state,
  war,
  victoryNotice,
  controlledAnnexIds,
  onChangeAnnexIds,
  mapPickMode = false,
  onToggleMapPickMode,
  onAcceptPeace,
  onClose,
}) => {
  const playerId = state.playerCountryId;
  const isAttacker = war.attackers.includes(playerId);
  const mySide = isAttacker ? war.attackers : war.defenders;
  const enemyIds = isAttacker ? war.defenders : war.attackers;
  const enemyMain = state.countries[enemyIds[0]];
  const myC = state.countries[playerId];
  const perspectiveScore = isAttacker ? war.warScore : -war.warScore;

  const enemyProvs = useMemo(
    () =>
      Object.values(state.provinces)
        .filter((p) => enemyIds.includes(p.owner))
        .sort((a, b) => Number(b.occupiedBy === playerId) - Number(a.occupiedBy === playerId) || b.victoryPoints - a.victoryPoints),
    [state.provinces, enemyIds, playerId]
  );

  const occupiedByMeProvs = useMemo(
    () => enemyProvs.filter((p) => p.occupiedBy && mySide.includes(p.occupiedBy)),
    [enemyProvs, mySide]
  );

  // 10 Peace Terms State
  const [localAnnexIds, setLocalAnnexIds] = useState<number[]>(() =>
    occupiedByMeProvs.slice(0, 6).map((p) => p.id)
  );
  const annexProvinceIds = controlledAnnexIds ?? localAnnexIds;
  const updateAnnexIds = (updater: number[] | ((prev: number[]) => number[])) => {
    const nextVal = typeof updater === 'function' ? updater(annexProvinceIds) : updater;
    if (onChangeAnnexIds) onChangeAnnexIds(nextVal);
    else setLocalAnnexIds(nextVal);
  };
  const [returnProvinceIds, setReturnProvinceIds] = useState<number[]>([]);
  const [reparations, setReparations] = useState(perspectiveScore >= 30 ? 5000 : 0);
  const [payResource, setPayResource] = useState<Exclude<ResourceType, 'industry'>>('oil');
  const [payResourceAmount, setPayResourceAmount] = useState(0);
  const [vassalize, setVassalize] = useState(false);
  const [recognizeIndependence, setRecognizeIndependence] = useState(Boolean(myC?.vassalOf));
  const [demilitarize, setDemilitarize] = useState(false);
  const [nonAggressionPact, setNonAggressionPact] = useState(true);
  const [regimeChange, setRegimeChange] = useState(false);
  const [unconditionalSurrender, setUnconditionalSurrender] = useState(perspectiveScore >= 80);

  const familyCandidates = useMemo(
    () => getLivingFamilyCandidates(state, playerId),
    [state, playerId]
  );
  const [splitCountryEnabled, setSplitCountryEnabled] = useState(false);
  const [splitCountryName, setSplitCountryName] = useState(
    () => `Doğu ${enemyMain?.nameTR || 'Cumhuriyeti'}`
  );
  const [splitLeaderCharId, setSplitLeaderCharId] = useState<string>('');
  const [splitLeaderCustomName, setSplitLeaderCustomName] = useState<string>('');
  const [splitColor, setSplitColor] = useState('#6366f1');

  const [rejectionMessage, setRejectionMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<'annex' | 'return' | 'treaty'>('annex');

  const currentTerms: PeaceOfferTerms = useMemo(
    () => ({
      annexProvinceIds,
      returnProvinceIds,
      reparations,
      resourcePayment: payResourceAmount > 0 ? { resource: payResource, amount: payResourceAmount } : undefined,
      vassalizeTargetId: vassalize ? enemyIds[0] : undefined,
      recognizeIndependence,
      demilitarize,
      nonAggressionPact,
      regimeChange,
      unconditionalSurrender,
      splitIntoPuppet: splitCountryEnabled
        ? {
            name: splitCountryName.trim() || `Doğu ${enemyMain?.nameTR || 'Vasal'}`,
            leaderCharId: splitLeaderCharId || undefined,
            leaderName: splitLeaderCharId ? undefined : splitLeaderCustomName.trim() || undefined,
            color: splitColor,
          }
        : undefined,
    }),
    [
      annexProvinceIds,
      returnProvinceIds,
      reparations,
      payResource,
      payResourceAmount,
      vassalize,
      enemyIds,
      recognizeIndependence,
      demilitarize,
      nonAggressionPact,
      regimeChange,
      unconditionalSurrender,
      splitCountryEnabled,
      splitCountryName,
      splitLeaderCharId,
      splitLeaderCustomName,
      splitColor,
      enemyMain?.nameTR,
    ]
  );

  const evaluation = useMemo(
    () => evaluatePeaceOffer(state, war.id, playerId, currentTerms),
    [state, war.id, playerId, currentTerms]
  );

  const handleSubmitOffer = () => {
    const res = evaluatePeaceOffer(state, war.id, playerId, currentTerms);
    if (!res.accepted) {
      setRejectionMessage(res.reason);
      return;
    }
    setRejectionMessage(null);
    onAcceptPeace(war.id, currentTerms);
  };

  if (mapPickMode && onToggleMapPickMode) {
    return (
      <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-auto max-w-[96vw] w-[760px] bg-slate-950/95 border border-amber-500/80 rounded-xl shadow-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <div className="font-display font-bold text-amber-400 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Toprak Boyama & İlhak Seçimi ({annexProvinceIds.length} il)</span>
            <span className="text-[10px] font-sans font-normal text-sky-300">
              · Sol tık sürükleyerek boya / sil
            </span>
          </div>
          <div className="text-[11px] font-mono-num text-slate-300 mt-0.5 flex flex-wrap items-center gap-3">
            <span>Teklif: <b className="text-amber-300">{evaluation.offerCost}</b></span>
            <span>Kabul İsteği: <b className="text-sky-300">{evaluation.aiWillingness}</b></span>
            <span>
              Dünya Kabulü:{' '}
              <b className={evaluation.worldAcceptancePct > 100 ? 'text-rose-400' : 'text-emerald-400'}>
                %{evaluation.worldAcceptancePct}
              </b>
              {evaluation.worldAcceptancePct > 100 ? ' · Risk!' : ''}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {occupiedByMeProvs.length > 0 && (
            <button
              type="button"
              onClick={() => updateAnnexIds(occupiedByMeProvs.map((p) => p.id))}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-600/85 hover:bg-cyan-500 text-white font-semibold text-[11px] whitespace-nowrap shrink-0"
            >
              İşgal Edilenleri Seç ({occupiedByMeProvs.length})
            </button>
          )}
          {annexProvinceIds.length > 0 && (
            <button
              type="button"
              onClick={() => updateAnnexIds([])}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px] whitespace-nowrap shrink-0"
            >
              Temizle
            </button>
          )}
          <button
            type="button"
            onClick={handleSubmitOffer}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] whitespace-nowrap shrink-0"
          >
            Teklifi Gönder
          </button>
          <button
            type="button"
            onClick={() => onToggleMapPickMode(false)}
            className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] whitespace-nowrap shrink-0"
          >
            Barış Masası
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleMapPickMode(false);
              onClose();
            }}
            className="p-1 text-slate-400 hover:text-white"
            title="Barış Masasını Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {rejectionMessage && (
          <div className="w-full px-2.5 py-1 rounded bg-rose-950/70 border border-rose-500/50 text-rose-200 text-[10px]">
            {rejectionMessage}
          </div>
        )}
      </div>
    );
  }

  const isOrgActor = Boolean(state.statelessOrg?.active && myC?.isStatelessOrg);
  const scorePctNormalized = Math.max(0, Math.min(100, (perspectiveScore + 100) / 2));
  const offerRatioPct = evaluation.aiWillingness > 0
    ? Math.min(150, Math.round((evaluation.offerCost / evaluation.aiWillingness) * 100))
    : evaluation.offerCost > 0
      ? 150
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="cmd-drawer border border-slate-700/80 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modern Header */}
        <div className="px-5 py-4 border-b border-slate-800/90 bg-slate-900/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              isOrgActor
                ? 'bg-purple-500/15 border-purple-500/40 text-purple-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}>
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display font-bold text-base text-amber-400 tracking-wide truncate">
                  {isOrgActor ? 'Örgüt Barış & Ateşkes Konferansı' : 'Barış Konferansı'}
                </h3>
                <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-slate-300 shrink-0">
                  {formatWarDuration(state.day - war.startDay)}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                {war.name} · Muhatap: <span className="text-slate-200 font-semibold">{enemyMain?.nameTR || enemyIds[0]}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Victory Notice if 80% reached */}
        {victoryNotice && (
          <div className="px-5 py-2.5 bg-emerald-950/75 border-b border-emerald-500/40 text-emerald-200 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{victoryNotice}</span>
          </div>
        )}

        {/* Tug-of-War Score + 3 KPI Strip */}
        <div className="px-5 py-3.5 bg-slate-950/60 border-b border-slate-800/90 space-y-3">
          {/* War Score Tug-of-War */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono-num">
              <span className="text-slate-300 font-sans font-semibold flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-amber-400" />
                {myC?.nameTR || 'Tarafınız'}
              </span>
              <span className={`font-bold text-sm ${perspectiveScore >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {perspectiveScore >= 0 ? '+' : ''}{perspectiveScore}%
              </span>
              <span className="text-slate-400 font-sans truncate max-w-[35%]">
                {enemyMain?.nameTR || enemyIds[0]}
              </span>
            </div>
            <div className="relative h-2.5 rounded-full bg-rose-950/80 border border-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-300 transition-all duration-300"
                style={{ width: `${scorePctNormalized}%` }}
              />
              <span className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-white/80 pointer-events-none" />
            </div>
          </div>

          {/* 3 Modern KPI Cells */}
          <div className="grid grid-cols-3 gap-2 font-mono-num">
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-[9.5px] font-sans uppercase tracking-wider text-slate-400">Teklif Ağırlığı</div>
              <div className="text-sm font-bold text-amber-300 mt-0.5">{evaluation.offerCost}</div>
              <div className="h-1 rounded-full bg-slate-800 mt-1.5 overflow-hidden">
                <div
                  className={`h-full transition-all ${evaluation.accepted ? 'bg-emerald-400' : 'bg-rose-400'}`}
                  style={{ width: `${Math.min(100, offerRatioPct)}%` }}
                />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-[9.5px] font-sans uppercase tracking-wider text-slate-400">Kabul Eşiği</div>
              <div className="text-sm font-bold text-sky-300 mt-0.5">{evaluation.aiWillingness}</div>
              <div className={`text-[9.5px] font-sans font-semibold mt-1 flex items-center gap-1 ${evaluation.accepted ? 'text-emerald-400' : 'text-rose-400'}`}>
                {evaluation.accepted ? <><CheckCircle2 className="w-3 h-3" /> Kabul Edilecek</> : <><XCircle className="w-3 h-3" /> Red Riski</>}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-[9.5px] font-sans uppercase tracking-wider text-slate-400">Dünya Kabulü</div>
              <div className={`text-sm font-bold mt-0.5 ${evaluation.worldAcceptancePct > 100 ? 'text-rose-400' : 'text-emerald-400'}`}>
                %{evaluation.worldAcceptancePct}
              </div>
              <div className="text-[9.5px] font-sans text-slate-400 mt-1">
                {evaluation.worldAcceptancePct > 100 ? 'Koalisyon riski!' : 'Dengeli'}
              </div>
            </div>
          </div>

          {evaluation.worldAcceptancePct > 100 && (
            <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/45 text-[11px] font-sans text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                Dünya Kabul Edilebilirliği %100 sınırını aştı! Aşırı talepler büyük güçlerin müdahalesine yol açabilir.
              </span>
            </div>
          )}
        </div>

        {/* Modern Sub-Tabs */}
        <div className="px-5 pt-3 pb-2.5 border-b border-slate-800/90 bg-slate-950/35">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setTab('annex')}
              className={`py-2 px-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                tab === 'annex'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Toprak Devri ({annexProvinceIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('return')}
              className={`py-2 px-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                tab === 'return'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">İade ({returnProvinceIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('treaty')}
              className={`py-2 px-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                tab === 'treaty'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              <Scale className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Şartlar & Rejim</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-y-auto text-xs space-y-3">
          {tab === 'annex' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap justify-between items-center gap-2 text-slate-400">
                <span className="text-[11px]">İşgal ettiğiniz veya talep ettiğiniz illeri seçin:</span>
                <div className="flex items-center gap-2 shrink-0">
                  {onToggleMapPickMode && (
                    <button
                      type="button"
                      onClick={() => onToggleMapPickMode(true)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600/90 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Haritada Boyayarak Seç
                    </button>
                  )}
                  {occupiedByMeProvs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateAnnexIds(occupiedByMeProvs.map((p) => p.id))}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-semibold whitespace-nowrap shrink-0 transition"
                    >
                      İşgal Edilenleri Seç ({occupiedByMeProvs.length})
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
                {enemyProvs.map((p) => {
                  const checked = annexProvinceIds.includes(p.id);
                  const isOcc = p.occupiedBy && mySide.includes(p.occupiedBy);
                  return (
                    <label
                      key={p.id}
                      className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition ${
                        checked
                          ? 'bg-amber-500/15 border-amber-400/80 text-amber-100'
                          : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setReturnProvinceIds((r) => r.filter((x) => x !== p.id));
                            updateAnnexIds((prev) =>
                              prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                            );
                          }}
                          className="accent-amber-500"
                        />
                        <span className="truncate font-medium">
                          {p.isCapital ? '★ ' : ''}
                          {p.name}
                        </span>
                        {isOcc && (
                          <span className="text-[9.5px] text-emerald-400 font-semibold shrink-0">İşgalde</span>
                        )}
                      </span>
                      <span className="font-mono-num text-[10.5px] text-slate-400 shrink-0 ml-1">{p.victoryPoints} VP</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'return' && (
            <div className="space-y-2.5">
              <div className="text-[11px] text-slate-400">
                İyi niyet göstergesi olarak işgal altındaki toprakları iade etmek anlaşma maliyetini düşürür:
              </div>
              {occupiedByMeProvs.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-900/70 border border-slate-800 text-slate-500 text-center">
                  Şu an işgaliniz altında iade edilecek düşman ili bulunmuyor.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[280px] overflow-y-auto pr-1">
                  {occupiedByMeProvs.map((p) => {
                    const checked = returnProvinceIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'bg-emerald-500/15 border-emerald-400/80 text-emerald-100'
                            : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              updateAnnexIds((a) => a.filter((x) => x !== p.id));
                              setReturnProvinceIds((prev) =>
                                prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                              );
                            }}
                            className="accent-emerald-500"
                          />
                          <span className="truncate font-medium">{p.name}</span>
                        </span>
                        <span className="font-mono-num text-[10.5px] text-emerald-400 shrink-0">-10 Maliyet</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'treaty' && (
            <div className="space-y-3">
              {/* War Reparations & Resource Payment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-200">Savaş Tazminatı</span>
                    <span className="font-mono-num text-amber-300 font-bold">{reparations.toLocaleString('tr-TR')}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50000}
                    step={2500}
                    value={reparations}
                    onChange={(e) => setReparations(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-200">Kaynak Ödemesi</span>
                    <span className="font-mono-num text-amber-300 font-bold">
                      {payResourceAmount} {payResource.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex gap-2 items-center">
                    <select
                      value={payResource}
                      onChange={(e) => setPayResource(e.target.value as Exclude<ResourceType, 'industry'>)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[10.5px]"
                    >
                      {['oil', 'gold', 'iron', 'coal', 'food', 'uranium', 'lithium'].map((r) => (
                        <option key={r} value={r}>
                          {r.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <input
                      type="range"
                      min={0}
                      max={250}
                      step={25}
                      value={payResourceAmount}
                      onChange={(e) => setPayResourceAmount(Number(e.target.value))}
                      className="flex-1 accent-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Checkbox Clause Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${vassalize ? 'bg-amber-500/10 border-amber-400/60' : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'}`}>
                  <input type="checkbox" checked={vassalize} onChange={(e) => setVassalize(e.target.checked)} className="mt-0.5 accent-amber-500" />
                  <div>
                    <div className="font-semibold text-slate-100">Kukla / Vasal Devlet</div>
                    <div className="text-[10.5px] text-slate-400">Yenilen devleti özerk vasalınız yapar.</div>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${recognizeIndependence ? 'bg-emerald-500/10 border-emerald-400/60' : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'}`}>
                  <input
                    type="checkbox"
                    checked={recognizeIndependence}
                    onChange={(e) => setRecognizeIndependence(e.target.checked)}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <div>
                    <div className="font-semibold text-slate-100">Bağımsızlığın Tanınması</div>
                    <div className="text-[10.5px] text-slate-400">Vasal statüsünü kaldırır, meşruiyeti artırır.</div>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${demilitarize ? 'bg-sky-500/10 border-sky-400/60' : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'}`}>
                  <input type="checkbox" checked={demilitarize} onChange={(e) => setDemilitarize(e.target.checked)} className="mt-0.5 accent-sky-500" />
                  <div>
                    <div className="font-semibold text-slate-100">Silahsızlandırma (3 Yıl)</div>
                    <div className="text-[10.5px] text-slate-400">Rakip orduların %60'ını terhis eder.</div>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${nonAggressionPact ? 'bg-emerald-500/10 border-emerald-400/60' : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'}`}>
                  <input
                    type="checkbox"
                    checked={nonAggressionPact}
                    onChange={(e) => setNonAggressionPact(e.target.checked)}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <div>
                    <div className="font-semibold text-slate-100">Saldırmazlık Paktı (5 Yıl)</div>
                    <div className="text-[10.5px] text-slate-400">İhlal edilirse ağır diplomatik ceza doğurur.</div>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${regimeChange ? 'bg-purple-500/10 border-purple-400/60' : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'}`}>
                  <input type="checkbox" checked={regimeChange} onChange={(e) => setRegimeChange(e.target.checked)} className="mt-0.5 accent-purple-500" />
                  <div>
                    <div className="font-semibold text-slate-100">Rejim Değişikliği</div>
                    <div className="text-[10.5px] text-slate-400">Düşman yönetim biçimini rejiminize çevirir.</div>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${unconditionalSurrender ? 'bg-rose-500/15 border-rose-400/70' : 'bg-rose-950/30 border-rose-800/60 hover:border-rose-600/70'}`}>
                  <input
                    type="checkbox"
                    checked={unconditionalSurrender}
                    onChange={(e) => setUnconditionalSurrender(e.target.checked)}
                    className="mt-0.5 accent-rose-500"
                  />
                  <div>
                    <div className="font-semibold text-rose-300">Koşulsuz Teslimiyet</div>
                    <div className="text-[10.5px] text-slate-400">%75-80+ skorla tüm şartları zorunlu kılar.</div>
                  </div>
                </label>
              </div>

              {/* Split Defeated Country */}
              <div className="p-3.5 rounded-xl bg-indigo-950/35 border border-indigo-500/45 space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={splitCountryEnabled}
                    onChange={(e) => setSplitCountryEnabled(e.target.checked)}
                    className="mt-0.5 accent-indigo-400"
                  />
                  <div>
                    <div className="font-semibold text-indigo-300">
                      Ülkeyi İkiye Böl (Yeni Kukla Devlet Kur)
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      Düşman topraklarının yarısından yeni bir uydu devlet çıkarır ve başına akrabalarınızdan birini atar.
                    </div>
                  </div>
                </label>

                {splitCountryEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      value={splitCountryName}
                      onChange={(e) => setSplitCountryName(e.target.value)}
                      placeholder="Yeni Devletin Adı"
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 shrink-0">Harita Rengi:</span>
                      <input
                        type="color"
                        value={splitColor}
                        onChange={(e) => setSplitColor(e.target.value)}
                        className="h-8 flex-1 bg-slate-950 border border-slate-700 rounded-lg p-0.5"
                      />
                    </div>
                    <select
                      value={splitLeaderCharId}
                      onChange={(e) => setSplitLeaderCharId(e.target.value)}
                      className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      <option value="">Rastgele / Özel Lider Ata</option>
                      {familyCandidates.map(({ char, label }) => (
                        <option key={char.id} value={char.id}>
                          {char.name} ({label} · {char.age} yaş)
                        </option>
                      ))}
                    </select>
                    {!splitLeaderCharId && (
                      <input
                        value={splitLeaderCustomName}
                        onChange={(e) => setSplitLeaderCustomName(e.target.value)}
                        placeholder="Yeni Lider Adı (Boşsa yerel kültüre göre üretilir)"
                        className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {rejectionMessage && (
            <div className="p-3 rounded-xl bg-rose-950/75 border border-rose-500/70 text-rose-200 flex items-start gap-2.5">
              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Düşman Teklifi Reddetti!</div>
                <div className="text-[11px] text-rose-300 mt-0.5">{rejectionMessage}</div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800/90 bg-slate-900/90 flex justify-between items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition"
          >
            Savaşa Devam Et
          </button>
          <button
            type="button"
            onClick={handleSubmitOffer}
            className={`px-5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition shadow-sm ${
              evaluation.accepted
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-amber-600 hover:bg-amber-500 text-slate-950'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            {evaluation.accepted ? 'Barış Teklifini Gönder' : 'Riskli Teklifi Gönder'}
          </button>
        </div>
      </div>
    </div>
  );
};
