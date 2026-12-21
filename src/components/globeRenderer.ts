import { ActiveBattle, ArmyUnit, GameSettings, GameState, Language, UnitType } from '../types/game';
import { WorldMapRaw } from '../engine/state';
import { ANTARCTIC_BASES, ANTARCTICA_LON_LAT_RING } from '../data/antarctica';
import { getCanalAvailable, WORLD_CANALS, WORLD_LAKES, WORLD_RIVERS } from '../data/worldWaterAndDams';
import { STRATEGIC_STRAITS } from '../engine/waterControl';
import { isAirUnit, isNavalUnit } from '../engine/military';
import { getNavalWorldPosition } from '../engine/navalAnchors';
import { isUnitVisibleToPlayer } from '../engine/unitVisibility';
import { formatMaskedManpower, getArmyIntelVisibility } from '../engine/warfareAdvanced';
import { OVER_SPLIT_ADMIN_SPECS, partitionProvsIntoRealRegions } from '../data/realAdminRegions';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export const GLOBE_ZOOM_MIN = 0.78;
export const GLOBE_ZOOM_MAX = 14.0;

/**
 * Least-squares equirectangular calibration fitted to public/data/world_map.json
 * (2200×1100, verified across GBR, TUR, NOR, ZAF, BRA, JPN, USA, AUS < 1.7° error).
 */
export function worldToLonLat(x: number, y: number): { lonDeg: number; latDeg: number } {
  const lonDeg = 0.176549 * x - 193.642;
  const latDeg = -0.143178 * y + 88.9021;
  return {
    lonDeg: Math.max(-180, Math.min(180, lonDeg)),
    latDeg: Math.max(-89.5, Math.min(89.5, latDeg)),
  };
}

export function lonLatToWorld(lonDeg: number, latDeg: number): { x: number; y: number } {
  const wrappedLon = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
  const x = (wrappedLon + 193.642) / 0.176549;
  const y = (88.9021 - Math.max(-85, Math.min(85, latDeg))) / 0.143178;
  return { x, y };
}

export interface SpherePoint {
  lonRad: number;
  latRad: number;
  cosLat: number;
  sinLat: number;
}

export interface GlobeCountryCacheEntry {
  iso3: string;
  rings: SpherePoint[][];
  centerLonRad: number;
  centerLatRad: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  areaScore: number;
  rawRings: number[][][];
  bbox: [number, number, number, number];
}

export interface GlobeProvinceCacheEntry {
  id: number;
  core: string;
  name: string;
  isCapital: boolean;
  ring: SpherePoint[];
  centerLonRad: number;
  centerLatRad: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  areaScore: number;
  rawRing: number[][];
  bbox: [number, number, number, number];
}

export interface GlobeWaterPoly {
  pts: SpherePoint[];
  centerX: number;
  centerY: number;
  centerZ: number;
  isMajor: boolean;
}

export interface GlobeWaterLine {
  id: string;
  pts: SpherePoint[];
  width: number;
  isMajor: boolean;
  canalIndex?: number;
}

export interface GlobeArmyHitBox {
  cssX: number;
  cssY: number;
  cssHW: number;
  cssHH: number;
  provId: number;
  armyIds: string[];
  mineIds: string[];
}

export interface GlobeBattleHitBox {
  cssX: number;
  cssY: number;
  cssR: number;
  battleId: string;
  provId: number;
}

export interface GlobeGroupedRegion {
  key: string;
  core: string;
  nameTR: string;
  nameEN: string;
  isCapital: boolean;
  provIds: number[];
  centerLonRad: number;
  centerLatRad: number;
  centerX: number;
  centerY: number;
  centerZ: number;
}

export interface GlobeCache {
  entries: GlobeCountryCacheEntry[];
  provinces: GlobeProvinceCacheEntry[];
  provinceById: Map<number, GlobeProvinceCacheEntry>;
  groupedCores: Set<string>;
  groupedRegions: GlobeGroupedRegion[];
  groupedRegionByProvId: Map<number, GlobeGroupedRegion>;
  regionBorderSegments: Array<[SpherePoint, SpherePoint, number, number, number]>;
  lakes: GlobeWaterPoly[];
  rivers: GlobeWaterLine[];
  canals: GlobeWaterLine[];
  stars: Array<{ x: number; y: number; r: number; a: number; tint: string }>;
}

function makeStars(count = 170): GlobeCache['stars'] {
  const stars: GlobeCache['stars'] = [];
  let s = 133791;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const tintRoll = rnd();
    stars.push({
      x: rnd(),
      y: rnd(),
      r: 0.45 + rnd() * 1.15,
      a: 0.25 + rnd() * 0.65,
      tint: tintRoll > 0.85 ? '#bae6fd' : tintRoll > 0.72 ? '#fef3c7' : '#e2e8f0',
    });
  }
  return stars;
}

function toUnitVector(lonRad: number, latRad: number): [number, number, number] {
  const cosLat = Math.cos(latRad);
  return [cosLat * Math.sin(lonRad), Math.sin(latRad), cosLat * Math.cos(lonRad)];
}

function worldPtToSphere(wx: number, wy: number): SpherePoint {
  const { lonDeg, latDeg } = worldToLonLat(wx, wy);
  const lonRad = lonDeg * DEG2RAD;
  const latRad = latDeg * DEG2RAD;
  return { lonRad, latRad, cosLat: Math.cos(latRad), sinLat: Math.sin(latRad) };
}

