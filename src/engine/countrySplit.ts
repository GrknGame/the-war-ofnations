import { ArmyUnit, Country, GameState, GovernmentType, Province } from '../types/game';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getExcludedPlayerLeaderNames,
  randomizePartiesOnPoliticalShift,
} from '../data/politicalParties';
import { generateRandomDNA } from '../visuals/portrait';
import { formatGameDate } from './dynasty';
import { isCoastalWatersProvince } from './military';
import { recomputeGlobalRanks } from './state';

export interface SplitCountryOptions {
  newCountryId: string;
  name: string;
  nameEN?: string;
  color: string;
  government: GovernmentType;
  religionId?: string;
  partyName?: string;
  leaderName?: string;
  leaderCharId?: string;
  sponsorId?: string;
  makeVassal?: boolean;
  targetRatio?: number; // 0.35 - 0.55 default 0.48
  preferredProvinces?: Province[];
  isCivilWarPeace?: boolean;
}

export interface SplitCountryResult {
  ok: boolean;
  msg: string;
  newCountryId?: string;
  transferredProvIds: number[];
  sourceRemainingIds: number[];
  newCapitalName?: string;
  sourceCapitalName?: string;
  armyTransferredCount: number;
  treasurySplit: { newTreasury: number; sourceTreasury: number };
}

function generateUniqueCurrencyCode(name: string, state: GameState, fallbackPrefix: string): string {
  const used = new Set(Object.values(state.countries).map((c) => c.currencyCode.toUpperCase()));
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  const base = (cleaned.slice(0, 3) || fallbackPrefix.slice(0, 3) || 'NWC').padEnd(3, 'X');
  if (!used.has(base)) return base;

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  for (let i = 0; i < letters.length; i++) {
    const candidate = base.slice(0, 2) + letters[i];
    if (!used.has(candidate)) return candidate;
  }
  return `N${String(state.day % 99).padStart(2, '0')}`;
}

function pickBestCapitalProvince(provs: Province[]): Province | undefined {
  if (provs.length === 0) return undefined;
  const cxAvg = provs.reduce((s, p) => s + p.cx, 0) / provs.length;
  const cyAvg = provs.reduce((s, p) => s + p.cy, 0) / provs.length;
  return [...provs].sort((a, b) => {
    const scoreA = (a.victoryPoints || 1) * 150000 + a.population - Math.hypot(a.cx - cxAvg, a.cy - cyAvg) * 500;
    const scoreB = (b.victoryPoints || 1) * 150000 + b.population - Math.hypot(b.cx - cxAvg, b.cy - cyAvg) * 500;
    return scoreB - scoreA;
  })[0];
}

