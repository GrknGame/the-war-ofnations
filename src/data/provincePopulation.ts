import { Country, GameState, Province } from '../types/game';
import { computeConscriptionPoolBonus } from '../engine/globalBankingAndGovernance';

export interface ProvincePopulationEntry {
  id: number;
  code: string;
  name: string;
  population: number;
  areaKm2: number;
  urbanizationPct: number;
  estimated?: boolean;
}

/**
 * Faz 1: Türkiye 81 İl — TÜİK ADNKS (2025/2026) gerçek il nüfusları, yüzölçümü (km²) ve şehirleşme oranları.
 * Diğer kıtalar (Avrupa, Asya, Afrika, Amerika, Okyanusya) kullanıcı onayı sonrası eklenecek; şimdilik tahmini/kademeli.
 */
export const TURKEY_PROVINCE_POPULATIONS: ProvincePopulationEntry[] = [
  { id: 611, code: 'TR.34', name: 'İstanbul', population: 15701602, areaKm2: 5461, urbanizationPct: 98.4 },
  { id: 585, code: 'TR.68', name: 'Ankara', population: 5864049, areaKm2: 25632, urbanizationPct: 93.2 },
  { id: 566, code: 'TR.35', name: 'İzmir', population: 4493242, areaKm2: 11891, urbanizationPct: 91.5 },
  { id: 618, code: 'TR.16', name: 'Bursa', population: 3238618, areaKm2: 10813, urbanizationPct: 89.2 },
  { id: 584, code: 'TR.07', name: 'Antalya', population: 2722103, areaKm2: 20177, urbanizationPct: 84.8 },
  { id: 562, code: 'TR.71', name: 'Konya', population: 2330024, areaKm2: 40838, urbanizationPct: 79.4 },
  { id: 589, code: 'TR.81', name: 'Adana', population: 2280484, areaKm2: 13844, urbanizationPct: 87.1 },
  { id: 550, code: 'TR.63', name: 'Şanlıurfa', population: 2237745, areaKm2: 19242, urbanizationPct: 68.5 },
  { id: 571, code: 'TR.83', name: 'Gaziantep', population: 2193363, areaKm2: 6803, urbanizationPct: 88.0 },
  { id: 607, code: 'TR.41', name: 'Kocaeli', population: 2130006, areaKm2: 3397, urbanizationPct: 93.8 },
  { id: 568, code: 'TR.32', name: 'Mersin', population: 1954279, areaKm2: 16010, urbanizationPct: 82.6 },
  { id: 576, code: 'TR.21', name: 'Diyarbakır', population: 1833684, areaKm2: 15168, urbanizationPct: 76.2 },
  { id: 569, code: 'TR.31', name: 'Hatay', population: 1562185, areaKm2: 5524, urbanizationPct: 74.0 },
  { id: 559, code: 'TR.45', name: 'Manisa', population: 1475353, areaKm2: 13339, urbanizationPct: 77.3 },
  { id: 564, code: 'TR.38', name: 'Kayseri', population: 1452458, areaKm2: 16970, urbanizationPct: 86.4 },
  { id: 603, code: 'TR.55', name: 'Samsun', population: 1382376, areaKm2: 9725, urbanizationPct: 76.8 },
  { id: 582, code: 'TR.10', name: 'Balıkesir', population: 1276096, areaKm2: 14583, urbanizationPct: 74.5 },
  { id: 601, code: 'TR.59', name: 'Tekirdağ', population: 1187162, areaKm2: 6190, urbanizationPct: 86.2 },
  { id: 583, code: 'TR.09', name: 'Aydın', population: 1165943, areaKm2: 8116, urbanizationPct: 75.8 },
  { id: 565, code: 'TR.46', name: 'Kahramanmaraş', population: 1134105, areaKm2: 14520, urbanizationPct: 72.1 },
  { id: 548, code: 'TR.65', name: 'Van', population: 1118087, areaKm2: 20921, urbanizationPct: 64.9 },
  { id: 604, code: 'TR.54', name: 'Sakarya', population: 1110735, areaKm2: 4824, urbanizationPct: 82.9 },
  { id: 557, code: 'TR.48', name: 'Muğla', population: 1081867, areaKm2: 12654, urbanizationPct: 68.4 },
  { id: 577, code: 'TR.20', name: 'Denizli', population: 1061371, areaKm2: 12134, urbanizationPct: 78.6 },
  { id: 572, code: 'TR.26', name: 'Eskişehir', population: 921630, areaKm2: 13960, urbanizationPct: 89.4 },
  { id: 558, code: 'TR.72', name: 'Mardin', population: 895911, areaKm2: 8780, urbanizationPct: 65.2 },
  { id: 599, code: 'TR.61', name: 'Trabzon', population: 822270, areaKm2: 4628, urbanizationPct: 74.1 },
  { id: 606, code: 'TR.52', name: 'Ordu', population: 770711, areaKm2: 5861, urbanizationPct: 66.8 },
  { id: 560, code: 'TR.44', name: 'Malatya', population: 750491, areaKm2: 12259, urbanizationPct: 73.5 },
  { id: 587, code: 'TR.03', name: 'Afyonkarahisar', population: 750193, areaKm2: 14016, urbanizationPct: 62.4 },
  { id: 573, code: 'TR.25', name: 'Erzurum', population: 745005, areaKm2: 25006, urbanizationPct: 69.2 },
  { id: 593, code: 'TR.76', name: 'Batman', population: 654528, areaKm2: 4477, urbanizationPct: 76.4 },
  { id: 552, code: 'TR.58', name: 'Sivas', population: 637007, areaKm2: 28164, urbanizationPct: 71.0 },
  { id: 600, code: 'TR.60', name: 'Tokat', population: 612674, areaKm2: 10042, urbanizationPct: 63.7 },
  { id: 588, code: 'TR.02', name: 'Adıyaman', population: 611037, areaKm2: 7337, urbanizationPct: 64.5 },
  { id: 575, code: 'TR.23', name: 'Elazığ', population: 603941, areaKm2: 9383, urbanizationPct: 75.8 },
  { id: 598, code: 'TR.85', name: 'Zonguldak', population: 586802, areaKm2: 3342, urbanizationPct: 64.2 },
  { id: 561, code: 'TR.43', name: 'Kütahya', population: 571078, areaKm2: 11634, urbanizationPct: 69.1 },
  { id: 596, code: 'TR.80', name: 'Şırnak', population: 570826, areaKm2: 7078, urbanizationPct: 63.4 },
  { id: 617, code: 'TR.17', name: 'Çanakkale', population: 568966, areaKm2: 9817, urbanizationPct: 64.8 },
  { id: 590, code: 'TR.91', name: 'Osmaniye', population: 561061, areaKm2: 3320, urbanizationPct: 76.1 },
  { id: 615, code: 'TR.19', name: 'Çorum', population: 521335, areaKm2: 12428, urbanizationPct: 69.5 },
  { id: 586, code: 'TR.04', name: 'Ağrı', population: 499801, areaKm2: 11099, urbanizationPct: 57.6 },
  { id: 613, code: 'TR.28', name: 'Giresun', population: 455922, areaKm2: 7025, urbanizationPct: 61.9 },
  { id: 567, code: 'TR.33', name: 'Isparta', population: 446409, areaKm2: 8946, urbanizationPct: 72.3 },
  { id: 592, code: 'TR.75', name: 'Aksaray', population: 439474, areaKm2: 7659, urbanizationPct: 68.7 },
  { id: 614, code: 'TR.22', name: 'Edirne', population: 421247, areaKm2: 6145, urbanizationPct: 72.6 },
  { id: 547, code: 'TR.66', name: 'Yozgat', population: 413161, areaKm2: 13690, urbanizationPct: 61.2 },
  { id: 627, code: 'TR.93', name: 'Düzce', population: 412344, areaKm2: 2492, urbanizationPct: 68.4 },
  { id: 556, code: 'TR.49', name: 'Muş', population: 392301, areaKm2: 8650, urbanizationPct: 51.8 },
  { id: 609, code: 'TR.37', name: 'Kastamonu', population: 381991, areaKm2: 13064, urbanizationPct: 60.4 },
  { id: 608, code: 'TR.39', name: 'Kırklareli', population: 379031, areaKm2: 6459, urbanizationPct: 71.5 },
  { id: 549, code: 'TR.64', name: 'Uşak', population: 375310, areaKm2: 5555, urbanizationPct: 75.2 },
  { id: 554, code: 'TR.73', name: 'Niğde', population: 372708, areaKm2: 7234, urbanizationPct: 60.8 },
  { id: 579, code: 'TR.13', name: 'Bitlis', population: 359808, areaKm2: 8294, urbanizationPct: 61.1 },
  { id: 605, code: 'TR.53', name: 'Rize', population: 346977, areaKm2: 3835, urbanizationPct: 67.9 },
  { id: 621, code: 'TR.05', name: 'Amasya', population: 342378, areaKm2: 5628, urbanizationPct: 69.8 },
  { id: 553, code: 'TR.74', name: 'Siirt', population: 336453, areaKm2: 5717, urbanizationPct: 66.2 },
  { id: 619, code: 'TR.14', name: 'Bolu', population: 326409, areaKm2: 8313, urbanizationPct: 71.4 },
  { id: 555, code: 'TR.50', name: 'Nevşehir', population: 317952, areaKm2: 5485, urbanizationPct: 62.9 },
  { id: 624, code: 'TR.92', name: 'Yalova', population: 307882, areaKm2: 798, urbanizationPct: 81.2 },
  { id: 580, code: 'TR.12', name: 'Bingöl', population: 283276, areaKm2: 8004, urbanizationPct: 64.0 },
  { id: 595, code: 'TR.79', name: 'Kırıkkale', population: 283053, areaKm2: 4791, urbanizationPct: 83.6 },
  { id: 570, code: 'TR.70', name: 'Hakkâri', population: 282191, areaKm2: 7095, urbanizationPct: 61.5 },
  { id: 578, code: 'TR.15', name: 'Burdur', population: 275826, areaKm2: 7175, urbanizationPct: 66.7 },
  { id: 610, code: 'TR.84', name: 'Kars', population: 272300, areaKm2: 10193, urbanizationPct: 51.4 },
  { id: 594, code: 'TR.78', name: 'Karaman', population: 262791, areaKm2: 8678, urbanizationPct: 73.1 },
  { id: 623, code: 'TR.89', name: 'Karabük', population: 250478, areaKm2: 4142, urbanizationPct: 76.5 },
  { id: 563, code: 'TR.40', name: 'Kırşehir', population: 244546, areaKm2: 6584, urbanizationPct: 77.9 },
  { id: 574, code: 'TR.24', name: 'Erzincan', population: 241239, areaKm2: 11815, urbanizationPct: 69.7 },
  { id: 581, code: 'TR.11', name: 'Bilecik', population: 228495, areaKm2: 4179, urbanizationPct: 78.2 },
  { id: 602, code: 'TR.57', name: 'Sinop', population: 226957, areaKm2: 5717, urbanizationPct: 58.6 },
  { id: 591, code: 'TR.88', name: 'Iğdır', population: 206857, areaKm2: 3664, urbanizationPct: 59.4 },
  { id: 622, code: 'TR.87', name: 'Bartın', population: 206715, areaKm2: 2330, urbanizationPct: 49.5 },
  { id: 616, code: 'TR.82', name: 'Çankırı', population: 199981, areaKm2: 7542, urbanizationPct: 65.1 },
  { id: 620, code: 'TR.08', name: 'Artvin', population: 169280, areaKm2: 7393, urbanizationPct: 60.2 },
  { id: 597, code: 'TR.90', name: 'Kilis', population: 156739, areaKm2: 1412, urbanizationPct: 78.8 },
  { id: 612, code: 'TR.69', name: 'Gümüşhane', population: 142617, areaKm2: 6668, urbanizationPct: 62.3 },
  { id: 625, code: 'TR.86', name: 'Ardahan', population: 91354, areaKm2: 4934, urbanizationPct: 42.1 },
  { id: 551, code: 'TR.62', name: 'Tunceli', population: 86612, areaKm2: 7582, urbanizationPct: 65.4 },
  { id: 626, code: 'TR.77', name: 'Bayburt', population: 83676, areaKm2: 3746, urbanizationPct: 64.7 },
];

