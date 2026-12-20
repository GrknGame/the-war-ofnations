import { GameState, Language } from '../types/game';
import { WorldMapRaw } from '../engine/state';
import { ANTARCTIC_BASES, ANTARCTICA_LON_LAT_RING } from '../data/antarctica';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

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

export interface GlobeCache {
  entries: GlobeCountryCacheEntry[];
  stars: Array<{ x: number; y: number; r: number; a: number; tint: string }>;
}

function makeStars(count = 160): GlobeCache['stars'] {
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

export function buildGlobeCache(mapData: WorldMapRaw): GlobeCache {
  const entries: GlobeCountryCacheEntry[] = [];
  const cp = mapData.countryPolygons || {};
  const minStepSq = 0.55 * 0.55; // ~0.55° decimation keeps continents crisp at 60 FPS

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
        if (i > 0 && i < ring.length - 1) {
          const dl = lonDeg - prevLon;
          const da = latDeg - prevLat;
          if (dl * dl + da * da < minStepSq) continue;
        }
        prevLon = lonDeg;
        prevLat = latDeg;

        const lonRad = lonDeg * DEG2RAD;
        const latRad = latDeg * DEG2RAD;
        const cosLat = Math.cos(latRad);
        const sinLat = Math.sin(latRad);
        pts.push({ lonRad, latRad, cosLat, sinLat });
      }

      if (rMinX < minX) minX = rMinX;
      if (rMinY < minY) minY = rMinY;
      if (rMaxX > maxX) maxX = rMaxX;
      if (rMaxY > maxY) maxY = rMaxY;

      const boxArea = Math.max(0, (rMaxX - rMinX) * (rMaxY - rMinY));
      areaAccum += boxArea;

      if (pts.length >= 3) {
        simplifiedRings.push(pts);
        for (const sp of pts) {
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
    const centerLatRad = Math.asin(Math.max(-1, Math.min(1, cy)));
    const centerLonRad = Math.atan2(cx, cz);

    entries.push({
      iso3,
      rings: simplifiedRings,
      centerLonRad,
      centerLatRad,
      centerX: cx,
      centerY: cy,
      centerZ: cz,
      areaScore: areaAccum,
      rawRings,
      bbox: [minX, minY, maxX, maxY],
    });
  }

  // Largest landmasses first so micro-nations render crisply on top
  entries.sort((a, b) => b.areaScore - a.areaScore);

  return { entries, stars: makeStars(170) };
}

/**
 * Project a unit-sphere point rotated by view center (centerLonRad, centerLatRad)
 * into right-handed camera coordinates where +z points toward the viewer.
 */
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

/**
 * Clip a closed 3D polygon against the front hemisphere plane z >= 0.
 * Eliminates wrap/horizon tearing completely.
 */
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
      // Re-normalize onto the unit equator circle (z=0) so the clipped arc hugs the globe limb cleanly
      const len = Math.hypot(ix, iy) || 1;
      out.push([ix / len, iy / len, 0]);
    }
    if (currIn) {
      out.push(curr);
    }
    prev = curr;
    prevIn = currIn;
  }

  return out;
}

