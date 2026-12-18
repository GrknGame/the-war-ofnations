import {
  Country,
  CountryResearchSystem,
  GameState,
  Language,
  NewsItem,
  ResearchBudgetAllocation,
  ResearchInstitutionType,
  ScientistCharacter,
  ScientistSpecialty,
  StatBlock,
  TechDevelopmentState,
} from '../types/game';
import {
  CatalogResearchNode,
  INSTITUTION_DEFS,
  SCENARIO_COUNTRY_RD_PROFILES,
  SCENARIO_TECH_CATALOG,
} from '../data/techCatalog';
import { formatGameDate, getCurrentYear } from './dynasty';

const SCIENTIST_NAMES_BY_REGION: Record<string, string[]> = {
  mena: ['Prof. Dr. Kerem Aksoy', 'Dr. Leyla Demirtaş', 'Ord. Prof. Halit Karahan', 'Dr. Tarık Mansur', 'Prof. Selin Erdem', 'Dr. Emirhan Yalçın'],
  west: ['Dr. Clara Vance', 'Prof. Heinrich Weber', 'Dr. Julien Moreau', 'Prof. Arthur Pendelton', 'Dr. Elena Rossi', 'Prof. Marcus Reed'],
  asia: ['Prof. Kenji Takahashi', 'Dr. Lin Wei', 'Dr. Min-Jun Park', 'Prof. Arjun Mehta', 'Dr. Haruka Sato', 'Prof. Chen Bo'],
  latam: ['Dr. Mateo Silva', 'Prof. Sofia Morales', 'Dr. Lucas Ferreira', 'Prof. Camila Mendoza'],
  africa: ['Dr. Kwame Mensah', 'Prof. Amina Diallo', 'Dr. Chidi Okafor', 'Prof. Tariq Hassan'],
};

function createEmptyInstitutions(): Record<ResearchInstitutionType, number> {
  return {
    university: 1,
    state_institute: 1,
    military_rd: 1,
    corporate_rd: 0,
    chemistry_lab: 0,
    mechanical_center: 1,
    electronics_lab: 0,
    space_center: 0,
    medical_center: 0,
  };
}

function generateScientist(
  country: Country,
  specialty: ScientistSpecialty,
  idx: number,
  isForeign = false,
  originId?: string
): ScientistCharacter {
  const pool = SCIENTIST_NAMES_BY_REGION[country.region] || SCIENTIST_NAMES_BY_REGION.west;
  const baseName = pool[(idx + country.id.charCodeAt(0)) % pool.length];
  const tierBonus = country.globalRank <= 12 ? 16 : country.globalRank <= 35 ? 8 : 0;
  const talent = Math.min(98, 46 + tierBonus + Math.floor(Math.random() * 26));
  const experience = Math.min(95, 25 + tierBonus + Math.floor(Math.random() * 35));
  const efficiency = +(0.82 + (talent / 100) * 0.48 + (experience / 100) * 0.18).toFixed(2);
  const salary = Math.round(280 + talent * 9 + experience * 4);
  return {
    id: `SCI_${country.id}_${Date.now()}_${idx}_${Math.floor(Math.random() * 999)}`,
    name: isForeign ? `${baseName} (Yabancı)` : baseName,
    specialty,
    talent,
    experience,
    efficiency,
    salary,
    loyalty: isForeign ? 62 : 84,
    satisfaction: 78,
    successCount: Math.floor(experience / 25),
    defectionRisk: isForeign ? 22 : 8,
    originCountryId: originId || country.id,
    isForeignRecruit: isForeign,
    assignedTechId: null,
  };
}

export function ensureCountryResearchSystem(state: GameState, country: Country): CountryResearchSystem {
  if (country.researchSystem) return country.researchSystem;

  const year = getCurrentYear(state);
  const prof = SCENARIO_COUNTRY_RD_PROFILES[state.scenarioId]?.[country.id];
  const inst = createEmptyInstitutions();

  if (prof) {
    for (const [k, v] of Object.entries(prof.institutions)) {
      inst[k as ResearchInstitutionType] = v || 0;
    }
  } else {
    // Baseline institutions scaled by real rank & scenario year
    const tier = country.globalRank <= 15 ? 3 : country.globalRank <= 40 ? 2 : 1;
    inst.university = tier;
    inst.state_institute = Math.max(1, tier - 1);
    inst.military_rd = Math.max(1, tier - 1);
    inst.mechanical_center = tier >= 2 ? 2 : 1;
    inst.chemistry_lab = tier >= 2 ? 1 : 0;
    inst.corporate_rd = tier >= 2 ? 2 : 0;
    inst.medical_center = 1;
    if (year >= 1935) inst.electronics_lab = tier >= 2 ? 2 : 1;
    if (year >= 1970 && tier >= 2) inst.space_center = tier >= 3 ? 2 : 1;
  }

  const specialties: ScientistSpecialty[] =
    year >= 2000
      ? ['computing', 'electronics', 'military_eng', 'aerospace', 'medicine', 'mechanical']
      : year >= 1935
      ? ['physics', 'electronics', 'military_eng', 'mechanical', 'chemistry', 'medicine']
      : ['mechanical', 'chemistry', 'military_eng', 'physics', 'medicine'];

  const sciCount = country.globalRank <= 15 ? 4 : country.globalRank <= 45 ? 3 : 2;
  const scientists: ScientistCharacter[] = [];
  for (let i = 0; i < sciCount; i++) {
    scientists.push(generateScientist(country, specialties[i % specialties.length], i));
  }

  const techStates: Record<string, TechDevelopmentState> = {};
  for (const tid of country.completedTechs || []) {
    const node = SCENARIO_TECH_CATALOG.find((t) => t.id === tid);
    techStates[tid] = {
      techId: tid,
      progressAp: node?.apCost || 40,
      targetAp: node?.apCost || 40,
      trl: 9,
      status: 'field_proven',
      inventionRecordedDate: node ? `${node.inventionYear}` : undefined,
      prototypeDate: node ? `${node.prototypeYear}` : undefined,
      firstUseDate: node ? `${node.firstUseYear}` : undefined,
      massAdoptionDate: node ? `${node.massAdoptionYear}` : undefined,
      productionCapacityAllocated: 1,
      productionTargetUnits: 1,
      failCount: 0,
    };
  }

  country.researchSystem = {
    institutions: inst,
    scientists,
    techStates,
    budgetMix: {
      generalScience: 25,
      militaryRd: 25,
      civilIndustry: 20,
      healthResearch: 10,
      spaceTech: year >= 1958 ? 10 : 0,
      universityEdu: 10,
      aiComputeRental: false,
    },
    security: {
      secrecyLevel: 'restricted',
      patentProtection: country.globalRank <= 20 ? 68 : 42,
      foreignDependencyPct: prof?.foreignDependencyPct ?? (country.globalRank <= 15 ? 12 : 36),
      jointAgreements: [],
      stolenTechIds: [],
      licensedTechIds: [],
      activeEvents: [],
    },
    versaillesArmsCap: Boolean(prof?.versaillesArmsCap && year < 1935),
  };

  return country.researchSystem;
}

