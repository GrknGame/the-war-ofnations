import { Character, Country, Faction, GameState, NewsItem } from '../types/game';
import { formatGameDate } from './dynasty';
import { generateRandomDNA } from '../visuals/portrait';
import { recomputeGlobalRanks } from './state';
import { bumpVisibilityRevision } from './unitVisibility';
import { computeClassElectionBonus } from './governance';
import { applyElectionAllyPacts } from './relations';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getExcludedPlayerLeaderNames,
  randomizePartiesOnPoliticalShift,
} from '../data/politicalParties';

export function processPoliticsDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const dateStr = formatGameDate(state);

  for (const country of Object.values(state.countries)) {
    if (country.isExileMode) continue;

    // 1. Election Check (Republic / Constitutional Monarchy)
    if (
      (country.government === 'republic' || country.government === 'monarchy') &&
      state.day >= country.nextElectionDay &&
      state.day >= country.ohalUntilDay
    ) {
      const electionNews = runElection(state, country.id);
      news.push(...electionNews);
    }

    // 2. Opposition wait timer expiry
    if (country.isOppositionMode && country.oppositionWaitUntilDay && state.day >= country.oppositionWaitUntilDay) {
      const winChance = 0.52 + (country.stability > 50 ? -0.1 : 0.15);
      if (Math.random() < winChance) {
        country.isOppositionMode = false;
        country.oppositionWaitUntilDay = undefined;
        country.legitimacy = 62;
        if (country.isPlayer) {
          news.push({
            id: `n_opp_win_${state.day}`,
            day: state.day,
            dateStr,
            category: 'politics',
            title: `SANDIK ZAFERİ: Yeniden İktidardasınız!`,
            body: `5 yıllık muhalefet mücadelesinin ardından ${country.partyName} seçimi kazandı ve yönetimi devraldı.`,
            countryId: country.id,
          });
        }
      } else {
        country.oppositionWaitUntilDay = state.day + 365 * 5;
        if (country.isPlayer) {
          news.push({
            id: `n_opp_lose_${state.day}`,
            day: state.day,
            dateStr,
            category: 'politics',
            title: `Seçim Kaybedildi: Muhalefet Devam Ediyor`,
            body: `Halk desteği yetersiz kaldı. İsterseniz darbe veya iç savaş seçeneklerini değerlendirebilirsiniz.`,
            countryId: country.id,
          });
        }
      }
    }

    // 3. Faction Betrayal 30-day countdown & >75% Coup check
    for (const f of country.factions) {
      if (f.isPurged) continue;

      // Yellow alarm trigger (<40 loyalty) -> 30 day intervention window
      if (f.loyalty < 40 && f.betrayalWarningDays === undefined && !country.isOppositionMode) {
        f.betrayalWarningDays = 30;
        if (country.isPlayer) {
          news.push({
            id: `n_betrayal_warn_${state.day}_${f.id}`,
            day: state.day,
            dateStr,
            category: 'crisis',
            title: `İSTİHBARAT ALARMI: ${f.name} İhanet Hazırlığında!`,
            body: `Sadakati %${Math.round(f.loyalty)} seviyesine düşen örgüt 30 gün içinde saf değiştirebilir. Siyaset panelinden müdahale edin!`,
            countryId: country.id,
          });
        }
      }

      if (f.betrayalWarningDays !== undefined) {
        f.betrayalWarningDays -= 1;
        if (f.betrayalWarningDays <= 0) {
          f.betrayalWarningDays = undefined;
          // Betrayal executes!
          f.isTurncoat = true;
          country.unrest = Math.min(100, country.unrest + 24);
          const stronghold = f.strongholdProvinces[0];
          if (stronghold && state.provinces[stronghold]) {
            state.provinces[stronghold].loyalty = Math.max(10, state.provinces[stronghold].loyalty - 40);
          }
          // Spawn militia rebel unit in stronghold if high power
          if (f.power >= 45 && stronghold && state.provinces[stronghold]?.owner === country.id) {
            const rebId = `ARMY_REB_${state.day}_${f.id}`;
            state.armies[rebId] = {
              id: rebId,
              name: `${f.name} Milisleri`,
              ownerId: `REB_${country.id}`,
              provinceId: stronghold,
              targetProvinceId: null,
              moveProgress: 0,
              stance: 'attack',
              unitType: 'militia',
              manpower: 14000,
              morale: 80,
              supply: 90,
              generalId: null,
              isRebelMilitia: true,
              factionId: f.id,
            };
          }
          if (country.isPlayer) {
            news.push({
              id: `n_betrayal_exec_${state.day}_${f.id}`,
              day: state.day,
              dateStr,
              category: 'crisis',
              title: `İHANET GERÇEKLEŞTİ: ${f.name} ("Dönek") Başkaldırdı!`,
              body: `30 günlük sürede önlem alınamadı. Örgüt kalesinde ayaklanma ve sabotaj başlattı.`,
              countryId: country.id,
            });
          }
        }
      }

      // >75% Faction Power Coup Risk!
      if (f.power > 75 && Math.random() < 0.004 && !country.isOppositionMode) {
        const coupRes = executeFactionCoup(state, country.id, f, dateStr);
        if (coupRes) news.push(coupRes);
      }
    }

    // 4. Legitimacy Collapse (<20)
    if (country.legitimacy < 20 && Math.random() < 0.02 && !country.isOppositionMode) {
      country.stability = Math.max(15, country.stability - 12);
      country.unrest = Math.min(100, country.unrest + 18);
      if (country.government === 'republic' || country.government === 'monarchy') {
        country.nextElectionDay = state.day + 1;
      }
    }

    // 5. Regency Council Loyalty Risk (Underage Ruler)
    if (country.regentId && country.throneLoyalty !== undefined) {
      if (Math.random() < 0.025) {
        country.throneLoyalty = Math.max(0, country.throneLoyalty - 0.5);
      }
      if (country.throneLoyalty < 25 && Math.random() < 0.03) {
        // Regent usurps throne!
        country.throneLoyalty = 100;
        const rName = country.regentId === 'marshal' ? 'Mareşal Naip' : 'Başvezir Naip';
        country.government = 'military_dict';
        country.regentId = null;
        const usurpParty = generateRandomPartyName({
          kind: 'coup',
          government: 'military_dict',
          exclude: [country.partyName, ...country.parties.map((p) => p.name)],
        });
        country.partyName = usurpParty;
        country.parties = randomizePartiesOnPoliticalShift({
          countryId: country.id,
          government: 'military_dict',
          kind: 'coup',
          rulingPartyName: usurpParty,
          region: country.region,
          civilizationId: country.civilizationId,
          existingParties: country.parties,
          excludeLeaderNames: getExcludedPlayerLeaderNames(state),
        });
        if (state.characters[country.leaderId] && country.parties[0]?.leaderName) {
          state.characters[country.leaderId].name = country.parties[0].leaderName;
        }
        if (country.isPlayer) {
          news.push({
            id: `n_usurp_${state.day}`,
            day: state.day,
            dateStr,
            category: 'crisis',
            title: `NAİP DARBESİ: ${rName} Tahtı Gasp Etti!`,
            body: `Taht sadakati %25'in altına düşünce Naip kendi askeri diktatörlüğünü ilan etti.`,
            countryId: country.id,
          });
        }
      }
    }

    // 6. Instability-Driven Random Coup Attempt Event (Player Country)
    if (
      country.isPlayer &&
      !country.isOppositionMode &&
      !state.pendingModals.coupMiniGame &&
      !state.pendingModals.peaceVictory &&
      !state.pendingModals.exileChoice &&
      !state.pendingModals.foreignCoupSuccess &&
      !state.pendingModals.regencyChoice &&
      state.day >= 15 &&
      state.day - (country.lastCoupAttemptDay ?? -999) >= 90
    ) {
      const risk = computeInstabilityCoupRisk(state, country.id);
      if (risk.dailyChance > 0 && Math.random() < risk.dailyChance) {
        const triggered = launchCoupMiniGameEvent(state, country.id);
        const coupModal = (state.pendingModals as GameState['pendingModals']).coupMiniGame;
        if (triggered && coupModal) {
          news.push({
            id: `n_coup_attempt_${state.day}_${country.id}`,
            day: state.day,
            dateStr,
            category: 'crisis',
            isHeadline: true,
            title: `DARBE GİRİŞİMİ: ${coupModal.oppositionLeaderName} Harekete Geçti!`,
            body: `Ülkedeki yüksek istikrarsızlık (%${risk.instabilityScore}) nedeniyle muhalefet ve cuntacılar ayaklandı. Örgüt ve tarikat liderlerinizle güç dengesini koruyun!`,
            countryId: country.id,
          });
        }
      }
    }
  }

  return news;
}

export function computeInstabilityCoupRisk(
  state: GameState,
  countryId: string
): { instabilityScore: number; dailyChance: number; label: string } {
  const c = state.countries[countryId];
  if (!c) return { instabilityScore: 0, dailyChance: 0, label: 'Düşük' };

  const lowLoyaltyFactions = c.factions.filter((f) => !f.isPurged && f.loyalty < 45).length;
  const ohalPenalty = c.ohalUntilDay > state.day ? 6 : 0;
  const soldiers = c.socialClasses?.soldiers;
  const soldierCoupDelta =
    soldiers && soldiers.happiness < 42
      ? Math.min(15, Math.round((42 - soldiers.happiness) * 0.35 + ((soldiers.anger || 0) > 50 ? 4 : 0)))
      : 0;
  const rawScore =
    (c.unrest || 0) * 0.55 +
    Math.max(0, 58 - c.stability) * 0.65 +
    Math.max(0, 52 - c.legitimacy) * 0.45 +
    lowLoyaltyFactions * 4 +
    ohalPenalty +
    soldierCoupDelta;

  const instabilityScore = Math.max(0, Math.min(100, Math.round(rawScore)));
  const dailyChance =
    instabilityScore < 30
      ? 0
      : Math.min(0.14, ((instabilityScore - 28) / 72) * 0.095);

  const label =
    instabilityScore >= 70
      ? 'Kritik'
      : instabilityScore >= 48
      ? 'Yüksek'
      : instabilityScore >= 30
      ? 'Orta'
      : 'Düşük';

  return { instabilityScore, dailyChance, label };
}

