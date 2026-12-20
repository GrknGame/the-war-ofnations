import {
  AidShipment,
  Country,
  DisasterAidKind,
  GameState,
  NaturalDisaster,
  NaturalDisasterType,
  NewsItem,
  Province,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { formatCurrencyAmount } from './currency';
import { syncCountryPopulationFromProvinces } from '../data/provincePopulation';

export const DISASTER_AID_LABELS: Record<DisasterAidKind, { tr: string; en: string; unitTR: string; baseUsdPerUnit: number }> = {
  food: { tr: 'Gıda & Su', en: 'Food & Water', unitTR: 'ton', baseUsdPerUnit: 6 },
  shelter: { tr: 'Çadır & Barınma', en: 'Shelter & Tents', unitTR: 'set', baseUsdPerUnit: 14 },
  medical: { tr: 'Tıbbi Yardım & İlaç', en: 'Medical Supplies', unitTR: 'sandık', baseUsdPerUnit: 18 },
  sar: { tr: 'Arama Kurtarma Ekibi', en: 'Search & Rescue', unitTR: 'ekip', baseUsdPerUnit: 65 },
  fuel: { tr: 'Acil Jeneratör & Yakıt', en: 'Fuel & Generators', unitTR: 'varil', baseUsdPerUnit: 16 },
  financial: { tr: 'Acil Nakit Fonu', en: 'Emergency Cash', unitTR: 'USD', baseUsdPerUnit: 1 },
};

export const DISASTER_DEFS: { type: NaturalDisasterType; nameTR: string; nameEN: string; terrainMatch?: string[] }[] = [
  { type: 'earthquake', nameTR: 'Şiddetli Deprem', nameEN: 'Major Earthquake' },
  { type: 'tsunami', nameTR: 'Kıyı Tsunamisi', nameEN: 'Coastal Tsunami', terrainMatch: ['coastal'] },
  { type: 'wildfire', nameTR: 'Büyük Orman Yangını', nameEN: 'Major Wildfire', terrainMatch: ['forest'] },
  { type: 'flood', nameTR: 'Taşkın ve Sel Felaketi', nameEN: 'Severe Flood', terrainMatch: ['plains', 'coastal'] },
  { type: 'drought', nameTR: 'Şiddetli Kuraklık', nameEN: 'Severe Drought', terrainMatch: ['desert', 'plains'] },
  { type: 'volcano', nameTR: 'Volkanik Patlama', nameEN: 'Volcanic Eruption', terrainMatch: ['mountain'] },
];

export function buildDisasterNeeds(severity: number): Record<DisasterAidKind, number> {
  const s = Math.max(20, Math.min(100, severity));
  return {
    food: Math.round(25 + s * 1.1),
    shelter: Math.round(12 + s * 0.55),
    medical: Math.round(10 + s * 0.45),
    sar: Math.round(3 + s * 0.12),
    fuel: Math.round(12 + s * 0.45),
    financial: Math.round(450 + s * 28),
  };
}

export function createNaturalDisasterInProvince(
  state: GameState,
  prov: Province,
  type?: NaturalDisasterType,
  forcedSeverity?: number
): NaturalDisaster | null {
  const country = state.countries[prov.owner];
  if (!country) return null;
  if (!state.activeDisasters) state.activeDisasters = [];

  const eligible = DISASTER_DEFS.filter((d) => !d.terrainMatch || d.terrainMatch.includes(prov.terrain));
  const picked =
    (type ? DISASTER_DEFS.find((d) => d.type === type) : undefined) ||
    eligible[Math.floor(Math.random() * eligible.length)] ||
    DISASTER_DEFS[0];

  const severity = Math.round(forcedSeverity ?? 35 + Math.random() * 55);
  const hospitalCount = prov.buildings?.hospital || 0;
  const grainSilo = prov.buildings?.grain_silo || 0;
  const duration = Math.round(Math.max(14, 24 + severity * 0.4 - hospitalCount * 3));
  const needs = buildDisasterNeeds(severity);
  const dis: NaturalDisaster = {
    id: `DIS_${state.day}_${prov.id}_${Math.floor(Math.random() * 999)}`,
    type: picked.type,
    nameTR: picked.nameTR,
    countryId: country.id,
    provinceId: prov.id,
    provinceName: prov.name,
    severity,
    startedDay: state.day,
    expiresDay: state.day + duration,
    reliefFunded: false,
    aidRequested: severity >= 45 || country.economy.treasury < 2500,
    needs,
    fulfilled: { food: 0, shelter: 0, medical: 0, sar: 0, fuel: 0, financial: 0 },
    contributors: {},
  };

  state.activeDisasters.unshift(dis);
  prov.disasterType = picked.type;
  prov.disasterUntilDay = dis.expiresDay;

  const fund = country.economy.disasterFund || 0;
  const autoRelief = fund >= 1500;
  const resMitigation = Math.max(0.55, 1 - hospitalCount * 0.14 - (picked.type === 'drought' ? grainSilo * 0.12 : 0));
  const disasterCasualties = Math.min(
    Math.round(prov.population * 0.008),
    Math.round(severity * 42 * resMitigation * (autoRelief ? 0.25 : 1))
  );
  prov.population = Math.max(5000, prov.population - disasterCasualties);
  syncCountryPopulationFromProvinces(state, country.id);

  if (autoRelief) {
    country.economy.disasterFund = Math.max(0, fund - 1500);
    dis.reliefFunded = true;
    dis.fulfilled!.financial += 450;
  } else {
    prov.loyalty = Math.max(10, prov.loyalty - Math.round(severity * 0.12 * resMitigation));
    country.economy.resources.food = Math.max(0, country.economy.resources.food - Math.round(severity * 0.25));
  }

  return dis;
}

export function triggerDebugDisaster(
  state: GameState,
  countryId: string,
  type?: NaturalDisasterType,
  severity = 72
): { ok: boolean; msg: string; disaster?: NaturalDisaster } {
  const owned = Object.values(state.provinces).filter((p) => p.owner === countryId);
  if (owned.length === 0) return { ok: false, msg: 'Ülkenin ili bulunamadı.' };
  const targetProv = owned.find((p) => !p.disasterType) || owned[0];
  const dis = createNaturalDisasterInProvince(state, targetProv, type, severity);
  if (!dis) return { ok: false, msg: 'Afet oluşturulamadı.' };

  state.news.unshift({
    id: `n_dis_dbg_${state.day}_${targetProv.id}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'crisis',
    isHeadline: true,
    countryId,
    title: `DOĞAL AFET: ${targetProv.name} (${state.countries[countryId]?.nameTR || countryId}) — ${dis.nameTR}!`,
    body: `${targetProv.name} bölgesinde ${dis.nameTR} (Şiddet: ${dis.severity}/100) meydana geldi. Uluslararası insani yardım bekleniyor.`,
  });
  return { ok: true, msg: `${targetProv.name} ilinde ${dis.nameTR} tetiklendi.`, disaster: dis };
}

function areNeighbors(state: GameState, cA: string, cB: string): boolean {
  for (const p of Object.values(state.provinces)) {
    if (p.owner !== cA) continue;
    for (const nid of p.neighbors) {
      if (state.provinces[nid]?.owner === cB) return true;
    }
  }
  return false;
}

function hasAnyCountryBuilding(state: GameState, cId: string, buildingId: string): boolean {
  for (const p of Object.values(state.provinces)) {
    if (p.owner === cId && ((p.buildings as Record<string, number>)?.[buildingId] || 0) > 0) return true;
  }
  return false;
}

export function canAid(
  state: GameState,
  senderId: string,
  disasterId: string,
  kind: DisasterAidKind,
  amount: number
): { allowed: boolean; reason?: string; costUsd: number; fuelCost: number; mode: 'air' | 'sea' | 'land'; transitDays: number } {
  const sender = state.countries[senderId];
  const dis = (state.activeDisasters || []).find((d) => d.id === disasterId);
  if (!sender || !dis) {
    return { allowed: false, reason: 'Aktif afet veya gönderen ülke bulunamadı.', costUsd: 0, fuelCost: 0, mode: 'land', transitDays: 3 };
  }
  const target = state.countries[dis.countryId];
  if (!target) {
    return { allowed: false, reason: 'Hedef ülke bulunamadı.', costUsd: 0, fuelCost: 0, mode: 'land', transitDays: 3 };
  }
  const cleanAmt = Math.max(1, Math.round(amount));
  const spec = DISASTER_AID_LABELS[kind];
  const costUsd = Math.round(cleanAmt * spec.baseUsdPerUnit);

  const rel = sender.relations[target.id];
  const hasCeasefire = Boolean(rel?.truceUntilDay && rel.truceUntilDay > state.day);
  if (senderId !== target.id && rel?.atWar && !hasCeasefire) {
    return {
      allowed: false,
      reason: `${target.nameTR} ile aktif savaş halindesiniz (Ateşkes olmadan yardım gönderilemez).`,
      costUsd,
      fuelCost: 0,
      mode: 'land',
      transitDays: 3,
    };
  }

  const hasEmbargo =
    senderId !== target.id &&
    (Boolean(rel?.embargo) ||
      Boolean(target.relations[senderId]?.embargo) ||
      Boolean(
        (state.sectorEmbargoes || []).some(
          (e) => (e.imposerId === senderId && e.targetId === target.id) || (e.imposerId === target.id && e.targetId === senderId)
        )
      ));

  if (hasEmbargo && kind !== 'food' && kind !== 'medical') {
    return {
      allowed: false,
      reason: 'Ambargo altındaki ülkeye yalnızca Gıda & Tıbbi insani yardım gönderilebilir.',
      costUsd,
      fuelCost: 0,
      mode: 'land',
      transitDays: 3,
    };
  }

  const isDomestic = senderId === target.id;
  const isNeighbor = isDomestic || areNeighbors(state, senderId, target.id);
  const hasAir = hasAnyCountryBuilding(state, senderId, 'airport') || hasAnyCountryBuilding(state, senderId, 'airbase');
  const hasSea = hasAnyCountryBuilding(state, senderId, 'port') || hasAnyCountryBuilding(state, senderId, 'trade_port');

  let mode: 'air' | 'sea' | 'land' = 'land';
  let transitDays = isDomestic ? 1 : 4;
  let fuelCost = isDomestic ? 0 : 2;
  if (!isDomestic) {
    if (isNeighbor) {
      mode = 'land';
      transitDays = 3;
      fuelCost = 2;
    } else if (hasAir) {
      mode = 'air';
      transitDays = 3;
      fuelCost = 5;
    } else if (hasSea) {
      mode = 'sea';
      transitDays = 6;
      fuelCost = 4;
    } else {
      mode = 'air';
      transitDays = 5;
      fuelCost = 6;
    }
  }

  if (fuelCost > 0 && (sender.economy.resources.oil || 0) < fuelCost) {
    return {
      allowed: false,
      reason: `Lojistik sevkiyat için en az ${fuelCost} Petrol/Yakıt gerekli.`,
      costUsd,
      fuelCost,
      mode,
      transitDays,
    };
  }

  if (kind === 'food' && (sender.economy.resources.food || 0) < cleanAmt) {
    return {
      allowed: false,
      reason: `Yetersiz gıda stoğu (${cleanAmt} gerekli, mevcut: ${Math.round(sender.economy.resources.food || 0)}).`,
      costUsd,
      fuelCost,
      mode,
      transitDays,
    };
  }
  if (kind === 'fuel' && (sender.economy.resources.oil || 0) < cleanAmt + fuelCost) {
    return {
      allowed: false,
      reason: `Yetersiz petrol stoğu (${cleanAmt + fuelCost} varil gerekli).`,
      costUsd,
      fuelCost,
      mode,
      transitDays,
    };
  }

  const budgetCost = kind === 'food' || kind === 'fuel' ? Math.round(costUsd * 0.25) : costUsd;
  if (sender.economy.treasury < budgetCost) {
    return {
      allowed: false,
      reason: `Yetersiz hazine (${formatCurrencyAmount(budgetCost, sender)} gerekli).`,
      costUsd: budgetCost,
      fuelCost,
      mode,
      transitDays,
    };
  }

  return { allowed: true, costUsd: budgetCost, fuelCost, mode, transitDays };
}

export function sendDisasterAid(
  state: GameState,
  senderId: string,
  disasterId: string,
  kind: DisasterAidKind,
  amount: number
): { ok: boolean; msg: string; shipment?: AidShipment } {
  const gate = canAid(state, senderId, disasterId, kind, amount);
  if (!gate.allowed) {
    return { ok: false, msg: gate.reason || 'Yardım gönderilemedi.' };
  }
  const sender = state.countries[senderId]!;
  const dis = state.activeDisasters!.find((d) => d.id === disasterId)!;
  const cleanAmt = Math.max(1, Math.round(amount));

  sender.economy.treasury = Math.max(0, sender.economy.treasury - gate.costUsd);
  if (gate.fuelCost > 0) {
    sender.economy.resources.oil = Math.max(0, sender.economy.resources.oil - gate.fuelCost);
    sender.economy.fuelReserve = Math.round(sender.economy.resources.oil);
  }
  if (kind === 'food') {
    sender.economy.resources.food = Math.max(0, sender.economy.resources.food - cleanAmt);
  } else if (kind === 'fuel') {
    sender.economy.resources.oil = Math.max(0, sender.economy.resources.oil - cleanAmt);
    sender.economy.fuelReserve = Math.round(sender.economy.resources.oil);
  }

  // Armed group corridor interception risk in target province
  let interceptedPct = 0;
  for (const grp of Object.values(state.armedGroups || {})) {
    const inf = grp.provinceInfluence?.[dis.provinceId] || 0;
    if (inf >= 20 && !grp.allyGroupIds.includes(senderId)) {
      interceptedPct = Math.min(35, interceptedPct + Math.round(inf * 0.35));
    }
  }

  const shipment: AidShipment = {
    id: `AID_${state.day}_${senderId}_${Math.floor(Math.random() * 9999)}`,
    senderCountryId: senderId,
    targetCountryId: dis.countryId,
    disasterId: dis.id,
    kind,
    amount: cleanAmt,
    costUsd: gate.costUsd,
    mode: gate.mode,
    startedDay: state.day,
    arrivalDay: state.day + gate.transitDays,
    totalDays: gate.transitDays,
    interceptedPct,
  };

  if (!state.aidShipments) state.aidShipments = [];
  state.aidShipments.push(shipment);

  const label = DISASTER_AID_LABELS[kind].tr;
  return {
    ok: true,
    msg: `${dis.provinceName} afet bölgesine ${cleanAmt} ${DISASTER_AID_LABELS[kind].unitTR} ${label} sevkiyatı yola çıktı (${gate.transitDays} gün · ${gate.mode.toUpperCase()}).`,
    shipment,
  };
}

export function processAidShipmentsDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  if (!state.aidShipments || state.aidShipments.length === 0) return news;
  if (!state.humanitarianPoints) state.humanitarianPoints = {};

  const remaining: AidShipment[] = [];
  for (const sh of state.aidShipments) {
    if (sh.arrivalDay > state.day) {
      remaining.push(sh);
      continue;
    }

    const dis = (state.activeDisasters || []).find((d) => d.id === sh.disasterId);
    const sender = state.countries[sh.senderCountryId];
    const target = state.countries[sh.targetCountryId];
    if (!dis || !sender || !target) continue;

    if (!dis.fulfilled) dis.fulfilled = { food: 0, shelter: 0, medical: 0, sar: 0, fuel: 0, financial: 0 };
    if (!dis.needs) dis.needs = buildDisasterNeeds(dis.severity);
    if (!dis.contributors) dis.contributors = {};

    const effectiveRatio = 1 - (sh.interceptedPct || 0) / 100;
    const delivered = Math.max(1, Math.round(sh.amount * effectiveRatio));
    dis.fulfilled[sh.kind] = (dis.fulfilled[sh.kind] || 0) + delivered;
    if (sh.kind === 'food') target.economy.resources.food += Math.round(delivered * 0.5);
    if (sh.kind === 'fuel') {
      target.economy.resources.oil += Math.round(delivered * 0.5);
      target.economy.fuelReserve = Math.round(target.economy.resources.oil);
    }
    if (sh.kind === 'financial') {
      target.economy.treasury += Math.round(delivered * 0.65);
    }

    // Diminishing returns for repeated aid from same sender to same disaster
    const prevContributed = dis.contributors[sender.id] || 0;
    dis.contributors[sender.id] = prevContributed + delivered;
    const relMult = prevContributed === 0 ? 1 : prevContributed < 40 ? 0.5 : 0.2;
    const relGain = Math.max(1, Math.round((sh.kind === 'sar' ? 6 : 4) * relMult));

    if (sender.id !== target.id) {
      if (target.relations[sender.id]) {
        target.relations[sender.id].score = Math.min(100, target.relations[sender.id].score + relGain);
      }
      if (sender.relations[target.id]) {
        sender.relations[target.id].score = Math.min(100, sender.relations[target.id].score + Math.ceil(relGain * 0.7));
      }
    }

    const pts = Math.max(2, Math.round((sh.costUsd / 50) * effectiveRatio));
    state.humanitarianPoints[sender.id] = (state.humanitarianPoints[sender.id] || 0) + pts;

    // Check if overall needs >= 85% satisfied -> shorten disaster duration & boost loyalty
    const kinds = Object.keys(dis.needs) as DisasterAidKind[];
    const avgRatio =
      kinds.reduce((sum, k) => sum + Math.min(1, (dis.fulfilled![k] || 0) / Math.max(1, dis.needs![k] || 1)), 0) /
      kinds.length;
    if (avgRatio >= 0.85) {
      dis.reliefFunded = true;
      dis.expiresDay = Math.min(dis.expiresDay, state.day + 4);
      const prov = state.provinces[dis.provinceId];
      if (prov) prov.loyalty = Math.min(100, prov.loyalty + 4);
    }

    if (sender.isPlayer || target.isPlayer) {
      const interceptedNote = sh.interceptedPct ? ` (%${sh.interceptedPct} örgüt müdahalesi nedeniyle kaybedildi)` : '';
      news.push({
        id: `n_aid_del_${state.day}_${sh.id}`,
        day: state.day,
        dateStr: formatGameDate(state),
        category: 'diplomacy',
        title: `İnsani Yardım Ulaştı: ${dis.provinceName}`,
        body: `${sender.nameTR} tarafından gönderilen ${delivered} ${DISASTER_AID_LABELS[sh.kind].unitTR} ${DISASTER_AID_LABELS[sh.kind].tr} ${target.nameTR} afet bölgesine teslim edildi.${interceptedNote}`,
        countryId: sender.isPlayer ? sender.id : target.id,
      });
    }
  }
  state.aidShipments = remaining;

  // Occasional AI humanitarian goodwill dispatch to high-severity disasters
  if (state.day % 12 === 0 && (state.activeDisasters || []).length > 0) {
    const dis = state.activeDisasters![0];
    if (dis && dis.aidRequested) {
      const donor = Object.values(state.countries).find(
        (c) =>
          !c.isPlayer &&
          !c.isExileMode &&
          c.id !== dis.countryId &&
          c.globalRank <= 28 &&
          c.economy.treasury > 5000 &&
          (c.relations[dis.countryId]?.score ?? 0) >= 0 &&
          !(dis.contributors?.[c.id])
      );
      if (donor) {
        const kinds: DisasterAidKind[] = ['food', 'medical', 'shelter'];
        const pick = kinds[state.day % kinds.length];
        sendDisasterAid(state, donor.id, dis.id, pick, 18);
      }
    }
  }

  // Process funded humanitarian agencies (request approval or auto-dispatch from agency budget)
  news.push(...processAidAgenciesDaily(state));

  return news;
}

export type HumanitarianAgencyId =
  | 'red_crescent'
  | 'ifrc'
  | 'un_ocha'
  | 'who'
  | 'unicef'
  | 'wfp'
  | 'msf'
  | 'afad';

export interface HumanitarianAgencyDef {
  id: HumanitarianAgencyId;
  shortName: string;
  nameTR: string;
  nameEN: string;
  legacyNameTR?: string;
  legacyNameEN?: string;
  focusTR: string;
  focusEN: string;
  primaryKind: DisasterAidKind;
  defaultAmount: number;
  unitCostUsd: number;
  domesticOnly?: boolean;
}

export const HUMANITARIAN_AGENCY_DEFS: HumanitarianAgencyDef[] = [
  {
    id: 'red_crescent',
    shortName: 'Kızılay',
    nameTR: 'Türk Kızılayı',
    nameEN: 'Turkish Red Crescent',
    legacyNameTR: 'Hilâl-i Ahmer Cemiyeti',
    legacyNameEN: 'Ottoman Red Crescent Society',
    focusTR: 'Barınma, gıda ve kan/tıbbi ilk yardım',
    focusEN: 'Shelter, food & emergency medical relief',
    primaryKind: 'shelter',
    defaultAmount: 18,
    unitCostUsd: 11,
  },
  {
    id: 'afad',
    shortName: 'AFAD',
    nameTR: 'AFAD (Afet & Acil Durum)',
    nameEN: 'AFAD (National Disaster Authority)',
    legacyNameTR: 'Umur-ı Sıhhiye ve Muavenet',
    legacyNameEN: 'National Relief Directorate',
    focusTR: 'Yurt içi arama-kurtarma, çadır ve acil lojistik',
    focusEN: 'Domestic search & rescue, shelter & logistics',
    primaryKind: 'sar',
    defaultAmount: 6,
    unitCostUsd: 48,
    domesticOnly: true,
  },
  {
    id: 'ifrc',
    shortName: 'IFRC',
    nameTR: 'Uluslararası Kızılhaç & Kızılay (IFRC)',
    nameEN: 'Intl. Red Cross & Red Crescent (IFRC)',
    focusTR: 'Sınır ötesi tarafsız acil insani müdahale',
    focusEN: 'Cross-border neutral emergency humanitarian response',
    primaryKind: 'medical',
    defaultAmount: 16,
    unitCostUsd: 14,
  },
  {
    id: 'un_ocha',
    shortName: 'UN OCHA',
    nameTR: 'BM İnsani Yardım Ofisi (UN OCHA)',
    nameEN: 'UN Office for Humanitarian Affairs (OCHA)',
    legacyNameTR: 'Milletler Cemiyeti Yardım Bürosu',
    legacyNameEN: 'League of Nations Relief Bureau',
    focusTR: 'Büyük afetlerde nakit fonu ve uluslararası koordinasyon',
    focusEN: 'Emergency cash grants & international coordination',
    primaryKind: 'financial',
    defaultAmount: 320,
    unitCostUsd: 1,
  },
  {
    id: 'who',
    shortName: 'WHO',
    nameTR: 'Dünya Sağlık Örgütü (WHO)',
    nameEN: 'World Health Organization (WHO)',
    legacyNameTR: 'Uluslararası Sıhhiye Komisyonu',
    legacyNameEN: 'Intl. Office of Public Hygiene',
    focusTR: 'Tıbbi ekipman, ilaç ve salgın önleme',
    focusEN: 'Medical supplies, vaccines & epidemic control',
    primaryKind: 'medical',
    defaultAmount: 18,
    unitCostUsd: 13,
  },
  {
    id: 'wfp',
    shortName: 'WFP',
    nameTR: 'Dünya Gıda Programı (WFP)',
    nameEN: 'World Food Programme (WFP)',
    legacyNameTR: 'Uluslararası İaşe Yardım Fonu',
    legacyNameEN: 'Intl. Food Relief Fund',
    focusTR: 'Kıtlık ve afet bölgelerine toplu gıda hava köprüsü',
    focusEN: 'Bulk food airlift to famine & disaster zones',
    primaryKind: 'food',
    defaultAmount: 28,
    unitCostUsd: 5,
  },
  {
    id: 'unicef',
    shortName: 'UNICEF',
    nameTR: 'UNICEF',
    nameEN: 'UNICEF',
    legacyNameTR: 'Uluslararası Çocuk Yardım Cemiyeti',
    legacyNameEN: 'Save the Children Relief Fund',
    focusTR: 'Temiz su, çocuk beslenmesi ve güvenli barınma',
    focusEN: 'Clean water, child nutrition & safe shelter',
    primaryKind: 'food',
    defaultAmount: 22,
    unitCostUsd: 6,
  },
  {
    id: 'msf',
    shortName: 'MSF',
    nameTR: 'Sınır Tanımayan Doktorlar (MSF)',
    nameEN: 'Doctors Without Borders (MSF)',
    legacyNameTR: 'Uluslararası Sahra Sıhhiye Ekibi',
    legacyNameEN: 'International Field Medical Corps',
    focusTR: 'Savaş ve ağır afet bölgelerinde sahra hastanesi',
    focusEN: 'Field hospitals in severe disasters & crisis zones',
    primaryKind: 'medical',
    defaultAmount: 15,
    unitCostUsd: 15,
  },
];

export function getAgencyDisplayName(def: HumanitarianAgencyDef, state: GameState, isTr: boolean): string {
  const year = Number(state.scenarioId || 2026);
  if (year < 1945) {
    if (isTr && def.legacyNameTR) return def.legacyNameTR;
    if (!isTr && def.legacyNameEN) return def.legacyNameEN;
  }
  return isTr ? def.nameTR : def.nameEN;
}

export function ensureHumanitarianAgencies(state: GameState) {
  if (!state.humanitarianAgencies) state.humanitarianAgencies = [];
  if (!state.pendingAidApprovals) state.pendingAidApprovals = [];
  const existing = new Set(state.humanitarianAgencies.map((a) => a.id));
  for (const def of HUMANITARIAN_AGENCY_DEFS) {
    if (!existing.has(def.id)) {
      state.humanitarianAgencies.push({
        id: def.id,
        budgetUsd: 0,
        autoMode: 'approval',
        totalDispatchedUsd: 0,
        operationsCount: 0,
      });
    }
  }
  return state.humanitarianAgencies;
}

export function fundHumanitarianAgency(
  state: GameState,
  countryId: string,
  agencyId: HumanitarianAgencyId,
  amountUsd: number,
  displayLocalAmt?: number
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  const cleanAmt = Math.max(0.5, Number.isFinite(amountUsd) ? amountUsd : 0);
  if (c.economy.treasury < cleanAmt) {
    return {
      ok: false,
      msg: `Yetersiz hazine (${formatCurrencyAmount(cleanAmt, c)} gerekli).`,
    };
  }
  const list = ensureHumanitarianAgencies(state);
  const agency = list.find((a) => a.id === agencyId);
  const def = HUMANITARIAN_AGENCY_DEFS.find((d) => d.id === agencyId);
  if (!agency || !def) return { ok: false, msg: 'Kurum bulunamadı.' };
  c.economy.treasury = Math.max(0, c.economy.treasury - cleanAmt);
  agency.budgetUsd = Number((agency.budgetUsd + cleanAmt).toFixed(2));
  const labelAmt = displayLocalAmt !== undefined
    ? `${displayLocalAmt.toLocaleString('tr-TR')} ${c.currencyCode}`
    : formatCurrencyAmount(cleanAmt, c);
  return {
    ok: true,
    msg: `${def.shortName} bütçesine ${labelAmt} aktarıldı.`,
  };
}

export function setAgencyAutoMode(
  state: GameState,
  agencyId: HumanitarianAgencyId,
  mode: 'approval' | 'auto'
): { ok: boolean; msg: string } {
  const list = ensureHumanitarianAgencies(state);
  const agency = list.find((a) => a.id === agencyId);
  const def = HUMANITARIAN_AGENCY_DEFS.find((d) => d.id === agencyId);
  if (!agency || !def) return { ok: false, msg: 'Kurum bulunamadı.' };
  agency.autoMode = mode;
  return {
    ok: true,
    msg:
      mode === 'auto'
        ? `${def.shortName}: Otomatik yardım modu açıldı.`
        : `${def.shortName}: Onaylı yardım modu açıldı.`,
  };
}

function dispatchAgencyShipment(
  state: GameState,
  playerId: string,
  agencyId: HumanitarianAgencyId,
  disasterId: string,
  kind: DisasterAidKind,
  amount: number,
  costUsd: number
): { ok: boolean; msg: string } {
  const list = ensureHumanitarianAgencies(state);
  const agency = list.find((a) => a.id === agencyId);
  const def = HUMANITARIAN_AGENCY_DEFS.find((d) => d.id === agencyId);
  const dis = (state.activeDisasters || []).find((d) => d.id === disasterId);
  if (!agency || !def || !dis) return { ok: false, msg: 'Kurum veya afet bulunamadı.' };
  if (agency.budgetUsd < costUsd) {
    return { ok: false, msg: `${def.shortName} bütçesi yetersiz.` };
  }

  agency.budgetUsd = Math.max(0, agency.budgetUsd - costUsd);
  agency.totalDispatchedUsd += costUsd;
  agency.operationsCount += 1;

  const isDomestic = dis.countryId === playerId;
  const transitDays = isDomestic ? 1 : 2;
  const shipment: AidShipment = {
    id: `AGY_${state.day}_${agencyId}_${Math.floor(Math.random() * 9999)}`,
    senderCountryId: playerId,
    targetCountryId: dis.countryId,
    disasterId: dis.id,
    kind,
    amount,
    costUsd,
    mode: isDomestic ? 'land' : 'air',
    startedDay: state.day,
    arrivalDay: state.day + transitDays,
    totalDays: transitDays,
    interceptedPct: 0,
  };
  if (!state.aidShipments) state.aidShipments = [];
  state.aidShipments.push(shipment);

  if (state.news) {
    state.news.unshift({
      id: `n_agy_${state.day}_${shipment.id}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'diplomacy',
      title: `${def.shortName} Yardım Konvoyu Yola Çıktı: ${dis.provinceName}`,
      body: `${getAgencyDisplayName(def, state, true)}, kendi bütçesinden ${dis.provinceName} afet bölgesine ${amount} ${DISASTER_AID_LABELS[kind].unitTR} ${DISASTER_AID_LABELS[kind].tr} sevk etti (${transitDays} gün).`,
      countryId: playerId,
    });
  }

  return {
    ok: true,
    msg: `${def.shortName} → ${dis.provinceName} için ${amount} ${DISASTER_AID_LABELS[kind].unitTR} ${DISASTER_AID_LABELS[kind].tr} gönderdi.`,
  };
}