export function getVisibleTechCatalog(state: GameState, _country: Country): CatalogResearchNode[] {
  const currentYear = getCurrentYear(state);
  // STRICT HISTORICAL YEAR GATE: never show future technologies until their historical unlock year!
  return SCENARIO_TECH_CATALOG.filter((node) => node.minUnlockYear <= currentYear);
}

export function getDynamicTechCost(
  state: GameState,
  country: Country,
  node: CatalogResearchNode
): { apCost: number; moneyCost: number; durationMonths: number } {
  const rs = ensureCountryResearchSystem(state, country);
  const annualSpendingRef = Math.max(
    18000,
    (country.economy.monthlyIncome || 2000) * 12,
    (country.economy.monthlyExpense || 1600) * 12
  );
  // Formula: Temel proje maliyeti * Ekonomik ölçek * Zorluk katsayısı
  const baseProjectCost = annualSpendingRef * node.budgetRatio;
  const econScale = Math.max(0.7, Math.min(1.65, 0.85 + Math.log10(Math.max(10000, annualSpendingRef)) * 0.08));
  const intlFactor = rs.security.jointAgreements.length > 0 ? 0.9 : 1.0;
  const inflFactor = country.economy.inflation > 35 ? 1 + (country.economy.inflation - 35) * 0.004 : 1.0;
  const moneyCost = Math.max(
    650,
    Math.round(baseProjectCost * econScale * node.difficultyFactor * intlFactor * inflFactor)
  );
  return {
    apCost: node.apCost,
    moneyCost,
    durationMonths: node.durationMonths,
  };
}

export function computeMonthlyApOutput(state: GameState, country: Country): {
  totalAp: number;
  instAp: number;
  scientistAp: number;
  budgetAp: number;
  maxProjectApPerMonth: number;
} {
  const rs = ensureCountryResearchSystem(state, country);
  const currentYear = getCurrentYear(state);
  const owned = Object.values(state.provinces).filter((p) => p.owner === country.id);
  const scienceBuildings = owned.reduce(
    (s, p) => s + (p.buildings.science_center || 0) * 3 + (p.buildings.chip_fab || 0) * 2,
    0
  );

  let instAp = scienceBuildings;
  for (const def of INSTITUTION_DEFS) {
    if (currentYear < def.minUnlockYear) continue;
    const lvl = rs.institutions[def.id] || 0;
    instAp += lvl * def.apPerLevel * 0.45;
  }

  const scientistAp = rs.scientists.reduce((sum, sci) => {
    const base = (sci.talent / 45) * sci.efficiency * (0.6 + sci.satisfaction / 250);
    return sum + base * 2.2;
  }, 0);

  const spendingSlider = country.economy.spending.research || 35;
  const mixTotal =
    rs.budgetMix.generalScience +
    rs.budgetMix.militaryRd +
    rs.budgetMix.civilIndustry +
    rs.budgetMix.healthResearch +
    rs.budgetMix.spaceTech +
    rs.budgetMix.universityEdu;
  const mixNorm = Math.max(0.5, mixTotal / 100);
  const aiBonus = currentYear >= 2022 && rs.budgetMix.aiComputeRental ? 5.5 : 0;
  const jointBonus = Math.min(4, rs.security.jointAgreements.length * 1.4);

  const budgetAp = (spendingSlider / 100) * 5.2 * mixNorm + aiBonus + jointBonus;
  const rawTotal = Math.max(2, instAp + scientistAp + budgetAp);

  // HARD CAPACITY RULE: Money alone CANNOT bypass lab/scientist AP ceiling!
  const labSciCeiling = Math.max(3, (instAp + scientistAp) * 1.45);
  const totalAp = Math.round(Math.min(rawTotal, labSciCeiling) * 10) / 10;
  const maxProjectApPerMonth = Math.max(2.5, totalAp);

  return {
    totalAp,
    instAp: Math.round(instAp * 10) / 10,
    scientistAp: Math.round(scientistAp * 10) / 10,
    budgetAp: Math.round(budgetAp * 10) / 10,
    maxProjectApPerMonth,
  };
}