export function launchCoupMiniGameEvent(state: GameState, countryId: string): boolean {
  const c = state.countries[countryId];
  if (!c) return false;

  const risk = computeInstabilityCoupRisk(state, countryId);
  const oppositionPool = c.parties
    .filter((p) => !p.isRuling && !p.isBanned)
    .sort((a, b) => b.popularity - a.popularity);
  const pickedOpp =
    oppositionPool[0] ||
    c.parties.find((p) => !p.isRuling) ||
    null;

  const oppPartyName =
    pickedOpp?.name ||
    generateRandomPartyName({
      kind: 'coup',
      government: c.government,
      exclude: [c.partyName],
    });
  const oppLeaderName =
    pickedOpp?.leaderName ||
    generateRandomPartyLeaderName({
      countryId,
      region: c.region,
      civilizationId: c.civilizationId,
      exclude: getExcludedPlayerLeaderNames(state),
    });

  const activeFactions = c.factions
    .filter((f) => !f.isPurged && !f.isTurncoat)
    .sort((a, b) => {
      const aOwn = a.isPlayerControlled ? 1 : 0;
      const bOwn = b.isPlayerControlled ? 1 : 0;
      if (aOwn !== bOwn) return bOwn - aOwn;
      return b.power * b.loyalty - a.power * a.loyalty;
    });

  const factionStrengthBonus = activeFactions.slice(0, 2).reduce((sum, f) => {
    return sum + ((f.loyalty - 50) * 0.14 + f.power * 0.08);
  }, 0);

  const initialBalance = Math.max(
    26,
    Math.min(
      68,
      Math.round(52 - (risk.instabilityScore - 35) * 0.35 + factionStrengthBonus)
    )
  );

  c.lastCoupAttemptDay = state.day;
  state.speed = 0;
  state.pendingModals.coupMiniGame = {
    id: `COUP_${state.day}_${countryId}`,
    title: 'Başkentte Darbe Girişimi!',
    reason:
      risk.instabilityScore >= 65
        ? `Yüksek huzursuzluk (%${Math.round(c.unrest)}) ve düşük meşruiyet nedeniyle ${oppPartyName} lideri ${oppLeaderName} muhalif subayları kışkırttı.`
        : `Ekonomik ve siyasi gerilim fırsat bilindi: ${oppPartyName} lideri ${oppLeaderName} iktidara karşı darbe bildirisi yayımladı.`,
    instabilityScore: risk.instabilityScore,
    initialBalance,
    oppositionPartyId: pickedOpp?.id || 'OPP_COUP',
    oppositionPartyName: oppPartyName,
    oppositionLeaderName: oppLeaderName,
    oppositionLeaderDna: generateRandomDNA('male', c.government === 'military_dict' ? 'military' : 'suit'),
    loyalFactionIds: activeFactions.map((f) => f.id),
  };
  return true;
}

export function resolveCoupMiniGameOutcome(
  state: GameState,
  countryId: string,
  outcome: 'crushed' | 'compromise' | 'overthrown',
  finalBalance: number,
  usedFactionId?: string
): NewsItem | null {
  const c = state.countries[countryId];
  const modal = state.pendingModals.coupMiniGame;
  if (!c || !modal) {
    if (state.pendingModals.coupMiniGame) state.pendingModals.coupMiniGame = undefined;
    return null;
  }

  const dateStr = formatGameDate(state);
  const usedFac = usedFactionId ? c.factions.find((f) => f.id === usedFactionId) : c.factions.find((f) => modal.loyalFactionIds.includes(f.id));
  const oppParty = c.parties.find((p) => p.id === modal.oppositionPartyId);
  state.pendingModals.coupMiniGame = undefined;

  if (outcome === 'crushed') {
    c.stability = Math.min(100, c.stability + 12);
    c.legitimacy = Math.min(100, c.legitimacy + 10);
    c.unrest = Math.max(0, c.unrest - 22);
    if (usedFac) {
      usedFac.power = Math.min(90, usedFac.power + 10);
      usedFac.loyalty = Math.min(100, usedFac.loyalty + 12);
    }
    if (oppParty) {
      oppParty.popularity = Math.max(4, oppParty.popularity - 10);
    }
    return {
      id: `n_coup_res_win_${state.day}`,
      day: state.day,
      dateStr,
      category: 'politics',
      title: `DARBE BASTIRILDI: ${usedFac ? `${usedFac.name} & ` : ''}İktidar Direndi (%${Math.round(finalBalance)})`,
      body: `${modal.oppositionLeaderName} önderliğindeki darbe girişimi ${usedFac?.leaderName || 'sadık kadrolar'} sayesinde çökertildi (+12 İstikrar, -22 Huzursuzluk).`,
      countryId,
    };
  }

  if (outcome === 'compromise') {
    c.stability = Math.min(100, c.stability + 4);
    c.legitimacy = Math.max(15, c.legitimacy - 4);
    c.unrest = Math.max(0, c.unrest - 12);
    c.nextElectionDay = Math.min(c.nextElectionDay, state.day + 365);
    if (oppParty) {
      oppParty.popularity = Math.min(60, oppParty.popularity + 6);
    }
    return {
      id: `n_coup_res_comp_${state.day}`,
      day: state.day,
      dateStr,
      category: 'politics',
      title: `MECLİS UZLAŞISI: Darbe Krizi Müzakereyle Aşıldı`,
      body: `${modal.oppositionLeaderName} ile geçici mutabakat sağlandı; tansiyon düştü ancak erken seçim takvimi öne çekildi.`,
      countryId,
    };
  }

  // outcome === 'overthrown'
  c.isOppositionMode = true;
  c.lostElection = true;
  c.oppositionWaitUntilDay = state.day + 365 * 5;
  c.legitimacy = 32;
  c.stability = Math.max(22, c.stability - 10);
  c.unrest = Math.max(10, c.unrest - 14);
  if (oppParty) {
    for (const p of c.parties) p.isRuling = false;
    oppParty.isRuling = true;
    oppParty.popularity = Math.max(oppParty.popularity, 48);
  }
  if (usedFac) {
    usedFac.power = Math.max(10, usedFac.power - 15);
  }
  return {
    id: `n_coup_res_lose_${state.day}`,
    day: state.day,
    dateStr,
    category: 'crisis',
    isHeadline: true,
    title: `DARBE BAŞARILI OLDU: ${modal.oppositionPartyName} İktidara El Koydu!`,
    body: `Güç dengesi kaybedildi (%${Math.round(finalBalance)}). ${modal.oppositionLeaderName} geçici yönetimi devraldı; Siyaset panelinden karşı darbe veya direniş başlatabilirsiniz.`,
    countryId,
  };
}

function executeFactionCoup(state: GameState, countryId: string, f: Faction, dateStr: string): NewsItem | null {
  const c = state.countries[countryId];
  if (!c) return null;
  const hqCount = Object.values(state.provinces)
    .filter((p) => p.owner === countryId)
    .reduce((acc, p) => acc + (p.buildings.dictatorship_hq || 0), 0);
  const defense = 0.4 + hqCount * 0.12 + (c.economy.spending.intel / 100) * 0.25;
  if (Math.random() < defense) {
    f.power = Math.max(45, f.power - 22);
    f.loyalty = Math.max(15, f.loyalty - 20);
    return {
      id: `n_coup_fail_${state.day}_${f.id}`,
      day: state.day,
      dateStr,
      category: 'politics',
      title: `Darbe Girişimi Bastırıldı (${f.name})`,
      body: `${c.nameTR} güvenlik birimleri %75 güce ulaşan ${f.name} darbesini önledi.`,
      countryId,
    };
  }
  c.government = f.archetype === 'bureaucracy' ? 'military_dict' : 'one_party';
  c.govLockedUntilDay = state.day + 365 * 5;
  const coupParty = generateRandomPartyName({
    kind: 'coup',
    government: c.government,
    exclude: [c.partyName, ...c.parties.map((p) => p.name)],
  });
  c.partyName = coupParty;
  c.parties = randomizePartiesOnPoliticalShift({
    countryId,
    government: c.government,
    kind: 'coup',
    rulingPartyName: coupParty,
    region: c.region,
    civilizationId: c.civilizationId,
    existingParties: c.parties,
    excludeLeaderNames: getExcludedPlayerLeaderNames(state),
  });
  if (state.characters[c.leaderId] && c.parties[0]?.leaderName) {
    state.characters[c.leaderId].name = c.parties[0].leaderName;
  }
  c.legitimacy = 42;
  f.power = 65;
  f.loyalty = 85;
  return {
    id: `n_coup_ok_${state.day}_${f.id}`,
    day: state.day,
    dateStr,
    category: 'crisis',
    isHeadline: true,
    title: `DARBE: ${f.name} Yönetime El Koydu!`,
    body: `Kontrolsüz güçlenen örgüt hükümeti devirdi ve yeni rejim kurdu.`,
    countryId,
  };
}

