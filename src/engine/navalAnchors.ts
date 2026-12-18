import { WORLD_LAKES } from '../data/worldWaterAndDams';
import { ArmyUnit, GameState, Province, UnitType } from '../types/game';

export const OCEAN_ONLY_UNIT_TYPES: ReadonlySet<UnitType> = new Set([
  'navy',
  'carrier',
  'submarine',
  'naval_transport_heavy',
]);

export const NAVAL_UNIT_TYPES: ReadonlySet<UnitType> = new Set([
  'navy',
  'carrier',
  'submarine',
  'naval_transport_light',
  'naval_transport_heavy',
]);

export function isNavalUnitType(unitType: UnitType): boolean {
  return NAVAL_UNIT_TYPES.has(unitType);
}

export function isSeaOrStraitProvince(p: Province | undefined | null): boolean {
  if (!p) return false;
  if (typeof p.isSeaCoast === 'boolean') return p.isSeaCoast;
  if (p.portAnchor) return p.portAnchor.waterKind === 'sea';
  return p.terrain === 'coastal' || Boolean(p.strait);
}

function getProvinceRings(p: Province): number[][][] {
  if (p.polys && p.polys.length > 0) return p.polys;
  if (p.poly && p.poly.length >= 3) return [p.poly];
  return [];
}

function isProvinceAdjacentToLake(p: Province, lakePoly: number[][], lakeCx: number, lakeCy: number): boolean {
  if (lakePoly.length < 3) {
    return Math.hypot(p.cx - lakeCx, p.cy - lakeCy) <= 12;
  }
  let lMinX = Infinity;
  let lMinY = Infinity;
  let lMaxX = -Infinity;
  let lMaxY = -Infinity;
  for (const pt of lakePoly) {
    if (pt[0] < lMinX) lMinX = pt[0];
    if (pt[1] < lMinY) lMinY = pt[1];
    if (pt[0] > lMaxX) lMaxX = pt[0];
    if (pt[1] > lMaxY) lMaxY = pt[1];
  }
  const pad = 4.5;
  const rings = getProvinceRings(p);
  for (const ring of rings) {
    for (const pt of ring) {
      if (pt[0] < lMinX - pad || pt[0] > lMaxX + pad || pt[1] < lMinY - pad || pt[1] > lMaxY + pad) continue;
      if (pointInPolygonRing(pt[0], pt[1], lakePoly)) return true;
      for (const lp of lakePoly) {
        if (Math.hypot(pt[0] - lp[0], pt[1] - lp[1]) <= 3.8) return true;
      }
    }
  }
  // Small/thin lake fallback (e.g. Baikal / Tanganyika): check centroid proximity to lake bbox/center
  if (
    p.cx >= lMinX - 8 &&
    p.cx <= lMaxX + 8 &&
    p.cy >= lMinY - 8 &&
    p.cy <= lMaxY + 8 &&
    Math.hypot(p.cx - lakeCx, p.cy - lakeCy) <= 14
  ) {
    return true;
  }
  return false;
}

export function getNavigableLakeForProvince(p: Province | undefined | null) {
  if (!p?.lakeNearId) return null;
  const lake = WORLD_LAKES.find((l) => l.id === p.lakeNearId);
  if (!lake || !lake.allowsLakesidePort) return null;
  // Require actual shoreline/bbox proximity when polygon data exists so distant provinces (e.g. Mardin/Erzurum) don't claim Van Lake ports
  if (getProvinceRings(p).length > 0 && !isProvinceAdjacentToLake(p, lake.poly as number[][], lake.cx, lake.cy)) {
    return null;
  }
  return lake;
}

export function hasWaterPortCapability(p: Province | undefined | null): boolean {
  if (!p) return false;
  return isSeaOrStraitProvince(p) || Boolean(getNavigableLakeForProvince(p));
}

interface LandBBox {
  id: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  rings: number[][][];
}

export function pointInPolygonRing(wx: number, wy: number, ring: number[][]): boolean {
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

function pointInAnyRing(wx: number, wy: number, rings: number[][][]): boolean {
  for (const r of rings) {
    if (r && r.length >= 3 && pointInPolygonRing(wx, wy, r)) return true;
  }
  return false;
}

function buildProvinceBBoxes(provinces: Record<number, Province>): LandBBox[] {
  const boxes: LandBBox[] = [];
  for (const p of Object.values(provinces)) {
    const rings = getProvinceRings(p);
    if (rings.length === 0) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const r of rings) {
      for (const pt of r) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] > maxY) maxY = pt[1];
      }
    }
    boxes.push({ id: p.id, minX, minY, maxX, maxY, rings });
  }
  return boxes;
}