function getRelevantSpecialty(node: CatalogResearchNode): ScientistSpecialty {
  if (node.categoryTR.includes('Elektronik') || node.categoryTR.includes('Mikroçip') || node.categoryTR.includes('Siber')) return 'electronics';
  if (node.categoryTR.includes('Kimya')) return 'chemistry';
  if (node.categoryTR.includes('Tıp') || node.categoryTR.includes('Biyo')) return 'medicine';
  if (node.categoryTR.includes('Uzay') || node.categoryTR.includes('Havacılık')) return 'aerospace';
  if (node.branch === 'military') return 'military_eng';
  if (node.branch === 'industry') return 'mechanical';
  return 'physics';
}

export function startAdvancedTechResearch(
  state: GameState,
  countryId: string,
  techId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const node = SCENARIO_TECH_CATALOG.find((t) => t.id === techId);
  if (!c || !node) return { ok: false, msg: 'Araştırma projesi bulunamadı.' };
  if (c.isOppositionMode || c.isExileMode) return { ok: false, msg: 'İktidar yetkisi gerekiyor.' };

  const currentYear = getCurrentYear(state);
  if (node.minUnlockYear > currentYear) {
    return {
      ok: false,
      msg: `${node.nameTR} tarihsel olarak henüz ortaya çıkmadı (${node.minUnlockYear} yılında açılır).`,
    };
  }

  const rs = ensureCountryResearchSystem(state, c);
  if (rs.versaillesArmsCap && currentYear < 1935 && node.branch === 'military' && node.tier !== 'simple') {
    return { ok: false, msg: 'Versay Antlaşması kısıtlamaları nedeniyle 1935 öncesi ileri silah Ar-Ge yasaktır!' };
  }
  if (c.completedTechs.includes(techId)) {
    return { ok: false, msg: 'Bu teknoloji zaten envantere kazandırıldı.' };
  }
  if (c.activeTechId === techId) {
    return { ok: false, msg: `${node.nameTR} araştırması zaten devam ediyor.` };
  }

  if (node.requires && node.requires.length > 0) {
    const missing = node.requires.filter((reqId) => !c.completedTechs.includes(reqId));
    if (missing.length > 0) {
      const names = missing.map((m) => SCENARIO_TECH_CATALOG.find((x) => x.id === m)?.nameTR || m).join(', ');
      return { ok: false, msg: `Ön koşul tamamlanmadı: ${names}` };
    }
  }

  if (node.requiredInfra?.minLabs) {
    for (const [labKey, minLvl] of Object.entries(node.requiredInfra.minLabs)) {
      if (!minLvl) continue;
      const curLvl = rs.institutions[labKey as ResearchInstitutionType] || 0;
      if (curLvl < minLvl) {
        const defName = INSTITUTION_DEFS.find((d) => d.id === labKey)?.nameTR || labKey;
        return { ok: false, msg: `Gerekli altyapı eksik: ${defName} Sv.${minLvl} (Mevcut: Sv.${curLvl})` };
      }
    }
  }

  const { apCost, moneyCost } = getDynamicTechCost(state, c, node);
  if (c.economy.treasury < moneyCost) {
    return {
      ok: false,
      msg: `Proje bütçesi yetersiz (${moneyCost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli).`,
    };
  }

  c.economy.treasury -= moneyCost;
  c.activeTechId = techId;
  c.techProgress = rs.techStates[techId]?.progressAp || 0;

  if (!rs.techStates[techId]) {
    rs.techStates[techId] = {
      techId,
      progressAp: 0,
      targetAp: apCost,
      trl: 1,
      status: 'researching',
      inventionRecordedDate: formatGameDate(state),
      productionCapacityAllocated: 0,
      productionTargetUnits: 1,
      failCount: 0,
    };
  } else {
    rs.techStates[techId].targetAp = apCost;
    rs.techStates[techId].status = 'researching';
  }

  return {
    ok: true,
    msg: `${node.nameTR} Ar-Ge projesi başlatıldı (-${moneyCost.toLocaleString('tr-TR')} ${c.currencyCode} · ${apCost} AP gerekli).`,
  };
}

