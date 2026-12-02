import { Country, Province } from '../types/game';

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
  poly: [number, number][];
  cx: number;
  cy: number;
  isMajor: boolean;
}

export interface WorldRiver {
  id: string;
  nameTR: string;
  points: [number, number][];
  width: number;
  isMajor: boolean;
}

export interface WorldCanal {
  id: string;
  nameTR: string;
  points: [number, number][];
  cx: number;
  cy: number;
}

function makeLake(
  id: string,
  nameTR: string,
  lon: number,
  lat: number,
  rxDeg: number,
  ryDeg: number,
  isMajor: boolean,
  tiltDeg = 0
): WorldLake {
  const pts: [number, number][] = [];
  const rad = (tiltDeg * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const sinT = Math.sin(rad);
  const steps = 20;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Slight organic perturbation so lakes look natural rather than rigid circles
    const wobble = 1 + 0.12 * Math.sin(a * 3 + lon * 0.2) + 0.06 * Math.cos(a * 5);
    const dx = Math.cos(a) * rxDeg * wobble;
    const dy = Math.sin(a) * ryDeg * wobble;
    const rLon = lon + dx * cosT - dy * sinT;
    const rLat = lat + dx * sinT + dy * cosT;
    pts.push(projectLonLat(rLon, rLat));
  }
  const [cx, cy] = projectLonLat(lon, lat);
  return { id, nameTR, poly: pts, cx, cy, isMajor };
}

function makeLakeFromCoords(id: string, nameTR: string, coords: [number, number][], isMajor: boolean): WorldLake {
  const poly = coords.map(([lon, lat]) => projectLonLat(lon, lat));
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return { id, nameTR, poly, cx: Number(cx.toFixed(2)), cy: Number(cy.toFixed(2)), isMajor };
}

function makeRiver(id: string, nameTR: string, coords: [number, number][], width = 1.2, isMajor = true): WorldRiver {
  return {
    id,
    nameTR,
    points: coords.map(([lon, lat]) => projectLonLat(lon, lat)),
    width,
    isMajor,
  };
}

function makeCanal(id: string, nameTR: string, coords: [number, number][]): WorldCanal {
  const pts = coords.map(([lon, lat]) => projectLonLat(lon, lat));
  const mid = pts[Math.floor(pts.length / 2)] || [0, 0];
  return {
    id,
    nameTR,
    points: pts,
    cx: mid[0],
    cy: mid[1],
  };
}