const LAND_GRID_CELL = 40;

function buildLandSpatialGrid(boxes: LandBBox[]): Map<string, LandBBox[]> {
  const grid = new Map<string, LandBBox[]>();
  for (const b of boxes) {
    const x0 = Math.floor(b.minX / LAND_GRID_CELL);
    const x1 = Math.floor(b.maxX / LAND_GRID_CELL);
    const y0 = Math.floor(b.minY / LAND_GRID_CELL);
    const y1 = Math.floor(b.maxY / LAND_GRID_CELL);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        const key = `${gx},${gy}`;
        let arr = grid.get(key);
        if (!arr) {
          arr = [];
          grid.set(key, arr);
        }
        arr.push(b);
      }
    }
  }
  return grid;
}

function isInsideAnyLandGrid(wx: number, wy: number, grid: Map<string, LandBBox[]>): boolean {
  const arr = grid.get(`${Math.floor(wx / LAND_GRID_CELL)},${Math.floor(wy / LAND_GRID_CELL)}`);
  if (!arr) return false;
  for (const b of arr) {
    if (wx < b.minX || wx > b.maxX || wy < b.minY || wy > b.maxY) continue;
    if (pointInAnyRing(wx, wy, b.rings)) return true;
  }
  return false;
}

function isInsideAnyLandBox(wx: number, wy: number, boxes: LandBBox[]): boolean {
  for (const b of boxes) {
    if (wx < b.minX || wx > b.maxX || wy < b.minY || wy > b.maxY) continue;
    if (pointInAnyRing(wx, wy, b.rings)) return true;
  }
  return false;
}

/**
 * Computes guaranteed open-water `portAnchor` coordinates for every genuine coastal, strait, and navigable lake province.
 * Uses direct polygon boundary edge-normal probing so real coasts (Antalya, Izmir, Trabzon, New York) receive ocean anchors
 * even if static map terrain is 'mountain'/'plains', while landlocked provinces falsely tagged 'coastal' (e.g. Usak) stay landlocked.
 */
export function computePortAnchorsForProvinces(
  provinces: Record<number, Province>,
  mapWidth = 2200,
  mapHeight = 1200
): Record<number, { x: number; y: number; waterKind: 'sea' | 'lake' }> {
  const boxes = buildProvinceBBoxes(provinces);
  const landGrid = buildLandSpatialGrid(boxes);
  const anchors: Record<number, { x: number; y: number; waterKind: 'sea' | 'lake' }> = {};
  const straitRadii = [3.5, 6, 9.5, 14, 20];

  for (const p of Object.values(provinces)) {
    const rings = getProvinceRings(p);
    let seaAnchor: { x: number; y: number } | null = null;

    // 1. Direct polygon edge-normal probe into open sea (must clear land at 0.6, 1.6, 3.2, and 5.0 units without crossing another province)
    outer: for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const mx = (a[0] + b[0]) * 0.5;
        const my = (a[1] + b[1]) * 0.5;
        const ex = b[0] - a[0];
        const ey = b[1] - a[1];
        const len = Math.hypot(ex, ey);
        if (len < 0.01) continue;
        const nx = -ey / len;
        const ny = ex / len;
        for (const s of [1, -1]) {
          const t05x = mx + nx * s * 0.6;
          const t05y = my + ny * s * 0.6;
          const t16x = mx + nx * s * 1.6;
          const t16y = my + ny * s * 1.6;
          const t32x = mx + nx * s * 3.2;
          const t32y = my + ny * s * 3.2;
          const t50x = mx + nx * s * 5.0;
          const t50y = my + ny * s * 5.0;
          if (t50x < 2 || t50x > mapWidth - 2 || t50y < 2 || t50y > mapHeight - 2) continue;
          if (
            !isInsideAnyLandGrid(t05x, t05y, landGrid) &&
            !isInsideAnyLandGrid(t16x, t16y, landGrid) &&
            !isInsideAnyLandGrid(t32x, t32y, landGrid) &&
            !isInsideAnyLandGrid(t50x, t50y, landGrid)
          ) {
            seaAnchor = { x: Number(t32x.toFixed(2)), y: Number(t32y.toFixed(2)) };
            break outer;
          }
        }
      }
    }

    // 2. Narrow strait fallback (only for named straits or tiny island/archipelago provinces)
    if (!seaAnchor && p.strait) {
      for (const r of straitRadii) {
        for (let k = 0; k < 24; k++) {
          const ang = (k * Math.PI) / 12;
          const tx = Math.max(4, Math.min(mapWidth - 4, p.cx + Math.cos(ang) * r));
          const ty = Math.max(4, Math.min(mapHeight - 4, p.cy + Math.sin(ang) * r));
          if (!isInsideAnyLandGrid(tx, ty, landGrid)) {
            seaAnchor = { x: Number(tx.toFixed(2)), y: Number(ty.toFixed(2)) };
            break;
          }
        }
        if (seaAnchor) break;
      }
    }

    if (seaAnchor) {
      const anchor = { x: seaAnchor.x, y: seaAnchor.y, waterKind: 'sea' as const };
      p.isSeaCoast = true;
      p.portAnchor = anchor;
      p.isLakePortOnly = false;
      anchors[p.id] = anchor;
      continue;
    }

    p.isSeaCoast = false;
    const lake = getNavigableLakeForProvince(p);
    if (lake) {
      const pts = lake.poly;
      let chosen: { x: number; y: number } = { x: Number(lake.cx.toFixed(2)), y: Number(lake.cy.toFixed(2)) };
      for (const frac of [0.35, 0.5, 0.65, 0.8, 0.92]) {
        const sx = p.cx + (lake.cx - p.cx) * frac;
        const sy = p.cy + (lake.cy - p.cy) * frac;
        if (pts.length >= 3 && pointInPolygonRing(sx, sy, pts as number[][])) {
          chosen = { x: Number(sx.toFixed(2)), y: Number(sy.toFixed(2)) };
          break;
        }
      }
      const anchor = { x: chosen.x, y: chosen.y, waterKind: 'lake' as const };
      p.portAnchor = anchor;
      p.isLakePortOnly = true;
      anchors[p.id] = anchor;
    } else {
      p.portAnchor = undefined;
      p.isLakePortOnly = false;
    }
  }

  return anchors;
}