export function runElection(state: GameState, countryId: string): NewsItem[] {
  const c = state.countries[countryId];
  if (!c) return [];
  const dateStr = formatGameDate(state);
  c.nextElectionDay = state.day + 365 * 5;

  const leader = state.characters[c.leaderId];
  const oratorBonus = leader?.traits.includes('charismatic_orator') ? 6 : 0;
  const mediaMask = c.mediaControl > 50 ? (c.mediaControl - 50) * 0.25 : 0;
  const classBonus = computeClassElectionBonus(c);
  const pactPre = applyElectionAllyPacts(state, countryId, false);

  // Calculate ruling party score
  const rulingShare = Math.max(
    18,
    Math.min(
      76,
      32 +
        (c.stability - 50) * 0.42 +
        (c.legitimacy - 50) * 0.24 -
        (c.economy.inflation - 15) * 0.2 +
        oratorBonus +
        mediaMask +
        classBonus +
        pactPre.voteBonus
    )
  );

  // Update party popularity
  const opposition = c.parties.filter((p) => !p.isRuling && !p.isBanned);
  const rem = 100 - rulingShare;
  const rulingParty = c.parties.find((p) => p.isRuling) || c.parties[0];
  if (rulingParty) rulingParty.popularity = Math.round(rulingShare);

  let topOpp = opposition[0];
  opposition.forEach((p, idx) => {
    const share = idx === 0 ? rem * 0.55 : (rem * 0.45) / Math.max(1, opposition.length - 1);
    p.popularity = Math.round(share);
    if (!topOpp || p.popularity > topOpp.popularity) topOpp = p;
  });

  if (topOpp && topOpp.popularity > (rulingParty?.popularity || 0)) {
    // Lost election!
    if (c.isPlayer) {
      c.isOppositionMode = true;
      c.lostElection = true;
      c.oppositionWaitUntilDay = state.day + 365 * 5;
      c.legitimacy = 38;
      const lossAid = applyElectionAllyPacts(state, countryId, true);
      const aidNote =
        lossAid.secretAidTotal > 0
          ? ` Kişisel müttefikleriniz (${lossAid.helperNames.join(', ')}) gizli kasanıza +${lossAid.secretAidTotal.toLocaleString('tr-TR')} acil yardım aktardı!`
          : '';
      return [
        {
          id: `n_elec_lose_${state.day}`,
          day: state.day,
          dateStr,
          category: 'politics',
          title: `SEÇİM KAYBEDİLDİ: Muhalefet Dönemi Başladı!`,
          body: `${topOpp.name} %${topOpp.popularity} oyla iktidara geldi. Siyaset panelinden Darbe, İç Savaş veya 5 Yıl Bekleme seçebilirsiniz.${aidNote}`,
          countryId,
        },
      ];
    } else {
      c.partyName = topOpp.name;
      topOpp.isRuling = true;
      if (rulingParty) rulingParty.isRuling = false;
      if (!topOpp.leaderName) {
        topOpp.leaderName = generateRandomPartyLeaderName({
          countryId: c.id,
          region: c.region,
          civilizationId: c.civilizationId,
          exclude: getExcludedPlayerLeaderNames(state),
        });
      }
      if (state.characters[c.leaderId] && topOpp.leaderName) {
        state.characters[c.leaderId].name = topOpp.leaderName;
      }
    }
  } else {
    c.legitimacy = Math.min(100, c.legitimacy + 12);
    if (c.isPlayer) {
      return [
        {
          id: `n_elec_win_${state.day}`,
          day: state.day,
          dateStr,
          category: 'politics',
          title: `SEÇİM ZAFERİ: ${c.partyName} %${Math.round(rulingShare)} ile Yeniden İktidarda!`,
          body: `Halk güven tazeledi (+12 Meşruiyet). Yeni 5 yıllık dönem başladı.`,
          countryId,
        },
      ];
    }
  }
  return [];
}

export function factionAction(
  state: GameState,
  countryId: string,
  factionId: string,
  action: 'bribe' | 'grant_ministry' | 'purge'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const f = c?.factions.find((x) => x.id === factionId);
  if (!c || !f) return { ok: false, msg: 'Örgüt bulunamadı.' };

  if (action === 'bribe') {
    const cost = 2500;
    if (c.economy.secretTreasury < cost && c.economy.treasury < cost) {
      return { ok: false, msg: 'Yetersiz bakiye (2.500 gerekli).' };
    }
    if (c.economy.secretTreasury >= cost) c.economy.secretTreasury -= cost;
    else c.economy.treasury -= cost;

    f.loyalty = Math.min(100, f.loyalty + 22);
    f.power = Math.min(100, f.power + 6);
    if (f.loyalty >= 42) f.betrayalWarningDays = undefined;
    return { ok: true, msg: `${f.name} örgütüne gizli ödeme yapıldı (+22 Sadakat).` };
  }

  if (action === 'grant_ministry') {
    f.hasMinistry = f.demandedMinistry || 'İçişleri';
    f.loyalty = Math.min(100, f.loyalty + 28);
    f.power = Math.min(100, f.power + 16);
    f.betrayalWarningDays = undefined;
    return {
      ok: true,
      msg: `${f.demandedMinistry || 'Bakanlık'} ${f.name} örgütüne verildi (+28 Sadakat, +16 Güç).`,
    };
  }

  // Temiz Eller / Purge
  if (c.economy.treasury < 3000) return { ok: false, msg: 'Tasfiye operasyonu için 3.000 bütçe gerekli.' };
  c.economy.treasury -= 3000;
  f.power = Math.max(5, f.power - 32);
  f.loyalty = Math.max(0, f.loyalty - 25);
  if (f.power <= 10) {
    f.isPurged = true;
    f.betrayalWarningDays = undefined;
    return { ok: true, msg: `${f.name} tamamen tasfiye edildi!` };
  }
  return { ok: true, msg: `Temiz Eller operasyonu: ${f.name} gücü %${f.power} seviyesine indirildi.` };
}

export function resolveBetrayalIntervention(
  state: GameState,
  countryId: string,
  factionId: string,
  action: 'negotiate' | 'preemptive_strike' | 'replace_leader'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const f = c?.factions.find((x) => x.id === factionId);
  if (!c || !f) return { ok: false, msg: 'Örgüt bulunamadı.' };

  if (action === 'negotiate') {
    if (c.economy.secretTreasury < 3500) return { ok: false, msg: 'Gizli kasada 3.500 bulunmalı.' };
    c.economy.secretTreasury -= 3500;
    f.loyalty = 65;
    f.betrayalWarningDays = undefined;
    return { ok: true, msg: `${f.name} ile gizli pazarlık yapıldı, ihanet önlendi.` };
  }
  if (action === 'preemptive_strike') {
    f.power = Math.max(10, f.power - 40);
    f.loyalty = 20;
    f.betrayalWarningDays = undefined;
    c.unrest = Math.min(100, c.unrest + 10);
    return { ok: true, msg: `Önleyici şafak baskınıyla ${f.name} hücreleri dağıtıldı.` };
  }
  // replace_leader
  if (c.economy.treasury < 4000) return { ok: false, msg: 'Bütçe 4.000 olmalı.' };
  c.economy.treasury -= 4000;
  f.loyalty = 70;
  f.power = Math.max(15, f.power - 15);
  f.betrayalWarningDays = undefined;
  return { ok: true, msg: `${f.name} başına devlet yanlısı yeni başkan atandı.` };
}

export function triggerArtificialCrisis(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isOppositionMode) return { ok: false, msg: 'İktidar yetkisi gerekiyor.' };
  c.ohalUntilDay = state.day + 365;
  c.nextElectionDay = Math.max(c.nextElectionDay, state.day + 365);
  c.legitimacy = Math.max(0, c.legitimacy - 12);
  c.unrest = Math.min(100, c.unrest + 14);
  return { ok: true, msg: 'OHAL ilan edildi! Seçimler 1 yıl ertelendi (-12 Meşruiyet).' };
}

export function banPoliticalParty(state: GameState, countryId: string, partyId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const p = c?.parties.find((x) => x.id === partyId);
  if (!c || !p || p.isRuling) return { ok: false, msg: 'Geçersiz parti.' };
  p.isBanned = true;
  c.legitimacy = Math.max(0, c.legitimacy - 10);
  c.unrest = Math.min(100, c.unrest + 12);
  return { ok: true, msg: `${p.name} yargı kararıyla kapatıldı.` };
}

