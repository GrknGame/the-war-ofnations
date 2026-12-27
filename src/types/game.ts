export type Language = 'tr' | 'en';
export type ScenarioId = '1914' | '1920' | '1939' | '2026';
export type GovernmentType = 'republic' | 'monarchy' | 'military_dict' | 'absolute_monarchy' | 'one_party';
export type MapMode = 'political' | 'war' | 'resources' | 'loyalty' | 'alliances' | 'terrain' | 'religion' | 'factions' | 'water';
export type GameSpeed = 0 | 1 | 2 | 3; // 0=pause, 1=3s/day, 2=1s/day, 3=0.2s/day
export type ResourceType = 'oil' | 'gold' | 'silver' | 'food' | 'iron' | 'coal' | 'timber' | 'uranium' | 'lithium' | 'industry';
export type UnitType =
  | 'infantry'
  | 'mg_infantry'
  | 'mechanized'
  | 'armor'
  | 'artillery'
  | 'paratrooper'
  | 'militia'
  | 'air'
  | 'bomber'
  | 'helicopter'
  | 'uav'
  | 'air_transport_light'
  | 'air_transport_heavy'
  | 'navy'
  | 'carrier'
  | 'submarine'
  | 'naval_transport_light'
  | 'naval_transport_medium'
  | 'naval_transport_heavy';

export type BuildingCategory =
  | 'social'
  | 'food'
  | 'mining_energy'
  | 'industry'
  | 'military'
  | 'infrastructure'
  | 'finance'
  | 'science'
  | 'intel_security';

export type BuildingSizeClass = 'small' | 'medium' | 'large' | 'mega';

export type BuildingType =
  // Existing 22
  | 'oil_refinery'
  | 'gold_mine'
  | 'silver_mine'
  | 'farm'
  | 'bank'
  | 'science_center'
  | 'happiness_center'
  | 'dictatorship_hq'
  | 'religious_site'
  | 'fortress'
  | 'port'
  | 'airbase'
  | 'dam'
  | 'steel_mill'
  | 'machinery_plant'
  | 'tank_plant'
  | 'chip_fab'
  | 'railway'
  | 'highway'
  | 'airport'
  | 'trade_port'
  | 'pipeline'
  // Halk & Sosyal (+5)
  | 'hospital'
  | 'housing_complex'
  | 'police_station'
  | 'courthouse'
  | 'park_plaza'
  // Gıda & Tarım (+3)
  | 'grain_silo'
  | 'irrigation_canal'
  | 'fishery'
  // Maden & Enerji (+5)
  | 'coal_mine'
  | 'iron_mine'
  | 'lithium_mine'
  | 'thermal_plant'
  | 'nuclear_plant'
  // Sanayi (+4)
  | 'textile_factory'
  | 'chemical_plant'
  | 'cement_plant'
  | 'arms_factory'
  // Askeri (+4)
  | 'barracks'
  | 'radar_station'
  | 'missile_battery'
  | 'ammo_depot'
  // Altyapı & Ulaşım (+3)
  | 'logistics_hub'
  | 'bridge_tunnel'
  | 'telecom_tower'
  // Ekonomi & Finans (+3)
  | 'customs_gate'
  | 'stock_exchange'
  | 'free_trade_zone'
  // Bilim & Teknoloji (+4)
  | 'university'
  | 'research_lab'
  | 'space_center'
  | 'supercomputer'
  // İstihbarat & Güvenlik (+4)
  | 'intel_agency'
  | 'cyber_command'
  | 'border_watch'
  | 'rehab_prison'
  // Yeni Küçük Yapılar (+10)
  | 'solar_microgrid'
  | 'quarry_mine'
  | 'artisan_workshop'
  | 'timber_mill'
  | 'tech_academy'
  | 'weather_observatory'
  | 'rural_clinic'
  | 'bakery_coop'
  | 'market_bazaar'
  | 'outpost_tower'
  // Yeni Gelir & Sistem Etkili Yapılar (+7)
  | 'tourism_resort'
  | 'agro_processing'
  | 'technopark'
  | 'renewable_plant'
  | 'trade_chamber'
  | 'highland_dairy'
  | 'logistics_warehouse';

export interface ConstructionProject {
  id: string;
  countryId: string;
  provinceId: number;
  buildingType: BuildingType;
  targetLevel: number;
  sizeClass: BuildingSizeClass;
  totalDays: number;
  daysRemaining: number;
  costPaidBase: number;
  isPaused: boolean;
  pauseReason?: 'siege' | 'queue' | 'no_power';
  rushed?: boolean;
  startedDay: number;
}

export type SocialClassId =
  | 'workers'
  | 'farmers'
  | 'soldiers'
  | 'students'
  | 'business'
  | 'civil_servants'
  | 'retirees';

export type ClassDemandUrgency = 'low' | 'medium' | 'high';
export type ClassDemandResolution =
  | 'fulfilled'
  | 'partial'
  | 'negotiated'
  | 'postponed'
  | 'rejected'
  | 'suppressed'
  | 'expired';

export interface ClassExpectationCheck {
  id: string;
  labelKey: string;
  fallbackLabel: string;
  met: boolean;
  currentDisplay: string;
  thresholdDisplay: string;
}

export interface ClassDemand {
  id: string;
  classId: SocialClassId;
  templateId: string;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
  urgency: ClassDemandUrgency;
  createdDay: number;
  deadlineDay: number;
  postponedCount: number;
  costBase: number;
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
}

export interface ClassDemandHistoryItem {
  id: string;
  classId: SocialClassId;
  titleKey: string;
  titleFallback: string;
  resolution: ClassDemandResolution;
  day: number;
  dateStr: string;
  outcomeSummary: string;
}

export interface SocialClassState {
  id: SocialClassId;
  happiness: number; // 0-100
  populationShare: number; // %
  politicalLean: string;
  expectationTR: string;
  anger?: number; // 0-100
  patience?: number; // 0-100
  organization?: number; // 0-100
  influencePower?: number; // 0-100
  lastDemandDay?: number;
  suppressedUntilDay?: number;
  strikeActiveUntilDay?: number;
  checks?: ClassExpectationCheck[];
}

export type LawCategoryId =
  | 'min_wage'
  | 'conscription'
  | 'pension'
  | 'press'
  | 'tax_reform'
  | 'citizenship';

export interface ParliamentState {
  totalSeats: number;
  rulingSeats: number;
  supportBase: number;
  laws: Record<LawCategoryId, number>;
  lastBillResult?: {
    category: LawCategoryId;
    tier: number;
    passed: boolean;
    yesSeats: number;
    noSeats: number;
    day: number;
    msg: string;
  };
}

export type MinisterRole = 'economy' | 'defense' | 'interior' | 'foreign' | 'intel';

export interface CabinetMinister {
  role: MinisterRole;
  charId: string;
  name: string;
  skill: number; // 10-95
  loyalty: number; // 0-100
  ambition: number; // 0-100
  influence: number; // 0-100
  rivalRole: MinisterRole | null;
  alliedRoles: MinisterRole[];
  discreditedUntilDay: number;
  lastClashDay: number;
}

export interface StateSecret {
  id: string;
  subjectCharId: string;
  subjectName: string;
  subjectRole: string;
  titleTR: string;
  descTR: string;
  severity: 'minor' | 'major' | 'explosive';
  exposed: boolean;
  exposureRisk: number; // 0-100
  discoveredDay: number;
  coveredUpUntilDay: number;
}

export interface PolicyDecisionOption {
  id: string;
  label: string;
  desc: string;
  treasuryDelta?: number;
  inflationDelta?: number;
  legitimacyDelta?: number;
  monthlySubsidyDelta?: number;
  classImpacts?: Partial<Record<SocialClassId, number>>;
  specialEffect?: string;
}

export interface PolicyDecisionModal {
  id: string;
  kind: 'pension' | 'wages' | 'random';
  title: string;
  body: string;
  options: PolicyDecisionOption[];
}

export interface StatBlock {
  management: number; // Yönetim
  admin: number;      // İdare
  military: number;   // Askeri
  finance: number;    // Finans
  diplomacy: number;  // Diplomasi
  intrigue: number;   // Kurnazlık
}

export interface PortraitDNA {
  gender: 'male' | 'female';
  skinTone: string;
  faceShape: 'oval' | 'square' | 'round';
  eyeStyle: 'calm' | 'stern' | 'cunning';
  hairStyle: 'short' | 'slickBack' | 'sidePart' | 'long' | 'bun' | 'bald';
  hairColor: string;
  facialHair: 'none' | 'mustache' | 'beard' | 'goatee' | 'toothbrush';
  outfit: 'suit' | 'military' | 'traditional' | 'royal' | 'academy';
  accessory: 'none' | 'glasses' | 'medals' | 'kalpak' | 'scar';
}

export interface CharacterMemory {
  reason: string;
  value: number;
  expiresYear: number;
}