export function runPrototypeTest(
  state: GameState,
  countryId: string,
  techId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const node = SCENARIO_TECH_CATALOG.find((t) => t.id === techId);
  if (!c || !node) return { ok: false, msg: 'Teknoloji bulunamadı.' };
  const rs = ensureCountryResearchSystem(state, c);
  const ts = rs.techStates[techId];
  if (!ts || (ts.status !== 'prototype_pending' && ts.status !== 'prototype_failed')) {
    return { ok: false, msg: 'Bu teknoloji henüz prototip testi aşamasında değil.' };
  }

  const { moneyCost } = getDynamicTechCost(state, c, node);
  const testCost = Math.max(400, Math.round(moneyCost * 0.22));
  if (c.economy.treasury < testCost) {
    return { ok: false, msg: `Prototip saha testi için ${testCost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli.` };
  }
  c.economy.treasury -= testCost;

  const sciBonus = rs.scientists
    .filter((s) => s.assignedTechId === techId || s.specialty === getRelevantSpecialty(node))
    .reduce((sum, s) => sum + s.talent * 0.0025, 0);
  const labBonus = (rs.institutions.military_rd + rs.institutions.mechanical_center + rs.institutions.electronics_lab) * 0.025;
  const passChance = Math.min(0.94, 0.62 + sciBonus + labBonus + ts.failCount * 0.12);

  if (Math.random() <= passChance) {
    ts.trl = 7;
    ts.status = 'production_ready';
    ts.trl = 8;
    ts.prototypeDate = formatGameDate(state);
    if (!c.completedTechs.includes(techId)) {
      c.completedTechs.push(techId);
    }
    if (c.activeTechId === techId) {
      c.activeTechId = null;
      c.techProgress = 0;
    }
    const leader = state.characters[c.leaderId];
    if (leader && node.statBoost) {
      for (const [sk, sv] of Object.entries(node.statBoost)) {
        const key = sk as keyof typeof leader.stats;
        leader.stats[key] = Math.min(100, (leader.stats[key] || 25) + (sv || 0));
      }
    }
    for (const s of rs.scientists) {
      if (s.assignedTechId === techId) {
        s.successCount += 1;
        s.experience = Math.min(100, s.experience + 6);
        s.assignedTechId = null;
      }
    }
    return {
      ok: true,
      msg: `PROTOTİP BAŞARILI! ${node.nameTR} TRL 8 seviyesine ulaştı — seri üretim ve donatım için hazır!`,
    };
  }

  ts.trl = 5;
  ts.status = 'prototype_failed';
  ts.failCount += 1;
  ts.progressAp = Math.max(0, Math.round(ts.targetAp * 0.85));
  return {
    ok: false,
    msg: `PROTOTİP TESTİ BAŞARISIZ! ${node.nameTR} saha testinde arıza verdi (+ek maliyet ve yeniden deneme gerekiyor).`,
  };
}

export function produceTechEquipment(
  state: GameState,
  countryId: string,
  techId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const node = SCENARIO_TECH_CATALOG.find((t) => t.id === techId);
  if (!c || !node) return { ok: false, msg: 'Teknoloji bulunamadı.' };
  const rs = ensureCountryResearchSystem(state, c);
  const ts = rs.techStates[techId];
  if (!ts || (ts.status !== 'production_ready' && ts.status !== 'field_proven')) {
    return { ok: false, msg: 'Seri üretim için önce prototip aşaması (TRL 8) tamamlanmalıdır.' };
  }

  const owned = Object.values(state.provinces).filter((p) => p.owner === countryId);
  const factories = owned.reduce(
    (s, p) => s + (p.buildings.steel_mill || 0) + (p.buildings.machinery_plant || 0) + (p.buildings.tank_plant || 0) + (p.buildings.chip_fab || 0),
    0
  );
  if (node.requiresPrototype && factories === 0 && rs.institutions.corporate_rd === 0 && rs.institutions.mechanical_center < 2) {
    return { ok: false, msg: 'Seri üretim darboğazı: Çelik/Makine/Tank fabrikası veya Makine Merkezi Sv.2 gerekli!' };
  }
  const needIron = node.requiredInfra?.minSteel ? Math.round(node.requiredInfra.minSteel * 0.4) : 12;
  if ((c.economy.resources.iron || 0) < needIron) {
    return { ok: false, msg: `Ham madde eksikliği: Seri üretim için ${needIron} Demir gerekli.` };
  }
  const prodCost = Math.max(500, Math.round(getDynamicTechCost(state, c, node).moneyCost * 0.3));
  if (c.economy.treasury < prodCost) {
    return { ok: false, msg: `Üretim bütçesi yetersiz (${prodCost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli).` };
  }

  c.economy.treasury -= prodCost;
  c.economy.resources.iron -= needIron;
  ts.trl = 9;
  ts.status = 'field_proven';
  ts.productionCapacityAllocated += 1;
  if (!ts.firstUseDate) ts.firstUseDate = formatGameDate(state);
  if (ts.productionCapacityAllocated >= 2 && !ts.massAdoptionDate) {
    ts.massAdoptionDate = formatGameDate(state);
  }

  // Upgrade existing armies equipment quality slightly when rolling out field-proven tech
  for (const a of Object.values(state.armies)) {
    if (a.ownerId === countryId) {
      a.equipment = Math.min(100, (a.equipment ?? 90) + 4);
    }
  }

  return {
    ok: true,
    msg: `${node.nameTR} seri üretimi tamamlandı (TRL 9 · Orduya ve ekonomiye aktif entegrasyon)!`,
  };
}