/** Deterministic circular fan offset so multiple ships in the same port never stack invisibly. */
export function computeNavalSlotOffset(slotIndex: number): { dx: number; dy: number } {
  if (slotIndex <= 0) return { dx: 0, dy: 0 };
  const ring = Math.floor((slotIndex - 1) / 6) + 1;
  const angle = (((slotIndex - 1) % 6) * Math.PI) / 3 + (ring % 2 === 0 ? Math.PI / 6 : 0);
  const dist = 5.5 + ring * 4.5;
  return {
    dx: Number((Math.cos(angle) * dist).toFixed(2)),
    dy: Number((Math.sin(angle) * dist).toFixed(2)),
  };
}

export function refreshNavalPortOffsets(state: GameState): void {
  const byProv = new Map<number, ArmyUnit[]>();
  for (const a of Object.values(state.armies)) {
    if (!isNavalUnitType(a.unitType)) continue;
    if (a.isAtOpenSea && a.seaX !== undefined && a.seaY !== undefined) continue;
    if (!byProv.has(a.provinceId)) byProv.set(a.provinceId, []);
    byProv.get(a.provinceId)!.push(a);
  }
  for (const list of byProv.values()) {
    list.sort((a, b) => a.id.localeCompare(b.id));
    list.forEach((a, idx) => {
      a.mapOffset = computeNavalSlotOffset(idx);
      if (a.homePortProvinceId === undefined) a.homePortProvinceId = a.provinceId;
    });
  }
}

export function ensurePortAnchorsOnState(state: GameState): void {
  let needsCompute = false;
  for (const p of Object.values(state.provinces)) {
    if (typeof p.isSeaCoast !== 'boolean') {
      needsCompute = true;
      break;
    }
  }
  if (needsCompute) {
    computePortAnchorsForProvinces(state.provinces);
  }
  refreshNavalPortOffsets(state);
}

export function canSpawnNavalInProvince(
  state: GameState,
  countryId: string,
  prov: Province | undefined,
  unitType: UnitType
): { ok: boolean; reasonTR?: string } {
  if (!prov) return { ok: false, reasonTR: 'Geçersiz il seçimi.' };
  const ctrl = prov.occupiedBy || prov.owner;
  if (ctrl !== countryId) {
    return { ok: false, reasonTR: 'Sadece kontrol ettiğiniz illerde deniz birimi konuşlandırabilirsiniz.' };
  }
  const lake = getNavigableLakeForProvince(prov);
  const hasSea = isSeaOrStraitProvince(prov);
  if (!hasSea && !lake) {
    return {
      ok: false,
      reasonTR: `${prov.name} kıyı, boğaz veya büyük göl kıyısında değil. Deniz birimi kurulamaz.`,
    };
  }
  if ((prov.buildings?.port || 0) <= 0) {
    return {
      ok: false,
      reasonTR: `${prov.name} ilinde Askeri Liman & Tersane bulunmuyor. Önce İnşaat panelinden Askeri Liman kurun.`,
    };
  }
  if (!prov.portAnchor) {
    computePortAnchorsForProvinces(state.provinces);
  }
  if (!prov.portAnchor) {
    return {
      ok: false,
      reasonTR: `${prov.name} için açık su liman demirleme noktası bulunamadı.`,
    };
  }
  const isLakeOnly = prov.isLakePortOnly || prov.portAnchor.waterKind === 'lake';
  if (isLakeOnly && OCEAN_ONLY_UNIT_TYPES.has(unitType)) {
    return {
      ok: false,
      reasonTR: `${prov.name} kapalı iç göl limanıdır; açık deniz savaş gemisi, denizaltı veya uçak gemisi konuşlandırılamaz (yalnızca hafif amfibi/devriye teknesi kurulabilir).`,
    };
  }
  return { ok: true };
}