export interface LeaderPsychState {
  stress: number; // 0-100
  happiness: number; // 0-100
  anger: number; // 0-100
  fear: number; // 0-100
  illness?: string;
  illnessSeverity?: number; // 0-100
  addiction?: string;
  termExtensions: number;
  isRetired?: boolean;
  retiredOnDay?: number;
  wroteBook?: boolean;
  testamentSuccessorId?: string | null;
  testamentNote?: string;
}

export interface Character {
  id: string;
  name: string;
  age: number;
  isAlive: boolean;
  role: 'leader' | 'spouse' | 'heir' | 'general' | 'marshal' | 'minister' | 'rebel' | 'puppet_ruler' | 'civilian';
  countryId: string;
  fatherId: string | null;
  motherId: string | null;
  spouseId: string | null;
  childrenIds: string[];
  isSecret?: boolean;
  realFatherId?: string | null;
  realMotherId?: string | null;
  secrecy?: number; // 0-100
  isLegitimized?: boolean;
  isIllegitimate?: boolean;
  biologicalParentCountryId?: string;
  affairPartnerIds?: string[];
  affairMessagesCount?: number;
  education?: 'none' | 'military' | 'economics' | 'religious' | 'spoiled';
  specialty?: 'blitzkrieg' | 'defense' | 'logistics' | 'naval' | 'armor' | 'charisma';
  traits: string[];
  stats: StatBlock;
  ambition: number;
  opinionOfLeader: number;
  relations?: Record<string, number>;
  memories: Record<string, CharacterMemory[]>;
  dna: PortraitDNA;
  customPortraitUrl?: string;
  portraitPreset?: string;
  civilizationId?: string;
  religionId?: string;
  isHistoricalAncestor?: boolean;
  familyRelation?:
    | 'father'
    | 'mother'
    | 'paternal_grandfather'
    | 'paternal_grandmother'
    | 'maternal_grandfather'
    | 'maternal_grandmother'
    | 'uncle_paternal'
    | 'aunt_paternal'
    | 'uncle_maternal'
    | 'aunt_maternal'
    | 'sibling';
  originCountryId?: string;
  electionPactCountryId?: string;
  secretPactActive?: boolean;
  sharedSecrets?: string[];
  psych?: LeaderPsychState;
  studyAbroadCountryId?: string;
  politicalCareerRole?: 'none' | 'mp' | 'minister' | 'party_leader';
  personalityNote?: string;
  lastChildBirthDay?: number;
}

export interface Faction {
  id: string;
  name: string;
  archetype: 'religious' | 'bureaucracy' | 'union' | 'nationalist';
  strongholdProvinces: number[];
  power: number;      // 0-100 (>75 = coup trigger risk)
  loyalty: number;    // 0-100 (<40 = yellow alarm betrayal risk)
  hasMinistry: string | null;
  isPurged: boolean;
  isTurncoat?: boolean; // "Dönek" stigma
  betrayalWarningDays?: number; // 30-day intervention window
  demandedMinistry?: string;
  isPlayerControlled?: boolean;
  sponsorCountryId?: string;
  leaderCharId?: string | null;
  leaderName?: string;
  civilizationId?: string;
  religionId?: string;
}

export interface PoliticalParty {
  id: string;
  name: string;
  leaderName?: string;
  isPlayerCreated?: boolean;
  ideology: 'center' | 'nationalist' | 'religious' | 'socialist' | 'liberal';
  popularity: number;
  isRuling: boolean;
  isBanned: boolean;
  allianceId?: string;
  allianceName?: string;
  allianceColor?: string;
}

export interface CountryCabinet {
  clericId: string | null;
  clericSkill: number;
  economistId: string | null;
  economistSkill: number;
  marshalId: string | null;
  marshalSkill: number;
  securityChiefSkill: number;
}

export interface IndustrialChainStocks {
  steel: number;
  machinery: number;
  fuel: number;
  chips: number;
  processedFood: number;
  armorHardware: number;
  infantryGear: number;
}

export interface IndustrialChainFlowEntry {
  produced: number;
  consumed: number;
}

export type CompanySector = 'bank' | 'oil' | 'arms' | 'automotive' | 'tech' | 'aviation' | 'shipyard' | 'food';
export type CompanyOwnership = 'state' | 'private' | 'foreign';

export type CompanyTradeFocus = 'shipping' | 'mining' | 'trade_house' | 'energy' | 'arms' | 'food' | 'tech';

export interface CompanyForeignBranch {
  hostCountryId: string;
  investedUsd: number;
  monthlyIncome: number;
}

export interface Company {
  id: string;
  name: string;
  countryId: string;
  sector: CompanySector;
  ownership: CompanyOwnership;
  sharePrice: number;
  basePrice: number;
  prevSharePrice: number;
  profitMonthly: number;
  totalShares: number;
  playerShares: number;
  foreignSharePct: number;
  subsidized: boolean;
  foundedDay: number;
  tradeFocus?: CompanyTradeFocus;
  permitted?: boolean;
  taxRatePct?: number;
  foreignBranches?: CompanyForeignBranch[];
}

export interface WarPlan {
  id: string;
  name: string;
  targetCountryId: string;
  primaryAxisProvIds: number[];
  secondaryAxisProvIds: number[];
  defenseLineProvIds: number[];
  targetCityIds: number[];
  reserveArmyIds: string[];
  plannedStartDay: number;
  assignedGeneralId: string | null;
  isActive: boolean;
  createdDay: number;
}

export type WeaponCategory = 'tank' | 'fighter' | 'warship' | 'rifle' | 'missile';

export interface WeaponDesign {
  id: string;
  countryId: string;
  category: WeaponCategory;
  name: string;
  quality: number; // 1-100
  costMultiplier: number;
  powerBonusPct: number;
  createdDay: number;
}

export interface ArmsContract {
  id: string;
  sellerId: string;
  buyerId: string;
  weaponId: string;
  weaponName: string;
  category: WeaponCategory;
  monthlyRevenue: number;
  isLicensed: boolean;
  expiresDay: number;
}

export type CountryAIPersonality =
  | 'expansionist'
  | 'mercantile'
  | 'peaceful'
  | 'revanchist'
  | 'cautious'
  | 'opportunist';

export interface HistoricalMemoryEntry {
  id: string;
  targetCountryId: string;
  kind: 'war_loss' | 'lost_territory' | 'broken_treaty' | 'alliance_aid' | 'sanction_hurt' | 'occupation';
  label: string;
  weight: number; // negative = grudge, positive = trust
  day: number;
}

export type MarketCommodityId =
  | 'oil'
  | 'gas'
  | 'food'
  | 'iron'
  | 'copper'
  | 'coal'
  | 'steel'
  | 'chips'
  | 'weapons'
  | 'gold'
  | 'silver'
  | 'uranium'
  | 'lithium'
  | 'timber';

export type BarterAssetId =
  | MarketCommodityId
  | 'tanks'
  | 'electricity'
  | 'military_tech'
  | 'port_rights'
  | 'base_rights'
  | 'economic_aid'
  | 'trade_privilege';

export type SettlementCurrency = 'USD' | 'EUR' | 'GOLD' | 'LOCAL' | 'SELLER' | 'BUYER' | 'CLEARING';

export type AgreementType =
  | 'trade_import'
  | 'trade_export'
  | 'barter'
  | 'free_trade'
  | 'energy'
  | 'water_sharing'
  | 'transit_rights'
  | 'military_base'
  | 'defense_alliance'
  | 'military_coalition'
  | 'non_aggression'
  | 'economic_union'
  | 'customs_union'
  | 'research_pact'
  | 'visa_free'
  | 'counter_terror_pact'
  | 'arms_control'
  | 'maritime_security'
  | 'mutual_aid_pact'
  | 'intelligence_pact'
  | 'sanctions_shield'
  | 'arms_supply_alliance'
  | 'currency_union'
  | 'regional_confederation';

export type AgreementStatus = 'active' | 'expired' | 'breached' | 'cancelled' | 'rejected' | 'suspended' | 'terminated' | 'cancelled_war';

export type RiverBasinId =
  | 'firat'
  | 'dicle'
  | 'nil'
  | 'yangtze'
  | 'indus'
  | 'tuna'
  | 'parana'
  | 'colorado';

export type StrategicStraitId =
  | 'istanbul_canakkale'
  | 'suez'
  | 'hormuz'
  | 'gibraltar'
  | 'malacca'
  | 'bab_el_mandeb'
  | 'danish_straits'
  | 'panama';

export interface DamState {
  damId: string;
  damName: string;
  provinceId: number;
  riverBasinId: RiverBasinId;
  upstreamRole: 'up' | 'mid' | 'down';
  flowMode: 'open' | 'restricted' | 'closed';
  integrity: number;
  sabotagedUntilDay: number;
  lastActionDay: number;
}

export interface StraitState {
  id: StrategicStraitId;
  nameTR: string;
  controllerIds: string[];
  policy: 'open' | 'toll' | 'restricted' | 'closed';
  tollMultiplier: number;
  blockadedByCountryId: string | null;
  blockadedUntilDay: number;
}