export function upgradeResearchInstitution(
  state: GameState,
  countryId: string,
  instType: ResearchInstitutionType
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const def = INSTITUTION_DEFS.find((d) => d.id === instType);
  if (!c || !def) return { ok: false, msg: 'Kurum bulunamadı.' };
  const year = getCurrentYear(state);
  if (year < def.minUnlockYear) {
    return { ok: false, msg: `${def.nameTR} ${def.minUnlockYear} yılından önce kurulamaz.` };
  }
  const rs = ensureCountryResearchSystem(state, c);
  const curLvl = rs.institutions[instType] || 0;
  if (curLvl >= 5) return { ok: false, msg: `${def.nameTR} maksimum seviye (Sv.5) ulaştı.` };

  const annualRef = Math.max(18000, (c.economy.monthlyIncome || 2000) * 12);
  const cost = Math.round(annualRef * def.baseCostRatio * (1 + curLvl * 0.45));
  if (c.economy.treasury < cost) {
    return { ok: false, msg: `Kurum yatırımı için ${cost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli.` };
  }
  c.economy.treasury -= cost;
  rs.institutions[instType] = curLvl + 1;
  return {
    ok: true,
    msg: `${def.nameTR} Sv.${curLvl + 1} seviyesine yükseltildi (+${def.apPerLevel} temel AP kapasitesi).`,
  };
}

export function hireScientist(
  state: GameState,
  countryId: string,
  specialty: ScientistSpecialty,
  poachFromCountryId?: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const rs = ensureCountryResearchSystem(state, c);
  if (rs.scientists.length >= 12) return { ok: false, msg: 'Maksimum 12 baş araştırmacı kadrosu dolu.' };

  const isForeign = Boolean(poachFromCountryId && state.countries[poachFromCountryId]);
  const hireCost = isForeign ? 6800 : 3200;
  if (c.economy.treasury < hireCost) {
    return { ok: false, msg: `İstihdam için ${hireCost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli.` };
  }
  c.economy.treasury -= hireCost;

  if (isForeign && poachFromCountryId) {
    const targetC = state.countries[poachFromCountryId];
    const targetRs = targetC ? ensureCountryResearchSystem(state, targetC) : null;
    if (targetRs && targetRs.scientists.length > 1) {
      const idx = Math.floor(Math.random() * targetRs.scientists.length);
      const [poached] = targetRs.scientists.splice(idx, 1);
      poached.isForeignRecruit = true;
      poached.originCountryId = poachFromCountryId;
      poached.assignedTechId = null;
      poached.loyalty = 64;
      poached.satisfaction = 86;
      poached.salary = Math.round(poached.salary * 1.35);
      rs.scientists.push(poached);
      return {
        ok: true,
        msg: `${targetC.nameTR} bünyesinden ${poached.name} (${poached.talent} Yetenek) transfer edildi!`,
      };
    }
  }

  const sci = generateScientist(c, specialty, rs.scientists.length + 1, false, countryId);
  rs.scientists.push(sci);
  return { ok: true, msg: `${sci.name} araştırma kadrosuna katıldı (Yetenek: ${sci.talent}).` };
}

export function assignScientistToTech(
  state: GameState,
  countryId: string,
  scientistId: string,
  techId: string | null
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const rs = ensureCountryResearchSystem(state, c);
  const sci = rs.scientists.find((s) => s.id === scientistId);
  if (!sci) return { ok: false, msg: 'Bilim insanı bulunamadı.' };
  sci.assignedTechId = techId;
  return {
    ok: true,
    msg: techId ? `${sci.name} aktif projeye atandı.` : `${sci.name} genel araştırmaya çekildi.`,
  };
}

export function updateResearchBudgetMix(
  state: GameState,
  countryId: string,
  patch: Partial<ResearchBudgetAllocation>
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const rs = ensureCountryResearchSystem(state, c);
  rs.budgetMix = { ...rs.budgetMix, ...patch };
  return { ok: true, msg: 'Ar-Ge bütçe dağılımı güncellendi.' };
}

export function setResearchSecrecy(
  state: GameState,
  countryId: string,
  secrecyLevel: 'open' | 'restricted' | 'secret' | 'top_secret'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const rs = ensureCountryResearchSystem(state, c);
  rs.security.secrecyLevel = secrecyLevel;
  return { ok: true, msg: `Araştırma gizlilik seviyesi "${secrecyLevel}" olarak ayarlandı.` };
}

