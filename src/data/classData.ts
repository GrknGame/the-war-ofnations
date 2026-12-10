import {
  Country,
  GameState,
  GovernmentType,
  LawCategoryId,
  MinisterRole,
  SocialClassId,
} from '../types/game';

export interface ClassExpectationSpec {
  id: string;
  labelKey: string;
  fallbackLabel: string;
  evaluate: (
    state: GameState,
    country: Country
  ) => { met: boolean; currentDisplay: string; thresholdDisplay: string };
}

export interface ClassDemandTemplate {
  id: string;
  classId: SocialClassId;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
  urgency: 'low' | 'medium' | 'high';
  durationDays: number;
  costPctOfIncome: number;
  taxDelta?: number;
  interestDelta?: number;
  welfareDelta?: number;
  militarySpendDelta?: number;
  researchSpendDelta?: number;
  inflationDelta?: number;
  legitimacyDelta?: number;
  stabilityDelta?: number;
  unrestDelta?: number;
  armyMoraleDelta?: number;
  lawChange?: { category: LawCategoryId; tier: number };
  fulfillHappinessDelta: number;
  rejectHappinessDelta: number;
  rejectAngerDelta: number;
  opposingImpacts: Partial<Record<SocialClassId, number>>;
  triggerCondition: (state: GameState, country: Country) => boolean;
}

export interface SocialClassProfile {
  id: SocialClassId;
  nameKey: string;
  nameTR: string;
  leanKey: string;
  leanTR: string;
  basePatience: number;
  baseOrganization: number;
  influenceWeight: number;
  ministerRole: MinisterRole;
  regimeWeights: Record<GovernmentType, number>;
  expectations: ClassExpectationSpec[];
  demandTemplates: ClassDemandTemplate[];
}

