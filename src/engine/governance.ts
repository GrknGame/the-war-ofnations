import {
  CabinetMinister,
  Country,
  GameState,
  LawCategoryId,
  MinisterRole,
  NewsItem,
  PolicyDecisionModal,
  SocialClassId,
  SocialClassState,
  StateSecret,
} from '../types/game';
import { formatGameDate } from './dynasty';
import { generateRandomPartyLeaderName } from '../data/politicalParties';
import { generateRandomDNA } from '../visuals/portrait';
import { getRealCabinetRoster } from '../data/realCabinets';
import {
  applyClassConsequencesMonthly,
  evaluateClassDemands,
  evaluateClassExpectations,
} from './socialClasses';

export interface SocialClassDef {
  id: SocialClassId;
  nameTR: string;
  defaultShare: number;
  politicalLean: string;
  expectationTR: string;
}

export const SOCIAL_CLASS_DEFS: SocialClassDef[] = [
  {
    id: 'workers',
    nameTR: 'İşçiler',
    defaultShare: 26,
    politicalLean: 'Emek & Sendika',
    expectationTR: 'Adil asgari ücret, düşük enflasyon, iş güvencesi',
  },
  {
    id: 'farmers',
    nameTR: 'Çiftçiler',
    defaultShare: 17,
    politicalLean: 'Kırsal & Tarım',
    expectationTR: 'Mazot/gıda desteği, baraj suyu ve istikrarlı tarım',
  },
  {
    id: 'soldiers',
    nameTR: 'Askerler',
    defaultShare: 8,
    politicalLean: 'Güvenlik & Düzen',
    expectationTR: 'Yüksek savunma bütçesi, ikmal ve saygınlık',
  },
  {
    id: 'students',
    nameTR: 'Öğrenciler',
    defaultShare: 14,
    politicalLean: 'Özgürlük & Bilim',
    expectationTR: 'Bilim/Ar-Ge yatırımı, özgür basın ve burslar',
  },
  {
    id: 'business',
    nameTR: 'İş İnsanları',
    defaultShare: 10,
    politicalLean: 'Piyasa & İhracat',
    expectationTR: 'Düşük kurum vergisi, ticaret sözleşmeleri ve istikrar',
  },
  {
    id: 'civil_servants',
    nameTR: 'Memurlar',
    defaultShare: 13,
    politicalLean: 'Bürokrasi & Devlet',
    expectationTR: '6 aylık maaş zammı, uyumlu kabine ve düzenli idare',
  },
  {
    id: 'retirees',
    nameTR: 'Emekliler',
    defaultShare: 12,
    politicalLean: 'Sosyal Güvence',
    expectationTR: 'Enflasyon üstü emekli maaşı ve refah yardımları',
  },
];

export interface LawTierDef {
  tier: number;
  nameTR: string;
  descTR: string;
  classDeltas: Partial<Record<SocialClassId, number>>;
}

export interface LawCategoryDef {
  id: LawCategoryId;
  nameTR: string;
  tiers: [LawTierDef, LawTierDef, LawTierDef];
}

export const LAW_CATALOG: LawCategoryDef[] = [
  {
    id: 'min_wage',
    nameTR: 'Asgari Ücret Yasası',
    tiers: [
      {
        tier: 0,
        nameTR: 'Serbest Ücret Piyasası',
        descTR: 'İşveren maliyetleri düşer (+İş İnsanları), işçilerde hoşnutsuzluk yaratır.',
        classDeltas: { workers: -10, business: 10, civil_servants: -2 },
      },
      {
        tier: 1,
        nameTR: 'Dengeli Asgari Ücret',
        descTR: 'Enflasyona endeksli dengeli ücret tabanı.',
        classDeltas: { workers: 4, business: 2 },
      },
      {
        tier: 2,
        nameTR: 'Yüksek İşçi & Emek Koruması',
        descTR: 'Güçlü ücret artışı (+İşçiler, +Memurlar), şirket karlılığı azalır (-İş İnsanları).',
        classDeltas: { workers: 12, civil_servants: 5, business: -8 },
      },
    ],
  },
  {
    id: 'conscription',
    nameTR: 'Askerlik Zorunluluğu',
    tiers: [
      {
        tier: 0,
        nameTR: 'Profesyonel Sözleşmeli Ordu',
        descTR: 'Öğrenci ve iş dünyası rahatlar; asker mevcudu yavaş dolar.',
        classDeltas: { students: 9, business: 5, soldiers: -4 },
      },
      {
        tier: 1,
        nameTR: 'Karma Zorunlu Askerlik',
        descTR: 'Kısa dönem zorunlu hizmet + profesyonel çekirdek birlikler.',
        classDeltas: { soldiers: 4, students: -2 },
      },
      {
        tier: 2,
        nameTR: 'Topyekün Zorunlu Seferberlik',
        descTR: 'İnsan gücü ve ordu morali +18%, öğrenci/işçi memnuniyeti düşer.',
        classDeltas: { soldiers: 10, students: -10, workers: -5 },
      },
    ],
  },
  {
    id: 'pension',
    nameTR: 'Emeklilik Reformu',
    tiers: [
      {
        tier: 0,
        nameTR: 'Yüksek Emeklilik Yaşı (67+)',
        descTR: 'Bütçe yükü azalır; emekliler ve yaşlı işçiler tepkilidir.',
        classDeltas: { retirees: -12, workers: -4, business: 6 },
      },
      {
        tier: 1,
        nameTR: 'Kademeli Prim Sistemi',
        descTR: 'Dengeli emeklilik yaşı ve orta düzey aylık.',
        classDeltas: { retirees: 3, civil_servants: 2 },
      },
      {
        tier: 2,
        nameTR: 'Erken Emeklilik & Güvence',
        descTR: 'Emekli ve memurlar çok memnun (+Refah gideri artar).',
        classDeltas: { retirees: 14, civil_servants: 6, workers: 4, business: -5 },
      },
    ],
  },
  {
    id: 'press',
    nameTR: 'Basın & İfade Yasası',
    tiers: [
      {
        tier: 0,
        nameTR: 'Tam Basın Özgürlüğü',
        descTR: 'Öğrenciler & dış diplomasi mutlu; skandal ifşası ve muhalefet sesi artar.',
        classDeltas: { students: 12, business: 4, workers: 3 },
      },
      {
        tier: 1,
        nameTR: 'Düzenleyici Yayın Kurulu',
        descTR: 'Ölçülü denetim ve lisans rejimi.',
        classDeltas: { civil_servants: 2, students: -2 },
      },
      {
        tier: 2,
        nameTR: 'Sıkı Sansür & Devlet Tekeli',
        descTR: 'Medya kontrolü tabanı %70 olur, skandallar gizlenir; öğrenciler öfkelenir.',
        classDeltas: { students: -14, business: -5, soldiers: 3 },
      },
    ],
  },
  {
    id: 'tax_reform',
    nameTR: 'Vergi Reformu',
    tiers: [
      {
        tier: 0,
        nameTR: 'Yatırımcı & Sermaye Teşviki',
        descTR: 'Şirket vergileri iner (+İş İnsanları); çalışan kesim adaletsiz bulur.',
        classDeltas: { business: 13, workers: -7, retirees: -5 },
      },
      {
        tier: 1,
        nameTR: 'Kademeli Gelir Vergisi',
        descTR: 'Gelire orantılı dengeli vergi toplanır.',
        classDeltas: { civil_servants: 3, workers: 2, business: 1 },
      },
      {
        tier: 2,
        nameTR: 'Yüksek Servet & Lüks Vergisi',
        descTR: 'Bütçe +%14 vergi toplar, alt/orta sınıflar sevinir; sermaye darılır.',
        classDeltas: { workers: 8, farmers: 6, retirees: 6, business: -12 },
      },
    ],
  },
  {
    id: 'citizenship',
    nameTR: 'Vatandaşlık & Göç Yasası',
    tiers: [
      {
        tier: 0,
        nameTR: 'Sıkı Sınır & Korumalı Vatandaşlık',
        descTR: 'İç güvenlik ve işçi ücretleri korunur; işveren ucuz işgücü bulamaz.',
        classDeltas: { soldiers: 6, workers: 5, farmers: 4, business: -5 },
      },
      {
        tier: 1,
        nameTR: 'Nitelikli Çalışma İzni',
        descTR: 'Mühendis ve nitelikli işgücüne kontrollü kapı.',
        classDeltas: { students: 4, business: 5 },
      },
      {
        tier: 2,
        nameTR: 'Açık Kapı & Hızlı Entegrasyon',
        descTR: 'Nüfus ve işgücü artar (+İş İnsanları), tabanda milliyetçi tepki büyür.',
        classDeltas: { business: 9, soldiers: -7, workers: -6, retirees: -4 },
      },
    ],
  },
];

