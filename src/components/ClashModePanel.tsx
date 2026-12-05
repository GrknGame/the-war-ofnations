import React from 'react';
import {
  Anchor,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FastForward,
  Flag,
  Pause,
  Plane,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import { ActiveBattle, ArmyUnit, BattleOutcome, GameSpeed, GameState, UnitType } from '../types/game';
import { UNIT_COSTS, getProvinceWeather, isAirUnit, isNavalUnit, retreatFromBattle } from '../engine/military';

interface Props {
  state: GameState;
  battleId: string;
  onSelectBattle: (battleId: string) => void;
  onClose: () => void;
  onSetSpeed: (s: GameSpeed) => void;
  onFocusProvince: (provinceId: number) => void;
  onOpenWarScreen?: (warId: string) => void;
  onUpdateState: (next: GameState) => void;
  onNotify: (msg: string) => void;
}

const TERRAIN_TR: Record<string, string> = {
  plains: 'Düzlük',
  coastal: 'Kıyı',
  mountain: 'Dağlık (+%35 Sav.)',
  urban: 'Şehir (+%25 Sav.)',
  forest: 'Orman (+%20 Sav.)',
  desert: 'Çöl (+%5 Sav.)',
};

const PHASE_TR: Record<ActiveBattle['phase'], string> = {
  skirmish: 'İlk Çatışma',
  assault: 'Ana Taarruz',
  breakthrough: 'Yarma Harekâtı',
};

function renderUnitGlyph(unitType: UnitType, className: string) {
  if (isNavalUnit(unitType)) return <Anchor className={className} />;
  if (isAirUnit(unitType) || unitType === 'paratrooper') return <Plane className={className} />;
  if (unitType === 'armor' || unitType === 'mechanized' || unitType === 'artillery') return <Swords className={className} />;
  return <Shield className={className} />;
}

export const ClashModePanel: React.FC<Props> = ({
  state,
  battleId,
  onSelectBattle,
  onClose,
  onSetSpeed,
  onFocusProvince,
  onOpenWarScreen,
  onUpdateState,
  onNotify,
}) => {
  const allBattles = Object.values(state.battles || {});
  const battle: ActiveBattle | null = state.battles?.[battleId] || null;
  const recentOutcome: BattleOutcome | null = !battle
    ? (state.recentBattleOutcomes || []).find((o) => o.battleId === battleId) || null
    : null;

  // Fallback to first active battle if neither active nor recent outcome matches
  const activeBat = battle || (!recentOutcome && allBattles.length > 0 ? allBattles[0] : null);

  if (!activeBat && recentOutcome) {
    const winnerC = state.countries[recentOutcome.winnerCountryId];
    const atkC = state.countries[recentOutcome.attackerCountryId];
    const defC = state.countries[recentOutcome.defenderCountryId];
    return (
      <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[640px] max-w-[95vw] bg-slate-950/96 border border-amber-500/70 rounded-lg shadow-2xl text-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-amber-400" />
            <span className="font-display font-bold text-sm text-amber-300">
              Çatışma Modu · {recentOutcome.provinceName}
            </span>
          </div>
          <button onClick={onClose} aria-label="Kapat" className="text-slate-400 hover:text-white p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center space-y-1">
            <div className="text-xs text-slate-400">Muharebe Sonuçlandı · {recentOutcome.durationDays} Gün Sürdü</div>
            <div className="font-display text-lg font-bold text-emerald-400">
              {winnerC?.nameTR || recentOutcome.winnerCountryId} Zafer Kazandı
            </div>
          </div>

          <div className="h-2 rounded bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500 w-full" />
          </div>

          <div className="grid grid-cols-2 gap-4 font-mono-num">
            <div className="p-3 bg-slate-900/70 border border-slate-800 rounded space-y-1">
              <div className="font-semibold text-amber-300">{atkC?.nameTR || recentOutcome.attackerCountryId} (Taarruz)</div>
              <div className="text-slate-200">Kalan: {recentOutcome.attackerRemaining.toLocaleString('tr-TR')}</div>
              <div className="text-rose-400">Toplam Kayıp: -{recentOutcome.attackerCasualties.toLocaleString('tr-TR')}</div>
            </div>
            <div className="p-3 bg-slate-900/70 border border-slate-800 rounded space-y-1 text-right">
              <div className="font-semibold text-sky-300">{defC?.nameTR || recentOutcome.defenderCountryId} (Savunma)</div>
              <div className="text-slate-200">Kalan: {recentOutcome.defenderRemaining.toLocaleString('tr-TR')}</div>
              <div className="text-rose-400">Toplam Kayıp: -{recentOutcome.defenderCasualties.toLocaleString('tr-TR')}</div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {allBattles.length > 0 && (
              <button
                onClick={() => {
                  onSelectBattle(allBattles[0].id);
                  onFocusProvince(allBattles[0].provinceId);
                }}
                className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
              >
                Diğer Çatışmaya Geç ({allBattles.length})
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
            >
              Kapat
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeBat) {
    return null;
  }

  const prov = state.provinces[activeBat.provinceId];
  const atkC = state.countries[activeBat.attackerCountryId];
  const defC = state.countries[activeBat.defenderCountryId];
  const weather = prov ? getProvinceWeather(state, prov) : null;

  const attackers = Object.values(state.armies).filter(
    (a): a is ArmyUnit =>
      a.provinceId === activeBat.provinceId &&
      (a.ownerId === activeBat.attackerCountryId || activeBat.attackerArmyIds.includes(a.id))
  );
  const defenders = Object.values(state.armies).filter(
    (a): a is ArmyUnit =>
      a.provinceId === activeBat.provinceId &&
      (a.ownerId === activeBat.defenderCountryId || activeBat.defenderArmyIds.includes(a.id))
  );

  const atkIncoming = Object.values(state.armies).filter(
    (a): a is ArmyUnit =>
      a.provinceId !== activeBat.provinceId &&
      (a.targetProvinceId === activeBat.provinceId || a.destinationProvinceId === activeBat.provinceId) &&
      a.ownerId === activeBat.attackerCountryId
  );
  const defIncoming = Object.values(state.armies).filter(
    (a): a is ArmyUnit =>
      a.provinceId !== activeBat.provinceId &&
      (a.targetProvinceId === activeBat.provinceId || a.destinationProvinceId === activeBat.provinceId) &&
      a.ownerId === activeBat.defenderCountryId
  );
  const atkIncomingManpower = atkIncoming.reduce((s, a) => s + a.manpower, 0);
  const defIncomingManpower = defIncoming.reduce((s, a) => s + a.manpower, 0);

  const atkRemaining = attackers.reduce((s, a) => s + a.manpower, 0);
  const defRemaining = defenders.reduce((s, d) => s + d.manpower, 0);
  const atkInit = Math.max(atkRemaining + activeBat.attackerCasualties, activeBat.initialAttackerManpower || 1);
  const defInit = Math.max(defRemaining + activeBat.defenderCasualties, activeBat.initialDefenderManpower || 1);

  const atkAvgMorale =
    attackers.length > 0 ? Math.round(attackers.reduce((s, a) => s + a.morale, 0) / attackers.length) : 0;
  const defAvgMorale =
    defenders.length > 0 ? Math.round(defenders.reduce((s, d) => s + d.morale, 0) / defenders.length) : 0;
  const atkAvgEquip =
    attackers.length > 0 ? Math.round(attackers.reduce((s, a) => s + (a.equipment ?? 100), 0) / attackers.length) : 0;
  const defAvgEquip =
    defenders.length > 0 ? Math.round(defenders.reduce((s, d) => s + (d.equipment ?? 100), 0) / defenders.length) : 0;

  const atkGen = attackers.find((a) => a.generalId)?.generalId
    ? state.characters[attackers.find((a) => a.generalId)!.generalId!]
    : null;
  const defGen = defenders.find((d) => d.generalId)?.generalId
    ? state.characters[defenders.find((d) => d.generalId)!.generalId!]
    : null;

  const elapsedDays = Math.max(1, state.day - activeBat.startDay + 1);
  const estRemainingDays = activeBat.estimatedRemainingDays ?? Math.max(2, 12 - elapsedDays);
  const estTotalDays = activeBat.estimatedTotalDays ?? elapsedDays + estRemainingDays;
  const progressPct = Math.max(5, Math.min(99, activeBat.progress ?? Math.round((elapsedDays / Math.max(1, estTotalDays)) * 100)));
  const balancePct = activeBat.balancePct ?? Math.max(15, Math.min(85, Math.round((atkRemaining / Math.max(1, atkRemaining + defRemaining)) * 100)));

  const dailyEntries = [...(activeBat.dailyLog || [])].slice(-5).reverse();

  const playerInvolved =
    activeBat.attackerCountryId === state.playerCountryId ||
    activeBat.defenderCountryId === state.playerCountryId;

  const isRunning = state.speed > 0;

  return (
    <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[760px] max-w-[96vw] max-h-[85vh] overflow-y-auto bg-slate-950/96 border border-rose-500/70 rounded-lg shadow-2xl text-xs">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900/95 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="font-display font-bold text-sm text-amber-300 truncate">
              Çatışma Modu · {prov?.name || 'Cephe Hattı'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
            <span>{prov ? TERRAIN_TR[prov.terrain] || prov.terrain : ''}</span>
            <span aria-hidden="true">·</span>
            <span>{weather?.labelTR || 'Açık'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-rose-300 font-medium">{PHASE_TR[activeBat.phase]}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Inline Speed Controls so player can watch combat progress smoothly */}
          <div className="flex items-center bg-slate-950 border border-slate-700 rounded overflow-hidden">
            <button
              onClick={() => onSetSpeed(0)}
              title="Duraklat"
              className={`p-1.5 ${state.speed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onSetSpeed(1)}
              className={`px-2 py-1 text-[11px] font-mono-num ${state.speed === 1 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'}`}
            >
              1x
            </button>
            <button
              onClick={() => onSetSpeed(2)}
              className={`px-2 py-1 text-[11px] font-mono-num ${state.speed === 2 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'}`}
            >
              2x
            </button>
            <button
              onClick={() => onSetSpeed(3)}
              className={`px-2 py-1 text-[11px] font-mono-num flex items-center gap-0.5 ${state.speed === 3 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'}`}
            >
              <FastForward className="w-3 h-3" />3x
            </button>
          </div>

          {prov && (
            <button
              onClick={() => onFocusProvince(prov.id)}
              title="Haritada Bölgeye Odaklan"
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 text-[11px] font-medium"
            >
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              Odakla
            </button>
          )}

          <button onClick={onClose} aria-label="Çatışma Modunu Kapat" className="p-1.5 text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-Battle Switcher */}
      {allBattles.length > 1 && (
        <div className="px-4 py-1.5 bg-slate-900/60 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10px] text-slate-400 shrink-0">Aktif Cepheler:</span>
          {allBattles.map((b) => {
            const pName = state.provinces[b.provinceId]?.name || `#${b.provinceId}`;
            const isActive = b.id === activeBat.id;
            return (
              <button
                key={b.id}
                onClick={() => {
                  onSelectBattle(b.id);
                  onFocusProvince(b.provinceId);
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-medium shrink-0 transition ${
                  isActive
                    ? 'bg-rose-600 text-white font-semibold'
                    : 'bg-slate-950 border border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {pName} · %{b.progress ?? 10}
              </button>
            );
          })}
        </div>
      )}

      {/* Confrontation Arena: Armies Visually Facing Each Other */}
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
          {/* ATTACKER WING (Left, facing right ->) */}
          <div className="p-3 rounded bg-slate-900/90 border border-slate-800 border-l-4 space-y-2.5" style={{ borderLeftColor: atkC?.color || '#f59e0b' }}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">Taarruz Kuvveti</div>
                <div className="font-display font-bold text-sm text-slate-100 truncate">
                  {atkC?.nameTR || activeBat.attackerCountryId}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {atkGen ? `${atkGen.name} (Ask ${atkGen.stats.military})` : 'Saha Komutanı'}
                </div>
              </div>
              <div className="text-right font-mono-num shrink-0">
                <div className="text-base font-bold text-amber-300">{atkRemaining.toLocaleString('tr-TR')}</div>
                <div className="text-[10px] text-slate-400">Kalan Asker</div>
              </div>
            </div>

            {/* Remaining Force Health Bar */}
            <div className="space-y-1">
              <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${Math.max(2, Math.min(100, Math.round((atkRemaining / atkInit) * 100)))}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono-num">
                <span className="text-rose-400 font-semibold">
                  Anlık Kayıp: -{(activeBat.lastDayAttackerLoss ?? 0).toLocaleString('tr-TR')}/gün
                </span>
                <span className="text-slate-400">
                  Toplam Ölü: -{activeBat.attackerCasualties.toLocaleString('tr-TR')}
                </span>
              </div>
            </div>

            {/* Facing Formation Units (pointing right ->) */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
              {attackers.map((u) => (
                <div
                  key={u.id}
                  className={`flex items-center gap-1 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono-num ${
                    isRunning ? 'motion-safe:animate-pulse' : ''
                  }`}
                  title={`${u.name} · ${UNIT_COSTS[u.unitType].nameTR}`}
                >
                  {renderUnitGlyph(u.unitType, 'w-3 h-3 text-amber-400')}
                  <span className="text-slate-200">{(u.manpower / 1000).toFixed(1)}K</span>
                  <ChevronRight className="w-3 h-3 text-amber-400" />
                </div>
              ))}
              <div className="ml-auto text-[10px] font-mono-num text-slate-400">
                Moral %{atkAvgMorale} · Teçh %{atkAvgEquip}
              </div>
            </div>

            {atkIncomingManpower > 0 && (
              <div className="text-[10px] font-mono-num text-emerald-300">
                Takviye Yolda: +{(atkIncomingManpower / 1000).toFixed(1)}K ({atkIncoming.length} Birlik)
              </div>
            )}
          </div>

          {/* CENTER CLASH DIVIDER */}
          <div className="flex md:flex-col items-center justify-center gap-1.5 px-2 py-1">
            <div className={`w-10 h-10 rounded-full bg-rose-950/90 border-2 border-rose-500 flex items-center justify-center shadow-lg ${isRunning ? 'motion-safe:animate-pulse' : ''}`}>
              <Swords className="w-5 h-5 text-amber-400" />
            </div>
            <div className="text-[10px] font-mono-num text-slate-400 text-center">
              Güç Dengesi
              <div className="text-slate-200 font-bold">{balancePct}% / {100 - balancePct}%</div>
            </div>
          </div>

          {/* DEFENDER WING (Right, facing left <-) */}
          <div className="p-3 rounded bg-slate-900/90 border border-slate-800 border-r-4 space-y-2.5" style={{ borderRightColor: defC?.color || '#38bdf8' }}>
            <div className="flex items-start justify-between gap-2">
              <div className="text-left font-mono-num shrink-0">
                <div className="text-base font-bold text-sky-300">{defRemaining.toLocaleString('tr-TR')}</div>
                <div className="text-[10px] text-slate-400">Kalan Asker</div>
              </div>
              <div className="min-w-0 text-right">
                <div className="text-[10px] uppercase tracking-wider text-sky-400 font-semibold">Savunma Kuvveti</div>
                <div className="font-display font-bold text-sm text-slate-100 truncate">
                  {defC?.nameTR || activeBat.defenderCountryId}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {defGen ? `${defGen.name} (Ask ${defGen.stats.military})` : 'Garnizon Komutanı'}
                </div>
              </div>
            </div>

            {/* Remaining Force Health Bar */}
            <div className="space-y-1">
              <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden flex justify-end">
                <div
                  className="h-full bg-sky-500 transition-all duration-300"
                  style={{ width: `${Math.max(2, Math.min(100, Math.round((defRemaining / defInit) * 100)))}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono-num">
                <span className="text-slate-400">
                  Toplam Ölü: -{activeBat.defenderCasualties.toLocaleString('tr-TR')}
                </span>
                <span className="text-rose-400 font-semibold">
                  Anlık Kayıp: -{(activeBat.lastDayDefenderLoss ?? 0).toLocaleString('tr-TR')}/gün
                </span>
              </div>
            </div>

            {/* Facing Formation Units (pointing left <-) */}
            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 border-t border-slate-800/80">
              <div className="mr-auto text-[10px] font-mono-num text-slate-400">
                Moral %{defAvgMorale} · Teçh %{defAvgEquip}
              </div>
              {defenders.map((u) => (
                <div
                  key={u.id}
                  className={`flex items-center gap-1 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono-num ${
                    isRunning ? 'motion-safe:animate-pulse' : ''
                  }`}
                  title={`${u.name} · ${UNIT_COSTS[u.unitType].nameTR}`}
                >
                  <ChevronLeft className="w-3 h-3 text-sky-400" />
                  <span className="text-slate-200">{(u.manpower / 1000).toFixed(1)}K</span>
                  {renderUnitGlyph(u.unitType, 'w-3 h-3 text-sky-400')}
                </div>
              ))}
            </div>

            {defIncomingManpower > 0 && (
              <div className="text-[10px] font-mono-num text-emerald-300 text-right">
                Takviye Yolda: +{(defIncomingManpower / 1000).toFixed(1)}K ({defIncoming.length} Birlik)
              </div>
            )}
          </div>
        </div>

        {/* Combat Dominance Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] font-mono-num text-slate-400">
            <span>{atkC?.nameTR || activeBat.attackerCountryId} Taarruz Baskısı</span>
            <span>{defC?.nameTR || activeBat.defenderCountryId} Savunma Direnci</span>
          </div>
          <div className="h-2 rounded bg-sky-600/80 border border-slate-800 overflow-hidden flex">
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${balancePct}%` }}
            />
          </div>
        </div>

        {/* Battle Process & Duration Progress Bar + Daily Skirmish Feed */}
        <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[11px]">
            <span className="font-semibold text-slate-200">
              Toplam Tahmini Süre: {estTotalDays} Gün
            </span>
            <div className="flex items-center gap-2.5">
              <span className="text-amber-300">Geçen: {elapsedDays} Gün</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-sky-300">Kalan: ~{estRemainingDays} Gün</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-emerald-400 font-bold">%{progressPct}</span>
            </div>
          </div>

          <div className="relative h-3.5 rounded bg-slate-950 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
            <div className="absolute inset-0 flex justify-between px-2 items-center text-[9px] font-mono-num text-white/85 pointer-events-none">
              <span>1. İlk Çatışma</span>
              <span>2. Ana Taarruz</span>
              <span>3. Yarma & Sonuç</span>
            </div>
          </div>

          {dailyEntries.length > 0 && (
            <div className="pt-2 border-t border-slate-800/80 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Günlük Çatışma Akışı
              </div>
              <div className="space-y-0.5 font-mono-num text-[11px]">
                {dailyEntries.map((entry) => (
                  <div key={entry.day} className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
                    <span className="text-slate-400">
                      {entry.day}. Gün · {PHASE_TR[entry.phase]}
                    </span>
                    <span>
                      <span className="text-amber-300">Taarruz -{entry.atkLoss.toLocaleString('tr-TR')}</span>
                      <span className="text-slate-500 mx-1.5">/</span>
                      <span className="text-sky-300">Savunma -{entry.defLoss.toLocaleString('tr-TR')}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {state.speed === 0 ? (
            <div className="flex items-center gap-2 text-[11px] text-amber-300">
              <span>Oyun duraklatıldı. Süreci izlemek için hızı başlatın:</span>
              <button
                onClick={() => onSetSpeed(2)}
                className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Muharebeyi İlerlet (2x)
              </button>
            </div>
          ) : (
            <div className="text-[11px] text-slate-400">
              Muharebe gün be gün işliyor — her gün kayıplar, moral ve süre güncellenir.
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {activeBat.warId && onOpenWarScreen && (
              <button
                onClick={() => onOpenWarScreen(activeBat.warId!)}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
              >
                Savaş Ekranını Aç
              </button>
            )}
            {playerInvolved && (
              <button
                onClick={() => {
                  const next = structuredClone(state);
                  const res = retreatFromBattle(next, state.playerCountryId, activeBat.id);
                  onUpdateState(next);
                  onNotify(res.msg);
                }}
                className="px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold flex items-center gap-1"
              >
                <Flag className="w-3.5 h-3.5" />
                Geri Çekil
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