export const WORLD_LAKES: WorldLake[] = [
  // Turkey & Anatolia Lakes (exact geographic positions)
  makeLake('iznik', 'İznik Gölü', 29.53, 40.43, 0.28, 0.13, false, 8),
  makeLake('sapanca', 'Sapanca Gölü', 30.26, 40.71, 0.17, 0.08, false, -5),
  makeLake('ulubat', 'Uluabat Gölü', 28.60, 40.16, 0.16, 0.09, false, 10),
  makeLake('manyas', 'Manyas Kuş Gölü', 27.96, 40.19, 0.14, 0.09, false, 0),
  makeLake('tuz', 'Tuz Gölü', 33.38, 38.78, 0.45, 0.55, true, -20),
  makeLake('van', 'Van Gölü', 42.88, 38.62, 0.72, 0.46, true, 22),
  makeLake('beysehir', 'Beyşehir Gölü', 31.52, 37.78, 0.26, 0.22, false, -25),
  makeLake('egirdir', 'Eğirdir Gölü', 30.86, 38.05, 0.15, 0.28, false, 5),
  makeLake('burdur', 'Burdur Gölü', 30.18, 37.74, 0.18, 0.11, false, 35),
  makeLake('bafa', 'Bafa Gölü', 27.46, 37.50, 0.14, 0.08, false, -12),
  makeLake('hazar', 'Hazar Gölü', 39.42, 38.48, 0.16, 0.07, false, 18),
  makeLake('cildir', 'Çıldır Gölü', 43.25, 41.04, 0.16, 0.12, false, 0),

  // Europe
  makeLake('ladoga', 'Ladoga Gölü', 31.50, 60.85, 1.55, 1.05, true, -15),
  makeLake('onega', 'Onega Gölü', 35.40, 61.75, 1.05, 0.85, true, -25),
  makeLake('vanern', 'Vänern Gölü', 13.30, 58.90, 0.85, 0.55, false, 20),
  makeLake('vattern', 'Vättern Gölü', 14.60, 58.40, 0.35, 0.65, false, 10),
  makeLake('peipus', 'Peipus Gölü', 27.50, 58.65, 0.48, 0.52, false, 5),
  makeLake('geneva', 'Cenevre Gölü', 6.50, 46.44, 0.45, 0.15, false, 15),
  makeLake('constance', 'Konstanz Gölü', 9.35, 47.62, 0.36, 0.12, false, -20),
  makeLake('balaton', 'Balaton Gölü', 17.75, 46.85, 0.48, 0.12, false, 18),
  makeLake('garda', 'Garda Gölü', 10.65, 45.65, 0.15, 0.30, false, 12),
  makeLake('ohrid', 'Ohri Gölü', 20.72, 41.04, 0.15, 0.22, false, 0),

  // Middle East & Central Asia
  makeLakeFromCoords('caspian', 'Hazar Denizi', [
    [47.5, 45.2], [51.2, 46.9], [53.2, 44.8], [52.9, 41.2], [54.1, 39.3], [53.6, 36.8],
    [50.2, 37.3], [49.1, 39.2], [50.3, 40.5], [48.6, 42.3], [47.2, 44.1],
  ], true),
  makeLake('urmia', 'Urmiye Gölü', 45.45, 37.70, 0.48, 0.56, true, -10),
  makeLake('dead_sea', 'Lut Gölü (Ölü Deniz)', 35.48, 31.50, 0.16, 0.42, false, 0),
  makeLake('tiberias', 'Taberiye Gölü', 35.58, 32.81, 0.12, 0.14, false, 0),
  makeLake('aral', 'Aral Gölü', 59.50, 45.20, 1.10, 1.05, true, 12),
  makeLake('balkhash', 'Balkaş Gölü', 75.20, 46.20, 2.30, 0.48, true, 15),
  makeLake('issyk_kul', 'Issık Göl', 77.25, 42.42, 0.95, 0.32, false, 5),
  makeLake('baikal', 'Baykal Gölü', 108.15, 53.50, 1.85, 2.45, true, 32),
  makeLake('qinghai', 'Qinghai Gölü', 100.20, 36.90, 0.72, 0.44, false, -10),
  makeLake('poyang', 'Poyang Gölü', 116.25, 29.10, 0.50, 0.62, false, 5),
  makeLake('tonle_sap', 'Tonlé Sap Gölü', 104.10, 12.85, 0.65, 0.40, false, -25),

  // Africa
  makeLakeFromCoords('victoria', 'Victoria Gölü', [
    [32.2, -0.3], [33.8, 0.4], [34.7, -0.8], [34.1, -2.5], [32.4, -2.7], [31.6, -1.5],
  ], true),
  makeLake('tanganyika', 'Tanganyika Gölü', 29.60, -6.20, 0.65, 2.70, true, -8),
  makeLake('malawi', 'Malawi (Nyasa) Gölü', 34.50, -11.90, 0.52, 2.15, true, -4),
  makeLake('turkana', 'Turkana Gölü', 36.00, 3.60, 0.35, 1.15, false, -10),
  makeLake('chad', 'Çad Gölü', 14.00, 13.20, 0.88, 0.75, true, -18),
  makeLake('tana', 'Tana Gölü', 37.30, 12.00, 0.42, 0.40, false, 0),
  makeLake('nasser', 'Nasır Gölü', 32.40, 22.80, 0.38, 1.25, false, 12),

  // Americas & Oceania
  makeLakeFromCoords('superior', 'Superior Gölü', [
    [-92.0, 46.8], [-89.4, 48.2], [-86.0, 48.6], [-84.5, 46.6], [-87.4, 46.4], [-90.8, 46.6],
  ], true),
  makeLakeFromCoords('michigan', 'Michigan Gölü', [
    [-87.6, 41.7], [-87.9, 44.5], [-86.2, 46.0], [-85.2, 45.6], [-86.4, 42.1],
  ], true),
  makeLakeFromCoords('huron', 'Huron Gölü', [
    [-84.5, 45.8], [-81.5, 46.1], [-79.9, 44.8], [-82.4, 43.0], [-83.8, 44.2],
  ], true),
  makeLake('erie', 'Erie Gölü', -81.20, 42.20, 1.40, 0.42, false, 18),
  makeLake('ontario', 'Ontario Gölü', -77.70, 43.65, 1.15, 0.35, false, 8),
  makeLake('great_bear', 'Büyük Ayı Gölü', -121.00, 66.00, 2.30, 1.05, true, 18),
  makeLake('great_slave', 'Büyük Esir Gölü', -114.00, 61.50, 2.20, 0.82, true, 22),
  makeLake('winnipeg', 'Winnipeg Gölü', -97.40, 52.20, 0.85, 1.65, true, -8),
  makeLake('great_salt', 'Büyük Tuz Gölü', -112.50, 41.10, 0.55, 0.50, false, -10),
  makeLake('titicaca', 'Titicaca Gölü', -69.35, -15.85, 0.72, 0.55, true, -28),
  makeLake('maracaibo', 'Maracaibo Gölü', -71.55, 9.80, 0.62, 0.82, false, 5),
  makeLake('eyre', 'Eyre Gölü', 137.30, -28.40, 0.85, 0.65, false, 15),
];

