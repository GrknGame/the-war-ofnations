import { Country, GameState, Province, ScenarioId } from '../types/game';

/**
 * Exact calibrated Natural Earth projection matching public/data/world_map.json
 */
export function projectLonLat(lon: number, lat: number): [number, number] {
  const phi = (lat * Math.PI) / 180;
  const phi2 = phi * phi;
  const phi4 = phi2 * phi2;
  const nx =
    ((lon * Math.PI) / 180) *
    (0.8707 - 0.131979 * phi2 - 0.013791 * phi4 + 0.003971 * phi4 * phi2 - 0.001529 * phi4 * phi4);
  const ny =
    phi *
    (1.007226 + 0.015085 * phi2 - 0.044475 * phi4 + 0.028874 * phi4 * phi2 - 0.005916 * phi4 * phi4);
  const x = 395.55 * nx + 1100.18;
  const y = -400.81 * ny + 623.68;
  return [Number(x.toFixed(2)), Number(y.toFixed(2))];
}

export interface WorldLake {
  id: string;
  nameTR: string;
  regionTR: string;
  poly: [number, number][];
  poly2026?: [number, number][];
  cx: number;
  cy: number;
  isMajor: boolean;
  freshwaterBonus: number;
  allowsFishingTrade: boolean;
  allowsLakesidePort: boolean;
}

export interface WorldRiver {
  id: string;
  nameTR: string;
  regionTR: string;
  points: [number, number][];
  width: number;
  isMajor: boolean;
  navigable: boolean;
  floodRisk: number;
}

export interface WorldCanal {
  id: string;
  nameTR: string;
  points: [number, number][];
  cx: number;
  cy: number;
  openYear: number;
  corridorTag?: string;
  borderCountries: string[];
}

export interface WorldGeoLabel {
  id: string;
  kind: 'ocean' | 'sea' | 'strait' | 'mountain' | 'island';
  nameTR: string;
  x: number;
  y: number;
  minZoom: number;
  maxZoom?: number;
  angleDeg?: number;
}

function buildOrganicEllipse(
  lon: number,
  lat: number,
  rxDeg: number,
  ryDeg: number,
  tiltDeg = 0
): [number, number][] {
  const pts: [number, number][] = [];
  const rad = (tiltDeg * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const sinT = Math.sin(rad);
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 1 + 0.1 * Math.sin(a * 3 + lon * 0.2) + 0.05 * Math.cos(a * 5);
    const dx = Math.cos(a) * rxDeg * wobble;
    const dy = Math.sin(a) * ryDeg * wobble;
    const rLon = lon + dx * cosT - dy * sinT;
    const rLat = lat + dx * sinT + dy * cosT;
    pts.push(projectLonLat(rLon, rLat));
  }
  return pts;
}

function makeLake(
  id: string,
  nameTR: string,
  regionTR: string,
  lon: number,
  lat: number,
  rxDeg: number,
  ryDeg: number,
  isMajor: boolean,
  tiltDeg = 0,
  opts?: { allowsFishingTrade?: boolean; allowsLakesidePort?: boolean; freshwaterBonus?: number; shrink2026Factor?: number }
): WorldLake {
  const poly = buildOrganicEllipse(lon, lat, rxDeg, ryDeg, tiltDeg);
  const poly2026 = opts?.shrink2026Factor
    ? buildOrganicEllipse(lon, lat, rxDeg * opts.shrink2026Factor, ryDeg * opts.shrink2026Factor, tiltDeg)
    : undefined;
  const [cx, cy] = projectLonLat(lon, lat);
  return {
    id,
    nameTR,
    regionTR,
    poly,
    poly2026,
    cx,
    cy,
    isMajor,
    freshwaterBonus: opts?.freshwaterBonus ?? (isMajor ? 14 : 8),
    allowsFishingTrade: opts?.allowsFishingTrade ?? isMajor,
    allowsLakesidePort: opts?.allowsLakesidePort ?? isMajor,
  };
}

function makeLakeFromCoords(
  id: string,
  nameTR: string,
  regionTR: string,
  coords: [number, number][],
  isMajor: boolean,
  opts?: { allowsFishingTrade?: boolean; allowsLakesidePort?: boolean; freshwaterBonus?: number }
): WorldLake {
  const poly = coords.map(([lon, lat]) => projectLonLat(lon, lat));
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return {
    id,
    nameTR,
    regionTR,
    poly,
    cx: Number(cx.toFixed(2)),
    cy: Number(cy.toFixed(2)),
    isMajor,
    freshwaterBonus: opts?.freshwaterBonus ?? (isMajor ? 15 : 9),
    allowsFishingTrade: opts?.allowsFishingTrade ?? true,
    allowsLakesidePort: opts?.allowsLakesidePort ?? true,
  };
}

function makeRiver(
  id: string,
  nameTR: string,
  regionTR: string,
  coords: [number, number][],
  width = 1.05,
  isMajor = true,
  navigable = true,
  floodRisk = 0.08
): WorldRiver {
  return {
    id,
    nameTR,
    regionTR,
    points: coords.map(([lon, lat]) => projectLonLat(lon, lat)),
    width,
    isMajor,
    navigable,
    floodRisk,
  };
}