export const MINISTER_ROLE_META: Record<
  MinisterRole,
  { titleTR: string; domainTR: string; defaultRival: MinisterRole | null }
> = {
  economy: { titleTR: 'Ekonomi Bakanı', domainTR: 'Bütçe, Vergi & Enflasyon', defaultRival: 'defense' },
  defense: { titleTR: 'Savunma Bakanı', domainTR: 'Ordu Bütçesi & Harekatlar', defaultRival: 'economy' },
  interior: { titleTR: 'İçişleri Bakanı', domainTR: 'Asayiş, Valilikler & Kabine', defaultRival: 'foreign' },
  foreign: { titleTR: 'Dışişleri Bakanı', domainTR: 'Diplomasi & İttifaklar', defaultRival: 'interior' },
  intel: { titleTR: 'İstihbarat Başkanı', domainTR: 'Karşı İstihbarat & Devlet Sırları', defaultRival: null },
};

export function initializeSocialClasses(country: Country): Record<SocialClassId, SocialClassState> {
  const baseStab = country.stability || 62;
  const isDeveloped = country.globalRank <= 20;
  const result = {} as Record<SocialClassId, SocialClassState>;

  for (const def of SOCIAL_CLASS_DEFS) {
    let share = def.defaultShare;
    if (isDeveloped) {
      if (def.id === 'farmers') share = 9;
      if (def.id === 'business') share = 14;
      if (def.id === 'retirees') share = 16;
      if (def.id === 'students') share = 15;
    }
    const offset =
      def.id === 'soldiers' && country.government === 'military_dict'
        ? 10
        : def.id === 'students' && country.government === 'republic'
        ? 6
        : def.id === 'business' && country.government === 'one_party'
        ? -4
        : 0;
    result[def.id] = {
      id: def.id,
      happiness: Math.max(25, Math.min(90, Math.round(baseStab + offset))),
      populationShare: share,
      politicalLean: def.politicalLean,
      expectationTR: def.expectationTR,
    };
  }
  return result;
}

export function initializeParliament(country: Country): Country['parliament'] {
  const isDict =
    country.government === 'military_dict' ||
    country.government === 'absolute_monarchy' ||
    country.government === 'one_party';
  const laws: Record<LawCategoryId, number> = {
    min_wage: 1,
    conscription: country.government === 'military_dict' ? 2 : 1,
    pension: 1,
    press: isDict ? 2 : country.government === 'republic' ? 0 : 1,
    tax_reform: 1,
    citizenship: 1,
  };
  const rulingPop = country.parties.find((p) => p.isRuling)?.popularity || 45;
  const totalSeats = 550;
  const rulingSeats = isDict
    ? Math.round(totalSeats * 0.78)
    : Math.max(80, Math.min(480, Math.round((rulingPop / 100) * totalSeats * 1.06)));

  return {
    totalSeats,
    rulingSeats,
    supportBase: Math.round((rulingSeats / totalSeats) * 100),
    laws,
  };
}

export function initializeCabinetMinisters(state: GameState, country: Country): Record<MinisterRole, CabinetMinister> {
  const roles: MinisterRole[] = ['economy', 'defense', 'interior', 'foreign', 'intel'];
  const roster = getRealCabinetRoster(country.id, state.scenarioId);
  if (roster) {
    country.fullCabinetMembers = roster.fullCabinet.map((m) => ({ ...m }));
  }

  const existingChars = Object.values(state.characters).filter(
    (ch) => ch.countryId === country.id && ch.isAlive && ch.id !== country.leaderId
  );
  const generals = existingChars.filter((c) => c.role === 'general' || c.role === 'marshal');
  const ministers = existingChars.filter((c) => c.role === 'minister' || c.role === 'civilian');
  const usedIds = new Set<string>();

  const pickOrCreate = (role: MinisterRole, idx: number) => {
    const realEntry = roster?.primaryMinisters[role];
    if (realEntry) {
      const charId = `MIN_${country.id}_${role}_${idx}`;
      const existingReal = state.characters[charId];
      if (existingReal) {
        existingReal.name = realEntry.name;
        existingReal.ambition = realEntry.ambition;
        usedIds.add(existingReal.id);
        return existingReal;
      }
      const newChar = {
        id: charId,
        name: realEntry.name,
        age: 44 + ((idx * 6) % 18),
        isAlive: true,
        role: 'minister' as const,
        countryId: country.id,
        fatherId: null,
        motherId: null,
        spouseId: null,
        childrenIds: [],
        traits: [],
        stats: {
          management: Math.round(realEntry.skill * 0.55),
          admin: Math.round(realEntry.skill * 0.52),
          military: role === 'defense' ? Math.round(realEntry.skill * 0.6) : 28,
          finance: role === 'economy' ? Math.round(realEntry.skill * 0.62) : 30,
          diplomacy: role === 'foreign' ? Math.round(realEntry.skill * 0.64) : 32,
          intrigue: role === 'intel' ? Math.round(realEntry.skill * 0.65) : 30,
        },
        ambition: realEntry.ambition,
        opinionOfLeader: 74,
        memories: {},
        civilizationId: country.civilizationId,
        religionId: country.religionId,
        dna: generateRandomDNA('male', role === 'defense' ? 'military' : 'suit'),
      };
      state.characters[charId] = newChar;
      usedIds.add(charId);
      return newChar;
    }

    let picked =
      role === 'defense'
        ? generals.find((g) => !usedIds.has(g.id))
        : ministers.find((m) => !usedIds.has(m.id));
    if (!picked) {
      picked = existingChars.find((x) => !usedIds.has(x.id) && x.age >= 24 && x.role !== 'spouse');
    }
    if (picked) {
      usedIds.add(picked.id);
      return picked;
    }
    const charId = `MIN_${country.id}_${role}_${idx}`;
    const name = generateRandomPartyLeaderName({
      countryId: country.id,
      region: country.region,
      civilizationId: country.civilizationId,
    });
    const newChar = {
      id: charId,
      name,
      age: 38 + ((country.rank + idx * 7) % 20),
      isAlive: true,
      role: 'minister' as const,
      countryId: country.id,
      fatherId: null,
      motherId: null,
      spouseId: null,
      childrenIds: [],
      traits: [],
      stats: {
        management: 32,
        admin: 32,
        military: role === 'defense' ? 40 : 25,
        finance: role === 'economy' ? 40 : 28,
        diplomacy: role === 'foreign' ? 40 : 28,
        intrigue: role === 'intel' ? 42 : 28,
      },
      ambition: 45 + ((idx * 11) % 30),
      opinionOfLeader: 70,
      memories: {},
      civilizationId: country.civilizationId,
      religionId: country.religionId,
      dna: generateRandomDNA('male', role === 'defense' ? 'military' : 'suit'),
    };
    state.characters[charId] = newChar;
    return newChar;
  };

  const out = {} as Record<MinisterRole, CabinetMinister>;
  roles.forEach((role, idx) => {
    const ch = pickOrCreate(role, idx);
    const meta = MINISTER_ROLE_META[role];
    const realEntry = roster?.primaryMinisters[role];
    const baseSkill = realEntry
      ? realEntry.skill
      : role === 'economy'
      ? Math.max(country.cabinet.economistSkill || 35, ch.stats.finance)
      : role === 'defense'
      ? Math.max(country.cabinet.marshalSkill || 35, ch.stats.military)
      : role === 'intel'
      ? Math.max(country.cabinet.securityChiefSkill || 35, ch.stats.intrigue)
      : 34 + (((Number.isFinite(country.rank) ? country.rank : country.globalRank || 100) + idx * 5) % 22);
    out[role] = {
      role,
      charId: ch.id,
      name: ch.name,
      skill: Math.min(95, Number.isFinite(baseSkill) ? baseSkill : 38),
      loyalty: Math.max(48, Math.min(86, ch.opinionOfLeader || 68)),
      ambition: Math.max(30, Math.min(88, realEntry ? realEntry.ambition : ch.ambition || 48 + idx * 6)),
      influence: role === 'economy' ? 48 : role === 'defense' ? 46 : 34,
      rivalRole: meta.defaultRival,
      alliedRoles: role === 'interior' ? ['intel'] : role === 'intel' ? ['interior'] : [],
      discreditedUntilDay: 0,
      lastClashDay: 0,
    };
  });

  if (!country.fullCabinetMembers) {
    country.fullCabinetMembers = roles.map((role) => ({
      ministryTR: MINISTER_ROLE_META[role].titleTR,
      name: out[role].name,
      titleTR: MINISTER_ROLE_META[role].titleTR,
      skill: out[role].skill,
    }));
  }

  return out;
}

