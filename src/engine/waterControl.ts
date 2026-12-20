import { REAL_DAMS_BY_COUNTRY } from '../data/worldWaterAndDams';
import {
  DamState,
  GameState,
  NewsItem,
  RiverBasinId,
  StraitState,
  StrategicStraitId,
  WaterControlResult,
} from '../types/game';
import { formatGameDate } from './dynasty';

export interface StrategicStraitDef {
  id: StrategicStraitId;
  nameTR: string;
  controllerIds: string[];
  lon: number;
  lat: number;
  globalImpactCommodities: Array<'oil' | 'food' | 'chips' | 'steel'>;
}

export const STRATEGIC_STRAITS: StrategicStraitDef[] = [
  {
    id: 'istanbul_canakkale',
    nameTR: 'İstanbul ve Çanakkale Boğazları',
    controllerIds: ['TUR'],
    lon: 29.0,
    lat: 41.1,
    globalImpactCommodities: ['food', 'oil'],
  },
  {
    id: 'suez',
    nameTR: 'Süveyş Kanalı',
    controllerIds: ['EGY'],
    lon: 32.35,
    lat: 30.5,
    globalImpactCommodities: ['oil', 'chips', 'food'],
  },
  {
    id: 'hormuz',
    nameTR: 'Hürmüz Boğazı',
    controllerIds: ['IRN', 'OMN'],
    lon: 56.3,
    lat: 26.5,
    globalImpactCommodities: ['oil'],
  },
  {
    id: 'gibraltar',
    nameTR: 'Cebelitarık Boğazı',
    controllerIds: ['ESP', 'GBR'],
    lon: -5.6,
    lat: 35.95,
    globalImpactCommodities: ['oil', 'food'],
  },
  {
    id: 'malacca',
    nameTR: 'Malakka Boğazı',
    controllerIds: ['MYS', 'IDN', 'SGP'],
    lon: 101.2,
    lat: 2.5,
    globalImpactCommodities: ['chips', 'oil', 'steel'],
  },
  {
    id: 'bab_el_mandeb',
    nameTR: 'Babülmendep Boğazı',
    controllerIds: ['YEM', 'DJI'],
    lon: 43.3,
    lat: 12.6,
    globalImpactCommodities: ['oil', 'food'],
  },
  {
    id: 'danish_straits',
    nameTR: 'Danimarka Boğazları (Kattegat / Øresund)',
    controllerIds: ['DNK'],
    lon: 11.2,
    lat: 55.9,
    globalImpactCommodities: ['steel', 'food'],
  },
  {
    id: 'panama',
    nameTR: 'Panama Kanalı',
    controllerIds: ['PAN'],
    lon: -79.8,
    lat: 9.1,
    globalImpactCommodities: ['food', 'chips'],
  },
];

export interface DamBasinTemplate {
  damId: string;
  countryId: string;
  damName: string;
  riverBasinId: RiverBasinId;
  upstreamRole: 'up' | 'mid' | 'down';
}

export const STRATEGIC_BASIN_DAMS: DamBasinTemplate[] = [
  { damId: 'DAM_TUR_FIRAT', countryId: 'TUR', damName: 'Atatürk Barajı (Fırat Üst Havza)', riverBasinId: 'firat', upstreamRole: 'up' },
  { damId: 'DAM_SYR_FIRAT', countryId: 'SYR', damName: 'Tabka Barajı (Fırat Orta Havza)', riverBasinId: 'firat', upstreamRole: 'mid' },
  { damId: 'DAM_IRQ_FIRAT', countryId: 'IRQ', damName: 'Hadise Barajı (Fırat Alt Havza)', riverBasinId: 'firat', upstreamRole: 'down' },
  { damId: 'DAM_TUR_DICLE', countryId: 'TUR', damName: 'Ilısu Barajı (Dicle Üst Havza)', riverBasinId: 'dicle', upstreamRole: 'up' },
  { damId: 'DAM_IRQ_DICLE', countryId: 'IRQ', damName: 'Musul Barajı (Dicle Alt Havza)', riverBasinId: 'dicle', upstreamRole: 'down' },
  { damId: 'DAM_ETH_NIL', countryId: 'ETH', damName: 'Hedasi Barajı (Mavi Nil Üst Havza)', riverBasinId: 'nil', upstreamRole: 'up' },
  { damId: 'DAM_SDN_NIL', countryId: 'SDN', damName: 'Merowe Barajı (Nil Orta Havza)', riverBasinId: 'nil', upstreamRole: 'mid' },
  { damId: 'DAM_EGY_NIL', countryId: 'EGY', damName: 'Asvan Yüksek Barajı (Nil Alt Havza)', riverBasinId: 'nil', upstreamRole: 'down' },
  { damId: 'DAM_CHN_YANGTZE', countryId: 'CHN', damName: 'Üç Boğaz Barajı (Yangtze)', riverBasinId: 'yangtze', upstreamRole: 'up' },
  { damId: 'DAM_IND_INDUS', countryId: 'IND', damName: 'Bhakra Barajı (İndus Havzası)', riverBasinId: 'indus', upstreamRole: 'up' },
  { damId: 'DAM_PAK_INDUS', countryId: 'PAK', damName: 'Tarbela Barajı (İndus Alt Havza)', riverBasinId: 'indus', upstreamRole: 'down' },
  { damId: 'DAM_AUT_TUNA', countryId: 'AUT', damName: 'Freudenau Barajı (Tuna Üst Havza)', riverBasinId: 'tuna', upstreamRole: 'up' },
  { damId: 'DAM_ROU_TUNA', countryId: 'ROU', damName: 'Demir Kapı I Barajı (Tuna Alt Havza)', riverBasinId: 'tuna', upstreamRole: 'down' },
  { damId: 'DAM_BRA_PARANA', countryId: 'BRA', damName: 'Itaipu Barajı (Parana Üst Havza)', riverBasinId: 'parana', upstreamRole: 'up' },
  { damId: 'DAM_ARG_PARANA', countryId: 'ARG', damName: 'Yacyretá Barajı (Parana Alt Havza)', riverBasinId: 'parana', upstreamRole: 'down' },
  { damId: 'DAM_USA_COLORADO', countryId: 'USA', damName: 'Hoover Barajı (Colorado Üst Havza)', riverBasinId: 'colorado', upstreamRole: 'up' },
  { damId: 'DAM_MEX_COLORADO', countryId: 'MEX', damName: 'Morelos Barajı (Colorado Alt Havza)', riverBasinId: 'colorado', upstreamRole: 'down' },
];