export const PROVINCE_POPULATION_BY_ID: Record<number, ProvincePopulationEntry> = Object.fromEntries(
  TURKEY_PROVINCE_POPULATIONS.map((entry) => [entry.id, entry])
);

export const TURKEY_TOTAL_POPULATION = TURKEY_PROVINCE_POPULATIONS.reduce(
  (sum, entry) => sum + entry.population,
  0
);

export interface ProvinceDemographicsSummary {
  population: number;
  areaKm2: number;
  densityPerKm2: number;
  urbanizationPct: number;
  militaryAgePop: number;
  isEstimated: boolean;
}

export function getProvinceDemographics(prov: Province, country?: Country): ProvinceDemographicsSummary {
  const catalogEntry = PROVINCE_POPULATION_BY_ID[prov.id];
  const population = Math.max(1000, Math.round(prov.population || catalogEntry?.population || 50000));
  const areaKm2 = Math.max(
    120,
    Math.round(
      prov.areaKm2 ||
        catalogEntry?.areaKm2 ||
        (country && country.areaKm2 > 0
          ? Math.max(600, country.areaKm2 / Math.max(1, country.initialProvinceCount || 8))
          : 6500)
    )
  );
  const densityPerKm2 = Math.max(1, Math.round(population / areaKm2));
  const defaultUrban =
    prov.terrain === 'urban'
      ? 86
      : prov.terrain === 'coastal'
      ? 72
      : prov.terrain === 'plains'
      ? 60
      : prov.terrain === 'forest'
      ? 52
      : 48;
  const urbanizationPct = Number(
    (prov.urbanizationPct ?? catalogEntry?.urbanizationPct ?? defaultUrban).toFixed(1)
  );
  // Askerlik çağı (18-40 yaş arası uygun erkek/kadın havuzu): ~%24-27 arası
  const militaryAgeShare = 0.24 + (urbanizationPct >= 75 ? 0.025 : 0.015);
  const militaryAgePop = Math.max(200, Math.round(population * militaryAgeShare));
  return {
    population,
    areaKm2,
    densityPerKm2,
    urbanizationPct,
    militaryAgePop,
    isEstimated: prov.isEstimatedPop ?? !catalogEntry,
  };
}