function makeCanal(
  id: string,
  nameTR: string,
  coords: [number, number][],
  openYear: number,
  borderCountries: string[],
  corridorTag?: string
): WorldCanal {
  const pts = coords.map(([lon, lat]) => projectLonLat(lon, lat));
  const mid = pts[Math.floor(pts.length / 2)] || [0, 0];
  return {
    id,
    nameTR,
    points: pts,
    cx: mid[0],
    cy: mid[1],
    openYear,
    corridorTag,
    borderCountries,
  };
}

function makeGeoLabel(
  id: string,
  kind: WorldGeoLabel['kind'],
  nameTR: string,
  lon: number,
  lat: number,
  minZoom: number,
  maxZoom?: number,
  angleDeg = 0
): WorldGeoLabel {
  const [x, y] = projectLonLat(lon, lat);
  return { id, kind, nameTR, x, y, minZoom, maxZoom, angleDeg };
}

/**
 * Requested World Lakes including Marmara freshwater lakes (Sapanca & İznik)
 */
export const WORLD_LAKES: WorldLake[] = [
  makeLakeFromCoords('caspian', 'Hazar Denizi', 'Avrupa-Asya', [
    [47.5, 45.2], [51.2, 46.9], [53.2, 44.8], [52.9, 41.2], [54.1, 39.3], [53.6, 36.8],
    [50.2, 37.3], [49.1, 39.2], [50.3, 40.5], [48.6, 42.3], [47.2, 44.1],
  ], true, { freshwaterBonus: 12, allowsFishingTrade: true, allowsLakesidePort: true }),
  makeLake('baikal', 'Baykal Gölü', 'Rusya', 108.15, 53.50, 1.75, 2.35, true, 32),
  makeLakeFromCoords('victoria', 'Victoria Gölü', 'Afrika', [
    [32.2, -0.3], [33.8, 0.4], [34.7, -0.8], [34.1, -2.5], [32.4, -2.7], [31.6, -1.5],
  ], true),
  makeLake('tanganyika', 'Tanganika Gölü', 'Afrika', 29.60, -6.20, 0.62, 2.55, true, -8),
  makeLake('malawi', 'Malavi Gölü', 'Afrika', 34.50, -11.90, 0.48, 2.05, true, -4),
  makeLakeFromCoords('superior', 'Superior Gölü', 'Kuzey Amerika', [
    [-92.0, 46.8], [-89.4, 48.2], [-86.0, 48.6], [-84.5, 46.6], [-87.4, 46.4], [-90.8, 46.6],
  ], true),
  makeLakeFromCoords('michigan', 'Michigan Gölü', 'Kuzey Amerika', [
    [-87.6, 41.7], [-87.9, 44.5], [-86.2, 46.0], [-85.2, 45.6], [-86.4, 42.1],
  ], true),
  makeLakeFromCoords('huron', 'Huron Gölü', 'Kuzey Amerika', [
    [-84.5, 45.8], [-81.5, 46.1], [-79.9, 44.8], [-82.4, 43.0], [-83.8, 44.2],
  ], true),
  makeLake('erie', 'Erie Gölü', 'Kuzey Amerika', -81.20, 42.20, 1.32, 0.38, false, 18, { allowsFishingTrade: true, allowsLakesidePort: true }),
  makeLake('ontario', 'Ontario Gölü', 'Kuzey Amerika', -77.70, 43.65, 1.08, 0.32, false, 8, { allowsFishingTrade: true, allowsLakesidePort: true }),
  makeLake('aral', 'Aral Gölü', 'Orta Asya', 59.50, 45.20, 1.08, 1.02, true, 12, { shrink2026Factor: 0.34, allowsFishingTrade: true, allowsLakesidePort: false }),
  makeLake('van', 'Van Gölü', 'Türkiye', 42.88, 38.62, 0.68, 0.42, true, 22, { allowsFishingTrade: true, allowsLakesidePort: true }),
  makeLake('tuz', 'Tuz Gölü', 'Türkiye', 33.38, 38.78, 0.40, 0.50, false, -20, { freshwaterBonus: 5, allowsFishingTrade: false, allowsLakesidePort: false }),
  makeLake('iznik', 'İznik Gölü', 'Türkiye', 29.53, 40.44, 0.24, 0.11, false, 4, { freshwaterBonus: 7, allowsFishingTrade: true, allowsLakesidePort: false }),
  makeLake('sapanca', 'Sapanca Gölü', 'Türkiye', 30.26, 40.71, 0.18, 0.07, false, 3, { freshwaterBonus: 6, allowsFishingTrade: true, allowsLakesidePort: false }),
  makeLake('urmia', 'Urmiye Gölü', 'İran', 45.45, 37.70, 0.46, 0.52, false, -10, { shrink2026Factor: 0.42, freshwaterBonus: 6, allowsFishingTrade: false, allowsLakesidePort: false }),
  makeLake('dead_sea', 'Ölü Deniz', 'Orta Doğu', 35.48, 31.50, 0.14, 0.38, false, 0, { freshwaterBonus: 4, allowsFishingTrade: false, allowsLakesidePort: false }),
  makeLake('geneva', 'Cenevre Gölü', 'İsviçre-Fransa', 6.50, 46.44, 0.42, 0.14, false, 15, { freshwaterBonus: 10, allowsFishingTrade: true, allowsLakesidePort: true }),
  makeLake('ladoga', 'Ladoga Gölü', 'Rusya', 31.50, 60.85, 1.48, 0.98, true, -15),
  makeLake('onega', 'Onega Gölü', 'Rusya', 35.40, 61.75, 0.98, 0.80, true, -25),
];

