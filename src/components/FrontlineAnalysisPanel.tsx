import React, { useMemo, useState } from 'react';
import { Crosshair, Shield, Swords } from 'lucide-react';
import { GameState, War } from '../types/game';
import {
  FrontlineSectorAnalysis,
  computeFrontlineAnalysis,
  sendArmiesToFrontline,
} from '../engine/military';
import { measureSync } from '../utils/perfMonitor';

interface Props {
  state: GameState;
  war: War;
  onUpdateState: (next: GameState) => void;
  onOpenClashBattle?: (battleId: string) => void;
}

const TERRAIN_LABEL: Record<string, string> = {
  plains: 'Düzlük',
  coastal: 'Kıyı',
  mountain: 'Dağlık',
  urban: 'Şehir',
  forest: 'Orman',
  desert: 'Çöl',
};

const UNIT_SEGMENTS: Array<{
  key: 'infantry' | 'armor' | 'artillery' | 'air' | 'navy' | 'special';
  label: string;
  color: string;
}> = [
  { key: 'infantry', label: 'Piyade', color: '#38bdf8' },
  { key: 'armor', label: 'Zırhlı', color: '#f59e0b' },
  { key: 'artillery', label: 'Topçu', color: '#fb7185' },
  { key: 'air', label: 'Hava', color: '#a78bfa' },
  { key: 'navy', label: 'Donanma', color: '#2dd4bf' },
  { key: 'special', label: 'Özel', color: '#34d399' },
];