function cloneEconomySplit(src: Country['economy'], ratio: number): { newEcon: Country['economy']; srcEcon: Country['economy'] } {
  const newTreas = Math.max(800, Math.round(src.treasury * ratio));
  const srcTreas = Math.max(0, src.treasury - newTreas);
  const newSec = Math.max(0, Math.round((src.secretTreasury || 0) * ratio));
  const srcSec = Math.max(0, (src.secretTreasury || 0) - newSec);
  const newDebt = Math.max(0, Math.round((src.debt || 0) * ratio));
  const srcDebt = Math.max(0, (src.debt || 0) - newDebt);

  const newRes = { ...src.resources };
  const srcRes = { ...src.resources };
  for (const k of Object.keys(src.resources) as Array<keyof typeof src.resources>) {
    const total = Math.max(0, src.resources[k] || 0);
    const give = Math.round(total * ratio);
    newRes[k] = give;
    srcRes[k] = Math.max(0, total - give);
  }

  const newChains = src.industrialChains
    ? {
        steel: Math.round(src.industrialChains.steel * ratio),
        machinery: Math.round(src.industrialChains.machinery * ratio),
        fuel: Math.round(src.industrialChains.fuel * ratio),
        chips: Math.round(src.industrialChains.chips * ratio),
        processedFood: Math.round(src.industrialChains.processedFood * ratio),
        armorHardware: Math.round(src.industrialChains.armorHardware * ratio),
      }
    : undefined;
  const srcChains = src.industrialChains
    ? {
        steel: Math.max(0, src.industrialChains.steel - (newChains?.steel || 0)),
        machinery: Math.max(0, src.industrialChains.machinery - (newChains?.machinery || 0)),
        fuel: Math.max(0, src.industrialChains.fuel - (newChains?.fuel || 0)),
        chips: Math.max(0, src.industrialChains.chips - (newChains?.chips || 0)),
        processedFood: Math.max(0, src.industrialChains.processedFood - (newChains?.processedFood || 0)),
        armorHardware: Math.max(0, src.industrialChains.armorHardware - (newChains?.armorHardware || 0)),
      }
    : undefined;

  const newEcon: Country['economy'] = {
    ...src,
    treasury: newTreas,
    secretTreasury: newSec,
    annualDiverted: 0,
    secretOil: 0,
    secretFood: 0,
    annualDivertedOil: 0,
    annualDivertedFood: 0,
    diversionScandals: 0,
    debt: newDebt,
    spending: { ...src.spending },
    resources: newRes,
    industrialChains: newChains,
    monthlyIncome: Math.max(400, Math.round((src.monthlyIncome || 1000) * ratio)),
    monthlyExpense: Math.max(300, Math.round((src.monthlyExpense || 800) * ratio)),
    printedMoneyThisYear: 0,
    tradeProfile: src.tradeProfile
      ? {
          ...src.tradeProfile,
          whitelistedPartnerIds: [...src.tradeProfile.whitelistedPartnerIds],
          hoardedCommodities: [...src.tradeProfile.hoardedCommodities],
          rationingCommodities: [...src.tradeProfile.rationingCommodities],
          revealedSecretsOf: [],
          fxReservesUsd: Math.round((src.tradeProfile.fxReservesUsd || 0) * ratio),
          unpaidDebtUsd: 0,
        }
      : undefined,
  };

  const srcEcon: Country['economy'] = {
    ...src,
    treasury: srcTreas,
    secretTreasury: srcSec,
    debt: srcDebt,
    resources: srcRes,
    industrialChains: srcChains,
    monthlyIncome: Math.max(400, Math.round((src.monthlyIncome || 1000) * (1 - ratio))),
    monthlyExpense: Math.max(300, Math.round((src.monthlyExpense || 800) * (1 - ratio))),
  };

  return { newEcon, srcEcon };
}

/**
 * Cleanly and deterministically splits a country into two geographically contiguous states
 * with distinct borders, capitals, treasuries, armies, currencies, and independent deep-cloned state.
 */