export interface WaterControlResult {
  izinVar: boolean;
  seviye: 'full' | 'flow' | 'treaty' | 'none';
  sebep: string;
  mümkünEylemler: string[];
  ownerCountryId?: string;
}

export interface WorldMarketState {
  prices: Record<MarketCommodityId, number>;
  prevPrices: Record<MarketCommodityId, number>;
  demandIndex: Record<MarketCommodityId, number>;
  supplyIndex: Record<MarketCommodityId, number>;
  activeShocks: Array<{
    id: string;
    title: string;
    commodity: MarketCommodityId | 'all';
    pctDelta: number;
    expiresDay: number;
  }>;
}

export interface TreatyAgreement {
  id: string;
  type: AgreementType;
  fromCountryId: string;
  toCountryId: string;
  resource?: Exclude<ResourceType, 'industry'>;
  amountPerMonth?: number;
  barterGiveResource?: Exclude<ResourceType, 'industry'>;
  barterGiveAmount?: number;
  barterTakeResource?: Exclude<ResourceType, 'industry'>;
  barterTakeAmount?: number;
  pricePerUnitUsd?: number;
  settlementCurrency?: 'USD' | 'EUR' | 'SELLER' | 'BUYER';
  settlementCode?: string;
  pricingMode?: 'fixed' | 'floating';
  durationYears: number;
  durationMonths: number;
  remainingMonths: number;
  createdDay: number;
  expiresDay: number;
  status: AgreementStatus;
  titleTR: string;
  detailsTR: string;
  riverBasinId?: RiverBasinId;
  waterQuotaPct?: number;
  straitIds?: StrategicStraitId[];
  tariffReductionPct?: number;
  militaryBaseMonthlyUsd?: number;
  transitFeeDiscountPct?: number;
  /** Multilateral membership & open-join settings */
  memberCountryIds?: string[];
  openToJoin?: boolean;
  minJoinRelation?: number;
  maxMembers?: number;
  isGlobalSeed?: boolean;
  /** True when this treaty belongs to Tarikat / Örgüt underground factions rather than sovereign states */
  isOrgAgreement?: boolean;
  orgNames?: string[];
  expulsionVotes?: Record<
    string,
    {
      targetCountryId: string;
      initiatedBy: string;
      yesVotes: string[];
      noVotes: string[];
      requiredVotes: number;
      createdDay: number;
    }
  >;
  pendingInvites?: Array<{
    countryId: string;
    invitedBy: string;
    day: number;
  }>;
}

export interface AgreementProposal {
  id: string;
  fromCountryId: string;
  toCountryId: string;
  type: AgreementType;
  resource?: Exclude<ResourceType, 'industry'>;
  amountPerMonth?: number;
  barterGiveResource?: Exclude<ResourceType, 'industry'>;
  barterGiveAmount?: number;
  barterTakeResource?: Exclude<ResourceType, 'industry'>;
  barterTakeAmount?: number;
  pricePerUnitUsd?: number;
  durationYears: number;
  riverBasinId?: RiverBasinId;
  openToJoin?: boolean;
  waterQuotaPct?: number;
  straitIds?: StrategicStraitId[];
  createdDay: number;
  expiresDay: number;
  reasonTR: string;
  status: 'pending' | 'accepted' | 'rejected' | 'countered';
  counterNoteTR?: string;
}

export interface AgreementHistoryItem {
  id: string;
  type: AgreementType;
  fromCountryId: string;
  toCountryId: string;
  status: AgreementStatus;
  startedDay: number;
  endedDay: number;
  summaryTR: string;
  endReasonTR: string;
}

