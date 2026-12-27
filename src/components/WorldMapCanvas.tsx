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
import { computeNavalSlotOffset, getNavalWorldPosition, pointInPolygonRing } from '../engine/navalAnchors';
import { isUnitVisibleToPlayer } from '../engine/unitVisibility';
import { measureClick, recordPerfSample } from '../utils/perfMonitor';
import {
  buildGlobeCache,
  drawOrthographicGlobe,
  GLOBE_ZOOM_MAX,
  GLOBE_ZOOM_MIN,
  GlobeArmyHitBox,
  GlobeBattleHitBox,
  inverseOrthoToLonLat,
  lonLatToWorld,
  pickProvinceOnGlobe,
  worldToLonLat,
} from './globeRenderer';
import { ANTARCTIC_BASES, ANTARCTICA_LON_LAT_RING } from '../data/antarctica';
import { OVER_SPLIT_ADMIN_SPECS, partitionProvsIntoRealRegions } from '../data/realAdminRegions';

export const MAP_ZOOM_MIN = 0.75;
export const MAP_ZOOM_MAX = 26;
export const LABEL_COUNTRY_PX_MIN = 10;
export const LABEL_COUNTRY_PX_MAX = 22;
export const LABEL_PROVINCE_PX_MIN = 8.5;
export const LABEL_PROVINCE_PX_MAX = 15;
export const LABEL_ZOOM_EXPONENT = 0.35;
export const UNIT_BADGE_SCALE = 1.18;

export function formatProvinceDisplayName(name: string): string {
  return name.replace(/\s+(?:Province|Vilayeti|Eyaleti)$/i, '').trim();
}

