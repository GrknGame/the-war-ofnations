import {
  CouncilResolution,
  CouncilResolutionType,
  Country,
  CountryAIPersonality,
  DiplomaticRelation,
  GameState,
  HistoricalMemoryEntry,
  NaturalDisaster,
  NaturalDisasterType,
  NewsItem,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { getCountryNewspaperProfile } from '../data/worldWaterAndDams';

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

export function initializeAIPersonalitiesAndMemory(state: GameState): void {
  if (!state.worldCouncil) {
    const diplomaticInfluence: Record<string, number> = {};
    for (const c of Object.values(state.countries)) {
      diplomaticInfluence[c.id] = Math.round(15 + Math.max(0, 30 - c.globalRank) * 2);
    }
    state.worldCouncil = { resolutions: [], diplomaticInfluence };
  }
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

export function proposeCouncilResolution(
  state: GameState,
  proposerId: string,
  type: CouncilResolutionType,
  targetCountryId?: string
): { ok: boolean; msg: string } {
  initializeAIPersonalitiesAndMemory(state);
  const proposer = state.countries[proposerId];
  if (!proposer) return { ok: false, msg: 'Önerge veren ülke bulunamadı.' };

  const influence = state.worldCouncil!.diplomaticInfluence[proposerId] ?? 20;
  if (influence < 12) return { ok: false, msg: 'Önerge sunmak için en az 12 Diplomatik Nüfuz gerekiyor.' };
  state.worldCouncil!.diplomaticInfluence[proposerId] = influence - 12;

  const targetName = targetCountryId ? state.countries[targetCountryId]?.nameTR || targetCountryId : 'Küresel';
  const titles: Record<CouncilResolutionType, { t: string; d: string }> = {
    economic_sanctions: {
      t: `${targetName} İçin Ekonomik Yaptırım Tasarısı`,
      d: `${targetName} ticaret ve lojistik hatlarına uluslararası yaptırım uygulanmasını öngörür.`,
    },
    war_crimes_condemnation: {
      t: `${targetName} Savaş Suçu Kınama Kararı`,
      d: `${targetName} hükümetinin küresel meşruiyetini ve diplomatik ilişkilerini zedeler.`,
    },
    peacekeeping_ceasefire: {
      t: `${targetName} Cephesinde Acil Ateşkes & Barış Gücü`,
      d: `Aktif savaşta taraflara ateşkes ve sınır gerilimini düşürme çağrısı yapar.`,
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
    titleTR: titles[type].t,
    descTR: titles[type].d,
    yesVotes: [proposerId],
    noVotes: targetCountryId ? [targetCountryId] : [],
    abstainVotes: [],
    status: 'voting',
    proposedDay: state.day,
    deadlineDay: state.day + 30,
  };
  state.worldCouncil!.resolutions.unshift(res);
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

export function voteCouncilResolution(
  state: GameState,
  countryId: string,
  resolutionId: string,
  vote: 'yes' | 'no' | 'abstain'
): { ok: boolean; msg: string } {
  const res = state.worldCouncil?.resolutions.find((r) => r.id === resolutionId);
  if (!res || res.status !== 'voting') return { ok: false, msg: 'Aktif oylama bulunamadı.' };
  res.yesVotes = res.yesVotes.filter((id) => id !== countryId);
  res.noVotes = res.noVotes.filter((id) => id !== countryId);
  res.abstainVotes = res.abstainVotes.filter((id) => id !== countryId);
  if (vote === 'yes') res.yesVotes.push(countryId);
  else if (vote === 'no') res.noVotes.push(countryId);
  else res.abstainVotes.push(countryId);
  return { ok: true, msg: `Oyunuz (${vote === 'yes' ? 'Evet' : vote === 'no' ? 'Hayır' : 'Çekimser'}) kaydedildi.` };
}

export function spendDiplomaticLeverageOnResolution(
  state: GameState,
  countryId: string,
  resolutionId: string,
  direction: 'yes' | 'no'
): { ok: boolean; msg: string } {
  const res = state.worldCouncil?.resolutions.find((r) => r.id === resolutionId);
  if (!res || res.status !== 'voting') return { ok: false, msg: 'Aktif oylama bulunamadı.' };
  const inf = state.worldCouncil!.diplomaticInfluence[countryId] ?? 0;
  if (inf < 15) return { ok: false, msg: 'Lobi yapmak için 15 Diplomatik Nüfuz gerekiyor.' };
  state.worldCouncil!.diplomaticInfluence[countryId] = inf - 15;

  // Sway up to 3 undecided or opposite AI members
  let swayed = 0;
  for (const c of Object.values(state.countries)) {
    if (c.isPlayer || c.id === res.targetCountryId || c.globalRank > 25) continue;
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
  return { ok: true, msg: `Diplomatik kulis sonucu ${swayed} ülkenin oyu yönlendirildi.` };
}

export function processWorldCouncilMonthly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  initializeAIPersonalitiesAndMemory(state);
  const wc = state.worldCouncil!;

  // Regenerate diplomatic influence monthly
  for (const c of Object.values(state.countries)) {
    const gain = c.globalRank <= 10 ? 5 : c.globalRank <= 25 ? 3 : 2;
    wc.diplomaticInfluence[c.id] = Math.min(100, (wc.diplomaticInfluence[c.id] ?? 15) + gain);
  }

  for (const res of wc.resolutions) {
    if (res.status !== 'voting') continue;

    // AI members cast votes based on relations & personality
    for (const c of Object.values(state.countries)) {
      if (c.isPlayer || c.globalRank > 30) continue;
      if (res.yesVotes.includes(c.id) || res.noVotes.includes(c.id) || res.abstainVotes.includes(c.id)) continue;

      let support = 0;
      if (res.type === 'global_trade_accord') {
        support += c.aiPersonality === 'mercantile' || c.aiPersonality === 'peaceful' ? 30 : 10;
      } else if (res.type === 'arms_limitation') {
        support += c.aiPersonality === 'peaceful' ? 28 : c.aiPersonality === 'expansionist' ? -28 : 5;
      } else if (res.targetCountryId) {
        const rel = c.relations[res.targetCountryId]?.score ?? 0;
        support += -rel * 0.45;
        if (c.relations[res.proposerId]?.allianceUntilDay > state.day) support += 25;
      }

      if (support >= 12) res.yesVotes.push(c.id);
      else if (support <= -10) res.noVotes.push(c.id);
      else res.abstainVotes.push(c.id);
    }

    if (state.day >= res.deadlineDay) {
      const passed = res.yesVotes.length > res.noVotes.length;
      res.status = passed ? 'passed' : 'rejected';
      res.expiresDay = state.day + 365;

      if (passed) {
        const target = res.targetCountryId ? state.countries[res.targetCountryId] : undefined;
        if (res.type === 'economic_sanctions' && target) {
          if (!target.sanctionedBy.includes('WORLD_COUNCIL')) target.sanctionedBy.push('WORLD_COUNCIL');
          target.economy.inflation = Math.min(95, target.economy.inflation + 4);
        } else if (res.type === 'war_crimes_condemnation' && target) {
          target.legitimacy = Math.max(10, target.legitimacy - 10);
          target.stability = Math.max(10, target.stability - 6);
        } else if (res.type === 'peacekeeping_ceasefire' && target) {
          target.warExhaustion = Math.min(100, (target.warExhaustion ?? 0) + 18);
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
    host.population += people;
    country.population = Math.max(50000, country.population - people);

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

  // Trigger occasional global disaster (~every 45 days on average, guaranteed visible cadence)
  if (state.day > 10 && Math.random() < 0.022 && state.activeDisasters.length < 4) {
    const provs = Object.values(state.provinces);
    const prov = provs[Math.floor(Math.random() * provs.length)];
    const country = prov ? state.countries[prov.owner] : undefined;
    if (prov && country) {
      const eligible = DISASTER_DEFS.filter((d) => !d.terrainMatch || d.terrainMatch.includes(prov.terrain));
      const picked = eligible[Math.floor(Math.random() * eligible.length)] || DISASTER_DEFS[0];
      const severity = Math.round(35 + Math.random() * 55);
      const duration = Math.round(25 + severity * 0.45);
      const dis: NaturalDisaster = {
        id: `DIS_${state.day}_${prov.id}`,
        type: picked.type,
        nameTR: picked.nameTR,
        countryId: country.id,
        provinceId: prov.id,
        provinceName: prov.name,
        severity,
        startedDay: state.day,
        expiresDay: state.day + duration,
        reliefFunded: false,
      };
      state.activeDisasters.unshift(dis);
      prov.disasterType = picked.type;
      prov.disasterUntilDay = dis.expiresDay;

      // Apply immediate damage unless mitigated by automatic disaster fund
      const fund = country.economy.disasterFund || 0;
      const autoRelief = fund >= 1500;
      if (autoRelief) {
        country.economy.disasterFund = Math.max(0, fund - 1500);
        dis.reliefFunded = true;
      } else {
        prov.loyalty = Math.max(10, prov.loyalty - Math.round(severity * 0.14));
        country.economy.resources.food = Math.max(0, country.economy.resources.food - Math.round(severity * 0.3));
      }

      if (country.isPlayer || country.globalRank <= 18) {
        news.push(
          makeNews(
            state,
            country.id,
            'crisis',
            `DOĞAL AFET: ${prov.name} (${country.nameTR}) — ${picked.nameTR}!`,
            `${prov.name} bölgesinde ${picked.nameTR} meydana geldi (Şiddet: ${severity}/100). ${autoRelief ? 'Acil Afet Fonu otomatik devreye girdi.' : 'Acil yardım ve altyapı onarımı gerekiyor!'}`,
            severity >= 70 || country.isPlayer
          )
        );
      }
    }
  }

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
