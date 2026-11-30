import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Shield, Flame, Coins, Radio, Handshake, Swords, AlertTriangle } from 'lucide-react';
import { GameState } from '../types/game';
import { PortraitAvatar } from './PortraitAvatar';
import { gameAudio } from '../visuals/audio';

interface Props {
  state: GameState;
  onComplete: (
    outcome: 'crushed' | 'compromise' | 'overthrown',
    finalBalance: number,
    usedFactionId?: string
  ) => void;
}

const TOTAL_ROUNDS = 4;

const OPPOSITION_COUNTER_MOVES = [
  { label: 'Kışla Bildirisi Okundu', baseSwing: 12 },
  { label: 'Başkent Meydanlarında Grev Çağrısı', baseSwing: 10 },
  { label: 'Gizli Ses Kayıtları Sızdırıldı', baseSwing: 11 },
  { label: 'Muhalif Medya Ortak Yayına Geçti', baseSwing: 9 },
  { label: 'Kritik Bakanlıklarda İtaatsizlik Başladı', baseSwing: 13 },
];

export const CoupMiniGameModal: React.FC<Props> = ({ state, onComplete }) => {
  const coup = state.pendingModals.coupMiniGame;
  const playerC = state.countries[state.playerCountryId];

  const loyalFactions = useMemo(() => {
    if (!playerC || !coup) return [];
    const byId = coup.loyalFactionIds
      .map((id) => playerC.factions.find((f) => f.id === id && !f.isPurged))
      .filter((f): f is NonNullable<typeof f> => Boolean(f));
    if (byId.length > 0) return byId;
    return playerC.factions.filter((f) => !f.isPurged && !f.isTurncoat);
  }, [playerC, coup]);

  const [selectedFactionId, setSelectedFactionId] = useState<string>(
    () => loyalFactions[0]?.id || ''
  );
  const [round, setRound] = useState(1);
  const [balance, setBalance] = useState<number>(() => coup?.initialBalance ?? 48);
  const [isWaitingOpponent, setIsWaitingOpponent] = useState(false);
  const [finished, setFinished] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!coup || !playerC) return null;

  const activeFac =
    loyalFactions.find((f) => f.id === selectedFactionId) || loyalFactions[0] || null;
  const activeFacLeaderChar =
    (activeFac?.leaderCharId && state.characters[activeFac.leaderCharId]) ||
    state.characters[playerC.leaderId];
  const playerLeader = state.characters[playerC.leaderId];

  const oppositionDummyChar = {
    id: 'OPP_COUP_LEADER',
    name: coup.oppositionLeaderName,
    age: 49,
    isAlive: true,
    role: 'rebel' as const,
    countryId: playerC.id,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    traits: [],
    stats: { management: 26, admin: 26, military: 28, finance: 24, diplomacy: 28, intrigue: 32 },
    ambition: 85,
    opinionOfLeader: 10,
    memories: {},
    dna: coup.oppositionLeaderDna,
  };

  const outcome: 'crushed' | 'compromise' | 'overthrown' =
    balance >= 60 ? 'crushed' : balance >= 35 ? 'compromise' : 'overthrown';

  const statusTag =
    balance >= 60
      ? 'İktidar Üstün (Darbe Bastırılır)'
      : balance >= 35
      ? 'Kıyasıya Mücadele (Uzlaşı Bölgesi)'
      : 'Kritik Tehlike (Rejim Düşebilir)';

  const handlePlayerMove = (
    tactic: 'sect_mobilize' | 'secret_ops' | 'state_broadcast' | 'backchannel_deal'
  ) => {
    if (isWaitingOpponent || finished) return;
    gameAudio.click();

    const facPower = activeFac ? activeFac.power : 25;
    const facLoyalty = activeFac ? activeFac.loyalty : 55;
    const mediaBonus = Math.round((playerC.mediaControl || 30) * 0.08);
    const hasSecretVault = playerC.economy.secretTreasury >= 2500;
    const instabFactor = (coup.instabilityScore - 40) * 0.08;

    let gain = 10;
    let moveDesc = '';
    let opponentDampener = 0;

    if (tactic === 'sect_mobilize') {
      gain = Math.round(9 + facPower * 0.14 + Math.max(0, facLoyalty - 40) * 0.12);
      moveDesc = `${activeFac?.leaderName || playerLeader?.name || 'Sadık Kadrolar'} (${activeFac?.name || 'Devlet Ağı'}) sokağı ve kurumları mobilize etti (+%${gain}).`;
    } else if (tactic === 'secret_ops') {
      gain = hasSecretVault ? 17 : 11;
      moveDesc = hasSecretVault
        ? `Gizli kasa kaynaklarıyla cunta subayları saf değiştirdi (+%${gain}).`
        : `Karşı istihbarat operasyonuyla darbe ağı çözüldü (+%${gain}).`;
    } else if (tactic === 'state_broadcast') {
      gain = Math.round(10 + mediaBonus + (playerLeader?.stats.management || 25) * 0.12);
      moveDesc = `Devlet kanalları ve ordu komuta kademesinden halka sesleniş yapıldı (+%${gain}).`;
    } else {
      gain = 9;
      opponentDampener = 5;
      moveDesc = `Meclis kulislerinde taviz pazarlığıyla muhalefetin hızı kesildi (+%${gain}).`;
    }

    const afterPlayer = Math.max(5, Math.min(95, balance + gain));
    setBalance(afterPlayer);
    setLog((prev) => [moveDesc, ...prev].slice(0, 5));

    if (afterPlayer >= 92) {
      setFinished(true);
      gameAudio.peace();
      return;
    }

    setIsWaitingOpponent(true);
    const curRound = round;

    timerRef.current = window.setTimeout(() => {
      const oppMove =
        OPPOSITION_COUNTER_MOVES[
          Math.floor(Math.random() * OPPOSITION_COUNTER_MOVES.length)
        ];
      const swing = Math.max(
        4,
        Math.round(
          oppMove.baseSwing +
            instabFactor -
            opponentDampener +
            (Math.random() * 4 - 2)
        )
      );
      const nextBal = Math.max(5, Math.min(95, afterPlayer - swing));
      setBalance(nextBal);
      setLog((prev) =>
        [`${coup.oppositionLeaderName}: ${oppMove.label} (-%${swing}).`, ...prev].slice(0, 5)
      );
      setIsWaitingOpponent(false);

      if (curRound >= TOTAL_ROUNDS || nextBal <= 8) {
        setFinished(true);
        if (nextBal >= 35) gameAudio.peace();
        else gameAudio.warHorn();
      } else {
        setRound((r) => r + 1);
      }
    }, 520);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-slate-950 border border-rose-500/60 rounded-lg max-w-2xl w-full p-5 space-y-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2 text-rose-400 font-display text-base font-bold">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{coup.title}</span>
            </div>
            <p className="text-xs text-slate-300 mt-1">{coup.reason}</p>
          </div>
          <div className="text-right font-mono-num text-[11px] text-slate-400 shrink-0">
            <div>
              {finished ? 'Sonuçlandı' : `Tur ${round} / ${TOTAL_ROUNDS}`}
            </div>
            <div className="text-rose-300">
              İstikrarsızlık %{coup.instabilityScore}
            </div>
          </div>
        </div>

        {/* Duelists & Organization Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-center bg-slate-900/90 border border-slate-800 rounded-md p-3">
          {/* Player Loyalists Side */}
          <div className="sm:col-span-5 flex items-center gap-3">
            <PortraitAvatar character={activeFacLeaderChar} size={62} />
            <div className="min-w-0 flex-1 text-xs space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                İktidar & Örgüt Cephesi
              </div>
              <div className="font-semibold text-slate-100 truncate">
                {activeFac?.leaderName || playerLeader?.name || 'Devlet Lideri'}
              </div>
              {loyalFactions.length > 0 ? (
                <select
                  value={activeFac?.id || ''}
                  disabled={isWaitingOpponent || finished}
                  onChange={(e) => setSelectedFactionId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
                >
                  {loyalFactions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {f.leaderName || 'Kadrolar'} (Güç %{Math.round(f.power)})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="text-[11px] text-slate-400">
                  Devlet Güvenlik Kadroları
                </div>
              )}
            </div>
          </div>

          <div className="sm:col-span-1 flex items-center justify-center text-amber-400 font-mono-num text-xs font-bold">
            <Swords className="w-5 h-5" />
          </div>

          {/* Opposition Leader Side */}
          <div className="sm:col-span-5 flex items-center gap-3 sm:flex-row-reverse sm:text-right">
            <PortraitAvatar character={oppositionDummyChar} size={62} />
            <div className="min-w-0 flex-1 text-xs space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-rose-400 font-semibold">
                Darbeci Muhalefet
              </div>
              <div className="font-semibold text-slate-100 truncate">
                {coup.oppositionLeaderName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {coup.oppositionPartyName}
              </div>
            </div>
          </div>
        </div>

        {/* Balance of Power Tug-of-War Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              Güç Dengesi: <span className="font-mono-num text-amber-300">%{Math.round(balance)}</span>
            </span>
            <span
              className={`text-[11px] font-semibold ${
                balance >= 60
                  ? 'text-emerald-400'
                  : balance >= 35
                  ? 'text-amber-300'
                  : 'text-rose-400'
              }`}
            >
              {statusTag}
            </span>
          </div>

          <div className="relative h-5 rounded bg-rose-950/90 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 to-amber-500 transition-all duration-300"
              style={{ width: `${Math.max(4, Math.min(96, balance))}%` }}
            />
            {/* Threshold markers at 35% and 60% */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/60"
              style={{ left: '35%' }}
              title="35% Rejim Sınırı"
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/80"
              style={{ left: '60%' }}
              title="60% Zafer Sınırı"
            />
          </div>

          <div className="flex justify-between text-[10px] font-mono-num text-slate-400">
            <span>0% Muhalefet Zaferi</span>
            <span>35% Uzlaşı</span>
            <span>60% Darbe Bastırılır</span>
            <span>100%</span>
          </div>
        </div>

        {/* Tactical Action Cards or Final Result */}
        {!finished ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              disabled={isWaitingOpponent}
              onClick={() => handlePlayerMove('sect_mobilize')}
              className="p-3 rounded bg-slate-900 hover:bg-slate-800 border border-emerald-600/40 text-left space-y-1 disabled:opacity-50"
            >
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>Örgüt / Tarikat Seferberliği</span>
              </div>
              <div className="text-[11px] text-slate-400">
                {activeFac
                  ? `${activeFac.name} kadrolarıyla stratejik noktaları tut (+${Math.round(9 + activeFac.power * 0.14)}%+)`
                  : 'Sadık sivil ağları harekete geçir (+%12+)'}
              </div>
            </button>

            <button
              type="button"
              disabled={isWaitingOpponent}
              onClick={() => handlePlayerMove('secret_ops')}
              className="p-3 rounded bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-left space-y-1 disabled:opacity-50"
            >
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span>Gizli Kasa & Karşı İstihbarat</span>
              </div>
              <div className="text-[11px] text-slate-400">
                {playerC.economy.secretTreasury >= 2500
                  ? 'Cuntacı subaylara örtülü ödeme yap (+%17)'
                  : 'İstihbarat baskısıyla darbeci ağı böl (+%11)'}
              </div>
            </button>

            <button
              type="button"
              disabled={isWaitingOpponent}
              onClick={() => handlePlayerMove('state_broadcast')}
              className="p-3 rounded bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-left space-y-1 disabled:opacity-50"
            >
              <div className="font-semibold text-sky-300 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 shrink-0" />
                <span>Devlet Medyası & Komuta Seslenişi</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Meşruiyet çağrısı yap ve garnizonları dengele (+%10–18)
              </div>
            </button>

            <button
              type="button"
              disabled={isWaitingOpponent}
              onClick={() => handlePlayerMove('backchannel_deal')}
              className="p-3 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-left space-y-1 disabled:opacity-50"
            >
              <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Handshake className="w-3.5 h-3.5 shrink-0" />
                <span>Kulis Pazarlığı & Tansiyon Düşür</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Düşük kazanım ama karşı tarafın hamle gücünü zayıflatır
              </div>
            </button>
          </div>
        ) : (
          <div
            className={`p-3.5 rounded border space-y-2 ${
              outcome === 'crushed'
                ? 'bg-emerald-950/60 border-emerald-500/60'
                : outcome === 'compromise'
                ? 'bg-amber-950/60 border-amber-500/60'
                : 'bg-rose-950/70 border-rose-500/70'
            }`}
          >
            <div className="font-display font-bold text-sm text-slate-100 flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-400" />
              {outcome === 'crushed'
                ? 'DARBE GİRİŞİMİ BASTIRILDI!'
                : outcome === 'compromise'
                ? 'MECLİS UZLAŞISI SAĞLANDI'
                : 'DARBE BAŞARILI OLDU — İKTİDAR KAYBEDİLDİ!'}
            </div>
            <p className="text-xs text-slate-300">
              {outcome === 'crushed'
                ? `${activeFac?.leaderName || 'Sadık örgütler'} sokak ve kışla hakimiyetini korudu. İstikrar +12, Meşruiyet +10 artar.`
                : outcome === 'compromise'
                ? `${coup.oppositionLeaderName} ile ateşkes sağlandı; sokak tansiyonu düşer ancak erken seçim öne çekilir.`
                : `${coup.oppositionPartyName} yönetimi ele geçirdi! Muhalefet moduna geçerek karşı darbe veya iç savaş hazırlayabilirsiniz.`}
            </p>
            <button
              type="button"
              onClick={() => onComplete(outcome, balance, activeFac?.id)}
              className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0"
            >
              Sonucu Uygula & Oyuna Dön
            </button>
          </div>
        )}

        {/* Turn Log */}
        {log.length > 0 && (
          <div className="p-2.5 rounded bg-slate-900/70 border border-slate-800 space-y-1 max-h-28 overflow-y-auto">
            {log.map((entry, idx) => (
              <div
                key={idx}
                className={`text-[11px] ${idx === 0 ? 'text-slate-100 font-medium' : 'text-slate-400'}`}
              >
                {entry}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
