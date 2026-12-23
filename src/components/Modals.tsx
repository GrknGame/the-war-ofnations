import React, { useEffect, useMemo, useState } from 'react';
import { X, ShieldAlert, Crown, BookOpen, ScrollText, Users, Dices } from 'lucide-react';
import { GameState, GovernmentType, Language, PeaceOfferTerms, War, WarJustificationId } from '../types/game';
import { PortraitAvatar } from './PortraitAvatar';
import { GOVERNMENTS, RELIGIONS } from '../data/factionsAndLore';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getExcludedPlayerLeaderNames,
} from '../data/politicalParties';
import { GLOSSARY_ITEMS } from '../i18n/translations';
import { setChildEducation } from '../engine/dynasty';
import { legitimizeSecretChild } from '../engine/intrigue';
import { resolveCoupMiniGameOutcome } from '../engine/politics';
import { resolvePolicyDecision } from '../engine/governance';
import {
  computeCharacterRelation,
  initiateCharacterAffairIntrigue,
  performCharacterDiplomacyAction,
} from '../engine/relations';
import { getFamilyRelationLabelTR, getLivingFamilyCandidates } from '../engine/state';
import { PeaceNegotiationModal, WarDeclarationModal, WarScreenModal } from './WarAndPeaceModals';
import { CoupMiniGameModal } from './CoupMiniGameModal';
import { Wave2Modals } from './Wave2Modals';
import { formatCurrencyAmount } from '../engine/currency';

interface ModalProps {
  state: GameState;
  lang: Language;
  onUpdateState: (next: GameState) => void;
  onPeaceSign: (warId: string, terms: PeaceOfferTerms) => void;
  onConfirmDeclareWar: (targetCountryId: string, justification: WarJustificationId) => void;
  pendingWarTargetId: string | null;
  onCancelDeclareWar: () => void;
  activeWarScreen: War | null;
  onCloseWarScreen: () => void;
  onOpenPeace: (warId: string) => void;
  onOpenClashBattle?: (battleId: string) => void;
  onResolveRegency: (regent: 'cleric' | 'economist' | 'marshal', praetorian: boolean) => void;
  onResolveForeignCoup: (
    mode: 'transform' | 'split',
    config: {
      name: string;
      partyName: string;
      leaderName: string;
      leaderCharId?: string;
      government: GovernmentType;
      religionId: string;
      color: string;
    }
  ) => void;
  onResolveOccupation: (
    policy: 'reconcile' | 'assimilate' | 'martial' | 'vassal',
    vassalConfig?: { name?: string; leaderCharId?: string; leaderName?: string; color?: string }
  ) => void;
  onResolveExile: (hostId: string) => void;
  onRespondUltimatum: (ultId: string, resp: 'accept' | 'reject' | 'guarantor', guarantorId?: string) => void;
  activePeaceWar: War | null;
  peaceAnnexIds?: number[];
  onChangePeaceAnnexIds?: (ids: number[]) => void;
  peaceMapPickMode?: boolean;
  onTogglePeaceMapPickMode?: (active: boolean) => void;
  onClosePeace: () => void;
  showFamilyTree: boolean;
  familyTreeCountryId?: string | null;
  onChangeFamilyTreeCountry?: (countryId: string) => void;
  onCloseFamilyTree: () => void;
  showChronicle: boolean;
  onCloseChronicle: () => void;
  showGuide: boolean;
  onCloseGuide: () => void;
  showCurrencyTable?: boolean;
  onCloseCurrencyTable?: () => void;
  showPortraitGallery?: boolean;
  onClosePortraitGallery?: () => void;
  showMissingTranslations?: boolean;
  onCloseMissingTranslations?: () => void;
  showDecisionHistory?: boolean;
  onCloseDecisionHistory?: () => void;
}