export function splitCountryContiguous(
  state: GameState,
  sourceCountryId: string,
  opts: SplitCountryOptions
): SplitCountryResult {
  const sourceC = state.countries[sourceCountryId];
  const allOwned = Object.values(state.provinces).filter((p) => p.owner === sourceCountryId);

  if (!sourceC) {
    return {
      ok: false,
      msg: 'Bölünecek ülke bulunamadı.',
      transferredProvIds: [],
      sourceRemainingIds: [],
      armyTransferredCount: 0,
      treasurySplit: { newTreasury: 0, sourceTreasury: 0 },
    };
  }

  if (allOwned.length < 2) {
    return {
      ok: false,
      msg: `${sourceC.nameTR} yalnızca ${allOwned.length} ile sahip olduğu için ikiye bölünemez.`,
      transferredProvIds: [],
      sourceRemainingIds: allOwned.map((p) => p.id),
      armyTransferredCount: 0,
      treasurySplit: { newTreasury: 0, sourceTreasury: sourceC.economy.treasury },
    };
  }

  const ownedSet = new Set(allOwned.map((p) => p.id));
  const targetRatio = Math.max(0.28, Math.min(0.55, opts.targetRatio ?? 0.48));
  const desiredSplitCount = Math.max(1, Math.min(allOwned.length - 1, Math.round(allOwned.length * targetRatio)));

  // 1. Select contiguous partition
  let splitProvs: Province[] = [];
  if (opts.preferredProvinces && opts.preferredProvinces.length > 0 && opts.preferredProvinces.length < allOwned.length) {
    const prefIds = new Set(opts.preferredProvinces.map((p) => p.id));
    splitProvs = allOwned.filter((p) => prefIds.has(p.id));
  }

  if (splitProvs.length === 0) {
    // Anchor seedA to source capital (so player/original state keeps historical capital cleanly),
    // seedB to the farthest province inside source territory, then grow balanced contiguous regions.
    const seedA = allOwned.find((p) => p.isCapital) || pickBestCapitalProvince(allOwned) || allOwned[0];
    const nonSeedA = allOwned.filter((p) => p.id !== seedA.id);
    const seedB = [...nonSeedA].sort(
      (a, b) => Math.hypot(b.cx - seedA.cx, b.cy - seedA.cy) - Math.hypot(a.cx - seedA.cx, a.cy - seedA.cy)
    )[0];

    const assignedB = new Set<number>([seedB.id]);
    const assignedA = new Set<number>([seedA.id]);
    const queueB: number[] = [...seedB.neighbors];
    const queueA: number[] = [...seedA.neighbors];

    const popValidNext = (q: number[], takenA: Set<number>, takenB: Set<number>): Province | null => {
      while (q.length > 0) {
        const nid = q.shift()!;
        if (!ownedSet.has(nid) || takenA.has(nid) || takenB.has(nid)) continue;
        const p = state.provinces[nid];
        if (p) return p;
      }
      return null;
    };

    while (assignedA.size + assignedB.size < allOwned.length) {
      const needMoreB = assignedB.size < desiredSplitCount;
      if (needMoreB) {
        const nextB = popValidNext(queueB, assignedA, assignedB);
        if (nextB) {
          assignedB.add(nextB.id);
          queueB.push(...nextB.neighbors);
          continue;
        }
      }
      const nextA = popValidNext(queueA, assignedA, assignedB);
      if (nextA) {
        assignedA.add(nextA.id);
        queueA.push(...nextA.neighbors);
        continue;
      }
      // Disconnected islands/enclaves: assign remaining provinces to whichever seed centroid is closer while respecting split cap
      const unassigned = allOwned.filter((p) => !assignedA.has(p.id) && !assignedB.has(p.id));
      if (unassigned.length === 0) break;
      unassigned.sort(
        (u, v) =>
          Math.hypot(u.cx - seedB.cx, u.cy - seedB.cy) - Math.hypot(v.cx - seedB.cx, v.cy - seedB.cy)
      );
      const pick = unassigned[0];
      if (assignedB.size < desiredSplitCount) {
        assignedB.add(pick.id);
        queueB.push(...pick.neighbors);
      } else {
        assignedA.add(pick.id);
        queueA.push(...pick.neighbors);
      }
    }

    splitProvs = allOwned.filter((p) => assignedB.has(p.id));
  }

  // Final safety clamp: never leave source with 0 provinces
  if (splitProvs.length >= allOwned.length) {
    splitProvs = splitProvs.slice(0, allOwned.length - 1);
  }
  const splitSet = new Set(splitProvs.map((p) => p.id));
  const sourceRemaining = allOwned.filter((p) => !splitSet.has(p.id));
  const shareRatio = Math.max(0.15, Math.min(0.85, splitProvs.length / allOwned.length));

  // 2. Pick distinct capitals for BOTH sides
  const newCapProv = pickBestCapitalProvince(splitProvs) || splitProvs[0];
  let sourceCapProv = sourceRemaining.find((p) => p.isCapital);
  if (!sourceCapProv) {
    sourceCapProv = pickBestCapitalProvince(sourceRemaining) || sourceRemaining[0];
  }

  // 3. Leader creation / assignment
  const newId = opts.newCountryId;
  const excludedLeaders = getExcludedPlayerLeaderNames(state);
  const existingRel = opts.leaderCharId ? state.characters[opts.leaderCharId] : undefined;
  let newLeaderId: string;
  let newLeaderName: string;

  if (existingRel && existingRel.isAlive) {
    existingRel.originCountryId = existingRel.originCountryId || existingRel.countryId || opts.sponsorId || sourceCountryId;
    existingRel.countryId = newId;
    existingRel.role = opts.makeVassal ? 'puppet_ruler' : 'leader';
    existingRel.opinionOfLeader = 95;
    newLeaderId = existingRel.id;
    newLeaderName = existingRel.name;
  } else {
    newLeaderName =
      opts.leaderName?.trim() ||
      generateRandomPartyLeaderName({
        countryId: newId,
        region: sourceC.region,
        civilizationId: sourceC.civilizationId,
        exclude: excludedLeaders,
      });
    newLeaderId = `LDR_${newId}`;
    state.characters[newLeaderId] = {
      id: newLeaderId,
      name: newLeaderName,
      age: 44,
      isAlive: true,
      role: opts.makeVassal ? 'puppet_ruler' : 'leader',
      countryId: newId,
      originCountryId: opts.sponsorId,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: [opts.government === 'military_dict' ? 'old_general' : 'master_diplomat'],
      stats: { management: 28, admin: 27, military: 30, finance: 26, diplomacy: 30, intrigue: 26 },
      ambition: 34,
      opinionOfLeader: 90,
      memories: {},
      dna: generateRandomDNA('male', opts.government === 'military_dict' ? 'military' : 'suit'),
    };
  }

  // 4. Parties, currency, economy, research deep clone
  const cleanName = opts.name.trim() || `Doğu ${sourceC.nameTR}`;
  const cleanNameEN = (opts.nameEN || cleanName).trim();
  const chosenParty =
    opts.partyName?.trim() ||
    generateRandomPartyName({
      kind: 'split',
      government: opts.government,
      exclude: [sourceC.partyName, ...sourceC.parties.map((p) => p.name)],
    });

  const newParties = randomizePartiesOnPoliticalShift({
    countryId: newId,
    government: opts.government,
    kind: 'split',
    rulingPartyName: chosenParty,
    rulingLeaderName: newLeaderName,
    isPlayerCreatedRuling: Boolean(opts.partyName?.trim() || opts.leaderName?.trim() || existingRel),
    region: sourceC.region,
    civilizationId: sourceC.civilizationId,
    excludeLeaderNames: excludedLeaders,
    preservePlayerCreatedParties: false,
  });

  const { newEcon, srcEcon } = cloneEconomySplit(sourceC.economy, shareRatio);
  sourceC.economy = srcEcon;

  const newCurrCode = generateUniqueCurrencyCode(cleanName, state, newId);
  const newUsdRate = Math.max(0.2, +(sourceC.usdRate * (0.96 + Math.random() * 0.08)).toFixed(sourceC.usdRate < 5 ? 2 : 1));

  // Build neutral relations (do NOT inherit sourceC's active wars!)
  const newRelations: Country['relations'] = {
    [sourceCountryId]: {
      score: -80,
      atWar: false,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      embargo: true,
      casusBelliUntilDay: 0,
      truceUntilDay: state.day + 365 * 3,
      lastEnvoyDay: state.day,
    },
  };
  sourceC.relations[newId] = { ...newRelations[sourceCountryId] };

  if (opts.sponsorId && state.countries[opts.sponsorId] && opts.sponsorId !== sourceCountryId) {
    const sponsorRel = {
      score: 94,
      atWar: false,
      allianceUntilDay: state.day + 3650,
      nonAggressionUntilDay: state.day + 3650,
      militaryAccess: true,
      embargo: false,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: state.day,
    };
    newRelations[opts.sponsorId] = sponsorRel;
    state.countries[opts.sponsorId].relations[newId] = { ...sponsorRel };
  }

  const newFactions = sourceC.factions.map((f, idx) => ({
    ...f,
    id: `FAC_${newId}_${idx}`,
    strongholdProvinces: [splitProvs[idx % splitProvs.length].id],
    loyalty: 65,
    power: Math.min(45, f.power),
    betrayalWarningDays: undefined,
  }));

  const newPop = Math.max(100000, splitProvs.reduce((s, p) => s + p.population, 0));
  const remPop = Math.max(100000, sourceRemaining.reduce((s, p) => s + p.population, 0));
  const newArea = Math.max(1000, Math.round(sourceC.areaKm2 * shareRatio));
  const remArea = Math.max(1000, sourceC.areaKm2 - newArea);

  const deepTechStates = sourceC.researchSystem?.techStates
    ? Object.fromEntries(
        Object.entries(sourceC.researchSystem.techStates).map(([k, v]) => [k, { ...v }])
      )
    : {};

  const newCountry: Country = {
    ...sourceC,
    id: newId,
    iso2: newId.slice(0, 2).toUpperCase(),
    nameTR: cleanName,
    nameEN: cleanNameEN,
    customName: undefined,
    capital: newCapProv.name,
    population: newPop,
    areaKm2: newArea,
    currencyCode: newCurrCode,
    currencyName: `${cleanName} Lirası`,
    usdRate: newUsdRate,
    baseUsdRate: newUsdRate,
    color: opts.color || '#14b8a6',
    peopleId: sourceC.peopleId,
    government: opts.government,
    govLockedUntilDay: state.day + 365 * 2,
    religionId: opts.religionId || sourceC.religionId,
    leaderId: newLeaderId,
    regentId: null,
    isPlayer: false,
    isExileMode: false,
    isOppositionMode: false,
    vassalOf: opts.makeVassal && opts.sponsorId ? opts.sponsorId : null,
    stability: 64,
    legitimacy: 72,
    unrest: 10,
    warExhaustion: 0,
    completedTechs: [...sourceC.completedTechs],
    activeTechId: null,
    techProgress: 0,
    initialProvinceCount: splitProvs.length,
    basePowerScore: sourceC.basePowerScore ? Math.max(120, Math.round(sourceC.basePowerScore * shareRatio)) : undefined,
    partyName: chosenParty,
    parties: newParties,
    factions: newFactions,
    cabinet: { ...sourceC.cabinet, marshalId: null, clericId: null, economistId: null },
    economy: newEcon,
    relations: newRelations,
    sanctionedBy: [],
    activeEnvoyTargets: [],
    diplomaticIncidents: [],
    historicalMemory: [],
    warPlans: [],
    weaponDesigns: (sourceC.weaponDesigns || []).map((w) => ({ ...w })),
    researchSystem: sourceC.researchSystem
      ? {
          institutions: { ...sourceC.researchSystem.institutions },
          scientists: [],
          techStates: deepTechStates,
          budgetMix: { ...sourceC.researchSystem.budgetMix },
          security: {
            ...sourceC.researchSystem.security,
            jointAgreements: [],
            stolenTechIds: [],
            licensedTechIds: [...sourceC.researchSystem.security.licensedTechIds],
            activeEvents: [],
          },
          versaillesArmsCap: false,
        }
      : undefined,
  };

  state.countries[newId] = newCountry;

  // 5. Commit province ownership, occupation cleanup & capital flags
  for (const p of splitProvs) {
    p.owner = newId;
    p.occupiedBy = null;
    p.occupationProgress = 0;
    p.occupyingArmyId = null;
    p.loyalty = Math.max(68, p.loyalty);
    p.isCapital = p.id === newCapProv.id;
  }

  for (const p of sourceRemaining) {
    p.isCapital = p.id === sourceCapProv.id;
  }
  sourceC.capital = sourceCapProv.name;
  sourceC.population = remPop;
  sourceC.areaKm2 = remArea;

  // 6. Transfer / divide armies cleanly
  let armyTransferredCount = 0;
  const sourceArmies = Object.values(state.armies).filter((a) => a.ownerId === sourceCountryId);
  for (const a of sourceArmies) {
    if (splitSet.has(a.provinceId)) {
      a.ownerId = newId;
      a.targetProvinceId = null;
      a.destinationProvinceId = null;
      a.routeQueue = [];
      a.inBattleId = null;
      armyTransferredCount++;
    }
  }
  // Ensure new state has at least proportional army forces if none happened to stand on transferred provinces
  if (armyTransferredCount === 0 && sourceArmies.length >= 2) {
    const wantArmies = Math.max(1, Math.floor(sourceArmies.length * shareRatio));
    const coastalSplit = splitProvs.find((p) => isCoastalWatersProvince(p));
    for (const a of sourceArmies) {
      if (armyTransferredCount >= wantArmies) break;
      const isNaval = a.unitType === 'navy' || a.unitType === 'carrier' || a.unitType.startsWith('naval_transport_');
      if (isNaval && !coastalSplit) continue;
      a.ownerId = newId;
      a.provinceId = isNaval && coastalSplit ? coastalSplit.id : newCapProv.id;
      a.targetProvinceId = null;
      a.destinationProvinceId = null;
      a.routeQueue = [];
      a.inBattleId = null;
      armyTransferredCount++;
    }
  }
  // Guarantee at least 1 garrison division in new capital if split army count is still 0
  if (armyTransferredCount === 0) {
    const aid = `ARMY_SPLIT_${newId}_${state.day}`;
    const garrison: ArmyUnit = {
      id: aid,
      name: `${newCapProv.name} Muhafız Tümeni`,
      ownerId: newId,
      provinceId: newCapProv.id,
      targetProvinceId: null,
      destinationProvinceId: null,
      routeQueue: [],
      orderType: 'defend',
      moveProgress: 0,
      stance: 'defend',
      unitType: 'infantry',
      manpower: 10000,
      morale: 82,
      supply: 100,
      equipment: 95,
      training: 70,
      generalId: null,
    };
    state.armies[aid] = garrison;
    armyTransferredCount = 1;
  }

  // Ensure player assignment never points to a dead/empty side
  if (sourceCountryId === state.playerCountryId) {
    sourceC.isPlayer = true;
    newCountry.isPlayer = false;
  }

  recomputeGlobalRanks(state);

  // Diagnostic console log for verification
  console.log('[COUNTRY_SPLIT]', {
    sourceCountryId,
    sourceName: sourceC.nameTR,
    sourceRemainingCount: sourceRemaining.length,
    sourceCapital: sourceCapProv.name,
    newCountryId: newId,
    newCountryName: newCountry.nameTR,
    newColor: newCountry.color,
    newCurrency: newCountry.currencyCode,
    newCapital: newCapProv.name,
    transferredProvinceCount: splitProvs.length,
    transferredProvinceIds: splitProvs.map((p) => p.id),
    armyTransferredCount,
    treasurySplit: { newTreasury: newEcon.treasury, sourceTreasury: srcEcon.treasury },
    day: state.day,
    date: formatGameDate(state),
  });

  return {
    ok: true,
    msg: `${sourceC.nameTR} ikiye bölündü ve ${cleanName} (${newCapProv.name}) kuruldu.`,
    newCountryId: newId,
    transferredProvIds: splitProvs.map((p) => p.id),
    sourceRemainingIds: sourceRemaining.map((p) => p.id),
    newCapitalName: newCapProv.name,
    sourceCapitalName: sourceCapProv.name,
    armyTransferredCount,
    treasurySplit: { newTreasury: newEcon.treasury, sourceTreasury: srcEcon.treasury },
  };
}