export function buyForeignTechOrLicense(
  state: GameState,
  buyerId: string,
  sellerId: string,
  techId: string,
  mode: 'tech_buy' | 'license_prod' | 'joint_rd' | 'patent'
): { ok: boolean; msg: string } {
  const buyer = state.countries[buyerId];
  const seller = state.countries[sellerId];
  const node = SCENARIO_TECH_CATALOG.find((t) => t.id === techId);
  if (!buyer || !seller || !node || buyerId === sellerId) {
    return { ok: false, msg: 'Geçersiz ülke veya teknoloji.' };
  }

  const buyerRs = ensureCountryResearchSystem(state, buyer);
  const sellerRs = ensureCountryResearchSystem(state, seller);

  const relScore = seller.relations[buyerId]?.score ?? 0;
  if (seller.relations[buyerId]?.atWar || seller.relations[buyerId]?.embargo || relScore < -35) {
    return { ok: false, msg: `${seller.nameTR} diplomatik gerilim/ambargo nedeniyle teknoloji paylaşımını reddetti.` };
  }

  if (mode === 'joint_rd') {
    if (buyerRs.security.jointAgreements.includes(sellerId)) {
      return { ok: false, msg: `${seller.nameTR} ile zaten ortak Ar-Ge anlaşmanız var.` };
    }
    const fee = 3500;
    if (buyer.economy.treasury < fee) return { ok: false, msg: `${fee.toLocaleString('tr-TR')} ${buyer.currencyCode} gerekli.` };
    buyer.economy.treasury -= fee;
    seller.economy.treasury += Math.round(fee * 0.6);
    buyerRs.security.jointAgreements.push(sellerId);
    sellerRs.security.jointAgreements.push(buyerId);
    return { ok: true, msg: `${seller.nameTR} ile Ortak Ar-Ge & Üniversite İş Birliği imzalandı (+AP ve -%10 maliyet).` };
  }

  if (!seller.completedTechs.includes(techId)) {
    return { ok: false, msg: `${seller.nameTR} henüz ${node.nameTR} teknolojisine sahip değil.` };
  }
  if (buyer.completedTechs.includes(techId) && mode !== 'patent') {
    return { ok: false, msg: 'Bu teknolojiye zaten sahipsiniz.' };
  }

  const { moneyCost } = getDynamicTechCost(state, buyer, node);
  const mult = mode === 'tech_buy' ? 1.35 : mode === 'license_prod' ? 0.72 : 0.95;
  const price = Math.round(moneyCost * mult);
  if (buyer.economy.treasury < price) {
    return { ok: false, msg: `Anlaşma bedeli yetersiz (${price.toLocaleString('tr-TR')} ${buyer.currencyCode} gerekli).` };
  }

  buyer.economy.treasury -= price;
  seller.economy.treasury += Math.round(price * 0.75);

  if (mode === 'license_prod') {
    // Production license grants TRL 8 production ability WITHOUT native R&D stat mastery (keeps foreign dependency)
    buyerRs.security.licensedTechIds.push(techId);
    buyerRs.security.foreignDependencyPct = Math.min(95, buyerRs.security.foreignDependencyPct + 6);
    buyerRs.techStates[techId] = {
      techId,
      progressAp: node.apCost,
      targetAp: node.apCost,
      trl: 8,
      status: 'production_ready',
      isLicensed: true,
      licenseFromCountryId: sellerId,
      prototypeDate: formatGameDate(state),
      productionCapacityAllocated: 0,
      productionTargetUnits: 1,
      failCount: 0,
    };
    if (!buyer.completedTechs.includes(techId)) buyer.completedTechs.push(techId);
    return {
      ok: true,
      msg: `${seller.nameTR} firmasından ${node.nameTR} için LİSANSLI ÜRETİM hakkı alındı (Yabancı bağımlılık +%6).`,
    };
  }

  // Full tech/patent purchase grants full research mastery
  if (!buyer.completedTechs.includes(techId)) buyer.completedTechs.push(techId);
  buyerRs.techStates[techId] = {
    techId,
    progressAp: node.apCost,
    targetAp: node.apCost,
    trl: 9,
    status: 'field_proven',
    inventionRecordedDate: formatGameDate(state),
    prototypeDate: formatGameDate(state),
    firstUseDate: formatGameDate(state),
    productionCapacityAllocated: 1,
    productionTargetUnits: 1,
    failCount: 0,
  };
  return {
    ok: true,
    msg: `${seller.nameTR} üzerinden ${node.nameTR} teknoloji & patent transferi tamamlandı!`,
  };
}

export function runTechEspionage(
  state: GameState,
  actorId: string,
  targetId: string,
  action: 'spy_level' | 'steal_blueprint'
): { ok: boolean; msg: string } {
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, msg: 'Geçersiz hedef.' };
  const targetRs = ensureCountryResearchSystem(state, target);
  const actorRs = ensureCountryResearchSystem(state, actor);

  const cost = action === 'spy_level' ? 1800 : 4800;
  if (actor.economy.treasury < cost) {
    return { ok: false, msg: `İstihbarat operasyonu için ${cost.toLocaleString('tr-TR')} ${actor.currencyCode} gerekli.` };
  }
  actor.economy.treasury -= cost;

  const secrecyPen =
    targetRs.security.secrecyLevel === 'top_secret'
      ? 0.28
      : targetRs.security.secrecyLevel === 'secret'
      ? 0.16
      : targetRs.security.secrecyLevel === 'restricted'
      ? 0.08
      : 0;
  const actorSkill = (state.characters[actor.leaderId]?.stats.intrigue || 25) * 0.008 + (actor.economy.spending.intel / 100) * 0.2;
  const odds = Math.max(0.15, Math.min(0.88, 0.52 + actorSkill - secrecyPen));

  if (Math.random() > odds) {
    target.relations[actorId] = {
      ...(target.relations[actorId] || {
        score: -20, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
        militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
      }),
      score: Math.max(-100, (target.relations[actorId]?.score ?? 0) - 18),
    };
    return {
      ok: false,
      msg: `Ar-Ge casusluğu ${target.nameTR} güvenlik birimlerince yakalandı (-18 İlişki)!`,
    };
  }

  if (action === 'spy_level') {
    const names = target.completedTechs
      .slice(-4)
      .map((id) => SCENARIO_TECH_CATALOG.find((x) => x.id === id)?.nameTR || id)
      .join(', ');
    return {
      ok: true,
      msg: `${target.nameTR} Ar-Ge Raporu: ${target.completedTechs.length} teknoloji, ${targetRs.scientists.length} baş araştırmacı. Son projeler: ${names || 'Temel seviye'}.`,
    };
  }

  const stealable = target.completedTechs.filter((tid) => !actor.completedTechs.includes(tid));
  if (stealable.length === 0) {
    return { ok: true, msg: `${target.nameTR} arşivlerinde sizde olmayan yeni bir teknoloji bulunamadı.` };
  }
  const stolenId = stealable[Math.floor(Math.random() * stealable.length)];
  const node = SCENARIO_TECH_CATALOG.find((t) => t.id === stolenId);
  actorRs.security.stolenTechIds.push(stolenId);
  actorRs.techStates[stolenId] = {
    techId: stolenId,
    progressAp: Math.round((node?.apCost || 40) * 0.75),
    targetAp: node?.apCost || 40,
    trl: 6,
    status: 'prototype_pending',
    inventionRecordedDate: formatGameDate(state),
    productionCapacityAllocated: 0,
    productionTargetUnits: 1,
    failCount: 0,
  };
  actor.activeTechId = stolenId;
  actor.techProgress = actorRs.techStates[stolenId].progressAp;

  return {
    ok: true,
    msg: `GİZLİ PLANLAR ÇALINDI! ${node?.nameTR || stolenId} planları %75 ilerleme (TRL 6 Prototip) ile ele geçirildi!`,
  };
}