export interface DrawGlobeOptions {
  cache: GlobeCache;
  state: GameState;
  lang: Language;
  dominantFillByCore: Record<string, string>;
  centerLonDeg: number;
  centerLatDeg: number;
  radius: number;
  selectedCountryId: string | null;
  hoveredIso3?: string | null;
  effDpr: number;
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
    selectedCountryId,
    hoveredIso3,
    effDpr,
  } = opts;

  const cx = cw * 0.5;
  const cy = ch * 0.5;
  const centerLonRad = centerLonDeg * DEG2RAD;
  const centerLatRad = Math.max(-85, Math.min(85, centerLatDeg)) * DEG2RAD;
  const cosCenterLat = Math.cos(centerLatRad);
  const sinCenterLat = Math.sin(centerLatRad);

  // 1. Deep space backdrop
  const spaceGrad = ctx.createRadialGradient(cx, cy, radius * 0.65, cx, cy, Math.max(cw, ch) * 0.78);
  spaceGrad.addColorStop(0, '#071326');
  spaceGrad.addColorStop(0.55, '#030916');
  spaceGrad.addColorStop(1, '#01040b');
  ctx.fillStyle = spaceGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 2. Subtle deterministic starfield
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

  // 3. Outer atmospheric halo
  const atmoGrad = ctx.createRadialGradient(cx, cy, radius * 0.94, cx, cy, radius * 1.18);
  atmoGrad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
  atmoGrad.addColorStop(0.45, 'rgba(14, 165, 233, 0.14)');
  atmoGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = atmoGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // Clip all surface layers tightly to the globe sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // 4. Ocean sphere with directional upper-left lighting
  const oceanGrad = ctx.createRadialGradient(
    cx - radius * 0.32,
    cy - radius * 0.28,
    radius * 0.08,
    cx,
    cy,
    radius * 1.05
  );
  oceanGrad.addColorStop(0, '#133a63');
  oceanGrad.addColorStop(0.55, '#0b223d');
  oceanGrad.addColorStop(1, '#040e1f');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // 5. Curved 30° latitude/longitude graticule (front hemisphere only)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
  ctx.lineWidth = Math.max(0.75, 0.8 * effDpr);

  // Parallels
  for (let lat = -60; lat <= 60; lat += 30) {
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

  // Meridians
  for (let lon = -180; lon < 180; lon += 30) {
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

  // 6. Countries clipped to front hemisphere
  const playerIso = state.playerCountryId;
  const viewX = cosCenterLat * Math.sin(centerLonRad);
  const viewY = sinCenterLat;
  const viewZ = cosCenterLat * Math.cos(centerLonRad);

  const borderLineW = Math.max(0.65, 0.72 * effDpr);

  for (let i = 0; i < cache.entries.length; i++) {
    const c = cache.entries[i];
    // Fast backside rejection only for smaller countries; large countries (RUS, USA, CAN, CHN, BRA, AUS) always test
    if (c.areaScore < 9000) {
      const dot = c.centerX * viewX + c.centerY * viewY + c.centerZ * viewZ;
      if (dot < -0.22) continue;
    }

    const fill =
      dominantFillByCore[c.iso3] ||
      state.countries[c.iso3]?.color ||
      '#1e293b';

    const isSelected = c.iso3 === selectedCountryId;
    const isPlayer = c.iso3 === playerIso;
    const isHovered = c.iso3 === hoveredIso3;

    ctx.beginPath();
    let hasPath = false;

    for (let r = 0; r < c.rings.length; r++) {
      const ring = c.rings[r];
      let anyFront = false;
      const projected: [number, number, number][] = new Array(ring.length);
      for (let k = 0; k < ring.length; k++) {
        const sp = ring[k];
        const pt = rotatePointToView(
          sp.lonRad,
          sp.cosLat,
          sp.sinLat,
          centerLonRad,
          cosCenterLat,
          sinCenterLat
        );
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

    if (isHovered && !isSelected) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
    }

    if (isSelected) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.8, 2.0 * effDpr);
    } else if (isPlayer) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1.4, 1.55 * effDpr);
    } else {
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.65)';
      ctx.lineWidth = borderLineW;
    }
    ctx.stroke();
  }

  // 6b. Antarctica icy continent (south polar landmass)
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

  // 6c. Antarctic research stations (diamond markers with nation code)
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
    const sz = (isMine ? 4.2 : 2.9) * effDpr;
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

    if (vz > 0.25 && (isMine || i < 8)) {
      ctx.font = `${isMine ? '700' : '600'} ${Math.round(8.2 * effDpr)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isMine ? '#fde68a' : '#0f172a';
      ctx.fillText(base.countryIso3, bx, by + sz + 1.5 * effDpr);
    }
  }

  // 7. Soft inner limb shading for realistic spherical volume
  const limbGrad = ctx.createRadialGradient(
    cx - radius * 0.25,
    cy - radius * 0.22,
    radius * 0.45,
    cx,
    cy,
    radius
  );
  limbGrad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  limbGrad.addColorStop(0.75, 'rgba(2, 6, 23, 0.06)');
  limbGrad.addColorStop(1, 'rgba(2, 6, 23, 0.52)');
  ctx.fillStyle = limbGrad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  ctx.restore();

  // 8. Crisp atmosphere rim ring
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
  ctx.lineWidth = Math.max(1.2, 1.3 * effDpr);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // 9. Country labels for major/selected nations facing viewer
  const placedBoxes: Array<[number, number, number, number]> = [];
  const labelCandidates = cache.entries
    .filter((c) => c.iso3 === playerIso || c.iso3 === selectedCountryId || c.areaScore > 3200)
    .sort((a, b) => {
      const aPri = a.iso3 === playerIso || a.iso3 === selectedCountryId ? 1e9 : a.areaScore;
      const bPri = b.iso3 === playerIso || b.iso3 === selectedCountryId ? 1e9 : b.areaScore;
      return bPri - aPri;
    });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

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
    if (vz < (isPriority ? 0.12 : 0.36)) continue;

    const country = state.countries[c.iso3];
    if (!country) continue;
    const rawName = (lang === 'en' ? country.nameEN : country.nameTR) || c.iso3;
    const label = rawName.length > 18 ? rawName.slice(0, 16) + '…' : rawName;

    const sx = cx + vx * radius;
    const sy = cy - vy * radius;
    const fontPx = Math.round(
      (isPriority ? 11.5 : c.areaScore > 20000 ? 11 : 9.5) * effDpr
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

    const fade = Math.min(1, Math.max(0.45, (vz - 0.15) * 1.8));
    ctx.globalAlpha = isPriority ? 1 : fade;
    ctx.lineWidth = Math.max(2.5, 2.8 * effDpr);
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.strokeText(label, sx, sy);
    ctx.fillStyle = isPriority
      ? c.iso3 === selectedCountryId
        ? '#fde68a'
        : '#bae6fd'
      : '#f1f5f9';
    ctx.fillText(label, sx, sy);
  }
  ctx.globalAlpha = 1;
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
  const dy = (cy - sy) / radius; // +y is north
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

  // Reverse order so micro-nations inside larger countries match first
  for (let i = cache.entries.length - 1; i >= 0; i--) {
    const e = cache.entries[i];
    const [bx1, by1, bx2, by2] = e.bbox;
    if (wx < bx1 || wx > bx2 || wy < by1 || wy > by2) continue;
    for (let r = 0; r < e.rawRings.length; r++) {
      if (pointInRingXY(wx, wy, e.rawRings[r])) {
        return e.iso3;
      }
    }
  }
  return null;
}