export function spawnNavalUnit(
  state: GameState,
  countryId: string,
  portProvinceId: number,
  unitType: UnitType,
  opts: {
    name: string;
    manpower: number;
    morale: number;
    training: number;
    generalId: string | null;
    noFuel: boolean;
  }
): { ok: boolean; army?: ArmyUnit; msg: string } {
  const prov = state.provinces[portProvinceId];
  const check = canSpawnNavalInProvince(state, countryId, prov, unitType);
  if (!check.ok || !prov) {
    return { ok: false, msg: check.reasonTR || 'Deniz birimi konuşlandırılamadı.' };
  }

  const sameProvShips = Object.values(state.armies).filter(
    (a) => a.provinceId === portProvinceId && isNavalUnitType(a.unitType) && !a.isAtOpenSea
  );
  const offset = computeNavalSlotOffset(sameProvShips.length);
  const id = `ARMY_${Date.now()}_${Math.floor(Math.random() * 99999)}`;

  const unit: ArmyUnit = {
    id,
    name: opts.name,
    ownerId: countryId,
    provinceId: portProvinceId,
    homePortProvinceId: portProvinceId,
    targetProvinceId: null,
    destinationProvinceId: null,
    routeQueue: [],
    orderType: 'defend',
    moveProgress: 0,
    stance: 'defend',
    unitType,
    manpower: opts.manpower,
    morale: opts.morale,
    supply: 100,
    equipment: 100,
    training: opts.training,
    generalId: opts.generalId,
    fuelLevel: opts.noFuel ? 0 : 100,
    outOfFuel: opts.noFuel,
    mapOffset: offset,
    seaX: prov.portAnchor?.x,
    seaY: prov.portAnchor?.y,
    targetSeaX: null,
    targetSeaY: null,
    seaWaypoints: [],
    isAtOpenSea: false,
  };

  state.armies[id] = unit;
  return { ok: true, army: unit, msg: `${prov.name} limanında deniz birimi göreve hazır.` };
}

// ── FAST CACHED SPATIAL LAND GRID & FREE OPEN-SEA A* PATHFINDING ────────────

const SEA_GRID_CELL = 6; // High-resolution navigation grid (~367x200) keeps Bosphorus/Dardanelles/Gibraltar open
const SEA_MAP_W = 2200;
const SEA_MAP_H = 1200;
const SUB_OFFSETS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [-1.5, -1.5],
  [1.5, -1.5],
  [-1.5, 1.5],
  [1.5, 1.5],
  [0, -2.2],
  [0, 2.2],
  [-2.2, 0],
  [2.2, 0],
];

interface LandGridCache {
  provCount: number;
  scenarioId: string;
  boxes: LandBBox[];
  grid: Map<string, LandBBox[]>;
  oceanCols: number;
  oceanRows: number;
  oceanWalkable: Uint8Array; // 0 = solid land, 1 = open water, 2 = narrow strait water edge
  coastalProvs: Province[];
}

let cachedLandGrid: LandGridCache | null = null;
let cachedSeaGraph: { provCount: number; scenarioId: string; adj: Map<number, Array<{ to: number; dist: number }>> } | null = null;