export const SOCIAL_CLASS_PROFILES: Record<SocialClassId, SocialClassProfile> = {
  workers: {
    id: 'workers',
    nameKey: 'classWorkersName',
    nameTR: 'İşçiler',
    leanKey: 'classWorkersLean',
    leanTR: 'Emek & Sendika',
    basePatience: 54,
    baseOrganization: 72,
    influenceWeight: 1.25,
    ministerRole: 'economy',
    regimeWeights: {
      republic: 1.15,
      monarchy: 1.0,
      one_party: 0.9,
      military_dict: 0.75,
      absolute_monarchy: 0.7,
    },
    expectations: [
      {
        id: 'workers_inflation',
        labelKey: 'expWorkersInflation',
        fallbackLabel: 'Enflasyon kontrolü',
        evaluate: (_s, c) => ({
          met: c.economy.inflation <= 18,
          currentDisplay: `%${c.economy.inflation.toFixed(1)}`,
          thresholdDisplay: '≤ %18',
        }),
      },
      {
        id: 'workers_wage_law',
        labelKey: 'expWorkersWageLaw',
        fallbackLabel: 'Adil asgari ücret yasası',
        evaluate: (_s, c) => {
          const tier = c.parliament?.laws?.min_wage ?? 1;
          return {
            met: tier >= 1,
            currentDisplay: `Sv.${tier}`,
            thresholdDisplay: '≥ Sv.1',
          };
        },
      },
      {
        id: 'workers_welfare',
        labelKey: 'expWorkersWelfare',
        fallbackLabel: 'Sosyal refah ve güvence',
        evaluate: (_s, c) => ({
          met: (c.economy.spending.welfare || 0) >= 35,
          currentDisplay: `%${Math.round(c.economy.spending.welfare || 0)}`,
          thresholdDisplay: '≥ %35',
        }),
      },
    ],
    demandTemplates: [
      {
        id: 'workers_wage_hike',
        classId: 'workers',
        titleKey: 'demWorkersWageTitle',
        titleFallback: 'Reel Ücret Artışı & Sendika Güvencesi',
        descKey: 'demWorkersWageDesc',
        descFallback: 'Yükselen fiyatlar karşısında işçiler taban ücretlerde iyileştirme ve sosyal destek bekliyor.',
        urgency: 'high',
        durationDays: 60,
        costPctOfIncome: 0.42,
        welfareDelta: 6,
        lawChange: { category: 'min_wage', tier: 2 },
        fulfillHappinessDelta: 15,
        rejectHappinessDelta: -14,
        rejectAngerDelta: 18,
        opposingImpacts: { business: -9 },
        triggerCondition: (_s, c) => c.economy.inflation > 14 || (c.parliament?.laws?.min_wage ?? 1) === 0,
      },
      {
        id: 'workers_tax_relief',
        classId: 'workers',
        titleKey: 'demWorkersTaxTitle',
        titleFallback: 'Ücret Vergisi İndirimi',
        descKey: 'demWorkersTaxDesc',
        descFallback: 'Emek kesimi alım gücünü korumak için vergi yükünün hafifletilmesini talep ediyor.',
        urgency: 'medium',
        durationDays: 75,
        costPctOfIncome: 0.28,
        taxDelta: -4,
        fulfillHappinessDelta: 12,
        rejectHappinessDelta: -10,
        rejectAngerDelta: 14,
        opposingImpacts: { civil_servants: -4 },
        triggerCondition: (_s, c) => c.economy.taxRate >= 28,
      },
    ],
  },

  farmers: {
    id: 'farmers',
    nameKey: 'classFarmersName',
    nameTR: 'Çiftçiler',
    leanKey: 'classFarmersLean',
    leanTR: 'Kırsal & Tarım',
    basePatience: 62,
    baseOrganization: 52,
    influenceWeight: 1.0,
    ministerRole: 'economy',
    regimeWeights: {
      republic: 1.05,
      monarchy: 1.05,
      one_party: 0.95,
      military_dict: 0.85,
      absolute_monarchy: 0.9,
    },
    expectations: [
      {
        id: 'farmers_food',
        labelKey: 'expFarmersFood',
        fallbackLabel: 'Tarımsal üretim ve gıda stoku',
        evaluate: (_s, c) => ({
          met: (c.economy.resources.food || 0) >= 45,
          currentDisplay: `${Math.round(c.economy.resources.food || 0)}`,
          thresholdDisplay: '≥ 45',
        }),
      },
      {
        id: 'farmers_fuel',
        labelKey: 'expFarmersFuel',
        fallbackLabel: 'Mazot / akaryakıt erişimi',
        evaluate: (_s, c) => ({
          met: (c.economy.resources.oil || 0) >= 20,
          currentDisplay: `${Math.round(c.economy.resources.oil || 0)}`,
          thresholdDisplay: '≥ 20',
        }),
      },
      {
        id: 'farmers_water',
        labelKey: 'expFarmersWater',
        fallbackLabel: 'Baraj ve sulama akışı',
        evaluate: (_s, c) => ({
          met: !c.damCutoffActive,
          currentDisplay: c.damCutoffActive ? 'Kesik' : 'Açık',
          thresholdDisplay: 'Açık',
        }),
      },
    ],
    demandTemplates: [
      {
        id: 'farmers_fuel_support',
        classId: 'farmers',
        titleKey: 'demFarmersFuelTitle',
        titleFallback: 'Mazot & Gübre Sübvansiyonu',
        descKey: 'demFarmersFuelDesc',
        descFallback: 'Kırsal üreticiler girdi maliyetlerini karşılamak için acil tarımsal destek paketi istiyor.',
        urgency: 'medium',
        durationDays: 65,
        costPctOfIncome: 0.35,
        welfareDelta: 4,
        fulfillHappinessDelta: 15,
        rejectHappinessDelta: -11,
        rejectAngerDelta: 15,
        opposingImpacts: { business: -4 },
        triggerCondition: (_s, c) => (c.economy.resources.food || 0) < 70 || (c.economy.resources.oil || 0) < 35,
      },
      {
        id: 'farmers_interest_relief',
        classId: 'farmers',
        titleKey: 'demFarmersCreditTitle',
        titleFallback: 'Tarım Kredisi Faiz İndirimi',
        descKey: 'demFarmersCreditDesc',
        descFallback: 'Üreticiler yüksek kredi maliyetlerinin borç yükünü artırdığını belirterek faiz gevşetmesi bekliyor.',
        urgency: 'low',
        durationDays: 80,
        costPctOfIncome: 0.22,
        interestDelta: -1.5,
        fulfillHappinessDelta: 12,
        rejectHappinessDelta: -9,
        rejectAngerDelta: 12,
        opposingImpacts: { retirees: -3 },
        triggerCondition: (_s, c) => (c.economy.centralBank?.policyRatePct ?? c.economy.interestRate) > 14,
      },
    ],
  },

  soldiers: {
    id: 'soldiers',
    nameKey: 'classSoldiersName',
    nameTR: 'Askerler',
    leanKey: 'classSoldiersLean',
    leanTR: 'Güvenlik & Düzen',
    basePatience: 56,
    baseOrganization: 82,
    influenceWeight: 1.35,
    ministerRole: 'defense',
    regimeWeights: {
      republic: 0.9,
      monarchy: 1.0,
      one_party: 1.15,
      military_dict: 1.45,
      absolute_monarchy: 1.25,
    },
    expectations: [
      {
        id: 'soldiers_budget',
        labelKey: 'expSoldiersBudget',
        fallbackLabel: 'Yeterli savunma bütçesi payı',
        evaluate: (_s, c) => ({
          met: (c.economy.spending.military || 0) >= 40,
          currentDisplay: `%${Math.round(c.economy.spending.military || 0)}`,
          thresholdDisplay: '≥ %40',
        }),
      },
      {
        id: 'soldiers_fuel',
        labelKey: 'expSoldiersFuel',
        fallbackLabel: 'Yakıt ve ikmal rezervi',
        evaluate: (_s, c) => ({
          met: (c.economy.resources.oil || 0) >= 25,
          currentDisplay: `${Math.round(c.economy.resources.oil || 0)}`,
          thresholdDisplay: '≥ 25',
        }),
      },
      {
        id: 'soldiers_legitimacy',
        labelKey: 'expSoldiersLegit',
        fallbackLabel: 'Devlet düzeni ve meşruiyet',
        evaluate: (_s, c) => ({
          met: c.legitimacy >= 45 && c.unrest < 45,
          currentDisplay: `${Math.round(c.legitimacy)}`,
          thresholdDisplay: '≥ 45',
        }),
      },
    ],
    demandTemplates: [
      {
        id: 'soldiers_modernization',
        classId: 'soldiers',
        titleKey: 'demSoldiersBudgetTitle',
        titleFallback: 'Savunma Ödeneği & Mühimmat Takviyesi',
        descKey: 'demSoldiersBudgetDesc',
        descFallback: 'Silahlı kuvvetler savunma bütçesinin artırılmasını ve birlik ikmal koşullarının iyileştirilmesini istiyor.',
        urgency: 'high',
        durationDays: 45,
        costPctOfIncome: 0.45,
        militarySpendDelta: 8,
        armyMoraleDelta: 8,
        fulfillHappinessDelta: 16,
        rejectHappinessDelta: -15,
        rejectAngerDelta: 20,
        opposingImpacts: { students: -8, retirees: -4 },
        triggerCondition: (_s, c) => (c.economy.spending.military || 0) < 42 || (c.warExhaustion || 0) > 25,
      },
      {
        id: 'soldiers_security_order',
        classId: 'soldiers',
        titleKey: 'demSoldiersOrderTitle',
        titleFallback: 'Sınır Güvenliği & İkmal Önceliği',
        descKey: 'demSoldiersOrderDesc',
        descFallback: 'Komuta kademesi yüksek huzursuzluk ve yakıt baskısı nedeniyle ikmal önceliği talep ediyor.',
        urgency: 'medium',
        durationDays: 60,
        costPctOfIncome: 0.3,
        unrestDelta: -6,
        armyMoraleDelta: 5,
        fulfillHappinessDelta: 13,
        rejectHappinessDelta: -11,
        rejectAngerDelta: 14,
        opposingImpacts: { students: -5 },
        triggerCondition: (_s, c) => c.unrest >= 32 || (c.economy.resources.oil || 0) < 25,
      },
    ],
  },

  students: {
    id: 'students',
    nameKey: 'classStudentsName',
    nameTR: 'Öğrenciler',
    leanKey: 'classStudentsLean',
    leanTR: 'Özgürlük & Bilim',
    basePatience: 48,
    baseOrganization: 68,
    influenceWeight: 0.95,
    ministerRole: 'interior',
    regimeWeights: {
      republic: 1.2,
      monarchy: 1.05,
      one_party: 0.85,
      military_dict: 0.7,
      absolute_monarchy: 0.75,
    },
    expectations: [
      {
        id: 'students_research',
        labelKey: 'expStudentsResearch',
        fallbackLabel: 'Eğitim ve Ar-Ge yatırımı',
        evaluate: (_s, c) => ({
          met: (c.economy.spending.research || 0) >= 35,
          currentDisplay: `%${Math.round(c.economy.spending.research || 0)}`,
          thresholdDisplay: '≥ %35',
        }),
      },
      {
        id: 'students_press',
        labelKey: 'expStudentsPress',
        fallbackLabel: 'İfade özgürlüğü ve açık basın',
        evaluate: (_s, c) => {
          const pressTier = c.parliament?.laws?.press ?? 1;
          return {
            met: pressTier <= 1,
            currentDisplay: pressTier === 0 ? 'Özgür' : pressTier === 1 ? 'Dengeli' : 'Sansür',
            thresholdDisplay: 'Sansürsüz',
          };
        },
      },
      {
        id: 'students_stability',
        labelKey: 'expStudentsStab',
        fallbackLabel: 'Toplumsal özgürlük ve istikrar',
        evaluate: (_s, c) => ({
          met: c.ohalUntilDay <= _s.day && c.stability >= 45,
          currentDisplay: c.ohalUntilDay > _s.day ? 'OHAL' : `${Math.round(c.stability)}`,
          thresholdDisplay: 'OHAL Yok',
        }),
      },
    ],
    demandTemplates: [
      {
        id: 'students_scholarships',
        classId: 'students',
        titleKey: 'demStudentsGrantTitle',
        titleFallback: 'Burs Artışı & Bilim Fonu',
        descKey: 'demStudentsGrantDesc',
        descFallback: 'Üniversite gençliği artan yaşam maliyetine karşı burs ve araştırma desteğinin artırılmasını talep ediyor.',
        urgency: 'medium',
        durationDays: 60,
        costPctOfIncome: 0.28,
        researchSpendDelta: 7,
        welfareDelta: 3,
        fulfillHappinessDelta: 15,
        rejectHappinessDelta: -12,
        rejectAngerDelta: 16,
        opposingImpacts: { soldiers: -4 },
        triggerCondition: (_s, c) => (c.economy.spending.research || 0) < 38 || c.economy.inflation > 16,
      },
      {
        id: 'students_press_freedom',
        classId: 'students',
        titleKey: 'demStudentsPressTitle',
        titleFallback: 'Akademik & Basın Özgürlüğü Paketi',
        descKey: 'demStudentsPressDesc',
        descFallback: 'Öğrenciler yayın kısıtlamalarının gevşetilmesini ve sivil alanın genişletilmesini istiyor.',
        urgency: 'high',
        durationDays: 55,
        costPctOfIncome: 0.1,
        legitimacyDelta: 5,
        lawChange: { category: 'press', tier: 0 },
        fulfillHappinessDelta: 17,
        rejectHappinessDelta: -13,
        rejectAngerDelta: 17,
        opposingImpacts: { soldiers: -6 },
        triggerCondition: (_s, c) => (c.parliament?.laws?.press ?? 1) >= 2 || c.mediaControl > 65,
      },
    ],
  },

  business: {
    id: 'business',
    nameKey: 'classBusinessName',
    nameTR: 'İş İnsanları',
    leanKey: 'classBusinessLean',
    leanTR: 'Piyasa & İhracat',
    basePatience: 58,
    baseOrganization: 64,
    influenceWeight: 1.3,
    ministerRole: 'economy',
    regimeWeights: {
      republic: 1.2,
      monarchy: 1.15,
      one_party: 0.85,
      military_dict: 0.85,
      absolute_monarchy: 0.95,
    },
    expectations: [
      {
        id: 'business_tax',
        labelKey: 'expBusinessTax',
        fallbackLabel: 'Makul kurum ve gelir vergisi',
        evaluate: (_s, c) => ({
          met: c.economy.taxRate <= 30,
          currentDisplay: `%${Math.round(c.economy.taxRate)}`,
          thresholdDisplay: '≤ %30',
        }),
      },
      {
        id: 'business_rate',
        labelKey: 'expBusinessRate',
        fallbackLabel: 'Finansmana erişim ve faiz',
        evaluate: (_s, c) => {
          const rate = c.economy.centralBank?.policyRatePct ?? c.economy.interestRate;
          return {
            met: rate <= 16,
            currentDisplay: `%${rate.toFixed(1)}`,
            thresholdDisplay: '≤ %16',
          };
        },
      },
      {
        id: 'business_trade',
        labelKey: 'expBusinessTrade',
        fallbackLabel: 'Aktif ticaret anlaşmaları',
        evaluate: (s, c) => {
          const cnt = (s.agreements || []).filter(
            (a) => a.status === 'active' && (a.fromCountryId === c.id || a.toCountryId === c.id)
          ).length;
          return {
            met: cnt >= 1,
            currentDisplay: `${cnt}`,
            thresholdDisplay: '≥ 1',
          };
        },
      },
    ],
    demandTemplates: [
      {
        id: 'business_tax_cut',
        classId: 'business',
        titleKey: 'demBusinessTaxTitle',
        titleFallback: 'Yatırım Teşviki & Vergi İndirimi',
        descKey: 'demBusinessTaxDesc',
        descFallback: 'Sektör temsilcileri yeni yatırımlar için vergi oranlarının aşağı çekilmesini talep ediyor.',
        urgency: 'medium',
        durationDays: 70,
        costPctOfIncome: 0.25,
        taxDelta: -5,
        fulfillHappinessDelta: 15,
        rejectHappinessDelta: -11,
        rejectAngerDelta: 14,
        opposingImpacts: { workers: -9, retirees: -5 },
        triggerCondition: (_s, c) => c.economy.taxRate > 28 || (c.parliament?.laws?.tax_reform ?? 1) === 2,
      },
      {
        id: 'business_rate_cut',
        classId: 'business',
        titleKey: 'demBusinessCreditTitle',
        titleFallback: 'Ticari Kredi Faizlerinde Gevşeme',
        descKey: 'demBusinessCreditDesc',
        descFallback: 'Yüksek politika faizleri üretimi daraltıyor; iş dünyası finansman maliyetinin düşürülmesini istiyor.',
        urgency: 'high',
        durationDays: 55,
        costPctOfIncome: 0.15,
        interestDelta: -2.5,
        inflationDelta: 0.8,
        fulfillHappinessDelta: 14,
        rejectHappinessDelta: -12,
        rejectAngerDelta: 15,
        opposingImpacts: { workers: -4, retirees: -6 },
        triggerCondition: (_s, c) => (c.economy.centralBank?.policyRatePct ?? c.economy.interestRate) > 16,
      },
    ],
  },

  civil_servants: {
    id: 'civil_servants',
    nameKey: 'classCivilName',
    nameTR: 'Memurlar',
    leanKey: 'classCivilLean',
    leanTR: 'Bürokrasi & Devlet',
    basePatience: 66,
    baseOrganization: 60,
    influenceWeight: 1.05,
    ministerRole: 'interior',
    regimeWeights: {
      republic: 1.05,
      monarchy: 1.05,
      one_party: 1.15,
      military_dict: 1.0,
      absolute_monarchy: 1.1,
    },
    expectations: [
      {
        id: 'civil_inflation',
        labelKey: 'expCivilInflation',
        fallbackLabel: 'Maaş alım gücü (enflasyon)',
        evaluate: (_s, c) => ({
          met: c.economy.inflation <= 20,
          currentDisplay: `%${c.economy.inflation.toFixed(1)}`,
          thresholdDisplay: '≤ %20',
        }),
      },
      {
        id: 'civil_budget',
        labelKey: 'expCivilBudget',
        fallbackLabel: 'Mali disiplin ve kamu dengesi',
        evaluate: (_s, c) => ({
          met: c.economy.treasury >= 2500 && !c.economy.centralBank?.inDefault,
          currentDisplay: `${Math.round(c.economy.treasury)}`,
          thresholdDisplay: '≥ 2.500',
        }),
      },
      {
        id: 'civil_cabinet',
        labelKey: 'expCivilCabinet',
        fallbackLabel: 'Kabine ve idari uyum',
        evaluate: (_s, c) => ({
          met: c.legitimacy >= 48,
          currentDisplay: `${Math.round(c.legitimacy)}`,
          thresholdDisplay: '≥ 48',
        }),
      },
    ],
    demandTemplates: [
      {
        id: 'civil_salary_adj',
        classId: 'civil_servants',
        titleKey: 'demCivilSalaryTitle',
        titleFallback: 'Kamu Personeli Enflasyon Farkı',
        descKey: 'demCivilSalaryDesc',
        descFallback: 'Devlet memurları artan fiyatlar karşısında düzenli maaş düzeltmesi ve kadro güvencesi istiyor.',
        urgency: 'medium',
        durationDays: 75,
        costPctOfIncome: 0.34,
        welfareDelta: 4,
        stabilityDelta: 3,
        fulfillHappinessDelta: 14,
        rejectHappinessDelta: -10,
        rejectAngerDelta: 13,
        opposingImpacts: { business: -4 },
        triggerCondition: (_s, c) => c.economy.inflation > 15 || c.economy.treasury < 2500,
      },
      {
        id: 'civil_admin_reform',
        classId: 'civil_servants',
        titleKey: 'demCivilAdminTitle',
        titleFallback: 'İdari İstikrar & Liyakat Düzenlemesi',
        descKey: 'demCivilAdminDesc',
        descFallback: 'Kamu yönetimi kurum içi yetki karmaşasının giderilmesi için idari düzenleme talep ediyor.',
        urgency: 'low',
        durationDays: 90,
        costPctOfIncome: 0.18,
        legitimacyDelta: 4,
        stabilityDelta: 3,
        fulfillHappinessDelta: 12,
        rejectHappinessDelta: -8,
        rejectAngerDelta: 11,
        opposingImpacts: {},
        triggerCondition: (_s, c) => c.legitimacy < 50 || c.stability < 52,
      },
    ],
  },

  retirees: {
    id: 'retirees',
    nameKey: 'classRetireesName',
    nameTR: 'Emekliler',
    leanKey: 'classRetireesLean',
    leanTR: 'Sosyal Güvence',
    basePatience: 57,
    baseOrganization: 54,
    influenceWeight: 1.1,
    ministerRole: 'economy',
    regimeWeights: {
      republic: 1.15,
      monarchy: 1.05,
      one_party: 0.95,
      military_dict: 0.85,
      absolute_monarchy: 0.9,
    },
    expectations: [
      {
        id: 'retirees_inflation',
        labelKey: 'expRetireesInflation',
        fallbackLabel: 'Sabit gelir enflasyon koruması',
        evaluate: (_s, c) => ({
          met: c.economy.inflation <= 16,
          currentDisplay: `%${c.economy.inflation.toFixed(1)}`,
          thresholdDisplay: '≤ %16',
        }),
      },
      {
        id: 'retirees_pension',
        labelKey: 'expRetireesPension',
        fallbackLabel: 'Emeklilik güvencesi ve refah payı',
        evaluate: (_s, c) => {
          const pensionTier = c.parliament?.laws?.pension ?? 1;
          return {
            met: pensionTier >= 1 && (c.economy.spending.welfare || 0) >= 36,
            currentDisplay: `Sv.${pensionTier} · %${Math.round(c.economy.spending.welfare || 0)}`,
            thresholdDisplay: '≥ Sv.1 · %36',
          };
        },
      },
      {
        id: 'retirees_food',
        labelKey: 'expRetireesFood',
        fallbackLabel: 'Temel gıda istikrarı',
        evaluate: (_s, c) => ({
          met: (c.economy.resources.food || 0) >= 40,
          currentDisplay: `${Math.round(c.economy.resources.food || 0)}`,
          thresholdDisplay: '≥ 40',
        }),
      },
    ],
    demandTemplates: [
      {
        id: 'retirees_pension_boost',
        classId: 'retirees',
        titleKey: 'demRetireesPensionTitle',
        titleFallback: 'Emekli Aylığı & Refah İyileştirmesi',
        descKey: 'demRetireesPensionDesc',
        descFallback: 'Yüksek enflasyon emekli aylıklarının alım gücünü eritti; sosyal destek artışı bekleniyor.',
        urgency: 'high',
        durationDays: 60,
        costPctOfIncome: 0.38,
        welfareDelta: 7,
        lawChange: { category: 'pension', tier: 2 },
        fulfillHappinessDelta: 16,
        rejectHappinessDelta: -13,
        rejectAngerDelta: 16,
        opposingImpacts: { business: -7 },
        triggerCondition: (_s, c) => c.economy.inflation > 14 || (c.parliament?.laws?.pension ?? 1) === 0 || (c.economy.spending.welfare || 0) < 35,
      },
      {
        id: 'retirees_health_subsidy',
        classId: 'retirees',
        titleKey: 'demRetireesHealthTitle',
        titleFallback: 'Sağlık & Temel Gıda Desteği',
        descKey: 'demRetireesHealthDesc',
        descFallback: 'Emekliler temel gıda ve sağlık harcamaları için ek sosyal güvence programı talep ediyor.',
        urgency: 'medium',
        durationDays: 75,
        costPctOfIncome: 0.26,
        welfareDelta: 5,
        fulfillHappinessDelta: 13,
        rejectHappinessDelta: -10,
        rejectAngerDelta: 13,
        opposingImpacts: { business: -3 },
        triggerCondition: (_s, c) => (c.economy.resources.food || 0) < 48 || (c.economy.spending.welfare || 0) < 42,
      },
    ],
  },
};
