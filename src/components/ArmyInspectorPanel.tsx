import React from 'react';
import {
  Anchor,
  Bot,
  ChevronDown,
  Crosshair,
  GitMerge,
  Navigation,
  Plane,
  Scissors,
  Shield,
  Swords,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { ArmyUnit, GameState } from '../types/game';
import {
  UNIT_COSTS,
  assignAirTransportToArmy,
  assignArmyCommander,
  cancelArmyOrder,
  getProvinceWeather,
  isAirTransportUnit,
  isAirUnit,
  isCombatAirUnit,
  isNavalUnit,
  mergeSelectedArmies,
  sendArmiesToFrontline,
  setArmyStance,
  splitArmy,
  toggleArmiesAiControl,
} from '../engine/military';
import { appointGeneralFromPool } from '../engine/politics';

interface Props {
  state: GameState;
  selectedArmyIds: string[];
  moveTargetMode: boolean;
  airStrikeTargetMode?: boolean;
  onToggleMoveTargetMode: () => void;
  onToggleAirStrikeTargetMode?: () => void;
  onCloseInspector: () => void;
  onSelectArmies: (ids: string[]) => void;
  onUpdateState: (next: GameState) => void;
  onNotify: (msg: string) => void;
}

const TERRAIN_LABEL_TR: Record<string, string> = {
  plains: 'Ova / Düzlük',
  coastal: 'Kıyı / Liman',
  mountain: 'Dağlık',
  urban: 'Şehir / Metropol',
  forest: 'Ormanlık',
  desert: 'Çöl',
};

export const ArmyInspectorPanel: React.FC<Props> = ({
  state,
  selectedArmyIds,
  moveTargetMode,
  airStrikeTargetMode = false,
  onToggleMoveTargetMode,
  onToggleAirStrikeTargetMode,
  onCloseInspector,
  onSelectArmies,
  onUpdateState,
  onNotify,
}) => {
  const selectedArmies = selectedArmyIds
    .map((id) => state.armies[id])
    .filter((a): a is ArmyUnit => Boolean(a && a.ownerId === state.playerCountryId));

  if (selectedArmies.length === 0) return null;

  const primary = selectedArmies[0];
  const prov = state.provinces[primary.provinceId];
  const destProv = primary.destinationProvinceId
    ? state.provinces[primary.destinationProvinceId]
    : primary.targetProvinceId
    ? state.provinces[primary.targetProvinceId]
    : null;
  const spec = UNIT_COSTS[primary.unitType];
  const general = primary.generalId ? state.characters[primary.generalId] : null;
  const weather = prov ? getProvinceWeather(state, prov) : null;
  const availableGenerals = Object.values(state.characters).filter(
    (ch) => ch.countryId === state.playerCountryId && ch.isAlive && (ch.role === 'general' || ch.role === 'marshal')
  );
  const myWars = Object.values(state.wars).filter(
    (w) => w.attackers.includes(state.playerCountryId) || w.defenders.includes(state.playerCountryId)
  );
  const freeAirTransports = Object.values(state.armies).filter(
    (a) => a.ownerId === state.playerCountryId && isAirTransportUnit(a.unitType) && a.id !== primary.id
  );
  const canLaunchAirStrike = isCombatAirUnit(primary.unitType) || primary.unitType === 'carrier';
  const playerOil = state.countries[state.playerCountryId]?.economy.resources.oil || 0;
  const canExecuteWarAirStrike = myWars.length > 0 && canLaunchAirStrike && !primary.outOfFuel && playerOil >= 15;
  const isLandArmy = spec.category === 'land';

  const sameProvForMerge = selectedArmies.filter((a) => a.provinceId === primary.provinceId).length >= 2;
  const inBattle = primary.inBattleId ? state.battles?.[primary.inBattleId] : null;

  const mutate = (fn: (draft: GameState) => { ok?: boolean; msg?: string } | string | void) => {
    const draft = structuredClone(state);
    const res = fn(draft);
    onUpdateState(draft);
    if (typeof res === 'string') onNotify(res);
    else if (res && typeof res === 'object' && res.msg) onNotify(res.msg);
  };

  const UnitBadgeIcon = isNavalUnit(primary.unitType)
    ? Anchor
    : isAirUnit(primary.unitType) || primary.unitType === 'paratrooper'
    ? Plane
    : Shield;

  return (
    <div className="pointer-events-auto fixed bottom-16 left-1/2 -translate-x-1/2 z-40 w-[560px] max-w-[95vw] bg-slate-950/95 border border-amber-500/60 rounded-lg shadow-2xl text-xs overflow-hidden motion-safe:transition-all motion-safe:duration-150">
      {/* Header */}
      <div className="px-3.5 py-2 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <UnitBadgeIcon className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-display font-bold text-amber-300 truncate">{primary.name}</span>
          {selectedArmies.length > 1 && (
            <span className="font-mono-num text-[11px] text-sky-300 shrink-0 whitespace-nowrap">
              · +{selectedArmies.length - 1} Birlik
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMoveTargetMode}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
              moveTargetMode
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            {moveTargetMode ? 'Hedef İl Seçin (Sol Tık)' : 'Haritadan Hedef Seç'}
          </button>
          <button
            type="button"
            onClick={onCloseInspector}
            title="Detayları Gizle (Ordu seçili kalır)"
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            Detayları Gizle
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseInspector();
              onSelectArmies([]);
            }}
            title="Ordu Seçimini Kapat"
            className="text-slate-400 hover:text-white p-0.5 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-select unit tabs */}
      {selectedArmies.length > 1 && (
        <div className="px-3 py-1.5 bg-slate-900/60 border-b border-slate-800 flex items-center gap-1 overflow-x-auto">
          {selectedArmies.map((a) => (
            <button
              key={a.id}
              onClick={() => onSelectArmies([a.id, ...selectedArmyIds.filter((x) => x !== a.id)])}
              className={`px-2 py-0.5 rounded text-[10px] font-mono-num shrink-0 border ${
                a.id === primary.id
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {a.name.split(' ')[0]} · {(a.manpower / 1000).toFixed(1)}K{a.aiControlled ? ' · YZ' : ''}
            </button>
          ))}
        </div>
      )}

      {/* 9 Unit Stats Grid */}
      <div className="p-3 space-y-2.5">
        <div className="grid grid-cols-3 gap-2 font-mono-num text-[11px]">
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">Asker Sayısı & Tür</div>
            <div className="text-slate-100 font-bold mt-0.5">{primary.manpower.toLocaleString('tr-TR')}</div>
            <div className="text-[10px] text-amber-300 truncate">{spec.nameTR}</div>
            {isLandArmy && (primary.attachedAirCapacity || 0) > 0 && (
              <div className="text-[10px] text-sky-300 truncate">
                Hava Nakliye: {(primary.attachedAirCapacity || 0).toLocaleString('tr-TR')} asker
              </div>
            )}
            {(spec.navalTransportCapacity || 0) > 0 && (
              <div className="text-[10px] text-cyan-300 truncate">
                Deniz Kapasite: +{spec.navalTransportCapacity?.toLocaleString('tr-TR')}
              </div>
            )}
          </div>

          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">Moral / Teçhizat / Eğitim</div>
            <div className="text-slate-100 font-semibold mt-0.5">
              <span className={primary.morale < 35 ? 'text-rose-400' : 'text-emerald-400'}>
                %{Math.round(primary.morale)}
              </span>{' '}
              · %{Math.round(primary.equipment ?? 100)} · %{Math.round(primary.training ?? spec.baseTraining)}
            </div>
            <div className="text-[10px] text-slate-500">
              İkmal: %{Math.round(primary.supply)} ·{' '}
              {!spec.usesFuel ? (
                <span className="text-emerald-400">Yakıt Gerekmez</span>
              ) : primary.outOfFuel ? (
                <span className="text-rose-400 font-bold">YAKIT YOK — HAREKETSİZ</span>
              ) : (
                <span className={playerOil <= 20 ? 'text-amber-300' : 'text-sky-300'}>
                  Yakıt: %{Math.round(primary.fuelLevel ?? 100)}
                </span>
              )}
            </div>
          </div>

          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">Bulunduğu Bölge</div>
            <div className="text-slate-100 font-semibold truncate mt-0.5">{prov?.name || '—'}</div>
            <div className="text-[10px] text-sky-300 truncate">
              {prov ? `${TERRAIN_LABEL_TR[prov.terrain] || prov.terrain} · ${weather?.labelTR}` : ''}
            </div>
          </div>
        </div>

        {/* Movement Status & Commander Assignment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] text-slate-400">Hareket Durumu</div>
              {inBattle ? (
                <div className="text-rose-400 font-semibold truncate">Muharebede ({prov?.name})</div>
              ) : destProv ? (
                <div className="text-amber-300 font-semibold truncate">
                  {primary.isNavalTransport ? 'Deniz Nakliyesi → ' : 'Yürüyüş → '}
                  {destProv.name} (%{Math.round(primary.moveProgress)})
                </div>
              ) : (
                <div className="text-emerald-400 font-medium">
                  {primary.stance === 'attack' ? 'Taarruza Hazır' : 'Savunma Mevziinde'}
                </div>
              )}
            </div>
            {destProv && (
              <button
                onClick={() =>
                  mutate((d) => {
                    for (const id of selectedArmyIds) cancelArmyOrder(d, state.playerCountryId, id);
                    return 'Hareket emri iptal edildi.';
                  })
                }
                title="Hareket Emrini İptal Et"
                className="px-2 py-1 rounded bg-rose-900/60 hover:bg-rose-800 text-rose-200 shrink-0 flex items-center gap-1"
              >
                <XCircle className="w-3 h-3" /> İptal
              </button>
            )}
          </div>

          <div className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-1.5">
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-slate-400">Komutan ({general ? `Ask ${general.stats.military}` : 'Yok'})</div>
              <select
                value={primary.generalId || ''}
                onChange={(e) =>
                  mutate((d) =>
                    assignArmyCommander(d, state.playerCountryId, primary.id, e.target.value || null)
                  )
                }
                className="w-full bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-slate-100 mt-0.5"
              >
                <option value="">Komutan Atanmamış</option>
                {availableGenerals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} (Ask:{g.stats.military})
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() =>
                mutate((d) => {
                  const g = appointGeneralFromPool(d, state.playerCountryId, `General ${Math.floor(Math.random() * 90 + 10)}`);
                  assignArmyCommander(d, state.playerCountryId, primary.id, g.id);
                  return `${g.name} komutan olarak atandı.`;
                })
              }
              title="Yeni General Ata"
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Air Transport Integration for Land Armies */}
        {isLandArmy && freeAirTransports.length > 0 && (
          <div className="p-2 rounded bg-sky-950/35 border border-sky-700/50 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-sky-200 truncate">
              Ordu İçi Hava Nakliye ({(primary.attachedAirCapacity || 0).toLocaleString('tr-TR')} / {primary.manpower.toLocaleString('tr-TR')}):
            </span>
            <button
              onClick={() =>
                mutate((d) => assignAirTransportToArmy(d, state.playerCountryId, freeAirTransports[0].id, primary.id))
              }
              className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold whitespace-nowrap shrink-0"
            >
              + {UNIT_COSTS[freeAirTransports[0].unitType].nameTR} Bağla (+{(UNIT_COSTS[freeAirTransports[0].unitType].airTransportCapacity || 0).toLocaleString('tr-TR')})
            </button>
          </div>
        )}

        {/* Tactical Command Bar */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            onClick={() =>
              mutate((d) => {
                const nextStance = primary.stance === 'attack' ? 'defend' : 'attack';
                for (const id of selectedArmyIds) setArmyStance(d, state.playerCountryId, id, nextStance);
                return nextStance === 'attack' ? 'Taarruz Emri verildi.' : 'Savunma Emri verildi.';
              })
            }
            className={`px-2.5 py-1 rounded border font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
              primary.stance === 'attack'
                ? 'bg-rose-600/80 border-rose-500 text-white'
                : 'bg-sky-700/70 border-sky-500 text-white'
            }`}
          >
            {primary.stance === 'attack' ? <Swords className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
            {primary.stance === 'attack' ? 'Emir: Taarruz' : 'Emir: Savunma'}
          </button>

          <button
            type="button"
            onClick={() =>
              mutate((d) => toggleArmiesAiControl(d, state.playerCountryId, selectedArmyIds))
            }
            className={`px-2.5 py-1 rounded border font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
              primary.aiControlled
                ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                : 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-cyan-200'
            }`}
          >
            <Bot className="w-3 h-3" />
            {primary.aiControlled ? 'YZ Komuta: AÇIK' : 'YZ Komuta'}
          </button>

          {primary.aiControlled && (
            <select
              value={primary.aiAutoMode || 'balanced'}
              onChange={(e) =>
                mutate((d) =>
                  toggleArmiesAiControl(
                    d,
                    state.playerCountryId,
                    selectedArmyIds,
                    true,
                    e.target.value as 'balanced' | 'aggressive' | 'defensive'
                  )
                )
              }
              title="Yapay Zeka Savaş Doktrini"
              className="bg-slate-900 border border-cyan-500/60 rounded px-1.5 py-1 text-[11px] text-cyan-200 font-semibold"
            >
              <option value="balanced">YZ: Dengeli</option>
              <option value="aggressive">YZ: Taarruz</option>
              <option value="defensive">YZ: Savunma</option>
            </select>
          )}

          {canExecuteWarAirStrike && onToggleAirStrikeTargetMode && (
            <button
              onClick={onToggleAirStrikeTargetMode}
              className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                airStrikeTargetMode
                  ? 'bg-rose-500 text-white ring-2 ring-amber-300'
                  : 'bg-rose-700/85 hover:bg-rose-600 text-white'
              }`}
            >
              <Plane className="w-3 h-3" />
              {airStrikeTargetMode ? 'Haritadan Hedef İl Seçin' : 'Hava Saldırısı Başlat'}
            </button>
          )}

          {myWars.length > 0 && (
            <button
              onClick={() =>
                mutate((d) => sendArmiesToFrontline(d, state.playerCountryId, myWars[0].id, selectedArmyIds))
              }
              className="px-2.5 py-1 rounded bg-amber-600/80 hover:bg-amber-500 text-slate-950 font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Navigation className="w-3 h-3" /> Cepheye Gönder
            </button>
          )}

          <button
            onClick={() =>
              mutate((d) => {
                const res = splitArmy(d, state.playerCountryId, primary.id);
                if (res.ok && res.newArmyId) {
                  onSelectArmies([primary.id, res.newArmyId]);
                }
                return res;
              })
            }
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3 h-3" /> Böl
          </button>

          {sameProvForMerge && (
            <button
              onClick={() =>
                mutate((d) => {
                  const res = mergeSelectedArmies(d, state.playerCountryId, selectedArmyIds);
                  if (res.ok && res.primaryId) {
                    onSelectArmies([res.primaryId]);
                  }
                  return res;
                })
              }
              className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <GitMerge className="w-3 h-3" /> Seçilileri Birleştir
            </button>
          )}

          <span className="ml-auto text-[10px] text-slate-400">
            Sağ Tık: Hızlı Sevk · Shift+Sürükle: Çoklu Seçim
          </span>
        </div>
      </div>
    </div>
  );
};
