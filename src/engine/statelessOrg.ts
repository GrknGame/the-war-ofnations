import {
  ArmyUnit,
  Character,
  Country,
  GameState,
  GovernmentType,
  PortraitDNA,
  Province,
  StatelessOrgState,
  UnitType,
  War,
} from '../types/game';
import { getScenarioRealLeaderName } from '../data/politicalParties';
import { HISTORICAL_CHARACTERS, RELIGIONS } from '../data/factionsAndLore';
import { generateRandomDNA } from '../visuals/portrait';
import { recomputeGlobalRanks } from './state';
import { computeMonthlyBudget } from './economy';

export const STATELESS_ORG_ID = 'ORG_PLR';

export const STATELESS_ORG_ALLOWED_UNITS: UnitType[] = ['militia', 'infantry', 'mg_infantry'];

export const ORG_CENTER_COST = 2800;

export const ORG_LIGHT_UNIT_SPECS: Record<
  'militia' | 'infantry' | 'mg_infantry',
  { nameTR: string; nameEN: string; cost: number; militants: number; mp: number; moraleBonus: number }
> = {
  militia: { nameTR: 'Milis Birliği', nameEN: 'Militia Squad', cost: 1100, militants: 2000, mp: 2800, moraleBonus: 0 },
  infantry: { nameTR: 'Hücre Piyadesi', nameEN: 'Cell Infantry', cost: 1800, militants: 2800, mp: 3500, moraleBonus: 4 },
  mg_infantry: { nameTR: 'Makineli Timi', nameEN: 'MG Team', cost: 2400, militants: 3200, mp: 3200, moraleBonus: 6 },
};

export interface StatelessOrgInitOpts {
  hostCountryId: string;
  groupKind: 'sect' | 'org';
  orgName: string;
  orgColor: string;
  leaderName: string;
  leaderAge: number;
  gender: 'male' | 'female';
  peopleId?: string;
  civilizationId: string;
  religionId: string;
  government: GovernmentType;
  traits: string[];
  dna: PortraitDNA;
  customLeaderImageUrl?: string;
  leaderPortraitPreset?: string;
}

function logOrg(org: StatelessOrgState, day: number, textTR: string, textEN: string): void {
  org.actionLog.unshift({ day, textTR, textEN });
  if (org.actionLog.length > 24) org.actionLog.length = 24;
}

function formatDayStr(state: GameState): string {
  const baseYear = Number(state.scenarioId) || 2026;
  const totalDays = Math.max(0, state.day);
  const year = baseYear + Math.floor(totalDays / 365);
  const rem = totalDays % 365;
  const month = Math.min(12, Math.floor(rem / 30) + 1);
  const day = (rem % 30) + 1;
  return `${day}.${month}.${year}`;
}

export function getControlledProvsForOrg(state: GameState, orgId = STATELESS_ORG_ID): Province[] {
  return Object.values(state.provinces).filter((p) => p.owner === orgId || p.occupiedBy === orgId);
}

export function getOwnedProvsForOrg(state: GameState, orgId = STATELESS_ORG_ID): Province[] {
  return Object.values(state.provinces).filter((p) => p.owner === orgId);
}