export const FrontlineAnalysisPanel: React.FC<Props> = ({
  state,
  war,
  onUpdateState,
  onOpenClashBattle,
}) => {
  const playerId = state.playerCountryId;
  const analysis = useMemo(
    () => measureSync('panel', 'computeFrontlineAnalysis', () => computeFrontlineAnalysis(state, war.id, playerId)),
    [state, war.id, playerId]
  );
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!analysis) {
    return (
      <div className="p-6 text-center text-xs text-slate-400">
        Aktif cephe verisi bulunamadı.
      </div>
    );
  }

  const { friendly, enemy, sectors, friendlyNodes, enemyNodes } = analysis;
  const activeSector: FrontlineSectorAnalysis | null =
    sectors.find((s) => s.id === selectedSectorId) || sectors[0] || null;

  // Normalize map coordinates into 460x240 tactical SVG viewport
  const allPoints = [...friendlyNodes, ...enemyNodes];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of allPoints) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  const spanX = Math.max(24, maxX - minX);
  const spanY = Math.max(18, maxY - minY);
  const svgW = 460;
  const svgH = 240;
  const pad = 28;
  const scale = Math.min((svgW - pad * 2) / spanX, (svgH - pad * 2) / spanY);
  const offsetX = (svgW - spanX * scale) * 0.5;
  const offsetY = (svgH - spanY * scale) * 0.5;

  const projectX = (x: number) => offsetX + (x - minX) * scale;
  const projectY = (y: number) => offsetY + (y - minY) * scale;

  const maxLenKm = Math.max(1, friendly.lengthKm, enemy.lengthKm);
  const maxTroops = Math.max(1, friendly.totalCommittedTroops, enemy.totalCommittedTroops);

  // 5-axis radar polygon coordinates (center 115, 108, radius 76)
  const radarAxes: Array<{
    key: keyof typeof friendly.factors;
    label: string;
  }> = [
    { key: 'morale', label: 'Moral' },
    { key: 'supplyAndEquip', label: 'İkmal/Teçh.' },
    { key: 'terrainAndForts', label: 'Arazi/Tahk.' },
    { key: 'trainingAndCommand', label: 'Eğitim/Kom.' },
    { key: 'lineDensity', label: 'Hat Yoğun.' },
  ];
  const rCx = 120;
  const rCy = 108;
  const rMax = 72;

  const buildRadarPoints = (factors: typeof friendly.factors) =>
    radarAxes
      .map((ax, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / radarAxes.length;
        const val = Math.max(8, Math.min(100, factors[ax.key])) / 100;
        const px = rCx + Math.cos(angle) * rMax * val;
        const py = rCy + Math.sin(angle) * rMax * val;
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Three Core Graphical Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Card A: Harita Cephe Hattı Uzunluğu */}
        <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Haritadaki Cephe Uzunluğu</span>
            <span className="font-mono-num text-[11px] text-slate-400">
              {sectors.length} Temas Sektörü
            </span>
          </div>

          <div className="space-y-2 font-mono-num">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-sky-300 font-semibold">Müttefik Hattı ({friendly.provinceCount} İl)</span>
                <span className="text-slate-100 font-bold">{friendly.lengthKm.toLocaleString('tr-TR')} km</span>
              </div>
              <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-300"
                  style={{ width: `${Math.max(4, Math.round((friendly.lengthKm / maxLenKm) * 100))}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-rose-300 font-semibold">Düşman Hattı ({enemy.provinceCount} İl)</span>
                <span className="text-slate-100 font-bold">{enemy.lengthKm.toLocaleString('tr-TR')} km</span>
              </div>
              <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${Math.max(4, Math.round((enemy.lengthKm / maxLenKm) * 100))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-1.5 border-t border-slate-800/80 text-[11px] font-mono-num text-slate-400 flex justify-between">
            <span>Hat Yoğunluğu (/100 km)</span>
            <span className="text-slate-200">
              {friendly.troopDensityPer100Km.toLocaleString('tr-TR')} vs {enemy.troopDensityPer100Km.toLocaleString('tr-TR')}
            </span>
          </div>
        </div>

        {/* Card B: Cepheye Tahsis Edilen Toplam Asker */}
        <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Cepheye Tahsis Edilen Asker</span>
            <span className="font-mono-num text-[11px] text-slate-400">Hatta + Takviye</span>
          </div>

          <div className="space-y-2 font-mono-num">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-emerald-300 font-semibold">Müttefik Kuvveti</span>
                <span className="text-slate-100 font-bold">
                  {friendly.totalCommittedTroops.toLocaleString('tr-TR')}
                </span>
              </div>
              <div className="h-2.5 rounded bg-slate-950 border border-slate-800 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{
                    width: `${Math.round((friendly.deployedTroops / maxTroops) * 100)}%`,
                  }}
                  title={`Hatta Mevcut: ${friendly.deployedTroops.toLocaleString('tr-TR')}`}
                />
                <div
                  className="h-full bg-emerald-300/60 transition-all duration-300"
                  style={{
                    width: `${Math.round((friendly.reinforcingTroops / maxTroops) * 100)}%`,
                  }}
                  title={`Yoldaki Takviye: ${friendly.reinforcingTroops.toLocaleString('tr-TR')}`}
                />
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Hatta {(friendly.deployedTroops / 1000).toFixed(1)}K · Yolda +{(friendly.reinforcingTroops / 1000).toFixed(1)}K
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-amber-300 font-semibold">Düşman Kuvveti</span>
                <span className="text-slate-100 font-bold">
                  {enemy.totalCommittedTroops.toLocaleString('tr-TR')}
                </span>
              </div>
              <div className="h-2.5 rounded bg-slate-950 border border-slate-800 overflow-hidden flex">
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{
                    width: `${Math.round((enemy.deployedTroops / maxTroops) * 100)}%`,
                  }}
                  title={`Hatta Mevcut: ${enemy.deployedTroops.toLocaleString('tr-TR')}`}
                />
                <div
                  className="h-full bg-amber-400/70 transition-all duration-300"
                  style={{
                    width: `${Math.round((enemy.reinforcingTroops / maxTroops) * 100)}%`,
                  }}
                  title={`Yoldaki Takviye: ${enemy.reinforcingTroops.toLocaleString('tr-TR')}`}
                />
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Hatta {(enemy.deployedTroops / 1000).toFixed(1)}K · Yolda +{(enemy.reinforcingTroops / 1000).toFixed(1)}K
              </div>
            </div>
          </div>
        </div>

        {/* Card C: Cephe Hattı Saldırı & Savunma Verimliliği */}
        <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Saldırı & Savunma Verimliliği</span>
            <span className="font-mono-num text-[11px] text-slate-400">0–100%</span>
          </div>

          <div className="space-y-2 font-mono-num text-[11px]">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Saldırı Verimliliği</span>
                <span>
                  <span className="text-sky-300 font-bold">%{friendly.attackEfficiency}</span>
                  <span className="text-slate-500 mx-1">/</span>
                  <span className="text-rose-300 font-bold">%{enemy.attackEfficiency}</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="h-full bg-sky-400 transition-all" style={{ width: `${friendly.attackEfficiency}%` }} />
                </div>
                <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="h-full bg-rose-400 transition-all" style={{ width: `${enemy.attackEfficiency}%` }} />
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Savunma Verimliliği</span>
                <span>
                  <span className="text-emerald-300 font-bold">%{friendly.defenseEfficiency}</span>
                  <span className="text-slate-500 mx-1">/</span>
                  <span className="text-amber-300 font-bold">%{enemy.defenseEfficiency}</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-400 transition-all" style={{ width: `${friendly.defenseEfficiency}%` }} />
                </div>
                <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="h-full bg-amber-400 transition-all" style={{ width: `${enemy.defenseEfficiency}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-1.5 border-t border-slate-800/80 text-[10px] font-mono-num text-slate-400 flex justify-between">
            <span>Ort. Tahkimat Seviyesi</span>
            <span className="text-slate-200">
              Sv.{friendly.avgFortLevel} vs Sv.{enemy.avgFortLevel}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Interactive Map Schematic + 5-Axis Tactical Efficiency Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-3">
        {/* Left: Tactical Frontline Map Geometry */}
        <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                Harita Cephe Hattı Geometrisi
              </div>
              <div className="text-[11px] text-slate-400">
                Müttefik ve düşman temas hatları · Tıklayarak sektör detayını inceleyin
              </div>
            </div>
            <button
              onClick={() => {
                const next = structuredClone(state);
                const res = sendArmiesToFrontline(next, playerId, war.id);
                onUpdateState(next);
                setFeedback(res.msg);
              }}
              className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px]"
            >
              Cepheye Takviye Sevk Et
            </button>
          </div>

          {feedback && (
            <div className="px-2.5 py-1.5 rounded bg-slate-950 border border-amber-500/40 text-amber-200 text-[11px]">
              {feedback}
            </div>
          )}

          {allPoints.length === 0 ? (
            <div className="h-[220px] rounded bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-500">
              Bu savaşta doğrudan kara cephe teması bulunmuyor (deniz/hava harekâtı).
            </div>
          ) : (
            <div className="rounded bg-[#07111f] border border-slate-800 overflow-hidden">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-[225px] block select-none"
                role="img"
                aria-label="Müttefik ve düşman cephe hattı harita şeması"
              >
                {/* Tactical Coordinate Grid */}
                {[60, 120, 180].map((gy) => (
                  <line key={`gy_${gy}`} x1={0} y1={gy} x2={svgW} y2={gy} stroke="#1e293b" strokeWidth={0.6} strokeDasharray="3 4" />
                ))}
                {[92, 184, 276, 368].map((gx) => (
                  <line key={`gx_${gx}`} x1={gx} y1={0} x2={gx} y2={svgH} stroke="#1e293b" strokeWidth={0.6} strokeDasharray="3 4" />
                ))}

                {/* Contact lines & Frontline border segments */}
                {sectors.map((sec) => {
                  const x1 = projectX(sec.fx);
                  const y1 = projectY(sec.fy);
                  const x2 = projectX(sec.ex);
                  const y2 = projectY(sec.ey);
                  const mx = (x1 + x2) * 0.5;
                  const my = (y1 + y2) * 0.5;
                  const dx = x2 - x1;
                  const dy = y2 - y1;
                  const len = Math.max(1, Math.hypot(dx, dy));
                  const nx = -dy / len;
                  const ny = dx / len;
                  const segHalf = Math.min(20, Math.max(8, sec.lengthKm / 12));
                  const isSelected = activeSector?.id === sec.id;

                  return (
                    <g
                      key={sec.id}
                      onClick={() => setSelectedSectorId(sec.id)}
                      className="cursor-pointer"
                    >
                      {/* Link between opposing frontline provinces */}
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={isSelected ? '#fbbf24' : '#334155'}
                        strokeWidth={isSelected ? 1.8 : 1}
                        strokeDasharray="3 3"
                        opacity={0.75}
                      />
                      {/* Frontline boundary bar perpendicular to attack vector */}
                      <line
                        x1={mx - nx * segHalf}
                        y1={my - ny * segHalf}
                        x2={mx + nx * segHalf}
                        y2={my + ny * segHalf}
                        stroke={
                          sec.activeBattleId
                            ? '#f43f5e'
                            : sec.isWeakForFriendly
                              ? '#f59e0b'
                              : '#38bdf8'
                        }
                        strokeWidth={isSelected ? 4 : 2.8}
                        strokeLinecap="round"
                      />
                      {sec.activeBattleId && (
                        <circle
                          cx={mx}
                          cy={my}
                          r={6}
                          fill="#f43f5e"
                          fillOpacity={0.35}
                          stroke="#fb7185"
                          strokeWidth={1.2}
                          className="motion-safe:animate-pulse"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Friendly Frontline Nodes */}
                {friendlyNodes.map((n) => {
                  const cx = projectX(n.x);
                  const cy = projectY(n.y);
                  const r = Math.min(9.5, Math.max(4.5, 4 + Math.sqrt(n.troops / 5000)));
                  const isHighlighted = activeSector?.friendlyProvId === n.provId;
                  return (
                    <g key={`f_${n.provId}`}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={n.isWeak ? '#f59e0b' : '#0ea5e9'}
                        fillOpacity={0.9}
                        stroke={isHighlighted ? '#ffffff' : '#e0f2fe'}
                        strokeWidth={isHighlighted ? 2 : 1}
                      />
                      <text
                        x={cx}
                        y={cy - r - 3}
                        textAnchor="middle"
                        fill="#bae6fd"
                        fontSize={8.5}
                        fontFamily="monospace"
                      >
                        {n.name.slice(0, 10)} {(n.troops / 1000).toFixed(0)}K
                      </text>
                    </g>
                  );
                })}

                {/* Enemy Frontline Nodes */}
                {enemyNodes.map((n) => {
                  const cx = projectX(n.x);
                  const cy = projectY(n.y);
                  const r = Math.min(9.5, Math.max(4.5, 4 + Math.sqrt(n.troops / 5000)));
                  const isHighlighted = activeSector?.enemyProvId === n.provId;
                  return (
                    <g key={`e_${n.provId}`}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="#e11d48"
                        fillOpacity={0.9}
                        stroke={isHighlighted ? '#ffffff' : '#fecdd3'}
                        strokeWidth={isHighlighted ? 2 : 1}
                      />
                      <text
                        x={cx}
                        y={cy + r + 9}
                        textAnchor="middle"
                        fill="#fecdd3"
                        fontSize={8.5}
                        fontFamily="monospace"
                      >
                        {n.name.slice(0, 10)} {(n.troops / 1000).toFixed(0)}K
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Legend & Selected Sector Readout */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-500" /> Müttefik İli
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-600" /> Düşman İli
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-3 h-0.5 bg-amber-400" /> Zayıf Hat
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500" /> Aktif Çatışma
              </span>
            </div>
          </div>

          {activeSector && (
            <div className="p-2.5 rounded bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <div>
                <div className="font-semibold text-amber-300">
                  {activeSector.friendlyProvName} ↔ {activeSector.enemyProvName} · {activeSector.lengthKm} km
                </div>
                <div className="text-slate-400 text-[10px]">
                  Müttefik Saldırı %{activeSector.friendlyAttackEff} / Savunma %{activeSector.friendlyDefenseEff} · Düşman Savunma %{activeSector.enemyDefenseEff}
                </div>
              </div>
              {activeSector.activeBattleId && onOpenClashBattle && (
                <button
                  onClick={() => onOpenClashBattle(activeSector.activeBattleId!)}
                  className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold text-[10px] flex items-center gap-1"
                >
                  <Swords className="w-3 h-3" />
                  Çatışma Modunu Aç
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: 5-Axis Tactical Efficiency Radar */}
        <div className="p-3.5 rounded bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-2">
          <div>
            <div className="font-semibold text-slate-100 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Cephe Verimlilik Radarı
            </div>
            <div className="text-[11px] text-slate-400">
              Saldırı ve savunma etkinliğini belirleyen 5 ana cephe faktörü
            </div>
          </div>

          <div className="flex justify-center">
            <svg viewBox="0 0 240 215" className="w-full max-w-[240px] h-[200px]" role="img" aria-label="Cephe verimlilik radarı">
              {/* Concentric Pentagons */}
              {[0.25, 0.5, 0.75, 1].map((ring) => {
                const pts = radarAxes
                  .map((_, i) => {
                    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / radarAxes.length;
                    return `${(rCx + Math.cos(angle) * rMax * ring).toFixed(1)},${(rCy + Math.sin(angle) * rMax * ring).toFixed(1)}`;
                  })
                  .join(' ');
                return <polygon key={ring} points={pts} fill="none" stroke="#1e293b" strokeWidth={1} />;
              })}

              {/* Axis spokes & labels */}
              {radarAxes.map((ax, i) => {
                const angle = -Math.PI / 2 + (i * 2 * Math.PI) / radarAxes.length;
                const x2 = rCx + Math.cos(angle) * rMax;
                const y2 = rCy + Math.sin(angle) * rMax;
                const lx = rCx + Math.cos(angle) * (rMax + 17);
                const ly = rCy + Math.sin(angle) * (rMax + 14);
                return (
                  <g key={ax.key}>
                    <line x1={rCx} y1={rCy} x2={x2} y2={y2} stroke="#334155" strokeWidth={0.8} />
                    <text
                      x={lx}
                      y={ly + 3}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize={9}
                      fontFamily="sans-serif"
                    >
                      {ax.label}
                    </text>
                  </g>
                );
              })}

              {/* Enemy Efficiency Polygon */}
              <polygon
                points={buildRadarPoints(enemy.factors)}
                fill="#f43f5e"
                fillOpacity={0.22}
                stroke="#fb7185"
                strokeWidth={1.8}
              />

              {/* Friendly Efficiency Polygon */}
              <polygon
                points={buildRadarPoints(friendly.factors)}
                fill="#38bdf8"
                fillOpacity={0.28}
                stroke="#38bdf8"
                strokeWidth={2}
              />
            </svg>
          </div>

          <div className="space-y-1 font-mono-num text-[11px] border-t border-slate-800/80 pt-2">
            {radarAxes.map((ax) => (
              <div key={ax.key} className="flex items-center justify-between text-slate-300">
                <span className="text-slate-400">{ax.label}</span>
                <span>
                  <span className="text-sky-300 font-semibold">%{friendly.factors[ax.key]}</span>
                  <span className="text-slate-500 mx-1.5">/</span>
                  <span className="text-rose-300 font-semibold">%{enemy.factors[ax.key]}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Unit Composition Comparison + Sector Breakdown Table */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.45fr] gap-3">
        {/* Unit Composition */}
        <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-3">
          <div className="font-semibold text-slate-200">Cephedeki Kuvvet Kompozisyonu</div>

          {[
            { title: 'Müttefik Birlik Dağılımı', side: friendly },
            { title: 'Düşman Birlik Dağılımı', side: enemy },
          ].map((row) => {
            const total = Math.max(1, row.side.deployedTroops);
            return (
              <div key={row.title} className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-mono-num">
                  <span className="text-slate-300">{row.title}</span>
                  <span className="text-slate-400">{row.side.deployedTroops.toLocaleString('tr-TR')}</span>
                </div>
                <div className="h-3 rounded bg-slate-950 border border-slate-800 overflow-hidden flex">
                  {UNIT_SEGMENTS.map((seg) => {
                    const val = row.side.unitBreakdown[seg.key];
                    if (val <= 0) return null;
                    const pct = (val / total) * 100;
                    return (
                      <div
                        key={seg.key}
                        style={{ width: `${pct}%`, backgroundColor: seg.color }}
                        title={`${seg.label}: ${val.toLocaleString('tr-TR')} (%${Math.round(pct)})`}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="grid grid-cols-3 gap-x-2 gap-y-1 pt-1 border-t border-slate-800/80 text-[10px] text-slate-400">
            {UNIT_SEGMENTS.map((seg) => (
              <div key={seg.key} className="flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: seg.color }} />
                <span className="truncate">{seg.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sector Breakdown List */}
        <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Sektör Bazlı Uzunluk & Verimlilik ({sectors.length})</span>
            <span className="text-[10px] font-mono-num text-slate-400">Saldırı / Savunma</span>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
            {sectors.length === 0 ? (
              <div className="text-slate-500 text-[11px] py-4 text-center">
                Kara temas sektörü bulunmuyor.
              </div>
            ) : (
              sectors.map((sec) => {
                const selected = activeSector?.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSelectedSectorId(sec.id)}
                    className={`w-full p-2 rounded border text-left transition flex flex-wrap items-center justify-between gap-2 font-mono-num text-[11px] ${
                      selected
                        ? 'bg-slate-800/90 border-amber-500/70'
                        : 'bg-slate-950 border-slate-800 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-slate-100 font-semibold truncate">
                        {sec.friendlyProvName} ↔ {sec.enemyProvName}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {sec.lengthKm} km · {TERRAIN_LABEL[sec.friendlyTerrain] || sec.friendlyTerrain}
                        {sec.friendlyFortLevel > 0 ? ` · Tahkimat Sv.${sec.friendlyFortLevel}` : ''}
                        {sec.isWeakForFriendly ? ' · Zayıf Hat' : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-sky-300">{(sec.friendlyTroops / 1000).toFixed(1)}K</div>
                        <div className="text-[10px] text-rose-300">vs {(sec.enemyTroops / 1000).toFixed(1)}K</div>
                      </div>
                      <div className="w-20 space-y-1">
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Sld %{sec.friendlyAttackEff}</span>
                          <span>Sav %{sec.friendlyDefenseEff}</span>
                        </div>
                        <div className="h-1.5 rounded bg-slate-900 overflow-hidden flex gap-0.5">
                          <div className="h-full bg-sky-400" style={{ width: `${sec.friendlyAttackEff / 2}%` }} />
                          <div className="h-full bg-emerald-400" style={{ width: `${sec.friendlyDefenseEff / 2}%` }} />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