export function initializeStateSecrets(state: GameState, country: Country): StateSecret[] {
  const leader = state.characters[country.leaderId];
  const mins = country.ministers ? Object.values(country.ministers) : [];
  const econMin = mins.find((m) => m.role === 'economy');
  const defMin = mins.find((m) => m.role === 'defense');

  const secrets: StateSecret[] = [];
  if (leader) {
    secrets.push({
      id: `SEC_${country.id}_LDR_1`,
      subjectCharId: leader.id,
      subjectName: leader.name,
      subjectRole: 'Devlet Başkanı',
      titleTR: 'Kayıt Dışı Yurtdışı Fon & İhale Bağlantısı',
      descTR: `${leader.name} iktidar öncesi dönemde vergi cenneti bankalarında gizli bir fon yönetimi kurmakla itham edilebilecek belgelere sahip.`,
      severity: 'explosive',
      exposed: false,
      exposureRisk: 22 + ((Number.isFinite(country.rank) ? country.rank : country.globalRank || 100) % 15),
      discoveredDay: 0,
      coveredUpUntilDay: 0,
    });
  }
  if (econMin) {
    secrets.push({
      id: `SEC_${country.id}_ECO_2`,
      subjectCharId: econMin.charId,
      subjectName: econMin.name,
      subjectRole: 'Ekonomi Bakanı',
      titleTR: 'Merkez Bankası Döviz Sızıntısı',
      descTR: `${econMin.name}, kur müdahaleleri öncesi yakın çevresine gizli bilgi aktardığına dair şifreli kayıtlara sahip.`,
      severity: 'major',
      exposed: false,
      exposureRisk: 26,
      discoveredDay: 0,
      coveredUpUntilDay: 0,
    });
  }
  if (defMin) {
    secrets.push({
      id: `SEC_${country.id}_DEF_3`,
      subjectCharId: defMin.charId,
      subjectName: defMin.name,
      subjectRole: 'Savunma Bakanı',
      titleTR: 'Gizli Silah Komisyonu & Cunta Toplantısı',
      descTR: `${defMin.name}, geçmişte yetkisiz sınır ötesi mühimmat sevkiyatına onay verdiğini gösteren dosyalara sahip.`,
      severity: 'major',
      exposed: false,
      exposureRisk: 20,
      discoveredDay: 0,
      coveredUpUntilDay: 0,
    });
  }
  return secrets;
}

export function initializeGovernanceForCountry(state: GameState, country: Country) {
  if (!country.socialClasses) {
    country.socialClasses = initializeSocialClasses(country);
  }
  if (!country.parliament) {
    country.parliament = initializeParliament(country);
  }
  if (!country.ministers) {
    country.ministers = initializeCabinetMinisters(state, country);
  }
  // Immediately sync cabinet skill slots from initialized ministers so Month 0 and Month 1 budgets match cleanly
  country.cabinet.economistId = country.ministers.economy.charId;
  country.cabinet.economistSkill =
    country.ministers.economy.discreditedUntilDay > state.day
      ? Math.max(12, country.ministers.economy.skill - 15)
      : country.ministers.economy.skill;
  country.cabinet.marshalId = country.ministers.defense.charId;
  country.cabinet.marshalSkill =
    country.ministers.defense.discreditedUntilDay > state.day
      ? Math.max(12, country.ministers.defense.skill - 15)
      : country.ministers.defense.skill;
  country.cabinet.securityChiefSkill =
    country.ministers.intel.discreditedUntilDay > state.day
      ? Math.max(15, country.ministers.intel.skill - 15)
      : country.ministers.intel.skill;
  if (!country.stateSecrets) {
    country.stateSecrets = initializeStateSecrets(state, country);
  }
  if (!country.policyState) {
    country.policyState = {
      pensionTier: 1,
      wageTier: 1,
      lastPeriodicDay: 0,
      subsidyExpenseMonthly: 0,
    };
  }
}