export function getConscriptionLawShare(country?: Country): number {
  const tier = country?.parliament?.laws?.conscription ?? 1;
  // 0: Gönüllü (%1.2), 1: Zorunlu/Sınırlı (%2.2), 2: Genişletilmiş (%3.6), 3: Topyekün Seferberlik (%6.2)
  const base = tier === 0 ? 0.012 : tier === 1 ? 0.022 : tier === 2 ? 0.036 : 0.062;
  const mobBonus =
    country?.mobilization === 'general' ? 0.022 : country?.mobilization === 'partial' ? 0.01 : 0;
  const durationMult = country ? Math.max(0.55, 1 + computeConscriptionPoolBonus(country) * 0.45) : 1;
  return (base + mobBonus) * durationMult;
}

export function getCountryConscriptionStatus(state: GameState, countryId: string) {
  const country = state.countries[countryId];
  let totalPop = 0;
  let militaryAgePop = 0;
  for (const p of Object.values(state.provinces)) {
    const controller = p.occupiedBy || p.owner;
    if (controller !== countryId) continue;
    const demo = getProvinceDemographics(p, country);
    totalPop += demo.population;
    militaryAgePop += demo.militaryAgePop;
  }
  if (totalPop <= 0 && country) {
    totalPop = Math.max(10000, country.population);
    militaryAgePop = Math.round(totalPop * 0.25);
  }
  let deployedManpower = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId === countryId && a.manpower > 0) deployedManpower += a.manpower;
  }
  const lawShare = getConscriptionLawShare(country);
  // Minimum 35,000 taban eğitim kapasitesi çok küçük ada ülkelerinin kilitlenmemesi için
  const conscriptionCap = Math.max(35000, Math.round(totalPop * lawShare));
  const remainingPool = Math.max(0, conscriptionCap - deployedManpower);
  return {
    totalPopulation: totalPop,
    militaryAgePop,
    deployedManpower,
    conscriptionCap,
    remainingPool,
    conscriptionRatePct: Number((lawShare * 100).toFixed(1)),
  };
}