const ROLE_ORDER: Record<'up' | 'mid' | 'down', number> = {
  up: 0,
  mid: 1,
  down: 2,
};

function getProvinceController(p: { owner: string; occupiedBy?: string | null }): string {
  return p.occupiedBy || p.owner;
}

function makeWaterNews(state: GameState, countryId: string, title: string, body: string, isHeadline = false): NewsItem {
  return {
    id: `n_wat_${state.day}_${Math.floor(Math.random() * 99999)}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'maritime',
    title,
    body,
    countryId,
    isHeadline,
  };
}

export function riverRoleToBasin(riverRole: string | null): { basin: RiverBasinId; role: 'up' | 'mid' | 'down' } | null {
  if (!riverRole) return null;
  if (riverRole.startsWith('euphrates_')) {
    return {
      basin: 'firat',
      role: riverRole.endsWith('_up') ? 'up' : riverRole.endsWith('_mid') ? 'mid' : 'down',
    };
  }
  if (riverRole.startsWith('tigris_')) {
    return { basin: 'dicle', role: riverRole.endsWith('_up') ? 'up' : 'down' };
  }
  if (riverRole.startsWith('nile_')) {
    return {
      basin: 'nil',
      role: riverRole.endsWith('_up') ? 'up' : riverRole.endsWith('_mid') ? 'mid' : 'down',
    };
  }
  if (riverRole.startsWith('indus_')) {
    return { basin: 'indus', role: riverRole.endsWith('_up') ? 'up' : 'down' };
  }
  if (riverRole.startsWith('danube_')) {
    return { basin: 'tuna', role: riverRole.endsWith('_up') ? 'up' : 'down' };
  }
  if (riverRole.startsWith('parana_')) {
    return { basin: 'parana', role: riverRole.endsWith('_up') ? 'up' : 'down' };
  }
  if (riverRole.startsWith('colorado_')) {
    return { basin: 'colorado', role: riverRole.endsWith('_up') ? 'up' : 'down' };
  }
  return null;
}

export function initializeWaterAndStraits(state: GameState): void {
  if (!state.damStates) {
    const damStates: Record<string, DamState> = {};
    const provs = Object.values(state.provinces);

    for (const tpl of STRATEGIC_BASIN_DAMS) {
      // Find matching province in that core/country
      let match = provs.find(
        (p) =>
          (p.owner === tpl.countryId || p.core === tpl.countryId) &&
          Boolean(p.riverRole)
      );
      if (!match) {
        match = provs.find((p) => (p.owner === tpl.countryId || p.core === tpl.countryId) && p.buildings.dam);
      }
      if (!match) {
        match = provs.find((p) => (p.owner === tpl.countryId || p.core === tpl.countryId) && p.isCapital);
      }
      if (!match) {
        match = provs.find((p) => p.owner === tpl.countryId || p.core === tpl.countryId);
      }
      if (match) {
        if (!match.damName) match.damName = tpl.damName;
        if (!match.buildings.dam) match.buildings.dam = 1;
        damStates[tpl.damId] = {
          damId: tpl.damId,
          damName: tpl.damName,
          provinceId: match.id,
          riverBasinId: tpl.riverBasinId,
          upstreamRole: tpl.upstreamRole,
          flowMode: 'open',
          integrity: 100,
          sabotagedUntilDay: 0,
          lastActionDay: 0,
        };
      }
    }

    // Also include extra dam provinces from REAL_DAMS_BY_COUNTRY if built/present
    for (const p of provs) {
      if (!p.buildings.dam) continue;
      const already = Object.values(damStates).some((d) => d.provinceId === p.id);
      if (already) continue;
      const parsed = riverRoleToBasin(p.riverRole);
      const fallbackName = p.damName || REAL_DAMS_BY_COUNTRY[p.core]?.[0] || `${p.name} Barajı`;
      damStates[`DAM_PROV_${p.id}`] = {
        damId: `DAM_PROV_${p.id}`,
        damName: fallbackName,
        provinceId: p.id,
        riverBasinId: parsed?.basin || 'firat',
        upstreamRole: parsed?.role || 'mid',
        flowMode: 'open',
        integrity: 100,
        sabotagedUntilDay: 0,
        lastActionDay: 0,
      };
    }

    state.damStates = damStates;
  }

  if (!state.straitStates) {
    const straitStates = {} as Record<StrategicStraitId, StraitState>;
    for (const s of STRATEGIC_STRAITS) {
      straitStates[s.id] = {
        id: s.id,
        nameTR: s.nameTR,
        controllerIds: [...s.controllerIds],
        policy: 'open',
        tollMultiplier: 1.0,
        blockadedByCountryId: null,
        blockadedUntilDay: 0,
      };
    }
    state.straitStates = straitStates;
  }
}

export function getActiveWaterSharingTreaty(
  state: GameState,
  countryId: string,
  ownerId: string,
  riverBasinId: RiverBasinId
) {
  return (state.agreements || []).find(
    (ag) =>
      ag.type === 'water_sharing' &&
      ag.status === 'active' &&
      ((ag.fromCountryId === countryId && ag.toCountryId === ownerId) ||
        (ag.fromCountryId === ownerId && ag.toCountryId === countryId)) &&
      (!ag.riverBasinId || ag.riverBasinId === riverBasinId)
  );
}

export function getActiveTransitTreaty(
  state: GameState,
  countryId: string,
  controllerIds: string[],
  straitId: StrategicStraitId
) {
  return (state.agreements || []).find(
    (ag) =>
      ag.type === 'transit_rights' &&
      ag.status === 'active' &&
      ((ag.fromCountryId === countryId && controllerIds.includes(ag.toCountryId)) ||
        (ag.toCountryId === countryId && controllerIds.includes(ag.fromCountryId))) &&
      (!ag.straitIds || ag.straitIds.length === 0 || ag.straitIds.includes(straitId))
  );
}

/**
 * Tek ve merkezi kontrol doğrulayıcı.
 * Hem UI butonlarında hem de AI kararlarında kullanılır.
 */
export function canControl(
  state: GameState,
  countryId: string,
  targetType: 'dam' | 'strait',
  targetId: string | number
): WaterControlResult {
  if (targetType === 'dam') {
    const dam =
      state.damStates?.[String(targetId)] ||
      Object.values(state.damStates || {}).find((d) => String(d.provinceId) === String(targetId));
    if (!dam) {
      return {
        izinVar: false,
        seviye: 'none',
        sebep: 'Baraj verisi bulunamadı.',
        mümkünEylemler: [],
      };
    }
    const prov = state.provinces[dam.provinceId];
    if (!prov) {
      return {
        izinVar: false,
        seviye: 'none',
        sebep: 'Baraj ili bulunamadı.',
        mümkünEylemler: [],
      };
    }
    const controllerId = getProvinceController(prov);
    const ownerName = state.countries[controllerId]?.nameTR || controllerId;

    if (controllerId === countryId) {
      return {
        izinVar: true,
        seviye: 'full',
        sebep: prov.occupiedBy === countryId
          ? 'İşgal altındaki baraj üzerinde doğrudan vana kontrolünüz var (sabotaj/direniş riski taşır).'
          : 'Kendi topraklarınızdaki baraj üzerinde tam kontrole sahipsiniz.',
        mümkünEylemler: ['open', 'restrict', 'close'],
        ownerCountryId: controllerId,
      };
    }

    // Check upstream dam owned by countryId on same river basin
    const hasUpstreamDam = Object.values(state.damStates || {}).some((other) => {
      if (other.riverBasinId !== dam.riverBasinId) return false;
      const op = state.provinces[other.provinceId];
      if (!op || getProvinceController(op) !== countryId) return false;
      return ROLE_ORDER[other.upstreamRole] < ROLE_ORDER[dam.upstreamRole];
    });

    const activeTreaty = getActiveWaterSharingTreaty(state, countryId, controllerId, dam.riverBasinId);

    const actions: string[] = ['diplomacy'];
    const rel = state.countries[countryId]?.relations?.[controllerId];
    if (hasUpstreamDam) actions.push('upstream_influence');
    if (activeTreaty) actions.push('treaty_quota');
    actions.push('sabotage');
    if (rel?.atWar) actions.push('airstrike');

    if (hasUpstreamDam) {
      return {
        izinVar: false,
        seviye: 'flow',
        sebep: `${dam.damName} (${ownerName}) yabancı toprakta; doğrudan açıp kapatamazsınız. Yalnızca aynı havzadaki kendi üst barajınızdan su akışını etkileyebilirsiniz.`,
        mümkünEylemler: actions,
        ownerCountryId: controllerId,
      };
    }

    if (activeTreaty) {
      return {
        izinVar: false,
        seviye: 'treaty',
        sebep: `${ownerName} ile Su Paylaşım Anlaşmanız aktif; ancak yabancı baraj kapaklarını doğrudan yönetemezsiniz.`,
        mümkünEylemler: actions,
        ownerCountryId: controllerId,
      };
    }

    return {
      izinVar: false,
      seviye: 'none',
      sebep: `${dam.damName} ${ownerName} egemenliğinde. Başka ülkenin barajını doğrudan açıp kapatamazsınız.`,
      mümkünEylemler: actions,
      ownerCountryId: controllerId,
    };
  }

  // STRAIT
  const strait = state.straitStates?.[targetId as StrategicStraitId];
  const def = STRATEGIC_STRAITS.find((s) => s.id === targetId);
  if (!strait || !def) {
    return {
      izinVar: false,
      seviye: 'none',
      sebep: 'Stratejik boğaz bulunamadı.',
      mümkünEylemler: [],
    };
  }

  // Active coastal controllers: country in controllerIds that still has provinces, OR occupying coastal capital/straits prov
  const activeControllers = new Set<string>();
  for (const cid of strait.controllerIds) {
    const ownsAny = Object.values(state.provinces).some((p) => getProvinceController(p) === cid);
    if (ownsAny) activeControllers.add(cid);
    // If core territory of cid is occupied, occupier gains coastal claim
    for (const p of Object.values(state.provinces)) {
      if (p.core === cid && (p.strait === targetId || p.terrain === 'coastal')) {
        activeControllers.add(getProvinceController(p));
      }
    }
  }
  const controllerList = Array.from(activeControllers);
  const controllerNames = controllerList.map((id) => state.countries[id]?.nameTR || id).join(', ');

  if (activeControllers.has(countryId)) {
    return {
      izinVar: true,
      seviye: 'full',
      sebep: 'Kıyı kontrolü sizde. Geçiş izni ve tarife yetkisi elinizdedir.',
      mümkünEylemler: ['open', 'close', 'toll'],
      ownerCountryId: countryId,
    };
  }

  const transitTreaty = getActiveTransitTreaty(state, countryId, controllerList, strait.id);
  const atWarWithController = controllerList.some((cid) => state.countries[countryId]?.relations?.[cid]?.atWar);
  const hasCombatFleet = Object.values(state.armies).some(
    (a) => a.ownerId === countryId && (a.unitType === 'navy' || a.unitType === 'carrier') && a.manpower > 1500
  );

  const actions: string[] = [];
  if (transitTreaty) {
    actions.push('transit_active');
  } else {
    actions.push('request_transit');
  }
  if (atWarWithController && hasCombatFleet) {
    actions.push('naval_blockade');
  }

  if (transitTreaty) {
    return {
      izinVar: false,
      seviye: 'treaty',
      sebep: `${controllerNames} ile Geçiş Hakkı anlaşmanız mevcut; ancak boğazı kapatma yetkisi kıyı devletine aittir.`,
      mümkünEylemler: actions,
      ownerCountryId: controllerList[0],
    };
  }

  return {
    izinVar: false,
    seviye: 'none',
    sebep: `Bu boğazı yalnızca kıyı kontrolünü tutan ${controllerNames || 'kıyı devleti'} yönetebilir.`,
    mümkünEylemler: actions,
    ownerCountryId: controllerList[0],
  };
}

export function setDamFlowAction(
  state: GameState,
  countryId: string,
  damId: string,
  flowMode: 'open' | 'restricted' | 'closed'
): { ok: boolean; msg: string } {
  if (state.countries[countryId]?.isOppositionMode) {
    return { ok: false, msg: 'Muhalefetteyken baraj kapaklarına ve su rejimine müdahale edemezsiniz.' };
  }
  initializeWaterAndStraits(state);
  const check = canControl(state, countryId, 'dam', damId);
  if (!check.izinVar || check.seviye !== 'full') {
    return { ok: false, msg: check.sebep };
  }
  const dam = state.damStates?.[damId];
  if (!dam) return { ok: false, msg: 'Baraj bulunamadı.' };
  if (dam.sabotagedUntilDay > state.day) {
    return { ok: false, msg: `${dam.damName} sabotaj onarımında; kapaklar ${dam.sabotagedUntilDay - state.day} gün kilitli.` };
  }

  dam.flowMode = flowMode;
  dam.lastActionDay = state.day;

  const actor = state.countries[countryId];
  if (actor) {
    const anyCut = Object.values(state.damStates || {}).some((d) => {
      const p = state.provinces[d.provinceId];
      return p && getProvinceController(p) === countryId && d.flowMode !== 'open';
    });
    actor.damCutoffActive = anyCut;
  }

  // Downstream impact & water-sharing treaty breach check
  if (flowMode !== 'open') {
    const downstreamCountries = new Set<string>();
    for (const other of Object.values(state.damStates || {})) {
      if (other.riverBasinId !== dam.riverBasinId) continue;
      if (ROLE_ORDER[other.upstreamRole] <= ROLE_ORDER[dam.upstreamRole]) continue;
      const op = state.provinces[other.provinceId];
      if (!op) continue;
      const owner = getProvinceController(op);
      if (owner !== countryId) downstreamCountries.add(owner);
    }

    for (const downId of downstreamCountries) {
      const dc = state.countries[downId];
      if (!dc || !actor) continue;
      const delta = flowMode === 'closed' ? -22 : -11;
      actor.relations[downId] = {
        ...(actor.relations[downId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
        score: Math.max(-100, (actor.relations[downId]?.score ?? 0) + delta),
      };
      dc.relations[countryId] = {
        ...(dc.relations[countryId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
        score: Math.max(-100, (dc.relations[countryId]?.score ?? 0) + delta),
        casusBelliUntilDay: flowMode === 'closed' ? Math.max(dc.relations[countryId]?.casusBelliUntilDay || 0, state.day + 730) : (dc.relations[countryId]?.casusBelliUntilDay || 0),
      };

      const treaty = getActiveWaterSharingTreaty(state, countryId, downId, dam.riverBasinId);
      if (treaty) {
        treaty.status = 'breached';
        if (actor.economy.tradeProfile) {
          actor.economy.tradeProfile.tradeReliability = Math.max(0, actor.economy.tradeProfile.tradeReliability - 18);
        }
        state.news.unshift(
          makeWaterNews(
            state,
            countryId,
            `${actor.nameTR}, Su Paylaşım Anlaşmasını İhlal Etti!`,
            `${dam.damName} akışının ${flowMode === 'closed' ? 'kesilmesi' : 'kısıtlanması'} üzerine ${dc.nameTR} su hakkı krizi ve savaş sebebi (Casus Belli) ilan etti.`,
            true
          )
        );
      }
    }
  }

  const modeLabel = flowMode === 'open' ? 'Tam Açık' : flowMode === 'restricted' ? 'Kısıtlı Akış' : 'Tam Kesinti';
  state.news.unshift(
    makeWaterNews(
      state,
      countryId,
      `${dam.damName}: Akış Rejimi "${modeLabel}" Olarak Ayarlandı`,
      `${actor?.nameTR || countryId}, ${dam.riverBasinId.toUpperCase()} havzası su rejimini güncelledi.`
    )
  );
  return { ok: true, msg: `${dam.damName} akışı "${modeLabel}" yapıldı.` };
}

export function covertSabotageDam(state: GameState, countryId: string, damId: string): { ok: boolean; msg: string } {
  if (state.countries[countryId]?.isOppositionMode) {
    return { ok: false, msg: 'Muhalefetteyken devlet istihbaratı ile baraj sabotajı yapamazsınız.' };
  }
  initializeWaterAndStraits(state);
  const dam = state.damStates?.[damId];
  const actor = state.countries[countryId];
  if (!dam || !actor) return { ok: false, msg: 'Baraj veya ülke bulunamadı.' };
  const prov = state.provinces[dam.provinceId];
  if (!prov) return { ok: false, msg: 'Baraj ili bulunamadı.' };
  const ownerId = getProvinceController(prov);
  if (ownerId === countryId) return { ok: false, msg: 'Kendi barajınıza sabotaj düzenleyemezsiniz.' };

  const cost = 4500;
  if (actor.economy.treasury < cost) return { ok: false, msg: `Sabotaj bütçesi yetersiz (${cost.toLocaleString('tr-TR')} ${actor.currencyCode} gerekli).` };
  actor.economy.treasury -= cost;

  const myIntel = (state.characters[actor.leaderId]?.stats.intrigue || 30) + (actor.economy.spending.intel || 35) * 0.5;
  const targetC = state.countries[ownerId];
  const defSec = (targetC?.cabinet.securityChiefSkill || 30) + (targetC?.economy.spending.intel || 35) * 0.45;
  const successProb = Math.max(0.22, Math.min(0.84, 0.52 + (myIntel - defSec) * 0.008));

  const succeeded = Math.random() < successProb;
  const detected = !succeeded || Math.random() < 0.36;

  if (succeeded) {
    dam.integrity = Math.max(25, dam.integrity - 32);
    dam.sabotagedUntilDay = state.day + 90;
    dam.flowMode = 'open';
    if (targetC) {
      targetC.economy.resources.food = Math.max(0, targetC.economy.resources.food - 25);
      targetC.stability = Math.max(0, targetC.stability - 4);
    }
  }

  if (detected && targetC) {
    actor.relations[ownerId] = {
      ...(actor.relations[ownerId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
      score: Math.max(-100, (actor.relations[ownerId]?.score ?? 0) - 35),
    };
    targetC.relations[countryId] = {
      ...(targetC.relations[countryId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
      score: Math.max(-100, (targetC.relations[countryId]?.score ?? 0) - 38),
      casusBelliUntilDay: state.day + 730,
    };
    state.news.unshift(
      makeWaterNews(
        state,
        ownerId,
        `${dam.damName} Sabotaj Krizi: İstihbarat İzi İfşa Oldu!`,
        `${actor.nameTR} bağlantılı sabotaj ekibi ${dam.damName} tesisinde tespit edildi. ${targetC.nameTR} diplomatik nota ve savaş sebebi ilan etti.`,
        true
      )
    );
  } else if (succeeded) {
    state.news.unshift(
      makeWaterNews(
        state,
        ownerId,
        `${dam.damName} Türbinlerinde Gizemli Arıza ve Hasar`,
        `${targetC?.nameTR || ownerId} barajındaki patlama sonrası türbinler 90 gün devre dışı kaldı.`
      )
    );
  }

  return {
    ok: succeeded,
    msg: succeeded
      ? `${dam.damName} sabotajı başarılı! Hasar verildi${detected ? ' fakat operasyon izi açığa çıktı!' : ' ve iz bırakılmadı.'}`
      : `Sabotaj engellendi!${detected ? ' İstihbaratınız yakalandı ve diplomatik kriz doğdu.' : ''}`,
  };
}

export function airstrikeDam(state: GameState, countryId: string, damId: string): { ok: boolean; msg: string } {
  if (state.countries[countryId]?.isOppositionMode) {
    return { ok: false, msg: 'Muhalefetteyken hava kuvvetlerini kullanamazsınız.' };
  }
  initializeWaterAndStraits(state);
  const dam = state.damStates?.[damId];
  const actor = state.countries[countryId];
  if (!dam || !actor) return { ok: false, msg: 'Baraj bulunamadı.' };
  const prov = state.provinces[dam.provinceId];
  if (!prov) return { ok: false, msg: 'Baraj ili bulunamadı.' };
  const ownerId = getProvinceController(prov);
  if (ownerId === countryId) return { ok: false, msg: 'Kendi barajınızı vuramazsınız.' };
  if (!actor.relations[ownerId]?.atWar) {
    return { ok: false, msg: 'Askeri baraj saldırısı için hedef ülke ile savaş halinde olmalısınız.' };
  }
  const hasAirOrCarrier = Object.values(state.armies).some(
    (a) => a.ownerId === countryId && (a.unitType === 'air' || a.unitType === 'bomber' || a.unitType === 'carrier')
  );
  if (!hasAirOrCarrier) {
    return { ok: false, msg: 'Hava / füze saldırısı için aktif bir hava filosu veya uçak geminiz olmalıdır.' };
  }

  dam.integrity = Math.max(10, dam.integrity - 48);
  dam.sabotagedUntilDay = state.day + 150;
  dam.flowMode = 'open';
  prov.floodUntilDay = state.day + 45;
  prov.population = Math.max(50000, Math.round(prov.population * 0.94));

  const targetC = state.countries[ownerId];
  if (targetC) {
    targetC.stability = Math.max(0, targetC.stability - 8);
    targetC.economy.resources.food = Math.max(0, targetC.economy.resources.food - 40);
  }
  actor.legitimacy = Math.max(10, actor.legitimacy - 7);
  if (actor.economy.tradeProfile) {
    actor.economy.tradeProfile.tradeReliability = Math.max(0, actor.economy.tradeProfile.tradeReliability - 15);
  }
  for (const c of Object.values(state.countries)) {
    if (c.id === countryId) continue;
    const prev = c.relations[countryId]?.score ?? 0;
    c.relations[countryId] = {
      ...(c.relations[countryId] || { score: 0, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 }),
      score: Math.max(-100, prev - 10),
    };
  }

  state.news.unshift(
    makeWaterNews(
      state,
      ownerId,
      `SON DAKİKA: ${dam.damName} Hava Saldırısıyla Vuruldu!`,
      `${actor.nameTR} hava kuvvetleri ${dam.damName} tesisini hedef aldı. Aşağı havzada sel ve ağır sivil altyapı kaybı yaşanıyor; uluslararası tepki büyüyor.`,
      true
    )
  );
  return { ok: true, msg: `${dam.damName} vuruldu! Altyapı ağır hasar aldı ve sel uyarısı verildi.` };
}

export function setStraitPolicyAction(
  state: GameState,
  countryId: string,
  straitId: StrategicStraitId,
  policy: 'open' | 'closed' | 'toll',
  tollMultiplier?: number
): { ok: boolean; msg: string } {
  if (state.countries[countryId]?.isOppositionMode) {
    return { ok: false, msg: 'Muhalefetteyken stratejik boğaz rejimini değiştiremezsiniz.' };
  }
  initializeWaterAndStraits(state);
  const check = canControl(state, countryId, 'strait', straitId);
  if (!check.izinVar || check.seviye !== 'full') {
    return { ok: false, msg: check.sebep };
  }
  const strait = state.straitStates?.[straitId];
  if (!strait) return { ok: false, msg: 'Boğaz bulunamadı.' };

  strait.policy = policy;
  strait.tollMultiplier = policy === 'toll' ? Math.max(1.2, Math.min(3.0, tollMultiplier || 2.0)) : policy === 'open' ? 1.0 : 0;

  const actor = state.countries[countryId];
  if (actor && (straitId === 'istanbul_canakkale' || straitId === 'suez' || straitId === 'hormuz' || straitId === 'malacca' || straitId === 'panama')) {
    actor.straitsTollMultiplier = policy === 'closed' ? 3.5 : strait.tollMultiplier;
  }

  // Sync trade routes & canalStates
  const routeMatch: Partial<Record<StrategicStraitId, string>> = {
    istanbul_canakkale: 'RT_STRAITS',
    suez: 'RT_SUEZ',
    gibraltar: 'RT_GIBRALTAR',
    malacca: 'RT_MALACCA',
    panama: 'RT_PANAMA',
  };
  const rtId = routeMatch[straitId];
  const rt = state.tradeRoutes?.find((r) => r.id === rtId);
  if (rt) {
    rt.isClosed = policy === 'closed';
    rt.costMult = policy === 'toll' ? Number((0.95 * strait.tollMultiplier).toFixed(2)) : 1.0;
  }

  if (policy === 'closed') {
    state.globalOilPrice = Math.min(260, Math.round(state.globalOilPrice * 1.12));
    state.globalFoodPrice = Math.min(180, Math.round(state.globalFoodPrice * 1.08));
    if (state.worldMarket) {
      state.worldMarket.prices.oil = state.globalOilPrice;
      state.worldMarket.prices.food = state.globalFoodPrice;
    }
    state.news.unshift(
      makeWaterNews(
        state,
        countryId,
        `KÜRESEL ŞOK: ${strait.nameTR} Geçişe Kapatıldı!`,
        `${actor?.nameTR || countryId}, ${strait.nameTR} üzerinden deniz ticaretini durdurdu. Küresel petrol ve gıda fiyatları yükseliyor.`,
        true
      )
    );
  } else {
    state.news.unshift(
      makeWaterNews(
        state,
        countryId,
        `${strait.nameTR} Rejimi: ${policy === 'open' ? 'Serbest Geçiş' : `Ücret Tarifesi (${strait.tollMultiplier.toFixed(1)}x)`}`,
        `${actor?.nameTR || countryId} boğaz geçiş politikasını güncelledi.`
      )
    );
  }

  return {
    ok: true,
    msg: `${strait.nameTR}: ${policy === 'open' ? 'Serbest geçişe açıldı' : policy === 'closed' ? 'Transit geçişe kapatıldı' : `Geçiş ücreti ${strait.tollMultiplier.toFixed(1)}x ayarlandı`}.`,
  };
}

export function toggleStraitNavalBlockade(
  state: GameState,
  countryId: string,
  straitId: StrategicStraitId
): { ok: boolean; msg: string } {
  if (state.countries[countryId]?.isOppositionMode) {
    return { ok: false, msg: 'Muhalefetteyken deniz ablukası ilan edemezsiniz.' };
  }
  initializeWaterAndStraits(state);
  const strait = state.straitStates?.[straitId];
  if (!strait) return { ok: false, msg: 'Boğaz bulunamadı.' };

  if (strait.blockadedByCountryId === countryId) {
    strait.blockadedByCountryId = null;
    strait.blockadedUntilDay = 0;
    return { ok: true, msg: `${strait.nameTR} üzerindeki deniz ablukası kaldırıldı.` };
  }

  const check = canControl(state, countryId, 'strait', straitId);
  if (check.seviye === 'full') {
    return { ok: false, msg: 'Kendi kontrolünüzdeki boğaza deniz ablukası yerine doğrudan kapatma kararı alabilirsiniz.' };
  }
  if (!check.mümkünEylemler.includes('naval_blockade')) {
    return { ok: false, msg: 'Deniz ablukası için kıyı devletiyle savaş halinde olmalı ve aktif donanma/uçak gemisi bulundurmalısınız.' };
  }

  strait.blockadedByCountryId = countryId;
  strait.blockadedUntilDay = state.day + 180;
  state.globalOilPrice = Math.min(260, Math.round(state.globalOilPrice * 1.1));
  if (state.worldMarket) state.worldMarket.prices.oil = state.globalOilPrice;

  state.news.unshift(
    makeWaterNews(
      state,
      countryId,
      `${strait.nameTR} Deniz Ablukası Başladı!`,
      `${state.countries[countryId]?.nameTR || countryId} savaş donanması ${strait.nameTR} açıklarında deniz ablukası kurdu.`,
      true
    )
  );
  return { ok: true, msg: `${strait.nameTR} üzerine deniz ablukası kuruldu.` };
}

export function processWaterAndStraitsMonthly(state: GameState): void {
  initializeWaterAndStraits(state);

  // 1. Recover dam integrity after sabotage/airstrike window
  for (const dam of Object.values(state.damStates || {})) {
    if (dam.sabotagedUntilDay <= state.day && dam.integrity < 100) {
      dam.integrity = Math.min(100, dam.integrity + 12);
    }
  }

  // 2. River basin flow disruption: upstream closed/restricted dam reduces downstream country food & stability
  const basinIds: RiverBasinId[] = ['firat', 'dicle', 'nil', 'yangtze', 'indus', 'tuna', 'parana', 'colorado'];
  for (const basin of basinIds) {
    const damsInBasin = Object.values(state.damStates || {}).filter((d) => d.riverBasinId === basin);
    if (damsInBasin.length < 2) continue;

    let upPenalty = 0;
    let lowestCutRole = 99;
    let actorName = '';
    for (const d of damsInBasin) {
      if (d.flowMode === 'open') continue;
      const roleOrd = ROLE_ORDER[d.upstreamRole];
      if (roleOrd < lowestCutRole) lowestCutRole = roleOrd;
      const prov = state.provinces[d.provinceId];
      const ownerId = prov ? getProvinceController(prov) : '';
      actorName = state.countries[ownerId]?.nameTR || ownerId;
      upPenalty += d.flowMode === 'closed' ? 18 : 9;
    }

    if (upPenalty <= 0) continue;

    const affectedCountries = new Set<string>();
    for (const d of damsInBasin) {
      if (ROLE_ORDER[d.upstreamRole] <= lowestCutRole) continue;
      const prov = state.provinces[d.provinceId];
      if (!prov) continue;
      const downId = getProvinceController(prov);
      affectedCountries.add(downId);
    }

    for (const downId of affectedCountries) {
      const dc = state.countries[downId];
      if (!dc) continue;
      // If active water-sharing treaty exists and wasn't breached, mitigate slightly
      dc.economy.resources.food = Math.max(0, dc.economy.resources.food - Math.round(upPenalty * 0.9));
      dc.stability = Math.max(10, Number((dc.stability - (upPenalty >= 15 ? 1.4 : 0.6)).toFixed(1)));
      if (downId === state.playerCountryId && state.day % 90 < 30) {
        state.news.unshift(
          makeWaterNews(
            state,
            downId,
            `${basin.toUpperCase()} Havzasında Su Akışı Azaldı`,
            `${actorName || 'Üst havza ülkesi'} baraj kapaklarını kıstığı için tarım ve gıda üretiminiz düşüşe geçti.`
          )
        );
      }
    }
  }

  // 3. Straits closure / naval blockade economic effects + automatic expiration
  for (const st of Object.values(state.straitStates || {})) {
    if (st.blockadedByCountryId && (st.blockadedUntilDay <= state.day || !state.countries[st.blockadedByCountryId])) {
      st.blockadedByCountryId = null;
      st.blockadedUntilDay = 0;
    }
    if (st.policy === 'closed' || st.blockadedByCountryId) {
      state.globalOilPrice = Math.min(260, Math.round(state.globalOilPrice + 2));
      state.globalFoodPrice = Math.min(180, Math.round(state.globalFoodPrice + 1));
      if (state.worldMarket) {
        state.worldMarket.prices.oil = state.globalOilPrice;
        state.worldMarket.prices.food = state.globalFoodPrice;
      }
    } else if (st.policy === 'toll') {
      // Distribute modest toll income to active controllers via monthly budget account
      for (const cid of st.controllerIds) {
        const c = state.countries[cid];
        if (!c) continue;
        const tollUsd = Math.min(350, Math.round(280 * (st.tollMultiplier - 1)));
        if (c.economy.tradeProfile && tollUsd > 0) {
          c.economy.tradeProfile.canalRevenueMonthly += tollUsd;
        }
      }
    }
  }
}

export function runAiWaterAndStraitDecisions(state: GameState): void {
  initializeWaterAndStraits(state);
  // AI rarely closes own upstream dam unless at war with downstream neighbor
  for (const dam of Object.values(state.damStates || {})) {
    const prov = state.provinces[dam.provinceId];
    if (!prov) continue;
    const ownerId = getProvinceController(prov);
    if (ownerId === state.playerCountryId) continue;

    const downAtWar = Object.values(state.damStates || {}).some((other) => {
      if (other.riverBasinId !== dam.riverBasinId) return false;
      if (ROLE_ORDER[other.upstreamRole] <= ROLE_ORDER[dam.upstreamRole]) return false;
      const op = state.provinces[other.provinceId];
      if (!op) return false;
      return Boolean(state.countries[ownerId]?.relations?.[getProvinceController(op)]?.atWar);
    });

    if (downAtWar && dam.flowMode === 'open' && Math.random() < 0.25) {
      setDamFlowAction(state, ownerId, dam.damId, 'restricted');
    } else if (!downAtWar && dam.flowMode !== 'open' && Math.random() < 0.35) {
      setDamFlowAction(state, ownerId, dam.damId, 'open');
    }
  }

  // AI strait controller closes only if at war with a major partner and hostile
  for (const st of Object.values(state.straitStates || {})) {
    const mainOwner = st.controllerIds.find((id) => state.countries[id] && id !== state.playerCountryId);
    if (!mainOwner) continue;
    const check = canControl(state, mainOwner, 'strait', st.id);
    if (!check.izinVar) continue;
    const c = state.countries[mainOwner];
    const atWar = Object.values(c?.relations || {}).some((r) => r.atWar);
    if (!atWar && st.policy === 'closed' && Math.random() < 0.4) {
      setStraitPolicyAction(state, mainOwner, st.id, 'open');
    }
  }
}
