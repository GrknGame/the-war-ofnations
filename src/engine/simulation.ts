import { ArmedGroupActivityLevel, EventFrequency, GameState, NewsItem, UnitType, WarJustificationId } from '../types/game';
import { formatGameDate, processDynastyYearly } from './dynasty';
import { constructBuilding, processEconomyMonthly } from './economy';
import { processConstructionDaily } from './construction';
import { processDecisionEventsDaily } from './decisionEvents';
import { processLeaderDialoguesDaily } from './leaderDialogues';
import { processIntelFogPeriodic } from './intelFog';
import {
  createPlayerFaction,
  fundForeignFaction,
  launchForeignFactionCivilWar,
  processPoliticsDaily,
  settleSponsoredCivilWarPartition,
} from './politics';
import {
  applyPeaceTreaty,
  computeWarFrontlines,
  evaluatePeaceOffer,
  getProvinceController,
  isCoastalWatersProvince,
  orderArmyMove,
  processMilitaryDaily,
  processRecruitmentQueueDaily,
  recruitUnit,
  runPlayerAutoArmies,
  UNIT_COSTS,
} from './military';
import { processIntriguesDaily } from './intrigue';
import {
  createCoalition,
  declareWar,
  joinCoalition,
  launchCoalitionWar,
  processDiplomacyDaily,
} from './diplomacy';
import { recomputeGlobalRanks } from './state';
import { getVisibleTechCatalog, startAdvancedTechResearch } from './researchAdvanced';
import { processHydrologyDaily } from '../data/worldWaterAndDams';
import {
  processCabinetRivalryMonthly,
  processPolicyDecisionsDaily,
  processStateSecretsDaily,
  updateSocialClassesMonthly,
} from './governance';
import { processStockMarketMonthly } from './industrialEconomy';
import {
  generateAiAgreementProposals,
  processAgreementsMonthly,
  processAiOpenAgreementsMonthly,
  processWorldMarketAndTradeMonthly,
} from './internationalTrade';
import {
  processWaterAndStraitsMonthly,
  runAiWaterAndStraitDecisions,
} from './waterControl';
import {
  generateAiArmsOffers,
  replenishWeaponInventoriesMonthly,
} from './warfareAdvanced';
import {
  process1920IndependenceMilestones,
  processDisastersDaily,
  processEraSpecificEventsMonthly,
  processMigrationMonthly,
  processProvinceDemographicsMonthly,
  processWorldCouncilMonthly,
} from './worldSystems';
import { processLeaderLifeMonthly } from './modernLeaderLife';
import { processArmedGroupsMonthly, runOrgTick } from './armedGroups';
import { generateRandomDNA } from '../visuals/portrait';
import {
  processCorruptionMonthly,
  processIntelAutoBudgetMonthly,
  processMilitaryPayAndCoupMonthly,
  processOppositionCampaignMonthly,
} from './statecraftEnhancements';
import {
  ensurePartyAlliances,
  processDamProjectsMonthly,
  processMunicipalitiesMonthly,
} from './municipalitiesAndAlliances';
import {
  processAiStateOrgsAndWarJoinsMonthly,
  processExternalLoansMonthly,
  processRandomDroughtMonthly,
} from './globalBankingAndGovernance';
import { processWeakStateOrgAidRequestsMonthly } from './orgAidAndPacts';
import { processLeaderMeetingsDaily } from './leaderMeetings';
import { processStatelessOrgDaily } from './statelessOrg';
import { measureSync, recordPerfSample } from '../utils/perfMonitor';

