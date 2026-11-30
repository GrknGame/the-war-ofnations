import { GameState, NewsItem, WarJustificationId } from '../types/game';
import { formatGameDate, processDynastyYearly } from './dynasty';
import { processEconomyMonthly } from './economy';
import { processPoliticsDaily, settleSponsoredCivilWarPartition } from './politics';
import {
  applyPeaceTreaty,
  computeWarFrontlines,
  evaluatePeaceOffer,
  getProvinceController,
  orderArmyMove,
  processMilitaryDaily,
  recruitUnit,
} from './military';
import { processIntriguesDaily } from './intrigue';
import { declareWar } from './diplomacy';
import { recomputeGlobalRanks } from './state';

export function advanceGameDay(prevState: GameState): GameState {
  // Shallow-copy top-level + clone mutable collections cleanly
  const state: GameState = {
    ...prevState,
    day: prevState.day + 1,
    countries: { ...prevState.countries },
    provinces: { ...prevState.provinces },
    characters: { ...prevState.characters },
    armies: { ...prevState.armies },
    wars: { ...prevState.wars },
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
    historyLog: [...prevState.historyLog],
    customEvents: prevState.customEvents.map((e) => ({ ...e })),
    pendingModals: { ...prevState.pendingModals },
  };

  const dailyNews: NewsItem[] = [];
  const dateStr = formatGameDate(state);

  // 1. Daily Province Assimilation, Religious Conversion & Unrest decay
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

  // 2. Military Movement, Supply Lines & Combat
  dailyNews.push(...processMilitaryDaily(state));

  // 3. Politics, Elections, Factions Betrayal & Coups
  dailyNews.push(...processPoliticsDaily(state));

  // 4. Intrigues & Counter-Intelligence
  dailyNews.push(...processIntriguesDaily(state));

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

  // 6b. Smart AI Tactical Decisions every 3 days for active wars
  if (state.day % 3 === 0 && Object.keys(state.wars).length > 0) {
    runAiWartimeTactics(state);
  }

  // 7. Monthly Tick (every 30 days)
  if (state.day % 30 === 0) {
    dailyNews.push(...processEconomyMonthly(state));
    runAiMonthlyDecisions(state);
    recomputeGlobalRanks(state);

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

  // 8. Yearly Tick (every 365 days) -> Dynasty aging, graduation, succession!
  if (state.day % 365 === 0) {
    dailyNews.push(...processDynastyYearly(state));
  }

  if (dailyNews.length > 0) {
    state.news = [...dailyNews, ...state.news].slice(0, 60);
  }

  return state;
}

function runAiWartimeTactics(state: GameState) {
  const activeWars = Object.values(state.wars);
  for (const war of activeWars) {
    const participants = [...war.attackers, ...war.defenders];
    for (const cId of participants) {
      const c = state.countries[cId];
      if (!c || c.isPlayer || c.isExileMode) continue;

      const enemies = war.attackers.includes(cId) ? war.defenders : war.attackers;
      const myArmies = Object.values(state.armies).filter((a) => a.ownerId === cId);
      const idleArmies = myArmies.filter((a) => !a.targetProvinceId && !a.inBattleId);

      // 1. Retreat low-morale units out of danger back toward capital/safe core
      const homeCap =
        Object.values(state.provinces).find((p) => p.owner === cId && !p.occupiedBy && p.isCapital) ||
        Object.values(state.provinces).find((p) => getProvinceController(p) === cId);

      for (const a of idleArmies) {
        if (a.morale < 28 && homeCap && a.provinceId !== homeCap.id) {
          orderArmyMove(state, cId, a.id, homeCap.id, 'defend');
        }
      }

      const summary = computeWarFrontlines(state, war.id, cId);
      const weakSectors = summary.sectors.filter((s) => s.isWeak);

      // 2. Assign idle armies to reinforce weak fronts or attack vulnerable enemy sectors
      let ordersIssued = 0;
      for (const a of idleArmies) {
        if (ordersIssued >= 3) break;
        if (a.morale < 35) continue;

        const curP = state.provinces[a.provinceId];
        if (!curP) continue;

        // If already on a frontline holding off a threatening enemy, stay put unless we outnumber them!
        const sectorHere = summary.sectors.find((s) => s.friendlyProvId === curP.id);
        if (sectorHere) {
          if (sectorHere.enemyTroops === 0 || a.manpower >= sectorHere.enemyTroops * 1.15) {
            if (orderArmyMove(state, cId, a.id, sectorHere.enemyProvId, 'attack').ok) {
              ordersIssued++;
              continue;
            }
          }
          // Hold defense on threatened border instead of shuffling unnecessarily
          a.stance = 'defend';
          continue;
        }

        // Reinforce a weak frontline province first
        if (weakSectors.length > 0) {
          const weakTarget = weakSectors[ordersIssued % weakSectors.length];
          if (orderArmyMove(state, cId, a.id, weakTarget.friendlyProvId, 'defend').ok) {
            ordersIssued++;
            continue;
          }
        }

        // Otherwise attack an adjacent/nearest enemy province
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

  // 1. Wartime AI recruitment & AI-to-AI peace evaluations
  for (const war of activeWars) {
    const participants = [...war.attackers, ...war.defenders];
    for (const cId of participants) {
      const c = state.countries[cId];
      if (!c || c.isPlayer || c.isExileMode) continue;

      const myArmies = Object.values(state.armies).filter((a) => a.ownerId === cId);
      const notDemil = !c.demilitarizedUntilDay || c.demilitarizedUntilDay <= state.day;
      if (notDemil && myArmies.length < 6 && c.economy.treasury > 2600) {
        const cap =
          Object.values(state.provinces).find((p) => p.owner === cId && !p.occupiedBy && p.isCapital) ||
          Object.values(state.provinces).find((p) => getProvinceController(p) === cId);
        if (cap) {
          recruitUnit(state, cId, cap.id, myArmies.length % 3 === 1 && c.economy.treasury > 4200 ? 'armor' : 'infantry');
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

  // 2. Calm peacetime border garrisoning (station idle interior units on unguarded borders without shuffling)
  for (const c of Object.values(state.countries)) {
    if (c.isPlayer || c.isExileMode || c.id.startsWith('REB_')) continue;
    const atWar = activeWars.some((w) => w.attackers.includes(c.id) || w.defenders.includes(c.id));
    if (atWar) continue;
    if (c.globalRank > 45 && Math.random() > 0.3) continue;

    const myProvs = Object.values(state.provinces).filter((p) => p.owner === c.id);
    if (myProvs.length < 2) continue;
    const myArmies = Object.values(state.armies).filter((a) => a.ownerId === c.id);
    if (myArmies.length === 0) continue;

    const borderProvs = myProvs.filter((p) =>
      p.neighbors.some((nid) => state.provinces[nid] && state.provinces[nid].owner !== c.id)
    );
    if (borderProvs.length === 0) continue;

    const unguardedBorder = borderProvs.find(
      (bp) => !myArmies.some((a) => a.provinceId === bp.id || a.destinationProvinceId === bp.id)
    );
    if (!unguardedBorder) continue;

    const interiorIdle = myArmies.find(
      (a) =>
        !a.targetProvinceId &&
        !borderProvs.some((bp) => bp.id === a.provinceId)
    );
    if (interiorIdle) {
      orderArmyMove(state, c.id, interiorIdle.id, unguardedBorder.id, 'defend');
    }
  }

  // 3. Occasional AI ambient border skirmish if global tension is quiet
  if (activeWars.length < 2 && Math.random() < 0.14) {
    const aiCountries = Object.values(state.countries).filter(
      (c) => !c.isPlayer && !c.isExileMode && c.globalRank <= 40 && (!c.demilitarizedUntilDay || c.demilitarizedUntilDay <= state.day)
    );
    const atk = aiCountries[Math.floor(Math.random() * aiCountries.length)];
    if (atk) {
      const myProvs = Object.values(state.provinces).filter((p) => p.owner === atk.id);
      for (const mp of myProvs) {
        const nId = mp.neighbors.find((nid) => {
          const np = state.provinces[nid];
          return np && np.owner !== atk.id && np.owner !== state.playerCountryId;
        });
        if (nId !== undefined) {
          const defId = state.provinces[nId].owner;
          const rel = atk.relations[defId];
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

