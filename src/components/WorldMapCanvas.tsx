import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActiveBattle, ArmyUnit, GameSettings, GameState, Language, MapMode, Province, UnitType } from '../types/game';
import { WorldMapRaw } from '../engine/state';
import { canAirStrikeProvince, getProvinceController, isAirUnit, isHostileController, isNavalUnit } from '../engine/military';
import {
  getCanalAvailable,
  getProvinceDamName,
  WORLD_CANALS,
  WORLD_GEO_LABELS,
  WORLD_LAKES,
  WORLD_RIVERS,
} from '../data/worldWaterAndDams';
import { formatMaskedManpower, getArmyIntelVisibility } from '../engine/warfareAdvanced';
import { canSeeForeignArmy } from '../engine/intelFog';
import { STRATEGIC_STRAITS, canControl, riverRoleToBasin } from '../engine/waterControl';
import { getGroupIntelForCountry } from '../engine/armedGroups';
import { computeCountryRelationsSummary } from '../engine/centralBankAndRelations';
import { computeNavalSlotOffset, pointInPolygonRing } from '../engine/navalAnchors';
import { measureClick, recordPerfSample } from '../utils/perfMonitor';

export const WAVE_CONFIG = {
  baseSpeed: 0.0014,
  frameIntervalMs: 50,
  adaptiveSkipThresholdMs: 28,
  minZoomForOpenWaves: 0.9,
  maxZoomDensityCap: 18,
  coastalFoamAlphaMin: 0.06,
  coastalFoamAlphaMax: 0.14,
  coastalFoamWidthPx: 2.2,
  layers: [
    {
      name: 'primary_swell',
      angleDeg: 18,
      spacingX: 52,
      spacingY: 38,
      wavelengthPx: 17,
      amplitudeFactor: 0.16,
      speedMult: 1.0,
      opacity: 0.085,
      color: '#7dd3fc',
      lineWidthPx: 0.72,
    },
    {
      name: 'secondary_cross',
      angleDeg: -14,
      spacingX: 68,
      spacingY: 48,
      wavelengthPx: 13,
      amplitudeFactor: 0.13,
      speedMult: 0.68,
      opacity: 0.06,
      color: '#38bdf8',
      lineWidthPx: 0.55,
    },
    {
      name: 'deep_crest',
      angleDeg: 6,
      spacingX: 92,
      spacingY: 64,
      wavelengthPx: 22,
      amplitudeFactor: 0.11,
      speedMult: 0.42,
      opacity: 0.11,
      color: '#bae6fd',
      lineWidthPx: 0.85,
    },
  ],
} as const;

export type EditLabelTarget =
  | { kind: 'country'; id: string }
  | { kind: 'province'; id: number }
  | null;

interface Props {
  state: GameState;
  mapData: WorldMapRaw;
  mapMode: MapMode;
  selectedProvinceId: number | null;
  selectedCountryId: string | null;
  selectedArmyIds: string[];
  armyMoveTargetMode?: boolean;
  airStrikeTargetMode?: boolean;
  armyInspectorOpen?: boolean;
  peaceMapPickMode?: boolean;
  peacePickEnemyIds?: string[];
  peaceSelectedProvinceIds?: number[];
  sensitivity: number;
  fontScale?: number;
  lang?: Language;
  armyDisplayMode?: GameSettings['armyDisplayMode'];
  armySymbolStyle?: GameSettings['armySymbolStyle'];
  lowSpecMode: boolean;
  waveAnimationEnabled?: boolean;
  showAgreementsOnMap?: boolean;
  showArmedGroupsOverlay?: boolean;
  highlightedRelationsCountryId?: string | null;
  rightPanelOpen?: boolean;
  focusProvinceRequest?: { id: number; seq: number } | null;
  focusCountryRequest?: { iso3: string; seq: number } | null;
  labelEditorActive?: boolean;
  labelEditorFilter?: 'both' | 'countries' | 'provinces';
  countryLabelOverrides?: Record<string, { x: number; y: number }>;
  provinceLabelOverrides?: Record<number, { x: number; y: number }>;
  selectedEditLabel?: EditLabelTarget;
  onSelectProvince: (provinceId: number | null) => void;
  onSelectCountry: (countryId: string | null) => void;
  onSelectArmies: (armyIds: string[], armMoveMode?: boolean) => void;
  onMoveArmyOrder: (armyId: string, targetProvinceId: number) => void;
  onAirStrikeOrder?: (targetProvinceId: number) => void;
  onTogglePeaceProvince?: (provinceId: number) => void;
  onOpenWarScreen?: (warId: string) => void;
  onOpenPeace?: (warId: string) => void;
  onCancelArmyMoveTargetMode?: () => void;
  onToggleArmyInspector?: () => void;
  onOpenClashBattle?: (battleId: string) => void;
  onSelectEditLabel?: (target: EditLabelTarget) => void;
  onMoveEditLabel?: (target: NonNullable<EditLabelTarget>, x: number, y: number) => void;
}

// Provinces & terrain reliefs appear when zoomed in; deep zoom reaches inside every province
const PROVINCE_DETAIL_ZOOM = 7.0;
const MAX_MAP_ZOOM = 50;

const RESOURCE_COLORS: Record<string, string> = {
  oil: '#18181b',
  gold: '#eab308',
  silver: '#cbd5e1',
  food: '#22c55e',
  iron: '#64748b',
  coal: '#334155',
  timber: '#15803d',
  uranium: '#84cc16',
  lithium: '#06b6d4',
  industry: '#3b82f6',
};

const TERRAIN_COLORS: Record<string, string> = {
  plains: '#4d7c0f',
  coastal: '#0284c7',
  mountain: '#6b635b',
  urban: '#6366f1',
  forest: '#166534',
  desert: '#d97706',
};

const RELIGION_COLORS: Record<string, string> = {
  islam: '#10b981',
  christianity: '#3b82f6',
  hinduism: '#f97316',
  buddhism: '#eab308',
  judaism: '#06b6d4',
  sikhism: '#f59e0b',
  chinese_trad: '#ef4444',
  shinto: '#ec4899',
  african_trad: '#84cc16',
  ethnic: '#a855f7',
};

function blendHexColors(baseHex: string, tintHex: string, tintAlpha: number): string {
  const parse = (hex: string): [number, number, number] | null => {
    const clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16),
      ];
    }
    if (clean.length === 6) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    }
    return null;
  };
  const b = parse(baseHex) || [22, 32, 50];
  const t = parse(tintHex);
  if (!t || Number.isNaN(t[0])) return baseHex;
  const r = Math.round(b[0] * (1 - tintAlpha) + t[0] * tintAlpha);
  const g = Math.round(b[1] * (1 - tintAlpha) + t[1] * tintAlpha);
  const bl = Math.round(b[2] * (1 - tintAlpha) + t[2] * tintAlpha);
  return `rgb(${r}, ${g}, ${bl})`;
}

type BBox = [number, number, number, number];

function computeRingsBBox(rings: number[][][]): BBox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY];
}

function computePolyBBox(poly: number[][]): BBox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function pointInRing(px: number, py: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInRings(px: number, py: number, rings: number[][][] | undefined): boolean {
  if (!rings) return false;
  for (const ring of rings) {
    if (pointInRing(px, py, ring)) return true;
  }
  return false;
}

function splitAntimeridianRing(ring: number[][]): number[][][] {
  let minX = Infinity;
  let maxX = -Infinity;
  for (const [x] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }
  if (maxX - minX <= 700) return [ring];
  const east = ring.filter(([x]) => x >= 900);
  const west = ring.filter(([x]) => x < 900);
  const out: number[][][] = [];
  if (east.length >= 3) out.push(east);
  if (west.length >= 3) out.push(west);
  return out.length > 0 ? out : [ring];
}

function computeRingArea(ring: number[][]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return Math.abs(a * 0.5);
}

function distToRingEdges(px: number, py: number, ring: number[][]): number {
  let minD2 = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j];
    const [bx, by] = ring[i];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const d2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

const occupationPatternCache = new Map<string, CanvasPattern | null>();

function getOccupationPattern(ctx: CanvasRenderingContext2D, color: string): CanvasPattern | null {
  if (occupationPatternCache.has(color)) return occupationPatternCache.get(color) || null;
  const off = document.createElement('canvas');
  off.width = 10;
  off.height = 10;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.strokeStyle = color;
  octx.globalAlpha = 0.65;
  octx.lineWidth = 2.4;
  octx.beginPath();
  octx.moveTo(-2, 10);
  octx.lineTo(10, -2);
  octx.moveTo(0, 12);
  octx.lineTo(12, 0);
  octx.stroke();
  const pat = ctx.createPattern(off, 'repeat');
  occupationPatternCache.set(color, pat);
  return pat;
}

function drawUnitTypeGlyph(
  ctx: CanvasRenderingContext2D,
  unitType: UnitType,
  cx: number,
  cy: number,
  s: number
) {
  ctx.strokeStyle = '#f8fafc';
  ctx.fillStyle = '#f8fafc';
  ctx.lineWidth = Math.max(0.5, s * 0.2);

  if (unitType === 'infantry' || unitType === 'mg_infantry') {
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s * 0.65);
    ctx.lineTo(cx + s, cy + s * 0.65);
    ctx.moveTo(cx + s, cy - s * 0.65);
    ctx.lineTo(cx - s, cy + s * 0.65);
    ctx.stroke();
  } else if (unitType === 'mechanized') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.05, s * 0.55, 0, 0, Math.PI * 2);
    ctx.moveTo(cx - s * 0.72, cy - s * 0.42);
    ctx.lineTo(cx + s * 0.72, cy + s * 0.42);
    ctx.moveTo(cx + s * 0.72, cy - s * 0.42);
    ctx.lineTo(cx - s * 0.72, cy + s * 0.42);
    ctx.stroke();
  } else if (unitType === 'armor') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.05, s * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (unitType === 'artillery') {
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (unitType === 'submarine') {
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.15, s * 1.0, s * 0.34, 0, 0, Math.PI * 2);
    ctx.moveTo(cx, cy - s * 0.15);
    ctx.lineTo(cx, cy - s * 0.68);
    ctx.lineTo(cx + s * 0.36, cy - s * 0.68);
    ctx.stroke();
  } else if (isNavalUnit(unitType)) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.75);
    ctx.lineTo(cx, cy + s * 0.65);
    ctx.moveTo(cx - s * 0.7, cy + s * 0.25);
    ctx.quadraticCurveTo(cx, cy + s * 0.9, cx + s * 0.7, cy + s * 0.25);
    ctx.stroke();
  } else if (unitType === 'helicopter') {
    ctx.beginPath();
    ctx.moveTo(cx - s * 1.0, cy - s * 0.45);
    ctx.lineTo(cx + s * 1.0, cy - s * 0.45);
    ctx.moveTo(cx, cy - s * 0.45);
    ctx.lineTo(cx, cy + s * 0.1);
    ctx.ellipse(cx, cy + s * 0.2, s * 0.65, s * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isAirUnit(unitType) || unitType === 'paratrooper') {
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s * 0.3);
    ctx.lineTo(cx, cy + s * 0.35);
    ctx.lineTo(cx + s, cy - s * 0.3);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.7);
    ctx.lineTo(cx + s * 0.7, cy);
    ctx.lineTo(cx, cy + s * 0.7);
    ctx.lineTo(cx - s * 0.7, cy);
    ctx.closePath();
    ctx.stroke();
  }
}

type AllegianceKind = 'player' | 'ally' | 'enemy' | 'neutral' | 'fog';
const NATO_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();