export function getLawModifiers(country: Country) {
  const laws = country.parliament?.laws || {
    min_wage: 1,
    conscription: 1,
    pension: 1,
    press: 1,
    tax_reform: 1,
    citizenship: 1,
  };

  const taxMult =
    (laws.tax_reform === 0 ? 0.9 : laws.tax_reform === 2 ? 1.14 : 1.0) *
    (laws.min_wage === 0 ? 1.04 : laws.min_wage === 2 ? 0.96 : 1.0);

  const welfareCostMult =
    (laws.pension === 0 ? 0.82 : laws.pension === 2 ? 1.25 : 1.0) *
    (laws.min_wage === 2 ? 1.12 : 1.0);

  const militaryManpowerMult = laws.conscription === 2 ? 1.22 : laws.conscription === 0 ? 0.85 : 1.0;
  const militaryMoraleDelta = laws.conscription === 0 ? 5 : laws.conscription === 2 ? -2 : 2;
  const researchMult = (laws.press === 0 ? 1.12 : laws.press === 2 ? 0.9 : 1.0) * (laws.citizenship === 1 ? 1.08 : 1.0);
  const mediaFloor = laws.press === 2 ? 65 : laws.press === 1 ? 30 : 5;
  const secrecyShield = laws.press === 2 ? 15 : laws.press === 0 ? -10 : 0;

  return {
    taxMult,
    welfareCostMult,
    militaryManpowerMult,
    militaryMoraleDelta,
    researchMult,
    mediaFloor,
    secrecyShield,
  };
}

export function computeParliamentSeats(country: Country): {
  totalSeats: number;
  rulingSeats: number;
  supportBase: number;
} {
  const totalSeats = country.parliament?.totalSeats || 550;
  const isDict =
    country.government === 'military_dict' ||
    country.government === 'absolute_monarchy' ||
    country.government === 'one_party';
  if (isDict) {
    const rulingSeats = Math.round(totalSeats * 0.8);
    return { totalSeats, rulingSeats, supportBase: 80 };
  }
  const activeParties = country.parties.filter((p) => !p.isBanned);
  const sumPop = Math.max(1, activeParties.reduce((s, p) => s + p.popularity, 0));
  const ruling = activeParties.find((p) => p.isRuling);
  const rulingShare = ruling ? ruling.popularity / sumPop : 0.42;
  const rulingSeats = Math.max(55, Math.min(totalSeats - 20, Math.round(totalSeats * rulingShare)));
  return {
    totalSeats,
    rulingSeats,
    supportBase: Math.round((rulingSeats / totalSeats) * 100),
  };
}