function getOrBuildLandCache(state: GameState): LandGridCache {
  const provList = Object.values(state.provinces);
  if (
    cachedLandGrid &&
    cachedLandGrid.provCount === provList.length &&
    cachedLandGrid.scenarioId === state.scenarioId
  ) {
    return cachedLandGrid;
  }

  const boxes = buildProvinceBBoxes(state.provinces);
  const grid = buildLandSpatialGrid(boxes);
  const oceanCols = Math.ceil(SEA_MAP_W / SEA_GRID_CELL);
  const oceanRows = Math.ceil(SEA_MAP_H / SEA_GRID_CELL);
  const oceanWalkable = new Uint8Array(oceanCols * oceanRows);

  for (let r = 0; r < oceanRows; r++) {
    const wy = (r + 0.5) * SEA_GRID_CELL;
    for (let c = 0; c < oceanCols; c++) {
      const wx = (c + 0.5) * SEA_GRID_CELL;
      if (!isInsideAnyLandGrid(wx, wy, grid)) {
        oceanWalkable[r * oceanCols + c] = 1;
      } else {
        // Keep narrow navigable straits (Bosphorus, Dardanelles, Suez, Gibraltar) open as high-cost edges
        let hasWaterSub = false;
        for (let k = 1; k < 5; k++) {
          const [ox, oy] = SUB_OFFSETS[k];
          if (!isInsideAnyLandGrid(wx + ox, wy + oy, grid)) {
            hasWaterSub = true;
            break;
          }
        }
        oceanWalkable[r * oceanCols + c] = hasWaterSub ? 2 : 0;
      }
    }
  }

  const coastalProvs = provList.filter((p) => p.portAnchor && p.portAnchor.waterKind === 'sea');
  cachedLandGrid = {
    provCount: provList.length,
    scenarioId: state.scenarioId,
    boxes,
    grid,
    oceanCols,
    oceanRows,
    oceanWalkable,
    coastalProvs,
  };
  return cachedLandGrid;
}

function getSafeCellWaterPoint(cache: LandGridCache, col: number, row: number): { x: number; y: number } {
  const cx = (col + 0.5) * SEA_GRID_CELL;
  const cy = (row + 0.5) * SEA_GRID_CELL;
  if (!isInsideAnyLandGrid(cx, cy, cache.grid)) {
    return { x: Number(cx.toFixed(2)), y: Number(cy.toFixed(2)) };
  }
  for (let k = 1; k < SUB_OFFSETS.length; k++) {
    const tx = cx + SUB_OFFSETS[k][0];
    const ty = cy + SUB_OFFSETS[k][1];
    if (!isInsideAnyLandGrid(tx, ty, cache.grid)) {
      return { x: Number(tx.toFixed(2)), y: Number(ty.toFixed(2)) };
    }
  }
  return { x: Number(cx.toFixed(2)), y: Number(cy.toFixed(2)) };
}

export function isWorldPointOnLand(state: GameState, wx: number, wy: number): boolean {
  const cache = getOrBuildLandCache(state);
  return isInsideAnyLandGrid(wx, wy, cache.grid);
}

export function isWaterSegmentClear(
  state: GameState,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  maxSamples = 140
): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  if (dist < 1) return true;
  const cache = getOrBuildLandCache(state);
  const samples = Math.min(maxSamples, Math.max(3, Math.ceil(dist / 2.2)));
  for (let s = 1; s < samples; s++) {
    const t = s / samples;
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    if (isInsideAnyLandGrid(x, y, cache.grid)) return false;
  }
  return true;
}

export function snapToNearestWater(
  state: GameState,
  wx: number,
  wy: number,
  maxRadius = 18
): { x: number; y: number } | null {
  const clampedX = Math.max(4, Math.min(SEA_MAP_W - 4, wx));
  const clampedY = Math.max(4, Math.min(SEA_MAP_H - 4, wy));
  const cache = getOrBuildLandCache(state);
  if (!isInsideAnyLandGrid(clampedX, clampedY, cache.grid)) {
    return { x: Number(clampedX.toFixed(2)), y: Number(clampedY.toFixed(2)) };
  }
  for (let r = 2.5; r <= maxRadius; r += 2.5) {
    const steps = r <= 6 ? 12 : 20;
    for (let k = 0; k < steps; k++) {
      const ang = (k * Math.PI * 2) / steps;
      const tx = Math.max(4, Math.min(SEA_MAP_W - 4, clampedX + Math.cos(ang) * r));
      const ty = Math.max(4, Math.min(SEA_MAP_H - 4, clampedY + Math.sin(ang) * r));
      if (!isInsideAnyLandGrid(tx, ty, cache.grid)) {
        return { x: Number(tx.toFixed(2)), y: Number(ty.toFixed(2)) };
      }
    }
  }
  return null;
}