/**
 * ONLY the exact 31 Major World Rivers requested
 */
export const WORLD_RIVERS: WorldRiver[] = [
  makeRiver('nil', 'Nil', 'Afrika', [[32.6, 0.5], [31.6, 4.9], [31.6, 11.8], [32.5, 15.6], [33.9, 17.7], [32.9, 24.1], [32.6, 25.7], [31.2, 30.0], [31.0, 31.4]], 1.45, true, true, 0.11),
  makeRiver('amazon', 'Amazon', 'Güney Amerika', [[-75.5, -10.5], [-73.2, -3.7], [-67.5, -2.5], [-60.0, -3.1], [-54.7, -2.4], [-49.8, -0.5]], 1.55, true, true, 0.14),
  makeRiver('kongo', 'Kongo', 'Afrika', [[26.2, -10.5], [25.2, 0.5], [21.5, 2.2], [17.5, -0.5], [15.3, -4.3], [12.3, -6.0]], 1.35, true, true, 0.10),
  makeRiver('mississippi', 'Mississippi', 'Kuzey Amerika', [[-95.2, 47.2], [-93.2, 44.9], [-90.2, 38.6], [-90.0, 35.1], [-91.2, 30.5], [-89.2, 29.1]], 1.4, true, true, 0.12),
  makeRiver('missouri', 'Missouri', 'Kuzey Amerika', [[-111.5, 45.9], [-103.5, 48.0], [-98.2, 43.1], [-94.6, 39.1], [-90.2, 38.8]], 1.15, true, true, 0.08),
  makeRiver('yangtze', 'Yangtze (Çang Jiang)', 'Çin', [[92.0, 33.5], [101.8, 26.5], [106.5, 29.5], [111.3, 30.7], [114.3, 30.6], [118.8, 32.1], [121.8, 31.3]], 1.45, true, true, 0.13),
  makeRiver('yellow', 'Sarı Irmak (Huang He)', 'Çin', [[96.5, 35.0], [103.8, 36.1], [108.9, 40.6], [110.2, 34.6], [114.5, 34.8], [119.2, 37.8]], 1.3, true, true, 0.14),
  makeRiver('ganj', 'Ganj', 'Hindistan', [[78.3, 30.1], [80.3, 26.5], [85.1, 25.6], [88.4, 24.8], [90.6, 22.8]], 1.35, true, true, 0.15),
  makeRiver('indus', 'İndus', 'Güney Asya', [[81.5, 31.3], [76.2, 34.4], [72.6, 33.9], [70.6, 29.4], [68.4, 25.4], [67.4, 24.0]], 1.25, true, true, 0.12),
  makeRiver('mekong', 'Mekong', 'Güneydoğu Asya', [[94.5, 33.2], [99.2, 26.8], [100.8, 21.8], [102.6, 17.9], [105.8, 15.1], [106.5, 9.9]], 1.25, true, true, 0.12),
  makeRiver('firat', 'Fırat', 'Türkiye-Orta Doğu', [[40.2, 39.7], [38.9, 38.8], [38.4, 37.5], [38.1, 36.2], [40.4, 35.1], [43.5, 33.4], [46.2, 31.1], [48.6, 29.9]], 1.25, true, true, 0.08),
  makeRiver('dicle', 'Dicle', 'Türkiye-Orta Doğu', [[39.8, 38.4], [41.5, 37.8], [42.6, 37.0], [43.2, 36.2], [44.4, 33.3], [46.9, 31.4], [48.6, 29.9]], 1.2, true, true, 0.08),
  makeRiver('tuna', 'Tuna', 'Avrupa', [[8.3, 48.0], [11.9, 48.9], [16.4, 48.2], [19.0, 47.5], [20.5, 44.8], [24.2, 43.7], [28.0, 44.9], [29.6, 45.2]], 1.3, true, true, 0.09),
  makeRiver('ren', 'Ren', 'Avrupa', [[9.1, 46.7], [7.6, 47.6], [8.2, 50.0], [6.8, 51.4], [4.2, 51.9]], 1.15, true, true, 0.07),
  makeRiver('volga', 'Volga', 'Rusya', [[32.6, 57.2], [38.9, 58.0], [44.0, 56.3], [49.1, 55.8], [46.0, 51.5], [44.5, 48.7], [48.0, 46.1]], 1.4, true, true, 0.09),
  makeRiver('don', 'Don', 'Rusya', [[38.3, 53.9], [40.2, 50.1], [43.5, 48.4], [39.7, 47.2]], 1.05, false, true, 0.06),
  makeRiver('dinyeper', 'Dinyeper', 'Doğu Avrupa', [[33.8, 55.6], [31.0, 52.5], [30.5, 50.4], [35.1, 47.8], [32.3, 46.5]], 1.2, true, true, 0.07),
  makeRiver('dinyester', 'Dinyester', 'Doğu Avrupa', [[23.0, 49.2], [26.5, 48.5], [29.1, 47.2], [30.45, 46.2]], 0.95, false, true, 0.06),
  makeRiver('po', 'Po', 'İtalya', [[7.1, 44.7], [9.2, 45.0], [11.6, 44.9], [12.5, 44.95]], 0.95, false, true, 0.08),
  makeRiver('seine', 'Seine', 'Fransa', [[4.7, 47.5], [2.35, 48.85], [1.1, 49.4], [0.1, 49.45]], 0.95, false, true, 0.07),
  makeRiver('thames', 'Thames', 'İngiltere', [[-1.9, 51.7], [-0.9, 51.45], [0.1, 51.5], [0.7, 51.48]], 0.85, false, true, 0.06),
  makeRiver('ob', 'Ob', 'Rusya', [[84.9, 52.4], [82.9, 55.0], [76.5, 61.0], [69.0, 61.1], [66.6, 66.5], [72.0, 68.5]], 1.25, true, true, 0.09),
  makeRiver('yenisey', 'Yenisey', 'Rusya', [[94.4, 51.7], [92.8, 56.0], [90.5, 58.2], [86.2, 65.8], [83.5, 70.5]], 1.25, true, true, 0.08),
  makeRiver('lena', 'Lena', 'Rusya', [[107.8, 54.0], [115.0, 59.5], [129.7, 62.0], [125.0, 68.5], [127.0, 72.5]], 1.25, true, true, 0.08),
  makeRiver('amur', 'Amur', 'Rusya-Çin', [[119.5, 53.3], [127.5, 50.2], [135.0, 48.5], [140.7, 53.0]], 1.2, true, true, 0.08),
  makeRiver('parana', 'Paraná', 'Güney Amerika', [[-48.0, -20.1], [-54.6, -25.5], [-58.8, -27.4], [-60.6, -32.9], [-58.4, -34.4]], 1.25, true, true, 0.10),
  makeRiver('orinoco', 'Orinoco', 'Güney Amerika', [[-65.2, 2.5], [-67.6, 5.6], [-63.5, 8.1], [-61.0, 9.2]], 1.1, false, true, 0.09),
  makeRiver('zambezi', 'Zambezi', 'Afrika', [[24.3, -11.4], [25.8, -17.9], [28.7, -16.5], [33.6, -16.2], [36.3, -18.8]], 1.15, true, true, 0.10),
  makeRiver('nijer', 'Nijer', 'Afrika', [[-10.5, 9.2], [-4.2, 14.5], [-0.1, 16.3], [2.1, 13.5], [6.7, 7.8], [6.1, 4.5]], 1.2, true, true, 0.09),
  makeRiver('colorado', 'Colorado', 'Kuzey Amerika', [[-105.8, 40.4], [-110.5, 37.2], [-114.7, 36.0], [-114.8, 31.8]], 1.05, false, false, 0.05),
  makeRiver('brahmaputra', 'Brahmaputra', 'Güney Asya', [[84.0, 29.5], [91.1, 29.3], [95.0, 27.9], [91.7, 26.2], [89.8, 24.2]], 1.2, true, true, 0.14),
];