export function advanceResearchMonthly(state: GameState, country: Country, news: NewsItem[]) {
  const rs = ensureCountryResearchSystem(state, country);
  const dateStr = formatGameDate(state);
  const leader = state.characters[country.leaderId];

  // Scientist salary upkeep & satisfaction drift
  let totalSciSalary = 0;
  for (const sci of rs.scientists) {
    totalSciSalary += sci.salary;
    if (country.economy.treasury < 500) {
      sci.satisfaction = Math.max(15, sci.satisfaction - 6);
      sci.defectionRisk = Math.min(85, sci.defectionRisk + 5);
    } else {
      sci.satisfaction = Math.min(98, sci.satisfaction + 1);
    }
  }
  country.economy.treasury = Math.max(0, country.economy.treasury - Math.round(totalSciSalary * 0.15));

  // AI compute cloud rental cost in 2026+
  if (rs.budgetMix.aiComputeRental && getCurrentYear(state) >= 2022) {
    country.economy.treasury = Math.max(0, country.economy.treasury - 1400);
  }

  const apInfo = computeMonthlyApOutput(state, country);
  country.researchPoints += Math.round(apInfo.totalAp);

  if (country.activeTechId) {
    const node = SCENARIO_TECH_CATALOG.find((t) => t.id === country.activeTechId);
    if (node) {
      const ts = rs.techStates[node.id] || {
        techId: node.id,
        progressAp: country.techProgress || 0,
        targetAp: node.apCost,
        trl: 1 as const,
        status: 'researching' as const,
        inventionRecordedDate: dateStr,
        productionCapacityAllocated: 0,
        productionTargetUnits: 1,
        failCount: 0,
      };
      rs.techStates[node.id] = ts;

      if (ts.status === 'researching') {
        const assignedBoost = rs.scientists
          .filter((s) => s.assignedTechId === node.id || s.specialty === getRelevantSpecialty(node))
          .reduce((sum, s) => sum + s.efficiency * 1.4, 0);
        const monthlyGain = Math.min(apInfo.maxProjectApPerMonth, apInfo.totalAp * 0.72 + assignedBoost);
        ts.progressAp = Math.min(ts.targetAp, +(ts.progressAp + monthlyGain).toFixed(1));
        country.techProgress = Math.round(ts.progressAp);

        const ratio = ts.progressAp / Math.max(1, ts.targetAp);
        ts.trl = ratio >= 0.85 ? 5 : ratio >= 0.65 ? 4 : ratio >= 0.42 ? 3 : ratio >= 0.2 ? 2 : 1;

        if (ts.progressAp >= ts.targetAp) {
          if (node.requiresPrototype) {
            ts.trl = 6;
            ts.status = 'prototype_pending';
            // AI automatically runs prototype & production after research finishes
            if (!country.isPlayer) {
              const pRes = runPrototypeTest(state, country.id, node.id);
              if (pRes.ok) produceTechEquipment(state, country.id, node.id);
            } else {
              news.push({
                id: `n_proto_ready_${state.day}_${node.id}`,
                day: state.day,
                dateStr,
                category: 'economy',
                title: `Prototip Testi Bekliyor: ${node.nameTR}`,
                body: `TRL 6 aşamasına ulaşıldı! Orduya veya ekonomiye eklenmeden önce Prototip Testi ve Seri Üretim yapılmalıdır.`,
                countryId: country.id,
              });
            }
          } else {
            ts.trl = 9;
            ts.status = 'field_proven';
            ts.prototypeDate = dateStr;
            ts.firstUseDate = dateStr;
            ts.massAdoptionDate = dateStr;
            if (!country.completedTechs.includes(node.id)) country.completedTechs.push(node.id);
            country.activeTechId = null;
            country.techProgress = 0;
            if (leader && node.statBoost) {
              for (const [sk, sv] of Object.entries(node.statBoost)) {
                const key = sk as keyof typeof leader.stats;
                leader.stats[key] = Math.min(100, (leader.stats[key] || 25) + (sv || 0));
              }
            }
            if (country.isPlayer) {
              news.push({
                id: `n_tech_${state.day}_${node.id}`,
                day: state.day,
                dateStr,
                category: 'economy',
                title: `Teknoloji Tamamlandı: ${node.nameTR}`,
                body: `${node.descTR} — TRL 9 seviyesinde uygulamaya geçti.`,
                countryId: country.id,
              });
            }
          }
        }
      }
    }
  }

  // Monthly R&D Breakthrough / Failure Events (12% chance for player)
  if (country.isPlayer && Math.random() < 0.14) {
    const roll = Math.random();
    let ev: { title: string; effectTR: string; positive: boolean } | null = null;
    if (roll < 0.25 && country.activeTechId) {
      const ts = rs.techStates[country.activeTechId];
      if (ts) ts.progressAp = Math.min(ts.targetAp, ts.progressAp + 8);
      ev = { title: 'Bilimsel Atılım!', effectTR: 'Aktif projede +8 AP ani ilerleme sağlandı.', positive: true };
    } else if (roll < 0.45 && country.activeTechId) {
      const ts = rs.techStates[country.activeTechId];
      if (ts) ts.progressAp = Math.max(0, ts.progressAp - 5);
      ev = { title: 'Laboratuvar Ekipman Arızası', effectTR: 'Cihaz kalibrasyon arızası nedeniyle -5 AP gecikme.', positive: false };
    } else if (roll < 0.62) {
      rs.security.patentProtection = Math.min(100, rs.security.patentProtection + 5);
      country.economy.treasury += 1200;
      ev = { title: 'Uluslararası Patent Lisans Geliri', effectTR: '+1.200 Bütçe ve +5 Patent Koruması.', positive: true };
    } else if (roll < 0.78 && rs.scientists.length > 2) {
      const unhappy = rs.scientists.find((s) => s.satisfaction < 45);
      if (unhappy) {
        rs.scientists = rs.scientists.filter((s) => s.id !== unhappy.id);
        ev = { title: 'Beyin Göçü: Bilim İnsanı Ayrıldı', effectTR: `${unhappy.name} düşük memnuniyet yüzünden yurt dışına gitti.`, positive: false };
      }
    } else {
      const sci = rs.scientists[0];
      if (sci) sci.efficiency = Math.min(1.6, +(sci.efficiency + 0.04).toFixed(2));
      ev = { title: 'Üniversite Sempozyumu Başarısı', effectTR: 'Araştırma ekibi verimliliği kalıcı arttı.', positive: true };
    }

    if (ev) {
      rs.security.activeEvents.unshift({
        id: `RDEV_${state.day}_${Math.floor(Math.random() * 999)}`,
        ...ev,
        day: state.day,
      });
      rs.security.activeEvents = rs.security.activeEvents.slice(0, 8);
    }
  }
}

