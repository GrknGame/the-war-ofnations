import { ActiveBattle, ArmyUnit, GameSettings, GameState, Language, Province, UnitType } from '../types/game';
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
export const GLOBE_ZOOM_MAX = 18.0;

/**
 * Exact D3 geoNaturalEarth1 projection calibration fitted to public/data/world_map.json
 * (2200×1100, verified across FJI ±180°, RUS Chukotka ±180° seams, TUR, EGY, JPN, IND, NOR, ARG, MEX < 0.4° error).
 */
const NE1_X0 = 1099.8;
const NE1_Y0 = 620.5;
const NE1_SX = 396.0;
const NE1_SY = 395.5;

function ne1L(latRad: number): number {
  const p2 = latRad * latRad;
  const p4 = p2 * p2;
  return 0.8707 - 0.131979 * p2 - 0.013791 * p4 + p4 * p4 * p2 * (0.003971 - 0.001529 * p2);
}

function ne1Y(latRad: number): number {
  const p2 = latRad * latRad;
  const p4 = p2 * p2;
  return latRad * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
}

function invNe1Y(yn: number): number {
  let phi = Math.max(-1.57, Math.min(1.57, yn));
  for (let i = 0; i < 12; i++) {
    const p2 = phi * phi;
    const p4 = p2 * p2;
    const f = phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))) - yn;
    const df = 1.007226 + p2 * (0.045255 + p4 * (-0.311325 + 0.259866 * p2 - 0.065076 * p4));
    const step = f / (df || 1);
    phi -= step;
    if (Math.abs(step) < 1e-10) break;
  }
  return Math.max(-Math.PI * 0.5, Math.min(Math.PI * 0.5, phi));
}

export function worldToLonLat(x: number, y: number): { lonDeg: number; latDeg: number } {
  const latRad = invNe1Y((NE1_Y0 - y) / NE1_SY);
  const denom = NE1_SX * ne1L(latRad);
  const lonDeg = ((x - NE1_X0) / (denom || 1)) * RAD2DEG;
  const latDeg = latRad * RAD2DEG;
  return {
    lonDeg: Math.max(-180, Math.min(180, lonDeg)),
    latDeg: Math.max(-89.5, Math.min(89.5, latDeg)),
  };
}

export function lonLatToWorld(lonDeg: number, latDeg: number): { x: number; y: number } {
  const wrappedLon = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
  const latRad = Math.max(-85, Math.min(85, latDeg)) * DEG2RAD;
  const x = NE1_X0 + NE1_SX * (wrappedLon * DEG2RAD) * ne1L(latRad);
  const y = NE1_Y0 - NE1_SY * ne1Y(latRad);
  return { x, y };
}

/** Precomputed unit-sphere Cartesian coordinates eliminate per-vertex sin/cos calls in the render loop. */
export interface SpherePoint {
  lonRad: number;
  latRad: number;
  x: number;
  y: number;
  z: number;
}

export interface SphereRing {
  pts: SpherePoint[];
  cx: number;
  cy: number;
  cz: number;
  minDot: number;
  areaScore: number;
}

export interface GlobeBorderArc {
  pts: SpherePoint[];
  p1: number;
  p2: number; // -1 for true coastline
  c1: string;
  c2: string;
  sameGroup: boolean;
  cx: number;
  cy: number;
  cz: number;
  minDot: number;
}

export interface GlobeCountryCacheEntry {
  iso3: string;
  rings: SphereRing[];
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
  ringMinDot: number;
  centerLonRad: number;
  centerLatRad: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  areaScore: number;
  rawRing: number[][];
  bbox: [number, number, number, number];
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

export interface GlobeBaseMarker {
  id: string;
  countryIso3: string;
  x: number;
  y: number;
  z: number;
}

export interface GlobeStraitMarker {
  id: (typeof STRATEGIC_STRAITS)[number]['id'];
  nameTR: string;
  x: number;
  y: number;
  z: number;
}

export interface GlobeOceanWave {
  x: number;
  y: number;
  z: number;
  phase: number;
  amp: number;
  size: number;
  isGlint: boolean;
}

export interface GlobeCache {
  entries: GlobeCountryCacheEntry[];
  provinces: GlobeProvinceCacheEntry[];
  provinceById: Map<number, GlobeProvinceCacheEntry>;
  groupedCores: Set<string>;
  groupedRegions: GlobeGroupedRegion[];
  groupedRegionByProvId: Map<number, GlobeGroupedRegion>;
  borderArcs: GlobeBorderArc[];
  antarcticaRing: SpherePoint[];
  antarcticaBases: GlobeBaseMarker[];
  straitMarkers: GlobeStraitMarker[];
  lakes: GlobeWaterPoly[];
  rivers: GlobeWaterLine[];
  canals: GlobeWaterLine[];
  stars: Array<{ x: number; y: number; r: number; a: number; tint: string }>;
  oceanWaves: GlobeOceanWave[];
}

function makeOceanWaves(count = 280): GlobeOceanWave[] {
  const waves: GlobeOceanWave[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let s = 482711;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const y = (1 - 2 * t) * 0.96;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    waves.push({
      x: r * Math.sin(theta),
      y,
      z: r * Math.cos(theta),
      phase: rnd() * Math.PI * 2,
      amp: 0.55 + rnd() * 0.6,
      size: 0.8 + rnd() * 0.95,
      isGlint: rnd() > 0.72,
    });
  }
  return waves;
}

function makeStars(count = 200): GlobeCache['stars'] {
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
      r: 0.4 + rnd() * 1.15,
      a: 0.22 + rnd() * 0.68,
      tint: tintRoll > 0.86 ? '#bae6fd' : tintRoll > 0.72 ? '#fef3c7' : '#e2e8f0',
    });
  }
  return stars;
}

function lonLatToUnit(lonRad: number, latRad: number): [number, number, number] {
  const cosLat = Math.cos(latRad);
  return [cosLat * Math.sin(lonRad), Math.sin(latRad), cosLat * Math.cos(lonRad)];
}

function makeSpherePoint(lonDeg: number, latDeg: number): SpherePoint {
  const lonRad = lonDeg * DEG2RAD;
  const latRad = latDeg * DEG2RAD;
  const cosLat = Math.cos(latRad);
  return {
    lonRad,
    latRad,
    x: cosLat * Math.sin(lonRad),
    y: Math.sin(latRad),
    z: cosLat * Math.cos(lonRad),
  };
}

function worldPtToSphere(wx: number, wy: number): SpherePoint {
  const { lonDeg, latDeg } = worldToLonLat(wx, wy);
  return makeSpherePoint(lonDeg, latDeg);
}

function computeSphericalCap(pts: SpherePoint[]): { cx: number; cy: number; cz: number; minDot: number } {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    sx += pts[i].x;
    sy += pts[i].y;
    sz += pts[i].z;
  }
  const len = Math.hypot(sx, sy, sz);
  if (len < 1e-6) {
    return { cx: pts[0]?.x || 0, cy: pts[0]?.y || 0, cz: pts[0]?.z || 1, minDot: -1 };
  }
  const cx = sx / len;
  const cy = sy / len;
  const cz = sz / len;
  let minDot = 1;
  for (let i = 0; i < n; i++) {
    const d = pts[i].x * cx + pts[i].y * cy + pts[i].z * cz;
    if (d < minDot) minDot = d;
  }
  return { cx, cy, cz, minDot };
}

