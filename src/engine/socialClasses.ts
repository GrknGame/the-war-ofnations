import {
  ClassDemand,
  Country,
  GameState,
  NewsItem,
  SocialClassId,
  SocialClassState,
} from '../types/game';
import { SOCIAL_CLASS_PROFILES } from '../data/classData';
import { formatGameDate } from './dynasty';
import { getIntelLevel } from './intelFog';

// Capped balancing constants to prevent cascading instability spikes
export const CLASS_MAX_ACTIVE_DEMANDS_PER_COUNTRY = 4;
export const CLASS_DEMAND_COOLDOWN_DAYS = 180; // 6 months per group
export const CLASS_MAX_HAPPINESS_OUTPUT_BONUS = 0.03; // +3% max
export const CLASS_MAX_STRIKE_OUTPUT_PENALTY = 0.14; // -14% max
export const CLASS_MAX_MONTHLY_UNREST_DELTA = 6;
export const CLASS_MAX_MONTHLY_LEGITIMACY_DELTA = 5;
export const CLASS_MAX_MONTHLY_COUP_RISK_BONUS = 15;

const ALL_CLASS_IDS: SocialClassId[] = [
  'workers',
  'farmers',
  'soldiers',
  'students',
  'business',
  'civil_servants',
  'retirees',
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function ensureSocialClassesInitialized(country: Country): Record<SocialClassId, SocialClassState> {
  if (!country.socialClasses) {
    country.socialClasses = {} as Record<SocialClassId, SocialClassState>;
  }
  const baseStab = country.stability || 60;
  for (const cid of ALL_CLASS_IDS) {
    const prof = SOCIAL_CLASS_PROFILES[cid];
    const existing = country.socialClasses[cid];
    if (!existing) {
      country.socialClasses[cid] = {
        id: cid,
        happiness: clamp(Math.round(baseStab), 25, 88),
        populationShare: cid === 'workers' ? 26 : cid === 'farmers' ? 17 : cid === 'students' ? 14 : cid === 'civil_servants' ? 13 : cid === 'retirees' ? 12 : cid === 'business' ? 10 : 8,
        politicalLean: prof.leanTR,
        expectationTR: prof.expectations.map((e) => e.fallbackLabel).join(', '),
        anger: 12,
        patience: prof.basePatience,
        organization: prof.baseOrganization,
        influencePower: Math.round(prof.influenceWeight * prof.regimeWeights[country.government] * 50),
        lastDemandDay: -999,
      };
    } else {
      if (existing.anger === undefined) existing.anger = clamp(Math.round((55 - existing.happiness) * 0.7), 0, 100);
      if (existing.patience === undefined) existing.patience = prof.basePatience;
      if (existing.organization === undefined) existing.organization = prof.baseOrganization;
      if (existing.influencePower === undefined) {
        existing.influencePower = clamp(
          Math.round((existing.populationShare * 1.4 + existing.organization * 0.4) * prof.regimeWeights[country.government] * 0.55),
          10,
          100
        );
      }
      if (existing.lastDemandDay === undefined) existing.lastDemandDay = -999;
    }
  }
  if (!country.socialClassDemands) country.socialClassDemands = [];
  if (!country.socialClassHistory) country.socialClassHistory = [];
  return country.socialClasses;
}

export function evaluateClassExpectations(state: GameState, country: Country): void {
  const classes = ensureSocialClassesInitialized(country);

  for (const cid of ALL_CLASS_IDS) {
    const sc = classes[cid];
    const prof = SOCIAL_CLASS_PROFILES[cid];
    const checks = prof.expectations.map((spec) => {
      const res = spec.evaluate(state, country);
      return {
        id: spec.id,
        labelKey: spec.labelKey,
        fallbackLabel: spec.fallbackLabel,
        met: res.met,
        currentDisplay: res.currentDisplay,
        thresholdDisplay: res.thresholdDisplay,
      };
    });
    sc.checks = checks;

    const metCount = checks.filter((c) => c.met).length;
    const ratio = checks.length > 0 ? metCount / checks.length : 0.5;
    // Gentle monthly drift toward expectation fulfillment, never extreme leaps
    const targetShift = ratio >= 0.99 ? 1.8 : ratio >= 0.65 ? 0.5 : ratio >= 0.33 ? -1.4 : -2.6;
    const isSuppressed = Boolean(sc.suppressedUntilDay && sc.suppressedUntilDay > state.day);

    sc.happiness = clamp(Math.round(sc.happiness + targetShift), 4, 98);
    if (ratio < 0.5) {
      sc.anger = clamp(Math.round((sc.anger ?? 10) + (isSuppressed ? 1.5 : 2.5)), 0, 100);
      sc.patience = clamp(Math.round((sc.patience ?? prof.basePatience) - 1.5), 15, 95);
    } else if (ratio >= 0.66) {
      sc.anger = clamp(Math.round((sc.anger ?? 10) - 2.2), 0, 100);
      sc.patience = clamp(Math.round((sc.patience ?? prof.basePatience) + 1.0), 15, 95);
    }

    const rWeight = prof.regimeWeights[country.government] ?? 1.0;
    sc.influencePower = clamp(
      Math.round((sc.populationShare * 1.45 + (sc.organization ?? prof.baseOrganization) * 0.42) * rWeight * 0.6),
      10,
      100
    );
  }
}

export function evaluateClassDemands(state: GameState, country: Country): NewsItem[] {
  const news: NewsItem[] = [];
  const classes = ensureSocialClassesInitialized(country);
  if (!country.socialClassDemands) country.socialClassDemands = [];
  if (!country.socialClassHistory) country.socialClassHistory = [];
  const dateStr = formatGameDate(state);

  // 1. Expire overdue demands
  const remaining: ClassDemand[] = [];
  for (const dem of country.socialClassDemands) {
    if (state.day >= dem.deadlineDay) {
      const sc = classes[dem.classId];
      if (sc) {
        sc.happiness = clamp(sc.happiness + dem.rejectHappinessDelta, 4, 98);
        sc.anger = clamp((sc.anger ?? 10) + Math.round(dem.rejectAngerDelta * 1.15), 0, 100);
      }
      country.socialClassHistory.unshift({
        id: `${dem.id}_exp`,
        classId: dem.classId,
        titleKey: dem.titleKey,
        titleFallback: dem.titleFallback,
        resolution: 'expired',
        day: state.day,
        dateStr,
        outcomeSummary: 'Süre doldu: grup talebi yanıtsız kaldı.',
      });
      if (country.isPlayer) {
        news.push({
          id: `n_cls_exp_${state.day}_${dem.id}`,
          day: state.day,
          dateStr,
          category: 'politics',
          title: `Talep Süresi Doldu: ${SOCIAL_CLASS_PROFILES[dem.classId].nameTR}`,
          body: `"${dem.titleFallback}" talebi yanıtsız kaldığı için grupta öfke yükseldi.`,
          countryId: country.id,
        });
      }
    } else {
      remaining.push(dem);
    }
  }
  country.socialClassDemands = remaining;

  // 2. Check max cap per country
  if (country.socialClassDemands.length >= CLASS_MAX_ACTIVE_DEMANDS_PER_COUNTRY) {
    return news;
  }

  // 3. Evaluate generating a new demand for dissatisfied groups
  const monthlyIncome = Math.max(500, country.economy.monthlyIncome || 1200);
  for (const cid of ALL_CLASS_IDS) {
    if (country.socialClassDemands.length >= CLASS_MAX_ACTIVE_DEMANDS_PER_COUNTRY) break;
    if (country.socialClassDemands.some((d) => d.classId === cid)) continue;

    const sc = classes[cid];
    const prof = SOCIAL_CLASS_PROFILES[cid];
    if (state.day - (sc.lastDemandDay ?? -999) < CLASS_DEMAND_COOLDOWN_DAYS) continue;
    if (sc.suppressedUntilDay && sc.suppressedUntilDay > state.day) continue;

    const failedChecks = (sc.checks || []).filter((ch) => !ch.met).length;
    const dissatisfied = sc.happiness < 50 || (sc.anger ?? 0) >= 42 || failedChecks >= 2;
    if (!dissatisfied) continue;

    const template =
      prof.demandTemplates.find((tpl) => tpl.triggerCondition(state, country)) ||
      (sc.happiness < 38 ? prof.demandTemplates[0] : undefined);
    if (!template) continue;

    // Probability scales smoothly with dissatisfaction; stays predictable for shocks
    const pressure = clamp((58 - sc.happiness) / 36 + failedChecks * 0.18, 0.25, 0.92);
    if (Math.random() > pressure) continue;

    const costBase = Math.round(monthlyIncome * template.costPctOfIncome);
    const demand: ClassDemand = {
      id: `DEM_${country.id}_${cid}_${state.day}`,
      classId: cid,
      templateId: template.id,
      titleKey: template.titleKey,
      titleFallback: template.titleFallback,
      descKey: template.descKey,
      descFallback: template.descFallback,
      urgency: sc.happiness < 34 ? 'high' : template.urgency,
      createdDay: state.day,
      deadlineDay: state.day + clamp(template.durationDays, 30, 90),
      postponedCount: 0,
      costBase,
      taxDelta: template.taxDelta,
      interestDelta: template.interestDelta,
      welfareDelta: template.welfareDelta,
      militarySpendDelta: template.militarySpendDelta,
      researchSpendDelta: template.researchSpendDelta,
      inflationDelta: template.inflationDelta,
      legitimacyDelta: template.legitimacyDelta,
      stabilityDelta: template.stabilityDelta,
      unrestDelta: template.unrestDelta,
      armyMoraleDelta: template.armyMoraleDelta,
      lawChange: template.lawChange,
      fulfillHappinessDelta: template.fulfillHappinessDelta,
      rejectHappinessDelta: template.rejectHappinessDelta,
      rejectAngerDelta: template.rejectAngerDelta,
      opposingImpacts: { ...template.opposingImpacts },
    };

    country.socialClassDemands.push(demand);
    sc.lastDemandDay = state.day;

    if (country.isPlayer) {
      news.push({
        id: `n_cls_dem_${state.day}_${cid}`,
        day: state.day,
        dateStr,
        category: 'politics',
        title: `${prof.nameTR} Talebi: ${demand.titleFallback}`,
        body: `${demand.descFallback} (${demand.deadlineDay - state.day} gün içinde Siyaset > Sınıflar sekmesinden karar verin.)`,
        countryId: country.id,
      });
    }
  }

  if (country.socialClassHistory.length > 60) {
    country.socialClassHistory.length = 60;
  }
  return news;
}

export function getNegotiationSuccessChance(country: Country, demand: ClassDemand): number {
  const classes = ensureSocialClassesInitialized(country);
  const sc = classes[demand.classId];
  const prof = SOCIAL_CLASS_PROFILES[demand.classId];
  const ministerSkill = country.ministers?.[prof.ministerRole]?.skill ?? 50;
  const patience = sc?.patience ?? prof.basePatience;
  const org = sc?.organization ?? prof.baseOrganization;
  const raw = 0.32 + (patience - 50) * 0.005 + (ministerSkill - 50) * 0.0045 - (org - 55) * 0.003 + (country.stability - 50) * 0.002;
  return clamp(Number(raw.toFixed(2)), 0.18, 0.88);
}

export function resolveDemand(
  state: GameState,
  countryId: string,
  demandId: string,
  action: 'fulfill' | 'partial' | 'negotiate' | 'postpone' | 'reject'
): { ok: boolean; msg: string; news?: NewsItem } {
  const country = state.countries[countryId];
  if (!country) return { ok: false, msg: 'Ülke bulunamadı.' };
  const classes = ensureSocialClassesInitialized(country);
  const demands = country.socialClassDemands || [];
  const idx = demands.findIndex((d) => d.id === demandId);
  if (idx === -1) return { ok: false, msg: 'Aktif talep bulunamadı.' };

  const dem = demands[idx];
  const sc = classes[dem.classId];
  const prof = SOCIAL_CLASS_PROFILES[dem.classId];
  const dateStr = formatGameDate(state);

  const applyEconomicImpact = (scale: number) => {
    const cost = Math.round(dem.costBase * scale);
    if (cost > 0) {
      if (country.economy.treasury >= cost) {
        country.economy.treasury -= cost;
      } else {
        const deficit = cost - country.economy.treasury;
        country.economy.treasury = 0;
        country.economy.debt += deficit;
      }
    }
    if (dem.taxDelta) country.economy.taxRate = clamp(Math.round(country.economy.taxRate + dem.taxDelta * scale), 5, 55);
    if (dem.interestDelta) {
      const nextRate = clamp(Number((country.economy.interestRate + dem.interestDelta * scale).toFixed(1)), 1, 80);
      country.economy.interestRate = nextRate;
      if (country.economy.centralBank) country.economy.centralBank.policyRatePct = nextRate;
    }
    if (dem.welfareDelta) country.economy.spending.welfare = clamp(Math.round(country.economy.spending.welfare + dem.welfareDelta * scale), 0, 100);
    if (dem.militarySpendDelta) country.economy.spending.military = clamp(Math.round(country.economy.spending.military + dem.militarySpendDelta * scale), 0, 100);
    if (dem.researchSpendDelta) country.economy.spending.research = clamp(Math.round(country.economy.spending.research + dem.researchSpendDelta * scale), 0, 100);
    if (dem.inflationDelta) country.economy.inflation = clamp(Number((country.economy.inflation + dem.inflationDelta * scale).toFixed(2)), 0.5, 350);
    if (dem.legitimacyDelta) country.legitimacy = clamp(Math.round(country.legitimacy + dem.legitimacyDelta * scale), 0, 100);
    if (dem.stabilityDelta) country.stability = clamp(Math.round(country.stability + dem.stabilityDelta * scale), 0, 100);
    if (dem.unrestDelta) country.unrest = clamp(Math.round(country.unrest + dem.unrestDelta * scale), 0, 100);
    if (dem.armyMoraleDelta) {
      for (const a of Object.values(state.armies)) {
        if (a.ownerId === countryId) a.morale = clamp(a.morale + Math.round(dem.armyMoraleDelta * scale), 10, 100);
      }
    }
    if (dem.lawChange && scale >= 0.8 && country.parliament) {
      country.parliament.laws[dem.lawChange.category] = dem.lawChange.tier;
      if (dem.lawChange.category === 'press' && dem.lawChange.tier === 0) {
        country.mediaControl = Math.min(country.mediaControl, 35);
      }
    }
    // Apply opposing group trade-offs
    for (const [oppId, delta] of Object.entries(dem.opposingImpacts) as Array<[SocialClassId, number]>) {
      const opp = classes[oppId];
      if (opp && delta) {
        const scaled = Math.round(delta * scale);
        opp.happiness = clamp(opp.happiness + scaled, 4, 98);
        if (scaled < 0) opp.anger = clamp((opp.anger ?? 10) + Math.abs(Math.round(scaled * 0.7)), 0, 100);
      }
    }
  };

  let resolution: NonNullable<Country['socialClassHistory']>[number]['resolution'] = 'fulfilled';
  let summaryMsg = '';

  if (action === 'postpone') {
    if (dem.postponedCount >= 1) {
      return { ok: false, msg: 'Bu talep yalnızca 1 kez ertelenebilir.' };
    }
    dem.postponedCount += 1;
    dem.deadlineDay += 30;
    sc.patience = clamp((sc.patience ?? prof.basePatience) - 8, 10, 95);
    sc.happiness = clamp(sc.happiness - 3, 4, 98);
    return {
      ok: true,
      msg: `${prof.nameTR} talebi 30 gün ertelendi (Sabır -8).`,
    };
  }

  if (action === 'fulfill') {
    applyEconomicImpact(1);
    sc.happiness = clamp(sc.happiness + dem.fulfillHappinessDelta, 4, 98);
    sc.anger = clamp((sc.anger ?? 10) - 14, 0, 100);
    sc.strikeActiveUntilDay = undefined;
    resolution = 'fulfilled';
    summaryMsg = `${prof.nameTR} talebi tam karşılandı (+${dem.fulfillHappinessDelta} memnuniyet).`;
  } else if (action === 'partial') {
    applyEconomicImpact(0.5);
    const gain = Math.round(dem.fulfillHappinessDelta * 0.55);
    sc.happiness = clamp(sc.happiness + gain, 4, 98);
    sc.anger = clamp((sc.anger ?? 10) - 6, 0, 100);
    resolution = 'partial';
    summaryMsg = `${prof.nameTR} talebi %50 düzeyinde kısmen karşılandı (+${gain} memnuniyet).`;
  } else if (action === 'negotiate') {
    const chance = getNegotiationSuccessChance(country, dem);
    const success = Math.random() < chance;
    if (success) {
      applyEconomicImpact(0.5);
      const gain = Math.round(dem.fulfillHappinessDelta * 0.75);
      sc.happiness = clamp(sc.happiness + gain, 4, 98);
      sc.anger = clamp((sc.anger ?? 10) - 10, 0, 100);
      resolution = 'negotiated';
      summaryMsg = `Müzakere başarılı (%${Math.round(chance * 100)}): Yarı maliyetle uzlaşı sağlandı.`;
    } else {
      sc.happiness = clamp(sc.happiness + Math.round(dem.rejectHappinessDelta * 0.75), 4, 98);
      sc.anger = clamp((sc.anger ?? 10) + Math.round(dem.rejectAngerDelta * 0.8), 0, 100);
      resolution = 'rejected';
      summaryMsg = `Müzakere tıkandı (%${Math.round(chance * 100)} şans): ${prof.nameTR} masadan kalktı.`;
    }
  } else {
    // reject
    sc.happiness = clamp(sc.happiness + dem.rejectHappinessDelta, 4, 98);
    sc.anger = clamp((sc.anger ?? 10) + dem.rejectAngerDelta, 0, 100);
    country.unrest = clamp(country.unrest + 3, 0, 100);
    resolution = 'rejected';
    summaryMsg = `${prof.nameTR} talebi reddedildi (${dem.rejectHappinessDelta} memnuniyet, +${dem.rejectAngerDelta} öfke).`;
  }

  demands.splice(idx, 1);
  if (!country.socialClassHistory) country.socialClassHistory = [];
  country.socialClassHistory.unshift({
    id: `${dem.id}_${state.day}`,
    classId: dem.classId,
    titleKey: dem.titleKey,
    titleFallback: dem.titleFallback,
    resolution,
    day: state.day,
    dateStr,
    outcomeSummary: summaryMsg,
  });
  if (country.socialClassHistory.length > 60) country.socialClassHistory.length = 60;

  let news: NewsItem | undefined;
  if (country.isPlayer) {
    news = {
      id: `n_cls_res_${state.day}_${dem.classId}`,
      day: state.day,
      dateStr,
      category: 'politics',
      title: `${prof.nameTR}: ${dem.titleFallback}`,
      body: summaryMsg,
      countryId,
    };
  }
  return { ok: true, msg: summaryMsg, news };
}

export function suppressClassMovement(
  state: GameState,
  countryId: string,
  classId: SocialClassId
): { ok: boolean; msg: string; news?: NewsItem } {
  const country = state.countries[countryId];
  if (!country) return { ok: false, msg: 'Ülke bulunamadı.' };
  const classes = ensureSocialClassesInitialized(country);
  const sc = classes[classId];
  const prof = SOCIAL_CLASS_PROFILES[classId];
  const cost = Math.round(Math.max(400, (country.economy.monthlyIncome || 1200) * 0.25));

  if (country.economy.treasury < cost) {
    return { ok: false, msg: `Güvenlik operasyonu için ${cost.toLocaleString('tr-TR')} hazine gerekli.` };
  }
  country.economy.treasury -= cost;

  // Short-term suppression stops strikes and eases immediate unrest, but costs legitimacy and builds long-term anger
  sc.suppressedUntilDay = state.day + 60;
  sc.strikeActiveUntilDay = undefined;
  sc.anger = clamp((sc.anger ?? 10) + 14, 0, 100);
  sc.happiness = clamp(sc.happiness - 6, 4, 98);
  country.legitimacy = clamp(country.legitimacy - 4, 0, 100);
  country.unrest = clamp(country.unrest - 4, 0, 100);

  // Dismiss any active demand from this group as suppressed
  if (country.socialClassDemands) {
    const dIdx = country.socialClassDemands.findIndex((d) => d.classId === classId);
    if (dIdx >= 0) {
      const removed = country.socialClassDemands.splice(dIdx, 1)[0];
      if (!country.socialClassHistory) country.socialClassHistory = [];
      country.socialClassHistory.unshift({
        id: `${removed.id}_sup`,
        classId,
        titleKey: removed.titleKey,
        titleFallback: removed.titleFallback,
        resolution: 'suppressed',
        day: state.day,
        dateStr: formatGameDate(state),
        outcomeSummary: 'Baskı uygulandı: geçici sükunet sağlandı, uzun vadeli öfke arttı.',
      });
    }
  }

  const news: NewsItem | undefined = country.isPlayer
    ? {
        id: `n_cls_sup_${state.day}_${classId}`,
        day: state.day,
        dateStr: formatGameDate(state),
        category: 'politics',
        title: `Sert Müdahale: ${prof.nameTR}`,
        body: `${prof.nameTR} eylemleri güvenlik önlemleriyle 60 günlüğüne bastırıldı (-4 Meşruiyet, +14 uzun vadeli öfke).`,
        countryId,
      }
    : undefined;

  return {
    ok: true,
    msg: `${prof.nameTR} hareketi 60 günlüğüne bastırıldı (-4 Meşruiyet, +14 grup öfkesi).`,
    news,
  };
}

export function applyClassConsequencesMonthly(state: GameState, country: Country): NewsItem[] {
  const news: NewsItem[] = [];
  const classes = ensureSocialClassesInitialized(country);
  const dateStr = formatGameDate(state);

  let weightedHappiness = 0;
  let totalWeight = 0;
  let strikePenalty = 0;
  let unrestDelta = 0;
  let legitimacyDelta = 0;

  for (const cid of ALL_CLASS_IDS) {
    const sc = classes[cid];
    const prof = SOCIAL_CLASS_PROFILES[cid];
    const w = sc.populationShare * prof.regimeWeights[country.government];
    weightedHappiness += sc.happiness * w;
    totalWeight += w;

    const isSuppressed = Boolean(sc.suppressedUntilDay && sc.suppressedUntilDay > state.day);

    // High happiness -> small productivity/legitimacy support (capped)
    // Low happiness + anger -> strike, boycott, protest, morale/legitimacy consequences
    if (sc.happiness < 28 && !isSuppressed) {
      unrestDelta += 1.6;
      legitimacyDelta -= 1.0;

      if ((cid === 'workers' || cid === 'farmers' || cid === 'business') && (sc.anger ?? 0) >= 45) {
        sc.strikeActiveUntilDay = state.day + 30;
        strikePenalty += cid === 'workers' ? 0.06 : cid === 'business' ? 0.05 : 0.03;
      }

      if (cid === 'soldiers') {
        for (const a of Object.values(state.armies)) {
          if (a.ownerId === country.id) a.morale = clamp(a.morale - 3, 15, 100);
        }
      }

      if (country.isPlayer && Math.random() < 0.25) {
        news.push({
          id: `n_cls_unrest_${state.day}_${cid}`,
          day: state.day,
          dateStr,
          category: 'crisis',
          title: `Toplumsal Gerilim: ${prof.nameTR}`,
          body: `${prof.nameTR} kesiminde memnuniyetsizlik (%${Math.round(sc.happiness)}) grev ve protesto baskısı doğuruyor.`,
          countryId: country.id,
        });
      }
    } else if (sc.happiness >= 75) {
      unrestDelta -= 0.4;
      legitimacyDelta += 0.35;
    }

    // Long-term fallout after suppression ends
    if (sc.suppressedUntilDay && state.day === sc.suppressedUntilDay && (sc.anger ?? 0) >= 55) {
      unrestDelta += 3;
      if (country.isPlayer) {
        news.push({
          id: `n_cls_rebound_${state.day}_${cid}`,
          day: state.day,
          dateStr,
          category: 'crisis',
          title: `Baskı Sonrası Tepki: ${prof.nameTR}`,
          body: `Önceki müdahalenin ardından ${prof.nameTR} arasında biriken öfke yeniden sokağa taştı.`,
          countryId: country.id,
        });
      }
    }
  }

  const avgHap = totalWeight > 0 ? weightedHappiness / totalWeight : 60;
  country.classStrikeOutputPenaltyPct = clamp(strikePenalty, 0, CLASS_MAX_STRIKE_OUTPUT_PENALTY);
  country.classBonusProductivityPct =
    avgHap >= 72 && strikePenalty === 0
      ? clamp(((avgHap - 72) / 28) * CLASS_MAX_HAPPINESS_OUTPUT_BONUS, 0, CLASS_MAX_HAPPINESS_OUTPUT_BONUS)
      : 0;

  country.unrest = clamp(
    Math.round(country.unrest + clamp(unrestDelta, -3, CLASS_MAX_MONTHLY_UNREST_DELTA)),
    0,
    100
  );
  country.legitimacy = clamp(
    Math.round(country.legitimacy + clamp(legitimacyDelta, -CLASS_MAX_MONTHLY_LEGITIMACY_DELTA, 3)),
    0,
    100
  );

  // AI monthly auto-handling of active demands according to personality
  if (!country.isPlayer && country.socialClassDemands && country.socialClassDemands.length > 0) {
    const dem = country.socialClassDemands[0];
    const p = country.aiPersonality || 'cautious';
    const action: 'fulfill' | 'partial' | 'negotiate' | 'reject' =
      p === 'peaceful' || p === 'mercantile'
        ? country.economy.treasury > dem.costBase * 1.4
          ? 'fulfill'
          : 'partial'
        : p === 'expansionist' || p === 'revanchist'
        ? dem.classId === 'soldiers'
          ? 'fulfill'
          : 'negotiate'
        : 'negotiate';
    resolveDemand(state, country.id, dem.id, action);
  }

  return news;
}

export function getClassCabinetAdviceTip(country: Country, demand: ClassDemand): string {
  const prof = SOCIAL_CLASS_PROFILES[demand.classId];
  const m = country.ministers?.[prof.ministerRole];
  const chance = Math.round(getNegotiationSuccessChance(country, demand) * 100);
  const mLabel = m ? `${m.name}` : 'İlgili Bakan';
  if (demand.urgency === 'high' && (country.socialClasses?.[demand.classId]?.anger ?? 0) >= 50) {
    return `${mLabel}: "${prof.nameTR} öfkesi kritik eşikte. Kısmi veya tam karşılama protesto dalgasını önler; müzakere şansı %${chance}."`;
  }
  return `${mLabel}: "Müzakere masası %${chance} başarı şansı sunuyor. Tam karşılama karşıt grupları etkileyebilir."`;
}

export function getVisibleClassSummaryForCountry(
  state: GameState,
  viewerCountryId: string,
  targetCountryId: string
): {
  level: 0 | 1 | 2 | 3;
  summaryText: string;
  items?: Array<{ id: SocialClassId; nameTR: string; happiness?: number; moodLabel: string; activeDemand: boolean }>;
} {
  const target = state.countries[targetCountryId];
  if (!target) return { level: 0, summaryText: 'Veri yok' };
  const classes = ensureSocialClassesInitialized(target);
  const lvl: 0 | 1 | 2 | 3 =
    viewerCountryId === targetCountryId
      ? 3
      : getIntelLevel(state, viewerCountryId, targetCountryId).level;

  if (lvl === 0) {
    return { level: 0, summaryText: 'İstihbarat seviyesi yetersiz: iç sınıf dengesi gizli.' };
  }
  const items = ALL_CLASS_IDS.map((cid) => {
    const sc = classes[cid];
    const moodLabel = sc.happiness >= 65 ? 'Memnun' : sc.happiness >= 42 ? 'Nötr' : 'Hoşnutsuz';
    return {
      id: cid,
      nameTR: SOCIAL_CLASS_PROFILES[cid].nameTR,
      happiness: lvl >= 2 ? Math.round(sc.happiness) : undefined,
      moodLabel,
      activeDemand: (target.socialClassDemands || []).some((d) => d.classId === cid),
    };
  });
  const dissatisfiedCount = items.filter((i) => i.moodLabel === 'Hoşnutsuz').length;
  return {
    level: lvl,
    summaryText:
      lvl === 1
        ? `Genel eğilim: ${dissatisfiedCount >= 3 ? 'Toplumsal huzursuzluk sinyali' : 'Göreli denge'}`
        : `${items.filter((i) => i.activeDemand).length} aktif grup talebi izleniyor`,
    items: lvl >= 2 ? items : undefined,
  };
}