export interface ArmsOffer {
  id: string;
  buyerCountryId: string;
  sellerCountryId: string;
  weaponId: string;
  weaponName: string;
  category: string;
  quantity: number;
  unitPriceUsd: number;
  totalPriceUsd: number;
  buyerCurrencyCode: string;
  buyerCurrencyAmount: number;
  sellerCurrencyCode: string;
  sellerCurrencyAmount: number;
  deliveryMonths: number;
  wantsLicensedProduction: boolean;
  createdDay: number;
  expiresDay: number;
  isCountered?: boolean;
  reasonTR: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface TradeRouteState {
  id: string;
  nameTR: string;
  kind: 'sea' | 'rail' | 'land' | 'air';
  corridorTag:
    | 'suez'
    | 'turkish_straits'
    | 'gibraltar'
    | 'malacca'
    | 'panama'
    | 'kiel'
    | 'corinth'
    | 'volga_don'
    | 'white_sea_baltic'
    | 'middle_corridor'
    | 'north_atlantic'
    | 'red_sea';
  controllerId: string;
  isClosed: boolean;
  piracyRisk: number; // 0-100
  submarineThreat: number; // 0-100
  costMult: number;
  transitDays: number;
  cargoCapacity: number;
  escortLevel: number; // 0-100
  tollIncomeMonthly: number;
}

export interface SectorEmbargo {
  id: string;
  imposerId: string;
  targetId: string;
  scope: 'full' | 'oil_gas' | 'weapons' | 'tech_chips' | 'banking';
  startedDay: number;
  allySupporters: string[];
  detectedBypassVia: string[];
}

export interface CountryTradeProfile {
  importTariffPct: number;
  exportTariffPct: number;
  whitelistOnly: boolean;
  whitelistedPartnerIds: string[];
  preferredCurrency: SettlementCurrency;
  transferRestricted: boolean;
  fxReservesUsd: number;
  tradeCreditLimit: number;
  unpaidDebtUsd: number;
  tradeReliability: number; // 0-100
  totalExportsUsd: number;
  totalImportsUsd: number;
  tariffRevenueMonthly: number;
  canalRevenueMonthly: number;
  cargoShips: number;
  portCapacity: number;
  hoardedCommodities: MarketCommodityId[];
  personalHoard?: Partial<Record<MarketCommodityId, number>>;
  lastHoardSaleDay?: number;
  rationingCommodities: MarketCommodityId[];
  revealedSecretsOf: string[];
}

export type BondKind = 'bill_3m' | 'bill_6m' | 'bill_12m' | 'bond_2y' | 'bond_5y' | 'bond_10y';

export interface BondInstrument {
  id: string;
  kind: BondKind;
  currency: 'LOCAL' | 'USD' | 'EUR';
  principalBase: number;
  principalOriginalFx: number;
  issuedFxRate: number;
  annualYieldPct: number;
  monthlyCouponBase: number;
  issuedDay: number;
  maturityDay: number;
  rolloverEnabled?: boolean;
  status: 'active' | 'matured' | 'defaulted' | 'repaid';
}

export interface CreditRatingSnapshot {
  day: number;
  dateStr: string;
  grade: 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC' | 'D';
  score: number;
  outlookTR: 'Pozitif' | 'Durağan' | 'Negatif';
  reasons: string[];
}

export interface CentralBankState {
  policyRatePct: number;
  bonds: BondInstrument[];
  ratingHistory: CreditRatingSnapshot[];
  lastRatingDay: number;
  inDefault: boolean;
  defaultUntilDay: number;
  minBudgetBufferBase: number;
  autoGoldSaleEnabled: boolean;
  autoGoldSaleUnits: number;
  autoBorrowMode: 'off' | 'ask' | 'auto';
  financingOrder: Array<'bond' | 'gold' | 'print'>;
  fxDefenseSpentUsd: number;
  fxReservesUsd?: number;
  goldTonnes?: number;
  isGoldEstimated?: boolean;
}

export interface TaxBreakdown {
  incomeTax: number;    // Gelir Vergisi (5-55%)
  corporateTax: number; // Kurumlar Vergisi (5-50%)
  vatTax: number;       // KDV / Tüketim Vergisi (0-35%)
  customsTax: number;   // Gümrük & İthalat Vergisi (0-45%)
  wealthTax: number;    // Servet & Lüks Vergisi (0-40%)
  agriTax: number;      // Tarım & Toprak Vergisi (0-35%)
}

export interface CountryEconomy {
  treasury: number; // Base USD-equivalent internal units (10,000 start across all countries)
  secretTreasury: number;
  annualDiverted: number; // %20 güvenli yıllık aktarım sınırı
  secretOil?: number;
  secretFood?: number;
  annualDivertedOil?: number;
  annualDivertedFood?: number;
  diversionScandals?: number;
  debt: number;
  interestRate: number; // %
  inflation: number;    // %
  taxRate: number;      // 5 - 55% (weighted effective rate synced from taxBreakdown)
  taxBreakdown?: TaxBreakdown;
  spending: {
    military: number;   // 0-100 slider
    welfare: number;
    research: number;
    intel: number;      // counter-espionage
    media: number;      // media control cost
  };
  resources: Record<Exclude<ResourceType, 'industry'>, number>;
  monthlyIncome: number;
  monthlyExpense: number;
  printedMoneyThisYear: number;
  industrialChains?: IndustrialChainStocks;
  industrialChainFlow?: Partial<Record<keyof IndustrialChainStocks, IndustrialChainFlowEntry>>;
  electricitySupply?: number;
  electricityDemand?: number;
  logisticsScore?: number; // 0-100 national infrastructure health
  fuelReserve?: number; // National refined fuel stockpile for vehicles/air/navy (mirrored to oil)
  militaryFuelPriority?: boolean; // Prioritizes military fuel over civilian usage
  stockIndex?: number; // 1000 baseline (16000 for TUR)
  stockIndexBaseline?: number;
  foreignInvestmentAllowed?: boolean;
  exportSpecialty?: 'chips' | 'oil' | 'food' | 'steel' | 'machinery';
  disasterFund?: number;
  tradeProfile?: CountryTradeProfile;
  centralBank?: CentralBankState;
  fxHistory?: number[];
  stockDividendMonthly?: number;
  industrialChainRevMonthly?: number;
  industrialChainRevBaseline?: number;
  corruptionIndex?: number;            // 0-100 (lower is cleaner)
  antiCorruptionBudget?: number;       // monthly base-USD spending on anti-corruption units
  antiCorruptionUnits?: string[];      // active unit/reform ids
  militaryPayRate?: number;            // 50-200% (100% baseline)
  peakMilitaryPayRate?: number;        // tracks recent highest pay rate to detect pay cuts
  payCutShock?: number;                // 0-100 penalty memory from slashing troop pay
  coupRisk?: number;                   // 0-100 military coup probability indicator
  intelAutoBudget?: {
    enabled: boolean;
    monthlyUsd: number;
    focus: 'counter_intel' | 'espionage' | 'sabotage' | 'influence';
    opsReadiness: number;              // 0-100
    totalInvested: number;
    lastRunDay?: number;
  };
  oppositionCampaign?: {
    partyName: string;
    leaderName: string;
    pollPct: number;                   // 5-75%
    momentum: number;                  // -20 to +30
    funds: number;                     // campaign budget in base-USD
    alliedCount: number;
    lastActionDay: number;
    actionsTaken: number;
    electionCycleDays: number;
  };
  municipalBudgetPct?: number;         // 0-35% of monthly income allocated to city municipalities
  damBuildQueue?: Array<{
    id: string;
    provinceId: number;
    damName: string;
    riverBasinId: RiverBasinId;
    upstreamRole: 'up' | 'mid' | 'down';
    startedDay: number;
    finishDay: number;
    costUsd: number;
  }>;
}

export interface TradeContract {
  id: string;
  fromCountryId: string;
  toCountryId: string;
  resource: Exclude<ResourceType, 'industry'>;
  amountPerMonth: number;
  pricePerUnitUsd: number;
  barterResource?: Exclude<ResourceType, 'industry'>;
  barterAmount?: number;
  expiresDay: number;
  commodity?: MarketCommodityId;
  contractKind?: 'one_time' | 'recurring' | 'multilateral' | 'barter';
  pricingMode?: 'fixed' | 'floating';
  durationYears?: 1 | 3 | 5 | 10;
  currency?: SettlementCurrency;
  isSecret?: boolean;
  transitCountryId?: string | null;
  participantIds?: string[];
  barterOfferItems?: Array<{ asset: BarterAssetId; amount: number }>;
  barterRequestItems?: Array<{ asset: BarterAssetId; amount: number }>;
  installmentsRemaining?: number;
  missedDeliveries?: number;
  paymentDelayed?: boolean;
  discoveredBy?: string[];
  status?: 'active' | 'breached' | 'sanctioned';
}

export type WarJustificationId =
  | 'territory_claim'
  | 'border_dispute'
  | 'resource_seizure'
  | 'independence'
  | 'ideological'
  | 'defensive'
  | 'puppet'
  | 'regime_change'
  | 'water_drought';

export type WeatherType = 'clear' | 'rain' | 'snow' | 'sandstorm' | 'storm';

export interface DiplomaticRelation {
  score: number; // -100 to +100
  atWar: boolean;
  allianceUntilDay: number;
  nonAggressionUntilDay: number;
  militaryAccess: boolean; // Legacy sync: true if either side holds military access
  militaryAccessGiven?: boolean; // Actor -> Target (target troops can cross actor)
  militaryAccessReceived?: boolean; // Target -> Actor (actor troops can cross target)
  accessWithdrawalUntilDay?: number; // 15-day grace window after access revocation
  napNoticeUntilDay?: number; // 30-day termination notice for NAP
  improvingProgress?: number; // 0-100 gradual relation improvement progress
  cbBuildProgress?: number; // 0-100 gradual casus belli fabrication progress
  cbTargetStartDay?: number;
  embargo: boolean;
  casusBelliUntilDay: number;
  guarantorId?: string | null;
  truceUntilDay: number;
  lastEnvoyDay: number;
  demilitarizedUntilDay?: number;
}

export type DiplomaticActionId =
  | 'improve_relations'
  | 'stop_improve_relations'
  | 'propose_nap'
  | 'break_nap'
  | 'propose_alliance'
  | 'break_alliance'
  | 'request_access'
  | 'grant_access'
  | 'revoke_access'
  | 'renounce_access'
  | 'impose_sanction'
  | 'lift_sanction'
  | 'impose_arms_embargo'
  | 'lift_arms_embargo'
  | 'build_cb'
  | 'cancel_cb'
  | 'declare_war'
  | 'propose_peace'
  | 'break_truce'
  | 'cancel_ultimatum'
  | 'close_military_base'
  | 'release_vassal';

export interface DiplomaticActionDescriptor {
  id: DiplomaticActionId;
  labelKey: string;
  fallbackLabel: string;
  variant: 'primary' | 'secondary' | 'warning' | 'danger' | 'success';
  disabled?: boolean;
  disabledReason?: string;
  requiresConfirm?: boolean;
  confirmTitle?: string;
  confirmPreview?: string[];
  progressPct?: number;
  badgeText?: string;
}

export interface DiplomaticStateSummary {
  score: number;
  atWar: boolean;
  hasAlliance: boolean;
  allianceDaysLeft: number;
  hasNap: boolean;
  napDaysLeft: number;
  napNoticeDaysLeft: number;
  hasTruce: boolean;
  truceDaysLeft: number;
  accessGiven: boolean;
  accessReceived: boolean;
  accessWithdrawalDaysLeft: number;
  sanctionedByMe: boolean;
  armsEmbargoByMe: boolean;
  improvingActive: boolean;
  improvingProgress: number;
  cbActive: boolean;
  cbProgress: number;
  cbBuilding: boolean;
  ultimatumPending: boolean;
  hasMilitaryBase: boolean;
  isMyVassal: boolean;
  isMyOverlord: boolean;
}

export interface DiplomaticHistoryEntry {
  id: string;
  day: number;
  dateStr: string;
  actorId: string;
  targetId: string;
  action: DiplomaticActionId | string;
  summary: string;
}

export interface CountryWarStats {
  warsFought: number;
  warsWon: number;
  warsLost: number;
  battlesWon: number;
  battlesLost: number;
  totalCasualties: number;
  enemyCasualtiesInflicted: number;
  provincesOccupied: number;
}

export interface Country {
  id: string; // ISO3 or custom e.g. REB_TUR
  iso2: string;
  iso3?: string;
  rank: number;
  nameTR: string;
  nameEN: string;
  customName?: string;
  partyName: string;
  capital: string;
  population: number;
  areaKm2: number;
  currencyCode: string;
  currencyName: string;
  usdRate: number;
  baseUsdRate: number;
  color: string;
  region: string;
  civilizationId: string;
  peopleId?: string;
  religionId: string;
  government: GovernmentType;
  govLockedUntilDay: number;
  leaderId: string;
  regentId?: string | null;
  throneLoyalty?: number;
  isPlayer: boolean;
  isExileMode?: boolean;
  isStatelessOrg?: boolean;
  exileHostId?: string | null;
  isOppositionMode?: boolean;
  lostElection?: boolean;
  oppositionWaitUntilDay?: number;
  sovereigntyStatus?:
    | 'sovereign'
    | 'limited_recognition'
    | 'unrecognized'
    | 'overseas_territory'
    | 'disputed'
    | 'micronation'
    | 'exile_government';
  parentCountryId?: string | null;
  recognizedBy?: string[];
  vassalOf: string | null;
  stability: number;     // Halk refahı / Meşruiyet (0-100)
  legitimacy: number;    // <32 crisis, <20 collapse/coup
  mediaControl: number;  // 0-100
  unrest: number;        // 0-100
  mobilization: 'none' | 'partial' | 'general';
  doctrine: 'balanced' | 'blitzkrieg' | 'trench' | 'asymmetric';
  researchPoints: number;
  completedTechs: string[];
  activeTechId: string | null;
  techProgress: number;
  nextElectionDay: number;
  ohalUntilDay: number;
  powerScore: number;
  basePowerScore?: number;
  initialProvinceCount?: number;
  globalRank: number;
  economy: CountryEconomy;
  cabinet: CountryCabinet;
  factions: Faction[];
  parties: PoliticalParty[];
  relations: Record<string, DiplomaticRelation>;
  sanctionedBy: string[];
  blocId: string | null;
  straitsTollMultiplier: number;
  damCutoffActive: boolean;
  warExhaustion?: number;
  postWarRecoveryUntilDay?: number;
  demilitarizedUntilDay?: number;
  lastCoupAttemptDay?: number;
  sponsoredBy?: string;
  activeEnvoyTargets?: string[];
  diplomaticIncidents?: Array<{
    day: number;
    type: string;
    actorId: string;
    penalty: number;
    label: string;
  }>;
  warStats?: CountryWarStats;
  socialClasses?: Record<SocialClassId, SocialClassState>;
  parliament?: ParliamentState;
  ministers?: Record<MinisterRole, CabinetMinister>;
  fullCabinetMembers?: Array<{ ministryTR: string; name: string; titleTR: string; skill: number; party?: string }>;
  stateSecrets?: StateSecret[];
  policyState?: {
    pensionTier: number;
    wageTier: number;
    lastPeriodicDay: number;
    subsidyExpenseMonthly: number;
  };
  warPlans?: WarPlan[];
  weaponDesigns?: WeaponDesign[];
  weaponInventory?: Record<string, number>;
  techLeakRisk?: number;
  licensedRoyaltiesMonthly?: number;
  veteranHappiness?: number; // 0-100
  veteransInfluence?: number; // 0-100
  veteranPensionActive?: boolean;
  aiPersonality?: CountryAIPersonality;
  historicalMemory?: HistoricalMemoryEntry[];
  cyberDefense?: number; // 0-100
  blackmailDossiers?: Record<string, { strength: number; summary: string; compiledDay: number }>;
  foreignMoles?: string[]; // target country IDs with infiltrated moles
  armsEmbargoes?: string[]; // countries embargoed from arms sales
  noConfidenceCooldownDay?: number;
  snapElectionCooldownDay?: number;
  disputedElectionActive?: boolean;
  lastFuelCrisisDay?: number;
  researchSystem?: CountryResearchSystem;
  socialClassDemands?: ClassDemand[];
  socialClassHistory?: ClassDemandHistoryItem[];
  classStrikeOutputPenaltyPct?: number;
  classBonusProductivityPct?: number;
}

export type ResearchInstitutionType =
  | 'university'
  | 'state_institute'
  | 'military_rd'
  | 'corporate_rd'
  | 'chemistry_lab'
  | 'mechanical_center'
  | 'electronics_lab'
  | 'space_center'
  | 'medical_center';

export type ScientistSpecialty =
  | 'physics'
  | 'chemistry'
  | 'mechanical'
  | 'electronics'
  | 'aerospace'
  | 'medicine'
  | 'military_eng'
  | 'computing';

export interface ScientistCharacter {
  id: string;
  name: string;
  specialty: ScientistSpecialty;
  talent: number; // 30-98
  experience: number; // 10-100
  efficiency: number; // 0.6-1.5
  salary: number; // monthly
  loyalty: number; // 0-100
  satisfaction: number; // 0-100
  successCount: number;
  defectionRisk: number; // 0-100
  originCountryId?: string;
  isForeignRecruit?: boolean;
  assignedTechId?: string | null;
}

export interface TechDevelopmentState {
  techId: string;
  progressAp: number;
  targetAp: number;
  trl: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  status: 'researching' | 'prototype_pending' | 'prototype_failed' | 'production_ready' | 'field_proven';
  isLicensed?: boolean;
  licenseFromCountryId?: string;
  inventionRecordedDate?: string;
  prototypeDate?: string;
  firstUseDate?: string;
  massAdoptionDate?: string;
  productionCapacityAllocated: number;
  productionTargetUnits: number;
  failCount: number;
}

export interface ResearchBudgetAllocation {
  generalScience: number; // 0-100 weight
  militaryRd: number;
  civilIndustry: number;
  healthResearch: number;
  spaceTech: number;
  universityEdu: number;
  aiComputeRental: boolean;
}

export interface ResearchSecurityState {
  secrecyLevel: 'open' | 'restricted' | 'secret' | 'top_secret';
  patentProtection: number; // 0-100
  foreignDependencyPct: number; // 0-100
  jointAgreements: string[]; // partner country IDs
  stolenTechIds: string[];
  licensedTechIds: string[];
  activeEvents: Array<{
    id: string;
    title: string;
    effectTR: string;
    day: number;
    positive: boolean;
  }>;
}

export interface CountryResearchSystem {
  institutions: Record<ResearchInstitutionType, number>;
  scientists: ScientistCharacter[];
  techStates: Record<string, TechDevelopmentState>;
  budgetMix: ResearchBudgetAllocation;
  security: ResearchSecurityState;
  versaillesArmsCap?: boolean;
}

export interface Province {
  id: number;
  code: string;
  name: string;
  core: string;
  owner: string;
  occupiedBy?: string | null;
  occupationProgress?: number;
  occupyingArmyId?: string | null;
  isCapital: boolean;
  cx: number;
  cy: number;
  labelX?: number;
  labelY?: number;
  poly: number[][];
  polys?: number[][][];
  population: number;
  taxIncome: number;
  resource: ResourceType;
  terrain: 'plains' | 'coastal' | 'mountain' | 'urban' | 'forest' | 'desert';
  loyalty: number;
  assimilation: number; // 0-100
  religionId?: string;
  victoryPoints: number;
  strait: string | null;
  riverRole: string | null;
  neighbors: number[];
  buildings: Partial<Record<BuildingType, number>>;
  fortLevel: number;
  smugglingAllowed?: boolean;
  isAssimilating?: boolean;
  isConvertingReligion?: boolean;
  unrest?: number;
  damName?: string;
  bridgeDestroyed?: boolean;
  floodUntilDay?: number;
  lakeNearId?: string;
  riverNearId?: string;
  disasterType?: NaturalDisasterType | null;
  disasterUntilDay?: number;
  refugeePop?: number;
  areaKm2?: number;
  urbanizationPct?: number;
  isEstimatedPop?: boolean;
  portAnchor?: { x: number; y: number; waterKind: 'sea' | 'lake' };
  isLakePortOnly?: boolean;
  isSeaCoast?: boolean;
  mayorPartyId?: string;
  mayorPartyName?: string;
  municipalBudget?: number;
  municipalBuiltCount?: number;
  municipalPriority?: 'balanced' | 'social' | 'food' | 'mining_energy' | 'infrastructure' | 'science';
  lastMunicipalBuild?: string;
}

export interface ArmyUnit {
  id: string;
  name: string;
  ownerId: string;
  provinceId: number;
  targetProvinceId: number | null;
  destinationProvinceId?: number | null;
  routeQueue?: number[];
  isNavalTransport?: boolean;
  orderType?: 'march' | 'attack' | 'defend' | 'retreat';
  moveProgress: number; // 0-100
  stance: 'attack' | 'defend';
  unitType: UnitType;
  manpower: number; // e.g., 10000
  morale: number;   // 0-100
  supply: number;   // 0-100
  equipment?: number; // 0-100
  training?: number;  // 0-100
  experience?: number; // 0-100
  veteranTier?: 'Acemi' | 'Kıdemli' | 'Gazi' | 'Efsane';
  generalId: string | null;
  inBattleId?: string | null;
  isRebelMilitia?: boolean;
  factionId?: string;
  attachedAirCapacity?: number;
  attachedAirModelName?: string;
  fuelLevel?: number; // 0-100 operational unit fuel gauge
  dailyFuelUse?: number; // cached daily fuel burn
  outOfFuel?: boolean; // immobilized / grounded when fuel reaches 0
  homePortProvinceId?: number;
  mapOffset?: { dx: number; dy: number };
  seaX?: number;
  seaY?: number;
  targetSeaX?: number | null;
  targetSeaY?: number | null;
  seaWaypoints?: Array<{ x: number; y: number }>;
  isAtOpenSea?: boolean;
  moveDaysRemaining?: number;
  aiControlled?: boolean;
  aiAutoMode?: 'balanced' | 'aggressive' | 'defensive';
}

export interface ActiveBattle {
  id: string;
  warId: string | null;
  provinceId: number;
  attackerCountryId: string;
  defenderCountryId: string;
  attackerArmyIds: string[];
  defenderArmyIds: string[];
  startDay: number;
  attackerCasualties: number;
  defenderCasualties: number;
  phase: 'skirmish' | 'assault' | 'breakthrough';
  initialAttackerManpower?: number;
  initialDefenderManpower?: number;
  lastDayAttackerLoss?: number;
  lastDayDefenderLoss?: number;
  estimatedTotalDays?: number;
  estimatedRemainingDays?: number;
  progress?: number; // 0-100 completion %
  balancePct?: number; // 0-100 attacker advantage % (50 = balanced)
  dailyLog?: Array<{
    day: number;
    atkLoss: number;
    defLoss: number;
    phase: 'skirmish' | 'assault' | 'breakthrough';
  }>;
}

export interface BattleOutcome {
  battleId: string;
  provinceId: number;
  provinceName: string;
  attackerCountryId: string;
  defenderCountryId: string;
  winnerCountryId: string;
  attackerCasualties: number;
  defenderCasualties: number;
  attackerRemaining: number;
  defenderRemaining: number;
  durationDays: number;
  endDay: number;
}

export interface War {
  id: string;
  name: string;
  justification?: WarJustificationId;
  attackers: string[];
  defenders: string[];
  startDay: number;
  warScore: number; // -100 to +100 from attacker perspective
  attackerCasualties?: number;
  defenderCasualties?: number;
  attackerBattlesWon?: number;
  defenderBattlesWon?: number;
  isCivilWar?: boolean;
  isFactionCivilWar?: boolean;
  sponsorCountryId?: string;
  factionId?: string;
  targetCountryId?: string;
  capitulatedTriggered?: boolean;
}

export interface Coalition {
  id: string;
  name: string;
  leaderCountryId: string;
  targetCountryId: string;
  memberIds: string[];
  createdDay: number;
  activeWarId?: string;
}

export interface PeaceOfferTerms {
  annexProvinceIds: number[];
  returnProvinceIds: number[];
  reparations: number;
  resourcePayment?: {
    resource: Exclude<ResourceType, 'industry'>;
    amount: number;
  };
  vassalizeTargetId?: string;
  recognizeIndependence?: boolean;
  demilitarize?: boolean;
  nonAggressionPact?: boolean;
  regimeChange?: boolean;
  unconditionalSurrender?: boolean;
  splitIntoPuppet?: {
    name: string;
    leaderCharId?: string;
    leaderName?: string;
    color?: string;
  };
}

export interface Ultimatum {
  id: string;
  fromCountryId: string;
  toCountryId: string;
  demandType: 'territory' | 'vassal' | 'faction_meddling' | 'tribute' | 'military_access';
  targetProvinceId?: number;
  deadlineDay: number;
  isBluff?: boolean;
}

export interface IntriguePlot {
  id: string;
  ownerCountryId: string;
  type: 'smear' | 'false_flag' | 'split_faction' | 'accident' | 'blackmail_marriage' | 'foreign_coup' | 'secret_affair';
  targetCharacterId?: string;
  targetCountryId?: string;
  progress: number; // 0-100
  durationDays: number;
  elapsedDays: number;
  budgetInvested: number;
  detected?: boolean;
}

export interface NavalWarning {
  id: string;
  trespasserCountryId: string;
  ownerCountryId: string;
  armyId: string;
  provinceId: number;
  provinceName: string;
  issuedDay: number;
  deadlineDay: number;
}

export type CouncilResolutionType =
  | 'economic_sanctions'
  | 'war_crimes_condemnation'
  | 'treaty_breach_condemnation'
  | 'peacekeeping_ceasefire'
  | 'peacekeeping_force'
  | 'strait_water_mediation'
  | 'occupation_recognition'
  | 'terror_list_designation'
  | 'global_trade_accord'
  | 'arms_limitation';

export type CouncilVoteChoice = 'yes' | 'no' | 'abstain' | 'veto';

export interface CouncilResolution {
  id: string;
  type: CouncilResolutionType;
  proposerId: string;
  targetCountryId?: string;
  targetGroupId?: string;
  targetStraitId?: StrategicStraitId;
  titleTR: string;
  descTR: string;
  yesVotes: string[];
  noVotes: string[];
  abstainVotes: string[];
  vetoedBy?: string;
  peacekeeperContribIds?: string[];
  status: 'voting' | 'passed' | 'rejected' | 'vetoed' | 'expired';
  proposedDay: number;
  deadlineDay: number;
  expiresDay?: number;
}

export interface CouncilPlayerVoteEntry {
  resolutionId: string;
  titleTR: string;
  vote: CouncilVoteChoice;
  day: number;
  outcome?: CouncilResolution['status'];
}

export interface WorldCouncilState {
  resolutions: CouncilResolution[];
  diplomaticInfluence: Record<string, number>;
  permanentMemberIds?: string[];
  termMemberIds?: string[];
  nextElectionDay?: number;
  campaignBoosts?: Record<string, number>;
  playerVoteHistory?: CouncilPlayerVoteEntry[];
  activePeacekeepingWarIds?: string[];
}

export type ArmedGroupIdeology =
  | 'religious'
  | 'ethnic_separatist'
  | 'left_guerrilla'
  | 'cartel'
  | 'pmc'
  | 'militia';

export type ArmedGroupStatus = 'active' | 'weakened' | 'disbanding' | 'dissolved';

export type ArmedGroupActivityLevel = 'off' | 'low' | 'normal' | 'high';

export type ArmedGroupIncomeSource =
  | 'smuggling'
  | 'extortion'
  | 'narcotics'
  | 'state_sponsorship'
  | 'piracy'
  | 'mining'
  | 'donations';

export interface ArmedGroupLeader {
  id: string;
  name: string;
  isNameUnknown?: boolean;
  age: number;
  dna: PortraitDNA;
  traits: {
    charisma: number;
    caution: number;
    militarySkill: number;
  };
  status: 'active' | 'hiding' | 'dead' | 'captured';
  bioTR: string;
  appointedDay: number;
}

export interface ArmedGroupHistoryItem {
  id: string;
  day: number;
  dateStr: string;
  type: string;
  targetCountryId?: string;
  targetProvinceId?: number;
  summaryTR: string;
}

export interface ArmedGroup {
  id: string;
  name: string;
  shortName: string;
  ideology: ArmedGroupIdeology;
  foundedYear: number;
  regions: string[];
  primaryCountryIds: string[];
  status: ArmedGroupStatus;
  statusNoteTR?: string;
  fighters: number;
  weaponLevel: number;
  treasury: number;
  popularSupport: number;
  intelStrength: number;
  morale: number;
  incomeSources: ArmedGroupIncomeSource[];
  sponsorStateIds: string[];
  hostileStateIds: string[];
  allyGroupIds: string[];
  rivalGroupIds: string[];
  leader: ArmedGroupLeader;
  formerLeaders: ArmedGroupLeader[];
  provinceInfluence: Record<number, number>;
  actionHistory: ArmedGroupHistoryItem[];
  terrorListedByCouncil?: boolean;
  maritimeZone?: 'red_sea' | 'horn_of_africa' | 'gulf_of_guinea' | 'none';
  ceasefireUntilDay?: number;
  lastActionDay?: number;
  parentGroupId?: string;
}

export interface ArmedGroupAttackMarker {
  id: string;
  groupId: string;
  groupName: string;
  provinceId: number;
  kind: 'raid' | 'ambush' | 'bombing' | 'maritime' | 'airstrike' | 'leader_op' | 'territory';
  day: number;
  expiresDay: number;
}

export interface WeakStateOrgAidRequest {
  id: string;
  requesterCountryId: string;
  groupId: string;
  groupName: string;
  groupKind: 'org' | 'sect';
  severity: number; // 1-100
  appealKind: 'military' | 'intel_finance' | 'joint_op';
  messageTR: string;
  messageEN: string;
  createdDay: number;
  expiresDay: number;
  status: 'pending' | 'accepted' | 'declined';
  resolvedAction?: 'military_aid' | 'intel_finance' | 'joint_op' | 'decline';
}

export type OppositionPactHelpKind = 'funding' | 'mobilization' | 'propaganda';
export type OppositionPactDemandKind = 'cabinet_quota' | 'legal_immunity' | 'treasury_tender' | 'local_autonomy';

export interface OppositionOrgPact {
  id: string;
  countryId: string;
  groupId: string;
  groupName: string;
  groupKind: 'org' | 'sect';
  helpKind: OppositionPactHelpKind;
  helpSummaryTR: string;
  helpSummaryEN: string;
  demandKind: OppositionPactDemandKind;
  demandTitleTR: string;
  demandTitleEN: string;
  demandCostUsd?: number;
  exposureRiskPct: number;
  signedDay: number;
  status: 'pending_election' | 'due_now' | 'honored' | 'broken' | 'exposed';
}

export interface PendingLeaderMeeting {
  id: string;
  targetCountryId: string;
  targetLeaderName: string;
  distanceKm: number;
  travelDays: number;
  departedDay: number;
  arrivalDay: number;
  travelMode: 'jet' | 'early_air' | 'rail_sea';
  status: 'traveling' | 'arrived';
  lang: 'tr' | 'en';
}

export type NaturalDisasterType = 'earthquake' | 'tsunami' | 'wildfire' | 'flood' | 'drought' | 'volcano';

export type DisasterAidKind = 'food' | 'shelter' | 'medical' | 'sar' | 'fuel' | 'financial';

export interface AidShipment {
  id: string;
  senderCountryId: string;
  targetCountryId: string;
  disasterId: string;
  kind: DisasterAidKind;
  amount: number;
  costUsd: number;
  mode: 'air' | 'sea' | 'land';
  startedDay: number;
  arrivalDay: number;
  totalDays: number;
  interceptedPct?: number;
}

export interface NaturalDisaster {
  id: string;
  type: NaturalDisasterType;
  nameTR: string;
  countryId: string;
  provinceId: number;
  provinceName: string;
  severity: number; // 1-100
  startedDay: number;
  expiresDay: number;
  reliefFunded: boolean;
  aidRequested?: boolean;
  needs?: Record<DisasterAidKind, number>;
  fulfilled?: Record<DisasterAidKind, number>;
  contributors?: Record<string, number>;
}

export interface MigrationWave {
  id: string;
  fromCountryId: string;
  toCountryId: string;
  reason: 'war' | 'famine' | 'collapse' | 'disaster';
  peopleCount: number;
  day: number;
}

export type IntelFogLevel = 0 | 1 | 2 | 3;

export interface IntelFogEntry {
  level: IntelFogLevel;
  updatedDay: number;
  seedMonth: number;
  source: string;
  spyBoostUntilDay?: number;
}

export type DecisionEventCategory =
  | 'economy_finance'
  | 'labor_union'
  | 'politics_opposition'
  | 'society_health'
  | 'education_science'
  | 'military_security'
  | 'foreign_affairs'
  | 'energy_infra'
  | 'religion_culture'
  | 'media_justice'
  | 'nature_environment'
  | 'intelligence';

export type EventFrequency = 'off' | 'rare' | 'normal' | 'frequent';

export interface DecisionEventEffectSpec {
  treasuryPctOfIncome?: number; // e.g. -0.35 means -35% of monthly income
  treasuryFlatBase?: number;
  inflationDelta?: number;
  stabilityDelta?: number;
  legitimacyDelta?: number;
  unrestDelta?: number;
  researchPointsDelta?: number;
  intelDelta?: number;
  oilDelta?: number;
  foodDelta?: number;
  manpowerDelta?: number;
  relationAlliesDelta?: number;
  relationNeighborsDelta?: number;
  interestDelta?: number;
  mediaControlDelta?: number;
}

export interface DecisionEventOptionSpec {
  id: string;
  labelTR: string;
  labelEN?: string;
  descTR: string;
  descEN?: string;
  minRegime?: 'democratic' | 'authoritarian';
  proSummaryTR: string;
  conSummaryTR: string;
  effects: DecisionEventEffectSpec;
  successChancePct?: number;
  failEffects?: DecisionEventEffectSpec;
  failSummaryTR?: string;
  delayedMonths?: number;
  delayedEffects?: DecisionEventEffectSpec;
  delayedNewsTR?: string;
  chainEventId?: string;
}

export interface DecisionEventDef {
  id: string;
  category: DecisionEventCategory;
  titleTR: string;
  titleEN?: string;
  bodyTR: string;
  bodyEN?: string;
  ministerRole: MinisterRole;
  recommendedOptionIdx: number;
  minScenarioYear?: number;
  requiresWar?: boolean;
  requiresAtPeace?: boolean;
  options: DecisionEventOptionSpec[];
}

export interface ActiveDecisionModal {
  eventId: string;
  category: DecisionEventCategory;
  title: string;
  body: string;
  ministerRole: MinisterRole;
  ministerTip: string;
  recommendedOptionId: string;
  options: Array<{
    id: string;
    label: string;
    desc: string;
    proSummary: string;
    conSummary: string;
    lockedReason?: string;
    effectsSummary: string;
    budgetCostBase?: number;
  }>;
}

export interface DelayedDecisionEffect {
  id: string;
  countryId: string;
  eventId: string;
  triggerDay: number;
  newsTR: string;
  effects: DecisionEventEffectSpec;
}

export interface DecisionHistoryItem {
  id: string;
  eventId: string;
  category: DecisionEventCategory;
  title: string;
  chosenLabel: string;
  outcomeSummary: string;
  day: number;
  dateStr: string;
}

export interface NewsItem {
  id: string;
  day: number;
  dateStr: string;
  category: 'war' | 'politics' | 'economy' | 'diplomacy' | 'intrigue' | 'crisis' | 'maritime';
  title: string;
  body: string;
  countryId?: string;
  isHeadline?: boolean;
  newspaperMasthead?: string;
  editorialTone?: string;
  actionTab?: string;
  i18nKey?: string;
  i18nParams?: Record<string, string | number>;
}

export interface HistorySnapshot {
  day: number;
  dateStr: string;
  eventTitle?: string;
  provinceCount: number;
  treasury: number;
  stability: number;
  topOwners?: Record<number, string>;
}

export interface UserProfile {
  playerId: string;
  username: string;
  avatarDataUrl?: string;
  customDna: PortraitDNA;
}

export interface GameSettings {
  language: Language;
  volume: number; // 0-100
  muted: boolean;
  sensitivity: number; // 0.5-2.0
  lowSpecMode: boolean; // disables heavy glows/animations for low-end devices
  autoSaveEnabled: boolean;
  autoSaveIntervalMonths?: 1 | 3 | 6;
  pauseOnMajorEvent?: boolean;
  borderAlertsEnabled?: boolean;
  waveAnimationEnabled?: boolean;
  armedGroupActivity?: ArmedGroupActivityLevel;
  fontScale?: number; // 0.85 (En Küçük) - 1.25 (En Büyük), default 1.0
  armyDisplayMode?: 'detailed' | 'simple' | 'off';
  armySymbolStyle?: 'nato' | 'badge';
  portraitStyle?: 'realistic' | 'illustration' | 'simple';
  eventFrequency?: EventFrequency;
  zoomSensitivity?: number; // 0.5-2.0, default 1.0
  unitBadgeScale?: number; // 0.9-1.4, default 1.18
  foreignUnitVisibility?: 'war_only' | 'war_and_border' | 'all';
}

export interface CustomEventRule {
  id: string;
  name: string;
  triggerProvinceId: number;
  triggerOwnerId: string;
  actionType: 'declare_war' | 'spawn_rebellion' | 'grant_aid';
  actorCountryId: string;
  targetCountryId: string;
  triggered: boolean;
}

export interface UnitRecruitmentOrder {
  id: string;
  countryId: string;
  provinceId: number;
  unitType: UnitType;
  name: string;
  manpower: number;
  morale: number;
  training: number;
  generalId: string | null;
  noFuel: boolean;
  startDay: number;
  finishDay: number;
  totalDays: number;
}

export interface StatelessOrgState {
  active: boolean; // true while playing landless before founding a nation
  orgId: string; // 'ORG_PLR'
  groupKind: 'sect' | 'org';
  name: string;
  hostCountryId: string;
  militants: number;
  followers: number;
  covertPower: number; // 0-100
  morale: number; // 0-100
  funding: number; // underground cash (USD base)
  color: string;
  targetProvinceId: number | null;
  baseProvinceIds?: number[];
  inWarWithHostId: string | null;
  activeWarId: string | null;
  uprisingStartedDay: number | null;
  uprisingProvinceId?: number | null;
  rebelFactionId?: string | null;
  rebelWarId?: string | null;
  duesRate?: 'low' | 'normal' | 'high';
  lastDuesDay?: number;
  lastCharityDay?: number;
  recognition?: number; // 0-100 public awareness / legitimacy in host society
  orgPower?: number; // 0-100 organizational strength & reach
  religionId?: string;
  bio?: string;
  doctrine?: 'orthodox' | 'reformist' | 'militant' | 'secretive' | 'humanitarian';
  orgTraits?: string[];
  heat?: number; // 0-100 security attention / wanted risk
  baseDetails?: Record<
    number,
    {
      ownership: 'rent' | 'own';
      rentMonthly: number;
      establishedDay: number;
      readyDay?: number;
      localSupport?: number;
      lastCenterOpDay?: number;
    }
  >;
  mainHqProvinceIds?: number[];
  mainHqDetails?: Record<
    number,
    {
      builtDay: number;
      readyDay: number;
      level: number;
      commanderCapacity: number;
      compromised?: boolean;
    }
  >;
  leaderLocationProvinceId?: number | null;
  designatedTerrorBy?: Record<string, number>;
  worldTerrorIncidents?: Array<{
    id: string;
    countryId: string;
    city: string;
    day: number;
    severity: 'low' | 'medium' | 'high';
    titleTR: string;
    titleEN: string;
    claimedByOrg?: boolean;
  }>;
  equipmentStock?: {
    rifles: number;
    machineGuns: number;
    ammoCrates: number;
    vests: number;
    medkits: number;
  };
  edicts?: Record<string, boolean>;
  lastOutreachDay?: Record<string, number>;
  orgRelations?: Record<
    string,
    {
      score: number;
      status: 'neutral' | 'pact' | 'ally' | 'rival';
      lastMeetDay: number;
      supportReceived: number;
    }
  >;
  smugglingRoutes?: Array<{
    id: string;
    nameTR: string;
    nameEN: string;
    level: number;
    monthlyIncome: number;
    heatPerMonth: number;
    partnerGroupId?: string | null;
  }>;
  supplySites?: Array<{
    id: string;
    provinceId: number;
    kind: 'warehouse' | 'lab_hub' | 'farm_front' | 'distribution_cell';
    level: number;
    monthlyIncome: number;
    heatPerMonth: number;
    partnerGroupId?: string | null;
  }>;
  brokers?: Array<{
    id: string;
    nameTR: string;
    nameEN: string;
    roleTR: string;
    roleEN: string;
    feeMonthly: number;
    yieldBonusPct: number;
    heatDelta: number;
    hired: boolean;
  }>;
  backchannelCooldownDay?: Record<string, number>;
  rivalryEventsLog?: Array<{
    day: number;
    provinceId?: number;
    groupId?: string;
    kind: 'ambush' | 'propaganda' | 'truce_offer' | 'shipment_hit' | 'turf_clash';
    titleTR: string;
    titleEN: string;
    detailTR: string;
    detailEN: string;
  }>;
  lastCovertDay?: Record<string, number>;
  lastLedger?: {
    day: number;
    income: {
      dues: number;
      donations: number;
      external: number;
      smuggling?: number;
      supplySites?: number;
    };
    expense: {
      rent: number;
      upkeep: number;
      aid: number;
      gear: number;
      brokers?: number;
    };
    net: number;
  };
  ledgerHistory?: Array<{
    day: number;
    income: number;
    expense: number;
    net: number;
    rent: number;
  }>;
  canFoundNation: boolean;
  foundedCountryId: string | null;
  lastActionDay?: number;
  actionLog: Array<{ day: number; textTR: string; textEN: string }>;
}

export interface GameState {
  version: number;
  scenarioId: ScenarioId;
  day: number; // starts at 0 -> scenario start date
  speed: GameSpeed;
  playerCountryId: string;
  isMultiplayer: boolean;
  roomCode?: string;
  countries: Record<string, Country>;
  provinces: Record<number, Province>;
  characters: Record<string, Character>;
  armies: Record<string, ArmyUnit>;
  battles?: Record<string, ActiveBattle>;
  recentBattleOutcomes?: BattleOutcome[];
  wars: Record<string, War>;
  coalitions?: Coalition[];
  contracts: TradeContract[];
  ultimatums: Ultimatum[];
  intrigues: IntriguePlot[];
  navalWarnings?: NavalWarning[];
  news: NewsItem[];
  activeCrisis: { id: string; nameTR: string; nameEN: string; expiresDay: number } | null;
  globalOilPrice: number;
  globalFoodPrice: number;
  globalSupplyHealth?: {
    chips: number;
    oil: number;
    food: number;
    steel: number;
    machinery: number;
  };
  companies?: Company[];
  armsContracts?: ArmsContract[];
  incomingArmsOffers?: ArmsOffer[];
  worldMarket?: WorldMarketState;
  agreements?: TreatyAgreement[];
  agreementProposals?: AgreementProposal[];
  agreementHistory?: AgreementHistoryItem[];
  damStates?: Record<string, DamState>;
  straitStates?: Record<StrategicStraitId, StraitState>;
  tradeRoutes?: TradeRouteState[];
  sectorEmbargoes?: SectorEmbargo[];
  worldCouncil?: WorldCouncilState;
  armedGroups?: Record<string, ArmedGroup>;
  armedGroupAttackMarkers?: ArmedGroupAttackMarker[];
  statelessOrg?: StatelessOrgState;
  countryIntelOnGroups?: Record<string, Record<string, number>>;
  weakStateAidRequests?: WeakStateOrgAidRequest[];
  oppositionOrgPacts?: OppositionOrgPact[];
  pendingLeaderMeetings?: PendingLeaderMeeting[];
  activeDisasters?: NaturalDisaster[];
  aidShipments?: AidShipment[];
  humanitarianPoints?: Record<string, number>;
  humanitarianAgencies?: Array<{
    id: 'red_crescent' | 'ifrc' | 'un_ocha' | 'who' | 'unicef' | 'wfp' | 'msf' | 'afad';
    budgetUsd: number;
    autoMode: 'approval' | 'auto';
    totalDispatchedUsd: number;
    operationsCount: number;
  }>;
  pendingAidApprovals?: Array<{
    id: string;
    agencyId: 'red_crescent' | 'ifrc' | 'un_ocha' | 'who' | 'unicef' | 'wfp' | 'msf' | 'afad';
    disasterId: string;
    disasterName: string;
    provinceName: string;
    targetCountryId: string;
    kind: DisasterAidKind;
    amount: number;
    costUsd: number;
    createdDay: number;
  }>;
  migrationWaves?: MigrationWave[];
  constructionQueue?: ConstructionProject[];
  recruitmentQueue?: UnitRecruitmentOrder[];
  preferredMapMode?: 'flat' | 'globe';
  globalGoldPriceUsd?: number;
  goldPriceHistory?: number[];
  intelFog?: Record<string, Record<string, IntelFogEntry>>;
  delayedEventEffects?: DelayedDecisionEffect[];
  decisionHistory?: DecisionHistoryItem[];
  lastDecisionEventDay?: number;
  queuedDecisionEventIds?: string[];
  borderDialogueCooldowns?: Record<string, number>;
  contextualDialogueCooldowns?: Record<string, number>;
  lastLeaderDialogueDay?: number;
  diplomaticHistory?: DiplomaticHistoryEntry[];
  visibilityRevision?: number;
  canalStates?: Record<string, { isClosed: boolean; expanded: boolean; level: number; tollMult: number; controllerId: string }>;
  lakeHealth?: Record<string, { waterLevel: number; pollution: number; droughtUntilDay: number }>;
  historyLog: HistorySnapshot[];
  customEvents: CustomEventRule[];
  pendingModals: {
    intrigueResult?: {
      isSuccess: boolean;
      title: string;
      description: string;
      leaderCharId: string;
      targetCharId: string;
      effects: { label: string; value: string; positive: boolean }[];
    };
    regencyChoice?: {
      heirId: string;
      countryId: string;
    };
    foreignCoupSuccess?: {
      targetCountryId: string;
    };
    occupationChoice?: {
      countryId: string;
      provinceIds: number[];
    };
    peaceVictory?: {
      warId: string;
      winnerId: string;
      loserId: string;
      reason: string;
    };
    exileChoice?: {
      countryId: string;
      hostOptions: string[];
    };
    reignEnded?: {
      reason: string;
    };
    coupMiniGame?: {
      id: string;
      title: string;
      reason: string;
      instabilityScore: number;
      initialBalance: number;
      oppositionPartyId: string;
      oppositionPartyName: string;
      oppositionLeaderName: string;
      oppositionLeaderDna: PortraitDNA;
      loyalFactionIds: string[];
    };
    policyDecision?: PolicyDecisionModal;
    decisionEvent?: ActiveDecisionModal;
    leaderDialogue?: ActiveLeaderDialogueModal;
    autoBorrowPrompt?: {
      deficitBase: number;
      suggestedKind: 'bond' | 'gold' | 'print';
    };
  };
  tutorialStep: number; // 0..18, -1 = completed/skipped
}

export interface LeaderDialogueStageSpec {
  stage: number;
  title?: string;
  quote: string;
  speakerName?: string;
  speakerTitle?: string;
  tensionScore?: number;
  options: LeaderDialogueChoiceSpec[];
}

export interface LeaderDialogueChoiceSpec {
  id: string;
  label: string;
  desc: string;
  proSummary: string;
  conSummary: string;
  playerLine?: string;
  nextStage?: LeaderDialogueStageSpec;
  budgetCostBase?: number;
  budgetGainBase?: number;
  relationDelta?: number;
  stabilityDelta?: number;
  legitimacyDelta?: number;
  unrestDelta?: number;
  warExhaustionDelta?: number;
  moraleDelta?: number;
  oilDelta?: number;
  foodDelta?: number;
  grantCasusBelli?: boolean;
  grantNonAggressionDays?: number;
  pullBackArmiesFromProvId?: number;
  ignoreBorderWarning?: boolean;
  riskWar?: boolean;
  isRecommended?: boolean;
}

export interface LeaderDialogueTranscriptEntry {
  speaker: string;
  roleLabel?: string;
  text: string;
  isPlayer?: boolean;
}

export interface ActiveLeaderDialogueModal {
  id: string;
  kind:
    | 'border_tension'
    | 'diplomatic_encounter'
    | 'diplomatic_action'
    | 'treaty_summit'
    | 'trade_summit'
    | 'war_crisis'
    | 'intel_crisis'
    | 'domestic_cabinet';
  countryId: string;
  speakerCharId: string;
  speakerName: string;
  speakerTitle: string;
  speakerDna: PortraitDNA;
  speakerAge?: number;
  contextProvinceId?: number;
  contextProvinceName?: string;
  contextIsNaval?: boolean;
  tensionScore: number;
  title: string;
  quote: string;
  stage?: number;
  totalStages?: number;
  transcript?: LeaderDialogueTranscriptEntry[];
  options: LeaderDialogueChoiceSpec[];
}