export function initStatelessOrgCountryAndState(state: GameState, opts: StatelessOrgInitOpts): void {
  const hostC = state.countries[opts.hostCountryId];
  if (!hostC) return;

  // Ensure the host country stays a normal sovereign AI nation with its own historical leader
  hostC.isPlayer = false;
  hostC.isOppositionMode = false;
  const existingHostLeader = state.characters[hostC.leaderId];
  if (existingHostLeader && existingHostLeader.name === opts.leaderName) {
    const histPreset = HISTORICAL_CHARACTERS[state.scenarioId]?.[hostC.id]?.leader;
    const aiName =
      histPreset?.name || getScenarioRealLeaderName(hostC.id, state.scenarioId, hostC.region, hostC.civilizationId);
    const aiLeaderId = `CHAR_HOST_${hostC.id}`;
    const aiLeader: Character = {
      id: aiLeaderId,
      name: aiName,
      age: histPreset?.age || 48,
      isAlive: true,
      role: 'leader',
      countryId: hostC.id,
      originCountryId: hostC.id,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: ['statesman'],
      stats: { management: 62, admin: 62, military: 58, finance: 56, diplomacy: 60, intrigue: 52 },
      ambition: 60,
      opinionOfLeader: 0,
      memories: {},
      civilizationId: hostC.civilizationId,
      religionId: hostC.religionId,
      dna: histPreset?.dna || generateRandomDNA('male', 'suit'),
    };
    state.characters[aiLeaderId] = aiLeader;
    hostC.leaderId = aiLeaderId;
  }

  // Pick a non-capital frontier province of the host country as initial default target
  const hostProvs = Object.values(state.provinces)
    .filter((p) => p.owner === hostC.id)
    .sort((a, b) => Number(a.isCapital) - Number(b.isCapital) || (a.population || 0) - (b.population || 0));
  const defaultTarget = hostProvs[0]?.id ?? null;

  const cleanName =
    opts.orgName.trim() ||
    (opts.groupKind === 'sect' ? 'Yeni Şafak Tarikatı' : 'Özgürlük Cephesi Örgütü');
  const orgColor = opts.orgColor || (opts.groupKind === 'sect' ? '#a855f7' : '#e11d48');

  // Create player's dedicated leader character inside ORG_PLR
  const leaderId = `CHAR_ORG_LEADER_${STATELESS_ORG_ID}`;
  const leaderChar: Character = {
    id: leaderId,
    name: opts.leaderName.trim() || 'Önder',
    age: Math.max(18, Math.min(85, opts.leaderAge || 39)),
    isAlive: true,
    role: 'leader',
    countryId: STATELESS_ORG_ID,
    originCountryId: hostC.id,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    traits: Array.isArray(opts.traits) && opts.traits.length > 0 ? opts.traits.slice(0, 3) : ['charismatic_orator'],
    stats: {
      management: 68,
      admin: 64,
      military: opts.groupKind === 'org' ? 76 : 62,
      finance: 58,
      diplomacy: 62,
      intrigue: 78,
    },
    ambition: 92,
    opinionOfLeader: 100,
    memories: {},
    civilizationId: opts.civilizationId || hostC.civilizationId,
    religionId: opts.religionId || hostC.religionId,
    dna: opts.dna || generateRandomDNA(opts.gender, 'suit'),
    portraitPreset: opts.leaderPortraitPreset,
    customPortraitUrl: opts.customLeaderImageUrl,
  };
  state.characters[leaderId] = leaderChar;

  // Build valid Country shell for ORG_PLR so all global systems operate with zero null/NaN risk
  const clonedHost: Country = JSON.parse(JSON.stringify(hostC));
  const orgCountry: Country = {
    ...clonedHost,
    id: STATELESS_ORG_ID,
    iso2: 'OR',
    iso3: STATELESS_ORG_ID,
    rank: 220,
    globalRank: 220,
    powerScore: 0,
    initialProvinceCount: 0,
    nameTR: cleanName,
    nameEN: cleanName,
    customName: cleanName,
    partyName: cleanName,
    capital: opts.groupKind === 'sect' ? 'Gizli Dergâh' : 'Yeraltı Karargâhı',
    population: 48000,
    areaKm2: 0,
    color: orgColor,
    civilizationId: opts.civilizationId || hostC.civilizationId,
    peopleId: opts.peopleId || hostC.peopleId,
    religionId: opts.religionId || hostC.religionId,
    government: opts.government || (opts.groupKind === 'sect' ? 'theocracy' : 'military_dict'),
    govLockedUntilDay: 0,
    leaderId,
    regentId: null,
    isPlayer: true,
    isOppositionMode: false,
    isExileMode: false,
    isStatelessOrg: true,
    stability: 68,
    legitimacy: 38,
    warExhaustion: 0,
    relations: {
      [hostC.id]: {
        score: -55,
        atWar: false,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      },
    },
    completedTechs: [],
    activeTechId: null,
    techProgress: 0,
    economy: {
      ...clonedHost.economy,
      treasury: 18500,
      debt: 0,
      inflation: 4,
      monthlyIncome: 0,
      monthlyExpense: 0,
      secretTreasury: 8000,
    },
  };

  if (hostC.relations) {
    hostC.relations[STATELESS_ORG_ID] = {
      score: -55,
      atWar: false,
      embargo: false,
      truceUntilDay: 0,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      casusBelliUntilDay: 0,
      lastEnvoyDay: -999,
    };
  }

  state.countries[STATELESS_ORG_ID] = orgCountry;
  state.playerCountryId = STATELESS_ORG_ID;

  const statelessOrg: StatelessOrgState = {
    active: true,
    orgId: STATELESS_ORG_ID,
    groupKind: opts.groupKind,
    name: cleanName,
    hostCountryId: hostC.id,
    militants: 14000,
    followers: 48000,
    covertPower: 64,
    morale: 76,
    funding: 18500,
    color: orgColor,
    targetProvinceId: defaultTarget,
    baseProvinceIds: defaultTarget != null ? [defaultTarget] : [],
    inWarWithHostId: null,
    activeWarId: null,
    uprisingStartedDay: null,
    uprisingProvinceId: null,
    rebelFactionId: null,
    rebelWarId: null,
    duesRate: 'normal',
    lastDuesDay: -999,
    lastCharityDay: -999,
    canFoundNation: false,
    foundedCountryId: null,
    actionLog: [
      {
        day: 0,
        textTR: `${cleanName}, ${hostC.nameTR} topraklarında yeraltı hücrelerini kurdu. Güçlenip bir vilayeti ele geçir ve kendi devletini ilan et!`,
        textEN: `${cleanName} established underground cells inside ${hostC.nameEN}. Grow stronger, seize a province, and declare your own nation!`,
      },
    ],
  };

  state.statelessOrg = statelessOrg;

  state.news.unshift({
    id: `n_org_start_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'politics',
    isHeadline: true,
    title: `${cleanName}: Yeraltı Hareketi Başladı`,
    body: `${leaderChar.name} liderliğindeki ${opts.groupKind === 'sect' ? 'tarikat' : 'örgüt'}, ${hostC.nameTR} içinde topraksız bir hareket olarak örgütleniyor.`,
    countryId: STATELESS_ORG_ID,
  });
}

export function syncOrgCanFoundStatus(state: GameState): void {
  const org = state.statelessOrg;
  if (!org || !org.active) return;
  const controlled = getControlledProvsForOrg(state, org.orgId);
  const owned = getOwnedProvsForOrg(state, org.orgId);
  org.canFoundNation = owned.length >= 1 || controlled.length >= 1;
}

export function processStatelessOrgDaily(state: GameState): void {
  const org = state.statelessOrg;
  if (!org || !org.active) return;
  const orgC = state.countries[org.orgId];
  if (!orgC) return;

  if (!org.baseProvinceIds) org.baseProvinceIds = [];
  const duesMult = org.duesRate === 'high' ? 1.55 : org.duesRate === 'low' ? 0.65 : 1.0;
  if (state.day % 5 === 0) {
    const baseCount = Math.max(1, org.baseProvinceIds.length);
    const followerGrowth =
      org.duesRate === 'high'
        ? Math.round(70 + baseCount * 75 + org.covertPower * 3)
        : org.duesRate === 'low'
        ? Math.round(180 + baseCount * 145 + org.covertPower * 6 + org.morale * 3)
        : Math.round(120 + baseCount * 110 + org.covertPower * 5 + org.morale * 2);
    org.followers = Math.min(5_000_000, org.followers + followerGrowth);
    const duesIncome = Math.round((160 + baseCount * 95 + Math.min(900, org.followers * 0.004)) * duesMult);
    org.funding = Math.max(0, Math.round(org.funding + duesIncome));
    orgC.economy.treasury = org.funding;
  }
  if (state.day % 7 === 0 && org.morale < 95) {
    if (org.duesRate === 'high' && org.morale > 65) {
      org.morale = Math.max(40, org.morale - 1);
    } else {
      org.morale = Math.min(100, org.morale + 1);
    }
  }
  if (state.day % 10 === 0 && !org.inWarWithHostId && org.covertPower < 90) {
    org.covertPower = Math.min(100, org.covertPower + 1);
  }

  orgC.economy.treasury = Math.max(0, Math.round(org.funding));

  // Clear finished independent popular uprising war tracker
  if (org.rebelWarId && !state.wars[org.rebelWarId]) {
    org.rebelWarId = null;
    org.rebelFactionId = null;
    logOrg(
      org,
      state.day,
      'Bölgedeki halk ayaklanması sona erdi.',
      'The local popular uprising has concluded.'
    );
  }

  // Detect end of liberation war (wars are deleted from state.wars when resolved)
  if (org.activeWarId && !state.wars[org.activeWarId]) {
    const owned = getOwnedProvsForOrg(state, org.orgId);
    org.activeWarId = null;
    org.inWarWithHostId = null;
    if (owned.length >= 1) {
      org.canFoundNation = true;
      logOrg(
        org,
        state.day,
        `Savaş kazanıldı! ${owned.length} vilayet kontrolümüzde. Artık kendi devletimizi kurabiliriz!`,
        `War won! We control ${owned.length} province(s). You can now found your own nation!`
      );
    } else {
      org.morale = Math.max(35, org.morale - 15);
      org.militants = Math.max(4000, Math.round(org.militants * 0.65));
      logOrg(
        org,
        state.day,
        'Ayaklanma geri püskürtüldü. Hareket yeniden yeraltına çekildi; toparlanıp tekrar saldır.',
        'The uprising was pushed back. The movement went underground again; regroup and strike back.'
      );
    }
  }

  syncOrgCanFoundStatus(state);
}

export function orgExpandCells(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const cost = 2200;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon (${cost.toLocaleString('tr-TR')} $ gerekli).`,
      msgEN: `Insufficient funds ($${cost.toLocaleString()} required).`,
    };
  }

  org.funding -= cost;
  const gainFollowers = 6500 + Math.round(org.covertPower * 90);
  org.followers += gainFollowers;
  org.covertPower = Math.min(100, org.covertPower + 6);
  org.morale = Math.min(100, org.morale + 2);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `Gizli hücreler genişletildi: +${gainFollowers.toLocaleString('tr-TR')} taraftar, Gizlilik +6.`;
  const msgEN = `Underground cells expanded: +${gainFollowers.toLocaleString()} followers, Secrecy +6.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgRecruitMilitants(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const cost = 2600;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon (${cost.toLocaleString('tr-TR')} $ gerekli).`,
      msgEN: `Insufficient funds ($${cost.toLocaleString()} required).`,
    };
  }
  if (org.followers < 3500) {
    return {
      ok: false,
      msgTR: 'Yeterli taraftar yok (en az 3.500 gerekli).',
      msgEN: 'Not enough followers (3,500 required).',
    };
  }

  org.funding -= cost;
  org.followers -= 2800;
  const gainMil = 4200 + Math.round(org.morale * 25);
  org.militants += gainMil;
  const orgC = state.countries[org.orgId];
  if (orgC) {
    orgC.economy.treasury = org.funding;
  }
  const msgTR = `${gainMil.toLocaleString('tr-TR')} yeni militan saflara katıldı.`;
  const msgEN = `${gainMil.toLocaleString()} new militants joined the ranks.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgAcquireArms(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const cost = 3500;
  if (org.funding < cost) {
    return {
      ok: false,
      msgTR: `Yetersiz fon (${cost.toLocaleString('tr-TR')} $ gerekli).`,
      msgEN: `Insufficient funds ($${cost.toLocaleString()} required).`,
    };
  }

  org.funding -= cost;
  org.morale = Math.min(100, org.morale + 10);
  let reinforced = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId === org.orgId) {
      a.morale = Math.min(100, (a.morale || 70) + 14);
      a.supply = 100;
      a.manpower += 1800;
      reinforced++;
    }
  }
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR =
    reinforced > 0
      ? `Kara pazardan silah & mühimmat alındı: ${reinforced} birlik takviye edildi (+1.800 asker, Moral +14).`
      : 'Kara pazardan silah & mühimmat depolandı (Moral +10).';
  const msgEN =
    reinforced > 0
      ? `Black-market arms acquired: ${reinforced} unit(s) reinforced (+1,800 troops, Morale +14).`
      : 'Black-market arms stockpiled (Morale +10).';
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgFundraise(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };

  const gain = Math.round(3200 + org.followers * 0.045 + Math.random() * 1800);
  org.funding += gain;
  const exposureRisk = Math.max(0.08, (100 - org.covertPower) * 0.005);
  let raided = false;
  if (Math.random() < exposureRisk) {
    org.covertPower = Math.max(15, org.covertPower - 7);
    raided = true;
  }
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = raided
    ? `Bağış & dış destekten +${gain.toLocaleString('tr-TR')} $ toplandı, ancak güvenlik güçleri iz sürdü (Gizlilik -7).`
    : `Bağış & dış destekten +${gain.toLocaleString('tr-TR')} $ kasaya aktarıldı.`;
  const msgEN = raided
    ? `Raised +$${gain.toLocaleString()} from donations & foreign backers, but security tracked a cell (Secrecy -7).`
    : `Raised +$${gain.toLocaleString()} from donations & foreign backers.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgSetDuesRate(
  state: GameState,
  rate: 'low' | 'normal' | 'high'
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  org.duesRate = rate;
  const labelTR = rate === 'high' ? 'Yüksek' : rate === 'low' ? 'Düşük' : 'Normal';
  const labelEN = rate === 'high' ? 'High' : rate === 'low' ? 'Low' : 'Normal';
  const msgTR = `Üye aidat oranı "${labelTR}" olarak güncellendi.`;
  const msgEN = `Member dues rate set to "${labelEN}".`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCollectDues(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const last = org.lastDuesDay ?? -999;
  const wait = 15 - (state.day - last);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `Üyelerden yeniden aidat toplamak için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) before collecting member dues again.`,
    };
  }
  const mult = org.duesRate === 'high' ? 1.5 : org.duesRate === 'low' ? 0.7 : 1.0;
  const gain = Math.round((1600 + org.followers * 0.055) * mult);
  org.funding += gain;
  org.lastDuesDay = state.day;
  if (org.duesRate === 'high') {
    org.morale = Math.max(25, org.morale - 3);
  } else if (org.duesRate === 'low') {
    org.morale = Math.min(100, org.morale + 2);
  }
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `Üye aidatlarından +${gain.toLocaleString('tr-TR')} $ toplandı.`;
  const msgEN = `Collected +$${gain.toLocaleString()} in member dues.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgCharityCampaign(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const last = org.lastCharityDay ?? -999;
  const wait = 20 - (state.day - last);
  if (wait > 0) {
    return {
      ok: false,
      msgTR: `Yeni bir yardım kampanyası için ${wait} gün beklemelisin.`,
      msgEN: `Wait ${wait} more day(s) before starting another charity drive.`,
    };
  }
  const gain = Math.round(1900 + (org.baseProvinceIds?.length || 1) * 650 + org.followers * 0.025);
  const newFollowers = Math.round(2400 + org.morale * 30);
  org.funding += gain;
  org.followers += newFollowers;
  org.morale = Math.min(100, org.morale + 4);
  org.covertPower = Math.max(15, org.covertPower - 2);
  org.lastCharityDay = state.day;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;
  const msgTR = `Yardım kampanyası tamamlandı: +${gain.toLocaleString('tr-TR')} $, +${newFollowers.toLocaleString('tr-TR')} taraftar, Moral +4.`;
  const msgEN = `Charity drive completed: +$${gain.toLocaleString()}, +${newFollowers.toLocaleString()} followers, Morale +4.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgSetTargetProvince(state: GameState, provId: number): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const p = state.provinces[provId];
  if (!p) return { ok: false, msgTR: 'Vilayet bulunamadı.', msgEN: 'Province not found.' };
  if (p.owner === org.orgId) return { ok: false, msgTR: 'Bu vilayet zaten kontrolümüzde.', msgEN: 'You already control this province.' };

  org.targetProvinceId = provId;
  const ownerName = state.countries[p.owner]?.nameTR || p.owner;
  const msgTR = `Hedef vilayet seçildi: ${p.name} (${ownerName}).`;
  const msgEN = `Target province set: ${p.name} (${state.countries[p.owner]?.nameEN || p.owner}).`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgEstablishCenter(
  state: GameState,
  provId: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const p = state.provinces[provId];
  if (!p) return { ok: false, msgTR: 'İl bulunamadı.', msgEN: 'Province not found.' };
  if (!org.baseProvinceIds) org.baseProvinceIds = [];
  if (org.baseProvinceIds.includes(provId)) {
    return { ok: false, msgTR: `${p.name} ilinde zaten bir merkez mevcut.`, msgEN: `A center already exists in ${p.name}.` };
  }
  if (org.funding < ORG_CENTER_COST) {
    return {
      ok: false,
      msgTR: `Merkez kurmak için ${ORG_CENTER_COST.toLocaleString('tr-TR')} $ gerekli.`,
      msgEN: `$${ORG_CENTER_COST.toLocaleString()} required to establish a center.`,
    };
  }
  org.funding -= ORG_CENTER_COST;
  org.baseProvinceIds.push(provId);
  org.followers += 3800;
  org.covertPower = Math.min(100, org.covertPower + 4);
  org.morale = Math.min(100, org.morale + 3);
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  const labelTR = org.groupKind === 'sect' ? 'Tarikat Merkezi' : 'Örgüt Merkezi';
  const labelEN = org.groupKind === 'sect' ? 'Sect Center' : 'Org Cell Center';
  const msgTR = `${p.name} ilinde yeni ${labelTR} kuruldu! (+3.800 taraftar, artık buradan piyade basabilirsin.)`;
  const msgEN = `Established new ${labelEN} in ${p.name}! (+3,800 followers, infantry recruitment unlocked here.)`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgRecruitUnitAtCenter(
  state: GameState,
  provId: number,
  unitType: UnitType
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  if (!STATELESS_ORG_ALLOWED_UNITS.includes(unitType)) {
    return {
      ok: false,
      msgTR: 'Tarikat/Örgüt olarak tank, topçu, hava veya deniz birimi üretilemez! Sadece hafif piyade birimleri kurulabilir.',
      msgEN: 'Heavy armor, artillery, air, and naval units are locked until you found a nation! Only light infantry is allowed.',
    };
  }
  const p = state.provinces[provId];
  if (!p) return { ok: false, msgTR: 'İl bulunamadı.', msgEN: 'Province not found.' };
  const isBase = Boolean(org.baseProvinceIds?.includes(provId));
  const isOwned = p.owner === org.orgId || p.occupiedBy === org.orgId;
  if (!isBase && !isOwned) {
    return {
      ok: false,
      msgTR: 'Bu ilde asker basmak için önce Tarikat/Örgüt Merkezi kurmalısın!',
      msgEN: 'Establish a Sect/Org Center in this province first to recruit units!',
    };
  }

  const lt = unitType as 'militia' | 'infantry' | 'mg_infantry';
  const spec = ORG_LIGHT_UNIT_SPECS[lt];
  if (org.funding < spec.cost) {
    return {
      ok: false,
      msgTR: `${spec.nameTR} için ${spec.cost.toLocaleString('tr-TR')} $ gerekli.`,
      msgEN: `$${spec.cost.toLocaleString()} required for ${spec.nameEN}.`,
    };
  }
  if (org.militants < spec.militants) {
    return {
      ok: false,
      msgTR: `${spec.nameTR} için en az ${spec.militants.toLocaleString('tr-TR')} militan gerekli.`,
      msgEN: `At least ${spec.militants.toLocaleString()} militants required for ${spec.nameEN}.`,
    };
  }

  org.funding -= spec.cost;
  org.militants -= spec.militants;
  const orgC = state.countries[org.orgId];
  if (orgC) orgC.economy.treasury = org.funding;

  const uId = `ARMY_ORG_CTR_${state.day}_${Math.floor(Math.random() * 99999)}`;
  state.armies[uId] = {
    id: uId,
    name: `${org.name} ${spec.nameTR}`,
    ownerId: org.orgId,
    provinceId: provId,
    targetProvinceId: null,
    moveProgress: 0,
    stance: 'defend',
    unitType: lt,
    manpower: spec.mp,
    morale: Math.min(100, Math.max(66, org.morale + spec.moraleBonus)),
    supply: 100,
    experience: lt === 'mg_infantry' ? 36 : lt === 'infantry' ? 28 : 20,
    generalId: null,
    isRebelMilitia: lt === 'militia',
  };

  const msgTR = `${p.name} merkezinde ${spec.nameTR} (${spec.mp.toLocaleString('tr-TR')} asker) kuruldu.`;
  const msgEN = `Recruited ${spec.nameEN} (${spec.mp.toLocaleString()} troops) at ${p.name} center.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgLaunchUprising(state: GameState, explicitProvId?: number): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const targetId = explicitProvId ?? org.targetProvinceId;
  if (targetId == null || !state.provinces[targetId]) {
    return { ok: false, msgTR: 'Önce haritadan bir hedef vilayet seç!', msgEN: 'Select a target province first!' };
  }
  const targetProv = state.provinces[targetId];
  const hostId = targetProv.owner;
  const hostC = state.countries[hostId];
  const orgC = state.countries[org.orgId];
  if (!hostC || !orgC || hostId === org.orgId || hostId.startsWith('REB_')) {
    return { ok: false, msgTR: 'Geçersiz hedef ülke.', msgEN: 'Invalid target country.' };
  }
  if (org.funding < 1500) {
    return { ok: false, msgTR: 'Halk ayaklanması örgütlemek için en az 1.500 $ gerekli.', msgEN: 'At least $1,500 required to spark a popular uprising.' };
  }

  org.funding -= 1500;
  orgC.economy.treasury = org.funding;

  // 1. Spawn an INDEPENDENT popular citizen uprising fighting the host country's army
  const rebId = `REB_UPR_${hostId}_${state.day}`;
  const clonedHost: Country = JSON.parse(JSON.stringify(hostC));
  state.countries[rebId] = {
    ...clonedHost,
    id: rebId,
    iso2: 'RB',
    iso3: rebId,
    nameTR: `${targetProv.name} Halk İsyancıları`,
    nameEN: `${targetProv.name} Popular Rebels`,
    customName: `${targetProv.name} Halk İsyancıları`,
    color: '#dc2626',
    isPlayer: false,
    isStatelessOrg: false,
    isOppositionMode: false,
    isExileMode: false,
    capital: targetProv.name,
    population: Math.max(25000, Math.round((targetProv.population || 50000) * 0.4)),
    stability: 45,
    legitimacy: 40,
    relations: {
      [hostId]: {
        score: -95,
        atWar: true,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      },
      [org.orgId]: {
        score: 35,
        atWar: false,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: true,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      },
    },
    economy: {
      ...clonedHost.economy,
      treasury: 6000,
      debt: 0,
    },
  };
  hostC.relations[rebId] = {
    score: -95,
    atWar: true,
    embargo: false,
    truceUntilDay: 0,
    allianceUntilDay: 0,
    nonAggressionUntilDay: 0,
    militaryAccess: false,
    casusBelliUntilDay: 0,
    lastEnvoyDay: -999,
  };
  orgC.relations[rebId] = {
    score: 35,
    atWar: false,
    embargo: false,
    truceUntilDay: 0,
    allianceUntilDay: 0,
    nonAggressionUntilDay: 0,
    militaryAccess: true,
    casusBelliUntilDay: 0,
    lastEnvoyDay: -999,
  };

  targetProv.unrest = Math.min(100, (targetProv.unrest || 20) + 55);
  targetProv.loyalty = Math.max(5, (targetProv.loyalty || 50) - 45);
  const rebMp = Math.max(4500, Math.min(12000, Math.round(6000 + org.followers * 0.04)));
  const rebUnitId = `ARMY_REB_UPR_${state.day}_${Math.floor(Math.random() * 999)}`;
  state.armies[rebUnitId] = {
    id: rebUnitId,
    name: `${targetProv.name} İsyancı Halk Milisi`,
    ownerId: rebId,
    provinceId: targetProv.id,
    targetProvinceId: null,
    moveProgress: 0,
    stance: 'defend',
    unitType: 'militia',
    manpower: rebMp,
    morale: 76,
    supply: 100,
    experience: 18,
    generalId: null,
    isRebelMilitia: true,
  };

  const rebWarId = `WAR_REB_UPR_${state.day}_${hostId}`;
  state.wars[rebWarId] = {
    id: rebWarId,
    name: `${targetProv.name} Halk Ayaklanması`,
    attackers: [rebId],
    defenders: [hostId],
    warScore: 5,
    startDay: state.day,
    attackerBattlesWon: 0,
    defenderBattlesWon: 0,
    isCivilWar: true,
    targetCountryId: hostId,
  };

  // 2. Automatically ensure a covert Tarikat/Örgüt Merkezi exists there so the player grows independently
  if (!org.baseProvinceIds) org.baseProvinceIds = [];
  if (!org.baseProvinceIds.includes(targetProv.id)) {
    org.baseProvinceIds.push(targetProv.id);
  }

  org.uprisingStartedDay = state.day;
  org.uprisingProvinceId = targetProv.id;
  org.targetProvinceId = targetProv.id;
  org.rebelFactionId = rebId;
  org.rebelWarId = rebWarId;
  org.morale = Math.min(100, org.morale + 5);
  syncOrgCanFoundStatus(state);

  state.news.unshift({
    id: `n_uprising_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'war',
    isHeadline: true,
    title: `${targetProv.name} Bölgesinde Halk Ayaklandı!`,
    body: `${hostC.nameTR} ordusuna karşı halk sokaklara döküldü (${rebMp.toLocaleString('tr-TR')} milis). Hareketiniz bu bölgede gizli merkezini kurdu; güçlenip doğru anda bölgeyi ele geçirebilirsiniz.`,
    countryId: rebId,
  });

  const msgTR = `${targetProv.name} ilinde halk ayaklanması başladı (${rebMp.toLocaleString('tr-TR')} isyancı ${hostC.nameTR} ordusuyla savaşıyor)! Merkezimiz kuruldu — güçlenip hazır olunca "Bölgeye Gir & Ele Geçir" ile saldır.`;
  const msgEN = `Popular uprising ignited in ${targetProv.name} (${rebMp.toLocaleString()} citizens fighting ${hostC.nameEN})! Your center is ready — strengthen up and click "Intervene & Seize" when ready.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgInterveneAndSeize(
  state: GameState,
  explicitProvId?: number
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const targetId = explicitProvId ?? org.uprisingProvinceId ?? org.targetProvinceId;
  if (targetId == null || !state.provinces[targetId]) {
    return { ok: false, msgTR: 'Önce haritadan bir hedef vilayet seç!', msgEN: 'Select a target province first!' };
  }
  const targetProv = state.provinces[targetId];
  const hostId = org.hostCountryId;
  const hostC = state.countries[hostId];
  const orgC = state.countries[org.orgId];
  if (!hostC || !orgC) {
    return { ok: false, msgTR: 'Geçersiz hedef ülke.', msgEN: 'Invalid target country.' };
  }
  const existingOrgArmies = Object.values(state.armies).filter((a) => a.ownerId === org.orgId);
  if (org.militants < 3000 && existingOrgArmies.length === 0) {
    return {
      ok: false,
      msgTR: 'Müdahale için en az 3.000 militan veya hazır bir piyade birliği gerekli!',
      msgEN: 'At least 3,000 militants or a deployed infantry unit required to intervene!',
    };
  }

  // Deploy reserve militants into an extra vanguard infantry unit if reserves exist
  if (org.militants >= 2500) {
    const deploy = Math.min(org.militants, 4500);
    org.militants -= deploy;
    const uId = `ARMY_ORG_INT_${state.day}_${Math.floor(Math.random() * 9999)}`;
    state.armies[uId] = {
      id: uId,
      name: `${org.name} Öncü Piyadesi`,
      ownerId: org.orgId,
      provinceId: targetProv.id,
      targetProvinceId: null,
      moveProgress: 0,
      stance: 'attack',
      unitType: 'infantry',
      manpower: deploy,
      morale: Math.max(72, org.morale),
      supply: 100,
      experience: 34,
      generalId: null,
      isRebelMilitia: false,
    };
  }

  // Begin formal occupation progress rather than instant statehood
  if (targetProv.owner !== org.orgId) {
    targetProv.occupiedBy = org.orgId;
    targetProv.occupationProgress = 100;
    targetProv.loyalty = Math.max(55, targetProv.loyalty || 55);
  }

  if (!org.activeWarId || !state.wars[org.activeWarId]) {
    const warId = `WAR_ORG_${state.day}_${hostId}`;
    state.wars[warId] = {
      id: warId,
      name: `${org.name} Kurtuluş Savaşı`,
      attackers: [org.orgId],
      defenders: [hostId],
      warScore: 15,
      startDay: state.day,
      attackerBattlesWon: 0,
      defenderBattlesWon: 0,
      isCivilWar: false,
      isFactionCivilWar: true,
      targetCountryId: hostId,
    };
    org.activeWarId = warId;
  }

  orgC.relations[hostId] = {
    ...(orgC.relations[hostId] || {
      score: -95,
      embargo: false,
      truceUntilDay: 0,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      casusBelliUntilDay: 0,
      lastEnvoyDay: -999,
    }),
    score: -95,
    atWar: true,
  };
  hostC.relations[org.orgId] = {
    ...(hostC.relations[org.orgId] || {
      score: -95,
      embargo: false,
      truceUntilDay: 0,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      casusBelliUntilDay: 0,
      lastEnvoyDay: -999,
    }),
    score: -95,
    atWar: true,
  };

  org.inWarWithHostId = hostId;
  org.targetProvinceId = targetProv.id;
  syncOrgCanFoundStatus(state);

  state.news.unshift({
    id: `n_org_int_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'war',
    isHeadline: true,
    title: `${org.name} Çatışmaya Girdi: ${targetProv.name}!`,
    body: `Örgüt birlikleri ${targetProv.name} iline girerek ${hostC.nameTR} ordusuna karşı bağımsız cephe açtı.`,
    countryId: org.orgId,
  });

  const msgTR = `${org.name} birlikleri ${targetProv.name} bölgesine girip kontrolü ele almaya başladı! Bölgeyi tuttuğun sürece devletini ilan edebilirsin.`;
  const msgEN = `${org.name} forces entered ${targetProv.name} and opened an independent front against ${hostC.nameEN}!`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export function orgReinforceFront(state: GameState): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Etkin örgüt yok.', msgEN: 'No active organization.' };
  const owned = getOwnedProvsForOrg(state, org.orgId);
  const centerProv = (org.baseProvinceIds || []).map((id) => state.provinces[id]).find(Boolean);
  const deployProv = owned[0] || centerProv || (org.uprisingProvinceId != null ? state.provinces[org.uprisingProvinceId] : undefined);
  if (!deployProv) return { ok: false, msgTR: 'Önce bir merkez kur veya vilayet ele geçir.', msgEN: 'Establish a center or seize a province first.' };
  if (org.militants < 1500) return { ok: false, msgTR: 'En az 1.500 yedek militan gerekli.', msgEN: 'At least 1,500 reserve militants required.' };

  const send = Math.min(org.militants, 4500);
  org.militants -= send;
  const prov = deployProv;
  const uId = `ARMY_ORG_REINF_${state.day}_${Math.floor(Math.random() * 999)}`;
  state.armies[uId] = {
    id: uId,
    name: `${org.name} Takviye Birliği`,
    ownerId: org.orgId,
    provinceId: prov.id,
    targetProvinceId: null,
    moveProgress: 0,
    stance: 'defend',
    unitType: 'infantry',
    manpower: send,
    morale: Math.max(68, org.morale),
    supply: 100,
    experience: 28,
    generalId: null,
  };
  const msgTR = `${prov.name} cephesine ${send.toLocaleString('tr-TR')} kişilik takviye birliği konuşlandı.`;
  const msgEN = `Deployed ${send.toLocaleString()} reinforcements to ${prov.name}.`;
  logOrg(org, state.day, msgTR, msgEN);
  return { ok: true, msgTR, msgEN };
}