export const GameModals: React.FC<ModalProps> = ({
  state,
  lang,
  onUpdateState,
  onPeaceSign,
  onConfirmDeclareWar,
  pendingWarTargetId,
  onCancelDeclareWar,
  activeWarScreen,
  onCloseWarScreen,
  onOpenPeace,
  onOpenClashBattle,
  onResolveRegency,
  onResolveForeignCoup,
  onResolveOccupation,
  onResolveExile,
  onRespondUltimatum,
  activePeaceWar,
  peaceAnnexIds,
  onChangePeaceAnnexIds,
  peaceMapPickMode,
  onTogglePeaceMapPickMode,
  onClosePeace,
  showFamilyTree,
  familyTreeCountryId,
  onChangeFamilyTreeCountry,
  onCloseFamilyTree,
  showChronicle,
  onCloseChronicle,
  showGuide,
  onCloseGuide,
  showCurrencyTable = false,
  onCloseCurrencyTable = () => {},
  showPortraitGallery = false,
  onClosePortraitGallery = () => {},
  showMissingTranslations = false,
  onCloseMissingTranslations = () => {},
  showDecisionHistory = false,
  onCloseDecisionHistory = () => {},
}) => {
  const playerC = state.countries[state.playerCountryId];
  const incomingUlt = state.ultimatums.find((u) => u.toCountryId === state.playerCountryId);
  const victoryWar = state.pendingModals.peaceVictory
    ? state.wars[state.pendingModals.peaceVictory.warId] || null
    : null;
  const resolvedPeaceWar = activePeaceWar || victoryWar;
  const [familyActionNote, setFamilyActionNote] = useState<{ text: string; caught: boolean } | null>(null);

  // Foreign Coup Regime Builder state
  const [coupMode, setCoupMode] = useState<'transform' | 'split'>('transform');
  const [pupName, setPupName] = useState('Yeni Halk Cumhuriyeti');
  const [pupParty, setPupParty] = useState(() => generateRandomPartyName({ kind: 'coup' }));
  const [pupLeader, setPupLeader] = useState(() => generateRandomPartyLeaderName());
  const [pupLeaderCharId, setPupLeaderCharId] = useState<string>('');
  const [pupGov, setPupGov] = useState<GovernmentType>('one_party');
  const [pupRel, setPupRel] = useState('islam');
  const [pupColor, setPupColor] = useState('#14b8a6');

  // Post-war Vassal builder state
  const [vasSetupOpen, setVasSetupOpen] = useState(false);
  const [vasName, setVasName] = useState('');
  const [vasLeaderCharId, setVasLeaderCharId] = useState('');
  const [vasLeaderCustomName, setVasLeaderCustomName] = useState('');

  const familyCandidates = useMemo(
    () => getLivingFamilyCandidates(state, state.playerCountryId),
    [state, state.playerCountryId]
  );

  const foreignCoupTargetId = state.pendingModals.foreignCoupSuccess?.targetCountryId;
  useEffect(() => {
    if (foreignCoupTargetId) {
      const targetC = state.countries[foreignCoupTargetId];
      setPupLeaderCharId('');
      setPupParty(generateRandomPartyName({ kind: coupMode === 'split' ? 'split' : 'coup', government: pupGov }));
      setPupLeader(
        generateRandomPartyLeaderName({
          countryId: foreignCoupTargetId,
          region: targetC?.region,
          civilizationId: targetC?.civilizationId,
          exclude: getExcludedPlayerLeaderNames(state),
        })
      );
    }
  }, [foreignCoupTargetId]);

  const occKey = state.pendingModals.occupationChoice?.provinceIds.join(',') || '';
  useEffect(() => {
    setVasSetupOpen(false);
    setVasName('');
    setVasLeaderCharId('');
    setVasLeaderCustomName('');
  }, [occKey]);

  // Regency state
  const [praetorian, setPraetorian] = useState(true);
  const [guarantorPick, setGuarantorPick] = useState('USA');

  return (
    <>
      {/* 0. Instability Coup Balance-of-Power Mini-Game */}
      {state.pendingModals.coupMiniGame && (
        <CoupMiniGameModal
          state={state}
          onComplete={(outcome, finalBalance, usedFactionId) => {
            const next = structuredClone(state);
            const newsItem = resolveCoupMiniGameOutcome(
              next,
              next.playerCountryId,
              outcome,
              finalBalance,
              usedFactionId
            );
            if (newsItem) next.news.unshift(newsItem);
            onUpdateState(next);
          }}
        />
      )}
      {/* 1. Intrigue Dual-Portrait Result Modal */}
      {state.pendingModals.intrigueResult && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className={`font-display text-base font-bold ${state.pendingModals.intrigueResult.isSuccess ? 'text-emerald-400' : 'text-rose-400'}`}>
                {state.pendingModals.intrigueResult.title}
              </h3>
              <button
                onClick={() => onUpdateState({ ...state, pendingModals: { ...state.pendingModals, intrigueResult: undefined } })}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center justify-around py-3 bg-slate-950 rounded border border-slate-800">
              <div className="text-center">
                <PortraitAvatar character={state.characters[state.pendingModals.intrigueResult.leaderCharId]} size={72} />
                <div className="text-xs text-slate-300 mt-1">
                  {state.characters[state.pendingModals.intrigueResult.leaderCharId]?.name}
                </div>
              </div>
              <div className="text-xs font-mono-num text-amber-400">VS</div>
              <div className="text-center">
                <PortraitAvatar character={state.characters[state.pendingModals.intrigueResult.targetCharId]} size={72} />
                <div className="text-xs text-slate-300 mt-1">
                  {state.characters[state.pendingModals.intrigueResult.targetCharId]?.name}
                </div>
              </div>
            </div>
            <p className="text-sm text-slate-300">{state.pendingModals.intrigueResult.description}</p>
            <div className="space-y-1">
              {state.pendingModals.intrigueResult.effects.map((ef, i) => (
                <div key={i} className="flex justify-between text-xs px-3 py-1.5 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-400">{ef.label}</span>
                  <span className={ef.positive ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                    {ef.value}
                  </span>
                </div>
              ))}
            </div>
            <button
              onClick={() => onUpdateState({ ...state, pendingModals: { ...state.pendingModals, intrigueResult: undefined } })}
              className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
            >
              Dosyayı Kapat
            </button>
          </div>
        </div>
      )}

      {/* 2. Incoming Ultimatum Modal */}
      {incomingUlt && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/60 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-400 font-display text-base font-bold">
              <ShieldAlert className="w-5 h-5" />
              ÜLTİMATOM ALINDI ({Math.max(0, incomingUlt.deadlineDay - state.day)} Gün Kaldı)
            </div>
            <p className="text-sm text-slate-200">
              <strong>{state.countries[incomingUlt.fromCountryId]?.nameTR}</strong> size ültimatom verdi! Talep:{' '}
              <span className="text-amber-400 uppercase font-semibold">{incomingUlt.demandType}</span>.
            </p>
            <div className="space-y-2">
              <button
                onClick={() => onRespondUltimatum(incomingUlt.id, 'accept')}
                className="w-full py-2 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
              >
                Şartları Kabul Et (Savaştan Kaçın)
              </button>
              <button
                onClick={() => onRespondUltimatum(incomingUlt.id, 'reject')}
                className="w-full py-2 rounded bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
              >
                Reddet & Savaş İlan Et
              </button>
              <div className="flex gap-2 pt-1">
                <select
                  value={guarantorPick}
                  onChange={(e) => setGuarantorPick(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs"
                >
                  {Object.values(state.countries)
                    .filter((c) => c.globalRank <= 15 && c.id !== incomingUlt.fromCountryId && c.id !== state.playerCountryId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameTR} (#{c.globalRank})
                      </option>
                    ))}
                </select>
                <button
                  onClick={() => onRespondUltimatum(incomingUlt.id, 'guarantor', guarantorPick)}
                  className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
                >
                  Garantör Çağır
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. War Declaration Confirmation Modal */}
      {pendingWarTargetId && (
        <WarDeclarationModal
          state={state}
          targetCountryId={pendingWarTargetId}
          onConfirm={(justification) => onConfirmDeclareWar(pendingWarTargetId, justification)}
          onCancel={onCancelDeclareWar}
        />
      )}

      {/* 3b. War & Frontline Status Screen */}
      {activeWarScreen && (
        <WarScreenModal
          state={state}
          war={activeWarScreen}
          onUpdateState={onUpdateState}
          onOpenPeace={onOpenPeace}
          onOpenClashBattle={onOpenClashBattle}
          onClose={onCloseWarScreen}
        />
      )}

      {/* 3c. Full 10-Term Peace Negotiation Conference (or 80% Victory Modal) */}
      {resolvedPeaceWar && (
        <PeaceNegotiationModal
          state={state}
          war={resolvedPeaceWar}
          controlledAnnexIds={peaceAnnexIds}
          onChangeAnnexIds={onChangePeaceAnnexIds}
          mapPickMode={peaceMapPickMode}
          onToggleMapPickMode={onTogglePeaceMapPickMode}
          victoryNotice={
            state.pendingModals.peaceVictory?.warId === resolvedPeaceWar.id
              ? state.pendingModals.peaceVictory.reason
              : undefined
          }
          onAcceptPeace={(warId, terms) => {
            onPeaceSign(warId, terms);
            onClosePeace();
          }}
          onClose={() => {
            if (state.pendingModals.peaceVictory?.warId === resolvedPeaceWar.id) {
              onUpdateState({
                ...state,
                pendingModals: { ...state.pendingModals, peaceVictory: undefined },
              });
            }
            onClosePeace();
          }}
        />
      )}

      {/* 4. Foreign Coup Regime Builder Modal */}
      {state.pendingModals.foreignCoupSuccess && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/60 rounded-lg max-w-lg w-full p-6 space-y-4">
            <h3 className="font-display text-lg text-amber-400">
              Dış Darbe Başarılı: Kukla Rejim Tasarla!
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => {
                  setCoupMode('transform');
                  setPupParty(generateRandomPartyName({ kind: 'coup', government: pupGov }));
                }}
                className={`p-2.5 rounded border ${coupMode === 'transform' ? 'bg-amber-500/20 border-amber-500 text-amber-200' : 'bg-slate-950 border-slate-800'}`}
              >
                Tüm Ülkeyi Dönüştür
              </button>
              <button
                onClick={() => {
                  setCoupMode('split');
                  setPupParty(generateRandomPartyName({ kind: 'split', government: pupGov }));
                }}
                className={`p-2.5 rounded border ${coupMode === 'split' ? 'bg-amber-500/20 border-amber-500 text-amber-200' : 'bg-slate-950 border-slate-800'}`}
              >
                Ülkeyi İkiye Böl (Yeni Kukla Devlet)
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input value={pupName} onChange={(e) => setPupName(e.target.value)} placeholder="Yeni Ülke Adı" className="bg-slate-950 border border-slate-700 rounded px-2.5 py-2" />
              <div className="flex gap-1">
                <input
                  value={pupParty}
                  onChange={(e) => setPupParty(e.target.value)}
                  placeholder="Parti Adı (Boşsa rastgele)"
                  className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded px-2.5 py-2"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPupParty(
                      generateRandomPartyName({
                        kind: coupMode === 'split' ? 'split' : 'coup',
                        government: pupGov,
                      })
                    )
                  }
                  title="Rastgele Parti Adı Üret"
                  className="px-2 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 shrink-0"
                >
                  <Dices className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex gap-1">
                <input
                  value={pupLeader}
                  onChange={(e) => setPupLeader(e.target.value)}
                  placeholder="Kukla Lider Adı (Boşsa rastgele)"
                  className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded px-2.5 py-2"
                />
                <button
                  type="button"
                  onClick={() => {
                    const targetC = foreignCoupTargetId ? state.countries[foreignCoupTargetId] : undefined;
                    setPupLeader(
                      generateRandomPartyLeaderName({
                        countryId: foreignCoupTargetId,
                        region: targetC?.region,
                        civilizationId: targetC?.civilizationId,
                        exclude: getExcludedPlayerLeaderNames(state),
                      })
                    );
                  }}
                  title="Rastgele Lider Adı Üret"
                  className="px-2 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 shrink-0"
                >
                  <Dices className="w-3.5 h-3.5" />
                </button>
              </div>
              <input type="color" value={pupColor} onChange={(e) => setPupColor(e.target.value)} className="w-full h-9 bg-slate-950 border border-slate-700 rounded p-1" />
              <select value={pupGov} onChange={(e) => setPupGov(e.target.value as GovernmentType)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-2">
                {GOVERNMENTS.map((g) => <option key={g.id} value={g.id}>{g.nameTR}</option>)}
              </select>
              <select value={pupRel} onChange={(e) => setPupRel(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-2">
                {RELIGIONS.map((r) => <option key={r.id} value={r.id}>{r.nameTR}</option>)}
              </select>
            </div>
            {familyCandidates.length > 0 && (
              <div className="space-y-1 text-xs">
                <label className="text-[11px] text-amber-300 font-medium">
                  Aileden / Yakın Çevreden Lider Ata (İsteğe Bağlı)
                </label>
                <select
                  value={pupLeaderCharId}
                  onChange={(e) => setPupLeaderCharId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-2 text-slate-100"
                >
                  <option value="">Yukarıdaki İsmi / Rastgele Lideri Kullan</option>
                  {familyCandidates.map(({ char, label }) => (
                    <option key={char.id} value={char.id}>
                      {char.name} ({label} · {char.age} yaş)
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              onClick={() =>
                onResolveForeignCoup(coupMode, {
                  name: pupName,
                  partyName: pupParty,
                  leaderName: pupLeaderCharId ? '' : pupLeader,
                  leaderCharId: pupLeaderCharId || undefined,
                  government: pupGov,
                  religionId: pupRel,
                  color: pupColor,
                })
              }
              className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
            >
              Yeni Rejimi İlan Et
            </button>
          </div>
        </div>
      )}

      {/* 5. Post-War 4 Occupation Policies Modal */}
      {state.pendingModals.occupationChoice && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-lg w-full p-6 space-y-4">
            <h3 className="font-display text-lg text-amber-400">
              Fetih Sonrası İşgal Politikası ({state.pendingModals.occupationChoice.provinceIds.length} İl)
            </h3>
            <div className="grid grid-cols-1 gap-2 text-xs">
              <button onClick={() => onResolveOccupation('reconcile')} className="p-3 text-left rounded bg-slate-950 hover:bg-slate-800 border border-slate-800">
                <div className="font-semibold text-emerald-400">1. Halkla Barış & Yerel Özerklik</div>
                <div className="text-slate-400">Şehir sadakati +30 artar, isyan sıfırlanır (+6 Meşruiyet).</div>
              </button>
              <button onClick={() => onResolveOccupation('assimilate')} className="p-3 text-left rounded bg-slate-950 hover:bg-slate-800 border border-slate-800">
                <div className="font-semibold text-amber-400">2. Hızlı Asimilasyon & Din Dönüştürme</div>
                <div className="text-slate-400">Kültürel ve dini dönüşüm başlar, kısa vadede huzursuzluk doğar.</div>
              </button>
              <button onClick={() => onResolveOccupation('martial')} className="p-3 text-left rounded bg-slate-950 hover:bg-slate-800 border border-slate-800">
                <div className="font-semibold text-blue-400">3. Askeri Sıkıyönetim & Tahkimat</div>
                <div className="text-slate-400">İsyanı ezer, her ile +1 savunma hattı kurar (-%25 vergi).</div>
              </button>
              <button onClick={() => setVasSetupOpen((v) => !v)} className="p-3 text-left rounded bg-slate-950 hover:bg-slate-800 border border-indigo-500/40">
                <div className="font-semibold text-indigo-400">4. Bağımlı Kukla / Vasal Devlet Kur</div>
                <div className="text-slate-400">Toprakları sadık bir vasal devlete devreder ve başına aile bireyi atayabilirsiniz.</div>
              </button>
              {vasSetupOpen && (
                <div className="p-3 rounded bg-indigo-950/35 border border-indigo-500/50 space-y-2">
                  <input
                    value={vasName}
                    onChange={(e) => setVasName(e.target.value)}
                    placeholder="Vasal Devlet Adı (Boşsa bölge adından)"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                  />
                  <select
                    value={vasLeaderCharId}
                    onChange={(e) => setVasLeaderCharId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="">Rastgele / Özel Lider Ata</option>
                    {familyCandidates.map(({ char, label }) => (
                      <option key={char.id} value={char.id}>
                        {char.name} ({label} · {char.age} yaş)
                      </option>
                    ))}
                  </select>
                  {!vasLeaderCharId && (
                    <input
                      value={vasLeaderCustomName}
                      onChange={(e) => setVasLeaderCustomName(e.target.value)}
                      placeholder="Lider Adı (Boşsa kültüre göre üretilir)"
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                    />
                  )}
                  <button
                    onClick={() =>
                      onResolveOccupation('vassal', {
                        name: vasName.trim() || undefined,
                        leaderCharId: vasLeaderCharId || undefined,
                        leaderName: vasLeaderCharId ? undefined : vasLeaderCustomName.trim() || undefined,
                      })
                    }
                    className="w-full py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                  >
                    Vasal Devleti Kur
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. Regency Council Modal (Underage Heir) */}
      {state.pendingModals.regencyChoice && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/60 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-400 font-display text-lg">
              <Crown className="w-5 h-5" />
              Naip Konseyi Seçimi (Çocuk Varis)
            </div>
            <p className="text-xs text-slate-300">
              Varis {state.characters[state.pendingModals.regencyChoice.heirId]?.name} henüz 18 yaşından küçük. 18 yaşına kadar ülkeyi kim yönetsin?
            </p>
            <label className="flex items-center gap-2 text-xs p-2.5 rounded bg-slate-950 border border-slate-800">
              <input type="checkbox" checked={praetorian} onChange={(e) => setPraetorian(e.target.checked)} />
              <span>Saray Muhafız Birliği Kur (4.000 — Darbe Riskini Düşürür)</span>
            </label>
            <div className="grid grid-cols-1 gap-2 text-xs">
              <button onClick={() => onResolveRegency('marshal', praetorian)} className="p-2.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-left">
                <strong>Mareşal Naip:</strong> Güçlü ordu ama tahtı gasp etme ihtimali!
              </button>
              <button onClick={() => onResolveRegency('economist', praetorian)} className="p-2.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-left">
                <strong>Ekonomi Başveziri Naip:</strong> Dengeli bütçe ve yüksek sadakat.
              </button>
              <button onClick={() => onResolveRegency('cleric', praetorian)} className="p-2.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-left">
                <strong>Din & İrfan Naibi:</strong> Halk refahı ve tarikat desteği.
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Exile Choice Modal */}
      {state.pendingModals.exileChoice && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/60 rounded-lg max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg text-rose-400">Sürgün Başkentine Kaçış</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Mücadeleyi kaybetmiş olsanız da yakalanmadınız! Sığınacağınız ülkeyi seçin; sürgünde kişisel servetinizle
              o ülkede tarikat veya örgüt kurup darbe ya da iç savaşla ev sahibi ülkenin yönetimini ele geçirmeyi deneyebilirsiniz.
            </p>
            <div className="space-y-2">
              {state.pendingModals.exileChoice.hostOptions.map((hId) => {
                const isPactHost = Object.values(state.characters).some(
                  (ch) => ch.countryId === hId && ch.electionPactCountryId === playerC?.id
                );
                return (
                  <button
                    key={hId}
                    onClick={() => onResolveExile(hId)}
                    className="w-full p-3 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs flex justify-between items-center gap-2"
                  >
                    <span className="text-slate-100 font-medium">
                      {state.countries[hId]?.nameTR}
                      {isPactHost ? ' · Pakt Ortağı' : ''}
                    </span>
                    <span className="text-amber-400 whitespace-nowrap shrink-0">Sürgüne Sığın</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 8. Visual Multi-Generation Family Tree Modal */}
      {showFamilyTree && playerC && (() => {
        const treeC = (familyTreeCountryId && state.countries[familyTreeCountryId]) || playerC;
        const isOwnTree = treeC.id === playerC.id;
        const leader = state.characters[treeC.leaderId];
        const spouse = leader?.spouseId ? state.characters[leader.spouseId] : null;
        const father = leader?.fatherId ? state.characters[leader.fatherId] : null;
        const mother = leader?.motherId ? state.characters[leader.motherId] : null;
        const grandparents = [
          father?.fatherId ? { label: 'Baba Tarafı Dede', char: state.characters[father.fatherId] } : null,
          father?.motherId ? { label: 'Baba Tarafı Babaanne', char: state.characters[father.motherId] } : null,
          mother?.fatherId ? { label: 'Anne Tarafı Dede', char: state.characters[mother.fatherId] } : null,
          mother?.motherId ? { label: 'Anne Tarafı Anneanne', char: state.characters[mother.motherId] } : null,
        ].filter((g): g is { label: string; char: NonNullable<typeof leader> } => Boolean(g?.char));
        const extendedRelatives = Object.values(state.characters).filter(
          (ch) =>
            (ch.countryId === treeC.id || ch.originCountryId === treeC.id) &&
            (ch.familyRelation === 'uncle_paternal' ||
              ch.familyRelation === 'aunt_paternal' ||
              ch.familyRelation === 'uncle_maternal' ||
              ch.familyRelation === 'aunt_maternal')
        );
        const children = (leader?.childrenIds || []).map((id) => state.characters[id]).filter(Boolean);
        const viewerLeader = state.characters[playerC.leaderId];
        const actChar = (
          targetId: string,
          action: 'gift' | 'talk' | 'bond' | 'pressure' | 'secret_meeting' | 'election_pact' | 'share_secret'
        ) => {
          if (!viewerLeader) return;
          const next = structuredClone(state);
          const res = performCharacterDiplomacyAction(next, playerC.id, viewerLeader.id, targetId, action);
          setFamilyActionNote({ text: res.msg, caught: false });
          onUpdateState(next);
        };
        const actAffair = (targetId: string) => {
          if (!viewerLeader) return;
          const next = structuredClone(state);
          const res = initiateCharacterAffairIntrigue(next, playerC.id, viewerLeader.id, targetId);
          setFamilyActionNote({ text: res.msg, caught: Boolean(res.caught) });
          onUpdateState(next);
        };
        const renderPersonControls = (targetChar: NonNullable<typeof leader>) => {
          if (!viewerLeader || !targetChar.isAlive || targetChar.id === viewerLeader.id) return null;
          const relVal = computeCharacterRelation(state, viewerLeader, targetChar).total;
          const isImmediateFamily =
            viewerLeader.spouseId === targetChar.id ||
            viewerLeader.fatherId === targetChar.id ||
            viewerLeader.motherId === targetChar.id ||
            viewerLeader.childrenIds.includes(targetChar.id) ||
            targetChar.childrenIds.includes(viewerLeader.id);
          const canAffair =
            targetChar.id !== treeC.leaderId &&
            targetChar.age >= 18 &&
            !isImmediateFamily;
          const affairActive = Boolean(viewerLeader.affairPartnerIds?.includes(targetChar.id));
          const hasPact = targetChar.electionPactCountryId === playerC.id;
          return (
            <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 space-y-1.5 text-[10px]">
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`font-mono-num font-semibold ${
                    relVal >= 25 ? 'text-emerald-400' : relVal <= -25 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  İlişki {relVal > 0 ? `+${relVal}` : relVal}
                  {hasPact ? ' · Seçim Paktı' : ''}
                </span>
                <div className="flex flex-wrap gap-1 justify-end">
                  <button
                    type="button"
                    onClick={() => actChar(targetChar.id, 'gift')}
                    className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 whitespace-nowrap shrink-0"
                  >
                    Hediye
                  </button>
                  <button
                    type="button"
                    onClick={() => actChar(targetChar.id, 'talk')}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0"
                  >
                    Görüş
                  </button>
                  <button
                    type="button"
                    onClick={() => actChar(targetChar.id, 'bond')}
                    className="px-1.5 py-0.5 rounded bg-emerald-900/50 hover:bg-emerald-800 text-emerald-200 whitespace-nowrap shrink-0"
                  >
                    Yakınlaş
                  </button>
                  <button
                    type="button"
                    onClick={() => actChar(targetChar.id, 'secret_meeting')}
                    className="px-1.5 py-0.5 rounded bg-indigo-900/60 hover:bg-indigo-800 text-indigo-200 whitespace-nowrap shrink-0"
                  >
                    Gizli Buluşma
                  </button>
                  <button
                    type="button"
                    onClick={() => actChar(targetChar.id, 'election_pact')}
                    className="px-1.5 py-0.5 rounded bg-sky-900/60 hover:bg-sky-800 text-sky-200 whitespace-nowrap shrink-0"
                  >
                    {hasPact ? 'Pakt Aktif' : 'Seçim Paktı'}
                  </button>
                  <button
                    type="button"
                    onClick={() => actChar(targetChar.id, 'share_secret')}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 whitespace-nowrap shrink-0"
                  >
                    Sır Paylaş
                  </button>
                  {canAffair && (
                    <button
                      type="button"
                      onClick={() => actAffair(targetChar.id)}
                      className="px-1.5 py-0.5 rounded bg-purple-900/70 hover:bg-purple-800 border border-purple-500/40 text-purple-200 whitespace-nowrap shrink-0"
                    >
                      {affairActive ? 'Gizli İlişki +' : 'Gizli İlişki'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        };
        const sortedCountries = Object.values(state.countries)
          .filter((c) => !c.isExileMode && !c.id.startsWith('REB_'))
          .sort((a, b) => {
            if (a.id === playerC.id) return -1;
            if (b.id === playerC.id) return 1;
            const aHasFam = Boolean(
              state.characters[a.leaderId]?.spouseId ||
              state.characters[a.leaderId]?.fatherId ||
              (state.characters[a.leaderId]?.childrenIds?.length || 0) > 0
            );
            const bHasFam = Boolean(
              state.characters[b.leaderId]?.spouseId ||
              state.characters[b.leaderId]?.fatherId ||
              (state.characters[b.leaderId]?.childrenIds?.length || 0) > 0
            );
            if (aHasFam !== bHasFam) return aHasFam ? -1 : 1;
            return a.globalRank - b.globalRank;
          });

        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-4xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <h3 className="font-display text-lg text-amber-400 flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Kişi & Soy Ağacı ({treeC.nameTR})
                </h3>
                <div className="flex items-center gap-2">
                  <select
                    value={treeC.id}
                    onChange={(e) => onChangeFamilyTreeCountry?.(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200 max-w-[230px]"
                  >
                    {sortedCountries.map((c) => {
                      const l = state.characters[c.leaderId];
                      const hasFam = Boolean(l?.spouseId || l?.fatherId || (l?.childrenIds?.length || 0) > 0);
                      return (
                        <option key={c.id} value={c.id}>
                          {c.id === playerC.id ? '★ ' : ''}#{c.globalRank} {c.nameTR} {hasFam ? `(${l?.name})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <button onClick={() => { setFamilyActionNote(null); onCloseFamilyTree(); }} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
                </div>
              </div>

              {familyActionNote && (
                <div
                  className={`p-2.5 rounded border text-xs ${
                    familyActionNote.caught
                      ? 'bg-rose-950/70 border-rose-500/60 text-rose-200'
                      : 'bg-purple-950/60 border-purple-500/50 text-purple-200'
                  }`}
                >
                  {familyActionNote.text}
                </div>
              )}

              <div className="space-y-5">
                {/* Grandparents Generation */}
                {grandparents.length > 0 && (
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-2 text-center">
                      Büyükbabalar & Büyükanneler
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {grandparents.map((gp) => (
                        <div key={gp.char.id} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center gap-2">
                          <PortraitAvatar character={gp.char} size={40} />
                          <div className="min-w-0 text-[11px]">
                            <div className="font-semibold text-slate-200 truncate">{gp.char.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">{gp.label}</div>
                            <div className="text-[10px] text-slate-500 font-mono-num">
                              Yaş {gp.char.age} {gp.char.isAlive ? '' : '· Vefat'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Parents Generation (Father & Mother of Leader) */}
                {(father || mother) && (
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-2 text-center">
                      Anne & Baba
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-4">
                      {father && (
                        <div className="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center gap-2.5 w-60">
                          <PortraitAvatar character={father} size={48} />
                          <div className="min-w-0 text-xs">
                            <div className="font-semibold text-slate-100 truncate">{father.name}</div>
                            <div className="text-[11px] text-slate-400">
                              Baba · Yaş {father.age} {father.isAlive ? '' : '(Vefat)'}
                            </div>
                          </div>
                        </div>
                      )}
                      {mother && (
                        <div className="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center gap-2.5 w-60">
                          <PortraitAvatar character={mother} size={48} />
                          <div className="min-w-0 text-xs">
                            <div className="font-semibold text-slate-100 truncate">{mother.name}</div>
                            <div className="text-[11px] text-slate-400">
                              Anne · Yaş {mother.age} {mother.isAlive ? '' : '(Vefat)'}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Extended Relatives (Amcalar, Halalar, Dayılar, Teyzeler) */}
                {extendedRelatives.length > 0 && (
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-2 text-center">
                      Amcalar, Halalar, Dayılar & Teyzeler ({extendedRelatives.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {extendedRelatives.map((rel) => {
                        const ruledCountry =
                          rel.countryId !== treeC.id ? state.countries[rel.countryId] : null;
                        return (
                          <div key={rel.id} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center gap-2.5">
                            <PortraitAvatar character={rel} size={44} />
                            <div className="min-w-0 text-xs">
                              <div className="font-semibold text-slate-100 truncate">{rel.name}</div>
                              <div className="text-[11px] text-slate-400">
                                {getFamilyRelationLabelTR(rel, leader)} · Yaş {rel.age} {rel.isAlive ? '' : '· Vefat'}
                              </div>
                              {ruledCountry && (
                                <div className="text-[10px] text-indigo-300 font-medium truncate">
                                  {ruledCountry.nameTR} Lideri
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Current Leader & Spouse Generation */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-amber-400 mb-2 text-center">
                    Devlet Lideri & Eşi
                  </div>
                    <div className="flex flex-wrap items-center justify-center gap-6">
                    {leader && (
                      <div className="p-3 rounded bg-slate-950 border border-amber-500/60 flex items-center gap-3 w-80">
                        <PortraitAvatar character={leader} size={60} />
                        <div className="text-xs min-w-0 flex-1">
                          <div className="font-semibold text-amber-300 truncate">{leader.name}</div>
                          <div className="text-slate-400">Lider · Yaş {leader.age}</div>
                          <div className="text-[11px] text-slate-500 font-mono-num">
                            Yön:{leader.stats.management} Ask:{leader.stats.military} Fin:{leader.stats.finance}
                          </div>
                          {renderPersonControls(leader)}
                        </div>
                      </div>
                    )}
                    {spouse ? (
                      <div className="p-3 rounded bg-slate-950 border border-slate-700 flex items-center gap-3 w-80">
                        <PortraitAvatar character={spouse} size={60} />
                        <div className="text-xs min-w-0 flex-1">
                          <div className="font-semibold text-slate-100 truncate">{spouse.name}</div>
                          <div className="text-slate-400">Eş · Yaş {spouse.age} {spouse.isAlive ? '' : '(Vefat)'}</div>
                          {renderPersonControls(spouse)}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded bg-slate-950/60 border border-slate-800/80 text-xs text-slate-500 w-72 text-center">
                        Kayıtlı Eş Bulunmuyor
                      </div>
                    )}
                  </div>
                </div>

                {/* Children Row */}
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 mb-2 text-center">
                    Çocuklar & Varisler ({children.length})
                  </div>
                  {children.length === 0 ? (
                    <div className="text-center text-xs text-slate-500 py-3 rounded bg-slate-950/50 border border-slate-800/70">
                      Kayıtlı çocuk veya varis bulunmuyor.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {children.map((ch) => (
                        <div key={ch.id} className={`p-3 rounded bg-slate-950 border ${ch.isSecret ? 'border-purple-500/50' : 'border-slate-800'} flex items-center gap-3`}>
                          <PortraitAvatar character={ch} size={56} />
                          <div className="flex-1 min-w-0 text-xs space-y-1">
                            <div className="flex justify-between gap-2">
                              <span className="font-semibold text-slate-100 truncate">
                                {ch.name} {ch.role === 'heir' ? '★ Varis' : ''}
                              </span>
                              <span className="text-slate-400 font-mono-num shrink-0">
                                Yaş {ch.age}{ch.isIllegitimate ? ' · Gayriresmi' : ''}
                              </span>
                            </div>
                            {isOwnTree && ch.isSecret && (
                              <div className="flex items-center justify-between text-[11px] text-purple-300">
                                <span>
                                  {ch.isIllegitimate ? 'Gayriresmi Gizli Çocuk' : 'Gizli Çocuk'} (Gizlilik %{ch.secrecy})
                                </span>
                                <button
                                  onClick={() => {
                                    const next = structuredClone(state);
                                    legitimizeSecretChild(next, playerC.id, ch.id);
                                    onUpdateState(next);
                                  }}
                                  className="px-2 py-0.5 rounded bg-purple-600 text-white whitespace-nowrap shrink-0"
                                >
                                  Resmen Tanı
                                </button>
                              </div>
                            )}
                            {isOwnTree && ch.age < 18 && (
                              <select
                                value={ch.education || 'economics'}
                                onChange={(e) => {
                                  const next = structuredClone(state);
                                  setChildEducation(next, ch.id, e.target.value as 'military' | 'economics' | 'religious' | 'spoiled');
                                  onUpdateState(next);
                                }}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px]"
                              >
                                <option value="military">Askeri Akademi Eğitimi</option>
                                <option value="economics">Ekonomi & Yönetim Eğitimi</option>
                                <option value="religious">Din & Diplomasi Eğitimi</option>
                                <option value="spoiled">Şımarık Saray Yaşamı</option>
                              </select>
                            )}
                            {renderPersonControls(ch)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 9. Reign Chronicle & History Replay Modal */}
      {showChronicle && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-lg text-amber-400 flex items-center gap-2">
                <ScrollText className="w-5 h-5" />
                Hükümdarlık Kronikleri & Tarih Defteri
              </h3>
              <button onClick={onCloseChronicle} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {state.historyLog.map((snap, i) => (
                <div key={i} className="p-3 rounded bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-200">{snap.dateStr}</div>
                    {snap.eventTitle && <div className="text-amber-400">{snap.eventTitle}</div>}
                  </div>
                  <div className="text-right font-mono-num text-slate-300">
                    <div>{snap.provinceCount} İl · Refah %{snap.stability}</div>
                    <div className="text-slate-400">Bütçe: {snap.treasury.toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 10. ? Guide & Glossary Modal */}
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-lg text-amber-400 flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                Oyun Kılavuzu, Kısayollar & Ekonomi Sözlüğü
              </h3>
              <button onClick={onCloseGuide} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['Space', 'Oyunu Duraklat / Başlat'],
                ['1 / 2 / 3', 'Hız 1x (10sn) / 2x (5sn) / 3x (1sn)'],
                ['Home / K', 'Kamerayı Başkente Odakla'],
                ['M', 'Harita Görünümünü Değiştir'],
                ['Q / E / H / D / R / S', 'Ordu / Ekonomi / Siyaset / Diplomasi / Bilim / İnşaat'],
                ['Shift + Sürükle', 'Toplu Birlik Seçimi · Sağ Tık: Yürüyüş Emri'],
              ].map(([k, d]) => (
                <div key={k} className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between gap-2">
                  <span className="font-mono-num text-amber-400 font-semibold">{k}</span>
                  <span className="text-slate-300 text-right">{d}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">Terimler Sözlüğü</div>
              {(GLOSSARY_ITEMS[lang] || GLOSSARY_ITEMS.tr).map((item) => (
                <div key={item.term} className="p-3 rounded bg-slate-950 border border-slate-800 text-xs">
                  <div className="font-semibold text-slate-100">{item.term}</div>
                  <div className="text-slate-400 mt-0.5">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 11. Periodic 6-Month & Random Policy Decision Modal */}
      {state.pendingModals.policyDecision && playerC && (() => {
        const pd = state.pendingModals.policyDecision;
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-amber-500/60 rounded-lg max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                    {pd.kind === 'pension'
                      ? '6 Aylık Emekli Maaşı Kararı'
                      : pd.kind === 'wages'
                      ? '6 Aylık İşçi & Memur Zam Dönemi'
                      : 'Gündem & Siyasi Karar'}
                  </div>
                  <h3 className="font-display text-lg text-slate-100 mt-0.5">{pd.title}</h3>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{pd.body}</p>

              <div className="space-y-2">
                {pd.options.map((opt) => {
                  const mSub = opt.monthlySubsidyDelta || 0;
                  const tDelta = opt.treasuryDelta || 0;
                  const costLabel =
                    mSub > 0
                      ? `-${formatCurrencyAmount(mSub, playerC, { lang })}/${lang === 'en' ? 'mo' : 'ay'}`
                      : tDelta < 0
                      ? `-${formatCurrencyAmount(Math.abs(tDelta), playerC, { lang })}`
                      : tDelta > 0
                      ? `+${formatCurrencyAmount(tDelta, playerC, { lang })}`
                      : lang === 'en'
                      ? 'No Budget Cost'
                      : 'Ek Bütçe Yükü Yok';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        const next = structuredClone(state);
                        resolvePolicyDecision(next, playerC.id, opt.id);
                        onUpdateState(next);
                      }}
                      className="w-full p-3 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 hover:border-amber-500/50 text-left space-y-1 transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-amber-300">{opt.label}</span>
                        <span className="text-[10px] font-mono-num text-slate-400 whitespace-nowrap shrink-0">
                          {costLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      <Wave2Modals
        state={state}
        lang={lang}
        onUpdateState={onUpdateState}
        showCurrencyTable={showCurrencyTable}
        onCloseCurrencyTable={onCloseCurrencyTable}
        showPortraitGallery={showPortraitGallery}
        onClosePortraitGallery={onClosePortraitGallery}
        showMissingTranslations={showMissingTranslations}
        onCloseMissingTranslations={onCloseMissingTranslations}
        showDecisionHistory={showDecisionHistory}
        onCloseDecisionHistory={onCloseDecisionHistory}
      />
    </>
  );
};