export function approvePendingAid(
  state: GameState,
  approvalId: string
): { ok: boolean; msg: string } {
  const list = state.pendingAidApprovals || [];
  const req = list.find((r) => r.id === approvalId);
  if (!req) return { ok: false, msg: 'Onay talebi bulunamadı.' };
  state.pendingAidApprovals = list.filter((r) => r.id !== approvalId);
  return dispatchAgencyShipment(
    state,
    state.playerCountryId,
    req.agencyId,
    req.disasterId,
    req.kind,
    req.amount,
    req.costUsd
  );
}

export function dismissPendingAid(state: GameState, approvalId: string): { ok: boolean; msg: string } {
  state.pendingAidApprovals = (state.pendingAidApprovals || []).filter((r) => r.id !== approvalId);
  return { ok: true, msg: 'Kurum yardım talebi reddedildi.' };
}

export function processAidAgenciesDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const agencies = state.humanitarianAgencies;
  const disasters = state.activeDisasters;
  if (!agencies || agencies.length === 0 || !disasters || disasters.length === 0) return news;

  if (!state.pendingAidApprovals) state.pendingAidApprovals = [];
  const playerId = state.playerCountryId;
  const activeDisIds = new Set(disasters.map((d) => d.id));
  // Drop stale approval requests for resolved disasters
  state.pendingAidApprovals = state.pendingAidApprovals.filter((r) => activeDisIds.has(r.disasterId));

  for (const agency of agencies) {
    const def = HUMANITARIAN_AGENCY_DEFS.find((d) => d.id === agency.id);
    if (!def) continue;
    const opCost = Math.round(def.defaultAmount * def.unitCostUsd);
    if (agency.budgetUsd < opCost) continue;

    for (const dis of disasters) {
      if (dis.severity < 40 && !dis.aidRequested) continue;
      if (def.domesticOnly && dis.countryId !== playerId) continue;

      // Skip if player is actively at war with target country
      const rel = state.countries[playerId]?.relations[dis.countryId];
      if (dis.countryId !== playerId && rel?.atWar && !(rel.truceUntilDay && rel.truceUntilDay > state.day)) {
        continue;
      }

      // Skip if this agency already dispatched or asked for this disaster
      const alreadyPending = state.pendingAidApprovals.some(
        (r) => r.agencyId === agency.id && r.disasterId === dis.id
      );
      if (alreadyPending) continue;
      const alreadyShipped = (state.aidShipments || []).some(
        (s) => s.disasterId === dis.id && s.id.includes(`_${agency.id}_`)
      );
      if (alreadyShipped) continue;

      if (agency.autoMode === 'auto') {
        const res = dispatchAgencyShipment(
          state,
          playerId,
          agency.id,
          dis.id,
          def.primaryKind,
          def.defaultAmount,
          opCost
        );
        if (res.ok) {
          news.push({
            id: `n_auto_aid_${state.day}_${agency.id}_${dis.id}`,
            day: state.day,
            dateStr: formatGameDate(state),
            category: 'diplomacy',
            title: `${def.shortName} Otomatik Yardım: ${dis.provinceName}`,
            body: res.msg,
            countryId: playerId,
          });
        }
        break; // At most 1 dispatch per agency per day
      } else {
        state.pendingAidApprovals.push({
          id: `PA_${state.day}_${agency.id}_${dis.id}`,
          agencyId: agency.id,
          disasterId: dis.id,
          disasterName: dis.nameTR,
          provinceName: dis.provinceName,
          targetCountryId: dis.countryId,
          kind: def.primaryKind,
          amount: def.defaultAmount,
          costUsd: opCost,
          createdDay: state.day,
        });
        break; // Keep approval queue crisp and readable
      }
    }
  }

  return news;
}

export function getDisasterAidLeaderboard(state: GameState): Array<{ countryId: string; name: string; flag: string; points: number }> {
  const ptsMap = state.humanitarianPoints || {};
  return Object.entries(ptsMap)
    .map(([countryId, points]) => {
      const c = state.countries[countryId];
      return {
        countryId,
        name: c?.nameTR || countryId,
        flag: c?.iso2 || '🏳️',
        points,
      };
    })
    .filter((x) => x.points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 12);
}