export function formPartyAlliance(
  state: GameState,
  countryId: string,
  partyId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isStatelessOrg) return { ok: false, msg: 'Geçersiz ülke.' };
  const campName = (c.economy.oppositionCampaign?.partyName || c.partyName || '').toLocaleLowerCase('tr-TR');
  const myParty = c.isOppositionMode
    ? c.parties.find((x) => x.name.toLocaleLowerCase('tr-TR') === campName) || c.parties.find((x) => !x.isRuling)
    : c.parties.find((x) => x.isRuling) || c.parties[0];
  const target = c.parties.find((x) => x.id === partyId);
  if (!myParty || !target || myParty.id === target.id) return { ok: false, msg: 'Geçersiz parti seçimi.' };
  if (target.isBanned) return { ok: false, msg: 'Kapatılmış partiyle ittifak kurulamaz.' };
  const myBlocName = myParty.allianceName || (c.isOppositionMode ? 'Muhalefet İttifakı' : 'İktidar İttifakı');
  const myBlocColor = myParty.allianceColor || (c.isOppositionMode ? '#38bdf8' : '#f59e0b');
  if (target.allianceName && target.allianceName === myBlocName) {
    return { ok: false, msg: `${target.name} zaten ittifakınızda.` };
  }
  if (!myParty.allianceName) {
    myParty.allianceName = myBlocName;
    myParty.allianceColor = myBlocColor;
  }
  target.allianceName = myBlocName;
  target.allianceColor = myBlocColor;
  c.stability = Math.min(100, c.stability + 3);
  c.legitimacy = Math.min(100, c.legitimacy + 2);
  if (c.parliament && !c.isOppositionMode) {
    const bonusSeats = Math.max(8, Math.round((c.parliament.totalSeats * Math.min(25, target.popularity)) / 100));
    c.parliament.rulingSeats = Math.min(c.parliament.totalSeats - 10, c.parliament.rulingSeats + bonusSeats);
  }
  return {
    ok: true,
    msg: `${target.name} ile "${myBlocName}" kuruldu/genişletildi (+3 İstikrar, +2 Meşruiyet).`,
  };
}

export function breakPartyAlliance(
  state: GameState,
  countryId: string,
  partyId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || c.isStatelessOrg) return { ok: false, msg: 'Geçersiz ülke.' };
  const campName = (c.economy.oppositionCampaign?.partyName || c.partyName || '').toLocaleLowerCase('tr-TR');
  const myParty = c.isOppositionMode
    ? c.parties.find((x) => x.name.toLocaleLowerCase('tr-TR') === campName) || c.parties.find((x) => !x.isRuling)
    : c.parties.find((x) => x.isRuling) || c.parties[0];
  const target = c.parties.find((x) => x.id === partyId);
  if (!myParty || !target || myParty.id === target.id) return { ok: false, msg: 'Geçersiz parti seçimi.' };
  if (!target.allianceName || target.allianceName !== myParty.allianceName) {
    return { ok: false, msg: `${target.name} ile aktif ittifakınız yok.` };
  }
  const oldBloc = target.allianceName;
  target.allianceName = undefined;
  target.allianceColor = undefined;
  c.stability = Math.max(5, c.stability - 2);
  if (c.parliament && !c.isOppositionMode) {
    const lostSeats = Math.max(8, Math.round((c.parliament.totalSeats * Math.min(25, target.popularity)) / 100));
    c.parliament.rulingSeats = Math.max(25, c.parliament.rulingSeats - lostSeats);
  }
  return {
    ok: true,
    msg: `${target.name} ile "${oldBloc}" ittifakı sonlandırıldı (-2 İstikrar).`,
  };
}

export function oppositionAttemptCoup(
  state: GameState,
  countryId: string,
  bribeSecretAmount: number,
  acceptForeignAid: boolean
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.isOppositionMode) return { ok: false, msg: 'Muhalefette değilsiniz.' };
  const spend = Math.min(c.economy.secretTreasury, Math.max(0, bribeSecretAmount));
  c.economy.secretTreasury -= spend;

  const bonus = Math.min(0.22, spend / 50000) + (acceptForeignAid ? 0.14 : 0);
  const odds = Math.min(0.85, 0.45 + bonus);

  if (Math.random() < odds) {
    c.isOppositionMode = false;
    c.oppositionWaitUntilDay = undefined;
    c.government = 'military_dict';
    c.govLockedUntilDay = state.day + 365 * 10; // Locked 10 years!
    const coupParty = generateRandomPartyName({
      kind: 'coup',
      government: 'military_dict',
      exclude: [c.partyName, ...c.parties.map((p) => p.name)],
    });
    c.partyName = coupParty;
    c.parties = randomizePartiesOnPoliticalShift({
      countryId,
      government: 'military_dict',
      kind: 'coup',
      rulingPartyName: coupParty,
      region: c.region,
      civilizationId: c.civilizationId,
      existingParties: c.parties,
      excludeLeaderNames: getExcludedPlayerLeaderNames(state),
    });
    if (state.characters[c.leaderId] && c.parties[0]?.leaderName) {
      state.characters[c.leaderId].name = c.parties[0].leaderName;
    }
    c.legitimacy = 46;
    c.stability = Math.max(30, c.stability - 12);
    if (acceptForeignAid) {
      c.vassalOf = null;
      c.economy.debt += 15000;
    }
    return {
      ok: true,
      msg: `DARBE BAŞARILI! ${coupParty} yönetiminde Askeri Diktatörlük ilan edildi (Rejim 10 yıl kilitli).`,
    };
  }
  c.economy.secretTreasury = Math.round(c.economy.secretTreasury * 0.5);
  c.legitimacy = Math.max(5, c.legitimacy - 15);
  return {
    ok: false,
    msg: `DARBE BAŞARISIZ! Komutanlar son anda vazgeçti; gizli kasanın yarısına el konuldu.`,
  };
}

export function oppositionStartCivilWar(
  state: GameState,
  countryId: string,
  investSecret: number,
  hireMercenaries: boolean
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.isOppositionMode) return { ok: false, msg: 'Muhalefette değilsiniz.' };
  const spent = Math.min(c.economy.secretTreasury, Math.max(1000, investSecret));
  c.economy.secretTreasury -= spent;

  const owned = Object.values(state.provinces).filter((p) => p.owner === countryId);
  const splitCount = Math.max(1, Math.floor(owned.length * (0.28 + Math.min(0.25, spent / 60000))));
  const rebelProvs = owned.slice(-splitCount);

  const rebelTag = `REB_${countryId}`;
  c.isOppositionMode = false;
  c.oppositionWaitUntilDay = undefined;
  c.legitimacy = 50;

  const excludedLeaders = getExcludedPlayerLeaderNames(state);
  const rebelParty = generateRandomPartyName({
    kind: 'civil_war',
    government: c.government,
    exclude: [c.partyName, ...c.parties.map((p) => p.name)],
  });
  const playerCivilWarParty = generateRandomPartyName({
    kind: 'civil_war',
    government: c.government,
    exclude: [rebelParty, c.partyName],
  });
  c.partyName = playerCivilWarParty;
  c.parties = randomizePartiesOnPoliticalShift({
    countryId,
    government: c.government,
    kind: 'civil_war',
    rulingPartyName: playerCivilWarParty,
    rulingLeaderName: state.characters[c.leaderId]?.name,
    region: c.region,
    civilizationId: c.civilizationId,
    existingParties: c.parties,
    excludeLeaderNames: excludedLeaders,
  });

  // Create loyalist/provisional opponent country for civil war with random party and culturally matched leader
  const rebelLeaderId = `LDR_${rebelTag}_${state.day}`;
  const rebelParties = randomizePartiesOnPoliticalShift({
    countryId: rebelTag,
    government: c.government,
    kind: 'civil_war',
    rulingPartyName: rebelParty,
    region: c.region,
    civilizationId: c.civilizationId,
    excludeLeaderNames: [...excludedLeaders, state.characters[c.leaderId]?.name || ''].filter(Boolean),
    preservePlayerCreatedParties: false,
  });
  const rebelLeaderName =
    rebelParties[0]?.leaderName ||
    generateRandomPartyLeaderName({
      countryId: rebelTag,
      region: c.region,
      civilizationId: c.civilizationId,
      exclude: excludedLeaders,
    });
  state.characters[rebelLeaderId] = {
    id: rebelLeaderId,
    name: rebelLeaderName,
    age: 46,
    isAlive: true,
    role: 'leader',
    countryId: rebelTag,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    traits: ['old_general'],
    stats: { management: 26, admin: 26, military: 30, finance: 24, diplomacy: 25, intrigue: 26 },
    ambition: 60,
    opinionOfLeader: 50,
    memories: {},
    dna: generateRandomDNA('male', 'military'),
  };

  const govClone = {
    ...c,
    id: rebelTag,
    nameTR: `${c.nameTR} Geçici Hükümeti`,
    nameEN: `${c.nameEN} Provisional Gov`,
    leaderId: rebelLeaderId,
    partyName: rebelParty,
    parties: rebelParties,
    color: '#991b1b',
    isPlayer: false,
    relations: { [countryId]: { score: -100, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0, militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0 } },
  };
  state.countries[rebelTag] = govClone;
  c.relations[rebelTag] = {
    score: -100, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0,
    militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
  };

  // Player controls rebel provinces + mercenary/volunteer armies!
  const govProvs = owned.slice(0, owned.length - splitCount);
  for (const gp of govProvs) gp.owner = rebelTag;

  const unitCount = 2 + Math.floor(spent / 12000) + (hireMercenaries ? 2 : 0);
  for (let i = 0; i < unitCount; i++) {
    const p = rebelProvs[i % rebelProvs.length];
    if (!p) continue;
    const aid = `ARMY_CW_${state.day}_${i}`;
    state.armies[aid] = {
      id: aid,
      name: hireMercenaries && i >= unitCount - 2 ? `Paralı Öncü Tugayı ${i + 1}` : `İhtilal Alayı ${i + 1}`,
      ownerId: countryId,
      provinceId: p.id,
      targetProvinceId: null,
      moveProgress: 0,
      stance: 'attack',
      unitType: i % 3 === 0 ? 'armor' : 'infantry',
      manpower: 15000,
      morale: 90,
      supply: 95,
      generalId: null,
    };
  }

  const warId = `WAR_CW_${state.day}_${countryId}`;
  state.wars[warId] = {
    id: warId,
    name: `${c.nameTR} İç Savaşı`,
    attackers: [countryId],
    defenders: [rebelTag],
    startDay: state.day,
    warScore: 0,
    isCivilWar: true,
    targetCountryId: countryId,
  };

  bumpVisibilityRevision(state);
  return {
    ok: true,
    msg: `İÇ SAVAŞ BAŞLADI! ${rebelProvs.length} il ve ${unitCount} tugayla başkent üzerine yürüyün!`,
  };
}