export function syncCountryPopulationFromProvinces(state: GameState, countryId: string): number {
  const country = state.countries[countryId];
  if (!country) return 0;
  let sum = 0;
  for (const p of Object.values(state.provinces)) {
    if (p.owner === countryId) sum += Math.max(0, Math.round(p.population || 0));
  }
  country.population = Math.max(0, sum);
  return country.population;
}

export function applyProvincePopulationCatalog(
  provinces: Record<number, Province>,
  countries: Record<string, Country>,
  logDiff = false
): void {
  const byOwner: Record<string, Province[]> = {};
  for (const p of Object.values(provinces)) {
    if (!byOwner[p.owner]) byOwner[p.owner] = [];
    byOwner[p.owner].push(p);
  }

  // 1. Türkiye 81 il gerçek TÜİK verisi ve diff raporu
  const turProvs = byOwner['TUR'] || [];
  const oldTurProvSum = turProvs.reduce((s, p) => s + (p.population || 0), 0);
  const oldTurMeta = countries['TUR']?.population || oldTurProvSum;

  let newTurSum = 0;
  for (const p of turProvs) {
    const entry = PROVINCE_POPULATION_BY_ID[p.id];
    if (entry) {
      p.population = entry.population;
      p.areaKm2 = entry.areaKm2;
      p.urbanizationPct = entry.urbanizationPct;
      p.isEstimatedPop = false;
      // Vergi tabanını nüfusa göre kademeli hizala (İstanbul/Ankara yüksek vergi üretir, küçük iller düşük)
      p.taxIncome = Math.max(
        18,
        Math.round(Math.pow(entry.population / 10000, 0.56) * (0.85 + entry.urbanizationPct / 250))
      );
    } else {
      p.isEstimatedPop = true;
    }
    newTurSum += p.population;
  }
  if (countries['TUR'] && newTurSum > 0) {
    countries['TUR'].population = newTurSum;
  }

  // 2. Diğer 194 ülke: ülke meta nüfusunu iller arası orantılı dağıt / ülke toplamını il toplamına eşitle (Faz 2'de kıta bazlı gerçek veriler gelecek)
  let estimatedCount = 0;
  for (const [cid, list] of Object.entries(byOwner)) {
    if (cid === 'TUR') continue;
    const c = countries[cid];
    if (!c || list.length === 0) continue;
    const rawProvSum = list.reduce((s, p) => s + Math.max(1000, p.population || 0), 0);
    const targetPop = Math.max(10000, Math.round(c.population || rawProvSum));
    const scale = rawProvSum > 0 ? targetPop / rawProvSum : 1;
    let runningSum = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.isEstimatedPop = true;
      estimatedCount += 1;
      if (!p.areaKm2) {
        p.areaKm2 = Math.max(250, Math.round((c.areaKm2 || list.length * 6000) / list.length));
      }
      if (p.urbanizationPct === undefined) {
        p.urbanizationPct = p.isCapital ? 84 : p.terrain === 'urban' ? 82 : p.terrain === 'coastal' ? 68 : 54;
      }
      if (i === list.length - 1) {
        p.population = Math.max(1000, targetPop - runningSum);
      } else {
        const scaled = Math.max(1000, Math.round((p.population || 10000) * scale));
        p.population = scaled;
        runningSum += scaled;
      }
    }
    c.population = list.reduce((s, p) => s + p.population, 0);
  }

  if (logDiff && typeof window === 'undefined' && process?.env?.DEBUG_POP === '1') {
    console.info('[POP-DIFF][TUR]', {
      ilSayisi: turProvs.length,
      eskiUlkeMeta: oldTurMeta,
      eskiIlToplami: oldTurProvSum,
      yeniIlToplami: newTurSum,
      farkMeta: newTurSum - oldTurMeta,
      farkIlToplami: newTurSum - oldTurProvSum,
      tahminiIlSayisiDigerUlkeler: estimatedCount,
    });
  }
}

export function normalizeLegacySavesPopulation(state: GameState): void {
  const turProvs = Object.values(state.provinces || {}).filter((p) => p.core === 'TUR' || p.owner === 'TUR');
  if (turProvs.length === 0) return;
  const needsTurkeyMigration = turProvs.some((p) => PROVINCE_POPULATION_BY_ID[p.id] && p.isEstimatedPop === undefined);
  if (!needsTurkeyMigration) return;

  for (const p of turProvs) {
    const entry = PROVINCE_POPULATION_BY_ID[p.id];
    if (entry) {
      p.population = entry.population;
      p.areaKm2 = entry.areaKm2;
      p.urbanizationPct = entry.urbanizationPct;
      p.isEstimatedPop = false;
    }
  }
  for (const c of Object.values(state.countries || {})) {
    syncCountryPopulationFromProvinces(state, c.id);
  }
}
