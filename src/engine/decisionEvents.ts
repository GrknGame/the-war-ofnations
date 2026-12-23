import { DECISION_EVENTS_CATALOG, DECISION_EVENT_CATEGORY_META } from '../data/decisionEvents';
import { STATELESS_ORG_EVENTS, StatelessOrgEventDef } from '../data/statelessOrgEvents';
import {
  ActiveDecisionModal,
  Country,
  DecisionEventDef,
  DecisionEventEffectSpec,
  DecisionEventOptionSpec,
  EventFrequency,
  GameState,
  MinisterRole,
  NewsItem,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { addMoney, formatCurrencyAmount } from './currency';
import { getScenarioYearFromState } from './construction';
import { ensureSocialClassesInitialized } from './socialClasses';

export function getDecisionEventCadenceDays(freq: EventFrequency = 'normal'): number {
  switch (freq) {
    case 'off':
      return Number.POSITIVE_INFINITY;
    case 'rare':
      return 320;
    case 'frequent':
      return 75;
    case 'normal':
    default:
      return 165;
  }
}

function summarizeEffectsTR(fx: DecisionEventEffectSpec, monthlyIncome: number, c: Country): { summary: string; budgetCostBase?: number } {
  const parts: string[] = [];
  let budgetCostBase: number | undefined;

  if (fx.treasuryPctOfIncome) {
    const amt = Math.round(Math.max(450, monthlyIncome || 1200) * fx.treasuryPctOfIncome);
    if (amt < 0) budgetCostBase = Math.abs(amt);
    parts.push(`${amt >= 0 ? '+' : '-'}${formatCurrencyAmount(Math.abs(amt), c)}`);
  } else if (fx.treasuryFlatBase) {
    if (fx.treasuryFlatBase < 0) budgetCostBase = Math.abs(fx.treasuryFlatBase);
    parts.push(`${fx.treasuryFlatBase >= 0 ? '+' : '-'}${formatCurrencyAmount(Math.abs(fx.treasuryFlatBase), c)}`);
  }
  if (fx.stabilityDelta) parts.push(`İstikrar ${fx.stabilityDelta > 0 ? '+' : ''}${fx.stabilityDelta}`);
  if (fx.legitimacyDelta) parts.push(`Meşruiyet ${fx.legitimacyDelta > 0 ? '+' : ''}${fx.legitimacyDelta}`);
  if (fx.unrestDelta) parts.push(`Huzursuzluk ${fx.unrestDelta > 0 ? '+' : ''}${fx.unrestDelta}`);
  if (fx.inflationDelta) parts.push(`Enflasyon ${fx.inflationDelta > 0 ? '+' : ''}${fx.inflationDelta}%`);
  if (fx.interestDelta) parts.push(`Faiz ${fx.interestDelta > 0 ? '+' : ''}${fx.interestDelta}%`);
  if (fx.researchPointsDelta) parts.push(`Ar-Ge ${fx.researchPointsDelta > 0 ? '+' : ''}${fx.researchPointsDelta}`);
  if (fx.intelDelta) parts.push(`İstihbarat ${fx.intelDelta > 0 ? '+' : ''}${fx.intelDelta}`);
  if (fx.oilDelta) parts.push(`Petrol ${fx.oilDelta > 0 ? '+' : ''}${fx.oilDelta}`);
  if (fx.foodDelta) parts.push(`Gıda ${fx.foodDelta > 0 ? '+' : ''}${fx.foodDelta}`);
  if (fx.manpowerDelta) parts.push(`İnsan Gücü ${fx.manpowerDelta > 0 ? '+' : ''}${fx.manpowerDelta}`);
  if (fx.relationAlliesDelta) parts.push(`Müttefik İlişki ${fx.relationAlliesDelta > 0 ? '+' : ''}${fx.relationAlliesDelta}`);
  if (fx.relationNeighborsDelta) parts.push(`Komşu İlişki ${fx.relationNeighborsDelta > 0 ? '+' : ''}${fx.relationNeighborsDelta}`);
  if (fx.mediaControlDelta) parts.push(`Medya Kontrolü ${fx.mediaControlDelta > 0 ? '+' : ''}${fx.mediaControlDelta}`);

  return { summary: parts.join(' · ') || 'Dengeli etki', budgetCostBase };
}

function getOptionLockReason(country: Country, opt: DecisionEventOptionSpec): string | undefined {
  if (!opt.minRegime) return undefined;
  const isDem = country.government === 'republic' || country.government === 'monarchy';
  if (opt.minRegime === 'democratic' && !isDem) {
    return 'Demokratik/Meşruti yönetim biçimi gerekli.';
  }
  if (opt.minRegime === 'authoritarian' && isDem) {
    return 'Otoriter/Teokratik yönetim biçimi gerekli.';
  }
  return undefined;
}

function applyDecisionEffectsToCountry(state: GameState, country: Country, fx: DecisionEventEffectSpec): void {
  const monthlyIncome = Math.max(450, country.economy.monthlyIncome || 1200);
  if (fx.treasuryPctOfIncome) {
    const delta = Math.round(monthlyIncome * fx.treasuryPctOfIncome);
    if (delta >= 0) addMoney(state, country.id, delta);
    else {
      country.economy.treasury = Math.max(0, Math.round(country.economy.treasury + delta));
      if (state.statelessOrg?.active && state.statelessOrg.orgId === country.id) {
        state.statelessOrg.funding = country.economy.treasury;
      }
    }
  }
  if (fx.treasuryFlatBase) {
    if (fx.treasuryFlatBase >= 0) addMoney(state, country.id, fx.treasuryFlatBase);
    else {
      country.economy.treasury = Math.max(0, Math.round(country.economy.treasury + fx.treasuryFlatBase));
      if (state.statelessOrg?.active && state.statelessOrg.orgId === country.id) {
        state.statelessOrg.funding = country.economy.treasury;
      }
    }
  }
  if (fx.inflationDelta) {
    country.economy.inflation = Math.max(1, Math.min(350, +(country.economy.inflation + fx.inflationDelta).toFixed(2)));
  }
  if (fx.interestDelta) {
    country.economy.interestRate = Math.max(1, Math.min(80, +(country.economy.interestRate + fx.interestDelta).toFixed(1)));
  }
  if (fx.stabilityDelta) {
    country.stability = Math.max(0, Math.min(100, country.stability + fx.stabilityDelta));
  }
  if (fx.legitimacyDelta) {
    country.legitimacy = Math.max(0, Math.min(100, country.legitimacy + fx.legitimacyDelta));
  }
  if (fx.unrestDelta) {
    country.unrest = Math.max(0, Math.min(100, country.unrest + fx.unrestDelta));
  }
  if (fx.researchPointsDelta) {
    country.researchPoints = Math.max(0, country.researchPoints + fx.researchPointsDelta);
  }
  if (fx.intelDelta) {
    country.economy.spending.intel = Math.max(5, Math.min(100, (country.economy.spending.intel || 25) + Math.round(fx.intelDelta * 0.5)));
    if (state.intelFog?.[country.id]) {
      // Boost recent intel freshness
      for (const entry of Object.values(state.intelFog[country.id])) {
        if (fx.intelDelta > 0 && entry.level < 3 && Math.random() < 0.25) {
          entry.level = Math.min(3, entry.level + 1) as 0 | 1 | 2 | 3;
          entry.updatedDay = state.day;
        }
      }
    }
  }
  if (fx.oilDelta) {
    country.economy.resources.oil = Math.max(0, (country.economy.resources.oil || 0) + fx.oilDelta);
    country.economy.fuelReserve = Math.round(country.economy.resources.oil);
  }
  if (fx.foodDelta) {
    country.economy.resources.food = Math.max(0, (country.economy.resources.food || 0) + fx.foodDelta);
  }
  if (fx.manpowerDelta) {
    country.population = Math.max(50000, country.population + fx.manpowerDelta);
  }
  if (fx.mediaControlDelta) {
    country.mediaControl = Math.max(0, Math.min(100, country.mediaControl + fx.mediaControlDelta));
  }
  if (fx.relationAlliesDelta) {
    for (const [id, rel] of Object.entries(country.relations)) {
      if ((rel.allianceUntilDay || 0) > state.day || rel.score >= 25) {
        rel.score = Math.max(-100, Math.min(100, rel.score + fx.relationAlliesDelta));
        const other = state.countries[id];
        if (other?.relations[country.id]) {
          other.relations[country.id].score = Math.max(-100, Math.min(100, other.relations[country.id].score + fx.relationAlliesDelta));
        }
      }
    }
  }
  if (fx.relationNeighborsDelta) {
    for (const [id, rel] of Object.entries(country.relations)) {
      const other = state.countries[id];
      if (!other || other.region !== country.region) continue;
      rel.score = Math.max(-100, Math.min(100, rel.score + fx.relationNeighborsDelta));
      if (other.relations[country.id]) {
        other.relations[country.id].score = Math.max(-100, Math.min(100, other.relations[country.id].score + fx.relationNeighborsDelta));
      }
    }
  }

  // Ripple decision event effects gently into relevant social classes
  const classes = ensureSocialClassesInitialized(country);
  const bump = (id: keyof typeof classes, d: number) => {
    classes[id].happiness = Math.max(4, Math.min(98, Math.round(classes[id].happiness + d)));
  };
  if (fx.inflationDelta) {
    const infImpact = Math.max(-5, Math.min(4, Math.round(-fx.inflationDelta * 1.4)));
    bump('workers', infImpact);
    bump('retirees', infImpact);
    bump('civil_servants', Math.round(infImpact * 0.8));
  }
  if (fx.interestDelta) {
    bump('business', Math.max(-4, Math.min(4, Math.round(-fx.interestDelta * 1.2))));
  }
  if (fx.foodDelta) {
    bump('farmers', fx.foodDelta > 0 ? 2 : -2);
    bump('workers', fx.foodDelta > 0 ? 1 : -2);
  }
  if (fx.researchPointsDelta) {
    bump('students', fx.researchPointsDelta > 0 ? 3 : -2);
  }
  if (fx.mediaControlDelta) {
    bump('students', fx.mediaControlDelta > 0 ? -2 : 2);
  }
  if (fx.stabilityDelta) {
    bump('business', Math.max(-3, Math.min(3, Math.round(fx.stabilityDelta * 0.4))));
    bump('retirees', Math.max(-3, Math.min(3, Math.round(fx.stabilityDelta * 0.35))));
  }
}

function buildMinisterAdviceTip(country: Country, ev: DecisionEventDef): string {
  const roleLabel: Record<MinisterRole, string> = {
    economy: 'Ekonomi Bakanı',
    defense: 'Savunma Bakanı',
    interior: 'İçişleri Bakanı',
    foreign: 'Dışişleri Bakanı',
    intel: 'İstihbarat Başkanı',
  };
  const m = country.ministers?.[ev.ministerRole];
  const recOpt = ev.options[ev.recommendedOptionIdx] || ev.options[0];
  const name = m?.name ? `${m.name} (${roleLabel[ev.ministerRole]})` : roleLabel[ev.ministerRole];
  if (m && m.loyalty < 35) {
    return `${name} temkinli: "Karar size ait efendim, ancak ${recOpt.labelTR} seçeneği risk taşıyabilir."`;
  }
  return `${name} önerisi: "${recOpt.labelTR} — ${recOpt.proSummaryTR}."`;
}

export function buildActiveDecisionModal(state: GameState, country: Country, ev: DecisionEventDef): ActiveDecisionModal {
  const monthlyIncome = Math.max(450, country.economy.monthlyIncome || 1200);
  const recOpt = ev.options[ev.recommendedOptionIdx] || ev.options[0];
  return {
    eventId: ev.id,
    category: ev.category,
    title: ev.titleTR,
    body: ev.bodyTR,
    ministerRole: ev.ministerRole,
    ministerTip: buildMinisterAdviceTip(country, ev),
    recommendedOptionId: recOpt.id,
    options: ev.options.map((o) => {
      const fxInfo = summarizeEffectsTR(o.effects, monthlyIncome, country);
      return {
        id: o.id,
        label: o.labelTR,
        desc: o.descTR,
        proSummary: o.proSummaryTR,
        conSummary: o.conSummaryTR,
        lockedReason: getOptionLockReason(country, o),
        effectsSummary: fxInfo.summary,
        budgetCostBase: fxInfo.budgetCostBase,
      };
    }),
  };
}

export function pickEligibleDecisionEvent(state: GameState, country: Country): DecisionEventDef | null {
  const year = getScenarioYearFromState(state);
  const atWar = Object.values(country.relations).some((r) => r.atWar);
  const recentIds = new Set((state.decisionHistory || []).slice(0, 18).map((d) => d.eventId));

  // First check queued chain events
  if (state.queuedDecisionEventIds && state.queuedDecisionEventIds.length > 0) {
    const nextId = state.queuedDecisionEventIds.shift()!;
    const chained = DECISION_EVENTS_CATALOG.find((e) => e.id === nextId);
    if (chained) return chained;
  }

  const eligible = DECISION_EVENTS_CATALOG.filter((ev) => {
    if (ev.minScenarioYear && year < ev.minScenarioYear) return false;
    if (ev.requiresWar && !atWar) return false;
    if (ev.requiresAtPeace && atWar) return false;
    if (recentIds.has(ev.id)) return false;
    return true;
  });

  const pool = eligible.length > 0 ? eligible : DECISION_EVENTS_CATALOG;
  return pool[Math.floor(Math.random() * pool.length)] || null;
}

function summarizeOrgEffectsTR(fx: StatelessOrgEventDef['options'][number]['effects']): string {
  const parts: string[] = [];
  if (fx.fundingDelta) parts.push(`Gizli Fon ${fx.fundingDelta > 0 ? '+' : '-'}$${Math.abs(fx.fundingDelta).toLocaleString('tr-TR')}`);
  if (fx.followersDelta) parts.push(`Taraftar ${fx.followersDelta > 0 ? '+' : ''}${fx.followersDelta.toLocaleString('tr-TR')}`);
  if (fx.militantsDelta) parts.push(`Militan ${fx.militantsDelta > 0 ? '+' : ''}${fx.militantsDelta.toLocaleString('tr-TR')}`);
  if (fx.covertDelta) parts.push(`Gizlilik ${fx.covertDelta > 0 ? '+' : ''}${fx.covertDelta}`);
  if (fx.moraleDelta) parts.push(`Moral ${fx.moraleDelta > 0 ? '+' : ''}${fx.moraleDelta}`);
  return parts.join(' · ') || 'Dengeli etki';
}

function buildOrgDecisionModal(ev: StatelessOrgEventDef, groupKind: 'sect' | 'org'): ActiveDecisionModal {
  const recOpt = ev.options[ev.recommendedIdx] || ev.options[0];
  const advisor = groupKind === 'sect' ? 'İç Şura Önerisi' : 'Hücre Konseyi Önerisi';
  return {
    eventId: ev.id,
    category: ev.category,
    title: ev.titleTR,
    body: ev.bodyTR,
    ministerRole: ev.ministerRole,
    ministerTip: `${advisor}: "${recOpt.labelTR} — ${recOpt.proTR}."`,
    recommendedOptionId: recOpt.id,
    options: ev.options.map((o) => ({
      id: o.id,
      label: o.labelTR,
      desc: o.descTR,
      proSummary: o.proTR,
      conSummary: o.conTR,
      effectsSummary: summarizeOrgEffectsTR(o.effects),
      budgetCostBase: o.effects.fundingDelta && o.effects.fundingDelta < 0 ? Math.abs(o.effects.fundingDelta) : undefined,
    })),
  };
}

function pickEligibleOrgEvent(state: GameState): StatelessOrgEventDef {
  const recentIds = new Set((state.decisionHistory || []).slice(0, 8).map((d) => d.eventId));
  const pool = STATELESS_ORG_EVENTS.filter((e) => !recentIds.has(e.id));
  const finalPool = pool.length > 0 ? pool : STATELESS_ORG_EVENTS;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

export function triggerSpecificDecisionEvent(state: GameState, eventId?: string): { ok: boolean; msg: string } {
  const player = state.countries[state.playerCountryId];
  if (!player) return { ok: false, msg: 'Oyuncu ülkesi bulunamadı.' };
  if (state.statelessOrg?.active) {
    const orgEv = eventId
      ? STATELESS_ORG_EVENTS.find((e) => e.id === eventId) || pickEligibleOrgEvent(state)
      : pickEligibleOrgEvent(state);
    state.pendingModals.decisionEvent = buildOrgDecisionModal(orgEv, state.statelessOrg.groupKind);
    state.lastDecisionEventDay = state.day;
    return { ok: true, msg: `Hareket olayı açıldı: ${orgEv.titleTR}` };
  }
  const ev = eventId
    ? DECISION_EVENTS_CATALOG.find((e) => e.id === eventId)
    : pickEligibleDecisionEvent(state, player);
  if (!ev) return { ok: false, msg: 'Uygun karar olayı bulunamadı.' };

  state.pendingModals.decisionEvent = buildActiveDecisionModal(state, player, ev);
  state.lastDecisionEventDay = state.day;
  return { ok: true, msg: `Karar olayı açıldı: ${ev.titleTR}` };
}

export function processDecisionEventsDaily(
  state: GameState,
  frequency: EventFrequency = 'normal'
): NewsItem[] {
  const news: NewsItem[] = [];
  if (!state.delayedEventEffects) state.delayedEventEffects = [];
  if (!state.decisionHistory) state.decisionHistory = [];
  if (!state.queuedDecisionEventIds) state.queuedDecisionEventIds = [];

  // 1. Resolve delayed consequences due today
  const pendingDelayed = [];
  for (const eff of state.delayedEventEffects) {
    if (eff.triggerDay <= state.day) {
      const c = state.countries[eff.countryId];
      if (c) {
        applyDecisionEffectsToCountry(state, c, eff.effects);
        if (c.isPlayer) {
          news.push({
            id: `n_dec_del_${state.day}_${eff.id}`,
            day: state.day,
            dateStr: formatGameDate(state),
            category: 'politics',
            title: 'Önceki Kararın Gecikmeli Etkisi',
            body: eff.newsTR,
            countryId: c.id,
          });
        }
      }
    } else {
      pendingDelayed.push(eff);
    }
  }
  state.delayedEventEffects = pendingDelayed;

  // 2. Background AI resolution once a month for dynamic AI history
  if (state.day > 0 && state.day % 30 === 0) {
    for (const c of Object.values(state.countries)) {
      if (c.isPlayer || c.isExileMode || c.globalRank > 25) continue;
      if (Math.random() > 0.22) continue;
      const ev = pickEligibleDecisionEvent(state, c);
      if (!ev) continue;
      const opt = ev.options[ev.recommendedOptionIdx] || ev.options[0];
      if (!getOptionLockReason(c, opt)) {
        applyDecisionEffectsToCountry(state, c, opt.effects);
      }
    }
  }

  // 3. Player modal trigger according to frequency setting
  if (frequency === 'off') return news;
  if (state.pendingModals.decisionEvent || state.pendingModals.policyDecision) return news;

  const player = state.countries[state.playerCountryId];
  if (!player || player.isExileMode) return news;

  const interval = getDecisionEventCadenceDays(frequency);
  const lastDay = state.lastDecisionEventDay ?? 0;

  if (state.statelessOrg?.active) {
    const orgInterval = Math.min(interval, 90);
    if (state.day >= 30 && state.day - lastDay >= orgInterval) {
      const orgEv = pickEligibleOrgEvent(state);
      state.pendingModals.decisionEvent = buildOrgDecisionModal(orgEv, state.statelessOrg.groupKind);
      state.lastDecisionEventDay = state.day;
    }
    return news;
  }

  if (state.day >= 60 && state.day - lastDay >= interval) {
    const ev = pickEligibleDecisionEvent(state, player);
    if (ev) {
      state.pendingModals.decisionEvent = buildActiveDecisionModal(state, player, ev);
      state.lastDecisionEventDay = state.day;
    }
  }

  return news;
}

export function resolvePlayerDecisionEvent(
  state: GameState,
  optionId: string
): { ok: boolean; msg: string; news?: NewsItem } {
  const modal = state.pendingModals.decisionEvent;
  const player = state.countries[state.playerCountryId];
  if (!modal || !player) return { ok: false, msg: 'Aktif karar olayı bulunamadı.' };

  const orgEv = STATELESS_ORG_EVENTS.find((e) => e.id === modal.eventId);
  if (orgEv && state.statelessOrg?.active) {
    const opt = orgEv.options.find((o) => o.id === optionId);
    if (!opt) return { ok: false, msg: 'Geçersiz seçenek.' };
    const org = state.statelessOrg;
    const fx = opt.effects;
    if (fx.fundingDelta) org.funding = Math.max(0, Math.round(org.funding + fx.fundingDelta));
    if (fx.followersDelta) org.followers = Math.max(0, Math.round(org.followers + fx.followersDelta));
    if (fx.militantsDelta) org.militants = Math.max(0, Math.round(org.militants + fx.militantsDelta));
    if (fx.covertDelta) org.covertPower = Math.max(5, Math.min(100, Math.round(org.covertPower + fx.covertDelta)));
    if (fx.moraleDelta) org.morale = Math.max(10, Math.min(100, Math.round(org.morale + fx.moraleDelta)));
    player.economy.treasury = org.funding;
    const outcomeSummary = summarizeOrgEffectsTR(fx);
    org.actionLog.unshift({
      day: state.day,
      textTR: `${orgEv.titleTR}: "${opt.labelTR}" (${outcomeSummary})`,
      textEN: `${orgEv.titleEN}: "${opt.labelEN}"`,
    });
    if (org.actionLog.length > 24) org.actionLog.length = 24;
    if (!state.decisionHistory) state.decisionHistory = [];
    state.decisionHistory.unshift({
      id: `DH_${state.day}_${orgEv.id}`,
      eventId: orgEv.id,
      category: orgEv.category,
      title: orgEv.titleTR,
      chosenLabel: opt.labelTR,
      outcomeSummary,
      day: state.day,
      dateStr: formatGameDate(state),
    });
    if (state.decisionHistory.length > 100) state.decisionHistory.length = 100;
    delete state.pendingModals.decisionEvent;
    const news: NewsItem = {
      id: `n_org_dec_${state.day}_${orgEv.id}`,
      day: state.day,
      dateStr: formatGameDate(state),
      category: 'politics',
      title: `${org.name}: ${orgEv.titleTR}`,
      body: `Seçilen Yol: "${opt.labelTR}". ${outcomeSummary}`,
      countryId: player.id,
    };
    state.news.unshift(news);
    if (state.news.length > 60) state.news.length = 60;
    return { ok: true, msg: `${opt.labelTR} uygulandı (${outcomeSummary}).`, news };
  }

  const ev = DECISION_EVENTS_CATALOG.find((e) => e.id === modal.eventId);
  if (!ev) {
    delete state.pendingModals.decisionEvent;
    return { ok: false, msg: 'Karar tanımı bulunamadı.' };
  }
  const opt = ev.options.find((o) => o.id === optionId);
  if (!opt) return { ok: false, msg: 'Geçersiz seçenek.' };
  const lock = getOptionLockReason(player, opt);
  if (lock) return { ok: false, msg: lock };

  const succeeded = opt.successChancePct ? Math.random() * 100 <= opt.successChancePct : true;
  const appliedEffects = succeeded ? opt.effects : (opt.failEffects || opt.effects);
  applyDecisionEffectsToCountry(state, player, appliedEffects);

  // Category-level social class alignment ripple
  const classes = ensureSocialClassesInitialized(player);
  const sign = (appliedEffects.stabilityDelta || 0) >= 0 && (appliedEffects.unrestDelta || 0) <= 0 ? 2 : -2;
  if (ev.category === 'labor_union') {
    classes.workers.happiness = Math.max(4, Math.min(98, classes.workers.happiness + sign * 2));
  } else if (ev.category === 'economy_finance') {
    classes.business.happiness = Math.max(4, Math.min(98, classes.business.happiness + sign));
  } else if (ev.category === 'military_security') {
    classes.soldiers.happiness = Math.max(4, Math.min(98, classes.soldiers.happiness + sign * 2));
  } else if (ev.category === 'education_science') {
    classes.students.happiness = Math.max(4, Math.min(98, classes.students.happiness + sign * 2));
  } else if (ev.category === 'society_health') {
    classes.retirees.happiness = Math.max(4, Math.min(98, classes.retirees.happiness + sign));
    classes.civil_servants.happiness = Math.max(4, Math.min(98, classes.civil_servants.happiness + sign));
  }

  if (opt.delayedEffects && opt.delayedMonths && opt.delayedMonths > 0) {
    if (!state.delayedEventEffects) state.delayedEventEffects = [];
    state.delayedEventEffects.push({
      id: `DE_${state.day}_${ev.id}`,
      countryId: player.id,
      eventId: ev.id,
      triggerDay: state.day + opt.delayedMonths * 30,
      newsTR: opt.delayedNewsTR || `${ev.titleTR} kararının uzun vadeli sonucu gerçekleşti.`,
      effects: opt.delayedEffects,
    });
  }

  if (opt.chainEventId) {
    if (!state.queuedDecisionEventIds) state.queuedDecisionEventIds = [];
    state.queuedDecisionEventIds.push(opt.chainEventId);
  }

  const outcomeSummary = succeeded
    ? summarizeEffectsTR(appliedEffects, player.economy.monthlyIncome || 1200, player).summary
    : (opt.failSummaryTR || 'Girişim beklenmeyen bir engelle karşılaştı.');

  if (!state.decisionHistory) state.decisionHistory = [];
  state.decisionHistory.unshift({
    id: `DH_${state.day}_${ev.id}`,
    eventId: ev.id,
    category: ev.category,
    title: ev.titleTR,
    chosenLabel: opt.labelTR,
    outcomeSummary,
    day: state.day,
    dateStr: formatGameDate(state),
  });
  if (state.decisionHistory.length > 100) state.decisionHistory.length = 100;

  delete state.pendingModals.decisionEvent;

  const news: NewsItem = {
    id: `n_dec_${state.day}_${ev.id}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'politics',
    title: `${DECISION_EVENT_CATEGORY_META[ev.category].icon} Karar: ${ev.titleTR}`,
    body: `Seçilen Yol: "${opt.labelTR}". ${outcomeSummary}`,
    countryId: player.id,
  };
  state.news.unshift(news);
  if (state.news.length > 60) state.news.length = 60;

  return { ok: true, msg: `${opt.labelTR} uygulandı (${outcomeSummary}).`, news };
}