export function resolveExileChoice(state: GameState, countryId: string, hostCountryId: string) {
  const c = state.countries[countryId];
  if (!c) return;
  c.isExileMode = true;
  c.exileHostId = hostCountryId;
  state.pendingModals.exileChoice = undefined;
}

export function exileAction(
  state: GameState,
  countryId: string,
  action: 'sleeper_cell' | 'return_invasion'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c || !c.isExileMode) return { ok: false, msg: 'Sürgünde değilsiniz.' };
  if (action === 'sleeper_cell') {
    if (c.economy.secretTreasury < 3000) return { ok: false, msg: '3.000 gizli kasa gerekli.' };
    c.economy.secretTreasury -= 3000;
    const coreProvs = Object.values(state.provinces).filter((p) => p.core === countryId && p.owner !== countryId);
    for (const p of coreProvs.slice(0, 3)) {
      p.unrest = (p.unrest || 0) + 25;
      p.loyalty = Math.max(0, p.loyalty - 20);
    }
    return { ok: true, msg: 'Anavatandaki uyuyan hücreler sabotaj başlattı!' };
  }
  // Return invasion
  if (c.economy.secretTreasury < 12000) return { ok: false, msg: 'Dönüş çıkarması için 12.000 gizli kasa gerekli.' };
  c.economy.secretTreasury -= 12000;
  c.isExileMode = false;
  const targetProv =
    Object.values(state.provinces).find((p) => p.core === countryId) ||
    Object.values(state.provinces).find((p) => p.owner !== countryId);
  if (targetProv) {
    const prevOwner = targetProv.owner;
    targetProv.owner = countryId;
    for (let i = 0; i < 3; i++) {
      const aid = `ARMY_EX_${state.day}_${i}`;
      state.armies[aid] = {
        id: aid,
        name: `Sürgün Kurtuluş Tümeni ${i + 1}`,
        ownerId: countryId,
        provinceId: targetProv.id,
        targetProvinceId: null,
        moveProgress: 0,
        stance: 'attack',
        unitType: i === 0 ? 'armor' : 'infantry',
        manpower: 16000,
        morale: 95,
        supply: 100,
        generalId: null,
      };
    }
    if (prevOwner && prevOwner !== countryId) {
      c.relations[prevOwner] = {
        score: -100, atWar: true, allianceUntilDay: 0, nonAggressionUntilDay: 0,
        militaryAccess: false, embargo: true, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: 0,
      };
      if (state.countries[prevOwner]) {
        state.countries[prevOwner].relations[countryId] = { ...c.relations[prevOwner] };
      }
      const warId = `WAR_RET_${state.day}`;
      state.wars[warId] = {
        id: warId,
        name: `${c.nameTR} Dönüş Savaşı`,
        attackers: [countryId],
        defenders: [prevOwner],
        startDay: state.day,
        warScore: 0,
      };
    }
  }
  return { ok: true, msg: 'Sürgün ordusu anavatana çıkarma yaptı!' };
}

export function resolveRegencyChoice(
  state: GameState,
  countryId: string,
  regentType: 'cleric' | 'economist' | 'marshal',
  hirePraetorian: boolean
) {
  const c = state.countries[countryId];
  if (!c) return;
  c.regentId = regentType;
  c.throneLoyalty = hirePraetorian ? 90 : 75;
  if (hirePraetorian) {
    c.economy.treasury = Math.max(0, c.economy.treasury - 4000);
  }
  state.pendingModals.regencyChoice = undefined;
}

export function attemptEarlyCoronation(state: GameState, countryId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const leader = c ? state.characters[c.leaderId] : null;
  if (!c || !leader || !c.regentId) return { ok: false, msg: 'Naip dönemi aktif değil.' };
  if (leader.age < 16) return { ok: false, msg: 'Erken tahta çıkış için varis en az 16 yaşında olmalı.' };

  if (Math.random() < (c.throneLoyalty || 70) / 100) {
    c.regentId = null;
    c.throneLoyalty = 100;
    return { ok: true, msg: `${leader.name} naibi görevden aldı ve tam yetkiyle tahta oturdu!` };
  }
  c.throneLoyalty = Math.max(10, (c.throneLoyalty || 50) - 25);
  return { ok: false, msg: 'Naip yetki devrini reddetti! Sarayda gerginlik arttı.' };
}