function getCachedArmySprite(
  unitType: UnitType | 'fog_unknown',
  allegiance: AllegianceKind,
  style: 'nato' | 'badge',
  isSelected: boolean
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${unitType}|${allegiance}|${style}|${isSelected ? 1 : 0}`;
  const cached = NATO_SPRITE_CACHE.get(key);
  if (cached) return cached;

  const w = 44;
  const h = 30;
  const can = document.createElement('canvas');
  can.width = w;
  can.height = h;
  const sctx = can.getContext('2d');
  if (!sctx) return null;

  const palette: Record<AllegianceKind, { fill: string; border: string; accent: string }> = {
    player: { fill: '#1d4ed8', border: '#93c5fd', accent: '#ffffff' },
    ally: { fill: '#047857', border: '#6ee7b7', accent: '#ffffff' },
    enemy: { fill: '#b91c1c', border: '#fca5a5', accent: '#ffffff' },
    neutral: { fill: '#334155', border: '#cbd5e1', accent: '#e2e8f0' },
    fog: { fill: '#1e293b', border: '#f59e0b', accent: '#fbbf24' },
  };
  const pal = palette[allegiance];

  // Outer tactical frame
  sctx.fillStyle = pal.fill;
  sctx.strokeStyle = isSelected ? '#facc15' : pal.border;
  sctx.lineWidth = isSelected ? 3 : style === 'nato' ? 2.2 : 1.6;
  sctx.beginPath();
  if (style === 'nato') {
    sctx.rect(4, 3, w - 8, h - 6);
  } else {
    sctx.roundRect(4, 3, w - 8, h - 6, 6);
  }
  sctx.fill();
  sctx.stroke();

  if (unitType === 'fog_unknown') {
    sctx.fillStyle = pal.accent;
    sctx.font = 'bold 17px "JetBrains Mono", monospace';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('?', w / 2, h / 2 + 1);
  } else {
    drawUnitTypeGlyph(sctx, unitType, w / 2, h / 2, 7.2);
  }

  if (NATO_SPRITE_CACHE.size > 160) {
    NATO_SPRITE_CACHE.clear();
  }
  NATO_SPRITE_CACHE.set(key, can);
  return can;
}

function drawRouteArrowhead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size: number,
  color: string
) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - size * Math.cos(ang - 0.5), y2 - size * Math.sin(ang - 0.5));
  ctx.lineTo(x2 - size * Math.cos(ang + 0.5), y2 - size * Math.sin(ang + 0.5));
  ctx.closePath();
  ctx.fill();
}

function computeCountryLabelAnchor(
  rings: number[][][],
  provs: { cx: number; cy: number }[]
): { center: [number, number]; labelW: number; labelR: number } {
  let bestRing = rings[0];
  let bestBBox: BBox = computePolyBBox(bestRing);
  let bestScore = -1;

  for (const r of rings) {
    const bb = computePolyBBox(r);
    const area = computeRingArea(r);
    let provHits = 0;
    for (const p of provs) {
      if (p.cx >= bb[0] && p.cx <= bb[2] && p.cy >= bb[1] && p.cy <= bb[3] && pointInRing(p.cx, p.cy, r)) {
        provHits++;
      }
    }
    const score = (provHits > 0 ? 1e9 : 0) + area * (1 + provHits * 0.15);
    if (score > bestScore) {
      bestScore = score;
      bestRing = r;
      bestBBox = bb;
    }
  }

  const [minX, minY, maxX, maxY] = bestBBox;
  const w = maxX - minX;
  const h = maxY - minY;
  const stride = Math.max(1, Math.floor(bestRing.length / 180));
  const simRing = stride > 1 ? bestRing.filter((_, idx) => idx % stride === 0) : bestRing;

  let bestX = (minX + maxX) / 2;
  let bestY = (minY + maxY) / 2;
  let bestD = -1;
  const N = 9;

  for (let ix = 0; ix < N; ix++) {
    for (let iy = 0; iy < N; iy++) {
      const px = minX + (w * (ix + 0.5)) / N;
      const py = minY + (h * (iy + 0.5)) / N;
      if (!pointInRing(px, py, simRing)) continue;
      const d = distToRingEdges(px, py, simRing);
      if (d > bestD) {
        bestD = d;
        bestX = px;
        bestY = py;
      }
    }
  }

  let stepX = w / N;
  let stepY = h / N;
  for (let iter = 0; iter < 2 && bestD >= 0; iter++) {
    stepX *= 0.45;
    stepY *= 0.45;
    const cx = bestX;
    const cy = bestY;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const px = cx + dx * stepX;
        const py = cy + dy * stepY;
        if (!pointInRing(px, py, simRing)) continue;
        const d = distToRingEdges(px, py, simRing);
        if (d > bestD) {
          bestD = d;
          bestX = px;
          bestY = py;
        }
      }
    }
  }

  if (bestD < 0) {
    for (const p of provs) {
      if (p.cx >= minX && p.cx <= maxX && p.cy >= minY && p.cy <= maxY && pointInRing(p.cx, p.cy, bestRing)) {
        bestX = p.cx;
        bestY = p.cy;
        bestD = Math.min(w, h) * 0.25;
        break;
      }
    }
  }

  return {
    center: [bestX, bestY],
    labelW: w,
    labelR: Math.max(bestD, Math.min(w, h) * 0.18),
  };
}

interface MountainReliefCache {
  allPath: Path2D;
  sunEdgesPath: Path2D;
  shadowEdgesPath: Path2D;
  crestTiers: Array<{ path: Path2D; strokeW: number; offset: number }>;
}

function drawEmbossedMountainRelief(
  ctx: CanvasRenderingContext2D,
  relief: MountainReliefCache | undefined,
  px: (cssPx: number) => number,
  isTerrainMode: boolean,
  isCloseUp: boolean
) {
  if (!relief) return;
  const shadowOff = px(isCloseUp ? 1.25 : 1.55);

  // 1. Soft multi-pass South-East ambient shadow falloff (feathered cartographic relief)
  ctx.save();
  ctx.translate(shadowOff, shadowOff);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = isTerrainMode ? 'rgba(2, 6, 23, 0.14)' : 'rgba(2, 6, 23, 0.11)';
  ctx.lineWidth = px(isCloseUp ? 6.4 : 7.2);
  ctx.stroke(relief.shadowEdgesPath);
  ctx.strokeStyle = isTerrainMode ? 'rgba(2, 6, 23, 0.24)' : 'rgba(2, 6, 23, 0.18)';
  ctx.lineWidth = px(isCloseUp ? 3.8 : 4.2);
  ctx.stroke(relief.shadowEdgesPath);
  ctx.strokeStyle = isTerrainMode ? 'rgba(2, 6, 23, 0.36)' : 'rgba(2, 6, 23, 0.28)';
  ctx.lineWidth = px(isCloseUp ? 1.8 : 2.1);
  ctx.stroke(relief.shadowEdgesPath);
  ctx.restore();

  // 2. Clipped sculpted highland plateau, smooth hillshade crests & subtle sunlit NW rim
  ctx.save();
  ctx.clip(relief.allPath);

  ctx.fillStyle = isTerrainMode ? 'rgba(214, 211, 209, 0.14)' : 'rgba(203, 213, 225, 0.065)';
  ctx.fill(relief.allPath);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const crestLightAlpha = isTerrainMode ? 0.16 : 0.105;
  const crestDarkAlpha = isTerrainMode ? 0.24 : 0.165;
  for (const tier of relief.crestTiers) {
    // Broad soft slope shadow on SE side
    ctx.save();
    ctx.translate(tier.offset * 1.15, tier.offset * 1.15);
    ctx.strokeStyle = `rgba(15, 23, 42, ${crestDarkAlpha * 0.6})`;
    ctx.lineWidth = tier.strokeW * 1.8;
    ctx.stroke(tier.path);
    ctx.restore();

    // Inner SE shadow core
    ctx.save();
    ctx.translate(tier.offset * 0.72, tier.offset * 0.72);
    ctx.strokeStyle = `rgba(2, 6, 23, ${crestDarkAlpha})`;
    ctx.lineWidth = tier.strokeW * 1.05;
    ctx.stroke(tier.path);
    ctx.restore();

    // Soft NW sunlit ridge crest
    ctx.save();
    ctx.translate(-tier.offset * 0.7, -tier.offset * 0.7);
    ctx.strokeStyle = `rgba(248, 250, 252, ${crestLightAlpha})`;
    ctx.lineWidth = tier.strokeW * 0.92;
    ctx.stroke(tier.path);
    ctx.restore();
  }

  // Gentle NW illuminated rim (no harsh stark line)
  ctx.strokeStyle = isTerrainMode ? 'rgba(248, 250, 252, 0.15)' : 'rgba(241, 245, 249, 0.10)';
  ctx.lineWidth = px(isCloseUp ? 3.8 : 4.2);
  ctx.stroke(relief.sunEdgesPath);

  ctx.strokeStyle = isTerrainMode ? 'rgba(255, 255, 255, 0.24)' : 'rgba(248, 250, 252, 0.17)';
  ctx.lineWidth = px(isCloseUp ? 1.2 : 1.4);
  ctx.stroke(relief.sunEdgesPath);

  ctx.strokeStyle = isTerrainMode ? 'rgba(15, 23, 42, 0.34)' : 'rgba(2, 6, 23, 0.26)';
  ctx.lineWidth = px(isCloseUp ? 2.2 : 2.5);
  ctx.stroke(relief.shadowEdgesPath);

  ctx.restore();
}

function drawForestCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
) {
  const drawPine = (px: number, py: number, s: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.1);
    ctx.lineTo(px - s * 0.68, py + s * 0.48);
    ctx.lineTo(px + s * 0.68, py + s * 0.48);
    ctx.closePath();
    ctx.fill();
  };
  drawPine(cx - size * 0.55, cy + size * 0.18, size * 0.72, 'rgba(20, 83, 45, 0.65)');
  drawPine(cx + size * 0.58, cy + size * 0.2, size * 0.68, 'rgba(22, 101, 52, 0.65)');
  drawPine(cx, cy - size * 0.08, size * 0.85, 'rgba(21, 128, 61, 0.72)');
}

function drawDesertDunes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
) {
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.48)';
  ctx.lineWidth = Math.max(0.24, size * 0.16);
  ctx.beginPath();
  ctx.moveTo(cx - size * 1.15, cy - size * 0.15);
  ctx.quadraticCurveTo(cx - size * 0.35, cy - size * 0.65, cx + size * 0.45, cy - size * 0.15);
  ctx.moveTo(cx - size * 0.55, cy + size * 0.35);
  ctx.quadraticCurveTo(cx + size * 0.25, cy - size * 0.12, cx + size * 1.05, cy + size * 0.35);
  ctx.stroke();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerR);
  ctx.closePath();
}

export const WorldMapCanvas: React.FC<Props> = ({
  state,
  mapData,
  mapMode,
  selectedProvinceId,
  selectedCountryId,
  selectedArmyIds,
  armyMoveTargetMode = false,
  airStrikeTargetMode = false,
  armyInspectorOpen = false,
  peaceMapPickMode = false,
  peacePickEnemyIds,
  peaceSelectedProvinceIds,
  sensitivity,
  fontScale = 1.0,
  lang = 'tr',
  armyDisplayMode = 'detailed',
  armySymbolStyle = 'nato',
  lowSpecMode,
  waveAnimationEnabled = true,
  showAgreementsOnMap = false,
  showArmedGroupsOverlay = true,
  highlightedRelationsCountryId = null,
  rightPanelOpen = false,
  focusProvinceRequest,
  focusCountryRequest,
  labelEditorActive = false,
  labelEditorFilter = 'both',
  countryLabelOverrides,
  provinceLabelOverrides,
  selectedEditLabel,
  onSelectProvince,
  onSelectCountry,
  onSelectArmies,
  onMoveArmyOrder,
  onAirStrikeOrder,
  onTogglePeaceProvince,
  onOpenWarScreen,
  onOpenPeace,
  onCancelArmyMoveTargetMode,
  onToggleArmyInspector,
  onOpenClashBattle,
  onSelectEditLabel,
  onMoveEditLabel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const [hoveredProv, setHoveredProv] = useState<Province | null>(null);
  const hoveredProvRef = useRef<Province | null>(null);
  const [boxSelect, setBoxSelect] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [zoomLabel, setZoomLabel] = useState<{ zoom: number; detailOn: boolean }>({ zoom: 3.0, detailOn: false });
  const [isDraggingLabel, setIsDraggingLabel] = useState(false);

  const camRef = useRef({ x: 1100, y: 500, zoom: 3.0 });
  const rafRef = useRef<number | null>(null);
  const wavePhaseRef = useRef<number>(0);
  const hatchPatternRef = useRef<CanvasPattern | null>(null);

  const dragLabelRef = useRef<{
    kind: 'country' | 'province';
    id: string | number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);

  const visibleLabelBoxesRef = useRef<
    Array<
      | { kind: 'country'; id: string; x: number; y: number; hw: number; hh: number }
      | { kind: 'province'; id: number; x: number; y: number; hw: number; hh: number }
    >
  >([]);

  const visibleArmyBoxesRef = useRef<
    Array<{ provId: number; x: number; y: number; hw: number; hh: number; isNaval?: boolean; unitId?: string }>
  >([]);

  const visibleArmyDetailBoxesRef = useRef<
    Array<{ provId: number; x: number; y: number; hw: number; hh: number }>
  >([]);

  const visibleBattleBoxesRef = useRef<
    Array<{ battleId: string; provId: number; x: number; y: number; hw: number; hh: number }>
  >([]);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    camX: number;
    camY: number;
    shift: boolean;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
    shift: false,
  });
  const pinchDistRef = useRef<number | null>(null);

  // Build Path2D, BBox & Pole-of-Inaccessibility label anchors ONCE per map load (never rebuilt on game day ticks!)
  const vectorCache = useMemo(() => {
    const vcStart = performance.now();
    const provGeo: Record<number, { path: Path2D; bbox: BBox; rings: number[][][] }> = {};
    const provIdsByCore: Record<string, number[]> = {};
    const provPtsByCore: Record<string, { cx: number; cy: number }[]> = {};
    const capitalIds: number[] = [];
    const straitIds: number[] = [];
    const damIds: number[] = [];
    const mountainIds: number[] = [];
    const forestIds: number[] = [];
    const desertIds: number[] = [];

    for (const p of mapData.provinces) {
      if (!provIdsByCore[p.core]) {
        provIdsByCore[p.core] = [];
        provPtsByCore[p.core] = [];
      }
      provIdsByCore[p.core].push(p.id);
      provPtsByCore[p.core].push({ cx: p.cx, cy: p.cy });
      if (p.isCapital) capitalIds.push(p.id);
      if (p.strait) straitIds.push(p.id);
      if (p.riverRole) damIds.push(p.id);
      if (p.terrain === 'mountain') mountainIds.push(p.id);
      else if (p.terrain === 'forest') forestIds.push(p.id);
      else if (p.terrain === 'desert') desertIds.push(p.id);

      const provRings = p.polys && p.polys.length > 0 ? p.polys : [p.poly];
      const path = new Path2D();
      for (const ring of provRings) {
        ring.forEach(([x, y], idx) => {
          if (idx === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        });
        path.closePath();
      }
      provGeo[p.id] = { path, bbox: computeRingsBBox(provRings), rings: provRings };
    }

    const r2 = (n: number) => Math.round(n * 100);
    const provById: Record<number, (typeof mapData.provinces)[number]> = {};
    for (const p of mapData.provinces) provById[p.id] = p;

    const provMeshByCore: Record<string, Path2D> = {};
    const provEdgesByCore: Record<
      string,
      Array<{ ax: number; ay: number; bx: number; by: number; p1: number; p2: number | null }>
    > = {};
    for (const [iso3, pids] of Object.entries(provIdsByCore)) {
      const edgeMap = new Map<
        string,
        { ax: number; ay: number; bx: number; by: number; p1: number; p2: number | null; count: number }
      >();
      for (const pid of pids) {
        const p = provById[pid];
        if (!p) continue;
        const provRings = p.polys && p.polys.length > 0 ? p.polys : [p.poly];
        for (const ring of provRings) {
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i];
            const b = ring[(i + 1) % ring.length];
            const ka = `${r2(a[0])},${r2(a[1])}`;
            const kb = `${r2(b[0])},${r2(b[1])}`;
            if (ka === kb) continue;
            const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
            const existing = edgeMap.get(key);
            if (existing) {
              existing.count += 1;
              if (existing.p1 !== pid && existing.p2 === null) {
                existing.p2 = pid;
              }
            } else {
              edgeMap.set(key, { ax: a[0], ay: a[1], bx: b[0], by: b[1], p1: pid, p2: null, count: 1 });
            }
          }
        }
      }
      const meshPath = new Path2D();
      const coreEdges: Array<{ ax: number; ay: number; bx: number; by: number; p1: number; p2: number | null }> = [];
      for (const e of edgeMap.values()) {
        coreEdges.push({ ax: e.ax, ay: e.ay, bx: e.bx, by: e.by, p1: e.p1, p2: e.p2 });
        if (e.count >= 2) {
          meshPath.moveTo(e.ax, e.ay);
          meshPath.lineTo(e.bx, e.by);
        }
      }
      provMeshByCore[iso3] = meshPath;
      provEdgesByCore[iso3] = coreEdges;
    }

    const countryEntries: {
      iso3: string;
      path: Path2D;
      provMeshPath: Path2D;
      bbox: BBox;
      center: [number, number];
      autoCenter: [number, number];
      labelW: number;
      labelR: number;
      rings: number[][][];
    }[] = [];
    const countryGeo: Record<
      string,
      {
        path: Path2D;
        provMeshPath: Path2D;
        bbox: BBox;
        center: [number, number];
        autoCenter: [number, number];
        labelW: number;
        labelR: number;
        rings: number[][][];
      }
    > = {};

    for (const [iso3, rawRings] of Object.entries(mapData.countryPolygons)) {
      const rings: number[][][] = [];
      for (const rr of rawRings) {
        for (const sr of splitAntimeridianRing(rr)) {
          rings.push(sr);
        }
      }
      const path = new Path2D();
      for (const ring of rings) {
        ring.forEach(([x, y], idx) => {
          if (idx === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        });
        path.closePath();
      }
      const bbox = computeRingsBBox(rings);
      const anchor = computeCountryLabelAnchor(rings, provPtsByCore[iso3] || []);
      const meta = mapData.countries.find((mc) => mc.iso3 === iso3);
      const entry = {
        iso3,
        path,
        provMeshPath: provMeshByCore[iso3] || new Path2D(),
        bbox,
        center: [meta?.labelX ?? anchor.center[0], meta?.labelY ?? anchor.center[1]] as [number, number],
        autoCenter: anchor.center,
        labelW: anchor.labelW,
        labelR: anchor.labelR,
        rings,
      };
      countryGeo[iso3] = entry;
      countryEntries.push(entry);
    }

    // Precompute offshore sea & navigable lake coordinates for coastal/port/strait provinces so naval units sit on water, never on land
    const seaAnchorStart = performance.now();
    const provSeaAnchor: Record<number, { x: number; y: number }> = {};
    const isInsideAnyLand = (wx: number, wy: number) => {
      for (const cg of countryEntries) {
        const [bx1, by1, bx2, by2] = cg.bbox;
        if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
        if (pointInRings(wx, wy, cg.rings)) return true;
      }
      return false;
    };

    const radii = [4.5, 8, 12, 17, 23, 30, 39, 50, 63, 78, 96, 118, 145];
    for (const p of mapData.provinces) {
      const isSea = p.terrain === 'coastal' || Boolean(p.strait);
      if (isSea) {
        let found: { x: number; y: number } | null = null;
        for (const r of radii) {
          for (let k = 0; k < 24; k++) {
            const ang = (k * Math.PI) / 12;
            const tx = Math.max(4, Math.min(mapData.width - 4, p.cx + Math.cos(ang) * r));
            const ty = Math.max(4, Math.min(mapData.height - 4, p.cy + Math.sin(ang) * r));
            if (!isInsideAnyLand(tx, ty)) {
              found = { x: tx, y: ty };
              break;
            }
          }
          if (found) break;
        }
        if (!found) {
          const rings = p.polys && p.polys.length > 0 ? p.polys : p.poly ? [p.poly] : [];
          outer: for (const ring of rings) {
            const step = Math.max(1, Math.floor(ring.length / 18));
            for (let i = 0; i < ring.length; i += step) {
              const vx = ring[i][0];
              const vy = ring[i][1];
              const dx = vx - p.cx;
              const dy = vy - p.cy;
              const len = Math.hypot(dx, dy) || 1;
              for (const push of [3.5, 7, 12, 20]) {
                const tx = Math.max(4, Math.min(mapData.width - 4, vx + (dx / len) * push));
                const ty = Math.max(4, Math.min(mapData.height - 4, vy + (dy / len) * push));
                if (!isInsideAnyLand(tx, ty)) {
                  found = { x: tx, y: ty };
                  break outer;
                }
              }
            }
          }
        }
        if (found) {
          provSeaAnchor[p.id] = found;
        }
      } else if ((p as { lakeNearId?: string }).lakeNearId) {
        const lakeId = (p as { lakeNearId?: string }).lakeNearId;
        const lake = WORLD_LAKES.find((l) => l.id === lakeId && l.allowsLakesidePort);
        if (lake) {
          let chosen = { x: lake.cx, y: lake.cy };
          for (const frac of [0.35, 0.5, 0.65, 0.8, 0.92]) {
            const sx = p.cx + (lake.cx - p.cx) * frac;
            const sy = p.cy + (lake.cy - p.cy) * frac;
            if (lake.poly.length >= 3 && pointInPolygonRing(sx, sy, lake.poly as number[][])) {
              chosen = { x: sx, y: sy };
              break;
            }
          }
          provSeaAnchor[p.id] = chosen;
        }
      }
    }
    recordPerfSample('map', 'vectorCache.provSeaAnchor', performance.now() - seaAnchorStart);

    // Build unified 2.5D Embossed Mountain Relief geometry (continuous mountain ranges, zero icons)
    const mountainAllPath = new Path2D();
    const mountainEdgeMap = new Map<
      string,
      { ax: number; ay: number; bx: number; by: number; cx: number; cy: number; count: number }
    >();
    const crestSmall = new Path2D();
    const crestMedium = new Path2D();
    const crestLarge = new Path2D();

    for (const pid of mountainIds) {
      const p = provById[pid];
      const pGeo = provGeo[pid];
      if (!p || !pGeo) continue;
      mountainAllPath.addPath(pGeo.path);

      const provRings = p.polys && p.polys.length > 0 ? p.polys : [p.poly];
      for (const ring of provRings) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const b = ring[(i + 1) % ring.length];
          const ka = `${r2(a[0])},${r2(a[1])}`;
          const kb = `${r2(b[0])},${r2(b[1])}`;
          if (ka === kb) continue;
          const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          const existing = mountainEdgeMap.get(key);
          if (existing) {
            existing.count += 1;
          } else {
            mountainEdgeMap.set(key, {
              ax: a[0],
              ay: a[1],
              bx: b[0],
              by: b[1],
              cx: p.cx,
              cy: p.cy,
              count: 1,
            });
          }
        }
      }

      const [bx1, by1, bx2, by2] = pGeo.bbox;
      const bw = bx2 - bx1;
      const bh = by2 - by1;
      const span = Math.min(bw, bh);
      if (span >= 1.2) {
        const targetPath = span < 6 ? crestSmall : span < 15 ? crestMedium : crestLarge;
        const hash = ((pid * 2654435761) >>> 0) % 1000;
        const baseAng =
          bw >= bh * 1.15
            ? ((hash % 40) - 20) * (Math.PI / 180)
            : bh >= bw * 1.15
            ? Math.PI / 2 + ((hash % 40) - 20) * (Math.PI / 180)
            : ((hash % 120) - 60) * (Math.PI / 180);
        const halfLen = Math.max(bw, bh) * 0.24;
        const dx = Math.cos(baseAng) * halfLen;
        const dy = Math.sin(baseAng) * halfLen;
        const pxN = -Math.sin(baseAng) * span * 0.14;
        const pyN = Math.cos(baseAng) * span * 0.14;

        targetPath.moveTo(p.cx - dx, p.cy - dy);
        targetPath.quadraticCurveTo(
          p.cx - dx * 0.35 + pxN,
          p.cy - dy * 0.35 + pyN,
          p.cx,
          p.cy
        );
        targetPath.quadraticCurveTo(
          p.cx + dx * 0.35 - pxN,
          p.cy + dy * 0.35 - pyN,
          p.cx + dx,
          p.cy + dy
        );
        // Secondary organic foothills spur branching off the main spine
        if (span >= 4.2) {
          const spurAng = baseAng + ((hash % 2 === 0 ? 1 : -1) * Math.PI) / 3.2;
          const sLen = span * 0.28;
          targetPath.moveTo(p.cx - dx * 0.18, p.cy - dy * 0.18);
          targetPath.quadraticCurveTo(
            p.cx + Math.cos(spurAng) * sLen * 0.5,
            p.cy + Math.sin(spurAng) * sLen * 0.5,
            p.cx + Math.cos(spurAng) * sLen,
            p.cy + Math.sin(spurAng) * sLen
          );
        }
      }
    }

    const mountainSunEdgesPath = new Path2D();
    const mountainShadowEdgesPath = new Path2D();
    for (const e of mountainEdgeMap.values()) {
      if (e.count >= 2) continue;
      const dx = e.bx - e.ax;
      const dy = e.by - e.ay;
      const len = Math.hypot(dx, dy);
      if (len < 0.001) continue;
      let nx = -dy / len;
      let ny = dx / len;
      const mx = (e.ax + e.bx) * 0.5;
      const my = (e.ay + e.by) * 0.5;
      if ((e.cx - mx) * nx + (e.cy - my) * ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      const lightDot = (nx + ny) * 0.7071;
      if (lightDot > 0.08) {
        mountainSunEdgesPath.moveTo(e.ax, e.ay);
        mountainSunEdgesPath.lineTo(e.bx, e.by);
      } else if (lightDot < -0.08) {
        mountainShadowEdgesPath.moveTo(e.ax, e.ay);
        mountainShadowEdgesPath.lineTo(e.bx, e.by);
      }
    }

    const mountainRelief: MountainReliefCache = {
      allPath: mountainAllPath,
      sunEdgesPath: mountainSunEdgesPath,
      shadowEdgesPath: mountainShadowEdgesPath,
      crestTiers: [
        { path: crestSmall, strokeW: 0.75, offset: 0.32 },
        { path: crestMedium, strokeW: 1.55, offset: 0.68 },
        { path: crestLarge, strokeW: 2.85, offset: 1.25 },
      ],
    };

    // Build smooth quadratic-midpoint Bezier Path2D geometry for global lakes, rivers, and canals once
    const buildLakePath = (pts: [number, number][]) => {
      const path = new Path2D();
      if (pts.length >= 3) {
        const last = pts[pts.length - 1];
        const first = pts[0];
        path.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
        for (let i = 0; i < pts.length; i++) {
          const cur = pts[i];
          const nxt = pts[(i + 1) % pts.length];
          path.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) / 2, (cur[1] + nxt[1]) / 2);
        }
        path.closePath();
      }
      return path;
    };

    const lakePaths = WORLD_LAKES.map((lk) => {
      const path = buildLakePath(lk.poly);
      const path2026 = lk.poly2026 ? buildLakePath(lk.poly2026) : null;
      return { ...lk, path, path2026 };
    });

    const buildSmoothLinePath = (points: [number, number][]): { path: Path2D; mid: [number, number] } => {
      const path = new Path2D();
      if (points.length === 0) return { path, mid: [0, 0] };
      path.moveTo(points[0][0], points[0][1]);
      if (points.length === 2) {
        path.lineTo(points[1][0], points[1][1]);
      } else {
        for (let i = 1; i < points.length - 1; i++) {
          const mx = (points[i][0] + points[i + 1][0]) / 2;
          const my = (points[i][1] + points[i + 1][1]) / 2;
          path.quadraticCurveTo(points[i][0], points[i][1], mx, my);
        }
        const last = points[points.length - 1];
        path.lineTo(last[0], last[1]);
      }
      const midPt = points[Math.floor(points.length / 2)] || points[0];
      return { path, mid: midPt };
    };

    const riverPaths = WORLD_RIVERS.map((rv) => {
      const built = buildSmoothLinePath(rv.points);
      return { ...rv, path: built.path, midX: built.mid[0], midY: built.mid[1] };
    });

    const canalPaths = WORLD_CANALS.map((cn) => {
      const built = buildSmoothLinePath(cn.points);
      return { ...cn, path: built.path };
    });

    recordPerfSample('map', 'vectorCache.total', performance.now() - vcStart);
    return {
      countryGeo,
      countryEntries,
      provGeo,
      provIdsByCore,
      provEdgesByCore,
      provSeaAnchor,
      capitalIds,
      straitIds,
      damIds,
      mountainIds,
      mountainRelief,
      forestIds,
      desertIds,
      lakePaths,
      riverPaths,
      canalPaths,
    };
  }, [mapData]);

  // Precompute per-country overview fill, occupied provinces & fast frame render lists (avoids per-frame scans)
  const countryRenderSummary = useMemo(() => {
    const crsStart = performance.now();
    const occupiedByCore: Record<string, Province[]> = {};
    const dominantFillByCore: Record<string, string> = {};
    const playerC = state.countries[state.playerCountryId];
    const playerEnemySet = new Set<string>();
    const warSet = new Set<string>();
    for (const w of Object.values(state.wars)) {
      for (const id of [...w.attackers, ...w.defenders]) warSet.add(id);
      if (w.attackers.includes(state.playerCountryId)) {
        for (const dId of w.defenders) playerEnemySet.add(dId);
      } else if (w.defenders.includes(state.playerCountryId)) {
        for (const aId of w.attackers) playerEnemySet.add(aId);
      }
    }

    for (const [iso3, pids] of Object.entries(vectorCache.provIdsByCore)) {
      const occ: Province[] = [];
      let sumLoyalty = 0;
      let count = 0;
      const c = state.countries[iso3];

      for (const pid of pids) {
        const p = state.provinces[pid];
        if (!p) continue;
        count++;
        sumLoyalty += p.loyalty;
        if (p.owner !== iso3 || Boolean(p.occupiedBy)) occ.push(p);
      }
      if (occ.length > 0) occupiedByCore[iso3] = occ;

      // Fast country fill when zoomed out (< PROVINCE_DETAIL_ZOOM)
      if (mapMode === 'political') {
        if (iso3 === state.playerCountryId) dominantFillByCore[iso3] = '#24354e';
        else if (playerEnemySet.has(iso3)) dominantFillByCore[iso3] = '#2c1720';
        else dominantFillByCore[iso3] = '#1c2536';
      } else if (mapMode === 'war') {
        if (iso3 === state.playerCountryId) dominantFillByCore[iso3] = '#2563eb';
        else {
          const rel = playerC?.relations[iso3];
          dominantFillByCore[iso3] = rel?.atWar
            ? '#dc2626'
            : (rel?.allianceUntilDay || 0) > state.day
            ? '#10b981'
            : '#334155';
        }
      } else if (mapMode === 'alliances') {
        if (iso3 === state.playerCountryId) dominantFillByCore[iso3] = '#f59e0b';
        else {
          const rel = playerC?.relations[iso3];
          dominantFillByCore[iso3] =
            (rel?.allianceUntilDay || 0) > state.day
              ? '#22c55e'
              : (rel?.nonAggressionUntilDay || 0) > state.day
              ? '#06b6d4'
              : rel && rel.score < -30
              ? '#ef4444'
              : '#334155';
        }
      } else if (mapMode === 'loyalty') {
        const avg = count > 0 ? sumLoyalty / count : 70;
        dominantFillByCore[iso3] = avg >= 75 ? '#16a34a' : avg >= 50 ? '#ca8a04' : avg >= 30 ? '#ea580c' : '#dc2626';
      } else if (mapMode === 'religion') {
        dominantFillByCore[iso3] = RELIGION_COLORS[c?.religionId || 'islam'] || '#64748b';
      } else if (mapMode === 'factions') {
        dominantFillByCore[iso3] = '#1e293b';
      } else if (mapMode === 'water') {
        const cDams = Object.values(state.damStates || {}).filter((d) => {
          const dp = state.provinces[d.provinceId];
          return dp && dp.owner === iso3;
        });
        const cStrait = STRATEGIC_STRAITS.find((s) => s.controllerIds.includes(iso3));
        if (cDams.length > 0) {
          const hasClosed = cDams.some((d) => d.flowMode === 'closed');
          const hasRestricted = cDams.some((d) => d.flowMode === 'restricted');
          const hasControl = cDams.some((d) => canControl(state, state.playerCountryId, 'dam', d.damId).izinVar);
          const hasBasinLeverage = cDams.some((d) => {
            const sev = canControl(state, state.playerCountryId, 'dam', d.damId).seviye;
            return sev === 'flow' || sev === 'treaty';
          });
          dominantFillByCore[iso3] = hasClosed
            ? '#dc2626'
            : hasRestricted
            ? '#d97706'
            : hasControl
            ? '#0284c7'
            : hasBasinLeverage
            ? '#0d9488'
            : '#0369a1';
        } else if (cStrait) {
          const sCtrl = canControl(state, state.playerCountryId, 'strait', cStrait.id);
          const sState = state.straitStates?.[cStrait.id];
          dominantFillByCore[iso3] =
            sState?.policy === 'closed' || sState?.blockadedByCountryId
              ? '#e11d48'
              : sCtrl.izinVar
              ? '#0284c7'
              : sCtrl.seviye === 'treaty'
              ? '#06b6d4'
              : '#0e7490';
        } else {
          const hasDownstream = pids.some((pid) => {
            const rr = state.provinces[pid]?.riverRole;
            return Boolean(rr && (rr.endsWith('_down') || rr.endsWith('_mid') || rr.endsWith('_downstream')));
          });
          dominantFillByCore[iso3] = hasDownstream ? '#0f766e' : '#172554';
        }
      } else if (mapMode === 'resources' || mapMode === 'terrain') {
        const counts: Record<string, number> = {};
        let bestKey = '';
        let bestCount = -1;
        for (const pid of pids) {
          const p = state.provinces[pid];
          if (!p) continue;
          const k = mapMode === 'resources' ? p.resource : p.terrain;
          counts[k] = (counts[k] || 0) + 1;
          if (counts[k] > bestCount) {
            bestCount = counts[k];
            bestKey = k;
          }
        }
        dominantFillByCore[iso3] =
          mapMode === 'resources'
            ? RESOURCE_COLORS[bestKey] || '#64748b'
            : TERRAIN_COLORS[bestKey] || '#64748b';
      } else {
        dominantFillByCore[iso3] = '#1c2536';
      }
    }

    const capitalProvIds: number[] = [];
    const airbaseProvIds: number[] = [];
    const damProvIds: number[] = [];
    const siegeProvIds: number[] = [];
    const modifiedCores = new Set<string>();
    const changedOwnerIds = new Set<string>();
    const ownerStats: Record<
      string,
      { sumX: number; sumY: number; count: number; minX: number; maxX: number; minY: number; maxY: number }
    > = {};

    for (const p of Object.values(state.provinces)) {
      if (p.isCapital) capitalProvIds.push(p.id);
      if ((p.buildings?.airbase || 0) > 0) airbaseProvIds.push(p.id);
      if (p.riverRole || (p.buildings?.dam || 0) > 0) damProvIds.push(p.id);
      if (p.occupationProgress && p.occupationProgress > 0) siegeProvIds.push(p.id);
      if (p.owner !== p.core) {
        modifiedCores.add(p.core);
        changedOwnerIds.add(p.core);
        changedOwnerIds.add(p.owner);
      } else if (!vectorCache.countryGeo[p.owner]) {
        changedOwnerIds.add(p.owner);
      }
      const pGeo = vectorCache.provGeo[p.id];
      const [bx1, by1, bx2, by2] = pGeo ? pGeo.bbox : [p.cx - 3, p.cy - 3, p.cx + 3, p.cy + 3];
      const st = ownerStats[p.owner];
      if (!st) {
        ownerStats[p.owner] = {
          sumX: p.cx,
          sumY: p.cy,
          count: 1,
          minX: bx1,
          maxX: bx2,
          minY: by1,
          maxY: by2,
        };
      } else {
        st.sumX += p.cx;
        st.sumY += p.cy;
        st.count += 1;
        if (bx1 < st.minX) st.minX = bx1;
        if (bx2 > st.maxX) st.maxX = bx2;
        if (by1 < st.minY) st.minY = by1;
        if (by2 > st.maxY) st.maxY = by2;
      }
    }

    // Build crisp live split/annexation border paths + per-country dynamic outline/fill paths
    const splitBorderNeutralPath = new Path2D();
    const splitBorderPlayerPath = new Path2D();
    const splitBorderEnemyPath = new Path2D();
    const ownerBorderPathById: Record<string, Path2D> = {};
    const ownerFillPathById: Record<string, Path2D> = {};

    for (const cid of changedOwnerIds) {
      ownerBorderPathById[cid] = new Path2D();
      ownerFillPathById[cid] = new Path2D();
    }

    const provsByChangedOwner: Record<string, Array<{ id: number; owner: string; core: string; bbox: BBox; rings: number[][][] }>> = {};
    const affectedProvs: Array<{ id: number; owner: string; core: string; bbox: BBox; rings: number[][][] }> = [];

    for (const p of Object.values(state.provinces)) {
      const pGeo = vectorCache.provGeo[p.id];
      if (!pGeo) continue;
      if (changedOwnerIds.has(p.owner)) {
        ownerFillPathById[p.owner].addPath(pGeo.path);
        if (!provsByChangedOwner[p.owner]) provsByChangedOwner[p.owner] = [];
        const entry = { id: p.id, owner: p.owner, core: p.core, bbox: pGeo.bbox, rings: pGeo.rings };
        provsByChangedOwner[p.owner].push(entry);
        affectedProvs.push(entry);
      } else if (modifiedCores.has(p.core)) {
        affectedProvs.push({ id: p.id, owner: p.owner, core: p.core, bbox: pGeo.bbox, rings: pGeo.rings });
      }
    }

    // Spatial polygon-probe border extraction: detects 100% of live split/annexation boundaries regardless of map vertex rounding
    for (const pEntry of affectedProvs) {
      const ownerPeers = provsByChangedOwner[pEntry.owner] || [];
      const isModifiedProv = modifiedCores.has(pEntry.core) || changedOwnerIds.has(pEntry.owner);
      if (!isModifiedProv) continue;

      for (const ring of pEntry.rings) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const b = ring[(i + 1) % ring.length];
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const len = Math.hypot(dx, dy);
          if (len < 0.04) continue;

          const mx = (a[0] + b[0]) * 0.5;
          const my = (a[1] + b[1]) * 0.5;
          let nx = -dy / len;
          let ny = dx / len;
          const probeDist = Math.min(0.45, Math.max(0.08, len * 0.25));
          let qx = mx + nx * probeDist;
          let qy = my + ny * probeDist;
          if (pointInRings(qx, qy, pEntry.rings)) {
            nx = -nx;
            ny = -ny;
            qx = mx + nx * probeDist;
            qy = my + ny * probeDist;
            if (pointInRings(qx, qy, pEntry.rings)) continue;
          }

          let sameOwnerNeighbor = false;
          for (const peer of ownerPeers) {
            if (peer.id === pEntry.id) continue;
            const [bx1, by1, bx2, by2] = peer.bbox;
            if (qx < bx1 || qx > bx2 || qy < by1 || qy > by2) continue;
            if (pointInRings(qx, qy, peer.rings)) {
              sameOwnerNeighbor = true;
              break;
            }
          }
          if (sameOwnerNeighbor) continue;

          // External border edge of pEntry.owner
          if (ownerBorderPathById[pEntry.owner]) {
            ownerBorderPathById[pEntry.owner].moveTo(a[0], a[1]);
            ownerBorderPathById[pEntry.owner].lineTo(b[0], b[1]);
          }

          // Check if adjacent side belongs to another country inside an affected/split region
          let adjOwner: string | null = null;
          for (const other of affectedProvs) {
            if (other.owner === pEntry.owner) continue;
            const [bx1, by1, bx2, by2] = other.bbox;
            if (qx < bx1 || qx > bx2 || qy < by1 || qy > by2) continue;
            if (pointInRings(qx, qy, other.rings)) {
              adjOwner = other.owner;
              break;
            }
          }

          if (adjOwner !== null || pEntry.owner !== pEntry.core) {
            const targetPath =
              playerEnemySet.has(pEntry.owner) || (adjOwner && playerEnemySet.has(adjOwner))
                ? splitBorderEnemyPath
                : pEntry.owner === state.playerCountryId || adjOwner === state.playerCountryId
                ? splitBorderPlayerPath
                : splitBorderNeutralPath;
            targetPath.moveTo(a[0], a[1]);
            targetPath.lineTo(b[0], b[1]);
          }
        }
      }
    }

    const dynamicCountryAnchors: Array<{
      id: string;
      label: string;
      x: number;
      y: number;
      labelW: number;
      labelR: number;
    }> = [];
    const modifiedOwnerAnchors: Record<
      string,
      { x: number; y: number; labelW: number; labelR: number; ownedCount: number }
    > = {};

    for (const cid of changedOwnerIds) {
      const st = ownerStats[cid];
      const c = state.countries[cid];
      if (vectorCache.countryGeo[cid]) {
        if (!st || st.count === 0) {
          modifiedOwnerAnchors[cid] = { x: 0, y: 0, labelW: 0, labelR: 0, ownedCount: 0 };
        } else {
          const spanW = Math.max(4, st.maxX - st.minX);
          const spanH = Math.max(4, st.maxY - st.minY);
          modifiedOwnerAnchors[cid] = {
            x: st.sumX / st.count,
            y: st.sumY / st.count,
            labelW: spanW * 0.78,
            labelR: Math.min(spanW, spanH) * 0.28,
            ownedCount: st.count,
          };
        }
      } else if (c && st && st.count > 0) {
        const spanW = Math.max(4, st.maxX - st.minX);
        const spanH = Math.max(4, st.maxY - st.minY);
        dynamicCountryAnchors.push({
          id: cid,
          label: (c.customName || c.nameTR).toUpperCase(),
          x: st.sumX / st.count,
          y: st.sumY / st.count,
          labelW: spanW * 0.78,
          labelR: Math.min(spanW, spanH) * 0.28,
        });
      }
    }

    recordPerfSample('map', 'countryRenderSummary', performance.now() - crsStart, state.speed === 0);
    return {
      occupiedByCore,
      dominantFillByCore,
      playerEnemySet,
      warSet,
      capitalProvIds,
      airbaseProvIds,
      damProvIds,
      siegeProvIds,
      modifiedCores,
      changedOwnerIds,
      splitBorderNeutralPath,
      splitBorderPlayerPath,
      splitBorderEnemyPath,
      ownerBorderPathById,
      ownerFillPathById,
      modifiedOwnerAnchors,
      dynamicCountryAnchors,
    };
  }, [vectorCache, state.provinces, state.countries, state.wars, state.playerCountryId, state.day, state.damStates, state.straitStates, state.agreements, mapMode]);

  const getProvinceFill = useCallback(
    (p: Province): string => {
      const ownerC = state.countries[p.owner];
      const playerC = state.countries[state.playerCountryId];

      if (mapMode === 'political') {
        if (p.owner === state.playerCountryId) return '#24354e';
        if (p.owner.startsWith('REB_')) return '#381e24';
        if (playerC?.relations[p.owner]?.atWar) return '#2c1720';
        if (
          p.owner !== p.core ||
          p.owner.startsWith('CIV_') ||
          p.owner.startsWith('PUP_') ||
          p.owner.startsWith('VS_')
        ) {
          return blendHexColors('#162032', ownerC?.color || '#38bdf8', 0.42);
        }
        return '#1c2536';
      }
      if (mapMode === 'war') {
        if (p.owner === state.playerCountryId) return '#2563eb';
        const rel = playerC?.relations[p.owner];
        if (rel?.atWar) return '#dc2626';
        if ((rel?.allianceUntilDay || 0) > state.day) return '#10b981';
        if (p.owner.startsWith('REB_')) return '#f97316';
        return '#334155';
      }
      if (mapMode === 'resources') return RESOURCE_COLORS[p.resource] || '#64748b';
      if (mapMode === 'loyalty') {
        if (p.loyalty >= 75) return '#16a34a';
        if (p.loyalty >= 50) return '#ca8a04';
        if (p.loyalty >= 30) return '#ea580c';
        return '#dc2626';
      }
      if (mapMode === 'alliances') {
        if (p.owner === state.playerCountryId) return '#f59e0b';
        const rel = playerC?.relations[p.owner];
        if ((rel?.allianceUntilDay || 0) > state.day) return '#22c55e';
        if ((rel?.nonAggressionUntilDay || 0) > state.day) return '#06b6d4';
        if (rel && rel.score < -30) return '#ef4444';
        return '#334155';
      }
      if (mapMode === 'terrain') return TERRAIN_COLORS[p.terrain] || '#64748b';
      if (mapMode === 'religion') return RELIGION_COLORS[p.religionId || ownerC?.religionId || 'islam'] || '#64748b';
      if (mapMode === 'factions') {
        const fac = ownerC?.factions.find((f) => f.strongholdProvinces.includes(p.id));
        if (fac) {
          return fac.archetype === 'religious'
            ? '#10b981'
            : fac.archetype === 'bureaucracy'
            ? '#3b82f6'
            : fac.archetype === 'union'
            ? '#f59e0b'
            : '#ef4444';
        }
        return '#1e293b';
      }
      if (mapMode === 'water') {
        const dam = Object.values(state.damStates || {}).find((d) => d.provinceId === p.id);
        if (dam) {
          const ctrl = canControl(state, state.playerCountryId, 'dam', dam.damId);
          if (dam.flowMode === 'closed') return '#dc2626';
          if (dam.flowMode === 'restricted') return '#d97706';
          if (ctrl.izinVar) return '#0284c7';
          if (ctrl.seviye === 'flow' || ctrl.seviye === 'treaty') return '#0d9488';
          return '#0369a1';
        }
        if (p.strait) {
          const stKey = p.strait === 'bosphorus' ? 'istanbul_canakkale' : p.strait;
          const sDef = STRATEGIC_STRAITS.find((s) => s.id === stKey);
          if (sDef) {
            const stState = state.straitStates?.[sDef.id];
            const sCtrl = canControl(state, state.playerCountryId, 'strait', sDef.id);
            if (stState?.policy === 'closed' || stState?.blockadedByCountryId) return '#e11d48';
            if (sCtrl.izinVar) return '#0284c7';
            if (sCtrl.seviye === 'treaty') return '#06b6d4';
            return '#0e7490';
          }
        }
        const basinInfo = riverRoleToBasin(p.riverRole);
        if (basinInfo && (basinInfo.role === 'down' || basinInfo.role === 'mid')) {
          const upstreamBlocked = Object.values(state.damStates || {}).some(
            (d) => d.riverBasinId === basinInfo.basin && d.upstreamRole === 'up' && d.flowMode !== 'open'
          );
          return upstreamBlocked ? '#b45309' : '#0d9488';
        }
        if (p.terrain === 'desert') return '#452c1e';
        if (p.terrain === 'coastal') return '#1e3a5f';
        return '#172554';
      }
      return '#1c2536';
    },
    [mapMode, state.countries, state.day, state.playerCountryId, state.damStates, state.straitStates, state.agreements]
  );

  const waveThrottleRef = useRef(0);
  const renderRef = useRef({
    state,
    mapData,
    mapMode,
    selectedProvinceId,
    selectedCountryId,
    selectedArmyIds,
    armyInspectorOpen,
    fontScale,
    lang,
    armyDisplayMode,
    armySymbolStyle,
    lowSpecMode,
    waveAnimationEnabled,
    showAgreementsOnMap,
    showArmedGroupsOverlay,
    highlightedRelationsCountryId,
    boxSelect,
    vectorCache,
    countryRenderSummary,
    getProvinceFill,
    labelEditorActive,
    labelEditorFilter,
    countryLabelOverrides,
    provinceLabelOverrides,
    selectedEditLabel,
    peaceMapPickMode,
    peacePickEnemyIds,
    peaceSelectedProvinceIds,
  });
  renderRef.current = {
    state,
    mapData,
    mapMode,
    selectedProvinceId,
    selectedCountryId,
    selectedArmyIds,
    armyInspectorOpen,
    fontScale,
    lang,
    armyDisplayMode,
    armySymbolStyle,
    lowSpecMode,
    waveAnimationEnabled,
    showAgreementsOnMap,
    showArmedGroupsOverlay,
    highlightedRelationsCountryId,
    boxSelect,
    vectorCache,
    countryRenderSummary,
    getProvinceFill,
    labelEditorActive,
    labelEditorFilter,
    countryLabelOverrides,
    provinceLabelOverrides,
    selectedEditLabel,
    peaceMapPickMode,
    peacePickEnemyIds,
    peaceSelectedProvinceIds,
  };

  const drawNow = useCallback(() => {
    const frameStart = performance.now();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const {
      state: curState,
      mapData: curMap,
      mapMode: curMode,
      selectedProvinceId: selId,
      selectedCountryId: selCountryId,
      selectedArmyIds: selArmies,
      armyInspectorOpen: inspectorOpen,
      fontScale: curFontScale = 1.0,
      armyDisplayMode: curArmyDisplayMode = 'detailed',
      armySymbolStyle: curArmySymbolStyle = 'nato',
      lowSpecMode: lowSpec,
      waveAnimationEnabled: curWaveEnabled,
      showAgreementsOnMap: curShowAgreements,
      showArmedGroupsOverlay: curShowArmedGroups,
      highlightedRelationsCountryId: curHighlightedRelCountryId,
      boxSelect: curBox,
      vectorCache: vc,
      countryRenderSummary: summary,
      getProvinceFill: provFill,
      labelEditorActive: edActive,
      labelEditorFilter: edFilter,
      countryLabelOverrides: edCountryOv,
      provinceLabelOverrides: edProvOv,
      selectedEditLabel: edSelected,
      peaceMapPickMode: curPeacePick,
      peacePickEnemyIds: curPeaceEnemies,
      peaceSelectedProvinceIds: curPeaceSelIds,
    } = renderRef.current;

    const dpr = lowSpec ? 1 : Math.min(window.devicePixelRatio || 1, 2.25);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(300, Math.floor(rect.width * dpr));
    const ch = Math.max(200, Math.floor(rect.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;

    ctx.fillStyle = '#060e1b';
    ctx.fillRect(0, 0, cw, ch);

    const { x: camX, y: camY, zoom } = camRef.current;
    const scale = zoom * (cw / 1600);
    const showProvinces = zoom >= PROVINCE_DETAIL_ZOOM;
    const showProvinceBorders = zoom >= PROVINCE_DETAIL_ZOOM;

    const halfW = cw / 2 / scale;
    const halfH = ch / 2 / scale;
    const vMinX = camX - halfW - 15;
    const vMaxX = camX + halfW + 15;
    const vMinY = camY - halfH - 15;
    const vMaxY = camY + halfH + 15;

    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    // Light cartographic sea graticule (only at strategic overview without heavy overhead)
    if (!lowSpec) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
      ctx.lineWidth = 0.65 / scale;
      ctx.beginPath();
      for (let x = 0; x <= curMap.width; x += 180) {
        if (x < vMinX || x > vMaxX) continue;
        ctx.moveTo(x, Math.max(0, vMinY));
        ctx.lineTo(x, Math.min(curMap.height, vMaxY));
      }
      for (let y = 0; y <= curMap.height; y += 140) {
        if (y < vMinY || y > vMaxY) continue;
        ctx.moveTo(Math.max(0, vMinX), y);
        ctx.lineTo(Math.min(curMap.width, vMaxX), y);
      }
      ctx.stroke();
    }

    const px = (cssPx: number) => (cssPx * dpr) / scale;
    const provBorderWidth = px(0.38);
    const coastBorderWidth = px(0.55);
    const hov = hoveredProvRef.current;

    // Layered open-ocean wave swells + pulsing shoreline coastal glow (drawn strictly beneath land fills)
    const wavePhase = wavePhaseRef.current;
    if (!lowSpec && curWaveEnabled && waveThrottleRef.current < 2) {
      const cappedZoom = Math.min(zoom, WAVE_CONFIG.maxZoomDensityCap);
      const zoomRoot = Math.max(0.75, Math.sqrt(cappedZoom));

      if (zoom >= WAVE_CONFIG.minZoomForOpenWaves) {
        const activeLayerCount = waveThrottleRef.current >= 1 ? 1 : WAVE_CONFIG.layers.length;
        ctx.save();
        ctx.lineCap = 'round';
        for (let li = 0; li < activeLayerCount; li++) {
          const layer = WAVE_CONFIG.layers[li];
          const stepX = Math.max(18, layer.spacingX / zoomRoot);
          const stepY = Math.max(14, layer.spacingY / zoomRoot);
          const startGX = Math.max(0, Math.floor(vMinX / stepX) * stepX);
          const endGX = Math.min(curMap.width, vMaxX);
          const startGY = Math.max(0, Math.floor(vMinY / stepY) * stepY);
          const endGY = Math.min(curMap.height, vMaxY);
          const waveLen = Math.min(stepX * 0.44, layer.wavelengthPx / Math.max(0.85, zoomRoot));
          const waveAmp = waveLen * layer.amplitudeFactor;
          const angleRad = (layer.angleDeg * Math.PI) / 180;
          const dirX = Math.cos(angleRad);
          const dirY = Math.sin(angleRad);
          const perpX = -dirY;
          const perpY = dirX;
          const halfLenX = dirX * waveLen * 0.5;
          const halfLenY = dirY * waveLen * 0.5;
          const layerPhase = wavePhase * layer.speedMult;

          ctx.globalAlpha = layer.opacity;
          ctx.strokeStyle = layer.color;
          ctx.lineWidth = px(layer.lineWidthPx);
          ctx.beginPath();
          for (let gy = startGY; gy <= endGY; gy += stepY) {
            const rowShift = ((Math.round(gy / stepY) % 2) * stepX) * 0.5;
            for (let gx = startGX + rowShift; gx <= endGX; gx += stepX) {
              const drift = Math.sin(layerPhase + gx * 0.065 + gy * 0.09) * (stepX * 0.16);
              const bob = Math.cos(layerPhase * 0.82 + gx * 0.045) * (stepY * 0.08);
              const wx = gx + dirX * drift;
              const wy = gy + dirY * drift + bob;
              ctx.moveTo(wx - halfLenX, wy - halfLenY);
              ctx.quadraticCurveTo(
                wx + perpX * waveAmp,
                wy + perpY * waveAmp,
                wx + halfLenX,
                wy + halfLenY
              );
            }
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Coastal shoreline surf & shallow shelf glow (seaward half visible around landmasses)
      const foamPulse = 0.5 + 0.5 * Math.sin(wavePhase * 1.35);
      const foamAlpha =
        WAVE_CONFIG.coastalFoamAlphaMin +
        (WAVE_CONFIG.coastalFoamAlphaMax - WAVE_CONFIG.coastalFoamAlphaMin) * foamPulse;
      ctx.save();
      ctx.globalAlpha = foamAlpha;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineJoin = 'round';
      ctx.lineWidth = px(WAVE_CONFIG.coastalFoamWidthPx * (1 + foamPulse * 0.22));
      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;
        ctx.stroke(cGeo.path);
      }
      ctx.restore();
    }

    const warringCountries = summary.warSet;
    const playerEnemies = summary.playerEnemySet;

    const drawOccupiedVisual = (p: Province, pPath: Path2D) => {
      if (!p.occupiedBy || p.occupiedBy === p.owner) return;
      const occColor = curState.countries[p.occupiedBy]?.color || '#ef4444';
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = occColor;
      ctx.fill(pPath);
      ctx.restore();

      const pat = getOccupationPattern(ctx, occColor);
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fill(pPath);
      }

      // Crisp dashed outer border in occupier's color to mark temporary military occupation
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = px(0.95);
      ctx.stroke(pPath);

      ctx.strokeStyle = occColor;
      ctx.lineWidth = px(0.75);
      ctx.setLineDash([px(3.5), px(2.2)]);
      ctx.stroke(pPath);
      ctx.setLineDash([]);
      ctx.restore();
    };

    if (!showProvinces) {
      // FAST WORLD OVERVIEW MODE (< 7.0x): Render country fills -> 2.5D embossed mountain relief -> crisp borders
      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;

        ctx.fillStyle = summary.dominantFillByCore[cGeo.iso3] || '#475569';
        ctx.fill(cGeo.path);

        // Draw permanently annexed or currently occupied provinces cleanly
        const occ = summary.occupiedByCore[cGeo.iso3];
        if (occ && occ.length > 0) {
          ctx.save();
          ctx.clip(cGeo.path);
          for (const p of occ) {
            const pGeo = vc.provGeo[p.id];
            if (!pGeo) continue;
            ctx.fillStyle = provFill(p);
            ctx.fill(pGeo.path);
            drawOccupiedVisual(p, pGeo.path);
          }
          ctx.restore();
        }
      }

      // 2.5D Embossed Mountain Relief (raised terrain shading under national borders)
      if (!lowSpec || curMode === 'terrain') {
        drawEmbossedMountainRelief(ctx, vc.mountainRelief, px, curMode === 'terrain', false);
      }

      // Worldwide Rivers, Canals & Lakes in exact ocean/sea color (#060e1b) with subtle shoreline edge
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const isWaterMode = curMode === 'water';
      for (const rv of vc.riverPaths) {
        if (!rv.isMajor && zoom < 2.2 && !isWaterMode) continue;
        const baseW = px(rv.width * (isWaterMode ? 1.1 : 0.72));
        ctx.strokeStyle = isWaterMode ? 'rgba(56, 189, 248, 0.35)' : 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = baseW + px(0.45);
        ctx.stroke(rv.path);
        ctx.strokeStyle = isWaterMode ? '#0b4a75' : '#060e1b';
        ctx.lineWidth = baseW;
        ctx.stroke(rv.path);
        if (!lowSpec && zoom >= 2.6) {
          ctx.save();
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.085)';
          ctx.lineWidth = Math.max(px(0.3), baseW * 0.36);
          ctx.setLineDash([px(3.5), px(6.5)]);
          ctx.lineDashOffset = -wavePhase * px(4.5);
          ctx.stroke(rv.path);
          ctx.restore();
        }
        if (isWaterMode && zoom >= 2.4) {
          if (rv.midX >= vMinX && rv.midX <= vMaxX && rv.midY >= vMinY && rv.midY <= vMaxY) {
            const rFont = Math.max(1.7 * curFontScale, Math.min(3.8 * curFontScale, (5.2 * curFontScale) / scale));
            ctx.font = `italic 600 ${rFont}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
            ctx.fillText(rv.nameTR, rv.midX + 0.2 / scale, rv.midY - 0.8 / scale);
            ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
            ctx.fillText(rv.nameTR, rv.midX, rv.midY - 1.0 / scale);
          }
        }
      }
      for (const cn of vc.canalPaths) {
        if (!getCanalAvailable(cn, curState.scenarioId, curState.day)) continue;
        ctx.strokeStyle = isWaterMode ? 'rgba(56, 189, 248, 0.65)' : 'rgba(148, 163, 184, 0.38)';
        ctx.lineWidth = px(isWaterMode ? 1.8 : 1.3);
        ctx.stroke(cn.path);
        ctx.strokeStyle = isWaterMode ? '#0e7490' : '#060e1b';
        ctx.lineWidth = px(isWaterMode ? 1.1 : 0.85);
        ctx.stroke(cn.path);
      }
      for (const lk of vc.lakePaths) {
        if (!lk.isMajor && zoom < 1.65 && !isWaterMode) continue;
        if (lk.cx < vMinX - 25 || lk.cx > vMaxX + 25 || lk.cy < vMinY - 25 || lk.cy > vMaxY + 25) continue;
        const activePath = curState.scenarioId === '2026' && lk.path2026 ? lk.path2026 : lk.path;
        ctx.fillStyle = isWaterMode ? '#0a3a5e' : '#060e1b';
        ctx.fill(activePath);
        if (!lowSpec && zoom >= 2.2) {
          ctx.save();
          ctx.clip(activePath);
          ctx.strokeStyle = 'rgba(148, 210, 252, 0.09)';
          ctx.lineWidth = px(0.5);
          const span = Math.max(1.5, 5.5 / scale);
          const off = Math.sin(wavePhase + lk.cx * 0.2) * (span * 0.28);
          ctx.beginPath();
          ctx.moveTo(lk.cx - span + off, lk.cy - span * 0.22);
          ctx.quadraticCurveTo(lk.cx + off, lk.cy - span * 0.36, lk.cx + span + off, lk.cy - span * 0.22);
          ctx.moveTo(lk.cx - span * 0.8 - off, lk.cy + span * 0.25);
          ctx.quadraticCurveTo(lk.cx - off, lk.cy + span * 0.12, lk.cx + span * 0.8 - off, lk.cy + span * 0.25);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = isWaterMode ? 'rgba(125, 211, 252, 0.75)' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = px(0.45);
        ctx.stroke(activePath);
      }
      ctx.restore();

      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;

        const isAtWar = warringCountries.has(cGeo.iso3);
        const isMyEnemy = playerEnemies.has(cGeo.iso3);
        const isPlayerCountry = cGeo.iso3 === curState.playerCountryId;
        ctx.strokeStyle = isMyEnemy
          ? '#ef4444'
          : isAtWar
          ? 'rgba(239, 68, 68, 0.85)'
          : isPlayerCountry
          ? 'rgba(56, 189, 248, 0.85)'
          : 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = isAtWar ? px(1.0) : isPlayerCountry ? px(0.8) : coastBorderWidth;
        ctx.stroke(cGeo.path);
      }

      // Draw crisp dynamic international borders for split/annexed/civil-war territories
      if (summary.modifiedCores.size > 0) {
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.78)';
        ctx.lineWidth = Math.max(coastBorderWidth * 1.15, px(0.75));
        ctx.stroke(summary.splitBorderNeutralPath);

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = px(0.9);
        ctx.stroke(summary.splitBorderPlayerPath);

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = px(1.05);
        ctx.stroke(summary.splitBorderEnemyPath);
      }

      // Highlight selected country when viewing country borders (< 7.0x)
      if (selCountryId) {
        const dynFill = summary.ownerFillPathById[selCountryId];
        const dynBorder = summary.ownerBorderPathById[selCountryId];
        if (dynFill && dynBorder) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
          ctx.fill(dynFill);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = px(1.15);
          ctx.stroke(dynBorder);
        } else {
          const cGeoSel = vc.countryGeo[selCountryId];
          if (cGeoSel) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
            ctx.fill(cGeoSel.path);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = px(1.1);
            ctx.stroke(cGeoSel.path);
          }
        }
      }

      // Highlight hovered country border subtly when zoomed out
      if (hov && hov.owner !== selCountryId) {
        const hovBorder = summary.ownerBorderPathById[hov.owner];
        if (hovBorder) {
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
          ctx.lineWidth = px(0.8);
          ctx.stroke(hovBorder);
        } else {
          const cGeoHov = vc.countryGeo[hov.owner];
          if (cGeoHov) {
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
            ctx.lineWidth = px(0.75);
            ctx.stroke(cGeoHov.path);
          }
        }
      }

      // Regional Forests & Desert Dunes (only when zoomed close or in Terrain mode for smooth 60 FPS pan/zoom)
      if (!lowSpec && (zoom >= 4.8 || curMode === 'terrain')) {
        const tSize = Math.max(1.1, Math.min(2.6, 4.1 / Math.max(1.2, Math.sqrt(zoom))));
        ctx.save();
        ctx.globalAlpha = curMode === 'terrain' ? 0.9 : 0.65;
        for (const pid of vc.forestIds) {
          const p = curState.provinces[pid];
          if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          drawForestCluster(ctx, p.cx, p.cy, tSize);
        }
        for (const pid of vc.desertIds) {
          const p = curState.provinces[pid];
          if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          drawDesertDunes(ctx, p.cx, p.cy, tSize);
        }
        ctx.restore();
      }

      // Highlight selected province if one was already picked before zooming out
      if (selId !== null && curState.provinces[selId]) {
        const sp = curState.provinces[selId];
        const cGeo = vc.countryGeo[sp.core];
        const pGeo = vc.provGeo[selId];
        if (cGeo && pGeo) {
          ctx.save();
          ctx.clip(cGeo.path);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.36)';
          ctx.fill(pGeo.path);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = px(0.95);
          ctx.stroke(pGeo.path);
          ctx.restore();
        }
      }
    } else {
      // CLOSE-UP DETAIL MODE (zoom >= 7.0x): Render province fills -> embossed mountain relief -> crisp borders
      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;

        const pids = vc.provIdsByCore[cGeo.iso3] || [];

        ctx.save();
        ctx.clip(cGeo.path);

        for (const pid of pids) {
          const p = curState.provinces[pid];
          const pGeo = vc.provGeo[pid];
          if (!p || !pGeo) continue;
          const [px1, py1, px2, py2] = pGeo.bbox;
          if (px2 < vMinX || px1 > vMaxX || py2 < vMinY || py1 > vMaxY) continue;

          ctx.fillStyle = provFill(p);
          ctx.fill(pGeo.path);

          drawOccupiedVisual(p, pGeo.path);

          if (hov?.id === p.id) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.fill(pGeo.path);
          }

          if (selId === p.id) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.3)';
            ctx.fill(pGeo.path);
          }

          // Pine Forests & Desert Dunes (close-up view; mountains use raised 2.5D relief)
          if (p.terrain === 'forest' && (!lowSpec || curMode === 'terrain')) {
            const ts = Math.max(1.1, Math.min(3.2, 4.6 / Math.sqrt(zoom)));
            drawForestCluster(ctx, p.cx, p.cy, ts);
          } else if (p.terrain === 'desert' && (!lowSpec || curMode === 'terrain')) {
            const ds = Math.max(1.2, Math.min(3.2, 4.5 / Math.sqrt(zoom)));
            drawDesertDunes(ctx, p.cx, p.cy, ds);
          }
        }

        ctx.restore();
      }

      // 2.5D Embossed Mountain Relief across visible mountain ranges (underneath province & national borders)
      if (!lowSpec || curMode === 'terrain') {
        drawEmbossedMountainRelief(ctx, vc.mountainRelief, px, curMode === 'terrain', true);
      }

      // Close-up Rivers, Canals & Lakes in exact sea color (#060e1b)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const isWaterClose = curMode === 'water';
      for (const rv of vc.riverPaths) {
        const baseW = px(rv.width * (isWaterClose ? 1.18 : 0.88));
        ctx.strokeStyle = isWaterClose ? 'rgba(56, 189, 248, 0.42)' : 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = baseW + px(0.55);
        ctx.stroke(rv.path);
        ctx.strokeStyle = isWaterClose ? '#0b4a75' : '#060e1b';
        ctx.lineWidth = baseW;
        ctx.stroke(rv.path);
        if (!lowSpec) {
          ctx.save();
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.10)';
          ctx.lineWidth = Math.max(px(0.32), baseW * 0.38);
          ctx.setLineDash([px(4.2), px(7.5)]);
          ctx.lineDashOffset = -wavePhase * px(5.0);
          ctx.stroke(rv.path);
          ctx.restore();
        }
        if (isWaterClose || zoom >= 9.0) {
          if (rv.midX >= vMinX && rv.midX <= vMaxX && rv.midY >= vMinY && rv.midY <= vMaxY) {
            const rFont = Math.max(1.5 * curFontScale, Math.min(3.5 * curFontScale, (5.0 * curFontScale) / scale));
            ctx.font = `italic 600 ${rFont}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
            ctx.fillText(rv.nameTR, rv.midX + 0.2 / scale, rv.midY - 0.8 / scale);
            ctx.fillStyle = isWaterClose ? 'rgba(186, 230, 253, 0.92)' : 'rgba(148, 163, 184, 0.82)';
            ctx.fillText(rv.nameTR, rv.midX, rv.midY - 1.0 / scale);
          }
        }
      }
      for (const cn of vc.canalPaths) {
        if (!getCanalAvailable(cn, curState.scenarioId, curState.day)) continue;
        ctx.strokeStyle = isWaterClose ? 'rgba(56, 189, 248, 0.68)' : 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = px(1.9);
        ctx.stroke(cn.path);
        ctx.strokeStyle = isWaterClose ? '#0e7490' : '#060e1b';
        ctx.lineWidth = px(1.15);
        ctx.stroke(cn.path);
      }
      for (const lk of vc.lakePaths) {
        if (lk.cx < vMinX - 35 || lk.cx > vMaxX + 35 || lk.cy < vMinY - 35 || lk.cy > vMaxY + 35) continue;
        const activePath = curState.scenarioId === '2026' && lk.path2026 ? lk.path2026 : lk.path;
        ctx.fillStyle = isWaterClose ? '#0a3a5e' : '#060e1b';
        ctx.fill(activePath);
        if (!lowSpec) {
          ctx.save();
          ctx.clip(activePath);
          ctx.strokeStyle = 'rgba(148, 210, 252, 0.11)';
          ctx.lineWidth = px(0.55);
          const span = Math.max(1.2, 4.8 / scale);
          const off = Math.sin(wavePhase + lk.cx * 0.2) * (span * 0.3);
          ctx.beginPath();
          ctx.moveTo(lk.cx - span + off, lk.cy - span * 0.24);
          ctx.quadraticCurveTo(lk.cx + off, lk.cy - span * 0.38, lk.cx + span + off, lk.cy - span * 0.24);
          ctx.moveTo(lk.cx - span * 0.8 - off, lk.cy + span * 0.24);
          ctx.quadraticCurveTo(lk.cx - off, lk.cy + span * 0.1, lk.cx + span * 0.8 - off, lk.cy + span * 0.24);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = isWaterClose ? 'rgba(125, 211, 252, 0.82)' : 'rgba(148, 163, 184, 0.4)';
        ctx.lineWidth = px(0.5);
        ctx.stroke(activePath);
        if (isWaterClose || zoom >= 9.0) {
          const lFont = Math.max(1.7 * curFontScale, Math.min(3.8 * curFontScale, (5.4 * curFontScale) / scale));
          ctx.font = `italic 600 ${lFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
          ctx.fillText(lk.nameTR, lk.cx + 0.2 / scale, lk.cy + 0.2 / scale);
          ctx.fillStyle = isWaterClose ? 'rgba(224, 242, 254, 0.92)' : 'rgba(203, 213, 225, 0.85)';
          ctx.fillText(lk.nameTR, lk.cx, lk.cy);
        }
      }
      ctx.restore();

      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;

        ctx.save();
        ctx.clip(cGeo.path);

        // Draw deduplicated interior province hairline borders ONCE (zero double-stroke!)
        if (showProvinceBorders) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = provBorderWidth;
          ctx.stroke(cGeo.provMeshPath);

          if (hov && hov.core === cGeo.iso3) {
            const hGeo = vc.provGeo[hov.id];
            if (hGeo) {
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
              ctx.lineWidth = px(0.75);
              ctx.stroke(hGeo.path);
            }
          }
        }

        if (selId !== null && curState.provinces[selId]?.core === cGeo.iso3) {
          const sGeo = vc.provGeo[selId];
          if (sGeo) {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = px(1.0);
            ctx.stroke(sGeo.path);
          }
        }

        ctx.restore();

        const isAtWar = warringCountries.has(cGeo.iso3);
        const isMyEnemy = playerEnemies.has(cGeo.iso3);
        const isPlayerCountry = cGeo.iso3 === curState.playerCountryId;
        ctx.strokeStyle = isMyEnemy
          ? '#ef4444'
          : isAtWar
          ? 'rgba(239, 68, 68, 0.85)'
          : isPlayerCountry
          ? 'rgba(56, 189, 248, 0.85)'
          : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = isAtWar ? px(1.0) : isPlayerCountry ? px(0.8) : coastBorderWidth;
        ctx.stroke(cGeo.path);
      }

      if (summary.modifiedCores.size > 0) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.lineWidth = px(0.85);
        ctx.stroke(summary.splitBorderNeutralPath);

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
        ctx.lineWidth = px(1.0);
        ctx.stroke(summary.splitBorderPlayerPath);

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = px(1.15);
        ctx.stroke(summary.splitBorderEnemyPath);
      }
    }

    // 1b. Highlight provinces containing selected armies (clipped strictly inside owner core path)
    const selArmyProvIds = new Set<number>();
    for (const aId of selArmies) {
      const a = curState.armies[aId];
      if (a) selArmyProvIds.add(a.provinceId);
    }
    for (const pid of selArmyProvIds) {
      const p = curState.provinces[pid];
      const pGeo = vc.provGeo[pid];
      const cGeo = p ? vc.countryGeo[p.core] : undefined;
      if (!pGeo) continue;
      ctx.save();
      if (cGeo) ctx.clip(cGeo.path);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.fill(pGeo.path);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = px(1.0);
      ctx.stroke(pGeo.path);
      ctx.restore();
    }

    // 1b-ii. Highlight selectable & selected provinces when Peace Map Territory Pick Mode is active
    if (curPeacePick && curPeaceEnemies && curPeaceEnemies.length > 0) {
      const enemySet = new Set(curPeaceEnemies);
      const selectedSet = new Set(curPeaceSelIds || []);
      for (const p of Object.values(curState.provinces)) {
        if (!enemySet.has(p.owner)) continue;
        const pGeo = vc.provGeo[p.id];
        if (!pGeo) continue;
        const [bx1, by1, bx2, by2] = pGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;
        const cGeo = vc.countryGeo[p.core];
        const isPicked = selectedSet.has(p.id);
        ctx.save();
        if (cGeo) ctx.clip(cGeo.path);
        ctx.fillStyle = isPicked ? 'rgba(250, 204, 21, 0.48)' : 'rgba(14, 165, 233, 0.14)';
        ctx.fill(pGeo.path);
        ctx.strokeStyle = isPicked ? '#facc15' : 'rgba(125, 211, 252, 0.72)';
        ctx.lineWidth = isPicked ? px(1.35) : px(0.55);
        ctx.stroke(pGeo.path);
        ctx.restore();
      }
    }

    // 1c. Active War Frontline Frontier Markers
    if (warringCountries.size > 0) {
      ctx.save();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = px(0.95);
      ctx.setLineDash([px(3.2), px(2.0)]);
      for (const p of Object.values(curState.provinces)) {
        if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
        const cA = getProvinceController(p);
        if (!warringCountries.has(cA)) continue;
        for (const nId of p.neighbors) {
          if (nId <= p.id) continue;
          const np = curState.provinces[nId];
          if (!np) continue;
          const cB = getProvinceController(np);
          if (!isHostileController(curState, cA, cB)) continue;
          const mx = (p.cx + np.cx) / 2;
          const my = (p.cy + np.cy) / 2;
          const dx = np.cx - p.cx;
          const dy = np.cy - p.cy;
          const len = Math.max(1, Math.hypot(dx, dy));
          const perpX = (-dy / len) * Math.min(7, len * 0.42);
          const perpY = (dx / len) * Math.min(7, len * 0.42);
          ctx.beginPath();
          ctx.moveTo(mx - perpX, my - perpY);
          ctx.lineTo(mx + perpX, my + perpY);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 1d. Non-State Armed Groups Hatched Influence Layer (fog-of-war intel gated, preserves country borders)
    if (curShowArmedGroups && curState.armedGroups) {
      if (!hatchPatternRef.current && typeof document !== 'undefined') {
        const pCan = document.createElement('canvas');
        pCan.width = 10;
        pCan.height = 10;
        const pCtx = pCan.getContext('2d');
        if (pCtx) {
          pCtx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
          pCtx.lineWidth = 1.4;
          pCtx.beginPath();
          pCtx.moveTo(0, 10);
          pCtx.lineTo(10, 0);
          pCtx.moveTo(-5, 5);
          pCtx.lineTo(5, -5);
          pCtx.moveTo(5, 15);
          pCtx.lineTo(15, 5);
          pCtx.stroke();
          hatchPatternRef.current = ctx.createPattern(pCan, 'repeat');
        }
      }

      const infByProv = new Map<number, { maxInf: number; shortName: string }>();
      for (const grp of Object.values(curState.armedGroups)) {
        if (grp.status === 'dissolved') continue;
        const playerIntel = getGroupIntelForCountry(curState, curState.playerCountryId, grp.id);
        for (const [pidStr, inf] of Object.entries(grp.provinceInfluence)) {
          if (inf < 24) continue;
          const pid = Number(pidStr);
          const p = curState.provinces[pid];
          if (!p) continue;
          if (p.owner !== curState.playerCountryId && playerIntel < 35) continue;
          const prev = infByProv.get(pid);
          if (!prev || inf > prev.maxInf) {
            infByProv.set(pid, { maxInf: inf, shortName: grp.shortName });
          }
        }
      }

      if (infByProv.size > 0) {
        ctx.save();
        for (const [pid, meta] of infByProv.entries()) {
          const pGeo = vc.provGeo[pid];
          if (!pGeo) continue;
          const [bx1, by1, bx2, by2] = pGeo.bbox;
          if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;
          const p = curState.provinces[pid];
          const cGeo = p ? vc.countryGeo[p.core] : undefined;
          ctx.save();
          if (cGeo) ctx.clip(cGeo.path);
          ctx.fillStyle = hatchPatternRef.current || 'rgba(244, 63, 94, 0.22)';
          ctx.globalAlpha = Math.min(0.85, 0.35 + (meta.maxInf / 100) * 0.45);
          ctx.fill(pGeo.path);
          ctx.globalAlpha = 0.65;
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.6)';
          ctx.lineWidth = px(0.45);
          ctx.stroke(pGeo.path);
          ctx.restore();
        }
        ctx.restore();
      }

      // Clustered transient armed-group attack rings
      const markers = curState.armedGroupAttackMarkers || [];
      if (markers.length > 0) {
        const clustered = new Map<number, { count: number; name: string; kind: string }>();
        for (const m of markers) {
          if (m.expiresDay <= curState.day) continue;
          const ex = clustered.get(m.provinceId);
          if (ex) ex.count += 1;
          else clustered.set(m.provinceId, { count: 1, name: m.groupName, kind: m.kind });
        }
        const pulse = 0.65 + 0.35 * Math.sin(wavePhase * 1.4);
        ctx.save();
        for (const [pid, info] of clustered.entries()) {
          const p = curState.provinces[pid];
          if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          const r = (5.5 + pulse * 2.5) / scale;
          ctx.strokeStyle = info.kind === 'maritime' ? 'rgba(56, 189, 248, 0.85)' : 'rgba(244, 63, 94, 0.88)';
          ctx.lineWidth = px(1.1);
          ctx.beginPath();
          ctx.arc(p.cx, p.cy, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(244, 63, 94, 0.9)';
          ctx.beginPath();
          ctx.arc(p.cx, p.cy, 2.2 / scale, 0, Math.PI * 2);
          ctx.fill();

          if (zoom >= 2.2) {
            const label = info.count > 1 ? `${info.name} (${info.count})` : info.name;
            const fSz = Math.max(2.0, Math.min(4.2, 6.2 / scale));
            ctx.font = `700 ${fSz}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
            ctx.fillText(label, p.cx + 0.3 / scale, p.cy - r - 1 / scale);
            ctx.fillStyle = '#fda4af';
            ctx.fillText(label, p.cx, p.cy - r - 1.2 / scale);
          }
        }
        ctx.restore();
      }
    }

    // 1e. Active Bilateral Agreements Map Arcs (toggled from AgreementsPanel)
    if (curShowAgreements && curState.agreements && curState.agreements.length > 0) {
      const pCountry = curState.countries[curState.playerCountryId];
      const allProvs = Object.values(curState.provinces);
      const findCap = (cid: string) =>
        allProvs.find((pr) => pr.owner === cid && pr.isCapital) || allProvs.find((pr) => pr.owner === cid);
      const pCap = pCountry ? findCap(pCountry.id) : undefined;
      if (pCountry && pCap) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const ag of curState.agreements) {
          if (ag.status !== 'active') continue;
          if (ag.fromCountryId !== pCountry.id && ag.toCountryId !== pCountry.id) continue;
          const partnerId = ag.fromCountryId === pCountry.id ? ag.toCountryId : ag.fromCountryId;
          const partner = curState.countries[partnerId];
          const partnerCap = partner ? findCap(partner.id) : undefined;
          if (!partner || !partnerCap) continue;

          const mx = (pCap.cx + partnerCap.cx) / 2;
          const my = (pCap.cy + partnerCap.cy) / 2 - Math.min(36, Math.hypot(partnerCap.cx - pCap.cx, partnerCap.cy - pCap.cy) * 0.16);
          const color =
            ag.type === 'military_base' || ag.type === 'transit_rights'
              ? '#38bdf8'
              : ag.type === 'water_sharing'
              ? '#22d3ee'
              : '#10b981';

          ctx.strokeStyle = color;
          ctx.lineWidth = px(1.25);
          ctx.setLineDash([px(5), px(3)]);
          ctx.beginPath();
          ctx.moveTo(pCap.cx, pCap.cy);
          ctx.quadraticCurveTo(mx, my, partnerCap.cx, partnerCap.cy);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(partnerCap.cx, partnerCap.cy, 2.5 / scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 1f. Highlighted Country Relations Overlay ("Haritada Göster" inside Ülke Bilgileri)
    if (curHighlightedRelCountryId && curState.countries[curHighlightedRelCountryId]) {
      const relSummary = computeCountryRelationsSummary(curState, curHighlightedRelCountryId);
      const allProvs = Object.values(curState.provinces);
      const findCap = (cid: string) =>
        allProvs.find((pr) => pr.owner === cid && pr.isCapital) || allProvs.find((pr) => pr.owner === cid);
      const originCap = findCap(curHighlightedRelCountryId);
      if (originCap && relSummary.mapArcs.length > 0) {
        const arcColor: Record<string, string> = {
          alliance: '#10b981',
          vassal: '#a855f7',
          war: '#ef4444',
          trade: '#fbbf24',
          agreement: '#38bdf8',
        };
        ctx.save();
        ctx.lineCap = 'round';
        for (const arc of relSummary.mapArcs) {
          const destCap = findCap(arc.toCountryId);
          if (!destCap) continue;
          const dist = Math.hypot(destCap.cx - originCap.cx, destCap.cy - originCap.cy);
          const mx = (originCap.cx + destCap.cx) / 2;
          const my = (originCap.cy + destCap.cy) / 2 - Math.min(42, dist * 0.18);
          const col = arcColor[arc.kind] || '#38bdf8';

          ctx.strokeStyle = col;
          ctx.lineWidth = px(arc.kind === 'war' ? 1.8 : 1.45);
          ctx.setLineDash(arc.kind === 'war' ? [px(4), px(2.5)] : arc.kind === 'trade' ? [px(6), px(3)] : []);
          ctx.beginPath();
          ctx.moveTo(originCap.cx, originCap.cy);
          ctx.quadraticCurveTo(mx, my, destCap.cx, destCap.cy);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(destCap.cx, destCap.cy, 2.8 / scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(originCap.cx, originCap.cy, 3.8 / scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 1g. Active Natural Disaster Rings & In-Transit Humanitarian Aid Shipments
    if ((curState.activeDisasters && curState.activeDisasters.length > 0) || (curState.aidShipments && curState.aidShipments.length > 0)) {
      const allProvsForAid = Object.values(curState.provinces);
      const findCapAid = (cid: string) =>
        allProvsForAid.find((pr) => pr.owner === cid && pr.isCapital) || allProvsForAid.find((pr) => pr.owner === cid);

      if (curState.activeDisasters) {
        const pulse = 0.6 + 0.4 * Math.sin(wavePhase * 1.3);
        ctx.save();
        for (const dis of curState.activeDisasters) {
          const dp = curState.provinces[dis.provinceId];
          if (!dp || dp.cx < vMinX || dp.cx > vMaxX || dp.cy < vMinY || dp.cy > vMaxY) continue;
          const ringR = (5 + pulse * 3) / scale;
          ctx.strokeStyle = dis.severity >= 65 ? 'rgba(249, 115, 22, 0.88)' : 'rgba(250, 204, 21, 0.72)';
          ctx.lineWidth = px(1.25);
          ctx.beginPath();
          ctx.arc(dp.cx, dp.cy, ringR, 0, Math.PI * 2);
          ctx.stroke();
          if (zoom >= 2.0) {
            ctx.fillStyle = 'rgba(124, 45, 18, 0.9)';
            ctx.font = `700 ${Math.max(2.0, Math.min(4.2, 6.2 / scale))}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = '#fdba74';
            ctx.fillText(`⚠ ${dis.nameTR}`, dp.cx, dp.cy - ringR - 1.2 / scale);
          }
        }
        ctx.restore();
      }

      if (curState.aidShipments && curState.aidShipments.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const sh of curState.aidShipments) {
          const dis = (curState.activeDisasters || []).find((d) => d.id === sh.disasterId);
          const fromCap = findCapAid(sh.senderCountryId);
          const toProv = dis ? curState.provinces[dis.provinceId] : findCapAid(sh.targetCountryId);
          if (!fromCap || !toProv) continue;
          const dist = Math.hypot(toProv.cx - fromCap.cx, toProv.cy - fromCap.cy);
          const mx = (fromCap.cx + toProv.cx) / 2;
          const my = (fromCap.cy + toProv.cy) / 2 - Math.min(40, dist * 0.2);
          const col = sh.mode === 'air' ? '#34d399' : sh.mode === 'sea' ? '#38bdf8' : '#a3e635';
          ctx.strokeStyle = col;
          ctx.lineWidth = px(1.3);
          ctx.setLineDash([px(4.5), px(3)]);
          if (!lowSpec) ctx.lineDashOffset = -wavePhase * px(3.5);
          ctx.beginPath();
          ctx.moveTo(fromCap.cx, fromCap.cy);
          ctx.quadraticCurveTo(mx, my, toProv.cx, toProv.cy);
          ctx.stroke();

          // Progress dot along quadratic curve
          const tProg = Math.max(0.05, Math.min(0.95, 1 - Math.max(0, sh.arrivalDay - curState.day) / Math.max(1, sh.totalDays)));
          const omt = 1 - tProg;
          const pxDot = omt * omt * fromCap.cx + 2 * omt * tProg * mx + tProg * tProg * toProv.cx;
          const pyDot = omt * omt * fromCap.cy + 2 * omt * tProg * my + tProg * tProg * toProv.cy;
          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(pxDot, pyDot, 2.7 / scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 2. Country Names (Always clear) + Pressed/Hovered/Editor Province Labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nextEditBoxes: Array<
      | { kind: 'country'; id: string; x: number; y: number; hw: number; hh: number }
      | { kind: 'province'; id: number; x: number; y: number; hw: number; hh: number }
    > = [];

    if (zoom >= 0.85) {
      const countryAlpha = edActive
        ? edFilter === 'provinces'
          ? 0.25
          : 0.94
        : zoom >= PROVINCE_DETAIL_ZOOM
        ? 0.34
        : 0.88;
      for (const cGeo of vc.countryEntries) {
        const modAnchor = summary.modifiedOwnerAnchors[cGeo.iso3];
        if (modAnchor && modAnchor.ownedCount === 0) continue;

        const [bx1, by1, bx2, by2] = cGeo.bbox;
        const ov = edCountryOv?.[cGeo.iso3];
        const lx = ov ? ov.x : modAnchor ? modAnchor.x : cGeo.center[0];
        const ly = ov ? ov.y : modAnchor ? modAnchor.y : cGeo.center[1];
        const effLabelW = modAnchor ? modAnchor.labelW : cGeo.labelW;
        const effLabelR = modAnchor ? modAnchor.labelR : cGeo.labelR;

        const inView =
          (bx2 >= vMinX && bx1 <= vMaxX && by2 >= vMinY && by1 <= vMaxY) ||
          (lx >= vMinX && lx <= vMaxX && ly >= vMinY && ly <= vMaxY);
        if (!inView) continue;
        if (effLabelW * scale < 28 && !ov) continue;
        const c = curState.countries[cGeo.iso3];
        if (!c) continue;

        const rawLabel = (c.customName || c.nameTR).toUpperCase();
        const maxFontCap = (modAnchor ? 6.8 : 11) * curFontScale;
        const baseSize = Math.max(1.8 * curFontScale, Math.min(maxFontCap, effLabelW * (modAnchor ? 0.11 : 0.13) * curFontScale));
        const maxWidthAllowed = Math.max(effLabelW * 0.84, effLabelR * 2.55);
        ctx.font = `600 ${baseSize}px "Plus Jakarta Sans", sans-serif`;
        const measured = ctx.measureText(rawLabel).width;
        const fontSize =
          measured > maxWidthAllowed && measured > 0
            ? Math.max(1.4, baseSize * (maxWidthAllowed / measured))
            : baseSize;
        if (fontSize * scale < 4.5 && !edActive) continue;

        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        const textW = ctx.measureText(rawLabel).width;

        if (edActive && edFilter !== 'provinces') {
          const isEdSel = edSelected?.kind === 'country' && edSelected.id === cGeo.iso3;
          const hasCustom = Boolean(ov || Math.hypot(lx - cGeo.autoCenter[0], ly - cGeo.autoCenter[1]) > 0.5);
          if (hasCustom) {
            ctx.save();
            ctx.strokeStyle = isEdSel ? 'rgba(251, 191, 36, 0.7)' : 'rgba(56, 189, 248, 0.55)';
            ctx.lineWidth = 0.8 / scale;
            ctx.setLineDash([3 / scale, 2.5 / scale]);
            ctx.beginPath();
            ctx.moveTo(cGeo.autoCenter[0], cGeo.autoCenter[1]);
            ctx.lineTo(lx, ly);
            ctx.stroke();
            ctx.restore();
          }
          const padX = Math.max(2.2 / scale, fontSize * 0.35);
          const padY = Math.max(1.8 / scale, fontSize * 0.35);
          const boxW = textW + padX * 2;
          const boxH = fontSize + padY * 2;
          ctx.fillStyle = isEdSel ? 'rgba(245, 158, 11, 0.25)' : 'rgba(15, 23, 42, 0.55)';
          ctx.strokeStyle = isEdSel ? '#fbbf24' : hasCustom ? '#38bdf8' : 'rgba(248, 250, 252, 0.45)';
          ctx.lineWidth = (isEdSel ? 1.8 : 1) / scale;
          ctx.beginPath();
          ctx.roundRect(lx - boxW / 2, ly - boxH / 2, boxW, boxH, 2 / scale);
          ctx.fill();
          ctx.stroke();
          nextEditBoxes.push({ kind: 'country', id: cGeo.iso3, x: lx, y: ly, hw: boxW / 2, hh: boxH / 2 });
        }

        ctx.fillStyle = `rgba(15, 23, 42, ${countryAlpha * 0.88})`;
        ctx.fillText(rawLabel, lx + 0.4 / scale, ly + 0.4 / scale);
        ctx.fillStyle =
          edActive && edSelected?.kind === 'country' && edSelected.id === cGeo.iso3
            ? '#fde047'
            : `rgba(248, 250, 252, ${countryAlpha})`;
        ctx.fillText(rawLabel, lx, ly);
      }

      // Dynamic proportional labels for newly carved countries (CIV_ / PUP_ / VS_ split states)
      for (const dyn of summary.dynamicCountryAnchors) {
        if (dyn.x < vMinX || dyn.x > vMaxX || dyn.y < vMinY || dyn.y > vMaxY) continue;
        if (dyn.labelW * scale < 20) continue;
        const baseSize = Math.max(1.6 * curFontScale, Math.min(6.4 * curFontScale, dyn.labelW * 0.105 * curFontScale));
        const maxWidthAllowed = Math.max(4, Math.min(dyn.labelW * 0.8, dyn.labelR * 2.45));
        ctx.font = `600 ${baseSize}px "Plus Jakarta Sans", sans-serif`;
        const measured = ctx.measureText(dyn.label).width;
        const fontSize =
          measured > maxWidthAllowed && measured > 0
            ? Math.max(1.25, baseSize * (maxWidthAllowed / measured))
            : baseSize;
        if (fontSize * scale < 4.5) continue;

        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = `rgba(15, 23, 42, ${countryAlpha * 0.9})`;
        ctx.fillText(dyn.label, dyn.x + 0.35 / scale, dyn.y + 0.35 / scale);
        ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(1, countryAlpha + 0.08)})`;
        ctx.fillText(dyn.label, dyn.x, dyn.y);
      }
    }

    // 2b. Geographic Cartographic Labels (Oceans, Seas, Straits, Mountain Ranges, Islands)
    if (!edActive) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const gl of WORLD_GEO_LABELS) {
        if (zoom < gl.minZoom || (gl.maxZoom && zoom > gl.maxZoom)) continue;
        if (gl.x < vMinX - 25 || gl.x > vMaxX + 25 || gl.y < vMinY - 25 || gl.y > vMaxY + 25) continue;
        const fSize =
          (gl.kind === 'ocean'
            ? Math.max(3.6, Math.min(9.5, 11.5 / scale))
            : gl.kind === 'sea'
            ? Math.max(2.4, Math.min(6.2, 8.2 / scale))
            : gl.kind === 'strait'
            ? Math.max(1.8, Math.min(4.2, 6.4 / scale))
            : Math.max(2.0, Math.min(4.8, 7.0 / scale))) * curFontScale;

        ctx.save();
        ctx.translate(gl.x, gl.y);
        if (gl.angleDeg) ctx.rotate((gl.angleDeg * Math.PI) / 180);
        ctx.font =
          gl.kind === 'ocean'
            ? `italic 600 ${fSize}px "Plus Jakarta Sans", sans-serif`
            : gl.kind === 'sea' || gl.kind === 'strait'
            ? `italic 500 ${fSize}px "Plus Jakarta Sans", sans-serif`
            : `600 ${fSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle =
          gl.kind === 'ocean'
            ? 'rgba(148, 184, 224, 0.36)'
            : gl.kind === 'sea'
            ? 'rgba(148, 184, 224, 0.5)'
            : gl.kind === 'strait'
            ? 'rgba(186, 230, 253, 0.65)'
            : gl.kind === 'mountain'
            ? 'rgba(214, 204, 188, 0.56)'
            : 'rgba(226, 232, 240, 0.56)';
        ctx.fillText(gl.nameTR, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    if (edActive && edFilter !== 'countries' && zoom >= 2.6) {
      // Show all visible province labels in viewport for drag-and-drop editing
      let renderedCount = 0;
      for (const p of Object.values(curState.provinces)) {
        const ov = edProvOv?.[p.id];
        const lx = ov ? ov.x : p.labelX ?? p.cx;
        const ly = ov ? ov.y : p.labelY ?? p.cy;
        if (lx < vMinX || lx > vMaxX || ly < vMinY || ly > vMaxY) continue;
        if (renderedCount++ > 220) break;

        const isEdSel = edSelected?.kind === 'province' && edSelected.id === p.id;
        const hasCustom = Boolean(ov || (p.labelX !== undefined && Math.hypot(lx - p.cx, ly - p.cy) > 0.5));
        const tagFont = Math.max(2.2, Math.min(6.8, 10.5 / scale));
        ctx.font = `700 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
        const label = `${p.isCapital ? '★ ' : ''}${p.name}`;
        const textW = ctx.measureText(label).width;
        const padX = tagFont * 0.45;
        const boxW = textW + padX * 2;
        const boxH = tagFont * 1.5;

        if (hasCustom) {
          ctx.save();
          ctx.strokeStyle = isEdSel ? 'rgba(251, 191, 36, 0.85)' : 'rgba(56, 189, 248, 0.7)';
          ctx.lineWidth = 0.8 / scale;
          ctx.setLineDash([2.5 / scale, 2 / scale]);
          ctx.beginPath();
          ctx.moveTo(p.cx, p.cy);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = isEdSel ? 'rgba(30, 27, 15, 0.96)' : 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = isEdSel ? '#fbbf24' : hasCustom ? '#38bdf8' : 'rgba(148, 163, 184, 0.75)';
        ctx.lineWidth = (isEdSel ? 1.6 : 0.9) / scale;
        ctx.beginPath();
        ctx.roundRect(lx - boxW / 2, ly - boxH / 2, boxW, boxH, tagFont * 0.3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isEdSel ? '#fde047' : hasCustom ? '#7dd3fc' : '#f1f5f9';
        ctx.fillText(label, lx, ly);

        nextEditBoxes.push({ kind: 'province', id: p.id, x: lx, y: ly, hw: boxW / 2, hh: boxH / 2 });
      }
    } else {
      // At deep interior zoom (10.5x+), show crisp province names inside visible provinces
      if (zoom >= 10.5) {
        let interiorRendered = 0;
        const intFont = Math.max(0.75 * curFontScale, Math.min(4.2 * curFontScale, (8.8 * curFontScale) / scale));
        ctx.font = `600 ${intFont}px "Plus Jakarta Sans", sans-serif`;
        for (const p of Object.values(curState.provinces)) {
          if (p.id === selId || p.id === hov?.id) continue;
          if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          const pGeo = vc.provGeo[p.id];
          if (!pGeo) continue;
          const [px1, , px2] = pGeo.bbox;
          const boxWidth = px2 - px1;
          const tw = ctx.measureText(p.name).width;
          if (tw > boxWidth * 1.15 && zoom < 22) continue;
          if (interiorRendered++ > 90) break;
          const tx = edProvOv?.[p.id]?.x ?? p.labelX ?? p.cx;
          const ty = (edProvOv?.[p.id]?.y ?? p.labelY ?? p.cy) + (p.isCapital ? intFont * 1.6 : 0);
          ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
          ctx.fillText(p.name, tx + 0.25 / scale, ty + 0.25 / scale);
          ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
          ctx.fillText(p.name, tx, ty);
        }
      }

      const taggedProvs: { prov: Province; isSelected: boolean }[] = [];
      if (selId !== null && curState.provinces[selId]) {
        taggedProvs.push({ prov: curState.provinces[selId], isSelected: true });
      }
      if (hov && hov.id !== selId && zoom >= PROVINCE_DETAIL_ZOOM) {
        taggedProvs.push({ prov: hov, isSelected: false });
      }

      for (const { prov, isSelected } of taggedProvs) {
        const tagFont = Math.max(1.2 * curFontScale, Math.min(8 * curFontScale, (12.5 * curFontScale) / scale));
        ctx.font = `700 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
        const label = `${prov.isCapital ? '★ ' : ''}${prov.name}`;
        const textW = ctx.measureText(label).width;
        const padX = tagFont * 0.55;
        const boxW = textW + padX * 2;
        const boxH = tagFont * 1.65;
        const ov = edProvOv?.[prov.id];
        const hasCustomPos = Boolean(ov || (prov.labelX !== undefined && prov.labelY !== undefined));
        const tx = ov ? ov.x : prov.labelX ?? prov.cx;
        const ty = hasCustomPos ? (ov ? ov.y : prov.labelY!) : prov.cy - tagFont * 1.45;
        const rx = tx - boxW / 2;
        const ry = ty - boxH / 2;

        ctx.fillStyle = isSelected ? 'rgba(15, 23, 42, 0.94)' : 'rgba(15, 23, 42, 0.86)';
        ctx.strokeStyle = isSelected ? '#fbbf24' : 'rgba(226, 232, 240, 0.85)';
        ctx.lineWidth = (isSelected ? 1.5 : 1) / scale;
        ctx.beginPath();
        ctx.roundRect(rx, ry, boxW, boxH, tagFont * 0.35);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#fde047' : '#f8fafc';
        ctx.fillText(label, tx, ty);
      }
    }
    visibleLabelBoxesRef.current = nextEditBoxes;

    // 3. Capital Star Icons, Straits, Dams & Airfields (using memoized IDs)
    if (zoom >= 1.1) {
      for (const pid of summary.capitalProvIds) {
        const p = curState.provinces[pid];
        if (!p || !p.isCapital) continue;
        if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
        const isPlayerCap = p.owner === curState.playerCountryId;
        const isOccupied = Boolean(p.occupiedBy);
        const ownerCountry = curState.countries[p.owner];
        const outerR = (zoom >= PROVINCE_DETAIL_ZOOM ? 5.6 : zoom >= 2.5 ? 4.4 : 3.4) / scale;
        const innerR = outerR * 0.44;
        const pxPos = p.cx;
        const pyPos = p.cy;

        ctx.save();
        // Subtle dark circular backdrop
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.beginPath();
        ctx.arc(pxPos, pyPos, outerR * 1.18, 0, Math.PI * 2);
        ctx.fill();

        drawStar(ctx, pxPos, pyPos, 5, outerR, innerR);
        ctx.fillStyle = isOccupied ? '#ef4444' : isPlayerCap ? '#fbbf24' : '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = isPlayerCap ? '#92400e' : '#0f172a';
        ctx.lineWidth = Math.max(0.65 / scale, outerR * 0.16);
        ctx.stroke();

        // Capital city name beneath the star (shown from 2.2x+, player capital from 1.7x+, split capitals from 1.6x+)
        if (
          !edActive &&
          (zoom >= 2.2 ||
            (isPlayerCap && zoom >= 1.7) ||
            (summary.changedOwnerIds.has(p.owner) && zoom >= 1.6))
        ) {
          const capLabel = ownerCountry?.capital || p.name;
          const capFont = Math.max(2.2 * curFontScale, Math.min(5.8 * curFontScale, (9.0 * curFontScale) / scale));
          ctx.font = `700 ${capFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
          ctx.fillText(capLabel, pxPos + 0.35 / scale, pyPos + outerR * 1.35 + 0.35 / scale);
          ctx.fillStyle = isPlayerCap ? '#fde047' : '#e2e8f0';
          ctx.fillText(capLabel, pxPos, pyPos + outerR * 1.35);
        }
        ctx.restore();
      }

      if (zoom >= PROVINCE_DETAIL_ZOOM) {
        for (const pid of vc.straitIds) {
          const p = curState.provinces[pid];
          if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          const s = 4 / scale;
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(p.cx - s / 2, p.cy - s / 2, s, s);
        }
      }

      // Dam / Hydroelectric markers (STRICTLY ONLY in Water / Barajlar map mode — never in political mode!)
      if (curMode === 'water') {
        for (const pid of summary.damProvIds) {
          const p = curState.provinces[pid];
          if (!p) continue;
          const hasDam =
            p.riverRole?.endsWith('_up') || p.riverRole?.endsWith('_upstream') || (p.buildings?.dam || 0) > 0;
          if (!hasDam) continue;
          if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          const dx = p.cx + 4.5 / scale;
          const dy = p.cy - 4.0 / scale;
          const r = 4.4 / scale;
          const isCutoff = Boolean(curState.countries[p.owner]?.damCutoffActive);
          ctx.save();
          ctx.fillStyle = isCutoff ? '#dc2626' : '#0284c7';
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 0.7 / scale;
          ctx.beginPath();
          ctx.arc(dx, dy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Stylized curved dam wall + water wave
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 0.9 / scale;
          ctx.beginPath();
          ctx.arc(dx, dy + r * 0.15, r * 0.55, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
          if (zoom >= 2.2) {
            const damLabel = getProvinceDamName(p);
            const dFont = Math.max(2.1 * curFontScale, Math.min(4.8 * curFontScale, (7.2 * curFontScale) / scale));
            ctx.font = `600 ${dFont}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
            ctx.fillText(damLabel, dx + 0.3 / scale, dy + r + 1.5 / scale);
            ctx.fillStyle = isCutoff ? '#fca5a5' : '#bae6fd';
            ctx.fillText(damLabel, dx, dy + r + 1.2 / scale);
          }
          ctx.restore();
        }
      }

      // Airbase markers (visible from 2.8x+ on owned/allied/enemy airfields)
      if (zoom >= 2.8) {
        for (const pid of summary.airbaseProvIds) {
          const p = curState.provinces[pid];
          if (!p || !(p.buildings.airbase && p.buildings.airbase > 0)) continue;
          if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          const ax = p.cx + 7.5 / scale;
          const ay = p.cy - 6.5 / scale;
          const r = 3.2 / scale;
          ctx.save();
          ctx.fillStyle = '#0ea5e9';
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 0.7 / scale;
          ctx.beginPath();
          ctx.arc(ax, ay, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ax - r * 0.55, ay);
          ctx.lineTo(ax + r * 0.55, ay);
          ctx.moveTo(ax, ay - r * 0.55);
          ctx.lineTo(ax, ay + r * 0.55);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Destroyed bridge & active flood markers when zoomed in
      if (zoom >= PROVINCE_DETAIL_ZOOM) {
        for (const p of Object.values(curState.provinces)) {
          if (!p.bridgeDestroyed && (!p.floodUntilDay || p.floodUntilDay <= curState.day)) continue;
          if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          if (p.bridgeDestroyed) {
            const bx = p.cx - 5.5 / scale;
            const by = p.cy - 5.5 / scale;
            const r = 2.6 / scale;
            ctx.save();
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 1.1 / scale;
            ctx.beginPath();
            ctx.moveTo(bx - r, by - r);
            ctx.lineTo(bx + r, by + r);
            ctx.moveTo(bx + r, by - r);
            ctx.lineTo(bx - r, by + r);
            ctx.stroke();
            ctx.restore();
          }
          if (p.floodUntilDay && p.floodUntilDay > curState.day) {
            const fx = p.cx - 5.5 / scale;
            const fy = p.cy + 5.5 / scale;
            ctx.save();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
            ctx.beginPath();
            ctx.arc(fx, fy, 2.2 / scale, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    // 4. Army Multi-Hop Movement Vectors, Cached NATO Unit Sprites, Fog of War ?, Clustering & Construction Indicators
    if (zoom >= 2.2 && curState.constructionQueue && curState.constructionQueue.length > 0) {
      const topProjByProv = new Map<number, typeof curState.constructionQueue[number]>();
      for (const proj of curState.constructionQueue) {
        if (!proj.isPaused && !topProjByProv.has(proj.provinceId)) {
          topProjByProv.set(proj.provinceId, proj);
        }
      }
      ctx.save();
      for (const [pid, proj] of topProjByProv.entries()) {
        const p = curState.provinces[pid];
        if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
        const pct = Math.max(5, Math.min(99, Math.round(((proj.totalDays - proj.daysRemaining) / Math.max(1, proj.totalDays)) * 100)));
        const tagW = 24 / scale;
        const tagH = 8 / scale;
        const tx = p.cx - tagW / 2;
        const ty = p.cy + 10.5 / scale;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 0.8 / scale;
        ctx.beginPath();
        ctx.roundRect(tx, ty, tagW, tagH, 1.8 / scale);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.font = `700 ${5.6 / scale}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🏗 %${pct}`, p.cx, ty + tagH / 2);
      }
      ctx.restore();
    }

    const getSeaAnchorPoint = (p: Province) =>
      p.portAnchor || vc.provSeaAnchor[p.id] || { x: p.cx, y: p.cy };

    const getUnitPoint = (unit: ArmyUnit | undefined, p: Province, slotIdx = 0) => {
      if (unit && isNavalUnit(unit.unitType)) {
        const base = getSeaAnchorPoint(p);
        const rawOff = unit.mapOffset || computeNavalSlotOffset(slotIdx);
        // Scale offset cleanly in screen space so fanned port ships stay adjacent without overlapping badges
        const fanScale = 3.1 / scale;
        return {
          x: base.x + rawOff.dx * fanScale,
          y: base.y + rawOff.dy * fanScale,
        };
      }
      return { x: p.cx, y: p.cy };
    };

    const armiesByProv = new Map<number, ArmyUnit[]>();
    if (curArmyDisplayMode !== 'off') {
      for (const a of Object.values(curState.armies)) {
        if (!armiesByProv.has(a.provinceId)) armiesByProv.set(a.provinceId, []);
        armiesByProv.get(a.provinceId)!.push(a);

        // Draw full route queue [provinceId, targetProvinceId, ...routeQueue]
        if (a.targetProvinceId !== null && curState.provinces[a.targetProvinceId]) {
          const isOwn = a.ownerId === curState.playerCountryId;
          const isEnemy = curState.countries[curState.playerCountryId]?.relations[a.ownerId]?.atWar;
          const isSelected = selArmies.includes(a.id);
          if (!isOwn && !isEnemy && zoom < PROVINCE_DETAIL_ZOOM) continue;
          if (curArmyDisplayMode === 'simple' && !isSelected) continue;

          const hops = [a.provinceId, a.targetProvinceId, ...(a.routeQueue || [])];
          const naval = isNavalUnit(a.unitType);
          for (let i = 0; i < hops.length - 1; i++) {
            const fromP = curState.provinces[hops[i]];
            const toP = curState.provinces[hops[i + 1]];
            if (!fromP || !toP) continue;
            const ptFrom = naval ? getSeaAnchorPoint(fromP) : { x: fromP.cx, y: fromP.cy };
            const ptTo = naval ? getSeaAnchorPoint(toP) : { x: toP.cx, y: toP.cy };
            const isSeaLeg =
              naval ||
              (!fromP.neighbors.includes(toP.id) &&
                !isAirUnit(a.unitType) &&
                !((a.attachedAirCapacity || 0) >= a.manpower));
            const color = isSeaLeg ? '#38bdf8' : isOwn ? '#fbbf24' : '#ef4444';

            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = (i === 0 ? 2.4 : 1.7) / scale;
            ctx.setLineDash(isSeaLeg ? [4 / scale, 3 / scale] : [6 / scale, 3.5 / scale]);
            if (!lowSpec) ctx.lineDashOffset = -wavePhase * px(3.8);
            ctx.beginPath();
            ctx.moveTo(ptFrom.x, ptFrom.y);
            ctx.lineTo(ptTo.x, ptTo.y);
            ctx.stroke();
            ctx.setLineDash([]);

            drawRouteArrowhead(ctx, ptFrom.x, ptFrom.y, ptTo.x, ptTo.y, 5 / scale, color);
            if (isSelected && i === 0 && zoom >= 1.8) {
              const etaDays = Math.max(1, (a.moveDaysRemaining || 2) + (a.routeQueue?.length || 0) * 3);
              const midX = (ptFrom.x + ptTo.x) / 2;
              const midY = (ptFrom.y + ptTo.y) / 2 - 4 / scale;
              ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
              ctx.font = `bold ${6.2 / scale}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(`ETA ${etaDays}g`, midX, midY);
            }
            ctx.restore();
          }
        }
      }
    }

    const activeBattleByProv = new Map<number, ActiveBattle>();
    for (const bat of Object.values(curState.battles || {})) {
      activeBattleByProv.set(bat.provinceId, bat);
    }

    const drawArmyBadge = (
      unitList: ArmyUnit[],
      cx: number,
      cy: number,
      pid: number,
      isNavalBadge: boolean,
      nextArmyBoxes: Array<{ provId: number; x: number; y: number; hw: number; hh: number; isNaval?: boolean; unitId?: string }>,
      nextDetailBoxes: Array<{ provId: number; x: number; y: number; hw: number; hh: number }>,
      specificUnitId?: string
    ) => {
      if (unitList.length === 0 || curArmyDisplayMode === 'off') return;
      const first = unitList[0];
      const isPlayerUnit = first.ownerId === curState.playerCountryId;
      const viewerRel = curState.countries[curState.playerCountryId]?.relations[first.ownerId];
      const isWarEnemy = Boolean(viewerRel?.atWar || first.ownerId.startsWith('REB_'));
      const isAllyUnit = Boolean((viewerRel?.allianceUntilDay || 0) > curState.day);

      const fogVis = isPlayerUnit
        ? { visible: true, exact: true, isQuestionMarker: false }
        : canSeeForeignArmy(curState, curState.playerCountryId, first);
      if (!fogVis.visible) return;
      if (!isPlayerUnit && !isWarEnemy && !isAllyUnit && !fogVis.isQuestionMarker && zoom < PROVINCE_DETAIL_ZOOM) return;

      const isSelected = unitList.some((a) => selArmies.includes(a.id));
      const allegiance: AllegianceKind = fogVis.isQuestionMarker
        ? 'fog'
        : isPlayerUnit
        ? 'player'
        : isWarEnemy
        ? 'enemy'
        : isAllyUnit
        ? 'ally'
        : 'neutral';

      const sprite = getCachedArmySprite(
        fogVis.isQuestionMarker ? 'fog_unknown' : first.unitType,
        allegiance,
        curArmySymbolStyle,
        isSelected
      );

      const compact = curArmyDisplayMode === 'simple' && !isSelected;
      const iconW = (compact ? 14 : 17) / scale;
      const iconH = (compact ? 10 : 12) / scale;
      const badgeScale = Math.max(0.88, Math.min(1.18, curFontScale));

      const sumMan = unitList.reduce((s, x) => s + x.manpower, 0);
      const visibility = isPlayerUnit ? 'exact' : getArmyIntelVisibility(curState, curState.playerCountryId, first);
      const clusterMode = zoom < 3.2 && unitList.length > 1 && !fogVis.isQuestionMarker;
      const manpowerText = fogVis.isQuestionMarker
        ? '?'
        : clusterMode
        ? `${unitList.length}b · ${formatMaskedManpower(sumMan, visibility)}`
        : formatMaskedManpower(sumMan, visibility);

      const bw = compact ? iconW + 2 / scale : (clusterMode ? 48 : 37) / scale;
      const bh = (compact ? 11.5 : 14) / scale;
      const bx = cx - bw / 2;
      const by = cy - bh / 2;

      if (!compact) {
        ctx.fillStyle = isPlayerUnit
          ? isNavalBadge
            ? '#0c4a6e'
            : '#1e3a8a'
          : fogVis.isQuestionMarker
          ? '#1e293b'
          : isWarEnemy
          ? '#7f1d1d'
          : isAllyUnit
          ? '#065f46'
          : '#334155';
        ctx.strokeStyle = isSelected ? '#facc15' : fogVis.isQuestionMarker ? '#f59e0b' : isNavalBadge ? '#7dd3fc' : '#f8fafc';
        ctx.lineWidth = (isSelected ? 2.1 : 1.0) / scale;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 2 / scale);
        ctx.fill();
        ctx.stroke();
      }

      if (sprite) {
        ctx.drawImage(sprite, compact ? cx - iconW / 2 : bx + 1.4 / scale, cy - iconH / 2, iconW, iconH);
      } else {
        drawUnitTypeGlyph(ctx, first.unitType, bx + 7 / scale, cy, 3.4 / scale);
      }

      if (!compact) {
        ctx.fillStyle = fogVis.isQuestionMarker ? '#fbbf24' : '#ffffff';
        ctx.font = `bold ${((visibility === 'estimate' ? 6.8 : 8.0) * badgeScale) / scale}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(manpowerText, bx + iconW + (bw - iconW) / 2, cy);
      }

      if (isPlayerUnit) {
        nextArmyBoxes.push({
          provId: pid,
          x: cx,
          y: cy,
          hw: bw / 2 + 2 / scale,
          hh: bh / 2 + 2 / scale,
          isNaval: isNavalBadge,
          unitId: specificUnitId,
        });
        if (isSelected) {
          const btnLabel = inspectorOpen ? 'Detayları Gizle' : 'Detayları Göster';
          ctx.font = `600 ${(7.4 * badgeScale) / scale}px "Plus Jakarta Sans", system-ui, sans-serif`;
          const textW = ctx.measureText(btnLabel).width;
          const btnW = Math.max(54 / scale, textW + 9 / scale);
          const btnH = bh;
          const btnX = bx + bw + 3 / scale;
          const btnY = by;

          ctx.fillStyle = inspectorOpen ? '#f59e0b' : 'rgba(15, 23, 42, 0.94)';
          ctx.strokeStyle = inspectorOpen ? '#fef08a' : '#f59e0b';
          ctx.lineWidth = 1.05 / scale;
          ctx.beginPath();
          ctx.roundRect(btnX, btnY, btnW, btnH, 2.5 / scale);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = inspectorOpen ? '#0f172a' : '#fde68a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(btnLabel, btnX + btnW / 2, btnY + btnH / 2 + 0.3 / scale);

          nextDetailBoxes.push({
            provId: pid,
            x: btnX + btnW / 2,
            y: btnY + btnH / 2,
            hw: btnW / 2 + 2.5 / scale,
            hh: btnH / 2 + 2.5 / scale,
          });
        }
      }
    };

    const nextArmyBoxes: Array<{ provId: number; x: number; y: number; hw: number; hh: number; isNaval?: boolean; unitId?: string }> = [];
    const nextDetailBoxes: Array<{ provId: number; x: number; y: number; hw: number; hh: number }> = [];
    if (curArmyDisplayMode !== 'off') {
      for (const [pid, list] of armiesByProv.entries()) {
        const p = curState.provinces[pid];
        if (!p) continue;
        const anchorCheck = getSeaAnchorPoint(p);
        const inLandView = p.cx >= vMinX - 45 && p.cx <= vMaxX + 45 && p.cy >= vMinY - 45 && p.cy <= vMaxY + 45;
        const inSeaView = anchorCheck.x >= vMinX - 45 && anchorCheck.x <= vMaxX + 45 && anchorCheck.y >= vMinY - 45 && anchorCheck.y <= vMaxY + 45;
        if (!inLandView && !inSeaView) continue;

        const landList = list.filter((a) => !isNavalUnit(a.unitType));
        const navalList = list.filter((a) => isNavalUnit(a.unitType));
        const bat = activeBattleByProv.get(pid);

        if (landList.length > 0 && inLandView) {
          if (bat) {
            const atkUnits = landList.filter(
              (a) => a.ownerId === bat.attackerCountryId || bat.attackerArmyIds.includes(a.id)
            );
            const defUnits = landList.filter(
              (a) => a.ownerId === bat.defenderCountryId || bat.defenderArmyIds.includes(a.id)
            );
            const offset = 21 / scale;

            ctx.save();
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.4 / scale;
            ctx.beginPath();
            ctx.moveTo(p.cx - 4 / scale, p.cy - 4 / scale);
            ctx.lineTo(p.cx + 4 / scale, p.cy + 4 / scale);
            ctx.moveTo(p.cx + 4 / scale, p.cy - 4 / scale);
            ctx.lineTo(p.cx - 4 / scale, p.cy + 4 / scale);
            ctx.stroke();
            ctx.restore();

            drawArmyBadge(atkUnits, p.cx - offset, p.cy, pid, false, nextArmyBoxes, nextDetailBoxes);
            drawArmyBadge(defUnits, p.cx + offset, p.cy, pid, false, nextArmyBoxes, nextDetailBoxes);
          } else {
            drawArmyBadge(landList, p.cx, p.cy, pid, false, nextArmyBoxes, nextDetailBoxes);
          }
        }

        if (navalList.length > 0 && inSeaView) {
          if (bat) {
            const seaPt = getSeaAnchorPoint(p);
            const atkSea = navalList.filter(
              (a) => a.ownerId === bat.attackerCountryId || bat.attackerArmyIds.includes(a.id)
            );
            const defSea = navalList.filter(
              (a) => a.ownerId === bat.defenderCountryId || bat.defenderArmyIds.includes(a.id)
            );
            const offset = 18 / scale;
            drawArmyBadge(atkSea, seaPt.x - offset, seaPt.y, pid, true, nextArmyBoxes, nextDetailBoxes);
            drawArmyBadge(defSea, seaPt.x + offset, seaPt.y, pid, true, nextArmyBoxes, nextDetailBoxes);
          } else if (zoom < 3.2 && navalList.length > 1) {
            const seaPt = getSeaAnchorPoint(p);
            drawArmyBadge(navalList, seaPt.x, seaPt.y, pid, true, nextArmyBoxes, nextDetailBoxes);
          } else {
            // Render every naval unit visibly on open water with deterministic fan offset around portAnchor
            const sortedNav = [...navalList].sort((a, b) => a.id.localeCompare(b.id));
            sortedNav.forEach((navUnit, idx) => {
              const pt = getUnitPoint(navUnit, p, idx);
              drawArmyBadge([navUnit], pt.x, pt.y, pid, true, nextArmyBoxes, nextDetailBoxes, navUnit.id);
            });
          }
        }
      }
    }
    visibleArmyBoxesRef.current = nextArmyBoxes;
    visibleArmyDetailBoxesRef.current = nextDetailBoxes;

    // 4b. Province Siege Occupation Progress Bars
    for (const pid of summary.siegeProvIds) {
      const p = curState.provinces[pid];
      if (!p || !p.occupationProgress || p.occupationProgress <= 0) continue;
      if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
      const barW = 28 / scale;
      const barH = 3.5 / scale;
      const barX = p.cx - barW / 2;
      const barY = p.cy + 10 / scale;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(barX, barY, barW * (Math.min(100, p.occupationProgress) / 100), barH);
    }

    // 4b-ii. Active Territorial Waters Naval Trespass Warning Rings
    for (const nw of curState.navalWarnings || []) {
      const p = curState.provinces[nw.provinceId];
      if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
      const rem = Math.max(0, nw.deadlineDay - curState.day);
      ctx.save();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.6 / scale;
      ctx.setLineDash([4 / scale, 2.5 / scale]);
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, 15 / scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const tagW = 54 / scale;
      const tagH = 11 / scale;
      ctx.fillStyle = 'rgba(124, 45, 18, 0.92)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 0.9 / scale;
      ctx.beginPath();
      ctx.roundRect(p.cx - tagW / 2, p.cy - 22 / scale, tagW, tagH, 2 / scale);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fed7aa';
      ctx.font = `bold ${6.5 / scale}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`UYARI · ${rem}g`, p.cx, p.cy - 16.5 / scale);
      ctx.restore();
    }

    // 4c. Live Active Battle Clashes (Clickable Clash Mode cards with progress bar + casualties + remaining)
    const nextBattleBoxes: Array<{ battleId: string; provId: number; x: number; y: number; hw: number; hh: number }> = [];
    for (const bat of Object.values(curState.battles || {})) {
      const p = curState.provinces[bat.provinceId];
      if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;

      const atkRemaining = Object.values(curState.armies)
        .filter((a) => a.provinceId === bat.provinceId && (a.ownerId === bat.attackerCountryId || bat.attackerArmyIds.includes(a.id)))
        .reduce((s, a) => s + a.manpower, 0);
      const defRemaining = Object.values(curState.armies)
        .filter((a) => a.provinceId === bat.provinceId && (a.ownerId === bat.defenderCountryId || bat.defenderArmyIds.includes(a.id)))
        .reduce((s, a) => s + a.manpower, 0);

      const boxW = 78 / scale;
      const boxH = 26 / scale;
      const cx = p.cx;
      const cy = p.cy - 22 / scale;
      const progPct = Math.max(5, Math.min(100, bat.progress ?? 12));

      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.4 / scale;
      ctx.beginPath();
      ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 3 / scale);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fbbf24';
      ctx.font = `bold ${6.8 / scale}px "JetBrains Mono", monospace`;
      ctx.fillText(
        `⚔ ${(atkRemaining / 1000).toFixed(1)}K vs ${(defRemaining / 1000).toFixed(1)}K`,
        cx,
        cy - 6.5 / scale
      );

      // Battle progress bar inside map badge
      const pbW = boxW - 10 / scale;
      const pbH = 2.6 / scale;
      const pbX = cx - pbW / 2;
      const pbY = cy - 0.5 / scale;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(pbX, pbY, pbW, pbH);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pbX, pbY, pbW * (progPct / 100), pbH);

      ctx.fillStyle = '#fca5a5';
      ctx.font = `${6.1 / scale}px "JetBrains Mono", monospace`;
      ctx.fillText(
        `Ölü -${bat.attackerCasualties}/-${bat.defenderCasualties} · %${progPct}`,
        cx,
        cy + 7.2 / scale
      );

      nextBattleBoxes.push({
        battleId: bat.id,
        provId: bat.provinceId,
        x: cx,
        y: cy,
        hw: boxW / 2 + 2 / scale,
        hh: boxH / 2 + 2 / scale,
      });
    }
    visibleBattleBoxesRef.current = nextBattleBoxes;

    ctx.restore();

    if (curBox) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      const rx = Math.min(curBox.x1, curBox.x2);
      const ry = Math.min(curBox.y1, curBox.y2);
      const rw = Math.abs(curBox.x2 - curBox.x1);
      const rh = Math.abs(curBox.y2 - curBox.y1);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }

    const frameElapsed = performance.now() - frameStart;
    recordPerfSample('render', 'WorldMapCanvas.drawNow', frameElapsed, curState.speed === 0);
    if (frameElapsed > WAVE_CONFIG.adaptiveSkipThresholdMs) {
      waveThrottleRef.current = Math.min(2, waveThrottleRef.current + 1);
    } else if (frameElapsed < WAVE_CONFIG.adaptiveSkipThresholdMs * 0.65 && waveThrottleRef.current > 0) {
      waveThrottleRef.current = Math.max(0, waveThrottleRef.current - 1);
    }
  }, []);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      drawNow();
    });
  }, [drawNow]);

  const syncZoomBadge = useCallback(() => {
    const z = camRef.current.zoom;
    const detailOn = z >= PROVINCE_DETAIL_ZOOM;
    setZoomLabel((prev) => {
      const rounded = Math.round(z * 10) / 10;
      if (prev.zoom === rounded && prev.detailOn === detailOn) return prev;
      return { zoom: rounded, detailOn };
    });
  }, []);

  // Re-draw when game state, selection, mapMode, labelEditor, or boxSelect changes
  useEffect(() => {
    scheduleDraw();
  }, [
    state,
    mapMode,
    showAgreementsOnMap,
    showArmedGroupsOverlay,
    highlightedRelationsCountryId,
    selectedProvinceId,
    selectedCountryId,
    selectedArmyIds,
    armyInspectorOpen,
    armyDisplayMode,
    armySymbolStyle,
    lowSpecMode,
    waveAnimationEnabled,
    boxSelect,
    hoveredProv,
    labelEditorActive,
    labelEditorFilter,
    countryLabelOverrides,
    provinceLabelOverrides,
    selectedEditLabel,
    peaceMapPickMode,
    peacePickEnemyIds,
    peaceSelectedProvinceIds,
    scheduleDraw,
  ]);

  useEffect(() => {
    const onResize = () => scheduleDraw();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [scheduleDraw]);

  // Runs even when game speed === 0 (paused), pauses on hidden tab, disabled via Settings toggle
  useEffect(() => {
    if (lowSpecMode || !waveAnimationEnabled) return;
    const onVisibility = () => {
      if (!document.hidden) scheduleDraw();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      wavePhaseRef.current = performance.now() * WAVE_CONFIG.baseSpeed;
      scheduleDraw();
    }, WAVE_CONFIG.frameIntervalMs);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(timer);
    };
  }, [lowSpecMode, waveAnimationEnabled, scheduleDraw]);

  const centerOnCapital = useCallback(() => {
    const cap =
      Object.values(state.provinces).find((p) => p.owner === state.playerCountryId && p.isCapital) ||
      Object.values(state.provinces).find((p) => p.owner === state.playerCountryId);
    if (cap) {
      camRef.current = { x: cap.cx, y: cap.cy, zoom: 3.0 };
      syncZoomBadge();
      scheduleDraw();
    }
  }, [state.playerCountryId, state.provinces, scheduleDraw, syncZoomBadge]);

  useEffect(() => {
    centerOnCapital();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!focusProvinceRequest) return;
    const p = state.provinces[focusProvinceRequest.id];
    if (p) {
      camRef.current = {
        x: p.cx,
        y: p.cy,
        zoom: Math.max(camRef.current.zoom, 7.6),
      };
      syncZoomBadge();
      scheduleDraw();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusProvinceRequest]);

  useEffect(() => {
    if (!focusCountryRequest) return;
    const cap =
      Object.values(state.provinces).find((p) => p.owner === focusCountryRequest.iso3 && p.isCapital) ||
      Object.values(state.provinces).find((p) => p.owner === focusCountryRequest.iso3);
    if (cap) {
      camRef.current = {
        x: cap.cx,
        y: cap.cy,
        zoom: 5.2,
      };
      syncZoomBadge();
      scheduleDraw();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusCountryRequest]);

  const getScale = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return 1;
    const dpr = lowSpecMode ? 1 : Math.min(window.devicePixelRatio || 1, 2.25);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(300, Math.floor(rect.width * dpr));
    return camRef.current.zoom * (cw / 1600);
  }, [lowSpecMode]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { wx: 0, wy: 0, sx: 0, sy: 0 };
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const dpr = lowSpecMode ? 1 : Math.min(window.devicePixelRatio || 1, 2.25);
      const cw = Math.max(300, Math.floor(rect.width * dpr));
      const ch = Math.max(200, Math.floor(rect.height * dpr));
      const { x: camX, y: camY, zoom } = camRef.current;
      const scale = zoom * (cw / 1600);
      const wx = (sx * dpr - cw / 2) / scale + camX;
      const wy = (sy * dpr - ch / 2) / scale + camY;
      return { wx, wy, sx, sy };
    },
    [lowSpecMode]
  );

  const pickProvinceAtWorld = useCallback(
    (wx: number, wy: number): Province | null => {
      for (const cGeo of vectorCache.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
        if (!pointInRings(wx, wy, cGeo.rings)) continue;

        const pids = vectorCache.provIdsByCore[cGeo.iso3] || [];
        for (const pid of pids) {
          const p = state.provinces[pid];
          const pGeo = vectorCache.provGeo[pid];
          if (!p || !pGeo) continue;
          const [px1, py1, px2, py2] = pGeo.bbox;
          if (wx < px1 || wx > px2 || wy < py1 || wy > py2) continue;
          if (pointInRings(wx, wy, p.polys && p.polys.length > 0 ? p.polys : [p.poly])) {
            return p;
          }
        }

        let bestInCountry: Province | null = null;
        let bestDist = Infinity;
        for (const pid of pids) {
          const p = state.provinces[pid];
          if (!p) continue;
          const d = Math.hypot(p.cx - wx, p.cy - wy);
          if (d < bestDist) {
            bestDist = d;
            bestInCountry = p;
          }
        }
        if (bestInCountry) return bestInCountry;
      }

      const scale = getScale();
      const maxWorldRadius = Math.min(18, 16 / Math.max(0.5, scale));
      let nearest: Province | null = null;
      let nearestD = maxWorldRadius;
      for (const p of Object.values(state.provinces)) {
        const d = Math.hypot(p.cx - wx, p.cy - wy);
        if (d < nearestD) {
          nearestD = d;
          nearest = p;
        }
      }
      return nearest;
    },
    [vectorCache, getScale, state.provinces]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (e.key === 'Home' || e.key.toLowerCase() === 'k') {
        centerOnCapital();
      } else if (e.key === '+' || e.key === '=') {
        camRef.current.zoom = Math.min(MAX_MAP_ZOOM, camRef.current.zoom * 1.25);
        syncZoomBadge();
        scheduleDraw();
      } else if (e.key === '-' || e.key === '_') {
        camRef.current.zoom = Math.max(0.75, camRef.current.zoom / 1.25);
        syncZoomBadge();
        scheduleDraw();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [centerOnCapital, scheduleDraw, syncZoomBadge]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    camRef.current.zoom = Math.max(0.75, Math.min(MAX_MAP_ZOOM, camRef.current.zoom * factor));
    syncZoomBadge();
    scheduleDraw();
  };

  const pickEditLabelAtWorld = (wx: number, wy: number) => {
    if (!labelEditorActive) return null;
    const scale = getScale();
    const minPadX = 8 / Math.max(0.5, scale);
    const minPadY = 7 / Math.max(0.5, scale);
    const boxes = visibleLabelBoxesRef.current;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (Math.abs(wx - b.x) <= Math.max(b.hw, minPadX) && Math.abs(wy - b.y) <= Math.max(b.hh, minPadY)) {
        return b;
      }
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (labelEditorActive && e.button === 0 && !e.shiftKey) {
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      const hitLabel = pickEditLabelAtWorld(wx, wy);
      if (hitLabel) {
        dragLabelRef.current = {
          kind: hitLabel.kind,
          id: hitLabel.id,
          offsetX: hitLabel.x - wx,
          offsetY: hitLabel.y - wy,
          moved: false,
        };
        setIsDraggingLabel(true);
        onSelectEditLabel?.(
          hitLabel.kind === 'country'
            ? { kind: 'country', id: hitLabel.id }
            : { kind: 'province', id: hitLabel.id }
        );
        return;
      }
    }

    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camX: camRef.current.x,
      camY: camRef.current.y,
      shift: e.shiftKey,
    };
    if (e.shiftKey) {
      setBoxSelect({ x1: sx, y1: sy, x2: sx, y2: sy });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const { wx, wy, sx, sy } = screenToWorld(e.clientX, e.clientY);

    if (tooltipRef.current) {
      tooltipRef.current.style.left = `${Math.min(window.innerWidth - 230, sx + 14)}px`;
      tooltipRef.current.style.top = `${Math.min(window.innerHeight - 120, sy + 14)}px`;
    }

    if (dragLabelRef.current) {
      const nx = Math.round(Math.max(10, Math.min(mapData.width - 10, wx + dragLabelRef.current.offsetX)) * 10) / 10;
      const ny = Math.round(Math.max(10, Math.min(mapData.height - 10, wy + dragLabelRef.current.offsetY)) * 10) / 10;
      dragLabelRef.current.moved = true;
      const target =
        dragLabelRef.current.kind === 'country'
          ? ({ kind: 'country', id: String(dragLabelRef.current.id) } as const)
          : ({ kind: 'province', id: Number(dragLabelRef.current.id) } as const);
      onMoveEditLabel?.(target, nx, ny);
      return;
    }

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;

      if (dragRef.current.shift) {
        setBoxSelect((prev) => (prev ? { ...prev, x2: sx, y2: sy } : null));
      } else {
        const canvas = canvasRef.current;
        const factor =
          ((1600 / Math.max(300, canvas?.clientWidth || 1600)) * sensitivity) /
          camRef.current.zoom;
        camRef.current.x = Math.max(30, Math.min(mapData.width - 30, dragRef.current.camX - dx * factor));
        camRef.current.y = Math.max(30, Math.min(mapData.height - 30, dragRef.current.camY - dy * factor));
        scheduleDraw();
      }
      return;
    }

    const p = pickProvinceAtWorld(wx, wy);
    if (hoveredProvRef.current?.id !== p?.id) {
      hoveredProvRef.current = p;
      setHoveredProv(p);
      scheduleDraw();
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (dragLabelRef.current) {
      dragLabelRef.current = null;
      setIsDraggingLabel(false);
      return;
    }

    const wasMoved = dragRef.current.moved;
    const wasShift = dragRef.current.shift;
    dragRef.current.active = false;

    if (wasShift && boxSelect) {
      const rect = canvasRef.current?.getBoundingClientRect();
      const { wx: wx1, wy: wy1 } = screenToWorld(
        (rect?.left || 0) + boxSelect.x1,
        (rect?.top || 0) + boxSelect.y1
      );
      const { wx: wx2, wy: wy2 } = screenToWorld(
        (rect?.left || 0) + boxSelect.x2,
        (rect?.top || 0) + boxSelect.y2
      );
      const minX = Math.min(wx1, wx2);
      const maxX = Math.max(wx1, wx2);
      const minY = Math.min(wy1, wy2);
      const maxY = Math.max(wy1, wy2);
      const inside = Object.values(state.armies)
        .filter((a) => {
          if (a.ownerId !== state.playerCountryId) return false;
          const p = state.provinces[a.provinceId];
          if (!p) return false;
          const anchor = isNavalUnit(a.unitType)
            ? p.portAnchor || vectorCache.provSeaAnchor[p.id] || { x: p.cx, y: p.cy }
            : { x: p.cx, y: p.cy };
          return anchor.x >= minX && anchor.x <= maxX && anchor.y >= minY && anchor.y <= maxY;
        })
        .map((a) => a.id);
      if (inside.length > 0) onSelectArmies(inside, true);
      setBoxSelect(null);
      return;
    }
    setBoxSelect(null);

    if (!wasMoved && e.button === 0) {
      if (labelEditorActive) {
        onSelectEditLabel?.(null);
        return;
      }
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      const p = pickProvinceAtWorld(wx, wy);

      if (peaceMapPickMode && p && peacePickEnemyIds?.includes(p.owner)) {
        onTogglePeaceProvince?.(p.id);
        return;
      }

      if (airStrikeTargetMode && p) {
        const strikeCheck = canAirStrikeProvince(state, state.playerCountryId, p.id, selectedArmyIds[0]);
        if (strikeCheck.ok || p.owner !== state.playerCountryId) {
          onAirStrikeOrder?.(p.id);
        }
        return;
      }

      // Clicking the on-map 'Detayları Göster / Gizle' button toggles the army inspector without moving troops
      const hitDetailBox = visibleArmyDetailBoxesRef.current.find(
        (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
      );
      if (hitDetailBox) {
        onToggleArmyInspector?.();
        return;
      }

      // Shift+click on an army badge toggles it into selection even if move mode is armed
      const hitArmyBox = visibleArmyBoxesRef.current.find(
        (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
      );
      if (hitArmyBox && e.shiftKey) {
        const myArmiesHere = hitArmyBox.unitId
          ? [hitArmyBox.unitId]
          : Object.values(state.armies)
              .filter(
                (a) =>
                  a.provinceId === hitArmyBox.provId &&
                  a.ownerId === state.playerCountryId &&
                  (hitArmyBox.isNaval === undefined || isNavalUnit(a.unitType) === hitArmyBox.isNaval)
              )
              .map((a) => a.id);
        if (myArmiesHere.length > 0) {
          const merged = new Set(selectedArmyIds);
          for (const id of myArmiesHere) {
            if (merged.has(id)) merged.delete(id);
            else merged.add(id);
          }
          onSelectArmies([...merged], merged.size > 0);
          return;
        }
      }

      // If Peace Map Pick Mode is active, clicking an enemy province toggles it in annex list!
      if (peaceMapPickMode && p && peacePickEnemyIds?.includes(p.owner)) {
        onTogglePeaceProvince?.(p.id);
        return;
      }

      // If move-target mode is active with selected armies, left-click on a destination province marches immediately!
      if (armyMoveTargetMode && selectedArmyIds.length > 0) {
        if (!p) {
          onSelectArmies([], false);
          return;
        }
        const allAlreadyHere = selectedArmyIds.every((id) => state.armies[id]?.provinceId === p.id);
        if (allAlreadyHere) {
          onCancelArmyMoveTargetMode?.();
          return;
        }
        for (const aId of selectedArmyIds) {
          onMoveArmyOrder(aId, p.id);
        }
        onCancelArmyMoveTargetMode?.();
        return;
      }

      // Check direct click on a live Battle Clash badge first (when not dispatching army move target)
      const hitBattleBox = visibleBattleBoxesRef.current.find(
        (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
      );
      if (hitBattleBox) {
        onOpenClashBattle?.(hitBattleBox.battleId);
        if (camRef.current.zoom >= PROVINCE_DETAIL_ZOOM) {
          onSelectCountry(null);
          onSelectProvince(hitBattleBox.provId);
        }
        return;
      }

      // Check direct click on an own army/fleet badge -> select & arm immediate click-to-march!
      if (hitArmyBox) {
        const myArmiesHere = hitArmyBox.unitId
          ? [hitArmyBox.unitId]
          : Object.values(state.armies)
              .filter(
                (a) =>
                  a.provinceId === hitArmyBox.provId &&
                  a.ownerId === state.playerCountryId &&
                  (hitArmyBox.isNaval === undefined || isNavalUnit(a.unitType) === hitArmyBox.isNaval)
              )
              .map((a) => a.id);
        if (myArmiesHere.length > 0) {
          onSelectArmies(myArmiesHere, true);
          if (camRef.current.zoom >= PROVINCE_DETAIL_ZOOM) {
            onSelectCountry(null);
            onSelectProvince(hitArmyBox.provId);
          }
          return;
        }
      }

      if (p) {
        if (camRef.current.zoom >= PROVINCE_DETAIL_ZOOM) {
          onSelectCountry(null);
          onSelectProvince(p.id);
        } else {
          onSelectProvince(null);
          onSelectCountry(p.owner);
        }
        const myArmiesHere = Object.values(state.armies)
          .filter((a) => a.provinceId === p.id && a.ownerId === state.playerCountryId)
          .map((a) => a.id);
        if (myArmiesHere.length > 0) {
          onSelectArmies(myArmiesHere, false);
        }
      } else {
        onSelectProvince(null);
        onSelectCountry(null);
      }
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      if (labelEditorActive) {
        const { wx, wy } = screenToWorld(t.clientX, t.clientY);
        const hitLabel = pickEditLabelAtWorld(wx, wy);
        if (hitLabel) {
          dragLabelRef.current = {
            kind: hitLabel.kind,
            id: hitLabel.id,
            offsetX: hitLabel.x - wx,
            offsetY: hitLabel.y - wy,
            moved: false,
          };
          setIsDraggingLabel(true);
          onSelectEditLabel?.(
            hitLabel.kind === 'country'
              ? { kind: 'country', id: hitLabel.id }
              : { kind: 'province', id: hitLabel.id }
          );
          return;
        }
      }
      dragRef.current = {
        active: true,
        moved: false,
        startX: t.clientX,
        startY: t.clientY,
        camX: camRef.current.x,
        camY: camRef.current.y,
        shift: false,
      };
      pinchDistRef.current = null;
    } else if (e.touches.length === 2) {
      dragLabelRef.current = null;
      setIsDraggingLabel(false);
      dragRef.current.active = false;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistRef.current = Math.hypot(dx, dy);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && dragLabelRef.current) {
      const t = e.touches[0];
      const { wx, wy } = screenToWorld(t.clientX, t.clientY);
      const nx = Math.round(Math.max(10, Math.min(mapData.width - 10, wx + dragLabelRef.current.offsetX)) * 10) / 10;
      const ny = Math.round(Math.max(10, Math.min(mapData.height - 10, wy + dragLabelRef.current.offsetY)) * 10) / 10;
      dragLabelRef.current.moved = true;
      const target =
        dragLabelRef.current.kind === 'country'
          ? ({ kind: 'country', id: String(dragLabelRef.current.id) } as const)
          : ({ kind: 'province', id: Number(dragLabelRef.current.id) } as const);
      onMoveEditLabel?.(target, nx, ny);
      return;
    }
    if (e.touches.length === 1 && dragRef.current.active) {
      const t = e.touches[0];
      const dx = t.clientX - dragRef.current.startX;
      const dy = t.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
      const canvas = canvasRef.current;
      const factor =
        ((1600 / Math.max(300, canvas?.clientWidth || 1600)) * sensitivity) /
        camRef.current.zoom;
      camRef.current.x = Math.max(30, Math.min(mapData.width - 30, dragRef.current.camX - dx * factor));
      camRef.current.y = Math.max(30, Math.min(mapData.height - 30, dragRef.current.camY - dy * factor));
      scheduleDraw();
    } else if (e.touches.length === 2 && pinchDistRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / Math.max(10, pinchDistRef.current);
      pinchDistRef.current = dist;
      camRef.current.zoom = Math.max(0.75, Math.min(MAX_MAP_ZOOM, camRef.current.zoom * ratio));
      syncZoomBadge();
      scheduleDraw();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (dragLabelRef.current) {
      dragLabelRef.current = null;
      setIsDraggingLabel(false);
      return;
    }
    if (!dragRef.current.moved && e.changedTouches.length === 1 && e.touches.length === 0) {
      if (labelEditorActive) {
        onSelectEditLabel?.(null);
      } else {
        const t = e.changedTouches[0];
        const { wx, wy } = screenToWorld(t.clientX, t.clientY);
        const p = pickProvinceAtWorld(wx, wy);

        if (peaceMapPickMode && p && peacePickEnemyIds?.includes(p.owner)) {
          onTogglePeaceProvince?.(p.id);
          dragRef.current.active = false;
          pinchDistRef.current = null;
          return;
        }

        if (airStrikeTargetMode && p) {
          const strikeCheck = canAirStrikeProvince(state, state.playerCountryId, p.id, selectedArmyIds[0]);
          if (strikeCheck.ok || p.owner !== state.playerCountryId) {
            onAirStrikeOrder?.(p.id);
          }
          dragRef.current.active = false;
          pinchDistRef.current = null;
          return;
        }

        const hitDetailTouch = visibleArmyDetailBoxesRef.current.find(
          (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
        );
        if (hitDetailTouch) {
          onToggleArmyInspector?.();
          dragRef.current.active = false;
          pinchDistRef.current = null;
          return;
        }

        if (peaceMapPickMode && p && peacePickEnemyIds?.includes(p.owner)) {
          onTogglePeaceProvince?.(p.id);
          dragRef.current.active = false;
          pinchDistRef.current = null;
          return;
        }

        if (armyMoveTargetMode && selectedArmyIds.length > 0) {
          if (!p) {
            onSelectArmies([], false);
          } else if (selectedArmyIds.every((id) => state.armies[id]?.provinceId === p.id)) {
            onCancelArmyMoveTargetMode?.();
          } else {
            for (const aId of selectedArmyIds) {
              onMoveArmyOrder(aId, p.id);
            }
            onCancelArmyMoveTargetMode?.();
          }
          dragRef.current.active = false;
          pinchDistRef.current = null;
          return;
        }

        const hitBattleTouch = visibleBattleBoxesRef.current.find(
          (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
        );
        if (hitBattleTouch) {
          onOpenClashBattle?.(hitBattleTouch.battleId);
          dragRef.current.active = false;
          pinchDistRef.current = null;
          return;
        }

        const hitArmyTouch = visibleArmyBoxesRef.current.find(
          (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
        );
        if (hitArmyTouch) {
          const myArmiesHere = Object.values(state.armies)
            .filter((a) => a.provinceId === hitArmyTouch.provId && a.ownerId === state.playerCountryId)
            .map((a) => a.id);
          if (myArmiesHere.length > 0) {
            onSelectArmies(myArmiesHere, true);
            dragRef.current.active = false;
            pinchDistRef.current = null;
            return;
          }
        }

        if (p) {
          if (camRef.current.zoom >= PROVINCE_DETAIL_ZOOM) {
            onSelectCountry(null);
            onSelectProvince(p.id);
          } else {
            onSelectProvince(null);
            onSelectCountry(p.owner);
          }
          const myArmiesHere = Object.values(state.armies)
            .filter((a) => a.provinceId === p.id && a.ownerId === state.playerCountryId)
            .map((a) => a.id);
          if (myArmiesHere.length > 0) {
            onSelectArmies(myArmiesHere, false);
          }
        } else {
          onSelectProvince(null);
          onSelectCountry(null);
        }
      }
    }
    dragRef.current.active = false;
    pinchDistRef.current = null;
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (selectedArmyIds.length === 0) return;
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const p = pickProvinceAtWorld(wx, wy);
    if (p) {
      for (const aId of selectedArmyIds) {
        onMoveArmyOrder(aId, p.id);
      }
    }
  };

  const hoveredOwner = hoveredProv ? state.countries[hoveredProv.owner] : null;
  const hoveredOccupier = hoveredProv?.occupiedBy ? state.countries[hoveredProv.occupiedBy] : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#071324] select-none">
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onDoubleClick={(e) => {
          const { wx, wy } = screenToWorld(e.clientX, e.clientY);
          const p = pickProvinceAtWorld(wx, wy);
          camRef.current = {
            x: p ? p.cx : wx,
            y: p ? p.cy : wy,
            zoom: Math.min(MAX_MAP_ZOOM, Math.max(14, camRef.current.zoom * 1.95)),
          };
          if (p) {
            onSelectCountry(null);
            onSelectProvince(p.id);
          }
          syncZoomBadge();
          scheduleDraw();
        }}
        onMouseDown={(e) => measureClick('WorldMapCanvas', 'handleMouseDown', () => handleMouseDown(e))}
        onMouseMove={handleMouseMove}
        onMouseUp={(e) => measureClick('WorldMapCanvas', 'handleMouseUp', () => handleMouseUp(e))}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={(e) => measureClick('WorldMapCanvas', 'handleTouchEnd', () => handleTouchEnd(e))}
        onContextMenu={(e) => measureClick('WorldMapCanvas', 'handleContextMenu', () => handleContextMenu(e))}
        className={`w-full h-full block touch-none ${
          isDraggingLabel
            ? 'cursor-move'
            : armyMoveTargetMode || airStrikeTargetMode || peaceMapPickMode
            ? 'cursor-crosshair'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Quick Zoom / Capital Controls + Active Warscore + LOD Indicator */}
      <div
        className={`absolute bottom-14 ${
          rightPanelOpen ? 'right-4 sm:right-[344px]' : 'right-4'
        } flex flex-col items-end gap-1 z-20 transition-all duration-150`}
      >
        {(() => {
          const activePlayerWars = Object.values(state.wars).filter(
            (w) => w.attackers.includes(state.playerCountryId) || w.defenders.includes(state.playerCountryId)
          );
          if (activePlayerWars.length === 0) return null;
          return activePlayerWars.slice(0, 2).map((w) => {
            const isAtk = w.attackers.includes(state.playerCountryId);
            const score = isAtk ? w.warScore : -w.warScore;
            return (
              <div
                key={w.id}
                className="flex items-center gap-1 rounded bg-slate-950/92 border border-rose-500/50 px-2 py-1 text-[10px] font-mono-num shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => onOpenWarScreen?.(w.id)}
                  title={`${w.name} — Savaş Ekranını Aç`}
                  className="flex items-center gap-1.5 text-slate-200 hover:text-white whitespace-nowrap"
                >
                  <span className="text-rose-400 font-bold">⚔</span>
                  <span className={score >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {score > 0 ? `Zafer +%${score}` : score < 0 ? `Kayıp %${score}` : 'Denge %0'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPeace?.(w.id)}
                  className="px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[9px] whitespace-nowrap"
                >
                  Barış
                </button>
              </div>
            );
          });
        })()}
        <div className="px-2 py-0.5 rounded bg-slate-900/90 border border-slate-700/80 text-[10px] font-mono-num text-slate-300">
          {zoomLabel.zoom}x · {zoomLabel.detailOn ? 'İl Sınırları Açık' : 'Ülke Sınırları (7x+ İl)'}
        </div>
        <button
          onClick={centerOnCapital}
          title="Başkente Odaklan (Home / K)"
          className="w-8 h-8 rounded bg-slate-900/90 border border-slate-700 text-amber-400 hover:bg-slate-800 text-xs font-bold flex items-center justify-center"
        >
          ★
        </button>
        <button
          onClick={() => {
            camRef.current.zoom = Math.min(MAX_MAP_ZOOM, camRef.current.zoom * 1.3);
            syncZoomBadge();
            scheduleDraw();
          }}
          className="w-8 h-8 rounded bg-slate-900/90 border border-slate-700 text-slate-200 hover:bg-slate-800 text-sm font-bold"
        >
          +
        </button>
        <button
          onClick={() => {
            camRef.current.zoom = Math.max(0.75, camRef.current.zoom / 1.3);
            syncZoomBadge();
            scheduleDraw();
          }}
          className="w-8 h-8 rounded bg-slate-900/90 border border-slate-700 text-slate-200 hover:bg-slate-800 text-sm font-bold"
        >
          −
        </button>
      </div>

      {/* Hover Tooltip (positioned directly via ref — zero React re-renders on mouse move!) */}
      <div
        ref={tooltipRef}
        style={{ display: hoveredProv && !dragRef.current.active ? 'block' : 'none' }}
        className="pointer-events-none absolute z-30 bg-slate-950/95 border border-slate-700/90 rounded px-2.5 py-1.5 text-xs shadow-xl min-w-[190px]"
      >
        {hoveredProv && (
          <>
            <div className="font-semibold text-slate-100 flex items-center justify-between gap-2">
              <span>
                {zoomLabel.detailOn
                  ? `${hoveredProv.isCapital ? '★ ' : ''}${hoveredProv.name}`
                  : hoveredOwner?.nameTR || hoveredProv.owner}
              </span>
              <span className="text-[10px] font-mono-num text-amber-400">
                {hoveredOwner?.iso2 || hoveredProv.owner}
              </span>
            </div>
            {zoomLabel.detailOn ? (
              <>
                <div className="text-[11px] text-slate-400">
                  {hoveredOwner?.nameTR || hoveredProv.owner} · {hoveredProv.resource.toUpperCase()} ·{' '}
                  {hoveredProv.terrain === 'mountain' ? 'Dağlık' : hoveredProv.terrain}
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                  Sadakat %{Math.round(hoveredProv.loyalty)} · Nüfus {(hoveredProv.population / 1000).toFixed(0)}K
                </div>
              </>
            ) : (
              <div className="text-[11px] text-slate-400">
                Sıra #{hoveredOwner?.globalRank || '?'} · Tıkla: Ülke Bilgileri (7x+: İller)
              </div>
            )}
            {hoveredOccupier && (
              <div className="text-[10px] text-rose-300 font-semibold mt-0.5">
                Geçici İşgal: {hoveredOccupier.nameTR}
              </div>
            )}
            {mapMode === 'water' &&
              (hoveredProv.riverRole?.endsWith('_up') ||
                hoveredProv.riverRole?.endsWith('_upstream') ||
                (hoveredProv.buildings?.dam || 0) > 0) && (
                <div className="text-[10px] text-sky-300 font-semibold mt-0.5">
                  Baraj: {getProvinceDamName(hoveredProv)}
                </div>
              )}
            {hoveredProv.disasterUntilDay && hoveredProv.disasterUntilDay > state.day && (
              <div className="text-[10px] text-orange-300 font-semibold mt-0.5">
                Aktif Doğal Afet Bölgesi
              </div>
            )}
            {selectedArmyIds.length > 0 && (
              <div className="text-[10px] text-amber-300 mt-0.5">
                {armyMoveTargetMode
                  ? 'Sol Tık: Seçili birlikleri buraya sevk et'
                  : 'Sağ Tık: Seçili orduyu buraya sevk et'}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