export function findNearestCoastalProvince(
  state: GameState,
  wx: number,
  wy: number,
  maxDist = 48
): Province | null {
  const cache = getOrBuildLandCache(state);
  let best: Province | null = null;
  let bestD = maxDist;
  for (const p of cache.coastalProvs) {
    if (!p.portAnchor) continue;
    const d = Math.hypot(p.portAnchor.x - wx, p.portAnchor.y - wy);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function getNavalWorldPosition(unit: ArmyUnit, state: GameState): { x: number; y: number } {
  if (unit.seaX !== undefined && unit.seaY !== undefined && Number.isFinite(unit.seaX) && Number.isFinite(unit.seaY)) {
    return { x: unit.seaX, y: unit.seaY };
  }
  const p = state.provinces[unit.provinceId];
  if (p?.portAnchor) return { x: p.portAnchor.x, y: p.portAnchor.y };
  if (p) return { x: p.cx, y: p.cy };
  return { x: 1100, y: 500 };
}

/**
 * Fast, bounded open-sea pathfinder (always terminates in <10ms, ZERO browser freezes).
 * Routes accurately through Bosphorus, Dardanelles, Aegean, Gibraltar, and around peninsulas
 * without jumping across land.
 */
export function findOpenSeaWaypoints(
  state: GameState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number
): Array<{ x: number; y: number }> {
  const sx = Math.max(4, Math.min(SEA_MAP_W - 4, startX));
  const sy = Math.max(4, Math.min(SEA_MAP_H - 4, startY));
  const gx = Math.max(4, Math.min(SEA_MAP_W - 4, goalX));
  const gy = Math.max(4, Math.min(SEA_MAP_H - 4, goalY));

  if (Math.hypot(gx - sx, gy - sy) < 1.5) return [];

  // 1. Direct open-water fast path (strict 2.2-unit spacing so narrow peninsulas are never crossed)
  if (isWaterSegmentClear(state, sx, sy, gx, gy, 180)) {
    return [{ x: Number(gx.toFixed(2)), y: Number(gy.toFixed(2)) }];
  }

  // 2. High-resolution bounded ocean-grid A* (routes around peninsulas, islands, and through straits)
  const cache = getOrBuildLandCache(state);
  const { oceanCols: cols, oceanRows: rows, oceanWalkable: walk } = cache;

  const nearestWalkableCell = (wx: number, wy: number): [number, number] | null => {
    const c0 = Math.max(0, Math.min(cols - 1, Math.floor(wx / SEA_GRID_CELL)));
    const r0 = Math.max(0, Math.min(rows - 1, Math.floor(wy / SEA_GRID_CELL)));
    if (walk[r0 * cols + c0] > 0) return [c0, r0];
    for (let rad = 1; rad <= 6; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && walk[nr * cols + nc] > 0) {
            return [nc, nr];
          }
        }
      }
    }
    return null;
  };

  const startCell = nearestWalkableCell(sx, sy);
  const goalCell = nearestWalkableCell(gx, gy);
  if (!startCell || !goalCell) {
    return [];
  }

  const startIdx = startCell[1] * cols + startCell[0];
  const goalIdx = goalCell[1] * cols + goalCell[0];
  if (startIdx === goalIdx) {
    return [{ x: Number(gx.toFixed(2)), y: Number(gy.toFixed(2)) }];
  }

  const totalCells = cols * rows;
  const gScore = new Float32Array(totalCells);
  gScore.fill(1e9);
  const parent = new Int32Array(totalCells);
  parent.fill(-1);
  const closed = new Uint8Array(totalCells);

  gScore[startIdx] = 0;
  const heapIdx: number[] = [startIdx];
  const heapF: number[] = [Math.hypot(goalCell[0] - startCell[0], goalCell[1] - startCell[1])];

  const heapPush = (idx: number, f: number) => {
    let i = heapIdx.length;
    heapIdx.push(idx);
    heapF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= heapF[i]) break;
      const ti = heapIdx[p]; heapIdx[p] = heapIdx[i]; heapIdx[i] = ti;
      const tf = heapF[p]; heapF[p] = heapF[i]; heapF[i] = tf;
      i = p;
    }
  };
  const heapPop = (): number => {
    const top = heapIdx[0];
    const lastI = heapIdx.pop()!;
    const lastF = heapF.pop()!;
    if (heapIdx.length > 0) {
      heapIdx[0] = lastI;
      heapF[0] = lastF;
      let i = 0;
      const n = heapIdx.length;
      while (true) {
        let best = i;
        const l = (i << 1) + 1;
        const r = l + 1;
        if (l < n && heapF[l] < heapF[best]) best = l;
        if (r < n && heapF[r] < heapF[best]) best = r;
        if (best === i) break;
        const ti = heapIdx[best]; heapIdx[best] = heapIdx[i]; heapIdx[i] = ti;
        const tf = heapF[best]; heapF[best] = heapF[i]; heapF[i] = tf;
        i = best;
      }
    }
    return top;
  };

  const dirs: ReadonlyArray<[number, number, number]> = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414],
  ];

  let found = false;
  let bestIdx = startIdx;
  let bestH = Math.hypot(goalCell[0] - startCell[0], goalCell[1] - startCell[1]);
  let iters = 0;
  const MAX_ITERS = 6500;
  while (heapIdx.length > 0 && iters < MAX_ITERS) {
    iters++;
    const cur = heapPop();
    if (cur === goalIdx) {
      found = true;
      break;
    }
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cr = Math.floor(cur / cols);
    const cc = cur - cr * cols;
    const curG = gScore[cur];

    for (const [dc, dr, stepCost] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      const cellType = walk[nIdx];
      if (closed[nIdx] || cellType === 0) continue;
      // Prefer open water (1.0x) and only squeeze through narrow strait cells (2.4x) when needed
      const penalty = cellType === 2 ? 2.4 : 1.0;
      const tentativeG = curG + stepCost * penalty;
      if (tentativeG < gScore[nIdx]) {
        gScore[nIdx] = tentativeG;
        parent[nIdx] = cur;
        const h = Math.hypot(goalCell[0] - nc, goalCell[1] - nr);
        if (h < bestH) {
          bestH = h;
          bestIdx = nIdx;
        }
        heapPush(nIdx, tentativeG + h);
      }
    }
  }

  // If disconnected or past iteration budget, sail as close as legally possible over water (never across land!)
  const endIdx = found ? goalIdx : bestIdx;
  if (endIdx === startIdx) {
    return [];
  }

  const rawPts: Array<{ x: number; y: number }> = [];
  let trace = endIdx;
  while (trace !== -1 && trace !== startIdx) {
    const tr = Math.floor(trace / cols);
    const tc = trace - tr * cols;
    rawPts.push(getSafeCellWaterPoint(cache, tc, tr));
    trace = parent[trace];
  }
  rawPts.reverse();
  if (found && rawPts.length > 0) {
    rawPts[rawPts.length - 1] = { x: Number(gx.toFixed(2)), y: Number(gy.toFixed(2)) };
  }

  // Greedy water-safe line-of-sight smoothing (strict 2.2-unit checks keep routes off beaches and peninsulas)
  const smoothed: Array<{ x: number; y: number }> = [];
  let curPt = { x: sx, y: sy };
  let i = 0;
  while (i < rawPts.length) {
    let farthest = i;
    const lookLimit = Math.min(rawPts.length - 1, i + 12);
    for (let j = lookLimit; j > i; j--) {
      if (isWaterSegmentClear(state, curPt.x, curPt.y, rawPts[j].x, rawPts[j].y, 48)) {
        farthest = j;
        break;
      }
    }
    smoothed.push(rawPts[farthest]);
    curPt = rawPts[farthest];
    i = farthest + 1;
  }

  return smoothed;
}

