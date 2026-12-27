import {
  CouncilResolution,
  CouncilResolutionType,
  CouncilVoteChoice,
  Country,
  CountryAIPersonality,
  GameState,
  HistoricalMemoryEntry,
  NaturalDisaster,
  NaturalDisasterType,
  NewsItem,
  StrategicStraitId,
  WorldCouncilState,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';
import { convertUsdToCountryTreasury } from './internationalTrade';
import { STRATEGIC_STRAITS } from './waterControl';
import { syncCountryPopulationFromProvinces } from '../data/provincePopulation';
import { createNaturalDisasterInProvince, processAidShipmentsDaily } from './disastersAndAid';

function makeNews(
  state: GameState,
  countryId: string | undefined,
  category: NewsItem['category'],
  title: string,
  body: string,
  isHeadline = false
): NewsItem {
  const c = countryId ? state.countries[countryId] : undefined;
  const prof = getCountryNewspaperProfile(c);
  return {
    id: `n_ws_${state.day}_${Math.floor(Math.random() * 99999)}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category,
    title,
    body,
    countryId,
    isHeadline,
    newspaperMasthead: prof.masthead,
    editorialTone: prof.toneLabel,
  };
}

// ── 1. HISTORICAL MEMORY & AI PERSONALITIES ──────────────────────────────────

const EXPANSIONIST_HINTS = ['RUS', 'DEU', 'ITA', 'JPN', 'TUR', 'USA', 'IRN'];
const MERCANTILE_HINTS = ['GBR', 'NLD', 'SGP', 'ARE', 'CHE', 'KOR', 'TWN'];
const PEACEFUL_HINTS = ['SWE', 'NOR', 'CHE', 'FIN', 'CAN', 'NZL', 'IRL', 'AUT'];

export function derivePersonalityForCountry(c: Country): CountryAIPersonality {
  if (c.government === 'military_dict') return 'expansionist';
  if (EXPANSIONIST_HINTS.includes(c.id)) {
    return c.powerScore > 140 ? 'expansionist' : 'revanchist';
  }
  if (MERCANTILE_HINTS.includes(c.id)) return 'mercantile';
  if (PEACEFUL_HINTS.includes(c.id)) return 'peaceful';
  const pool: CountryAIPersonality[] = ['cautious', 'mercantile', 'opportunist', 'peaceful', 'revanchist'];
  const hash = c.id.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return pool[hash % pool.length];
}

function getEligibleSovereigns(state: GameState): Country[] {
  return Object.values(state.countries)
    .filter((c) => !c.isExileMode && !c.id.startsWith('REB_') && c.population > 100_000)
    .sort((a, b) => a.globalRank - b.globalRank);
}

export function syncWorldCouncilSeats(state: GameState, forceElection = false): WorldCouncilState {
  const sorted = getEligibleSovereigns(state);
  const existing = state.worldCouncil;
  const diplomaticInfluence: Record<string, number> = { ...(existing?.diplomaticInfluence || {}) };
  for (const c of Object.values(state.countries)) {
    if (diplomaticInfluence[c.id] === undefined) {
      diplomaticInfluence[c.id] = Math.round(15 + Math.max(0, 30 - c.globalRank) * 2);
    }
  }

  // Dynamic 5 Permanent Members: top 5 globalRank countries
  const permanentMemberIds = sorted.slice(0, 5).map((c) => c.id);
  const permSet = new Set(permanentMemberIds);

  const campaignBoosts: Record<string, number> = { ...(existing?.campaignBoosts || {}) };
  let termMemberIds = (existing?.termMemberIds || []).filter((id) => state.countries[id] && !permSet.has(id));
  let nextElectionDay = existing?.nextElectionDay ?? 730;

  if (termMemberIds.length < 10 || forceElection || state.day >= nextElectionDay) {
    const candidates = sorted
      .filter((c) => !permSet.has(c.id))
      .map((c) => {
        const inf = diplomaticInfluence[c.id] ?? 15;
        const boost = campaignBoosts[c.id] ?? 0;
        const sanctionPenalty = (c.sanctionedBy?.length || 0) * 14;
        const warPenalty = Object.values(c.relations).some((r) => r.atWar) ? 8 : 0;
        const playerGrace = c.id === state.playerCountryId && state.day < 30 ? 45 : 0;
        const score =
          Math.max(0, 75 - c.globalRank * 1.4) +
          c.legitimacy * 0.45 +
          inf * 0.5 +
          boost +
          playerGrace -
          sanctionPenalty -
          warPenalty;
        return { id: c.id, score };
      })
      .sort((a, b) => b.score - a.score);

    termMemberIds = candidates.slice(0, 10).map((x) => x.id);
    if (forceElection || state.day >= nextElectionDay) {
      nextElectionDay = state.day + 730;
      for (const k of Object.keys(campaignBoosts)) {
        campaignBoosts[k] = 0;
      }
    }
  }

  if (existing) {
    existing.resolutions = existing.resolutions || [];
    existing.diplomaticInfluence = diplomaticInfluence;
    existing.permanentMemberIds = permanentMemberIds;
    existing.termMemberIds = termMemberIds;
    existing.nextElectionDay = nextElectionDay;
    existing.campaignBoosts = campaignBoosts;
    existing.playerVoteHistory = existing.playerVoteHistory || [];
    existing.activePeacekeepingWarIds = existing.activePeacekeepingWarIds || [];
    return existing;
  }

  state.worldCouncil = {
    resolutions: [],
    diplomaticInfluence,
    permanentMemberIds,
    termMemberIds,
    nextElectionDay,
    campaignBoosts,
    playerVoteHistory: [],
    activePeacekeepingWarIds: [],
  };

  return state.worldCouncil;
}

export function initializeAIPersonalitiesAndMemory(state: GameState): void {
  syncWorldCouncilSeats(state, false);
  if (!state.activeDisasters) state.activeDisasters = [];
  if (!state.migrationWaves) state.migrationWaves = [];

  for (const c of Object.values(state.countries)) {
    if (!c.aiPersonality) {
      c.aiPersonality = derivePersonalityForCountry(c);
    }
    if (!c.historicalMemory) {
      c.historicalMemory = [];
    }
    if (c.cyberDefense === undefined) {
      c.cyberDefense = Math.round(35 + Math.min(45, c.economy.spending.intel * 0.5));
    }
  }
}

export function recordHistoricalMemory(
  country: Country | undefined,
  targetCountryId: string,
  kind: HistoricalMemoryEntry['kind'],
  label: string,
  weight: number,
  day: number
): void {
  if (!country || country.id === targetCountryId) return;
  if (!country.historicalMemory) country.historicalMemory = [];
  country.historicalMemory.unshift({
    id: `MEM_${day}_${Math.floor(Math.random() * 9999)}`,
    targetCountryId,
    kind,
    label,
    weight,
    day,
  });
  if (country.historicalMemory.length > 18) {
    country.historicalMemory.length = 18;
  }
}

export function getHistoricalMemoryBias(country: Country | undefined, targetCountryId: string): number {
  if (!country?.historicalMemory) return 0;
  return country.historicalMemory
    .filter((m) => m.targetCountryId === targetCountryId)
    .reduce((sum, m) => sum + m.weight, 0);
}

export function updatePersonalityOnLeaderChange(state: GameState, country: Country): void {
  const leader = state.characters[country.leaderId];
  if (!leader) return;
  if (leader.stats.military >= leader.stats.finance + 6 || leader.traits.includes('old_general')) {
    country.aiPersonality = 'expansionist';
  } else if (leader.stats.finance >= leader.stats.military + 6 || leader.traits.includes('econ_professor')) {
    country.aiPersonality = 'mercantile';
  } else if (leader.stats.diplomacy >= 38) {
    country.aiPersonality = 'peaceful';
  } else if (leader.stats.intrigue >= 36) {
    country.aiPersonality = 'opportunist';
  }
}

export function getPersonalityLabelTR(p?: CountryAIPersonality): string {
  switch (p) {
    case 'expansionist': return 'Yayılmacı';
    case 'mercantile': return 'Tüccar & Finans Odaklı';
    case 'peaceful': return 'Barışçıl & Diplomatik';
    case 'revanchist': return 'İntikamcı & Revizyonist';
    case 'opportunist': return 'Fırsatçı & Pragmatik';
    default: return 'Temkinli';
  }
}

// ── 2. WORLD COUNCIL (DÜNYA KONSEYİ) ─────────────────────────────────────────

export function getCouncilMemberRole(
  state: GameState,
  countryId: string
): 'permanent' | 'term' | 'observer' {
  const wc =
    state.worldCouncil?.permanentMemberIds?.length === 5 &&
    state.worldCouncil?.termMemberIds?.length === 10
      ? state.worldCouncil
      : syncWorldCouncilSeats(state, false);
  if ((wc.permanentMemberIds || []).includes(countryId)) return 'permanent';
  if ((wc.termMemberIds || []).includes(countryId)) return 'term';
  return 'observer';
}

export function campaignForCouncilSeat(
  state: GameState,
  countryId: string,
  budgetUsd = 900
): { ok: boolean; msg: string } {
  const wc = syncWorldCouncilSeats(state, false);
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  if ((wc.permanentMemberIds || []).includes(countryId)) {
    return { ok: false, msg: 'Ülkeniz zaten 5 Daimi Konsey Üyesi arasında (Veto yetkili).' };
  }
  const cost = convertUsdToCountryTreasury(budgetUsd, c);
  if (c.economy.treasury < cost) {
    return { ok: false, msg: `Konsey seçimi kampanyası için ${cost.toLocaleString('tr-TR')} ${c.currencyCode} gerekiyor.` };
  }
  c.economy.treasury -= cost;
  wc.campaignBoosts = wc.campaignBoosts || {};
  wc.campaignBoosts[countryId] = Math.min(80, (wc.campaignBoosts[countryId] ?? 0) + 18);
  wc.diplomaticInfluence[countryId] = Math.min(100, (wc.diplomaticInfluence[countryId] ?? 15) + 6);
  return {
    ok: true,
    msg: `Konsey dönemsel üyelik kampanyası yürütüldü (+18 Seçim Desteği, +6 Nüfuz · Maliyet: ${cost.toLocaleString('tr-TR')} ${c.currencyCode}).`,
  };
}

export function proposeCouncilResolution(
  state: GameState,
  proposerId: string,
  type: CouncilResolutionType,
  targetCountryId?: string,
  opts?: { targetGroupId?: string; targetStraitId?: StrategicStraitId }
): { ok: boolean; msg: string } {
  initializeAIPersonalitiesAndMemory(state);
  const wc = state.worldCouncil!;
  const proposer = state.countries[proposerId];
  if (!proposer) return { ok: false, msg: 'Önerge veren ülke bulunamadı.' };

  const role = getCouncilMemberRole(state, proposerId);
  if (role === 'observer') {
    return { ok: false, msg: 'Tasarı sunmak için Konsey üyeliği (Daimi 5 veya 10 Dönem Üyesi) gerekiyor.' };
  }

  if (type === 'peacekeeping_ceasefire') {
    if (!targetCountryId || !state.countries[targetCountryId]) {
      return { ok: false, msg: 'Ateşkes çağrısı için geçerli bir hedef ülke seçin.' };
    }
    const targetC = state.countries[targetCountryId];
    const inActiveWar = Object.values(state.wars || {}).some(
      (w) => w.attackers.includes(targetCountryId) || w.defenders.includes(targetCountryId)
    );
    const hasRecentTruce = Object.values(targetC.relations || {}).some(
      (rel) => rel?.truceUntilDay && rel.truceUntilDay > state.day
    );
    if (!inActiveWar && !hasRecentTruce) {
      return {
        ok: false,
        msg: `${targetC.nameTR} şu anda bir savaşta değil ve yakın tarihli bir ateşkes/savaş çıkışı bulunmuyor.`,
      };
    }
  }

  const influence = wc.diplomaticInfluence[proposerId] ?? 20;
  if (influence < 10) return { ok: false, msg: 'Önerge sunmak için en az 10 Diplomatik Nüfuz gerekiyor.' };
  wc.diplomaticInfluence[proposerId] = influence - 10;

  const targetName = targetCountryId ? state.countries[targetCountryId]?.nameTR || targetCountryId : 'Küresel';
  const groupName = opts?.targetGroupId ? state.armedGroups?.[opts.targetGroupId]?.name || opts.targetGroupId : 'Silahlı Örgüt';
  const straitName = opts?.targetStraitId
    ? STRATEGIC_STRAITS.find((s) => s.id === opts.targetStraitId)?.nameTR || opts.targetStraitId
    : 'Stratejik Boğaz/Su Hattı';

  const titles: Record<CouncilResolutionType, { t: string; d: string }> = {
    economic_sanctions: {
      t: `${targetName} İçin Ekonomik Yaptırım & Ticaret Kısıtı`,
      d: `${targetName} ile aktif ticaret anlaşmalarını askıya alır, yaptırım ve finansal baskı uygular.`,
    },
    war_crimes_condemnation: {
      t: `${targetName} Savaş Suçu Kınama Kararı`,
      d: `${targetName} meşruiyetini düşürür ve üye devletlere meşru müdahale gerekçesi (Casus Belli) doğurur.`,
    },
    treaty_breach_condemnation: {
      t: `${targetName} Antlaşma İhlali Kınaması`,
      d: `Uluslararası sözleşme ihlali sebebiyle ${targetName} yönetimine kınama ve yaptırım baskısı uygular.`,
    },
    peacekeeping_ceasefire: {
      t: `${targetName} Cephesinde Acil Ateşkes Çağrısı`,
      d: `Aktif savaşta taraflara ateşkes çağrısı yapar ve savaş yorgunluğunu hızlandırır.`,
    },
    peacekeeping_force: {
      t: `${targetName} Bölgesine Konsey Barış Gücü Konuşlandırması`,
      d: `Çatışma bölgesine barış gücü göndererek günlük muharebe şiddetini %35 düşürür; destekçilere bakım maliyeti yansır.`,
    },
    strait_water_mediation: {
      t: `${straitName} / ${targetName} Su & Geçiş Arabuluculuğu`,
      d: `Kapatılan boğazları veya kesilen nehir/baraj akışlarını uluslararası geçiş rejimine açmayı hedefler.`,
    },
    occupation_recognition: {
      t: `${targetName} Kontrolündeki Bölgelerin Statü Tanınması`,
      d: `${targetName} tarafından işgal altında tutulan bölgelerin diplomatik olarak tanınmasını oylar.`,
    },
    terror_list_designation: {
      t: `${groupName} Yapısının Küresel Terör Listesine Alınması`,
      d: `${groupName} örgütünün finansman kanallarını keser ve destekçi devletlere ağır meşruiyet cezası uygular.`,
    },
    global_trade_accord: {
      t: 'Küresel Tedarik & Gümrük Anlaşması',
      d: 'Üye devletler arası ticaret gelirlerini ve çip/gıda arz sağlığını yükseltir.',
    },
    arms_limitation: {
      t: 'Stratejik Silahlanma Sınırlaması Antlaşması',
      d: 'Küresel silahlanma harcamalarını frenler, büyük güçlerin agresifliğini azaltır.',
    },
  };

  const res: CouncilResolution = {
    id: `RES_${state.day}_${Math.floor(Math.random() * 9999)}`,
    type,
    proposerId,
    targetCountryId,
    targetGroupId: opts?.targetGroupId,
    targetStraitId: opts?.targetStraitId,
    titleTR: titles[type].t,
    descTR: titles[type].d,
    yesVotes: [proposerId],
    noVotes: targetCountryId && targetCountryId !== proposerId ? [targetCountryId] : [],
    abstainVotes: [],
    status: 'voting',
    proposedDay: state.day,
    deadlineDay: state.day + 30,
  };
  wc.resolutions.unshift(res);
  if (proposerId === state.playerCountryId) {
    wc.playerVoteHistory = [
      { resolutionId: res.id, titleTR: res.titleTR, vote: 'yes' as const, day: state.day },
      ...(wc.playerVoteHistory || []),
    ].slice(0, 30);
  }
  state.news.unshift(
    makeNews(
      state,
      proposerId,
      'diplomacy',
      `Dünya Konseyi Gündemi: ${res.titleTR}`,
      `${proposer.nameTR}, Konsey oylamasına yeni karar tasarısı sundu. 30 gün içinde oylanacak.`,
      true
    )
  );
  return { ok: true, msg: 'Konsey tasarısı oylamaya sunuldu.' };
}

function recordPlayerVote(wc: WorldCouncilState, res: CouncilResolution, voteChoice: CouncilVoteChoice, day: number): void {
  const hist = wc.playerVoteHistory || [];
  const existing = hist.find((h) => h.resolutionId === res.id);
  if (existing) {
    existing.vote = voteChoice;
    existing.day = day;
  } else {
    hist.unshift({ resolutionId: res.id, titleTR: res.titleTR, vote: voteChoice, day });
  }
  wc.playerVoteHistory = hist.slice(0, 30);
}

function resolveCouncilOutcome(state: GameState, res: CouncilResolution, news: NewsItem[]): void {
  const wc = state.worldCouncil!;
  const target = res.targetCountryId ? state.countries[res.targetCountryId] : undefined;

  if (res.status === 'passed') {
    if (res.type === 'economic_sanctions' && target) {
      if (!target.sanctionedBy.includes('WORLD_COUNCIL')) target.sanctionedBy.push('WORLD_COUNCIL');
      target.economy.inflation = Math.min(95, target.economy.inflation + 5);
      // Suspend active bilateral agreements of target with council members
      const memberIds = new Set([...(wc.permanentMemberIds || []), ...(wc.termMemberIds || [])]);
      for (const ag of state.agreements || []) {
        if (ag.status !== 'active') continue;
        const involvesTarget = ag.fromCountryId === target.id || ag.toCountryId === target.id;
        const otherId = ag.fromCountryId === target.id ? ag.toCountryId : ag.fromCountryId;
        if (involvesTarget && memberIds.has(otherId)) {
          ag.status = 'suspended';
          ag.detailsTR = `${ag.detailsTR} (Konsey yaptırımı nedeniyle askıya alındı)`;
        }
      }
      if (target.economy.tradeProfile) {
        target.economy.tradeProfile.tradeReliability = Math.max(20, target.economy.tradeProfile.tradeReliability - 12);
      }
    } else if ((res.type === 'war_crimes_condemnation' || res.type === 'treaty_breach_condemnation') && target) {
      target.legitimacy = Math.max(8, target.legitimacy - 12);
      target.stability = Math.max(10, target.stability - 6);
      // Grant Casus Belli to Council members
      for (const cId of [...(wc.permanentMemberIds || []), ...(wc.termMemberIds || [])]) {
        const mc = state.countries[cId];
        if (!mc || mc.id === target.id) continue;
        if (!mc.relations[target.id]) {
          mc.relations[target.id] = {
            score: -25,
            atWar: false,
            allianceUntilDay: 0,
            nonAggressionUntilDay: 0,
            militaryAccess: false,
            embargo: false,
            casusBelliUntilDay: state.day + 365,
            truceUntilDay: 0,
            lastEnvoyDay: 0,
          };
        } else {
          mc.relations[target.id].casusBelliUntilDay = Math.max(
            mc.relations[target.id].casusBelliUntilDay || 0,
            state.day + 365
          );
          mc.relations[target.id].score = Math.max(-100, mc.relations[target.id].score - 12);
        }
      }
    } else if (res.type === 'peacekeeping_ceasefire' && target) {
      target.warExhaustion = Math.min(100, (target.warExhaustion ?? 0) + 22);
    } else if (res.type === 'peacekeeping_force' && target) {
      wc.activePeacekeepingWarIds = wc.activePeacekeepingWarIds || [];
      for (const war of Object.values(state.wars)) {
        if (war.attackers.includes(target.id) || war.defenders.includes(target.id)) {
          if (!wc.activePeacekeepingWarIds.includes(war.id)) {
            wc.activePeacekeepingWarIds.push(war.id);
          }
        }
      }
      res.peacekeeperContribIds = [...res.yesVotes.slice(0, 6)];
    } else if (res.type === 'strait_water_mediation') {
      if (res.targetStraitId && state.straitStates?.[res.targetStraitId]) {
        const st = state.straitStates[res.targetStraitId];
        st.policy = 'open';
        st.tollMultiplier = 1.0;
      }
      if (target && state.damStates) {
        for (const dam of Object.values(state.damStates)) {
          if (state.provinces[dam.provinceId]?.owner === target.id && dam.flowMode === 'closed') {
            dam.flowMode = 'restricted';
          }
        }
        target.damCutoffActive = false;
      }
    } else if (res.type === 'occupation_recognition' && target) {
      let transferred = 0;
      for (const p of Object.values(state.provinces)) {
        if (p.occupiedBy === target.id) {
          p.owner = target.id;
          p.occupiedBy = null;
          transferred++;
        }
      }
      target.legitimacy = Math.min(100, target.legitimacy + (transferred > 0 ? 8 : 5));
    } else if (res.type === 'terror_list_designation' && res.targetGroupId) {
      const grp = state.armedGroups?.[res.targetGroupId];
      if (grp) {
        grp.terrorListedByCouncil = true;
        grp.treasury = Math.round(grp.treasury * 0.72);
        grp.morale = Math.max(15, grp.morale - 10);
        for (const spId of grp.sponsorStateIds) {
          const sp = state.countries[spId];
          if (sp) {
            sp.legitimacy = Math.max(10, sp.legitimacy - 12);
            if (!sp.sanctionedBy.includes('WORLD_COUNCIL')) sp.sanctionedBy.push('WORLD_COUNCIL');
          }
        }
      }
    } else if (res.type === 'global_trade_accord' && state.globalSupplyHealth) {
      state.globalSupplyHealth.chips = Math.min(100, state.globalSupplyHealth.chips + 8);
      state.globalSupplyHealth.food = Math.min(100, state.globalSupplyHealth.food + 8);
    } else if (res.type === 'arms_limitation') {
      for (const c of Object.values(state.countries)) {
        if (c.economy.spending.military > 65) c.economy.spending.military = 65;
      }
    }

    news.push(
      makeNews(
        state,
        res.proposerId,
        'diplomacy',
        `Konsey Kararı Kabul Edildi: ${res.titleTR}`,
        `Oylama ${res.yesVotes.length} Evet / ${res.noVotes.length} Hayır ile onaylandı ve yürürlüğe girdi.`,
        true
      )
    );
  } else if (res.status === 'vetoed') {
    const vetoCountry = res.vetoedBy ? state.countries[res.vetoedBy]?.nameTR || res.vetoedBy : 'Daimi Üye';
    news.push(
      makeNews(
        state,
        res.vetoedBy || res.proposerId,
        'diplomacy',
        `Konsey Tasarısı VETO Edildi: ${res.titleTR}`,
        `${vetoCountry}, Daimi Üye veto yetkisini kullanarak tasarıyı bloke etti.`,
        true
      )
    );
  } else {
    news.push(
      makeNews(
        state,
        res.proposerId,
        'diplomacy',
        `Konsey Tasarısı Reddedildi: ${res.titleTR}`,
        `Oylama ${res.yesVotes.length} Evet / ${res.noVotes.length} Hayır sonucuyla reddedildi.`
      )
    );
  }

  // Sync player vote outcome history
  const histEntry = (wc.playerVoteHistory || []).find((h) => h.resolutionId === res.id);
  if (histEntry) histEntry.outcome = res.status;
}

/**
 * Central World Council voting action shared identically by UI & AI.
 */
export function vote(
  state: GameState,
  resId: string,
  countryId: string,
  choice: CouncilVoteChoice
): { ok: boolean; msg: string } {
  const wc = syncWorldCouncilSeats(state, false);
  const res = wc.resolutions.find((r) => r.id === resId);
  if (!res || res.status !== 'voting') return { ok: false, msg: 'Aktif oylama bulunamadı.' };

  const role = getCouncilMemberRole(state, countryId);
  if (role === 'observer') {
    return { ok: false, msg: 'Konsey oylamasına yalnızca 5 Daimi ve 10 Dönem Üyesi katılabilir.' };
  }

  if (choice === 'veto') {
    if (role !== 'permanent') {
      return { ok: false, msg: 'Veto yetkisi yalnızca 5 Daimi Konsey Üyesine aittir.' };
    }
    res.yesVotes = res.yesVotes.filter((id) => id !== countryId);
    res.noVotes = res.noVotes.filter((id) => id !== countryId);
    res.abstainVotes = res.abstainVotes.filter((id) => id !== countryId);
    res.noVotes.push(countryId);
    res.vetoedBy = countryId;
    res.status = 'vetoed';
    res.expiresDay = state.day + 180;

    // Veto reputation & influence cost
    const vetoC = state.countries[countryId];
    wc.diplomaticInfluence[countryId] = Math.max(0, (wc.diplomaticInfluence[countryId] ?? 25) - 18);
    if (vetoC) {
      vetoC.legitimacy = Math.max(10, vetoC.legitimacy - (res.yesVotes.length >= 4 ? 5 : 2));
    }
    if (countryId === state.playerCountryId) {
      recordPlayerVote(wc, res, 'veto', state.day);
    }
    const vetoNews: NewsItem[] = [];
    resolveCouncilOutcome(state, res, vetoNews);
    state.news.unshift(...vetoNews);
    return {
      ok: true,
      msg: `${vetoC?.nameTR || countryId} Daimi Üye vetosuyla tasarı reddedildi (-18 Nüfuz).`,
    };
  }

  res.yesVotes = res.yesVotes.filter((id) => id !== countryId);
  res.noVotes = res.noVotes.filter((id) => id !== countryId);
  res.abstainVotes = res.abstainVotes.filter((id) => id !== countryId);
  if (choice === 'yes') res.yesVotes.push(countryId);
  else if (choice === 'no') res.noVotes.push(countryId);
  else res.abstainVotes.push(countryId);

  if (countryId === state.playerCountryId) {
    recordPlayerVote(wc, res, choice, state.day);
  }

  return {
    ok: true,
    msg: `Oyunuz (${choice === 'yes' ? 'Evet' : choice === 'no' ? 'Hayır' : 'Çekimser'}) kaydedildi.`,
  };
}

export function voteCouncilResolution(
  state: GameState,
  countryId: string,
  resolutionId: string,
  choice: CouncilVoteChoice
): { ok: boolean; msg: string } {
  return vote(state, resolutionId, countryId, choice);
}

export function spendDiplomaticLeverageOnResolution(
  state: GameState,
  countryId: string,
  resolutionId: string,
  direction: 'yes' | 'no',
  method: 'influence' | 'treasury' = 'influence'
): { ok: boolean; msg: string } {
  const wc = syncWorldCouncilSeats(state, false);
  const res = wc.resolutions.find((r) => r.id === resolutionId);
  if (!res || res.status !== 'voting') return { ok: false, msg: 'Aktif oylama bulunamadı.' };
  const actor = state.countries[countryId];
  if (!actor) return { ok: false, msg: 'Ülke bulunamadı.' };

  if (method === 'treasury') {
    const cost = convertUsdToCountryTreasury(650, actor);
    if (actor.economy.treasury < cost) {
      return { ok: false, msg: `Lobi desteği için ${cost.toLocaleString('tr-TR')} ${actor.currencyCode} hazine gerekiyor.` };
    }
    actor.economy.treasury -= cost;
  } else {
    const inf = wc.diplomaticInfluence[countryId] ?? 0;
    if (inf < 15) return { ok: false, msg: 'Lobi yapmak için 15 Diplomatik Nüfuz gerekiyor.' };
    wc.diplomaticInfluence[countryId] = inf - 15;
  }

  const councilMembers = new Set([...(wc.permanentMemberIds || []), ...(wc.termMemberIds || [])]);
  let swayed = 0;
  for (const mId of councilMembers) {
    const c = state.countries[mId];
    if (!c || c.isPlayer || c.id === res.targetCountryId) continue;
    if (direction === 'yes' && !res.yesVotes.includes(c.id)) {
      res.noVotes = res.noVotes.filter((id) => id !== c.id);
      res.abstainVotes = res.abstainVotes.filter((id) => id !== c.id);
      res.yesVotes.push(c.id);
      swayed++;
    } else if (direction === 'no' && !res.noVotes.includes(c.id)) {
      res.yesVotes = res.yesVotes.filter((id) => id !== c.id);
      res.abstainVotes = res.abstainVotes.filter((id) => id !== c.id);
      res.noVotes.push(c.id);
      swayed++;
    }
    if (swayed >= 3) break;
  }
  return {
    ok: true,
    msg: `Diplomatik kulis sonucu ${swayed} Konsey üyesinin oyu yönlendirildi.`,
  };
}

export function processWorldCouncilMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  initializeAIPersonalitiesAndMemory(state);
  const prevTermSet = new Set(state.worldCouncil?.termMemberIds || []);
  const prevElectionDay = state.worldCouncil?.nextElectionDay ?? 730;
  const wc = syncWorldCouncilSeats(state, false);

  if (state.day >= prevElectionDay && prevTermSet.size > 0) {
    const playerWon = (wc.termMemberIds || []).includes(state.playerCountryId) || (wc.permanentMemberIds || []).includes(state.playerCountryId);
    news.push(
      makeNews(
        state,
        state.playerCountryId,
        'diplomacy',
        'Dünya Konseyi 2 Yıllık Dönem Seçimleri Tamamlandı',
        playerWon
          ? 'Yeni 2 yıllık dönemde ülkeniz Dünya Konseyi masasında yerini aldı.'
          : 'Yeni 2 yıllık Konsey seçiminde yeterli oya ulaşılamadı; bir sonraki seçim için diplomatik kampanya başlatabilirsiniz.',
        true
      )
    );
  }

  // Regenerate diplomatic influence monthly
  for (const c of Object.values(state.countries)) {
    const isPerm = (wc.permanentMemberIds || []).includes(c.id);
    const isTerm = (wc.termMemberIds || []).includes(c.id);
    const gain = isPerm ? 7 : isTerm ? 5 : c.globalRank <= 30 ? 3 : 2;
    wc.diplomaticInfluence[c.id] = Math.min(100, (wc.diplomaticInfluence[c.id] ?? 15) + gain);
  }

  // Clean expired peacekeeping wars & charge peacekeeping upkeep
  wc.activePeacekeepingWarIds = (wc.activePeacekeepingWarIds || []).filter((wId) => Boolean(state.wars[wId]));
  if (wc.activePeacekeepingWarIds.length > 0) {
    for (const cId of [...(wc.permanentMemberIds || []), ...(wc.termMemberIds || [])]) {
      const mc = state.countries[cId];
      if (!mc) continue;
      const upkeep = convertUsdToCountryTreasury(110 * wc.activePeacekeepingWarIds.length, mc);
      if (mc.economy.treasury >= upkeep) {
        mc.economy.treasury -= upkeep;
      }
    }
  }

  // Non-compliance penalty if a council member signs/keeps active trade with a UN-sanctioned target
  for (const ag of state.agreements || []) {
    if (ag.status !== 'active') continue;
    const fromC = state.countries[ag.fromCountryId];
    const toC = state.countries[ag.toCountryId];
    if (fromC?.sanctionedBy.includes('WORLD_COUNCIL') && toC) {
      wc.diplomaticInfluence[toC.id] = Math.max(0, (wc.diplomaticInfluence[toC.id] ?? 15) - 3);
    }
    if (toC?.sanctionedBy.includes('WORLD_COUNCIL') && fromC) {
      wc.diplomaticInfluence[fromC.id] = Math.max(0, (wc.diplomaticInfluence[fromC.id] ?? 15) - 3);
    }
  }

  const councilVoterIds = [...(wc.permanentMemberIds || []), ...(wc.termMemberIds || [])];
  const permSet = new Set(wc.permanentMemberIds || []);

  for (const res of wc.resolutions) {
    if (res.status !== 'voting') continue;

    // AI Council members vote through the central `vote` function
    for (const voterId of councilVoterIds) {
      const c = state.countries[voterId];
      if (!c || c.isPlayer) continue;
      if (res.yesVotes.includes(c.id) || res.noVotes.includes(c.id) || res.abstainVotes.includes(c.id)) continue;

      let support = 0;
      if (res.type === 'global_trade_accord') {
        support += c.aiPersonality === 'mercantile' || c.aiPersonality === 'peaceful' ? 30 : 12;
      } else if (res.type === 'arms_limitation') {
        support += c.aiPersonality === 'peaceful' ? 28 : c.aiPersonality === 'expansionist' ? -28 : 5;
      } else if (res.type === 'terror_list_designation') {
        const grp = res.targetGroupId ? state.armedGroups?.[res.targetGroupId] : undefined;
        support += grp?.sponsorStateIds.includes(c.id) ? -45 : 32;
      } else if (res.type === 'strait_water_mediation') {
        support += c.id === res.targetCountryId ? -25 : 22;
      } else if (res.targetCountryId) {
        const rel = c.relations[res.targetCountryId]?.score ?? 0;
        if (res.type === 'occupation_recognition') {
          support += rel * 0.45 + (c.relations[res.targetCountryId]?.allianceUntilDay > state.day ? 28 : -10);
        } else {
          support += -rel * 0.45;
          if (c.relations[res.proposerId]?.allianceUntilDay > state.day) support += 24;
          if (c.relations[res.targetCountryId]?.allianceUntilDay > state.day) support -= 45;
        }
      }

      // Permanent member veto if resolution severely harms self or close ally
      if (
        permSet.has(c.id) &&
        ((res.targetCountryId === c.id && res.yesVotes.length >= 3) ||
          (res.targetCountryId &&
            (c.relations[res.targetCountryId]?.allianceUntilDay || 0) > state.day &&
            support <= -38 &&
            res.yesVotes.length >= 5))
      ) {
        vote(state, res.id, c.id, 'veto');
        break;
      }

      if (support >= 12) vote(state, res.id, c.id, 'yes');
      else if (support <= -10) vote(state, res.id, c.id, 'no');
      else vote(state, res.id, c.id, 'abstain');
    }

    if (res.status !== 'voting') continue;

    if (state.day >= res.deadlineDay) {
      const passed = res.yesVotes.length > res.noVotes.length;
      res.status = passed ? 'passed' : 'rejected';
      res.expiresDay = state.day + 365;
      resolveCouncilOutcome(state, res, news);
    }
  }

  return news;
}

// ── 3. MIGRATION & REFUGEES ──────────────────────────────────────────────────

export function processMigrationMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  if (!state.migrationWaves) state.migrationWaves = [];

  for (const country of Object.values(state.countries)) {
    const inWar = Object.values(country.relations).some((r) => r.atWar);
    const hasFamine = (country.economy.resources.food || 0) < 15;
    const hasCollapse = country.stability < 28 || country.unrest > 72;
    const hasDisaster = (state.activeDisasters || []).some((d) => d.countryId === country.id);

    if (!inWar && !hasFamine && !hasCollapse && !hasDisaster) continue;
    if (Math.random() > 0.35) continue;

    // Find peaceful neighbor or safe major country
    const ownedProvs = Object.values(state.provinces).filter((p) => p.owner === country.id);
    if (ownedProvs.length === 0) continue;
    const sourceProv = ownedProvs[Math.floor(Math.random() * ownedProvs.length)];

    const neighborOwners = new Set<string>();
    for (const nId of sourceProv.neighbors) {
      const np = state.provinces[nId];
      if (np && np.owner !== country.id) neighborOwners.add(np.owner);
    }
    const candidates = Array.from(neighborOwners)
      .map((id) => state.countries[id])
      .filter((c): c is Country => Boolean(c && c.stability >= 42));
    if (candidates.length === 0) continue;

    const host = candidates.sort((a, b) => b.stability - a.stability)[0];
    const hostProv = Object.values(state.provinces).find((p) => p.owner === host.id);
    if (!hostProv) continue;

    const people = Math.round(12000 + Math.random() * 48000);
    sourceProv.population = Math.max(25000, sourceProv.population - people);
    hostProv.population += people;
    hostProv.refugeePop = (hostProv.refugeePop || 0) + people;
    syncCountryPopulationFromProvinces(state, host.id);
    syncCountryPopulationFromProvinces(state, country.id);

    const citizenshipTier = host.parliament?.laws?.citizenship ?? 1;
    if (citizenshipTier >= 2) {
      // Open integration helps workforce, slight conservative pushback
      if (host.socialClasses?.business) host.socialClasses.business.happiness = Math.min(100, host.socialClasses.business.happiness + 3);
      if (host.socialClasses?.workers) host.socialClasses.workers.happiness = Math.max(0, host.socialClasses.workers.happiness - 3);
    } else {
      host.unrest = Math.min(100, host.unrest + 3);
      if (host.socialClasses?.workers) host.socialClasses.workers.happiness = Math.max(0, host.socialClasses.workers.happiness - 4);
    }

    const reason: 'war' | 'famine' | 'collapse' | 'disaster' = inWar ? 'war' : hasFamine ? 'famine' : hasDisaster ? 'disaster' : 'collapse';
    state.migrationWaves.unshift({
      id: `MIG_${state.day}_${country.id}_${host.id}`,
      fromCountryId: country.id,
      toCountryId: host.id,
      reason,
      peopleCount: people,
      day: state.day,
    });
    if (state.migrationWaves.length > 25) state.migrationWaves.length = 25;

    if (host.isPlayer || country.isPlayer) {
      news.push(
        makeNews(
          state,
          host.id,
          'politics',
          `Sınır Göç Dalgası: ${country.nameTR} → ${host.nameTR}`,
          `${country.nameTR} topraklarındaki ${reason === 'war' ? 'savaş' : reason === 'famine' ? 'kıtlık' : 'kriz'} nedeniyle ~${Math.round(people / 1000)} bin sivil ${hostProv.name} iline göç etti.`
        )
      );
    }
  }
  return news;
}

// ── 4. NATURAL DISASTERS & RELIEF FUND ───────────────────────────────────────

const DISASTER_DEFS: { type: NaturalDisasterType; nameTR: string; terrainMatch?: string[] }[] = [
  { type: 'earthquake', nameTR: 'Şiddetli Deprem' },
  { type: 'tsunami', nameTR: 'Kıyı Tsunamisi', terrainMatch: ['coastal'] },
  { type: 'wildfire', nameTR: 'Büyük Orman Yangını', terrainMatch: ['forest'] },
  { type: 'flood', nameTR: 'Taşkın ve Sel Felaketi', terrainMatch: ['plains', 'coastal'] },
  { type: 'drought', nameTR: 'Şiddetli Kuraklık', terrainMatch: ['desert', 'plains'] },
  { type: 'volcano', nameTR: 'Volkanik Patlama', terrainMatch: ['mountain'] },
];

export function processDisastersDaily(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  if (!state.activeDisasters) state.activeDisasters = [];

  // Expire finished disasters
  state.activeDisasters = state.activeDisasters.filter((d) => d.expiresDay > state.day);
  for (const p of Object.values(state.provinces)) {
    if (p.disasterUntilDay && p.disasterUntilDay <= state.day) {
      p.disasterType = null;
      p.disasterUntilDay = undefined;
    }
  }

  // Trigger occasional global disaster (~every 40 days on average, guaranteed visible cadence)
  if (state.day > 10 && Math.random() < 0.025 && state.activeDisasters.length < 5) {
    const provs = Object.values(state.provinces);
    const prov = provs[Math.floor(Math.random() * provs.length)];
    const country = prov ? state.countries[prov.owner] : undefined;
    if (prov && country) {
      const dis = createNaturalDisasterInProvince(state, prov);
      if (dis && (country.isPlayer || country.globalRank <= 22 || dis.severity >= 60)) {
        news.push(
          makeNews(
            state,
            country.id,
            'crisis',
            `DOĞAL AFET: ${prov.name} (${country.nameTR}) — ${dis.nameTR}!`,
            `${prov.name} bölgesinde ${dis.nameTR} meydana geldi (Şiddet: ${dis.severity}/100). ${dis.reliefFunded ? 'Acil Afet Fonu otomatik devreye girdi.' : 'Uluslararası insani yardım ve acil müdahale bekleniyor!'}`,
            dis.severity >= 68 || country.isPlayer
          )
        );
      }
    }
  }

  // Advance humanitarian aid shipments
  news.push(...processAidShipmentsDaily(state));

  return news;
}

export function fundDisasterRelief(state: GameState, countryId: string, disasterId: string): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const dis = (state.activeDisasters || []).find((d) => d.id === disasterId && d.countryId === countryId);
  if (!c || !dis) return { ok: false, msg: 'Aktif afet kaydı bulunamadı.' };
  if (dis.reliefFunded) return { ok: false, msg: 'Bu afet için zaten acil yardım fonu aktarıldı.' };
  const cost = 2200;
  if (c.economy.treasury < cost) return { ok: false, msg: `Acil yardım için ${cost} hazine gerekiyor.` };
  c.economy.treasury -= cost;
  dis.reliefFunded = true;
  dis.expiresDay = Math.min(dis.expiresDay, state.day + 10);
  const prov = state.provinces[dis.provinceId];
  if (prov) prov.loyalty = Math.min(100, prov.loyalty + 8);
  c.legitimacy = Math.min(100, c.legitimacy + 3);
  return { ok: true, msg: `${dis.provinceName} afet bölgesine acil yardım ulaştırıldı (+8 İl Sadakati, +3 Meşruiyet).` };
}

export function depositDisasterFund(state: GameState, countryId: string, amount = 2000): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  if (c.economy.treasury < amount) return { ok: false, msg: `${amount} hazine gerekiyor.` };
  c.economy.treasury -= amount;
  c.economy.disasterFund = (c.economy.disasterFund || 0) + amount;
  return { ok: true, msg: `Afet Fonu rezervine +${amount} aktarıldı.` };
}

// ── 5. ERA-SPECIFIC EVENTS (1914 / 1920 / 1939 / 2026) ───────────────────────

export function processEraSpecificEventsMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  if (state.day < 30 || Math.random() > 0.28) return news;

  const player = state.countries[state.playerCountryId];
  if (!player) return news;

  if (state.scenarioId === '1914') {
    const events = [
      { t: '1914 Kıta Krizi: İmparatorluk İttifakları Geriliyor', b: 'Balkanlar ve Avrupa başkentlerinde gizli seferberlik notaları dolaşıyor; büyük güçler bloklaşıyor.' },
      { t: 'Saray İçi Veliaht & Suikast İstihbaratı', b: 'İmparatorluk istihbaratı başkentte hanedan üyelerine yönelik radikal suikast hücrelerini takip ediyor.' },
    ];
    const ev = events[Math.floor(Math.random() * events.length)];
    news.push(makeNews(state, player.id, 'diplomacy', ev.t, ev.b, false));
  } else if (state.scenarioId === '1920') {
    const events = [
      { t: '1920 Millî Kongreler & İşgal Direnişi', b: 'Anadolu ve Avrasya boyunca halk meclisleri egemenlik bildirileri yayımlıyor; iç savaş cepheleri kızışıyor.' },
      { t: 'Yeni Cumhuriyet ve Meclis İradesi Tartışmaları', b: 'Devrimci kadrolar ile eski düzen taraftarları arasındaki siyasi mücadele hız kazanıyor.' },
    ];
    const ev = events[Math.floor(Math.random() * events.length)];
    news.push(makeNews(state, player.id, 'politics', ev.t, ev.b, false));
  } else if (state.scenarioId === '1939') {
    const events = [
      { t: '1939 Topyekûn Savaş Sanayisi Alarmı', b: 'Büyük devletler sivil fabrikaları zırhlı araç ve ağır bombardıman uçağı üretimine çeviriyor.' },
      { t: 'İşgal Altındaki Bölgelerde Partizan Direnişi', b: 'Sınır hatlarında direniş örgütleri demiryolu ve ikmal depolarına sabotajlar düzenliyor.' },
    ];
    const ev = events[Math.floor(Math.random() * events.length)];
    news.push(makeNews(state, player.id, 'war', ev.t, ev.b, false));
  } else {
    // 2026 Modern era
    const events = [
      { t: '2026 Sosyal Medya & Deepfake Krizi', b: 'Siyasi liderlere dair sızdırılan gizli kayıtlar dijital platformlarda milyonlarca kişiye ulaştı; meclis karıştı.' },
      { t: 'Küresel Finans ve Siber Güvenlik Alarmı', b: 'Merkez bankaları ve enerji şebekelerine yönelik siber saldırı girişimleri borsalarda dalgalanma yarattı.' },
    ];
    const ev = events[Math.floor(Math.random() * events.length)];
    news.push(makeNews(state, player.id, 'intrigue', ev.t, ev.b, false));
  }

  return news;
}

export function process1920IndependenceMilestones(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  if (state.scenarioId !== '1920') return news;
  const tur = state.countries['TUR'];
  if (!tur || tur.isExileMode) return news;

  const turProvs = Object.values(state.provinces).filter((p) => p.owner === 'TUR');
  const westWar = state.wars['WAR_1920_INDEP'];
  const grcStillInAnatolia = turProvs.some((p) => p.occupiedBy === 'GRC');

  // 1. Italian Southwestern Anatolia Withdrawal (after Sakarya/momentum or day 180 if not at war with ITA)
  const itaOccupied = turProvs.filter((p) => p.occupiedBy === 'ITA');
  if (
    itaOccupied.length > 0 &&
    !tur.relations['ITA']?.atWar &&
    (state.day >= 180 || !westWar || (westWar.warScore <= -18 && westWar.defenders.includes('TUR')))
  ) {
    for (const p of itaOccupied) {
      p.occupiedBy = null;
      p.occupationProgress = 0;
      p.unrest = Math.max(0, (p.unrest || 0) - 12);
    }
    if (state.armies['ARMY_ITA_1920_ANTALYA']) delete state.armies['ARMY_ITA_1920_ANTALYA'];
    if (tur.relations['ITA']) tur.relations['ITA'].score = Math.min(40, tur.relations['ITA'].score + 18);
    if (state.countries['ITA']?.relations['TUR']) state.countries['ITA'].relations['TUR'].score = Math.min(40, state.countries['ITA'].relations['TUR'].score + 18);
    news.push(
      makeNews(
        state,
        'TUR',
        'diplomacy',
        'İtalya Güneybatı Anadolu’dan Çekildi!',
        'İtalyan kuvvetleri Antalya, Muğla ve Burdur bölgelerini TBMM Hükûmeti idaresine devrederek Anadolu’dan çekildi.',
        true
      )
    );
  }

  // 2. Ankara Antlaşması: French Cilicia Withdrawal
  const fraOccupied = turProvs.filter((p) => p.occupiedBy === 'FRA');
  if (
    fraOccupied.length > 0 &&
    !tur.relations['FRA']?.atWar &&
    (state.day >= 300 || !westWar || (westWar.warScore <= -25 && westWar.defenders.includes('TUR')))
  ) {
    for (const p of fraOccupied) {
      p.occupiedBy = null;
      p.occupationProgress = 0;
      p.unrest = Math.max(0, (p.unrest || 0) - 18);
    }
    if (state.armies['ARMY_FRA_1920_CILICIA']) delete state.armies['ARMY_FRA_1920_CILICIA'];
    if (tur.relations['FRA']) {
      tur.relations['FRA'].score = Math.min(35, tur.relations['FRA'].score + 30);
      tur.relations['FRA'].nonAggressionUntilDay = Math.max(tur.relations['FRA'].nonAggressionUntilDay || 0, state.day + 365 * 4);
    }
    if (state.countries['FRA']?.relations['TUR']) {
      state.countries['FRA'].relations['TUR'].score = Math.min(35, state.countries['FRA'].relations['TUR'].score + 30);
      state.countries['FRA'].relations['TUR'].nonAggressionUntilDay = Math.max(state.countries['FRA'].relations['TUR'].nonAggressionUntilDay || 0, state.day + 365 * 4);
    }
    news.push(
      makeNews(
        state,
        'TUR',
        'diplomacy',
        'Ankara Antlaşması: Güney Cephesi Zaferle Kapandı!',
        'Fransa Adana, Mersin, Antep, Maraş ve Urfa’yı tahliye ederek TBMM Hükûmetini resmen tanıdı.',
        true
      )
    );
  }

  // 3. Mudanya / Lozan: British Straits & Istanbul Evacuation after Western Front Victory
  const gbrOccupied = turProvs.filter((p) => p.occupiedBy === 'GBR');
  if (gbrOccupied.length > 0 && !tur.relations['GBR']?.atWar && !westWar && !grcStillInAnatolia) {
    for (const p of gbrOccupied) {
      p.occupiedBy = null;
      p.occupationProgress = 0;
      p.unrest = 0;
    }
    if (state.armies['ARMY_GBR_1920_STRAITS']) delete state.armies['ARMY_GBR_1920_STRAITS'];
    if (tur.relations['GBR']) tur.relations['GBR'].score = Math.min(30, tur.relations['GBR'].score + 35);
    if (state.countries['GBR']?.relations['TUR']) state.countries['GBR'].relations['TUR'].score = Math.min(30, state.countries['GBR'].relations['TUR'].score + 35);
    news.push(
      makeNews(
        state,
        'TUR',
        'diplomacy',
        'Mudanya & Lozan: İstanbul ve Boğazlar İşgalden Kurtuldu!',
        'İtilaf birlikleri İstanbul ve Çanakkale Boğazı’ndan çekildi; ulusal egemenlik tüm vatanda tesis edildi.',
        true
      )
    );
  }

  return news;
}

/**
 * Aylık il/eyalet bazlı doğal nüfus değişimi ve ülke toplam nüfus senkronizasyonu.
 * Tek geçişte O(N_provinces) çalışır.
 */
export function processProvinceDemographicsMonthly(state: GameState): void {
  const warCountries = new Set<string>();
  for (const w of Object.values(state.wars || {})) {
    for (const id of w.attackers) warCountries.add(id);
    for (const id of w.defenders) warCountries.add(id);
  }

  const countryPopSums = new Map<string, number>();

  for (const prov of Object.values(state.provinces)) {
    const owner = state.countries[prov.owner];
    if (owner && !owner.isExileMode) {
      const healthEdu = ((owner.economy.spending.welfare ?? 50) + (owner.economy.spending.research ?? 50)) / 100;
      let monthlyRate = 0.00068 * (0.65 + 0.55 * healthEdu);
      if (warCountries.has(owner.id)) monthlyRate -= 0.00055;
      if ((owner.economy.resources.food || 0) < 15) monthlyRate -= 0.0011;
      if (prov.disasterType) monthlyRate -= 0.0014;
      if (prov.occupiedBy) monthlyRate -= 0.00045;

      const delta = Math.round(prov.population * monthlyRate);
      prov.population = Math.max(5000, prov.population + delta);
    }
    countryPopSums.set(prov.owner, (countryPopSums.get(prov.owner) || 0) + prov.population);
  }

  for (const [cId, totalPop] of countryPopSums.entries()) {
    const c = state.countries[cId];
    if (c && !c.isExileMode && totalPop > 0) {
      c.population = totalPop;
    }
  }
}

