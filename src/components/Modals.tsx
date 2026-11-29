import React, { useEffect, useState } from 'react';
import { X, ShieldAlert, Crown, BookOpen, ScrollText, Users, Dices } from 'lucide-react';
import { GameState, GovernmentType, Language, PeaceOfferTerms, War, WarJustificationId } from '../types/game';
import { PortraitAvatar } from './PortraitAvatar';
import { GOVERNMENTS, RELIGIONS } from '../data/factionsAndLore';
import { generateRandomPartyName } from '../data/politicalParties';
import { GLOSSARY_ITEMS } from '../i18n/translations';
import { setChildEducation } from '../engine/dynasty';
import { legitimizeSecretChild } from '../engine/intrigue';
import { PeaceNegotiationModal, WarDeclarationModal, WarScreenModal } from './WarAndPeaceModals';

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
    config: { name: string; partyName: string; leaderName: string; government: GovernmentType; religionId: string; color: string }
  ) => void;
  onResolveOccupation: (policy: 'reconcile' | 'assimilate' | 'martial' | 'vassal') => void;
  onResolveExile: (hostId: string) => void;
  onRespondUltimatum: (ultId: string, resp: 'accept' | 'reject' | 'guarantor', guarantorId?: string) => void;
  activePeaceWar: War | null;
  onClosePeace: () => void;
  showFamilyTree: boolean;
  onCloseFamilyTree: () => void;
  showChronicle: boolean;
  onCloseChronicle: () => void;
  showGuide: boolean;
  onCloseGuide: () => void;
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
  onClosePeace,
  showFamilyTree,
  onCloseFamilyTree,
  showChronicle,
  onCloseChronicle,
  showGuide,
  onCloseGuide,
}) => {
  const playerC = state.countries[state.playerCountryId];
  const incomingUlt = state.ultimatums.find((u) => u.toCountryId === state.playerCountryId);
  const victoryWar = state.pendingModals.peaceVictory
    ? state.wars[state.pendingModals.peaceVictory.warId] || null
    : null;
  const resolvedPeaceWar = activePeaceWar || victoryWar;

  // Foreign Coup Regime Builder state
  const [coupMode, setCoupMode] = useState<'transform' | 'split'>('transform');
  const [pupName, setPupName] = useState('Yeni Halk Cumhuriyeti');
  const [pupParty, setPupParty] = useState(() => generateRandomPartyName({ kind: 'coup' }));
  const [pupLeader, setPupLeader] = useState('General Demir');
  const [pupGov, setPupGov] = useState<GovernmentType>('one_party');
  const [pupRel, setPupRel] = useState('islam');
  const [pupColor, setPupColor] = useState('#14b8a6');

  const foreignCoupTargetId = state.pendingModals.foreignCoupSuccess?.targetCountryId;
  useEffect(() => {
    if (foreignCoupTargetId) {
      setPupParty(generateRandomPartyName({ kind: coupMode === 'split' ? 'split' : 'coup', government: pupGov }));
    }
  }, [foreignCoupTargetId]);

  // Regency state
  const [praetorian, setPraetorian] = useState(true);
  const [guarantorPick, setGuarantorPick] = useState('USA');

  return (
    <>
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
              <input value={pupLeader} onChange={(e) => setPupLeader(e.target.value)} placeholder="Kukla Lider Adı" className="bg-slate-950 border border-slate-700 rounded px-2.5 py-2" />
              <input type="color" value={pupColor} onChange={(e) => setPupColor(e.target.value)} className="w-full h-9 bg-slate-950 border border-slate-700 rounded p-1" />
              <select value={pupGov} onChange={(e) => setPupGov(e.target.value as GovernmentType)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-2">
                {GOVERNMENTS.map((g) => <option key={g.id} value={g.id}>{g.nameTR}</option>)}
              </select>
              <select value={pupRel} onChange={(e) => setPupRel(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-2">
                {RELIGIONS.map((r) => <option key={r.id} value={r.id}>{r.nameTR}</option>)}
              </select>
            </div>
            <button
              onClick={() =>
                onResolveForeignCoup(coupMode, {
                  name: pupName,
                  partyName: pupParty,
                  leaderName: pupLeader,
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
              <button onClick={() => onResolveOccupation('vassal')} className="p-3 text-left rounded bg-slate-950 hover:bg-slate-800 border border-slate-800">
                <div className="font-semibold text-indigo-400">4. Bağımlı Kukla / Vasal Devlet Kur</div>
                <div className="text-slate-400">Toprakları sadık bir vasal devlete devreder.</div>
              </button>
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
                <strong>Ekonomi Başveziri Naip:</strong> Dengeli hazine ve yüksek sadakat.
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
            <h3 className="font-display text-lg text-rose-400">Başkent Düştü — Sürgün Hükümeti Kur!</h3>
            <p className="text-xs text-slate-300">Savaşı kaybettiniz! Mücadeleye devam etmek için sığınacağınız dost ülkeyi seçin:</p>
            <div className="space-y-2">
              {state.pendingModals.exileChoice.hostOptions.map((hId) => (
                <button
                  key={hId}
                  onClick={() => onResolveExile(hId)}
                  className="w-full p-3 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs flex justify-between"
                >
                  <span>{state.countries[hId]?.nameTR}</span>
                  <span className="text-amber-400">Sürgün Başkenti Yap</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 8. Visual Family Tree Modal */}
      {showFamilyTree && playerC && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-lg max-w-4xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-lg text-amber-400 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Hanedan & Soy Ağacı ({playerC.nameTR})
              </h3>
              <button onClick={onCloseFamilyTree} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            {(() => {
              const leader = state.characters[playerC.leaderId];
              const spouse = leader?.spouseId ? state.characters[leader.spouseId] : null;
              const children = (leader?.childrenIds || []).map((id) => state.characters[id]).filter(Boolean);
              return (
                <div className="space-y-6">
                  {/* Parents Row */}
                  <div className="flex items-center justify-center gap-6">
                    {leader && (
                      <div className="p-3 rounded bg-slate-950 border border-amber-500/60 flex items-center gap-3 w-64">
                        <PortraitAvatar character={leader} size={60} />
                        <div className="text-xs">
                          <div className="font-semibold text-amber-300">{leader.name}</div>
                          <div className="text-slate-400">Lider · Yaş {leader.age}</div>
                          <div className="text-[11px] text-slate-500 font-mono-num">
                            Yön:{leader.stats.management} Ask:{leader.stats.military} Fin:{leader.stats.finance}
                          </div>
                        </div>
                      </div>
                    )}
                    {spouse && (
                      <div className="p-3 rounded bg-slate-950 border border-slate-700 flex items-center gap-3 w-64">
                        <PortraitAvatar character={spouse} size={60} />
                        <div className="text-xs">
                          <div className="font-semibold text-slate-100">{spouse.name}</div>
                          <div className="text-slate-400">Eş · Yaş {spouse.age} {spouse.isAlive ? '' : '(Vefat)'}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Children Row */}
                  <div>
                    <div className="text-xs uppercase tracking-wider text-slate-400 mb-2 text-center">
                      Çocuklar & Varisler ({children.length})
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {children.map((ch) => (
                        <div key={ch.id} className={`p-3 rounded bg-slate-950 border ${ch.isSecret ? 'border-purple-500/50' : 'border-slate-800'} flex items-center gap-3`}>
                          <PortraitAvatar character={ch} size={56} />
                          <div className="flex-1 text-xs space-y-1">
                            <div className="flex justify-between">
                              <span className="font-semibold text-slate-100">
                                {ch.name} {ch.role === 'heir' ? '★ Varis' : ''}
                              </span>
                              <span className="text-slate-400 font-mono-num">Yaş {ch.age}</span>
                            </div>
                            {ch.isSecret && (
                              <div className="flex items-center justify-between text-[11px] text-purple-300">
                                <span>Gizli Çocuk (Gizlilik %{ch.secrecy})</span>
                                <button
                                  onClick={() => {
                                    const next = structuredClone(state);
                                    legitimizeSecretChild(next, playerC.id, ch.id);
                                    onUpdateState(next);
                                  }}
                                  className="px-2 py-0.5 rounded bg-purple-600 text-white"
                                >
                                  Resmen Tanı
                                </button>
                              </div>
                            )}
                            {ch.age < 18 && (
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
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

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
                    <div className="text-slate-400">Hazine: {snap.treasury.toLocaleString()}</div>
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
              {GLOSSARY_ITEMS[lang].map((item) => (
                <div key={item.term} className="p-3 rounded bg-slate-950 border border-slate-800 text-xs">
                  <div className="font-semibold text-slate-100">{item.term}</div>
                  <div className="text-slate-400 mt-0.5">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