export function appointGeneralFromPool(state: GameState, countryId: string, name: string): Character {
  const id = `GEN_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const specs: Character['specialty'][] = ['blitzkrieg', 'defense', 'logistics', 'armor', 'charisma'];
  const c: Character = {
    id,
    name,
    age: 34 + Math.floor(Math.random() * 18),
    isAlive: true,
    role: 'general',
    countryId,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    specialty: specs[Math.floor(Math.random() * specs.length)],
    traits: [],
    stats: {
      management: 24,
      admin: 26,
      military: 36 + Math.floor(Math.random() * 14),
      finance: 20,
      diplomacy: 22,
      intrigue: 24,
    },
    ambition: 50,
    opinionOfLeader: 75,
    memories: {},
    dna: generateRandomDNA('male', 'military'),
  };
  state.characters[id] = c;
  return c;
}

export interface FactionLeaderAssignOptions {
  leaderMode: 'new' | 'existing';
  existingCharId?: string;
  leaderName?: string;
  gender?: 'male' | 'female';
  civilizationId?: string;
  religionId?: string;
}

export function createPlayerFaction(
  state: GameState,
  actingCountryId: string,
  opts: FactionLeaderAssignOptions & {
    name: string;
    archetype: Faction['archetype'];
    demandedMinistry?: string;
    targetCountryId?: string;
  }
): { ok: boolean; msg: string; factionId?: string; targetCountryId?: string } {
  const sponsorC = state.countries[actingCountryId];
  if (!sponsorC) return { ok: false, msg: 'Ülke bulunamadı.' };

  const targetId =
    opts.targetCountryId && state.countries[opts.targetCountryId] ? opts.targetCountryId : actingCountryId;
  const targetC = state.countries[targetId];
  if (!targetC) return { ok: false, msg: 'Hedef ülke bulunamadı.' };

  const cleanName = opts.name.trim();
  if (!cleanName) return { ok: false, msg: 'Örgüt veya tarikat adı boş bırakılamaz.' };

  const isForeign = targetId !== actingCountryId;
  const isExileHostBuild = Boolean(sponsorC.isExileMode && targetId === sponsorC.exileHostId);
  const cost = isExileHostBuild ? 2500 : isForeign ? 3500 : 2000;
  if (isForeign || sponsorC.isExileMode) {
    if (sponsorC.economy.secretTreasury < cost && (sponsorC.isExileMode || sponsorC.economy.treasury < cost)) {
      return {
        ok: false,
        msg: `${isExileHostBuild ? 'Sığındığınız ülkede' : 'Yabancı ülkede'} örgüt kurmak için ${cost.toLocaleString()} kişisel servet (gizli kasa) gerekli.`,
      };
    }
    if (sponsorC.economy.secretTreasury >= cost) sponsorC.economy.secretTreasury -= cost;
    else sponsorC.economy.treasury -= cost;
  } else {
    if (sponsorC.economy.treasury < cost) {
      return { ok: false, msg: 'Yeni örgüt/tarikat kurmak için 2.000 hazine gerekli.' };
    }
    sponsorC.economy.treasury -= cost;
  }

  const civId = opts.civilizationId || targetC.civilizationId;
  const relId = opts.religionId || targetC.religionId;
  const targetProvs = Object.values(state.provinces).filter((p) => p.owner === targetId);
  const ownedProv = isForeign
    ? targetProvs.find((p) => !p.isCapital) || targetProvs[0]
    : targetProvs.find((p) => p.isCapital) || targetProvs[0];

  let leaderChar: Character | undefined;
  if (opts.leaderMode === 'existing' && opts.existingCharId) {
    leaderChar = state.characters[opts.existingCharId];
    if (!leaderChar || !leaderChar.isAlive) {
      return { ok: false, msg: 'Seçilen kişi hayatta değil veya bulunamadı.' };
    }
    if (opts.civilizationId) leaderChar.civilizationId = opts.civilizationId;
    if (opts.religionId) leaderChar.religionId = opts.religionId;
  } else {
    const newId = `FACLDR_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const resolvedName =
      opts.leaderName?.trim() ||
      generateRandomPartyLeaderName({
        countryId: targetId,
        region: targetC.region,
        civilizationId: civId,
        gender: opts.gender,
      });
    leaderChar = {
      id: newId,
      name: resolvedName,
      age: 34 + Math.floor(Math.random() * 18),
      isAlive: true,
      role: 'minister',
      countryId: targetId,
      originCountryId: actingCountryId,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: [],
      stats: {
        management: 28,
        admin: 28,
        military: 26,
        finance: 26,
        diplomacy: 28,
        intrigue: 34,
      },
      ambition: 50,
      opinionOfLeader: 95,
      memories: {},
      civilizationId: civId,
      religionId: relId,
      dna: generateRandomDNA(opts.gender || 'male', opts.archetype === 'religious' ? 'traditional' : 'suit'),
    };
    state.characters[newId] = leaderChar;
  }

  const facId = `FAC_${targetId}_CUSTOM_${Date.now()}`;
  const fac: Faction = {
    id: facId,
    name: cleanName,
    archetype: opts.archetype,
    strongholdProvinces: ownedProv ? [ownedProv.id] : [],
    power: isForeign ? 26 : 28,
    loyalty: 92,
    hasMinistry: null,
    isPurged: false,
    demandedMinistry: opts.demandedMinistry?.trim() || 'İstihbarat & İçişleri',
    isPlayerControlled: Boolean(sponsorC.isPlayer),
    sponsorCountryId: isForeign ? actingCountryId : undefined,
    leaderCharId: leaderChar.id,
    leaderName: leaderChar.name,
    civilizationId: leaderChar.civilizationId || civId,
    religionId: leaderChar.religionId || relId,
  };

  targetC.factions.push(fac);
  if (isForeign && !sponsorC.isPlayer && targetId === state.playerCountryId) {
    state.news.unshift({
      id: `n_aicult_${state.day}_${facId}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'intrigue',
      isHeadline: true,
      title: `YABANCI ÖRGÜT SIZMASI: ${targetC.nameTR}!`,
      body: `İstihbarat raporları, ${sponsorC.nameTR} destekli "${cleanName}" (${leaderChar.name}) adlı gizli yapılanmanın ülke içinde örgütlendiğini saptadı!`,
      countryId: targetId,
    });
  }
  return {
    ok: true,
    factionId: facId,
    targetCountryId: targetId,
    msg: isForeign
      ? `${targetC.nameTR} içinde gizli yapılanma kuruldu: ${cleanName} (Lider: ${leaderChar.name}).`
      : `${cleanName} kuruldu! Başına ${leaderChar.name} atandı.`,
  };
}

export function fundForeignFaction(
  state: GameState,
  sponsorCountryId: string,
  targetCountryId: string,
  factionId: string
): { ok: boolean; msg: string } {
  const sponsorC = state.countries[sponsorCountryId];
  const targetC = state.countries[targetCountryId];
  const fac = targetC?.factions.find((f) => f.id === factionId && !f.isPurged);
  if (!sponsorC || !targetC || !fac) return { ok: false, msg: 'Yabancı örgüt bulunamadı.' };

  const cost = 2500;
  if (sponsorC.economy.secretTreasury < cost && sponsorC.economy.treasury < cost) {
    return { ok: false, msg: 'Finansman için 2.500 gizli kasa veya hazine gerekli.' };
  }
  if (sponsorC.economy.secretTreasury >= cost) sponsorC.economy.secretTreasury -= cost;
  else sponsorC.economy.treasury -= cost;

  fac.power = Math.min(100, fac.power + 18);
  fac.loyalty = Math.min(100, fac.loyalty + 14);
  for (const pid of fac.strongholdProvinces) {
    const p = state.provinces[pid];
    if (p && p.owner === targetCountryId) {
      p.unrest = Math.min(100, (p.unrest || 0) + 14);
      p.loyalty = Math.max(10, p.loyalty - 10);
    }
  }
  targetC.unrest = Math.min(100, targetC.unrest + 5);

  return {
    ok: true,
    msg: `${targetC.nameTR} içindeki ${fac.name} silahlandırıldı (Güç %${Math.round(fac.power)}).`,
  };
}

export function launchForeignFactionCivilWar(
  state: GameState,
  sponsorCountryId: string,
  targetCountryId: string,
  factionId: string
): { ok: boolean; msg: string; warId?: string; rebelCountryId?: string } {
  const sponsorC = state.countries[sponsorCountryId];
  const targetC = state.countries[targetCountryId];
  const fac = targetC?.factions.find((f) => f.id === factionId && !f.isPurged);
  if (!sponsorC || !targetC || !fac) return { ok: false, msg: 'Örgüt veya hedef ülke bulunamadı.' };

  const alreadyActive = Object.values(state.wars).some(
    (w) => w.isFactionCivilWar && w.factionId === fac.id && w.targetCountryId === targetCountryId
  );
  if (alreadyActive) {
    return { ok: false, msg: `${fac.name} için iç savaş zaten devam ediyor!` };
  }

  const cost = 4000;
  if (sponsorC.economy.secretTreasury < cost && sponsorC.economy.treasury < cost) {
    return { ok: false, msg: 'İç savaş başlatmak için 4.000 gizli kasa veya hazine gerekli.' };
  }
  if (sponsorC.economy.secretTreasury >= cost) sponsorC.economy.secretTreasury -= cost;
  else sponsorC.economy.treasury -= cost;

  const owned = Object.values(state.provinces).filter((p) => p.owner === targetCountryId);
  if (owned.length === 0) return { ok: false, msg: 'Hedef ülkenin aktif toprağı yok.' };

  const civId = `CIV_${targetCountryId}_${state.day}`;
  const nonCap = owned.filter((p) => !p.isCapital);
  const desiredCount =
    owned.length <= 1
      ? 0
      : Math.max(1, Math.min(nonCap.length, Math.floor(owned.length * Math.min(0.42, 0.14 + fac.power / 240))));

  const strongholdId = fac.strongholdProvinces[0];
  const strongholdProv =
    (strongholdId ? nonCap.find((p) => p.id === strongholdId) : undefined) || nonCap[0];

  const rebelProvs: typeof owned = [];
  if (desiredCount > 0 && strongholdProv) {
    rebelProvs.push(strongholdProv);
    const seen = new Set<number>([strongholdProv.id]);
    const queue = [...strongholdProv.neighbors];
    while (rebelProvs.length < desiredCount && queue.length > 0) {
      const nId = queue.shift()!;
      if (seen.has(nId)) continue;
      seen.add(nId);
      const np = nonCap.find((p) => p.id === nId);
      if (np) {
        rebelProvs.push(np);
        queue.push(...np.neighbors);
      }
    }
    for (const p of nonCap) {
      if (rebelProvs.length >= desiredCount) break;
      if (!seen.has(p.id)) {
        rebelProvs.push(p);
        seen.add(p.id);
      }
    }
  }

  const rebelGov: Country['government'] =
    fac.archetype === 'religious'
      ? 'one_party'
      : fac.archetype === 'bureaucracy'
      ? 'military_dict'
      : 'republic';

  const excludedLeaders = getExcludedPlayerLeaderNames(state);
  const rebelParty = generateRandomPartyName({
    kind: 'civil_war',
    government: rebelGov,
    exclude: [targetC.partyName, ...targetC.parties.map((p) => p.name)],
  });

  let leaderChar = fac.leaderCharId ? state.characters[fac.leaderCharId] : undefined;
  let leaderId = leaderChar?.id || `LDR_${civId}`;
  const leaderName =
    fac.leaderName ||
    leaderChar?.name ||
    generateRandomPartyLeaderName({
      countryId: civId,
      region: targetC.region,
      civilizationId: fac.civilizationId || targetC.civilizationId,
      exclude: excludedLeaders,
    });

  if (leaderChar && leaderChar.isAlive) {
    leaderChar.originCountryId = leaderChar.originCountryId || leaderChar.countryId || sponsorCountryId;
    leaderChar.countryId = civId;
    leaderChar.role = 'leader';
    leaderChar.opinionOfLeader = 95;
  } else {
    leaderChar = {
      id: leaderId,
      name: leaderName,
      age: 41,
      isAlive: true,
      role: 'leader',
      countryId: civId,
      originCountryId: sponsorCountryId,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: ['charismatic_orator'],
      stats: { management: 28, admin: 27, military: 31, finance: 25, diplomacy: 27, intrigue: 32 },
      ambition: 55,
      opinionOfLeader: 95,
      memories: {},
      civilizationId: fac.civilizationId || targetC.civilizationId,
      religionId: fac.religionId || targetC.religionId,
      dna: generateRandomDNA('male', fac.archetype === 'religious' ? 'traditional' : 'military'),
    };
    state.characters[leaderId] = leaderChar;
  }

  const rebelParties = randomizePartiesOnPoliticalShift({
    countryId: civId,
    government: rebelGov,
    kind: 'civil_war',
    rulingPartyName: rebelParty,
    rulingLeaderName: leaderName,
    isPlayerCreatedRuling: true,
    region: targetC.region,
    civilizationId: fac.civilizationId || targetC.civilizationId,
    excludeLeaderNames: excludedLeaders,
    preservePlayerCreatedParties: false,
  });

  const palette = ['#f59e0b', '#10b981', '#06b6d4', '#e11d48', '#8b5cf6'];
  const rebelColor = palette[Math.floor(Math.random() * palette.length)];

  state.countries[civId] = {
    ...targetC,
    id: civId,
    iso2: 'RV',
    nameTR: `${fac.name} Cephesi`,
    nameEN: `${fac.name} Front`,
    partyName: rebelParty,
    parties: rebelParties,
    government: rebelGov,
    color: rebelColor,
    religionId: fac.religionId || targetC.religionId,
    civilizationId: fac.civilizationId || targetC.civilizationId,
    leaderId,
    isPlayer: false,
    vassalOf: null,
    sponsoredBy: sponsorCountryId,
    stability: 58,
    legitimacy: 62,
    unrest: 12,
    economy: {
      ...targetC.economy,
      treasury: 14000,
      secretTreasury: 3000,
      debt: 0,
      resources: { ...targetC.economy.resources, oil: Math.max(40, targetC.economy.resources.oil), food: Math.max(50, targetC.economy.resources.food) },
    },
    factions: [],
    relations: {
      [targetCountryId]: {
        score: -100,
        atWar: true,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        embargo: true,
        casusBelliUntilDay: 0,
        truceUntilDay: 0,
        lastEnvoyDay: state.day,
      },
      [sponsorCountryId]: {
        score: 85,
        atWar: false,
        allianceUntilDay: state.day + 365 * 5,
        nonAggressionUntilDay: state.day + 365 * 5,
        militaryAccess: true,
        embargo: false,
        casusBelliUntilDay: 0,
        truceUntilDay: 0,
        lastEnvoyDay: state.day,
      },
    },
  };

  targetC.relations[civId] = {
    score: -100,
    atWar: true,
    allianceUntilDay: 0,
    nonAggressionUntilDay: 0,
    militaryAccess: false,
    embargo: true,
    casusBelliUntilDay: 0,
    truceUntilDay: 0,
    lastEnvoyDay: state.day,
  };
  sponsorC.relations[civId] = { ...state.countries[civId].relations[sponsorCountryId] };

  for (let i = 0; i < rebelProvs.length; i++) {
    const rp = rebelProvs[i];
    rp.owner = civId;
    rp.occupiedBy = null;
    rp.occupationProgress = 0;
    rp.isCapital = i === 0;
    rp.loyalty = 82;
  }

  // Spawn rebel armed divisions based on faction power
  const spawnProvs = rebelProvs.length > 0 ? rebelProvs : [owned[0]];
  const unitCount = Math.max(2, Math.min(5, 2 + Math.floor(fac.power / 28)));
  for (let i = 0; i < unitCount; i++) {
    const sp = spawnProvs[i % spawnProvs.length];
    const aid = `ARMY_CIV_${state.day}_${i}_${Math.floor(Math.random() * 999)}`;
    state.armies[aid] = {
      id: aid,
      name: `${fac.name} ${i === 0 ? 'Öncü Tugayı' : `Direniş Alayı ${i + 1}`}`,
      ownerId: civId,
      provinceId: sp.id,
      targetProvinceId: null,
      destinationProvinceId: null,
      routeQueue: [],
      orderType: 'attack',
      moveProgress: 0,
      stance: 'attack',
      unitType: i === 0 ? 'armor' : i % 2 === 0 ? 'infantry' : 'militia',
      manpower: 12000 + Math.round(fac.power * 60),
      morale: 88,
      supply: 95,
      equipment: 92,
      training: 74,
      generalId: null,
      factionId: fac.id,
    };
  }

  // Remove the underground faction cell inside targetC since it is now in open armed rebellion
  targetC.factions = targetC.factions.filter((x) => x.id !== fac.id);
  targetC.unrest = Math.min(100, targetC.unrest + 18);
  targetC.stability = Math.max(12, targetC.stability - 10);

  const warId = `WAR_CIV_${state.day}_${targetCountryId}`;
  state.wars[warId] = {
    id: warId,
    name: `${targetC.nameTR} - ${fac.name} İç Savaşı`,
    attackers: [civId],
    defenders: [targetCountryId],
    startDay: state.day,
    warScore: 0,
    attackerCasualties: 0,
    defenderCasualties: 0,
    attackerBattlesWon: 0,
    defenderBattlesWon: 0,
    isCivilWar: true,
    isFactionCivilWar: true,
    sponsorCountryId,
    factionId: fac.id,
    targetCountryId,
  };

  const dateStr = formatGameDate(state);
  state.news.unshift({
    id: `n_fciv_${state.day}_${targetCountryId}`,
    day: state.day,
    dateStr,
    category: 'war',
    isHeadline: true,
    title: `DIŞ DESTEKLİ İÇ SAVAŞ: ${targetC.nameTR} Topraklarında ${fac.name} Ayaklandı!`,
    body: `${leaderName} önderliğindeki ${fac.name} kuvvetleri ${spawnProvs.length} bölgede silahlı başkaldırı başlattı.`,
    countryId: civId,
  });

  bumpVisibilityRevision(state);
  return {
    ok: true,
    warId,
    rebelCountryId: civId,
    msg: `${targetC.nameTR} içinde ${fac.name} iç savaşı başlatıldı (${unitCount} tugay, ${spawnProvs.length} il)!`,
  };
}

export function settleSponsoredCivilWarPartition(
  state: GameState,
  warId: string,
  opts?: { newStateName?: string; makeVassal?: boolean }
): { ok: boolean; msg: string; newCountryId?: string } {
  const war = state.wars[warId];
  if (!war || !war.isFactionCivilWar) return { ok: false, msg: 'Sponsorlu iç savaş bulunamadı.' };

  const civId = [...war.attackers, ...war.defenders].find((id) => id.startsWith('CIV_'));
  const targetId = war.targetCountryId || [...war.attackers, ...war.defenders].find((id) => id !== civId);
  if (!civId || !targetId) return { ok: false, msg: 'İç savaş tarafları eksik.' };

  const civC = state.countries[civId];
  const targetC = state.countries[targetId];
  const sponsorId = war.sponsorCountryId || civC?.sponsoredBy;
  const sponsorC = sponsorId ? state.countries[sponsorId] : undefined;
  const dateStr = formatGameDate(state);

  // Any province owned by CIV_ OR currently occupied by CIV_ becomes permanent territory of the new state!
  const allHeldByCiv = Object.values(state.provinces).filter(
    (p) => p.owner === civId || p.occupiedBy === civId
  );

  // Close related active battles
  for (const [bId, bat] of Object.entries(state.battles || {})) {
    if (bat.warId === warId) {
      for (const aId of [...bat.attackerArmyIds, ...bat.defenderArmyIds]) {
        if (state.armies[aId]) state.armies[aId].inBattleId = null;
      }
      delete state.battles![bId];
    }
  }

  // Clear war flags & set truce
  if (civC && targetC) {
    civC.relations[targetId] = {
      ...(civC.relations[targetId] || {
        score: -55,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        embargo: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: state.day,
      }),
      atWar: false,
      truceUntilDay: state.day + 365 * 3,
    };
    targetC.relations[civId] = {
      ...(targetC.relations[civId] || {
        score: -55,
        allianceUntilDay: 0,
        nonAggressionUntilDay: 0,
        militaryAccess: false,
        embargo: false,
        casusBelliUntilDay: 0,
        lastEnvoyDay: state.day,
      }),
      atWar: false,
      truceUntilDay: state.day + 365 * 3,
    };
  }
  delete state.wars[warId];

  // Clear temporary occupation flags between the two sides
  for (const p of Object.values(state.provinces)) {
    if (p.owner === civId && p.occupiedBy === targetId) {
      p.occupiedBy = null;
      p.occupationProgress = 0;
    }
  }

  if (allHeldByCiv.length === 0 || !civC) {
    // Rebellion crushed completely -> clean up CIV_
    delete state.countries[civId];
    for (const a of Object.values(state.armies)) {
      if (a.ownerId === civId) delete state.armies[a.id];
    }
    return {
      ok: true,
      msg: `İç savaş sona erdi; isyancı güçlerin toprağı kalmadığı için hükümet duruma hakim oldu.`,
    };
  }

  // Transfer all held & occupied territories permanently into the newly established sovereign state!
  for (const p of allHeldByCiv) {
    p.owner = civId;
    p.occupiedBy = null;
    p.occupationProgress = 0;
    p.loyalty = Math.max(70, p.loyalty);
  }

  // Ensure new state has a clear capital (highest population held province)
  const sortedHeld = [...allHeldByCiv].sort((a, b) => b.population - a.population);
  for (const p of sortedHeld) p.isCapital = false;
  if (sortedHeld[0]) {
    sortedHeld[0].isCapital = true;
    civC.capital = sortedHeld[0].name;
  }

  // Ensure target still has a capital if it kept provinces
  const targetRemaining = Object.values(state.provinces).filter((p) => p.owner === targetId);
  if (targetRemaining.length > 0 && !targetRemaining.some((p) => p.isCapital)) {
    const newTargetCap = [...targetRemaining].sort((a, b) => b.population - a.population)[0];
    newTargetCap.isCapital = true;
    if (targetC) targetC.capital = newTargetCap.name;
  }

  const finalName =
    opts?.newStateName?.trim() ||
    (targetRemaining.length > 0
      ? `Yeni ${civC.nameTR.replace(' Cephesi', '')} Devleti`
      : `${targetC?.nameTR || civC.nameTR} Halk Yönetimi`);
  civC.nameTR = finalName;
  civC.nameEN = finalName;
  civC.vassalOf = (opts?.makeVassal ?? true) && sponsorId ? sponsorId : null;
  civC.legitimacy = 74;
  civC.stability = 68;
  civC.population = allHeldByCiv.reduce((s, p) => s + p.population, 0);
  civC.initialProvinceCount = Math.max(1, allHeldByCiv.length);
  if (targetC) {
    const totalProvsNow = Math.max(1, allHeldByCiv.length + targetRemaining.length);
    const share = allHeldByCiv.length / totalProvsNow;
    if (targetC.basePowerScore) {
      civC.basePowerScore = Math.round(targetC.basePowerScore * share);
    }
    civC.areaKm2 = Math.max(1000, Math.round(targetC.areaKm2 * share));
    if (targetRemaining.length > 0) {
      targetC.population = Math.max(100000, targetRemaining.reduce((s, p) => s + p.population, 0));
      targetC.areaKm2 = Math.max(1000, Math.round(targetC.areaKm2 * (1 - share)));
    }
  }

  if (sponsorC && sponsorId) {
    civC.relations[sponsorId] = {
      score: 92,
      atWar: false,
      allianceUntilDay: state.day + 365 * 6,
      nonAggressionUntilDay: state.day + 365 * 6,
      militaryAccess: true,
      embargo: false,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: state.day,
    };
    sponsorC.relations[civId] = { ...civC.relations[sponsorId] };
  }
  recomputeGlobalRanks(state);
  bumpVisibilityRevision(state);

  const leaderName = state.characters[civC.leaderId]?.name || civC.parties[0]?.leaderName || 'Devlet Başkanı';
  state.news.unshift({
    id: `n_newstate_${state.day}_${civId}`,
    day: state.day,
    dateStr,
    category: 'diplomacy',
    isHeadline: true,
    title: `YENİ DEVLET İLAN EDİLDİ: ${civC.nameTR}!`,
    body: `${leaderName} liderliğindeki güçler barış antlaşmasıyla ${allHeldByCiv.length} ilde bağımsızlığını tescilledi${civC.vassalOf && sponsorC ? ` (${sponsorC.nameTR} himayesinde)` : ''}.`,
    countryId: civId,
  });

  return {
    ok: true,
    newCountryId: civId,
    msg: `Barış imzalandı! ${allHeldByCiv.length} ilde "${civC.nameTR}" resmen kuruldu.`,
  };
}

export function assignFactionLeader(
  state: GameState,
  countryId: string,
  factionId: string,
  opts: FactionLeaderAssignOptions
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const f = c?.factions.find((x) => x.id === factionId);
  if (!c || !f) return { ok: false, msg: 'Örgüt bulunamadı.' };

  const civId = opts.civilizationId || f.civilizationId || c.civilizationId;
  const relId = opts.religionId || f.religionId || c.religionId;

  let leaderChar: Character | undefined;
  if (opts.leaderMode === 'existing' && opts.existingCharId) {
    leaderChar = state.characters[opts.existingCharId];
    if (!leaderChar || !leaderChar.isAlive) {
      return { ok: false, msg: 'Seçilen kişi hayatta değil veya bulunamadı.' };
    }
  } else {
    const newId = `FACLDR_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const resolvedName =
      opts.leaderName?.trim() ||
      generateRandomPartyLeaderName({
        countryId,
        region: c.region,
        civilizationId: civId,
        gender: opts.gender,
      });
    leaderChar = {
      id: newId,
      name: resolvedName,
      age: 34 + Math.floor(Math.random() * 18),
      isAlive: true,
      role: 'minister',
      countryId,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: [],
      stats: {
        management: 28,
        admin: 28,
        military: 26,
        finance: 26,
        diplomacy: 28,
        intrigue: 34,
      },
      ambition: 50,
      opinionOfLeader: 95,
      memories: {},
      civilizationId: civId,
      religionId: relId,
      dna: generateRandomDNA(opts.gender || 'male', f.archetype === 'religious' ? 'traditional' : 'suit'),
    };
    state.characters[newId] = leaderChar;
  }

  f.leaderCharId = leaderChar.id;
  f.leaderName = leaderChar.name;
  f.civilizationId = leaderChar.civilizationId || civId;
  f.religionId = leaderChar.religionId || relId;
  f.loyalty = Math.min(100, f.loyalty + 15);
  f.betrayalWarningDays = undefined;
  return {
    ok: true,
    msg: `${f.name} liderliği ${leaderChar.name} isimli kişiye devredildi.`,
  };
}

export function attemptExileHostTakeover(
  state: GameState,
  playerCountryId: string,
  factionId: string,
  mode: 'coup' | 'civil_war'
): { ok: boolean; seized?: boolean; msg: string; warId?: string } {
  const playerC = state.countries[playerCountryId];
  if (!playerC || !playerC.isExileMode || !playerC.exileHostId) {
    return { ok: false, msg: 'Sürgün veya ev sahibi ülke bulunamadı.' };
  }
  const hostId = playerC.exileHostId;
  const hostC = state.countries[hostId];
  if (!hostC) return { ok: false, msg: 'Sığınılan ülke aktif değil.' };

  const fac = hostC.factions.find((f) => f.id === factionId && !f.isPurged);
  if (!fac) return { ok: false, msg: 'Sığınılan ülkede bu örgüte ulaşılamadı.' };

  if (mode === 'civil_war') {
    const res = launchForeignFactionCivilWar(state, playerCountryId, hostId, fac.id);
    if (!res.ok) return res;
    return {
      ok: true,
      warId: res.warId,
      msg: `Sürgündeki ${fac.name} örgütünüz ${hostC.nameTR} içinde silahlı ayaklanma başlattı!`,
    };
  }

  const cost = 5500;
  if (playerC.economy.secretTreasury < cost) {
    return { ok: false, msg: `Ev sahibi ülkede darbe için ${cost.toLocaleString('tr-TR')} kişisel servet gerekli.` };
  }
  playerC.economy.secretTreasury -= cost;

  const leader = state.characters[playerC.leaderId];
  const odds = Math.min(
    0.88,
    0.26 +
      fac.power * 0.0044 +
      ((leader?.stats.intrigue || 25) * 0.0035) +
      Math.max(0, 60 - hostC.stability) * 0.004 +
      (hostC.unrest || 0) * 0.003
  );

  if (Math.random() >= odds) {
    fac.power = Math.max(10, fac.power - 18);
    hostC.unrest = Math.min(100, hostC.unrest + 8);
    if (hostC.relations[playerCountryId]) {
      hostC.relations[playerCountryId].score = Math.max(-100, hostC.relations[playerCountryId].score - 25);
    }
    return {
      ok: false,
      seized: false,
      msg: `${hostC.nameTR} içindeki ${fac.name} darbe girişimi başarısız oldu! Kişisel servet harcandı ve örgüt yıprandı.`,
    };
  }

  const hostProvs = Object.values(state.provinces).filter((p) => p.owner === hostId);
  for (const p of hostProvs) {
    p.owner = playerCountryId;
    p.occupiedBy = null;
    p.occupationProgress = 0;
    p.loyalty = Math.max(58, p.loyalty - 8);
  }
  const hostArmies = Object.values(state.armies).filter((a) => a.ownerId === hostId);
  hostArmies.forEach((a, idx) => {
    if (idx % 2 === 0) a.ownerId = playerCountryId;
    else delete state.armies[a.id];
  });

  playerC.isExileMode = false;
  playerC.exileHostId = null;
  playerC.isOppositionMode = false;
  playerC.nameTR = `${hostC.nameTR} (${playerC.partyName})`;
  playerC.nameEN = `${hostC.nameEN} (${playerC.partyName})`;
  playerC.capital = hostC.capital;
  playerC.population = hostProvs.reduce((s, p) => s + p.population, 0);
  playerC.areaKm2 = hostC.areaKm2;
  playerC.economy.treasury = Math.max(8000, Math.round(hostC.economy.treasury * 0.8));
  playerC.economy.resources = { ...hostC.economy.resources };
  playerC.legitimacy = 56;
  playerC.stability = 58;
  delete state.countries[hostId];
  recomputeGlobalRanks(state);

  const dateStr = formatGameDate(state);
  state.news.unshift({
    id: `n_exile_coup_${state.day}`,
    day: state.day,
    dateStr,
    category: 'crisis',
    isHeadline: true,
    title: `SÜRGÜNDE TARİHİ DARBE: ${leader?.name || 'Sürgün Lideri'} ${hostC.nameTR} Yönetimine El Koydu!`,
    body: `Kişisel servetiyle kurduğu ${fac.name} örgütü üzerinden harekete geçen sürgün lideri, ${hostC.nameTR} devletini ele geçirerek yeni iktidarını ilan etti!`,
    countryId: playerCountryId,
  });

  return {
    ok: true,
    seized: true,
    msg: `DARBE ZAFERİ! ${hostC.nameTR} yönetimi ${fac.name} örgütünüzle tamamen ele geçirildi!`,
  };
}

export function assumeExilePartitionControl(
  state: GameState,
  playerCountryId: string,
  warId: string
): { ok: boolean; msg: string } {
  const playerC = state.countries[playerCountryId];
  if (!playerC || !playerC.isExileMode) return { ok: false, msg: 'Sürgün modu aktif değil.' };
  const res = settleSponsoredCivilWarPartition(state, warId, { makeVassal: false });
  if (!res.ok || !res.newCountryId) return res;

  const newC = state.countries[res.newCountryId];
  const heldProvs = Object.values(state.provinces).filter((p) => p.owner === res.newCountryId);
  if (heldProvs.length === 0) return { ok: false, msg: 'Ele geçirilmiş toprak bulunamadı.' };

  for (const p of heldProvs) {
    p.owner = playerCountryId;
    p.occupiedBy = null;
    p.occupationProgress = 0;
  }
  for (const a of Object.values(state.armies)) {
    if (a.ownerId === res.newCountryId) a.ownerId = playerCountryId;
  }
  playerC.isExileMode = false;
  playerC.exileHostId = null;
  playerC.isOppositionMode = false;
  if (newC) {
    playerC.nameTR = newC.nameTR;
    playerC.nameEN = newC.nameEN;
    playerC.capital = newC.capital;
    playerC.population = heldProvs.reduce((s, p) => s + p.population, 0);
    playerC.areaKm2 = newC.areaKm2;
    playerC.economy.treasury = Math.max(6500, newC.economy.treasury);
    delete state.countries[res.newCountryId];
  }
  recomputeGlobalRanks(state);
  return {
    ok: true,
    msg: `Sürgün mücadelesi zafere ulaştı! ${playerC.nameTR} artık doğrudan sizin yönetiminizde.`,
  };
}