export function advanceGameDay(
  prevState: GameState,
  opts?: { armedGroupActivity?: ArmedGroupActivityLevel; eventFrequency?: EventFrequency }
): GameState {
  const tickStart = performance.now();
  // Shallow-copy top-level + clone mutable collections cleanly
  const state: GameState = {
    ...prevState,
    day: prevState.day + 1,
    countries: { ...prevState.countries },
    provinces: { ...prevState.provinces },
    characters: { ...prevState.characters },
    armies: { ...prevState.armies },
    wars: { ...prevState.wars },
    coalitions: (prevState.coalitions || []).map((co) => ({ ...co, memberIds: [...co.memberIds] })),
    battles: Object.fromEntries(
      Object.entries(prevState.battles || {}).map(([id, b]) => [
        id,
        {
          ...b,
          attackerArmyIds: [...b.attackerArmyIds],
          defenderArmyIds: [...b.defenderArmyIds],
          dailyLog: b.dailyLog ? [...b.dailyLog] : [],
        },
      ])
    ),
    recentBattleOutcomes: [...(prevState.recentBattleOutcomes || [])],
    contracts: [...prevState.contracts],
    ultimatums: [...prevState.ultimatums],
    intrigues: [...prevState.intrigues],
    navalWarnings: (prevState.navalWarnings || []).map((w) => ({ ...w })),
    news: [...prevState.news],
    companies: (prevState.companies || []).map((c) => ({ ...c, foreignBranches: c.foreignBranches ? c.foreignBranches.map((fb) => ({ ...fb })) : undefined })),
    armsContracts: (prevState.armsContracts || []).map((ac) => ({ ...ac })),
    incomingArmsOffers: (prevState.incomingArmsOffers || []).map((ao) => ({ ...ao })),
    agreements: (prevState.agreements || []).map((ag) => ({ ...ag })),
    agreementProposals: (prevState.agreementProposals || []).map((ap) => ({ ...ap })),
    agreementHistory: (prevState.agreementHistory || []).map((ah) => ({ ...ah })),
    damStates: prevState.damStates
      ? Object.fromEntries(Object.entries(prevState.damStates).map(([k, v]) => [k, { ...v }]))
      : undefined,
    straitStates: prevState.straitStates
      ? (Object.fromEntries(
          Object.entries(prevState.straitStates).map(([k, v]) => [k, { ...v, controllerIds: [...v.controllerIds] }])
        ) as GameState['straitStates'])
      : undefined,
    worldMarket: prevState.worldMarket
      ? {
          prices: { ...prevState.worldMarket.prices },
          prevPrices: { ...prevState.worldMarket.prevPrices },
          demandIndex: { ...prevState.worldMarket.demandIndex },
          supplyIndex: { ...prevState.worldMarket.supplyIndex },
          activeShocks: prevState.worldMarket.activeShocks.map((s) => ({ ...s })),
        }
      : undefined,
    tradeRoutes: prevState.tradeRoutes ? prevState.tradeRoutes.map((r) => ({ ...r })) : undefined,
    sectorEmbargoes: prevState.sectorEmbargoes
      ? prevState.sectorEmbargoes.map((e) => ({
          ...e,
          allySupporters: [...e.allySupporters],
          detectedBypassVia: [...e.detectedBypassVia],
        }))
      : undefined,
    activeDisasters: (prevState.activeDisasters || []).map((d) => ({ ...d })),
    migrationWaves: [...(prevState.migrationWaves || [])],
    globalSupplyHealth: prevState.globalSupplyHealth ? { ...prevState.globalSupplyHealth } : undefined,
    canalStates: prevState.canalStates
      ? Object.fromEntries(Object.entries(prevState.canalStates).map(([k, v]) => [k, { ...v }]))
      : undefined,
    lakeHealth: prevState.lakeHealth
      ? Object.fromEntries(Object.entries(prevState.lakeHealth).map(([k, v]) => [k, { ...v }]))
      : undefined,
    worldCouncil: prevState.worldCouncil
      ? {
          resolutions: prevState.worldCouncil.resolutions.map((r) => ({ ...r, yesVotes: [...r.yesVotes], noVotes: [...r.noVotes], abstainVotes: [...r.abstainVotes] })),
          diplomaticInfluence: { ...prevState.worldCouncil.diplomaticInfluence },
          permanentMemberIds: prevState.worldCouncil.permanentMemberIds ? [...prevState.worldCouncil.permanentMemberIds] : undefined,
          termMemberIds: prevState.worldCouncil.termMemberIds ? [...prevState.worldCouncil.termMemberIds] : undefined,
          nextElectionDay: prevState.worldCouncil.nextElectionDay,
          campaignBoosts: prevState.worldCouncil.campaignBoosts ? { ...prevState.worldCouncil.campaignBoosts } : undefined,
          playerVoteHistory: prevState.worldCouncil.playerVoteHistory ? prevState.worldCouncil.playerVoteHistory.map((h) => ({ ...h })) : undefined,
          activePeacekeepingWarIds: prevState.worldCouncil.activePeacekeepingWarIds ? [...prevState.worldCouncil.activePeacekeepingWarIds] : undefined,
        }
      : undefined,
    armedGroups: prevState.armedGroups
      ? Object.fromEntries(
          Object.entries(prevState.armedGroups).map(([k, g]) => [
            k,
            {
              ...g,
              regions: [...g.regions],
              primaryCountryIds: [...g.primaryCountryIds],
              incomeSources: [...g.incomeSources],
              sponsorStateIds: [...g.sponsorStateIds],
              hostileStateIds: [...g.hostileStateIds],
              allyGroupIds: [...g.allyGroupIds],
              rivalGroupIds: [...g.rivalGroupIds],
              leader: { ...g.leader, traits: { ...g.leader.traits } },
              formerLeaders: g.formerLeaders.map((fl) => ({ ...fl, traits: { ...fl.traits } })),
              provinceInfluence: { ...g.provinceInfluence },
              actionHistory: g.actionHistory.map((ah) => ({ ...ah })),
            },
          ])
        )
      : undefined,
    armedGroupAttackMarkers: (prevState.armedGroupAttackMarkers || []).map((m) => ({ ...m })),
    statelessOrg: prevState.statelessOrg
      ? {
          ...prevState.statelessOrg,
          baseProvinceIds: [...(prevState.statelessOrg.baseProvinceIds || [])],
          baseDetails: prevState.statelessOrg.baseDetails
            ? Object.fromEntries(
                Object.entries(prevState.statelessOrg.baseDetails).map(([k, v]) => [k, { ...v }])
              )
            : undefined,
          equipmentStock: prevState.statelessOrg.equipmentStock
            ? { ...prevState.statelessOrg.equipmentStock }
            : undefined,
          edicts: prevState.statelessOrg.edicts ? { ...prevState.statelessOrg.edicts } : undefined,
          lastOutreachDay: prevState.statelessOrg.lastOutreachDay
            ? { ...prevState.statelessOrg.lastOutreachDay }
            : undefined,
          orgRelations: prevState.statelessOrg.orgRelations
            ? Object.fromEntries(
                Object.entries(prevState.statelessOrg.orgRelations).map(([k, v]) => [k, { ...v }])
              )
            : undefined,
          smugglingRoutes: prevState.statelessOrg.smugglingRoutes
            ? prevState.statelessOrg.smugglingRoutes.map((r) => ({ ...r }))
            : undefined,
          lastCovertDay: prevState.statelessOrg.lastCovertDay
            ? { ...prevState.statelessOrg.lastCovertDay }
            : undefined,
          ledgerHistory: prevState.statelessOrg.ledgerHistory
            ? prevState.statelessOrg.ledgerHistory.map((h) => ({ ...h }))
            : undefined,
          lastLedger: prevState.statelessOrg.lastLedger
            ? {
                ...prevState.statelessOrg.lastLedger,
                income: { ...prevState.statelessOrg.lastLedger.income },
                expense: { ...prevState.statelessOrg.lastLedger.expense },
              }
            : undefined,
          actionLog: [...prevState.statelessOrg.actionLog],
        }
      : undefined,
    countryIntelOnGroups: prevState.countryIntelOnGroups
      ? Object.fromEntries(Object.entries(prevState.countryIntelOnGroups).map(([k, v]) => [k, { ...v }]))
      : undefined,
    weakStateAidRequests: (prevState.weakStateAidRequests || []).map((r) => ({ ...r })),
    oppositionOrgPacts: (prevState.oppositionOrgPacts || []).map((p) => ({ ...p })),
    pendingLeaderMeetings: (prevState.pendingLeaderMeetings || []).map((m) => ({ ...m })),
    historyLog: [...prevState.historyLog],
    customEvents: prevState.customEvents.map((e) => ({ ...e })),
    constructionQueue: (prevState.constructionQueue || []).map((q) => ({ ...q })),
    recruitmentQueue: (prevState.recruitmentQueue || []).map((q) => ({ ...q })),
    aidShipments: (prevState.aidShipments || []).map((s) => ({ ...s })),
    humanitarianPoints: prevState.humanitarianPoints ? { ...prevState.humanitarianPoints } : {},
    humanitarianAgencies: prevState.humanitarianAgencies
      ? prevState.humanitarianAgencies.map((a) => ({ ...a }))
      : undefined,
    pendingAidApprovals: prevState.pendingAidApprovals
      ? prevState.pendingAidApprovals.map((p) => ({ ...p }))
      : undefined,
    intelFog: prevState.intelFog ? { ...prevState.intelFog } : {},
    delayedEventEffects: (prevState.delayedEventEffects || []).map((d) => ({ ...d })),
    decisionHistory: (prevState.decisionHistory || []).map((dh) => ({ ...dh })),
    queuedDecisionEventIds: prevState.queuedDecisionEventIds ? [...prevState.queuedDecisionEventIds] : [],
    goldPriceHistory: prevState.goldPriceHistory ? [...prevState.goldPriceHistory] : undefined,
    pendingModals: {
      ...prevState.pendingModals,
      policyDecision: prevState.pendingModals.policyDecision
        ? {
            ...prevState.pendingModals.policyDecision,
            options: prevState.pendingModals.policyDecision.options.map((o) => ({ ...o })),
          }
        : undefined,
    },
  };

  const dailyNews: NewsItem[] = [];
  const dateStr = formatGameDate(state);

  // 1. Daily Province Assimilation, Religious Conversion & Unrest decay
  measureSync('tick', 'provincesDailyLoop', () => {
    for (const p of Object.values(state.provinces)) {
      const ownerC = state.countries[p.owner];
      if (!ownerC) continue;
      if (p.isAssimilating && p.assimilation < 100) {
        p.assimilation = Math.min(100, +(p.assimilation + 0.5).toFixed(1));
        if (p.assimilation >= 100) p.isAssimilating = false;
      }
      if (p.isConvertingReligion && p.religionId !== ownerC.religionId) {
        if (Math.random() < 0.04) {
          p.religionId = ownerC.religionId;
          p.isConvertingReligion = false;
        }
      }
      if (p.loyalty < 85 && !p.unrest && !p.occupiedBy) {
        p.loyalty = Math.min(85, p.loyalty + 0.05);
      }
    }
  });

  // 2. Military Movement, Supply Lines, Recruitment Queue & Combat
  dailyNews.push(...measureSync('tick', 'processRecruitmentQueueDaily', () => processRecruitmentQueueDaily(state)));
  dailyNews.push(...measureSync('tick', 'processMilitaryDaily', () => processMilitaryDaily(state)));

  // 3. Politics, Elections, Factions Betrayal & Coups
  dailyNews.push(...measureSync('tick', 'processPoliticsDaily', () => processPoliticsDaily(state)));

  // 4. Intrigues & Counter-Intelligence
  dailyNews.push(...measureSync('tick', 'processIntriguesDaily', () => processIntriguesDaily(state)));

  // 4b. Ongoing Diplomatic Missions & Incident Decay
  measureSync('tick', 'processDiplomacyDaily', () => processDiplomacyDaily(state));

  // 4c. State Secrets exposure checks & Periodic 6-Month / Random Policy Decisions & Disasters
  const isOrgModeActive = Boolean(state.statelessOrg?.active);
  const playerCountryForGov = state.countries[state.playerCountryId];
  if (playerCountryForGov && !isOrgModeActive) {
    dailyNews.push(
      ...measureSync('tick', 'processStateSecretsAndPolicy', () => {
        const sNews = processStateSecretsDaily(state, playerCountryForGov);
        processPolicyDecisionsDaily(state, playerCountryForGov);
        return sNews;
      })
    );
  }
  if (!isOrgModeActive) {
    dailyNews.push(...measureSync('tick', 'processDisastersDaily', () => processDisastersDaily(state)));
  }
  dailyNews.push(...measureSync('tick', 'processConstructionDaily', () => processConstructionDaily(state)));
  dailyNews.push(
    ...measureSync('tick', 'processDecisionEventsDaily', () =>
      processDecisionEventsDaily(state, opts?.eventFrequency || 'normal')
    )
  );
  if (!isOrgModeActive) {
    dailyNews.push(
      ...measureSync('tick', 'processLeaderDialoguesDaily', () =>
        processLeaderDialoguesDaily(state, opts?.eventFrequency || 'normal')
      )
    );
  }
  if (state.day % 10 === 0) {
    measureSync('tick', 'processIntelFogPeriodic', () => processIntelFogPeriodic(state));
  }
  measureSync('tick', 'processHydrologyDaily', () => processHydrologyDaily(state));
  dailyNews.push(
    ...measureSync('tick', 'runOrgTick', () =>
      runOrgTick(state, opts?.armedGroupActivity || 'normal')
    )
  );

  // 5. Ultimatum 30-day deadlines
  const activeUlts = [];
  for (const u of state.ultimatums) {
    if (state.day >= u.deadlineDay) {
      declareWar(state, u.fromCountryId, u.toCountryId, 'border_dispute');
    } else {
      activeUlts.push(u);
    }
  }
  state.ultimatums = activeUlts;

  // 6. Custom Scenario Event Triggers
  for (const ev of state.customEvents) {
    if (ev.triggered) continue;
    const prov = state.provinces[ev.triggerProvinceId];
    if (prov && prov.owner === ev.triggerOwnerId) {
      ev.triggered = true;
      if (ev.actionType === 'declare_war') {
        declareWar(state, ev.actorCountryId, ev.targetCountryId, 'territory_claim');
      } else if (ev.actionType === 'grant_aid') {
        const tc = state.countries[ev.targetCountryId];
        if (tc) tc.economy.treasury += 25000;
      } else if (ev.actionType === 'spawn_rebellion') {
        prov.unrest = 65;
        prov.loyalty = 15;
      }
      dailyNews.push({
        id: `n_cev_${state.day}_${ev.id}`,
        day: state.day,
        dateStr,
        category: 'politics',
        title: `Tarihi Olay Tetiklendi: ${ev.name}`,
        body: `${prov.name} kontrol değişimi senaryo olayını harekete geçirdi.`,
      });
    }
  }

  // 6b. Smart AI Tactical Decisions every 3 days for active wars + player autonomous armies every 2 days
  if (state.day % 2 === 0) {
    measureSync('tick', 'runPlayerAutoArmies', () => runPlayerAutoArmies(state));
  }
  if (state.day % 3 === 0 && Object.keys(state.wars).length > 0) {
    measureSync('tick', 'runAiWartimeTactics', () => runAiWartimeTactics(state));
  }
  dailyNews.push(...processLeaderMeetingsDaily(state));

  // 7. Monthly Tick (every 30 days)
  if (state.day % 30 === 0) {
    const monthlyStart = performance.now();
    dailyNews.push(...measureSync('tick', 'processStockMarketMonthly', () => processStockMarketMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processWorldMarketAndTradeMonthly', () => processWorldMarketAndTradeMonthly(state)));
    measureSync('tick', 'processWaterAndStraitsMonthly', () => processWaterAndStraitsMonthly(state));
    measureSync('tick', 'runAiWaterAndStraitDecisions', () => runAiWaterAndStraitDecisions(state));
    dailyNews.push(...measureSync('tick', 'processAgreementsMonthly', () => processAgreementsMonthly(state)));
    measureSync('tick', 'generateAiAgreementProposals', () => generateAiAgreementProposals(state));
    measureSync('tick', 'processAiOpenAgreementsMonthly', () => processAiOpenAgreementsMonthly(state));
    measureSync('tick', 'replenishWeaponInventoriesMonthly', () => replenishWeaponInventoriesMonthly(state));
    measureSync('tick', 'generateAiArmsOffers', () => generateAiArmsOffers(state));
    dailyNews.push(...measureSync('tick', 'processEconomyMonthly', () => processEconomyMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processExternalLoansMonthly', () => processExternalLoansMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processWorldCouncilMonthly', () => processWorldCouncilMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processMigrationMonthly', () => processMigrationMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processEraSpecificEventsMonthly', () => processEraSpecificEventsMonthly(state)));
    dailyNews.push(...measureSync('tick', 'process1920IndependenceMilestones', () => process1920IndependenceMilestones(state)));
    measureSync('tick', 'monthlyCountriesGovernanceAndLife', () => {
      const mProvsByOwner = new Map<string, (typeof state.provinces)[number][]>();
      let anyUpstreamDamCutoff = false;
      for (const p of Object.values(state.provinces)) {
        let arr = mProvsByOwner.get(p.owner);
        if (!arr) {
          arr = [];
          mProvsByOwner.set(p.owner, arr);
        }
        arr.push(p);
        if (
          !anyUpstreamDamCutoff &&
          state.countries[p.owner]?.damCutoffActive &&
          (p.riverRole?.endsWith('_up') || p.riverRole?.endsWith('_upstream') || (p.buildings?.dam || 0) > 0)
        ) {
          anyUpstreamDamCutoff = true;
        }
      }
      const mArmiesByOwner = new Map<string, (typeof state.armies)[string][]>();
      for (const a of Object.values(state.armies)) {
        let arr = mArmiesByOwner.get(a.ownerId);
        if (!arr) {
          arr = [];
          mArmiesByOwner.set(a.ownerId, arr);
        }
        arr.push(a);
      }
      const mWarringIds = new Set<string>();
      for (const w of Object.values(state.wars)) {
        for (const id of w.attackers) mWarringIds.add(id);
        for (const id of w.defenders) mWarringIds.add(id);
      }
      for (const country of Object.values(state.countries)) {
        if (country.isExileMode || country.isStatelessOrg) continue;
        const cProvs = mProvsByOwner.get(country.id) || [];
        const cArmies = mArmiesByOwner.get(country.id) || [];
        updateSocialClassesMonthly(state, country, cProvs, anyUpstreamDamCutoff);
        dailyNews.push(...processCabinetRivalryMonthly(state, country));
        dailyNews.push(...processLeaderLifeMonthly(state, country));
        dailyNews.push(...processCorruptionMonthly(state, country));
        dailyNews.push(...processMilitaryPayAndCoupMonthly(state, country, cArmies, mWarringIds.has(country.id)));
        dailyNews.push(...processIntelAutoBudgetMonthly(state, country));
        dailyNews.push(...processOppositionCampaignMonthly(state, country));
        ensurePartyAlliances(country);
        dailyNews.push(...processMunicipalitiesMonthly(state, country, cProvs));
        dailyNews.push(...processDamProjectsMonthly(state, country));
      }
    });
    dailyNews.push(...measureSync('tick', 'processWeakStateOrgAidRequestsMonthly', () => processWeakStateOrgAidRequestsMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processArmedGroupsMonthly', () => processArmedGroupsMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processAiStateOrgsAndWarJoinsMonthly', () => processAiStateOrgsAndWarJoinsMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processRandomDroughtMonthly', () => processRandomDroughtMonthly(state)));
    dailyNews.push(...measureSync('tick', 'processAiCoupsAndCivilWarsMonthly', () => processAiCoupsAndCivilWarsMonthly(state)));
    measureSync('tick', 'processProvinceDemographicsMonthly', () => processProvinceDemographicsMonthly(state));
    measureSync('tick', 'runAiMonthlyDecisions', () => runAiMonthlyDecisions(state));
    measureSync('tick', 'recomputeGlobalRanks', () => recomputeGlobalRanks(state));
    recordPerfSample('tick', 'monthlyTick.total', performance.now() - monthlyStart);

    // Global Crisis check (every ~18 months)
    if (state.activeCrisis && state.day >= state.activeCrisis.expiresDay) {
      state.activeCrisis = null;
      state.globalOilPrice = 78;
      state.globalFoodPrice = 28;
    } else if (!state.activeCrisis && state.day % 540 === 0) {
      const crises = [
        { id: 'oil_shock', nameTR: 'Küresel Petrol & Enerji Şoku', nameEN: 'Global Energy Shock', oil: 148, food: 35 },
        { id: 'food_crisis', nameTR: 'Küresel Tahıl & Gıda Krizi', nameEN: 'Global Grain & Food Crisis', oil: 88, food: 68 },
        { id: 'depression', nameTR: 'Büyük Küresel Borsa Buhranı', nameEN: 'Global Financial Depression', oil: 62, food: 34 },
      ];
      const pick = crises[Math.floor(Math.random() * crises.length)];
      state.activeCrisis = {
        id: pick.id,
        nameTR: pick.nameTR,
        nameEN: pick.nameEN,
        expiresDay: state.day + 180,
      };
      state.globalOilPrice = pick.oil;
      state.globalFoodPrice = pick.food;
      dailyNews.push({
        id: `n_gcrisis_${state.day}`,
        day: state.day,
        dateStr,
        category: 'crisis',
        title: `KÜRESEL KRİZ: ${pick.nameTR}`,
        body: `Dünya piyasalarında emtia ve enerji fiyatları sert dalgalanıyor (6 ay sürecek).`,
      });
    }

    // Record player history snapshot every 60 days
    if (state.day % 60 === 0) {
      const pc = state.countries[state.playerCountryId];
      const pCount = Object.values(state.provinces).filter((p) => p.owner === state.playerCountryId).length;
      if (pc) {
        state.historyLog.push({
          day: state.day,
          dateStr,
          provinceCount: pCount,
          treasury: pc.economy.treasury,
          stability: Math.round(pc.stability),
        });
        if (state.historyLog.length > 120) state.historyLog = state.historyLog.slice(-120);
      }
    }
  }

  // Keep stateless org ledger authoritative after all monthly country ticks
  if (state.statelessOrg?.active) {
    processStatelessOrgDaily(state);
  }

  // 8. Yearly Tick (every 365 days) -> Dynasty aging, graduation, succession!
  if (state.day % 365 === 0) {
    dailyNews.push(...measureSync('tick', 'processDynastyYearly', () => processDynastyYearly(state)));
  }

  if (dailyNews.length > 0) {
    state.news = [...dailyNews, ...state.news].slice(0, 60);
  }

  recordPerfSample('tick', 'advanceGameDay.total', performance.now() - tickStart);
  return state;
}

function runAiWartimeTactics(state: GameState) {
  const activeWars = Object.values(state.wars);
  if (activeWars.length === 0) return;

  const armiesByOwner = new Map<string, typeof state.armies[string][]>();
  for (const a of Object.values(state.armies)) {
    let arr = armiesByOwner.get(a.ownerId);
    if (!arr) {
      arr = [];
      armiesByOwner.set(a.ownerId, arr);
    }
    arr.push(a);
  }

  const homeCapByCountry = new Map<string, typeof state.provinces[number]>();
  for (const p of Object.values(state.provinces)) {
    if (p.owner && !p.occupiedBy && p.isCapital) {
      homeCapByCountry.set(p.owner, p);
    } else {
      const ctrl = getProvinceController(p);
      if (ctrl && !homeCapByCountry.has(ctrl)) {
        homeCapByCountry.set(ctrl, p);
      }
    }
  }

  for (const war of activeWars) {
    let atkSummary: ReturnType<typeof computeWarFrontlines> | null = null;
    let defSummary: ReturnType<typeof computeWarFrontlines> | null = null;

    const participants = [...war.attackers, ...war.defenders];
    for (const cId of participants) {
      const c = state.countries[cId];
      if (!c || c.isPlayer || c.isExileMode) continue;

      const isAtk = war.attackers.includes(cId);
      const enemies = isAtk ? war.defenders : war.attackers;
      const myArmies = armiesByOwner.get(cId) || [];
      const idleArmies = myArmies.filter((a) => !a.targetProvinceId && !a.inBattleId);
      if (idleArmies.length === 0) continue;

      const homeCap = homeCapByCountry.get(cId);
      for (const a of idleArmies) {
        if (a.morale < 28 && homeCap && a.provinceId !== homeCap.id) {
          orderArmyMove(state, cId, a.id, homeCap.id, 'defend');
        }
      }

      let summary: ReturnType<typeof computeWarFrontlines>;
      if (isAtk) {
        if (!atkSummary) atkSummary = computeWarFrontlines(state, war.id, cId);
        summary = atkSummary;
      } else {
        if (!defSummary) defSummary = computeWarFrontlines(state, war.id, cId);
        summary = defSummary;
      }

      const sectorByFriendly = new Map<number, (typeof summary.sectors)[number]>();
      for (const s of summary.sectors) {
        if (!sectorByFriendly.has(s.friendlyProvId)) {
          sectorByFriendly.set(s.friendlyProvId, s);
        }
      }
      const weakSectors = summary.sectors.filter((s) => s.isWeak);

      let ordersIssued = 0;
      const hasOilSupply = (c.economy.resources.oil || 0) > 0;
      for (const a of idleArmies) {
        if (ordersIssued >= 3) break;
        if (a.morale < 35) continue;
        if (UNIT_COSTS[a.unitType]?.usesFuel && (a.outOfFuel || !hasOilSupply)) continue;

        const curP = state.provinces[a.provinceId];
        if (!curP) continue;

        const sectorHere = sectorByFriendly.get(curP.id);
        if (sectorHere) {
          if (sectorHere.enemyTroops === 0 || a.manpower >= sectorHere.enemyTroops * 1.15) {
            if (orderArmyMove(state, cId, a.id, sectorHere.enemyProvId, 'attack').ok) {
              ordersIssued++;
              continue;
            }
          }
          a.stance = 'defend';
          continue;
        }

        if (weakSectors.length > 0) {
          const weakTarget = weakSectors[ordersIssued % weakSectors.length];
          if (orderArmyMove(state, cId, a.id, weakTarget.friendlyProvId, 'defend').ok) {
            ordersIssued++;
            continue;
          }
        }

        const adjEnemy = curP.neighbors.find((nid) => {
          const np = state.provinces[nid];
          return np && enemies.includes(getProvinceController(np));
        });
        if (adjEnemy !== undefined) {
          if (orderArmyMove(state, cId, a.id, adjEnemy, 'attack').ok) {
            ordersIssued++;
          }
        } else if (summary.sectors.length > 0) {
          const targetSector = summary.sectors[ordersIssued % summary.sectors.length];
          if (orderArmyMove(state, cId, a.id, targetSector.enemyProvId, 'attack').ok) {
            ordersIssued++;
          }
        }
      }
    }
  }
}

function runAiMonthlyDecisions(state: GameState) {
  const activeWars = Object.values(state.wars);
  const provsByOwner: Record<string, typeof state.provinces[number][]> = {};
  const capByController: Record<string, typeof state.provinces[number]> = {};
  for (const p of Object.values(state.provinces)) {
    (provsByOwner[p.owner] ||= []).push(p);
    if (p.isCapital && !p.occupiedBy) {
      capByController[p.owner] = p;
    } else {
      const ctrl = getProvinceController(p);
      if (ctrl && !capByController[ctrl]) capByController[ctrl] = p;
    }
  }
  const armiesByOwner: Record<string, typeof state.armies[string][]> = {};
  for (const a of Object.values(state.armies)) {
    (armiesByOwner[a.ownerId] ||= []).push(a);
  }
  const warCountriesSet = new Set<string>();
  for (const w of activeWars) {
    for (const id of w.attackers) warCountriesSet.add(id);
    for (const id of w.defenders) warCountriesSet.add(id);
  }

  // 1. Wartime AI recruitment & AI-to-AI peace evaluations
  for (const war of activeWars) {
    const participants = [...war.attackers, ...war.defenders];
    for (const cId of participants) {
      const c = state.countries[cId];
      if (!c || c.isPlayer || c.isExileMode) continue;

      const myArmies = armiesByOwner[cId] || [];
      const notDemil = !c.demilitarizedUntilDay || c.demilitarizedUntilDay <= state.day;
      if (notDemil && myArmies.length < 6 && c.economy.treasury > 1800) {
        const cap = capByController[cId];
        if (cap) {
          const canUseFuel = (c.economy.resources.oil || 0) > 15;
          recruitUnit(
            state,
            cId,
            cap.id,
            canUseFuel && myArmies.length % 3 === 1 && c.economy.treasury > 3200 ? 'armor' : 'infantry'
          );
        }
      }
    }

    // AI vs AI war peace check when prolonged or decisive
    const playerInvolved =
      war.attackers.includes(state.playerCountryId) || war.defenders.includes(state.playerCountryId);
    if (war.isFactionCivilWar && !playerInvolved && state.day - war.startDay >= 45) {
      const civId = [...war.attackers, ...war.defenders].find((id) => id.startsWith('CIV_'));
      const heldCount = civId
        ? Object.values(state.provinces).filter((p) => p.owner === civId || p.occupiedBy === civId).length
        : 0;
      if (heldCount >= 1 && (war.warScore >= 5 || state.day - war.startDay >= 90)) {
        settleSponsoredCivilWarPartition(state, war.id, { makeVassal: true });
        continue;
      }
    }
    if (!playerInvolved && state.day - war.startDay > 90) {
      const attackerWon = war.warScore >= 0;
      const winnerId = attackerWon ? war.attackers[0] : war.defenders[0];
      const loserSide = attackerWon ? war.defenders : war.attackers;
      const occupiedForWinner = Object.values(state.provinces)
        .filter((p) => loserSide.includes(p.owner) && p.occupiedBy === winnerId)
        .map((p) => p.id)
        .slice(0, 6);
      const terms = {
        annexProvinceIds: occupiedForWinner,
        returnProvinceIds: [],
        reparations: 2500,
        nonAggressionPact: true,
      };
      const evalRes = evaluatePeaceOffer(state, war.id, winnerId, terms);
      if (evalRes.accepted) {
        applyPeaceTreaty(state, war.id, winnerId, terms);
      }
    }
  }

  // 2. Realistic AI Economy, Research, Military Buildup & Border Garrisoning (non-human countries only)
  const activeConstructionCountries = new Set((state.constructionQueue || []).map((q) => q.countryId));

  for (const c of Object.values(state.countries)) {
    if (c.isPlayer || c.isExileMode || c.isOppositionMode || c.isStatelessOrg || c.id.startsWith('REB_')) continue;
    const myProvs = provsByOwner[c.id] || [];
    if (myProvs.length === 0) continue;

    const myArmies = armiesByOwner[c.id] || [];
    const capProv = myProvs.find((p) => !p.occupiedBy && p.isCapital) || myProvs.find((p) => !p.occupiedBy) || myProvs[0];
    const coastalProv = myProvs.find((p) => !p.occupiedBy && isCoastalWatersProvince(p));
    const atWar = warCountriesSet.has(c.id);
    const notDemil = !c.demilitarizedUntilDay || c.demilitarizedUntilDay <= state.day;

    // 2a. Auto-select next research tech strictly within current historical unlock year & treasury/infra
    if (!c.activeTechId) {
      const visibleTechs = getVisibleTechCatalog(state, c);
      const nextTech = visibleTechs.find(
        (t) =>
          !c.completedTechs.includes(t.id) &&
          (!t.requires || t.requires.every((r) => c.completedTechs.includes(r)))
      );
      if (nextTech) {
        startAdvancedTechResearch(state, c.id, nextTech.id);
      }
    }

    // 2b. Realistic Infrastructure Construction (rebalanced for 10,000 start treasury & timed queue)
    const hasActiveQueue = activeConstructionCountries.has(c.id);
    if (!hasActiveQueue && capProv && c.economy.treasury > 2800 && (c.globalRank <= 60 || Math.random() < 0.45)) {
      if (c.economy.resources.food < 75 && c.economy.treasury > 2200) {
        constructBuilding(state, c.id, capProv.id, 'farm');
      } else if (c.globalRank <= 35 && !capProv.buildings.airbase && c.economy.treasury > 4500) {
        constructBuilding(state, c.id, capProv.id, 'airbase');
      } else if (coastalProv && !coastalProv.buildings.port && c.economy.treasury > 4000) {
        constructBuilding(state, c.id, coastalProv.id, 'port');
      } else if (c.economy.treasury > 5200 && Math.random() < 0.45) {
        const oilProv = myProvs.find((p) => p.resource === 'oil' && (p.buildings.oil_refinery || 0) < 2);
        if (oilProv) constructBuilding(state, c.id, oilProv.id, 'oil_refinery');
        else if ((capProv.buildings.bank || 0) < 3) constructBuilding(state, c.id, capProv.id, 'bank');
        else constructBuilding(state, c.id, capProv.id, 'science_center');
      }
    }

    // 2c. Realistic Balanced Military Recruitment (land + air + coastal navy, fuel-aware)
    const targetArmies =
      c.globalRank <= 10 ? 12 : c.globalRank <= 25 ? 8 : c.globalRank <= 55 ? 5 : myProvs.length >= 3 ? 3 : 2;
    if (notDemil && capProv && myArmies.length < targetArmies && c.economy.treasury > (atWar ? 1600 : 2500)) {
      const navalCount = myArmies.filter((a) => a.unitType === 'navy' || a.unitType === 'carrier' || a.unitType === 'submarine' || a.unitType.startsWith('naval_transport_')).length;
      const airCount = myArmies.filter((a) => a.unitType === 'air' || a.unitType === 'helicopter' || a.unitType === 'uav' || a.unitType === 'bomber').length;
      const hasOilForFuelUnits = (c.economy.resources.oil || 0) > 15;
      let spawnProvId = capProv.id;
      let chosenUnit: UnitType = 'infantry';

      if (hasOilForFuelUnits && coastalProv && navalCount === 0 && c.globalRank <= 45 && c.economy.treasury > 4200) {
        spawnProvId = coastalProv.id;
        chosenUnit = Math.random() < 0.55 ? 'navy' : 'naval_transport_medium';
      } else if (hasOilForFuelUnits && airCount < 2 && c.globalRank <= 40 && c.economy.treasury > 4200 && (capProv.buildings.airbase || capProv.isCapital)) {
        chosenUnit = Math.random() < 0.5 ? 'air' : 'uav';
      } else if (hasOilForFuelUnits && c.economy.treasury > 3200 && myArmies.length % 3 === 1) {
        chosenUnit = c.completedTechs.includes('tank') ? 'mechanized' : 'armor';
      } else if (hasOilForFuelUnits && c.economy.treasury > 2600 && myArmies.length % 4 === 2) {
        chosenUnit = 'artillery';
      } else if (c.economy.treasury > 1800 && Math.random() < 0.4) {
        chosenUnit = 'mg_infantry';
      }
      recruitUnit(state, c.id, spawnProvId, chosenUnit);
    }

    // 2d. Calm peacetime border garrisoning
    if (!atWar && myProvs.length >= 2 && myArmies.length > 0 && (c.globalRank <= 45 || Math.random() <= 0.3)) {
      const borderProvs = myProvs.filter((p) =>
        p.neighbors.some((nid) => state.provinces[nid] && state.provinces[nid].owner !== c.id)
      );
      if (borderProvs.length > 0) {
        const unguardedBorder = borderProvs.find(
          (bp) => !myArmies.some((a) => a.provinceId === bp.id || a.destinationProvinceId === bp.id)
        );
        if (unguardedBorder) {
          const interiorIdle = myArmies.find(
            (a) =>
              !a.targetProvinceId &&
              !borderProvs.some((bp) => bp.id === a.provinceId) &&
              (!isCoastalWatersProvince(unguardedBorder) ? a.unitType !== 'navy' && a.unitType !== 'carrier' && !a.unitType.startsWith('naval_transport_') : true)
          );
          if (interiorIdle) {
            orderArmyMove(state, c.id, interiorIdle.id, unguardedBorder.id, 'defend');
          }
        }
      }
    }
  }

  // 3. AI Covert Cults & Foreign Organizations (every ~2 months for rival AI powers)
  if (state.day % 60 === 0) {
    const sponsors = Object.values(state.countries).filter(
      (c) => !c.isPlayer && !c.isExileMode && !c.isOppositionMode && c.globalRank <= 45 && c.economy.treasury > 6500
    );
    const activeSponsor = sponsors[Math.floor(Math.random() * sponsors.length)];
    if (activeSponsor) {
      // First check if AI already sponsors an active foreign cult we can fund or ignite
      let acted = false;
      for (const tc of Object.values(state.countries)) {
        if (tc.id === activeSponsor.id || tc.isExileMode) continue;
        const myCult = tc.factions.find((f) => f.sponsorCountryId === activeSponsor.id && !f.isPurged);
        if (myCult) {
          const relScore = activeSponsor.relations[tc.id]?.score ?? 0;
          if (myCult.power >= 58 && relScore <= -45 && Math.random() < 0.35) {
            launchForeignFactionCivilWar(state, activeSponsor.id, tc.id, myCult.id);
          } else if (myCult.power < 75) {
            fundForeignFaction(state, activeSponsor.id, tc.id, myCult.id);
          }
          acted = true;
          break;
        }
      }
      if (!acted) {
        const rival = Object.values(state.countries).find(
          (tc) =>
            tc.id !== activeSponsor.id &&
            !tc.isExileMode &&
            !tc.id.startsWith('REB_') &&
            (activeSponsor.relations[tc.id]?.score ?? 0) <= -30 &&
            (provsByOwner[tc.id]?.length || 0) >= 2 &&
            tc.factions.filter((f) => !f.isPurged).length < 6
        );
        if (rival) {
          const cultNames = ['Gölge Konseyi', 'Halkın Direniş Ağı', 'Özgürlük Tarikatı', 'Kuzey Yıldızı Örgütü', 'Gizli İrade Cemiyeti'];
          createPlayerFaction(state, activeSponsor.id, {
            name: `${rival.nameTR} ${cultNames[Math.floor(Math.random() * cultNames.length)]}`,
            archetype: Math.random() < 0.5 ? 'nationalist' : 'religious',
            targetCountryId: rival.id,
            leaderMode: 'new',
          });
        }
      }
    }
  }

  // 4. AI Coalitions against aggressive / hostile powers
  if (state.day % 90 === 0) {
    if (!state.coalitions) state.coalitions = [];
    const hostileTarget = Object.values(state.countries).find(
      (tc) =>
        !tc.isExileMode &&
        !tc.id.startsWith('REB_') &&
        Object.values(state.wars).filter((w) => w.attackers.includes(tc.id)).length >= 1 &&
        tc.globalRank <= 30
    );
    if (hostileTarget) {
      let existingCoal = state.coalitions.find((co) => co.targetCountryId === hostileTarget.id && !co.activeWarId);
      if (!existingCoal) {
        const founder = Object.values(state.countries).find(
          (fc) =>
            !fc.isPlayer &&
            !fc.isExileMode &&
            fc.id !== hostileTarget.id &&
            fc.globalRank <= 40 &&
            (fc.relations[hostileTarget.id]?.score ?? 0) <= -35 &&
            !fc.relations[hostileTarget.id]?.atWar
        );
        if (founder) {
          const res = createCoalition(state, founder.id, hostileTarget.id);
          if (res.coalitionId) existingCoal = state.coalitions.find((co) => co.id === res.coalitionId);
        }
      }
      if (existingCoal) {
        for (const cand of Object.values(state.countries)) {
          if (existingCoal.memberIds.length >= 5) break;
          if (
            cand.isPlayer ||
            cand.isExileMode ||
            cand.id === hostileTarget.id ||
            existingCoal.memberIds.includes(cand.id)
          ) {
            continue;
          }
          if ((cand.relations[hostileTarget.id]?.score ?? 0) <= -40 && (cand.relations[hostileTarget.id]?.allianceUntilDay || 0) <= state.day) {
            joinCoalition(state, cand.id, existingCoal.id);
          }
        }
        if (existingCoal.memberIds.length >= 3 && Math.random() < 0.28) {
          const leaderC = state.countries[existingCoal.leaderCountryId];
          if (leaderC && !leaderC.isPlayer) {
            launchCoalitionWar(state, leaderC.id, existingCoal.id);
          }
        }
      }
    }
  }

  // 5. Occasional AI ambient border skirmish guided by AI Personality + Anti-Steamroll Safeguards
  if (state.day >= 180 && activeWars.length < 2 && Math.random() < 0.12) {
    const aiCountries = Object.values(state.countries).filter(
      (c) =>
        !c.isPlayer &&
        !c.isExileMode &&
        c.globalRank <= 40 &&
        (c.economy.resources.oil || 0) > 15 &&
        c.aiPersonality !== 'peaceful' &&
        c.aiPersonality !== 'cautious' &&
        (!c.demilitarizedUntilDay || c.demilitarizedUntilDay <= state.day)
    );
    const prioritized = aiCountries.filter((c) => c.aiPersonality === 'expansionist' || c.aiPersonality === 'revanchist');
    const pool = prioritized.length > 0 && Math.random() < 0.72 ? prioritized : aiCountries;
    const atk = pool[Math.floor(Math.random() * pool.length)];
    if (atk) {
      const myProvs = provsByOwner[atk.id] || [];
      for (const mp of myProvs) {
        const nId = mp.neighbors.find((nid) => {
          const np = state.provinces[nid];
          return np && np.owner !== atk.id && np.owner !== state.playerCountryId;
        });
        if (nId !== undefined) {
          const defId = state.provinces[nId].owner;
          const defC = state.countries[defId];
          const rel = atk.relations[defId];
          if (!defC) continue;
          const defProvs = provsByOwner[defId] || [];
          const hasCB = Boolean(rel?.casusBelliUntilDay && rel.casusBelliUntilDay >= state.day);
          const powerRatio = atk.powerScore / Math.max(1, defC.powerScore);
          // Prevent great powers from casually steamrolling tiny/weak neighbors without strong cause
          if (powerRatio > 2.8 && defProvs.length <= 4 && !hasCB && (rel?.score ?? 0) > -65) {
            continue;
          }
          if (
            !rel?.atWar &&
            !((rel?.allianceUntilDay || 0) > state.day) &&
            !((rel?.truceUntilDay || 0) > state.day) &&
            !((rel?.nonAggressionUntilDay || 0) > state.day)
          ) {
            const reasons: WarJustificationId[] = ['border_dispute', 'territory_claim', 'resource_seizure'];
            declareWar(state, atk.id, defId, reasons[Math.floor(Math.random() * reasons.length)]);
            break;
          }
        }
      }
    }
  }
}

/**
 * Global monthly check across ALL AI countries (not just player):
 * Very poorly governed countries (low stability, high unrest, or extreme war exhaustion + corruption)
 * can suffer military coups or civil wars.
 */
function processAiCoupsAndCivilWarsMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const provsByOwner = new Map<string, (typeof state.provinces)[number][]>();
  for (const p of Object.values(state.provinces)) {
    let arr = provsByOwner.get(p.owner);
    if (!arr) {
      arr = [];
      provsByOwner.set(p.owner, arr);
    }
    arr.push(p);
  }
  const activeCivilWarTargets = new Set<string>();
  for (const w of Object.values(state.wars || {})) {
    if (w.isCivilWar && w.targetCountryId) activeCivilWarTargets.add(w.targetCountryId);
  }

  const dateStr = formatGameDate(state);
  const coupFirstNames = ['Ali', 'Mehmet', 'Viktor', 'Carlos', 'Jean', 'Omar', 'Rafael', 'Kamil', 'David', 'Tomas'];
  const coupLastNames = ['Demir', 'Korsakov', 'Mendoza', 'Laurent', 'Haddad', 'Silva', 'Nowak', 'Kaya', 'Vargas', 'Volkov'];

  for (const country of Object.values(state.countries)) {
    if (
      country.isPlayer ||
      country.id === state.playerCountryId ||
      country.isExileMode ||
      country.isStatelessOrg ||
      country.id.startsWith('REB_')
    ) {
      continue;
    }
    if (activeCivilWarTargets.has(country.id)) continue;
    const cProvs = provsByOwner.get(country.id) || [];
    if (cProvs.length === 0) continue;

    const stab = country.stability ?? 50;
    const unrest = country.unrest ?? 20;
    const warExh = country.warExhaustion ?? 0;
    const corr = country.economy?.corruptionIndex ?? 25;

    const severeMisrule =
      stab <= 28 ||
      (unrest >= 62 && stab <= 42) ||
      (warExh >= 65 && corr >= 50);
    if (!severeMisrule) continue;

    // Rare chance (~2% to ~6% monthly) scaled by severity
    const severity = Math.max(0, (35 - stab) / 35) + Math.max(0, (unrest - 55) / 80);
    const chance = Math.min(0.06, 0.018 + severity * 0.025);
    if (Math.random() > chance) continue;

    const canCivilWar = cProvs.length >= 2 && (unrest >= 55 || stab <= 24);
    const doCivilWar = canCivilWar && Math.random() < 0.45;

    if (doCivilWar) {
      const rebelProvs = cProvs
        .filter((p) => !p.isCapital)
        .sort((a, b) => (b.unrest || 0) - (a.unrest || 0))
        .slice(0, Math.min(2, cProvs.length - 1));
      if (rebelProvs.length === 0) continue;

      const rebId = `REB_CW_${country.id}_${state.day}`;
      const mainProv = rebelProvs[0];
      const cloned: typeof country = JSON.parse(JSON.stringify(country));
      state.countries[rebId] = {
        ...cloned,
        id: rebId,
        iso2: 'RB',
        iso3: rebId,
        nameTR: `${country.nameTR} Muhalifleri`,
        nameEN: `${country.nameEN} Rebels`,
        customName: `${country.nameTR} Muhalifleri`,
        color: '#e11d48',
        isPlayer: false,
        isStatelessOrg: false,
        isOppositionMode: false,
        isExileMode: false,
        capital: mainProv.name,
        population: Math.max(30000, rebelProvs.reduce((s, p) => s + (p.population || 0), 0)),
        stability: 48,
        legitimacy: 42,
        relations: {
          [country.id]: {
            score: -100,
            atWar: true,
            embargo: false,
            truceUntilDay: 0,
            allianceUntilDay: 0,
            nonAggressionUntilDay: 0,
            militaryAccess: false,
            casusBelliUntilDay: 0,
            lastEnvoyDay: -999,
          },
        },
        economy: {
          ...cloned.economy,
          treasury: Math.max(6000, Math.round((country.economy?.treasury || 10000) * 0.25)),
          debt: 0,
        },
      };
      country.relations[rebId] = {
        score: -100,
        atWar: true,
        embargo: false,
        truceUntilDay: 0,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: -999,
      };
      for (const rp of rebelProvs) {
        rp.owner = rebId;
        rp.occupiedBy = null;
        rp.unrest = Math.min(100, (rp.unrest || 40) + 25);
        const uId = `ARMY_CW_${state.day}_${rp.id}`;
        state.armies[uId] = {
          id: uId,
          name: `${rp.name} İsyan Tugayı`,
          ownerId: rebId,
          provinceId: rp.id,
          targetProvinceId: null,
          moveProgress: 0,
          stance: 'defend',
          unitType: 'infantry',
          manpower: 6500,
          morale: 76,
          supply: 100,
          experience: 24,
          generalId: null,
          isRebelMilitia: true,
        };
      }
      const warId = `WAR_CW_${state.day}_${country.id}`;
      state.wars[warId] = {
        id: warId,
        name: `${country.nameTR} İç Savaşı`,
        attackers: [rebId],
        defenders: [country.id],
        warScore: 5,
        startDay: state.day,
        attackerBattlesWon: 0,
        defenderBattlesWon: 0,
        isCivilWar: true,
        targetCountryId: country.id,
      };
      country.stability = Math.max(8, stab - 8);
      activeCivilWarTargets.add(country.id);
      news.push({
        id: `n_aicw_${country.id}_${state.day}`,
        day: state.day,
        dateStr,
        category: 'war',
        isHeadline: true,
        title: `İÇ SAVAŞ: ${country.nameTR} Krizle Bölündü!`,
        body: `Kötü yönetim ve yükselen huzursuzluk sonucu ${rebelProvs.map((p) => p.name).join(', ')} bölgeleri merkezi hükümete başkaldırdı.`,
        countryId: country.id,
      });
    } else {
      // Military / Opposition Coup
      const newLeaderId = `CHR_COUP_${country.id}_${state.day}`;
      const fName = coupFirstNames[Math.floor(Math.random() * coupFirstNames.length)];
      const lName = coupLastNames[Math.floor(Math.random() * coupLastNames.length)];
      state.characters[newLeaderId] = {
        id: newLeaderId,
        name: `Gen. ${fName} ${lName}`,
        age: 42 + Math.floor(Math.random() * 18),
        isAlive: true,
        role: 'leader',
        countryId: country.id,
        fatherId: null,
        motherId: null,
        spouseId: null,
        childrenIds: [],
        traits: ['ambitious'],
        stats: { management: 10, admin: 9, military: 13, finance: 8, diplomacy: 8, intrigue: 12 },
        ambition: 82,
        opinionOfLeader: 100,
        memories: {},
        dna: generateRandomDNA('male', 'military'),
      };
      const oldLeader = state.characters[country.leaderId];
      if (oldLeader) oldLeader.role = 'rebel';
      country.leaderId = newLeaderId;
      country.government = country.government === 'military_dict' ? 'republic' : 'military_dict';
      country.stability = Math.min(80, stab + 18);
      country.unrest = Math.max(5, unrest - 16);
      country.legitimacy = Math.max(30, Math.min(68, (country.legitimacy || 30) + 12));
      news.push({
        id: `n_aicoup_${country.id}_${state.day}`,
        day: state.day,
        dateStr,
        category: 'politics',
        isHeadline: true,
        title: `DARBE: ${country.nameTR} Yönetimi Devrildi!`,
        body: `Derin yönetim krizi sonrası ${fName} ${lName} liderliğindeki kadro iktidara el koydu.`,
        countryId: country.id,
      });
    }
  }
  return news;
}