/**
 * Exact 6 Strategic Canals (era-gated!)
 */
export const WORLD_CANALS: WorldCanal[] = [
  makeCanal('suez', 'Süveyş Kanalı', [[32.31, 31.26], [32.33, 30.58], [32.55, 29.96]], 1869, ['EGY'], 'suez'),
  makeCanal('panama', 'Panama Kanalı', [[-79.92, 9.36], [-79.75, 9.15], [-79.55, 8.94]], 1914, ['PAN', 'USA'], 'panama'),
  makeCanal('kiel', 'Kiel Kanalı', [[9.14, 53.89], [9.66, 54.18], [10.15, 54.37]], 1895, ['DEU']),
  makeCanal('corinth', 'Korint Kanalı', [[22.96, 37.95], [23.00, 37.92]], 1893, ['GRC']),
  makeCanal('volga_don', 'Volga-Don Kanalı', [[44.52, 48.55], [43.55, 48.62]], 1952, ['RUS']),
  makeCanal('white_sea_baltic', 'Beyaz Deniz-Baltık Kanalı', [[30.15, 59.95], [32.85, 61.85], [34.80, 64.50]], 1933, ['RUS']),
];

/**
 * Exact 5 Oceans, 23 Seas/Gulfs, 12 Straits, 15 Mountain Ranges, 20 Islands/Archipelagos
 */