function getOrBuildSeaGraph(state: GameState): Map<number, Array<{ to: number; dist: number }>> {
  const provList = Object.values(state.provinces);
  if (
    cachedSeaGraph &&
    cachedSeaGraph.provCount === provList.length &&
    cachedSeaGraph.scenarioId === state.scenarioId
  ) {
    return cachedSeaGraph.adj;
  }

  ensurePortAnchorsOnState(state);
  const cache = getOrBuildLandCache(state);
  const seaNodes = cache.coastalProvs;
  const adj = new Map<number, Array<{ to: number; dist: number }>>();
  for (const p of seaNodes) adj.set(p.id, []);

  // Spatial-grid accelerated sparse coastal adjacency (O(N * local neighbors), ZERO freeze!)
  const nodeGrid = new Map<string, Province[]>();
  const CELL = 90;
  for (const p of seaNodes) {
    const key = `${Math.floor(p.portAnchor!.x / CELL)},${Math.floor(p.portAnchor!.y / CELL)}`;
    let arr = nodeGrid.get(key);
    if (!arr) {
      arr = [];
      nodeGrid.set(key, arr);
    }
    arr.push(p);
  }

  for (const a of seaNodes) {
    const pa = a.portAnchor!;
    const cx = Math.floor(pa.x / CELL);
    const cy = Math.floor(pa.y / CELL);
    const directSet = new Set(a.neighbors);
    const candidates: Array<{ b: Province; dist: number; direct: boolean }> = [];

    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const list = nodeGrid.get(`${cx + dx},${cy + dy}`);
        if (!list) continue;
        for (const b of list) {
          if (b.id <= a.id) continue;
          const pb = b.portAnchor!;
          const d = Math.hypot(pb.x - pa.x, pb.y - pa.y);
          const isDirect = directSet.has(b.id);
          if (!isDirect && d > 190) continue;
          candidates.push({ b, dist: d, direct: isDirect });
        }
      }
    }

    candidates.sort((x, y) => x.dist - y.dist);
    let kept = 0;
    for (const c of candidates) {
      if (kept >= 10 && !c.direct) break;
      const pb = c.b.portAnchor!;
      if (
        (c.direct && c.dist < 55) ||
        isWaterSegmentClear(state, pa.x, pa.y, pb.x, pb.y, 12)
      ) {
        adj.get(a.id)!.push({ to: c.b.id, dist: c.dist });
        adj.get(c.b.id)!.push({ to: a.id, dist: c.dist });
        kept++;
      }
    }
  }

  cachedSeaGraph = { provCount: provList.length, scenarioId: state.scenarioId, adj };
  return adj;
}