function pointInRingXYFast(wx: number, wy: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if (yi > wy !== yj > wy && wx < ((xj - xi) * (wy - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function buildGlobeCache(mapData: WorldMapRaw): GlobeCache {
  const entries: GlobeCountryCacheEntry[] = [];
  const cp = mapData.countryPolygons || {};

  // Use exact unsimplified vertices so country polygons & province borders share identical geometry
  for (const iso3 of Object.keys(cp)) {
    const rawRings = cp[iso3];
    if (!Array.isArray(rawRings) || rawRings.length === 0) continue;

    const sphereRings: SphereRing[] = [];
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
      let rMinX = Infinity;
      let rMinY = Infinity;
      let rMaxX = -Infinity;
      let rMaxY = -Infinity;
      let prevX = NaN;
      let prevY = NaN;

      for (let i = 0; i < ring.length; i++) {
        const pt = ring[i];
        if (!Array.isArray(pt) || pt.length < 2) continue;
        const wx = pt[0];
        const wy = pt[1];
        if (i > 0 && Math.abs(wx - prevX) < 1e-5 && Math.abs(wy - prevY) < 1e-5) continue;
        prevX = wx;
        prevY = wy;
        if (wx < rMinX) rMinX = wx;
        if (wx > rMaxX) rMaxX = wx;
        if (wy < rMinY) rMinY = wy;
        if (wy > rMaxY) rMaxY = wy;

        const { lonDeg, latDeg } = worldToLonLat(wx, wy);
        pts.push(makeSpherePoint(lonDeg, latDeg));
      }

      if (pts.length < 3) continue;
      if (rMinX < minX) minX = rMinX;
      if (rMinY < minY) minY = rMinY;
      if (rMaxX > maxX) maxX = rMaxX;
      if (rMaxY > maxY) maxY = rMaxY;
      const rArea = Math.max(0, (rMaxX - rMinX) * (rMaxY - rMinY));
      areaAccum += rArea;

      const cap = computeSphericalCap(pts);
      sphereRings.push({ pts, cx: cap.cx, cy: cap.cy, cz: cap.cz, minDot: cap.minDot, areaScore: rArea });
      for (let k = 0; k < pts.length; k++) {
        sumVx += pts[k].x;
        sumVy += pts[k].y;
        sumVz += pts[k].z;
        sumCount++;
      }
    }

    if (sphereRings.length === 0 || sumCount === 0) continue;

    const avgLen = Math.hypot(sumVx, sumVy, sumVz) || 1;
    const cx = sumVx / avgLen;
    const cy = sumVy / avgLen;
    const cz = sumVz / avgLen;
    entries.push({
      iso3,
      rings: sphereRings,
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

  // Build spatial grid (20px cells) for fast T-junction neighbor detection on unshared edges
  const CELL = 20;
  const provGrid = new Map<number, GlobeProvinceCacheEntry[]>();
  const cellKey = (gx: number, gy: number) => (gx + 200) * 1000 + (gy + 200);

  for (let i = 0; i < rawProvs.length; i++) {
    const p = rawProvs[i];
    if (!p || !Array.isArray(p.poly) || p.poly.length < 3) continue;

    const ring: SpherePoint[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let prevX = NaN;
    let prevY = NaN;

    for (let k = 0; k < p.poly.length; k++) {
      const pt = p.poly[k];
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const wx = pt[0];
      const wy = pt[1];
      if (k > 0 && Math.abs(wx - prevX) < 1e-5 && Math.abs(wy - prevY) < 1e-5) continue;
      prevX = wx;
      prevY = wy;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;

      const { lonDeg, latDeg } = worldToLonLat(wx, wy);
      ring.push(makeSpherePoint(lonDeg, latDeg));
    }

    if (ring.length < 3) continue;
    const centerLL = worldToLonLat(p.cx, p.cy);
    const centerSP = makeSpherePoint(centerLL.lonDeg, centerLL.latDeg);
    let minDot = 1;
    for (let k = 0; k < ring.length; k++) {
      const d = ring[k].x * centerSP.x + ring[k].y * centerSP.y + ring[k].z * centerSP.z;
      if (d < minDot) minDot = d;
    }

    const entry: GlobeProvinceCacheEntry = {
      id: p.id,
      core: p.core,
      name: p.name,
      isCapital: Boolean(p.isCapital),
      ring,
      ringMinDot: minDot,
      centerLonRad: centerSP.lonRad,
      centerLatRad: centerSP.latRad,
      centerX: centerSP.x,
      centerY: centerSP.y,
      centerZ: centerSP.z,
      areaScore: Math.max(0, (maxX - minX) * (maxY - minY)),
      rawRing: p.poly,
      bbox: [minX, minY, maxX, maxY],
    };
    provinces.push(entry);
    provinceById.set(p.id, entry);

    const gx1 = Math.floor(minX / CELL);
    const gx2 = Math.floor(maxX / CELL);
    const gy1 = Math.floor(minY / CELL);
    const gy2 = Math.floor(maxY / CELL);
    for (let gx = gx1; gx <= gx2; gx++) {
      for (let gy = gy1; gy <= gy2; gy++) {
        const ck = cellKey(gx, gy);
        let bucket = provGrid.get(ck);
        if (!bucket) {
          bucket = [];
          provGrid.set(ck, bucket);
        }
        bucket.push(entry);
      }
    }
  }

  // Sort provinces largest-first so hit-testing iterates backwards (smallest enclave wins)
  provinces.sort((a, b) => b.areaScore - a.areaScore);

  // Pre-project Antarctica, bases, straits, lakes, rivers, and canals
  const antarcticaRing: SpherePoint[] = ANTARCTICA_LON_LAT_RING.map(([lon, lat]) => makeSpherePoint(lon, lat));
  const antarcticaBases: GlobeBaseMarker[] = ANTARCTIC_BASES.map((base) => {
    const sp = makeSpherePoint(base.lonDeg, base.latDeg);
    return { id: base.id, countryIso3: base.countryIso3, x: sp.x, y: sp.y, z: sp.z };
  });
  const straitMarkers: GlobeStraitMarker[] = STRATEGIC_STRAITS.map((s) => {
    const sp = makeSpherePoint(s.lon, s.lat);
    return { id: s.id, nameTR: s.nameTR, x: sp.x, y: sp.y, z: sp.z };
  });

  const lakes: GlobeWaterPoly[] = WORLD_LAKES.map((lk) => {
    const pts = lk.poly.map(([wx, wy]) => worldPtToSphere(wx, wy));
    const c = worldPtToSphere(lk.cx, lk.cy);
    return { pts, centerX: c.x, centerY: c.y, centerZ: c.z, isMajor: lk.isMajor };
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

  // Pre-compute real-world grouped regions for over-split countries (MKD 8, SVN 12, MLT 5, AZE 14, etc.)
  const groupedCores = new Set<string>();
  const groupedRegions: GlobeGroupedRegion[] = [];
  const groupedRegionByProvId = new Map<number, GlobeGroupedRegion>();
  const rawByCore: Record<string, typeof rawProvs> = {};
  for (let i = 0; i < rawProvs.length; i++) {
    const p = rawProvs[i];
    if (p && OVER_SPLIT_ADMIN_SPECS[p.core]) {
      (rawByCore[p.core] ||= []).push(p);
    }
  }
  for (const [iso, coreProvs] of Object.entries(rawByCore)) {
    const summary = partitionProvsIntoRealRegions(iso, coreProvs);
    if (!summary.isGrouped) continue;
    groupedCores.add(iso);
    for (const r of summary.regions) {
      const cLL = worldToLonLat(r.cx, r.cy);
      const cSP = makeSpherePoint(cLL.lonDeg, cLL.latDeg);
      const gg: GlobeGroupedRegion = {
        key: r.key,
        core: iso,
        nameTR: r.nameTR,
        nameEN: r.nameEN,
        isCapital: r.isCapital,
        provIds: r.provIds,
        centerLonRad: cSP.lonRad,
        centerLatRad: cSP.latRad,
        centerX: cSP.x,
        centerY: cSP.y,
        centerZ: cSP.z,
      };
      groupedRegions.push(gg);
      for (const pid of r.provIds) {
        groupedRegionByProvId.set(pid, gg);
      }
    }
  }

  // Build exact topological border arcs across ALL 3,556 provinces:
  // 1) Exact 0.01px edge deduplication pairs shared borders
  // 2) Outward normal probe resolves T-junction borders (e.g. landlocked MKD's 70 edges)
  // 3) Contiguous edges sharing the same (p1, p2) pair are chained into smooth polylines
  type RawEdge = {
    ax: number;
    ay: number;
    bx: number;
    by: number;
    ka: string;
    kb: string;
    p1: number;
    p2: number;
    c1: string;
    c2: string;
  };
  const q100 = (x: number, y: number) => `${Math.round(x * 100)}_${Math.round(y * 100)}`;
  const edgeMap = new Map<string, RawEdge>();
  const spherePtMemo = new Map<string, SpherePoint>();
  const getSP = (k: string, wx: number, wy: number): SpherePoint => {
    let sp = spherePtMemo.get(k);
    if (!sp) {
      sp = worldPtToSphere(wx, wy);
      spherePtMemo.set(k, sp);
    }
    return sp;
  };

  for (let i = 0; i < provinces.length; i++) {
    const p = provinces[i];
    const poly = p.rawRing;
    const n = poly.length;
    for (let k = 0; k < n; k++) {
      const a = poly[k];
      const b = poly[(k + 1) % n];
      const ka = q100(a[0], a[1]);
      const kb = q100(b[0], b[1]);
      if (ka === kb) continue;
      const ek = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const ex = edgeMap.get(ek);
      if (!ex) {
        edgeMap.set(ek, {
          ax: a[0],
          ay: a[1],
          bx: b[0],
          by: b[1],
          ka,
          kb,
          p1: p.id,
          p2: -1,
          c1: p.core,
          c2: '',
        });
      } else if (ex.p1 !== p.id && ex.p2 === -1) {
        ex.p2 = p.id;
        ex.c2 = p.core;
      }
    }
  }

  // Resolve T-junction / slightly un-snapped shared borders via outward normal probe
  for (const e of edgeMap.values()) {
    if (e.p2 !== -1) continue;
    const p1 = provinceById.get(e.p1);
    if (!p1) continue;
    const dx = e.bx - e.ax;
    const dy = e.by - e.ay;
    const len = Math.hypot(dx, dy);
    if (len < 0.03) continue;
    const mx = (e.ax + e.bx) * 0.5;
    const my = (e.ay + e.by) * 0.5;
    let nx = -dy / len;
    let ny = dx / len;
    const probe = groupedCores.has(e.c1)
      ? Math.min(1.05, Math.max(0.14, len * 0.42))
      : Math.min(0.45, Math.max(0.08, len * 0.28));
    let qx = mx + nx * probe;
    let qy = my + ny * probe;
    if (pointInRingXYFast(qx, qy, p1.rawRing)) {
      nx = -nx;
      ny = -ny;
      qx = mx + nx * probe;
      qy = my + ny * probe;
      if (pointInRingXYFast(qx, qy, p1.rawRing)) continue;
    }
    const bucket = provGrid.get(cellKey(Math.floor(qx / CELL), Math.floor(qy / CELL)));
    if (!bucket) continue;
    for (let bi = 0; bi < bucket.length; bi++) {
      const cand = bucket[bi];
      if (cand.id === e.p1) continue;
      const [bx1, by1, bx2, by2] = cand.bbox;
      if (qx < bx1 || qx > bx2 || qy < by1 || qy > by2) continue;
      if (pointInRingXYFast(qx, qy, cand.rawRing)) {
        e.p2 = cand.id;
        e.c2 = cand.core;
        break;
      }
    }
  }

  // Group edges by canonical unordered (p1, p2) pair and chain into polylines
  const pairGroups = new Map<string, RawEdge[]>();
  for (const e of edgeMap.values()) {
    let a = e.p1;
    let b = e.p2;
    let c1 = e.c1;
    let c2 = e.c2;
    if (b !== -1 && b < a) {
      a = e.p2;
      b = e.p1;
      c1 = e.c2;
      c2 = e.c1;
    }
    e.p1 = a;
    e.p2 = b;
    e.c1 = c1;
    e.c2 = c2;
    const pk = `${a}:${b}`;
    let list = pairGroups.get(pk);
    if (!list) {
      list = [];
      pairGroups.set(pk, list);
    }
    list.push(e);
  }

  const borderArcs: GlobeBorderArc[] = [];
  for (const list of pairGroups.values()) {
    const first = list[0];
    const g1 = groupedRegionByProvId.get(first.p1);
    const g2 = first.p2 !== -1 ? groupedRegionByProvId.get(first.p2) : undefined;
    const sameGroup = Boolean(g1 && g2 && g1.key === g2.key);

    if (list.length === 1) {
      const spA = getSP(first.ka, first.ax, first.ay);
      const spB = getSP(first.kb, first.bx, first.by);
      const cap = computeSphericalCap([spA, spB]);
      borderArcs.push({
        pts: [spA, spB],
        p1: first.p1,
        p2: first.p2,
        c1: first.c1,
        c2: first.c2,
        sameGroup,
        cx: cap.cx,
        cy: cap.cy,
        cz: cap.cz,
        minDot: cap.minDot,
      });
      continue;
    }

    // Build adjacency by vertex key for polyline chaining
    const adj = new Map<string, number[]>();
    const spByKey = new Map<string, SpherePoint>();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!spByKey.has(e.ka)) spByKey.set(e.ka, getSP(e.ka, e.ax, e.ay));
      if (!spByKey.has(e.kb)) spByKey.set(e.kb, getSP(e.kb, e.bx, e.by));
      let la = adj.get(e.ka);
      if (!la) {
        la = [];
        adj.set(e.ka, la);
      }
      la.push(i);
      let lb = adj.get(e.kb);
      if (!lb) {
        lb = [];
        adj.set(e.kb, lb);
      }
      lb.push(i);
    }

    const used = new Uint8Array(list.length);
    for (let startIdx = 0; startIdx < list.length; startIdx++) {
      if (used[startIdx]) continue;
      // Prefer starting from a degree-1 endpoint so open chains trace end-to-end
      let seedIdx = startIdx;
      const e0 = list[startIdx];
      let startKey = e0.ka;
      if ((adj.get(e0.kb)?.length || 0) === 1) {
        startKey = e0.kb;
      }

      used[seedIdx] = 1;
      const chain: SpherePoint[] = [];
      let curKey = startKey === e0.ka ? e0.kb : e0.ka;
      chain.push(spByKey.get(startKey)!);
      chain.push(spByKey.get(curKey)!);

      // Extend forward
      while (true) {
        const inc = adj.get(curKey);
        if (!inc) break;
        let nextEdge = -1;
        for (let k = 0; k < inc.length; k++) {
          if (!used[inc[k]]) {
            nextEdge = inc[k];
            break;
          }
        }
        if (nextEdge === -1) break;
        used[nextEdge] = 1;
        const ne = list[nextEdge];
        curKey = ne.ka === curKey ? ne.kb : ne.ka;
        chain.push(spByKey.get(curKey)!);
      }

      // Extend backward if we began mid-chain
      let backKey = startKey;
      const backPts: SpherePoint[] = [];
      while (true) {
        const inc = adj.get(backKey);
        if (!inc) break;
        let nextEdge = -1;
        for (let k = 0; k < inc.length; k++) {
          if (!used[inc[k]]) {
            nextEdge = inc[k];
            break;
          }
        }
        if (nextEdge === -1) break;
        used[nextEdge] = 1;
        const ne = list[nextEdge];
        backKey = ne.ka === backKey ? ne.kb : ne.ka;
        backPts.push(spByKey.get(backKey)!);
      }

      const fullPts = backPts.length > 0 ? backPts.reverse().concat(chain) : chain;
      // Split very long coastline arcs (> 160 pts) for tighter spherical bounding-cap culling
      const CHUNK = 160;
      for (let off = 0; off < fullPts.length - 1; off += CHUNK - 1) {
        const slice = fullPts.slice(off, Math.min(fullPts.length, off + CHUNK));
        if (slice.length < 2) continue;
        const cap = computeSphericalCap(slice);
        borderArcs.push({
          pts: slice,
          p1: first.p1,
          p2: first.p2,
          c1: first.c1,
          c2: first.c2,
          sameGroup,
          cx: cap.cx,
          cy: cap.cy,
          cz: cap.cz,
          minDot: cap.minDot,
        });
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
    borderArcs,
    antarcticaRing,
    antarcticaBases,
    straitMarkers,
    lakes,
    rivers,
    canals,
    stars: makeStars(200),
    oceanWaves: makeOceanWaves(280),
  };
}

/** Reusable scratch buffers eliminate per-frame array allocations during clipping. */
const _projX = new Float64Array(8192);
const _projY = new Float64Array(8192);
const _projZ = new Float64Array(8192);
const _clipX = new Float64Array(8192);
const _clipY = new Float64Array(8192);
const _clipIsLimb = new Uint8Array(8192);

/**
 * Projects a ring using the orthonormal camera basis and clips it cleanly to z >= 0 (front hemisphere).
 * Zero heap allocations per ring.
 */
function traceFrontRing(
  ctx: CanvasRenderingContext2D,
  ring: SpherePoint[],
  rx: number,
  ry: number,
  rz: number,
  ux: number,
  uy: number,
  uz: number,
  fx: number,
  fy: number,
  fz: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const n = ring.length;
  if (n < 3 || n > 8000) return false;

  let anyFront = false;
  let allFront = true;
  for (let i = 0; i < n; i++) {
    const sp = ring[i];
    const vz = sp.x * fx + sp.y * fy + sp.z * fz;
    const vx = sp.x * rx + sp.y * ry + sp.z * rz;
    const vy = sp.x * ux + sp.y * uy + sp.z * uz;
    _projX[i] = vx;
    _projY[i] = vy;
    _projZ[i] = vz;
    if (vz >= 0) anyFront = true;
    else allFront = false;
  }
  if (!anyFront) return false;

  if (allFront) {
    ctx.moveTo(cx + _projX[0] * radius, cy - _projY[0] * radius);
    for (let i = 1; i < n; i++) {
      ctx.lineTo(cx + _projX[i] * radius, cy - _projY[i] * radius);
    }
    ctx.closePath();
    return true;
  }

  // Front-hemisphere Sutherland–Hodgman clip against z = 0 with spherical limb-arc tracing
  let outLen = 0;
  let px = _projX[n - 1];
  let py = _projY[n - 1];
  let pz = _projZ[n - 1];
  let prevIn = pz >= 0;

  for (let i = 0; i < n; i++) {
    const qx = _projX[i];
    const qy = _projY[i];
    const qz = _projZ[i];
    const currIn = qz >= 0;
    if (currIn !== prevIn) {
      const denom = pz - qz;
      const t = Math.abs(denom) > 1e-8 ? pz / denom : 0.5;
      const ix = px + t * (qx - px);
      const iy = py + t * (qy - py);
      const len = Math.hypot(ix, iy) || 1;
      _clipX[outLen] = ix / len;
      _clipY[outLen] = iy / len;
      _clipIsLimb[outLen] = currIn ? 2 : 1; // 1 = exit to back, 2 = re-enter from back
      outLen++;
    }
    if (currIn) {
      _clipX[outLen] = qx;
      _clipY[outLen] = qy;
      _clipIsLimb[outLen] = 0;
      outLen++;
    }
    px = qx;
    py = qy;
    pz = qz;
    prevIn = currIn;
  }
  if (outLen < 3) return false;

  ctx.moveTo(cx + _clipX[0] * radius, cy - _clipY[0] * radius);
  for (let i = 1; i <= outLen; i++) {
    const idx = i % outLen;
    const prevIdx = i - 1;
    const ax = _clipX[prevIdx];
    const ay = _clipY[prevIdx];
    const bx = _clipX[idx];
    const by = _clipY[idx];

    // Walk along the unit-circle horizon limb when crossing between exit (1) and re-enter (2)
    if (_clipIsLimb[prevIdx] === 1 && _clipIsLimb[idx] === 2) {
      const a0 = Math.atan2(ay, ax);
      const a1 = Math.atan2(by, bx);
      let dAng = a1 - a0;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      const absAng = Math.abs(dAng);
      if (absAng > 0.06) {
        const steps = Math.min(28, Math.max(2, Math.ceil(absAng / 0.1)));
        for (let s = 1; s < steps; s++) {
          const ang = a0 + (dAng * s) / steps;
          ctx.lineTo(cx + Math.cos(ang) * radius, cy - Math.sin(ang) * radius);
        }
      }
    }
    if (i < outLen) {
      ctx.lineTo(cx + bx * radius, cy - by * radius);
    }
  }
  ctx.closePath();
  return true;
}

/**
 * Exact segment-level front-hemisphere polyline tracer for border arcs.
 * Interpolates z = 0 horizon crossings onto the unit circle and NEVER draws fake limb chords.
 */
function traceFrontPolyline(
  ctx: CanvasRenderingContext2D,
  pts: SpherePoint[],
  rx: number,
  ry: number,
  rz: number,
  ux: number,
  uy: number,
  uz: number,
  fx: number,
  fy: number,
  fz: number,
  cx: number,
  cy: number,
  radius: number,
  closed = false
): boolean {
  const n = pts.length;
  if (n < 2) return false;
  let drew = false;
  const p0 = pts[0];
  let px = p0.x * rx + p0.y * ry + p0.z * rz;
  let py = p0.x * ux + p0.y * uy + p0.z * uz;
  let pz = p0.x * fx + p0.y * fy + p0.z * fz;
  let penDown = false;
  const limit = closed ? n : n - 1;
  for (let i = 0; i < limit; i++) {
    const q = pts[(i + 1) % n];
    const qx = q.x * rx + q.y * ry + q.z * rz;
    const qy = q.x * ux + q.y * uy + q.z * uz;
    const qz = q.x * fx + q.y * fy + q.z * fz;
    const pIn = pz >= 0;
    const qIn = qz >= 0;
    if (pIn && qIn) {
      if (!penDown) {
        ctx.moveTo(cx + px * radius, cy - py * radius);
        penDown = true;
      }
      ctx.lineTo(cx + qx * radius, cy - qy * radius);
      drew = true;
    } else if (pIn && !qIn) {
      const denom = pz - qz;
      const t = Math.abs(denom) > 1e-8 ? pz / denom : 0.5;
      const ix = px + t * (qx - px);
      const iy = py + t * (qy - py);
      const len = Math.hypot(ix, iy) || 1;
      if (!penDown) ctx.moveTo(cx + px * radius, cy - py * radius);
      ctx.lineTo(cx + (ix / len) * radius, cy - (iy / len) * radius);
      penDown = false;
      drew = true;
    } else if (!pIn && qIn) {
      const denom = pz - qz;
      const t = Math.abs(denom) > 1e-8 ? pz / denom : 0.5;
      const ix = px + t * (qx - px);
      const iy = py + t * (qy - py);
      const len = Math.hypot(ix, iy) || 1;
      ctx.moveTo(cx + (ix / len) * radius, cy - (iy / len) * radius);
      ctx.lineTo(cx + qx * radius, cy - qy * radius);
      penDown = true;
      drew = true;
    } else {
      penDown = false;
    }
    px = qx;
    py = qy;
    pz = qz;
  }
  return drew;
}

function unitGlyph(unitType: UnitType): string {
  if (isNavalUnit(unitType)) return '⚓';
  if (isAirUnit(unitType) || unitType === 'paratrooper') return '✈';
  if (unitType === 'armor' || unitType === 'mechanized') return '■';
  if (unitType === 'artillery') return '◎';
  if (unitType === 'militia') return '◆';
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
  isDragging?: boolean;
  wavePhase?: number;
  showWaves?: boolean;
  selectedCountryId: string | null;
  selectedProvinceId?: number | null;
  selectedArmyIds?: string[];
  hoveredIso3: string | null;
  hoveredProvinceId?: number | null;
  foreignUnitVisibility?: GameSettings['foreignUnitVisibility'];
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
    isDragging = false,
    wavePhase = 0,
    showWaves = true,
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
  const sinLon = Math.sin(centerLonRad);
  const cosLon = Math.cos(centerLonRad);
  const sinLat = Math.sin(centerLatRad);
  const cosLat = Math.cos(centerLatRad);

  // Orthonormal camera basis (computed ONCE per frame — zero trig inside vertex loops!)
  const fx = cosLat * sinLon; // forward (toward viewer)
  const fy = sinLat;
  const fz = cosLat * cosLon;
  const rx = cosLon; // right
  const ry = 0;
  const rz = -sinLon;
  const ux = -sinLat * sinLon; // up
  const uy = cosLat;
  const uz = -sinLat * cosLon;

  const showProvinces = zoom >= 1.0 && !(isDragging && zoom < 1.3);
  const showProvLabels = zoom >= 10.0 && !isDragging;
  const showProvSubInfo = zoom >= 11.2 && !isDragging;
  const showRivers = zoom >= 2.4 && !isDragging;
  const showCanals = zoom >= 2.8 && !isDragging;
  const showStraits = zoom >= 3.2 && !isDragging;
  const showBuildingBadges = zoom >= 11.5 && !isDragging;
  const showCapitalDots = zoom >= 10.0 && !isDragging;
  const showAntarcticBases = zoom >= 5.0 && !isDragging;
  const showFullArmyCounters = zoom >= 2.6;
  const playerIso = state.playerCountryId;
  const selArmySet = selectedArmyIds.length > 0 ? new Set(selectedArmyIds) : null;
  const isHugeRadius = radius > Math.max(cw, ch) * 0.6;
  const frustumMargin = 140 * effDpr;

  const projectXY = (wx: number, wy: number): [number, number, number] => {
    const sp = worldPtToSphere(wx, wy);
    const vz = sp.x * fx + sp.y * fy + sp.z * fz;
    const vx = sp.x * rx + sp.y * ry + sp.z * rz;
    const vy = sp.x * ux + sp.y * uy + sp.z * uz;
    return [cx + vx * radius, cy - vy * radius, vz];
  };

  // 1. Deep Orbital Space Backdrop with subtle Milky-Way warmth/cool tint
  const spaceGrad = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, Math.max(cw, ch) * 0.82);
  spaceGrad.addColorStop(0, '#0a1930');
  spaceGrad.addColorStop(0.5, '#040c1a');
  spaceGrad.addColorStop(1, '#02050c');
  ctx.fillStyle = spaceGrad;
  ctx.fillRect(0, 0, cw, ch);

  // Subtle cosmic dust glow band (only when outer space visible)
  if (zoom < 2.2) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - (zoom - 1.0) / 1.2) * 0.22;
    const nebula = ctx.createLinearGradient(0, ch * 0.15, cw, ch * 0.85);
    nebula.addColorStop(0, 'rgba(56, 189, 248, 0)');
    nebula.addColorStop(0.42, 'rgba(30, 64, 175, 0.35)');
    nebula.addColorStop(0.58, 'rgba(14, 116, 144, 0.22)');
    nebula.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  // 2. Crisp Starfield
  if (radius < Math.max(cw, ch) * 1.15) {
    const r2Skip = radius * radius * 1.02;
    for (let i = 0; i < cache.stars.length; i++) {
      const st = cache.stars[i];
      const sx = st.x * cw;
      const sy = st.y * ch;
      const dx = sx - cx;
      const dy = sy - cy;
      if (dx * dx + dy * dy < r2Skip) continue;
      ctx.globalAlpha = st.a;
      ctx.fillStyle = st.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, st.r * effDpr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 3. Multi-stop Fresnel Atmospheric Halo
  if (zoom < 4.5) {
    const atmoAlpha = Math.max(0, 1 - (zoom - 1.4) / 3.1);
    const atmoGrad = ctx.createRadialGradient(cx, cy, radius * 0.94, cx, cy, radius * 1.16);
    atmoGrad.addColorStop(0, `rgba(125, 211, 252, ${(0.34 * atmoAlpha).toFixed(3)})`);
    atmoGrad.addColorStop(0.32, `rgba(56, 189, 248, ${(0.18 * atmoAlpha).toFixed(3)})`);
    atmoGrad.addColorStop(0.68, `rgba(30, 64, 175, ${(0.07 * atmoAlpha).toFixed(3)})`);
    atmoGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clip surface layers tightly to globe sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // 4. Ocean Bathymetry & Soft Solar Lighting
  const oceanGrad = ctx.createRadialGradient(
    cx - radius * 0.34,
    cy - radius * 0.28,
    radius * 0.05,
    cx,
    cy,
    radius * 1.06
  );
  oceanGrad.addColorStop(0, '#194d7d');
  oceanGrad.addColorStop(0.38, '#103459');
  oceanGrad.addColorStop(0.76, '#0a2038');
  oceanGrad.addColorStop(1, '#040d1d');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 4b. Animated 3D Ocean Swells & Wave Crests (batched paths for smooth 60 FPS)
  if (showWaves && !isDragging) {
    const t = wavePhase;
    ctx.save();
    ctx.lineCap = 'round';
    // Soft drifting oceanic specular current bands (coarse longitude step for low CPU)
    ctx.beginPath();
    ctx.strokeStyle = `rgba(125, 211, 252, ${(0.032 + 0.018 * Math.sin(t * 0.7)).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, (1.4 + Math.min(2.0, zoom * 0.38)) * effDpr);
    for (let band = 0; band < 3; band++) {
      const bandLat = -32 + band * 32 + Math.sin(t * 0.4 + band * 1.7) * 2.2;
      const latRad = bandLat * DEG2RAD;
      const cosB = Math.cos(latRad);
      const sinB = Math.sin(latRad);
      let started = false;
      for (let lon = -180; lon <= 180; lon += 16) {
        const lonRad = lon * DEG2RAD;
        const wobLat = Math.sin(lonRad * 4 + t * 1.05 + band * 2.1) * 0.02;
        const sx0 = cosB * Math.sin(lonRad);
        const sy0 = sinB + wobLat;
        const sz0 = cosB * Math.cos(lonRad);
        const vz = sx0 * fx + sy0 * fy + sz0 * fz;
        if (vz > 0.1) {
          const px = cx + (sx0 * rx + sy0 * ry + sz0 * rz) * radius;
          const py = cy - (sx0 * ux + sy0 * uy + sz0 * uz) * radius;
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
    }
    ctx.stroke();

    // Batched wave crests & sun glints (2 draw calls instead of 280!)
    const waveLenScale = Math.min(2.0, Math.max(0.75, 0.55 + zoom * 0.32)) * effDpr;
    ctx.lineWidth = Math.max(0.75, 1.0 * effDpr);
    const maxWaves = Math.min(cache.oceanWaves.length, zoom < 1.3 ? 110 : 180);

    for (let pass = 0; pass < 2; pass++) {
      const isGlintPass = pass === 1;
      ctx.beginPath();
      ctx.strokeStyle = isGlintPass
        ? 'rgba(186, 230, 253, 0.17)'
        : 'rgba(125, 211, 252, 0.11)';
      for (let i = 0; i < maxWaves; i++) {
        const w = cache.oceanWaves[i];
        if (w.isGlint !== isGlintPass) continue;
        const vz = w.x * fx + w.y * fy + w.z * fz;
        if (vz < 0.2) continue;
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.45 + w.phase);
        if (pulse < 0.3) continue;

        const baseX = cx + (w.x * rx + w.y * ry + w.z * rz) * radius;
        const baseY = cy - (w.x * ux + w.y * uy + w.z * uz) * radius;
        if (baseX < -30 || baseX > cw + 30 || baseY < -30 || baseY > ch + 30) continue;

        const driftX = Math.sin(t * 1.05 + w.phase) * 3.4 * waveLenScale;
        const driftY = Math.cos(t * 0.8 + w.phase) * 0.7 * waveLenScale;
        const px = baseX + driftX;
        const py = baseY + driftY;
        const hw = (isGlintPass ? 4.2 : 6.4) * w.size * waveLenScale * (0.5 + 0.5 * vz);
        const crestH = (1.4 + pulse * 0.9) * w.amp * waveLenScale * 0.68;

        ctx.moveTo(px - hw, py);
        ctx.quadraticCurveTo(px - hw * 0.48, py - crestH, px, py);
        ctx.quadraticCurveTo(px + hw * 0.48, py + crestH * 0.6, px + hw, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Refined Cartographic Graticule
  const gratStep = zoom >= 4.0 ? 10 : zoom >= 2.0 ? 15 : 30;
  ctx.strokeStyle = zoom >= 3.5 ? 'rgba(148, 163, 184, 0.06)' : 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = Math.max(0.55, 0.65 * effDpr);
  for (let lat = -60; lat <= 60; lat += gratStep) {
    const latRad = lat * DEG2RAD;
    const cosL = Math.cos(latRad);
    const sinL = Math.sin(latRad);
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 6) {
      const lonRad = lon * DEG2RAD;
      const sx0 = cosL * Math.sin(lonRad);
      const sy0 = sinL;
      const sz0 = cosL * Math.cos(lonRad);
      const vz = sx0 * fx + sy0 * fy + sz0 * fz;
      if (vz >= 0) {
        const px = cx + (sx0 * rx + sy0 * ry + sz0 * rz) * radius;
        const py = cy - (sx0 * ux + sy0 * uy + sz0 * uz) * radius;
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
    if (lat === 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.stroke();
    }
  }
  for (let lon = -180; lon < 180; lon += gratStep) {
    const lonRad = lon * DEG2RAD;
    const sL = Math.sin(lonRad);
    const cL = Math.cos(lonRad);
    ctx.beginPath();
    let started = false;
    for (let lat = -84; lat <= 84; lat += 6) {
      const latRad = lat * DEG2RAD;
      const cosA = Math.cos(latRad);
      const sx0 = cosA * sL;
      const sy0 = Math.sin(latRad);
      const sz0 = cosA * cL;
      const vz = sx0 * fx + sy0 * fy + sz0 * fz;
      if (vz >= 0) {
        const px = cx + (sx0 * rx + sy0 * ry + sz0 * rz) * radius;
        const py = cy - (sx0 * ux + sy0 * uy + sz0 * uz) * radius;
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

  // 6. Country Landmass Fills (per-ring spherical cap culling ensures overseas territories like FRA/GBR/USA never vanish)
  const borderLineW = Math.max(0.95, Math.min(2.6, 0.95 * effDpr * (0.8 + Math.min(zoom, 6) * 0.2)));
  for (let i = 0; i < cache.entries.length; i++) {
    const c = cache.entries[i];
    ctx.beginPath();
    let hasPath = false;
    for (let r = 0; r < c.rings.length; r++) {
      const rg = c.rings[r];
      // Check individual ring visibility via exact spherical cap bound
      const rDot = rg.cx * fx + rg.cy * fy + rg.cz * fz;
      const sinCap = Math.sqrt(Math.max(0, 1 - rg.minDot * rg.minDot));
      if (rg.minDot > 0 && rDot < -sinCap - 0.04) continue;
      if (traceFrontRing(ctx, rg.pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius)) {
        hasPath = true;
      }
    }
    if (!hasPath) continue;

    // Subtle coastal bathymetry halo around continents
    if (!isDragging && zoom < 3.6 && c.areaScore > 300) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = Math.max(2.0, 2.8 * effDpr);
      ctx.stroke();
    }

    ctx.fillStyle = dominantFillByCore[c.iso3] || state.countries[c.iso3]?.color || '#1e293b';
    ctx.fill();

    if (c.iso3 === hoveredIso3 && c.iso3 !== selectedCountryId && !showProvinces) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
    }
  }

  // 6b. Province fills (ownership/occupation/hover/selection ONLY — borders drawn cleanly via topological borderArcs!)
  const provBorderAlpha = zoom >= 3.5 ? 0.52 : zoom >= 2.2 ? 0.42 : zoom >= 1.4 ? 0.34 : 0.24;
  const provBorderW = Math.max(0.45, Math.min(1.2, 0.5 * effDpr * (0.7 + Math.min(zoom, 6) * 0.14)));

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
    const cvz = p.centerX * fx + p.centerY * fy + p.centerZ * fz;
    const pSinCap = Math.sqrt(Math.max(0, 1 - p.ringMinDot * p.ringMinDot));
    if (p.ringMinDot > 0 && cvz < -pSinCap - 0.04) continue;

    const liveProv = state.provinces[p.id];
    const owner = liveProv?.owner || p.core;
    const occupier = liveProv?.occupiedBy || null;
    const isSelProv = p.id === selectedProvinceId;
    const isHovProv = p.id === hoveredProvinceId;
    const ownerChanged = owner !== p.core;

    const isGroupedProv = cache.groupedCores.has(p.core);
    const provGroup = isGroupedProv ? cache.groupedRegionByProvId.get(p.id) || null : null;
    const isSelRegion = Boolean(selectedGroup && provGroup && selectedGroup.key === provGroup.key);
    const isHovRegion = Boolean(hoveredGroup && provGroup && hoveredGroup.key === provGroup.key);

    const scx = cx + (p.centerX * rx + p.centerY * ry + p.centerZ * rz) * radius;
    const scy = cy - (p.centerX * ux + p.centerY * uy + p.centerZ * uz) * radius;
    const inScreen =
      !isHugeRadius || (scx >= -frustumMargin && scx <= cw + frustumMargin && scy >= -frustumMargin && scy <= ch + frustumMargin);

    const needsFill = ownerChanged || Boolean(occupier && occupier !== owner) || isSelProv || isHovProv || isSelRegion || isHovRegion;
    if (needsFill && (inScreen || p.areaScore >= 1800)) {
      ctx.beginPath();
      if (traceFrontRing(ctx, p.ring, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius)) {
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
        } else if (isHovProv || isHovRegion) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.fill();
        }
      }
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

    if (!isGroupedProv && (isSelProv || isHovProv || showProvLabels) && cvz > 0.16 && scx >= 10 && scx <= cw - 10 && scy >= 10 && scy <= ch - 10) {
      const isCap = Boolean(liveProv?.isCapital ?? p.isCapital);
      const isMine = owner === playerIso;
      const shouldInclude = isSelProv || isHovProv || showProvLabels;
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

  // 6b1. Real-world grouped region labels for over-split countries (MKD 8, SVN 12, MLT 5, AZE 14, etc.)
  if (cache.groupedRegions.length > 0) {
    for (let i = 0; i < cache.groupedRegions.length; i++) {
      const gr = cache.groupedRegions[i];
      const isSel = Boolean(selectedGroup && selectedGroup.key === gr.key);
      const isHov = Boolean(hoveredGroup && hoveredGroup.key === gr.key);
      if (!isSel && !isHov && !showProvLabels) continue;
      const cvz = gr.centerX * fx + gr.centerY * fy + gr.centerZ * fz;
      if (cvz < 0.16) continue;
      const scx = cx + (gr.centerX * rx + gr.centerY * ry + gr.centerZ * rz) * radius;
      const scy = cy - (gr.centerX * ux + gr.centerY * uy + gr.centerZ * uz) * radius;
      if (scx < 10 || scx > cw - 10 || scy < 10 || scy > ch - 10) continue;
      const isMine = gr.core === playerIso;
      let totalPop = 0;
      let loySum = 0;
      let loyCnt = 0;
      let primaryRes = 'food';
      for (let j = 0; j < gr.provIds.length; j++) {
        const lp = state.provinces[gr.provIds[j]];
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

  // 6b2. Render dynamically injected special-state provinces (TRNC, Taiwan, Kosovo, Abkhazia, etc.) with exact spherical clipping
  for (const pidKey in state.provinces) {
    const pid = Number(pidKey);
    if (pid < 4000) continue;
    const liveP = state.provinces[pid];
    if (!liveP || !Array.isArray(liveP.poly) || liveP.poly.length < 3) continue;
    const isSelProv = liveP.id === selectedProvinceId;
    const isHovProv = liveP.id === hoveredProvinceId;
    const [scx, scy, cvz] = projectXY(liveP.cx, liveP.cy);
    if (cvz < -0.15 || (isHugeRadius && (scx < -frustumMargin || scx > cw + frustumMargin || scy < -frustumMargin || scy > ch + frustumMargin))) continue;

    const spPts = liveP.poly.map(([wx, wy]) => worldPtToSphere(wx, wy));
    ctx.beginPath();
    if (traceFrontRing(ctx, spPts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius)) {
      ctx.fillStyle = dominantFillByCore[liveP.owner] || '#1c2536';
      ctx.fill();
      if (isSelProv) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
        ctx.fill();
      } else if (isHovProv) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fill();
      }
    }
    ctx.beginPath();
    if (traceFrontPolyline(ctx, spPts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius, true)) {
      ctx.strokeStyle = isSelProv
        ? '#fbbf24'
        : isHovProv
        ? '#e2e8f0'
        : liveP.owner === playerIso
        ? 'rgba(56, 189, 248, 0.85)'
        : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = isSelProv ? Math.max(1.6, 2.0 * effDpr) : Math.max(0.55, borderLineW * 0.78);
      ctx.stroke();
    }

    if ((isSelProv || isHovProv || showProvLabels) && cvz > 0.16) {
      visibleProvLabels.push({
        x: scx,
        y: scy,
        name: cleanProvName(liveP.name),
        subInfo: isSelProv || isHovProv || showProvSubInfo ? fmtProvInfoSub(liveP, lang) : '',
        isSelected: isSelProv,
        isHovered: isHovProv,
        isCapital: Boolean(liveP.isCapital),
        isMine: liveP.owner === playerIso,
        areaScore: 45,
        vz: cvz,
      });
    }
  }

  // 6b3. TOPOLOGICAL BORDER ENGINE (Zero double strokes, zero misaligned seams, zero horizon limb chords!)
  // Pass 1: Internal province / real-region borders
  // Pass 2: True coastlines
  // Pass 3: Live international borders (ownerA !== ownerB)
  // Pass 4: Highlighted Player / Selected Country / Selected Province perimeter
  const enemySet = new Set<string>();
  for (const w of Object.values(state.wars)) {
    if (w.attackers.includes(playerIso)) for (const id of w.defenders) enemySet.add(id);
    if (w.defenders.includes(playerIso)) for (const id of w.attackers) enemySet.add(id);
  }

  const arcs = cache.borderArcs;
  const provBorderArcs: GlobeBorderArc[] = [];
  const coastArcs: GlobeBorderArc[] = [];
  const intlArcs: GlobeBorderArc[] = [];
  const selCountryArcs: GlobeBorderArc[] = [];
  const playerCountryArcs: GlobeBorderArc[] = [];
  const enemyCountryArcs: GlobeBorderArc[] = [];
  const hovProvArcs: GlobeBorderArc[] = [];
  const selProvArcs: GlobeBorderArc[] = [];

  for (let i = 0; i < arcs.length; i++) {
    const arc = arcs[i];
    const dot = arc.cx * fx + arc.cy * fy + arc.cz * fz;
    const sinCap = Math.sqrt(Math.max(0, 1 - arc.minDot * arc.minDot));
    if (arc.minDot > 0 && dot < -sinCap - 0.04) continue;

    const p1Live = state.provinces[arc.p1];
    const o1 = p1Live?.owner || arc.c1;

    if (arc.p2 === -1) {
      coastArcs.push(arc);
      if (selectedCountryId && o1 === selectedCountryId) selCountryArcs.push(arc);
      else if (playerIso && o1 === playerIso) playerCountryArcs.push(arc);
      else if (enemySet.has(o1)) enemyCountryArcs.push(arc);
    } else {
      const p2Live = state.provinces[arc.p2];
      const o2 = p2Live?.owner || arc.c2;
      if (o1 !== o2) {
        intlArcs.push(arc);
        if (selectedCountryId && (o1 === selectedCountryId || o2 === selectedCountryId)) {
          selCountryArcs.push(arc);
        } else if (playerIso && (o1 === playerIso || o2 === playerIso)) {
          playerCountryArcs.push(arc);
        } else if (enemySet.has(o1) || enemySet.has(o2)) {
          enemyCountryArcs.push(arc);
        }
      } else if (showProvinces && !arc.sameGroup && !(isDragging && zoom < 1.35)) {
        provBorderArcs.push(arc);
      }
    }

    if (selectedProvinceId != null) {
      if (selectedGroup) {
        const g1 = cache.groupedRegionByProvId.get(arc.p1);
        const g2 = arc.p2 !== -1 ? cache.groupedRegionByProvId.get(arc.p2) : undefined;
        const m1 = g1?.key === selectedGroup.key;
        const m2 = g2?.key === selectedGroup.key;
        if (m1 !== m2) selProvArcs.push(arc);
      } else if (arc.p1 === selectedProvinceId || arc.p2 === selectedProvinceId) {
        selProvArcs.push(arc);
      }
    }
    if (hoveredProvinceId != null) {
      if (hoveredGroup) {
        const g1 = cache.groupedRegionByProvId.get(arc.p1);
        const g2 = arc.p2 !== -1 ? cache.groupedRegionByProvId.get(arc.p2) : undefined;
        const m1 = g1?.key === hoveredGroup.key;
        const m2 = g2?.key === hoveredGroup.key;
        if (m1 !== m2) hovProvArcs.push(arc);
      } else if (arc.p1 === hoveredProvinceId || arc.p2 === hoveredProvinceId) {
        hovProvArcs.push(arc);
      }
    }
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Pass 1: Internal province / real-region borders
  if (provBorderArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < provBorderArcs.length; i++) {
      traceFrontPolyline(ctx, provBorderArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = `rgba(2, 6, 23, ${provBorderAlpha})`;
    ctx.lineWidth = provBorderW;
    ctx.stroke();
  }

  // Pass 2: True coastlines
  if (coastArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < coastArcs.length; i++) {
      traceFrontPolyline(ctx, coastArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.lineWidth = Math.max(0.75, borderLineW * 0.92);
    ctx.stroke();
  }

  // Pass 3: Live international borders (ownerA !== ownerB)
  if (intlArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < intlArcs.length; i++) {
      traceFrontPolyline(ctx, intlArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.lineWidth = borderLineW * 1.28;
    ctx.stroke();
  }

  // Pass 4a: War-enemy country borders
  if (enemyCountryArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < enemyCountryArcs.length; i++) {
      traceFrontPolyline(ctx, enemyCountryArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.92)';
    ctx.lineWidth = borderLineW * 1.55;
    ctx.stroke();
  }

  // Pass 4b: Player country borders
  if (playerCountryArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < playerCountryArcs.length; i++) {
      traceFrontPolyline(ctx, playerCountryArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.94)';
    ctx.lineWidth = borderLineW * 1.65;
    ctx.stroke();
  }

  // Pass 4c: Selected country borders
  if (selCountryArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < selCountryArcs.length; i++) {
      traceFrontPolyline(ctx, selCountryArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.98)';
    ctx.lineWidth = borderLineW * 1.95;
    ctx.stroke();
  }

  // Pass 4d: Hovered & Selected province / real-region perimeter
  if (hovProvArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < hovProvArcs.length; i++) {
      traceFrontPolyline(ctx, hovProvArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = Math.max(1.05, 1.3 * effDpr);
    ctx.stroke();
  }
  if (selProvArcs.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < selProvArcs.length; i++) {
      traceFrontPolyline(ctx, selProvArcs[i].pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius);
    }
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(1.65, 2.2 * effDpr);
    ctx.stroke();
  }

  // 6c. Lakes directly on the 3D sphere
  for (let i = 0; i < cache.lakes.length; i++) {
    const lk = cache.lakes[i];
    if (!lk.isMajor && zoom < 2.2) continue;
    if (lk.centerX * fx + lk.centerY * fy + lk.centerZ * fz < -0.06) continue;
    ctx.beginPath();
    if (!traceFrontRing(ctx, lk.pts, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius)) continue;
    ctx.fillStyle = '#0e3a66';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = Math.max(0.55, 0.7 * effDpr);
    ctx.stroke();
  }

  // 6d. Rivers & Canals on the 3D sphere
  if (showRivers) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < cache.rivers.length; i++) {
      const rv = cache.rivers[i];
      if (!rv.isMajor && zoom < 2.5) continue;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < rv.pts.length; k++) {
        const sp = rv.pts[k];
        const vz = sp.x * fx + sp.y * fy + sp.z * fz;
        if (vz >= 0) {
          const px = cx + (sp.x * rx + sp.y * ry + sp.z * rz) * radius;
          const py = cy - (sp.x * ux + sp.y * uy + sp.z * uz) * radius;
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
      ctx.strokeStyle = rv.isMajor ? 'rgba(56, 189, 248, 0.58)' : 'rgba(56, 189, 248, 0.36)';
      ctx.lineWidth = Math.max(0.7, rv.width * 0.5 * effDpr * Math.min(2.2, zoom * 0.42));
      ctx.stroke();
    }
  }

  if (showCanals) {
    for (let i = 0; i < cache.canals.length; i++) {
      const cn = cache.canals[i];
      const def = cn.canalIndex !== undefined ? WORLD_CANALS[cn.canalIndex] : null;
      if (def && !getCanalAvailable(def, state.scenarioId, state.day)) continue;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < cn.pts.length; k++) {
        const sp = cn.pts[k];
        if (sp.x * fx + sp.y * fy + sp.z * fz >= 0) {
          const px = cx + (sp.x * rx + sp.y * ry + sp.z * rz) * radius;
          const py = cy - (sp.x * ux + sp.y * uy + sp.z * uz) * radius;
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
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
      ctx.lineWidth = Math.max(1.2, 1.5 * effDpr);
      ctx.stroke();
    }
  }

  // 6e. Antarctica ice shelf
  ctx.beginPath();
  if (traceFrontRing(ctx, cache.antarcticaRing, rx, ry, rz, ux, uy, uz, fx, fy, fz, cx, cy, radius)) {
    ctx.fillStyle = '#dce8f4';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 184, 214, 0.65)';
    ctx.lineWidth = Math.max(0.8, 1.0 * effDpr);
    ctx.stroke();
  }

  // 6f. Antarctic Research Bases (only shown when closely zoomed in)
  if (showAntarcticBases) {
    for (let i = 0; i < cache.antarcticaBases.length; i++) {
      const base = cache.antarcticaBases[i];
      const vz = base.x * fx + base.y * fy + base.z * fz;
      if (vz < 0.08) continue;
      const bx = cx + (base.x * rx + base.y * ry + base.z * rz) * radius;
      const by = cy - (base.x * ux + base.y * uy + base.z * uz) * radius;
      if (bx < -20 || bx > cw + 20 || by < -20 || by > ch + 20) continue;
      const isMine = base.countryIso3 === playerIso;
      const sz = (isMine ? 3.8 : 2.8) * effDpr;
      ctx.beginPath();
      ctx.arc(bx, by, sz, 0, Math.PI * 2);
      ctx.fillStyle = isMine ? '#f59e0b' : state.countries[base.countryIso3]?.color || '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(0.7, 0.85 * effDpr);
      ctx.stroke();
    }
  }

  // 6g. Strategic Straits markers
  if (showStraits) {
    for (let i = 0; i < cache.straitMarkers.length; i++) {
      const s = cache.straitMarkers[i];
      const vz = s.x * fx + s.y * fy + s.z * fz;
      if (vz < 0.12) continue;
      const sx = cx + (s.x * rx + s.y * ry + s.z * rz) * radius;
      const sy = cy - (s.x * ux + s.y * uy + s.z * uz) * radius;
      if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) continue;
      const stState = state.straitStates?.[s.id];
      const col =
        stState?.policy === 'closed' || stState?.blockadedByCountryId
          ? '#f43f5e'
          : stState?.policy === 'restricted' || stState?.policy === 'toll'
          ? '#fbbf24'
          : '#22d3ee';
      const r = 3.5 * effDpr;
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
      if (zoom >= 2.4 && !isDragging) {
        ctx.font = `600 ${Math.round(8.2 * effDpr)}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 2.2 * effDpr;
        ctx.strokeStyle = 'rgba(2,6,23,0.9)';
        const lbl = s.nameTR.length > 18 ? s.nameTR.split(' ')[0] : s.nameTR;
        ctx.strokeText(lbl, sx, sy + r * 1.45);
        ctx.fillStyle = col;
        ctx.fillText(lbl, sx, sy + r * 1.45);
      }
    }
  }

  // 6h. Province Capital Stars & Building Mini-Badges (hidden when zoomed out to keep globe spotless)
  if (showCapitalDots) {
    for (let i = 0; i < cache.provinces.length; i++) {
      const p = cache.provinces[i];
      if (cache.groupedCores.has(p.core) && !state.provinces[p.id]?.isCapital) continue;
      const liveProv = state.provinces[p.id];
      if (!Boolean(liveProv?.isCapital ?? p.isCapital)) continue;
      const vz = p.centerX * fx + p.centerY * fy + p.centerZ * fz;
      if (vz < 0.14) continue;
      const sx = cx + (p.centerX * rx + p.centerY * ry + p.centerZ * rz) * radius;
      const sy = cy - (p.centerX * ux + p.centerY * uy + p.centerZ * uz) * radius;
      if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) continue;
      const isMine = liveProv?.owner === playerIso;
      const r = (isMine ? 3.8 : 2.5) * effDpr;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = isMine ? '#fbbf24' : '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(0.75, 0.9 * effDpr);
      ctx.stroke();
    }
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

  // 7. Army Movement Arrows / Naval Sea Routes
  const visibleArmies: ArmyUnit[] = [];
  for (const id in state.armies) {
    const a = state.armies[id];
    if (a.manpower <= 0) continue;
    if (a.ownerId === playerIso || isUnitVisibleToPlayer(state, a, playerIso, foreignUnitVisibility)) {
      visibleArmies.push(a);
    }
  }

  for (let i = 0; i < visibleArmies.length; i++) {
    const a = visibleArmies[i];
    const isMine = a.ownerId === playerIso;
    const isSel = Boolean(selArmySet && selArmySet.has(a.id));
    if (!isMine && !isSel && !state.countries[playerIso]?.relations[a.ownerId]?.atWar && zoom < 2.1) continue;

    let fromPos: [number, number, number] | null = null;
    if (isNavalUnit(a.unitType)) {
      const wp = getNavalWorldPosition(a, state);
      fromPos = projectXY(wp.x, wp.y);
    } else {
      const pEntry = cache.provinceById.get(a.provinceId);
      const liveP = state.provinces[a.provinceId];
      if (pEntry) {
        const vz = pEntry.centerX * fx + pEntry.centerY * fy + pEntry.centerZ * fz;
        fromPos = [
          cx + (pEntry.centerX * rx + pEntry.centerY * ry + pEntry.centerZ * rz) * radius,
          cy - (pEntry.centerX * ux + pEntry.centerY * uy + pEntry.centerZ * uz) * radius,
          vz,
        ];
      } else if (liveP) {
        fromPos = projectXY(liveP.cx, liveP.cy);
      }
    }
    if (!fromPos || fromPos[2] < 0.05) continue;

    const targetWorldPts: Array<[number, number]> = [];
    if (isNavalUnit(a.unitType) && a.seaWaypoints && a.seaWaypoints.length > 0) {
      for (const wp of a.seaWaypoints) targetWorldPts.push([wp.x, wp.y]);
    } else if (a.targetSeaX != null && a.targetSeaY != null) {
      targetWorldPts.push([a.targetSeaX, a.targetSeaY]);
    } else if (a.targetProvinceId != null) {
      const destP = state.provinces[a.targetProvinceId];
      if (destP) targetWorldPts.push([destP.cx, destP.cy]);
      if (a.routeQueue) {
        for (const rpid of a.routeQueue) {
          const rp = state.provinces[rpid];
          if (rp) targetWorldPts.push([rp.cx, rp.cy]);
        }
      }
    }
    if (targetWorldPts.length === 0) continue;

    const projChain: [number, number, number][] = [fromPos];
    for (const [wx, wy] of targetWorldPts) projChain.push(projectXY(wx, wy));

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
    ctx.strokeStyle = isSel ? '#fbbf24' : isMine ? '#38bdf8' : 'rgba(244, 63, 94, 0.8)';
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

  // 8. Soft Orbital Specular & Inner Limb Shading for luxury 3D sphere depth
  const limbGrad = ctx.createRadialGradient(
    cx - radius * 0.28,
    cy - radius * 0.24,
    radius * 0.36,
    cx,
    cy,
    radius
  );
  limbGrad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  limbGrad.addColorStop(0.7, 'rgba(2, 6, 23, 0.03)');
  limbGrad.addColorStop(1, 'rgba(2, 6, 23, 0.44)');
  ctx.fillStyle = limbGrad;
  ctx.fillRect(0, 0, cw, ch);

  ctx.restore();

  // 9. Crisp Atmosphere Rim Ring
  if (radius < Math.max(cw, ch) * 1.1) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.46)';
    ctx.lineWidth = Math.max(1.2, 1.4 * effDpr);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 10. Country & Province / Region Labels (collision-avoided)
  const placedBoxes: Array<[number, number, number, number]> = [];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (zoom < 4.5) {
    const labelCandidates = cache.entries
      .filter((c) => c.iso3 === playerIso || c.iso3 === selectedCountryId || c.areaScore > (zoom >= 1.5 ? 1100 : 3200))
      .sort((a, b) => {
        const aPri = a.iso3 === playerIso || a.iso3 === selectedCountryId ? 1e9 : a.areaScore;
        const bPri = b.iso3 === playerIso || b.iso3 === selectedCountryId ? 1e9 : b.areaScore;
        return bPri - aPri;
      });

    for (let i = 0; i < labelCandidates.length; i++) {
      const c = labelCandidates[i];
      const vz = c.centerX * fx + c.centerY * fy + c.centerZ * fz;
      const isPriority = c.iso3 === playerIso || c.iso3 === selectedCountryId;
      if (vz < (isPriority ? 0.12 : 0.3)) continue;

      const country = state.countries[c.iso3];
      if (!country) continue;
      const rawName = (lang === 'en' ? country.nameEN : country.nameTR) || c.iso3;
      const label = rawName.length > 18 ? rawName.slice(0, 16) + '…' : rawName;
      const sx = cx + (c.centerX * rx + c.centerY * ry + c.centerZ * rz) * radius;
      const sy = cy - (c.centerX * ux + c.centerY * uy + c.centerZ * uz) * radius;
      if (sx < -40 || sx > cw + 40 || sy < -30 || sy > ch + 30) continue;

      const fontPx = Math.round(
        (isPriority ? 11.5 : c.areaScore > 20000 ? 11 : 9.4) * effDpr * (showProvLabels ? 0.92 : 1)
      );
      ctx.font = `${isPriority ? '700' : '600'} ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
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
      ctx.globalAlpha = (showProvLabels && !isPriority ? fade * 0.52 : isPriority ? 1 : fade) * zoomFade;
      ctx.lineWidth = Math.max(2.4, 2.8 * effDpr);
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.strokeText(label, sx, sy);
      ctx.fillStyle = isPriority ? (c.iso3 === selectedCountryId ? '#fde68a' : '#bae6fd') : '#f1f5f9';
      ctx.fillText(label, sx, sy);
    }
  }

  if (visibleProvLabels.length > 0) {
    visibleProvLabels.sort((a, b) => {
      const aPri = (a.isSelected ? 1000 : 0) + (a.isHovered ? 800 : 0) + (a.isCapital ? 120 : 0) + (a.isMine ? 35 : 0) + Math.min(80, a.areaScore * 0.25);
      const bPri = (b.isSelected ? 1000 : 0) + (b.isHovered ? 800 : 0) + (b.isCapital ? 120 : 0) + (b.isMine ? 35 : 0) + Math.min(80, b.areaScore * 0.25);
      return bPri - aPri || b.vz - a.vz;
    });
    const provBoxes: Array<[number, number, number, number]> = [];
    const baseFont = zoom >= 6 ? 12.2 : zoom >= 3.5 ? 11.2 : zoom >= 2.2 ? 9.8 : 8.7;
    const pFont = Math.round(baseFont * effDpr);
    const subFont = Math.max(7, Math.round(baseFont * 0.74 * effDpr));
    const maxLabels = zoom >= 5.5 ? 240 : zoom >= 4.0 ? 150 : 80;
    let drawn = 0;

    for (let i = 0; i < visibleProvLabels.length && drawn < maxLabels; i++) {
      const pl = visibleProvLabels[i];
      const lbl = pl.name.length > 20 ? pl.name.slice(0, 19) + '…' : pl.name;
      const isFocus = pl.isSelected || pl.isHovered;
      const activeFont = isFocus ? Math.round(pFont * 1.12) : pl.isCapital ? Math.round(pFont * 1.05) : pFont;
      ctx.font = `${isFocus || pl.isCapital ? '700' : '600'} ${activeFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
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
        for (let j = 0; j < provBoxes.length; j++) {
          const b = provBoxes[j];
          if (x1 < b[2] && x2 > b[0] && y1 < b[3] && y2 > b[1]) {
            hit = true;
            break;
          }
        }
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
        ctx.globalAlpha = 0.94;
        drawRoundedRectPath(ctx, x1 - 3 * effDpr, y1 - 1 * effDpr, x2 - x1 + 6 * effDpr, y2 - y1 + 2 * effDpr, 4 * effDpr);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.fill();
        ctx.strokeStyle = pl.isSelected ? '#fbbf24' : 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.05 * effDpr;
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalAlpha = isFocus ? 1 : pl.isCapital ? 0.96 : 0.9;
      ctx.font = `${isFocus || pl.isCapital ? '700' : '600'} ${activeFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.lineWidth = Math.max(2.2, 2.5 * effDpr);
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
      const titleText = pl.isCapital ? `★ ${lbl}` : lbl;
      ctx.strokeText(titleText, pl.x, ly);
      ctx.fillStyle = pl.isSelected ? '#fde68a' : pl.isHovered ? '#ffffff' : pl.isCapital ? '#f8fafc' : pl.isMine ? '#e0f2fe' : '#e2e8f0';
      ctx.fillText(titleText, pl.x, ly);

      if (hasSub) {
        ctx.font = `500 ${subFont}px "JetBrains Mono", monospace`;
        ctx.lineWidth = Math.max(1.8, 2.0 * effDpr);
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
        const sy = ly + activeFont * 0.68 + subFont * 0.35;
        ctx.strokeText(pl.subInfo, pl.x, sy);
        ctx.fillStyle = pl.isSelected ? '#fcd34d' : '#cbd5e1';
        ctx.fillText(pl.subInfo, pl.x, sy);
      }
    }
  }
  ctx.globalAlpha = 1;

  // 11. NATO-style Army & Naval Fleet Counters on the 3D sphere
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
      [sx, sy, vz] = projectXY(a.seaX, a.seaY);
      key = `sea_${a.ownerId}_${Math.round(a.seaX / 8)}_${Math.round(a.seaY / 8)}`;
    } else if (naval) {
      const wp = getNavalWorldPosition(a, state);
      [sx, sy, vz] = projectXY(wp.x, wp.y);
      key = `port_${a.provinceId}_${a.ownerId}`;
    } else {
      const pEntry = cache.provinceById.get(a.provinceId);
      const liveP = state.provinces[a.provinceId];
      if (pEntry) {
        vz = pEntry.centerX * fx + pEntry.centerY * fy + pEntry.centerZ * fz;
        sx = cx + (pEntry.centerX * rx + pEntry.centerY * ry + pEntry.centerZ * rz) * radius;
        sy = cy - (pEntry.centerX * ux + pEntry.centerY * uy + pEntry.centerZ * uz) * radius;
      } else if (liveP) {
        [sx, sy, vz] = projectXY(liveP.cx, liveP.cy);
      }
      key = `land_${a.provinceId}_${a.ownerId}`;
    }

    if (vz < 0.1 || Math.hypot(sx - cx, sy - cy) > radius * 1.02) continue;
    if (sx < -40 || sx > cw + 40 || sy < -40 || sy > ch + 40) continue;

    const existing = stackMap.get(key);
    const isMine = a.ownerId === playerIso;
    const isWarEnemy = !isMine && Boolean(state.countries[playerIso]?.relations[a.ownerId]?.atWar);
    if (existing) {
      existing.armies.push(a);
      existing.totalMp += a.manpower;
      existing.avgMorale =
        (existing.avgMorale * (existing.armies.length - 1) + (a.morale ?? 80)) / existing.armies.length;
      if (selArmySet && selArmySet.has(a.id)) existing.hasSelected = true;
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
        hasSelected: Boolean(selArmySet && selArmySet.has(a.id)),
        isMine,
        isWarEnemy,
        isNaval: naval,
      });
    }
  }

  for (const st of stackMap.values()) {
    const ownerColor = state.countries[st.ownerId]?.color || '#64748b';
    if (!showFullArmyCounters && !st.hasSelected && !st.isWarEnemy) {
      continue;
    }

    const intelVis = st.isMine ? 'exact' : getArmyIntelVisibility(state, playerIso, st.armies[0]);
    const mpLabel = st.isMine
      ? fmtShortMp(st.totalMp)
      : formatMaskedManpower(st.totalMp, intelVis);

    const badgeW = Math.max(46, 40 + mpLabel.length * 4.9) * effDpr;
    const badgeH = 20.5 * effDpr;
    const bx = st.sx - badgeW * 0.5;
    const by = st.sy - badgeH * 0.5;
    const cornerR = 6 * effDpr;

    ctx.save();
    if (st.hasSelected) {
      ctx.shadowColor = 'rgba(251, 191, 36, 0.72)';
      ctx.shadowBlur = 13 * effDpr;
    } else if (!isDragging) {
      ctx.shadowColor = 'rgba(2, 6, 23, 0.78)';
      ctx.shadowBlur = 7 * effDpr;
      ctx.shadowOffsetY = 2 * effDpr;
    }

    drawRoundedRectPath(ctx, bx, by, badgeW, badgeH, cornerR);
    const bgGrad = ctx.createLinearGradient(bx, by, bx, by + badgeH);
    if (st.isWarEnemy) {
      bgGrad.addColorStop(0, 'rgba(92, 22, 38, 0.96)');
      bgGrad.addColorStop(1, 'rgba(42, 10, 18, 0.97)');
    } else if (st.isNaval) {
      bgGrad.addColorStop(0, 'rgba(12, 50, 84, 0.96)');
      bgGrad.addColorStop(1, 'rgba(6, 24, 44, 0.97)');
    } else if (st.isMine) {
      bgGrad.addColorStop(0, 'rgba(22, 46, 86, 0.96)');
      bgGrad.addColorStop(1, 'rgba(10, 20, 40, 0.97)');
    } else {
      bgGrad.addColorStop(0, 'rgba(30, 41, 59, 0.94)');
      bgGrad.addColorStop(1, 'rgba(15, 23, 42, 0.96)');
    }
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = st.hasSelected
      ? '#fbbf24'
      : st.isWarEnemy
      ? 'rgba(251, 113, 133, 0.92)'
      : st.isMine
      ? st.isNaval
        ? 'rgba(125, 211, 252, 0.92)'
        : 'rgba(96, 165, 250, 0.92)'
      : 'rgba(148, 163, 184, 0.52)';
    ctx.lineWidth = (st.hasSelected ? 1.85 : 1.05) * effDpr;
    ctx.stroke();

    // Subtle top specular rim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    drawRoundedRectPath(ctx, bx + 4 * effDpr, by + 1 * effDpr, badgeW - 8 * effDpr, 1.5 * effDpr, 1 * effDpr);
    ctx.fill();

    // Modern circular allegiance crest dot inside left side
    const accentCol = st.isWarEnemy ? '#fb7185' : st.isMine ? (st.isNaval ? '#38bdf8' : '#60a5fa') : ownerColor;
    ctx.fillStyle = accentCol;
    ctx.beginPath();
    ctx.arc(bx + 7 * effDpr, st.sy - 0.6 * effDpr, 2.3 * effDpr, 0, Math.PI * 2);
    ctx.fill();

    // Unit glyph + crisp manpower figure
    ctx.font = `700 ${Math.round(9.4 * effDpr)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.isNaval ? '#7dd3fc' : st.isWarEnemy ? '#fda4af' : '#fde68a';
    ctx.fillText(unitGlyph(st.primaryType), bx + 11.2 * effDpr, st.sy - 0.5 * effDpr);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(mpLabel, bx + badgeW - 5.2 * effDpr, st.sy - 0.5 * effDpr);

    // Floating stack count pill
    if (st.armies.length > 1) {
      const cntTxt = `${st.armies.length}`;
      const cw2 = Math.max(12.5, 8 + cntTxt.length * 4.2) * effDpr;
      drawRoundedRectPath(ctx, bx + badgeW - cw2 * 0.72, by - 6 * effDpr, cw2, 11 * effDpr, 5.5 * effDpr);
      ctx.fillStyle = st.hasSelected ? '#f59e0b' : st.isWarEnemy ? '#e11d48' : '#0284c7';
      ctx.fill();
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.lineWidth = 0.85 * effDpr;
      ctx.stroke();
      ctx.font = `800 ${Math.round(7.4 * effDpr)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(cntTxt, bx + badgeW - cw2 * 0.22, by - 0.4 * effDpr);
    }

    // Rounded morale progress bar
    const mPct = Math.max(0.08, Math.min(1, st.avgMorale / 100));
    const mbW = badgeW - 8 * effDpr;
    const mbY = by + badgeH - 3.3 * effDpr;
    drawRoundedRectPath(ctx, bx + 4 * effDpr, mbY, mbW, 2 * effDpr, 1 * effDpr);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    ctx.fill();
    drawRoundedRectPath(ctx, bx + 4 * effDpr, mbY, mbW * mPct, 2 * effDpr, 1 * effDpr);
    ctx.fillStyle = mPct >= 0.6 ? '#34d399' : mPct >= 0.35 ? '#fbbf24' : '#fb7185';
    ctx.fill();
    ctx.restore();

    if (outArmyHits) {
      outArmyHits.push({
        cssX: st.sx / effDpr,
        cssY: st.sy / effDpr,
        cssHW: (badgeW * 0.5) / effDpr + 3,
        cssHH: (badgeH * 0.5) / effDpr + 3,
        provId: st.provId,
        armyIds: st.armies.map((u) => u.id),
        mineIds: st.armies.filter((u) => u.ownerId === playerIso).map((u) => u.id),
      });
    }
  }

  // 12. Active Battle Pulsing Indicators
  const battles: ActiveBattle[] = Object.values(state.battles || {});
  if (battles.length > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
    for (let i = 0; i < battles.length; i++) {
      const bt = battles[i];
      const pEntry = cache.provinceById.get(bt.provinceId);
      const liveP = state.provinces[bt.provinceId];
      let sx = 0;
      let sy = 0;
      let vz = -1;
      if (pEntry) {
        vz = pEntry.centerX * fx + pEntry.centerY * fy + pEntry.centerZ * fz;
        sx = cx + (pEntry.centerX * rx + pEntry.centerY * ry + pEntry.centerZ * rz) * radius;
        sy = cy - (pEntry.centerX * ux + pEntry.centerY * uy + pEntry.centerZ * uz) * radius;
      } else if (liveP) {
        [sx, sy, vz] = projectXY(liveP.cx, liveP.cy);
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
      ctx.font = `700 ${Math.round(9 * effDpr)}px "Plus Jakarta Sans", system-ui, sans-serif`;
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
  const x = (sx - cx) / radius;
  const y = (cy - sy) / radius;
  const rhoSq = x * x + y * y;
  if (rhoSq > 1.0) return null;

  const rho = Math.sqrt(rhoSq);
  const c = Math.asin(Math.min(1, rho));
  const cosC = Math.cos(c);
  const sinC = Math.sin(c);

  const lon0 = centerLonDeg * DEG2RAD;
  const lat0 = Math.max(-85, Math.min(85, centerLatDeg)) * DEG2RAD;
  const sinLat0 = Math.sin(lat0);
  const cosLat0 = Math.cos(lat0);

  let latRad = lat0;
  let lonRad = lon0;
  if (rho > 1e-6) {
    latRad = Math.asin(Math.max(-1, Math.min(1, cosC * sinLat0 + (y * sinC * cosLat0) / rho)));
    lonRad = lon0 + Math.atan2(x * sinC, rho * cosLat0 * cosC - y * sinLat0 * sinC);
  }

  let lonDeg = lonRad * RAD2DEG;
  if (lonDeg > 180) lonDeg -= 360;
  if (lonDeg < -180) lonDeg += 360;
  return { lonDeg, latDeg: latRad * RAD2DEG };
}

function pointInRingXY(wx: number, wy: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > wy !== yj > wy && wx < ((xj - xi) * (wy - yi)) / (yj - yi + 1e-12) + xi;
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
    const c = cache.entries[i];
    const [bx1, by1, bx2, by2] = c.bbox;
    if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
    for (let r = 0; r < c.rawRings.length; r++) {
      if (pointInRingXY(wx, wy, c.rawRings[r])) {
        return c.iso3;
      }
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
  cache: GlobeCache,
  extraProvinces?: Record<number, Province>
): { provinceId: number; iso3: string } | null {
  const ll = inverseOrthoToLonLat(sx, sy, cx, cy, centerLonDeg, centerLatDeg, radius);
  if (!ll) return null;
  const { x: wx, y: wy } = lonLatToWorld(ll.lonDeg, ll.latDeg);

  // Check dynamically injected special-state provinces (TRNC, Taiwan, Kosovo, etc.) first
  if (extraProvinces) {
    for (const k in extraProvinces) {
      const pid = Number(k);
      if (pid < 4000) continue;
      const p = extraProvinces[pid];
      if (!p || !Array.isArray(p.poly) || p.poly.length < 3) continue;
      if (Math.abs(wx - p.cx) > 25 || Math.abs(wy - p.cy) > 25) continue;
      if (pointInRingXY(wx, wy, p.poly)) {
        return { provinceId: p.id, iso3: p.owner };
      }
    }
  }

  for (let i = cache.provinces.length - 1; i >= 0; i--) {
    const p = cache.provinces[i];
    const [bx1, by1, bx2, by2] = p.bbox;
    if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
    if (pointInRingXY(wx, wy, p.rawRing)) {
      const liveOwner = extraProvinces?.[p.id]?.owner || p.core;
      return { provinceId: p.id, iso3: liveOwner };
    }
  }
  const iso = pickCountryOnGlobe(sx, sy, cx, cy, centerLonDeg, centerLatDeg, radius, cache);
  return iso ? { provinceId: -1, iso3: iso } : null;
}