export function proposeParliamentLaw(
  state: GameState,
  countryId: string,
  category: LawCategoryId,
  targetTier: number,
  lobbySpend = 0
): { ok: boolean; passed: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, passed: false, msg: 'Ülke bulunamadı.' };
  if (c.isOppositionMode || c.isExileMode) {
    return { ok: false, passed: false, msg: 'Yasa teklifi için iktidarda olmalısınız.' };
  }
  initializeGovernanceForCountry(state, c);
  const parl = c.parliament!;
  const catDef = LAW_CATALOG.find((x) => x.id === category);
  const tierDef = catDef?.tiers.find((t) => t.tier === targetTier);
  if (!catDef || !tierDef) return { ok: false, passed: false, msg: 'Geçersiz yasa maddesi.' };
  if (parl.laws[category] === targetTier) {
    return { ok: false, passed: false, msg: `${tierDef.nameTR} zaten yürürlükte.` };
  }

  const spend = Math.max(0, lobbySpend);
  if (spend > 0) {
    if (c.economy.treasury >= spend) c.economy.treasury -= spend;
    else if (c.economy.secretTreasury >= spend) c.economy.secretTreasury -= spend;
    else return { ok: false, passed: false, msg: `Lobi bütçesi için ${spend.toLocaleString('tr-TR')} gerekli.` };
  }

  const seats = computeParliamentSeats(c);
  parl.totalSeats = seats.totalSeats;
  parl.rulingSeats = seats.rulingSeats;
  parl.supportBase = seats.supportBase;

  const isParliamentary = c.government === 'republic' || c.government === 'monarchy';
  const classApproval = c.socialClasses
    ? Object.values(c.socialClasses).reduce((s, cl) => s + cl.happiness * (cl.populationShare / 100), 0)
    : c.stability;

  const classBonusSeats = Math.round(((classApproval - 55) / 100) * 65);
  const lobbyBonusSeats = Math.round((spend / 2000) * 48);
  const ministerBonusSeats = c.ministers
    ? Math.round(
        ((c.ministers.interior.loyalty - 50) * 0.25 + (c.ministers.economy.loyalty - 50) * 0.2)
      )
    : 0;
  const lawTensionPenalty =
    (category === 'press' && targetTier === 2 && isParliamentary ? -42 : 0) +
    (category === 'tax_reform' && targetTier === 2 ? -24 : 0) +
    (category === 'conscription' && targetTier === 2 ? -20 : 0);

  const yesSeats = Math.max(
    30,
    Math.min(
      seats.totalSeats,
      seats.rulingSeats + classBonusSeats + lobbyBonusSeats + ministerBonusSeats + lawTensionPenalty
    )
  );
  const noSeats = seats.totalSeats - yesSeats;
  const majorityNeeded = Math.floor(seats.totalSeats / 2) + 1;
  const hasMajority = yesSeats >= majorityNeeded;

  if (!hasMajority && isParliamentary) {
    parl.lastBillResult = {
      category,
      tier: targetTier,
      passed: false,
      yesSeats,
      noSeats,
      day: state.day,
      msg: `${catDef.nameTR} (${tierDef.nameTR}) Mecliste reddedildi! (${yesSeats} Evet / ${noSeats} Hayır)`,
    };
    c.legitimacy = Math.max(0, c.legitimacy - 2);
    return { ok: true, passed: false, msg: parl.lastBillResult.msg };
  }

  // Passed (or forced by executive decree in authoritarian regimes)
  const byDecree = !hasMajority && !isParliamentary;
  parl.laws[category] = targetTier;
  if (category === 'press') {
    if (targetTier === 2) c.mediaControl = Math.max(c.mediaControl, 70);
    if (targetTier === 0) c.mediaControl = Math.min(c.mediaControl, 30);
  }
  if (byDecree) {
    c.legitimacy = Math.max(0, c.legitimacy - 6);
    c.unrest = Math.min(100, c.unrest + 5);
  }
  if (c.socialClasses) {
    for (const [clsId, delta] of Object.entries(tierDef.classDeltas)) {
      const cls = c.socialClasses[clsId as SocialClassId];
      if (cls && delta) {
        cls.happiness = Math.max(5, Math.min(100, Math.round(cls.happiness + delta)));
      }
    }
  }

  const msg = byDecree
    ? `${catDef.nameTR}: ${tierDef.nameTR} Meclis çoğunluğu olmadığı halde Kararname ile geçirildi (-6 Meşruiyet).`
    : `${catDef.nameTR}: ${tierDef.nameTR} Mecliste kabul edildi (${yesSeats} Evet / ${noSeats} Hayır)!`;

  parl.lastBillResult = {
    category,
    tier: targetTier,
    passed: true,
    yesSeats,
    noSeats,
    day: state.day,
    msg,
  };

  state.news.unshift({
    id: `n_law_${state.day}_${category}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'politics',
    title: `${c.nameTR} Meclisi: ${tierDef.nameTR}`,
    body: msg,
    countryId,
  });

  return { ok: true, passed: true, msg };
}

export function updateSocialClassesMonthly(
  state: GameState,
  country: Country,
  preProvs?: typeof state.provinces[number][],
  preHasAnyUpstreamDamCutoff?: boolean
) {
  initializeGovernanceForCountry(state, country);
  const classes = country.socialClasses!;
  const laws = country.parliament!.laws;
  const lawMod = getLawModifiers(country);
  const ownedProvs = preProvs ?? Object.values(state.provinces).filter((p) => p.owner === country.id);
  const atWar = Object.values(country.relations).some((r) => r.atWar);
  const hasDownstream = ownedProvs.some(
    (p) => p.riverRole?.endsWith('_down') || p.riverRole?.endsWith('_mid') || p.riverRole?.endsWith('_downstream')
  );
  const damCutVictim =
    hasDownstream &&
    (preHasAnyUpstreamDamCutoff !== undefined
      ? preHasAnyUpstreamDamCutoff
      : Object.values(state.countries).some(
          (other) =>
            other.id !== country.id &&
            other.damCutoffActive &&
            Object.values(state.provinces).some(
              (op) =>
                op.owner === other.id &&
                (op.riverRole?.endsWith('_up') || op.riverRole?.endsWith('_upstream') || (op.buildings?.dam || 0) > 0)
            )
        ));

  const deltaToward = (cls: SocialClassState, target: number) => {
    const clamped = Math.max(8, Math.min(98, target));
    cls.happiness = Math.max(5, Math.min(100, Math.round(cls.happiness * 0.8 + clamped * 0.2)));
  };

  const inf = country.economy.inflation || 0;
  const tax = country.economy.taxRate || 22;
  const welfare = country.economy.spending.welfare || 50;
  const milSpend = country.economy.spending.military || 50;
  const resSpend = country.economy.spending.research || 40;
  const wageTier = country.policyState?.wageTier ?? 1;
  const pensionTier = country.policyState?.pensionTier ?? 1;

  // Workers
  deltaToward(
    classes.workers,
    62 +
      (laws.min_wage === 2 ? 10 : laws.min_wage === 0 ? -10 : 2) +
      (wageTier - 1) * 7 +
      (welfare - 50) * 0.22 -
      inf * 0.85 -
      Math.max(0, tax - 26) * 0.6
  );

  // Farmers
  const farmCount = ownedProvs.reduce((s, p) => s + (p.buildings.farm || 0) + (p.buildings.dam || 0), 0);
  deltaToward(
    classes.farmers,
    60 +
      Math.min(14, farmCount * 2) +
      (country.economy.resources.food > 80 ? 8 : -10) -
      (damCutVictim ? 16 : 0) -
      inf * 0.55 -
      Math.max(0, tax - 25) * 0.45
  );

  // Soldiers
  deltaToward(
    classes.soldiers,
    64 +
      (milSpend - 50) * 0.35 +
      (laws.conscription === 2 ? 6 : 0) -
      (country.warExhaustion || 0) * 0.4 +
      (atWar ? -4 : 3)
  );

  // Students
  const sciCount = ownedProvs.reduce((s, p) => s + (p.buildings.science_center || 0), 0);
  deltaToward(
    classes.students,
    60 +
      (resSpend - 40) * 0.3 +
      Math.min(10, sciCount * 3) +
      (laws.press === 0 ? 12 : laws.press === 2 ? -16 : 0) +
      (laws.conscription === 2 ? -9 : 3) -
      inf * 0.45
  );

  // Business
  const contractCount = state.contracts.filter(
    (ct) => ct.fromCountryId === country.id || ct.toCountryId === country.id
  ).length;
  deltaToward(
    classes.business,
    64 -
      Math.max(0, tax - 18) * 1.1 +
      (laws.tax_reform === 0 ? 12 : laws.tax_reform === 2 ? -14 : 2) +
      (laws.min_wage === 2 ? -7 : laws.min_wage === 0 ? 8 : 0) +
      Math.min(10, contractCount * 3) -
      inf * 0.7
  );

  // Civil servants
  const avgMinisterLoyalty = country.ministers
    ? Object.values(country.ministers).reduce((s, m) => s + m.loyalty, 0) / 5
    : 65;
  deltaToward(
    classes.civil_servants,
    61 + (wageTier - 1) * 8 + (welfare - 50) * 0.2 + (avgMinisterLoyalty - 60) * 0.25 - inf * 0.75
  );

  // Retirees
  deltaToward(
    classes.retirees,
    58 +
      (laws.pension === 2 ? 12 : laws.pension === 0 ? -12 : 2) +
      (pensionTier - 1) * 9 +
      (welfare - 50) * 0.32 -
      inf * 1.05
  );

  const weightedHappiness = Object.values(classes).reduce(
    (s, cl) => s + cl.happiness * (cl.populationShare / 100),
    0
  );
  // Keep country.stability synced smoothly with weighted class happiness
  country.stability = Math.max(
    8,
    Math.min(98, Math.round(country.stability * 0.55 + weightedHappiness * 0.45))
  );
  country.mediaControl = Math.max(lawMod.mediaFloor, country.mediaControl);

  const parlSeats = computeParliamentSeats(country);
  country.parliament!.totalSeats = parlSeats.totalSeats;
  country.parliament!.rulingSeats = parlSeats.rulingSeats;
  country.parliament!.supportBase = parlSeats.supportBase;

  evaluateClassExpectations(state, country);
  const demNews = evaluateClassDemands(state, country);
  const consNews = applyClassConsequencesMonthly(state, country);
  for (const n of [...demNews, ...consNews]) {
    state.news.unshift(n);
  }
  if (state.news.length > 80) state.news.length = 80;
}

export function computeClassElectionBonus(country: Country): number {
  if (!country.socialClasses) return 0;
  const weighted = Object.values(country.socialClasses).reduce(
    (s, cl) => s + cl.happiness * (cl.populationShare / 100),
    0
  );
  const exposedSecretsPenalty = (country.stateSecrets || []).filter((s) => s.exposed).length * 4;
  return Math.max(-18, Math.min(16, Math.round((weighted - 56) * 0.38 - exposedSecretsPenalty)));
}

export function processCabinetRivalryMonthly(state: GameState, country: Country): NewsItem[] {
  const news: NewsItem[] = [];
  initializeGovernanceForCountry(state, country);
  const mins = country.ministers!;
  const dateStr = formatGameDate(state);

  // Sync cabinet skills from live ministers
  country.cabinet.economistId = mins.economy.charId;
  country.cabinet.economistSkill =
    mins.economy.discreditedUntilDay > state.day
      ? Math.max(12, mins.economy.skill - 15)
      : mins.economy.skill;
  country.cabinet.marshalId = mins.defense.charId;
  country.cabinet.marshalSkill =
    mins.defense.discreditedUntilDay > state.day
      ? Math.max(12, mins.defense.skill - 15)
      : mins.defense.skill;
  country.cabinet.securityChiefSkill =
    mins.intel.discreditedUntilDay > state.day
      ? Math.max(15, mins.intel.skill - 15)
      : mins.intel.skill;

  // Economy vs Defense natural budget friction
  const milSpend = country.economy.spending.military;
  const welfareSpend = country.economy.spending.welfare;
  if (milSpend >= 68 && welfareSpend <= 45) {
    mins.defense.loyalty = Math.min(100, mins.defense.loyalty + 2);
    mins.defense.influence = Math.min(95, mins.defense.influence + 2);
    mins.economy.loyalty = Math.max(10, mins.economy.loyalty - 3);
  } else if (milSpend <= 40) {
    mins.economy.loyalty = Math.min(100, mins.economy.loyalty + 2);
    mins.defense.loyalty = Math.max(10, mins.defense.loyalty - 3);
  }

  if (!country.isPlayer) return news;

  // Player cabinet active clashes, smear campaigns & power grabs
  const list = Object.values(mins);
  for (const m of list) {
    if (m.discreditedUntilDay > state.day) {
      m.influence = Math.max(10, m.influence - 2);
    }
    if (m.loyalty < 45) {
      m.ambition = Math.min(100, m.ambition + 2);
    }

    // Minister vs Rival clash event
    if (
      m.rivalRole &&
      state.day - m.lastClashDay >= 75 &&
      m.ambition >= 55 &&
      Math.random() < 0.24
    ) {
      const rival = mins[m.rivalRole];
      m.lastClashDay = state.day;
      rival.lastClashDay = state.day;
      const smearSuccess = m.influence + m.skill * 0.4 > rival.influence + rival.skill * 0.35;
      if (smearSuccess) {
        rival.discreditedUntilDay = state.day + 60;
        rival.influence = Math.max(12, rival.influence - 10);
        rival.loyalty = Math.max(10, rival.loyalty - 6);
        m.influence = Math.min(95, m.influence + 7);
        news.push({
          id: `n_minclash_${state.day}_${m.role}`,
          day: state.day,
          dateStr,
          category: 'politics',
          isHeadline: true,
          title: `KABİNE KRİZİ: ${MINISTER_ROLE_META[m.role].titleTR} ile ${MINISTER_ROLE_META[rival.role].titleTR} Çatıştı!`,
          body: `${m.name}, bütçe ve yetki tartışmasında ${rival.name} hakkında basına sızan dosyalarla rakibini itibarsızlaştırdı ve görevden alınmasını talep etti.`,
          countryId: country.id,
        });
      } else {
        m.loyalty = Math.max(15, m.loyalty - 5);
        rival.loyalty = Math.max(15, rival.loyalty - 5);
        country.legitimacy = Math.max(0, country.legitimacy - 2);
        news.push({
          id: `n_minclash2_${state.day}_${m.role}`,
          day: state.day,
          dateStr,
          category: 'politics',
          title: `Kabinede Çatlak: ${m.name} vs ${rival.name}`,
          body: `${MINISTER_ROLE_META[m.role].titleTR} ile ${MINISTER_ROLE_META[rival.role].titleTR} arasındaki güç savaşı kamuoyuna yansıdı.`,
          countryId: country.id,
        });
      }
      break;
    }

    // Over-ambitious minister tries to replace the leader if influence >= 72 && loyalty < 35
    if (m.influence >= 72 && m.loyalty <= 34 && Math.random() < 0.28) {
      m.loyalty += 15;
      m.influence -= 14;
      country.unrest = Math.min(100, country.unrest + 8);
      country.legitimacy = Math.max(0, country.legitimacy - 7);
      news.push({
        id: `n_mincoup_${state.day}_${m.role}`,
        day: state.day,
        dateStr,
        category: 'crisis',
        isHeadline: true,
        title: `SARAY İÇİ DARBE GİRİŞİMİ: ${m.name} Liderliğe Oynuyor!`,
        body: `Kabinede aşırı güçlenen ${MINISTER_ROLE_META[m.role].titleTR} ${m.name}, parti ve bürokrasi içinde liderlik değişikliği için imza toplamaya çalıştı!`,
        countryId: country.id,
      });
      break;
    }
  }

  return news;
}

export function performMinisterAction(
  state: GameState,
  countryId: string,
  role: MinisterRole,
  action: 'mediate' | 'back' | 'ally' | 'discredit' | 'dismiss',
  allyTargetRole?: MinisterRole
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  if (!c) return { ok: false, msg: 'Ülke bulunamadı.' };
  initializeGovernanceForCountry(state, c);
  const mins = c.ministers!;
  const m = mins[role];
  if (!m) return { ok: false, msg: 'Bakan bulunamadı.' };

  if (action === 'mediate') {
    if (c.economy.treasury < 1000) return { ok: false, msg: 'Arabuluculuk için 1.000 bütçe gerekli.' };
    c.economy.treasury -= 1000;
    m.loyalty = Math.min(100, m.loyalty + 10);
    m.ambition = Math.max(20, m.ambition - 8);
    if (m.rivalRole && mins[m.rivalRole]) {
      mins[m.rivalRole].loyalty = Math.min(100, mins[m.rivalRole].loyalty + 8);
      mins[m.rivalRole].ambition = Math.max(20, mins[m.rivalRole].ambition - 6);
    }
    return { ok: true, msg: `${m.name} ve rakip bakan arasında kabine uzlaşısı sağlandı (+Sadakat).` };
  }

  if (action === 'back') {
    m.influence = Math.min(95, m.influence + 14);
    m.loyalty = Math.min(100, m.loyalty + 12);
    m.discreditedUntilDay = 0;
    if (m.rivalRole && mins[m.rivalRole]) {
      mins[m.rivalRole].loyalty = Math.max(5, mins[m.rivalRole].loyalty - 10);
      mins[m.rivalRole].influence = Math.max(10, mins[m.rivalRole].influence - 8);
    }
    return { ok: true, msg: `${m.name} kabinede öne çıkarıldı (+14 Etki, +12 Sadakat).` };
  }

  if (action === 'ally') {
    const targetRole = allyTargetRole || (role === 'economy' ? 'foreign' : 'economy');
    if (targetRole === role || !mins[targetRole]) return { ok: false, msg: 'Geçerli müttefik bakan seçin.' };
    if (!m.alliedRoles.includes(targetRole)) m.alliedRoles.push(targetRole);
    if (!mins[targetRole].alliedRoles.includes(role)) mins[targetRole].alliedRoles.push(role);
    if (m.rivalRole === targetRole) m.rivalRole = null;
    if (mins[targetRole].rivalRole === role) mins[targetRole].rivalRole = null;
    m.loyalty = Math.min(100, m.loyalty + 8);
    mins[targetRole].loyalty = Math.min(100, mins[targetRole].loyalty + 8);
    return {
      ok: true,
      msg: `${m.name} ile ${mins[targetRole].name} arasında kabine ittifakı kuruldu!`,
    };
  }

  if (action === 'discredit') {
    if (c.economy.secretTreasury < 2000) return { ok: false, msg: 'Gizli kasada 2.000 bulunmalı.' };
    c.economy.secretTreasury -= 2000;
    m.discreditedUntilDay = state.day + 75;
    m.influence = Math.max(10, m.influence - 22);
    m.loyalty = Math.max(5, m.loyalty - 12);
    return { ok: true, msg: `${m.name} basına sızdırılan dosyalarla itibarsızlaştırıldı (-22 Etki).` };
  }

  // dismiss & replace
  if (c.economy.treasury < 1500) return { ok: false, msg: 'Görevden alma & atama için 1.500 bütçe gerekli.' };
  c.economy.treasury -= 1500;
  const newName = generateRandomPartyLeaderName({
    countryId,
    region: c.region,
    civilizationId: c.civilizationId,
    exclude: [m.name],
  });
  const newCharId = `MIN_${countryId}_${role}_${state.day}`;
  state.characters[newCharId] = {
    id: newCharId,
    name: newName,
    age: 37 + Math.floor(Math.random() * 18),
    isAlive: true,
    role: 'minister',
    countryId,
    fatherId: null,
    motherId: null,
    spouseId: null,
    childrenIds: [],
    traits: [],
    stats: { management: 34, admin: 34, military: 32, finance: 34, diplomacy: 34, intrigue: 32 },
    ambition: 38,
    opinionOfLeader: 78,
    memories: {},
    civilizationId: c.civilizationId,
    religionId: c.religionId,
    dna: generateRandomDNA('male', role === 'defense' ? 'military' : 'suit'),
  };
  const oldName = m.name;
  mins[role] = {
    role,
    charId: newCharId,
    name: newName,
    skill: 34 + Math.floor(Math.random() * 18),
    loyalty: 78,
    ambition: 36,
    influence: 32,
    rivalRole: MINISTER_ROLE_META[role].defaultRival,
    alliedRoles: [],
    discreditedUntilDay: 0,
    lastClashDay: state.day,
  };
  c.stability = Math.max(10, c.stability - 2);
  return { ok: true, msg: `${oldName} görevden alındı; yerine ${newName} atandı.` };
}

export function processStateSecretsDaily(state: GameState, country: Country): NewsItem[] {
  const news: NewsItem[] = [];
  if (!country.isPlayer || !country.stateSecrets) return news;
  const dateStr = formatGameDate(state);
  const lawMod = getLawModifiers(country);
  const intelProtection = (country.economy.spending.intel || 35) * 0.25 + (country.mediaControl || 35) * 0.2 + lawMod.secrecyShield;

  for (const sec of country.stateSecrets) {
    if (sec.exposed) continue;
    if (sec.coveredUpUntilDay > state.day) {
      sec.exposureRisk = Math.max(8, sec.exposureRisk - 0.15);
      continue;
    }

    // Risk creeps up if intel is weak or ministers are disloyal
    const disloyalMinBonus = country.ministers
      ? Object.values(country.ministers).filter((m) => m.loyalty < 40).length * 0.12
      : 0;
    const netDrift = Math.max(-0.08, 0.22 - intelProtection * 0.005 + disloyalMinBonus);
    const curRisk = Number.isFinite(sec.exposureRisk) ? sec.exposureRisk : 22;
    sec.exposureRisk = Math.max(5, Math.min(100, curRisk + netDrift));

    if (sec.exposureRisk >= 90 && Math.random() < 0.08) {
      sec.exposed = true;
      const legPen = sec.severity === 'explosive' ? 16 : sec.severity === 'major' ? 10 : 5;
      country.legitimacy = Math.max(0, country.legitimacy - legPen);
      country.unrest = Math.min(100, country.unrest + Math.round(legPen * 0.7));
      for (const rel of Object.values(country.relations)) {
        rel.score = Math.max(-100, rel.score - 6);
      }
      const ruling = country.parties.find((p) => p.isRuling);
      if (ruling) ruling.popularity = Math.max(10, ruling.popularity - Math.round(legPen * 0.5));

      news.push({
        id: `n_scandal_${state.day}_${sec.id}`,
        day: state.day,
        dateStr,
        category: 'crisis',
        isHeadline: true,
        title: `DEVLET SKANDALI PATLADI: ${sec.titleTR}`,
        body: `${sec.subjectRole} ${sec.subjectName} hakkındaki gizli dosya basına sızdı! Meşruiyet -${legPen}, dış ilişkiler ve seçim desteği sarsıldı.`,
        countryId: country.id,
      });
    }
  }

  return news;
}

export function resolveStateSecret(
  state: GameState,
  countryId: string,
  secretId: string,
  action: 'cover_up' | 'scapegoat' | 'confess'
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const sec = c?.stateSecrets?.find((s) => s.id === secretId);
  if (!c || !sec) return { ok: false, msg: 'Devlet sırrı kaydı bulunamadı.' };
  if (sec.exposed) return { ok: false, msg: 'Bu skandal zaten kamuoyuna sızmış durumda.' };

  if (action === 'cover_up') {
    const cost = sec.severity === 'explosive' ? 5000 : sec.severity === 'major' ? 3000 : 1800;
    if (c.economy.secretTreasury < cost) {
      return { ok: false, msg: `Örtbas operasyonu için ${cost.toLocaleString('tr-TR')} gizli kasa gerekli.` };
    }
    c.economy.secretTreasury -= cost;
    sec.exposureRisk = Math.max(10, sec.exposureRisk - 48);
    sec.coveredUpUntilDay = state.day + 180;
    return { ok: true, msg: `"${sec.titleTR}" dosyası 6 ay süreyle örtbas edildi ve arşivlendi.` };
  }

  if (action === 'scapegoat') {
    if (sec.subjectCharId === c.leaderId) {
      return { ok: false, msg: 'Liderin kendi dosyası için günah keçisi ilan edilemez.' };
    }
    const minEntry = c.ministers
      ? Object.values(c.ministers).find((m) => m.charId === sec.subjectCharId)
      : undefined;
    if (minEntry) {
      performMinisterAction(state, countryId, minEntry.role, 'dismiss');
    }
    c.stateSecrets = (c.stateSecrets || []).filter((s) => s.id !== secretId);
    c.legitimacy = Math.max(0, c.legitimacy - 3);
    return {
      ok: true,
      msg: `${sec.subjectName} tüm sorumluluğu üstlenerek görevden uzaklaştırıldı; hükümet aklandı.`,
    };
  }

  // Confess transparently
  c.stateSecrets = (c.stateSecrets || []).filter((s) => s.id !== secretId);
  c.legitimacy = Math.max(0, c.legitimacy - 5);
  if (c.socialClasses) {
    c.socialClasses.students.happiness = Math.min(100, c.socialClasses.students.happiness + 4);
  }
  return {
    ok: true,
    msg: `"${sec.titleTR}" şeffaf biçimde açıklandı (-5 Meşruiyet); şantaj tehlikesi kalıcı olarak kalktı.`,
  };
}

export function processPolicyDecisionsDaily(state: GameState, country: Country) {
  if (!country.isPlayer || country.isOppositionMode || country.isExileMode) return;
  if (
    state.pendingModals.policyDecision ||
    state.pendingModals.coupMiniGame ||
    state.pendingModals.peaceVictory ||
    state.pendingModals.exileChoice ||
    state.pendingModals.regencyChoice
  ) {
    return;
  }
  initializeGovernanceForCountry(state, country);
  const ps = country.policyState!;
  if (state.day < 180 || state.day - ps.lastPeriodicDay < 365) return;

  ps.lastPeriodicDay = state.day;
  const cycle = Math.floor(state.day / 365) % 4;
  state.speed = 0;

  if (cycle === 1) {
    state.pendingModals.policyDecision = {
      id: `POL_PEN_${state.day}`,
      kind: 'pension',
      title: '6 Aylık Emekli Maaşı Düzenlemesi',
      body: 'Yılın ilk yarı ekonomik verileri açıklandı. Emekli aylıkları için uygulanacak zam oranını belirleyin:',
      options: [
        {
          id: 'low',
          label: 'Bütçe Disiplini (%5 Sembolik Artış)',
          desc: 'Bütçe yükü azalır, enflasyon frenlenir; Emekliler ciddi tepki gösterir.',
          inflationDelta: -0.4,
          monthlySubsidyDelta: 0,
          classImpacts: { retirees: -11, business: 4, workers: -2 },
        },
        {
          id: 'mid',
          label: 'Enflasyon Farkı Dengeli Zam (%18)',
          desc: 'Satın alma gücü korunur; dengeli bütçe etkisi.',
          treasuryDelta: -1800,
          monthlySubsidyDelta: 320,
          classImpacts: { retirees: 5, civil_servants: 2 },
        },
        {
          id: 'high',
          label: 'Kapsamlı Sosyal Refah Zammı (%35)',
          desc: 'Emekliler ve dar gelirli sevinir; bütçe ve enflasyon baskısı artar.',
          treasuryDelta: -4200,
          inflationDelta: 0.7,
          monthlySubsidyDelta: 750,
          classImpacts: { retirees: 14, workers: 5, business: -4 },
        },
      ],
    };
    return;
  }

  if (cycle === 2) {
    state.pendingModals.policyDecision = {
      id: `POL_WAGE_${state.day}`,
      kind: 'wages',
      title: '6 Aylık İşçi & Memur Maaş Zammı',
      body: 'Sendikalar ve memur konfederasyonları 6 aylık toplu sözleşme masasında kararınızı bekliyor:',
      options: [
        {
          id: 'tight',
          label: 'Sıkı Para Politikası (Düşük Zam)',
          desc: 'İş dünyası memnun kalır, enflasyon düşer; İşçi ve Memur grev riski artar.',
          inflationDelta: -0.5,
          classImpacts: { workers: -10, civil_servants: -9, business: 7 },
        },
        {
          id: 'balanced',
          label: 'Refah Paylı Orta Zammı',
          desc: 'Çalışanlarla uzlaşı sağlanır, bütçe dengesi korunur.',
          treasuryDelta: -2400,
          monthlySubsidyDelta: 400,
          classImpacts: { workers: 6, civil_servants: 7 },
        },
        {
          id: 'generous',
          label: 'Tarihi Kamu & İşçi Zammı',
          desc: 'İşçiler ve Memurlardan yüksek destek; yüksek bütçe maliyeti.',
          treasuryDelta: -5400,
          inflationDelta: 0.9,
          monthlySubsidyDelta: 900,
          classImpacts: { workers: 14, civil_servants: 13, business: -6 },
        },
      ],
    };
    return;
  }

  // Random strategic policy dilemmas
  const pool: PolicyDecisionModal[] = [
    {
      id: `POL_AGRI_${state.day}`,
      kind: 'random',
      title: 'Çiftçi Mazot, Gübre & Sulama Paketi',
      body: 'Kuraklık ve gübre maliyetleri kırsal kesimi zorluyor. Tarım Bakanlığı acil destek paketi sundu:',
      options: [
        {
          id: 'subsidize',
          label: 'Tam Mazot & Gübre Sübvansiyonu (-3.200)',
          desc: 'Çiftçi memnuniyeti fırlar, gıda üretimi güçlenir.',
          treasuryDelta: -3200,
          classImpacts: { farmers: 14, workers: 3 },
          specialEffect: '+45 Gıda Stoğu',
        },
        {
          id: 'credit',
          label: 'Düşük Faizli Tarım Kredisi (-1.200)',
          desc: 'Orta düzey destek.',
          treasuryDelta: -1200,
          classImpacts: { farmers: 6 },
        },
        {
          id: 'skip',
          label: 'Piyasa Koşullarına Bırak',
          desc: 'Bütçe korunur; kırsalda öfke birikir.',
          classImpacts: { farmers: -11, business: 3 },
        },
      ],
    },
    {
      id: `POL_EDU_${state.day}`,
      kind: 'random',
      title: 'Üniversite Bursları & Öğrenci Talepleri',
      body: 'Üniversite kampüslerinde barınma, burs ve araştırma fonları için yoğun talepler yükseliyor:',
      options: [
        {
          id: 'scholarships',
          label: 'Burs & Teknoloji Fonunu İkiye Katla (-2.800)',
          desc: 'Öğrenci desteği yükselir ve +25 Araştırma Puanı kazanılır.',
          treasuryDelta: -2800,
          classImpacts: { students: 15, civil_servants: 3 },
          specialEffect: '+25 Araştırma Puanı',
        },
        {
          id: 'dorm',
          label: 'Standart Yurt Desteği (-1.100)',
          desc: 'Sınırlı iyileştirme.',
          treasuryDelta: -1100,
          classImpacts: { students: 5 },
        },
        {
          id: 'restrict',
          label: 'Kampüs Güvenliğini Sıkılaştır',
          desc: 'Öğrenciler tepki verir; asker ve muhafazakar taban düzeni destekler.',
          legitimacyDelta: -3,
          classImpacts: { students: -13, soldiers: 4 },
        },
      ],
    },
  ];
  state.pendingModals.policyDecision = pool[state.day % pool.length];
}

export function resolvePolicyDecision(
  state: GameState,
  countryId: string,
  optionId: string
): { ok: boolean; msg: string } {
  const c = state.countries[countryId];
  const modal = state.pendingModals.policyDecision;
  if (!c || !modal) return { ok: false, msg: 'Aktif devlet kararı yok.' };
  const opt = modal.options.find((o) => o.id === optionId);
  if (!opt) return { ok: false, msg: 'Geçersiz seçenek.' };

  initializeGovernanceForCountry(state, c);
  if (opt.treasuryDelta) c.economy.treasury += opt.treasuryDelta;
  if (opt.inflationDelta) c.economy.inflation = Math.max(0.5, Number((c.economy.inflation + opt.inflationDelta).toFixed(1)));
  if (opt.legitimacyDelta) c.legitimacy = Math.max(0, Math.min(100, c.legitimacy + opt.legitimacyDelta));
  if (opt.monthlySubsidyDelta !== undefined && c.policyState) {
    c.policyState.subsidyExpenseMonthly = Math.max(
      0,
      Math.min(4000, Math.round(c.policyState.subsidyExpenseMonthly * 0.5 + opt.monthlySubsidyDelta))
    );
  }
  if (modal.kind === 'pension' && c.policyState) {
    c.policyState.pensionTier = optionId === 'high' ? 2 : optionId === 'mid' ? 1 : 0;
  }
  if (modal.kind === 'wages' && c.policyState) {
    c.policyState.wageTier = optionId === 'generous' ? 2 : optionId === 'balanced' ? 1 : 0;
  }
  if (opt.specialEffect === '+45 Gıda Stoğu') {
    c.economy.resources.food += 45;
  } else if (opt.specialEffect === '+25 Araştırma Puanı') {
    c.researchPoints += 25;
  }

  if (opt.classImpacts && c.socialClasses) {
    for (const [clsId, delta] of Object.entries(opt.classImpacts)) {
      const cls = c.socialClasses[clsId as SocialClassId];
      if (cls && delta) {
        cls.happiness = Math.max(5, Math.min(100, Math.round(cls.happiness + delta)));
      }
    }
  }

  state.pendingModals.policyDecision = undefined;
  state.news.unshift({
    id: `n_poldec_${state.day}_${modal.id}`,
    day: state.day,
    dateStr: formatGameDate(state),
    category: 'economy',
    title: `${modal.title}: ${opt.label}`,
    body: opt.desc,
    countryId,
  });

  return { ok: true, msg: `Karar uygulandı: ${opt.label}` };
}