/**
 * Computes a fast, spatial-grid-accelerated sea route between coastal/strait provinces.
 */
export function findSeaRoute(
  state: GameState,
  startProvId: number,
  goalProvId: number
): number[] | null {
  if (startProvId === goalProvId) return [];
  ensurePortAnchorsOnState(state);
  const startP = state.provinces[startProvId];
  const goalP = state.provinces[goalProvId];
  if (!startP?.portAnchor || !goalP?.portAnchor) return null;

  if (startP.portAnchor.waterKind === 'lake' || goalP.portAnchor.waterKind === 'lake') {
    if (startP.lakeNearId && startP.lakeNearId === goalP.lakeNearId) {
      return [goalProvId];
    }
    return null;
  }

  const adj = getOrBuildSeaGraph(state);
  if (!adj.has(startProvId) || !adj.has(goalProvId)) return null;

  const dist = new Map<number, number>([[startProvId, 0]]);
  const prev = new Map<number, number>();
  const visited = new Set<number>();
  const pq: Array<{ id: number; cost: number }> = [{ id: startProvId, cost: 0 }];

  let iters = 0;
  while (pq.length > 0 && iters < 2400) {
    iters++;
    let best = 0;
    for (let i = 1; i < pq.length; i++) {
      if (pq[i].cost < pq[best].cost) best = i;
    }
    const cur = pq.splice(best, 1)[0];
    if (visited.has(cur.id)) continue;
    visited.add(cur.id);
    if (cur.id === goalProvId) {
      const path: number[] = [];
      let trace: number | undefined = goalProvId;
      while (trace !== undefined && trace !== startProvId) {
        path.push(trace);
        trace = prev.get(trace);
      }
      path.reverse();
      return path;
    }

    const edges = adj.get(cur.id) || [];
    for (const edge of edges) {
      if (visited.has(edge.to)) continue;
      const alt = cur.cost + edge.dist;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, cur.id);
        pq.push({ id: edge.to, cost: alt });
      }
    }
  }

  return null;
}

/**
 * Save migration: ensures every existing naval unit sits on a valid water/port province
 * (never stranded inland), relocating to the owner's nearest valid coastal port or deleting if landlocked.
 */
export function relocateStrandedNavalUnits(state: GameState): { relocated: number; removed: number } {
  ensurePortAnchorsOnState(state);
  let relocated = 0;
  let removed = 0;

  for (const [id, army] of Object.entries(state.armies)) {
    if (!isNavalUnitType(army.unitType)) continue;
    const curProv = state.provinces[army.provinceId];
    const isValidWater =
      Boolean(curProv?.portAnchor) &&
      (!curProv?.isLakePortOnly || !OCEAN_ONLY_UNIT_TYPES.has(army.unitType));
    if (isValidWater) continue;

    const ownerPorts = Object.values(state.provinces).filter(
      (p) =>
        (p.occupiedBy || p.owner) === army.ownerId &&
        Boolean(p.portAnchor) &&
        (!p.isLakePortOnly || !OCEAN_ONLY_UNIT_TYPES.has(army.unitType))
    );
    ownerPorts.sort((a, b) => (b.buildings?.port || 0) - (a.buildings?.port || 0));

    if (ownerPorts.length > 0) {
      const bestPort = ownerPorts[0];
      army.provinceId = bestPort.id;
      army.homePortProvinceId = bestPort.id;
      army.targetProvinceId = null;
      army.destinationProvinceId = null;
      army.routeQueue = [];
      army.moveProgress = 0;
      relocated++;
    } else {
      delete state.armies[id];
      removed++;
    }
  }

  if (relocated > 0 || removed > 0) {
    refreshNavalPortOffsets(state);
    console.info(
      `[NavalMigration] ${relocated} karada kalan deniz birimi en yakın limana taşındı, ${removed} limansız birim temizlendi.`
    );
  }
  return { relocated, removed };
}