export interface FoundNationOpts {
  name: string;
  religionId: string;
  government: GovernmentType;
  color: string;
  capitalProvinceId: number;
  endActiveWar?: boolean;
}

export function foundNationFromOrg(
  state: GameState,
  opts: FoundNationOpts
): { ok: boolean; msgTR: string; msgEN: string } {
  const org = state.statelessOrg;
  if (!org || !org.active) return { ok: false, msgTR: 'Kurulacak hareket yok.', msgEN: 'No active movement to found from.' };

  const controlled = getOwnedProvsForOrg(state, org.orgId);
  for (const p of Object.values(state.provinces)) {
    if (p.occupiedBy === org.orgId) {
      p.owner = org.orgId;
      p.occupiedBy = null;
      p.occupationProgress = 0;
      if (!controlled.some((x) => x.id === p.id)) controlled.push(p);
    }
  }
  if (controlled.length === 0) {
    return {
      ok: false,
      msgTR: 'Devlet kurmak için en az 1 vilayeti ele geçirmelisin!',
      msgEN: 'You must control at least 1 province to found a nation!',
    };
  }

  const orgC = state.countries[org.orgId];
  if (!orgC) return { ok: false, msgTR: 'Örgüt kaydı bulunamadı.', msgEN: 'Organization record missing.' };

  const cleanName = opts.name.trim() || org.name;
  const relObj = RELIGIONS.find((r) => r.id === opts.religionId);
  const capProv = controlled.find((p) => p.id === opts.capitalProvinceId) || controlled[0];

  orgC.isStatelessOrg = false;
  orgC.nameTR = cleanName;
  orgC.nameEN = cleanName;
  orgC.customName = cleanName;
  orgC.partyName = `${cleanName} İktidar Hareketi`;
  orgC.religionId = relObj ? relObj.id : orgC.religionId;
  orgC.government = opts.government;
  orgC.color = opts.color || org.color;
  orgC.capital = capProv.name;
  orgC.legitimacy = 68;
  orgC.stability = 72;
  orgC.initialProvinceCount = controlled.length;
  orgC.population = controlled.reduce((sum, p) => sum + (p.population || 0), 0) || 120000;
  orgC.areaKm2 = controlled.length * 14000;
  orgC.economy.treasury = Math.max(orgC.economy.treasury, Math.round(org.funding + 25000));
  orgC.economy.debt = 0;

  for (const p of controlled) {
    p.isCapital = p.id === capProv.id;
    p.loyalty = Math.max(p.loyalty || 50, 74);
    p.unrest = Math.min(p.unrest || 20, 12);
    p.religionId = orgC.religionId;
  }

  const leader = state.characters[orgC.leaderId];
  if (leader) {
    leader.religionId = orgC.religionId;
  }

  if (opts.endActiveWar !== false && org.activeWarId && state.wars[org.activeWarId]) {
    const war = state.wars[org.activeWarId];
    for (const defId of war.defenders) {
      const defC = state.countries[defId];
      if (defC && defC.relations[org.orgId]) {
        defC.relations[org.orgId] = {
          ...defC.relations[org.orgId],
          atWar: false,
          truceUntilDay: state.day + 365 * 2,
          score: -35,
        };
      }
      if (orgC.relations[defId]) {
        orgC.relations[defId] = {
          ...orgC.relations[defId],
          atWar: false,
          truceUntilDay: state.day + 365 * 2,
          score: -35,
        };
      }
    }
    delete state.wars[org.activeWarId];
  }

  const initBudget = computeMonthlyBudget(state, orgC);
  orgC.economy.monthlyIncome = initBudget.income;
  orgC.economy.monthlyExpense = initBudget.expense;

  org.active = false;
  org.foundedCountryId = org.orgId;
  org.activeWarId = null;
  org.inWarWithHostId = null;

  recomputeGlobalRanks(state);

  state.news.unshift({
    id: `n_founded_${state.day}`,
    day: state.day,
    dateStr: formatDayStr(state),
    category: 'politics',
    isHeadline: true,
    title: `Tarihi İlan: ${cleanName} Kuruldu!`,
    body: `${leader?.name || 'Lider'} önderliğindeki ${org.name}, zaferini ilan ederek ${capProv.name} başkentli yeni bir egemen devlet kurdu!`,
    countryId: org.orgId,
  });

  state.historyLog.push({
    day: state.day,
    dateStr: formatDayStr(state),
    eventTitle: `${cleanName} Devleti Kuruldu`,
    provinceCount: controlled.length,
    treasury: orgC.economy.treasury,
    stability: orgC.stability,
  });

  return {
    ok: true,
    msgTR: `${cleanName} resmen kuruldu! Artık tam yetkili bir devlet liderisin.`,
    msgEN: `${cleanName} has been officially founded! You are now a sovereign head of state.`,
  };
}