export const WORLD_GEO_LABELS: WorldGeoLabel[] = [
  // 5 Oceans
  makeGeoLabel('oc_pacific_w', 'ocean', 'BÜYÜK OKYANUS (PASİFİK)', 168.0, 12.0, 0.7, 4.5),
  makeGeoLabel('oc_pacific_e', 'ocean', 'BÜYÜK OKYANUS (PASİFİK)', -135.0, -5.0, 0.7, 4.5),
  makeGeoLabel('oc_atlantic', 'ocean', 'ATLAS OKYANUSU (ATLANTİK)', -36.0, 18.0, 0.7, 4.5),
  makeGeoLabel('oc_indian', 'ocean', 'HİNT OKYANUSU', 76.0, -18.0, 0.7, 4.5),
  makeGeoLabel('oc_arctic', 'ocean', 'KUZEY BUZ DENİZİ (ARKTİK)', 15.0, 79.0, 0.7, 4.5),
  makeGeoLabel('oc_southern', 'ocean', 'GÜNEY OKYANUSU', 20.0, -56.0, 0.7, 4.5),

  // 23 Seas & Gulfs
  makeGeoLabel('sea_med', 'sea', 'Akdeniz', 18.5, 35.2, 1.5, 7.5),
  makeGeoLabel('sea_black', 'sea', 'Karadeniz', 34.0, 43.3, 2.0, 9.0),
  makeGeoLabel('sea_aegean', 'sea', 'Ege Denizi', 25.3, 38.4, 3.6, 12.0),
  makeGeoLabel('sea_marmara', 'sea', 'Marmara Denizi', 28.2, 40.7, 5.2, 16.0),
  makeGeoLabel('sea_red', 'sea', 'Kızıldeniz', 38.6, 20.5, 2.2, 9.0, -65),
  makeGeoLabel('sea_adriatic', 'sea', 'Adriyatik Denizi', 15.8, 42.5, 3.2, 10.5, -45),
  makeGeoLabel('sea_north', 'sea', 'Kuzey Denizi', 3.5, 56.5, 2.3, 9.0),
  makeGeoLabel('sea_baltic', 'sea', 'Baltık Denizi', 19.2, 58.2, 2.3, 9.5),
  makeGeoLabel('sea_norwegian', 'sea', 'Norveç Denizi', 2.0, 66.5, 1.9, 8.0),
  makeGeoLabel('sea_barents', 'sea', 'Barents Denizi', 40.0, 73.0, 1.9, 8.0),
  makeGeoLabel('sea_caribbean', 'sea', 'Karayip Denizi', -75.0, 15.5, 1.7, 7.5),
  makeGeoLabel('sea_arabian', 'sea', 'Umman Denizi', 64.5, 15.0, 1.8, 7.5),
  makeGeoLabel('sea_scs', 'sea', 'Güney Çin Denizi', 114.5, 13.5, 1.9, 8.0),
  makeGeoLabel('sea_ecs', 'sea', 'Doğu Çin Denizi', 125.0, 29.0, 2.5, 9.0),
  makeGeoLabel('sea_yellow', 'sea', 'Sarı Deniz', 123.5, 35.8, 3.0, 10.0),
  makeGeoLabel('sea_japan', 'sea', 'Japon Denizi', 134.5, 39.5, 2.2, 8.5),
  makeGeoLabel('sea_okhotsk', 'sea', 'Ohotsk Denizi', 148.5, 54.0, 2.0, 8.0),
  makeGeoLabel('sea_bering', 'sea', 'Bering Denizi', -175.0, 58.5, 1.9, 7.5),
  makeGeoLabel('gulf_persian', 'sea', 'Basra Körfezi', 51.5, 26.8, 3.1, 10.5),
  makeGeoLabel('gulf_mexico', 'sea', 'Meksika Körfezi', -90.0, 25.0, 1.7, 7.5),
  makeGeoLabel('gulf_bengal', 'sea', 'Bengal Körfezi', 88.5, 15.0, 1.9, 8.0),
  makeGeoLabel('gulf_aden', 'sea', 'Aden Körfezi', 48.0, 12.2, 3.2, 10.5),
  makeGeoLabel('gulf_hudson', 'sea', 'Hudson Körfezi', -85.0, 59.5, 2.0, 8.0),

  // 12 Straits
  makeGeoLabel('str_istanbul', 'strait', 'İstanbul Boğazı', 29.1, 41.2, 5.5),
  makeGeoLabel('str_canakkale', 'strait', 'Çanakkale Boğazı', 26.35, 40.15, 5.5),
  makeGeoLabel('str_gibraltar', 'strait', 'Cebelitarık Boğazı', -5.6, 35.95, 3.5),
  makeGeoLabel('str_hormuz', 'strait', 'Hürmüz Boğazı', 56.4, 26.55, 3.5),
  makeGeoLabel('str_malacca', 'strait', 'Malakka Boğazı', 100.8, 2.6, 3.2),
  makeGeoLabel('str_bab', 'strait', 'Babülmendep Boğazı', 43.35, 12.6, 3.6),
  makeGeoLabel('str_bering', 'strait', 'Bering Boğazı', -169.0, 65.8, 3.0),
  makeGeoLabel('str_dover', 'strait', 'Dover Boğazı', 1.45, 51.05, 5.0),
  makeGeoLabel('str_taiwan', 'strait', 'Tayvan Boğazı', 119.5, 24.4, 3.8),
  makeGeoLabel('str_korea', 'strait', 'Kore Boğazı', 129.5, 34.4, 4.2),
  makeGeoLabel('str_torres', 'strait', 'Torres Boğazı', 142.3, -10.2, 3.6),
  makeGeoLabel('str_magellan', 'strait', 'Macellan Boğazı', -70.5, -53.4, 3.4),

  // 15 Mountain Ranges
  makeGeoLabel('mnt_himalaya', 'mountain', 'Himalayalar', 84.5, 28.6, 1.9, 10.0),
  makeGeoLabel('mnt_andes', 'mountain', 'And Dağları', -69.5, -18.5, 1.8, 10.0, -75),
  makeGeoLabel('mnt_alps', 'mountain', 'Alpler', 10.2, 46.6, 3.2, 11.0),
  makeGeoLabel('mnt_caucasus', 'mountain', 'Kafkas Dağları', 43.5, 42.8, 3.4, 11.5),
  makeGeoLabel('mnt_ural', 'mountain', 'Ural Dağları', 59.5, 60.0, 2.0, 10.0, -80),
  makeGeoLabel('mnt_taurus', 'mountain', 'Toros Dağları', 33.8, 37.1, 4.4, 12.5),
  makeGeoLabel('mnt_pontic', 'mountain', 'Kuzey Anadolu Dağları', 37.8, 40.7, 4.6, 12.5),
  makeGeoLabel('mnt_zagros', 'mountain', 'Zagros Dağları', 49.0, 32.5, 3.2, 11.0, -45),
  makeGeoLabel('mnt_atlas', 'mountain', 'Atlas Dağları', -2.5, 32.8, 2.8, 10.0),
  makeGeoLabel('mnt_rockies', 'mountain', 'Kayalık Dağlar', -112.0, 46.5, 1.8, 9.5, -65),
  makeGeoLabel('mnt_appalachian', 'mountain', 'Apalaş Dağları', -80.5, 37.5, 2.4, 10.0, -50),
  makeGeoLabel('mnt_carpathians', 'mountain', 'Karpat Dağları', 24.5, 47.5, 3.6, 11.5),
  makeGeoLabel('mnt_pyrenees', 'mountain', 'Pireneler', 0.8, 42.7, 4.2, 12.5),
  makeGeoLabel('mnt_apennines', 'mountain', 'Apenin Dağları', 13.8, 42.3, 4.5, 12.5, -50),
  makeGeoLabel('mnt_dividing', 'mountain', 'Büyük Sıradağlar', 148.5, -31.5, 2.6, 10.5, -70),

  // 20 Major Islands & Archipelagos
  makeGeoLabel('isl_greenland', 'island', 'Grönland', -42.0, 72.0, 1.2, 7.5),
  makeGeoLabel('isl_britain', 'island', 'Büyük Britanya', -2.0, 54.0, 2.8, 9.5),
  makeGeoLabel('isl_ireland', 'island', 'İrlanda', -8.0, 53.3, 3.6, 10.5),
  makeGeoLabel('isl_iceland', 'island', 'İzlanda', -18.5, 65.0, 2.6, 9.5),
  makeGeoLabel('isl_madagascar', 'island', 'Madagaskar', 46.8, -19.2, 2.2, 9.0),
  makeGeoLabel('isl_borneo', 'island', 'Borneo', 114.5, 0.8, 2.4, 9.0),
  makeGeoLabel('isl_sumatra', 'island', 'Sumatra', 101.5, -0.5, 2.6, 9.5),
  makeGeoLabel('isl_java', 'island', 'Java', 110.2, -7.4, 3.2, 10.5),
  makeGeoLabel('isl_newguinea', 'island', 'Yeni Gine', 141.5, -5.0, 2.4, 9.0),
  makeGeoLabel('isl_japan', 'island', 'Japon Takımadaları', 138.5, 36.5, 2.3, 9.0),
  makeGeoLabel('isl_philippines', 'island', 'Filipinler', 122.0, 12.5, 2.5, 9.5),
  makeGeoLabel('isl_cuba', 'island', 'Küba', -79.0, 21.8, 2.8, 10.0),
  makeGeoLabel('isl_srilanka', 'island', 'Sri Lanka', 80.7, 7.8, 3.2, 10.5),
  makeGeoLabel('isl_taiwan', 'island', 'Tayvan', 121.0, 23.7, 3.6, 11.0),
  makeGeoLabel('isl_sicily', 'island', 'Sicilya', 14.1, 37.6, 4.5, 13.0),
  makeGeoLabel('isl_sardinia', 'island', 'Sardinya', 9.0, 40.0, 4.6, 13.0),
  makeGeoLabel('isl_cyprus', 'island', 'Kıbrıs', 33.3, 35.1, 4.4, 13.0),
  makeGeoLabel('isl_crete', 'island', 'Girit', 24.9, 35.2, 4.8, 13.5),
  makeGeoLabel('isl_nz', 'island', 'Yeni Zelanda', 172.5, -42.0, 2.2, 8.5),
  makeGeoLabel('isl_maldives', 'island', 'Maldivler', 73.2, 3.5, 3.4, 10.5),
];

