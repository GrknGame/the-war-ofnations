export type Language = 'tr' | 'en';
export type ScenarioId = '1914' | '1920' | '1939' | '2026';
export type GovernmentType = 'republic' | 'monarchy' | 'military_dict' | 'absolute_monarchy' | 'one_party';
export type MapMode = 'political' | 'war' | 'resources' | 'loyalty' | 'alliances' | 'terrain' | 'religion' | 'factions';
export type GameSpeed = 0 | 1 | 2 | 3; // 0=pause, 1=10s/day, 2=5s/day, 3=1s/day
export type ResourceType = 'oil' | 'gold' | 'silver' | 'food' | 'iron' | 'coal' | 'timber' | 'uranium' | 'lithium' | 'industry';
export type UnitType =
  | 'infantry'
  | 'mg_infantry'
  | 'armor'
  | 'artillery'
  | 'paratrooper'
  | 'militia'
  | 'air'
  | 'bomber'
  | 'uav'
  | 'air_transport_light'
  | 'air_transport_heavy'
  | 'navy'
  | 'carrier'
  | 'naval_transport_light'
  | 'naval_transport_medium'
  | 'naval_transport_heavy';
export type BuildingType = 'oil_refinery' | 'gold_mine' | 'silver_mine' | 'farm' | 'bank' | 'science_center' | 'happiness_center' | 'dictatorship_hq' | 'religious_site' | 'fortress' | 'port' | 'airbase';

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
  education?: 'none' | 'military' | 'economics' | 'religious' | 'spoiled';
  specialty?: 'blitzkrieg' | 'defense' | 'logistics' | 'naval' | 'armor' | 'charisma';
  traits: string[];
  stats: StatBlock;
  ambition: number;
  opinionOfLeader: number;
  relations?: Record<string, number>;
  memories: Record<string, CharacterMemory[]>;
  dna: PortraitDNA;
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

export interface CountryEconomy {
  treasury: number;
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
  taxRate: number;      // 5 - 55%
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
  isBlackMarket?: boolean;
}

export type WarJustificationId =
  | 'territory_claim'
  | 'border_dispute'
  | 'resource_seizure'
  | 'independence'
  | 'ideological'
  | 'defensive'
  | 'puppet'
  | 'regime_change';

export type WeatherType = 'clear' | 'rain' | 'snow' | 'sandstorm' | 'storm';

export interface DiplomaticRelation {
  score: number; // -100 to +100
  atWar: boolean;
  allianceUntilDay: number;
  nonAggressionUntilDay: number;
  militaryAccess: boolean;
  embargo: boolean;
  casusBelliUntilDay: number;
  guarantorId?: string | null;
  truceUntilDay: number;
  lastEnvoyDay: number;
  demilitarizedUntilDay?: number;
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
  religionId: string;
  government: GovernmentType;
  govLockedUntilDay: number;
  leaderId: string;
  regentId?: string | null;
  throneLoyalty?: number;
  isPlayer: boolean;
  isExileMode?: boolean;
  exileHostId?: string | null;
  isOppositionMode?: boolean;
  oppositionWaitUntilDay?: number;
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
  generalId: string | null;
  inBattleId?: string | null;
  isRebelMilitia?: boolean;
  factionId?: string;
  attachedAirCapacity?: number;
  attachedAirModelName?: string;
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

export interface NewsItem {
  id: string;
  day: number;
  dateStr: string;
  category: 'war' | 'politics' | 'economy' | 'diplomacy' | 'intrigue' | 'crisis' | 'maritime';
  title: string;
  body: string;
  countryId?: string;
  isHeadline?: boolean;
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
  };
  tutorialStep: number; // 0..18, -1 = completed/skipped
}