export const WAVE_CONFIG = {
  baseSpeed: 0.0014,
  frameIntervalMs: 120,
  adaptiveSkipThresholdMs: 22,
  minZoomForOpenWaves: 0.9,
  maxZoomDensityCap: 14,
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
  zoomSensitivity?: number;
  unitBadgeScale?: number;
  foreignUnitVisibility?: GameSettings['foreignUnitVisibility'];
  fontScale?: number;
  lang?: Language;
  preferredMapMode?: 'flat' | 'globe';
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
  onMoveNavalToCoord?: (armyId: string, wx: number, wy: number) => void;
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
const MAX_MAP_ZOOM = MAP_ZOOM_MAX;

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

  const palette: Record<AllegianceKind, { fill: string; border: string; stripe: string; accent: string }> = {
    player: { fill: '#0f2342', border: '#60a5fa', stripe: '#3b82f6', accent: '#f8fafc' },
    ally: { fill: '#0c2921', border: '#34d399', stripe: '#10b981', accent: '#f8fafc' },
    enemy: { fill: '#311118', border: '#fb7185', stripe: '#e11d48', accent: '#f8fafc' },
    neutral: { fill: '#182233', border: '#64748b', stripe: '#94a3b8', accent: '#e2e8f0' },
    fog: { fill: '#172030', border: '#d97706', stripe: '#f59e0b', accent: '#fbbf24' },
  };
  const pal = palette[allegiance];

  // Modern anodized tactical frame
  sctx.fillStyle = pal.fill;
  sctx.strokeStyle = isSelected ? '#fbbf24' : pal.border;
  sctx.lineWidth = isSelected ? 2.6 : style === 'nato' ? 1.5 : 1.3;
  sctx.beginPath();
  if (style === 'nato') {
    sctx.roundRect(4, 3, w - 8, h - 6, 3.5);
  } else {
    sctx.roundRect(4, 3, w - 8, h - 6, 6);
  }
  sctx.fill();
  sctx.stroke();

  // Subtle top glass sheen & left allegiance bar
  sctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  sctx.fillRect(6, 4.5, w - 12, 2.2);
  sctx.fillStyle = pal.stripe;
  sctx.fillRect(5.2, 5.5, 3, h - 11);

  if (unitType === 'fog_unknown') {
    sctx.fillStyle = pal.accent;
    sctx.font = 'bold 16px "JetBrains Mono", monospace';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('?', w / 2 + 1, h / 2 + 1);
  } else {
    drawUnitTypeGlyph(sctx, unitType, w / 2 + 1, h / 2, 6.8);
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

interface MountainReliefTile {
  bbox: BBox;
  allPath: Path2D;
  sunEdgesPath: Path2D;
  shadowEdgesPath: Path2D;
  crestTiers: Array<{ path: Path2D; strokeW: number; offset: number }>;
}

const ENCLAVE_TOP_ISOS = new Set([
  'VAT', 'SMR', 'LSO', 'MCO', 'AND', 'LIE', 'SGP',
  'MLT', 'BHR', 'BRN', 'COM', 'STP', 'NRU', 'TUV',
  'VUT', 'KIR', 'SWZ', 'GGY', 'ABW', 'CUW', 'TLS',
  'LUX', 'HKG', 'MAC', 'CYP', 'NCY',
]);

function computeLineBBox(points: [number, number][]): BBox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function drawEmbossedMountainRelief(
  ctx: CanvasRenderingContext2D,
  tiles: MountainReliefTile[] | undefined,
  px: (cssPx: number) => number,
  isTerrainMode: boolean,
  isCloseUp: boolean,
  isInteracting: boolean,
  vMinX: number,
  vMaxX: number,
  vMinY: number,
  vMaxY: number,
  zoomSkipHint = false
) {
  if (!tiles || tiles.length === 0) return;
  const pad = 10;
  const shadowOff = px(isCloseUp ? 1.25 : 1.55);

  for (const relief of tiles) {
    const [bx1, by1, bx2, by2] = relief.bbox;
    if (bx2 + pad < vMinX || bx1 - pad > vMaxX || by2 + pad < vMinY || by1 - pad > vMaxY) continue;

    if (isInteracting || zoomSkipHint) {
      // Fast lightweight relief during active zoom/pan or extreme close-up so frames stay >= 60fps
      ctx.fillStyle = isTerrainMode ? 'rgba(214, 211, 209, 0.14)' : 'rgba(203, 213, 225, 0.065)';
      ctx.fill(relief.allPath);
      ctx.strokeStyle = isTerrainMode ? 'rgba(15, 23, 42, 0.34)' : 'rgba(2, 6, 23, 0.26)';
      ctx.lineWidth = px(isCloseUp ? 2.0 : 2.2);
      ctx.stroke(relief.shadowEdgesPath);
      continue;
    }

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
      ctx.save();
      ctx.translate(tier.offset * 1.15, tier.offset * 1.15);
      ctx.strokeStyle = `rgba(15, 23, 42, ${crestDarkAlpha * 0.6})`;
      ctx.lineWidth = tier.strokeW * 1.8;
      ctx.stroke(tier.path);
      ctx.restore();

      ctx.save();
      ctx.translate(tier.offset * 0.72, tier.offset * 0.72);
      ctx.strokeStyle = `rgba(2, 6, 23, ${crestDarkAlpha})`;
      ctx.lineWidth = tier.strokeW * 1.05;
      ctx.stroke(tier.path);
      ctx.restore();

      ctx.save();
      ctx.translate(-tier.offset * 0.7, -tier.offset * 0.7);
      ctx.strokeStyle = `rgba(248, 250, 252, ${crestLightAlpha})`;
      ctx.lineWidth = tier.strokeW * 0.92;
      ctx.stroke(tier.path);
      ctx.restore();
    }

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
  zoomSensitivity = 1.0,
  unitBadgeScale = UNIT_BADGE_SCALE,
  foreignUnitVisibility = 'war_only',
  fontScale = 1.0,
  lang = 'tr',
  preferredMapMode = 'flat',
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
  onMoveNavalToCoord,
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
  const zoomReadoutRef = useRef<HTMLSpanElement | null>(null);

  const [hoveredProv, setHoveredProv] = useState<Province | null>(null);
  const hoveredProvRef = useRef<Province | null>(null);
  const [boxSelect, setBoxSelect] = useState<{ x1: number; y1: number; x2: number; y2: number; mode: 'zoom' | 'army' } | null>(null);
  const [zoomLabel, setZoomLabel] = useState<{ zoom: number; detailOn: boolean }>({ zoom: 3.0, detailOn: false });
  const [isDraggingLabel, setIsDraggingLabel] = useState(false);
  const [globeMode, setGlobeMode] = useState(preferredMapMode === 'globe');
  const [globeLegendOpen, setGlobeLegendOpen] = useState(false);

  const globeModeRef = useRef(preferredMapMode === 'globe');
  const globeViewRef = useRef<{ lonDeg: number; latDeg: number }>({ lonDeg: 35, latDeg: 39 });
  const globeZoomRef = useRef<number>(preferredMapMode === 'globe' ? 1.15 : 1.0);
  const globeDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startLon: number;
    startLat: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, startLon: 35, startLat: 39 });
  const globeHoveredIsoRef = useRef<string | null>(null);
  const globeHoveredProvIdRef = useRef<number | null>(null);
  const globeArmyHitsRef = useRef<GlobeArmyHitBox[]>([]);
  const globeBattleHitsRef = useRef<GlobeBattleHitBox[]>([]);
  const globeCache = useMemo(() => buildGlobeCache(mapData), [mapData]);
  const globeCacheRef = useRef(globeCache);
  globeCacheRef.current = globeCache;

  const camRef = useRef({ x: 1100, y: 500, zoom: 3.0 });
  const rafRef = useRef<number | null>(null);
  const zoomAnimRef = useRef<{
    active: boolean;
    rafId: number | null;
    startTs: number;
    durationMs: number;
    startX: number;
    startY: number;
    startZoom: number;
    targetX: number;
    targetY: number;
    targetZoom: number;
  }>({
    active: false,
    rafId: null,
    startTs: 0,
    durationMs: 160,
    startX: 1100,
    startY: 500,
    startZoom: 3.0,
    targetX: 1100,
    targetY: 500,
    targetZoom: 3.0,
  });
  const inertiaRef = useRef<{
    rafId: number | null;
    vx: number;
    vy: number;
    lastTs: number;
  }>({ rafId: null, vx: 0, vy: 0, lastTs: 0 });
  const panVelocitySampleRef = useRef<{ x: number; y: number; ts: number; vx: number; vy: number }>({
    x: 0,
    y: 0,
    ts: 0,
    vx: 0,
    vy: 0,
  });
  const isInteractingRef = useRef(false);
  const interactTimerRef = useRef<number | null>(null);
  const labelCollisionTimerRef = useRef<number | null>(null);
  const settledHiddenLabelsRef = useRef<Set<string>>(new Set());
  const unitVisFadeRef = useRef<Map<string, { alpha: number; target: number; lastTs: number }>>(new Map());
  const wavePhaseRef = useRef<number>(0);
  const hatchPatternRef = useRef<CanvasPattern | null>(null);
  const borderGeoCacheRef = useRef<{
    key: string;
    modifiedCores: Set<string>;
    changedOwnerIds: Set<string>;
    splitBorderNeutralPath: Path2D;
    splitBorderPlayerPath: Path2D;
    splitBorderEnemyPath: Path2D;
    ownerBorderPathById: Record<string, Path2D>;
    ownerFillPathById: Record<string, Path2D>;
    modifiedOwnerAnchors: Record<
      string,
      { x: number; y: number; labelW: number; labelR: number; ownedCount: number }
    >;
    dynamicCountryAnchors: Array<{
      id: string;
      label: string;
      x: number;
      y: number;
      labelW: number;
      labelR: number;
    }>;
  } | null>(null);
  const lastLabelLayoutSigRef = useRef<string>('');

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
    boxMode: 'none' | 'zoom' | 'army';
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
    boxMode: 'none',
  });
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const peaceBrushRef = useRef<{
    active: boolean;
    mode: 'add' | 'remove';
    visited: Set<number>;
  }>({ active: false, mode: 'add', visited: new Set() });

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
    const groupedRegionKeyByPid: Record<number, string> = {};
    for (const [iso3, pids] of Object.entries(provIdsByCore)) {
      const coreProvs = pids.map((id) => provById[id]).filter(Boolean);
      const isOverSplit = Boolean(OVER_SPLIT_ADMIN_SPECS[iso3]);
      if (isOverSplit && coreProvs.length > 0) {
        const grp = partitionProvsIntoRealRegions(iso3, coreProvs);
        if (grp.isGrouped) {
          for (const reg of grp.regions) {
            for (const pid of reg.provIds) {
              groupedRegionKeyByPid[pid] = reg.key;
            }
          }
        }
      }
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
          const g1 = groupedRegionKeyByPid[e.p1];
          const g2 = e.p2 !== null ? groupedRegionKeyByPid[e.p2] : undefined;
          // Hide tiny intra-region municipality lines for over-split countries (MKD 8, SVN 12, MLT 5, etc.)
          if (g1 && g2 && g1 === g2) continue;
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

    // Ensure micro-enclaves (VAT, SMR, LSO, MCO, etc.) draw AFTER surrounding larger countries and pick FIRST in reverse
    countryEntries.sort((a, b) => {
      const ae = ENCLAVE_TOP_ISOS.has(a.iso3) ? 1 : 0;
      const be = ENCLAVE_TOP_ISOS.has(b.iso3) ? 1 : 0;
      return ae - be;
    });

    const PROV_CELL = 100;
    const provSpatialGrid = new Map<string, number[]>();
    for (const p of mapData.provinces) {
      const pGeo = provGeo[p.id];
      if (!pGeo) continue;
      const [bx1, by1, bx2, by2] = pGeo.bbox;
      const gx1 = Math.floor(bx1 / PROV_CELL);
      const gx2 = Math.floor(bx2 / PROV_CELL);
      const gy1 = Math.floor(by1 / PROV_CELL);
      const gy2 = Math.floor(by2 / PROV_CELL);
      for (let gx = gx1; gx <= gx2; gx++) {
        for (let gy = gy1; gy <= gy2; gy++) {
          const key = `${gx},${gy}`;
          let arr = provSpatialGrid.get(key);
          if (!arr) {
            arr = [];
            provSpatialGrid.set(key, arr);
          }
          arr.push(p.id);
        }
      }
    }

    // Lazy offshore sea & navigable lake anchor lookup per-province using small province bboxes (0ms startup cost)
    const provSeaAnchor: Record<number, { x: number; y: number } | null> = {};

    const isInsideAnyLand = (wx: number, wy: number) => {
      const candidates = provSpatialGrid.get(`${Math.floor(wx / PROV_CELL)},${Math.floor(wy / PROV_CELL)}`);
      if (!candidates) return false;
      for (const pid of candidates) {
        const pg = provGeo[pid];
        if (!pg) continue;
        const [bx1, by1, bx2, by2] = pg.bbox;
        if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
        if (pointInRings(wx, wy, pg.rings)) return true;
      }
      return false;
    };

    const seaRadii = [4.5, 8, 12, 17, 23, 30, 39, 50, 63, 78, 96, 118, 145];
    const getSeaAnchor = (p: { id: number; cx: number; cy: number; terrain?: string; strait?: string | null; lakeNearId?: string }): { x: number; y: number } | undefined => {
      const cached = provSeaAnchor[p.id];
      if (cached !== undefined) return cached || undefined;
      const raw = provById[p.id];
      let found: { x: number; y: number } | null = null;
      const isSea = p.terrain === 'coastal' || Boolean(p.strait);
      if (isSea) {
        for (const r of seaRadii) {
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
        if (!found && raw) {
          const rings = raw.polys && raw.polys.length > 0 ? raw.polys : raw.poly ? [raw.poly] : [];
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
          found = chosen;
        }
      }
      provSeaAnchor[p.id] = found;
      return found || undefined;
    };

    // Build spatially tiled 2.5D Embossed Mountain Relief geometry so zoom/pan clips ONLY visible regions
    const MTN_TILE = 200;
    const mountainTileAcc = new Map<
      string,
      {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
        allPath: Path2D;
        edgeMap: Map<string, { ax: number; ay: number; bx: number; by: number; cx: number; cy: number; count: number }>;
        crestSmall: Path2D;
        crestMedium: Path2D;
        crestLarge: Path2D;
      }
    >();

    for (const pid of mountainIds) {
      const p = provById[pid];
      const pGeo = provGeo[pid];
      if (!p || !pGeo) continue;
      const tileKey = `${Math.floor(p.cx / MTN_TILE)},${Math.floor(p.cy / MTN_TILE)}`;
      let acc = mountainTileAcc.get(tileKey);
      if (!acc) {
        acc = {
          minX: Infinity,
          minY: Infinity,
          maxX: -Infinity,
          maxY: -Infinity,
          allPath: new Path2D(),
          edgeMap: new Map(),
          crestSmall: new Path2D(),
          crestMedium: new Path2D(),
          crestLarge: new Path2D(),
        };
        mountainTileAcc.set(tileKey, acc);
      }

      const [bx1, by1, bx2, by2] = pGeo.bbox;
      if (bx1 < acc.minX) acc.minX = bx1;
      if (by1 < acc.minY) acc.minY = by1;
      if (bx2 > acc.maxX) acc.maxX = bx2;
      if (by2 > acc.maxY) acc.maxY = by2;
      acc.allPath.addPath(pGeo.path);

      const provRings = p.polys && p.polys.length > 0 ? p.polys : [p.poly];
      for (const ring of provRings) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const b = ring[(i + 1) % ring.length];
          const ka = `${r2(a[0])},${r2(a[1])}`;
          const kb = `${r2(b[0])},${r2(b[1])}`;
          if (ka === kb) continue;
          const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          const existing = acc.edgeMap.get(key);
          if (existing) {
            existing.count += 1;
          } else {
            acc.edgeMap.set(key, {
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

      const bw = bx2 - bx1;
      const bh = by2 - by1;
      const span = Math.min(bw, bh);
      if (span >= 1.2) {
        const targetPath = span < 6 ? acc.crestSmall : span < 15 ? acc.crestMedium : acc.crestLarge;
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

    const mountainTiles: MountainReliefTile[] = [];
    for (const acc of mountainTileAcc.values()) {
      const sunEdgesPath = new Path2D();
      const shadowEdgesPath = new Path2D();
      for (const e of acc.edgeMap.values()) {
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
          sunEdgesPath.moveTo(e.ax, e.ay);
          sunEdgesPath.lineTo(e.bx, e.by);
        } else if (lightDot < -0.08) {
          shadowEdgesPath.moveTo(e.ax, e.ay);
          shadowEdgesPath.lineTo(e.bx, e.by);
        }
      }
      mountainTiles.push({
        bbox: [acc.minX, acc.minY, acc.maxX, acc.maxY],
        allPath: acc.allPath,
        sunEdgesPath,
        shadowEdgesPath,
        crestTiers: [
          { path: acc.crestSmall, strokeW: 0.75, offset: 0.32 },
          { path: acc.crestMedium, strokeW: 1.55, offset: 0.68 },
          { path: acc.crestLarge, strokeW: 2.85, offset: 1.25 },
        ],
      });
    }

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
      return { ...rv, path: built.path, midX: built.mid[0], midY: built.mid[1], bbox: computeLineBBox(rv.points) };
    });

    const canalPaths = WORLD_CANALS.map((cn) => {
      const built = buildSmoothLinePath(cn.points);
      return { ...cn, path: built.path, bbox: computeLineBBox(cn.points) };
    });

    const getVisibleProvIds = (vMinX: number, vMaxX: number, vMinY: number, vMaxY: number): number[] => {
      const gx1 = Math.floor(vMinX / PROV_CELL);
      const gx2 = Math.floor(vMaxX / PROV_CELL);
      const gy1 = Math.floor(vMinY / PROV_CELL);
      const gy2 = Math.floor(vMaxY / PROV_CELL);
      const seen = new Set<number>();
      const out: number[] = [];
      for (let gx = gx1; gx <= gx2; gx++) {
        for (let gy = gy1; gy <= gy2; gy++) {
          const cell = provSpatialGrid.get(`${gx},${gy}`);
          if (!cell) continue;
          for (const pid of cell) {
            if (!seen.has(pid)) {
              seen.add(pid);
              out.push(pid);
            }
          }
        }
      }
      return out;
    };

    recordPerfSample('map', 'vectorCache.total', performance.now() - vcStart);
    return {
      countryGeo,
      countryEntries,
      provGeo,
      provIdsByCore,
      provEdgesByCore,
      provSpatialGrid,
      getVisibleProvIds,
      provSeaAnchor,
      getSeaAnchor,
      capitalIds,
      straitIds,
      damIds,
      mountainIds,
      mountainTiles,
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

    // Ensure dynamically injected special-state microstates (pid >= 4000) get exact map-mode colors on both 2D & 3D maps
    for (const pidKey in state.provinces) {
      const pid = Number(pidKey);
      if (pid < 4000) continue;
      const sp = state.provinces[pid];
      if (!sp || !sp.owner || dominantFillByCore[sp.owner]) continue;
      const sc = state.countries[sp.owner];
      if (mapMode === 'political') {
        dominantFillByCore[sp.owner] =
          sp.owner === state.playerCountryId
            ? '#24354e'
            : playerEnemySet.has(sp.owner)
            ? '#2c1720'
            : '#1c2536';
      } else if (mapMode === 'war') {
        const rel = playerC?.relations[sp.owner];
        dominantFillByCore[sp.owner] =
          sp.owner === state.playerCountryId
            ? '#2563eb'
            : rel?.atWar
            ? '#dc2626'
            : (rel?.allianceUntilDay || 0) > state.day
            ? '#10b981'
            : '#334155';
      } else if (mapMode === 'alliances') {
        const rel = playerC?.relations[sp.owner];
        dominantFillByCore[sp.owner] =
          sp.owner === state.playerCountryId
            ? '#f59e0b'
            : (rel?.allianceUntilDay || 0) > state.day
            ? '#22c55e'
            : (rel?.nonAggressionUntilDay || 0) > state.day
            ? '#06b6d4'
            : rel && rel.score < -30
            ? '#ef4444'
            : '#334155';
      } else if (mapMode === 'loyalty') {
        dominantFillByCore[sp.owner] = sp.loyalty >= 75 ? '#16a34a' : sp.loyalty >= 50 ? '#ca8a04' : sp.loyalty >= 30 ? '#ea580c' : '#dc2626';
      } else if (mapMode === 'religion') {
        dominantFillByCore[sp.owner] = RELIGION_COLORS[sp.religionId || sc?.religionId || 'islam'] || '#64748b';
      } else if (mapMode === 'resources') {
        dominantFillByCore[sp.owner] = RESOURCE_COLORS[sp.resource] || '#64748b';
      } else if (mapMode === 'terrain') {
        dominantFillByCore[sp.owner] = TERRAIN_COLORS[sp.terrain] || '#64748b';
      } else if (mapMode === 'water') {
        dominantFillByCore[sp.owner] = sp.terrain === 'desert' ? '#452c1e' : sp.terrain === 'coastal' ? '#1e3a5f' : '#172554';
      } else {
        dominantFillByCore[sp.owner] = '#1c2536';
      }
    }

    const capitalProvIds: number[] = [];
    const capitalProvIdByCountry: Record<string, number> = {};
    const ownerStats: Record<
      string,
      { sumX: number; sumY: number; count: number; minX: number; maxX: number; minY: number; maxY: number }
    > = {};
    const airbaseProvIds: number[] = [];
    const damProvIds: number[] = [];
    const siegeProvIds: number[] = [];
    const damagedOrFloodedProvIds: number[] = [];
    const modifiedCores = new Set<string>();
    const changedOwnerIds = new Set<string>();
    const ownershipHashParts: string[] = [];

    for (const p of Object.values(state.provinces)) {
      if (p.isCapital) {
        capitalProvIds.push(p.id);
        if (!p.occupiedBy || !capitalProvIdByCountry[p.owner]) {
          capitalProvIdByCountry[p.owner] = p.id;
        }
      } else if (!capitalProvIdByCountry[p.owner]) {
        capitalProvIdByCountry[p.owner] = p.id;
      }
      if ((p.buildings?.airbase || 0) > 0) airbaseProvIds.push(p.id);
      if (p.riverRole || (p.buildings?.dam || 0) > 0) damProvIds.push(p.id);
      if (p.occupationProgress && p.occupationProgress > 0) siegeProvIds.push(p.id);
      if (p.bridgeDestroyed || (p.floodUntilDay && p.floodUntilDay > state.day)) damagedOrFloodedProvIds.push(p.id);
      if (p.owner !== p.core) {
        modifiedCores.add(p.core);
        changedOwnerIds.add(p.core);
        changedOwnerIds.add(p.owner);
        ownershipHashParts.push(`${p.id}:${p.owner}`);
      } else if (!vectorCache.countryGeo[p.owner]) {
        changedOwnerIds.add(p.owner);
        ownershipHashParts.push(`${p.id}:${p.owner}`);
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

    const borderCacheKey = `${state.playerCountryId}|${[...playerEnemySet].sort().join(',')}|${ownershipHashParts.join(';')}`;
    const cachedBorder = borderGeoCacheRef.current;

    let splitBorderNeutralPath: Path2D;
    let splitBorderPlayerPath: Path2D;
    let splitBorderEnemyPath: Path2D;
    let ownerBorderPathById: Record<string, Path2D>;
    let ownerFillPathById: Record<string, Path2D>;
    let dynamicCountryAnchors: Array<{
      id: string;
      label: string;
      x: number;
      y: number;
      labelW: number;
      labelR: number;
    }>;
    let modifiedOwnerAnchors: Record<
      string,
      { x: number; y: number; labelW: number; labelR: number; ownedCount: number }
    >;

    if (cachedBorder && cachedBorder.key === borderCacheKey) {
      splitBorderNeutralPath = cachedBorder.splitBorderNeutralPath;
      splitBorderPlayerPath = cachedBorder.splitBorderPlayerPath;
      splitBorderEnemyPath = cachedBorder.splitBorderEnemyPath;
      ownerBorderPathById = cachedBorder.ownerBorderPathById;
      ownerFillPathById = cachedBorder.ownerFillPathById;
      dynamicCountryAnchors = cachedBorder.dynamicCountryAnchors;
      modifiedOwnerAnchors = cachedBorder.modifiedOwnerAnchors;
    } else {
      splitBorderNeutralPath = new Path2D();
      splitBorderPlayerPath = new Path2D();
      splitBorderEnemyPath = new Path2D();
      ownerBorderPathById = {};
      ownerFillPathById = {};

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

      // Fast spatial-grid border extraction: O(1) candidate lookup per edge prevents 1914/1920/1939 colonial stalls
      for (const pEntry of affectedProvs) {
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

            const nearbyIds = vectorCache.getVisibleProvIds(qx - 0.55, qx + 0.55, qy - 0.55, qy + 0.55);
            let sameOwnerNeighbor = false;
            let adjOwner: string | null = null;
            for (const candId of nearbyIds) {
              if (candId === pEntry.id) continue;
              const candProv = state.provinces[candId];
              const candGeo = vectorCache.provGeo[candId];
              if (!candProv || !candGeo) continue;
              const [bx1, by1, bx2, by2] = candGeo.bbox;
              if (qx < bx1 || qx > bx2 || qy < by1 || qy > by2) continue;
              if (!pointInRings(qx, qy, candGeo.rings)) continue;
              if (candProv.owner === pEntry.owner) {
                sameOwnerNeighbor = true;
                break;
              } else {
                adjOwner = candProv.owner;
                break;
              }
            }
            if (sameOwnerNeighbor) continue;

            // External border edge of pEntry.owner
            if (ownerBorderPathById[pEntry.owner]) {
              ownerBorderPathById[pEntry.owner].moveTo(a[0], a[1]);
              ownerBorderPathById[pEntry.owner].lineTo(b[0], b[1]);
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

      dynamicCountryAnchors = [];
      modifiedOwnerAnchors = {};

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

      borderGeoCacheRef.current = {
        key: borderCacheKey,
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
    }

    recordPerfSample('map', 'countryRenderSummary', performance.now() - crsStart, state.speed === 0);
    return {
      occupiedByCore,
      dominantFillByCore,
      playerEnemySet,
      warSet,
      capitalProvIds,
      capitalProvIdByCountry,
      airbaseProvIds,
      damProvIds,
      siegeProvIds,
      damagedOrFloodedProvIds,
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
  }, [vectorCache, state.provinces, state.countries, state.wars, state.playerCountryId, state.damStates, state.straitStates, state.agreements, mapMode]);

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
    unitBadgeScale,
    foreignUnitVisibility,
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
    unitBadgeScale,
    foreignUnitVisibility,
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
      unitBadgeScale: curUnitBadgeScale = UNIT_BADGE_SCALE,
      foreignUnitVisibility: curForeignUnitVisibility = 'war_only',
      lang: curLang,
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
    const isInteracting = isInteractingRef.current;

    const dpr = lowSpec ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawCw = Math.max(300, Math.floor(rect.width * dpr));
    const rawCh = Math.max(200, Math.floor(rect.height * dpr));
    const capScale = Math.min(1, 3840 / rawCw, 2160 / rawCh);
    const cw = Math.max(300, Math.floor(rawCw * capScale));
    const ch = Math.max(200, Math.floor(rawCh * capScale));
    const effDpr = cw / rect.width;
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

    if (globeModeRef.current) {
      const gZoom = Math.max(GLOBE_ZOOM_MIN, Math.min(GLOBE_ZOOM_MAX, globeZoomRef.current));
      globeZoomRef.current = gZoom;
      const globeRadius = Math.max(80, Math.min(cw, ch) * 0.43 * gZoom);
      drawOrthographicGlobe(ctx, cw, ch, {
        cache: globeCacheRef.current,
        state: curState,
        lang: curLang,
        dominantFillByCore: summary.dominantFillByCore,
        centerLonDeg: globeViewRef.current.lonDeg,
        centerLatDeg: globeViewRef.current.latDeg,
        radius: globeRadius,
        zoom: gZoom,
        isDragging: globeDragRef.current.active,
        wavePhase: wavePhaseRef.current,
        showWaves: !lowSpec && curWaveEnabled,
        selectedCountryId: selCountryId,
        selectedProvinceId: selId,
        selectedArmyIds: selArmies,
        hoveredIso3: globeHoveredIsoRef.current,
        hoveredProvinceId: globeHoveredProvIdRef.current,
        foreignUnitVisibility: curForeignUnitVisibility,
        effDpr,
        outArmyHits: globeArmyHitsRef.current,
        outBattleHits: globeBattleHitsRef.current,
      });
      return;
    }

    const safeCamX = Number.isFinite(camRef.current.x) ? camRef.current.x : 1100;
    const safeCamY = Number.isFinite(camRef.current.y) ? camRef.current.y : 500;
    const safeZoom = Number.isFinite(camRef.current.zoom)
      ? Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, camRef.current.zoom))
      : 3.0;
    camRef.current = { x: safeCamX, y: safeCamY, zoom: safeZoom };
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

    const px = (cssPx: number) => (cssPx * effDpr) / scale;
    const drawPixelText = (
      text: string,
      wx: number,
      wy: number,
      fontSpec: string,
      worldFontSize: number,
      fillStyle: string,
      opts?: {
        align?: CanvasTextAlign;
        baseline?: CanvasTextBaseline;
        shadowStyle?: string;
        shadowDxWorld?: number;
        shadowDyWorld?: number;
        angleDeg?: number;
      }
    ) => {
      const sx = (wx - camX) * scale + cw / 2;
      const sy = (wy - camY) * scale + ch / 2;
      const pixelFont = Math.max(5.5, worldFontSize * scale);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.translate(sx, sy);
      if (opts?.angleDeg) ctx.rotate((opts.angleDeg * Math.PI) / 180);
      ctx.font = fontSpec.replace('__SIZE__', pixelFont.toFixed(2));
      ctx.textAlign = opts?.align ?? 'center';
      ctx.textBaseline = opts?.baseline ?? 'middle';
      if (opts?.shadowStyle) {
        ctx.fillStyle = opts.shadowStyle;
        const sdx = (opts.shadowDxWorld ?? 0) * scale;
        const sdy = (opts.shadowDyWorld ?? 0) * scale;
        ctx.fillText(text, sdx, sdy);
      }
      ctx.fillStyle = fillStyle;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };
    const measureWorldText = (text: string, fontSpec: string, worldFontSize: number) => {
      const pixelFont = Math.max(5.5, worldFontSize * scale);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = fontSpec.replace('__SIZE__', pixelFont.toFixed(2));
      const wPx = ctx.measureText(text).width;
      ctx.restore();
      return wPx / scale;
    };
    const provBorderWidth = px(0.38);
    const coastBorderWidth = px(0.55);
    const hov = hoveredProvRef.current;

    // Layered open-ocean wave swells + pulsing shoreline coastal glow (simplified while actively panning/zooming)
    const wavePhase = wavePhaseRef.current;
    if (!lowSpec && !isInteracting && curWaveEnabled && waveThrottleRef.current < 1 && zoom < 14) {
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

      // Realistic ocean bathymetry, polar glacial coolness, sunlight sheen & drifting ripples
      const ocGrad = ctx.createRadialGradient(
        curMap.width * 0.48,
        curMap.height * 0.46,
        curMap.width * 0.06,
        curMap.width * 0.5,
        curMap.height * 0.5,
        curMap.width * 0.78
      );
      ocGrad.addColorStop(0, 'rgba(14, 74, 122, 0.34)');
      ocGrad.addColorStop(0.45, 'rgba(9, 50, 89, 0.28)');
      ocGrad.addColorStop(0.82, 'rgba(5, 29, 58, 0.34)');
      ocGrad.addColorStop(1, 'rgba(4, 21, 42, 0.44)');
      ctx.fillStyle = ocGrad;
      ctx.fillRect(vMinX, vMinY, vMaxX - vMinX, vMaxY - vMinY);

      // Subtle polar glacial tint at extreme northern and southern latitudes
      const polarGrad = ctx.createLinearGradient(0, 0, 0, curMap.height);
      polarGrad.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      polarGrad.addColorStop(0.12, 'rgba(125, 211, 252, 0.04)');
      polarGrad.addColorStop(0.5, 'rgba(14, 165, 233, 0)');
      polarGrad.addColorStop(0.88, 'rgba(125, 211, 252, 0.04)');
      polarGrad.addColorStop(1, 'rgba(186, 230, 253, 0.15)');
      ctx.fillStyle = polarGrad;
      ctx.fillRect(vMinX, vMinY, vMaxX - vMinX, vMaxY - vMinY);

      // Soft drifting diagonal sunlight reflection & caustic sheen
      const sunShift = Math.sin(wavePhase * 0.42) * curMap.width * 0.06;
      const sunGrad = ctx.createLinearGradient(
        curMap.width * 0.15 + sunShift,
        curMap.height * 0.08,
        curMap.width * 0.72 + sunShift,
        curMap.height * 0.88
      );
      sunGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      sunGrad.addColorStop(0.42, 'rgba(125, 211, 252, 0.055)');
      sunGrad.addColorStop(0.52, 'rgba(224, 242, 254, 0.095)');
      sunGrad.addColorStop(0.64, 'rgba(56, 189, 248, 0.035)');
      sunGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(vMinX, vMinY, vMaxX - vMinX, vMaxY - vMinY);

      // Batched translucent ocean glint ripples across visible water (single draw call)
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.11)';
      ctx.lineWidth = px(0.9);
      ctx.lineCap = 'round';
      const rippleStepX = Math.max(46, 72 / Math.max(0.5, Math.min(2.2, zoom)));
      const rippleStepY = Math.max(30, 48 / Math.max(0.5, Math.min(2.2, zoom)));
      const rStartX = Math.floor(vMinX / rippleStepX) * rippleStepX;
      const rStartY = Math.floor(vMinY / rippleStepY) * rippleStepY;
      const rDrift = (wavePhase * 7.5) % rippleStepX;
      ctx.beginPath();
      let rowIdx = 0;
      for (let ry = rStartY; ry <= vMaxY + rippleStepY; ry += rippleStepY) {
        rowIdx++;
        const xOff = (rowIdx % 2) * (rippleStepX * 0.5) + (rowIdx % 2 === 0 ? rDrift : -rDrift * 0.6);
        for (let rx = rStartX - rippleStepX; rx <= vMaxX + rippleStepX; rx += rippleStepX) {
          const sx = rx + xOff;
          const phase = Math.sin((sx * 0.017) + (ry * 0.023) + wavePhase * 1.15);
          if (phase < -0.15) continue;
          const segLen = (6 + 7 * phase) * (1 / Math.max(0.65, Math.min(2.4, zoom)));
          const sy = ry + Math.cos((sx * 0.013) + wavePhase * 0.8) * (1.8 / Math.max(0.7, Math.min(2.0, zoom)));
          ctx.moveTo(sx - segLen, sy);
          ctx.quadraticCurveTo(sx, sy - segLen * 0.18, sx + segLen, sy);
        }
      }
      ctx.stroke();
      ctx.restore();

      // Coastal shallow turquoise continental shelf + pulsing shoreline surf glow
      const foamPulse = 0.5 + 0.5 * Math.sin(wavePhase * 1.35);
      const foamAlpha =
        WAVE_CONFIG.coastalFoamAlphaMin +
        (WAVE_CONFIG.coastalFoamAlphaMax - WAVE_CONFIG.coastalFoamAlphaMin) * foamPulse;
      ctx.save();
      ctx.lineJoin = 'round';
      // Outer deep-shelf turquoise halo
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = px(WAVE_CONFIG.coastalFoamWidthPx * 3.1);
      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;
        ctx.stroke(cGeo.path);
      }
      // Mid-shelf lagoon cyan blend
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = px(WAVE_CONFIG.coastalFoamWidthPx * 1.9);
      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;
        ctx.stroke(cGeo.path);
      }
      // Inner pulsing surf crest
      ctx.globalAlpha = foamAlpha;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = px(WAVE_CONFIG.coastalFoamWidthPx * (1.05 + foamPulse * 0.25));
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

        // Draw permanently annexed or currently occupied provinces cleanly (viewport-culled!)
        const occ = summary.occupiedByCore[cGeo.iso3];
        if (occ && occ.length > 0) {
          let didClip = false;
          for (const p of occ) {
            const pGeo = vc.provGeo[p.id];
            if (!pGeo) continue;
            const [px1, py1, px2, py2] = pGeo.bbox;
            if (px2 < vMinX || px1 > vMaxX || py2 < vMinY || py1 > vMaxY) continue;
            if (!didClip) {
              ctx.save();
              ctx.clip(cGeo.path);
              didClip = true;
            }
            ctx.fillStyle = provFill(p);
            ctx.fill(pGeo.path);
            if (!isInteracting) {
              drawOccupiedVisual(p, pGeo.path);
            }
          }
          if (didClip) {
            ctx.restore();
          }
        }
      }

      // 2.5D Embossed Mountain Relief (raised terrain shading under national borders, viewport-tiled)
      if (!lowSpec || curMode === 'terrain') {
        drawEmbossedMountainRelief(ctx, vc.mountainTiles, px, curMode === 'terrain', false, isInteracting, vMinX, vMaxX, vMinY, vMaxY);
      }

      // Worldwide Rivers, Canals & Lakes in exact ocean/sea color (#060e1b) with subtle shoreline edge
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const isWaterMode = curMode === 'water';
      for (const rv of vc.riverPaths) {
        if (!rv.isMajor && zoom < 2.2 && !isWaterMode) continue;
        const [rx1, ry1, rx2, ry2] = rv.bbox;
        if (rx2 < vMinX || rx1 > vMaxX || ry2 < vMinY || ry1 > vMaxY) continue;
        const baseW = px(rv.width * (isWaterMode ? 1.1 : 0.72));
        ctx.strokeStyle = isWaterMode ? 'rgba(56, 189, 248, 0.35)' : 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = baseW + px(0.45);
        ctx.stroke(rv.path);
        ctx.strokeStyle = isWaterMode ? '#0b4a75' : '#060e1b';
        ctx.lineWidth = baseW;
        ctx.stroke(rv.path);
        if (!lowSpec && !isInteracting && zoom >= 2.6) {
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
            drawPixelText(
              rv.nameTR,
              rv.midX,
              rv.midY - 1.0 / scale,
              'italic 600 __SIZE__px "Plus Jakarta Sans", sans-serif',
              rFont,
              'rgba(186, 230, 253, 0.85)',
              {
                baseline: 'bottom',
                shadowStyle: 'rgba(2, 6, 23, 0.75)',
                shadowDxWorld: 0.2 / scale,
                shadowDyWorld: 0.2 / scale,
              }
            );
          }
        }
      }
      for (const cn of vc.canalPaths) {
        if (!getCanalAvailable(cn, curState.scenarioId, curState.day)) continue;
        const [cx1, cy1, cx2, cy2] = cn.bbox;
        if (cx2 < vMinX || cx1 > vMaxX || cy2 < vMinY || cy1 > vMaxY) continue;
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

      // Regional Forests & Desert Dunes (simplified during active pan/zoom for 60 FPS)
      if (!lowSpec && !isInteracting && (zoom >= 4.8 || curMode === 'terrain')) {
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
      // CLOSE-UP DETAIL MODE (zoom >= 7.0x): Fast unclipped province fills -> relief -> crisp borders (eliminates high-zoom clip stalls)
      const useCloseClip = false;
      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;

        const pids = vc.provIdsByCore[cGeo.iso3] || [];

        if (useCloseClip) {
          ctx.save();
          ctx.clip(cGeo.path);
        }

        for (const pid of pids) {
          const p = curState.provinces[pid];
          const pGeo = vc.provGeo[pid];
          if (!p || !pGeo) continue;
          const [px1, py1, px2, py2] = pGeo.bbox;
          if (px2 < vMinX || px1 > vMaxX || py2 < vMinY || py1 > vMaxY) continue;

          ctx.fillStyle = provFill(p);
          ctx.fill(pGeo.path);

          if (!isInteracting) {
            drawOccupiedVisual(p, pGeo.path);
          }

          if (hov?.id === p.id) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.fill(pGeo.path);
          }

          if (selId === p.id) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.3)';
            ctx.fill(pGeo.path);
          }

          // Pine Forests & Desert Dunes (simplified during active pan/zoom)
          if (!isInteracting && p.terrain === 'forest' && (!lowSpec || curMode === 'terrain')) {
            const ts = Math.max(1.1, Math.min(3.2, 4.6 / Math.sqrt(zoom)));
            drawForestCluster(ctx, p.cx, p.cy, ts);
          } else if (!isInteracting && p.terrain === 'desert' && (!lowSpec || curMode === 'terrain')) {
            const ds = Math.max(1.2, Math.min(3.2, 4.5 / Math.sqrt(zoom)));
            drawDesertDunes(ctx, p.cx, p.cy, ds);
          }
        }

        if (useCloseClip) {
          ctx.restore();
        }
      }

      // 2.5D Embossed Mountain Relief across visible mountain tiles (underneath province & national borders)
      if (!lowSpec || curMode === 'terrain') {
        drawEmbossedMountainRelief(ctx, vc.mountainTiles, px, curMode === 'terrain', true, isInteracting, vMinX, vMaxX, vMinY, vMaxY, zoom >= 12.5 || waveThrottleRef.current >= 1);
      }

      // Close-up Rivers, Canals & Lakes in exact sea color (#060e1b)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const isWaterClose = curMode === 'water';
      for (const rv of vc.riverPaths) {
        const [rx1, ry1, rx2, ry2] = rv.bbox;
        if (rx2 < vMinX || rx1 > vMaxX || ry2 < vMinY || ry1 > vMaxY) continue;
        const baseW = px(rv.width * (isWaterClose ? 1.18 : 0.88));
        ctx.strokeStyle = isWaterClose ? 'rgba(56, 189, 248, 0.42)' : 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = baseW + px(0.55);
        ctx.stroke(rv.path);
        ctx.strokeStyle = isWaterClose ? '#0b4a75' : '#060e1b';
        ctx.lineWidth = baseW;
        ctx.stroke(rv.path);
        if (!lowSpec && !isInteracting) {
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
            drawPixelText(
              rv.nameTR,
              rv.midX,
              rv.midY - 1.0 / scale,
              'italic 600 __SIZE__px "Plus Jakarta Sans", sans-serif',
              rFont,
              isWaterClose ? 'rgba(186, 230, 253, 0.92)' : 'rgba(148, 163, 184, 0.82)',
              {
                baseline: 'bottom',
                shadowStyle: 'rgba(2, 6, 23, 0.78)',
                shadowDxWorld: 0.2 / scale,
                shadowDyWorld: 0.2 / scale,
              }
            );
          }
        }
      }
      for (const cn of vc.canalPaths) {
        if (!getCanalAvailable(cn, curState.scenarioId, curState.day)) continue;
        const [cx1, cy1, cx2, cy2] = cn.bbox;
        if (cx2 < vMinX || cx1 > vMaxX || cy2 < vMinY || cy1 > vMaxY) continue;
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
          drawPixelText(
            lk.nameTR,
            lk.cx,
            lk.cy,
            'italic 600 __SIZE__px "Plus Jakarta Sans", sans-serif',
            lFont,
            isWaterClose ? 'rgba(224, 242, 254, 0.92)' : 'rgba(203, 213, 225, 0.85)',
            {
              shadowStyle: 'rgba(2, 6, 23, 0.82)',
              shadowDxWorld: 0.2 / scale,
              shadowDyWorld: 0.2 / scale,
            }
          );
        }
      }
      ctx.restore();

      for (const cGeo of vc.countryEntries) {
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;

        if (useCloseClip) {
          ctx.save();
          ctx.clip(cGeo.path);
        }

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

        if (useCloseClip) {
          ctx.restore();
        }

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

      // Render dynamically injected special-state & microstate provinces (TRNC, Taiwan, Kosovo, Kiribati, Nauru, etc.)
      for (const pidKey in curState.provinces) {
        const pid = Number(pidKey);
        if (pid < 4000) continue;
        const sp = curState.provinces[pid];
        if (!sp || !Array.isArray(sp.poly) || sp.poly.length < 3) continue;
        if (sp.cx + 40 < vMinX || sp.cx - 40 > vMaxX || sp.cy + 40 < vMinY || sp.cy - 40 > vMaxY) continue;
        const isSelSp = sp.id === selId;
        const isHovSp = hov?.id === sp.id;
        ctx.beginPath();
        for (let idx = 0; idx < sp.poly.length; idx++) {
          const [wxp, wyp] = sp.poly[idx];
          if (idx === 0) ctx.moveTo(wxp, wyp);
          else ctx.lineTo(wxp, wyp);
        }
        ctx.closePath();
        ctx.fillStyle = provFill(sp);
        ctx.fill();
        if (isSelSp) {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
          ctx.fill();
        } else if (isHovSp) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.fill();
        }
        const spEnemy = playerEnemies.has(sp.owner);
        const spPlayer = sp.owner === curState.playerCountryId;
        ctx.strokeStyle = isSelSp
          ? '#fbbf24'
          : isHovSp
          ? '#e2e8f0'
          : spEnemy
          ? '#ef4444'
          : spPlayer
          ? 'rgba(56, 189, 248, 0.85)'
          : 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = isSelSp ? px(1.0) : spPlayer ? px(0.75) : coastBorderWidth;
        ctx.stroke();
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

    const visProvIds =
      (curPeacePick && curPeaceEnemies && curPeaceEnemies.length > 0) || warringCountries.size > 0 || zoom >= 8.0
        ? vc.getVisibleProvIds(vMinX, vMaxX, vMinY, vMaxY)
        : [];

    // 1b-ii. Highlight selectable, occupied, and painted annexation provinces during Peace Map Paint Mode
    if (curPeacePick && curPeaceEnemies && curPeaceEnemies.length > 0) {
      const enemySet = new Set(curPeaceEnemies);
      const selectedSet = new Set(curPeaceSelIds || []);
      for (const pid of visProvIds) {
        const p = curState.provinces[pid];
        if (!p || !enemySet.has(p.owner)) continue;
        const pGeo = vc.provGeo[p.id];
        if (!pGeo) continue;
        const [bx1, by1, bx2, by2] = pGeo.bbox;
        if (bx2 < vMinX || bx1 > vMaxX || by2 < vMinY || by1 > vMaxY) continue;
        const cGeo = vc.countryGeo[p.core];
        const isPicked = selectedSet.has(p.id);
        const isOccupiedByMe = p.occupiedBy === curState.playerCountryId;
        ctx.save();
        if (cGeo) ctx.clip(cGeo.path);
        ctx.fillStyle = isPicked
          ? 'rgba(250, 204, 21, 0.58)'
          : isOccupiedByMe
            ? 'rgba(34, 211, 238, 0.30)'
            : 'rgba(14, 165, 233, 0.14)';
        ctx.fill(pGeo.path);
        ctx.strokeStyle = isPicked
          ? '#fde047'
          : isOccupiedByMe
            ? '#22d3ee'
            : 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = isPicked ? px(1.6) : isOccupiedByMe ? px(1.0) : px(0.5);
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
      for (const pid of visProvIds) {
        const p = curState.provinces[pid];
        if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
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
            drawPixelText(
              label,
              p.cx,
              p.cy - r - 1.2 / scale,
              '700 __SIZE__px "Plus Jakarta Sans", sans-serif',
              fSz,
              '#fda4af',
              {
                baseline: 'bottom',
                shadowStyle: 'rgba(2, 6, 23, 0.85)',
                shadowDxWorld: 0.3 / scale,
                shadowDyWorld: 0.2 / scale,
              }
            );
          }
        }
        ctx.restore();
      }
    }

    // 1e. Active Bilateral Agreements Map Arcs (toggled from AgreementsPanel)
    if (curShowAgreements && curState.agreements && curState.agreements.length > 0) {
      const pCountry = curState.countries[curState.playerCountryId];
      const findCap = (cid: string) => {
        const capId = summary.capitalProvIdByCountry[cid];
        return capId !== undefined ? curState.provinces[capId] : undefined;
      };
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
      const findCap = (cid: string) => {
        const capId = summary.capitalProvIdByCountry[cid];
        return capId !== undefined ? curState.provinces[capId] : undefined;
      };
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
      const findCapAid = (cid: string) => {
        const capId = summary.capitalProvIdByCountry[cid];
        return capId !== undefined ? curState.provinces[capId] : undefined;
      };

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
            drawPixelText(
              `⚠ ${dis.nameTR}`,
              dp.cx,
              dp.cy - ringR - 1.2 / scale,
              '700 __SIZE__px "Plus Jakarta Sans", sans-serif',
              Math.max(2.0, Math.min(4.2, 6.2 / scale)),
              '#fdba74',
              { baseline: 'bottom' }
            );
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

    // 2. Screen-Space Country & Province Labels (hides country names when province borders appear)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nextEditBoxes: Array<
      | { kind: 'country'; id: string; x: number; y: number; hw: number; hh: number }
      | { kind: 'province'; id: number; x: number; y: number; hw: number; hh: number }
    > = [];
    const hiddenLabels = settledHiddenLabelsRef.current;

    // Hide country labels when province borders are active unless label editor explicitly targets countries
    const showCountryLabels =
      zoom >= 0.85 &&
      (!showProvinceBorders || (edActive && edFilter !== 'provinces'));

    if (showCountryLabels) {
      const countryAlpha = edActive
        ? edFilter === 'provinces'
          ? 0.25
          : 0.94
        : 0.9;
      const zoomCssCountry =
        Math.max(
          LABEL_COUNTRY_PX_MIN,
          Math.min(LABEL_COUNTRY_PX_MAX, 18.5 * Math.pow(Math.max(0.8, zoom), -LABEL_ZOOM_EXPONENT))
        ) * curFontScale;

      for (const cGeo of vc.countryEntries) {
        const modAnchor = summary.modifiedOwnerAnchors[cGeo.iso3];
        if (modAnchor && modAnchor.ownedCount === 0) continue;
        if (!edActive && cGeo.iso3 !== curState.playerCountryId && cGeo.iso3 !== selCountryId && hiddenLabels.has(`c:${cGeo.iso3}`)) {
          continue;
        }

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
        const spanCssPx = (effLabelW * scale) / dpr;
        if (spanCssPx < 28 && !ov && !edActive) continue;
        const c = curState.countries[cGeo.iso3];
        if (!c) continue;

        const rawLabel = (c.customName || c.nameTR).toUpperCase();
        const spanBoost = Math.max(0.72, Math.min(1.18, spanCssPx / 115));
        const targetCssPx = Math.max(LABEL_COUNTRY_PX_MIN * 0.85, Math.min(LABEL_COUNTRY_PX_MAX, zoomCssCountry * spanBoost));
        const baseSize = px(targetCssPx);
        const maxWidthAllowed = Math.max(effLabelW * 0.86, effLabelR * 2.6);
        const cFontSpec = '600 __SIZE__px "Plus Jakarta Sans", sans-serif';
        const measured = measureWorldText(rawLabel, cFontSpec, baseSize);
        const fontSize =
          measured > maxWidthAllowed && measured > 0
            ? Math.max(px(LABEL_COUNTRY_PX_MIN * 0.72), baseSize * (maxWidthAllowed / measured))
            : baseSize;
        if ((fontSize * scale) / dpr < 7.2 && !edActive) continue;

        const textW = measureWorldText(rawLabel, cFontSpec, fontSize);

        if (edActive && edFilter !== 'provinces') {
          const isEdSel = edSelected?.kind === 'country' && edSelected.id === cGeo.iso3;
          const hasCustom = Boolean(ov || Math.hypot(lx - cGeo.autoCenter[0], ly - cGeo.autoCenter[1]) > 0.5);
          if (hasCustom) {
            ctx.save();
            ctx.strokeStyle = isEdSel ? 'rgba(251, 191, 36, 0.7)' : 'rgba(56, 189, 248, 0.55)';
            ctx.lineWidth = px(0.8);
            ctx.setLineDash([px(3), px(2.5)]);
            ctx.beginPath();
            ctx.moveTo(cGeo.autoCenter[0], cGeo.autoCenter[1]);
            ctx.lineTo(lx, ly);
            ctx.stroke();
            ctx.restore();
          }
          const padX = Math.max(px(2.5), fontSize * 0.35);
          const padY = Math.max(px(2.0), fontSize * 0.35);
          const boxW = textW + padX * 2;
          const boxH = fontSize + padY * 2;
          ctx.fillStyle = isEdSel ? 'rgba(245, 158, 11, 0.25)' : 'rgba(15, 23, 42, 0.55)';
          ctx.strokeStyle = isEdSel ? '#fbbf24' : hasCustom ? '#38bdf8' : 'rgba(248, 250, 252, 0.45)';
          ctx.lineWidth = px(isEdSel ? 1.8 : 1);
          ctx.beginPath();
          ctx.roundRect(lx - boxW / 2, ly - boxH / 2, boxW, boxH, px(2));
          ctx.fill();
          ctx.stroke();
          nextEditBoxes.push({ kind: 'country', id: cGeo.iso3, x: lx, y: ly, hw: boxW / 2, hh: boxH / 2 });
        }

        drawPixelText(
          rawLabel,
          lx,
          ly,
          cFontSpec,
          fontSize,
          edActive && edSelected?.kind === 'country' && edSelected.id === cGeo.iso3
            ? '#fde047'
            : `rgba(248, 250, 252, ${countryAlpha})`,
          {
            shadowStyle: `rgba(15, 23, 42, ${countryAlpha * 0.88})`,
            shadowDxWorld: px(0.5),
            shadowDyWorld: px(0.5),
          }
        );
      }

      // Dynamic proportional labels for newly carved countries (CIV_ / PUP_ / VS_ split states)
      for (const dyn of summary.dynamicCountryAnchors) {
        if (dyn.x < vMinX || dyn.x > vMaxX || dyn.y < vMinY || dyn.y > vMaxY) continue;
        const dynCssSpan = (dyn.labelW * scale) / dpr;
        if (dynCssSpan < 22) continue;
        const dynCssPx = Math.max(LABEL_COUNTRY_PX_MIN * 0.85, Math.min(LABEL_COUNTRY_PX_MAX * 0.85, zoomCssCountry * 0.88));
        const baseSize = px(dynCssPx);
        const maxWidthAllowed = Math.max(4, Math.min(dyn.labelW * 0.82, dyn.labelR * 2.45));
        const dFontSpec = '600 __SIZE__px "Plus Jakarta Sans", sans-serif';
        const measured = measureWorldText(dyn.label, dFontSpec, baseSize);
        const fontSize =
          measured > maxWidthAllowed && measured > 0
            ? Math.max(px(LABEL_COUNTRY_PX_MIN * 0.7), baseSize * (maxWidthAllowed / measured))
            : baseSize;
        if ((fontSize * scale) / dpr < 7.0) continue;

        drawPixelText(
          dyn.label,
          dyn.x,
          dyn.y,
          dFontSpec,
          fontSize,
          `rgba(254, 240, 138, ${Math.min(1, countryAlpha + 0.08)})`,
          {
            shadowStyle: `rgba(15, 23, 42, ${countryAlpha * 0.9})`,
            shadowDxWorld: px(0.45),
            shadowDyWorld: px(0.45),
          }
        );
      }
    }

    // 2b. Geographic Cartographic Labels (Oceans, Seas, Straits, Mountain Ranges, Islands - italic water labels)
    if (!edActive) {
      for (const gl of WORLD_GEO_LABELS) {
        if (zoom < gl.minZoom || (gl.maxZoom && zoom > gl.maxZoom)) continue;
        if (gl.x < vMinX - 25 || gl.x > vMaxX + 25 || gl.y < vMinY - 25 || gl.y > vMaxY + 25) continue;
        const baseGeoCss =
          gl.kind === 'ocean'
            ? 14
            : gl.kind === 'sea'
            ? 11
            : gl.kind === 'strait'
            ? 9.5
            : 10.5;
        const fSize = px(
          Math.max(8.5, Math.min(16, baseGeoCss * Math.pow(Math.max(0.8, zoom), -0.18))) * curFontScale
        );
        const gFontSpec =
          gl.kind === 'ocean'
            ? 'italic 600 __SIZE__px "Plus Jakarta Sans", sans-serif'
            : gl.kind === 'sea' || gl.kind === 'strait'
            ? 'italic 500 __SIZE__px "Plus Jakarta Sans", sans-serif'
            : '600 __SIZE__px "Plus Jakarta Sans", sans-serif';
        const gColor =
          gl.kind === 'ocean'
            ? 'rgba(148, 184, 224, 0.34)'
            : gl.kind === 'sea'
            ? 'rgba(148, 184, 224, 0.48)'
            : gl.kind === 'strait'
            ? 'rgba(186, 230, 253, 0.62)'
            : gl.kind === 'mountain'
            ? 'rgba(214, 204, 188, 0.54)'
            : 'rgba(226, 232, 240, 0.54)';
        drawPixelText(gl.nameTR, gl.x, gl.y, gFontSpec, fSize, gColor, { angleDeg: gl.angleDeg });
      }
    }

    // 2c. Antarctica Continental Shelf & National Research Bases (flat map southern band)
    {
      const antTopPts = ANTARCTICA_LON_LAT_RING.slice(0, -2).map(([lonDeg, latDeg]) =>
        lonLatToWorld(lonDeg, Math.max(-84, latDeg))
      );
      if (antTopPts.length > 4) {
        const shelfBottomY = (curMap.height || 1100) + 170;
        const firstX = antTopPts[0].x;
        const lastX = antTopPts[antTopPts.length - 1].x;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(firstX, antTopPts[0].y);
        for (let k = 1; k < antTopPts.length; k++) {
          ctx.lineTo(antTopPts[k].x, antTopPts[k].y);
        }
        ctx.lineTo(lastX, shelfBottomY);
        ctx.lineTo(firstX, shelfBottomY);
        ctx.closePath();
        const iceGrad = ctx.createLinearGradient(0, antTopPts[0].y - 60, 0, shelfBottomY);
        iceGrad.addColorStop(0, 'rgba(203, 213, 225, 0.88)');
        iceGrad.addColorStop(0.55, 'rgba(186, 206, 228, 0.82)');
        iceGrad.addColorStop(1, 'rgba(148, 175, 204, 0.78)');
        ctx.fillStyle = iceGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(241, 245, 249, 0.65)';
        ctx.lineWidth = px(1.1);
        ctx.stroke();

        // Continent label
        drawPixelText(
          curLang === 'en' ? 'ANTARCTICA' : 'ANTARKTİKA',
          (curMap.width || 2200) * 0.5,
          shelfBottomY - 58,
          '700 __SIZE__px "Plus Jakarta Sans", sans-serif',
          px(Math.max(10, Math.min(18, 14 * curFontScale))),
          'rgba(15, 23, 42, 0.58)'
        );

        // National Antarctic research bases
        for (const base of ANTARCTIC_BASES) {
          const bp = lonLatToWorld(base.lonDeg, Math.max(-83.5, base.latDeg));
          if (bp.x < vMinX - 40 || bp.x > vMaxX + 40 || bp.y < vMinY - 40 || bp.y > vMaxY + 40) continue;
          const isMine = base.countryIso3 === curState.playerCountryId || base.secondaryIso3 === curState.playerCountryId;
          const sz = px(isMine ? 4.2 : 2.9);
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y - sz);
          ctx.lineTo(bp.x + sz, bp.y);
          ctx.lineTo(bp.x, bp.y + sz);
          ctx.lineTo(bp.x - sz, bp.y);
          ctx.closePath();
          ctx.fillStyle = isMine ? '#f59e0b' : '#0284c7';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = px(0.9);
          ctx.stroke();
          if (zoom >= 1.5 || isMine) {
            const bLbl = `${base.countryIso3} · ${zoom >= 4.2 ? base.name : isMine ? base.name : base.countryIso3}`;
            drawPixelText(
              bLbl,
              bp.x,
              bp.y + px(8.5),
              `${isMine ? '700' : '600'} __SIZE__px Inter, sans-serif`,
              px(Math.max(7.5, Math.min(11, 8.2 * curFontScale))),
              isMine ? '#78350f' : 'rgba(15, 23, 42, 0.88)'
            );
          }
        }
        ctx.restore();
      }
    }

    if (edActive && edFilter !== 'countries' && zoom >= 2.6) {
      // Show all visible province labels in viewport for drag-and-drop editing
      let renderedCount = 0;
      const tagFont = px(11 * curFontScale);
      const edTagFontSpec = '700 __SIZE__px "Plus Jakarta Sans", sans-serif';
      for (const p of Object.values(curState.provinces)) {
        const ov = edProvOv?.[p.id];
        const lx = ov ? ov.x : p.labelX ?? p.cx;
        const ly = ov ? ov.y : p.labelY ?? p.cy;
        if (lx < vMinX || lx > vMaxX || ly < vMinY || ly > vMaxY) continue;
        if (renderedCount++ > 220) break;

        const isEdSel = edSelected?.kind === 'province' && edSelected.id === p.id;
        const hasCustom = Boolean(ov || (p.labelX !== undefined && Math.hypot(lx - p.cx, ly - p.cy) > 0.5));
        const label = `${p.isCapital ? '★ ' : ''}${formatProvinceDisplayName(p.name)}`;
        const textW = measureWorldText(label, edTagFontSpec, tagFont);
        const padX = tagFont * 0.45;
        const boxW = textW + padX * 2;
        const boxH = tagFont * 1.5;

        if (hasCustom) {
          ctx.save();
          ctx.strokeStyle = isEdSel ? 'rgba(251, 191, 36, 0.85)' : 'rgba(56, 189, 248, 0.7)';
          ctx.lineWidth = px(0.8);
          ctx.setLineDash([px(2.5), px(2)]);
          ctx.beginPath();
          ctx.moveTo(p.cx, p.cy);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = isEdSel ? 'rgba(30, 27, 15, 0.96)' : 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = isEdSel ? '#fbbf24' : hasCustom ? '#38bdf8' : 'rgba(148, 163, 184, 0.75)';
        ctx.lineWidth = px(isEdSel ? 1.6 : 0.9);
        ctx.beginPath();
        ctx.roundRect(lx - boxW / 2, ly - boxH / 2, boxW, boxH, tagFont * 0.3);
        ctx.fill();
        ctx.stroke();

        drawPixelText(
          label,
          lx,
          ly,
          edTagFontSpec,
          tagFont,
          isEdSel ? '#fde047' : hasCustom ? '#7dd3fc' : '#f1f5f9'
        );

        nextEditBoxes.push({ kind: 'province', id: p.id, x: lx, y: ly, hw: boxW / 2, hh: boxH / 2 });
      }
    } else {
      // Screen-space interior province names at close-up zoom (8.0x+, hides labels that overflow small province bbox)
      if (zoom >= 8.0) {
        let interiorRendered = 0;
        const provCssPx =
          Math.max(
            LABEL_PROVINCE_PX_MIN,
            Math.min(
              LABEL_PROVINCE_PX_MAX,
              13.2 * Math.pow(Math.max(1, zoom / PROVINCE_DETAIL_ZOOM), -LABEL_ZOOM_EXPONENT)
            )
          ) * curFontScale;
        const intFont = px(provCssPx);
        const intFontSpec = '600 __SIZE__px "Plus Jakarta Sans", sans-serif';
        for (const pid of visProvIds) {
          const p = curState.provinces[pid];
          if (!p || p.id === selId || p.id === hov?.id) continue;
          if (hiddenLabels.has(`p:${p.id}`)) continue;
          if (p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
          const pGeo = vc.provGeo[p.id];
          if (!pGeo) continue;
          const [px1, , px2] = pGeo.bbox;
          const boxWidth = px2 - px1;
          const displayName = formatProvinceDisplayName(p.name);
          const tw = displayName.length * intFont * 0.56;
          if (tw > boxWidth * 1.15 && zoom < 24) continue;
          if (interiorRendered++ > (isInteracting ? 75 : 140)) break;
          const tx = edProvOv?.[p.id]?.x ?? p.labelX ?? p.cx;
          const ty = (edProvOv?.[p.id]?.y ?? p.labelY ?? p.cy) + (p.isCapital ? intFont * 1.35 : 0);
          drawPixelText(displayName, tx, ty, intFontSpec, intFont, 'rgba(241, 245, 249, 0.92)', {
            shadowStyle: 'rgba(2, 6, 23, 0.8)',
            shadowDxWorld: px(0.4),
            shadowDyWorld: px(0.4),
          });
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
        const tagCssPx = Math.max(LABEL_PROVINCE_PX_MIN + 1, Math.min(LABEL_PROVINCE_PX_MAX, 12.5)) * curFontScale;
        const tagFont = px(tagCssPx);
        const tagFontSpec = '700 __SIZE__px "Plus Jakarta Sans", sans-serif';
        const label = `${prov.isCapital ? '★ ' : ''}${formatProvinceDisplayName(prov.name)}`;
        const textW = measureWorldText(label, tagFontSpec, tagFont);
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
        ctx.lineWidth = px(isSelected ? 1.5 : 1);
        ctx.beginPath();
        ctx.roundRect(rx, ry, boxW, boxH, tagFont * 0.35);
        ctx.fill();
        ctx.stroke();

        drawPixelText(label, tx, ty, tagFontSpec, tagFont, isSelected ? '#fde047' : '#f8fafc');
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
        const outerR = px(zoom >= PROVINCE_DETAIL_ZOOM ? 5.2 : zoom >= 2.5 ? 4.2 : 3.2);
        const innerR = outerR * 0.44;
        const pxPos = p.cx;
        const pyPos = p.cy;

        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.beginPath();
        ctx.arc(pxPos, pyPos, outerR * 1.18, 0, Math.PI * 2);
        ctx.fill();

        drawStar(ctx, pxPos, pyPos, 5, outerR, innerR);
        ctx.fillStyle = isOccupied ? '#ef4444' : isPlayerCap ? '#fbbf24' : '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = isPlayerCap ? '#92400e' : '#0f172a';
        ctx.lineWidth = Math.max(px(0.65), outerR * 0.16);
        ctx.stroke();

        if (
          !edActive &&
          (zoom >= 2.2 ||
            (isPlayerCap && zoom >= 1.7) ||
            (summary.changedOwnerIds.has(p.owner) && zoom >= 1.6))
        ) {
          const capLabel = ownerCountry?.capital || formatProvinceDisplayName(p.name);
          const capCss = Math.max(8.5, Math.min(12.5, 10.5 * Math.pow(Math.max(1, zoom / 2), -0.18))) * curFontScale;
          const capFont = px(capCss);
          drawPixelText(
            capLabel,
            pxPos,
            pyPos + outerR * 1.35,
            '700 __SIZE__px "Plus Jakarta Sans", sans-serif',
            capFont,
            isPlayerCap ? '#fde047' : '#e2e8f0',
            {
              baseline: 'top',
              shadowStyle: 'rgba(2, 6, 23, 0.9)',
              shadowDxWorld: px(0.4),
              shadowDyWorld: px(0.4),
            }
          );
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
            drawPixelText(
              damLabel,
              dx,
              dy + r + 1.2 / scale,
              '600 __SIZE__px "Plus Jakarta Sans", sans-serif',
              dFont,
              isCutoff ? '#fca5a5' : '#bae6fd',
              {
                baseline: 'top',
                shadowStyle: 'rgba(2, 6, 23, 0.88)',
                shadowDxWorld: 0.3 / scale,
                shadowDyWorld: 0.3 / scale,
              }
            );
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
      if (zoom >= PROVINCE_DETAIL_ZOOM && summary.damagedOrFloodedProvIds.length > 0) {
        for (const pid of summary.damagedOrFloodedProvIds) {
          const p = curState.provinces[pid];
          if (!p) continue;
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
        drawPixelText(
          `🏗 %${pct}`,
          p.cx,
          ty + tagH / 2,
          '700 __SIZE__px "JetBrains Mono", monospace',
          5.6 / scale,
          '#fbbf24'
        );
      }
      ctx.restore();
    }

    const getSeaAnchorPoint = (p: Province) =>
      p.portAnchor || vc.getSeaAnchor(p) || { x: p.cx, y: p.cy };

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

    const userBadgeMult = Math.max(0.85, Math.min(1.5, curUnitBadgeScale || UNIT_BADGE_SCALE));
    const zoomBadgeFactor = Math.max(0.94, Math.min(1.16, 0.94 + (Math.min(zoom, 16) / 16) * 0.22));
    const badgeScaleMult = userBadgeMult * zoomBadgeFactor;
    const nowFadeTs = performance.now();
    const reduceMotion =
      lowSpec ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const getUnitFadeAlpha = (unit: ArmyUnit): number => {
      const targetVis = isUnitVisibleToPlayer(
        curState,
        unit,
        curState.playerCountryId,
        curForeignUnitVisibility
      );
      if (reduceMotion) return targetVis ? 1 : 0;
      const prev = unitVisFadeRef.current.get(unit.id);
      const target = targetVis ? 1 : 0;
      if (!prev) {
        unitVisFadeRef.current.set(unit.id, { alpha: target, target, lastTs: nowFadeTs });
        return target;
      }
      const dt = Math.min(120, Math.max(0, nowFadeTs - prev.lastTs));
      let nextAlpha = prev.alpha;
      if (Math.abs(prev.alpha - target) > 0.01) {
        const step = dt / 220;
        nextAlpha = target > prev.alpha ? Math.min(1, prev.alpha + step) : Math.max(0, prev.alpha - step);
      } else {
        nextAlpha = target;
      }
      unitVisFadeRef.current.set(unit.id, { alpha: nextAlpha, target, lastTs: nowFadeTs });
      return nextAlpha;
    };

    const unitAlphaById = new Map<string, number>();
    const allArmiesByProv = new Map<number, ArmyUnit[]>();
    const armiesByProv = new Map<number, ArmyUnit[]>();
    for (const a of Object.values(curState.armies)) {
      if (!allArmiesByProv.has(a.provinceId)) allArmiesByProv.set(a.provinceId, []);
      allArmiesByProv.get(a.provinceId)!.push(a);
    }
    if (curArmyDisplayMode !== 'off') {
      for (const a of Object.values(curState.armies)) {
        const visAlpha = getUnitFadeAlpha(a);
        if (visAlpha <= 0.02) continue;
        unitAlphaById.set(a.id, visAlpha);
        if (!armiesByProv.has(a.provinceId)) armiesByProv.set(a.provinceId, []);
        armiesByProv.get(a.provinceId)!.push(a);

        // Draw open-sea multi-waypoint route for naval fleets sailing freely across oceans
        if (isNavalUnit(a.unitType) && a.seaWaypoints && a.seaWaypoints.length > 0) {
          const isOwn = a.ownerId === curState.playerCountryId;
          const isEnemy = curState.countries[curState.playerCountryId]?.relations[a.ownerId]?.atWar;
          const isSelected = selArmies.includes(a.id);
          if ((isOwn || isEnemy || zoom >= PROVINCE_DETAIL_ZOOM) && (curArmyDisplayMode !== 'simple' || isSelected)) {
            const startPt = getNavalWorldPosition(a, curState);
            const pts = [startPt, ...a.seaWaypoints];
            ctx.save();
            ctx.globalAlpha = visAlpha;
            ctx.strokeStyle = isOwn ? '#38bdf8' : '#f43f5e';
            ctx.lineWidth = (isSelected ? 2.6 : 1.9) / scale;
            ctx.setLineDash([4.5 / scale, 3 / scale]);
            if (!lowSpec && !isInteracting) ctx.lineDashOffset = -wavePhase * px(4.2);
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
              ctx.lineTo(pts[i].x, pts[i].y);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            const lastIdx = pts.length - 1;
            drawRouteArrowhead(
              ctx,
              pts[lastIdx - 1].x,
              pts[lastIdx - 1].y,
              pts[lastIdx].x,
              pts[lastIdx].y,
              5.5 / scale,
              isOwn ? '#38bdf8' : '#f43f5e'
            );
            // Destination buoy ring
            ctx.strokeStyle = isOwn ? '#7dd3fc' : '#fda4af';
            ctx.lineWidth = 1.2 / scale;
            ctx.beginPath();
            ctx.arc(pts[lastIdx].x, pts[lastIdx].y, 3.5 / scale, 0, Math.PI * 2);
            ctx.stroke();
            if (isSelected && zoom >= 1.6) {
              const etaDays = Math.max(1, a.moveDaysRemaining || 1);
              drawPixelText(
                `⚓ ${etaDays}g`,
                pts[lastIdx].x,
                pts[lastIdx].y - 6 / scale,
                'bold __SIZE__px "JetBrains Mono", monospace',
                6.2 / scale,
                '#7dd3fc',
                { shadowStyle: 'rgba(2, 6, 23, 0.9)', shadowDxWorld: 0.4 / scale, shadowDyWorld: 0.4 / scale }
              );
            }
            ctx.restore();
          }
          continue;
        }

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
            ctx.globalAlpha = visAlpha;
            ctx.strokeStyle = color;
            ctx.lineWidth = (i === 0 ? 2.4 : 1.7) / scale;
            ctx.setLineDash(isSeaLeg ? [4 / scale, 3 / scale] : [6 / scale, 3.5 / scale]);
            if (!lowSpec && !isInteracting) ctx.lineDashOffset = -wavePhase * px(3.8);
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
              drawPixelText(
                `ETA ${etaDays}g`,
                midX,
                midY,
                'bold __SIZE__px "JetBrains Mono", monospace',
                6.2 / scale,
                'rgba(2, 6, 23, 0.88)'
              );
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

      const groupAlpha = unitList.reduce((mx, u) => Math.max(mx, unitAlphaById.get(u.id) ?? 0), 0);
      if (groupAlpha <= 0.02) return;

      const fogVis = isPlayerUnit
        ? { visible: true, exact: true, isQuestionMarker: false }
        : canSeeForeignArmy(curState, curState.playerCountryId, first);
      if (!fogVis.visible) return;
      if (
        !isPlayerUnit &&
        !isWarEnemy &&
        !isAllyUnit &&
        curForeignUnitVisibility !== 'all' &&
        curForeignUnitVisibility !== 'war_and_border' &&
        zoom < PROVINCE_DETAIL_ZOOM
      ) {
        return;
      }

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
      const iconW = ((compact ? 14 : 17) * badgeScaleMult) / scale;
      const iconH = ((compact ? 10 : 12) * badgeScaleMult) / scale;
      const fontMult = Math.max(0.88, Math.min(1.18, curFontScale)) * badgeScaleMult;

      const sumMan = unitList.reduce((s, x) => s + x.manpower, 0);
      const visibility = isPlayerUnit ? 'exact' : getArmyIntelVisibility(curState, curState.playerCountryId, first);
      const clusterMode = zoom < 3.6 && unitList.length > 1 && !fogVis.isQuestionMarker;
      const manpowerText = fogVis.isQuestionMarker
        ? '?'
        : clusterMode
        ? `${unitList.length}b · ${formatMaskedManpower(sumMan, visibility)}`
        : formatMaskedManpower(sumMan, visibility);

      const bw = compact ? iconW + (3 * badgeScaleMult) / scale : ((clusterMode ? 54 : 44) * badgeScaleMult) / scale;
      const bh = ((compact ? 12.5 : 16.5) * badgeScaleMult) / scale;
      const bx = cx - bw / 2;
      const by = cy - bh / 2;

      ctx.save();
      ctx.globalAlpha = groupAlpha;

      if (!compact) {
        const ownerHex = curState.countries[first.ownerId]?.color || '#94a3b8';
        const stripeCol = isPlayerUnit
          ? isNavalBadge
            ? '#38bdf8'
            : '#60a5fa'
          : fogVis.isQuestionMarker
          ? '#fbbf24'
          : isWarEnemy
          ? '#fb7185'
          : isAllyUnit
          ? '#34d399'
          : ownerHex;

        ctx.shadowColor = isSelected ? 'rgba(251, 191, 36, 0.68)' : 'rgba(2, 6, 23, 0.72)';
        ctx.shadowBlur = (isSelected ? 8.5 : 4.2) / scale;
        ctx.shadowOffsetY = 1.3 / scale;

        const g = ctx.createLinearGradient(bx, by, bx, by + bh);
        if (isWarEnemy) {
          g.addColorStop(0, 'rgba(92, 22, 38, 0.96)');
          g.addColorStop(1, 'rgba(42, 10, 18, 0.97)');
        } else if (isNavalBadge && isPlayerUnit) {
          g.addColorStop(0, 'rgba(12, 50, 84, 0.96)');
          g.addColorStop(1, 'rgba(6, 24, 44, 0.97)');
        } else if (isPlayerUnit) {
          g.addColorStop(0, 'rgba(22, 46, 86, 0.96)');
          g.addColorStop(1, 'rgba(10, 20, 40, 0.97)');
        } else if (isAllyUnit) {
          g.addColorStop(0, 'rgba(12, 58, 44, 0.96)');
          g.addColorStop(1, 'rgba(7, 30, 24, 0.97)');
        } else {
          g.addColorStop(0, 'rgba(30, 41, 59, 0.94)');
          g.addColorStop(1, 'rgba(15, 23, 42, 0.96)');
        }

        ctx.fillStyle = g;
        ctx.strokeStyle = isSelected
          ? '#fbbf24'
          : fogVis.isQuestionMarker
          ? '#f59e0b'
          : isWarEnemy
          ? 'rgba(251, 113, 133, 0.92)'
          : isPlayerUnit
          ? isNavalBadge
            ? 'rgba(125, 211, 252, 0.92)'
            : 'rgba(96, 165, 250, 0.92)'
          : isAllyUnit
          ? 'rgba(52, 211, 153, 0.85)'
          : 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = (isSelected ? 1.75 : 0.95) / scale;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, (4.8 * badgeScaleMult) / scale);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.stroke();

        // Top specular rim + allegiance pill dot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
        ctx.beginPath();
        ctx.roundRect(bx + (3.2 * badgeScaleMult) / scale, by + (0.85 * badgeScaleMult) / scale, bw - (6.4 * badgeScaleMult) / scale, (1.15 * badgeScaleMult) / scale, (0.6 * badgeScaleMult) / scale);
        ctx.fill();
        ctx.fillStyle = stripeCol;
        ctx.beginPath();
        ctx.arc(bx + (3.2 * badgeScaleMult) / scale, cy - (0.55 * badgeScaleMult) / scale, (1.45 * badgeScaleMult) / scale, 0, Math.PI * 2);
        ctx.fill();
      }

      if (sprite) {
        ctx.drawImage(sprite, compact ? cx - iconW / 2 : bx + (5.2 * badgeScaleMult) / scale, cy - iconH / 2 - (0.5 * badgeScaleMult) / scale, iconW * 0.86, iconH * 0.86);
      } else {
        drawUnitTypeGlyph(ctx, first.unitType, bx + (9.6 * badgeScaleMult) / scale, cy - (0.4 * badgeScaleMult) / scale, (3.1 * badgeScaleMult) / scale);
      }

      if (!compact) {
        drawPixelText(
          manpowerText,
          bx + iconW + (bw - iconW) / 2 + (1.4 * badgeScaleMult) / scale,
          cy - (0.55 * badgeScaleMult) / scale,
          'bold __SIZE__px "JetBrains Mono", monospace',
          ((visibility === 'estimate' ? 6.5 : 7.5) * fontMult) / scale,
          fogVis.isQuestionMarker ? '#fbbf24' : '#f8fafc'
        );

        // Crisp rounded bottom morale bar
        const avgMorale = unitList.reduce((s, u) => s + (u.morale ?? 80), 0) / Math.max(1, unitList.length);
        const mPct = Math.max(0.08, Math.min(1, avgMorale / 100));
        const barW = bw - (6.4 * badgeScaleMult) / scale;
        const barH = (1.35 * badgeScaleMult) / scale;
        const barY = by + bh - (2.4 * badgeScaleMult) / scale;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
        ctx.beginPath();
        ctx.roundRect(bx + (3.2 * badgeScaleMult) / scale, barY, barW, barH, barH * 0.5);
        ctx.fill();
        ctx.fillStyle = mPct >= 0.6 ? '#34d399' : mPct >= 0.35 ? '#fbbf24' : '#fb7185';
        ctx.beginPath();
        ctx.roundRect(bx + (3.2 * badgeScaleMult) / scale, barY, barW * mPct, barH, barH * 0.5);
        ctx.fill();
      }

      if (isPlayerUnit && unitList.some((u) => u.aiControlled) && !compact) {
        const aiW = (11.5 * badgeScaleMult) / scale;
        const aiH = (6.5 * badgeScaleMult) / scale;
        const aiX = bx + bw - aiW * 0.72;
        const aiY = by - aiH * 0.55;
        ctx.fillStyle = '#06b6d4';
        ctx.strokeStyle = '#082f49';
        ctx.lineWidth = 0.8 / scale;
        ctx.beginPath();
        ctx.roundRect(aiX, aiY, aiW, aiH, (1.5 * badgeScaleMult) / scale);
        ctx.fill();
        ctx.stroke();
        drawPixelText(
          'AI',
          aiX + aiW / 2,
          aiY + aiH / 2 + 0.2 / scale,
          'bold __SIZE__px "JetBrains Mono", monospace',
          (4.8 * fontMult) / scale,
          '#082f49'
        );
      }

      if (isPlayerUnit) {
        nextArmyBoxes.push({
          provId: pid,
          x: cx,
          y: cy,
          hw: bw / 2 + (2 * badgeScaleMult) / scale,
          hh: bh / 2 + (2 * badgeScaleMult) / scale,
          isNaval: isNavalBadge,
          unitId: specificUnitId,
        });
        if (isSelected) {
          const btnLabel = inspectorOpen ? 'Detayları Gizle' : 'Detayları Göster';
          const btnFontSpec = '600 __SIZE__px "Plus Jakarta Sans", system-ui, sans-serif';
          const btnWorldFont = (7.4 * fontMult) / scale;
          const textW = measureWorldText(btnLabel, btnFontSpec, btnWorldFont);
          const btnW = Math.max((54 * badgeScaleMult) / scale, textW + (9 * badgeScaleMult) / scale);
          const btnH = bh;
          const btnX = bx + bw + (3 * badgeScaleMult) / scale;
          const btnY = by;

          ctx.fillStyle = inspectorOpen ? '#f59e0b' : 'rgba(15, 23, 42, 0.94)';
          ctx.strokeStyle = inspectorOpen ? '#fef08a' : '#f59e0b';
          ctx.lineWidth = 1.05 / scale;
          ctx.beginPath();
          ctx.roundRect(btnX, btnY, btnW, btnH, (2.5 * badgeScaleMult) / scale);
          ctx.fill();
          ctx.stroke();

          drawPixelText(
            btnLabel,
            btnX + btnW / 2,
            btnY + btnH / 2 + 0.3 / scale,
            btnFontSpec,
            btnWorldFont,
            inspectorOpen ? '#0f172a' : '#fde68a'
          );

          nextDetailBoxes.push({
            provId: pid,
            x: btnX + btnW / 2,
            y: btnY + btnH / 2,
            hw: btnW / 2 + (2.5 * badgeScaleMult) / scale,
            hh: btnH / 2 + (2.5 * badgeScaleMult) / scale,
          });
        }
      }
      ctx.restore();
    };

    const nextArmyBoxes: Array<{ provId: number; x: number; y: number; hw: number; hh: number; isNaval?: boolean; unitId?: string }> = [];
    const nextDetailBoxes: Array<{ provId: number; x: number; y: number; hw: number; hh: number }> = [];
    const openSeaDrawnIds = new Set<string>();
    if (curArmyDisplayMode !== 'off') {
      // First draw fleets currently sailing at open-sea coordinates (independent of port anchors!)
      for (const a of Object.values(curState.armies)) {
        if (!isNavalUnit(a.unitType) || !a.isAtOpenSea || a.seaX === undefined || a.seaY === undefined) continue;
        if (!unitAlphaById.has(a.id)) continue;
        if (a.seaX < vMinX - 45 || a.seaX > vMaxX + 45 || a.seaY < vMinY - 45 || a.seaY > vMaxY + 45) continue;
        openSeaDrawnIds.add(a.id);
        drawArmyBadge([a], a.seaX, a.seaY, a.provinceId, true, nextArmyBoxes, nextDetailBoxes, a.id);
      }

      for (const [pid, list] of armiesByProv.entries()) {
        const p = curState.provinces[pid];
        if (!p) continue;
        const anchorCheck = getSeaAnchorPoint(p);
        const inLandView = p.cx >= vMinX - 45 && p.cx <= vMaxX + 45 && p.cy >= vMinY - 45 && p.cy <= vMaxY + 45;
        const inSeaView = anchorCheck.x >= vMinX - 45 && anchorCheck.x <= vMaxX + 45 && anchorCheck.y >= vMinY - 45 && anchorCheck.y <= vMaxY + 45;
        if (!inLandView && !inSeaView) continue;

        const landList = list.filter((a) => !isNavalUnit(a.unitType));
        const navalList = list.filter((a) => isNavalUnit(a.unitType) && !openSeaDrawnIds.has(a.id));
        const bat = activeBattleByProv.get(pid);

        if (landList.length > 0 && inLandView) {
          if (bat) {
            const atkUnits = landList.filter(
              (a) => a.ownerId === bat.attackerCountryId || bat.attackerArmyIds.includes(a.id)
            );
            const defUnits = landList.filter(
              (a) => a.ownerId === bat.defenderCountryId || bat.defenderArmyIds.includes(a.id)
            );
            const offset = (21 * badgeScaleMult) / scale;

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
            const offset = (18 * badgeScaleMult) / scale;
            drawArmyBadge(atkSea, seaPt.x - offset, seaPt.y, pid, true, nextArmyBoxes, nextDetailBoxes);
            drawArmyBadge(defSea, seaPt.x + offset, seaPt.y, pid, true, nextArmyBoxes, nextDetailBoxes);
          } else if (zoom < 3.6 && navalList.length > 1) {
            const seaPt = getSeaAnchorPoint(p);
            drawArmyBadge(navalList, seaPt.x, seaPt.y, pid, true, nextArmyBoxes, nextDetailBoxes);
          } else {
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
      drawPixelText(
        `UYARI · ${rem}g`,
        p.cx,
        p.cy - 16.5 / scale,
        'bold __SIZE__px "JetBrains Mono", monospace',
        6.5 / scale,
        '#fed7aa'
      );
      ctx.restore();
    }

    // 4c. Live Active Battle Clashes (Clickable Clash Mode cards with progress bar + casualties + remaining)
    const nextBattleBoxes: Array<{ battleId: string; provId: number; x: number; y: number; hw: number; hh: number }> = [];
    for (const bat of Object.values(curState.battles || {})) {
      const p = curState.provinces[bat.provinceId];
      if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;

      const provArmies = allArmiesByProv.get(bat.provinceId) || [];
      const atkRemaining = provArmies
        .filter((a) => a.ownerId === bat.attackerCountryId || bat.attackerArmyIds.includes(a.id))
        .reduce((s, a) => s + a.manpower, 0);
      const defRemaining = provArmies
        .filter((a) => a.ownerId === bat.defenderCountryId || bat.defenderArmyIds.includes(a.id))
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

      drawPixelText(
        `⚔ ${(atkRemaining / 1000).toFixed(1)}K vs ${(defRemaining / 1000).toFixed(1)}K`,
        cx,
        cy - 6.5 / scale,
        'bold __SIZE__px "JetBrains Mono", monospace',
        6.8 / scale,
        '#fbbf24'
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

      drawPixelText(
        `Ölü -${bat.attackerCasualties}/-${bat.defenderCasualties} · %${progPct}`,
        cx,
        cy + 7.2 / scale,
        '__SIZE__px "JetBrains Mono", monospace',
        6.1 / scale,
        '#fca5a5'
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
      ctx.setTransform(effDpr, 0, 0, effDpr, 0, 0);
      const isZoomBox = curBox.mode === 'zoom';
      ctx.fillStyle = isZoomBox ? 'rgba(56, 189, 248, 0.14)' : 'rgba(251, 191, 36, 0.14)';
      ctx.strokeStyle = isZoomBox ? '#38bdf8' : '#fbbf24';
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

  const syncZoomBadge = useCallback((forceReactSync = true) => {
    const z = globeModeRef.current ? globeZoomRef.current : camRef.current.zoom;
    const rounded = Math.round(z * 10) / 10;
    const detailOn = globeModeRef.current ? z >= 1.0 : z >= PROVINCE_DETAIL_ZOOM;
    if (zoomReadoutRef.current) {
      zoomReadoutRef.current.textContent = globeModeRef.current
        ? `${lang === 'en' ? '3D' : '3B'} ${rounded.toFixed(1)}x`
        : `${rounded}x`;
    }
    setZoomLabel((prev) => {
      if (prev.detailOn === detailOn && (!forceReactSync || prev.zoom === rounded)) return prev;
      return { zoom: rounded, detailOn };
    });
  }, [lang]);

  const enterGlobeMode = useCallback(() => {
    if (globeModeRef.current) return;
    const ll = worldToLonLat(camRef.current.x, camRef.current.y);
    globeViewRef.current = {
      lonDeg: ll.lonDeg,
      latDeg: Math.max(-72, Math.min(72, ll.latDeg)),
    };
    globeModeRef.current = true;
    globeHoveredIsoRef.current = null;
    hoveredProvRef.current = null;
    setHoveredProv(null);
    setGlobeMode(true);
    if (zoomReadoutRef.current) {
      zoomReadoutRef.current.textContent = lang === 'en' ? '3D' : '3B';
    }
    scheduleDraw();
  }, [lang, scheduleDraw]);

  const exitGlobeMode = useCallback(
    (targetZoom = 1.25) => {
      if (!globeModeRef.current) return;
      const worldPt = lonLatToWorld(globeViewRef.current.lonDeg, globeViewRef.current.latDeg);
      const w = Math.max(400, mapData.width || 2200);
      const h = Math.max(300, mapData.height || 1100);
      let wx = worldPt.x % w;
      if (wx < 0) wx += w;
      const wy = Math.max(0, Math.min(h, worldPt.y));
      camRef.current = {
        x: wx,
        y: wy,
        zoom: Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, targetZoom)),
      };
      globeModeRef.current = false;
      globeDragRef.current.active = false;
      globeHoveredIsoRef.current = null;
      setGlobeMode(false);
      syncZoomBadge(true);
      scheduleDraw();
    },
    [mapData.height, mapData.width, scheduleDraw, syncZoomBadge]
  );

  const clampCamera = useCallback(
    (rawX: number, rawY: number, rawZoom: number) => {
      const w = Math.max(400, mapData.width || 2200);
      const h = Math.max(300, mapData.height || 1200);
      const safeZoom = Number.isFinite(rawZoom)
        ? Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, rawZoom))
        : 3.0;
      const safeRawX = Number.isFinite(rawX) ? rawX : w * 0.5;
      const safeRawY = Number.isFinite(rawY) ? rawY : h * 0.42;
      let x = safeRawX % w;
      if (x < 0) x += w;
      const y = Math.max(-20, Math.min(h + 185, safeRawY));
      return { x, y, zoom: safeZoom };
    },
    [mapData.height, mapData.width]
  );

  const recomputeLabelCollisions = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dprRaw = lowSpecMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
    const rawCw = Math.max(300, Math.floor(rect.width * dprRaw));
    const rawCh = Math.max(200, Math.floor(rect.height * dprRaw));
    const capScale = Math.min(1, 3840 / rawCw, 2160 / rawCh);
    const cw = Math.max(300, Math.floor(rawCw * capScale));
    const ch = Math.max(200, Math.floor(rawCh * capScale));
    const dpr = cw / rect.width;
    const { x: camX, y: camY, zoom } = camRef.current;
    const scale = zoom * (cw / 1600);
    const halfW = cw / 2 / scale;
    const halfH = ch / 2 / scale;
    const vMinX = camX - halfW;
    const vMaxX = camX + halfW;
    const vMinY = camY - halfH;
    const vMaxY = camY + halfH;

    const placed: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const nextHidden = new Set<string>();
    const overlaps = (x1: number, y1: number, x2: number, y2: number) => {
      for (const b of placed) {
        if (x1 < b.x2 && x2 > b.x1 && y1 < b.y2 && y2 > b.y1) return true;
      }
      return false;
    };

    if (zoom < PROVINCE_DETAIL_ZOOM) {
      const zoomCssCountry =
        Math.max(
          LABEL_COUNTRY_PX_MIN,
          Math.min(LABEL_COUNTRY_PX_MAX, 18.5 * Math.pow(Math.max(0.8, zoom), -LABEL_ZOOM_EXPONENT))
        ) * fontScale;
      const sortedCountries = [...vectorCache.countryEntries].sort((a, b) => {
        if (a.iso3 === state.playerCountryId) return -1;
        if (b.iso3 === state.playerCountryId) return 1;
        if (a.iso3 === selectedCountryId) return -1;
        if (b.iso3 === selectedCountryId) return 1;
        return b.labelW - a.labelW;
      });
      for (const cGeo of sortedCountries) {
        const modAnchor = countryRenderSummary.modifiedOwnerAnchors[cGeo.iso3];
        if (modAnchor && modAnchor.ownedCount === 0) continue;
        const ov = countryLabelOverrides?.[cGeo.iso3];
        const lx = ov ? ov.x : modAnchor ? modAnchor.x : cGeo.center[0];
        const ly = ov ? ov.y : modAnchor ? modAnchor.y : cGeo.center[1];
        if (lx < vMinX || lx > vMaxX || ly < vMinY || ly > vMaxY) continue;
        const c = state.countries[cGeo.iso3];
        if (!c) continue;
        const label = (c.customName || c.nameTR).toUpperCase();
        const effW = modAnchor ? modAnchor.labelW : cGeo.labelW;
        const spanCss = (effW * scale) / dpr;
        if (spanCss < 28 && !ov) continue;
        const cssPx = Math.min(LABEL_COUNTRY_PX_MAX, Math.max(LABEL_COUNTRY_PX_MIN * 0.85, zoomCssCountry));
        const sx = ((lx - camX) * scale) / dpr + rect.width / 2;
        const sy = ((ly - camY) * scale) / dpr + rect.height / 2;
        const hw = Math.min(spanCss * 0.48, label.length * cssPx * 0.34) + 6;
        const hh = cssPx * 0.72 + 4;
        if (
          cGeo.iso3 !== state.playerCountryId &&
          cGeo.iso3 !== selectedCountryId &&
          overlaps(sx - hw, sy - hh, sx + hw, sy + hh)
        ) {
          nextHidden.add(`c:${cGeo.iso3}`);
        } else {
          placed.push({ x1: sx - hw, y1: sy - hh, x2: sx + hw, y2: sy + hh });
        }
      }
    } else if (zoom >= 8.0) {
      const provCssPx =
        Math.max(
          LABEL_PROVINCE_PX_MIN,
          Math.min(
            LABEL_PROVINCE_PX_MAX,
            13.2 * Math.pow(Math.max(1, zoom / PROVINCE_DETAIL_ZOOM), -LABEL_ZOOM_EXPONENT)
          )
        ) * fontScale;
      for (const pid of vectorCache.getVisibleProvIds(vMinX, vMaxX, vMinY, vMaxY)) {
        const p = state.provinces[pid];
        if (!p || p.cx < vMinX || p.cx > vMaxX || p.cy < vMinY || p.cy > vMaxY) continue;
        const tx = provinceLabelOverrides?.[p.id]?.x ?? p.labelX ?? p.cx;
        const ty = provinceLabelOverrides?.[p.id]?.y ?? p.labelY ?? p.cy;
        const sx = ((tx - camX) * scale) / dpr + rect.width / 2;
        const sy = ((ty - camY) * scale) / dpr + rect.height / 2;
        const displayName = formatProvinceDisplayName(p.name);
        const hw = displayName.length * provCssPx * 0.32 + 4;
        const hh = provCssPx * 0.68 + 3;
        if (p.id !== selectedProvinceId && !p.isCapital && overlaps(sx - hw, sy - hh, sx + hw, sy + hh)) {
          nextHidden.add(`p:${p.id}`);
        } else {
          placed.push({ x1: sx - hw, y1: sy - hh, x2: sx + hw, y2: sy + hh });
        }
      }
    }
    settledHiddenLabelsRef.current = nextHidden;
  }, [
    countryLabelOverrides,
    countryRenderSummary.modifiedOwnerAnchors,
    fontScale,
    lowSpecMode,
    provinceLabelOverrides,
    selectedCountryId,
    selectedProvinceId,
    state.countries,
    state.playerCountryId,
    state.provinces,
    vectorCache,
  ]);

  const scheduleLabelCollisionPass = useCallback(() => {
    if (labelCollisionTimerRef.current !== null) {
      window.clearTimeout(labelCollisionTimerRef.current);
    }
    labelCollisionTimerRef.current = window.setTimeout(() => {
      labelCollisionTimerRef.current = null;
      recomputeLabelCollisions();
      scheduleDraw();
    }, 85);
  }, [recomputeLabelCollisions, scheduleDraw]);

  const markInteracting = useCallback(
    (durationMs = 135) => {
      isInteractingRef.current = true;
      if (interactTimerRef.current !== null) {
        window.clearTimeout(interactTimerRef.current);
      }
      interactTimerRef.current = window.setTimeout(() => {
        interactTimerRef.current = null;
        isInteractingRef.current = false;
        syncZoomBadge(true);
        recomputeLabelCollisions();
        scheduleDraw();
      }, durationMs);
    },
    [recomputeLabelCollisions, scheduleDraw, syncZoomBadge]
  );

  const stopMotion = useCallback(() => {
    if (zoomAnimRef.current.rafId !== null) {
      cancelAnimationFrame(zoomAnimRef.current.rafId);
      zoomAnimRef.current.rafId = null;
      zoomAnimRef.current.active = false;
    }
    if (inertiaRef.current.rafId !== null) {
      cancelAnimationFrame(inertiaRef.current.rafId);
      inertiaRef.current.rafId = null;
    }
  }, []);

  const flyTo = useCallback(
    (rawX: number, rawY: number, rawZoom: number, durationMs = 200) => {
      const target = clampCamera(rawX, rawY, rawZoom);
      const reduced =
        lowSpecMode ||
        durationMs <= 0 ||
        (typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      stopMotion();
      if (globeModeRef.current) {
        const ll = worldToLonLat(target.x, target.y);
        globeViewRef.current = {
          lonDeg: ll.lonDeg,
          latDeg: Math.max(-75, Math.min(75, ll.latDeg)),
        };
        globeZoomRef.current = Math.max(1.0, Math.min(GLOBE_ZOOM_MAX, Math.max(globeZoomRef.current, target.zoom * 0.6)));
        syncZoomBadge(true);
        scheduleDraw();
        return;
      }

      if (reduced) {
        camRef.current = target;
        syncZoomBadge();
        recomputeLabelCollisions();
        scheduleDraw();
        return;
      }

      const start = { ...camRef.current };
      // Handle shortest path across horizontal wrap seam
      const w = Math.max(400, mapData.width || 2000);
      let dx = target.x - start.x;
      if (dx > w * 0.5) dx -= w;
      else if (dx < -w * 0.5) dx += w;

      zoomAnimRef.current = {
        active: true,
        rafId: null,
        startTs: performance.now(),
        durationMs,
        startX: start.x,
        startY: start.y,
        startZoom: start.zoom,
        targetX: start.x + dx,
        targetY: target.y,
        targetZoom: target.zoom,
      };
      markInteracting(durationMs + 70);

      const step = (now: number) => {
        const anim = zoomAnimRef.current;
        if (!anim.active) return;
        const elapsed = now - anim.startTs;
        const t = Math.min(1, elapsed / Math.max(1, anim.durationMs));
        const ease = 1 - Math.pow(1 - t, 3);
        const curZ = anim.startZoom * Math.pow(anim.targetZoom / Math.max(0.1, anim.startZoom), ease);
        const curX = anim.startX + (anim.targetX - anim.startX) * ease;
        const curY = anim.startY + (anim.targetY - anim.startY) * ease;
        const prevDetail = camRef.current.zoom >= PROVINCE_DETAIL_ZOOM;
        camRef.current = clampCamera(curX, curY, curZ);
        syncZoomBadge(false);
        if ((camRef.current.zoom >= PROVINCE_DETAIL_ZOOM) !== prevDetail) {
          syncZoomBadge(true);
        }
        drawNow();
        if (t < 1) {
          anim.rafId = requestAnimationFrame(step);
        } else {
          anim.active = false;
          anim.rafId = null;
          isInteractingRef.current = false;
          syncZoomBadge(true);
          recomputeLabelCollisions();
          scheduleDraw();
        }
      };
      zoomAnimRef.current.rafId = requestAnimationFrame(step);
    },
    [clampCamera, drawNow, lowSpecMode, mapData.width, markInteracting, recomputeLabelCollisions, scheduleDraw, stopMotion, syncZoomBadge]
  );

  // Re-draw on state/mode updates; only recompute label collisions when layout-relevant state actually changes
  useEffect(() => {
    scheduleDraw();
    const layoutSig = `${borderGeoCacheRef.current?.key || ''}|${mapMode}|${selectedProvinceId}|${selectedCountryId}|${labelEditorActive}|${labelEditorFilter}|${lowSpecMode}|${Object.keys(countryLabelOverrides || {}).length}|${Object.keys(provinceLabelOverrides || {}).length}`;
    if (layoutSig !== lastLabelLayoutSigRef.current) {
      lastLabelLayoutSigRef.current = layoutSig;
      scheduleLabelCollisionPass();
    }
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
    unitBadgeScale,
    foreignUnitVisibility,
    lowSpecMode,
    waveAnimationEnabled,
    labelEditorActive,
    labelEditorFilter,
    countryLabelOverrides,
    provinceLabelOverrides,
    selectedEditLabel,
    peaceMapPickMode,
    peacePickEnemyIds,
    peaceSelectedProvinceIds,
    scheduleDraw,
    scheduleLabelCollisionPass,
  ]);

  // Hover or box-select only needs a canvas redraw, never a full label-collision recompute
  useEffect(() => {
    scheduleDraw();
  }, [boxSelect, hoveredProv, scheduleDraw]);

  const windowCbRef = useRef({ recomputeLabelCollisions, scheduleDraw, stopMotion });
  windowCbRef.current = { recomputeLabelCollisions, scheduleDraw, stopMotion };

  useEffect(() => {
    const onResize = () => {
      windowCbRef.current.recomputeLabelCollisions();
      windowCbRef.current.scheduleDraw();
    };
    const onWindowMouseUpOrBlur = () => {
      let changed = false;
      if (globeDragRef.current.active) {
        globeDragRef.current.active = false;
        changed = true;
      }
      if (dragLabelRef.current) {
        dragLabelRef.current = null;
        setIsDraggingLabel(false);
        changed = true;
      }
      if (dragRef.current.active) {
        dragRef.current.active = false;
        dragRef.current.boxMode = 'none';
        setBoxSelect(null);
        isInteractingRef.current = false;
        changed = true;
      }
      if (changed) {
        windowCbRef.current.scheduleDraw();
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('mouseup', onWindowMouseUpOrBlur);
    window.addEventListener('pointercancel', onWindowMouseUpOrBlur);
    window.addEventListener('blur', onWindowMouseUpOrBlur);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mouseup', onWindowMouseUpOrBlur);
      window.removeEventListener('pointercancel', onWindowMouseUpOrBlur);
      window.removeEventListener('blur', onWindowMouseUpOrBlur);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (interactTimerRef.current !== null) {
        window.clearTimeout(interactTimerRef.current);
        interactTimerRef.current = null;
      }
      if (labelCollisionTimerRef.current !== null) {
        window.clearTimeout(labelCollisionTimerRef.current);
        labelCollisionTimerRef.current = null;
      }
      windowCbRef.current.stopMotion();
    };
  }, []);

  // Runs even when game speed === 0 (paused), pauses on hidden tab or high zoom, disabled via Settings toggle
  useEffect(() => {
    if (lowSpecMode || !waveAnimationEnabled) return;
    const onVisibility = () => {
      if (!document.hidden) scheduleDraw();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (isInteractingRef.current || dragRef.current.active || globeDragRef.current.active) return;
      if (!globeModeRef.current && (camRef.current.zoom >= 14 || waveThrottleRef.current >= 1)) return;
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
      flyTo(cap.cx, cap.cy, 3.0, 240);
    }
  }, [flyTo, state.playerCountryId, state.provinces]);

  const focusSelectedTarget = useCallback(() => {
    if (selectedProvinceId !== null && state.provinces[selectedProvinceId]) {
      const p = state.provinces[selectedProvinceId];
      flyTo(p.cx, p.cy, Math.max(camRef.current.zoom, 9.5), 240);
      return;
    }
    if (selectedCountryId) {
      const cap =
        Object.values(state.provinces).find((p) => p.owner === selectedCountryId && p.isCapital) ||
        Object.values(state.provinces).find((p) => p.owner === selectedCountryId);
      if (cap) {
        flyTo(cap.cx, cap.cy, 5.2, 240);
        return;
      }
    }
    if (selectedArmyIds.length > 0) {
      const a = state.armies[selectedArmyIds[0]];
      const p = a ? state.provinces[a.provinceId] : undefined;
      if (p) {
        flyTo(p.cx, p.cy, Math.max(camRef.current.zoom, 8.5), 240);
        return;
      }
    }
    centerOnCapital();
  }, [centerOnCapital, flyTo, selectedArmyIds, selectedCountryId, selectedProvinceId, state.armies, state.provinces]);

  useEffect(() => {
    const cap =
      Object.values(state.provinces).find((p) => p.owner === state.playerCountryId && p.isCapital) ||
      Object.values(state.provinces).find((p) => p.owner === state.playerCountryId);
    if (cap) {
      camRef.current = clampCamera(cap.cx, cap.cy, 3.0);
      syncZoomBadge();
      recomputeLabelCollisions();
      scheduleDraw();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!focusProvinceRequest) return;
    const p = state.provinces[focusProvinceRequest.id];
    if (p) {
      flyTo(p.cx, p.cy, Math.max(camRef.current.zoom, 8.2), 240);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusProvinceRequest]);

  useEffect(() => {
    if (!focusCountryRequest) return;
    const cap =
      Object.values(state.provinces).find((p) => p.owner === focusCountryRequest.iso3 && p.isCapital) ||
      Object.values(state.provinces).find((p) => p.owner === focusCountryRequest.iso3);
    if (cap) {
      flyTo(cap.cx, cap.cy, 5.2, 240);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusCountryRequest]);

  const getScale = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return 1;
    const dprRaw = lowSpecMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
    const rawCw = Math.max(300, Math.floor(rect.width * dprRaw));
    const rawCh = Math.max(200, Math.floor(rect.height * dprRaw));
    const capScale = Math.min(1, 3840 / rawCw, 2160 / rawCh);
    const cw = Math.max(300, Math.floor(rawCw * capScale));
    return camRef.current.zoom * (cw / 1600);
  }, [lowSpecMode]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { wx: 0, wy: 0, sx: 0, sy: 0 };
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { wx: 0, wy: 0, sx: 0, sy: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const dprRaw = lowSpecMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
      const rawCw = Math.max(300, Math.floor(rect.width * dprRaw));
      const rawCh = Math.max(200, Math.floor(rect.height * dprRaw));
      const capScale = Math.min(1, 3840 / rawCw, 2160 / rawCh);
      const cw = Math.max(300, Math.floor(rawCw * capScale));
      const ch = Math.max(200, Math.floor(rawCh * capScale));
      const effDpr = cw / rect.width;
      const { x: camX, y: camY, zoom } = camRef.current;
      const scale = zoom * (cw / 1600);
      const wx = (sx * effDpr - cw / 2) / scale + camX;
      const wy = (sy * effDpr - ch / 2) / scale + camY;
      return { wx, wy, sx, sy };
    },
    [lowSpecMode]
  );

  const pickProvinceAtWorld = useCallback(
    (wx: number, wy: number): Province | null => {
      const scale = getScale();
      const microHitRadius = Math.min(12, Math.max(2.2, 8.5 / Math.max(0.45, scale)));

      // 0. Check dynamically injected special-state & microstate provinces (id >= 4000) FIRST (mirrors 3D globe picking!)
      let nearestSpecial: Province | null = null;
      let nearestSpecialD = microHitRadius;
      for (const k in state.provinces) {
        const pid = Number(k);
        if (pid < 4000) continue;
        const p = state.provinces[pid];
        if (!p) continue;
        const dist = Math.hypot(wx - p.cx, wy - p.cy);
        if (Array.isArray(p.poly) && p.poly.length >= 3 && dist <= 32) {
          if (pointInRings(wx, wy, [p.poly])) {
            return p;
          }
        }
        if (dist < nearestSpecialD) {
          nearestSpecialD = dist;
          nearestSpecial = p;
        }
      }
      if (nearestSpecial) return nearestSpecial;

      // 1. Fast O(1) spatial grid probe with enclave/microstate priority
      const gridPad = Math.max(0.6, Math.min(6, microHitRadius));
      const gridCandidates = vectorCache.getVisibleProvIds(wx - gridPad, wx + gridPad, wy - gridPad, wy + gridPad);
      if (gridCandidates.length > 0) {
        // Exact polygon hits: check microstates/enclaves BEFORE enclosing larger countries
        for (let pass = 0; pass < 2; pass++) {
          for (const pid of gridCandidates) {
            const p = state.provinces[pid];
            const pGeo = vectorCache.provGeo[pid];
            if (!p || !pGeo) continue;
            const isSmall =
              ENCLAVE_TOP_ISOS.has(p.owner) ||
              ENCLAVE_TOP_ISOS.has(p.core) ||
              (pGeo.bbox[2] - pGeo.bbox[0]) * (pGeo.bbox[3] - pGeo.bbox[1]) < 42;
            if ((pass === 0 && !isSmall) || (pass === 1 && isSmall)) continue;
            const [px1, py1, px2, py2] = pGeo.bbox;
            if (wx < px1 || wx > px2 || wy < py1 || wy > py2) continue;
            if (pointInRings(wx, wy, pGeo.rings)) {
              return p;
            }
          }
        }
        // Gentle screen-space proximity fallback for ultra-tiny enclaves/microstates before matching a giant enclosing country
        let nearestMicro: Province | null = null;
        let nearestMicroD = microHitRadius;
        for (const pid of gridCandidates) {
          const p = state.provinces[pid];
          const pGeo = vectorCache.provGeo[pid];
          if (!p || !pGeo) continue;
          const isSmall =
            ENCLAVE_TOP_ISOS.has(p.owner) ||
            ENCLAVE_TOP_ISOS.has(p.core) ||
            (pGeo.bbox[2] - pGeo.bbox[0]) * (pGeo.bbox[3] - pGeo.bbox[1]) < 24;
          if (!isSmall) continue;
          const d = Math.hypot(p.cx - wx, p.cy - wy);
          if (d < nearestMicroD) {
            nearestMicroD = d;
            nearestMicro = p;
          }
        }
        if (nearestMicro) return nearestMicro;
      }

      // 2. Iterate in REVERSE painter order so top-rendered micro-enclaves match BEFORE enclosing countries
      for (let i = vectorCache.countryEntries.length - 1; i >= 0; i--) {
        const cGeo = vectorCache.countryEntries[i];
        const [bx1, by1, bx2, by2] = cGeo.bbox;
        if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
        if (!pointInRings(wx, wy, cGeo.rings)) continue;

        const pids = vectorCache.provIdsByCore[cGeo.iso3] || [];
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

      // 3. Offshore/water nearest-province fallback for tiny oceanic islands
      const maxWorldRadius = Math.min(20, 18 / Math.max(0.5, scale));
      let nearest: Province | null = null;
      let nearestD = maxWorldRadius;
      for (const pid of vectorCache.getVisibleProvIds(wx - maxWorldRadius, wx + maxWorldRadius, wy - maxWorldRadius, wy + maxWorldRadius)) {
        const p = state.provinces[pid];
        if (!p) continue;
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
      } else if (e.key.toLowerCase() === 'f') {
        focusSelectedTarget();
      } else if (e.key === '+' || e.key === '=') {
        const baseZ = zoomAnimRef.current.active ? zoomAnimRef.current.targetZoom : camRef.current.zoom;
        const tx = zoomAnimRef.current.active ? zoomAnimRef.current.targetX : camRef.current.x;
        const ty = zoomAnimRef.current.active ? zoomAnimRef.current.targetY : camRef.current.y;
        flyTo(tx, ty, baseZ * 1.28, 150);
      } else if (e.key === '-' || e.key === '_') {
        const baseZ = zoomAnimRef.current.active ? zoomAnimRef.current.targetZoom : camRef.current.zoom;
        const tx = zoomAnimRef.current.active ? zoomAnimRef.current.targetX : camRef.current.x;
        const ty = zoomAnimRef.current.active ? zoomAnimRef.current.targetY : camRef.current.y;
        flyTo(tx, ty, baseZ / 1.28, 150);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [centerOnCapital, flyTo, focusSelectedTarget]);

  const handleWheelNative = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      let dy = e.deltaY;
      if (e.deltaMode === 1) {
        dy *= 32;
      } else if (e.deltaMode === 2) {
        dy *= Math.max(240, rect.height * 0.55);
      }
      if (!Number.isFinite(dy) || dy === 0) return;
      if (e.ctrlKey) {
        dy *= 2.1;
      }

      stopMotion();

      if (globeModeRef.current) {
        const sens = Math.max(0.45, Math.min(2.4, zoomSensitivity));
        const clampedDy = Math.max(-220, Math.min(220, dy));
        const factor = Math.exp((-clampedDy / 120) * 0.2 * sens);
        globeZoomRef.current = Math.max(GLOBE_ZOOM_MIN, Math.min(GLOBE_ZOOM_MAX, globeZoomRef.current * factor));
        syncZoomBadge(true);
        scheduleDraw();
        return;
      }

      const dprRaw = lowSpecMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
      const rawCw = Math.max(300, Math.floor(rect.width * dprRaw));
      const rawCh = Math.max(200, Math.floor(rect.height * dprRaw));
      const capScale = Math.min(1, 3840 / rawCw, 2160 / rawCh);
      const cw = Math.max(300, Math.floor(rawCw * capScale));
      const ch = Math.max(200, Math.floor(rawCh * capScale));
      const effDpr = cw / rect.width;
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Exact cursor-anchored zoom using unified live backing-buffer metrics
      const { x: curX, y: curY, zoom: curZoom } = camRef.current;

      const curScale = curZoom * (cw / 1600);
      const wx = (sx * effDpr - cw / 2) / curScale + curX;
      const wy = (sy * effDpr - ch / 2) / curScale + curY;

      const sens = Math.max(0.45, Math.min(2.4, zoomSensitivity));
      const clampedDy = Math.max(-220, Math.min(220, dy));
      const zoomFactor = Math.exp((-clampedDy / 120) * 0.21 * sens);
      const rawNextZoom = curZoom * zoomFactor;

      const nextZoom = Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, rawNextZoom));
      const nextScale = nextZoom * (cw / 1600);
      const nextCamX = wx - (sx * effDpr - cw / 2) / nextScale;
      const nextCamY = wy - (sy * effDpr - ch / 2) / nextScale;

      camRef.current = clampCamera(nextCamX, nextCamY, nextZoom);
      if (zoomReadoutRef.current) {
        zoomReadoutRef.current.textContent = `${(Math.round(camRef.current.zoom * 10) / 10)}x`;
      }
      const nextDetail = camRef.current.zoom >= PROVINCE_DETAIL_ZOOM;
      setZoomLabel((prev) => (prev.detailOn === nextDetail ? prev : { zoom: Math.round(camRef.current.zoom * 10) / 10, detailOn: nextDetail }));
      markInteracting(120);
      scheduleDraw();
    },
    [clampCamera, enterGlobeMode, exitGlobeMode, lowSpecMode, markInteracting, scheduleDraw, stopMotion, zoomSensitivity]
  );

  const handleWheelRef = useRef(handleWheelNative);
  handleWheelRef.current = handleWheelNative;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => handleWheelRef.current(e);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            scheduleDraw();
          })
        : null;
    if (ro) ro.observe(canvas);
    return () => {
      canvas.removeEventListener('wheel', onWheel);
      ro?.disconnect();
    };
  }, [scheduleDraw]);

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
    stopMotion();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (globeModeRef.current) {
      globeDragRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        startLon: globeViewRef.current.lonDeg,
        startLat: globeViewRef.current.latDeg,
      };
      return;
    }

    if (labelEditorActive && e.button === 0 && !e.shiftKey && !e.altKey) {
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

    // Drag-paint annexation brush on enemy/occupied provinces when Peace Map Pick Mode is active
    if (peaceMapPickMode && e.button === 0 && !e.shiftKey && !e.altKey) {
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      const p = pickProvinceAtWorld(wx, wy);
      if (p && peacePickEnemyIds?.includes(p.owner)) {
        const alreadySelected = Boolean(peaceSelectedProvinceIds?.includes(p.id));
        peaceBrushRef.current = {
          active: true,
          mode: alreadySelected ? 'remove' : 'add',
          visited: new Set([p.id]),
        };
        onTogglePeaceProvince?.(p.id);
        return;
      }
    }

    const boxMode: 'none' | 'zoom' | 'army' = e.shiftKey ? 'zoom' : e.altKey ? 'army' : 'none';
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camX: camRef.current.x,
      camY: camRef.current.y,
      boxMode,
    };
    panVelocitySampleRef.current = {
      x: camRef.current.x,
      y: camRef.current.y,
      ts: performance.now(),
      vx: 0,
      vy: 0,
    };
    if (boxMode !== 'none') {
      setBoxSelect({ x1: sx, y1: sy, x2: sx, y2: sy, mode: boxMode });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if ((dragRef.current.active || dragLabelRef.current || peaceBrushRef.current.active || globeDragRef.current.active) && (e.buttons & 1) === 0) {
      dragRef.current.active = false;
      dragRef.current.boxMode = 'none';
      dragLabelRef.current = null;
      peaceBrushRef.current.active = false;
      peaceBrushRef.current.visited.clear();
      globeDragRef.current.active = false;
      isInteractingRef.current = false;
      setBoxSelect(null);
      setIsDraggingLabel(false);
    }

    if (globeModeRef.current) {
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect();
      if (!canvas || !rect) return;
      if (globeDragRef.current.active) {
        const dx = e.clientX - globeDragRef.current.startX;
        const dy = e.clientY - globeDragRef.current.startY;
        if (Math.hypot(dx, dy) > 4) globeDragRef.current.moved = true;
        const radiusCss = Math.max(80, Math.min(rect.width, rect.height) * 0.43 * globeZoomRef.current);
        const degPerPx = 62 / radiusCss;
        let nextLon = (globeDragRef.current.startLon - dx * degPerPx) % 360;
        if (nextLon > 180) nextLon -= 360;
        if (nextLon < -180) nextLon += 360;
        const nextLat = Math.max(-82, Math.min(82, globeDragRef.current.startLat + dy * degPerPx));
        globeViewRef.current = { lonDeg: nextLon, latDeg: nextLat };
        if (hoveredProvRef.current) {
          hoveredProvRef.current = null;
          setHoveredProv(null);
        }
        scheduleDraw();
        return;
      }
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      if (tooltipRef.current) {
        tooltipRef.current.style.left = `${Math.min(window.innerWidth - 250, sx + 14)}px`;
        tooltipRef.current.style.top = `${Math.min(window.innerHeight - 140, sy + 14)}px`;
      }
      const radiusCss = Math.max(80, Math.min(rect.width, rect.height) * 0.43 * globeZoomRef.current);
      const hit = pickProvinceOnGlobe(
        sx,
        sy,
        rect.width * 0.5,
        rect.height * 0.5,
        globeViewRef.current.lonDeg,
        globeViewRef.current.latDeg,
        radiusCss,
        globeCache,
        state.provinces
      );
      const nextIso = hit?.iso3 || null;
      const nextPid = hit && hit.provinceId >= 0 ? hit.provinceId : null;
      const liveProv =
        nextPid !== null
          ? state.provinces[nextPid] || null
          : nextIso
          ? Object.values(state.provinces).find((p) => p.owner === nextIso && p.isCapital) ||
            Object.values(state.provinces).find((p) => p.owner === nextIso) ||
            null
          : null;
      if ((hoveredProvRef.current?.id ?? null) !== (liveProv?.id ?? null)) {
        hoveredProvRef.current = liveProv;
        setHoveredProv(liveProv);
      }
      if (globeHoveredIsoRef.current !== nextIso || globeHoveredProvIdRef.current !== nextPid) {
        globeHoveredIsoRef.current = nextIso;
        globeHoveredProvIdRef.current = nextPid;
        scheduleDraw();
      }
      return;
    }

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

    // Smooth brush sweep for painting/erasing annexation claims
    if (peaceBrushRef.current.active && peaceMapPickMode) {
      const p = pickProvinceAtWorld(wx, wy);
      if (p && peacePickEnemyIds?.includes(p.owner) && !peaceBrushRef.current.visited.has(p.id)) {
        peaceBrushRef.current.visited.add(p.id);
        const isSel = Boolean(peaceSelectedProvinceIds?.includes(p.id));
        if ((peaceBrushRef.current.mode === 'add' && !isSel) || (peaceBrushRef.current.mode === 'remove' && isSel)) {
          onTogglePeaceProvince?.(p.id);
        }
      }
      return;
    }

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;

      if (dragRef.current.boxMode !== 'none') {
        setBoxSelect((prev) => (prev ? { ...prev, x2: sx, y2: sy } : null));
      } else {
        markInteracting(140);
        const canvas = canvasRef.current;
        const factor =
          ((1600 / Math.max(300, canvas?.clientWidth || 1600)) * sensitivity) /
          camRef.current.zoom;
        const prevX = camRef.current.x;
        const prevY = camRef.current.y;
        const clamped = clampCamera(
          dragRef.current.camX - dx * factor,
          dragRef.current.camY - dy * factor,
          camRef.current.zoom
        );
        camRef.current.x = clamped.x;
        camRef.current.y = clamped.y;

        const nowTs = performance.now();
        const dt = Math.max(1, nowTs - panVelocitySampleRef.current.ts);
        let vx = (clamped.x - prevX) / dt;
        const w = Math.max(400, mapData.width || 2000);
        if (Math.abs(clamped.x - prevX) > w * 0.5) vx = 0;
        const vy = (clamped.y - prevY) / dt;
        panVelocitySampleRef.current = {
          x: clamped.x,
          y: clamped.y,
          ts: nowTs,
          vx: panVelocitySampleRef.current.vx * 0.45 + vx * 0.55,
          vy: panVelocitySampleRef.current.vy * 0.45 + vy * 0.55,
        };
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

  const launchPanInertia = useCallback(() => {
    if (lowSpecMode) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const v = panVelocitySampleRef.current;
    if (performance.now() - v.ts > 65) return;
    if (Math.hypot(v.vx, v.vy) < 0.04) return;
    inertiaRef.current = {
      rafId: null,
      vx: v.vx,
      vy: v.vy,
      lastTs: performance.now(),
    };
    markInteracting(220);
    const step = (now: number) => {
      const inr = inertiaRef.current;
      const dt = Math.min(32, Math.max(1, now - inr.lastTs));
      inr.lastTs = now;
      const decay = Math.pow(0.87, dt / 16);
      inr.vx *= decay;
      inr.vy *= decay;
      if (Math.hypot(inr.vx, inr.vy) < 0.015) {
        inr.rafId = null;
        isInteractingRef.current = false;
        recomputeLabelCollisions();
        scheduleDraw();
        return;
      }
      const next = clampCamera(
        camRef.current.x + inr.vx * dt,
        camRef.current.y + inr.vy * dt,
        camRef.current.zoom
      );
      camRef.current.x = next.x;
      camRef.current.y = next.y;
      drawNow();
      inr.rafId = requestAnimationFrame(step);
    };
    inertiaRef.current.rafId = requestAnimationFrame(step);
  }, [clampCamera, drawNow, lowSpecMode, markInteracting, recomputeLabelCollisions, scheduleDraw]);

  const handleMouseUp = (e: React.MouseEvent) => {
    if (globeModeRef.current && globeDragRef.current.active) {
      const moved = globeDragRef.current.moved;
      globeDragRef.current.active = false;
      if (moved) {
        scheduleDraw();
        return;
      }
      if (!moved && e.button === 0) {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect) {
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const radiusCss = Math.max(80, Math.min(rect.width, rect.height) * 0.43 * globeZoomRef.current);

          // 1. Click active battle indicator
          const hitBattle = globeBattleHitsRef.current.find(
            (b) => Math.hypot(sx - b.cssX, sy - b.cssY) <= b.cssR
          );
          if (hitBattle) {
            onOpenClashBattle?.(hitBattle.battleId);
            return;
          }

          // 2. Move / Air strike target mode directly on 3D globe
          if (airStrikeTargetMode) {
            const hitAir = pickProvinceOnGlobe(
              sx, sy, rect.width * 0.5, rect.height * 0.5,
              globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss, globeCache, state.provinces
            );
            if (hitAir && hitAir.provinceId >= 0) {
              const p = state.provinces[hitAir.provinceId];
              if (p) {
                const strikeCheck = canAirStrikeProvince(state, state.playerCountryId, p.id, selectedArmyIds[0]);
                if (strikeCheck.ok || p.owner !== state.playerCountryId) {
                  onAirStrikeOrder?.(p.id);
                }
              }
            }
            return;
          }

          if (armyMoveTargetMode && selectedArmyIds.length > 0) {
            const hitDest = pickProvinceOnGlobe(
              sx, sy, rect.width * 0.5, rect.height * 0.5,
              globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss, globeCache, state.provinces
            );
            if (hitDest && hitDest.provinceId >= 0 && state.provinces[hitDest.provinceId]) {
              for (const aId of selectedArmyIds) {
                onMoveArmyOrder(aId, hitDest.provinceId);
              }
              onCancelArmyMoveTargetMode?.();
              scheduleDraw();
              return;
            }
            const ll = inverseOrthoToLonLat(
              sx, sy, rect.width * 0.5, rect.height * 0.5,
              globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss
            );
            const selectedNaval = selectedArmyIds.filter((id) => state.armies[id] && isNavalUnit(state.armies[id].unitType));
            if (ll && selectedNaval.length > 0 && onMoveNavalToCoord) {
              const { x: wx, y: wy } = lonLatToWorld(ll.lonDeg, ll.latDeg);
              for (const aId of selectedNaval) {
                onMoveNavalToCoord(aId, wx, wy);
              }
              onCancelArmyMoveTargetMode?.();
              scheduleDraw();
              return;
            }
            onCancelArmyMoveTargetMode?.();
            return;
          }

          // 3. Click army / naval fleet counter directly on 3D globe
          const hitArmy = globeArmyHitsRef.current.find(
            (b) => Math.abs(sx - b.cssX) <= b.cssHW && Math.abs(sy - b.cssY) <= b.cssHH
          );
          if (hitArmy && hitArmy.mineIds.length > 0) {
            onSelectArmies(hitArmy.mineIds, true);
            if (hitArmy.provId >= 0 && state.provinces[hitArmy.provId]) {
              onSelectProvince(hitArmy.provId);
            }
            scheduleDraw();
            return;
          }

          // 4. Click province / country
          const hit = pickProvinceOnGlobe(
            sx, sy, rect.width * 0.5, rect.height * 0.5,
            globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss, globeCache, state.provinces
          );
          if (hit) {
            if (hit.provinceId >= 0 && state.provinces[hit.provinceId]) {
              const p = state.provinces[hit.provinceId];
              const ownerId = p.owner || hit.iso3;
              const openProvDirectly =
                globeZoomRef.current >= 1.05 || selectedCountryId === ownerId || p.id >= 4000;
              if (openProvDirectly) {
                onSelectProvince(p.id);
              } else {
                onSelectCountry(ownerId);
              }
              const myArmiesHere = Object.values(state.armies)
                .filter((a) => a.provinceId === p.id && a.ownerId === state.playerCountryId)
                .map((a) => a.id);
              if (myArmiesHere.length > 0) {
                onSelectArmies(myArmiesHere, false);
              }
              scheduleDraw();
            } else if (state.countries[hit.iso3]) {
              onSelectCountry(hit.iso3);
              scheduleDraw();
            }
          } else {
            onSelectProvince(null);
            onSelectCountry(null);
            onSelectArmies([], false);
            scheduleDraw();
          }
        }
      }
      return;
    }

    if (peaceBrushRef.current.active) {
      peaceBrushRef.current.active = false;
      peaceBrushRef.current.visited.clear();
      return;
    }

    if (dragLabelRef.current) {
      dragLabelRef.current = null;
      setIsDraggingLabel(false);
      return;
    }

    const wasMoved = dragRef.current.moved;
    const boxMode = dragRef.current.boxMode;
    dragRef.current.active = false;
    dragRef.current.boxMode = 'none';

    if (wasMoved && boxMode !== 'none' && boxSelect) {
      const rect = canvasRef.current?.getBoundingClientRect();
      const rw = Math.abs(boxSelect.x2 - boxSelect.x1);
      const rh = Math.abs(boxSelect.y2 - boxSelect.y1);
      const { wx: wx1, wy: wy1 } = screenToWorld(
        (rect?.left || 0) + boxSelect.x1,
        (rect?.top || 0) + boxSelect.y1
      );
      const { wx: wx2, wy: wy2 } = screenToWorld(
        (rect?.left || 0) + boxSelect.x2,
        (rect?.top || 0) + boxSelect.y2
      );
      if (boxMode === 'zoom' && rw > 12 && rh > 12 && rect) {
        const targetZoom = Math.min(
          MAP_ZOOM_MAX,
          Math.max(MAP_ZOOM_MIN, camRef.current.zoom * Math.min(rect.width / rw, rect.height / rh))
        );
        flyTo((wx1 + wx2) / 2, (wy1 + wy2) / 2, targetZoom, 220);
      } else if (boxMode === 'army') {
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
              ? getNavalWorldPosition(a, state)
              : { x: p.cx, y: p.cy };
            return anchor.x >= minX && anchor.x <= maxX && anchor.y >= minY && anchor.y <= maxY;
          })
          .map((a) => a.id);
        if (inside.length > 0) onSelectArmies(inside, true);
      }
      setBoxSelect(null);
      return;
    }
    setBoxSelect(null);

    if (wasMoved && boxMode === 'none') {
      launchPanInertia();
    }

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

      // Move-target mode is active with selected armies -> left-click marches immediately!

      // If move-target mode is active with selected armies -> left-click moves land armies to province OR naval fleets freely anywhere on open water!
      if (armyMoveTargetMode && selectedArmyIds.length > 0) {
        const selectedNaval = selectedArmyIds.filter((id) => state.armies[id] && isNavalUnit(state.armies[id].unitType));
        const selectedLand = selectedArmyIds.filter((id) => state.armies[id] && !isNavalUnit(state.armies[id].unitType));

        if (!p) {
          // Open water click! Send selected naval fleets straight to clicked ocean coordinates!
          if (selectedNaval.length > 0 && onMoveNavalToCoord) {
            for (const aId of selectedNaval) {
              onMoveNavalToCoord(aId, wx, wy);
            }
            onCancelArmyMoveTargetMode?.();
            return;
          }
          onSelectArmies([], false);
          return;
        }
        const allAlreadyHere = selectedArmyIds.every((id) => state.armies[id]?.provinceId === p.id && !state.armies[id]?.isAtOpenSea);
        if (allAlreadyHere) {
          onCancelArmyMoveTargetMode?.();
          return;
        }
        for (const aId of selectedLand) {
          onMoveArmyOrder(aId, p.id);
        }
        for (const aId of selectedNaval) {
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
        if (camRef.current.zoom >= PROVINCE_DETAIL_ZOOM || p.id >= 4000) {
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
    stopMotion();
    if (globeModeRef.current) {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        globeDragRef.current = {
          active: true,
          moved: false,
          startX: t.clientX,
          startY: t.clientY,
          startLon: globeViewRef.current.lonDeg,
          startLat: globeViewRef.current.latDeg,
        };
      }
      return;
    }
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
        boxMode: 'none',
      };
      pinchRef.current = null;
    } else if (e.touches.length === 2) {
      dragLabelRef.current = null;
      setIsDraggingLabel(false);
      dragRef.current.active = false;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        dist: Math.hypot(dx, dy),
        midX: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        midY: (e.touches[0].clientY + e.touches[1].clientY) / 2,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (globeModeRef.current && e.touches.length === 1 && globeDragRef.current.active) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const t = e.touches[0];
      const dx = t.clientX - globeDragRef.current.startX;
      const dy = t.clientY - globeDragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) globeDragRef.current.moved = true;
      const radiusCss = Math.max(80, Math.min(rect.width, rect.height) * 0.43);
      const degPerPx = 62 / radiusCss;
      let nextLon = (globeDragRef.current.startLon - dx * degPerPx) % 360;
      if (nextLon > 180) nextLon -= 360;
      if (nextLon < -180) nextLon += 360;
      const nextLat = Math.max(-75, Math.min(75, globeDragRef.current.startLat + dy * degPerPx));
      globeViewRef.current = { lonDeg: nextLon, latDeg: nextLat };
      scheduleDraw();
      return;
    }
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
      markInteracting(140);
      const t = e.touches[0];
      const dx = t.clientX - dragRef.current.startX;
      const dy = t.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
      const canvas = canvasRef.current;
      const factor =
        ((1600 / Math.max(300, canvas?.clientWidth || 1600)) * sensitivity) /
        camRef.current.zoom;
      const clamped = clampCamera(
        dragRef.current.camX - dx * factor,
        dragRef.current.camY - dy * factor,
        camRef.current.zoom
      );
      camRef.current.x = clamped.x;
      camRef.current.y = clamped.y;
      scheduleDraw();
    } else if (e.touches.length === 2 && pinchRef.current !== null) {
      markInteracting(140);
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect();
      if (!canvas || !rect) return;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const midClientX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midClientY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const ratio = dist / Math.max(10, pinchRef.current.dist);

      // Keep world point under pinch centroid fixed while zooming & panning
      const { wx, wy } = screenToWorld(pinchRef.current.midX, pinchRef.current.midY);
      const nextZoom = Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, camRef.current.zoom * ratio));
      const dprRaw = lowSpecMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
      const rawCw = Math.max(300, Math.floor(rect.width * dprRaw));
      const rawCh = Math.max(200, Math.floor(rect.height * dprRaw));
      const capScale = Math.min(1, 3840 / rawCw, 2160 / rawCh);
      const cw = Math.max(300, Math.floor(rawCw * capScale));
      const ch = Math.max(200, Math.floor(rawCh * capScale));
      const effDpr = cw / rect.width;
      const nextScale = nextZoom * (cw / 1600);
      const sx = midClientX - rect.left;
      const sy = midClientY - rect.top;
      const nextCamX = wx - (sx * effDpr - cw / 2) / nextScale;
      const nextCamY = wy - (sy * effDpr - ch / 2) / nextScale;

      camRef.current = clampCamera(nextCamX, nextCamY, nextZoom);
      pinchRef.current = { dist, midX: midClientX, midY: midClientY };
      if (zoomReadoutRef.current) {
        zoomReadoutRef.current.textContent = `${Math.round(camRef.current.zoom * 10) / 10}x`;
      }
      scheduleDraw();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (globeModeRef.current) {
      const moved = globeDragRef.current.moved;
      globeDragRef.current.active = false;
      if (moved) {
        scheduleDraw();
        return;
      }
      if (!moved && e.changedTouches.length === 1 && e.touches.length === 0) {
        const rect = canvasRef.current?.getBoundingClientRect();
        const t = e.changedTouches[0];
        if (rect) {
          const sx = t.clientX - rect.left;
          const sy = t.clientY - rect.top;
          const radiusCss = Math.max(80, Math.min(rect.width, rect.height) * 0.43 * globeZoomRef.current);
          const hitBattle = globeBattleHitsRef.current.find(
            (b) => Math.hypot(sx - b.cssX, sy - b.cssY) <= b.cssR
          );
          if (hitBattle) {
            onOpenClashBattle?.(hitBattle.battleId);
            return;
          }
          if (armyMoveTargetMode && selectedArmyIds.length > 0) {
            const hitDest = pickProvinceOnGlobe(
              sx, sy, rect.width * 0.5, rect.height * 0.5,
              globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss, globeCache, state.provinces
            );
            if (hitDest && hitDest.provinceId >= 0 && state.provinces[hitDest.provinceId]) {
              for (const aId of selectedArmyIds) onMoveArmyOrder(aId, hitDest.provinceId);
              onCancelArmyMoveTargetMode?.();
              scheduleDraw();
              return;
            }
          }
          const hitArmy = globeArmyHitsRef.current.find(
            (b) => Math.abs(sx - b.cssX) <= b.cssHW && Math.abs(sy - b.cssY) <= b.cssHH
          );
          if (hitArmy && hitArmy.mineIds.length > 0) {
            onSelectArmies(hitArmy.mineIds, true);
            if (hitArmy.provId >= 0 && state.provinces[hitArmy.provId]) onSelectProvince(hitArmy.provId);
            scheduleDraw();
            return;
          }
          const hit = pickProvinceOnGlobe(
            sx, sy, rect.width * 0.5, rect.height * 0.5,
            globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss, globeCache, state.provinces
          );
          if (hit) {
            if (hit.provinceId >= 0 && state.provinces[hit.provinceId]) {
              const p = state.provinces[hit.provinceId];
              const ownerId = p.owner || hit.iso3;
              if (globeZoomRef.current >= 1.05 || selectedCountryId === ownerId || p.id >= 4000) {
                onSelectProvince(p.id);
              } else {
                onSelectCountry(ownerId);
              }
              scheduleDraw();
            } else if (state.countries[hit.iso3]) {
              onSelectCountry(hit.iso3);
              scheduleDraw();
            }
          }
        }
      }
      return;
    }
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
          pinchRef.current = null;
          return;
        }

        if (airStrikeTargetMode && p) {
          const strikeCheck = canAirStrikeProvince(state, state.playerCountryId, p.id, selectedArmyIds[0]);
          if (strikeCheck.ok || p.owner !== state.playerCountryId) {
            onAirStrikeOrder?.(p.id);
          }
          dragRef.current.active = false;
          pinchRef.current = null;
          return;
        }

        const hitDetailTouch = visibleArmyDetailBoxesRef.current.find(
          (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
        );
        if (hitDetailTouch) {
          onToggleArmyInspector?.();
          dragRef.current.active = false;
          pinchRef.current = null;
          return;
        }

        if (armyMoveTargetMode && selectedArmyIds.length > 0) {
          const selectedNaval = selectedArmyIds.filter((id) => state.armies[id] && isNavalUnit(state.armies[id].unitType));
          const selectedLand = selectedArmyIds.filter((id) => state.armies[id] && !isNavalUnit(state.armies[id].unitType));
          if (!p) {
            if (selectedNaval.length > 0 && onMoveNavalToCoord) {
              for (const aId of selectedNaval) {
                onMoveNavalToCoord(aId, wx, wy);
              }
              onCancelArmyMoveTargetMode?.();
            } else {
              onSelectArmies([], false);
            }
          } else if (selectedArmyIds.every((id) => state.armies[id]?.provinceId === p.id && !state.armies[id]?.isAtOpenSea)) {
            onCancelArmyMoveTargetMode?.();
          } else {
            for (const aId of selectedLand) {
              onMoveArmyOrder(aId, p.id);
            }
            for (const aId of selectedNaval) {
              onMoveArmyOrder(aId, p.id);
            }
            onCancelArmyMoveTargetMode?.();
          }
          dragRef.current.active = false;
          pinchRef.current = null;
          return;
        }

        const hitBattleTouch = visibleBattleBoxesRef.current.find(
          (b) => Math.abs(wx - b.x) <= b.hw && Math.abs(wy - b.y) <= b.hh
        );
        if (hitBattleTouch) {
          onOpenClashBattle?.(hitBattleTouch.battleId);
          dragRef.current.active = false;
          pinchRef.current = null;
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
            pinchRef.current = null;
            return;
          }
        }

        if (p) {
          if (camRef.current.zoom >= PROVINCE_DETAIL_ZOOM || p.id >= 4000) {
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
    pinchRef.current = null;
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (selectedArmyIds.length === 0) return;
    if (globeModeRef.current) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const radiusCss = Math.max(80, Math.min(rect.width, rect.height) * 0.43 * globeZoomRef.current);
      const hit = pickProvinceOnGlobe(
        sx, sy, rect.width * 0.5, rect.height * 0.5,
        globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss, globeCache, state.provinces
      );
      if (hit && hit.provinceId >= 0 && state.provinces[hit.provinceId]) {
        for (const aId of selectedArmyIds) {
          onMoveArmyOrder(aId, hit.provinceId);
        }
        scheduleDraw();
        return;
      }
      const ll = inverseOrthoToLonLat(
        sx, sy, rect.width * 0.5, rect.height * 0.5,
        globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss
      );
      const selectedNaval = selectedArmyIds.filter((id) => state.armies[id] && isNavalUnit(state.armies[id].unitType));
      if (ll && selectedNaval.length > 0 && onMoveNavalToCoord) {
        const { x: wx, y: wy } = lonLatToWorld(ll.lonDeg, ll.latDeg);
        for (const aId of selectedNaval) {
          onMoveNavalToCoord(aId, wx, wy);
        }
        scheduleDraw();
      }
      return;
    }
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const p = pickProvinceAtWorld(wx, wy);
    if (p) {
      for (const aId of selectedArmyIds) {
        onMoveArmyOrder(aId, p.id);
      }
      return;
    }
    // Right-click on open sea: send selected naval fleets directly to those ocean coordinates!
    const selectedNaval = selectedArmyIds.filter((id) => state.armies[id] && isNavalUnit(state.armies[id].unitType));
    if (selectedNaval.length > 0 && onMoveNavalToCoord) {
      for (const aId of selectedNaval) {
        onMoveNavalToCoord(aId, wx, wy);
      }
    }
  };

  const hoveredOwner = hoveredProv ? state.countries[hoveredProv.owner] : null;
  const hoveredOccupier = hoveredProv?.occupiedBy ? state.countries[hoveredProv.occupiedBy] : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#071324] select-none">
      <canvas
        ref={canvasRef}
        onDoubleClick={(e) => {
          if (globeModeRef.current) {
            const rect = canvasRef.current?.getBoundingClientRect();
            if (rect) {
              const sx = e.clientX - rect.left;
              const sy = e.clientY - rect.top;
              const radiusCss = Math.max(80, Math.min(rect.width, rect.height) * 0.43 * globeZoomRef.current);
              const hit = pickProvinceOnGlobe(
                sx, sy, rect.width * 0.5, rect.height * 0.5,
                globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss, globeCache, state.provinces
              );
              const ll = inverseOrthoToLonLat(
                sx, sy, rect.width * 0.5, rect.height * 0.5,
                globeViewRef.current.lonDeg, globeViewRef.current.latDeg, radiusCss
              );
              if (ll) {
                globeViewRef.current = {
                  lonDeg: ll.lonDeg,
                  latDeg: Math.max(-82, Math.min(82, ll.latDeg)),
                };
              }
              globeZoomRef.current = Math.max(GLOBE_ZOOM_MIN, Math.min(GLOBE_ZOOM_MAX, globeZoomRef.current * 1.65));
              if (hit && hit.provinceId >= 0 && state.provinces[hit.provinceId]) {
                onSelectProvince(hit.provinceId);
              } else if (hit && state.countries[hit.iso3]) {
                onSelectCountry(hit.iso3);
              }
              syncZoomBadge(true);
              scheduleDraw();
            }
            return;
          }
          const { wx, wy } = screenToWorld(e.clientX, e.clientY);
          const p = pickProvinceAtWorld(wx, wy);
          flyTo(
            p ? p.cx : wx,
            p ? p.cy : wy,
            Math.min(MAP_ZOOM_MAX, Math.max(14, camRef.current.zoom * 1.95)),
            220
          );
          if (p) {
            onSelectCountry(null);
            onSelectProvince(p.id);
          }
        }}
        onMouseDown={(e) => measureClick('WorldMapCanvas', 'handleMouseDown', () => handleMouseDown(e))}
        onMouseMove={handleMouseMove}
        onMouseUp={(e) => measureClick('WorldMapCanvas', 'handleMouseUp', () => handleMouseUp(e))}
        onMouseLeave={() => {
          globeHoveredIsoRef.current = null;
          globeHoveredProvIdRef.current = null;
          if (hoveredProvRef.current) {
            hoveredProvRef.current = null;
            setHoveredProv(null);
          }
          scheduleDraw();
        }}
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
          rightPanelOpen ? 'right-4 sm:right-[364px]' : 'right-4'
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
        <div className="px-2 py-0.5 rounded bg-slate-900/90 border border-slate-700/80 text-[10px] font-mono-num text-slate-300 whitespace-nowrap">
          <span ref={zoomReadoutRef}>
            {globeMode ? `${lang === 'en' ? '3D' : '3B'} ${zoomLabel.zoom.toFixed(1)}x` : `${zoomLabel.zoom}x`}
          </span>{' '}
          ·{' '}
          {globeMode
            ? zoomLabel.detailOn
              ? lang === 'en'
                ? '3D Globe · Provinces On'
                : '3B Küre · İl Sınırları Açık'
              : lang === 'en'
              ? '3D Globe · Country Borders'
              : '3B Küre · Ülke Sınırları'
            : zoomLabel.detailOn
            ? lang === 'en'
              ? 'Provinces On'
              : 'İl Sınırları Açık'
            : lang === 'en'
            ? 'Country Borders (7x+ Prov)'
            : 'Ülke Sınırları (7x+ İl)'}
        </div>
        {globeMode && (
          <div className="relative">
            {globeLegendOpen && (
              <div className="absolute bottom-10 right-0 z-40 w-[238px] rounded-md bg-slate-950/95 border border-slate-700/90 shadow-2xl p-2.5 text-[10px] text-slate-200 backdrop-blur-sm">
                <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800">
                  <span className="font-bold text-slate-100 tracking-wide">
                    {lang === 'en' ? '3D Globe Symbols' : '3B Küre Sembolleri'}
                  </span>
                  <button
                    onClick={() => setGlobeLegendOpen(false)}
                    aria-label={lang === 'en' ? 'Close legend' : 'Sembolleri kapat'}
                    className="text-slate-400 hover:text-slate-100 leading-none px-1"
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-900 shrink-0" />
                    <span>{lang === 'en' ? 'Your capital' : 'Kendi başkentin'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-50 border border-slate-900 shrink-0 ml-[1px]" />
                    <span>{lang === 'en' ? 'Foreign capitals' : 'Yabancı ülkelerin başkentleri'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 border border-slate-950 shrink-0" />
                    <span>{lang === 'en' ? 'Your armies / fleets (zoom out)' : 'Kendi orduların / filoların (uzakta)'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 border border-slate-950 shrink-0 ml-[1px]" />
                    <span>{lang === 'en' ? 'Foreign units (country color)' : 'Yabancı birlikler (ülke renginde)'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 border border-slate-900 shrink-0 ml-[1px]" />
                    <span>{lang === 'en' ? 'Antarctic research bases' : 'Antarktika araştırma istasyonları'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-0.5 shrink-0 w-3 justify-center">
                      <span className="w-2 h-2 rotate-45 bg-cyan-400 border border-slate-950 inline-block" />
                    </span>
                    <span>
                      {lang === 'en'
                        ? 'Straits (cyan open · amber toll · red closed)'
                        : 'Boğazlar (turkuaz açık · sarı kısıtlı · kırmızı kapalı)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-[2px] shrink-0">
                      <span className="w-1.5 h-1.5 bg-cyan-400 border border-slate-950" />
                      <span className="w-1.5 h-1.5 bg-blue-400 border border-slate-950" />
                      <span className="w-1.5 h-1.5 bg-amber-400 border border-slate-950" />
                      <span className="w-1.5 h-1.5 bg-slate-400 border border-slate-950" />
                    </span>
                    <span>
                      {lang === 'en'
                        ? `Zoomed in: Port · Air · Factory · ${
                            state.scenarioId === '2026'
                              ? 'HQ'
                              : state.scenarioId === '1939'
                                ? 'Bunker'
                                : state.scenarioId === '1920'
                                  ? 'Garrison'
                                  : 'Fort'
                          }`
                        : `Yakında: Liman · Hava · Fabrika · ${
                            state.scenarioId === '2026'
                              ? 'İl Merkezi'
                              : state.scenarioId === '1939'
                                ? 'Müstahkem'
                                : state.scenarioId === '1920'
                                  ? 'Garnizon'
                                  : 'İstihkam'
                          }`}
                    </span>
                  </div>
                </div>
              </div>
            )}
            <button
              onClick={() => setGlobeLegendOpen((prev) => !prev)}
              title={lang === 'en' ? '3D Globe Symbols' : '3B Küre Sembolleri'}
              className={`h-8 px-2 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                globeLegendOpen
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900/90 border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              {lang === 'en' ? 'Legend' : 'Semboller'}
            </button>
          </div>
        )}
        <button
          onClick={() => (globeMode ? exitGlobeMode(2.0) : enterGlobeMode())}
          title={
            globeMode
              ? lang === 'en'
                ? 'Switch to Flat Map'
                : 'Düz Haritaya Geç'
              : lang === 'en'
              ? '3D Globe View'
              : '3B Küre Görünümü'
          }
          className={`w-8 h-8 rounded border text-xs font-bold flex items-center justify-center transition-colors ${
            globeMode
              ? 'bg-sky-500/25 border-sky-400 text-sky-300 hover:bg-sky-500/35'
              : 'bg-slate-900/90 border-slate-700 text-sky-300 hover:bg-slate-800'
          }`}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M2 12h20" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
        </button>
        <button
          onClick={focusSelectedTarget}
          title={lang === 'en' ? 'Focus Selected Target (F)' : 'Seçili Bölgeye Odaklan (F)'}
          className="w-8 h-8 rounded bg-slate-900/90 border border-slate-700 text-sky-400 hover:bg-slate-800 text-xs font-bold flex items-center justify-center"
        >
          ⌖
        </button>
        <button
          onClick={centerOnCapital}
          title={lang === 'en' ? 'Focus Capital (Home / K)' : 'Başkente Odaklan (Home / K)'}
          className="w-8 h-8 rounded bg-slate-900/90 border border-slate-700 text-amber-400 hover:bg-slate-800 text-xs font-bold flex items-center justify-center"
        >
          ★
        </button>
        <button
          onClick={() => {
            if (globeModeRef.current) {
              globeZoomRef.current = Math.max(GLOBE_ZOOM_MIN, Math.min(GLOBE_ZOOM_MAX, globeZoomRef.current * 1.32));
              syncZoomBadge(true);
              scheduleDraw();
              return;
            }
            const baseZ = zoomAnimRef.current.active ? zoomAnimRef.current.targetZoom : camRef.current.zoom;
            const tx = zoomAnimRef.current.active ? zoomAnimRef.current.targetX : camRef.current.x;
            const ty = zoomAnimRef.current.active ? zoomAnimRef.current.targetY : camRef.current.y;
            flyTo(tx, ty, baseZ * 1.3, 150);
          }}
          title={lang === 'en' ? 'Zoom In (+)' : 'Yakınlaştır (+)'}
          className="w-8 h-8 rounded bg-slate-900/90 border border-slate-700 text-slate-200 hover:bg-slate-800 text-sm font-bold"
        >
          +
        </button>
        <button
          onClick={() => {
            if (globeModeRef.current) {
              globeZoomRef.current = Math.max(GLOBE_ZOOM_MIN, Math.min(GLOBE_ZOOM_MAX, globeZoomRef.current / 1.32));
              syncZoomBadge(true);
              scheduleDraw();
              return;
            }
            const baseZ = zoomAnimRef.current.active ? zoomAnimRef.current.targetZoom : camRef.current.zoom;
            const tx = zoomAnimRef.current.active ? zoomAnimRef.current.targetX : camRef.current.x;
            const ty = zoomAnimRef.current.active ? zoomAnimRef.current.targetY : camRef.current.y;
            flyTo(tx, ty, Math.max(MAP_ZOOM_MIN, baseZ / 1.3), 150);
          }}
          title={lang === 'en' ? 'Zoom Out (-)' : 'Uzaklaştır (-)'}
          className="w-8 h-8 rounded bg-slate-900/90 border border-slate-700 text-slate-200 hover:bg-slate-800 text-sm font-bold"
        >
          −
        </button>
      </div>

      {/* Compact Hover Tooltip (positioned directly via ref — zero React re-renders on mouse move!) */}
      <div
        ref={tooltipRef}
        style={{ display: hoveredProv && !dragRef.current.active && !globeDragRef.current.active ? 'block' : 'none' }}
        className="pointer-events-none absolute z-30 bg-slate-950/95 border border-slate-700/90 rounded px-2.5 py-1.5 text-xs shadow-xl min-w-[190px] max-w-[260px]"
      >
        {hoveredProv && (() => {
          const groupedReg = globeMode ? globeCache.groupedRegionByProvId.get(hoveredProv.id) : undefined;
          const displayTitle = groupedReg
            ? `${groupedReg.isCapital ? '★ ' : ''}${lang === 'en' ? groupedReg.nameEN : groupedReg.nameTR}`
            : `${hoveredProv.isCapital ? '★ ' : ''}${formatProvinceDisplayName(hoveredProv.name)}`;
          const regPop = groupedReg
            ? groupedReg.provIds.reduce((sum, pid) => sum + (state.provinces[pid]?.population || 0), 0)
            : hoveredProv.population;
          return (
          <>
            <div className="font-semibold text-slate-100 flex items-center justify-between gap-2">
              <span className="truncate">
                {zoomLabel.detailOn || globeMode
                  ? displayTitle
                  : (lang === 'en' ? hoveredOwner?.nameEN : hoveredOwner?.nameTR) || hoveredProv.owner}
              </span>
              <span className="text-[10px] font-mono-num text-amber-400 shrink-0">
                {hoveredOwner?.iso2 || hoveredProv.owner}
              </span>
            </div>
            <div className="text-[11px] text-slate-300 font-mono-num truncate">
              {zoomLabel.detailOn || globeMode
                ? `${(lang === 'en' ? hoveredOwner?.nameEN : hoveredOwner?.nameTR) || hoveredProv.owner} · ${hoveredProv.resource.toUpperCase()} · %${Math.round(hoveredProv.loyalty)}`
                : lang === 'en'
                ? `Rank #${hoveredOwner?.globalRank || '?'} · Click: Nation Info`
                : `Sıra #${hoveredOwner?.globalRank || '?'} · Tıkla: Ülke Bilgileri`}
            </div>
            {(zoomLabel.detailOn || globeMode) && (regPop || hoveredProv.mayorPartyName) && (
              <div className="text-[10px] text-slate-400 font-mono-num truncate mt-0.5">
                {regPop
                  ? `${lang === 'en' ? 'Pop' : 'Nüfus'}: ${
                      regPop >= 1_000_000
                        ? `${(regPop / 1_000_000).toFixed(1)}M`
                        : regPop >= 1000
                        ? `${Math.round(regPop / 1000)}K`
                        : regPop
                    }`
                  : ''}
                {hoveredProv.mayorPartyName && !groupedReg
                  ? `${regPop ? ' · ' : ''}${hoveredProv.mayorPartyName}`
                  : groupedReg
                  ? ` · ${lang === 'en' ? 'Region' : 'Bölge'}`
                  : ''}
              </div>
            )}
            {(hoveredOccupier ||
              (hoveredProv.disasterUntilDay && hoveredProv.disasterUntilDay > state.day) ||
              selectedArmyIds.length > 0) && (
              <div className="text-[10px] mt-0.5 truncate text-amber-300">
                {hoveredOccupier
                  ? `${lang === 'en' ? 'Occupied:' : 'İşgal:'} ${lang === 'en' ? hoveredOccupier.nameEN : hoveredOccupier.nameTR}`
                  : hoveredProv.disasterUntilDay && hoveredProv.disasterUntilDay > state.day
                  ? lang === 'en'
                    ? 'Active Natural Disaster'
                    : 'Aktif Doğal Afet Bölgesi'
                  : armyMoveTargetMode
                  ? lang === 'en'
                    ? 'Left Click: Deploy Units'
                    : 'Sol Tık: Birlikleri Sevk Et'
                  : lang === 'en'
                  ? 'Right Click: Deploy Units'
                  : 'Sağ Tık: Birlikleri Sevk Et'}
              </div>
            )}
          </>
          );
        })()}
      </div>
    </div>
  );
};