export function getCanalAvailable(canal: WorldCanal, scenarioId: ScenarioId, day = 0): boolean {
  const startYear = Number(scenarioId) || 2026;
  const curYear = startYear + Math.floor(day / 365);
  if (canal.id === 'panama') {
    if (scenarioId === '1914') return day >= 198 || curYear >= 1915;
    return curYear >= 1914;
  }
  return curYear >= canal.openYear;
}

export function getEraLakePoly(lake: WorldLake, scenarioId: ScenarioId): [number, number][] {
  if (scenarioId === '2026' && lake.poly2026) {
    return lake.poly2026;
  }
  return lake.poly;
}

function pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function getNearestRiverForProvince(prov: Province): WorldRiver | null {
  let best: WorldRiver | null = null;
  let bestDist = 14;
  for (const rv of WORLD_RIVERS) {
    for (let i = 0; i < rv.points.length - 1; i++) {
      const d = pointToSegmentDist(
        prov.cx,
        prov.cy,
        rv.points[i][0],
        rv.points[i][1],
        rv.points[i + 1][0],
        rv.points[i + 1][1]
      );
      if (d < bestDist) {
        bestDist = d;
        best = rv;
      }
    }
  }
  return best;
}

export function getNearestLakeForProvince(prov: Province): WorldLake | null {
  let best: WorldLake | null = null;
  let bestDist = 20;
  for (const lk of WORLD_LAKES) {
    const d = Math.hypot(prov.cx - lk.cx, prov.cy - lk.cy);
    if (d < bestDist) {
      bestDist = d;
      best = lk;
    }
  }
  return best;
}

