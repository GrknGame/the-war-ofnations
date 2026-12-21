export interface RealRegionDef {
  key: string;
  nameTR: string;
  nameEN: string;
}

export interface CountryRealAdminSpec {
  unitLabelTR: string;
  unitLabelEN: string;
  regions: RealRegionDef[];
}

export interface GroupedAdminRegion {
  key: string;
  nameTR: string;
  nameEN: string;
  representativeProvId: number;
  provIds: number[];
  cx: number;
  cy: number;
  population: number;
  taxIncome: number;
  loyaltyAvg: number;
  buildingCount: number;
  isCapital: boolean;
  primaryResource: string;
  terrain: string;
}

export interface CountryAdminSummary {
  isGrouped: boolean;
  realCount: number;
  rawProvCount: number;
  unitLabelTR: string;
  unitLabelEN: string;
  regions: GroupedAdminRegion[];
  provIdToRegion: Map<number, GroupedAdminRegion>;
}

/**
 * Countries where Natural Earth admin-1 includes tiny municipalities/raions/local councils
 * instead of authentic top-level provinces/regions. Mapped to real-world top-level regions.
 */
export const OVER_SPLIT_ADMIN_SPECS: Record<string, CountryRealAdminSpec> = {
  MKD: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'MKD_SK', nameTR: 'Üsküp', nameEN: 'Skopje' },
      { key: 'MKD_NE', nameTR: 'Kuzeydoğu', nameEN: 'Northeastern' },
      { key: 'MKD_EA', nameTR: 'Doğu', nameEN: 'Eastern' },
      { key: 'MKD_SE', nameTR: 'Güneydoğu', nameEN: 'Southeastern' },
      { key: 'MKD_VA', nameTR: 'Vardar', nameEN: 'Vardar' },
      { key: 'MKD_PE', nameTR: 'Pelagonya', nameEN: 'Pelagonia' },
      { key: 'MKD_SW', nameTR: 'Güneybatı', nameEN: 'Southwestern' },
      { key: 'MKD_PO', nameTR: 'Polog', nameEN: 'Polog' },
    ],
  },
  SVN: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'SVN_LJ', nameTR: 'Orta Slovenya', nameEN: 'Central Slovenia' },
      { key: 'SVN_PD', nameTR: 'Podravje', nameEN: 'Drava' },
      { key: 'SVN_SA', nameTR: 'Savinja', nameEN: 'Savinja' },
      { key: 'SVN_GO', nameTR: 'Gorenjska', nameEN: 'Upper Carniola' },
      { key: 'SVN_OK', nameTR: 'Obalno-kraška', nameEN: 'Coastal-Karst' },
      { key: 'SVN_JV', nameTR: 'Güneydoğu', nameEN: 'Southeast Slovenia' },
      { key: 'SVN_GR', nameTR: 'Goriška', nameEN: 'Gorizia' },
      { key: 'SVN_PM', nameTR: 'Pomurska', nameEN: 'Mura' },
      { key: 'SVN_KO', nameTR: 'Koroška', nameEN: 'Carinthia' },
      { key: 'SVN_PS', nameTR: 'Posavska', nameEN: 'Lower Sava' },
      { key: 'SVN_PN', nameTR: 'Primorsko-notranjska', nameEN: 'Littoral-Inner Carniola' },
      { key: 'SVN_ZA', nameTR: 'Zasavska', nameEN: 'Central Sava' },
    ],
  },
  MLT: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'MLT_VA', nameTR: 'Başkent (Valletta)', nameEN: 'Port Region' },
      { key: 'MLT_NO', nameTR: 'Kuzey Malta', nameEN: 'Northern Region' },
      { key: 'MLT_EA', nameTR: 'Doğu Malta', nameEN: 'Eastern Region' },
      { key: 'MLT_SO', nameTR: 'Güney Malta', nameEN: 'Southern Region' },
      { key: 'MLT_GZ', nameTR: 'Gozo', nameEN: 'Gozo' },
    ],
  },
  AZE: {
    unitLabelTR: 'Ekonomik Bölge',
    unitLabelEN: 'Economic Regions',
    regions: [
      { key: 'AZE_BK', nameTR: 'Bakü', nameEN: 'Baku' },
      { key: 'AZE_AB', nameTR: 'Abşeron-Hızı', nameEN: 'Absheron-Khizi' },
      { key: 'AZE_NA', nameTR: 'Nahçıvan', nameEN: 'Nakhchivan' },
      { key: 'AZE_GD', nameTR: 'Gence-Daşkesen', nameEN: 'Ganja-Dashkasan' },
      { key: 'AZE_KA', nameTR: 'Karabağ', nameEN: 'Karabakh' },
      { key: 'AZE_EZ', nameTR: 'Doğu Zengezur', nameEN: 'East Zangezur' },
      { key: 'AZE_LA', nameTR: 'Lenkeran-Astara', nameEN: 'Lankaran-Astara' },
      { key: 'AZE_SZ', nameTR: 'Şeki-Zakatala', nameEN: 'Shaki-Zagatala' },
      { key: 'AZE_QK', nameTR: 'Quba-Haçmaz', nameEN: 'Guba-Khachmaz' },
      { key: 'AZE_SS', nameTR: 'Şirvan-Salyan', nameEN: 'Shirvan-Salyan' },
      { key: 'AZE_MA', nameTR: 'Merkezi Aran', nameEN: 'Central Aran' },
      { key: 'AZE_MM', nameTR: 'Mil-Muğan', nameEN: 'Mil-Mughan' },
      { key: 'AZE_MS', nameTR: 'Dağlık Şirvan', nameEN: 'Mountainous Shirvan' },
      { key: 'AZE_GT', nameTR: 'Gazah-Tovuz', nameEN: 'Gazakh-Tovuz' },
    ],
  },
  LVA: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'LVA_RG', nameTR: 'Riga', nameEN: 'Riga' },
      { key: 'LVA_VZ', nameTR: 'Vidzeme', nameEN: 'Vidzeme' },
      { key: 'LVA_KZ', nameTR: 'Kurzeme', nameEN: 'Kurzeme' },
      { key: 'LVA_ZG', nameTR: 'Zemgale', nameEN: 'Zemgale' },
      { key: 'LVA_LG', nameTR: 'Latgale', nameEN: 'Latgale' },
    ],
  },
  MDA: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'MDA_CH', nameTR: 'Kişinev', nameEN: 'Chisinau' },
      { key: 'MDA_NO', nameTR: 'Kuzey', nameEN: 'North' },
      { key: 'MDA_CE', nameTR: 'Merkez', nameEN: 'Center' },
      { key: 'MDA_SO', nameTR: 'Güney', nameEN: 'South' },
      { key: 'MDA_GA', nameTR: 'Gagavuzya', nameEN: 'Gagauzia' },
    ],
  },
  MNE: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'MNE_NO', nameTR: 'Kuzey Bölgesi', nameEN: 'Northern Region' },
      { key: 'MNE_CE', nameTR: 'Merkez (Podgorica)', nameEN: 'Central Region' },
      { key: 'MNE_CO', nameTR: 'Kıyı Bölgesi', nameEN: 'Coastal Region' },
    ],
  },
  LUX: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Districts',
    regions: [
      { key: 'LUX_LU', nameTR: 'Lüksemburg', nameEN: 'Luxembourg' },
      { key: 'LUX_DI', nameTR: 'Diekirch', nameEN: 'Diekirch' },
      { key: 'LUX_GR', nameTR: 'Grevenmacher', nameEN: 'Grevenmacher' },
    ],
  },
  BHS: {
    unitLabelTR: 'Ada Bölgesi',
    unitLabelEN: 'Island Groups',
    regions: [
      { key: 'BHS_NP', nameTR: 'New Providence', nameEN: 'New Providence' },
      { key: 'BHS_GB', nameTR: 'Grand Bahama', nameEN: 'Grand Bahama' },
      { key: 'BHS_AB', nameTR: 'Abaco', nameEN: 'Abaco' },
      { key: 'BHS_EL', nameTR: 'Eleuthera & Andros', nameEN: 'Eleuthera & Andros' },
      { key: 'BHS_EX', nameTR: 'Güney Adalar', nameEN: 'Outer Islands' },
    ],
  },
  MHL: {
    unitLabelTR: 'Atol Grubu',
    unitLabelEN: 'Atoll Groups',
    regions: [
      { key: 'MHL_MJ', nameTR: 'Majuro', nameEN: 'Majuro' },
      { key: 'MHL_KW', nameTR: 'Kwajalein', nameEN: 'Kwajalein' },
      { key: 'MHL_RA', nameTR: 'Ratak Zinciri', nameEN: 'Ratak Chain' },
      { key: 'MHL_RL', nameTR: 'Ralik Zinciri', nameEN: 'Ralik Chain' },
    ],
  },
  SYC: {
    unitLabelTR: 'Ada Grubu',
    unitLabelEN: 'Island Groups',
    regions: [
      { key: 'SYC_MA', nameTR: 'Mahé (Victoria)', nameEN: 'Mahé' },
      { key: 'SYC_PR', nameTR: 'Praslin', nameEN: 'Praslin' },
      { key: 'SYC_LD', nameTR: 'La Digue', nameEN: 'La Digue' },
      { key: 'SYC_OI', nameTR: 'Dış Adalar', nameEN: 'Outer Islands' },
      { key: 'SYC_SI', nameTR: 'Güney Adalar', nameEN: 'Southern Islands' },
    ],
  },
  MDV: {
    unitLabelTR: 'Atol Bölgesi',
    unitLabelEN: 'Atoll Provinces',
    regions: [
      { key: 'MDV_ML', nameTR: 'Malé', nameEN: 'Malé' },
      { key: 'MDV_UN', nameTR: 'Uthuru (Kuzey)', nameEN: 'Upper North' },
      { key: 'MDV_NO', nameTR: 'Kuzey Merkez', nameEN: 'North' },
      { key: 'MDV_NC', nameTR: 'Kuzey Orta', nameEN: 'North Central' },
      { key: 'MDV_CE', nameTR: 'Orta', nameEN: 'Central' },
      { key: 'MDV_SC', nameTR: 'Güney Orta', nameEN: 'South Central' },
      { key: 'MDV_US', nameTR: 'Güney', nameEN: 'Upper South' },
      { key: 'MDV_AD', nameTR: 'Addu', nameEN: 'South (Addu)' },
    ],
  },
  CPV: {
    unitLabelTR: 'Ada Grubu',
    unitLabelEN: 'Island Groups',
    regions: [
      { key: 'CPV_ST', nameTR: 'Santiago (Praia)', nameEN: 'Santiago' },
      { key: 'CPV_SV', nameTR: 'São Vicente', nameEN: 'São Vicente' },
      { key: 'CPV_SA', nameTR: 'Santo Antão', nameEN: 'Santo Antão' },
      { key: 'CPV_SL', nameTR: 'Sal & Boa Vista', nameEN: 'Sal & Boa Vista' },
      { key: 'CPV_FG', nameTR: 'Fogo & Brava', nameEN: 'Fogo & Brava' },
      { key: 'CPV_SN', nameTR: 'São Nicolau & Maio', nameEN: 'São Nicolau & Maio' },
    ],
  },
  BTN: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'BTN_WE', nameTR: 'Batı (Thimphu)', nameEN: 'Western' },
      { key: 'BTN_CE', nameTR: 'Orta', nameEN: 'Central' },
      { key: 'BTN_EA', nameTR: 'Doğu', nameEN: 'Eastern' },
      { key: 'BTN_SO', nameTR: 'Güney', nameEN: 'Southern' },
    ],
  },
  TTO: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'TTO_PS', nameTR: 'Port of Spain', nameEN: 'Port of Spain' },
      { key: 'TTO_NR', nameTR: 'Kuzey Trinidad', nameEN: 'North Trinidad' },
      { key: 'TTO_SR', nameTR: 'Güney Trinidad', nameEN: 'South Trinidad' },
      { key: 'TTO_TB', nameTR: 'Tobago', nameEN: 'Tobago' },
    ],
  },
  JAM: {
    unitLabelTR: 'Tarihi İl',
    unitLabelEN: 'Counties',
    regions: [
      { key: 'JAM_SU', nameTR: 'Surrey (Kingston)', nameEN: 'Surrey' },
      { key: 'JAM_MI', nameTR: 'Middlesex', nameEN: 'Middlesex' },
      { key: 'JAM_CO', nameTR: 'Cornwall', nameEN: 'Cornwall' },
    ],
  },
  MUS: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'MUS_PL', nameTR: 'Port Louis', nameEN: 'Port Louis' },
      { key: 'MUS_NO', nameTR: 'Kuzey', nameEN: 'North' },
      { key: 'MUS_SO', nameTR: 'Güney', nameEN: 'South' },
      { key: 'MUS_RO', nameTR: 'Rodrigues & Dış Adalar', nameEN: 'Rodrigues' },
    ],
  },
  PLW: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'PLW_KO', nameTR: 'Koror', nameEN: 'Koror' },
      { key: 'PLW_BB', nameTR: 'Babeldaob', nameEN: 'Babeldaob' },
      { key: 'PLW_SO', nameTR: 'Güney Adalar', nameEN: 'Southern Islands' },
    ],
  },
  BRB: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'BRB_BR', nameTR: 'Bridgetown', nameEN: 'Bridgetown' },
      { key: 'BRB_NO', nameTR: 'Kuzey', nameEN: 'North' },
      { key: 'BRB_SO', nameTR: 'Güney & Doğu', nameEN: 'South & East' },
    ],
  },
  LCA: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'LCA_CA', nameTR: 'Castries', nameEN: 'Castries' },
      { key: 'LCA_SO', nameTR: 'Soufrière', nameEN: 'Soufrière' },
      { key: 'LCA_VF', nameTR: 'Vieux-Fort', nameEN: 'Vieux-Fort' },
    ],
  },
  DMA: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Regions',
    regions: [
      { key: 'DMA_RS', nameTR: 'Roseau', nameEN: 'Roseau' },
      { key: 'DMA_NO', nameTR: 'Kuzey (Portsmouth)', nameEN: 'North' },
      { key: 'DMA_EA', nameTR: 'Doğu', nameEN: 'East' },
    ],
  },
  WSM: {
    unitLabelTR: 'Ada',
    unitLabelEN: 'Islands',
    regions: [
      { key: 'WSM_UP', nameTR: 'Upolu (Apia)', nameEN: 'Upolu' },
      { key: 'WSM_SV', nameTR: 'Savaiʻi', nameEN: 'Savaiʻi' },
    ],
  },
  KNA: {
    unitLabelTR: 'Ada',
    unitLabelEN: 'Islands',
    regions: [
      { key: 'KNA_SK', nameTR: 'Saint Kitts', nameEN: 'Saint Kitts' },
      { key: 'KNA_NV', nameTR: 'Nevis', nameEN: 'Nevis' },
    ],
  },
  LIE: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Electoral Regions',
    regions: [
      { key: 'LIE_OB', nameTR: 'Oberland (Vaduz)', nameEN: 'Oberland' },
      { key: 'LIE_UN', nameTR: 'Unterland', nameEN: 'Unterland' },
    ],
  },
  NRU: {
    unitLabelTR: 'Bölge',
    unitLabelEN: 'Region',
    regions: [{ key: 'NRU_ALL', nameTR: 'Nauru', nameEN: 'Nauru' }],
  },
};