export const WORLD_RIVERS: WorldRiver[] = [
  // Turkey & Anatolia
  makeRiver('kizilirmak', 'Kızılırmak', [[37.8, 39.8], [35.4, 39.2], [33.8, 39.5], [34.3, 40.7], [35.6, 41.2], [35.95, 41.72]], 1.25, true),
  makeRiver('sakarya', 'Sakarya Nehri', [[31.1, 39.1], [30.6, 40.0], [30.4, 40.7], [30.65, 41.12]], 1.1, false),
  makeRiver('yesilirmak', 'Yeşilırmak', [[37.2, 40.3], [36.5, 40.6], [36.65, 41.38]], 1.0, false),
  makeRiver('firat', 'Fırat Nehri', [[40.2, 39.7], [38.9, 38.8], [38.4, 37.5], [38.1, 36.2], [40.4, 35.1], [43.5, 33.4], [46.2, 31.1], [48.6, 29.9]], 1.45, true),
  makeRiver('dicle', 'Dicle Nehri', [[39.8, 38.4], [41.5, 37.8], [42.6, 37.0], [43.2, 36.2], [44.4, 33.3], [46.9, 31.4], [48.6, 29.9]], 1.35, true),
  makeRiver('seyhan', 'Seyhan Nehri', [[35.9, 37.8], [35.3, 37.0], [35.0, 36.75]], 0.95, false),
  makeRiver('bmenderes', 'Büyük Menderes', [[29.9, 38.1], [28.6, 37.9], [27.2, 37.55]], 0.95, false),
  makeRiver('gediz', 'Gediz Nehri', [[29.6, 38.9], [28.3, 38.55], [26.85, 38.58]], 0.9, false),
  makeRiver('susurluk', 'Susurluk Çayı', [[28.7, 39.2], [28.15, 39.85], [28.42, 40.38]], 0.85, false),
  makeRiver('ceyhan', 'Ceyhan Nehri', [[37.0, 38.2], [36.2, 37.4], [35.55, 36.7]], 0.95, false),
  makeRiver('goksu', 'Göksu Nehri', [[32.4, 37.1], [33.4, 36.65], [34.02, 36.32]], 0.85, false),
  makeRiver('coruh', 'Çoruh Nehri', [[40.4, 40.25], [41.55, 40.9], [41.58, 41.6]], 0.9, false),
  makeRiver('aras', 'Aras Nehri', [[41.3, 39.4], [43.5, 40.05], [46.5, 39.1], [48.55, 40.0]], 1.05, false),
  makeRiver('meric', 'Meriç Nehri', [[24.3, 42.1], [26.5, 41.6], [26.2, 40.8]], 1.05, false),

  // Europe
  makeRiver('tuna', 'Tuna Nehri', [[8.3, 48.0], [11.9, 48.9], [16.4, 48.2], [19.0, 47.5], [20.5, 44.8], [24.2, 43.7], [28.0, 44.9], [29.6, 45.2]], 1.5, true),
  makeRiver('ren', 'Ren Nehri', [[9.1, 46.7], [7.6, 47.6], [8.2, 50.0], [6.8, 51.4], [4.2, 51.9]], 1.3, true),
  makeRiver('elbe', 'Elbe Nehri', [[15.5, 50.6], [13.7, 51.1], [11.6, 52.1], [9.9, 53.5], [8.7, 53.9]], 1.1, false),
  makeRiver('sen', 'Sen Nehri', [[4.7, 47.5], [2.35, 48.85], [1.1, 49.4], [0.1, 49.45]], 1.05, false),
  makeRiver('loire', 'Loire Nehri', [[4.1, 44.8], [2.8, 47.0], [0.7, 47.4], [-2.15, 47.25]], 1.05, false),
  makeRiver('rhone', 'Rhône Nehri', [[8.2, 46.5], [6.1, 46.2], [4.85, 45.7], [4.8, 43.4]], 1.0, false),
  makeRiver('ebro', 'Ebro Nehri', [[-4.1, 43.0], [-1.6, 42.1], [0.5, 41.1], [0.85, 40.7]], 0.95, false),
  makeRiver('thames', 'Thames Nehri', [[-1.9, 51.7], [-0.9, 51.45], [0.1, 51.5], [0.7, 51.48]], 0.9, false),
  makeRiver('vistula', 'Vistül Nehri', [[19.0, 49.7], [20.0, 50.1], [21.0, 52.2], [18.95, 54.35]], 1.15, false),
  makeRiver('dinyester', 'Dinyester Nehri', [[23.0, 49.2], [26.5, 48.5], [29.1, 47.2], [30.45, 46.2]], 1.05, false),
  makeRiver('po', 'Po Nehri', [[7.1, 44.7], [9.2, 45.0], [11.6, 44.9], [12.5, 44.95]], 1.0, false),
  makeRiver('dinyeper', 'Dinyeper Nehri', [[33.8, 55.6], [31.0, 52.5], [30.5, 50.4], [35.1, 47.8], [32.3, 46.5]], 1.35, true),
  makeRiver('don', 'Don Nehri', [[38.3, 53.9], [40.2, 50.1], [43.5, 48.4], [39.7, 47.2]], 1.2, false),
  makeRiver('volga', 'Volga Nehri', [[32.6, 57.2], [38.9, 58.0], [44.0, 56.3], [49.1, 55.8], [46.0, 51.5], [44.5, 48.7], [48.0, 46.1]], 1.65, true),

  // Middle East, Africa & Asia
  makeRiver('nil', 'Nil Nehri', [[32.6, 0.5], [31.6, 4.9], [31.6, 11.8], [32.5, 15.6], [33.9, 17.7], [32.9, 24.1], [32.6, 25.7], [31.2, 30.0], [31.0, 31.4]], 1.7, true),
  makeRiver('kongo', 'Kongo Nehri', [[26.2, -10.5], [25.2, 0.5], [21.5, 2.2], [17.5, -0.5], [15.3, -4.3], [12.3, -6.0]], 1.55, true),
  makeRiver('nijer', 'Nijer Nehri', [[-10.5, 9.2], [-4.2, 14.5], [-0.1, 16.3], [2.1, 13.5], [6.7, 7.8], [6.1, 4.5]], 1.4, true),
  makeRiver('zambezi', 'Zambezi Nehri', [[24.3, -11.4], [25.8, -17.9], [28.7, -16.5], [33.6, -16.2], [36.3, -18.8]], 1.3, true),
  makeRiver('amuderya', 'Amu Derya (Ceyhun)', [[71.5, 37.1], [66.2, 37.8], [62.5, 40.5], [59.8, 43.4]], 1.25, true),
  makeRiver('siriderya', 'Siri Derya (Seyhun)', [[72.5, 40.9], [68.8, 41.2], [65.5, 44.8], [61.2, 46.0]], 1.2, false),
  makeRiver('indus', 'İndus Nehri', [[81.5, 31.3], [76.2, 34.4], [72.6, 33.9], [70.6, 29.4], [68.4, 25.4], [67.4, 24.0]], 1.45, true),
  makeRiver('ganj', 'Ganj Nehri', [[78.3, 30.1], [80.3, 26.5], [85.1, 25.6], [88.4, 24.8], [90.6, 22.8]], 1.55, true),
  makeRiver('brahmaputra', 'Brahmaputra Nehri', [[84.0, 29.5], [91.1, 29.3], [95.0, 27.9], [91.7, 26.2], [89.8, 24.2]], 1.35, true),
  makeRiver('mekong', 'Mekong Nehri', [[94.5, 33.2], [99.2, 26.8], [100.8, 21.8], [102.6, 17.9], [105.8, 15.1], [106.5, 9.9]], 1.45, true),
  makeRiver('yangtze', 'Yangtze Nehri', [[92.0, 33.5], [101.8, 26.5], [106.5, 29.5], [111.3, 30.7], [114.3, 30.6], [118.8, 32.1], [121.8, 31.3]], 1.65, true),
  makeRiver('yellow', 'Sarı Nehir', [[96.5, 35.0], [103.8, 36.1], [108.9, 40.6], [110.2, 34.6], [114.5, 34.8], [119.2, 37.8]], 1.5, true),
  makeRiver('ob', 'Ob Nehri', [[84.9, 52.4], [82.9, 55.0], [76.5, 61.0], [69.0, 61.1], [66.6, 66.5], [72.0, 68.5]], 1.45, true),
  makeRiver('yenisey', 'Yenisey Nehri', [[94.4, 51.7], [92.8, 56.0], [90.5, 58.2], [86.2, 65.8], [83.5, 70.5]], 1.45, true),
  makeRiver('lena', 'Lena Nehri', [[107.8, 54.0], [115.0, 59.5], [129.7, 62.0], [125.0, 68.5], [127.0, 72.5]], 1.45, true),
  makeRiver('amur', 'Amur Nehri', [[119.5, 53.3], [127.5, 50.2], [135.0, 48.5], [140.7, 53.0]], 1.35, true),

  // Americas & Oceania
  makeRiver('mississippi', 'Mississippi Nehri', [[-95.2, 47.2], [-93.2, 44.9], [-90.2, 38.6], [-90.0, 35.1], [-91.2, 30.5], [-89.2, 29.1]], 1.65, true),
  makeRiver('missouri', 'Missouri Nehri', [[-111.5, 45.9], [-103.5, 48.0], [-98.2, 43.1], [-94.6, 39.1], [-90.2, 38.8]], 1.35, true),
  makeRiver('riogrande', 'Rio Grande', [[-107.5, 37.8], [-106.7, 35.1], [-105.0, 30.8], [-101.2, 29.3], [-97.2, 25.95]], 1.2, false),
  makeRiver('kolorado', 'Kolorado Nehri', [[-105.8, 40.4], [-110.5, 37.2], [-114.7, 36.0], [-114.8, 31.8]], 1.2, false),
  makeRiver('mackenzie', 'Mackenzie Nehri', [[-117.5, 61.3], [-121.3, 61.8], [-126.5, 64.9], [-134.5, 68.8]], 1.35, true),
  makeRiver('amazon', 'Amazon Nehri', [[-75.5, -10.5], [-73.2, -3.7], [-67.5, -2.5], [-60.0, -3.1], [-54.7, -2.4], [-49.8, -0.5]], 1.8, true),
  makeRiver('parana', 'Paraná Nehri', [[-48.0, -20.1], [-54.6, -25.5], [-58.8, -27.4], [-60.6, -32.9], [-58.4, -34.4]], 1.45, true),
  makeRiver('orinoco', 'Orinoco Nehri', [[-65.2, 2.5], [-67.6, 5.6], [-63.5, 8.1], [-61.0, 9.2]], 1.25, false),
  makeRiver('murray', 'Murray-Darling Nehri', [[149.8, -28.8], [145.8, -30.1], [142.1, -34.2], [138.9, -35.5]], 1.25, true),
];

export const WORLD_CANALS: WorldCanal[] = [
  makeCanal('suez', 'Süveyş Kanalı', [[32.31, 31.26], [32.33, 30.58], [32.55, 29.96]]),
  makeCanal('panama', 'Panama Kanalı', [[-79.92, 9.36], [-79.75, 9.15], [-79.55, 8.94]]),
  makeCanal('kiel', 'Kiel Kanalı', [[9.14, 53.89], [9.66, 54.18], [10.15, 54.37]]),
  makeCanal('corinth', 'Korint Kanalı', [[22.96, 37.95], [23.00, 37.92]]),
  makeCanal('volga_don', 'Volga-Don Kanalı', [[44.52, 48.55], [43.55, 48.62]]),
];

const REAL_DAMS_BY_COUNTRY: Record<string, string[]> = {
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