export function buildGlobeCache(mapData: WorldMapRaw): GlobeCache {
  const entries: GlobeCountryCacheEntry[] = [];
  const cp = mapData.countryPolygons || {};
  const minStepSq = 0.04 * 0.04; // Match province precision so borders align cleanly at high zoom

  for (const iso3 of Object.keys(cp)) {
    const rawRings = cp[iso3];
    if (!Array.isArray(rawRings) || rawRings.length === 0) continue;

    const simplifiedRings: SpherePoint[][] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let sumVx = 0;
    let sumVy = 0;
    let sumVz = 0;
    let sumCount = 0;
    let areaAccum = 0;

    for (const ring of rawRings) {
      if (!Array.isArray(ring) || ring.length < 3) continue;
      const pts: SpherePoint[] = [];
      const fallbackPts: SpherePoint[] = [];
      let prevLon = 999;
      let prevLat = 999;
      let rMinX = Infinity;
      let rMinY = Infinity;
      let rMaxX = -Infinity;
      let rMaxY = -Infinity;

      for (let i = 0; i < ring.length; i++) {
        const pt = ring[i];
        if (!Array.isArray(pt) || pt.length < 2) continue;
        const wx = pt[0];
        const wy = pt[1];
        if (wx < rMinX) rMinX = wx;
        if (wx > rMaxX) rMaxX = wx;
        if (wy < rMinY) rMinY = wy;
        if (wy > rMaxY) rMaxY = wy;

        const { lonDeg, latDeg } = worldToLonLat(wx, wy);
        const lonRad = lonDeg * DEG2RAD;
        const latRad = latDeg * DEG2RAD;
        const sp: SpherePoint = { lonRad, latRad, cosLat: Math.cos(latRad), sinLat: Math.sin(latRad) };
        if (fallbackPts.length < 24) fallbackPts.push(sp);
        if (i > 0 && i < ring.length - 1) {
          const dl = lonDeg - prevLon;
          const da = latDeg - prevLat;
          if (dl * dl + da * da < minStepSq) continue;
        }
        prevLon = lonDeg;
        prevLat = latDeg;
        pts.push(sp);
      }

      if (rMinX < minX) minX = rMinX;
      if (rMinY < minY) minY = rMinY;
      if (rMaxX > maxX) maxX = rMaxX;
      if (rMaxY > maxY) maxY = rMaxY;
      areaAccum += Math.max(0, (rMaxX - rMinX) * (rMaxY - rMinY));

      const finalPts = pts.length >= 3 ? pts : fallbackPts;
      if (finalPts.length >= 3) {
        simplifiedRings.push(finalPts);
        for (const sp of finalPts) {
          const [vx, vy, vz] = toUnitVector(sp.lonRad, sp.latRad);
          sumVx += vx;
          sumVy += vy;
          sumVz += vz;
          sumCount++;
        }
      }
    }

    if (simplifiedRings.length === 0 || sumCount === 0) continue;

    const avgLen = Math.hypot(sumVx, sumVy, sumVz) || 1;
    const cx = sumVx / avgLen;
    const cy = sumVy / avgLen;
    const cz = sumVz / avgLen;
    entries.push({
      iso3,
      rings: simplifiedRings,
      centerLonRad: Math.atan2(cx, cz),
      centerLatRad: Math.asin(Math.max(-1, Math.min(1, cy))),
      centerX: cx,
      centerY: cy,
      centerZ: cz,
      areaScore: areaAccum,
      rawRings,
      bbox: [minX, minY, maxX, maxY],
    });
  }

  entries.sort((a, b) => b.areaScore - a.areaScore);

  const provinces: GlobeProvinceCacheEntry[] = [];
  const provinceById = new Map<number, GlobeProvinceCacheEntry>();
  const rawProvs = mapData.provinces || [];
  const provStepSq = 0.025 * 0.025; // Preserve small provinces (Slovenia, Malta, micro-states)

  for (let i = 0; i < rawProvs.length; i++) {
    const p = rawProvs[i];
    if (!p || !Array.isArray(p.poly) || p.poly.length < 3) continue;

    const ring: SpherePoint[] = [];
    const fallbackRing: SpherePoint[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let prevLon = 999;
    let prevLat = 999;

    for (let k = 0; k < p.poly.length; k++) {
      const pt = p.poly[k];
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const wx = pt[0];
      const wy = pt[1];
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;

      const { lonDeg, latDeg } = worldToLonLat(wx, wy);
      const lonRad = lonDeg * DEG2RAD;
      const latRad = latDeg * DEG2RAD;
      const sp: SpherePoint = { lonRad, latRad, cosLat: Math.cos(latRad), sinLat: Math.sin(latRad) };
      if (fallbackRing.length < 18) fallbackRing.push(sp);
      if (k > 0 && k < p.poly.length - 1) {
        const dl = lonDeg - prevLon;
        const da = latDeg - prevLat;
        if (dl * dl + da * da < provStepSq) continue;
      }
      prevLon = lonDeg;
      prevLat = latDeg;
      ring.push(sp);
    }

    const finalRing = ring.length >= 3 ? ring : fallbackRing;
    if (finalRing.length < 3) continue;

    const centerLL = worldToLonLat(p.cx, p.cy);
    const centerLonRad = centerLL.lonDeg * DEG2RAD;
    const centerLatRad = centerLL.latDeg * DEG2RAD;
    const [cx, cy, cz] = toUnitVector(centerLonRad, centerLatRad);

    const entry: GlobeProvinceCacheEntry = {
      id: p.id,
      core: p.core,
      name: p.name,
      isCapital: Boolean(p.isCapital),
      ring: finalRing,
      centerLonRad,
      centerLatRad,
      centerX: cx,
      centerY: cy,
      centerZ: cz,
      areaScore: Math.max(0, (maxX - minX) * (maxY - minY)),
      rawRing: p.poly,
      bbox: [minX, minY, maxX, maxY],
    };
    provinces.push(entry);
    provinceById.set(p.id, entry);
  }

  // Pre-project global lakes, rivers, and canals onto the sphere
  const lakes: GlobeWaterPoly[] = WORLD_LAKES.map((lk) => {
    const pts = lk.poly.map(([wx, wy]) => worldPtToSphere(wx, wy));
    const c = worldPtToSphere(lk.cx, lk.cy);
    const [centerX, centerY, centerZ] = toUnitVector(c.lonRad, c.latRad);
    return { pts, centerX, centerY, centerZ, isMajor: lk.isMajor };
  });

  const rivers: GlobeWaterLine[] = WORLD_RIVERS.map((rv) => ({
    id: rv.id,
    pts: rv.points.map(([wx, wy]) => worldPtToSphere(wx, wy)),
    width: rv.width,
    isMajor: rv.isMajor,
  }));

  const canals: GlobeWaterLine[] = WORLD_CANALS.map((cn, idx) => ({
    id: cn.id,
    pts: cn.points.map(([wx, wy]) => worldPtToSphere(wx, wy)),
    width: 1.6,
    isMajor: true,
    canalIndex: idx,
  }));

  // Pre-compute clean real-world grouped regions for over-split countries (MKD 8, SVN 12, MLT 5, AZE 14, etc.)
  const groupedCores = new Set<string>();
  const groupedRegions: GlobeGroupedRegion[] = [];
  const groupedRegionByProvId = new Map<number, GlobeGroupedRegion>();
  const regionBorderSegments: Array<[SpherePoint, SpherePoint, number, number, number]> = [];
  const rawByCore: Record<string, typeof rawProvs> = {};
  for (let i = 0; i < rawProvs.length; i++) {
    const p = rawProvs[i];
    if (p && OVER_SPLIT_ADMIN_SPECS[p.core]) {
      (rawByCore[p.core] ||= []).push(p);
    }
  }
  const quantPt = (x: number, y: number) => `${Math.round(x * 10)}_${Math.round(y * 10)}`;
  for (const [iso, coreProvs] of Object.entries(rawByCore)) {
    const summary = partitionProvsIntoRealRegions(iso, coreProvs);
    if (!summary.isGrouped) continue;
    groupedCores.add(iso);
    const provToKey = new Map<number, string>();
    for (const r of summary.regions) {
      const cLL = worldToLonLat(r.cx, r.cy);
      const cLonRad = cLL.lonDeg * DEG2RAD;
      const cLatRad = cLL.latDeg * DEG2RAD;
      const [ux, uy, uz] = toUnitVector(cLonRad, cLatRad);
      const gg: GlobeGroupedRegion = {
        key: r.key,
        core: iso,
        nameTR: r.nameTR,
        nameEN: r.nameEN,
        isCapital: r.isCapital,
        provIds: r.provIds,
        centerLonRad: cLonRad,
        centerLatRad: cLatRad,
        centerX: ux,
        centerY: uy,
        centerZ: uz,
      };
      groupedRegions.push(gg);
      for (const pid of r.provIds) {
        groupedRegionByProvId.set(pid, gg);
        provToKey.set(pid, r.key);
      }
    }
    // Extract ONLY inter-region shared edges so tiny municipality webs vanish
    const edgeOwner = new Map<string, { regKey: string; ax: number; ay: number; bx: number; by: number }>();
    const emitted = new Set<string>();
    for (const p of coreProvs) {
      const rKey = provToKey.get(p.id);
      if (!rKey || !Array.isArray(p.poly) || p.poly.length < 3) continue;
      for (let k = 0; k < p.poly.length; k++) {
        const a = p.poly[k];
        const b = p.poly[(k + 1) % p.poly.length];
        const ka = quantPt(a[0], a[1]);
        const kb = quantPt(b[0], b[1]);
        if (ka === kb) continue;
        const ek = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const prev = edgeOwner.get(ek);
        if (!prev) {
          edgeOwner.set(ek, { regKey: rKey, ax: a[0], ay: a[1], bx: b[0], by: b[1] });
        } else if (prev.regKey !== rKey && !emitted.has(ek)) {
          emitted.add(ek);
          const sa = worldPtToSphere(a[0], a[1]);
          const sb = worldPtToSphere(b[0], b[1]);
          const [mx, my, mz] = toUnitVector((sa.lonRad + sb.lonRad) * 0.5, (sa.latRad + sb.latRad) * 0.5);
          regionBorderSegments.push([sa, sb, mx, my, mz]);
        }
      }
    }
  }

  return {
    entries,
    provinces,
    provinceById,
    groupedCores,
    groupedRegions,
    groupedRegionByProvId,
    regionBorderSegments,
    lakes,
    rivers,
    canals,
    stars: makeStars(170),
  };
}

function rotatePointToView(
  lonRad: number,
  cosLat: number,
  sinLat: number,
  centerLonRad: number,
  cosCenterLat: number,
  sinCenterLat: number
): [number, number, number] {
  const dLon = lonRad - centerLonRad;
  const sinDLon = Math.sin(dLon);
  const cosDLon = Math.cos(dLon);
  const x = cosLat * sinDLon;
  const y = cosCenterLat * sinLat - sinCenterLat * cosLat * cosDLon;
  const z = sinCenterLat * sinLat + cosCenterLat * cosLat * cosDLon;
  return [x, y, z];
}

function clipRingToFrontHemisphere(ring: [number, number, number][]): [number, number, number][] {
  const n = ring.length;
  if (n < 3) return [];
  const out: [number, number, number][] = [];
  let prev = ring[n - 1];
  let prevIn = prev[2] >= 0;

  for (let i = 0; i < n; i++) {
    const curr = ring[i];
    const currIn = curr[2] >= 0;
    if (currIn !== prevIn) {
      const denom = prev[2] - curr[2];
      const t = Math.abs(denom) > 1e-8 ? prev[2] / denom : 0.5;
      const ix = prev[0] + t * (curr[0] - prev[0]);
      const iy = prev[1] + t * (curr[1] - prev[1]);
      const len = Math.hypot(ix, iy) || 1;
      out.push([ix / len, iy / len, 0]);
    }
    if (currIn) out.push(curr);
    prev = curr;
    prevIn = currIn;
  }
  return out;
}

function unitGlyph(unitType: UnitType): string {
  if (isNavalUnit(unitType)) return '⚓';
  if (isAirUnit(unitType) || unitType === 'paratrooper') return '✈';
  if (unitType === 'armor' || unitType === 'mechanized') return '■';
  if (unitType === 'artillery') return '◎';
  if (unitType === 'militia') return '◆';
  if (unitType === 'mg_infantry') return '▲';
  return '▲';
}

function fmtShortMp(mp: number): string {
  if (mp >= 1_000_000) return `${(mp / 1_000_000).toFixed(1)}M`;
  if (mp >= 1000) return `${Math.round(mp / 1000)}K`;
  return String(Math.round(mp));
}

function cleanProvName(name: string): string {
  return name.replace(/\s+(?:Province|Vilayeti|Eyaleti)$/i, '').trim();
}

const RESOURCE_LABEL_TR: Record<string, string> = {
  oil: 'Petrol',
  gold: 'Altın',
  silver: 'Gümüş',
  food: 'Gıda',
  iron: 'Demir',
  coal: 'Kömür',
  timber: 'Kereste',
  uranium: 'Uranyum',
  lithium: 'Lityum',
  gas: 'Gaz',
  trade: 'Ticaret',
  industry: 'Sanayi',
};

function fmtProvInfoSub(p: { population?: number; resource?: string; loyalty?: number }, lang: Language): string {
  const parts: string[] = [];
  if (typeof p.population === 'number' && p.population > 0) {
    parts.push(fmtShortMp(p.population));
  }
  if (p.resource) {
    parts.push(lang === 'tr' ? (RESOURCE_LABEL_TR[p.resource] || p.resource.toUpperCase()) : p.resource.toUpperCase());
  }
  if (typeof p.loyalty === 'number') {
    parts.push(`%${Math.round(p.loyalty)}`);
  }
  return parts.join(' · ');
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export interface DrawGlobeOptions {
  cache: GlobeCache;
  state: GameState;
  lang: Language;
  dominantFillByCore: Record<string, string>;
  centerLonDeg: number;
  centerLatDeg: number;
  radius: number;
  zoom?: number;
  selectedCountryId: string | null;
  selectedProvinceId?: number | null;
  selectedArmyIds?: string[];
  hoveredIso3?: string | null;
  hoveredProvinceId?: number | null;
  foreignUnitVisibility?: NonNullable<GameSettings['foreignUnitVisibility']>;
  effDpr: number;
  outArmyHits?: GlobeArmyHitBox[];
  outBattleHits?: GlobeBattleHitBox[];
}

export function drawOrthographicGlobe(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  opts: DrawGlobeOptions
): void {
  const {
    cache,
    state,
    lang,
    dominantFillByCore,
    centerLonDeg,
    centerLatDeg,
    radius,
    zoom = 1.0,
    selectedCountryId,
    selectedProvinceId = null,
    selectedArmyIds = [],
    hoveredIso3,
    hoveredProvinceId = null,
    foreignUnitVisibility = 'war_only',
    effDpr,
    outArmyHits,
    outBattleHits,
  } = opts;

  if (outArmyHits) outArmyHits.length = 0;
  if (outBattleHits) outBattleHits.length = 0;

  const cx = cw * 0.5;
  const cy = ch * 0.5;
  const centerLonRad = centerLonDeg * DEG2RAD;
  const centerLatRad = Math.max(-85, Math.min(85, centerLatDeg)) * DEG2RAD;
  const cosCenterLat = Math.cos(centerLatRad);
  const sinCenterLat = Math.sin(centerLatRad);
  const viewX = cosCenterLat * Math.sin(centerLonRad);
  const viewY = sinCenterLat;
  const viewZ = cosCenterLat * Math.cos(centerLonRad);

  const showProvinces = zoom >= 1.0;
  const showProvLabels = zoom >= 1.25;
  const showProvSubInfo = zoom >= 3.8;
  const showRivers = zoom >= 1.5;
  const showCanals = zoom >= 1.8;
  const showStraits = zoom >= 1.3;
  const showBuildingBadges = zoom >= 3.0;
  const showFullArmyCounters = zoom >= 1.35;
  const playerIso = state.playerCountryId;
  const selArmySet = new Set(selectedArmyIds);
  const isHugeRadius = radius > Math.max(cw, ch) * 0.6;
  const frustumMargin = 130 * effDpr;

  const projectWorldXY = (wx: number, wy: number): [number, number, number] => {
    const ll = worldToLonLat(wx, wy);
    const latR = ll.latDeg * DEG2RAD;
    const [vx, vy, vz] = rotatePointToView(
      ll.lonDeg * DEG2RAD,
      Math.cos(latR),
      Math.sin(latR),
      centerLonRad,
      cosCenterLat,
      sinCenterLat
    );
    return [cx + vx * radius, cy - vy * radius, vz];
  };

  // 1. Deep space backdrop
  const spaceGrad = ctx.createRadialGradient(cx, cy, radius * 0.65, cx, cy, Math.max(cw, ch) * 0.78);
  spaceGrad.addColorStop(0, '#071326');
  spaceGrad.addColorStop(0.55, '#030916');
  spaceGrad.addColorStop(1, '#01040b');
  ctx.fillStyle = spaceGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 2. Starfield
  for (let i = 0; i < cache.stars.length; i++) {
    const st = cache.stars[i];
    const sx = st.x * cw;
    const sy = st.y * ch;
    const dx = sx - cx;
    const dy = sy - cy;
    if (dx * dx + dy * dy < radius * radius * 1.03) continue;
    ctx.globalAlpha = st.a;
    ctx.fillStyle = st.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, st.r * effDpr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 3. Outer atmospheric halo (fades gracefully when zoomed deep inside)
  if (zoom < 4.5) {
    const atmoAlpha = Math.max(0, 1 - (zoom - 1.5) / 3.0);
    const atmoGrad = ctx.createRadialGradient(cx, cy, radius * 0.94, cx, cy, radius * 1.15);
    atmoGrad.addColorStop(0, `rgba(56, 189, 248, ${(0.32 * atmoAlpha).toFixed(3)})`);
    atmoGrad.addColorStop(0.5, `rgba(14, 165, 233, ${(0.12 * atmoAlpha).toFixed(3)})`);
    atmoGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clip surface layers tightly to globe sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // 4. Ocean sphere with lighting
  const oceanGrad = ctx.createRadialGradient(
    cx - radius * 0.32,
    cy - radius * 0.28,
    radius * 0.08,
    cx,
    cy,
    radius * 1.05
  );
  oceanGrad.addColorStop(0, '#143f6b');
  oceanGrad.addColorStop(0.55, '#0b223d');
  oceanGrad.addColorStop(1, '#040e1f');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 5. Graticule
  ctx.strokeStyle = zoom >= 3.5 ? 'rgba(148, 163, 184, 0.07)' : 'rgba(148, 163, 184, 0.11)';
  ctx.lineWidth = Math.max(0.6, 0.7 * effDpr);
  const gratStep = zoom >= 4.0 ? 10 : zoom >= 2.0 ? 15 : 30;
  for (let lat = -60; lat <= 60; lat += gratStep) {
    const latRad = lat * DEG2RAD;
    const cosL = Math.cos(latRad);
    const sinL = Math.sin(latRad);
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 4) {
      const [vx, vy, vz] = rotatePointToView(lon * DEG2RAD, cosL, sinL, centerLonRad, cosCenterLat, sinCenterLat);
      if (vz >= 0) {
        const px = cx + vx * radius;
        const py = cy - vy * radius;
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      } else {
        started = false;
      }
    }
    ctx.stroke();
  }
  for (let lon = -180; lon < 180; lon += gratStep) {
    const lonRad = lon * DEG2RAD;
    ctx.beginPath();
    let started = false;
    for (let lat = -84; lat <= 84; lat += 4) {
      const latRad = lat * DEG2RAD;
      const [vx, vy, vz] = rotatePointToView(
        lonRad,
        Math.cos(latRad),
        Math.sin(latRad),
        centerLonRad,
        cosCenterLat,
        sinCenterLat
      );
      if (vz >= 0) {
        const px = cx + vx * radius;
        const py = cy - vy * radius;
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      } else {
        started = false;
      }
    }
    ctx.stroke();
  }

  // 6. Country Landmass Fills
  const borderLineW = Math.max(0.75, Math.min(2.6, 0.85 * effDpr * (0.8 + Math.min(zoom, 6) * 0.2)));
  for (let i = 0; i < cache.entries.length; i++) {
    const c = cache.entries[i];
    if (c.areaScore < 9000) {
      const dot = c.centerX * viewX + c.centerY * viewY + c.centerZ * viewZ;
      if (dot < -0.22) continue;
    }

    const fill =
      dominantFillByCore[c.iso3] ||
      state.countries[c.iso3]?.color ||
      '#1e293b';

    ctx.beginPath();
    let hasPath = false;
    for (let r = 0; r < c.rings.length; r++) {
      const ring = c.rings[r];
      let anyFront = false;
      const projected: [number, number, number][] = new Array(ring.length);
      for (let k = 0; k < ring.length; k++) {
        const sp = ring[k];
        const pt = rotatePointToView(sp.lonRad, sp.cosLat, sp.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
        projected[k] = pt;
        if (pt[2] >= 0) anyFront = true;
      }
      if (!anyFront) continue;
      const clipped = clipRingToFrontHemisphere(projected);
      if (clipped.length < 3) continue;
      hasPath = true;
      ctx.moveTo(cx + clipped[0][0] * radius, cy - clipped[0][1] * radius);
      for (let k = 1; k < clipped.length; k++) {
        ctx.lineTo(cx + clipped[k][0] * radius, cy - clipped[k][1] * radius);
      }
      ctx.closePath();
    }
    if (!hasPath) continue;

    ctx.fillStyle = fill;
    ctx.fill();
    if (c.iso3 === hoveredIso3 && c.iso3 !== selectedCountryId && !showProvinces) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
    }
  }

  // 6b. Province fills (ownership/occupation) & crisp province borders (interior borders only)
  const provBorderAlpha = zoom >= 3.5 ? 0.56 : zoom >= 2.2 ? 0.44 : zoom >= 1.4 ? 0.34 : 0.22;
  const provBorderW = Math.max(0.45, Math.min(1.25, 0.48 * effDpr * (0.7 + Math.min(zoom, 6) * 0.14)));

  const hoveredGroup = hoveredProvinceId != null ? cache.groupedRegionByProvId.get(hoveredProvinceId) || null : null;
  const selectedGroup = selectedProvinceId != null ? cache.groupedRegionByProvId.get(selectedProvinceId) || null : null;

  const visibleProvLabels: Array<{
    x: number;
    y: number;
    name: string;
    subInfo: string;
    isSelected: boolean;
    isHovered: boolean;
    isCapital: boolean;
    isMine: boolean;
    areaScore: number;
    vz: number;
  }> = [];
  const buildingProvs: Array<{
    sx: number;
    sy: number;
    hasPort: boolean;
    hasAir: boolean;
    hasFactory: boolean;
    hasFort: boolean;
  }> = [];

  for (let i = 0; i < cache.provinces.length; i++) {
    const p = cache.provinces[i];
    const dot = p.centerX * viewX + p.centerY * viewY + p.centerZ * viewZ;
    if (dot < -0.14) continue;

    const liveProv = state.provinces[p.id];
    const owner = liveProv?.owner || p.core;
    const occupier = liveProv?.occupiedBy || null;
    const isSelProv = p.id === selectedProvinceId;
    const isHovProv = p.id === hoveredProvinceId;
    const ownerChanged = owner !== p.core;

    if (!showProvinces && !isSelProv && !isHovProv && !ownerChanged && !occupier) continue;

    const [cvx, cvy, cvz] = rotatePointToView(
      p.centerLonRad,
      Math.cos(p.centerLatRad),
      Math.sin(p.centerLatRad),
      centerLonRad,
      cosCenterLat,
      sinCenterLat
    );
    const scx = cx + cvx * radius;
    const scy = cy - cvy * radius;
    if (isHugeRadius && (scx < -frustumMargin || scx > cw + frustumMargin || scy < -frustumMargin || scy > ch + frustumMargin)) {
      if (p.areaScore < 1800) continue;
    }

    const projected: [number, number, number][] = new Array(p.ring.length);
    let anyFront = false;
    for (let k = 0; k < p.ring.length; k++) {
      const sp = p.ring[k];
      const pt = rotatePointToView(sp.lonRad, sp.cosLat, sp.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
      projected[k] = pt;
      if (pt[2] >= 0) anyFront = true;
    }
    if (!anyFront) continue;

    const clipped = clipRingToFrontHemisphere(projected);
    if (clipped.length < 3) continue;

    ctx.beginPath();
    ctx.moveTo(cx + clipped[0][0] * radius, cy - clipped[0][1] * radius);
    for (let k = 1; k < clipped.length; k++) {
      ctx.lineTo(cx + clipped[k][0] * radius, cy - clipped[k][1] * radius);
    }
    ctx.closePath();

    const isGroupedProv = cache.groupedCores.has(p.core);
    const provGroup = isGroupedProv ? cache.groupedRegionByProvId.get(p.id) || null : null;
    const isSelRegion = Boolean(selectedGroup && provGroup && selectedGroup.key === provGroup.key);
    const isHovRegion = Boolean(hoveredGroup && provGroup && hoveredGroup.key === provGroup.key);

    if (ownerChanged) {
      ctx.fillStyle = state.countries[owner]?.color || dominantFillByCore[owner] || '#475569';
      ctx.fill();
    }
    if (occupier && occupier !== owner) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = state.countries[occupier]?.color || '#e11d48';
      ctx.fill();
      ctx.restore();
    }
    if (isSelProv || isSelRegion) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.fill();
      if (!isGroupedProv) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = Math.max(1.6, 2.0 * effDpr);
        ctx.stroke();
      }
    } else if (isHovProv || isHovRegion) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
      if (!isGroupedProv) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = Math.max(1.0, 1.2 * effDpr);
        ctx.stroke();
      }
    } else if (showProvinces && !isGroupedProv) {
      ctx.strokeStyle = `rgba(2, 6, 23, ${provBorderAlpha})`;
      ctx.lineWidth = provBorderW;
      ctx.stroke();
    }

    if (showBuildingBadges && liveProv && cvz > 0.25 && scx >= 10 && scx <= cw - 10 && scy >= 10 && scy <= ch - 10) {
      const b = liveProv.buildings;
      const hasPort = (b.port || 0) > 0;
      const hasAir = (b.airbase || 0) > 0;
      const hasFactory =
        (b.steel_mill || 0) + (b.arms_factory || 0) + (b.tank_plant || 0) + (b.chip_fab || 0) + (b.machinery_plant || 0) + (b.textile_factory || 0) > 0;
      const hasFort = (b.fortress || 0) > 0;
      if (hasPort || hasAir || hasFactory || hasFort) {
        buildingProvs.push({ sx: scx, sy: scy, hasPort, hasAir, hasFactory, hasFort });
      }
    }

    // Individual province labels for normal countries only (over-split countries show clean grouped region labels below!)
    if (!isGroupedProv && showProvLabels && cvz > 0.16 && scx >= 10 && scx <= cw - 10 && scy >= 10 && scy <= ch - 10) {
      const isCap = Boolean(liveProv?.isCapital ?? p.isCapital);
      const isMine = owner === playerIso;
      const shouldInclude =
        isSelProv ||
        isHovProv ||
        isCap ||
        (zoom >= 2.1) ||
        (zoom >= 1.45 && (isMine || owner === selectedCountryId || p.areaScore >= 38)) ||
        (zoom >= 1.25 && isMine && p.areaScore >= 70);
      if (shouldInclude) {
        const cleanName = cleanProvName(liveProv?.name || p.name);
        const wantSub = isSelProv || isHovProv || (showProvSubInfo && liveProv);
        visibleProvLabels.push({
          x: scx,
          y: scy,
          name: cleanName,
          subInfo: wantSub && liveProv ? fmtProvInfoSub(liveProv, lang) : '',
          isSelected: isSelProv,
          isHovered: isHovProv,
          isCapital: isCap,
          isMine,
          areaScore: p.areaScore,
          vz: cvz,
        });
      }
    }
  }

  // 6b1. Queue real-world grouped region labels for over-split countries (MKD 8, SVN 12, MLT 5, AZE 14, etc.)
  if (showProvLabels && cache.groupedRegions.length > 0) {
    for (let i = 0; i < cache.groupedRegions.length; i++) {
      const gr = cache.groupedRegions[i];
      const [vx, vy, cvz] = rotatePointToView(
        gr.centerLonRad,
        Math.cos(gr.centerLatRad),
        Math.sin(gr.centerLatRad),
        centerLonRad,
        cosCenterLat,
        sinCenterLat
      );
      if (cvz < 0.16) continue;
      const scx = cx + vx * radius;
      const scy = cy - vy * radius;
      if (scx < 10 || scx > cw - 10 || scy < 10 || scy > ch - 10) continue;
      const isSel = Boolean(selectedGroup && selectedGroup.key === gr.key);
      const isHov = Boolean(hoveredGroup && hoveredGroup.key === gr.key);
      const isMine = gr.core === playerIso;
      if (!(isSel || isHov || gr.isCapital || zoom >= 2.2 || (isMine && zoom >= 1.35) || gr.core === selectedCountryId)) continue;
      let totalPop = 0;
      let loySum = 0;
      let loyCnt = 0;
      let primaryRes = 'food';
      for (const pid of gr.provIds) {
        const lp = state.provinces[pid];
        if (!lp) continue;
        totalPop += lp.population || 0;
        loySum += lp.loyalty ?? 70;
        loyCnt++;
        if (lp.isCapital) primaryRes = lp.resource || primaryRes;
      }
      const wantSub = isSel || isHov || showProvSubInfo;
      visibleProvLabels.push({
        x: scx,
        y: scy,
        name: lang === 'en' ? gr.nameEN : gr.nameTR,
        subInfo: wantSub ? fmtProvInfoSub({ population: totalPop, resource: primaryRes, loyalty: loyCnt > 0 ? loySum / loyCnt : undefined }, lang) : '',
        isSelected: isSel,
        isHovered: isHov,
        isCapital: gr.isCapital,
        isMine,
        areaScore: 65,
        vz: cvz,
      });
    }
  }

  // 6b2. Render dynamically injected special-state provinces (e.g. TRNC, Taiwan, Kosovo, Abkhazia)
  for (const liveP of Object.values(state.provinces)) {
    if (cache.provinceById.has(liveP.id) || !Array.isArray(liveP.poly) || liveP.poly.length < 3) continue;
    const isSelProv = liveP.id === selectedProvinceId;
    const isHovProv = liveP.id === hoveredProvinceId;
    const [scx, scy, cvz] = projectWorldXY(liveP.cx, liveP.cy);
    if (cvz < 0.08 || scx < -40 || scx > cw + 40 || scy < -40 || scy > ch + 40) continue;

    ctx.beginPath();
    let started = false;
    for (let k = 0; k < liveP.poly.length; k++) {
      const [px, py, pvz] = projectWorldXY(liveP.poly[k][0], liveP.poly[k][1]);
      if (pvz < 0) continue;
      if (!started) {
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
    if (started) {
      ctx.closePath();
      ctx.fillStyle = state.countries[liveP.owner]?.color || '#64748b';
      ctx.fill();
      ctx.strokeStyle = isSelProv ? '#fbbf24' : isHovProv ? '#ffffff' : 'rgba(2, 6, 23, 0.72)';
      ctx.lineWidth = isSelProv ? 2.0 * effDpr : 1.0 * effDpr;
      ctx.stroke();
    }

    if (showProvLabels && cvz > 0.16 && (zoom >= 1.75 || isSelProv || isHovProv || liveP.owner === playerIso)) {
      visibleProvLabels.push({
        x: scx,
        y: scy,
        name: cleanProvName(liveP.name),
        subInfo: (isSelProv || isHovProv || showProvSubInfo) ? fmtProvInfoSub(liveP, lang) : '',
        isSelected: isSelProv,
        isHovered: isHovProv,
        isCapital: Boolean(liveP.isCapital),
        isMine: liveP.owner === playerIso,
        areaScore: 45,
        vz: cvz,
      });
    }
  }

  // 6b3. Inter-region borders for grouped over-split countries (no municipality spiderweb!)
  if (showProvinces && cache.regionBorderSegments.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < cache.regionBorderSegments.length; i++) {
      const [sa, sb, mx, my, mz] = cache.regionBorderSegments[i];
      if (mx * viewX + my * viewY + mz * viewZ < 0.02) continue;
      const [ax, ay, az] = rotatePointToView(sa.lonRad, sa.cosLat, sa.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
      const [bx, by, bz] = rotatePointToView(sb.lonRad, sb.cosLat, sb.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
      if (az < 0 || bz < 0) continue;
      ctx.moveTo(cx + ax * radius, cy - ay * radius);
      ctx.lineTo(cx + bx * radius, cy - by * radius);
    }
    ctx.strokeStyle = `rgba(2, 6, 23, ${Math.min(0.65, provBorderAlpha + 0.08)})`;
    ctx.lineWidth = Math.max(0.6, provBorderW * 1.1);
    ctx.stroke();
  }

  // 6b4. Crisp International Country Borders drawn ON TOP of all province fills & interior lines
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < cache.entries.length; i++) {
      const c = cache.entries[i];
      const isSelCountry = c.iso3 === selectedCountryId;
      const isPlayerCountry = c.iso3 === playerIso;
      const isPriority = isSelCountry || isPlayerCountry;
      if ((pass === 0 && isPriority) || (pass === 1 && !isPriority)) continue;
      if (c.areaScore < 9000) {
        const dot = c.centerX * viewX + c.centerY * viewY + c.centerZ * viewZ;
        if (dot < -0.22) continue;
      }
      ctx.beginPath();
      let hasPath = false;
      for (let r = 0; r < c.rings.length; r++) {
        const ring = c.rings[r];
        let anyFront = false;
        const projected: [number, number, number][] = new Array(ring.length);
        for (let k = 0; k < ring.length; k++) {
          const sp = ring[k];
          const pt = rotatePointToView(sp.lonRad, sp.cosLat, sp.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
          projected[k] = pt;
          if (pt[2] >= 0) anyFront = true;
        }
        if (!anyFront) continue;
        const clipped = clipRingToFrontHemisphere(projected);
        if (clipped.length < 3) continue;
        hasPath = true;
        ctx.moveTo(cx + clipped[0][0] * radius, cy - clipped[0][1] * radius);
        for (let k = 1; k < clipped.length; k++) {
          ctx.lineTo(cx + clipped[k][0] * radius, cy - clipped[k][1] * radius);
        }
        ctx.closePath();
      }
      if (!hasPath) continue;
      ctx.strokeStyle = isSelCountry
        ? 'rgba(251, 191, 36, 0.96)'
        : isPlayerCountry
        ? 'rgba(186, 230, 253, 0.88)'
        : 'rgba(2, 6, 23, 0.82)';
      ctx.lineWidth = isSelCountry
        ? borderLineW * 1.9
        : isPlayerCountry
        ? borderLineW * 1.65
        : borderLineW * 1.15;
      ctx.stroke();
    }
  }

  // 6c. Lakes directly on the 3D sphere
  for (let i = 0; i < cache.lakes.length; i++) {
    const lk = cache.lakes[i];
    if (!lk.isMajor && zoom < 2.2) continue;
    const dot = lk.centerX * viewX + lk.centerY * viewY + lk.centerZ * viewZ;
    if (dot < -0.08) continue;
    const proj: [number, number, number][] = [];
    let anyFront = false;
    for (let k = 0; k < lk.pts.length; k++) {
      const sp = lk.pts[k];
      const pt = rotatePointToView(sp.lonRad, sp.cosLat, sp.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
      proj.push(pt);
      if (pt[2] >= 0) anyFront = true;
    }
    if (!anyFront) continue;
    const clipped = clipRingToFrontHemisphere(proj);
    if (clipped.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(cx + clipped[0][0] * radius, cy - clipped[0][1] * radius);
    for (let k = 1; k < clipped.length; k++) {
      ctx.lineTo(cx + clipped[k][0] * radius, cy - clipped[k][1] * radius);
    }
    ctx.closePath();
    ctx.fillStyle = '#0e365e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = Math.max(0.6, 0.7 * effDpr);
    ctx.stroke();
  }

  // 6d. Rivers & Canals on the 3D sphere
  if (showRivers) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < cache.rivers.length; i++) {
      const rv = cache.rivers[i];
      if (!rv.isMajor && zoom < 2.4) continue;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < rv.pts.length; k++) {
        const sp = rv.pts[k];
        const [vx, vy, vz] = rotatePointToView(sp.lonRad, sp.cosLat, sp.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
        if (vz >= 0.01) {
          const px = cx + vx * radius;
          const py = cy - vy * radius;
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          started = false;
        }
      }
      ctx.strokeStyle = rv.isMajor ? 'rgba(56, 189, 248, 0.62)' : 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = Math.max(0.8, Math.min(2.6, rv.width * 0.65 * effDpr * Math.sqrt(Math.min(zoom, 8))));
      ctx.stroke();
    }
  }

  if (showCanals) {
    ctx.save();
    ctx.setLineDash([4 * effDpr, 3 * effDpr]);
    for (let i = 0; i < cache.canals.length; i++) {
      const cn = cache.canals[i];
      const rawCanal = cn.canalIndex !== undefined ? WORLD_CANALS[cn.canalIndex] : null;
      if (rawCanal && !getCanalAvailable(rawCanal, state.scenarioId, state.day)) continue;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < cn.pts.length; k++) {
        const sp = cn.pts[k];
        const [vx, vy, vz] = rotatePointToView(sp.lonRad, sp.cosLat, sp.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
        if (vz >= 0.01) {
          const px = cx + vx * radius;
          const py = cy - vy * radius;
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          started = false;
        }
      }
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = Math.max(1.2, 1.5 * effDpr);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6e. Country Borders on top of provinces & rivers
  for (let i = 0; i < cache.entries.length; i++) {
    const c = cache.entries[i];
    if (c.areaScore < 9000) {
      const dot = c.centerX * viewX + c.centerY * viewY + c.centerZ * viewZ;
      if (dot < -0.22) continue;
    }

    const isSelected = c.iso3 === selectedCountryId;
    const isPlayer = c.iso3 === playerIso;
    ctx.beginPath();
    let hasPath = false;
    for (let r = 0; r < c.rings.length; r++) {
      const ring = c.rings[r];
      let anyFront = false;
      const projected: [number, number, number][] = new Array(ring.length);
      for (let k = 0; k < ring.length; k++) {
        const sp = ring[k];
        const pt = rotatePointToView(sp.lonRad, sp.cosLat, sp.sinLat, centerLonRad, cosCenterLat, sinCenterLat);
        projected[k] = pt;
        if (pt[2] >= 0) anyFront = true;
      }
      if (!anyFront) continue;
      const clipped = clipRingToFrontHemisphere(projected);
      if (clipped.length < 3) continue;
      hasPath = true;
      ctx.moveTo(cx + clipped[0][0] * radius, cy - clipped[0][1] * radius);
      for (let k = 1; k < clipped.length; k++) {
        ctx.lineTo(cx + clipped[k][0] * radius, cy - clipped[k][1] * radius);
      }
      ctx.closePath();
    }
    if (!hasPath) continue;

    if (isSelected) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(2.0, 2.4 * effDpr);
    } else if (isPlayer) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1.55, 1.9 * effDpr);
    } else {
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.8)';
      ctx.lineWidth = borderLineW;
    }
    ctx.stroke();
  }

  // 6f. Antarctica icy landmass & stations
  {
    const antProj: [number, number, number][] = ANTARCTICA_LON_LAT_RING.map(([lonDeg, latDeg]) => {
      const lr = lonDeg * DEG2RAD;
      const ar = latDeg * DEG2RAD;
      return rotatePointToView(lr, Math.cos(ar), Math.sin(ar), centerLonRad, cosCenterLat, sinCenterLat);
    });
    if (antProj.some((pt) => pt[2] >= 0)) {
      const antClip = clipRingToFrontHemisphere(antProj);
      if (antClip.length >= 3) {
        ctx.beginPath();
        ctx.moveTo(cx + antClip[0][0] * radius, cy - antClip[0][1] * radius);
        for (let k = 1; k < antClip.length; k++) {
          ctx.lineTo(cx + antClip[k][0] * radius, cy - antClip[k][1] * radius);
        }
        ctx.closePath();
        ctx.fillStyle = '#cbd5e1';
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
        ctx.lineWidth = Math.max(0.8, 0.9 * effDpr);
        ctx.stroke();
      }
    }
  }
  for (let i = 0; i < ANTARCTIC_BASES.length; i++) {
    const base = ANTARCTIC_BASES[i];
    const [vx, vy, vz] = rotatePointToView(
      base.lonDeg * DEG2RAD,
      Math.cos(base.latDeg * DEG2RAD),
      Math.sin(base.latDeg * DEG2RAD),
      centerLonRad,
      cosCenterLat,
      sinCenterLat
    );
    if (vz < 0.08) continue;
    const bx = cx + vx * radius;
    const by = cy - vy * radius;
    const isMine = base.countryIso3 === playerIso || base.secondaryIso3 === playerIso;
    const sz = (isMine ? 4.4 : 3.0) * effDpr;
    ctx.beginPath();
    ctx.moveTo(bx, by - sz);
    ctx.lineTo(bx + sz, by);
    ctx.lineTo(bx, by + sz);
    ctx.lineTo(bx - sz, by);
    ctx.closePath();
    ctx.fillStyle = isMine ? '#fbbf24' : '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(0.8, 0.9 * effDpr);
    ctx.stroke();

    if (vz > 0.25 && (isMine || i < 8 || zoom >= 2.2)) {
      ctx.font = `${isMine ? '700' : '600'} ${Math.round(8.2 * effDpr)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isMine ? '#fde68a' : '#0f172a';
      ctx.fillText(base.countryIso3, bx, by + sz + 1.5 * effDpr);
    }
  }

  // 6g. Strategic Straits / Chokepoints markers
  if (showStraits) {
    for (let i = 0; i < STRATEGIC_STRAITS.length; i++) {
      const s = STRATEGIC_STRAITS[i];
      const latR = s.lat * DEG2RAD;
      const [vx, vy, vz] = rotatePointToView(s.lon * DEG2RAD, Math.cos(latR), Math.sin(latR), centerLonRad, cosCenterLat, sinCenterLat);
      if (vz < 0.12) continue;
      const sx = cx + vx * radius;
      const sy = cy - vy * radius;
      if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) continue;
      const stState = state.straitStates?.[s.id];
      const col =
        stState?.policy === 'closed' || stState?.blockadedByCountryId
          ? '#f43f5e'
          : stState?.policy === 'restricted' || stState?.policy === 'toll'
          ? '#fbbf24'
          : '#22d3ee';
      const r = 3.8 * effDpr;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 1.2);
      ctx.lineTo(sx + r * 1.2, sy);
      ctx.lineTo(sx, sy + r * 1.2);
      ctx.lineTo(sx - r * 1.2, sy);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = Math.max(0.9, 1.0 * effDpr);
      ctx.stroke();
      if (zoom >= 2.2) {
        ctx.font = `600 ${Math.round(8.2 * effDpr)}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 2.2 * effDpr;
        ctx.strokeStyle = 'rgba(2,6,23,0.9)';
        const lbl = s.nameTR.length > 18 ? s.nameTR.split(' ')[0] : s.nameTR;
        ctx.strokeText(lbl, sx, sy + r * 1.45);
        ctx.fillStyle = col;
        ctx.fillText(lbl, sx, sy + r * 1.45);
      }
      ctx.restore();
    }
  }

  // 6h. Province Capital Stars & Building Mini-Badges
  for (let i = 0; i < cache.provinces.length; i++) {
    const p = cache.provinces[i];
    const liveProv = state.provinces[p.id];
    if (!Boolean(liveProv?.isCapital ?? p.isCapital)) continue;
    const [vx, vy, vz] = rotatePointToView(
      p.centerLonRad,
      Math.cos(p.centerLatRad),
      Math.sin(p.centerLatRad),
      centerLonRad,
      cosCenterLat,
      sinCenterLat
    );
    if (vz < 0.14) continue;
    const sx = cx + vx * radius;
    const sy = cy - vy * radius;
    if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) continue;
    const r = (liveProv?.owner === playerIso ? 3.5 : 2.3) * effDpr;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = liveProv?.owner === playerIso ? '#fbbf24' : '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(0.7, 0.85 * effDpr);
    ctx.stroke();
  }

  if (showBuildingBadges) {
    const bsz = 4.2 * effDpr;
    const gap = 1.6 * effDpr;
    for (let i = 0; i < buildingProvs.length; i++) {
      const bp = buildingProvs[i];
      const badges: string[] = [];
      if (bp.hasPort) badges.push('#22d3ee');
      if (bp.hasAir) badges.push('#60a5fa');
      if (bp.hasFactory) badges.push('#fbbf24');
      if (bp.hasFort) badges.push('#94a3b8');
      const totalW = badges.length * bsz + (badges.length - 1) * gap;
      let bx = bp.sx - totalW * 0.5;
      const by = bp.sy + 12 * effDpr;
      for (const col of badges) {
        ctx.fillStyle = col;
        ctx.fillRect(bx, by, bsz, bsz);
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 0.8 * effDpr;
        ctx.strokeRect(bx, by, bsz, bsz);
        bx += bsz + gap;
      }
    }
  }

  // 7. Army Movement Arrows / Naval Sea Routes directly on the 3D sphere
  const visibleArmies: ArmyUnit[] = [];
  for (const a of Object.values(state.armies)) {
    if (a.manpower <= 0) continue;
    const isMine = a.ownerId === playerIso;
    if (!isMine && !isUnitVisibleToPlayer(state, a, playerIso, foreignUnitVisibility)) continue;
    visibleArmies.push(a);
  }

  for (let i = 0; i < visibleArmies.length; i++) {
    const a = visibleArmies[i];
    const isMine = a.ownerId === playerIso;
    const isSel = selArmySet.has(a.id);
    if (!isMine && !isSel && !state.countries[playerIso]?.relations[a.ownerId]?.atWar && zoom < 2.1) continue;

    let fromPos: [number, number, number] | null = null;
    if (isNavalUnit(a.unitType)) {
      const wp = getNavalWorldPosition(a, state);
      fromPos = projectWorldXY(wp.x, wp.y);
    } else {
      const pEntry = cache.provinceById.get(a.provinceId);
      const liveP = state.provinces[a.provinceId];
      if (pEntry) {
        const [vx, vy, vz] = rotatePointToView(pEntry.centerLonRad, Math.cos(pEntry.centerLatRad), Math.sin(pEntry.centerLatRad), centerLonRad, cosCenterLat, sinCenterLat);
        fromPos = [cx + vx * radius, cy - vy * radius, vz];
      } else if (liveP) {
        fromPos = projectWorldXY(liveP.cx, liveP.cy);
      }
    }
    if (!fromPos || fromPos[2] < 0.05) continue;

    const targetWorldPts: Array<[number, number]> = [];
    if (isNavalUnit(a.unitType) && a.seaWaypoints && a.seaWaypoints.length > 0) {
      for (const wp of a.seaWaypoints) {
        targetWorldPts.push([wp.x, wp.y]);
      }
    } else if (a.targetSeaX != null && a.targetSeaY != null) {
      targetWorldPts.push([a.targetSeaX, a.targetSeaY]);
    } else if (a.targetProvinceId != null) {
      const destP = state.provinces[a.targetProvinceId];
      if (destP) targetWorldPts.push([destP.cx, destP.cy]);
      if (a.routeQueue && a.routeQueue.length > 0) {
        for (const rpid of a.routeQueue) {
          const rp = state.provinces[rpid];
          if (rp) targetWorldPts.push([rp.cx, rp.cy]);
        }
      }
    }

    if (targetWorldPts.length === 0) continue;

    const projChain: [number, number, number][] = [fromPos];
    for (const [wx, wy] of targetWorldPts) {
      projChain.push(projectWorldXY(wx, wy));
    }
    if (projChain.length < 2) continue;

    ctx.save();
    ctx.beginPath();
    let started = false;
    for (const pt of projChain) {
      if (pt[2] >= 0.02) {
        if (!started) {
          ctx.moveTo(pt[0], pt[1]);
          started = true;
        } else {
          ctx.lineTo(pt[0], pt[1]);
        }
      } else {
        started = false;
      }
    }
    ctx.setLineDash(isSel ? [6 * effDpr, 3 * effDpr] : [4 * effDpr, 4 * effDpr]);
    ctx.strokeStyle = isSel ? '#fbbf24' : isMine ? '#38bdf8' : 'rgba(244, 63, 94, 0.78)';
    ctx.lineWidth = (isSel ? 2.4 : 1.7) * effDpr;
    ctx.stroke();

    const endPt = projChain[projChain.length - 1];
    const prevPt = projChain[projChain.length - 2];
    if (endPt[2] >= 0.05 && prevPt[2] >= 0.05) {
      const ang = Math.atan2(endPt[1] - prevPt[1], endPt[0] - prevPt[0]);
      const head = (isSel ? 8.5 : 6.5) * effDpr;
      ctx.setLineDash([]);
      ctx.fillStyle = isSel ? '#fbbf24' : isMine ? '#38bdf8' : '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(endPt[0], endPt[1]);
      ctx.lineTo(endPt[0] - Math.cos(ang - 0.5) * head, endPt[1] - Math.sin(ang - 0.5) * head);
      ctx.lineTo(endPt[0] - Math.cos(ang + 0.5) * head, endPt[1] - Math.sin(ang + 0.5) * head);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 8. Soft inner limb shading for realistic sphere depth
  const limbGrad = ctx.createRadialGradient(
    cx - radius * 0.25,
    cy - radius * 0.22,
    radius * 0.45,
    cx,
    cy,
    radius
  );
  limbGrad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  limbGrad.addColorStop(0.75, 'rgba(2, 6, 23, 0.05)');
  limbGrad.addColorStop(1, 'rgba(2, 6, 23, 0.46)');
  ctx.fillStyle = limbGrad;
  ctx.fillRect(0, 0, cw, ch);

  ctx.restore();

  // 9. Crisp atmosphere rim ring (only when rim visible)
  if (radius < Math.max(cw, ch) * 1.1) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.lineWidth = Math.max(1.2, 1.3 * effDpr);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 10. Country & Province Labels (collision-avoided)
  const placedBoxes: Array<[number, number, number, number]> = [];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const labelCandidates = cache.entries
    .filter((c) => c.iso3 === playerIso || c.iso3 === selectedCountryId || c.areaScore > (zoom >= 1.5 ? 1100 : 3200))
    .sort((a, b) => {
      const aPri = a.iso3 === playerIso || a.iso3 === selectedCountryId ? 1e9 : a.areaScore;
      const bPri = b.iso3 === playerIso || b.iso3 === selectedCountryId ? 1e9 : b.areaScore;
      return bPri - aPri;
    });

  if (zoom < 4.5) {
    for (let i = 0; i < labelCandidates.length; i++) {
      const c = labelCandidates[i];
      const [vx, vy, vz] = rotatePointToView(
        c.centerLonRad,
        Math.cos(c.centerLatRad),
        Math.sin(c.centerLatRad),
        centerLonRad,
        cosCenterLat,
        sinCenterLat
      );
      const isPriority = c.iso3 === playerIso || c.iso3 === selectedCountryId;
      if (vz < (isPriority ? 0.12 : 0.3)) continue;

      const country = state.countries[c.iso3];
      if (!country) continue;
      const rawName = (lang === 'en' ? country.nameEN : country.nameTR) || c.iso3;
      const label = rawName.length > 18 ? rawName.slice(0, 16) + '…' : rawName;
      const sx = cx + vx * radius;
      const sy = cy - vy * radius;
      if (sx < -40 || sx > cw + 40 || sy < -30 || sy > ch + 30) continue;

      const fontPx = Math.round(
        (isPriority ? 11.5 : c.areaScore > 20000 ? 11 : 9.5) * effDpr * (showProvLabels ? 0.92 : 1)
      );
      ctx.font = `${isPriority ? '700' : '600'} ${fontPx}px Inter, system-ui, sans-serif`;
      const tw = ctx.measureText(label).width;
      const th = fontPx * 1.25;
      const x1 = sx - tw * 0.5 - 3;
      const y1 = sy - th * 0.5 - 2;
      const x2 = sx + tw * 0.5 + 3;
      const y2 = sy + th * 0.5 + 2;

      if (!isPriority) {
        let overlaps = false;
        for (let j = 0; j < placedBoxes.length; j++) {
          const b = placedBoxes[j];
          if (x1 < b[2] && x2 > b[0] && y1 < b[3] && y2 > b[1]) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) continue;
      }
      placedBoxes.push([x1, y1, x2, y2]);

      const fade = Math.min(1, Math.max(0.4, (vz - 0.15) * 1.8));
      const zoomFade = zoom >= 2.4 ? Math.max(0.28, 1 - (zoom - 2.4) / 2.2) : 1;
      ctx.globalAlpha = (showProvLabels && !isPriority ? fade * 0.5 : isPriority ? 1 : fade) * zoomFade;
      ctx.lineWidth = Math.max(2.4, 2.8 * effDpr);
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.strokeText(label, sx, sy);
      ctx.fillStyle = isPriority ? (c.iso3 === selectedCountryId ? '#fde68a' : '#bae6fd') : '#f1f5f9';
      ctx.fillText(label, sx, sy);
    }
  }

  if (showProvLabels && visibleProvLabels.length > 0) {
    visibleProvLabels.sort((a, b) => {
      const aPri = (a.isSelected ? 1000 : 0) + (a.isHovered ? 800 : 0) + (a.isCapital ? 120 : 0) + (a.isMine ? 35 : 0) + Math.min(80, a.areaScore * 0.25);
      const bPri = (b.isSelected ? 1000 : 0) + (b.isHovered ? 800 : 0) + (b.isCapital ? 120 : 0) + (b.isMine ? 35 : 0) + Math.min(80, b.areaScore * 0.25);
      return bPri - aPri || b.vz - a.vz;
    });
    const provBoxes: Array<[number, number, number, number]> = [];
    const baseFont = zoom >= 6 ? 12.2 : zoom >= 3.5 ? 11.2 : zoom >= 2.2 ? 9.8 : 8.7;
    const pFont = Math.round(baseFont * effDpr);
    const subFont = Math.max(7, Math.round(baseFont * 0.74 * effDpr));
    const maxLabels = zoom >= 5.0 ? 360 : zoom >= 3.2 ? 240 : zoom >= 2.2 ? 155 : 95;
    let drawn = 0;

    for (let i = 0; i < visibleProvLabels.length && drawn < maxLabels; i++) {
      const pl = visibleProvLabels[i];
      const lbl = pl.name.length > 20 ? pl.name.slice(0, 19) + '…' : pl.name;
      const isFocus = pl.isSelected || pl.isHovered;
      const activeFont = isFocus ? Math.round(pFont * 1.12) : pl.isCapital ? Math.round(pFont * 1.05) : pFont;
      ctx.font = `${isFocus || pl.isCapital ? '700' : '600'} ${activeFont}px Inter, system-ui, sans-serif`;
      const tw = ctx.measureText(lbl).width;
      const hasSub = Boolean(pl.subInfo);
      const subW = hasSub ? pl.subInfo.length * subFont * 0.56 : 0;
      const boxW = Math.max(tw, subW);
      const th = activeFont * 1.18 + (hasSub ? subFont * 1.25 : 0);
      const ly = pl.y + (pl.isCapital ? 6.5 : 1) * effDpr;
      const x1 = pl.x - boxW * 0.5 - 2.5 * effDpr;
      const y1 = ly - activeFont * 0.55 - 1.5 * effDpr;
      const x2 = pl.x + boxW * 0.5 + 2.5 * effDpr;
      const y2 = y1 + th + 3 * effDpr;

      if (!isFocus) {
        let hit = false;
        // Avoid colliding with already-placed province labels
        for (let j = 0; j < provBoxes.length; j++) {
          const b = provBoxes[j];
          if (x1 < b[2] && x2 > b[0] && y1 < b[3] && y2 > b[1]) {
            hit = true;
            break;
          }
        }
        // Only avoid country labels when zoomed out far
        if (!hit && zoom < 2.2) {
          for (let j = 0; j < placedBoxes.length; j++) {
            const b = placedBoxes[j];
            if (x1 < b[2] && x2 > b[0] && y1 < b[3] && y2 > b[1]) {
              hit = true;
              break;
            }
          }
        }
        if (hit) continue;
      }
      provBoxes.push([x1, y1, x2, y2]);
      drawn++;

      if (isFocus) {
        ctx.save();
        ctx.globalAlpha = 0.92;
        drawRoundedRectPath(ctx, x1 - 3 * effDpr, y1 - 1 * effDpr, x2 - x1 + 6 * effDpr, y2 - y1 + 2 * effDpr, 4 * effDpr);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
        ctx.fill();
        ctx.strokeStyle = pl.isSelected ? '#fbbf24' : 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 1.0 * effDpr;
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalAlpha = isFocus ? 1 : pl.isCapital ? 0.96 : 0.9;
      ctx.font = `${isFocus || pl.isCapital ? '700' : '600'} ${activeFont}px Inter, system-ui, sans-serif`;
      ctx.lineWidth = Math.max(2.2, 2.5 * effDpr);
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
      const titleText = pl.isCapital ? `★ ${lbl}` : lbl;
      ctx.strokeText(titleText, pl.x, ly);
      ctx.fillStyle = pl.isSelected ? '#fde68a' : pl.isHovered ? '#ffffff' : pl.isCapital ? '#f8fafc' : pl.isMine ? '#e0f2fe' : '#e2e8f0';
      ctx.fillText(titleText, pl.x, ly);

      if (hasSub) {
        ctx.font = `500 ${subFont}px Inter, system-ui, sans-serif`;
        ctx.lineWidth = Math.max(1.8, 2.0 * effDpr);
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
        const sy = ly + activeFont * 0.68 + subFont * 0.35;
        ctx.strokeText(pl.subInfo, pl.x, sy);
        ctx.fillStyle = pl.isSelected ? '#fcd34d' : '#94a3b8';
        ctx.fillText(pl.subInfo, pl.x, sy);
      }
    }
  }
  ctx.globalAlpha = 1;

  // 11. Full NATO-style Army & Naval Fleet Counters on the 3D sphere (drawn on top, outside clip? Keep inside screen!)
  interface StackItem {
    sx: number;
    sy: number;
    provId: number;
    ownerId: string;
    armies: ArmyUnit[];
    totalMp: number;
    avgMorale: number;
    primaryType: UnitType;
    hasSelected: boolean;
    isMine: boolean;
    isWarEnemy: boolean;
    isNaval: boolean;
  }

  const stackMap = new Map<string, StackItem>();
  for (let i = 0; i < visibleArmies.length; i++) {
    const a = visibleArmies[i];
    const naval = isNavalUnit(a.unitType);
    let sx = 0;
    let sy = 0;
    let vz = -1;
    let key = '';

    if (naval && a.isAtOpenSea && a.seaX !== undefined && a.seaY !== undefined) {
      [sx, sy, vz] = projectWorldXY(a.seaX, a.seaY);
      key = `sea_${a.ownerId}_${Math.round(a.seaX / 8)}_${Math.round(a.seaY / 8)}`;
    } else if (naval) {
      const wp = getNavalWorldPosition(a, state);
      [sx, sy, vz] = projectWorldXY(wp.x, wp.y);
      key = `port_${a.provinceId}_${a.ownerId}`;
    } else {
      const pEntry = cache.provinceById.get(a.provinceId);
      const liveP = state.provinces[a.provinceId];
      if (pEntry) {
        const [vx, vy, rvz] = rotatePointToView(
          pEntry.centerLonRad,
          Math.cos(pEntry.centerLatRad),
          Math.sin(pEntry.centerLatRad),
          centerLonRad,
          cosCenterLat,
          sinCenterLat
        );
        sx = cx + vx * radius;
        sy = cy - vy * radius;
        vz = rvz;
      } else if (liveP) {
        [sx, sy, vz] = projectWorldXY(liveP.cx, liveP.cy);
      }
      key = `land_${a.provinceId}_${a.ownerId}`;
    }

    if (vz < 0.1) continue;
    const distFromCenter = Math.hypot(sx - cx, sy - cy);
    if (distFromCenter > radius * 1.02) continue;
    if (sx < -40 || sx > cw + 40 || sy < -40 || sy > ch + 40) continue;

    const existing = stackMap.get(key);
    const isMine = a.ownerId === playerIso;
    const isWarEnemy = !isMine && Boolean(state.countries[playerIso]?.relations[a.ownerId]?.atWar);
    if (existing) {
      existing.armies.push(a);
      existing.totalMp += a.manpower;
      existing.avgMorale =
        (existing.avgMorale * (existing.armies.length - 1) + (a.morale ?? 80)) / existing.armies.length;
      if (selArmySet.has(a.id)) existing.hasSelected = true;
    } else {
      stackMap.set(key, {
        sx,
        sy: sy - (naval ? 0 : 7 * effDpr),
        provId: a.provinceId,
        ownerId: a.ownerId,
        armies: [a],
        totalMp: a.manpower,
        avgMorale: a.morale ?? 80,
        primaryType: a.unitType,
        hasSelected: selArmySet.has(a.id),
        isMine,
        isWarEnemy,
        isNaval: naval,
      });
    }
  }

  for (const st of stackMap.values()) {
    if (!showFullArmyCounters) {
      if (!st.isMine && !st.isWarEnemy && !st.hasSelected) continue;
      const br = (st.hasSelected ? 5.6 : 4.2) * effDpr;
      ctx.beginPath();
      ctx.arc(st.sx, st.sy, br, 0, Math.PI * 2);
      ctx.fillStyle = st.isMine ? '#38bdf8' : st.isWarEnemy ? '#f43f5e' : '#94a3b8';
      ctx.fill();
      ctx.strokeStyle = st.hasSelected ? '#fbbf24' : '#020617';
      ctx.lineWidth = (st.hasSelected ? 1.8 : 1.0) * effDpr;
      ctx.stroke();
      if (outArmyHits) {
        outArmyHits.push({
          cssX: st.sx / effDpr,
          cssY: st.sy / effDpr,
          cssHW: (br + 5 * effDpr) / effDpr,
          cssHH: (br + 5 * effDpr) / effDpr,
          provId: st.provId,
          armyIds: st.armies.map((u) => u.id),
          mineIds: st.armies.filter((u) => u.ownerId === playerIso).map((u) => u.id),
        });
      }
      continue;
    }

    const vis = getArmyIntelVisibility(state, playerIso, st.armies[0]);
    const mpLabel = st.isMine ? fmtShortMp(st.totalMp) : formatMaskedManpower(st.totalMp, vis);
    const glyph = unitGlyph(st.primaryType);
    const text = `${glyph} ${mpLabel}`;
    const fontPx = Math.round(9.2 * effDpr);
    ctx.font = `700 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const tw = ctx.measureText(text).width;
    const badgeW = Math.max(36 * effDpr, tw + 12 * effDpr);
    const badgeH = 16.5 * effDpr;
    const x = st.sx - badgeW * 0.5;
    const y = st.sy - badgeH * 0.5;
    const ownerColor = state.countries[st.ownerId]?.color || (st.isMine ? '#0284c7' : '#475569');

    ctx.save();
    if (st.hasSelected) {
      ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
      ctx.shadowBlur = 10 * effDpr;
    }
    drawRoundedRectPath(ctx, x, y, badgeW, badgeH, 4 * effDpr);
    ctx.fillStyle = st.isMine
      ? 'rgba(7, 26, 48, 0.94)'
      : st.isWarEnemy
      ? 'rgba(69, 10, 22, 0.94)'
      : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.lineWidth = (st.hasSelected ? 2.0 : 1.3) * effDpr;
    ctx.strokeStyle = st.hasSelected ? '#fbbf24' : st.isMine ? '#38bdf8' : st.isWarEnemy ? '#fb7185' : ownerColor;
    ctx.stroke();
    ctx.restore();

    // Left owner stripe
    ctx.fillStyle = ownerColor;
    ctx.fillRect(x + 1.5 * effDpr, y + 2 * effDpr, 3 * effDpr, badgeH - 5 * effDpr);

    // Label
    ctx.font = `700 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.hasSelected ? '#fde68a' : st.isMine ? '#e0f2fe' : st.isWarEnemy ? '#fecdd3' : '#e2e8f0';
    ctx.fillText(text, st.sx + 1.5 * effDpr, st.sy - 0.5 * effDpr);

    // Micro morale bar along bottom
    const mPct = Math.max(0.06, Math.min(1, st.avgMorale / 100));
    const barW = badgeW - 6 * effDpr;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(x + 3 * effDpr, y + badgeH - 3.2 * effDpr, barW, 2.2 * effDpr);
    ctx.fillStyle = mPct >= 0.6 ? '#22c55e' : mPct >= 0.35 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(x + 3 * effDpr, y + badgeH - 3.2 * effDpr, barW * mPct, 2.2 * effDpr);

    // Stack count pill
    if (st.armies.length > 1) {
      const cntTxt = `×${st.armies.length}`;
      ctx.font = `700 ${Math.round(7.8 * effDpr)}px ui-monospace, monospace`;
      const cwBadge = 15 * effDpr;
      const chBadge = 10.5 * effDpr;
      drawRoundedRectPath(ctx, x + badgeW - cwBadge * 0.65, y - chBadge * 0.45, cwBadge, chBadge, 3 * effDpr);
      ctx.fillStyle = st.hasSelected ? '#f59e0b' : '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 0.8 * effDpr;
      ctx.stroke();
      ctx.fillStyle = st.hasSelected ? '#020617' : '#fde68a';
      ctx.fillText(cntTxt, x + badgeW - cwBadge * 0.65 + cwBadge * 0.5, y - chBadge * 0.45 + chBadge * 0.52);
    }

    if (outArmyHits) {
      outArmyHits.push({
        cssX: st.sx / effDpr,
        cssY: st.sy / effDpr,
        cssHW: badgeW * 0.5 / effDpr + 3,
        cssHH: badgeH * 0.5 / effDpr + 3,
        provId: st.provId,
        armyIds: st.armies.map((u) => u.id),
        mineIds: st.armies.filter((u) => u.ownerId === playerIso).map((u) => u.id),
      });
    }
  }

  // 12. Active Battle Pulsing Indicators on the 3D sphere
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
  const battles: ActiveBattle[] = Object.values(state.battles || {});
  for (let i = 0; i < battles.length; i++) {
    const bt = battles[i];
    const pEntry = cache.provinceById.get(bt.provinceId);
    const liveP = state.provinces[bt.provinceId];
    let sx = 0;
    let sy = 0;
    let vz = -1;
    if (pEntry) {
      const [vx, vy, rvz] = rotatePointToView(
        pEntry.centerLonRad,
        Math.cos(pEntry.centerLatRad),
        Math.sin(pEntry.centerLatRad),
        centerLonRad,
        cosCenterLat,
        sinCenterLat
      );
      sx = cx + vx * radius;
      sy = cy - vy * radius;
      vz = rvz;
    } else if (liveP) {
      [sx, sy, vz] = projectWorldXY(liveP.cx, liveP.cy);
    }
    if (vz < 0.1 || Math.hypot(sx - cx, sy - cy) > radius * 1.02) continue;

    const ringR = (9 + pulse * 6) * effDpr;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(244, 63, 94, ${(0.45 + 0.45 * (1 - pulse)).toFixed(2)})`;
    ctx.lineWidth = 2.0 * effDpr;
    ctx.stroke();

    const coreR = 7.5 * effDpr;
    ctx.beginPath();
    ctx.arc(sx, sy, coreR, 0, Math.PI * 2);
    ctx.fillStyle = '#be123c';
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.2 * effDpr;
    ctx.stroke();
    ctx.font = `700 ${Math.round(9 * effDpr)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('⚔', sx, sy + 0.5 * effDpr);
    ctx.restore();

    if (outBattleHits) {
      outBattleHits.push({
        cssX: sx / effDpr,
        cssY: sy / effDpr,
        cssR: (ringR + 4 * effDpr) / effDpr,
        battleId: bt.id,
        provId: bt.provinceId,
      });
    }
  }
}

export function inverseOrthoToLonLat(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  centerLonDeg: number,
  centerLatDeg: number,
  radius: number
): { lonDeg: number; latDeg: number } | null {
  const dx = (sx - cx) / radius;
  const dy = (cy - sy) / radius;
  const rho2 = dx * dx + dy * dy;
  if (rho2 > 1.0) return null;

  const rho = Math.sqrt(rho2);
  if (rho < 1e-6) {
    return { lonDeg: centerLonDeg, latDeg: centerLatDeg };
  }

  const c = Math.asin(Math.min(1, rho));
  const sinC = Math.sin(c);
  const cosC = Math.cos(c);
  const lat0 = Math.max(-85, Math.min(85, centerLatDeg)) * DEG2RAD;
  const lon0 = centerLonDeg * DEG2RAD;
  const sinLat0 = Math.sin(lat0);
  const cosLat0 = Math.cos(lat0);

  const lat = Math.asin(Math.max(-1, Math.min(1, cosC * sinLat0 + (dy * sinC * cosLat0) / rho)));
  const lon = lon0 + Math.atan2(dx * sinC, rho * cosLat0 * cosC - dy * sinLat0 * sinC);

  const wrappedLon = ((((lon * RAD2DEG + 180) % 360) + 360) % 360) - 180;
  return { lonDeg: wrappedLon, latDeg: lat * RAD2DEG };
}

function pointInRingXY(wx: number, wy: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > wy !== yj > wy && wx < ((xj - xi) * (wy - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pickCountryOnGlobe(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  centerLonDeg: number,
  centerLatDeg: number,
  radius: number,
  cache: GlobeCache
): string | null {
  const ll = inverseOrthoToLonLat(sx, sy, cx, cy, centerLonDeg, centerLatDeg, radius);
  if (!ll) return null;
  const { x: wx, y: wy } = lonLatToWorld(ll.lonDeg, ll.latDeg);

  for (let i = cache.entries.length - 1; i >= 0; i--) {
    const e = cache.entries[i];
    const [bx1, by1, bx2, by2] = e.bbox;
    if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
    for (let r = 0; r < e.rawRings.length; r++) {
      if (pointInRingXY(wx, wy, e.rawRings[r])) return e.iso3;
    }
  }
  return null;
}

export function pickProvinceOnGlobe(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  centerLonDeg: number,
  centerLatDeg: number,
  radius: number,
  cache: GlobeCache
): { provinceId: number; iso3: string } | null {
  const ll = inverseOrthoToLonLat(sx, sy, cx, cy, centerLonDeg, centerLatDeg, radius);
  if (!ll) return null;
  const { x: wx, y: wy } = lonLatToWorld(ll.lonDeg, ll.latDeg);

  for (let i = cache.provinces.length - 1; i >= 0; i--) {
    const p = cache.provinces[i];
    const [bx1, by1, bx2, by2] = p.bbox;
    if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
    if (pointInRingXY(wx, wy, p.rawRing)) {
      return { provinceId: p.id, iso3: p.core };
    }
  }
  const iso = pickCountryOnGlobe(sx, sy, cx, cy, centerLonDeg, centerLatDeg, radius, cache);
  return iso ? { provinceId: -1, iso3: iso } : null;
}