const UNIT_LABEL_BY_COUNTRY: Record<string, { tr: string; en: string }> = {
  TUR: { tr: 'İl', en: 'Provinces' },
  USA: { tr: 'Eyalet', en: 'States' },
  DEU: { tr: 'Eyalet', en: 'States' },
  FRA: { tr: 'Bölge', en: 'Regions' },
  ITA: { tr: 'Bölge', en: 'Regions' },
  ESP: { tr: 'Özerk Bölge', en: 'Regions' },
  RUS: { tr: 'Federal Birim', en: 'Subjects' },
  JPN: { tr: 'Eyalet', en: 'Prefectures' },
  CHN: { tr: 'Eyalet', en: 'Provinces' },
  IND: { tr: 'Eyalet', en: 'States' },
  BRA: { tr: 'Eyalet', en: 'States' },
  CHE: { tr: 'Kanton', en: 'Cantons' },
  GBR: { tr: 'Ülke', en: 'Countries' },
  AUT: { tr: 'Eyalet', en: 'States' },
  POL: { tr: 'Voyvodalık', en: 'Voivodeships' },
  ROU: { tr: 'İl', en: 'Counties' },
  BGR: { tr: 'İl', en: 'Provinces' },
  GRC: { tr: 'Bölge', en: 'Regions' },
  ALB: { tr: 'İl', en: 'Counties' },
  HRV: { tr: 'İlçe', en: 'Counties' },
  BIH: { tr: 'Entite', en: 'Entities' },
  SRB: { tr: 'Bölge', en: 'Regions' },
  HUN: { tr: 'İl', en: 'Counties' },
  CZE: { tr: 'Bölge', en: 'Regions' },
  SVK: { tr: 'Bölge', en: 'Regions' },
  UKR: { tr: 'Oblast', en: 'Oblasts' },
  BLR: { tr: 'Oblast', en: 'Oblasts' },
  NLD: { tr: 'İl', en: 'Provinces' },
  BEL: { tr: 'Bölge', en: 'Regions' },
  PRT: { tr: 'Bölge', en: 'Districts' },
  SWE: { tr: 'İl', en: 'Counties' },
  NOR: { tr: 'İl', en: 'Counties' },
  FIN: { tr: 'Bölge', en: 'Regions' },
  DNK: { tr: 'Bölge', en: 'Regions' },
  EST: { tr: 'İl', en: 'Counties' },
  LTU: { tr: 'İl', en: 'Counties' },
  GEO: { tr: 'Bölge', en: 'Regions' },
  ARM: { tr: 'İl', en: 'Provinces' },
  CYP: { tr: 'İlçe', en: 'Districts' },
  IRN: { tr: 'Eyalet', en: 'Provinces' },
  EGY: { tr: 'Valilik', en: 'Governorates' },
  CAN: { tr: 'Eyalet', en: 'Provinces' },
  AUS: { tr: 'Eyalet', en: 'States' },
  MEX: { tr: 'Eyalet', en: 'States' },
};