export function getLeaderSkillTrainingCost(currentVal: number): { moneyCost: number; apCost: number; gain: number } {
  const safeVal = Math.max(0, Math.min(100, Math.round(currentVal || 25)));
  return {
    moneyCost: Math.round(900 + safeVal * 28),
    apCost: Math.round(12 + safeVal * 0.35),
    gain: Math.min(3, Math.max(0, 100 - safeVal)),
  };
}

export function trainLeaderSkill(
  state: GameState,
  countryId: string,
  statKey: keyof StatBlock,
  lang: Language = 'tr'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader) {
    return { ok: false, msg: lang === 'en' ? 'Leader not found.' : 'Lider bulunamadı.' };
  }
  const curVal = leader.stats[statKey] ?? 25;
  if (curVal >= 100) {
    return { ok: false, msg: lang === 'en' ? 'This skill is already at 100/100.' : 'Bu yetenek zaten 100/100 seviyesinde.' };
  }

  const { moneyCost, apCost, gain } = getLeaderSkillTrainingCost(curVal);
  if (c.economy.treasury < moneyCost) {
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `Insufficient treasury (${moneyCost.toLocaleString('en-US')} required).`
          : `Yetersiz bütçe (${moneyCost.toLocaleString('tr-TR')} ${c.currencyCode} gerekli).`,
    };
  }
  if ((c.researchPoints || 0) < apCost) {
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `Insufficient Research Points (${apCost} AP required, current: ${Math.round(c.researchPoints || 0)}).`
          : `Yetersiz Bilim Puanı (${apCost} AP gerekli, mevcut: ${Math.round(c.researchPoints || 0)}).`,
    };
  }

  c.economy.treasury -= moneyCost;
  c.researchPoints = Math.max(0, Math.round((c.researchPoints || 0) - apCost));
  leader.stats[statKey] = Math.min(100, curVal + gain);

  const statNamesTR: Record<keyof StatBlock, string> = {
    management: 'Yönetim',
    admin: 'İdari Disiplin',
    military: 'Askerî Strateji',
    finance: 'Maliye & Ekonomi',
    diplomacy: 'Diplomasi',
    intrigue: 'İstihbarat & Entrika',
  };
  const statNamesEN: Record<keyof StatBlock, string> = {
    management: 'Management',
    admin: 'Administration',
    military: 'Military Strategy',
    finance: 'Finance & Economy',
    diplomacy: 'Diplomacy',
    intrigue: 'Intelligence & Intrigue',
  };
  const label = lang === 'en' ? statNamesEN[statKey] : statNamesTR[statKey];

  return {
    ok: true,
    msg:
      lang === 'en'
        ? `${leader.name} completed executive training: ${label} +${gain} (${leader.stats[statKey]}/100).`
        : `${leader.name} uzmanlık eğitimini tamamladı: ${label} +${gain} (${leader.stats[statKey]}/100).`,
  };
}