export function processHydrologyDaily(state: GameState): void {
  // Decay active floods and run occasional realistic river floods (low probability)
  for (const p of Object.values(state.provinces)) {
    if (p.floodUntilDay && p.floodUntilDay <= state.day) {
      p.floodUntilDay = undefined;
    }
  }
  if (state.day % 45 === 0 && Math.random() < 0.25) {
    const allProvs = Object.values(state.provinces);
    const riverProvs = allProvs.filter((p) => p.riverNearId || p.riverRole);
    if (riverProvs.length > 0) {
      const target = riverProvs[Math.floor(Math.random() * riverProvs.length)];
      if (!target.floodUntilDay) {
        target.floodUntilDay = state.day + 14;
        target.loyalty = Math.max(5, target.loyalty - 3);
      }
    }
  }
}

export const REAL_DAMS_BY_COUNTRY: Record<string, string[]> = {
  TUR: ['Atatürk Barajı', 'Keban Barajı', 'Ilısu Barajı', 'Karakaya Barajı', 'Deriner Barajı', 'Hirfanlı Barajı', 'Oymapınar Barajı', 'Birecik Barajı', 'Yusufeli Barajı', 'Altınkaya Barajı'],
  EGY: ['Aswan Yüksek Barajı', 'Esna Barajı', 'Nag Hammadi Barajı'],
  ETH: ['Büyük Etiyopya Rönesans Barajı (GERD)', 'Gilgel Gibe III Barajı', 'Tekeze Barajı'],
  SDN: ['Merowe Barajı', 'Roseires Barajı', 'Sennar Barajı'],
  CHN: ['Üç Boğaz Barajı (Three Gorges)', 'Baihetan Barajı', 'Xiluodu Barajı', 'Xiangjiaba Barajı', 'Longtan Barajı'],
  USA: ['Hoover Barajı', 'Grand Coulee Barajı', 'Glen Canyon Barajı', 'Oroville Barajı', 'Shasta Barajı', 'Chief Joseph Barajı'],
  BRA: ['Itaipu Barajı', 'Tucuruí Barajı', 'Belo Monte Barajı', 'Ilha Solteira Barajı'],
  VEN: ['Guri (Simón Bolívar) Barajı', 'Caruachi Barajı'],
  PRY: ['Itaipu Barajı', 'Yacyretá Barajı'],
  RUS: ['Sayano-Şuşenskaya Barajı', 'Bratsk Barajı', 'Krasnoyarsk Barajı', 'Voljskaya Barajı', 'Boguchany Barajı'],
  CAN: ['Robert-Bourassa Barajı', 'Daniel-Johnson Barajı', 'W.A.C. Bennett Barajı', 'Mica Barajı'],
  IND: ['Bhakra Nangal Barajı', 'Tehri Barajı', 'Sardar Sarovar Barajı', 'Hirakud Barajı'],
  PAK: ['Tarbela Barajı', 'Mangla Barajı', 'Diamer-Bhasha Barajı'],
  IRQ: ['Musul Barajı', 'Hadise Barajı', 'Dokan Barajı'],
  SYR: ['Tabka (Fırat) Barajı', 'Tişrin Barajı', 'Baas Barajı'],
  IRN: ['Karun-3 Barajı', 'Kerkhe Barajı', 'Dez Barajı', 'Şehid Abbaspur Barajı'],
  CHE: ['Grande Dixence Barajı', 'Mauvoisin Barajı'],
  NOR: ['Altavatn Barajı', 'Blåsjø Barajı'],
  ZMB: ['Kariba Barajı', 'Kafue Gorge Barajı'],
  GHA: ['Akosombo Barajı', 'Bui Barajı'],
  COD: ['Inga I & II Barajı'],
  TJK: ['Nurek Barajı', 'Rogun Barajı'],
  KGZ: ['Toktogul Barajı'],
  JPN: ['Kurobe Barajı', 'Okutadami Barajı'],
  FRA: ['Serre-Ponçon Barajı', 'Roselend Barajı'],
  ESP: ['Almendra Barajı', 'Alcántara Barajı'],
};

const REAL_DAMS_BY_RIVER_ROLE: Record<string, string> = {
  euphrates_up: 'Atatürk Barajı',
  euphrates_mid: 'Tabka Barajı',
  euphrates_down: 'Hadise Barajı',
  tigris_up: 'Ilısu Barajı',
  tigris_down: 'Musul Barajı',
  nile_up: 'Büyük Etiyopya Rönesans Barajı (GERD)',
  nile_mid: 'Merowe Barajı',
  nile_down: 'Aswan Yüksek Barajı',
  yangtze_up: 'Baihetan Barajı',
  yangtze_mid: 'Üç Boğaz Barajı (Three Gorges)',
  indus_up: 'Tarbela Barajı',
  danube_mid: 'Demir Kapı (Đerdap) Barajı',
  colorado_mid: 'Hoover Barajı',
  parana_mid: 'Itaipu Barajı',
};