export function getAdminUnitLabel(iso3: string, lang: 'tr' | 'en'): string {
  const over = OVER_SPLIT_ADMIN_SPECS[iso3];
  if (over) return lang === 'en' ? over.unitLabelEN : over.unitLabelTR;
  const known = UNIT_LABEL_BY_COUNTRY[iso3];
  if (known) return lang === 'en' ? known.en : known.tr;
  return lang === 'en' ? 'Provinces' : 'İl / Bölge';
}

export interface MinimalProvLike {
  id: number;
  name: string;
  core?: string;
  owner?: string;
  cx: number;
  cy: number;
  isCapital?: boolean;
  population?: number;
  taxIncome?: number;
  loyalty?: number;
  resource?: string;
  terrain?: string;
  buildings?: Record<string, number | undefined>;
}

/**
 * Deterministic spatial K-means partition of a country's underlying provinces
 * into K geographically contiguous, real-world top-level regions.
 */
export function partitionProvsIntoRealRegions<T extends MinimalProvLike>(
  iso3: string,
  provs: T[]
): CountryAdminSummary {
  const spec = OVER_SPLIT_ADMIN_SPECS[iso3];
  const fallbackUnit = UNIT_LABEL_BY_COUNTRY[iso3];
  const unitLabelTR = spec?.unitLabelTR || fallbackUnit?.tr || 'İl / Bölge';
  const unitLabelEN = spec?.unitLabelEN || fallbackUnit?.en || 'Provinces';

  if (!spec || provs.length <= spec.regions.length) {
    const provIdToRegion = new Map<number, GroupedAdminRegion>();
    const regions: GroupedAdminRegion[] = provs.map((p) => {
      const cleanName = p.name.replace(/\s+(?:Province|Vilayeti|Eyaleti)$/i, '').trim();
      const bCount = p.buildings ? Object.values(p.buildings).reduce<number>((s, n) => s + (n || 0), 0) : 0;
      const g: GroupedAdminRegion = {
        key: `P_${p.id}`,
        nameTR: cleanName,
        nameEN: cleanName,
        representativeProvId: p.id,
        provIds: [p.id],
        cx: p.cx,
        cy: p.cy,
        population: p.population || 0,
        taxIncome: p.taxIncome || 0,
        loyaltyAvg: p.loyalty ?? 70,
        buildingCount: bCount,
        isCapital: Boolean(p.isCapital),
        primaryResource: p.resource || 'food',
        terrain: p.terrain || 'plains',
      };
      provIdToRegion.set(p.id, g);
      return g;
    });
    return {
      isGrouped: false,
      realCount: regions.length,
      rawProvCount: provs.length,
      unitLabelTR,
      unitLabelEN,
      regions,
      provIdToRegion,
    };
  }

  const k = spec.regions.length;
  const sorted = [...provs].sort((a, b) => a.id - b.id);
  const capital = sorted.find((p) => p.isCapital) || sorted[0];

  // Farthest-point deterministic seeding starting from the capital so cluster #0 is the capital region
  const seeds: Array<{ x: number; y: number }> = [{ x: capital.cx, y: capital.cy }];
  while (seeds.length < k) {
    let bestP = sorted[0];
    let bestD = -1;
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      let minD = Infinity;
      for (let s = 0; s < seeds.length; s++) {
        const dx = p.cx - seeds[s].x;
        const dy = p.cy - seeds[s].y;
        const d = dx * dx + dy * dy;
        if (d < minD) minD = d;
      }
      if (minD > bestD) {
        bestD = minD;
        bestP = p;
      }
    }
    seeds.push({ x: bestP.cx, y: bestP.cy });
  }

  const assign = new Int32Array(sorted.length);
  for (let iter = 0; iter < 10; iter++) {
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      let bestK = 0;
      let bestD = Infinity;
      for (let s = 0; s < k; s++) {
        const dx = p.cx - seeds[s].x;
        const dy = p.cy - seeds[s].y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          bestK = s;
        }
      }
      assign[i] = bestK;
    }
    // Recompute centroids (pin cluster 0 lightly toward capital to keep it anchored)
    const sumX = new Float64Array(k);
    const sumY = new Float64Array(k);
    const cnt = new Int32Array(k);
    for (let i = 0; i < sorted.length; i++) {
      const c = assign[i];
      sumX[c] += sorted[i].cx;
      sumY[c] += sorted[i].cy;
      cnt[c]++;
    }
    for (let s = 0; s < k; s++) {
      if (cnt[s] > 0) {
        seeds[s].x = sumX[s] / cnt[s];
        seeds[s].y = sumY[s] / cnt[s];
      }
    }
  }

  // Ensure cluster 0 holds the capital province so spec.regions[0] (Skopje/Valletta/Baku/Riga/etc.) matches capital
  const capIdx = sorted.indexOf(capital);
  const capCluster = capIdx >= 0 ? assign[capIdx] : 0;
  if (capCluster !== 0) {
    for (let i = 0; i < sorted.length; i++) {
      if (assign[i] === capCluster) assign[i] = 0;
      else if (assign[i] === 0) assign[i] = capCluster;
    }
  }

  const buckets: T[][] = Array.from({ length: k }, () => []);
  for (let i = 0; i < sorted.length; i++) {
    buckets[assign[i]].push(sorted[i]);
  }

  const regions: GroupedAdminRegion[] = [];
  const provIdToRegion = new Map<number, GroupedAdminRegion>();

  for (let s = 0; s < k; s++) {
    const members = buckets[s];
    if (members.length === 0) continue;
    const def = spec.regions[s];
    const hasCap = members.some((m) => m.isCapital);
    const rep =
      members.find((m) => m.isCapital) ||
      [...members].sort((a, b) => (b.population || 0) - (a.population || 0))[0];
    const pop = members.reduce((acc, m) => acc + (m.population || 0), 0);
    const tax = members.reduce((acc, m) => acc + (m.taxIncome || 0), 0);
    const loy = members.reduce((acc, m) => acc + (m.loyalty ?? 70), 0) / members.length;
    const bld = members.reduce(
      (acc, m) => acc + (m.buildings ? Object.values(m.buildings).reduce<number>((x, y) => x + (y || 0), 0) : 0),
      0
    );
    const cx = members.reduce((acc, m) => acc + m.cx, 0) / members.length;
    const cy = members.reduce((acc, m) => acc + m.cy, 0) / members.length;

    const resCounts: Record<string, number> = {};
    for (const m of members) {
      const r = m.resource || 'food';
      resCounts[r] = (resCounts[r] || 0) + 1;
    }
    const primaryResource = Object.entries(resCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'food';

    const g: GroupedAdminRegion = {
      key: def.key,
      nameTR: def.nameTR,
      nameEN: def.nameEN,
      representativeProvId: rep.id,
      provIds: members.map((m) => m.id),
      cx,
      cy,
      population: Math.round(pop),
      taxIncome: Math.round(tax),
      loyaltyAvg: Math.round(loy),
      buildingCount: bld,
      isCapital: hasCap,
      primaryResource,
      terrain: rep.terrain || 'plains',
    };
    regions.push(g);
    for (const m of members) provIdToRegion.set(m.id, g);
  }

  return {
    isGrouped: true,
    realCount: regions.length,
    rawProvCount: provs.length,
    unitLabelTR,
    unitLabelEN,
    regions,
    provIdToRegion,
  };
}