export function getProvinceDamName(prov: Province): string {
  if (prov.damName && prov.damName.trim().length > 0) return prov.damName;
  if (prov.riverRole && REAL_DAMS_BY_RIVER_ROLE[prov.riverRole]) {
    return REAL_DAMS_BY_RIVER_ROLE[prov.riverRole];
  }
  const pool = REAL_DAMS_BY_COUNTRY[prov.core] || REAL_DAMS_BY_COUNTRY[prov.owner];
  if (pool && pool.length > 0) {
    return pool[prov.id % pool.length];
  }
  return `${prov.name} Hidroelektrik Barajı`;
}

export function assignRealDamNamesToProvinces(provinces: Record<number, Province>): void {
  const usedNamesByCountry: Record<string, number> = {};
  for (const prov of Object.values(provinces)) {
    const rv = getNearestRiverForProvince(prov);
    if (rv) prov.riverNearId = rv.id;
    const lk = getNearestLakeForProvince(prov);
    if (lk) prov.lakeNearId = lk.id;

    const hasDam = (prov.buildings?.dam || 0) > 0;
    if (prov.riverRole && REAL_DAMS_BY_RIVER_ROLE[prov.riverRole]) {
      prov.damName = REAL_DAMS_BY_RIVER_ROLE[prov.riverRole];
    } else if (hasDam) {
      const ownerKey = prov.core || prov.owner;
      const pool = REAL_DAMS_BY_COUNTRY[ownerKey];
      if (pool && pool.length > 0) {
        const idx = usedNamesByCountry[ownerKey] || 0;
        usedNamesByCountry[ownerKey] = idx + 1;
        prov.damName = idx < pool.length ? pool[idx] : `${prov.name} Barajı`;
      } else {
        prov.damName = `${prov.name} Barajı`;
      }
    }
  }
}

export interface CountryNewspaperProfile {
  masthead: string;
  tagline: string;
  toneLabel: string;
}

const SPECIFIC_NEWSPAPERS: Record<string, CountryNewspaperProfile> = {
  TUR: { masthead: 'Ulus & İstikbal Gazetesi', tagline: 'Ankara Baskısı', toneLabel: 'Devlet ve Halk Nabzı' },
  USA: { masthead: 'The Capitol Chronicle', tagline: 'Washington Edition', toneLabel: 'Küresel Finans ve Strateji' },
  GBR: { masthead: 'The London Imperial Gazette', tagline: 'Westminster Dispatch', toneLabel: 'Denizcilik ve Diplomasi' },
  FRA: { masthead: "Le Courrier d'État", tagline: 'Édition de Paris', toneLabel: 'Kıta Politikası' },
  DEU: { masthead: 'Berliner Staatsblatt', tagline: 'Reichs- & Bundesausgabe', toneLabel: 'Sanayi ve Jeopolitik' },
  RUS: { masthead: 'Moskovskiy Vestnik', tagline: 'Kremlin Bülteni', toneLabel: 'Avrasya Güvenliği' },
  CHN: { masthead: 'Pekin Halk Postası', tagline: 'Merkez Komite Baskısı', toneLabel: 'Sanayi ve Pasifik Dengesi' },
  JPN: { masthead: 'Tokyo Shimbun', tagline: 'İmparatorluk & Pasifik Baskısı', toneLabel: 'Teknoloji ve Deniz Ticareti' },
  ITA: { masthead: 'Corriere di Roma', tagline: 'Edizione Nazionale', toneLabel: 'Akdeniz Havzası' },
  IRN: { masthead: 'Tahran Devlet Gazetesi', tagline: 'Başkent Bülteni', toneLabel: 'Bölgesel Enerji ve Diplomasi' },
  EGY: { masthead: 'El-Ehram Kahire', tagline: 'Nil Havzası Baskısı', toneLabel: 'Süveyş ve Ortadoğu' },
  IND: { masthead: 'The Delhi Sovereign', tagline: 'National Dispatch', toneLabel: 'Hint Okyanusu & Ekonomi' },
  BRA: { masthead: 'Jornal do Planalto', tagline: 'Edição Brasília', toneLabel: 'Güney Amerika & Emtia' },
};

export function getCountryNewspaperProfile(country?: Country): CountryNewspaperProfile {
  if (!country) {
    return { masthead: 'Dünya Postası', tagline: 'Küresel Telgraf Servisi', toneLabel: 'Uluslararası' };
  }
  if (SPECIFIC_NEWSPAPERS[country.id]) {
    return SPECIFIC_NEWSPAPERS[country.id];
  }
  const cName = country.customName || country.nameTR;
  if (country.government === 'monarchy' || country.government === 'absolute_monarchy') {
    return { masthead: `${cName} Saray Ceridesi`, tagline: `${country.capital} Kraliyet Baskısı`, toneLabel: 'Hanedan & Devlet' };
  }
  if (country.government === 'military_dict' || country.government === 'one_party') {
    return { masthead: `${cName} Resmi Bülteni`, tagline: `${country.capital} Merkez Yayını`, toneLabel: 'Devlet & Güvenlik' };
  }
  return { masthead: `${cName} Ulusal Postası`, tagline: `${country.capital} Baskısı`, toneLabel: 'Siyaset & Ekonomi' };
}
