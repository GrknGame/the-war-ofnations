import React, { useEffect, useMemo, useState } from 'react';
import {
  Coins,
  Shield,
  Swords,
  Landmark,
  FlaskConical,
  Hammer,
  Crown,
  EyeOff,
  Globe,
  Pause,
  Play,
  FastForward,
  Save,
  HelpCircle,
  ScrollText,
  LogOut,
  AlertTriangle,
  Droplets,
  Anchor,
  Send,
  X,
  MapPin,
  BarChart3,
  Users,
  Mountain,
  Building2,
  Dices,
  GitFork,
  UserPlus,
  Newspaper,
  Plane,
  Ship,
  Handshake,
  ChevronDown,
  ChevronUp,
  Flame,
  History,
  Languages,
  Search,
  Zap,
  Eye,
  Lock,
  PauseCircle,
  Settings,
  CheckCircle2,
  XCircle,
  Bot,
  Award,
} from 'lucide-react';
import {
  ArmyUnit,
  BondKind,
  BuildingCategory,
  BuildingSizeClass,
  BuildingType,
  CompanyOwnership,
  CompanySector,
  CouncilResolutionType,
  Faction,
  GameSettings,
  GameSpeed,
  GameState,
  Language,
  LawCategoryId,
  MapMode,
  MinisterRole,
  ScientistSpecialty,
  SocialClassId,
  StatBlock,
  TaxBreakdown,
  UnitType,
} from '../types/game';
import { PortraitAvatar } from './PortraitAvatar';
import { TradeCenterPanel } from './TradeCenterPanel';
import { AgreementsPanel } from './AgreementsPanel';
import { WorldCouncilPanel } from './WorldCouncilPanel';
import { ArmedGroupsPanel } from './ArmedGroupsPanel';
import { DisastersPanel } from './DisastersPanel';
import { DiplomacyActionsBar } from './DiplomacyActionsBar';
import { triggerContextualLeaderDialogue } from '../engine/leaderDialogues';
import { measureClick, measureSync } from '../utils/perfMonitor';
import { formatGameDate, getCurrentYear } from '../engine/dynasty';
import { partitionProvsIntoRealRegions } from '../data/realAdminRegions';
import {
  computeDetailedTaxEffects,
  computeMonthlyBudget,
  computeWeightedTaxRate,
  constructBuilding,
  divertPersonalResource,
  generateAdvisorReport,
  getEffectiveTaxBreakdown,
  getPersonalDiversionCaps,
  injectPersonalResourceToState,
  printUnbackedMoney,
  repayDebt,
  setCountryTaxSector,
  takeLoan,
  TAX_SECTOR_LIMITS,
} from '../engine/economy';
import {
  assignScientistToTech,
  buyForeignTechOrLicense,
  computeMonthlyApOutput,
  ensureCountryResearchSystem,
  getDynamicTechCost,
  getLeaderSkillTrainingCost,
  getVisibleTechCatalog,
  hireScientist,
  produceTechEquipment,
  runPrototypeTest,
  runTechEspionage,
  setResearchSecrecy,
  startAdvancedTechResearch,
  trainLeaderSkill,
  updateResearchBudgetMix,
  upgradeResearchInstitution,
} from '../engine/researchAdvanced';
import {
  appointGeneralFromPool,
  assignFactionLeader,
  assumeExilePartitionControl,
  attemptEarlyCoronation,
  attemptExileHostTakeover,
  banPoliticalParty,
  breakPartyAlliance,
  computeInstabilityCoupRisk,
  createPlayerFaction,
  exileAction,
  factionAction,
  formPartyAlliance,
  fundForeignFaction,
  launchForeignFactionCivilWar,
  oppositionAttemptCoup,
  oppositionStartCivilWar,
  resolveBetrayalIntervention,
  settleSponsoredCivilWarPartition,
  triggerArtificialCrisis,
} from '../engine/politics';
import {
  LAW_CATALOG,
  MINISTER_ROLE_META,
  initializeGovernanceForCountry,
  performMinisterAction,
  proposeParliamentLaw,
  resolveStateSecret,
} from '../engine/governance';
import { SOCIAL_CLASS_PROFILES } from '../data/classData';
import {
  ensureSocialClassesInitialized,
  getNegotiationSuccessChance,
  resolveDemand,
  suppressClassMovement,
} from '../engine/socialClasses';
import { getLivingFamilyCandidates } from '../engine/state';
import { generateRandomPartyLeaderName } from '../data/politicalParties';
import {
  UNIT_COSTS,
  airStrikeProvince,
  assignAirTransportToArmy,
  assignArmyCommander,
  computeCountryFuelProfile,
  destroyBridge,
  formatWarDuration,
  getAirStrikeRangeStatus,
  getCountryNavalTransportCapacity,
  getEraAndCountryUnitInfo,
  getProvinceWeather,
  getUsedNavalTransportLoad,
  isAirTransportUnit,
  isCoastalWatersProvince,
  isCountryAtWarWithProvince,
  isNavalUnit,
  STOCK_LABELS_TR,
  getUnitEquipmentCost,
  getUnitRecruitCost,
  getUnitRecruitmentDays,
  mergeArmiesInProvince,
  mergeSelectedArmies,
  orderArmyMove,
  rebuildBridge,
  recruitUnit,
  sendArmiesToFrontline,
  setMobilization,
  toggleArmiesAiControl,
  toggleMilitaryFuelPriority,
} from '../engine/military';
import {
  ANTI_CORRUPTION_MEASURES,
  ensureCorruptionDefaults,
  ensureIntelAutoDefaults,
  ensureMilitaryPayDefaults,
  ensureOppositionCampaign,
  recruitNewGeneral,
  runAntiCorruptionCrackdown,
  runOppositionCampaignAction,
  setAntiCorruptionBudget,
  setIntelAutoBudget,
  setMilitaryPayRate,
  toggleAntiCorruptionMeasure,
} from '../engine/statecraftEnhancements';
import {
  autoAssignGeneralsToArmies,
  ensureMunicipalitiesInitialized,
  ensurePartyAlliances,
  getCountryBuiltStrategicDamCount,
  getEligibleDamProvinces,
  getPartyAllianceSummaries,
  getPlayerControlledPartyId,
  isMunicipalBuilding,
  MAX_NEW_STRATEGIC_DAMS_PER_COUNTRY,
  MUNICIPAL_ONLY_CATEGORIES,
  quickAssignGeneralToArmy,
  setMunicipalBudgetPct,
  setProvinceMunicipalPriority,
  startStrategicDamProject,
  STRATEGIC_DAM_COST_USD,
  transferProvinceMunicipalityBudget,
} from '../engine/municipalitiesAndAlliances';
import {
  getAvailableGroupsForOppositionPact,
  requestOppositionSupportFromGroup,
  resolveOppositionOrgPact,
} from '../engine/orgAidAndPacts';
import {
  cancelLeaderMeeting,
  estimateLeaderMeetingTravel,
  getTravelModeLabel,
  openArrivedLeaderMeeting,
  scheduleLeaderMeeting,
} from '../engine/leaderMeetings';
import { getCountryConscriptionStatus, getProvinceDemographics } from '../data/provincePopulation';
import {
  CABINET_DIRECTIVES_CATALOG,
  GLOBAL_BANKS_CATALOG,
  PARLIAMENT_MOTIONS_CATALOG,
  STATE_CREATE_ORG_COST_USD,
  STATE_PROXY_MISSIONS,
  checkWarJoinEligibility,
  executeCabinetDirective,
  getCountryConscriptionPolicy,
  getExternalLoansForCountry,
  inviteCountryToJoinWar,
  joinExistingWarAsParty,
  recruitConscriptInfantry,
  repayExternalLoan,
  requestBilateralCountryLoan,
  stateCreateSponsoredOrg,
  stateFundAndTaskOrg,
  submitParliamentMotion,
  takeGlobalBankLoan,
} from '../engine/globalBankingAndGovernance';
import {
  attemptForeignCoup,
  createCoalition,
  inviteToCoalition,
  joinCoalition,
  launchCoalitionWar,
  leaveCoalition,
  sendUltimatum,
} from '../engine/diplomacy';
import {
  computeCharacterRelation,
  initiateCharacterAffairIntrigue,
  performCharacterDiplomacyAction,
} from '../engine/relations';
import { haveSecretAffair, launchIntriguePlot } from '../engine/intrigue';
import { arrangeMarriage, haveChild } from '../engine/dynasty';
import {
  BUILDING_CATEGORIES,
  BUILDINGS,
  GOVERNMENTS,
  MAX_BUILDING_LEVEL,
  RELIGIONS,
  canConstructBuildingInProvince,
  getBuildingUpgradeCost,
} from '../data/factionsAndLore';
import {
  PEOPLES_CATALOG,
  getPeopleById,
  isAlternateHistoryPeople,
} from '../data/peoplesCatalog';
import {
  INSTITUTION_DEFS,
  SCENARIO_TECH_CATALOG,
  SCIENTIST_SPECIALTY_LABELS,
  TIER_META,
  TRL_LABELS,
} from '../data/techCatalog';
import {
  buyCompanyShares,
  changeCompanyOwnership,
  computeCountryLogisticsMetrics,
  foundCompany,
  sellCompanyShares,
  toggleCompanySubsidy,
  toggleForeignInvestmentPolicy,
} from '../engine/industrialEconomy';
import {
  createWarPlan,
  deleteWarPlan,
  toggleVeteranPension,
  toggleWarPlanActive,
} from '../engine/warfareAdvanced';
import {
  STRATEGIC_STRAITS,
  airstrikeDam,
  canControl,
  covertSabotageDam,
  setDamFlowAction,
  setStraitPolicyAction,
  toggleStraitNavalBlockade,
} from '../engine/waterControl';
import {
  depositDisasterFund,
  fundDisasterRelief,
  getPersonalityLabelTR,
  proposeCouncilResolution,
  spendDiplomaticLeverageOnResolution,
  vote,
} from '../engine/worldSystems';
import { computeThreatScoreForCountry } from '../engine/armedGroups';
import {
  computeCountryRelationsSummary,
  computeCreditRatingSummary,
  getCurrencyUnionInfo,
} from '../engine/centralBankAndRelations';
import { canSpawnNavalInProvince, hasWaterPortCapability } from '../engine/navalAnchors';
import {
  attemptConsentingForbiddenAffair,
  attemptRetiredComeback,
  attemptTermExtension,
  blackmailWithDossier,
  callNoConfidenceVote,
  callSnapElection,
  compileLeaderDossier,
  ensureLeaderPsych,
  enterChildIntoPolitics,
  interfereForeignElection,
  launchCyberAttack,
  plantAgencyMole,
  resignToRetirement,
  retireActionPublishBook,
  seekMedicalTreatment,
  sendChildStudyAbroad,
  setPoliticalTestament,
  takeLeaderVacation,
} from '../engine/modernLeaderLife';
import { getProvinceDamName } from '../data/worldWaterAndDams';
import { ChatMessage } from '../network/multiplayer';
import { MapLabelEditorPanel } from './MapLabelEditorPanel';
import { EditLabelTarget } from './WorldMapCanvas';
import { LabelCoord } from '../network/mapLabelsApi';
import { ArmyInspectorPanel } from './ArmyInspectorPanel';
import { FoundNationModal, StatelessOrgEconomyView, StatelessOrgPanel } from './StatelessOrgPanel';
import {
  ORG_EQUIPMENT_CATALOG,
  ORG_LIGHT_UNIT_SPECS,
  ORG_UNIT_GEAR_REQ,
  STATELESS_ORG_ALLOWED_UNITS,
  computeOrgCombatManpower,
  getCenterPricingForProvince,
  getProvinceRivalFriction,
  orgBuyEquipment,
  orgEstablishCenter,
  orgLaunchUprising,
  orgRecruitUnitAtCenter,
  orgSetTargetProvince,
} from '../engine/statelessOrg';
import { ClashModePanel } from './ClashModePanel';
import {
  formatCurrencyAmount,
  formatDualCurrencyPreview,
  formatUnitRate,
} from '../engine/currency';
import {
  cancelConstruction,
  getCountryConstructionQueueLimit,
  getProvinceActiveConstructionLimit,
  getProvinceConstructionDurationDays,
  getScenarioYearFromState,
  rushConstruction,
  startConstruction,
} from '../engine/construction';
import {
  BOND_TERM_DAYS,
  buyGoldReserve,
  ensureCentralBankState,
  estimateBondAuction,
  interveneFxMarket,
  issueBond,
  repayBondOrDebt,
  restructureDefaultedDebt,
  sellGoldReserve,
  setPolicyInterestRate,
} from '../engine/centralBank';
import { getIntelLevel, getVisible, launchSpyReconOp } from '../engine/intelFog';
import { triggerSpecificDecisionEvent } from '../engine/decisionEvents';
import { BUILDING_CATEGORY_LABELS, getCountryNameIntl, t } from '../i18n/translations';

const TERRAIN_INFO_TR: Record<string, { label: string; defBonus: string }> = {
  plains: { label: 'Düzlük / Ova', defBonus: '%0 Savunma' },
  coastal: { label: 'Kıyı / Liman', defBonus: '+%10 Savunma' },
  mountain: { label: 'Dağlık', defBonus: '+%35 Savunma' },
  urban: { label: 'Metropol / Şehir', defBonus: '+%25 Savunma' },
  forest: { label: 'Ormanlık', defBonus: '+%20 Savunma' },
  desert: { label: 'Çöl', defBonus: '+%5 Savunma' },
};

const RESOURCE_INFO_TR: Record<string, string> = {
  oil: 'Petrol',
  gold: 'Altın',
  silver: 'Gümüş',
  food: 'Gıda / Tarım',
  iron: 'Demir',
  coal: 'Kömür',
  timber: 'Kereste',
  uranium: 'Uranyum',
  lithium: 'Lityum',
  industry: 'Sanayi',
};

const STRAIT_LABELS_TR: Record<string, string> = {
  bosphorus: 'Türk Boğazları',
  istanbul_canakkale: 'İstanbul ve Çanakkale Boğazları',
  gibraltar: 'Cebelitarık Boğazı',
  suez: 'Süveyş Kanalı',
  panama: 'Panama Kanalı',
  hormuz: 'Hürmüz Boğazı',
  malacca: 'Malakka Boğazı',
  bab_el_mandeb: 'Babülmendep Boğazı',
  danish_straits: 'Danimarka Boğazları',
};

export type HudTab =
  | 'org_hq'
  | 'org_diplomacy'
  | 'economy'
  | 'politics'
  | 'military'
  | 'diplomacy'
  | 'agreements'
  | 'construction'
  | 'research'
  | 'dynasty'
  | 'municipalities'
  | 'disasters'
  | null;

interface Props {
  state: GameState;
  lang: Language;
  activeTab: HudTab;
  mapMode: MapMode;
  selectedProvinceId: number | null;
  selectedCountryId: string | null;
  selectedArmyIds: string[];
  armyMoveTargetMode: boolean;
  airStrikeTargetMode?: boolean;
  armyInspectorOpen: boolean;
  showAgreementsOnMap?: boolean;
  showArmedGroupsOverlay?: boolean;
  highlightedRelationsCountryId?: string | null;
  onToggleHighlightRelations?: (countryId: string) => void;
  onRightStatsPanelOpenChange?: (open: boolean) => void;
  externalToast?: { msg: string; seq: number } | null;
  diplomacyCountryTarget?: { id: string; seq: number } | null;
  diplomacyCouncilSeq?: number;
  chatMessages: ChatMessage[];
  onSetTab: (t: HudTab) => void;
  onSetMapMode: (m: MapMode) => void;
  onToggleAgreementsOnMap?: () => void;
  onToggleArmedGroupsOverlay?: () => void;
  onSetSpeed: (s: GameSpeed) => void;
  onSelectProvince: (id: number | null) => void;
  onSelectCountry: (id: string | null) => void;
  onSelectArmies: (ids: string[], armMoveMode?: boolean) => void;
  onToggleArmyMoveTargetMode: () => void;
  onToggleAirStrikeTargetMode?: () => void;
  onToggleArmyInspector: () => void;
  onCloseArmyInspector: () => void;
  onFocusProvince: (id: number) => void;
  onFocusCountry: (iso3: string) => void;
  onUpdateState: (next: GameState) => void;
  onSaveGame: () => void;
  onRequestDeclareWar: (targetCountryId: string) => void;
  onOpenWarScreen: (warId: string) => void;
  onOpenPeace: (warId: string) => void;
  activeClashBattleId: string | null;
  onOpenClashBattle: (battleId: string) => void;
  onCloseClashBattle: () => void;
  onOpenFamilyTree: (countryId?: string) => void;
  onOpenChronicle: () => void;
  onOpenNewspaper?: () => void;
  onOpenGuide: () => void;
  onOpenEditor: () => void;
  onOpenCurrencyTable?: () => void;
  onOpenPortraitGallery?: () => void;
  onOpenMissingTranslations?: () => void;
  onOpenDecisionHistory?: () => void;
  onSendChat: (text: string) => void;
  onExitToMenu: () => void;
  labelEditorOpen: boolean;
  labelEditorFilter: 'both' | 'countries' | 'provinces';
  countryLabelOverrides: Record<string, LabelCoord>;
  provinceLabelOverrides: Record<number, LabelCoord>;
  selectedEditLabel: EditLabelTarget;
  labelEditorDirty: boolean;
  labelEditorSaving: boolean;
  labelEditorStatus: string | null;
  onToggleLabelEditor: () => void;
  onChangeLabelEditorFilter: (f: 'both' | 'countries' | 'provinces') => void;
  onSelectEditLabel: (t: EditLabelTarget) => void;
  onUpdateEditLabelCoord: (t: NonNullable<EditLabelTarget>, x: number, y: number) => void;
  onResetEditLabel: (t: NonNullable<EditLabelTarget>) => void;
  onSaveLabelsDatabase: () => void;
  onResetAllLabels: () => void;
  settings?: GameSettings;
  onUpdateSettings?: (s: GameSettings) => void;
}

const TUTORIAL_STEPS = [
  '1/18 Hoş Geldiniz! Yukarıda Bütçenizi, Gizli Kasanızı ve Küresel Sıralamanızı (#) görebilirsiniz.',
  '2/18 Sağ üstten oyun hızını (3sn / 1sn / 0.2sn) yönetebilir veya Space ile duraklatabilirsiniz.',
  '3/18 Haritada istediğiniz bir ile tıklayarak nüfus, kaynak, sadakat ve bina detaylarını inceleyin.',
  '4/18 Ekonomi (E): Vergi oranını ve 5 bütçe harcama kalemini buradan yönetin.',
  '5/18 Kişisel Servet: Kişi sekmesinden yıllık %20 sınırıyla para, petrol ve gıda aktarabilir; sınırı aşarsanız skandal çıkar.',
  '6/18 Danışmana Sor: Ekonomi sekmesinde tek tıkla bütçe iyileştirme tavsiyeleri alabilirsiniz.',
  '7/18 Siyaset & Örgütler (H): 4 iç örgütü rüşvet/bakanlıkla memnun edin veya Temiz Eller ile tasfiye edin.',
  '8/18 İhanet Alarmı: Örgüt sadakati %40 altına düşerse 30 gün içinde müdahale etmelisiniz.',
  '9/18 Medya & Yalancı Bahar: Yüksek sansür halkı susturur ama gıda biter veya enflasyon %150 aşarsa patlar.',
  '10/18 Seçimler & Muhalefet: Seçimi kaybederseniz Darbe, İç Savaş veya 5 Yıl Bekleme seçebilirsiniz.',
  '11/18 Ordu & Seferberlik (Q): Piyade, Zırhlı, Topçu, Donanma veya SİHA filoları kurun.',
  '12/18 İkmal & Kuşatma: Ordularınızın başkent veya liman bağlantısı kesilirse güç kaybeder.',
  '13/18 Diplomasi (D): İlişki geliştirmeyi başlatın, ittifak/koalisyon kurun veya ültimatom çekin.',
  '14/18 Dış Darbe & Kukla Rejim: İlk 15 süper güçte darbe zordur; başarılı olursanız ülkeyi bölüp kukla kurun.',
  '15/18 Boğazlar & Barajlar: Boğazlardan geçiş ücreti alın, kuraklık krizi yaşandığında su havzası taleplerini yönetin.',
  `16/18 İnşaat & Asimilasyon (S): ${BUILDINGS.length} farklı bina kurun, fethedilen şehirleri asimile edin.`,
  '17/18 Araştırma (R) & Kişi: Bilimle lider puanlarınızı geliştirin, evlenin, varis yetiştirin ve kişisel ilişkiler kurun.',
  '18/18 İstihbarat & Entrika: Karalama, suikast veya gizli aşklarla siyaseti şekillendirin. İyi seferler!',
];

const TUTORIAL_STEPS_EN = [
  '1/18 Welcome! Above you can inspect your Treasury, Secret Vault, and Global Ranking (#).',
  '2/18 Use the top-right controls to adjust game speed (3s / 1s / 0.2s) or press Space to pause.',
  '3/18 Click any province on the map to inspect population, resources, loyalty, and buildings.',
  '4/18 Economy (E): Manage your tax rate and 5 core budget allocations from here.',
  '5/18 Personal Wealth: Transfer up to 20% annually of funds, oil, and food via People; exceeding it sparks a scandal.',
  '6/18 Ask Advisor: Get one-click budget recovery recommendations inside the Economy panel.',
  '7/18 Politics & Factions (H): Satisfy 4 domestic factions with favors/ministries or purge them via Clean Hands.',
  '8/18 Betrayal Alert: If a faction’s loyalty drops below 40%, intervene within 30 days.',
  '9/18 Media & False Spring: High censorship silences unrest, but erupts if food runs out or inflation passes 150%.',
  '10/18 Elections & Opposition: If you lose an election, choose Coup, Civil War, or Wait 5 Years.',
  '11/18 Army & Mobilization (Q): Raise Infantry, Armor, Artillery, Navy, or UCAV fleets.',
  '12/18 Supply & Encirclement: Armies lose combat power if cut off from your capital or ports.',
  '13/18 Diplomacy (D): Improve relations, build alliances/coalitions, or issue an ultimatum.',
  '14/18 Foreign Coup & Puppet Regime: Coups against top-15 powers are hard; if successful, partition and install a puppet.',
  '15/18 Straits & Dams: Collect strait transit tolls and manage water basin claims during rare droughts.',
  `16/18 Construction & Assimilation (S): Build ${BUILDINGS.length} structures and assimilate captured cities.`,
  '17/18 Research (R) & People: Upgrade leader stats via science, marry, raise heirs, and build personal ties.',
  '18/18 Intelligence & Intrigue: Shape politics with smears, assassinations, or covert affairs. Good luck!',
];

const GameHUDInner: React.FC<Props> = ({
  state,
  lang,
  activeTab,
  mapMode,
  selectedProvinceId,
  selectedCountryId,
  selectedArmyIds,
  armyMoveTargetMode,
  airStrikeTargetMode = false,
  armyInspectorOpen,
  showAgreementsOnMap = false,
  showArmedGroupsOverlay = false,
  highlightedRelationsCountryId = null,
  onToggleHighlightRelations,
  onRightStatsPanelOpenChange,
  externalToast,
  diplomacyCountryTarget,
  diplomacyCouncilSeq = 0,
  chatMessages,
  onSetTab,
  onSetMapMode,
  onToggleAgreementsOnMap,
  onToggleArmedGroupsOverlay,
  onSetSpeed,
  onSelectProvince,
  onSelectCountry,
  onSelectArmies,
  onToggleArmyMoveTargetMode,
  onToggleAirStrikeTargetMode,
  onToggleArmyInspector,
  onCloseArmyInspector,
  onFocusProvince,
  onFocusCountry,
  onUpdateState,
  onSaveGame,
  onRequestDeclareWar,
  onOpenWarScreen,
  onOpenPeace,
  activeClashBattleId,
  onOpenClashBattle,
  onCloseClashBattle,
  onOpenFamilyTree,
  onOpenChronicle,
  onOpenNewspaper,
  onOpenGuide,
  onOpenEditor,
  onOpenCurrencyTable,
  onOpenPortraitGallery,
  onOpenMissingTranslations,
  onOpenDecisionHistory,
  onSendChat,
  onExitToMenu,
  labelEditorOpen,
  labelEditorFilter,
  countryLabelOverrides,
  provinceLabelOverrides,
  selectedEditLabel,
  labelEditorDirty,
  labelEditorSaving,
  labelEditorStatus,
  onToggleLabelEditor,
  onChangeLabelEditorFilter,
  onSelectEditLabel,
  onUpdateEditLabelCoord,
  onResetEditLabel,
  onSaveLabelsDatabase,
  onResetAllLabels,
  settings,
  onUpdateSettings,
}) => {
  const playerC = state.countries[state.playerCountryId];
  const leader = playerC ? state.characters[playerC.leaderId] : null;
  const selectedProv = selectedProvinceId !== null ? state.provinces[selectedProvinceId] : null;
  const [feedback, setFeedback] = useState<string | null>(null);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [orgPanelOpen, setOrgPanelOpen] = useState<boolean>(() => Boolean(state.statelessOrg?.active));
  const [foundNationOpen, setFoundNationOpen] = useState(false);

  // Province & State statistics panel state
  const [provInspectorTab, setProvInspectorTab] = useState<'detail' | 'list'>('detail');
  const [provStatsPanelOpen, setProvStatsPanelOpen] = useState(false);
  const [provSearch, setProvSearch] = useState('');
  const [provSortBy, setProvSortBy] = useState<'population' | 'tax' | 'loyalty' | 'name'>('population');

  useEffect(() => {
    if (selectedProvinceId !== null) {
      setProvInspectorTab('detail');
    }
  }, [selectedProvinceId]);

  useEffect(() => {
    if (selectedCountryId !== null) {
      setProvStatsPanelOpen(false);
    }
  }, [selectedCountryId]);

  useEffect(() => {
    onRightStatsPanelOpenChange?.(provStatsPanelOpen);
  }, [provStatsPanelOpen, onRightStatsPanelOpenChange]);



  // Local UI form controls
  const [targetCountryId, setTargetCountryId] = useState('USA');
  const [politicsSubTab, setPoliticsSubTab] = useState<
    'summary' | 'general' | 'central_bank' | 'classes' | 'parliament' | 'cabinet' | 'orgs'
  >('summary');
  const [classesSubView, setClassesSubView] = useState<'groups' | 'history'>('groups');
  const [showInGameSettings, setShowInGameSettings] = useState(false);
  const [cbSubTab, setCbSubTab] = useState<'overview' | 'gold' | 'borrowing' | 'banks' | 'rating'>('overview');
  const [bankLoanAmount, setBankLoanAmount] = useState<number>(12000);
  const [bilateralLenderId, setBilateralLenderId] = useState<string>('USA');
  const [warInviteTargetId, setWarInviteTargetId] = useState<string>('');
  const [constCategoryFilter, setConstCategoryFilter] = useState<BuildingCategory | 'all'>('all');
  const [constSearch, setConstSearch] = useState('');
  const [bondKind, setBondKind] = useState<BondKind>('bill_12m');
  const [bondCurrency, setBondCurrency] = useState<'LOCAL' | 'USD' | 'EUR'>('LOCAL');
  const [bondAmount, setBondAmount] = useState<number>(10000);
  const [bondRollover, setBondRollover] = useState<boolean>(false);
  const [relationsCardOpen, setRelationsCardOpen] = useState(true);
  const [regionsCardOpen, setRegionsCardOpen] = useState(false);
  const [expandedRelSections, setExpandedRelSections] = useState<Record<string, boolean>>({});
  const [econSubTab, setEconSubTab] = useState<'budget' | 'chains' | 'logistics' | 'market'>('budget');
  const [budgetSection, setBudgetSection] = useState<'overview' | 'tax' | 'spending'>('overview');
  const [budgetDetailsOpen, setBudgetDetailsOpen] = useState(false);
  const [showTradeCenter, setShowTradeCenter] = useState(false);
  const [milSubTab, setMilSubTab] = useState<'forces' | 'armies' | 'wars' | 'veterans' | 'intel'>('forces');
  const [warsScope, setWarsScope] = useState<'mine' | 'world'>('mine');
  const [proxyOrgTargetId, setProxyOrgTargetId] = useState<string>('');
  const [proxyOrgName, setProxyOrgName] = useState<string>('');
  const [proxyOrgFocus, setProxyOrgFocus] = useState<'religious_sect' | 'separatist' | 'paramilitary'>('paramilitary');
  const [intrigueSubTab, setIntrigueSubTab] = useState<'ops' | 'armed_groups'>('ops');
  const [constSubTab, setConstSubTab] = useState<'catalog' | 'queue' | 'built'>('catalog');
  const [dynastySubTab, setDynastySubTab] = useState<'leader' | 'family' | 'wealth' | 'relations'>('leader');
  const [muniSearch, setMuniSearch] = useState('');
  const [muniFilter, setMuniFilter] = useState<'all' | 'mine' | 'other'>('all');
  const [dipSubTab, setDipSubTab] = useState<'bilateral' | 'water' | 'council' | 'memory'>('bilateral');
  const [dipWaterFilter, setDipWaterFilter] = useState<'all' | 'mine' | 'foreign'>('all');
  const [dipWaterSearch, setDipWaterSearch] = useState('');
  const [rdSubTab, setRdSubTab] = useState<'projects' | 'leader'>('projects');
  const [drawerInfoOpen, setDrawerInfoOpen] = useState(false);
  const [provBuiltOpen, setProvBuiltOpen] = useState(false);
  const [rdEraFilter, setRdEraFilter] = useState<'all' | '1914' | '1920' | '1939' | 'coldwar' | '2026'>('all');
  const [rdStatusFilter, setRdStatusFilter] = useState<'all' | 'available' | 'completed'>('all');
  const [hireSpec, setHireSpec] = useState<ScientistSpecialty>('mechanical');
  const [poachCountryId, setPoachCountryId] = useState('');
  const [intlPartnerId, setIntlPartnerId] = useState('USA');
  const [intlTechId, setIntlTechId] = useState('');
  const [newCompName, setNewCompName] = useState('');
  const [newCompSector, setNewCompSector] = useState<CompanySector>('tech');
  const [newCompOwner, setNewCompOwner] = useState<CompanyOwnership>('state');
  const [planName, setPlanName] = useState('');
  const [planTargetCid, setPlanTargetCid] = useState('');
  const [planStartOffsetDays, setPlanStartOffsetDays] = useState(0);
  const [planPrimaryProvId, setPlanPrimaryProvId] = useState<number | ''>('');
  const [planSecondaryProvId, setPlanSecondaryProvId] = useState<number | ''>('');
  const [planDefenseProvId, setPlanDefenseProvId] = useState<number | ''>('');
  const [planGeneralId, setPlanGeneralId] = useState('');
  const [testamentNote, setTestamentNote] = useState('');
  const [testamentSuccessorId, setTestamentSuccessorId] = useState('');
  const [studyAbroadCid, setStudyAbroadCid] = useState('USA');
  const [lawLobbySpend, setLawLobbySpend] = useState(false);
  const [childName, setChildName] = useState('Şehzade Alp');
  const [childGender, setChildGender] = useState<'male' | 'female'>('male');
  const [childEdu, setChildEdu] = useState<'military' | 'economics' | 'religious' | 'spoiled'>('military');
  const [marriageOrgId, setMarriageOrgId] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [dipSearch, setDipSearch] = useState('');
  const [recruitBranch, setRecruitBranch] = useState<'land' | 'air' | 'navy'>('land');

  // Open Tarikat / Örgüt Bilgisi tab automatically once when entering org mode
  const orgAutoOpenedRef = React.useRef(false);
  useEffect(() => {
    if (!state.statelessOrg?.active) {
      orgAutoOpenedRef.current = false;
      return;
    }
    if (!orgAutoOpenedRef.current) {
      orgAutoOpenedRef.current = true;
      onSetTab('org_hq');
    }
    const forbidden = new Set<HudTab>(['politics', 'diplomacy', 'construction', 'municipalities', 'disasters']);
    if (activeTab && forbidden.has(activeTab)) {
      onSetTab('org_hq');
    }
    if (showTradeCenter) {
      setShowTradeCenter(false);
    }
    if (recruitBranch !== 'land') {
      setRecruitBranch('land');
    }
    if (milSubTab === 'veterans' || milSubTab === 'intel') {
      setMilSubTab('forces');
    }
  }, [state.statelessOrg?.active, activeTab, onSetTab, milSubTab, recruitBranch, showTradeCenter]);
  const [selectedNavalUnitType, setSelectedNavalUnitType] = useState<UnitType>('navy');
  const [coalitionNameInput, setCoalitionNameInput] = useState('');
  const [personalRelCountryId, setPersonalRelCountryId] = useState('USA');

  // Sect / Organization creation & leader assignment state
  const [showFactionCreator, setShowFactionCreator] = useState(false);
  const [newFacTargetCountryId, setNewFacTargetCountryId] = useState('');
  const [newFacName, setNewFacName] = useState('');
  const [newFacArchetype, setNewFacArchetype] = useState<Faction['archetype']>('religious');
  const [newFacLeaderMode, setNewFacLeaderMode] = useState<'new' | 'existing'>('new');
  const [newFacExistingCharId, setNewFacExistingCharId] = useState('');
  const [newFacLeaderName, setNewFacLeaderName] = useState('');
  const [newFacGender, setNewFacGender] = useState<'male' | 'female'>('male');
  const [newFacCivId, setNewFacCivId] = useState('');
  const [newFacRelId, setNewFacRelId] = useState('');
  const [partitionNameByWar, setPartitionNameByWar] = useState<Record<string, string>>({});
  const [partitionVassalByWar, setPartitionVassalByWar] = useState<Record<string, boolean>>({});

  const [reassignFacId, setReassignFacId] = useState<string | null>(null);
  const [reassignMode, setReassignMode] = useState<'new' | 'existing'>('existing');
  const [reassignCharId, setReassignCharId] = useState('');
  const [reassignName, setReassignName] = useState('');
  const [reassignGender, setReassignGender] = useState<'male' | 'female'>('male');
  const [reassignCivId, setReassignCivId] = useState('');
  const [reassignRelId, setReassignRelId] = useState('');

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((prev) => (prev === msg ? null : prev)), 4000);
  };

  useEffect(() => {
    if (externalToast?.msg) {
      notify(externalToast.msg);
    }
  }, [externalToast?.seq]);

  useEffect(() => {
    if (diplomacyCountryTarget?.id && state.countries[diplomacyCountryTarget.id]) {
      setTargetCountryId(diplomacyCountryTarget.id);
    }
  }, [diplomacyCountryTarget?.seq, diplomacyCountryTarget?.id, state.countries]);

  useEffect(() => {
    if (diplomacyCouncilSeq && diplomacyCouncilSeq > 0) {
      setDipSubTab('council');
    }
  }, [diplomacyCouncilSeq]);

  useEffect(() => {
    setExpandedRelSections({});
  }, [selectedCountryId]);

  const mutate = (fn: (draft: GameState) => string | void) => {
    measureClick('HUD Action', fn.name || 'GameHUD.mutate', () => {
      const draft = structuredClone(state);
      const msg = fn(draft);
      onUpdateState(draft);
      if (msg) notify(msg);
    });
  };

  const budget = useMemo(
    () =>
      measureSync(
        'hud',
        'computeMonthlyBudget',
        () =>
          playerC
            ? computeMonthlyBudget(state, playerC)
            : {
                income: 0,
                expense: 0,
                net: 0,
                resProd: {},
                oilNeed: 0,
                foodNeed: 0,
                taxEvasionPct: 0,
                collectionEfficiencyPct: 100,
                breakdown: {
                  taxIncome: 0,
                  buildingAndStraitRev: 0,
                  tradeIncome: 0,
                  personnelCost: 0,
                  milCost: 0,
                  fuelCost: 0,
                  stateSpendingCost: 0,
                  interestAndVetCost: 0,
                  buildingUpkeep: 0,
                  armedGroupDragCost: 0,
                },
              }
      ),
    [state, playerC]
  );

  const fuelProfile = useMemo(
    () => (playerC ? computeCountryFuelProfile(state, playerC.id) : null),
    [state, playerC]
  );

  const advisor = useMemo(
    () => (advisorOpen && playerC ? generateAdvisorReport(state, playerC.id, lang) : null),
    [advisorOpen, state, playerC, lang]
  );

  const myArmies = useMemo(
    () => Object.values(state.armies).filter((a) => a.ownerId === state.playerCountryId),
    [state.armies, state.playerCountryId]
  );

  const myWars = useMemo(
    () =>
      Object.values(state.wars).filter(
        (w) => w.attackers.includes(state.playerCountryId) || w.defenders.includes(state.playerCountryId)
      ),
    [state.wars, state.playerCountryId]
  );

  const activeBattlesList = useMemo(
    () => Object.values(state.battles || {}),
    [state.battles]
  );

  const myActiveBattles = useMemo(
    () =>
      activeBattlesList.filter(
        (b) => b.attackerCountryId === state.playerCountryId || b.defenderCountryId === state.playerCountryId
      ),
    [activeBattlesList, state.playerCountryId]
  );

  const assignableFactionChars = useMemo(
    () => (activeTab === 'politics' && playerC ? getLivingFamilyCandidates(state, playerC.id) : []),
    [activeTab, state, playerC]
  );

  const coupRisk = useMemo(
    () => (playerC ? computeInstabilityCoupRisk(state, playerC.id) : { instabilityScore: 0, dailyChance: 0, label: 'Düşük' }),
    [state, playerC]
  );

  const dipTabOpen =
    activeTab === 'diplomacy' || activeTab === 'dynasty' || (activeTab === 'military' && milSubTab === 'intel') || activeTab === 'politics' || activeTab === 'research';

  const filteredDipCountries = useMemo(() => {
    if (!dipTabOpen) return [];
    const q = dipSearch.toLowerCase();
    return Object.values(state.countries)
      .filter((c) => c.id !== state.playerCountryId && !c.id.startsWith('REB_'))
      .filter((c) => !q || c.nameTR.toLowerCase().includes(q) || c.nameEN.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .sort((a, b) => a.globalRank - b.globalRank)
      .slice(0, 80);
  }, [dipTabOpen, state.countries, state.playerCountryId, dipSearch]);

  const activeOwnerIds = useMemo(() => {
    if (!dipTabOpen) return new Set<string>();
    const ids = new Set<string>();
    for (const p of Object.values(state.provinces)) ids.add(p.owner);
    return ids;
  }, [dipTabOpen, state.provinces]);

  const foreignTargetCountries = useMemo(
    () =>
      dipTabOpen
        ? Object.values(state.countries)
            .filter((c) => c.id !== state.playerCountryId && activeOwnerIds.has(c.id) && !c.id.startsWith('REB_'))
            .sort((a, b) => a.globalRank - b.globalRank)
        : [],
    [dipTabOpen, state.countries, state.playerCountryId, activeOwnerIds]
  );

  const foreignSponsoredFactions = useMemo(() => {
    if (activeTab !== 'diplomacy' && !(activeTab === 'military' && milSubTab === 'intel')) return [];
    const list: { country: typeof playerC; faction: Faction }[] = [];
    for (const c of Object.values(state.countries)) {
      if (c.id === state.playerCountryId || !activeOwnerIds.has(c.id)) continue;
      for (const f of c.factions) {
        if (f.sponsorCountryId === state.playerCountryId && !f.isPurged) {
          list.push({ country: c, faction: f });
        }
      }
    }
    return list;
  }, [activeTab, milSubTab, state.countries, state.playerCountryId, activeOwnerIds]);

  const sponsoredCivilWars = useMemo(
    () =>
      activeTab === 'diplomacy' || (activeTab === 'military' && milSubTab === 'intel')
        ? Object.values(state.wars).filter(
            (w) => w.isFactionCivilWar && w.sponsorCountryId === state.playerCountryId
          )
        : [],
    [activeTab, milSubTab, state.wars, state.playerCountryId]
  );

  const myNavalWarnings = useMemo(
    () =>
      (state.navalWarnings || []).filter(
        (w) => w.trespasserCountryId === state.playerCountryId || w.ownerCountryId === state.playerCountryId
      ),
    [state.navalWarnings, state.playerCountryId]
  );

  const playerFirstCoastalProv = useMemo(() => {
    if (activeTab !== 'military') return null;
    const owned = Object.values(state.provinces).filter(
      (p) => p.owner === state.playerCountryId && hasWaterPortCapability(p)
    );
    return owned.find((p) => (p.buildings?.port || 0) > 0) || owned[0] || null;
  }, [activeTab, state.provinces, state.playerCountryId]);

  const selectedCountryRelations = useMemo(() => {
    if (!selectedCountryId || !state.countries[selectedCountryId]) return null;
    return computeCountryRelationsSummary(state, selectedCountryId);
  }, [state, selectedCountryId]);

  const statsCountry = selectedProv
    ? state.countries[selectedProv.owner] || playerC
    : selectedCountryId
    ? state.countries[selectedCountryId] || playerC
    : playerC;
  const provInspectorOpen = provStatsPanelOpen || selectedProv !== null || selectedCountryId !== null;
  const statsCountryAdmin = useMemo(() => {
    if (!provInspectorOpen || !statsCountry) return null;
    const all = Object.values(state.provinces).filter((p) => p.owner === statsCountry.id);
    return partitionProvsIntoRealRegions(statsCountry.id, all);
  }, [provInspectorOpen, state.provinces, statsCountry]);

  const statsCountryProvs = useMemo(() => {
    if (!statsCountryAdmin) return [];
    const q = provSearch.trim().toLowerCase();
    const list = statsCountryAdmin.regions.map((r) => ({
      id: r.representativeProvId,
      name: lang === 'en' ? r.nameEN : r.nameTR,
      population: r.population,
      taxIncome: r.taxIncome,
      loyalty: r.loyaltyAvg,
      buildingCount: r.buildingCount,
      isCapital: r.isCapital,
      resource: r.primaryResource,
      terrain: r.terrain,
      memberCount: r.provIds.length,
    }));
    const filtered = q ? list.filter((r) => r.name.toLowerCase().includes(q)) : list;
    return filtered.sort((a, b) => {
      if (provSortBy === 'population') return b.population - a.population;
      if (provSortBy === 'tax') return b.taxIncome - a.taxIncome;
      if (provSortBy === 'loyalty') return b.loyalty - a.loyalty;
      return a.name.localeCompare(b.name, 'tr');
    });
  }, [statsCountryAdmin, provSearch, provSortBy, lang]);

  const countryProvTotals = useMemo(() => {
    if (!provInspectorOpen || !statsCountry) {
      return { count: 0, realCount: 0, unitLabel: lang === 'en' ? 'Provinces' : 'İl', pop: 0, tax: 0, avgLoyalty: 0, mountains: 0, coast: 0 };
    }
    const all = Object.values(state.provinces).filter((p) => p.owner === statsCountry.id);
    const regions = statsCountryAdmin?.regions || [];
    const count = all.length;
    const realCount = statsCountryAdmin ? statsCountryAdmin.realCount : count;
    const unitLabel = statsCountryAdmin
      ? lang === 'en'
        ? statsCountryAdmin.unitLabelEN
        : statsCountryAdmin.unitLabelTR
      : lang === 'en'
      ? 'Provinces'
      : 'İl';
    const pop = all.reduce((s, p) => s + p.population, 0);
    const tax = all.reduce((s, p) => s + p.taxIncome, 0);
    const avgLoyalty = count > 0 ? Math.round(all.reduce((s, p) => s + p.loyalty, 0) / count) : 0;
    const mountains = (statsCountryAdmin?.isGrouped ? regions : all).filter((p) => p.terrain === 'mountain').length;
    const coast = (statsCountryAdmin?.isGrouped ? regions : all).filter((p) => p.terrain === 'coastal').length;
    return { count, realCount, unitLabel, pop, tax, avgLoyalty, mountains, coast };
  }, [provInspectorOpen, state.provinces, statsCountry, statsCountryAdmin, lang]);

  if (!playerC) return null;

  const targetC = state.countries[targetCountryId] || filteredDipCountries[0];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
      {/* TOP BAR */}
      <header className="pointer-events-auto bg-slate-950/95 border-b border-slate-800 px-3 py-1.5 flex items-center justify-between gap-2.5">
        {/* Identity + Rank */}
        <div className="flex items-center gap-2 min-w-[200px] max-w-[265px] overflow-hidden shrink">
          <div className="hidden sm:flex w-9 h-9 rounded-md bg-[#091322] border border-amber-500/40 overflow-hidden shrink-0 items-center justify-center">
            <img
              src="/assets/war_of_nations_emblem_1797586333459.jpg"
              alt="The War of Nations"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          {leader && <PortraitAvatar character={leader} size={36} />}
          <div className="leading-tight min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display font-bold text-sm text-amber-400 truncate">
                {getCountryNameIntl(playerC, lang)}
              </span>
              <span className="text-[11px] font-mono-num text-slate-400 shrink-0">#{playerC.globalRank}</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {leader?.name} · {playerC.regentId ? t(lang, 'regencyCouncil') : playerC.partyName}
            </div>
          </div>
        </div>

        {/* Treasury, Secret Vault & Resources */}
        <div className="hidden xl:flex items-center gap-2.5 text-[11px] font-mono-num whitespace-nowrap min-w-0 overflow-hidden">
          <div className="whitespace-nowrap shrink-0" title={formatDualCurrencyPreview(playerC.economy.treasury, playerC, lang)}>
            <div className="flex items-center gap-1 whitespace-nowrap">
              <span className="text-slate-400">{t(lang, 'treasury')}:</span>
              <span className={`${playerC.economy.treasury < 0 ? 'text-rose-400' : 'text-emerald-400'} font-semibold`}>
                {formatCurrencyAmount(playerC.economy.treasury, playerC, { lang, compact: true })}
              </span>
              <span className={`text-[10px] ${budget.net >= 0 ? 'text-emerald-500' : 'text-rose-400'}`}>
                ({budget.net >= 0 ? '+' : ''}
                {formatCurrencyAmount(budget.net, playerC, { lang, compact: true })}/{lang === 'en' ? 'mo' : 'ay'})
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 whitespace-nowrap">
              <span>{formatUnitRate(playerC.usdRate, playerC.currencyCode, lang)}</span>
              {onOpenCurrencyTable && (
                <button
                  type="button"
                  onClick={onOpenCurrencyTable}
                  className="text-amber-400 hover:text-amber-300 underline font-sans whitespace-nowrap"
                >
                  {t(lang, 'currencyTable')}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center divide-x divide-slate-800/90 rounded-lg bg-slate-900/75 border border-slate-800/80 px-1.5 py-0.5 text-[10px] font-mono-num text-slate-300 whitespace-nowrap shrink-0 backdrop-blur-sm">
            <span className="inline-flex items-center gap-1 pr-2 whitespace-nowrap">
              <span className="text-slate-500 font-sans">{lang === 'en' ? 'Secret' : 'Gizli'}</span>
              <b className="text-amber-400 font-semibold">
                {formatCurrencyAmount(playerC.economy.secretTreasury, playerC, { lang, compact: true })}
              </b>
            </span>
            <span className="inline-flex items-center gap-1 px-2 whitespace-nowrap">
              <span className="text-slate-500 font-sans">{t(lang, 'oil')}</span>
              <b className={playerC.economy.resources.oil <= 0 ? 'text-rose-400' : fuelProfile && fuelProfile.stockRatio < 0.2 ? 'text-amber-300' : 'text-slate-100'}>
                {Math.round(playerC.economy.resources.oil)}
              </b>
              {fuelProfile && (
                <span className="text-[9px] text-slate-500">
                  {fuelProfile.monthsRemaining >= 999 ? '∞' : `${fuelProfile.monthsRemaining}${lang === 'en' ? 'm' : 'a'}`}
                </span>
              )}
              {fuelProfile && (playerC.economy.resources.oil <= 0 || fuelProfile.stockRatio < 0.05) ? (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title={playerC.economy.resources.oil <= 0 ? t(lang, 'noFuel') : t(lang, 'criticalFuel')} />
              ) : fuelProfile && fuelProfile.stockRatio < 0.2 ? (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title={t(lang, 'lowFuel')} />
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1 px-2 whitespace-nowrap">
              <span className="text-slate-500 font-sans">{t(lang, 'gold')}</span>
              <b className="text-amber-200">{playerC.economy.resources.gold}</b>
            </span>
            <span className="inline-flex items-center gap-1 px-2 whitespace-nowrap">
              <span className="text-slate-500 font-sans">{t(lang, 'food')}</span>
              <b className={playerC.economy.resources.food <= 0 ? 'text-rose-400' : 'text-emerald-300'}>{playerC.economy.resources.food}</b>
            </span>
            <span className="inline-flex items-center gap-1 px-2 whitespace-nowrap">
              <span className="text-slate-500 font-sans">{lang === 'en' ? 'Legit' : 'Meşr'}</span>
              <b className={playerC.legitimacy < 32 ? 'text-rose-400' : 'text-sky-300'}>{Math.round(playerC.legitimacy)}%</b>
            </span>
            <span className="inline-flex items-center gap-1 pl-2 whitespace-nowrap">
              <span className="text-slate-500 font-sans">{lang === 'en' ? 'Welf' : 'Refah'}</span>
              <b className="text-amber-300">{Math.round(playerC.stability)}%</b>
            </span>
          </div>
        </div>

        {/* Date, 3 Speed Controls & Utility Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeBattlesList.length > 0 && (
            <button
              onClick={() => {
                if (activeClashBattleId) {
                  onCloseClashBattle();
                } else {
                  const targetBat = myActiveBattles[0] || activeBattlesList[0];
                  onOpenClashBattle(targetBat.id);
                  onFocusProvince(targetBat.provinceId);
                }
              }}
              title="Bölgesel Çatışma Modunu Aç"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold transition ${
                activeClashBattleId
                  ? 'bg-amber-500 border-amber-400 text-slate-950'
                  : 'bg-rose-950/90 border-amber-500/70 text-amber-200 hover:bg-rose-900'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>{t(lang, 'clashMode')} ({activeBattlesList.length})</span>
            </button>
          )}
          {myWars.length > 0 && (
            <button
              onClick={() => onOpenWarScreen(myWars[0].id)}
              title={t(lang, 'warButton')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-950/90 border border-rose-500/70 text-[11px] text-rose-100 hover:bg-rose-900 font-semibold"
            >
              <Swords className="w-3.5 h-3.5 text-rose-400" />
              <span>{t(lang, 'warButton')} ({myWars.length})</span>
              <span className="font-mono-num text-amber-300">
                {myWars[0].warScore > 0 ? `+${myWars[0].warScore}` : myWars[0].warScore}
              </span>
            </button>
          )}
          {state.activeCrisis && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-950/80 border border-rose-600/60 text-[11px] text-rose-200">
              <AlertTriangle className="w-3 h-3" />
              {state.activeCrisis.nameTR}
            </span>
          )}

          <div className="flex items-center bg-slate-900 border border-slate-700 rounded overflow-hidden">
            <span className="px-2.5 py-1 text-xs font-mono-num text-amber-300 border-r border-slate-800">
              {formatGameDate(state)}
            </span>
            <button onClick={() => onSetSpeed(0)} title={t(lang, 'pauseTooltip')} className={`p-1.5 ${state.speed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}>
              <Pause className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onSetSpeed(1)} title={t(lang, 'speed1')} className={`px-2 py-1 text-[11px] font-mono-num ${state.speed === 1 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}>
              1x
            </button>
            <button onClick={() => onSetSpeed(2)} title={t(lang, 'speed2')} className={`px-2 py-1 text-[11px] font-mono-num ${state.speed === 2 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}>
              2x
            </button>
            <button onClick={() => onSetSpeed(3)} title={t(lang, 'speed3')} className={`px-1.5 py-1 text-[11px] font-mono-num flex items-center ${state.speed === 3 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}>
              <FastForward className="w-3 h-3 mr-0.5" />3x
            </button>
          </div>

          <button onClick={onSaveGame} title={t(lang, 'saveGame')} className="p-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-400 hover:bg-slate-800">
            <Save className="w-4 h-4" />
          </button>
          {onOpenNewspaper && (
            <button
              onClick={onOpenNewspaper}
              title={t(lang, 'newspaper')}
              className={`relative p-1.5 rounded bg-slate-900 border hover:bg-slate-800 ${
                myNavalWarnings.length > 0
                  ? 'border-orange-500/70 text-orange-300'
                  : 'border-slate-700 text-amber-200'
              }`}
            >
              <Newspaper className="w-4 h-4" />
              {myNavalWarnings.length > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-orange-400" />
              )}
            </button>
          )}
          {onOpenDecisionHistory && (
            <button onClick={onOpenDecisionHistory} title={t(lang, 'decisionHistoryTitle')} className="p-1.5 rounded bg-slate-900 border border-slate-700 text-sky-300 hover:bg-slate-800">
              <History className="w-4 h-4" />
            </button>
          )}
          <button onClick={onOpenChronicle} title={t(lang, 'chronicle')} className="p-1.5 rounded bg-slate-900 border border-slate-700 text-amber-400 hover:bg-slate-800">
            <ScrollText className="w-4 h-4" />
          </button>
          <button onClick={onOpenGuide} title={t(lang, 'guide')} className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800">
            <HelpCircle className="w-4 h-4" />
          </button>
          {settings && onUpdateSettings && (
            <button
              type="button"
              onClick={() => setShowInGameSettings((v) => !v)}
              title={t(lang, 'settings')}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
          <button onClick={onExitToMenu} title={t(lang, 'mainMenu')} className="p-1.5 rounded bg-slate-900 border border-slate-700 text-rose-400 hover:bg-slate-800">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tutorial Step Banner (18 steps) */}
      {state.tutorialStep >= 0 && state.tutorialStep < TUTORIAL_STEPS.length && (
        <div className="pointer-events-auto mx-auto mt-2 bg-slate-950/95 border border-amber-500/60 rounded-lg px-4 py-2 flex items-center gap-3 text-xs shadow-xl max-w-2xl">
          <span className="text-amber-300 font-medium">
            {(lang === 'en' ? TUTORIAL_STEPS_EN : TUTORIAL_STEPS)[state.tutorialStep]}
          </span>
          <button
            onClick={() =>
              mutate((d) => {
                d.tutorialStep = d.tutorialStep + 1 >= TUTORIAL_STEPS.length ? -1 : d.tutorialStep + 1;
              })
            }
            className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-semibold shrink-0"
          >
            {state.tutorialStep === 17
              ? lang === 'en'
                ? 'Finish'
                : 'Bitir'
              : lang === 'en'
              ? 'Next'
              : 'İleri'}
          </button>
          <button
            onClick={() =>
              mutate((d) => {
                d.tutorialStep = -1;
              })
            }
            className="text-slate-400 hover:text-white shrink-0"
          >
            {lang === 'en' ? 'Skip' : 'Geç'}
          </button>
        </div>
      )}

      {/* Toast Feedback */}
      {feedback && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-40 bg-slate-950/95 border border-emerald-500/60 text-emerald-200 text-xs px-4 py-1.5 rounded shadow-lg">
          {feedback}
        </div>
      )}

      {/* MIDDLE AREA: Left Rail + Drawer + Right Province Inspector */}
      <div className="flex-1 min-h-0 flex justify-between items-stretch gap-3 px-3 py-3 overflow-hidden">
        {/* Left Command Rail + Active Drawer */}
        <div className="pointer-events-auto flex items-start gap-2 h-full min-h-0">
          <nav className="bg-slate-950/95 border border-slate-800 rounded-lg p-1.5 flex flex-col gap-1 max-h-full overflow-y-auto shrink-0">
            {(() => {
              const isStatelessOrgMode = Boolean(state.statelessOrg?.active);
              const incomingAgreementsCount = (state.agreementProposals || []).filter(
                (p) => p.toCountryId === playerC.id
              ).length;
              const activeCouncilCount = (state.worldCouncil?.resolutions || []).filter(
                (r) => r.status === 'voting'
              ).length;
              let orgAlertCount = 0;
              if (isStatelessOrgMode && state.statelessOrg) {
                for (const pid of state.statelessOrg.baseProvinceIds || []) {
                  if (getProvinceRivalFriction(state, pid).hostileGroups.length > 0) orgAlertCount++;
                }
                if ((state.statelessOrg.heat ?? 0) >= 65) orgAlertCount++;
              }
              const items: Array<{
                id: NonNullable<HudTab>;
                icon: React.ComponentType<{ className?: string }>;
                label: string;
                badgeCount?: number;
                accent?: 'purple';
              }> = [
                ...(isStatelessOrgMode
                  ? [
                      {
                        id: 'org_hq' as const,
                        icon: Shield,
                        label:
                          lang === 'en'
                            ? 'Sect / Org Info & Ops'
                            : 'Tarikat / Örgüt Bilgisi',
                        badgeCount: orgAlertCount,
                        accent: 'purple' as const,
                      },
                    ]
                  : []),
                {
                  id: 'economy',
                  icon: Coins,
                  label: isStatelessOrgMode
                    ? lang === 'en'
                      ? 'Funding & Donations'
                      : 'Finans & Bağış'
                    : t(lang, 'tabEconomy'),
                },
                {
                  id: 'politics',
                  icon: Landmark,
                  label: t(lang, 'tabPolitics'),
                  badgeCount: (state.oppositionOrgPacts || []).filter(
                    (p) => p.countryId === playerC.id && p.status === 'due_now'
                  ).length,
                },
                ...(isStatelessOrgMode
                  ? [
                      {
                        id: 'agreements' as const,
                        icon: ScrollText,
                        label: t(lang, 'tabAgreements'),
                        badgeCount: incomingAgreementsCount,
                      },
                    ]
                  : []),
                {
                  id: 'military',
                  icon: Swords,
                  label: state.statelessOrg?.active
                    ? lang === 'en'
                      ? 'Army'
                      : 'Ordu'
                    : t(lang, 'tabMilitary'),
                  badgeCount: state.statelessOrg?.active
                    ? 0
                    : (state.weakStateAidRequests || []).filter((r) => r.status === 'pending').length,
                },
                ...(isStatelessOrgMode
                  ? [
                      {
                        id: 'org_diplomacy' as const,
                        icon: Handshake,
                        label: lang === 'en' ? 'Diplomacy' : 'Diplomasi',
                        accent: 'purple' as const,
                      },
                    ]
                  : []),
                {
                  id: 'diplomacy',
                  icon: Globe,
                  label: t(lang, 'tabDiplomacyCouncil'),
                  badgeCount:
                    activeCouncilCount +
                    (state.pendingLeaderMeetings || []).filter((m) => m.status === 'arrived').length,
                },
                ...(!isStatelessOrgMode
                  ? [
                      {
                        id: 'agreements' as const,
                        icon: Handshake,
                        label: t(lang, 'tabAgreements'),
                        badgeCount: incomingAgreementsCount,
                      },
                    ]
                  : []),
                { id: 'construction', icon: Hammer, label: t(lang, 'tabConstruction') },
                { id: 'research', icon: FlaskConical, label: t(lang, 'tabResearch') },
                { id: 'dynasty', icon: Crown, label: t(lang, 'tabDynasty') },
                {
                  id: 'municipalities',
                  icon: Building2,
                  label: lang === 'en' ? 'Municipalities' : 'Belediyeler',
                },
                {
                  id: 'disasters',
                  icon: Flame,
                  label: t(lang, 'disasterTitle'),
                  badgeCount:
                    (state.pendingAidApprovals || []).length +
                    (state.activeDisasters || []).filter((d) => d.severity >= 60).length,
                },
              ];
              const hiddenInOrgMode = new Set<NonNullable<HudTab>>([
                'politics',
                'diplomacy',
                'construction',
                'municipalities',
                'disasters',
              ]);
              const visibleItems = isStatelessOrgMode
                ? items.filter((it) => !hiddenInOrgMode.has(it.id))
                : items;
              return visibleItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const isPurple = item.accent === 'purple';
                return (
                  <React.Fragment key={item.id}>
                    <button
                      type="button"
                      onClick={() =>
                        measureClick(`Panel:${item.label}`, 'onSetTab', () => onSetTab(active ? null : item.id))
                      }
                      title={item.label}
                      className={`relative p-2 rounded flex items-center justify-center transition shrink-0 ${
                        active
                          ? isPurple
                            ? 'bg-purple-500 text-white'
                            : 'bg-amber-500 text-slate-950'
                          : isPurple
                          ? 'bg-purple-950/60 text-purple-200 hover:bg-purple-900/80 border border-purple-500/40'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.id === 'org_hq' && state.statelessOrg?.canFoundNation ? (
                        <span className="absolute -top-0.5 -left-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-950 animate-pulse" />
                      ) : null}
                      {item.badgeCount && item.badgeCount > 0 ? (
                        <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded bg-rose-600 text-white font-mono-num text-[9px] font-bold flex items-center justify-center leading-none">
                          {item.badgeCount}
                        </span>
                      ) : null}
                    </button>
                    {item.id === 'org_hq' && (
                      <div className="border-t border-slate-800 my-0.5 shrink-0" />
                    )}
                  </React.Fragment>
                );
              });
            })()}
            <div className="border-t border-slate-800 my-0.5 shrink-0" />
            {!state.statelessOrg?.active && (
              <button
                onClick={() =>
                  measureClick('Panel:Uluslararası Ticaret Merkezi', 'setShowTradeCenter', () =>
                    setShowTradeCenter((v) => !v)
                  )
                }
                title="Uluslararası Ticaret Merkezi"
                className={`p-2 rounded flex items-center justify-center transition shrink-0 ${
                  showTradeCenter ? 'bg-amber-500 text-slate-950' : 'text-emerald-300 hover:bg-slate-800'
                }`}
              >
                <Ship className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() =>
                measureClick('Panel:İl & Eyalet İstatistikleri', 'toggleProvStats', () => {
                  const opening = !(provStatsPanelOpen || selectedProv !== null);
                  if (opening) {
                    setProvStatsPanelOpen(true);
                    if (!selectedProv) setProvInspectorTab('list');
                  } else {
                    setProvStatsPanelOpen(false);
                    onSelectProvince(null);
                  }
                })
              }
              title="İl & Eyalet İstatistikleri"
              className={`p-2 rounded flex items-center justify-center transition shrink-0 ${
                provStatsPanelOpen || selectedProv ? 'bg-sky-500 text-slate-950' : 'text-sky-300 hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
            </button>
          </nav>

          {/* Stateless Sect / Organization Info & Ops Drawer */}
          {state.statelessOrg?.active && (activeTab === 'org_hq' || activeTab === 'org_diplomacy') && (
            <StatelessOrgPanel
              state={state}
              lang={lang}
              initialTab={activeTab === 'org_diplomacy' ? 'relations' : 'overview'}
              onUpdateState={onUpdateState}
              onClose={() => onSetTab(null)}
              onFocusProvince={onFocusProvince}
              onOpenFoundModal={() => setFoundNationOpen(true)}
            />
          )}

          {/* Dedicated Left Drawers */}
          {activeTab === 'agreements' && (
            playerC.isOppositionMode ? (
              <aside className="w-[380px] max-w-[90vw] cmd-drawer rounded-xl overflow-hidden text-xs text-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2 text-sky-300 font-bold uppercase tracking-wider text-xs">
                    <Lock className="w-4 h-4" />
                    <span>{lang === 'en' ? 'Opposition Foreign Policy Stance' : 'Muhalefet Dış Politika Duruşu'}</span>
                  </div>
                  <button type="button" onClick={() => onSetTab(null)} className="p-1 rounded hover:bg-slate-800 text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {lang === 'en'
                    ? 'As an opposition party, you cannot sign binding state treaties or military pacts yet. Win the upcoming election to gain diplomatic authority.'
                    : 'Muhalefet partisi olarak henüz devlet adına uluslararası anlaşma veya ittifak imzalayamazsınız. Dış politika yetkisi seçim zaferiyle açılır.'}
                </p>
                <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1.5 text-[10px]">
                  <div className="font-semibold text-amber-300">{lang === 'en' ? 'Opposition Diplomacy Actions' : 'Muhalefet Diplomasi Hamleleri'}</div>
                  <button
                    type="button"
                    onClick={() => mutate((d) => { ensureOppositionCampaign(d.countries[playerC.id], d); return runOppositionCampaignAction(d, playerC.id, 'media_blitz').msg; })}
                    className="w-full py-1.5 rounded bg-sky-900/50 hover:bg-sky-800/60 border border-sky-500/35 text-sky-100 font-semibold"
                  >
                    {lang === 'en' ? 'Publish Foreign Policy Manifesto' : 'Dış Politika Vizyon Belgesi Yayınla'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTab('politics')}
                    className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold"
                  >
                    {lang === 'en' ? 'Go to Election Campaign HQ' : 'Seçim Kampanyası Merkezine Git'}
                  </button>
                </div>
              </aside>
            ) : (
              <AgreementsPanel
                state={state}
                lang={lang}
                showAgreementsOnMap={showAgreementsOnMap}
                onToggleShowOnMap={onToggleAgreementsOnMap}
                onClose={() => onSetTab(null)}
                mutate={mutate}
                onOpenPeace={onOpenPeace}
                onRequestWarModal={onRequestDeclareWar}
              />
            )
          )}
          {activeTab === 'disasters' && (
            <DisastersPanel
              state={state}
              lang={lang}
              onClose={() => onSetTab(null)}
              mutate={mutate}
              onFocusProvince={onFocusProvince}
            />
          )}

          {/* Active Management Drawer */}
          {activeTab && activeTab !== 'agreements' && activeTab !== 'disasters' && activeTab !== 'org_hq' && activeTab !== 'org_diplomacy' && (
            <aside className="w-[436px] max-w-[92vw] max-h-full flex flex-col cmd-drawer rounded-2xl overflow-hidden text-xs text-slate-200">
              <div className="px-4 py-3 cmd-header-bar flex items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/12 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    {activeTab === 'economy' && <Coins className="w-4 h-4" />}
                    {activeTab === 'politics' && <Landmark className="w-4 h-4" />}
                    {activeTab === 'military' && <Swords className="w-4 h-4" />}
                    {activeTab === 'diplomacy' && <Globe className="w-4 h-4" />}
                    {activeTab === 'construction' && <Hammer className="w-4 h-4" />}
                    {activeTab === 'research' && <FlaskConical className="w-4 h-4" />}
                    {activeTab === 'dynasty' && <Crown className="w-4 h-4" />}
                    {activeTab === 'municipalities' && <Building2 className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setDrawerInfoOpen((v) => !v)}
                      className="w-full flex items-center gap-1.5 text-left group"
                      title={lang === 'en' ? 'Show/hide section summary' : 'Açıklamayı aç/kapat'}
                    >
                      <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider truncate">
                        {activeTab === 'economy' &&
                          (state.statelessOrg?.active
                            ? lang === 'en'
                              ? 'Funding & Donations'
                              : 'Finans & Bağış'
                            : lang === 'en'
                            ? 'Economy & Budget'
                            : 'Ekonomi & Bütçe')}
                        {activeTab === 'politics' && (lang === 'en' ? 'Politics, Central Bank & Cabinet' : 'Siyaset, Merkez Bankası & Kabine')}
                        {activeTab === 'military' &&
                          (state.statelessOrg?.active
                            ? lang === 'en'
                              ? 'Army'
                              : 'Ordu'
                            : lang === 'en'
                            ? 'Army, Intel & Frontline'
                            : 'Ordu, İstihbarat & Cephe')}
                        {activeTab === 'diplomacy' && (lang === 'en' ? 'Diplomacy & Straits' : 'Dışişleri & Boğazlar')}
                        {activeTab === 'construction' && (lang === 'en' ? 'City Construction & Renewal' : 'Şehir İnşaat & Dönüşüm')}
                        {activeTab === 'research' && (lang === 'en' ? 'Research' : 'Araştırma')}
                        {activeTab === 'dynasty' && (lang === 'en' ? 'Leader, Marriage & Heirs' : 'Kişi, Evlilik & Varisler')}
                        {activeTab === 'municipalities' && (lang === 'en' ? 'Municipalities' : 'Belediyeler')}
                      </h3>
                      {drawerInfoOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-300 shrink-0" />
                      )}
                    </button>
                    {drawerInfoOpen && (
                      <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                        {activeTab === 'economy' &&
                          (state.statelessOrg?.active
                            ? lang === 'en'
                              ? 'Secret Fund · Member Dues · Charity Drives & Donors'
                              : 'Gizli Kasa · Üye Aidatları & Yardım Kampanyaları'
                            : lang === 'en'
                            ? 'Balance · Tax Policy · Inventory & Exchange'
                            : 'Denge · Vergi Politikası · Envanter & Borsa')}
                        {activeTab === 'politics' && (lang === 'en' ? 'Summary · Cabinet · Central Bank · Social Classes' : 'Özet · Kabine · Merkez Bankası · Toplumsal Sınıflar')}
                        {activeTab === 'military' &&
                          (state.statelessOrg?.active
                            ? lang === 'en'
                              ? 'Light Infantry Units & Center Deployment'
                              : 'Hafif Piyade Birlikleri & Merkez Konuşlanma'
                            : lang === 'en'
                            ? 'Land, Air, Fleet Command & Covert Intelligence'
                            : 'Kara, Hava, Deniz Filoları & Gizli İstihbarat')}
                        {activeTab === 'diplomacy' && (lang === 'en' ? 'Bilateral Ties · Straits & Dams · World Council' : 'İkili İlişkiler · Boğazlar & Barajlar · Dünya Konseyi')}
                        {activeTab === 'construction' && (lang === 'en' ? 'Regional Infrastructure · Inventory Production & Renewal' : 'Bölgesel Altyapı · Envanter Üretimi & Kentsel Dönüşüm')}
                        {activeTab === 'research' && (lang === 'en' ? 'TRL Projects & Leader Development' : 'TRL Projeleri & Lider Gelişimi')}
                        {activeTab === 'dynasty' && (lang === 'en' ? 'Leader Health · Personal Wealth · Family Ties' : 'Lider Sağlığı · Kişisel Servet · Aile İlişkileri')}
                        {activeTab === 'municipalities' && (lang === 'en' ? 'Local Governments · Budget Share & City Funds' : 'Yerel Yönetimler · Bütçe Payı & Şehir Kasaları')}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSetTab(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {/* ECONOMY TAB */}
              {activeTab === 'economy' && (() => {
                if (state.statelessOrg?.active) {
                  return (
                    <StatelessOrgEconomyView
                      state={state}
                      lang={lang}
                      onUpdateState={onUpdateState}
                      onNotify={notify}
                    />
                  );
                }
                if (playerC.isOppositionMode) {
                  const camp = playerC.economy.oppositionCampaign;
                  const daysLeft = Math.max(0, playerC.nextElectionDay - state.day);
                  return (
                    <div className="space-y-3">
                      <div className="p-3 rounded-xl bg-sky-950/40 border border-sky-500/35 space-y-2">
                        <div className="flex items-center gap-2 text-sky-300 font-bold text-xs">
                          <Lock className="w-4 h-4 shrink-0" />
                          <span>{lang === 'en' ? 'Opposition Economic Critique' : 'Muhalefet Ekonomi Eleştirisi & Alternatif Plan'}</span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {lang === 'en'
                            ? 'Taxes, public spending and state budgets belong to the ruling government until you win the election. Use economic reports to gain voter support.'
                            : 'Vergi oranları, bütçe harcamaları ve hazine kontrolü iktidar yetkisindedir. Seçime kadar halkı enflasyon ve yolsuzluk raporlarıyla ikna ederek oy toplayın.'}
                        </p>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 font-mono-num">
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">{lang === 'en' ? 'Inflation' : 'Enflasyon'}</div>
                          <div className={`text-xs font-bold mt-0.5 ${playerC.economy.inflation >= 15 ? 'text-rose-400' : 'text-amber-300'}`}>%{playerC.economy.inflation.toFixed(1)}</div>
                        </div>
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">{lang === 'en' ? 'Tax Rate' : 'Vergi Yükü'}</div>
                          <div className="text-xs font-bold text-slate-100 mt-0.5">%{Math.round(playerC.economy.taxRate)}</div>
                        </div>
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">{lang === 'en' ? 'Election' : 'Seçime'}</div>
                          <div className="text-xs font-bold text-sky-300 mt-0.5">{daysLeft}{lang === 'en' ? 'd' : 'g'}</div>
                        </div>
                      </div>
                      <div className="p-3 cmd-surface space-y-2 text-[10px]">
                        <div className="font-semibold text-amber-300">{lang === 'en' ? 'Opposition Fiscal Actions' : 'Alternatif Ekonomi Eylemleri'}</div>
                        <button
                          type="button"
                          onClick={() => mutate((d) => { ensureOppositionCampaign(d.countries[playerC.id], d); return runOppositionCampaignAction(d, playerC.id, 'audit_expose').msg; })}
                          className="w-full py-2 rounded-lg bg-rose-700/35 hover:bg-rose-700/55 border border-rose-500/40 text-rose-100 font-semibold"
                        >
                          {lang === 'en'
                            ? `Publish Graft & Cost-of-Living Report (${formatCurrencyAmount(300, playerC, { lang })})`
                            : `Enflasyon & Yolsuzluk Raporu Yayınla (${formatCurrencyAmount(300, playerC, { lang })})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => mutate((d) => { ensureOppositionCampaign(d.countries[playerC.id], d); return runOppositionCampaignAction(d, playerC.id, 'fundraise').msg; })}
                          className="w-full py-2 rounded-lg bg-emerald-700/35 hover:bg-emerald-700/55 border border-emerald-500/40 text-emerald-100 font-semibold"
                        >
                          {lang === 'en' ? 'Collect Campaign Donations (+Fund)' : 'Ekonomik Reform İçin Bağış Topla (+Fon)'}
                        </button>
                        <div className="text-[10px] text-slate-400 font-mono-num flex justify-between pt-1 border-t border-slate-800">
                          <span>{lang === 'en' ? 'Party Fund:' : 'Parti Fonu:'} <b className="text-emerald-300">{formatCurrencyAmount(camp?.funds || 0, playerC, { lang })}</b></span>
                          <span>{lang === 'en' ? 'Poll:' : 'Anket:'} <b className="text-amber-300">%{(camp?.pollPct || 25).toFixed(1)}</b></span>
                        </div>
                      </div>
                    </div>
                  );
                }
                const isTr = lang !== 'en';
                const taxBd = getEffectiveTaxBreakdown(playerC);
                const effTaxRate = playerC.economy.taxBreakdown ? computeWeightedTaxRate(taxBd) : playerC.economy.taxRate;
                const taxFx = computeDetailedTaxEffects(taxBd);
                const revTotal = Math.max(1, budget.income);
                const taxShare = Math.round(((budget.breakdown?.taxIncome ?? 0) / revTotal) * 100);
                const bldShare = Math.round(((budget.breakdown?.buildingAndStraitRev ?? 0) / revTotal) * 100);
                const trdShare = Math.max(0, 100 - taxShare - bldShare);
                const expRatio = Math.min(100, Math.round((budget.expense / Math.max(1, budget.income, budget.expense)) * 100));
                const incRatio = Math.min(100, Math.round((budget.income / Math.max(1, budget.income, budget.expense)) * 100));
                const taxSectors: Array<{
                  key: keyof TaxBreakdown;
                  label: string;
                  hint: string;
                  tone: string;
                }> = [
                  {
                    key: 'incomeTax',
                    label: isTr ? 'Gelir Vergisi' : 'Income Tax',
                    hint: taxFx.workerHappinessDelta < 0
                      ? (isTr ? `Halk memnuniyeti ${taxFx.workerHappinessDelta.toFixed(1)}/ay` : `Mood ${taxFx.workerHappinessDelta.toFixed(1)}/mo`)
                      : (isTr ? `Dengeli · +${taxFx.workerHappinessDelta.toFixed(1)}/ay` : `Balanced · +${taxFx.workerHappinessDelta.toFixed(1)}/mo`),
                    tone: taxBd.incomeTax > 30 ? 'text-rose-400' : taxBd.incomeTax > 24 ? 'text-amber-300' : 'text-emerald-400',
                  },
                  {
                    key: 'corporateTax',
                    label: isTr ? 'Kurumlar Vergisi' : 'Corporate Tax',
                    hint: isTr
                      ? `Sanayi verimi %${Math.round(taxFx.corpActivityMult * 100)}`
                      : `Industry output ${Math.round(taxFx.corpActivityMult * 100)}%`,
                    tone: taxBd.corporateTax > 28 ? 'text-rose-400' : taxBd.corporateTax > 22 ? 'text-amber-300' : 'text-emerald-400',
                  },
                  {
                    key: 'vatTax',
                    label: isTr ? 'KDV / Tüketim' : 'VAT / Sales',
                    hint: isTr
                      ? `Enflasyon ${taxFx.vatInflationDelta >= 0 ? '+' : ''}%${taxFx.vatInflationDelta.toFixed(2)}/ay`
                      : `Inflation ${taxFx.vatInflationDelta >= 0 ? '+' : ''}${taxFx.vatInflationDelta.toFixed(2)}%/mo`,
                    tone: taxBd.vatTax > 22 ? 'text-rose-400' : taxBd.vatTax > 18 ? 'text-amber-300' : 'text-sky-300',
                  },
                  {
                    key: 'customsTax',
                    label: isTr ? 'Gümrük / İthalat' : 'Customs / Tariffs',
                    hint: isTr
                      ? `Tarife x${taxFx.customsRevenueBonus.toFixed(2)} · Hacim %${Math.round(taxFx.customsTradeMult * 100)}`
                      : `Tariff x${taxFx.customsRevenueBonus.toFixed(2)} · Vol ${Math.round(taxFx.customsTradeMult * 100)}%`,
                    tone: taxBd.customsTax > 26 ? 'text-amber-300' : 'text-sky-300',
                  },
                  {
                    key: 'wealthTax',
                    label: isTr ? 'Servet & Lüks' : 'Wealth & Luxury',
                    hint: taxFx.wealthStabilityDelta < 0
                      ? (isTr ? `Sermaye tepkisi ${taxFx.wealthStabilityDelta.toFixed(2)}/ay` : `Capital flight ${taxFx.wealthStabilityDelta.toFixed(2)}/mo`)
                      : (isTr ? `İstikrar +${taxFx.wealthStabilityDelta.toFixed(2)}/ay` : `Stability +${taxFx.wealthStabilityDelta.toFixed(2)}/mo`),
                    tone: taxBd.wealthTax > 22 ? 'text-rose-400' : 'text-emerald-400',
                  },
                  {
                    key: 'agriTax',
                    label: isTr ? 'Tarım & Toprak' : 'Agriculture',
                    hint: isTr
                      ? `Gıda verimi %${Math.round(taxFx.agriFoodMult * 100)}`
                      : `Food yield ${Math.round(taxFx.agriFoodMult * 100)}%`,
                    tone: taxBd.agriTax > 20 ? 'text-rose-400' : taxBd.agriTax > 14 ? 'text-amber-300' : 'text-emerald-400',
                  },
                ];

                const canUseStockMarket = Boolean(playerC.isOppositionMode || playerC.isExileMode || playerC.lostElection);
                const econTabs = canUseStockMarket
                  ? ([
                      ['budget', isTr ? 'Bütçe & Vergi' : 'Budget'],
                      ['chains', isTr ? 'Envanter' : 'Inventory'],
                      ['logistics', isTr ? 'Lojistik' : 'Logistics'],
                      ['market', isTr ? 'Borsa' : 'Market'],
                    ] as const)
                  : ([
                      ['budget', isTr ? 'Bütçe & Vergi' : 'Budget'],
                      ['chains', isTr ? 'Envanter' : 'Inventory'],
                      ['logistics', isTr ? 'Lojistik' : 'Logistics'],
                    ] as const);
                const activeEconSubTab = !canUseStockMarket && econSubTab === 'market' ? 'budget' : econSubTab;

                return (
                <div className="space-y-3">
                  {/* Single Crisp Macro KPI Strip (removed duplicate Monthly Net card) */}
                  <div className="cmd-kpi-cell flex items-center justify-between gap-2">
                    <div>
                      <div className="cmd-section-label">{isTr ? 'Enflasyon / Faiz' : 'Inflation / Rate'}</div>
                      <div className="flex items-baseline gap-1.5 mt-0.5 font-mono-num text-sm font-bold">
                        <span className={playerC.economy.inflation > 15 ? 'text-rose-400' : 'text-amber-300'}>%{playerC.economy.inflation}</span>
                        <span className="text-slate-600">/</span>
                        <span className="text-sky-300">%{playerC.economy.interestRate}</span>
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-[10px] text-slate-400">
                        {isTr ? 'Tahsilat' : 'Eff.'}:{' '}
                        <span className={(budget.collectionEfficiencyPct ?? 88) < 65 ? 'text-rose-400' : 'text-emerald-400'}>
                          %{budget.collectionEfficiencyPct ?? 88}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-rose-300 mt-0.5">
                        {isTr ? 'Borç' : 'Debt'}: {formatCurrencyAmount(playerC.economy.debt, playerC, { lang, compact: true })}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowTradeCenter(true)}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/45 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition"
                  >
                    <Ship className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{isTr ? 'Uluslararası Ticaret Merkezini Aç (8 Modül)' : 'Open Trade Center (8 Modules)'}</span>
                  </button>

                  {/* Economy Sub-Tabs (Borsa visible only in opposition/exile/after losing election) */}
                  <div className={`cmd-subtabs grid gap-1 text-[10px] ${canUseStockMarket ? 'grid-cols-4' : 'grid-cols-3'}`}>
                    {econTabs.map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setEconSubTab(id)}
                        className={`cmd-tab-btn py-1.5 px-1.5 shrink-0 ${
                          activeEconSubTab === id ? 'cmd-tab-active' : 'cmd-tab-idle'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {econSubTab === 'budget' && (
                    <div className="space-y-2.5">
                      {/* Crisp 3-Section Budget Switcher (replaces sprawling vertical scroll) */}
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950/80 border border-slate-800/90 text-[10px]">
                        {([
                          ['overview', isTr ? 'Özet' : 'Summary'],
                          ['tax', isTr ? 'Vergi (6)' : 'Taxes (6)'],
                          ['spending', isTr ? 'Harcama & Faiz' : 'Spend & Rate'],
                        ] as const).map(([sid, sLbl]) => (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => setBudgetSection(sid)}
                            className={`py-1.5 px-1 rounded-md font-semibold whitespace-nowrap shrink-0 transition ${
                              budgetSection === sid
                                ? 'bg-slate-800 text-amber-300 border border-amber-500/35'
                                : 'text-slate-400 hover:text-slate-200 border border-transparent'
                            }`}
                          >
                            {sLbl}
                          </button>
                        ))}
                      </div>

                      {budgetSection === 'overview' && (
                        <div className="space-y-2.5">
                          {/* Visual Income vs Expense Breakdown Card */}
                          <div className="p-3 cmd-surface space-y-2.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-slate-200">{isTr ? 'Gelir / Gider Dengesi' : 'Cashflow Balance'}</span>
                              <span className="text-[10px] font-mono-num text-slate-400">
                                {isTr ? 'Vergi' : 'Tax'} %{taxShare} · {isTr ? 'Bina' : 'Bld'} %{bldShare} · {isTr ? 'Tic.' : 'Trd'} %{trdShare}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2 text-[10px] font-mono-num">
                                <span className="w-10 text-emerald-400 shrink-0">{isTr ? 'Gelir' : 'In'}</span>
                                <div className="flex-1 h-2 rounded-full bg-slate-950 overflow-hidden flex">
                                  <div className="h-full bg-emerald-500" style={{ width: `${Math.round((incRatio * taxShare) / 100)}%` }} />
                                  <div className="h-full bg-sky-500" style={{ width: `${Math.round((incRatio * bldShare) / 100)}%` }} />
                                  <div className="h-full bg-amber-400" style={{ width: `${Math.round((incRatio * trdShare) / 100)}%` }} />
                                </div>
                                <span className="w-24 text-right text-emerald-400 shrink-0">+{formatCurrencyAmount(budget.income, playerC, { lang, compact: true })}</span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] font-mono-num">
                                <span className="w-10 text-rose-400 shrink-0">{isTr ? 'Gider' : 'Out'}</span>
                                <div className="flex-1 h-2 rounded-full bg-slate-950 overflow-hidden">
                                  <div className="h-full bg-rose-500/85" style={{ width: `${expRatio}%` }} />
                                </div>
                                <span className="w-24 text-right text-rose-300 shrink-0">-{formatCurrencyAmount(budget.expense, playerC, { lang, compact: true })}</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[11px] font-mono-num pt-1.5 border-t border-slate-800/80">
                              <span className="text-slate-300 font-sans font-semibold">{isTr ? 'Aylık Net Bütçe' : 'Monthly Net'}</span>
                              <span className={`font-bold ${budget.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {budget.net >= 0 ? '+' : '-'}{formatCurrencyAmount(Math.abs(budget.net), playerC, { lang })}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1.5 border-t border-slate-800/80 font-mono-num text-[10px]">
                              <div className="flex justify-between gap-1">
                                <span className="text-slate-400">{isTr ? 'Vergiler' : 'Taxes'}</span>
                                <span className="text-emerald-400">+{formatCurrencyAmount(budget.breakdown?.taxIncome ?? 0, playerC, { lang, compact: true })}</span>
                              </div>
                              <div className="flex justify-between gap-1">
                                <span className="text-slate-400">{isTr ? 'Personel' : 'Personnel'}</span>
                                <span className="text-rose-300">-{formatCurrencyAmount(budget.breakdown?.personnelCost ?? 0, playerC, { lang, compact: true })}</span>
                              </div>
                              <div className="flex justify-between gap-1">
                                <span className="text-slate-400">{isTr ? 'Bina / Boğaz' : 'Bld / Strait'}</span>
                                <span className="text-sky-300">+{formatCurrencyAmount(budget.breakdown?.buildingAndStraitRev ?? 0, playerC, { lang, compact: true })}</span>
                              </div>
                              <div className="flex justify-between gap-1">
                                <span className="text-slate-400">{isTr ? 'Ordu & Yakıt' : 'Mil & Fuel'}</span>
                                <span className="text-rose-300">-{formatCurrencyAmount((budget.breakdown?.milCost ?? 0) + (budget.breakdown?.fuelCost ?? 0), playerC, { lang, compact: true })}</span>
                              </div>
                              <div className="flex justify-between gap-1">
                                <span className="text-slate-400">{isTr ? 'Tic. / Borsa' : 'Trade / Div'}</span>
                                <span className="text-amber-300">+{formatCurrencyAmount(budget.breakdown?.tradeIncome ?? 0, playerC, { lang, compact: true })}</span>
                              </div>
                              <div className="flex justify-between gap-1">
                                <span className="text-slate-400">{isTr ? 'Kamu & Bakım' : 'State & Upkeep'}</span>
                                <span className="text-rose-300">-{formatCurrencyAmount((budget.breakdown?.stateSpendingCost ?? 0) + (budget.breakdown?.buildingUpkeep ?? 0) + (budget.breakdown?.interestAndVetCost ?? 0), playerC, { lang, compact: true })}</span>
                              </div>
                            </div>
                            {(budget.breakdown?.armedGroupDragCost || 0) > 0 && (
                              <div className="flex justify-between text-[10px] font-mono-num pt-1 border-t border-rose-900/50 text-rose-300">
                                <span>{isTr ? 'Silahlı Örgüt Kaybı' : 'Armed Group Drag'}</span>
                                <span>-{formatCurrencyAmount(budget.breakdown?.armedGroupDragCost || 0, playerC, { lang, compact: true })}</span>
                              </div>
                            )}

                            {/* Collapsible Detailed Income & Expense Breakdown */}
                            <div className="pt-1.5 border-t border-slate-800/80">
                              <button
                                type="button"
                                onClick={() => setBudgetDetailsOpen((v) => !v)}
                                className="w-full flex items-center justify-between py-1 px-2 rounded-lg bg-slate-950/75 hover:bg-slate-800/75 border border-slate-800 text-[10px] font-semibold text-amber-300 transition"
                              >
                                <span>{isTr ? 'Detaylı Gelir & Gider Dökümü' : 'Detailed Income & Expense Breakdown'}</span>
                                {budgetDetailsOpen ? (
                                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                                )}
                              </button>
                              {budgetDetailsOpen && (() => {
                                const bd = (budget.breakdown || {}) as Record<string, number | undefined>;
                                return (
                                <div className="mt-2 p-2.5 rounded-lg bg-slate-950/90 border border-slate-800/90 space-y-2.5 text-[10px] font-mono-num">
                                  {/* Income Details */}
                                  <div className="space-y-1">
                                    <div className="font-sans text-[9.5px] uppercase tracking-wider font-bold text-emerald-400">
                                      {isTr ? 'Gelir Kalemleri' : 'Revenue Items'}
                                    </div>
                                    {[
                                      [isTr ? 'Taban Vergi Geliri' : 'Base Tax Revenue', bd.baseTaxOnly ?? bd.taxIncome ?? 0],
                                      [isTr ? 'Belediye & Nüfus Artış Katkısı' : 'Municipality & Pop Growth Bonus', bd.muniPopBonusIncome ?? 0],
                                      [isTr ? 'Tesis & Bina Gelirleri' : 'Facility & Building Revenue', bd.buildingRevOnly ?? bd.buildingAndStraitRev ?? 0],
                                      [isTr ? 'Boğaz & Geçiş Gelirleri' : 'Strait & Transit Tolls', bd.straitTollRevOnly ?? 0],
                                      [isTr ? 'Gümrük & Kanal Ticareti' : 'Customs & Canal Revenue', bd.tariffAndCanalIncome ?? 0],
                                      [isTr ? 'Borsa Temettü & Sanayi Zinciri' : 'Dividends & Industrial Chains', bd.stockAndChainIncome ?? 0],
                                      [isTr ? 'Savunma / Silah İhracatı' : 'Arms Export Revenue', bd.armsExportIncome ?? 0],
                                    ].map(([lbl, val]) => (
                                      <div key={String(lbl)} className="flex items-center justify-between gap-2 text-slate-300">
                                        <span className="font-sans truncate">{lbl}</span>
                                        <span className="text-emerald-300 shrink-0">
                                          +{formatCurrencyAmount(Number(val || 0), playerC, { lang })}
                                        </span>
                                      </div>
                                    ))}
                                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80 font-bold text-emerald-400">
                                      <span className="font-sans">{isTr ? 'Toplam Aylık Gelir' : 'Total Monthly Revenue'}</span>
                                      <span>+{formatCurrencyAmount(budget.income, playerC, { lang })}</span>
                                    </div>
                                  </div>

                                  {/* Expense Details */}
                                  <div className="space-y-1 pt-1.5 border-t border-slate-800/80">
                                    <div className="font-sans text-[9.5px] uppercase tracking-wider font-bold text-rose-400">
                                      {isTr ? 'Gider Kalemleri' : 'Expense Items'}
                                    </div>
                                    {[
                                      [isTr ? 'Personel & Subay Maaşları' : 'Personnel & Officer Payroll', bd.personnelCost ?? 0],
                                      [isTr ? 'Askerî Bakım & Teçhizat' : 'Military Upkeep & Gear', bd.milCost ?? 0],
                                      [isTr ? 'Yakıt & Lojistik Maliyeti' : 'Fuel & Logistics Cost', bd.fuelCost ?? 0],
                                      [isTr ? 'Bina & Altyapı Bakımı' : 'Building Maintenance', bd.buildingUpkeep ?? 0],
                                      [isTr ? 'Refah & Kamu Sübvansiyonu' : 'Welfare & Subsidies', bd.welfareCost ?? 0],
                                      [isTr ? 'Bilim & AR-GE Bütçesi' : 'Research & R&D Budget', bd.researchCost ?? 0],
                                      [isTr ? 'İstihbarat Operasyon Bütçesi' : 'Intelligence Budget', bd.intelCost ?? 0],
                                      [isTr ? 'Medya & İletişim Kontrolü' : 'Media & Communications', bd.mediaCost ?? 0],
                                      [isTr ? 'Borç Faiz Ödemeleri' : 'Debt Interest Payments', bd.interestPayment ?? 0],
                                      [isTr ? 'Gazi & Emekli Aylıkları' : 'Veteran Pensions', bd.veteranCost ?? 0],
                                    ].map(([lbl, val]) => (
                                      <div key={String(lbl)} className="flex items-center justify-between gap-2 text-slate-300">
                                        <span className="font-sans truncate">{lbl}</span>
                                        <span className="text-rose-300 shrink-0">
                                          -{formatCurrencyAmount(Number(val || 0), playerC, { lang })}
                                        </span>
                                      </div>
                                    ))}
                                    {(budget.breakdown?.armedGroupDragCost || 0) > 0 && (
                                      <div className="flex items-center justify-between gap-2 text-rose-300">
                                        <span className="font-sans truncate">{isTr ? 'Silahlı Örgüt Kaybı (Gelir Erozyonu)' : 'Armed Group Revenue Loss'}</span>
                                        <span className="shrink-0">-{formatCurrencyAmount(budget.breakdown?.armedGroupDragCost || 0, playerC, { lang })}</span>
                                      </div>
                                    )}
                                    <div className="flex items-center justify-between gap-2 text-sky-300/90">
                                      <span className="font-sans truncate">
                                        {isTr
                                          ? `Belediye Payı (%${playerC.economy.municipalBudgetPct ?? 10} transfer)`
                                          : `Municipal Share (${playerC.economy.municipalBudgetPct ?? 10}% transfer)`}
                                      </span>
                                      <span className="shrink-0">
                                        -{formatCurrencyAmount(Math.round(Math.max(0, (playerC.economy.monthlyIncome || budget.income) * ((playerC.economy.municipalBudgetPct ?? 10) / 100))), playerC, { lang })}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80 font-bold text-rose-400">
                                      <span className="font-sans">{isTr ? 'Toplam Aylık Gider' : 'Total Monthly Expense'}</span>
                                      <span>-{formatCurrencyAmount(budget.expense, playerC, { lang })}</span>
                                    </div>
                                  </div>

                                  <div className={`flex items-center justify-between gap-2 pt-1.5 border-t border-slate-700 font-bold ${budget.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    <span className="font-sans">{isTr ? 'Net Bütçe Farkı' : 'Net Budget Balance'}</span>
                                    <span>
                                      {budget.net >= 0 ? '+' : '-'}{formatCurrencyAmount(Math.abs(budget.net), playerC, { lang })}
                                    </span>
                                  </div>
                                </div>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Monetary Policy Shortcut (moved to Central Bank) */}
                          <div className="p-2.5 cmd-surface flex items-center justify-between gap-2 text-[11px]">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-200">
                                {isTr ? 'Para Basma, Kredi & Borç Yönetimi' : 'Money Printing, Loans & Debt'}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {isTr ? 'Tüm para politikası işlemleri Merkez Bankası panelindedir.' : 'Managed inside the Central Bank panel.'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onSetTab('politics');
                                setPoliticsSubTab('central_bank');
                                setCbSubTab('borrowing');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[10px] whitespace-nowrap shrink-0 transition"
                            >
                              {isTr ? 'Merkez Bankası' : 'Central Bank'}
                            </button>
                          </div>

                          {/* Ask Economic Advisor */}
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={() => setAdvisorOpen(!advisorOpen)}
                              className="w-full py-2 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-200 font-semibold text-xs hover:bg-blue-600/30 transition"
                            >
                              {isTr ? 'Ekonomi Danışmanına Sor' : 'Consult Economic Advisor'}
                            </button>
                            {advisor && (
                              <div className="p-3 cmd-surface space-y-2">
                                <div className={`text-xs font-semibold ${advisor.statusColor === 'rose' ? 'text-rose-400' : advisor.statusColor === 'amber' ? 'text-amber-300' : 'text-emerald-400'}`}>
                                  {advisor.headline}
                                </div>
                                {advisor.recommendations.map((rec) => (
                                  <button
                                    key={rec.id}
                                    type="button"
                                    onClick={() =>
                                      mutate((d) => {
                                        rec.apply(d);
                                        return isTr ? `Uygulandı: ${rec.label}` : `Applied: ${rec.label}`;
                                      })
                                    }
                                    className="w-full text-left p-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 transition"
                                  >
                                    <div className="text-slate-100 text-[11px] font-medium">{rec.label}</div>
                                    <div className="text-[10px] text-emerald-400">{rec.impact}</div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {budgetSection === 'tax' && (
                        <div className="p-3 cmd-surface space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-amber-300">
                                {isTr ? '6 Sektörlü Vergi Politikası' : '6-Sector Tax Policy'}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono-num">
                                {isTr
                                  ? `Ort. %${effTaxRate} · Tahsilat %${budget.collectionEfficiencyPct ?? 88} · Kaçak %${budget.taxEvasionPct ?? 12}`
                                  : `Avg ${effTaxRate}% · Coll. ${budget.collectionEfficiencyPct ?? 88}% · Evade ${budget.taxEvasionPct ?? 12}%`}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {([
                                [isTr ? 'Düşük' : 'Low', { incomeTax: 14, corporateTax: 12, vatTax: 10, customsTax: 8, wealthTax: 6, agriTax: 6 }],
                                [isTr ? 'Dengeli' : 'Bal.', { incomeTax: 22, corporateTax: 20, vatTax: 18, customsTax: 12, wealthTax: 10, agriTax: 10 }],
                                [isTr ? 'Yüksek' : 'High', { incomeTax: 32, corporateTax: 28, vatTax: 24, customsTax: 20, wealthTax: 20, agriTax: 16 }],
                              ] as const).map(([lbl, preset]) => (
                                <button
                                  key={lbl}
                                  type="button"
                                  disabled={playerC.isOppositionMode}
                                  onClick={() => mutate((d) => {
                                    const tc = d.countries[playerC.id];
                                    if (!tc) return;
                                    tc.economy.taxBreakdown = { ...preset };
                                    tc.economy.taxRate = computeWeightedTaxRate(tc.economy.taxBreakdown);
                                  })}
                                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[9px] font-semibold text-slate-200 whitespace-nowrap shrink-0 disabled:opacity-50"
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Laffer Collection Bar */}
                          <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden flex">
                            <div
                              className={`h-full transition-all ${(budget.collectionEfficiencyPct ?? 88) < 65 ? 'bg-rose-500' : (budget.collectionEfficiencyPct ?? 88) < 82 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                              style={{ width: `${Math.max(5, Math.min(100, budget.collectionEfficiencyPct ?? 88))}%` }}
                            />
                            <div
                              className="h-full bg-rose-900/70"
                              style={{ width: `${Math.max(0, Math.min(95, budget.taxEvasionPct ?? 12))}%` }}
                            />
                          </div>

                          {/* Compact 2-Column Sector Sliders */}
                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            {taxSectors.map((sec) => {
                              const lim = TAX_SECTOR_LIMITS[sec.key];
                              const val = taxBd[sec.key];
                              return (
                                <div key={sec.key} className="p-2 rounded-lg bg-slate-950/80 border border-slate-800/80 space-y-1">
                                  <div className="flex items-center justify-between text-[10px] gap-1">
                                    <span className="font-medium text-slate-200 truncate">{sec.label}</span>
                                    <span className={`font-mono-num font-bold shrink-0 ${sec.tone}`}>%{val}</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={lim.min}
                                    max={lim.max}
                                    disabled={playerC.isOppositionMode}
                                    value={val}
                                    onChange={(e) => mutate((d) => {
                                      const tc = d.countries[playerC.id];
                                      if (tc) setCountryTaxSector(tc, sec.key, Number(e.target.value));
                                    })}
                                    className="w-full accent-amber-500 h-1.5"
                                  />
                                  <div className="text-[9px] text-slate-400 truncate">{sec.hint}</div>
                                </div>
                              );
                            })}
                          </div>

                          {effTaxRate > 34 && (
                            <div className="text-[10px] text-amber-300/95 leading-snug bg-amber-500/10 border border-amber-500/25 rounded-lg p-2">
                              {isTr
                                ? 'Yüksek vergi Laffer eğrisi gereği kayıt dışılığı büyütür ve enflasyonu artırır.'
                                : 'High effective taxes raise evasion and cost-push inflation along the Laffer curve.'}
                            </div>
                          )}
                        </div>
                      )}

                      {budgetSection === 'spending' && (
                        <div className="p-3 cmd-surface space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-200">{isTr ? 'Politika Faizi' : 'Policy Interest Rate'}</span>
                            <span className="font-mono-num font-bold text-sky-300">%{playerC.economy.interestRate}</span>
                          </div>
                          <input
                            type="range"
                            min={2}
                            max={40}
                            step={0.5}
                            disabled={playerC.isOppositionMode}
                            value={playerC.economy.interestRate}
                            onChange={(e) => mutate((d) => { d.countries[playerC.id].economy.interestRate = Number(e.target.value); })}
                            className="w-full accent-sky-500 h-1.5"
                          />
                          <div className="border-t border-slate-800 pt-2 space-y-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              {isTr ? 'Kamu Harcama Dağılımı' : 'Public Spending Mix'}
                            </div>
                            {(['military', 'welfare', 'research', 'intel', 'media'] as const).map((sk) => (
                              <div key={sk}>
                                <div className="flex justify-between text-[11px] text-slate-300">
                                  <span>
                                    {sk === 'military' ? (isTr ? 'Savunma' : 'Defense')
                                      : sk === 'welfare' ? (isTr ? 'Halk Refahı' : 'Welfare')
                                      : sk === 'research' ? (isTr ? 'Araştırma & Ar-Ge' : 'Research & R&D')
                                      : sk === 'intel' ? (isTr ? 'İstihbarat & Denetim' : 'Intel & Audit')
                                      : (isTr ? 'Medya & İletişim' : 'Media & Comms')}
                                  </span>
                                  <span className="font-mono-num text-slate-200">%{playerC.economy.spending[sk]}</span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={playerC.economy.spending[sk]}
                                  onChange={(e) => mutate((d) => { d.countries[playerC.id].economy.spending[sk] = Number(e.target.value); })}
                                  className="w-full accent-blue-500 h-1.5"
                                />
                              </div>
                            ))}

                            {/* Military Pay Rate Slider (Morale & Coup Risk) */}
                            {(() => {
                              const curPay = playerC.economy.militaryPayRate ?? 100;
                              const curCoupRisk = Math.round(playerC.economy.coupRisk ?? 5);
                              const peakPay = Math.round(playerC.economy.peakMilitaryPayRate ?? 100);
                              return (
                                <div className="pt-2.5 mt-1 border-t border-slate-800 space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-semibold text-amber-300">
                                      {isTr ? 'Asker Maaş Katsayısı' : 'Military Pay Rate'}
                                    </span>
                                    <span className={`font-mono-num font-bold ${curPay >= 115 ? 'text-emerald-400' : curPay < 90 ? 'text-rose-400' : 'text-slate-100'}`}>
                                      %{curPay}
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={50}
                                    max={200}
                                    step={5}
                                    disabled={playerC.isOppositionMode}
                                    value={curPay}
                                    onChange={(e) =>
                                      mutate((d) => {
                                        ensureMilitaryPayDefaults(d.countries[playerC.id]);
                                        return setMilitaryPayRate(d, playerC.id, Number(e.target.value)).msg;
                                      })
                                    }
                                    className="w-full accent-amber-500 h-1.5"
                                  />
                                  <div className="flex items-center justify-between text-[10px] font-mono-num">
                                    <span className="text-slate-400">
                                      {isTr ? `Zirve: %${peakPay} · Yüksek maaş moral artırır` : `Peak: ${peakPay}% · Higher pay boosts morale`}
                                    </span>
                                    <span className={`font-bold ${curCoupRisk >= 60 ? 'text-rose-400' : curCoupRisk >= 30 ? 'text-amber-300' : 'text-emerald-400'}`}>
                                      {isTr ? `Darbe Riski %${curCoupRisk}` : `Coup ${curCoupRisk}%`}
                                    </span>
                                  </div>
                                  {(curPay < peakPay - 20 || curCoupRisk >= 50) && (
                                    <div className="text-[10px] text-rose-300 bg-rose-950/50 border border-rose-500/35 rounded p-1.5 leading-snug">
                                      {isTr
                                        ? 'Maaşları zirveden sert düşürmek (özellikle savaşta) ordu moralini çökertir ve darbe riskini yükseltir!'
                                        : 'Slashing pay below peak (especially at war) crushes morale and raises coup risk!'}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>

                          {/* Moved from Construction: Automatic Municipal Budget Share */}
                          {!playerC.isOppositionMode && (() => {
                            const muniBudgetPct = playerC.economy.municipalBudgetPct ?? 12;
                            return (
                              <div className="pt-2.5 mt-1 border-t border-slate-800 space-y-1.5 text-[10px]">
                                <div className="flex justify-between items-center text-slate-200">
                                  <span className="font-semibold text-sky-300">
                                    {isTr ? 'Belediye Yönetimi & Bütçe Payı' : 'Municipal Governance Budget Share'}
                                  </span>
                                  <b className="font-mono-num text-emerald-300">%{muniBudgetPct}</b>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={35}
                                  step={1}
                                  value={muniBudgetPct}
                                  onChange={(e) => mutate((d) => setMunicipalBudgetPct(d, playerC.id, Number(e.target.value)).msg)}
                                  className="w-full accent-sky-400 h-1.5"
                                />
                                <div className="text-[9px] text-slate-400">
                                  {isTr
                                    ? 'Belediyeler bu pay ile sivil/yerel yatırımları otomatik inşa eder.'
                                    : 'Municipalities automatically build civic projects from this budget share.'}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Moved from Politics: Corruption & Anti-Graft Units */}
                          {!playerC.isOppositionMode && (() => {
                            const corrVal = Math.round(playerC.economy.corruptionIndex ?? 36);
                            const activeUnits = playerC.economy.antiCorruptionUnits || [];
                            const antiBudget = playerC.economy.antiCorruptionBudget || 0;
                            return (
                              <div className="pt-2.5 mt-1 border-t border-slate-800 space-y-2 text-[10px]">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-100 text-[11px]">
                                    {isTr ? 'Yolsuzluk & Mücadele Birimleri' : 'Corruption & Anti-Graft Units'}
                                  </span>
                                  <span className={`font-mono-num font-bold text-xs ${corrVal >= 60 ? 'text-rose-400' : corrVal >= 35 ? 'text-amber-300' : 'text-emerald-400'}`}>
                                    %{corrVal}
                                  </span>
                                </div>
                                <div className="h-1.5 rounded bg-slate-900 overflow-hidden">
                                  <div className={`h-full transition-all ${corrVal >= 60 ? 'bg-rose-500' : corrVal >= 35 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${corrVal}%` }} />
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-400">
                                    {isTr ? 'Aylık Denetim' : 'Monthly Audit'}: <b className="font-mono-num text-sky-300">{formatCurrencyAmount(antiBudget, playerC, { lang, compact: true })}</b>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => mutate((d) => runAntiCorruptionCrackdown(d, playerC.id, 1500).msg)}
                                    className="px-2 py-1 rounded bg-rose-600/30 hover:bg-rose-600/50 border border-rose-500/40 text-rose-100 font-semibold whitespace-nowrap"
                                  >
                                    {isTr ? `Operasyon (${formatCurrencyAmount(1500, playerC, { lang, compact: true })})` : `Raid (${formatCurrencyAmount(1500, playerC, { lang, compact: true })})`}
                                  </button>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={2500}
                                  step={50}
                                  value={antiBudget}
                                  onChange={(e) =>
                                    mutate((d) => {
                                      ensureCorruptionDefaults(d.countries[playerC.id]);
                                      return setAntiCorruptionBudget(d, playerC.id, Number(e.target.value)).msg;
                                    })
                                  }
                                  className="w-full accent-emerald-500 h-1"
                                />
                                <div className="grid grid-cols-1 gap-1 max-h-32 overflow-y-auto">
                                  {ANTI_CORRUPTION_MEASURES.map((m) => {
                                    const on = activeUnits.includes(m.id);
                                    return (
                                      <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => mutate((d) => toggleAntiCorruptionMeasure(d, playerC.id, m.id).msg)}
                                        className={`p-1.5 rounded border text-left flex items-center justify-between gap-2 transition ${
                                          on
                                            ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-100'
                                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                                        }`}
                                      >
                                        <span className="truncate font-semibold">{isTr ? m.labelTR : m.labelEN}</span>
                                        <span className="font-mono-num shrink-0 text-[9px]">
                                          {on
                                            ? isTr ? `AÇIK (-${m.corruptionDropPerMonth}/ay)` : `ON (-${m.corruptionDropPerMonth}/mo)`
                                            : formatCurrencyAmount(m.setupCost, playerC, { lang, compact: true })}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Moved from Research: R&D Budget Allocation */}
                          {!playerC.isOppositionMode && (() => {
                            const rs = playerC.researchSystem || ensureCountryResearchSystem(state, playerC);
                            const yr = Number(formatGameDate(state).match(/\d{4}/)?.[0] || 2026);
                            return (
                              <div className="pt-2.5 mt-1 border-t border-slate-800 space-y-1.5 text-[10px]">
                                <div className="font-semibold text-amber-300 text-[11px]">
                                  {isTr ? 'Ar-Ge Bütçe Dağılımı' : 'R&D Budget Allocation'}
                                </div>
                                {([
                                  { key: 'generalScience', labelTR: 'Genel Bilim Bütçesi', labelEN: 'General Science' },
                                  { key: 'militaryRd', labelTR: 'Askeri Ar-Ge', labelEN: 'Military R&D' },
                                  { key: 'civilIndustry', labelTR: 'Sivil Sanayi Ar-Ge', labelEN: 'Civil Industry R&D' },
                                  { key: 'healthResearch', labelTR: 'Sağlık & Biyo Araştırma', labelEN: 'Health & Biotech' },
                                  { key: 'spaceTech', labelTR: 'Uzay & Uydu Ar-Ge', labelEN: 'Space & Satellite R&D' },
                                  { key: 'universityEdu', labelTR: 'Üniversite Eğitimi', labelEN: 'University Education' },
                                ] as const).map((item) => (
                                  <div key={item.key} className="space-y-0.5">
                                    <div className="flex justify-between text-slate-300">
                                      <span>{isTr ? item.labelTR : item.labelEN}</span>
                                      <span className="font-mono-num text-amber-300">%{rs.budgetMix[item.key]}</span>
                                    </div>
                                    <input
                                      type="range"
                                      min={0}
                                      max={60}
                                      value={rs.budgetMix[item.key]}
                                      onChange={(e) => {
                                        const val = Number(e.target.value);
                                        mutate((d) => updateResearchBudgetMix(d, playerC.id, { [item.key]: val }).msg);
                                      }}
                                      className="w-full accent-amber-400 h-1"
                                    />
                                  </div>
                                ))}
                                {yr >= 2022 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutate((d) =>
                                        updateResearchBudgetMix(d, playerC.id, { aiComputeRental: !rs.budgetMix.aiComputeRental }).msg
                                      )
                                    }
                                    className={`w-full py-1.5 rounded border font-semibold whitespace-nowrap shrink-0 ${
                                      rs.budgetMix.aiComputeRental
                                        ? 'bg-sky-600/30 border-sky-400 text-sky-200'
                                        : 'bg-slate-950 border-slate-700 text-slate-300'
                                    }`}
                                  >
                                    {rs.budgetMix.aiComputeRental
                                      ? isTr
                                        ? `AI Bulutu Aktif (-${formatCurrencyAmount(1400, playerC, { lang, compact: true })}/ay · +5.5 AP)`
                                        : `AI Compute Active (-${formatCurrencyAmount(1400, playerC, { lang, compact: true })}/mo · +5.5 AP)`
                                      : isTr
                                      ? `AI Bulutu Kirala (-${formatCurrencyAmount(1400, playerC, { lang, compact: true })}/ay · +5.5 AP)`
                                      : `Rent AI Compute (-${formatCurrencyAmount(1400, playerC, { lang, compact: true })}/mo · +5.5 AP)`}
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* Shortcut to dedicated Agreements Menu */}
                      <div className="p-2.5 cmd-surface flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-slate-200">
                            {isTr ? 'Uluslararası Ticaret & Anlaşmalar' : 'Trade, Barter & Treaties'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isTr ? 'İthalat, ihracat, takas ve transit anlaşmaları Anlaşmalar panelinde yönetilir.' : 'Manage imports, exports, barter, and transit agreements.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSetTab('agreements')}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] whitespace-nowrap shrink-0 transition"
                        >
                          {isTr ? "Anlaşmalar'a Git" : 'Agreements'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Economy Sub-Tab 2: Inventory & Continuous Factory Production */}
                  {activeEconSubTab === 'chains' && (() => {
                    const ch = {
                      steel: 0,
                      machinery: 0,
                      fuel: 0,
                      chips: 0,
                      processedFood: 0,
                      armorHardware: 0,
                      infantryGear: 0,
                      ...(playerC.economy.industrialChains || {}),
                    };
                    const flow = playerC.economy.industrialChainFlow || {};
                    const eSup = playerC.economy.electricitySupply ?? 100;
                    const eDem = playerC.economy.electricityDemand ?? 60;
                    const gsh = state.globalSupplyHealth || { chips: 90, oil: 90, food: 90, steel: 90, machinery: 90 };
                    const specLabels: Record<string, string> = {
                      chips: isTr ? 'Yarı İletken & Çip' : 'Semiconductors',
                      oil: isTr ? 'Ham Petrol & Enerji' : 'Crude Oil & Energy',
                      food: isTr ? 'Tarım & Tahıl' : 'Agriculture',
                      steel: isTr ? 'Demir-Çelik' : 'Iron & Steel',
                      machinery: isTr ? 'Ağır Makine' : 'Heavy Machinery',
                    };
                    const invRows: Array<{
                      key: keyof typeof ch;
                      labelTR: string;
                      labelEN: string;
                      factoryTR: string;
                      factoryEN: string;
                      color: string;
                    }> = [
                      { key: 'steel', labelTR: 'Çelik', labelEN: 'Steel', factoryTR: 'Çelik Fab.', factoryEN: 'Steel Mill', color: 'text-slate-100' },
                      { key: 'armorHardware', labelTR: 'Zırh & Tank', labelEN: 'Armor & Tanks', factoryTR: 'Tank Fab.', factoryEN: 'Armor Plant', color: 'text-amber-300' },
                      { key: 'chips', labelTR: 'Mikroçip', labelEN: 'Microchips', factoryTR: 'Çip Fab.', factoryEN: 'Chip Fab', color: 'text-cyan-300' },
                      { key: 'machinery', labelTR: 'Makineler', labelEN: 'Machinery', factoryTR: 'Makine Fab.', factoryEN: 'Machinery', color: 'text-indigo-200' },
                      { key: 'infantryGear', labelTR: 'Piyade Silah & Teçhizat', labelEN: 'Infantry Arms & Gear', factoryTR: 'Silah Fab.', factoryEN: 'Arms Factory', color: 'text-rose-200' },
                      { key: 'fuel', labelTR: 'Rafine Yakıt', labelEN: 'Refined Fuel', factoryTR: 'Rafineri', factoryEN: 'Refinery', color: 'text-sky-300' },
                      { key: 'processedFood', labelTR: 'İşlenmiş Gıda', labelEN: 'Processed Food', factoryTR: 'Gıda Tesisi', factoryEN: 'Food Plant', color: 'text-emerald-300' },
                    ];
                    return (
                      <div className="space-y-2.5">
                        <div className="p-2.5 cmd-surface space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-amber-300">
                              {isTr ? 'Ulusal Envanter & Üretim Akışı' : 'National Inventory & Production Flow'}
                            </span>
                            <span className={`font-mono-num font-semibold text-[10px] ${eSup >= eDem ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {isTr ? 'Elektrik' : 'Power'} {eSup}/{eDem} MW
                            </span>
                          </div>
                          <div className="space-y-1">
                            {invRows.map((row) => {
                              const val = Math.round(ch[row.key] ?? 0);
                              const f = flow[row.key] || { produced: 0, consumed: 0 };
                              const inc = Math.round(f.produced || 0);
                              const out = Math.round(f.consumed || 0);
                              return (
                                <div
                                  key={row.key}
                                  className="px-2.5 py-2 rounded-lg bg-slate-950/90 border border-slate-800/90 flex items-center justify-between gap-2 text-[10px]"
                                >
                                  <div className="min-w-0">
                                    <div className={`font-semibold truncate ${row.color}`}>
                                      {isTr ? row.labelTR : row.labelEN}
                                    </div>
                                    <div className="text-[9px] text-slate-500">
                                      {isTr ? row.factoryTR : row.factoryEN}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 font-mono-num shrink-0">
                                    <span className="text-emerald-400" title={isTr ? 'Aylık gelen/üretilen' : 'Monthly inflow'}>
                                      +{inc}
                                    </span>
                                    <span className="text-rose-400" title={isTr ? 'Aylık giden/tüketilen' : 'Monthly outflow'}>
                                      -{out}
                                    </span>
                                    <span className={`min-w-[44px] text-right font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 ${val <= 0 ? 'text-rose-400' : 'text-slate-100'}`}>
                                      {val.toLocaleString('tr-TR')}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="text-[9px] text-slate-400 leading-relaxed">
                            {isTr
                              ? 'Askeri birimler üretilirken ilgili stoklar (Çelik, Zırh, Çip, Piyade Teçhizatı) tüketilir. Stok biterse yeni birim basılamaz.'
                              : 'Recruiting units consumes inventory stocks (Steel, Armor, Chips, Infantry Gear). If depleted, recruitment is blocked.'}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSetTab('construction')}
                            className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold text-[11px] whitespace-nowrap shrink-0 transition"
                          >
                            {isTr ? 'Fabrika İnşasına Git (Sürekli Üretim)' : 'Go to Factory Construction'}
                          </button>
                        </div>

                        <div className="p-2.5 cmd-surface space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-sky-300">{isTr ? 'Küresel Ekonomik Bağımlılık' : 'Global Supply Health'}</span>
                            <span className="text-[10px] text-slate-400">
                              <b className="text-slate-200">{specLabels[playerC.economy.exportSpecialty || 'steel']}</b>
                            </span>
                          </div>
                          <div className="space-y-1.5 text-[10px] font-mono-num">
                            {([
                              ['chips', isTr ? 'Küresel Çip Arzı' : 'Global Chips'],
                              ['oil', isTr ? 'Küresel Enerji / Petrol' : 'Global Oil'],
                              ['food', isTr ? 'Küresel Tahıl / Gıda' : 'Global Grain'],
                              ['steel', isTr ? 'Küresel Çelik' : 'Global Steel'],
                              ['machinery', isTr ? 'Küresel Ağır Makine' : 'Global Machinery'],
                            ] as const).map(([key, label]) => {
                              const val = gsh[key];
                              return (
                                <div key={key} className="space-y-0.5">
                                  <div className="flex justify-between">
                                    <span className="text-slate-300">{label}</span>
                                    <span className={val < 65 ? 'text-rose-400' : val < 85 ? 'text-amber-300' : 'text-emerald-400'}>
                                      %{val}
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded bg-slate-950 overflow-hidden">
                                    <div
                                      className={`h-full ${val < 65 ? 'bg-rose-500' : val < 85 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                      style={{ width: `${val}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Economy Sub-Tab 3: Logistics & Transport Economy */}
                  {econSubTab === 'logistics' && (() => {
                    const log = computeCountryLogisticsMetrics(state, playerC.id);
                    return (
                      <div className="space-y-2.5">
                        <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-emerald-300">Ulaşım & Lojistik Altyapısı</span>
                            <span className="font-mono-num font-bold text-amber-300">Skor: {log.logisticsScore}/100</span>
                          </div>
                          <div className="h-2 rounded bg-slate-950 overflow-hidden">
                            <div
                              className={`h-full ${log.logisticsScore < 45 ? 'bg-rose-500' : log.logisticsScore < 72 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                              style={{ width: `${log.logisticsScore}%` }}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-num">
                            <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                              <span className="text-slate-400">Demiryolu</span>
                              <span className="text-slate-100">{log.railCount}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                              <span className="text-slate-400">Otoyol Ağı</span>
                              <span className="text-slate-100">{log.highwayCount}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                              <span className="text-slate-400">Havalimanı</span>
                              <span className="text-slate-100">{log.airportCount}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                              <span className="text-slate-400">Ticaret Limanı</span>
                              <span className="text-slate-100">{log.tradePortCount}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between col-span-2">
                              <span className="text-slate-400">Petrol / Gaz Boru Hattı</span>
                              <span className="text-sky-300">{log.pipelineCount}</span>
                            </div>
                          </div>
                          {log.disruptedProvinces > 0 && (
                            <div className="p-2 rounded bg-rose-950/40 border border-rose-500/40 text-[10px] text-rose-200">
                              Uyarı: İşgal veya doğal afet nedeniyle {log.disruptedProvinces} ilde lojistik kesintisi sanayi üretimini düşürüyor.
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => onSetTab('construction')}
                            className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold text-[11px] whitespace-nowrap shrink-0"
                          >
                            Seçili İlde Ulaşım Altyapısı Kur
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Economy Sub-Tab 4: Stock Market & Strategic Companies (Opposition/Exile/Post-Election Only) */}
                  {activeEconSubTab === 'market' && canUseStockMarket && (() => {
                    const allCmps = state.companies || [];
                    const myCmps = allCmps.filter((c) => c.countryId === playerC.id);
                    const foreignCmps = allCmps.filter((c) => c.countryId !== playerC.id).slice(0, 12);
                    const sectorLabels: Record<CompanySector, string> = {
                      bank: 'Devlet/Finans Bankası',
                      oil: 'Petrol & Enerji',
                      arms: 'Silah Sanayisi',
                      automotive: 'Otomotiv',
                      tech: 'Teknoloji & Çip',
                      aviation: 'Havacılık',
                      shipyard: 'Tersane',
                      food: 'Tarım & Gıda',
                    };
                    return (
                      <div className="space-y-2.5">
                        <div className="p-2.5 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] text-slate-400">Ulusal Borsa Endeksi</div>
                            <div className="font-mono-num text-sm font-bold text-amber-300">
                              {(playerC.economy.stockIndex ?? (playerC.id === 'TUR' ? 16000 : 1000)).toLocaleString('tr-TR')} Puan
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => mutate((d) => toggleForeignInvestmentPolicy(d, playerC.id).msg)}
                            className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                              playerC.economy.foreignInvestmentAllowed
                                ? 'bg-emerald-900/50 border border-emerald-500/40 text-emerald-200'
                                : 'bg-rose-900/50 border border-rose-500/40 text-rose-200'
                            }`}
                          >
                            {playerC.economy.foreignInvestmentAllowed ? 'Yabancı Sermaye: Açık' : 'Yabancı Sermaye: Kapalı'}
                          </button>
                        </div>

                        <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5 text-[11px]">
                          <div className="font-semibold text-slate-200">Yeni Şirket Kur</div>
                          <input
                            value={newCompName}
                            onChange={(e) => setNewCompName(e.target.value)}
                            placeholder="Şirket adı (boşsa otomatik)"
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              value={newCompSector}
                              onChange={(e) => setNewCompSector(e.target.value as CompanySector)}
                              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
                            >
                              {Object.entries(sectorLabels).map(([sec, lbl]) => (
                                <option key={sec} value={sec}>{lbl}</option>
                              ))}
                            </select>
                            <select
                              value={newCompOwner}
                              onChange={(e) => setNewCompOwner(e.target.value as CompanyOwnership)}
                              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
                            >
                              <option value="state">{lang === 'en' ? `State (${formatCurrencyAmount(8500, playerC, { lang })})` : `Kamu (${formatCurrencyAmount(8500, playerC, { lang })})`}</option>
                              <option value="private">{lang === 'en' ? `Private (${formatCurrencyAmount(4800, playerC, { lang })})` : `Özel (${formatCurrencyAmount(4800, playerC, { lang })})`}</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              mutate((d) => {
                                const res = foundCompany(d, playerC.id, newCompName, newCompSector, newCompOwner);
                                if (res.ok) setNewCompName('');
                                return res.msg;
                              })
                            }
                            className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                          >
                            Şirket Kur & Borsaya Aç
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-300">Yerli Şirketler ({myCmps.length})</div>
                          {myCmps.length === 0 ? (
                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
                              Henüz kayıtlı yerli şirket bulunmuyor.
                            </div>
                          ) : (
                            myCmps.map((cmp) => {
                              const diff = Number((cmp.sharePrice - cmp.prevSharePrice).toFixed(1));
                              return (
                                <div key={cmp.id} className="p-2 rounded bg-slate-900 border border-slate-800 space-y-1.5 text-[10px]">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="text-[11px] font-semibold text-slate-100 truncate">{cmp.name}</div>
                                      <div className="text-slate-400 truncate">
                                        {sectorLabels[cmp.sector]} · {cmp.ownership === 'state' ? 'Devlet' : cmp.ownership === 'foreign' ? 'Yabancı' : 'Özel'} · Pay: {Math.round((cmp.playerShares / cmp.totalShares) * 100)}%
                                      </div>
                                    </div>
                                    <div className="text-right font-mono-num shrink-0">
                                      <div className="text-amber-300 font-bold">{cmp.sharePrice}</div>
                                      <div className={diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                        {diff >= 0 ? `+${diff}` : diff}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-4 gap-1">
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => buyCompanyShares(d, playerC.id, cmp.id, 100).msg)}
                                      className="py-1 rounded bg-emerald-900/50 hover:bg-emerald-800 text-emerald-200 whitespace-nowrap shrink-0"
                                    >
                                      +100 Al
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => sellCompanyShares(d, playerC.id, cmp.id, 100).msg)}
                                      className="py-1 rounded bg-rose-900/50 hover:bg-rose-800 text-rose-200 whitespace-nowrap shrink-0"
                                    >
                                      -100 Sat
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        mutate((d) =>
                                          changeCompanyOwnership(d, playerC.id, cmp.id, cmp.ownership === 'state' ? 'privatize' : 'nationalize').msg
                                        )
                                      }
                                      className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0"
                                    >
                                      {cmp.ownership === 'state' ? 'Özelleştir' : 'Kamulaştır'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => toggleCompanySubsidy(d, playerC.id, cmp.id).msg)}
                                      className={`py-1 rounded whitespace-nowrap shrink-0 ${
                                        cmp.subsidized ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'
                                      }`}
                                    >
                                      Sübvansiyon
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {foreignCmps.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[11px] font-semibold text-sky-300">Küresel Piyasa & Yabancı Hisseler</div>
                            <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                              {foreignCmps.map((cmp) => (
                                <div key={cmp.id} className="p-1.5 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-[10px]">
                                  <div className="min-w-0">
                                    <div className="text-slate-200 truncate font-medium">{cmp.name}</div>
                                    <div className="text-slate-500 font-mono-num">
                                      {state.countries[cmp.countryId]?.nameTR} · Fiyat {cmp.sharePrice} · Yabancı %{cmp.foreignSharePct}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => mutate((d) => buyCompanyShares(d, playerC.id, cmp.id, 100).msg)}
                                    className="px-2 py-1 rounded bg-sky-800 hover:bg-sky-700 text-white whitespace-nowrap shrink-0"
                                  >
                                    Hisse Al
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                </div>
                );
              })()}

              {/* POLITICS TAB */}
              {activeTab === 'politics' && (
                <div className="space-y-3">

                  {/* Opposition Campaign Mode Panel (if player started in Opposition) */}
                  {playerC.isOppositionMode && (() => {
                    const camp = playerC.economy.oppositionCampaign || {
                      partyName: playerC.partyName,
                      leaderName: state.characters[playerC.leaderId]?.name || playerC.partyName,
                      pollPct: 26,
                      momentum: 0,
                      funds: 2500,
                      alliedCount: 0,
                      lastActionDay: 0,
                      actionsTaken: 0,
                      electionCycleDays: 540,
                    };
                    const daysLeft = Math.max(0, playerC.nextElectionDay - state.day);
                    return (
                      <div className="p-3 rounded-xl bg-sky-950/45 border border-sky-500/45 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                              {lang === 'en' ? 'Opposition Election Campaign' : 'Muhalefet Seçim Kampanyası'}
                            </div>
                            <div className="text-xs font-bold text-white">{camp.partyName} · {camp.leaderName}</div>
                          </div>
                          <div className="text-right font-mono-num">
                            <div className="text-sm font-bold text-amber-300">%{camp.pollPct.toFixed(1)}</div>
                            <div className="text-[9px] text-slate-300">{daysLeft} {lang === 'en' ? 'days left' : 'gün kaldı'}</div>
                          </div>
                        </div>
                        <div className="h-1.5 rounded bg-slate-900 overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all" style={{ width: `${Math.min(100, (camp.pollPct / 50) * 100)}%` }} />
                        </div>
                        <div className="flex justify-between text-[10px] font-mono-num text-slate-300">
                          <span>{lang === 'en' ? 'Campaign Fund:' : 'Kampanya Fonu:'} <b className="text-emerald-300">{formatCurrencyAmount(camp.funds, playerC, { lang })}</b></span>
                          <span>{lang === 'en' ? 'Target: 48%+' : 'Hedef: %48+'}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                          {([
                            ['rally', lang === 'en' ? `Rally (${formatCurrencyAmount(450, playerC, { lang })})` : `Miting Düzenle (${formatCurrencyAmount(450, playerC, { lang })})`],
                            ['media_blitz', lang === 'en' ? `Media (${formatCurrencyAmount(650, playerC, { lang })})` : `Medya Kampanyası (${formatCurrencyAmount(650, playerC, { lang })})`],
                            ['grassroots', lang === 'en' ? `Grassroots (${formatCurrencyAmount(380, playerC, { lang })})` : `İl-İlçe Teşkilat (${formatCurrencyAmount(380, playerC, { lang })})`],
                            ['audit_expose', lang === 'en' ? `Expose Graft (${formatCurrencyAmount(300, playerC, { lang })})` : `Yolsuzluk Raporu (${formatCurrencyAmount(300, playerC, { lang })})`],
                            ['coalition_talk', lang === 'en' ? `Coalition (${formatCurrencyAmount(500, playerC, { lang })})` : `İttifak Kur (${formatCurrencyAmount(500, playerC, { lang })})`],
                            ['fundraise', lang === 'en' ? 'Fundraise (+$)' : 'Bağış Topla (+Fon)'],
                          ] as const).map(([act, lbl]) => (
                            <button
                              key={act}
                              type="button"
                              onClick={() =>
                                mutate((d) => {
                                  ensureOppositionCampaign(d.countries[playerC.id], d);
                                  return runOppositionCampaignAction(d, playerC.id, act).msg;
                                })
                              }
                              className={`py-1.5 px-2 rounded-lg border font-semibold whitespace-nowrap transition ${
                                act === 'fundraise'
                                  ? 'bg-emerald-700/35 border-emerald-500/40 text-emerald-100 hover:bg-emerald-700/55'
                                  : 'bg-slate-900 border-slate-700 text-slate-100 hover:border-sky-400/60'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Opposition Secret Support from Organizations & Sects (With Quid-Pro-Quo Demands) */}
                  {(() => {
                    const myPacts = (state.oppositionOrgPacts || []).filter(
                      (p) => p.countryId === playerC.id && (p.status === 'pending_election' || p.status === 'exposed' || p.status === 'due_now')
                    );
                    if (!playerC.isOppositionMode && myPacts.length === 0) return null;
                    const availableGroups = playerC.isOppositionMode
                      ? getAvailableGroupsForOppositionPact(state, playerC.id)
                      : [];
                    return (
                      <div className="p-2.5 rounded-xl bg-amber-950/25 border border-amber-500/35 space-y-2 text-[10px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold uppercase tracking-wider text-amber-300">
                            {lang === 'en' ? 'Org & Sect Deals (Demands)' : 'Örgüt & Tarikat Desteği (Karşı Talepli)'}
                          </span>
                          <span className="font-mono-num text-amber-200">{myPacts.length}</span>
                        </div>
                        {playerC.isOppositionMode && (
                          <div className="space-y-1.5">
                            <div className="text-[9px] text-slate-300 leading-snug">
                              {lang === 'en'
                                ? 'Accepting covert funds, grassroots votes or propaganda binds you to a demand that falls due once you win office.'
                                : 'Seçimi kazanmak için örgüt veya tarikatlardan gizli destek alabilirsiniz; ancak her yardım karşılığında iktidarda yerine getirmeniz gereken bir talep doğurur.'}
                            </div>
                            <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                              {availableGroups.map((g) => (
                                <div key={g.id} className="p-2 rounded bg-slate-950/90 border border-slate-800 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-100 truncate">{g.shortName || g.name}</span>
                                    <span className="text-[9px] text-amber-300 shrink-0">
                                      {g.ideology === 'religious' ? (lang === 'en' ? 'Sect' : 'Tarikat') : (lang === 'en' ? 'Org' : 'Örgüt')}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 gap-1">
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => requestOppositionSupportFromGroup(d, playerC.id, g.id, 'funding', lang).msg)}
                                      className="py-1 rounded bg-emerald-800/40 hover:bg-emerald-700/55 border border-emerald-500/35 text-emerald-100 font-semibold whitespace-nowrap"
                                    >
                                      {lang === 'en' ? 'Funds (+$)' : 'Fon Al (+$)'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => requestOppositionSupportFromGroup(d, playerC.id, g.id, 'mobilization', lang).msg)}
                                      className="py-1 rounded bg-sky-800/40 hover:bg-sky-700/55 border border-sky-500/35 text-sky-100 font-semibold whitespace-nowrap"
                                    >
                                      {lang === 'en' ? 'Votes (+%)' : 'Teşkilat (+Oy)'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => requestOppositionSupportFromGroup(d, playerC.id, g.id, 'propaganda', lang).msg)}
                                      className="py-1 rounded bg-purple-800/40 hover:bg-purple-700/55 border border-purple-500/35 text-purple-100 font-semibold whitespace-nowrap"
                                    >
                                      {lang === 'en' ? 'Media' : 'Medya'}
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {myPacts.length > 0 && (
                          <div className="space-y-1.5 pt-1 border-t border-slate-800">
                            <div className="text-[9px] font-semibold uppercase tracking-wider text-rose-300">
                              {lang === 'en' ? 'Active Commitments & Demands' : 'Açık Taahhütler & Karşı Talepler'}
                            </div>
                            {myPacts.map((p) => (
                              <div key={p.id} className={`p-2 rounded border space-y-1 ${p.status === 'due_now' ? 'bg-rose-950/45 border-rose-500/50' : 'bg-slate-950 border-slate-800'}`}>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-100 truncate">
                                    {p.groupName} ({p.groupKind === 'sect' ? (lang === 'en' ? 'Sect' : 'Tarikat') : (lang === 'en' ? 'Org' : 'Örgüt')})
                                  </span>
                                  <span className={`font-mono-num text-[9px] font-bold shrink-0 ${p.status === 'due_now' ? 'text-rose-400' : p.status === 'exposed' ? 'text-amber-400' : 'text-sky-300'}`}>
                                    {p.status === 'due_now' ? (lang === 'en' ? 'DUE NOW' : 'VADESİ GELDİ') : p.status === 'exposed' ? (lang === 'en' ? 'LEAKED' : 'İFŞA OLDU') : (lang === 'en' ? 'PENDING' : 'SEÇİM SONRASI')}
                                  </span>
                                </div>
                                <div className="text-[9px] text-emerald-300">{lang === 'en' ? p.helpSummaryEN : p.helpSummaryTR}</div>
                                <div className="text-[9px] text-rose-200 leading-snug">{lang === 'en' ? p.demandTitleEN : p.demandTitleTR}</div>
                                {!playerC.isOppositionMode && (
                                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => resolveOppositionOrgPact(d, p.id, 'honor', lang).msg)}
                                      className="py-1 rounded bg-amber-600/35 hover:bg-amber-600/55 border border-amber-500/40 text-amber-100 font-semibold"
                                    >
                                      {lang === 'en' ? 'Honor Demand' : 'Talebi Yerine Getir'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => resolveOppositionOrgPact(d, p.id, 'refuse', lang).msg)}
                                      className="py-1 rounded bg-rose-800/55 hover:bg-rose-700/75 text-white font-semibold"
                                    >
                                      {lang === 'en' ? 'Refuse (Risk)' : 'Reddet (Misilleme)'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Politics Sub-Tabs (Starts with Summary/Özet tab containing Meşruiyet, Refah, Darbe Riski & core overview) */}
                  <div className="cmd-subtabs flex flex-wrap gap-1 text-[10px]">
                    {(
                      playerC.isOppositionMode
                        ? ([
                            ['summary', lang === 'en' ? 'Summary' : 'Özet'],
                            ['general', lang === 'en' ? 'Parties & Blocs' : 'Partiler & İttifaklar'],
                            ['orgs', lang === 'en' ? 'Sects & Orgs' : 'Tarikatlar & Örgütler'],
                            ['classes', lang === 'en' ? 'Classes' : 'Sınıflar'],
                            ['parliament', lang === 'en' ? 'Parliament' : 'Meclis'],
                          ] as const)
                        : ([
                            ['summary', lang === 'en' ? 'Summary' : 'Özet'],
                            ['general', lang === 'en' ? 'Parties' : 'Partiler'],
                            ['central_bank', lang === 'en' ? 'Central Bank' : 'Merkez Bankası'],
                            ['orgs', lang === 'en' ? 'Sects & Orgs' : 'Tarikatlar & Örgütler'],
                            ['classes', lang === 'en' ? 'Classes' : 'Sınıflar'],
                            ['parliament', lang === 'en' ? 'Parliament' : 'Meclis'],
                            ['cabinet', lang === 'en' ? 'Cabinet' : 'Kabine'],
                          ] as const)
                    ).map(([id, lbl]) => {
                      const demandBadge =
                        id === 'classes' ? (playerC.socialClassDemands || []).length : 0;
                      const isActive = playerC.isOppositionMode && ['central_bank', 'cabinet'].includes(politicsSubTab)
                        ? id === 'summary'
                        : politicsSubTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPoliticsSubTab(id)}
                          className={`cmd-tab-btn flex-1 min-w-[24%] py-1.5 px-1.5 shrink-0 ${
                            isActive ? 'cmd-tab-active' : 'cmd-tab-idle'
                          }`}
                        >
                          {lbl}
                          {demandBadge > 0 && (
                            <span className="ml-1 inline-flex items-center justify-center px-1 rounded bg-rose-600 text-white font-mono-num text-[9px] leading-tight">
                              {demandBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Politics Sub-Tab: Özet (Summary) */}
                  {politicsSubTab === 'summary' && (() => {
                    const coupVal = Math.round(Math.max(coupRisk.instabilityScore * 0.6, playerC.economy.coupRisk ?? 5));
                    const corruptVal = Math.round(playerC.economy.corruptionIndex ?? 25);
                    const electDays = Math.max(0, (playerC.nextElectionDay || 0) - state.day);
                    const rulingParty = playerC.parties?.find((p) => p.isRuling);
                    const activeDemands = (playerC.socialClassDemands || []).length;
                    const activeOrgCount = (playerC.factions || []).length;
                    return (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-3 gap-1.5">
                          <div className="cmd-kpi-cell">
                            <div className="cmd-section-label">{lang === 'en' ? 'Legitimacy' : 'Meşruiyet'}</div>
                            <div className={`font-mono-num text-sm font-bold mt-0.5 ${playerC.legitimacy < 35 ? 'text-rose-400' : 'text-sky-300'}`}>
                              %{Math.round(playerC.legitimacy)}
                            </div>
                          </div>
                          <div className="cmd-kpi-cell">
                            <div className="cmd-section-label">{lang === 'en' ? 'Welfare' : 'Refah'}</div>
                            <div className="font-mono-num text-sm font-bold text-amber-300 mt-0.5">
                              %{Math.round(playerC.stability)}
                            </div>
                          </div>
                          <div className="cmd-kpi-cell">
                            <div className="cmd-section-label">{lang === 'en' ? 'Coup Risk' : 'Darbe Riski'}</div>
                            <div className={`font-mono-num text-sm font-bold mt-0.5 ${coupVal >= 55 ? 'text-rose-400' : coupVal >= 30 ? 'text-amber-300' : 'text-emerald-400'}`}>
                              %{coupVal}
                            </div>
                          </div>
                        </div>

                        <div className="p-3 cmd-surface space-y-2 text-[11px]">
                          <div className="font-semibold text-amber-300 flex items-center justify-between">
                            <span>{lang === 'en' ? 'State Governance Summary' : 'Devlet Yönetimi Özeti'}</span>
                            <span className="text-[10px] text-slate-400 font-mono-num">
                              {lang === 'en' ? 'Election:' : 'Seçime:'} {electDays} {lang === 'en' ? 'd' : 'gün'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-num">
                            <div className="p-2 rounded bg-slate-950 border border-slate-800">
                              <div className="text-slate-400">{lang === 'en' ? 'Ruling Party' : 'İktidar / Lider Parti'}</div>
                              <div className="text-slate-100 font-semibold truncate font-sans mt-0.5">
                                {rulingParty?.name || playerC.partyName}
                              </div>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800">
                              <div className="text-slate-400">{lang === 'en' ? 'Corruption' : 'Yolsuzluk Endeksi'}</div>
                              <div className={`font-bold mt-0.5 ${corruptVal >= 50 ? 'text-rose-400' : corruptVal >= 30 ? 'text-amber-300' : 'text-emerald-400'}`}>
                                %{corruptVal}
                              </div>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800">
                              <div className="text-slate-400">{lang === 'en' ? 'Inflation' : 'Enflasyon'}</div>
                              <div className={`font-bold mt-0.5 ${playerC.economy.inflation >= 30 ? 'text-rose-400' : 'text-sky-300'}`}>
                                %{(playerC.economy.inflation ?? 0).toFixed(1)}
                              </div>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800">
                              <div className="text-slate-400">{lang === 'en' ? 'Class Demands' : 'Sınıf Talepleri'}</div>
                              <div className={`font-bold mt-0.5 ${activeDemands > 0 ? 'text-amber-300' : 'text-slate-200'}`}>
                                {activeDemands} {lang === 'en' ? 'pending' : 'aktif'} · {activeOrgCount} {lang === 'en' ? 'factions' : 'hizip'}
                              </div>
                            </div>
                          </div>
                          <div className="text-[10px] text-slate-400 leading-relaxed pt-1 border-t border-slate-800">
                            {coupVal >= 55
                              ? (lang === 'en' ? 'Critical coup risk! Raise military pay or stabilize legitimacy immediately.' : 'Darbe riski kritik seviyede! Askerî maaşları koruyun ve meşruiyeti hızla yükseltin.')
                              : playerC.legitimacy < 40
                              ? (lang === 'en' ? 'Public legitimacy is weak. Address social class demands and curb inflation.' : 'Meşruiyet zayıfladı. Toplumsal sınıf taleplerini karşılayın ve enflasyonu düşürün.')
                              : (lang === 'en' ? 'Political order is stable. Monitor elections, inflation, and internal organizations.' : 'Siyasi düzen dengeli görünüyor. Seçim takvimini, enflasyonu ve iç örgütleri takip edin.')}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {!playerC.isOppositionMode && politicsSubTab === 'central_bank' && (() => {
                    const unionInfo = getCurrencyUnionInfo(playerC.id, playerC.currencyCode);
                    const rating = computeCreditRatingSummary(state, playerC.id);
                    const cb = playerC.economy.centralBank || ensureCentralBankState(state, playerC);
                    const auctionEst = estimateBondAuction(state, playerC.id, bondKind, bondCurrency);
                    const goldSpotUsd = state.globalGoldPriceUsd || 2350;
                    const goldHistory = state.goldPriceHistory && state.goldPriceHistory.length > 1 ? state.goldPriceHistory : [goldSpotUsd, goldSpotUsd];
                    const goldMin = Math.min(...goldHistory);
                    const goldMax = Math.max(...goldHistory);
                    const goldSpan = goldMax - goldMin || 1;
                    const goldPts = goldHistory
                      .map((v, i) => `${((i / (goldHistory.length - 1)) * 220 + 4).toFixed(1)},${(38 - ((v - goldMin) / goldSpan) * 32).toFixed(1)}`)
                      .join(' ');
                    const ratingHistory = cb.ratingHistory || [];
                    const rPtsList: Array<{ score: number }> = ratingHistory.length > 1 ? ratingHistory : [{ score: rating.score }, { score: rating.score }];
                    const rPts = rPtsList
                      .map((r, i, arr) => `${((i / Math.max(1, arr.length - 1)) * 220 + 4).toFixed(1)},${(42 - (r.score / 100) * 36).toFixed(1)}`)
                      .join(' ');
                    const gradeColor =
                      rating.grade === 'AAA' || rating.grade === 'AA' || rating.grade === 'A'
                        ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50'
                        : rating.grade === 'BBB' || rating.grade === 'BB'
                        ? 'text-amber-300 border-amber-500/40 bg-amber-950/50'
                        : 'text-rose-300 border-rose-500/40 bg-rose-950/50';
                    return (
                      <div className="space-y-2.5">
                        {unionInfo.isShared && (
                          <div className="p-2.5 rounded bg-sky-950/50 border border-sky-500/40 text-sky-100 text-[11px] space-y-0.5">
                            <div className="font-semibold text-sky-300 flex items-center gap-1">
                              <Lock className="w-3 h-3 shrink-0" />
                              {unionInfo.institutionNameTR}
                            </div>
                            <div className="text-[10px] text-sky-200/90 leading-snug">{unionInfo.noticeTR}</div>
                          </div>
                        )}

                        {cb.inDefault && (
                          <div className="p-2.5 rounded bg-rose-950/70 border border-rose-500/60 text-rose-100 text-[11px] space-y-1.5">
                            <div className="font-bold text-rose-300">TEMERRÜT DURUMU (Kredi Notu D)</div>
                            <div className="text-[10px]">Vadesi dolmuş borç ödenemedi. Piyasa tahvil arzı kısıtlandı.</div>
                            <button
                              type="button"
                              onClick={() => mutate((d) => restructureDefaultedDebt(d, playerC.id).msg)}
                              className="w-full py-1.5 rounded bg-rose-600/80 hover:bg-rose-500 text-white font-semibold text-[10px]"
                            >
                              {t(lang, 'cbRestructureDebt')}
                            </button>
                          </div>
                        )}

                        {/* Merkez Bankası 5 Internal Tabs */}
                        <div className="grid grid-cols-5 gap-1 bg-slate-900 p-1 rounded border border-slate-800 text-[9.5px]">
                          {(
                            [
                              ['overview', t(lang, 'cbTabSummary')],
                              ['gold', t(lang, 'cbTabGold')],
                              ['borrowing', t(lang, 'cbTabDebt')],
                              ['banks', lang === 'en' ? 'Banks' : 'Bankalar'],
                              ['rating', t(lang, 'cbTabRating')],
                            ] as const
                          ).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setCbSubTab(id)}
                              className={`py-1 px-0.5 rounded font-semibold truncate transition ${
                                cbSubTab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>

                        {cbSubTab === 'overview' && (
                          <div className="space-y-2.5">
                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5 font-mono-num text-[11px]">
                              <div className="text-[10px] font-sans font-semibold text-amber-300">
                                {unionInfo.institutionNameTR} — Bilanço Özeti
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Kullanılabilir Bütçe</span>
                                <span className={playerC.economy.treasury < 0 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                                  {formatCurrencyAmount(playerC.economy.treasury, playerC, { lang })}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Aylık Gelir / Gider</span>
                                <span className="text-slate-200">
                                  +{formatCurrencyAmount(budget.income, playerC, { lang, compact: true })} / -{formatCurrencyAmount(budget.expense, playerC, { lang, compact: true })}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Enflasyon & Politika Faizi</span>
                                <span className="text-amber-300">
                                  %{playerC.economy.inflation} · %{cb.policyRatePct}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Kur Paritesi</span>
                                <span className="text-sky-300">{formatUnitRate(playerC.usdRate, playerC.currencyCode, lang)}</span>
                              </div>
                            </div>

                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-slate-300 font-medium">{t(lang, 'cbPolicyRate')}</span>
                                <span className="font-mono-num text-amber-300">%{cb.policyRatePct}</span>
                              </div>
                              <input
                                type="range"
                                min={1}
                                max={50}
                                step={0.5}
                                disabled={playerC.isOppositionMode || unionInfo.isShared}
                                value={cb.policyRatePct}
                                onChange={(e) => {
                                  const rate = Number(e.target.value);
                                  mutate((d) => setPolicyInterestRate(d, playerC.id, rate).msg);
                                }}
                                className="w-full accent-amber-500 disabled:opacity-45"
                              />
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  disabled={playerC.isOppositionMode || unionInfo.isShared}
                                  onClick={() => mutate((d) => interveneFxMarket(d, playerC.id, 3000).msg)}
                                  className="py-1.5 px-2 rounded bg-sky-600/25 hover:bg-sky-600/40 disabled:opacity-40 border border-sky-500/40 text-sky-200 font-semibold text-[10px] leading-tight"
                                >
                                  <div>{t(lang, 'cbFxIntervene')}</div>
                                  <div className="font-mono-num text-[9px] text-sky-300/90 mt-0.5">
                                    $3K{playerC.currencyCode !== 'USD' ? ` ≈ ${formatCurrencyAmount(3000, playerC, { lang, compact: true })}` : ''}
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  disabled={!unionInfo.canPrintOwnCurrency || playerC.isOppositionMode}
                                  onClick={() => mutate((d) => printUnbackedMoney(d, playerC.id, 1500).msg)}
                                  className="py-1.5 px-2 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 border border-rose-500/40 text-rose-200 font-semibold text-[10px] leading-tight"
                                >
                                  <div>{unionInfo.canPrintOwnCurrency ? (lang === 'en' ? 'Print Money' : 'Emisyon') : (lang === 'en' ? 'Disabled (Shared)' : 'Ortak Birimde Kapalı')}</div>
                                  {unionInfo.canPrintOwnCurrency && (
                                    <div className="font-mono-num text-[9px] text-rose-300/90 mt-0.5">
                                      +{formatCurrencyAmount(1500, playerC, { lang, compact: true })}
                                    </div>
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Automatic Deficit Rules */}
                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2 text-[11px]">
                              <label className="flex items-center justify-between gap-2 cursor-pointer">
                                <span className="text-slate-300">{t(lang, 'cbAutoGold')}</span>
                                <input
                                  type="checkbox"
                                  checked={Boolean(cb.autoGoldSaleEnabled)}
                                  onChange={(e) =>
                                    mutate((d) => {
                                      ensureCentralBankState(d, d.countries[playerC.id]).autoGoldSaleEnabled = e.target.checked;
                                    })
                                  }
                                  className="accent-amber-500"
                                />
                              </label>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-300">{t(lang, 'cbAutoBorrow')}</span>
                                <select
                                  value={cb.autoBorrowMode}
                                  onChange={(e) => {
                                    const mode = e.target.value as 'off' | 'ask' | 'auto';
                                    mutate((d) => {
                                      ensureCentralBankState(d, d.countries[playerC.id]).autoBorrowMode = mode;
                                    });
                                  }}
                                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-100"
                                >
                                  <option value="off">Kapalı</option>
                                  <option value="ask">Bütçe Açığında Sor</option>
                                  <option value="auto">Otomatik Tahvil İhraç Et</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        )}

                        {cbSubTab === 'gold' && (
                          <div className="space-y-2.5">
                            <div className="p-3 rounded bg-slate-900 border border-amber-500/30 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-amber-300">{t(lang, 'cbGoldSpot')}</span>
                                <span className="font-mono-num text-emerald-300 font-bold">
                                  ${goldSpotUsd.toLocaleString('tr-TR')} / oz
                                </span>
                              </div>
                              <svg width="228" height="44" className="w-full bg-slate-950 rounded border border-slate-800 p-1">
                                <polyline
                                  fill="none"
                                  stroke="#fbbf24"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  points={goldPts}
                                />
                              </svg>
                              <div className="grid grid-cols-2 gap-2 font-mono-num text-[11px]">
                                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                                  <div className="text-[10px] text-slate-400">Altın Stoğu</div>
                                  <div className="text-amber-300 font-bold">
                                    {rating.goldReserveUnits.toLocaleString('tr-TR')} br
                                  </div>
                                  <div className="text-[9px] text-slate-500">
                                    {(cb.goldTonnes || Math.round(rating.goldReserveUnits * 0.45)).toLocaleString('tr-TR')} ton
                                  </div>
                                </div>
                                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                                  <div className="text-[10px] text-slate-400">Rezerv Değeri</div>
                                  <div className="text-emerald-300 font-bold">
                                    ${rating.goldReserveUsd.toLocaleString('tr-TR')}
                                  </div>
                                  <div className="text-[9px] text-slate-500">FX: ${rating.fxReservesUsd.toLocaleString('tr-TR')}</div>
                                </div>
                              </div>
                              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                                {[1, 5, 10].map((u) => (
                                  <button
                                    key={`sell-${u}`}
                                    type="button"
                                    disabled={playerC.isOppositionMode || playerC.economy.resources.gold < u}
                                    onClick={() => mutate((d) => sellGoldReserve(d, playerC.id, u).msg)}
                                    className="py-1.5 rounded bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-40 border border-amber-500/40 text-amber-200 font-semibold"
                                  >
                                    Sat (-{u} br)
                                  </button>
                                ))}
                                {[1, 5, 10].map((u) => (
                                  <button
                                    key={`buy-${u}`}
                                    type="button"
                                    disabled={playerC.isOppositionMode}
                                    onClick={() => mutate((d) => buyGoldReserve(d, playerC.id, u).msg)}
                                    className="py-1.5 rounded bg-emerald-700/25 hover:bg-emerald-700/40 disabled:opacity-40 border border-emerald-500/40 text-emerald-200 font-semibold"
                                  >
                                    Al (+{u} br)
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {cbSubTab === 'borrowing' && (
                          <div className="space-y-2.5">
                            {/* Monetary Policy Quick Actions (Moved to Central Bank) */}
                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                                {lang === 'en' ? 'Central Bank Monetary Tools' : 'Merkez Bankası Para & Kredi İşlemleri'}
                              </div>
                              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                                <button
                                  type="button"
                                  disabled={playerC.isOppositionMode}
                                  onClick={() => mutate((d) => printUnbackedMoney(d, playerC.id, 12000).msg)}
                                  className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 hover:bg-rose-500/25 disabled:opacity-40 font-semibold leading-tight transition"
                                >
                                  <div>{lang === 'en' ? 'Print' : 'Para Bas'}</div>
                                  <div className="font-mono-num text-[9px] opacity-90">+{formatCurrencyAmount(12000, playerC, { lang, compact: true })}</div>
                                </button>
                                <button
                                  type="button"
                                  disabled={playerC.isOppositionMode}
                                  onClick={() =>
                                    mutate((d) => {
                                      takeLoan(d, playerC.id, 10000);
                                      const amt = formatCurrencyAmount(10000, playerC, { lang });
                                      return lang === 'en' ? `${amt} loan taken.` : `${amt} Dış Borç Alındı.`;
                                    })
                                  }
                                  className="p-2 rounded-lg bg-slate-950 border border-slate-700 hover:bg-slate-800 disabled:opacity-40 font-semibold leading-tight transition"
                                >
                                  <div>{lang === 'en' ? 'Loan' : 'Kredi'}</div>
                                  <div className="font-mono-num text-[9px] opacity-90">+{formatCurrencyAmount(10000, playerC, { lang, compact: true })}</div>
                                </button>
                                <button
                                  type="button"
                                  disabled={playerC.isOppositionMode}
                                  onClick={() =>
                                    mutate((d) => {
                                      repayDebt(d, playerC.id, 10000);
                                      const amt = formatCurrencyAmount(10000, playerC, { lang });
                                      return lang === 'en' ? `${amt} debt repaid.` : `${amt} Borç Ödemesi Yapıldı.`;
                                    })
                                  }
                                  className="p-2 rounded-lg bg-slate-950 border border-slate-700 hover:bg-slate-800 disabled:opacity-40 font-semibold leading-tight transition"
                                >
                                  <div>{lang === 'en' ? 'Repay' : 'Borç Öde'}</div>
                                  <div className="font-mono-num text-[9px] opacity-90">{formatCurrencyAmount(10000, playerC, { lang, compact: true })}</div>
                                </button>
                              </div>
                            </div>
                            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2 text-[11px]">
                              <div className="flex justify-between font-mono-num">
                                <span className="text-slate-400 font-sans">Kamu Borcu / Oran</span>
                                <span className="text-rose-400 font-bold">
                                  {formatCurrencyAmount(playerC.economy.debt, playerC, { lang, compact: true })} (%{rating.debtToAnnualIncomePct})
                                </span>
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                <select
                                  value={bondKind}
                                  onChange={(e) => setBondKind(e.target.value as BondKind)}
                                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-slate-100"
                                >
                                  {(Object.keys(BOND_TERM_DAYS) as BondKind[]).map((k) => (
                                    <option key={k} value={k}>
                                      {lang === 'tr' ? BOND_TERM_DAYS[k].labelTR : BOND_TERM_DAYS[k].labelEN}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={bondCurrency}
                                  onChange={(e) => setBondCurrency(e.target.value as 'LOCAL' | 'USD' | 'EUR')}
                                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-slate-100"
                                >
                                  <option value="LOCAL">{playerC.currencyCode}</option>
                                  <option value="USD">USD</option>
                                  <option value="EUR">EUR</option>
                                </select>
                                <input
                                  type="number"
                                  min={1000}
                                  step={1000}
                                  value={bondAmount}
                                  onChange={(e) => setBondAmount(Math.max(500, Number(e.target.value) || 1000))}
                                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[10px] font-mono-num text-slate-100"
                                />
                              </div>
                              <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono-num flex flex-wrap justify-between gap-1 text-slate-300">
                                <span>Tahmini Faiz: <b className="text-amber-300">%{auctionEst.yieldPct}</b></span>
                                <span>Talep: <b className="text-sky-300">%{auctionEst.demandScore}</b></span>
                                <span>Limit: <b className="text-emerald-300">{formatCurrencyAmount(auctionEst.maxIssuableBase, playerC, { lang, compact: true })}</b></span>
                              </div>
                              <label className="flex items-center gap-2 text-[10px] text-slate-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={bondRollover}
                                  onChange={(e) => setBondRollover(e.target.checked)}
                                  className="accent-amber-500"
                                />
                                Vade sonunda otomatik yenile (Rollover)
                              </label>
                              <button
                                type="button"
                                disabled={playerC.isOppositionMode || auctionEst.lockedOut || bondAmount > auctionEst.maxIssuableBase}
                                onClick={() =>
                                  mutate((d) => issueBond(d, playerC.id, bondKind, bondCurrency, bondAmount, bondRollover).msg)
                                }
                                className="w-full py-1.5 rounded bg-amber-600/30 hover:bg-amber-600/45 disabled:opacity-40 border border-amber-500/40 text-amber-200 font-semibold"
                              >
                                {t(lang, 'cbIssueBond')} ({formatCurrencyAmount(bondAmount, playerC, { lang, compact: true })})
                              </button>
                            </div>

                            {/* Active Bonds */}
                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                {t(lang, 'cbActiveBonds')} ({cb.bonds.length})
                              </div>
                              {cb.bonds.length === 0 ? (
                                <div className="text-[10px] text-slate-500">Aktif tahvil / bono bulunmuyor.</div>
                              ) : (
                                cb.bonds.slice(0, 6).map((b) => {
                                  const daysLeft = Math.max(0, b.maturityDay - state.day);
                                  return (
                                    <div key={b.id} className="p-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-[10px]">
                                      <div className="min-w-0">
                                        <div className="text-slate-200 font-semibold truncate">
                                          {BOND_TERM_DAYS[b.kind].labelTR} · {b.currency} (%{b.annualYieldPct})
                                        </div>
                                        <div className="text-slate-400 font-mono-num">
                                          {formatCurrencyAmount(b.principalBase, playerC, { lang, compact: true })} · Vade {daysLeft}g
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => repayBondOrDebt(d, playerC.id, b.principalBase, b.id).msg)}
                                        className="px-2 py-1 rounded bg-emerald-700/40 hover:bg-emerald-700/60 border border-emerald-500/40 text-emerald-100 font-semibold shrink-0"
                                      >
                                        Kapat
                                      </button>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}

                        {cbSubTab === 'rating' && (
                          <div className="space-y-2.5">
                            <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="text-[10px] text-slate-400">{t(lang, 'cbCreditRating')}</div>
                                  <div className="text-sm font-bold text-slate-100">Görünüm: {rating.outlookTR}</div>
                                </div>
                                <div className={`px-3 py-1.5 rounded border font-mono-num text-lg font-bold ${gradeColor}`}>
                                  {rating.grade}
                                </div>
                              </div>
                              <div className="h-2 rounded bg-slate-950 overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500"
                                  style={{ width: `${rating.score}%` }}
                                />
                              </div>
                              <div>
                                <div className="text-[10px] text-slate-400 mb-1">5 Yıllık Kredi Skoru Geçmişi</div>
                                <svg width="228" height="46" className="w-full bg-slate-950 rounded border border-slate-800 p-1">
                                  <polyline
                                    fill="none"
                                    stroke="#34d399"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    points={rPts}
                                  />
                                </svg>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-num">
                                <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                                  <span className="text-slate-400">Skor</span>
                                  <span className="text-slate-100 font-bold">{rating.score}/100</span>
                                </div>
                                <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                                  <span className="text-slate-400">Enflasyon</span>
                                  <span className="text-amber-300 font-bold">%{playerC.economy.inflation}</span>
                                </div>
                                <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                                  <span className="text-slate-400">Borç Oranı</span>
                                  <span className="text-sky-300 font-bold">%{rating.debtToAnnualIncomePct}</span>
                                </div>
                                <div className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                                  <span className="text-slate-400">İstikrar</span>
                                  <span className="text-emerald-300 font-bold">%{Math.round(playerC.stability)}</span>
                                </div>
                              </div>
                              {ratingHistory.length > 0 && ratingHistory[ratingHistory.length - 1].reasons?.length > 0 && (
                                <div className="space-y-1 text-[10px] text-slate-300">
                                  {ratingHistory[ratingHistory.length - 1].reasons.map((r, idx) => (
                                    <div key={idx} className="px-2 py-1 rounded bg-slate-950 border border-slate-800">
                                      • {r}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                        {cbSubTab === 'banks' && (() => {
                          const extLoans = getExternalLoansForCountry(playerC);
                          const lenderOptions = Object.values(state.countries)
                            .filter((c) => c.id !== playerC.id && !c.isStatelessOrg)
                            .sort((a, b) => (b.economy.treasury || 0) - (a.economy.treasury || 0))
                            .slice(0, 20);
                          const pickedLender = lenderOptions.some((c) => c.id === bilateralLenderId)
                            ? bilateralLenderId
                            : lenderOptions[0]?.id || '';
                          return (
                            <div className="space-y-2.5 text-[10px]">
                              <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-amber-300">
                                    {lang === 'en' ? 'Loan Amount (USD)' : 'Kredi Tutarı (USD)'}
                                  </span>
                                  <input
                                    type="number"
                                    min={1000}
                                    step={1000}
                                    value={bankLoanAmount}
                                    onChange={(e) => setBankLoanAmount(Math.max(1000, Number(e.target.value) || 1000))}
                                    className="w-28 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-right font-mono-num text-slate-100 outline-none"
                                  />
                                </div>
                                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                                  {GLOBAL_BANKS_CATALOG.map((bank) => (
                                    <div
                                      key={bank.id}
                                      className="p-2 rounded-lg bg-slate-950 border border-slate-800/90 flex items-start justify-between gap-2"
                                    >
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="font-semibold text-slate-100 truncate">
                                          <span style={{ color: bank.accentColor }}>{bank.code}</span> · {lang === 'en' ? bank.nameEN : bank.nameTR}
                                        </div>
                                        <div className="text-[9px] text-slate-400 leading-snug">
                                          {lang === 'en' ? bank.descEN : bank.descTR}
                                        </div>
                                        <div className="text-[9px] text-slate-300 font-mono-num">
                                          %{bank.baseRatePct} · {bank.termMonths} {lang === 'en' ? 'mo' : 'ay'} · {lang === 'en' ? `Min Score ${bank.minRatingScore}` : `Min Skor ${bank.minRatingScore}`}
                                        </div>
                                        <div className="text-[8.5px] text-amber-300/80">
                                          {lang === 'en' ? bank.conditionEN : bank.conditionTR}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          mutate((d) => {
                                            const r = takeGlobalBankLoan(d, playerC.id, bank.id, bankLoanAmount, rating.score);
                                            return lang === 'en' ? r.msgEN : r.msgTR;
                                          })
                                        }
                                        className="px-2 py-1 rounded bg-emerald-700/80 hover:bg-emerald-600 text-white font-semibold text-[9px] whitespace-nowrap shrink-0"
                                      >
                                        {lang === 'en' ? 'Borrow' : 'Kredi Çek'}
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Bilateral Country-to-Country Loan */}
                              <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                                <div className="font-semibold text-sky-300">
                                  {lang === 'en' ? 'Bilateral Country Loan' : 'İkili Devlet Kredisi Talebi'}
                                </div>
                                <div className="flex gap-1.5">
                                  <select
                                    value={pickedLender}
                                    onChange={(e) => setBilateralLenderId(e.target.value)}
                                    className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100 outline-none"
                                  >
                                    {lenderOptions.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {lang === 'en' ? c.nameEN : c.nameTR}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutate((d) => {
                                        const r = requestBilateralCountryLoan(d, playerC.id, pickedLender, bankLoanAmount);
                                        return lang === 'en' ? r.msgEN : r.msgTR;
                                      })
                                    }
                                    className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold whitespace-nowrap shrink-0"
                                  >
                                    {lang === 'en' ? 'Request' : 'Talep Et'}
                                  </button>
                                </div>
                              </div>

                              {/* Active External Loans */}
                              <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                                <div className="font-semibold text-slate-200 flex justify-between">
                                  <span>{lang === 'en' ? 'Active External Loans' : 'Aktif Dış Krediler'}</span>
                                  <span className="font-mono-num text-amber-300">{extLoans.length}</span>
                                </div>
                                {extLoans.length === 0 ? (
                                  <div className="text-[9.5px] text-slate-500">
                                    {lang === 'en' ? 'No active institutional or bilateral loans.' : 'Aktif banka veya ülke kredisi yok.'}
                                  </div>
                                ) : (
                                  extLoans.map((ln) => (
                                    <div
                                      key={ln.id}
                                      className="p-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 font-mono-num"
                                    >
                                      <div className="min-w-0">
                                        <div className="font-sans font-semibold text-slate-100 truncate">
                                          {lang === 'en' ? ln.lenderNameEN : ln.lenderNameTR}
                                        </div>
                                        <div className="text-[9px] text-slate-400">
                                          {lang === 'en' ? 'Left' : 'Kalan'}: ${ln.remaining.toLocaleString('tr-TR')} · %{ln.annualRatePct} · {ln.monthsLeft} {lang === 'en' ? 'mo' : 'ay'}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          mutate((d) => {
                                            const r = repayExternalLoan(d, playerC.id, ln.id);
                                            return lang === 'en' ? r.msgEN : r.msgTR;
                                          })
                                        }
                                        className="px-2 py-1 rounded bg-amber-600/80 hover:bg-amber-500 text-slate-950 font-sans font-bold text-[9px] whitespace-nowrap shrink-0"
                                      >
                                        {lang === 'en' ? 'Repay' : 'Kapat'}
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}

                  {(politicsSubTab === 'general' || politicsSubTab === 'orgs' || (playerC.isOppositionMode && ['central_bank', 'cabinet'].includes(politicsSubTab))) && (
                    <div className="space-y-3">
                  {politicsSubTab !== 'orgs' && (<>
                  {/* Opposition Lock Mode */}
                  {playerC.isOppositionMode && (
                    <div className="p-3 rounded bg-rose-950/60 border border-rose-500/60 space-y-2">
                      <div className="font-bold text-rose-300">MUHALEFET MODU (Seçim Kaybedildi)</div>
                      <p className="text-[11px] text-slate-300">Vergi ve savaş yetkileri kilitli. Gizli kasanızla iktidarı geri alın:</p>
                      <div className="grid grid-cols-1 gap-1.5">
                        <button onClick={() => mutate((d) => oppositionAttemptCoup(d, playerC.id, 10000, true).msg)} className="py-1.5 px-2 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold">
                          Askeri Darbe Girişimi (Dış Destek + 10.000 Rüşvet)
                        </button>
                        <button onClick={() => mutate((d) => oppositionStartCivilWar(d, playerC.id, 12000, true).msg)} className="py-1.5 px-2 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold">
                          İç Savaş Başlat (Paralı Asker + İhtilal Ordusu)
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Exile Mode + Host Takeover */}
                  {playerC.isExileMode && (() => {
                    const exileHostC = state.countries[playerC.exileHostId || ''];
                    const hostCults = exileHostC
                      ? exileHostC.factions.filter((f) => f.sponsorCountryId === playerC.id && !f.isPurged)
                      : [];
                    const exileHostWars = exileHostC
                      ? sponsoredCivilWars.filter((w) => w.defenders.includes(exileHostC.id))
                      : [];
                    return (
                      <div className="p-3 rounded bg-indigo-950/60 border border-indigo-500/60 space-y-2.5">
                        <div>
                          <div className="font-bold text-indigo-200">
                            SÜRGÜN HÜKÜMETİ ({exileHostC?.nameTR || 'Ev Sahibi'})
                          </div>
                          <div className="text-[10px] text-indigo-200/80">
                            Kişisel servetinizle {exileHostC?.nameTR || 'sığındığınız ülkede'} örgüt veya tarikat kurup yönetimi ele geçirebilirsiniz.
                          </div>
                        </div>

                        {exileHostC && (
                          <button
                            type="button"
                            onClick={() => {
                              setNewFacTargetCountryId(exileHostC.id);
                              setNewFacCivId(exileHostC.civilizationId);
                              setNewFacRelId(exileHostC.religionId);
                              setShowFactionCreator(true);
                            }}
                            className="w-full py-1.5 px-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px]"
                          >
                            {exileHostC.nameTR} İçinde Örgüt / Tarikat Kur (2.500 Gizli Kasa)
                          </button>
                        )}

                        {hostCults.map((hf) => (
                          <div key={hf.id} className="p-2 rounded bg-slate-950/90 border border-indigo-500/40 space-y-1.5 text-[11px]">
                            <div className="flex justify-between gap-2">
                              <span className="font-semibold text-slate-100 truncate">{hf.name}</span>
                              <span className="font-mono-num text-[10px] text-indigo-300 shrink-0">
                                Güç %{Math.round(hf.power)}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-1 text-[10px]">
                              <button
                                type="button"
                                onClick={() => mutate((d) => fundForeignFaction(d, playerC.id, exileHostC!.id, hf.id).msg)}
                                className="py-1 px-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-200 whitespace-nowrap shrink-0"
                              >
                                Güçlendir (2.5K)
                              </button>
                              <button
                                type="button"
                                onClick={() => mutate((d) => attemptExileHostTakeover(d, playerC.id, hf.id, 'coup').msg)}
                                className="py-1 px-1 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                              >
                                Darbe Yap (5.5K)
                              </button>
                              <button
                                type="button"
                                onClick={() => mutate((d) => attemptExileHostTakeover(d, playerC.id, hf.id, 'civil_war').msg)}
                                className="py-1 px-1 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold whitespace-nowrap shrink-0"
                              >
                                İç Savaş (4K)
                              </button>
                            </div>
                          </div>
                        ))}

                        {exileHostWars.map((ew) => (
                          <button
                            key={ew.id}
                            type="button"
                            onClick={() => mutate((d) => assumeExilePartitionControl(d, playerC.id, ew.id).msg)}
                            className="w-full py-1.5 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px]"
                          >
                            Ele Geçirilen Topraklarda İktidara Geç ({ew.name})
                          </button>
                        ))}

                        <div className="grid grid-cols-1 gap-1.5 pt-1 border-t border-indigo-500/30">
                          <button onClick={() => mutate((d) => exileAction(d, playerC.id, 'sleeper_cell').msg)} className="w-full py-1.5 rounded bg-slate-800 border border-slate-700 text-[11px]">
                            Anavatanda Uyuyan Hücre Sabotajı (3.000 Gizli Kasa)
                          </button>
                          <button onClick={() => mutate((d) => exileAction(d, playerC.id, 'return_invasion').msg)} className="w-full py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-[11px]">
                            Anavatana Dönüş Çıkarması (12.000 Gizli Kasa)
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Regency Early Coronation */}
                  {playerC.regentId && (
                    <div className="p-2.5 rounded bg-amber-950/50 border border-amber-500/50 space-y-1.5">
                      <div className="text-amber-300 font-semibold">Naip Konseyi Aktif (Taht Sadakati %{Math.round(playerC.throneLoyalty || 70)})</div>
                      <button onClick={() => mutate((d) => attemptEarlyCoronation(d, playerC.id).msg)} className="w-full py-1.5 rounded bg-amber-500 text-slate-950 font-semibold">
                        16 Yaş Erken Taç Giyme (Naibi Görevden Al)
                      </button>
                    </div>
                  )}

                  {/* Instability & Coup Risk */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-medium">İç İstikrarsızlık & Darbe Riski</span>
                      <span
                        className={`font-mono-num font-semibold ${
                          coupRisk.instabilityScore >= 70
                            ? 'text-rose-400'
                            : coupRisk.instabilityScore >= 48
                            ? 'text-amber-400'
                            : coupRisk.instabilityScore >= 30
                            ? 'text-yellow-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        %{coupRisk.instabilityScore} · {coupRisk.label}
                      </span>
                    </div>
                    <div className="h-1.5 rounded bg-slate-950 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          coupRisk.instabilityScore >= 70
                            ? 'bg-rose-500'
                            : coupRisk.instabilityScore >= 48
                            ? 'bg-amber-500'
                            : coupRisk.instabilityScore >= 30
                            ? 'bg-yellow-400'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${coupRisk.instabilityScore}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Huzursuzluk arttıkça veya meşruiyet düştükçe muhalefet liderleri darbe girişimi başlatabilir.
                    </div>
                  </div>

                  {/* Media Control & OHAL */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex justify-between">
                      <span>Medya & Sansür Kontrolü</span>
                      <span className="font-mono-num text-amber-400">%{playerC.mediaControl}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={playerC.mediaControl}
                      onChange={(e) => mutate((d) => { d.countries[playerC.id].mediaControl = Number(e.target.value); })}
                      className="w-full accent-amber-500"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Sonraki Seçim: {Math.max(0, playerC.nextElectionDay - state.day)} gün</span>
                      <button onClick={() => mutate((d) => triggerArtificialCrisis(d, playerC.id).msg)} className="text-rose-400 hover:underline">
                        OHAL İlan Et (+1 Yıl Ertele)
                      </button>
                    </div>
                  </div>

                  </>)}
                  {politicsSubTab === 'orgs' && (<>
                  {/* Factions / Sects & Player-Controlled Organizations */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-300">
                        Ülke İçi Örgüt & Tarikatlar ({playerC.factions.length})
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowFactionCreator((v) => !v);
                          if (!newFacCivId) setNewFacCivId(playerC.civilizationId);
                          if (!newFacRelId) setNewFacRelId(playerC.religionId);
                          if (!newFacExistingCharId && assignableFactionChars[0]) {
                            setNewFacExistingCharId(assignableFactionChars[0].char.id);
                          }
                        }}
                        className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <UserPlus className="w-3 h-3" />
                        {showFactionCreator ? 'Kapat' : '+ Tarikat / Örgüt Kur'}
                      </button>
                    </div>

                    {showFactionCreator && (() => {
                      const targetFacCid = newFacTargetCountryId || (playerC.isExileMode && playerC.exileHostId ? playerC.exileHostId : playerC.id);
                      const targetFacC = state.countries[targetFacCid] || playerC;
                      const isForeignFac = targetFacCid !== playerC.id;
                      const facCost = playerC.isExileMode ? 2500 : isForeignFac ? 3500 : 2000;
                      return (
                      <div className="p-2.5 rounded bg-slate-900/95 border border-amber-500/40 space-y-2 text-[11px]">
                        <div className="font-semibold text-amber-300">Emrinizde Yeni Örgüt / Tarikat Kur</div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-400">Kurulacak Ülke (Yurt İçi veya Yabancı Devlet)</label>
                          <select
                            value={targetFacCid}
                            onChange={(e) => {
                              const cid = e.target.value;
                              setNewFacTargetCountryId(cid);
                              const tc = state.countries[cid];
                              if (tc) {
                                setNewFacCivId(tc.civilizationId);
                                setNewFacRelId(tc.religionId);
                              }
                            }}
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
                          >
                            <option value={playerC.id}>Kendi Ülkem — {playerC.nameTR}</option>
                            {foreignTargetCountries.map((fc) => (
                              <option key={fc.id} value={fc.id}>
                                #{fc.globalRank} {fc.nameTR} (Yurtdışı Hücre)
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-400">Örgüt / Tarikat Adı</label>
                          <input
                            value={newFacName}
                            onChange={(e) => setNewFacName(e.target.value)}
                            placeholder="Örn: Hilal Tarikatı / Özel İstihbarat Hücresi"
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-400">Yapı Türü</label>
                          <select
                            value={newFacArchetype}
                            onChange={(e) => setNewFacArchetype(e.target.value as Faction['archetype'])}
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
                          >
                            <option value="religious">Tarikat / Dini Cemaat</option>
                            <option value="nationalist">Milliyetçi / Paramiliter Örgüt</option>
                            <option value="bureaucracy">Derin Bürokrasi / İstihbarat Ağı</option>
                            <option value="union">Sendika / Lonca Teşkilatı</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded border border-slate-800">
                          <button
                            type="button"
                            onClick={() => setNewFacLeaderMode('new')}
                            className={`py-1 rounded font-semibold ${
                              newFacLeaderMode === 'new' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            Yeni Lider Belirle
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNewFacLeaderMode('existing');
                              if (!newFacExistingCharId && assignableFactionChars[0]) {
                                setNewFacExistingCharId(assignableFactionChars[0].char.id);
                              }
                            }}
                            className={`py-1 rounded font-semibold ${
                              newFacLeaderMode === 'existing' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            Mevcut Kişi / Çocuk
                          </button>
                        </div>

                        {newFacLeaderMode === 'new' ? (
                          <div className="space-y-1.5">
                            <div className="flex gap-1">
                              <input
                                value={newFacLeaderName}
                                onChange={(e) => setNewFacLeaderName(e.target.value)}
                                placeholder="Lider adı (boşsa kültüre göre)"
                                className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
                              />
                              <button
                                type="button"
                                title="Rastgele isim üret"
                                onClick={() =>
                                  setNewFacLeaderName(
                                    generateRandomPartyLeaderName({
                                      countryId: targetFacC.id,
                                      region: targetFacC.region,
                                      civilizationId: newFacCivId || targetFacC.civilizationId,
                                      gender: newFacGender,
                                    })
                                  )
                                }
                                className="px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300"
                              >
                                <Dices className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1">
                              <select
                                value={newFacGender}
                                onChange={(e) => setNewFacGender(e.target.value as 'male' | 'female')}
                                className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                              >
                                <option value="male">Erkek</option>
                                <option value="female">Kadın</option>
                              </select>
                              <select
                                value={newFacCivId || targetFacC.peopleId || targetFacC.civilizationId}
                                onChange={(e) => setNewFacCivId(e.target.value)}
                                className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                              >
                                {PEOPLES_CATALOG.map((pp) => (
                                  <option key={pp.id} value={pp.id}>
                                    {pp.nameTR}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={newFacRelId || targetFacC.religionId}
                                onChange={(e) => setNewFacRelId(e.target.value)}
                                className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                              >
                                {RELIGIONS.map((rl) => (
                                  <option key={rl.id} value={rl.id}>
                                    {rl.nameTR}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {assignableFactionChars.length > 0 ? (
                              <select
                                value={newFacExistingCharId || assignableFactionChars[0].char.id}
                                onChange={(e) => setNewFacExistingCharId(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
                              >
                                {assignableFactionChars.map(({ char, label }) => (
                                  <option key={char.id} value={char.id}>
                                    {char.name} ({label} · {char.age} yaş)
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <div className="text-[10px] text-amber-300/80 bg-slate-950 p-2 rounded border border-slate-800">
                                Atanabilecek çocuk, eş veya yönetici henüz yok; yeni lider tanımlayabilirsiniz.
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            const charId = newFacExistingCharId || assignableFactionChars[0]?.char.id;
                            mutate((d) => {
                              const res = createPlayerFaction(d, playerC.id, {
                                targetCountryId: targetFacCid,
                                name: newFacName,
                                archetype: newFacArchetype,
                                leaderMode:
                                  newFacLeaderMode === 'existing' && charId ? 'existing' : 'new',
                                existingCharId: charId,
                                leaderName: newFacLeaderName,
                                gender: newFacGender,
                                civilizationId: newFacCivId || targetFacC.civilizationId,
                                religionId: newFacRelId || targetFacC.religionId,
                              });
                              if (res.ok) {
                                setNewFacName('');
                                setNewFacLeaderName('');
                                setShowFactionCreator(false);
                              }
                              return res.msg;
                            });
                          }}
                          className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
                        >
                          {isForeignFac ? `${targetFacC.nameTR} İçinde Kur` : 'Kur'} ({facCost.toLocaleString('tr-TR')} {playerC.currencyCode})
                        </button>
                      </div>
                      );
                    })()}

                    {playerC.factions.map((f) => {
                      const facCiv = getPeopleById(f.civilizationId || playerC.peopleId || playerC.civilizationId);
                      const facRel = RELIGIONS.find((x) => x.id === (f.religionId || playerC.religionId));
                      const isReassignOpen = reassignFacId === f.id;
                      return (
                        <div key={f.id} className={`p-2.5 rounded bg-slate-900 border ${f.betrayalWarningDays ? 'border-amber-500' : f.isPlayerControlled ? 'border-emerald-700/60' : 'border-slate-800'} space-y-1.5`}>
                          <div className="flex justify-between items-start gap-2 font-semibold">
                            <span className={f.isPurged ? 'line-through text-slate-500' : 'text-slate-100'}>
                              {f.name} {f.isTurncoat ? '(Dönek)' : ''}
                              {f.isPlayerControlled && !f.isPurged && (
                                <span className="ml-1.5 text-[10px] font-medium text-emerald-400">· Emrimizde</span>
                              )}
                            </span>
                            <span className="font-mono-num text-[11px] shrink-0">
                              Güç %{Math.round(f.power)} · Sadakat %{Math.round(f.loyalty)}
                            </span>
                          </div>

                          {(f.leaderName || f.isPlayerControlled || f.sponsorCountryId) && (
                            <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-x-1.5">
                              <span>
                                Lider: <span className="text-slate-200 font-medium">{f.leaderName || 'Belirtilmedi'}</span>
                              </span>
                              <span>·</span>
                              <span>{facCiv?.nameTR || f.civilizationId || playerC.civilizationId}</span>
                              <span>·</span>
                              <span>{facRel?.nameTR || f.religionId || playerC.religionId}</span>
                              {f.sponsorCountryId && f.sponsorCountryId !== playerC.id && (
                                <span className="text-rose-400 font-semibold">
                                  · Dış Destekli ({state.countries[f.sponsorCountryId]?.nameTR || f.sponsorCountryId})
                                </span>
                              )}
                            </div>
                          )}

                          {f.betrayalWarningDays !== undefined && (
                            <div className="p-1.5 rounded bg-amber-950/70 border border-amber-500/60 text-[11px] text-amber-200 space-y-1">
                              <div>İHANET ALARMI: {f.betrayalWarningDays} gün kaldı!</div>
                              <div className="flex gap-1">
                                <button onClick={() => mutate((d) => resolveBetrayalIntervention(d, playerC.id, f.id, 'negotiate').msg)} className="px-2 py-0.5 rounded bg-emerald-700 text-white">Pazarlık</button>
                                <button onClick={() => mutate((d) => resolveBetrayalIntervention(d, playerC.id, f.id, 'preemptive_strike').msg)} className="px-2 py-0.5 rounded bg-rose-700 text-white">Baskın</button>
                                <button onClick={() => mutate((d) => resolveBetrayalIntervention(d, playerC.id, f.id, 'replace_leader').msg)} className="px-2 py-0.5 rounded bg-blue-700 text-white">Lider Değiştir</button>
                              </div>
                            </div>
                          )}

                          {!f.isPurged && (
                            <div className="flex gap-1 text-[11px]">
                              <button onClick={() => mutate((d) => factionAction(d, playerC.id, f.id, 'bribe').msg)} className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700">Rüşvet</button>
                              <button onClick={() => mutate((d) => factionAction(d, playerC.id, f.id, 'grant_ministry').msg)} className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700">Bakanlık Ver</button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isReassignOpen) {
                                    setReassignFacId(null);
                                  } else {
                                    setReassignFacId(f.id);
                                    setReassignMode(assignableFactionChars.length > 0 ? 'existing' : 'new');
                                    setReassignCharId(assignableFactionChars[0]?.char.id || '');
                                    setReassignCivId(f.civilizationId || playerC.civilizationId);
                                    setReassignRelId(f.religionId || playerC.religionId);
                                  }
                                }}
                                className="px-2 py-1 rounded bg-sky-900/60 hover:bg-sky-800 text-sky-200 whitespace-nowrap shrink-0"
                              >
                                Lider Ata
                              </button>
                              <button onClick={() => mutate((d) => factionAction(d, playerC.id, f.id, 'purge').msg)} className="flex-1 py-1 rounded bg-rose-900/50 hover:bg-rose-800 text-rose-200">Temiz Eller</button>
                            </div>
                          )}

                          {isReassignOpen && !f.isPurged && (
                            <div className="p-2 rounded bg-slate-950 border border-sky-700/50 space-y-1.5 text-[11px]">
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() => setReassignMode('existing')}
                                  className={`py-1 rounded font-semibold ${
                                    reassignMode === 'existing' ? 'bg-sky-600 text-white' : 'bg-slate-900 text-slate-300'
                                  }`}
                                >
                                  Mevcut Kişi / Çocuk
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReassignMode('new')}
                                  className={`py-1 rounded font-semibold ${
                                    reassignMode === 'new' ? 'bg-sky-600 text-white' : 'bg-slate-900 text-slate-300'
                                  }`}
                                >
                                  Yeni İsim Ata
                                </button>
                              </div>

                              {reassignMode === 'existing' ? (
                                assignableFactionChars.length > 0 ? (
                                  <select
                                    value={reassignCharId || assignableFactionChars[0].char.id}
                                    onChange={(e) => setReassignCharId(e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
                                  >
                                    {assignableFactionChars.map(({ char, label }) => (
                                      <option key={char.id} value={char.id}>
                                        {char.name} ({label} · {char.age} yaş)
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <div className="text-[10px] text-slate-400">
                                    Atanabilecek çocuk veya görevli yok; yeni isim seçeneğini kullanın.
                                  </div>
                                )
                              ) : (
                                <div className="space-y-1">
                                  <input
                                    value={reassignName}
                                    onChange={(e) => setReassignName(e.target.value)}
                                    placeholder="Yeni lider adı"
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
                                  />
                                  <div className="grid grid-cols-3 gap-1">
                                    <select
                                      value={reassignGender}
                                      onChange={(e) => setReassignGender(e.target.value as 'male' | 'female')}
                                      className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                                    >
                                      <option value="male">Erkek</option>
                                      <option value="female">Kadın</option>
                                    </select>
                                    <select
                                      value={reassignCivId || playerC.peopleId || playerC.civilizationId}
                                      onChange={(e) => setReassignCivId(e.target.value)}
                                      className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                                    >
                                      {PEOPLES_CATALOG.map((pp) => (
                                        <option key={pp.id} value={pp.id}>
                                          {pp.nameTR}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={reassignRelId || playerC.religionId}
                                      onChange={(e) => setReassignRelId(e.target.value)}
                                      className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                                    >
                                      {RELIGIONS.map((rl) => (
                                        <option key={rl.id} value={rl.id}>
                                          {rl.nameTR}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              )}

                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const charId = reassignCharId || assignableFactionChars[0]?.char.id;
                                    mutate((d) => {
                                      const res = assignFactionLeader(d, playerC.id, f.id, {
                                        leaderMode: reassignMode === 'existing' && charId ? 'existing' : 'new',
                                        existingCharId: charId,
                                        leaderName: reassignName,
                                        gender: reassignGender,
                                        civilizationId: reassignCivId || playerC.civilizationId,
                                        religionId: reassignRelId || playerC.religionId,
                                      });
                                      if (res.ok) {
                                        setReassignName('');
                                        setReassignFacId(null);
                                      }
                                      return res.msg;
                                    });
                                  }}
                                  className="flex-1 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                                >
                                  Atamayı Onayla
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReassignFacId(null)}
                                  className="px-2 py-1 rounded bg-slate-800 text-slate-300"
                                >
                                  İptal
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Foreign Player-Sponsored Sects/Organizations & Sponsored Civil Wars */}
                  {(foreignSponsoredFactions.length > 0 || sponsoredCivilWars.length > 0) && (
                    <div className="space-y-2">
                      <div className="font-semibold text-amber-300 flex items-center justify-between">
                        <span>Yurtdışı Bağlı Örgütler & İç Savaşlar</span>
                        <span className="text-[10px] font-mono-num text-slate-400">
                          {foreignSponsoredFactions.length} Hücre · {sponsoredCivilWars.length} İç Savaş
                        </span>
                      </div>

                      {foreignSponsoredFactions.map(({ country: fc, faction: ff }) => (
                        <div
                          key={`${fc.id}_${ff.id}`}
                          className="p-2.5 rounded bg-slate-900 border border-amber-600/40 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-100 truncate">
                                {ff.name} <span className="text-[10px] text-amber-400 font-normal">({fc.nameTR})</span>
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                Lider: <span className="text-slate-200">{ff.leaderName || 'Bilinmiyor'}</span>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono-num text-slate-300 whitespace-nowrap shrink-0">
                              Güç %{Math.round(ff.power)} · Sadakat %{Math.round(ff.loyalty)}
                            </span>
                          </div>
                          <div className="flex gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => mutate((d) => fundForeignFaction(d, playerC.id, fc.id, ff.id).msg)}
                              className="flex-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 text-amber-200 font-medium whitespace-nowrap shrink-0"
                            >
                              {lang === 'en' ? `Arm (${formatCurrencyAmount(2500, playerC, { lang })})` : `Silahlandır (${formatCurrencyAmount(2500, playerC, { lang })})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => mutate((d) => launchForeignFactionCivilWar(d, playerC.id, fc.id, ff.id).msg)}
                              className="flex-1 py-1 px-2 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold whitespace-nowrap shrink-0"
                            >
                              {lang === 'en' ? `Start Civil War (${formatCurrencyAmount(4000, playerC, { lang })})` : `İç Savaş Başlat (${formatCurrencyAmount(4000, playerC, { lang })})`}
                            </button>
                          </div>
                        </div>
                      ))}

                      {sponsoredCivilWars.map((w) => {
                        const rebelCid = w.attackers.find((id) => id.startsWith('CIV_')) || w.attackers[0];
                        const targetCid = w.defenders[0];
                        const rebelC = state.countries[rebelCid];
                        const targetCty = state.countries[targetCid];
                        const heldProvs = Object.values(state.provinces).filter(
                          (p) => p.owner === rebelCid || p.occupiedBy === rebelCid
                        );
                        const customName = partitionNameByWar[w.id] || '';
                        const makeVassal = partitionVassalByWar[w.id] ?? true;
                        return (
                          <div
                            key={w.id}
                            className="p-2.5 rounded bg-rose-950/35 border border-rose-500/50 space-y-2 text-[11px]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-rose-200 truncate">{w.name}</div>
                                <div className="text-[10px] text-slate-300 font-mono-num">
                                  İsyancı: {rebelC?.nameTR || rebelCid} · Toprak/İşgal: {heldProvs.length} İl · Skor: {w.warScore > 0 ? `+${w.warScore}` : w.warScore}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onFocusCountry(targetCid)}
                                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-sky-300 hover:text-white whitespace-nowrap shrink-0"
                              >
                                Odakla
                              </button>
                            </div>
                            <input
                              value={customName}
                              onChange={(e) =>
                                setPartitionNameByWar((prev) => ({ ...prev, [w.id]: e.target.value }))
                              }
                              placeholder={`Yeni Devlet Adı (Boşsa: ${rebelC?.nameTR || 'Yeni Cumhuriyet'})`}
                              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                            />
                            <label className="flex items-center gap-1.5 text-[10px] text-slate-300">
                              <input
                                type="checkbox"
                                checked={makeVassal}
                                onChange={(e) =>
                                  setPartitionVassalByWar((prev) => ({ ...prev, [w.id]: e.target.checked }))
                                }
                              />
                              Yeni Devleti Müttefikimiz / Vasal Devlet Olarak Kur
                            </label>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={heldProvs.length === 0}
                                onClick={() =>
                                  mutate((d) => {
                                    const res = settleSponsoredCivilWarPartition(d, w.id, {
                                      newStateName: customName,
                                      makeVassal,
                                    });
                                    return res.msg;
                                  })
                                }
                                className="flex-1 py-1.5 px-2 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-[11px]"
                              >
                                Kazanılan Topraklarla Barış & Devlet Kur ({heldProvs.length} İl)
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenWarScreen(w.id)}
                                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium whitespace-nowrap shrink-0"
                              >
                                Cephe
                              </button>
                            </div>
                            {targetCty && (
                              <div className="text-[10px] text-slate-400">
                                Not: {targetCty.nameTR} tamamen düşmese bile ele geçirilen {heldProvs.length} ilde yeni devlet kurulur.
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  </>)}
                  {politicsSubTab !== 'orgs' && (<>
                  {/* Political Alliances & Parties */}
                  {(() => {
                    ensurePartyAlliances(playerC, lang);
                    ensureMunicipalitiesInitialized(state, playerC);
                    const alliances = getPartyAllianceSummaries(state, playerC, lang);
                    const ownProvsList = Object.values(state.provinces).filter((pr) => pr.owner === playerC.id);
                    return (
                      <div className="space-y-2.5">
                        <div className="p-2.5 cmd-surface space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center justify-between">
                            <span>{lang === 'en' ? 'Political Alliances & Coalitions' : 'Siyasi Parti İttifakları & Bloklar'}</span>
                            <span className="font-mono-num text-slate-400">{alliances.length}</span>
                          </div>
                          <div className="space-y-1">
                            {alliances.map((al) => (
                              <div key={al.allianceId} className="px-2 py-1.5 rounded bg-slate-950 border border-slate-800/90 flex items-center justify-between gap-2 text-[10px]">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: al.color }} />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-100 truncate">
                                      {al.allianceName}
                                      {al.isRuling && <span className="ml-1.5 text-[9px] text-amber-400">{lang === 'en' ? '· Ruling' : '· İktidar'}</span>}
                                    </div>
                                    <div className="text-[9px] text-slate-400 truncate">
                                      {al.parties.map((x) => x.name.split('(')[0].trim()).slice(0, 4).join(', ')}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-right font-mono-num shrink-0">
                                  <div className="font-bold text-slate-100">%{Math.round(al.totalPopularity)}</div>
                                  <div className="text-[9px] text-sky-300">{al.municipalityCount} {lang === 'en' ? 'cities' : 'bel.'}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="font-semibold text-slate-300">{lang === 'en' ? 'Political Parties' : 'Siyasi Partiler'}</div>
                          {(() => {
                            const myParty = playerC.parties.find((x) => x.isRuling) || playerC.parties[0];
                            return playerC.parties.map((p) => {
                              const muniCount = ownProvsList.filter((pr) => pr.mayorPartyId === p.id).length;
                              const isSelf = myParty && p.id === myParty.id;
                              const isAllied = Boolean(myParty && !isSelf && p.allianceName && myParty.allianceName && p.allianceName === myParty.allianceName);
                              return (
                                <div key={p.id} className="px-2.5 py-1.5 cmd-surface space-y-1.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className={`truncate flex items-center gap-1.5 ${p.isBanned ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: p.allianceColor || '#64748b' }} />
                                        <span className="truncate font-medium">{p.name}</span>
                                        <span className="font-mono-num text-[10px] text-amber-300 shrink-0">%{p.popularity}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                        {p.allianceName && <span style={{ color: p.allianceColor || '#94a3b8' }}>{p.allianceName}</span>}
                                        {p.leaderName && <span> · {p.leaderName}</span>}
                                        <span className="text-sky-300 font-mono-num"> · {muniCount} {lang === 'en' ? 'cities' : 'belediye'}</span>
                                        {p.isRuling ? <span className="ml-1 text-amber-400">{lang === 'en' ? '· Ruling' : '· İktidar'}</span> : null}
                                      </div>
                                    </div>
                                    {!playerC.isOppositionMode && !p.isRuling && !p.isBanned && (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => banPoliticalParty(d, playerC.id, p.id).msg)}
                                        className="text-[10px] text-rose-400 hover:underline shrink-0"
                                      >
                                        {lang === 'en' ? 'Ban' : 'Kapat'}
                                      </button>
                                    )}
                                  </div>
                                  {!isSelf && !p.isBanned && (
                                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-800/70">
                                      {isAllied ? (
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => breakPartyAlliance(d, playerC.id, p.id).msg)}
                                          className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 font-semibold text-[9.5px] transition"
                                        >
                                          {lang === 'en' ? 'End Alliance' : 'İttifakı Sonlandır'}
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => formPartyAlliance(d, playerC.id, p.id).msg)}
                                          className="px-2 py-1 rounded bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/40 text-emerald-200 font-semibold text-[9.5px] transition"
                                        >
                                          {lang === 'en' ? 'Form Alliance' : 'İttifak Yap'}
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    );
                  })()}
                  </>)}
                    </div>
                  )}

                  {/* Sub-Tab 2: 7 Social Classes, Expectations & Demands */}
                  {politicsSubTab === 'classes' && (() => {
                    const classesMap = playerC.socialClasses;
                    const activeDemands = playerC.socialClassDemands || [];
                    const classHistory = playerC.socialClassHistory || [];
                    const profiles = Object.values(SOCIAL_CLASS_PROFILES);
                    const suppressCost = Math.round(Math.max(400, (playerC.economy.monthlyIncome || 1200) * 0.25));

                    return (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-amber-300">
                            {t(lang, 'clsBalanceTitle')}
                          </span>
                          <span className="font-mono-num text-[10px] text-slate-400">
                            {activeDemands.length} Talep
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded border border-slate-800 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setClassesSubView('groups')}
                            className={`py-1 rounded font-semibold transition ${
                              classesSubView === 'groups'
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {t(lang, 'clsSubClasses')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setClassesSubView('history')}
                            className={`py-1 rounded font-semibold transition ${
                              classesSubView === 'history'
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {t(lang, 'clsSubHistory')} ({classHistory.length})
                          </button>
                        </div>

                        {!classesMap ? (
                          <button
                            type="button"
                            onClick={() =>
                              mutate((d) => {
                                initializeGovernanceForCountry(d, d.countries[playerC.id]);
                                ensureSocialClassesInitialized(d.countries[playerC.id]);
                                return 'Toplumsal sınıflar ve beklenti mekanizmaları yüklendi.';
                              })
                            }
                            className="w-full py-2 rounded bg-amber-500 text-slate-950 font-semibold text-xs"
                          >
                            Toplumsal Sınıfları Başlat
                          </button>
                        ) : classesSubView === 'history' ? (
                          <div className="space-y-1.5">
                            {classHistory.length === 0 ? (
                              <div className="p-3 rounded bg-slate-900 border border-slate-800 text-center text-[11px] text-slate-400">
                                {t(lang, 'clsNoHistory')}
                              </div>
                            ) : (
                              classHistory.slice(0, 30).map((item) => {
                                const prof = SOCIAL_CLASS_PROFILES[item.classId];
                                const badgeCls =
                                  item.resolution === 'fulfilled' || item.resolution === 'negotiated'
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                    : item.resolution === 'partial'
                                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                                    : 'bg-rose-500/20 text-rose-300 border-rose-500/40';
                                return (
                                  <div
                                    key={item.id}
                                    className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1 text-[10px]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-slate-100 truncate">
                                        {prof?.nameTR || item.classId}: {item.titleFallback}
                                      </span>
                                      <span className={`px-1.5 py-0.5 rounded border font-semibold shrink-0 ${badgeCls}`}>
                                        {item.resolution}
                                      </span>
                                    </div>
                                    <div className="text-slate-400">{item.outcomeSummary}</div>
                                    <div className="text-[9px] text-slate-500 font-mono-num">{item.dateStr}</div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {/* Active Demands Deck */}
                            {activeDemands.length === 0 ? (
                              <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
                                {t(lang, 'clsNoDemands')}
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="text-[11px] font-semibold text-rose-300">
                                  {t(lang, 'clsActiveDemand')} ({activeDemands.length})
                                </div>
                                {activeDemands.map((dem) => {
                                  const prof = SOCIAL_CLASS_PROFILES[dem.classId];
                                  const daysLeft = Math.max(0, dem.deadlineDay - state.day);
                                  const negChance = Math.round(getNegotiationSuccessChance(playerC, dem) * 100);
                                  const ministerMeta = MINISTER_ROLE_META[prof.ministerRole];
                                  const ministerSkill = playerC.ministers?.[prof.ministerRole]?.skill ?? 50;
                                  const urgBadge =
                                    dem.urgency === 'high'
                                      ? 'bg-rose-500/25 text-rose-200 border-rose-500/50'
                                      : dem.urgency === 'medium'
                                      ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                                      : 'bg-sky-500/20 text-sky-200 border-sky-500/40';
                                  const urgLabel =
                                    dem.urgency === 'high'
                                      ? t(lang, 'clsUrgencyHigh')
                                      : dem.urgency === 'medium'
                                      ? t(lang, 'clsUrgencyMed')
                                      : t(lang, 'clsUrgencyLow');
                                  const opposingEntries = Object.entries(dem.opposingImpacts || {}) as Array<[SocialClassId, number]>;

                                  return (
                                    <div
                                      key={dem.id}
                                      className="p-2.5 rounded bg-slate-900 border border-amber-500/45 space-y-2 text-[10px]"
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <div className="font-semibold text-amber-300 text-[11px] truncate">
                                            {prof.nameTR} · {dem.titleFallback}
                                          </div>
                                          <div className="text-slate-300 mt-0.5 leading-snug">{dem.descFallback}</div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1 shrink-0">
                                          <span className={`px-1.5 py-0.5 rounded border font-semibold ${urgBadge}`}>
                                            {urgLabel}
                                          </span>
                                          <span className="font-mono-num text-slate-400">
                                            {daysLeft} {t(lang, 'clsDaysLeft')}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap gap-1 font-mono-num text-[9px]">
                                        {dem.costBase > 0 && (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300">
                                            Maliyet: {formatCurrencyAmount(dem.costBase, playerC, { lang })}
                                          </span>
                                        )}
                                        {dem.taxDelta ? (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-sky-300">
                                            Vergi {dem.taxDelta > 0 ? `+${dem.taxDelta}` : dem.taxDelta}%
                                          </span>
                                        ) : null}
                                        {dem.welfareDelta ? (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-emerald-300">
                                            Refah +{dem.welfareDelta}%
                                          </span>
                                        ) : null}
                                        {dem.militarySpendDelta ? (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-emerald-300">
                                            Savunma +{dem.militarySpendDelta}%
                                          </span>
                                        ) : null}
                                        {dem.interestDelta ? (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-sky-300">
                                            Faiz {dem.interestDelta}%
                                          </span>
                                        ) : null}
                                      </div>

                                      {opposingEntries.length > 0 && (
                                        <div className="text-[9px] text-rose-300 flex flex-wrap gap-1.5">
                                          <span className="text-slate-400">{t(lang, 'clsOpposingPreview')}:</span>
                                          {opposingEntries.map(([oid, delta]) => (
                                            <span key={oid} className="font-mono-num">
                                              {SOCIAL_CLASS_PROFILES[oid]?.nameTR || oid} {delta > 0 ? `+${delta}` : delta}
                                            </span>
                                          ))}
                                        </div>
                                      )}

                                      <div className="text-[9px] text-sky-300 bg-slate-950/70 border border-slate-800 rounded px-2 py-1">
                                        {ministerMeta?.titleTR || prof.ministerRole} (Yetkinlik %{Math.round(ministerSkill)}): Müzakere başarı olasılığı %{negChance}
                                      </div>

                                      <div className="grid grid-cols-3 gap-1">
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => resolveDemand(d, playerC.id, dem.id, 'fulfill').msg)}
                                          className="py-1 px-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold truncate"
                                        >
                                          {t(lang, 'clsFulfill')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => resolveDemand(d, playerC.id, dem.id, 'partial').msg)}
                                          className="py-1 px-1.5 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold truncate"
                                        >
                                          {t(lang, 'clsPartial')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => resolveDemand(d, playerC.id, dem.id, 'negotiate').msg)}
                                          className="py-1 px-1.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold truncate"
                                        >
                                          {t(lang, 'clsNegotiate')} (%{negChance})
                                        </button>
                                      </div>
                                      <div className="grid grid-cols-2 gap-1">
                                        <button
                                          type="button"
                                          disabled={dem.postponedCount >= 1}
                                          onClick={() => mutate((d) => resolveDemand(d, playerC.id, dem.id, 'postpone').msg)}
                                          className="py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-semibold"
                                        >
                                          {t(lang, 'clsDelay')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => resolveDemand(d, playerC.id, dem.id, 'reject').msg)}
                                          className="py-1 px-1.5 rounded bg-rose-900/80 hover:bg-rose-800 text-rose-100 font-semibold"
                                        >
                                          {t(lang, 'clsReject')}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* 7 Social Class Cards */}
                            {profiles.map((prof) => {
                              const st = classesMap[prof.id];
                              const happy = Math.round(st?.happiness ?? 55);
                              const patience = Math.round(st?.patience ?? prof.basePatience);
                              const org = Math.round(st?.organization ?? prof.baseOrganization);
                              const anger = Math.round(st?.anger ?? 12);
                              const influence = Math.round(st?.influencePower ?? 50);
                              const isSuppressed = Boolean(st?.suppressedUntilDay && st.suppressedUntilDay > state.day);
                              const isStrike = Boolean(st?.strikeActiveUntilDay && st.strikeActiveUntilDay > state.day);

                              const barColor =
                                happy >= 65 ? 'bg-emerald-500' : happy >= 42 ? 'bg-amber-500' : 'bg-rose-500';
                              const textColor =
                                happy >= 65 ? 'text-emerald-400' : happy >= 42 ? 'text-amber-300' : 'text-rose-400';

                              return (
                                <div key={prof.id} className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <div className="min-w-0">
                                      <span className="font-semibold text-slate-100">{prof.nameTR}</span>
                                      <span className="text-slate-400 ml-1.5 font-mono-num text-[10px]">
                                        %{st?.populationShare ?? 12} · {prof.leanTR}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {isStrike && (
                                        <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-500/50 text-rose-200 text-[9px] font-semibold">
                                          {t(lang, 'clsStrikeBadge')}
                                        </span>
                                      )}
                                      {isSuppressed && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[9px] font-semibold">
                                          {t(lang, 'clsSuppressedBadge')} ({Math.max(1, (st?.suppressedUntilDay || state.day) - state.day)}g)
                                        </span>
                                      )}
                                      <span className={`font-mono-num font-bold ${textColor}`}>%{happy}</span>
                                    </div>
                                  </div>

                                  <div className="h-1.5 rounded bg-slate-950 overflow-hidden">
                                    <div className={`h-full ${barColor} transition-all`} style={{ width: `${happy}%` }} />
                                  </div>

                                  <div className="grid grid-cols-4 gap-1 font-mono-num text-[9px] text-center">
                                    <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                                      <div className="text-slate-400">{t(lang, 'clsPatience')}</div>
                                      <div className="text-sky-300 font-bold">{patience}</div>
                                    </div>
                                    <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                                      <div className="text-slate-400">{t(lang, 'clsOrganization')}</div>
                                      <div className="text-slate-200 font-bold">{org}</div>
                                    </div>
                                    <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                                      <div className="text-slate-400">{t(lang, 'clsAnger')}</div>
                                      <div className={`font-bold ${anger >= 45 ? 'text-rose-400' : 'text-amber-300'}`}>{anger}</div>
                                    </div>
                                    <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                                      <div className="text-slate-400">{t(lang, 'clsInfluence')}</div>
                                      <div className="text-emerald-300 font-bold">{influence}</div>
                                    </div>
                                  </div>

                                  <div className="space-y-1 pt-0.5 border-t border-slate-800/70">
                                    <div className="text-[9px] font-semibold text-slate-400 uppercase">
                                      {t(lang, 'clsExpectations')}
                                    </div>
                                    {prof.expectations.map((spec) => {
                                      const ev = spec.evaluate(state, playerC);
                                      return (
                                        <div key={spec.id} className="flex items-center justify-between gap-2 text-[10px]">
                                          <span className="flex items-center gap-1 min-w-0 truncate text-slate-300">
                                            {ev.met ? (
                                              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                                            ) : (
                                              <XCircle className="w-3 h-3 text-rose-400 shrink-0" />
                                            )}
                                            <span className="truncate">{spec.fallbackLabel}</span>
                                          </span>
                                          <span className={`font-mono-num shrink-0 ${ev.met ? 'text-emerald-400' : 'text-rose-300'}`}>
                                            {ev.currentDisplay} <span className="text-slate-500">({ev.thresholdDisplay})</span>
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/70 text-[10px]">
                                    <span className="text-slate-500">
                                      {MINISTER_ROLE_META[prof.ministerRole]?.titleTR || prof.ministerRole}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isSuppressed}
                                      onClick={() => mutate((d) => suppressClassMovement(d, playerC.id, prof.id).msg)}
                                      className="px-2 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 disabled:opacity-40 border border-rose-500/40 text-rose-200 font-semibold"
                                    >
                                      {t(lang, 'clsSuppress')} · {formatCurrencyAmount(suppressCost, playerC, { lang })}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Sub-Tab 3: Parliament & 6 Law Categories */}
                  {politicsSubTab === 'parliament' && (() => {
                    const parl = playerC.parliament;
                    return (
                      <div className="space-y-2.5">
                        {!parl ? (
                          <button
                            type="button"
                            onClick={() => mutate((d) => { initializeGovernanceForCountry(d, d.countries[playerC.id]); return 'Meclis ve yasa sistemi başlatıldı.'; })}
                            className="w-full py-2 rounded bg-amber-500 text-slate-950 font-semibold text-xs"
                          >
                            Meclisi Başlat
                          </button>
                        ) : (
                          <>
                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-slate-200">
                                  Meclis Dağılımı ({parl.totalSeats} Sandalye)
                                </span>
                                <span className="font-mono-num text-amber-300">
                                  İktidar {parl.rulingSeats} / Muhalefet {parl.totalSeats - parl.rulingSeats}
                                </span>
                              </div>
                              <div className="h-2 rounded bg-rose-950/80 overflow-hidden flex">
                                <div
                                  className="h-full bg-emerald-500 transition-all"
                                  style={{ width: `${Math.round((parl.rulingSeats / parl.totalSeats) * 100)}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-slate-400">
                                <span>
                                  {playerC.government === 'republic' || playerC.government === 'monarchy'
                                    ? 'Yasa için mecliste ≥ 276 oy gerekir.'
                                    : 'Otoriter rejim: Yetersiz destekte KHK ile geçirilebilir.'}
                                </span>
                              </div>
                              <label className="flex items-center gap-1.5 text-[10px] text-amber-200 pt-1">
                                <input
                                  type="checkbox"
                                  checked={lawLobbySpend}
                                  onChange={(e) => setLawLobbySpend(e.target.checked)}
                                />
                                Meclis Kulisi & Lobi Harcaması (1.500 Bütçe · +36 Vekil Desteği)
                              </label>
                              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => callSnapElection(d, playerC.id).msg)}
                                  className="py-1.5 px-2 rounded bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-amber-200 font-semibold whitespace-nowrap shrink-0"
                                >
                                  Erken Seçim (14g)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => callNoConfidenceVote(d, playerC.id).msg)}
                                  className="py-1.5 px-2 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-200 font-semibold whitespace-nowrap shrink-0"
                                >
                                  Güven Oylaması
                                </button>
                              </div>
                            </div>

                            {parl.lastBillResult && (
                              <div
                                className={`p-2 rounded border text-[11px] flex justify-between gap-2 ${
                                  parl.lastBillResult.passed
                                    ? 'bg-emerald-950/40 border-emerald-600/50 text-emerald-200'
                                    : 'bg-rose-950/40 border-rose-600/50 text-rose-200'
                                }`}
                              >
                                <span className="truncate">{parl.lastBillResult.msg}</span>
                                <span className="font-mono-num shrink-0">
                                  {parl.lastBillResult.passed ? 'KABUL' : 'RED'} ({parl.lastBillResult.yesSeats}-{parl.lastBillResult.noSeats})
                                </span>
                              </div>
                            )}

                            <div className="space-y-2">
                              {LAW_CATALOG.map((law) => {
                                const currentTier = parl.laws[law.id as LawCategoryId] ?? 1;
                                return (
                                  <div key={law.id} className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-semibold text-slate-100">{law.nameTR}</span>
                                      <span className="text-[10px] text-amber-400 font-mono-num">
                                        {law.tiers[currentTier]?.nameTR}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-1 text-[10px]">
                                      {law.tiers.map((t) => {
                                        const isActive = currentTier === t.tier;
                                        return (
                                          <button
                                            key={t.tier}
                                            type="button"
                                            disabled={isActive}
                                            onClick={() =>
                                              mutate((d) =>
                                                proposeParliamentLaw(d, playerC.id, law.id as LawCategoryId, t.tier, lawLobbySpend ? 1500 : 0).msg
                                              )
                                            }
                                            title={t.descTR}
                                            className={`py-1.5 px-1.5 rounded border text-center leading-tight ${
                                              isActive
                                                ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-semibold'
                                                : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
                                            }`}
                                          >
                                            {t.nameTR}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      Etki: {law.tiers[currentTier]?.descTR}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            {/* Parliament Conscription & Policy Motions */}
                            {(() => {
                              const pol = getCountryConscriptionPolicy(playerC);
                              return (
                                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2 mt-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="text-[11px] font-semibold text-amber-300">
                                      {lang === 'en' ? 'Parliament Motions & Conscription Bills' : 'Meclis Teklifleri & Zorunlu Askerlik'}
                                    </div>
                                    <span className="text-[9.5px] font-mono-num text-sky-300">
                                      {pol.months} {lang === 'en' ? 'mo' : 'ay'} · {pol.crossBorderApproved ? (lang === 'en' ? 'Cross-Border OK' : 'Sınır Ötesi Onaylı') : (lang === 'en' ? 'Domestic Only' : 'Yurtiçi')}
                                    </span>
                                  </div>
                                  <div className="space-y-1.5 max-h-80 overflow-y-auto pr-0.5">
                                    {PARLIAMENT_MOTIONS_CATALOG.map((mot) => (
                                      <div
                                        key={mot.id}
                                        className="p-2 rounded bg-slate-950 border border-slate-800/90 flex items-start justify-between gap-2"
                                      >
                                        <div className="min-w-0">
                                          <div className="text-[10.5px] font-semibold text-slate-100">
                                            {lang === 'en' ? mot.titleEN : mot.titleTR}
                                          </div>
                                          <div className="text-[9px] text-slate-400 leading-snug">
                                            {lang === 'en' ? mot.descEN : mot.descTR}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            mutate((d) => {
                                              const r = submitParliamentMotion(d, playerC.id, mot.id, lawLobbySpend ? 1500 : 0);
                                              return lang === 'en' ? r.msgEN : r.msgTR;
                                            })
                                          }
                                          className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/40 text-amber-200 font-semibold text-[9px] whitespace-nowrap shrink-0 transition"
                                        >
                                          {lang === 'en' ? 'Vote' : 'Oyla'}
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })()}
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* Sub-Tab 4: Cabinet Minister Rivalry & Full Real Ministry Roster */}
                  {!playerC.isOppositionMode && politicsSubTab === 'cabinet' && (() => {
                    const minsList = playerC.ministers ? Object.values(playerC.ministers) : [];
                    const fullRoster = playerC.fullCabinetMembers || [];
                    return (
                      <div className="space-y-2">
                        <div className="text-[11px] text-slate-400">
                          Bakanlar arası güç dengesini yönetin. İhtiraslı bakanlar rakiplerini itibarsızlaştırabilir veya liderliğe göz dikebilir.
                        </div>
                        {minsList.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => mutate((d) => { initializeGovernanceForCountry(d, d.countries[playerC.id]); return 'Kabine bakanları atandı.'; })}
                            className="w-full py-2 rounded bg-amber-500 text-slate-950 font-semibold text-xs"
                          >
                            Kabineyi Kur
                          </button>
                        ) : (
                          <>
                            {minsList.map((m) => {
                              const meta = MINISTER_ROLE_META[m.role as MinisterRole];
                              const rivalMeta = m.rivalRole ? MINISTER_ROLE_META[m.rivalRole as MinisterRole] : null;
                              const isDiscredited = (m.discreditedUntilDay || 0) > state.day;
                              return (
                                <div key={m.role} className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="text-[11px] font-semibold text-slate-100 truncate">
                                        {m.name} <span className="text-amber-400 font-normal">· {meta?.titleTR}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-400 font-mono-num">
                                        Yetkinlik {m.skill} · Sadakat %{Math.round(m.loyalty)} · İhtiras %{Math.round(m.ambition)} · Güç %{Math.round(m.influence)}
                                      </div>
                                      <div className="text-[10px] text-slate-400">
                                        {rivalMeta ? `Rakip: ${rivalMeta.titleTR}` : 'Rakip Yok'}
                                        {m.alliedRoles.length > 0
                                          ? ` · İttifak: ${m.alliedRoles.map((ar) => MINISTER_ROLE_META[ar as MinisterRole]?.titleTR).join(', ')}`
                                          : ''}
                                        {isDiscredited ? ' · İtibar Kaybı Aktif' : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-5 gap-1 text-[10px]">
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => performMinisterAction(d, playerC.id, m.role, 'mediate').msg)}
                                      className="py-1 px-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0"
                                    >
                                      Uzlaştır
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => performMinisterAction(d, playerC.id, m.role, 'back').msg)}
                                      className="py-1 px-1 rounded bg-emerald-900/50 hover:bg-emerald-800 text-emerald-200 whitespace-nowrap shrink-0"
                                    >
                                      Destekle
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => performMinisterAction(d, playerC.id, m.role, 'ally').msg)}
                                      className="py-1 px-1 rounded bg-sky-900/50 hover:bg-sky-800 text-sky-200 whitespace-nowrap shrink-0"
                                    >
                                      İttifak
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => performMinisterAction(d, playerC.id, m.role, 'discredit').msg)}
                                      className="py-1 px-1 rounded bg-amber-900/50 hover:bg-amber-800 text-amber-200 whitespace-nowrap shrink-0"
                                    >
                                      Yıprat
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => performMinisterAction(d, playerC.id, m.role, 'dismiss').msg)}
                                      className="py-1 px-1 rounded bg-rose-900/60 hover:bg-rose-800 text-rose-200 whitespace-nowrap shrink-0"
                                    >
                                      Azlet
                                    </button>
                                  </div>
                                </div>
                              );
                            })}

                            {fullRoster.length > 0 && (
                              <div className="p-2.5 rounded bg-slate-900/90 border border-slate-800 space-y-1.5">
                                <div className="text-[11px] font-semibold text-amber-300 flex items-center justify-between">
                                  <span>Kabine Tam Listesi (Bakanlıklar)</span>
                                  <span className="font-mono-num text-slate-400">{fullRoster.length} Makam</span>
                                </div>
                                <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                                  {fullRoster.map((cm, idx) => (
                                    <div key={`${cm.ministryTR}_${idx}`} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-950 border border-slate-800/80 text-[10px]">
                                      <div className="min-w-0">
                                        <div className="text-slate-100 font-semibold truncate">{cm.name}</div>
                                        <div className="text-slate-400 truncate">{cm.ministryTR}</div>
                                      </div>
                                      <span className="font-mono-num text-amber-400 shrink-0">Yet. {cm.skill}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            {/* Executive Cabinet Directives (Bakanlar Kurulu Genelgeleri) */}
                            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2 mt-2">
                              <div className="text-[11px] font-semibold text-amber-300">
                                {lang === 'en' ? 'Cabinet Executive Directives' : 'Bakanlar Kurulu Genelgeleri'}
                              </div>
                              <div className="space-y-1.5">
                                {CABINET_DIRECTIVES_CATALOG.map((dir) => (
                                  <div
                                    key={dir.id}
                                    className="p-2 rounded bg-slate-950 border border-slate-800/90 flex items-start justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[10.5px] font-semibold text-slate-100">
                                        {lang === 'en' ? dir.titleEN : dir.titleTR}
                                      </div>
                                      <div className="text-[9px] text-slate-400 leading-snug">
                                        {lang === 'en' ? dir.descEN : dir.descTR}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        mutate((d) => {
                                          const r = executeCabinetDirective(d, playerC.id, dir.id);
                                          return lang === 'en' ? r.msgEN : r.msgTR;
                                        })
                                      }
                                      className="px-2 py-1 rounded bg-sky-600/80 hover:bg-sky-500 text-white font-mono-num font-semibold text-[9px] whitespace-nowrap shrink-0 transition"
                                    >
                                      ${dir.cost.toLocaleString('tr-TR')}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* Secrets replaced by Tarikatlar & Örgütler; Disasters/Crises removed (available in dedicated panel) */}

                  {/* Wave 2 Diagnostics & Decision Controls */}
                  <div className="p-2.5 rounded bg-slate-900/90 border border-slate-800 space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Karar Olayları & İnceleme Araçları
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => mutate((d) => triggerSpecificDecisionEvent(d).msg)}
                        className="py-1.5 px-2 rounded bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/40 text-amber-200 font-semibold"
                      >
                        Karar Olayı Tetikle
                      </button>
                      {onOpenDecisionHistory && (
                        <button
                          type="button"
                          onClick={onOpenDecisionHistory}
                          className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                        >
                          Karar Geçmişi ({(state.decisionHistory || []).length})
                        </button>
                      )}
                      {onOpenPortraitGallery && (
                        <button
                          type="button"
                          onClick={onOpenPortraitGallery}
                          className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                        >
                          Portre Galerisi (30)
                        </button>
                      )}
                      {onOpenMissingTranslations && (
                        <button
                          type="button"
                          onClick={onOpenMissingTranslations}
                          className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold flex items-center justify-center gap-1"
                        >
                          <Languages className="w-3 h-3" />
                          Çeviri Denetimi
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* MILITARY TAB */}
              {activeTab === 'military' && (
                playerC.isOppositionMode ? (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-sky-950/40 border border-sky-500/35 space-y-2">
                      <div className="flex items-center gap-2 text-sky-300 font-bold text-xs">
                        <Lock className="w-4 h-4 shrink-0" />
                        <span>{lang === 'en' ? 'Opposition Defense Policy Stance' : 'Muhalefet Savunma Politikası'}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {lang === 'en'
                          ? 'Armed forces, generals and military deployments are commanded exclusively by the ruling government until you win the election.'
                          : 'Ordu komutası, general atamaları ve askerî harekât yetkisi yalnızca iktidar hükümetine aittir. Seçimi kazandığınızda başkomutanlık yetkisi açılır.'}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono-num">
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'National Forces' : 'Aktif Birlik'}</div>
                        <div className="text-xs font-bold text-amber-300 mt-0.5">{myArmies.length}</div>
                      </div>
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Troop Pay' : 'Asker Maaş Oranı'}</div>
                        <div className="text-xs font-bold text-emerald-400 mt-0.5">%{playerC.economy.militaryPayRate ?? 100}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => mutate((d) => { ensureOppositionCampaign(d.countries[playerC.id], d); return runOppositionCampaignAction(d, playerC.id, 'rally').msg; })}
                      className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-[11px]"
                    >
                      {lang === 'en'
                        ? `Hold Veterans & Defense Reform Rally (${formatCurrencyAmount(450, playerC, { lang })})`
                        : `Savunma & Şehit Aileleri Reform Mitingi (${formatCurrencyAmount(450, playerC, { lang })})`}
                    </button>
                  </div>
                ) : (
                <div className="space-y-3">
                  {/* 4-KPI Strip (includes Askere Alınabilir manpower pool) */}
                  {(() => {
                    const conscription = getCountryConscriptionStatus(state, playerC.id);
                    return (
                      <div className="grid grid-cols-4 gap-1">
                        <div className="cmd-kpi-cell px-1.5">
                          <div className="cmd-section-label text-[9px]">{lang === 'en' ? 'Units' : 'Birlikler'}</div>
                          <div className="font-mono-num text-[11px] font-bold text-amber-300 mt-0.5">{myArmies.length}</div>
                        </div>
                        <div className="cmd-kpi-cell px-1.5">
                          <div className="cmd-section-label text-[9px]">{lang === 'en' ? 'Power' : 'Toplam Güç'}</div>
                          <div className="font-mono-num text-[11px] font-bold text-emerald-400 mt-0.5 truncate">
                            {myArmies.reduce((s, a) => s + a.manpower, 0).toLocaleString('tr-TR')}
                          </div>
                        </div>
                        <div className="cmd-kpi-cell px-1.5">
                          <div className="cmd-section-label text-[9px]">{lang === 'en' ? 'Fronts' : 'Aktif Cephe'}</div>
                          <div className={`font-mono-num text-[11px] font-bold mt-0.5 ${myWars.length > 0 ? 'text-rose-400' : 'text-slate-200'}`}>
                            {myWars.length}
                          </div>
                        </div>
                        <div className="cmd-kpi-cell px-1.5">
                          <div className="cmd-section-label text-[9px] truncate">{lang === 'en' ? 'Recruitable' : 'Alınabilir'}</div>
                          <div className="font-mono-num text-[11px] font-bold text-sky-300 mt-0.5 truncate">
                            {conscription.remainingPool.toLocaleString('tr-TR')}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Active Wars & Invite Allies / Rivals + Conscript Infantry */}
                  {!state.statelessOrg?.active && (() => {
                    const cPol = getCountryConscriptionPolicy(playerC);
                    const homeProv =
                      (selectedProv && selectedProv.owner === playerC.id ? selectedProv : null) ||
                      Object.values(state.provinces).find((p) => p.owner === playerC.id);
                    const inviteCandidates = Object.values(state.countries)
                      .filter((c) => c.id !== playerC.id && !c.isStatelessOrg)
                      .sort((a, b) => (a.rank || 999) - (b.rank || 999))
                      .slice(0, 24);
                    const pickedInvite = inviteCandidates.some((c) => c.id === warInviteTargetId)
                      ? warInviteTargetId
                      : inviteCandidates[0]?.id || '';
                    return (
                      <div className="space-y-2">
                        {cPol.months > 0 && homeProv && (
                          <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 text-[10px]">
                            <div className="min-w-0">
                              <div className="font-semibold text-sky-300 truncate">
                                {lang === 'en' ? `Conscript Infantry (${cPol.months} mo)` : `Zorunlu Piyade (${cPol.months} ay)`}
                              </div>
                              <div className="text-[9px] text-slate-400">
                                {cPol.crossBorderApproved
                                  ? lang === 'en' ? 'Cross-border mandate active' : 'Sınır ötesi yetki onaylı'
                                  : lang === 'en' ? 'Domestic defense only' : 'Yalnızca yurtiçi savunma'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                mutate((d) => {
                                  const r = recruitConscriptInfantry(d, playerC.id, homeProv.id);
                                  return lang === 'en' ? r.msgEN : r.msgTR;
                                })
                              }
                              className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[9.5px] whitespace-nowrap shrink-0"
                            >
                              {lang === 'en' ? 'Draft' : 'Tertiple'}
                            </button>
                          </div>
                        )}
                        {myWars.length > 0 && (
                          <div className="p-2.5 rounded-lg bg-rose-950/25 border border-rose-800/50 space-y-2 text-[10px]">
                            <div className="font-semibold text-rose-300 flex items-center justify-between">
                              <span>{lang === 'en' ? 'Active Wars & Coalition Invite' : 'Aktif Savaşlar & Katılım Daveti'}</span>
                              <span className="font-mono-num">{myWars.length}</span>
                            </div>
                            {myWars.map((w) => {
                              const enemies = w.attackers.includes(playerC.id) ? w.defenders : w.attackers;
                              const enemyNames = enemies.map((id) => (lang === 'en' ? state.countries[id]?.nameEN : state.countries[id]?.nameTR) || id).join(', ');
                              return (
                                <div key={w.id} className="p-2 rounded bg-slate-950/85 border border-slate-800 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-100 truncate">
                                      vs {enemyNames}
                                    </span>
                                    <span className="font-mono-num text-[9.5px] text-amber-300 shrink-0">
                                      {w.warScore > 0 ? `+${Math.round(w.warScore)}` : Math.round(w.warScore)}%
                                    </span>
                                  </div>
                                  <div className="flex gap-1.5">
                                    <select
                                      value={pickedInvite}
                                      onChange={(e) => setWarInviteTargetId(e.target.value)}
                                      className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[9.5px] text-slate-100 outline-none"
                                    >
                                      {inviteCandidates
                                        .filter((c) => !w.attackers.includes(c.id) && !w.defenders.includes(c.id))
                                        .map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {lang === 'en' ? c.nameEN : c.nameTR}
                                          </option>
                                        ))}
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        mutate((d) => {
                                          const r = inviteCountryToJoinWar(d, w.id, playerC.id, pickedInvite);
                                          return lang === 'en' ? r.msgEN : r.msgTR;
                                        })
                                      }
                                      className="px-2 py-1 rounded bg-rose-600/85 hover:bg-rose-500 text-white font-semibold text-[9px] whitespace-nowrap shrink-0"
                                    >
                                      {lang === 'en' ? 'Invite' : 'Davet Et'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Military Sub-Tabs (includes dedicated Active Wars tab for both orgs and states) */}
                  <div className={`cmd-subtabs grid gap-1 text-[9.5px] ${state.statelessOrg?.active ? 'grid-cols-3' : 'grid-cols-5'}`}>
                    {(
                      state.statelessOrg?.active
                        ? ([
                            ['forces', lang === 'en' ? 'Forces' : 'Kuvvet'],
                            ['armies', lang === 'en' ? `Armies (${myArmies.length})` : `Ordu (${myArmies.length})`],
                            ['wars', lang === 'en' ? `Wars (${Object.keys(state.wars).length})` : `Savaş (${Object.keys(state.wars).length})`],
                          ] as const)
                        : ([
                            ['forces', lang === 'en' ? 'Forces' : 'Kuvvet'],
                            ['armies', lang === 'en' ? `Armies (${myArmies.length})` : `Ordu (${myArmies.length})`],
                            ['wars', lang === 'en' ? `Wars (${Object.keys(state.wars).length})` : `Savaş (${Object.keys(state.wars).length})`],
                            ['veterans', lang === 'en' ? 'Vets' : 'Gazi'],
                            ['intel', lang === 'en' ? 'Intel' : 'İstihb.'],
                          ] as const)
                    ).map(([id, lbl]) => {
                      const intelAlert =
                        id === 'intel'
                          ? (state.weakStateAidRequests || []).filter((r) => r.status === 'pending').length
                          : 0;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setMilSubTab(id)}
                          className={`cmd-tab-btn relative py-1.5 px-0.5 shrink-0 truncate ${
                            milSubTab === id ? 'cmd-tab-active' : 'cmd-tab-idle'
                          }`}
                        >
                          {lbl}
                          {intelAlert > 0 && (
                            <span className="ml-0.5 inline-flex items-center justify-center px-1 rounded bg-rose-600 text-white font-mono-num text-[9px] leading-tight">
                              {intelAlert}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* DEDICATED ACTIVE WARS SUBTAB: Our Wars & World Wars */}
                  {milSubTab === 'wars' && (() => {
                    const allWars = Object.values(state.wars || {});
                    const globalWars = allWars.filter(
                      (w) => !w.attackers.includes(playerC.id) && !w.defenders.includes(playerC.id)
                    );
                    const inviteCandidates = Object.values(state.countries)
                      .filter((c) => c.id !== playerC.id && !c.isStatelessOrg)
                      .sort((a, b) => (a.rank || 999) - (b.rank || 999))
                      .slice(0, 28);
                    const pickedInvite = inviteCandidates.some((c) => c.id === warInviteTargetId)
                      ? warInviteTargetId
                      : inviteCandidates[0]?.id || '';
                    return (
                      <div className="space-y-2.5 text-[10px]">
                        <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                          <button
                            type="button"
                            onClick={() => setWarsScope('mine')}
                            className={`py-1.5 rounded font-semibold transition ${
                              warsScope === 'mine' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-slate-100'
                            }`}
                          >
                            {lang === 'en' ? `Our Wars (${myWars.length})` : `Bizim Savaşlarımız (${myWars.length})`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setWarsScope('world')}
                            className={`py-1.5 rounded font-semibold transition ${
                              warsScope === 'world' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-100'
                            }`}
                          >
                            {lang === 'en' ? `World Wars (${globalWars.length})` : `Dünyadaki Savaşlar (${globalWars.length})`}
                          </button>
                        </div>

                        {warsScope === 'mine' && (
                          myWars.length === 0 ? (
                            <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-slate-400 text-center">
                              {lang === 'en' ? 'You are currently at peace.' : 'Şu anda aktif bir savaşta değilsiniz.'}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {myWars.map((w) => {
                                const enemies = w.attackers.includes(playerC.id) ? w.defenders : w.attackers;
                                const alliesSide = w.attackers.includes(playerC.id) ? w.attackers : w.defenders;
                                const enemyNames = enemies.map((id) => (lang === 'en' ? state.countries[id]?.nameEN : state.countries[id]?.nameTR) || id).join(', ');
                                const allyNames = alliesSide.map((id) => (lang === 'en' ? state.countries[id]?.nameEN : state.countries[id]?.nameTR) || id).join(', ');
                                return (
                                  <div key={w.id} className="p-2.5 rounded-lg bg-rose-950/25 border border-rose-800/50 space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="font-bold text-rose-100 truncate">{w.name}</div>
                                        <div className="text-[9px] text-slate-300 truncate">{allyNames} <span className="text-rose-400">vs</span> {enemyNames}</div>
                                      </div>
                                      <span className="font-mono-num font-bold text-amber-300 shrink-0">
                                        {w.warScore > 0 ? `+${Math.round(w.warScore)}` : Math.round(w.warScore)}%
                                      </span>
                                    </div>
                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => onOpenWarScreen(w.id)}
                                        className="px-2.5 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold whitespace-nowrap shrink-0"
                                      >
                                        {lang === 'en' ? 'War Room' : 'Cepheyi Aç'}
                                      </button>
                                      {!state.statelessOrg?.active && (
                                        <>
                                          <select
                                            value={pickedInvite}
                                            onChange={(e) => setWarInviteTargetId(e.target.value)}
                                            className="flex-1 min-w-0 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[9.5px] text-slate-100 outline-none"
                                          >
                                            {inviteCandidates
                                              .filter((c) => !w.attackers.includes(c.id) && !w.defenders.includes(c.id))
                                              .map((c) => (
                                                <option key={c.id} value={c.id}>{lang === 'en' ? c.nameEN : c.nameTR}</option>
                                              ))}
                                          </select>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              mutate((d) => {
                                                const r = inviteCountryToJoinWar(d, w.id, playerC.id, pickedInvite);
                                                return lang === 'en' ? r.msgEN : r.msgTR;
                                              })
                                            }
                                            className="px-2 py-1 rounded bg-amber-500/85 hover:bg-amber-400 text-slate-950 font-bold whitespace-nowrap shrink-0"
                                          >
                                            {lang === 'en' ? 'Invite' : 'Davet Et'}
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}

                        {warsScope === 'world' && (
                          globalWars.length === 0 ? (
                            <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-slate-400 text-center">
                              {lang === 'en' ? 'No other active global wars.' : 'Dünyada devam eden başka aktif savaş yok.'}
                            </div>
                          ) : (
                            <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
                              {globalWars.map((w) => {
                                const atkNames = w.attackers.map((id) => (lang === 'en' ? state.countries[id]?.nameEN : state.countries[id]?.nameTR) || id).join(', ');
                                const defNames = w.defenders.map((id) => (lang === 'en' ? state.countries[id]?.nameEN : state.countries[id]?.nameTR) || id).join(', ');
                                const atkElig = checkWarJoinEligibility(state, w.id, playerC.id, 'attackers');
                                const defElig = checkWarJoinEligibility(state, w.id, playerC.id, 'defenders');
                                return (
                                  <div key={w.id} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="font-semibold text-slate-100 truncate">{w.name}</div>
                                        <div className="text-[9px] text-slate-400 truncate">
                                          <span className="text-rose-300">{atkNames}</span> vs <span className="text-sky-300">{defNames}</span>
                                        </div>
                                      </div>
                                      <span className="font-mono-num text-[9.5px] text-amber-300 shrink-0">{Math.round(w.warScore)}%</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        disabled={!atkElig.eligible}
                                        title={lang === 'en' ? atkElig.reasonEN : atkElig.reasonTR}
                                        onClick={() =>
                                          mutate((d) => {
                                            const r = joinExistingWarAsParty(d, w.id, playerC.id, 'attackers');
                                            return lang === 'en' ? r.msgEN : r.msgTR;
                                          })
                                        }
                                        className="py-1 px-1.5 rounded bg-rose-700/80 hover:bg-rose-600 disabled:opacity-35 text-white font-semibold text-[9px] truncate"
                                      >
                                        {lang === 'en' ? 'Join Attackers' : 'Saldırana Katıl'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={!defElig.eligible}
                                        title={lang === 'en' ? defElig.reasonEN : defElig.reasonTR}
                                        onClick={() =>
                                          mutate((d) => {
                                            const r = joinExistingWarAsParty(d, w.id, playerC.id, 'defenders');
                                            return lang === 'en' ? r.msgEN : r.msgTR;
                                          })
                                        }
                                        className="py-1 px-1.5 rounded bg-sky-700/80 hover:bg-sky-600 disabled:opacity-35 text-white font-semibold text-[9px] truncate"
                                      >
                                        {lang === 'en' ? 'Join Defenders' : 'Savunana Katıl'}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}
                      </div>
                    );
                  })()}

                  {milSubTab === 'forces' && (
                    <div className="space-y-3">

                  {/* Active Naval Territorial Waters Warnings */}
                  {myNavalWarnings.length > 0 && (
                    <div className="p-2.5 rounded bg-orange-950/45 border border-orange-500/60 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-orange-200">
                        <span className="flex items-center gap-1.5">
                          <Anchor className="w-3.5 h-3.5 text-orange-400" />
                          Karasuları İhlal Uyarıları ({myNavalWarnings.length})
                        </span>
                        <span className="text-[10px] text-orange-300/90">Süre dolunca savaş açılır</span>
                      </div>
                      {myNavalWarnings.map((nw) => {
                        const rem = Math.max(0, nw.deadlineDay - state.day);
                        const isPlayerTrespasser = nw.trespasserCountryId === playerC.id;
                        const otherCid = isPlayerTrespasser ? nw.ownerCountryId : nw.trespasserCountryId;
                        const otherName = state.countries[otherCid]?.nameTR || otherCid;
                        return (
                          <div key={nw.id} className="p-2 rounded bg-slate-950/80 border border-orange-500/40 space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-stone-100 truncate">
                                {isPlayerTrespasser
                                  ? `${otherName} Karasuları (${nw.provinceName})`
                                  : `${otherName} Donanması (${nw.provinceName})`}
                              </span>
                              <span className="font-mono-num text-orange-300 font-bold whitespace-nowrap shrink-0">
                                {rem} gün
                              </span>
                            </div>
                            <div className="flex gap-1.5 text-[10px]">
                              <button
                                type="button"
                                onClick={() => onFocusProvince(nw.provinceId)}
                                className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                              >
                                Konuma Odaklan
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetCountryId(otherCid);
                                  onSetTab('diplomacy');
                                }}
                                className="flex-1 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
                              >
                                Askeri Geçiş / İttifak
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Categorized Unit Recruitment: Kara / Hava / Deniz */}
                  {(() => {
                    const navalCapTotal = getCountryNavalTransportCapacity(state, playerC.id);
                    const navalCapUsed = getUsedNavalTransportLoad(state, playerC.id);
                    const playerAirbases = Object.values(state.provinces).filter(
                      (p) => p.owner === playerC.id && (p.buildings.airbase || 0) > 0
                    );
                    const capitalProv = Object.values(state.provinces).find((p) => p.owner === playerC.id && p.isCapital);
                    const coastalTargetProv =
                      selectedProv?.owner === playerC.id && hasWaterPortCapability(selectedProv)
                        ? selectedProv
                        : playerFirstCoastalProv;
                    const coastalTargetPid = coastalTargetProv?.id;
                    const isOrgMode = Boolean(state.statelessOrg?.active && playerC.isStatelessOrg);
                    const orgBaseList = state.statelessOrg?.baseProvinceIds || [];
                    const landTargetPid = isOrgMode
                      ? selectedProv && (selectedProv.owner === playerC.id || orgBaseList.includes(selectedProv.id))
                        ? selectedProv.id
                        : orgBaseList[0] ?? capitalProv?.id
                      : selectedProv?.owner === playerC.id
                        ? selectedProv.id
                        : capitalProv?.id;
                    const airTargetProv =
                      selectedProv?.owner === playerC.id && ((selectedProv.buildings.airbase || 0) > 0 || selectedProv.isCapital)
                        ? selectedProv
                        : playerAirbases[0] || capitalProv;

                    const branchUnits = isOrgMode
                      ? [...STATELESS_ORG_ALLOWED_UNITS]
                      : (Object.keys(UNIT_COSTS) as UnitType[]).filter((u) => {
                          if (UNIT_COSTS[u].category !== recruitBranch) return false;
                          const eraMeta = getEraAndCountryUnitInfo(state, playerC, u);
                          // Hide strictly anachronistic units; keep tank/mech visible in 1914 only with lock note
                          if (!eraMeta.available && u !== 'armor' && u !== 'mechanized') return false;
                          return true;
                        });

                    const freeAirTransports = myArmies.filter((a) => isAirTransportUnit(a.unitType));
                    const selectedLandArmy = selectedArmyIds
                      .map((id) => state.armies[id])
                      .find((a) => a && a.ownerId === playerC.id && UNIT_COSTS[a.unitType]?.category === 'land');

                    const navalPrecheck =
                      recruitBranch === 'navy'
                        ? canSpawnNavalInProvince(state, playerC.id, coastalTargetProv || undefined, selectedNavalUnitType)
                        : { ok: true };

                    return (
                      <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-200 truncate">
                            Birlik Kur ({recruitBranch === 'navy'
                              ? coastalTargetProv
                                ? coastalTargetProv.name
                                : 'Kıyı / Göl Limanı Yok'
                              : recruitBranch === 'air'
                                ? airTargetProv?.name || playerC.capital
                                : landTargetPid !== undefined
                                  ? state.provinces[landTargetPid]?.name
                                  : playerC.capital})
                          </span>
                          {!isOrgMode && (
                            <span className="text-[10px] font-mono-num text-cyan-300 whitespace-nowrap shrink-0">
                              Deniz Nakliye: {navalCapUsed.toLocaleString('tr-TR')} / {navalCapTotal.toLocaleString('tr-TR')}
                            </span>
                          )}
                        </div>

                        {isOrgMode && state.statelessOrg && (() => {
                          const pool = computeOrgCombatManpower(state);
                          const stck = state.statelessOrg.equipmentStock || { rifles: 0, machineGuns: 0, ammoCrates: 0, vests: 0, medkits: 0 };
                          return (
                            <div className="space-y-2 p-2 rounded-lg bg-purple-950/35 border border-purple-500/30 text-[10px]">
                              <div className="flex items-center justify-between gap-2 text-purple-200">
                                <span className="flex items-center gap-1 font-semibold">
                                  <Lock className="w-3 h-3 text-amber-300" />
                                  {lang === 'en' ? 'Combat-Eligible Pool:' : 'Savaşabilir Üye Limiti:'}
                                </span>
                                <span className="font-mono-num">
                                  <b className="text-emerald-300">{pool.available.toLocaleString('tr-TR')}</b>
                                  <span className="text-slate-400"> / {pool.eligibleTotal.toLocaleString('tr-TR')}</span>
                                </span>
                              </div>
                              <div className="grid grid-cols-5 gap-1 pt-1 border-t border-purple-500/20">
                                {ORG_EQUIPMENT_CATALOG.map((eq) => (
                                  <button
                                    key={eq.key}
                                    type="button"
                                    title={`${lang === 'en' ? eq.nameEN : eq.nameTR} (+${eq.bundleQty} = $${eq.cost})`}
                                    onClick={() => {
                                      const draft: GameState = {
                                        ...state,
                                        countries: { ...state.countries },
                                        statelessOrg: {
                                          ...state.statelessOrg!,
                                          baseProvinceIds: [...(state.statelessOrg!.baseProvinceIds || [])],
                                          equipmentStock: { ...stck },
                                          actionLog: [...state.statelessOrg!.actionLog],
                                        },
                                      };
                                      if (draft.countries[state.statelessOrg!.orgId]) {
                                        draft.countries[state.statelessOrg!.orgId] = {
                                          ...draft.countries[state.statelessOrg!.orgId],
                                          economy: { ...draft.countries[state.statelessOrg!.orgId].economy },
                                        };
                                      }
                                      const res = orgBuyEquipment(draft, eq.key, 1);
                                      notify(lang === 'en' ? res.msgEN : res.msgTR);
                                      if (res.ok) onUpdateState(draft);
                                    }}
                                    className="py-1 px-1 rounded bg-slate-950/80 hover:bg-amber-500/20 border border-slate-800 hover:border-amber-400/50 text-center transition"
                                  >
                                    <div className="text-[8px] text-slate-400 truncate">
                                      {eq.key === 'rifles' ? 'Tüfek' : eq.key === 'machineGuns' ? 'Mak.' : eq.key === 'ammoCrates' ? 'Müh.' : eq.key === 'vests' ? 'Yelek' : 'Sıhh.'}
                                    </div>
                                    <div className="font-mono-num text-[10px] font-bold text-emerald-300">
                                      {stck[eq.key] || 0}
                                    </div>
                                    <div className="font-mono-num text-[8px] text-amber-300">+${eq.cost}</div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Branch Tabs */}
                        {!isOrgMode && (
                        <div className="grid grid-cols-3 gap-1 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => setRecruitBranch('land')}
                            className={`py-1.5 rounded flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition ${
                              recruitBranch === 'land'
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                            }`}
                          >
                            <Shield className="w-3 h-3" /> Kara
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecruitBranch('air')}
                            className={`py-1.5 rounded flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition ${
                              recruitBranch === 'air'
                                ? 'bg-sky-500 text-slate-950'
                                : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                            }`}
                          >
                            <Plane className="w-3 h-3" /> Hava
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecruitBranch('navy')}
                            className={`py-1.5 rounded flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition ${
                              recruitBranch === 'navy'
                                ? 'bg-cyan-500 text-slate-950'
                                : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                            }`}
                          >
                            <Anchor className="w-3 h-3" /> Deniz
                          </button>
                        </div>
                        )}

                        {/* Branch Context Guidance */}
                        {recruitBranch === 'air' && (
                          <div className="flex items-center justify-between gap-2 text-[10px] text-sky-300/90">
                            <span className="truncate">
                              Hava Üsleri: {playerAirbases.length} il · Nakliye uçağını seçili kara ordusuna bağlayın
                            </span>
                            {selectedProv?.owner === playerC.id && (
                              <button
                                type="button"
                                onClick={() => mutate((d) => constructBuilding(d, playerC.id, selectedProv.id, 'airbase').msg)}
                                className="text-amber-300 hover:underline whitespace-nowrap shrink-0"
                              >
                                + Hava Üssü Kur
                              </button>
                            )}
                          </div>
                        )}
                        {recruitBranch === 'navy' && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[10px] text-cyan-300/90">
                              <span className="truncate">
                                {coastalTargetProv
                                  ? `${coastalTargetProv.name} · Liman Sv.${coastalTargetProv.buildings?.port || 0}${coastalTargetProv.isLakePortOnly ? ' (Kapalı Göl)' : ''}`
                                  : 'Haritada kıyı, boğaz veya büyük göl iliniz seçin'}
                              </span>
                              {coastalTargetProv && (coastalTargetProv.buildings?.port || 0) <= 0 && (
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => constructBuilding(d, playerC.id, coastalTargetProv.id, 'port').msg)}
                                  className="text-amber-300 hover:underline whitespace-nowrap shrink-0 font-semibold"
                                >
                                  + Askeri Liman Kur
                                </button>
                              )}
                            </div>
                            {!navalPrecheck.ok && navalPrecheck.reasonTR && (
                              <div className="px-2 py-1 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[10px]">
                                {navalPrecheck.reasonTR}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Branch Unit Cards */}
                        <div className="space-y-1">
                          {branchUnits.map((uType) => {
                            const spec = UNIT_COSTS[uType];
                            const targetPid =
                              !isOrgMode && recruitBranch === 'navy'
                                ? coastalTargetPid
                                : !isOrgMode && recruitBranch === 'air'
                                  ? airTargetProv?.id
                                  : landTargetPid;
                            const targetProvObj = targetPid !== undefined ? state.provinces[targetPid] : undefined;

                            // Org-mode exact light infantry specs, cost, manpower & gear checks
                            const orgLt = isOrgMode ? (uType as 'militia' | 'infantry' | 'mg_infantry') : null;
                            const orgSpec = orgLt ? ORG_LIGHT_UNIT_SPECS[orgLt] : null;
                            const orgReq = orgLt ? ORG_UNIT_GEAR_REQ[orgLt] : null;
                            const orgPool = isOrgMode ? computeOrgCombatManpower(state) : null;
                            const orgStock = isOrgMode ? (state.statelessOrg?.equipmentStock || { rifles: 0, machineGuns: 0, ammoCrates: 0, vests: 0, medkits: 0 }) : null;
                            const orgHasGear = orgReq && orgStock
                              ? ORG_EQUIPMENT_CATALOG.every((eq) => (orgStock[eq.key] || 0) >= orgReq[eq.key])
                              : true;
                            const orgCanRecruit = isOrgMode && orgSpec && orgPool && state.statelessOrg
                              ? state.statelessOrg.funding >= orgSpec.cost && orgPool.available >= orgSpec.mp && orgHasGear && targetPid !== undefined
                              : true;

                            const eraMeta = !isOrgMode ? getEraAndCountryUnitInfo(state, playerC, uType) : null;
                            const displayCost = isOrgMode && orgSpec
                              ? orgSpec.cost
                              : getUnitRecruitCost(targetProvObj, uType);
                            const displayManpower = isOrgMode && orgSpec ? orgSpec.mp : spec.manpower;
                            const displayName = isOrgMode && orgSpec
                              ? (lang === 'en' ? orgSpec.nameEN : orgSpec.nameTR)
                              : (lang === 'en' ? eraMeta?.nameEN || spec.nameEN : eraMeta?.nameTR || spec.nameTR);
                            const displayDesc = isOrgMode && orgSpec
                              ? spec.descTR
                              : (lang === 'en' ? eraMeta?.descEN || spec.descTR : eraMeta?.descTR || spec.descTR);

                            const needsDedicatedAirbase =
                              !isOrgMode &&
                              (uType === 'bomber' || uType === 'air_transport_heavy') &&
                              !(targetPid !== undefined && (state.provinces[targetPid]?.buildings.airbase || 0) > 0);
                            const isSelectedNavy = !isOrgMode && recruitBranch === 'navy' && selectedNavalUnitType === uType;
                            const navalCheckThis =
                              !isOrgMode && recruitBranch === 'navy'
                                ? canSpawnNavalInProvince(state, playerC.id, coastalTargetProv || undefined, uType)
                                : { ok: true };
                            return (
                              <button
                                key={uType}
                                type="button"
                                disabled={
                                  isOrgMode
                                    ? !orgCanRecruit
                                    : recruitBranch !== 'navy' && (targetPid === undefined || needsDedicatedAirbase)
                                }
                                onClick={() => {
                                  if (isOrgMode && targetPid !== undefined && state.statelessOrg) {
                                    const orgRef = state.statelessOrg;
                                    const draft: GameState = {
                                      ...state,
                                      countries: { ...state.countries },
                                      armies: { ...state.armies },
                                      statelessOrg: {
                                        ...orgRef,
                                        baseProvinceIds: [...(orgRef.baseProvinceIds || [])],
                                        equipmentStock: orgRef.equipmentStock ? { ...orgRef.equipmentStock } : undefined,
                                        actionLog: [...orgRef.actionLog],
                                      },
                                    };
                                    if (draft.countries[orgRef.orgId]) {
                                      draft.countries[orgRef.orgId] = {
                                        ...draft.countries[orgRef.orgId],
                                        economy: { ...draft.countries[orgRef.orgId].economy },
                                      };
                                    }
                                    const res = orgRecruitUnitAtCenter(draft, targetPid, uType);
                                    notify(lang === 'en' ? res.msgEN : res.msgTR);
                                    if (res.ok) onUpdateState(draft);
                                  } else if (recruitBranch === 'navy') {
                                    setSelectedNavalUnitType(uType);
                                  } else if (targetPid !== undefined) {
                                    mutate((d) => recruitUnit(d, playerC.id, targetPid, uType).msg);
                                  }
                                }}
                                className={`w-full p-2 rounded text-left flex items-center justify-between gap-2 border transition ${
                                  isSelectedNavy
                                    ? 'bg-cyan-950/70 border-cyan-400'
                                    : 'bg-slate-950 hover:bg-slate-800 border-slate-800 disabled:opacity-45'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-slate-100 font-semibold flex items-center gap-1.5">
                                    {!isOrgMode && recruitBranch === 'navy' ? (
                                      <Anchor className="w-3 h-3 text-cyan-400 shrink-0" />
                                    ) : !isOrgMode && recruitBranch === 'air' ? (
                                      <Plane className="w-3 h-3 text-sky-400 shrink-0" />
                                    ) : (
                                      <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                                    )}
                                    <span className="truncate">{displayName}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                    {displayDesc}
                                    {!isOrgMode && eraMeta && !eraMeta.available && (
                                      <span className="ml-1 text-amber-400 font-semibold">
                                        ({lang === 'en' ? eraMeta.reasonEN : eraMeta.reasonTR})
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-300 font-mono-num mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span>{(displayManpower / 1000).toFixed(1)}K {lang === 'en' ? 'Troops' : 'Asker'} · {lang === 'en' ? 'Pwr' : 'Güç'} {spec.power}x</span>
                                    {!isOrgMode && (spec.usesFuel ? (
                                      <span className="px-1 py-0.2 rounded bg-sky-950/80 border border-sky-700/50 text-sky-300 text-[9px]">
                                        Yakıtlı ({spec.fuelIntensity}x)
                                      </span>
                                    ) : (
                                      <span className="px-1 py-0.2 rounded bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 text-[9px]">
                                        Yakıt Gerekmez
                                      </span>
                                    ))}
                                    {!isOrgMode && spec.navalTransportCapacity ? `· +${(spec.navalTransportCapacity / 1000).toFixed(0)}K Deniz` : ''}
                                    {!isOrgMode && spec.airTransportCapacity ? `· +${(spec.airTransportCapacity / 1000).toFixed(0)}K Hava` : ''}
                                  </div>
                                  {/* Equipment stock requirements */}
                                  {isOrgMode && orgReq && orgStock ? (
                                    <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px] font-mono-num">
                                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-emerald-300">
                                        {lang === 'en' ? 'Instant' : 'Anında'}
                                      </span>
                                      {ORG_EQUIPMENT_CATALOG.filter((eq) => orgReq[eq.key] > 0).map((eq) => {
                                        const need = orgReq[eq.key];
                                        const have = orgStock[eq.key] || 0;
                                        const enough = have >= need;
                                        const shortLabel = eq.key === 'rifles' ? 'Tüfek' : eq.key === 'machineGuns' ? 'Mak.' : eq.key === 'ammoCrates' ? 'Müh.' : eq.key === 'vests' ? 'Yelek' : 'Sıhh.';
                                        return (
                                          <span
                                            key={eq.key}
                                            className={`px-1 py-0.5 rounded border ${
                                              enough
                                                ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
                                                : 'bg-rose-950/70 border-rose-600/60 text-rose-300 font-bold'
                                            }`}
                                          >
                                            {shortLabel}: {need}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px] font-mono-num">
                                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                                        ⏱ {getUnitRecruitmentDays(uType)}{lang === 'en' ? 'd' : 'g'}
                                      </span>
                                      {Object.entries(getUnitEquipmentCost(uType)).map(([k, qty]) => {
                                        const stock = (playerC.economy.industrialChains as any)?.[k] ?? 0;
                                        const enough = stock >= (qty || 0);
                                        return (
                                          <span
                                            key={k}
                                            className={`px-1 py-0.5 rounded border ${
                                              enough
                                                ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
                                                : 'bg-rose-950/70 border-rose-600/60 text-rose-300 font-bold'
                                            }`}
                                          >
                                            {STOCK_LABELS_TR[k as keyof typeof STOCK_LABELS_TR] || k}: {qty}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-[11px] text-amber-400 font-mono-num font-bold">
                                    {isOrgMode ? `$${displayCost.toLocaleString('tr-TR')}` : formatCurrencyAmount(displayCost, playerC, { lang })}
                                  </div>
                                  {isOrgMode && orgPool && orgSpec && orgPool.available < orgSpec.mp && (
                                    <div className="text-[9px] text-rose-400">{lang === 'en' ? 'Low Pool' : 'Üye Yetersiz'}</div>
                                  )}
                                  {isOrgMode && !orgHasGear && (
                                    <div className="text-[9px] text-rose-400">{lang === 'en' ? 'Missing Gear' : 'Eksik Teçhizat'}</div>
                                  )}
                                  {!isOrgMode && recruitBranch === 'navy' && !navalCheckThis.ok && (
                                    <div className="text-[9px] text-rose-400">Liman / Deniz Gerekli</div>
                                  )}
                                  {needsDedicatedAirbase && (
                                    <div className="text-[9px] text-rose-400">Hava Üssü Şart</div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Active Recruitment Queue (1-10 Days) */}
                        {(() => {
                          const myRecQueue = (state.recruitmentQueue || []).filter((q) => q.countryId === playerC.id);
                          if (myRecQueue.length === 0) return null;
                          return (
                            <div className="pt-2 mt-1 border-t border-slate-800 space-y-1.5">
                              <div className="flex items-center justify-between text-[10px] font-semibold text-amber-300">
                                <span>{lang === 'en' ? 'Active Recruitment Queue' : 'Eğitim / Üretim Sırasındaki Birimler'}</span>
                                <span className="font-mono-num">{myRecQueue.length}</span>
                              </div>
                              <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                                {myRecQueue.map((q) => {
                                  const qSpec = UNIT_COSTS[q.unitType];
                                  const remDays = Math.max(0, q.finishDay - state.day);
                                  const pct = Math.max(0, Math.min(100, Math.round(((q.totalDays - remDays) / Math.max(1, q.totalDays)) * 100)));
                                  return (
                                    <div key={q.id} className="p-1.5 rounded bg-slate-950 border border-slate-800 space-y-1 text-[9px]">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-slate-100 font-semibold truncate">
                                          {qSpec?.nameTR || q.unitType} · {state.provinces[q.provinceId]?.name || q.provinceId}
                                        </span>
                                        <span className="font-mono-num text-sky-300 shrink-0">
                                          {remDays}{lang === 'en' ? 'd left' : 'g kaldı'}
                                        </span>
                                      </div>
                                      <div className="h-1 rounded-full bg-slate-900 overflow-hidden">
                                        <div className="h-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {recruitBranch === 'navy' && (
                          <button
                            type="button"
                            onClick={() =>
                              mutate((d) => {
                                if (coastalTargetPid === undefined) {
                                  return 'Deniz birimi eklemek için kıyı, boğaz veya büyük göl kıyısında bir il seçin.';
                                }
                                return recruitUnit(d, playerC.id, coastalTargetPid, selectedNavalUnitType).msg;
                              })
                            }
                            className="w-full py-2 px-3 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                          >
                            <Anchor className="w-3.5 h-3.5" />
                            <span>
                              Seçili İle Deniz Birimi Ekle ({UNIT_COSTS[selectedNavalUnitType].nameTR})
                            </span>
                          </button>
                        )}

                        {/* Quick Air Transport Attachment inside Military Tab */}
                        {freeAirTransports.length > 0 && selectedLandArmy && (
                          <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-sky-300 truncate">
                              {selectedLandArmy.name} içine uçak bağla:
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                mutate((d) =>
                                  assignAirTransportToArmy(d, playerC.id, freeAirTransports[0].id, selectedLandArmy.id).msg
                                )
                              }
                              className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold whitespace-nowrap shrink-0"
                            >
                              + {UNIT_COSTS[freeAirTransports[0].unitType].nameTR} Bağla
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Active Wars & Peace Table */}
                  {myWars.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-semibold text-rose-400">Aktif Savaşlar (%80 Skor = Kesin Zafer)</div>
                      {myWars.map((w) => {
                        const dur = formatWarDuration(state.day - w.startDay);
                        return (
                          <div key={w.id} className="p-2.5 rounded bg-rose-950/40 border border-rose-700/60 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-100 truncate">{w.name}</div>
                                <div className="text-[10px] text-slate-400 font-mono-num">
                                  Süre: {dur} · Kayıp: {(w.attackerCasualties ?? 0).toLocaleString('tr-TR')} / {(w.defenderCasualties ?? 0).toLocaleString('tr-TR')}
                                </div>
                              </div>
                              <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-amber-500/40 text-[11px] font-mono-num text-amber-300 shrink-0">
                                Skor: {w.warScore > 0 ? `+${w.warScore}` : w.warScore}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                onClick={() => onOpenWarScreen(w.id)}
                                className="py-1 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold text-[11px]"
                              >
                                Savaş Ekranı
                              </button>
                              <button
                                onClick={() => onOpenPeace(w.id)}
                                className="py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px]"
                              >
                                Barış Masası
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Quick button to jump to Ordularımız tab */}
                  <button
                    type="button"
                    onClick={() => setMilSubTab('armies')}
                    className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/35 text-amber-300 font-semibold text-[11px] flex items-center justify-between transition"
                  >
                    <span>{lang === 'en' ? `View All Armies (${myArmies.length})` : `Ordularımızı Gör (${myArmies.length})`}</span>
                    <span className="text-[10px] text-slate-400">→</span>
                  </button>
                    </div>
                  )}

                  {/* Military Sub-Tab 2: Ordularımız (includes Donanma, Hava Gücü & Open-Sea Hint) */}
                  {milSubTab === 'armies' && (
                  <div className="space-y-2">
                    {/* Air & Naval Quick Summary Strip (moved from Kuvvetler) */}
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="px-2.5 py-2 rounded-lg bg-sky-950/45 border border-sky-500/30 flex items-center justify-between gap-2">
                        <span className="text-sky-200 font-semibold flex items-center gap-1">
                          <Anchor className="w-3 h-3 text-sky-400" />
                          {lang === 'en' ? 'Fleets' : 'Donanma'}
                        </span>
                        <span className="font-mono-num text-sky-300 font-bold">
                          {myArmies.filter((a) => isNavalUnit(a.unitType)).length}
                        </span>
                      </div>
                      <div className="px-2.5 py-2 rounded-lg bg-indigo-950/45 border border-indigo-500/30 flex items-center justify-between gap-2">
                        <span className="text-indigo-200 font-semibold flex items-center gap-1">
                          <Plane className="w-3 h-3 text-indigo-400" />
                          {lang === 'en' ? 'Air Wings' : 'Hava Gücü'}
                        </span>
                        <span className="font-mono-num text-indigo-300 font-bold">
                          {myArmies.filter((a) => UNIT_COSTS[a.unitType]?.category === 'air').length}
                        </span>
                      </div>
                    </div>
                    <div className="px-2.5 py-2 rounded-lg bg-sky-950/45 border border-sky-500/30 flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-sky-200 leading-snug">
                        {lang === 'en'
                          ? 'Naval fleets can sail freely anywhere on open water — select a fleet and click any sea point.'
                          : 'Deniz filoları açık denizde istediğiniz noktaya gider — bir filo seçip denizde herhangi bir yere tıklayın.'}
                      </span>
                      <span className="font-mono-num text-sky-300 font-bold shrink-0">
                        {myArmies.filter((a) => isNavalUnit(a.unitType)).length} {lang === 'en' ? 'fleets' : 'filo'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-slate-300">
                        Ordular ({myArmies.length})
                        {selectedArmyIds.length > 0 && (
                          <span className="ml-1.5 text-amber-300 font-mono-num">· {selectedArmyIds.length} Seçili</span>
                        )}
                      </span>
                      <button
                        onClick={() =>
                          mutate((d) => {
                            const g = appointGeneralFromPool(d, playerC.id, `General ${Math.floor(Math.random() * 90 + 10)}`);
                            return `${g.name} orduya atandı!`;
                          })
                        }
                        className="text-[11px] text-amber-400 hover:underline"
                      >
                        + General Ata
                      </button>
                    </div>

                    {selectedArmyIds.length > 0 && (
                      <div className="p-2 rounded bg-slate-900/90 border border-amber-500/40 flex flex-wrap gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={onToggleArmyInspector}
                          className={`px-2 py-1 rounded font-semibold whitespace-nowrap shrink-0 ${
                            armyInspectorOpen
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                          }`}
                        >
                          {armyInspectorOpen ? 'Detayları Gizle' : 'Detayları Göster'}
                        </button>
                        {myWars.length > 0 && (
                          <button
                            onClick={() =>
                              mutate((d) => sendArmiesToFrontline(d, playerC.id, myWars[0].id, selectedArmyIds).msg)
                            }
                            className="px-2 py-1 rounded bg-amber-500 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                          >
                            {lang === 'en' ? 'Send to Front' : 'Cepheye Sevk Et'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            mutate((d) => toggleArmiesAiControl(d, playerC.id, selectedArmyIds).msg)
                          }
                          className={`px-2 py-1 rounded font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                            selectedArmyIds.every((id) => state.armies[id]?.aiControlled)
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200'
                          }`}
                        >
                          <Bot className="w-3 h-3" />
                          {selectedArmyIds.every((id) => state.armies[id]?.aiControlled)
                            ? lang === 'en'
                              ? 'AI Cmd: ON'
                              : 'YZ Komuta: AÇIK'
                            : lang === 'en'
                            ? 'AI Command'
                            : 'YZ Komuta'}
                        </button>
                        {selectedArmyIds.length >= 2 && (
                          <button
                            onClick={() =>
                              mutate((d) => {
                                const res = mergeSelectedArmies(d, playerC.id, selectedArmyIds);
                                if (res.ok && res.primaryId) onSelectArmies([res.primaryId]);
                                return res.msg;
                              })
                            }
                            className="px-2 py-1 rounded bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
                          >
                            {lang === 'en' ? 'Merge Selected' : 'Seçilileri Birleştir'}
                          </button>
                        )}
                        <button
                          onClick={() => onSelectArmies([])}
                          className="ml-auto px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                        >
                          {lang === 'en' ? 'Clear' : 'Temizle'}
                        </button>
                      </div>
                    )}

                    {/* Recruit & Auto-Assign Generals Shortcut */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {lang === 'en' ? 'Active Armies & Commanders' : 'Aktif Ordular & General Atama'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => mutate((d) => autoAssignGeneralsToArmies(d, playerC.id, lang).msg)}
                          className="px-2 py-1 rounded bg-emerald-600/25 hover:bg-emerald-600/45 border border-emerald-500/45 text-emerald-200 text-[10px] font-semibold whitespace-nowrap transition"
                        >
                          {lang === 'en' ? 'Auto-Assign Free' : 'Generalsizlere Oto-Ata'}
                        </button>
                        <button
                          type="button"
                          onClick={() => mutate((d) => recruitNewGeneral(d, playerC.id, lang).msg)}
                          className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-200 text-[10px] font-semibold whitespace-nowrap transition"
                        >
                          {lang === 'en' ? '+ Recruit (1.2K)' : '+ Yeni General (1.2K)'}
                        </button>
                      </div>
                    </div>

                    {myArmies.map((a: ArmyUnit) => {
                      const isSel = selectedArmyIds.includes(a.id);
                      const destId = a.destinationProvinceId || a.targetProvinceId;
                      const destName = destId ? state.provinces[destId]?.name : null;
                      const availableGens = Object.values(state.characters).filter(
                        (ch) => ch.countryId === playerC.id && ch.isAlive && (ch.role === 'general' || ch.role === 'marshal')
                      );
                      const curGen = a.generalId ? state.characters[a.generalId] : null;
                      return (
                        <div
                          key={a.id}
                          onClick={(e) => {
                            if (e.shiftKey || e.ctrlKey || e.metaKey) {
                              const nextIds = isSel
                                ? selectedArmyIds.filter((x) => x !== a.id)
                                : [...selectedArmyIds, a.id];
                              onSelectArmies(nextIds, nextIds.length > 0);
                            } else {
                              onSelectArmies([a.id], true);
                            }
                          }}
                          className={`p-2 rounded border cursor-pointer transition space-y-1.5 ${
                            isSel
                              ? 'bg-amber-500/15 border-amber-400'
                              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium text-slate-100 truncate flex items-center gap-1.5">
                                <span className="truncate">{a.name}</span>
                                {a.aiControlled && (
                                  <span className="text-[9px] px-1 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 font-bold shrink-0">
                                    YZ
                                  </span>
                                )}
                                {!UNIT_COSTS[a.unitType]?.usesFuel ? (
                                  <span className="text-[9px] px-1 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-700/40 shrink-0">
                                    Yakıt Gerekmez
                                  </span>
                                ) : a.outOfFuel ? (
                                  <span className="text-[9px] px-1 rounded bg-rose-950 text-rose-300 border border-rose-600/60 font-bold shrink-0">
                                    YAKIT YOK
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono-num truncate">
                                {state.provinces[a.provinceId]?.name} · {(a.manpower / 1000).toFixed(1)}K · Moral %{Math.round(a.morale)} · {a.veteranTier || 'Acemi'} ({a.experience ?? 0})
                              </div>
                              {destName && (
                                <div className="text-[10px] text-amber-300 truncate">
                                  → {destName} (%{Math.round(a.moveProgress)})
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                title={lang === 'en' ? 'Toggle AI Auto Command' : 'Yapay Zeka Otomatik Komuta Aç/Kapat'}
                                onClick={() => mutate((d) => toggleArmiesAiControl(d, playerC.id, [a.id]).msg)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-0.5 ${
                                  a.aiControlled
                                    ? 'bg-cyan-500 text-slate-950'
                                    : 'bg-slate-800 text-cyan-300 hover:bg-slate-700'
                                }`}
                              >
                                <Bot className="w-2.5 h-2.5" />
                                YZ
                              </button>
                              <button
                                onClick={() => {
                                  onSelectArmies([a.id]);
                                  onFocusProvince(a.provinceId);
                                }}
                                className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-sky-300 hover:text-white"
                              >
                                Odakla
                              </button>
                              <button
                                onClick={() => mutate((d) => mergeArmiesInProvince(d, playerC.id, a.provinceId).msg)}
                                className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 hover:text-white"
                              >
                                Birleştir
                              </button>
                            </div>
                          </div>

                          {/* Direct General Assignment Row */}
                          <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                            <span className="text-[9px] text-slate-400 shrink-0 font-semibold">
                              {lang === 'en' ? 'Commander:' : 'Komutan:'}
                            </span>
                            <select
                              value={a.generalId || ''}
                              onChange={(e) =>
                                mutate((d) => assignArmyCommander(d, playerC.id, a.id, e.target.value || null).msg)
                              }
                              className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-amber-200 focus:outline-none focus:border-amber-400"
                            >
                              <option value="">{lang === 'en' ? '— No General —' : '— General Atanmadı —'}</option>
                              {availableGens.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name} ({lang === 'en' ? 'Mil' : 'Ask'}:{g.stats.military})
                                </option>
                              ))}
                            </select>
                            {curGen ? (
                              <span className="text-[9px] font-mono-num text-emerald-400 shrink-0">
                                +{Math.round(curGen.stats.military * 0.25)}%
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => mutate((d) => quickAssignGeneralToArmy(d, playerC.id, a.id, lang).msg)}
                                className="px-1.5 py-0.5 rounded bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 text-emerald-200 text-[9px] font-semibold whitespace-nowrap shrink-0"
                              >
                                {lang === 'en' ? 'Auto-Assign' : 'Hızlı Ata'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  )}

                  {/* Military Sub-Tab 3: Veterans & Combat Experience */}
                  {/* Military Sub-Tab 4: Veterans & Combat Experience */}
                  {!state.statelessOrg?.active && milSubTab === 'veterans' && (() => {
                    const tiers = { Acemi: 0, Kıdemli: 0, Gazi: 0, Efsane: 0 };
                    for (const a of myArmies) {
                      const t = a.veteranTier || 'Acemi';
                      tiers[t] = (tiers[t] || 0) + 1;
                    }
                    return (
                      <div className="space-y-2.5">
                        <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2 text-[11px]">
                          <div className="font-semibold text-amber-300">Gaziler & Muharebe Deneyimi</div>
                          <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                            <div className="p-2 rounded bg-slate-950 border border-slate-800">
                              <div className="text-slate-400">Gazi Memnuniyeti</div>
                              <div className="text-emerald-400 font-bold text-xs">%{Math.round(playerC.veteranHappiness ?? 65)}</div>
                            </div>
                            <div className="p-2 rounded bg-slate-950 border border-slate-800">
                              <div className="text-slate-400">Gazi Nüfuzu</div>
                              <div className="text-amber-300 font-bold text-xs">%{Math.round(playerC.veteransInfluence ?? 20)}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => mutate((d) => toggleVeteranPension(d, playerC.id).msg)}
                            className={`w-full py-1.5 rounded font-semibold text-[11px] ${
                              playerC.veteranPensionActive
                                ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                : 'bg-slate-800 hover:bg-slate-700 text-amber-200'
                            }`}
                          >
                            {playerC.veteranPensionActive ? 'Gazi & Şehit Yakını Maaşı: Aktif' : 'Gazi Maaşı & Sosyal Güvence Bağla'}
                          </button>
                          <div className="grid grid-cols-4 gap-1 font-mono-num text-[10px] text-center pt-1">
                            <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                              <div className="text-slate-400">Acemi</div>
                              <div className="text-slate-100 font-bold">{tiers.Acemi}</div>
                            </div>
                            <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                              <div className="text-sky-300">Kıdemli</div>
                              <div className="text-slate-100 font-bold">{tiers.Kıdemli}</div>
                            </div>
                            <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                              <div className="text-amber-300">Gazi</div>
                              <div className="text-slate-100 font-bold">{tiers.Gazi}</div>
                            </div>
                            <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                              <div className="text-emerald-400">Efsane</div>
                              <div className="text-slate-100 font-bold">{tiers.Efsane}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {!state.statelessOrg?.active && milSubTab === 'intel' && (
                    <div className="space-y-3">
                      {/* Clean 3-KPI Telemetry Header */}
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">{lang === 'en' ? 'Target' : 'Hedef Ülke'}</div>
                          <div className="font-semibold text-[11px] text-amber-300 truncate mt-0.5">{targetC?.nameTR || (lang === 'en' ? 'None' : 'Yok')}</div>
                        </div>
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">{lang === 'en' ? 'Dossiers' : 'Şantaj Dosyası'}</div>
                          <div className="font-mono-num text-xs font-bold text-rose-400 mt-0.5">
                            {Object.keys(playerC.blackmailDossiers || {}).length}
                          </div>
                        </div>
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">{lang === 'en' ? 'Covert Fund' : 'Örtülü Fon'}</div>
                          <div className="font-mono-num text-xs font-bold text-sky-300 mt-0.5">
                            {formatCurrencyAmount(playerC.economy.secretTreasury, playerC, { lang, compact: true })}
                          </div>
                        </div>
                      </div>

                      {/* Segmented Mode Switcher */}
                      <div className="cmd-subtabs grid grid-cols-2 gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setIntrigueSubTab('ops')}
                          className={`py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
                            intrigueSubTab === 'ops'
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {lang === 'en' ? 'Covert Operations' : 'İstihbarat & Operasyonlar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIntrigueSubTab('armed_groups')}
                          className={`py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
                            intrigueSubTab === 'armed_groups'
                              ? 'bg-rose-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {lang === 'en' ? 'Armed Groups' : 'Silahlı Örgütler'}
                        </button>
                      </div>

                      {intrigueSubTab === 'armed_groups' ? (
                        <ArmedGroupsPanel
                          state={state}
                          embedded
                          showArmedGroupsOverlay={showArmedGroupsOverlay}
                          onToggleArmedGroupsOverlay={() => onToggleArmedGroupsOverlay?.()}
                          onFocusProvince={onFocusProvince}
                          mutate={mutate}
                        />
                      ) : (
                        <div className="space-y-2.5">
                          {/* Section 1: Continuous Intel Auto-Budget */}
                          {(() => {
                            const icfg = playerC.economy.intelAutoBudget || {
                              enabled: false,
                              monthlyUsd: 350,
                              focus: 'counter_intel' as const,
                              opsReadiness: 20,
                              totalInvested: 0,
                            };
                            return (
                              <div className="cmd-surface p-2.5 space-y-2 text-[10px]">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="cmd-section-label text-sky-300">
                                      {lang === 'en' ? 'Auto-Intel Budget' : 'Otomatik İstihbarat Bütçesi'}
                                    </div>
                                    <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                                      {lang === 'en'
                                        ? `Monthly ${formatCurrencyAmount(icfg.monthlyUsd, playerC, { lang })} · Readiness %${Math.round(icfg.opsReadiness)}`
                                        : `Aylık ${formatCurrencyAmount(icfg.monthlyUsd, playerC, { lang })} · Hazırlık %${Math.round(icfg.opsReadiness)}`}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutate((d) => {
                                        ensureIntelAutoDefaults(d.countries[playerC.id]);
                                        return setIntelAutoBudget(d, playerC.id, { enabled: !icfg.enabled }).msg;
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded font-bold whitespace-nowrap shrink-0 transition ${
                                      icfg.enabled
                                        ? 'bg-emerald-500 text-slate-950'
                                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                    }`}
                                  >
                                    {icfg.enabled ? (lang === 'en' ? 'ON' : 'AÇIK') : (lang === 'en' ? 'OFF' : 'KAPALI')}
                                  </button>
                                </div>

                                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                                  <div
                                    className="h-full bg-sky-500 transition-all"
                                    style={{ width: `${Math.min(100, Math.max(2, Math.round(icfg.opsReadiness)))}%` }}
                                  />
                                </div>

                                <input
                                  type="range"
                                  min={50}
                                  max={3000}
                                  step={50}
                                  value={icfg.monthlyUsd}
                                  onChange={(e) =>
                                    mutate((d) => {
                                      ensureIntelAutoDefaults(d.countries[playerC.id]);
                                      return setIntelAutoBudget(d, playerC.id, { monthlyUsd: Number(e.target.value) }).msg;
                                    })
                                  }
                                  className="w-full accent-sky-500 h-1"
                                />

                                <div className="grid grid-cols-2 gap-1 text-[9.5px]">
                                  {([
                                    ['counter_intel', lang === 'en' ? 'Counter-Intel' : 'Karşı İstihbarat'],
                                    ['espionage', lang === 'en' ? 'Espionage' : 'Dış İstihbarat'],
                                    ['sabotage', lang === 'en' ? 'Sabotage Prep' : 'Sabotaj Fonu'],
                                    ['influence', lang === 'en' ? 'Influence' : 'Etki / Algı'],
                                  ] as const).map(([fId, fLbl]) => (
                                    <button
                                      key={fId}
                                      type="button"
                                      onClick={() =>
                                        mutate((d) => {
                                          ensureIntelAutoDefaults(d.countries[playerC.id]);
                                          return setIntelAutoBudget(d, playerC.id, { focus: fId }).msg;
                                        })
                                      }
                                      className={`py-1 rounded font-semibold border transition ${
                                        icfg.focus === fId
                                          ? 'bg-sky-500/20 border-sky-400/70 text-sky-100'
                                          : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {fLbl}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Section 2: Target Country Selector + Covert Operations (Hairline List) */}
                          <div className="cmd-surface overflow-hidden">
                            <div className="px-2.5 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-slate-950/40">
                              <span className="cmd-section-label text-amber-300">
                                {lang === 'en' ? 'Target & Covert Ops' : 'Hedef & Gizli Operasyonlar'}
                              </span>
                              <select
                                value={targetCountryId}
                                onChange={(e) => setTargetCountryId(e.target.value)}
                                className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-[10px] text-slate-100 max-w-[150px] outline-none"
                              >
                                {foreignTargetCountries.slice(0, 80).map((fc) => (
                                  <option key={fc.id} value={fc.id}>{lang === 'en' ? fc.nameEN : fc.nameTR}</option>
                                ))}
                              </select>
                            </div>
                            <div className="divide-y divide-slate-800/70">
                              {[
                                { type: 'smear', cost: 2500, label: lang === 'en' ? 'Smear Campaign' : 'Karalama Kampanyası', desc: lang === 'en' ? 'Reduces rival legitimacy (-16)' : 'Rakip meşruiyetini -16 düşürür' },
                                { type: 'false_flag', cost: 3000, label: lang === 'en' ? 'False Flag Operation' : 'Sahte Bayrak Operasyonu', desc: lang === 'en' ? 'Generates 2-year casus belli' : '2 yıllık Savaş Sebebi üretir' },
                                { type: 'split_faction', cost: 2500, label: lang === 'en' ? 'Split Internal Faction' : 'İç Örgüt Bölme', desc: lang === 'en' ? 'Weakens largest rival faction' : 'Hedef ülkedeki en büyük örgütü zayıflatır' },
                                { type: 'accident', cost: 4500, label: lang === 'en' ? 'Suspicious Accident' : 'Şüpheli Kaza / Suikast', desc: lang === 'en' ? 'Covertly eliminates rival leader' : 'Rakip lideri gizlice tasfiye eder' },
                                { type: 'blackmail_marriage', cost: 2000, label: lang === 'en' ? 'Blackmail & Hush Money' : 'Şantaj & Sus Payı', desc: lang === 'en' ? `Adds +${formatCurrencyAmount(25000, playerC, { lang, compact: true })} covert fund` : `Gizli kasaya +${formatCurrencyAmount(25000, playerC, { lang, compact: true })} sağlar` },
                              ].map((op) => (
                                <button
                                  key={op.type}
                                  type="button"
                                  onClick={() =>
                                    mutate((d) =>
                                      launchIntriguePlot(
                                        d,
                                        playerC.id,
                                        op.type as 'smear',
                                        targetC?.leaderId,
                                        targetC?.id,
                                        op.cost
                                      ).msg
                                    )
                                  }
                                  className="w-full px-2.5 py-2 hover:bg-slate-800/60 flex items-center justify-between gap-2 text-left transition"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold text-[11px] text-slate-100 truncate">{op.label}</div>
                                    <div className="text-[9.5px] text-slate-400 truncate">{op.desc}</div>
                                  </div>
                                  <span className="font-mono-num text-[10px] font-semibold text-amber-300 shrink-0">
                                    {formatCurrencyAmount(op.cost, playerC, { lang, compact: true })}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Section 3: Cyber & Dossier Operations */}
                          {targetC && (
                            <div className="cmd-surface p-2.5 space-y-2 text-[10px]">
                              <div className="cmd-section-label text-sky-300">
                                {lang === 'en' ? 'Cyber & Dossier Actions' : 'Siber & Dosya Operasyonları'}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => launchCyberAttack(d, playerC.id, targetC.id).msg)}
                                  className="py-1.5 px-2 rounded bg-slate-950/80 hover:bg-slate-800 border border-sky-500/35 text-sky-200 text-left transition"
                                >
                                  <div className="font-semibold">{lang === 'en' ? 'Cyber Attack' : 'Siber Saldırı'}</div>
                                  <div className="font-mono-num text-[9px] text-slate-400">{formatCurrencyAmount(3200, playerC, { lang, compact: true })}</div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => compileLeaderDossier(d, playerC.id, targetC.id).msg)}
                                  className="py-1.5 px-2 rounded bg-slate-950/80 hover:bg-slate-800 border border-amber-500/35 text-amber-200 text-left transition"
                                >
                                  <div className="font-semibold">{lang === 'en' ? 'Leader Dossier' : 'Lider Dosyası'}</div>
                                  <div className="font-mono-num text-[9px] text-slate-400">{formatCurrencyAmount(2400, playerC, { lang, compact: true })}</div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => plantAgencyMole(d, playerC.id, targetC.id).msg)}
                                  className="py-1.5 px-2 rounded bg-slate-950/80 hover:bg-slate-800 border border-emerald-500/35 text-emerald-200 text-left transition"
                                >
                                  <div className="font-semibold">{lang === 'en' ? 'Plant Mole' : 'Köstebek Sok'}</div>
                                  <div className="font-mono-num text-[9px] text-slate-400">{formatCurrencyAmount(3500, playerC, { lang, compact: true })}</div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => interfereForeignElection(d, playerC.id, targetC.id).msg)}
                                  className="py-1.5 px-2 rounded bg-slate-950/80 hover:bg-slate-800 border border-rose-500/35 text-rose-200 text-left transition"
                                >
                                  <div className="font-semibold">{lang === 'en' ? 'Rig Election' : 'Seçime Müdahale'}</div>
                                  <div className="font-mono-num text-[9px] text-slate-400">{formatCurrencyAmount(3000, playerC, { lang, compact: true })}</div>
                                </button>
                              </div>
                              {playerC.blackmailDossiers?.[targetC.id] && (
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => blackmailWithDossier(d, playerC.id, targetC.id).msg)}
                                  className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[10px] transition"
                                >
                                  {lang === 'en' ? `Execute Blackmail (${playerC.blackmailDossiers[targetC.id].strength}%)` : `Hazır Dosyayla Şantaj Yap (Güç: %${playerC.blackmailDossiers[targetC.id].strength})`}
                                </button>
                              )}
                            </div>
                          )}

                          {/* Section 4: Proxy Sect / Armed Group Sponsoring */}
                          {(() => {
                            const pickedProxyTarget = proxyOrgTargetId || targetC?.id || foreignTargetCountries[0]?.id || '';
                            const sponsoredGroups = Object.values(state.armedGroups || {}).filter(
                              (g) => g && g.status !== 'dissolved' && g.sponsorStateIds?.includes(playerC.id)
                            );
                            return (
                              <div className="cmd-surface p-2.5 space-y-2 text-[10px]">
                                <div className="cmd-section-label text-purple-300">
                                  {lang === 'en' ? 'Proxy Sect / Armed Group' : 'Vekil Tarikat / Örgüt Yönetimi'}
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <select
                                    value={pickedProxyTarget}
                                    onChange={(e) => setProxyOrgTargetId(e.target.value)}
                                    className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-slate-100 outline-none"
                                  >
                                    {foreignTargetCountries.slice(0, 60).map((fc) => (
                                      <option key={fc.id} value={fc.id}>{lang === 'en' ? fc.nameEN : fc.nameTR}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={proxyOrgFocus}
                                    onChange={(e) => setProxyOrgFocus(e.target.value as 'religious_sect' | 'separatist' | 'paramilitary')}
                                    className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-slate-100 outline-none"
                                  >
                                    <option value="paramilitary">{lang === 'en' ? 'Armed Org' : 'Silahlı Örgüt'}</option>
                                    <option value="religious_sect">{lang === 'en' ? 'Covert Sect' : 'Gizli Tarikat'}</option>
                                    <option value="separatist">{lang === 'en' ? 'Separatist' : 'Ayrılıkçı Yapı'}</option>
                                  </select>
                                </div>
                                <div className="flex gap-1.5">
                                  <input
                                    value={proxyOrgName}
                                    onChange={(e) => setProxyOrgName(e.target.value)}
                                    placeholder={lang === 'en' ? 'Custom org name...' : 'Özel örgüt adı...'}
                                    className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutate((d) => {
                                        const r = stateCreateSponsoredOrg(d, playerC.id, pickedProxyTarget, proxyOrgName, proxyOrgFocus);
                                        if (r.ok) setProxyOrgName('');
                                        return lang === 'en' ? r.msgEN : r.msgTR;
                                      })
                                    }
                                    className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white font-semibold whitespace-nowrap shrink-0 transition"
                                  >
                                    {lang === 'en'
                                      ? `Found (${formatCurrencyAmount(STATE_CREATE_ORG_COST_USD, playerC, { lang, compact: true })})`
                                      : `Kur (${formatCurrencyAmount(STATE_CREATE_ORG_COST_USD, playerC, { lang, compact: true })})`}
                                  </button>
                                </div>
                                {sponsoredGroups.length > 0 && (
                                  <div className="space-y-1.5 pt-1.5 border-t border-slate-800">
                                    {sponsoredGroups.slice(0, 5).map((sg) => (
                                      <div key={sg.id} className="p-2 rounded bg-slate-950/70 border border-slate-800 space-y-1">
                                        <div className="flex justify-between gap-2">
                                          <span className="font-semibold text-purple-200 truncate">{sg.name}</span>
                                          <span className="font-mono-num text-[9px] text-slate-400 shrink-0">{sg.fighters.toLocaleString('tr-TR')}</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-1">
                                          {STATE_PROXY_MISSIONS.map((pm) => (
                                            <button
                                              key={pm.id}
                                              type="button"
                                              onClick={() =>
                                                mutate((d) => {
                                                  const r = stateFundAndTaskOrg(d, playerC.id, sg.id, pm.id);
                                                  return lang === 'en' ? r.msgEN : r.msgTR;
                                                })
                                              }
                                              className="py-1 px-1.5 rounded bg-slate-900 hover:bg-purple-900/50 border border-slate-800 text-[8.5px] text-slate-200 truncate"
                                            >
                                              {lang === 'en' ? pm.titleEN : pm.titleTR} ({formatCurrencyAmount(pm.costUsd, playerC, { lang, compact: true })})
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* Section 5: Compact Personal Secret Affair Row */}
                          <div className="cmd-surface px-2.5 py-2 flex items-center justify-between gap-2 text-[10px]">
                            <div className="min-w-0">
                              <div className="font-semibold text-purple-300 truncate">
                                {lang === 'en' ? 'Secret Affair & Heir' : 'Gizli İlişki & Varis'}
                              </div>
                              <div className="text-[9px] text-slate-400 truncate">
                                {lang === 'en' ? '+Faction loyalty / Leak risk' : '+Örgüt sadakati / İfşa riski'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => mutate((d) => haveSecretAffair(d, playerC.id, 'faction_leader').msg)}
                              className="px-2.5 py-1 rounded bg-purple-700/70 hover:bg-purple-600 text-white font-semibold whitespace-nowrap shrink-0 transition"
                            >
                              {lang === 'en' ? 'Start' : 'Başlat'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                )
              )}

              {/* DIPLOMACY TAB */}
              {activeTab === 'diplomacy' && (
                <div className="space-y-3">
                  {/* Diplomacy 3-KPI Strip + 3 Sub-Tabs */}
                  {(() => {
                    const activeCouncilVotes = (state.worldCouncil?.resolutions || []).filter(
                      (r) => r.status === 'voting'
                    ).length;
                    const alliesCount = Object.values(playerC.relations || {}).filter(
                      (r) => (r.allianceUntilDay || 0) > state.day
                    ).length;
                    return (
                      <>
                        <div className="grid grid-cols-3 gap-1.5">
                          <div className="cmd-kpi-cell">
                            <div className="cmd-section-label">{lang === 'en' ? 'Allies' : 'Müttefikler'}</div>
                            <div className="font-mono-num text-xs font-bold text-emerald-400 mt-0.5">{alliesCount}</div>
                          </div>
                          <div className="cmd-kpi-cell">
                            <div className="cmd-section-label">{lang === 'en' ? 'Wars' : 'Savaşlar'}</div>
                            <div className={`font-mono-num text-xs font-bold mt-0.5 ${myWars.length > 0 ? 'text-rose-400' : 'text-slate-200'}`}>
                              {myWars.length}
                            </div>
                          </div>
                          <div className="cmd-kpi-cell">
                            <div className="cmd-section-label">{lang === 'en' ? 'Council Votes' : 'Konsey Oy'}</div>
                            <div className={`font-mono-num text-xs font-bold mt-0.5 ${activeCouncilVotes > 0 ? 'text-amber-300' : 'text-slate-300'}`}>
                              {activeCouncilVotes}
                            </div>
                          </div>
                        </div>
                        <div className="cmd-subtabs grid grid-cols-4 gap-1 text-[10px]">
                          {(
                            [
                              ['bilateral', lang === 'en' ? 'Bilateral' : 'İkili'],
                              ['water', lang === 'en' ? 'Straits & Water' : 'Boğaz & Su'],
                              ['council', lang === 'en' ? 'Council' : 'Konsey'],
                              ['memory', lang === 'en' ? 'Memory' : 'Hafıza'],
                            ] as const
                          ).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setDipSubTab(id)}
                              className={`relative py-1.5 px-1 rounded-lg font-semibold whitespace-nowrap shrink-0 transition ${
                                dipSubTab === id
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {lbl}
                              {id === 'council' && activeCouncilVotes > 0 && (
                                <span className="ml-1 inline-flex items-center justify-center px-1 rounded bg-rose-600 text-white font-mono-num text-[9px] leading-tight">
                                  {activeCouncilVotes}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </>
                    );
                  })()}

                  {dipSubTab !== 'council' && dipSubTab !== 'water' && (
                    <div className="grid grid-cols-1 gap-1.5">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                        <input
                          value={dipSearch}
                          onChange={(e) => setDipSearch(e.target.value)}
                          placeholder={lang === 'en' ? 'Search country...' : 'Ülke ara...'}
                          className="w-full bg-slate-900 border border-slate-700 rounded pl-8 pr-2.5 py-1.5 text-[11px] text-slate-100"
                        />
                      </div>
                      <select
                        value={targetC?.id || ''}
                        onChange={(e) => setTargetCountryId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-[11px] text-slate-100"
                      >
                        {filteredDipCountries.map((c) => (
                          <option key={c.id} value={c.id}>
                            #{c.globalRank} {getCountryNameIntl(c, lang)} ({c.id})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {dipSubTab === 'bilateral' && (
                    <div className="space-y-3">
                      {targetC && (() => {
                        const activeWarWithTarget = Object.values(state.wars).find(
                          (w) =>
                            (w.attackers.includes(playerC.id) && w.defenders.includes(targetC.id)) ||
                            (w.defenders.includes(playerC.id) && w.attackers.includes(targetC.id))
                        );
                        const relScore = Math.round(playerC.relations[targetC.id]?.score || 0);
                        const relPct = Math.max(0, Math.min(100, Math.round(((relScore + 100) / 200) * 100)));
                        const relColor =
                          relScore >= 25 ? 'bg-emerald-500' : relScore <= -25 ? 'bg-rose-500' : 'bg-amber-400';
                        const isAlly = (playerC.relations[targetC.id]?.allianceUntilDay || 0) > state.day;
                        return (
                          <div className="p-3 cmd-surface space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-sm text-amber-300 truncate">
                                    {getCountryNameIntl(targetC, lang)}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[9px] text-slate-300 font-medium whitespace-nowrap">
                                    {getPersonalityLabelTR(targetC.aiPersonality)}
                                  </span>
                                  {isAlly && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[9px] text-emerald-300 font-semibold whitespace-nowrap">
                                      {lang === 'en' ? 'ALLY' : 'MÜTTEFİK'}
                                    </span>
                                  )}
                                  {activeWarWithTarget && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-[9px] text-rose-300 font-semibold whitespace-nowrap">
                                      {lang === 'en' ? 'AT WAR' : 'SAVAŞTA'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5 flex flex-wrap gap-x-2">
                                  <span className="truncate">
                                    {lang === 'en' ? 'Leader' : 'Lider'}:{' '}
                                    <span className="text-slate-200">
                                      {state.characters[targetC.leaderId]?.name || targetC.parties[0]?.leaderName}
                                    </span>
                                  </span>
                                  <span className="truncate">
                                    {lang === 'en' ? 'Ruling' : 'İktidar'}:{' '}
                                    <span className="text-slate-200">{targetC.partyName}</span>
                                  </span>
                                </div>
                              </div>
                              <div className="text-right shrink-0 flex flex-col items-end gap-1">
                                <span className="font-mono-num text-[11px] font-bold text-slate-200">
                                  #{targetC.globalRank}
                                </span>
                                <div className="flex items-center gap-1">
                                  {(() => {
                                    const activeMtg = (state.pendingLeaderMeetings || []).find(
                                      (m) => m.targetCountryId === targetC.id
                                    );
                                    const est = estimateLeaderMeetingTravel(state, playerC.id, targetC.id);
                                    if (activeMtg && activeMtg.status === 'arrived') {
                                      return (
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => openArrivedLeaderMeeting(d, activeMtg.id, lang).msg)}
                                          className="px-2 py-0.5 rounded bg-emerald-600/85 hover:bg-emerald-500 border border-emerald-400/60 text-white text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                                        >
                                          <CheckCircle2 className="w-3 h-3" />
                                          {lang === 'en' ? 'Start Summit!' : 'Görüşmeye Başla!'}
                                        </button>
                                      );
                                    }
                                    if (activeMtg && activeMtg.status === 'traveling') {
                                      const rem = Math.max(1, activeMtg.arrivalDay - state.day);
                                      return (
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => cancelLeaderMeeting(d, activeMtg.id, lang).msg)}
                                          title={lang === 'en' ? 'Click to cancel trip' : 'Ziyareti iptal etmek için tıklayın'}
                                          className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-rose-900/50 border border-amber-500/45 text-amber-200 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 font-mono-num"
                                        >
                                          <Plane className="w-3 h-3" />
                                          {lang === 'en' ? `En route ${rem}d` : `Yolda ${rem}g`}
                                        </button>
                                      );
                                    }
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => scheduleLeaderMeeting(d, targetC.id, lang).msg)}
                                        title={`${est.distanceKm.toLocaleString('tr-TR')} km · ${getTravelModeLabel(est.travelMode, lang)}`}
                                        className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-500/45 text-sky-200 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                                      >
                                        <Plane className="w-3 h-3" />
                                        {lang === 'en' ? `Meet (${est.travelDays}d)` : `Görüş (${est.travelDays}g)`}
                                      </button>
                                    );
                                  })()}
                                  <button
                                    type="button"
                                    onClick={() => onOpenFamilyTree(targetC.id)}
                                    className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                                  >
                                    <GitFork className="w-3 h-3" />
                                    {lang === 'en' ? 'Dynasty Tree' : 'Soy Ağacı'}
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Active Distance-Based Leader Meeting Delegations */}
                            {(state.pendingLeaderMeetings || []).length > 0 && (
                              <div className="p-2 rounded-lg bg-slate-950/85 border border-sky-500/30 space-y-1.5 text-[10px]">
                                <div className="font-semibold uppercase tracking-wider text-sky-300 flex items-center justify-between">
                                  <span>{lang === 'en' ? 'Diplomatic Visits & Summits' : 'Yoldaki Heyetler & Planlanan Görüşmeler'}</span>
                                  <span className="font-mono-num text-slate-400">{(state.pendingLeaderMeetings || []).length}</span>
                                </div>
                                <div className="space-y-1">
                                  {(state.pendingLeaderMeetings || []).map((m) => {
                                    const mc = state.countries[m.targetCountryId];
                                    const rem = Math.max(0, m.arrivalDay - state.day);
                                    const total = Math.max(1, m.travelDays);
                                    const pct = m.status === 'arrived' ? 100 : Math.min(98, Math.round(((total - rem) / total) * 100));
                                    return (
                                      <div key={m.id} className="p-1.5 rounded bg-slate-900 border border-slate-800 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-semibold text-slate-100 truncate">
                                            {lang === 'en' ? mc?.nameEN || m.targetCountryId : mc?.nameTR || m.targetCountryId} · {m.targetLeaderName}
                                          </span>
                                          <span className="font-mono-num text-[9px] text-slate-400 shrink-0">
                                            {m.distanceKm.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR')} km
                                          </span>
                                        </div>
                                        <div className="h-1 rounded bg-slate-800 overflow-hidden">
                                          <div className={`h-full transition-all ${m.status === 'arrived' ? 'bg-emerald-400' : 'bg-sky-400'}`} style={{ width: `${pct}%` }} />
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-[9px]">
                                          <span className={m.status === 'arrived' ? 'text-emerald-300 font-semibold' : 'text-sky-300'}>
                                            {m.status === 'arrived'
                                              ? (lang === 'en' ? 'Arrived — Ready for talks' : 'Vardı — Görüşme hazır')
                                              : `${getTravelModeLabel(m.travelMode, lang)} · ${rem} ${lang === 'en' ? 'days left' : 'gün kaldı'}`}
                                          </span>
                                          <div className="flex items-center gap-1">
                                            {m.status === 'arrived' && (
                                              <button
                                                type="button"
                                                onClick={() => mutate((d) => openArrivedLeaderMeeting(d, m.id, lang).msg)}
                                                className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                                              >
                                                {lang === 'en' ? 'Talk' : 'Görüş'}
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() => mutate((d) => cancelLeaderMeeting(d, m.id, lang).msg)}
                                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-100"
                                            >
                                              {lang === 'en' ? 'Cancel' : 'İptal'}
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Relation Meter */}
                            <div className="p-2 rounded bg-slate-950/75 border border-slate-800 space-y-1">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-400">
                                  {lang === 'en' ? 'Bilateral Relation' : 'İkili İlişki Seviyesi'}
                                </span>
                                <span
                                  className={`font-mono-num font-bold ${
                                    relScore >= 25
                                      ? 'text-emerald-400'
                                      : relScore <= -25
                                      ? 'text-rose-400'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  {relScore > 0 ? `+${relScore}` : relScore} / 100
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                                <div className={`h-full transition-all ${relColor}`} style={{ width: `${relPct}%` }} />
                              </div>
                            </div>

                            {/* Top 4 Parties (2-Col Compact Grid) */}
                            {targetC.parties.length > 0 && (
                              <div className="grid grid-cols-2 gap-1">
                                {targetC.parties.slice(0, 4).map((p) => (
                                  <div
                                    key={p.id}
                                    className="flex items-center justify-between gap-1.5 text-[10px] px-2 py-1 rounded bg-slate-950/70 border border-slate-800/80"
                                  >
                                    <span
                                      className={`truncate ${p.isRuling ? 'text-amber-300 font-semibold' : 'text-slate-300'}`}
                                      title={p.name}
                                    >
                                      {p.name}
                                    </span>
                                    <span className="font-mono-num text-slate-400 shrink-0">%{p.popularity}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <DiplomacyActionsBar
                              state={state}
                              targetCountryId={targetC.id}
                              context="diplomacy"
                              lang={lang}
                              mutate={mutate}
                              onOpenPeace={onOpenPeace}
                              onRequestWarModal={onRequestDeclareWar}
                            />

                            <div className="grid grid-cols-1 gap-1.5 pt-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  mutate((d) => {
                                    const r = sendUltimatum(d, playerC.id, targetC.id, 'tribute');
                                    triggerContextualLeaderDialogue(d, 'war_crisis', targetC.id, { actionId: 'ultimatum', lang });
                                    return r.msg;
                                  })
                                }
                                className="w-full py-1.5 rounded bg-orange-900/60 hover:bg-orange-800 text-orange-100 font-semibold text-[11px] whitespace-nowrap"
                              >
                                {lang === 'en' ? 'Send Ultimatum (Tribute / Concession)' : 'Ültimatom Çek (Haraç / Taviz)'}
                              </button>

                              {activeWarWithTarget && (
                                <button
                                  type="button"
                                  onClick={() => onOpenWarScreen(activeWarWithTarget.id)}
                                  className="w-full py-1.5 rounded bg-rose-700/85 hover:bg-rose-600 text-white font-semibold text-[11px] whitespace-nowrap"
                                >
                                  {lang === 'en' ? 'War Screen' : 'Savaş Ekranı'} ({lang === 'en' ? 'Score' : 'Skor'}:{' '}
                                  {activeWarWithTarget.warScore > 0
                                    ? `+${activeWarWithTarget.warScore}`
                                    : activeWarWithTarget.warScore}
                                  )
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  mutate((d) => {
                                    const r = attemptForeignCoup(d, playerC.id, targetC.id, 8000);
                                    triggerContextualLeaderDialogue(d, 'intel_crisis', targetC.id, {
                                      actionId: 'foreign_coup',
                                      succeeded: r.ok,
                                      lang,
                                    });
                                    return r.msg;
                                  })
                                }
                                className="w-full py-1.5 rounded bg-purple-700/70 hover:bg-purple-600 text-white font-semibold text-[11px] whitespace-nowrap"
                              >
                                {lang === 'en'
                                  ? `Stage Foreign Coup (${formatCurrencyAmount(8000, playerC, { lang })})`
                                  : `Dış Darbe Tezgahla (${formatCurrencyAmount(8000, playerC, { lang })})`}
                                {targetC.globalRank <= 15
                                  ? lang === 'en'
                                    ? ' · Superpower Shield'
                                    : ' · Süper Güç Kalkanı'
                                  : ''}
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Coalitions Management */}
                      <div className="p-2.5 cmd-surface space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-amber-300 text-[11px]">
                            {lang === 'en' ? 'Coalitions' : 'Koalisyonlar'}{' '}
                            <span className="font-mono-num">({(state.coalitions || []).length})</span>
                          </span>
                          {targetC && (
                            <span className="text-[10px] text-slate-400 truncate">
                              {lang === 'en' ? 'Target' : 'Hedef'}: {getCountryNameIntl(targetC, lang)}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            value={coalitionNameInput}
                            onChange={(e) => setCoalitionNameInput(e.target.value)}
                            placeholder={
                              targetC
                                ? lang === 'en'
                                  ? `Anti-${targetC.nameEN} Coalition`
                                  : `${targetC.nameTR} Karşıtı Koalisyon`
                                : lang === 'en'
                                ? 'Coalition Name'
                                : 'Koalisyon Adı'
                            }
                            className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]"
                          />
                          <button
                            type="button"
                            disabled={!targetC}
                            onClick={() =>
                              targetC &&
                              mutate((d) => {
                                const res = createCoalition(d, playerC.id, coalitionNameInput, targetC.id);
                                if (res.ok) setCoalitionNameInput('');
                                return res.msg;
                              })
                            }
                            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-[11px] whitespace-nowrap shrink-0"
                          >
                            {lang === 'en' ? 'Form Coalition' : 'Koalisyon Kur'}
                          </button>
                        </div>

                        {(state.coalitions || []).length === 0 ? (
                          <div className="text-[10px] text-slate-500">
                            {lang === 'en'
                              ? 'No active coalitions yet. Form one against the selected country and invite allies.'
                              : 'Henüz aktif koalisyon yok. Seçili hedef devlete karşı koalisyon kurup müttefik davet edebilirsiniz.'}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {(state.coalitions || []).map((coal) => {
                              const isMember = coal.memberIds.includes(playerC.id);
                              const isLeader = coal.leaderCountryId === playerC.id;
                              const targetCoalC = state.countries[coal.targetCountryId];
                              const canInvite =
                                isMember &&
                                targetC &&
                                targetC.id !== coal.targetCountryId &&
                                !coal.memberIds.includes(targetC.id);
                              return (
                                <div key={coal.id} className="p-2 rounded bg-slate-950 border border-slate-800 space-y-1.5 text-[11px]">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="font-semibold text-slate-100 truncate">{coal.name}</div>
                                      <div className="text-[10px] text-slate-400 truncate">
                                        {lang === 'en' ? 'Target' : 'Hedef'}:{' '}
                                        <span className="text-rose-300">
                                          {targetCoalC ? getCountryNameIntl(targetCoalC, lang) : coal.targetCountryId}
                                        </span>{' '}
                                        · {coal.memberIds.length} {lang === 'en' ? 'Members' : 'Üye'}
                                      </div>
                                    </div>
                                    <span className="text-[10px] text-amber-300 font-mono-num whitespace-nowrap shrink-0">
                                      {coal.memberIds.slice(0, 3).map((m) => state.countries[m]?.iso2 || m).join(', ')}
                                      {coal.memberIds.length > 3 ? ` +${coal.memberIds.length - 3}` : ''}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1 text-[10px]">
                                    {!isMember && coal.targetCountryId !== playerC.id && (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => joinCoalition(d, playerC.id, coal.id).msg)}
                                        className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold whitespace-nowrap shrink-0"
                                      >
                                        {lang === 'en' ? 'Join' : 'Katıl'}
                                      </button>
                                    )}
                                    {canInvite && targetC && (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => inviteToCoalition(d, playerC.id, targetC.id, coal.id).msg)}
                                        className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold whitespace-nowrap shrink-0"
                                      >
                                        {lang === 'en'
                                          ? `Invite ${getCountryNameIntl(targetC, lang)}`
                                          : `${getCountryNameIntl(targetC, lang)} Davet Et`}
                                      </button>
                                    )}
                                    {isLeader && (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => launchCoalitionWar(d, playerC.id, coal.id).msg)}
                                        className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold whitespace-nowrap shrink-0"
                                      >
                                        {lang === 'en' ? 'Launch Coalition War' : 'Koalisyon Savaşı Başlat'}
                                      </button>
                                    )}
                                    {isMember && (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => leaveCoalition(d, playerC.id, coal.id).msg)}
                                        className="ml-auto px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 whitespace-nowrap shrink-0"
                                      >
                                        {lang === 'en' ? 'Leave' : 'Ayrıl'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={onOpenEditor}
                        className="w-full py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white text-[11px] font-medium"
                      >
                        {lang === 'en' ? 'Open Scenario & Event Editor' : 'Senaryo & Olay Editörünü Aç'}
                      </button>
                    </div>
                  )}

                  {/* Diplomacy Sub-Tab 2: Dedicated Straits, Dams & Water Wars */}
                  {dipSubTab === 'water' && (
                    <div className="space-y-3">
                      {(() => {
                        const isTr = lang !== 'en';
                        const waterQ = dipWaterSearch.trim().toLowerCase();
                        const allDamsList = Object.values(state.damStates || {});
                        const filteredStraits = STRATEGIC_STRAITS.filter((stDef) => {
                          const ctrl = canControl(state, playerC.id, 'strait', stDef.id);
                          const isMine = ctrl.izinVar && ctrl.seviye === 'full';
                          if (dipWaterFilter === 'mine' && !isMine) return false;
                          if (dipWaterFilter === 'foreign' && isMine) return false;
                          if (waterQ && !stDef.nameTR.toLowerCase().includes(waterQ) && !stDef.id.toLowerCase().includes(waterQ)) {
                            return false;
                          }
                          return true;
                        });
                        const filteredDams = allDamsList
                          .filter((dam) => {
                            const dCtrl = canControl(state, playerC.id, 'dam', dam.damId);
                            const isMine = dCtrl.izinVar && dCtrl.seviye === 'full';
                            if (dipWaterFilter === 'mine' && !isMine) return false;
                            if (dipWaterFilter === 'foreign' && isMine) return false;
                            if (waterQ && !dam.damName.toLowerCase().includes(waterQ) && !dam.damId.toLowerCase().includes(waterQ)) {
                              return false;
                            }
                            return true;
                          })
                          .sort((a, b) => {
                            const ac = canControl(state, playerC.id, 'dam', a.damId).izinVar ? 0 : 1;
                            const bc = canControl(state, playerC.id, 'dam', b.damId).izinVar ? 0 : 1;
                            return ac - bc;
                          })
                          .slice(0, 18);

                        const myStraitsCount = STRATEGIC_STRAITS.filter((st) => {
                          const ctrl = canControl(state, playerC.id, 'strait', st.id);
                          return ctrl.izinVar && ctrl.seviye === 'full';
                        }).length;
                        const myDamsCount = allDamsList.filter((d) => {
                          const ctrl = canControl(state, playerC.id, 'dam', d.damId);
                          return ctrl.izinVar && ctrl.seviye === 'full';
                        }).length;
                        const restrictedAlerts = allDamsList.filter((d) => d.flowMode !== 'open').length +
                          STRATEGIC_STRAITS.filter((st) => {
                            const ss = state.straitStates?.[st.id];
                            return ss?.policy === 'closed' || Boolean(ss?.blockadedByCountryId);
                          }).length;
                        const avgFlowPct = allDamsList.length > 0
                          ? Math.round(
                              allDamsList.reduce((acc, d) => acc + (d.flowMode === 'closed' ? 15 : d.flowMode === 'restricted' ? 55 : 100), 0) /
                              allDamsList.length
                            )
                          : 100;

                        return (
                          <div className="p-3 cmd-surface space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-bold text-cyan-300 flex items-center gap-1.5 text-xs">
                                <Anchor className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {isTr ? 'Boğazlar & Barajlar' : 'Straits & Dams'}
                                </span>
                                <Droplets className="w-3.5 h-3.5 shrink-0 text-sky-400" />
                              </div>
                            </div>

                            {playerC.isOppositionMode && (
                              <div className="p-2.5 rounded-lg bg-sky-950/45 border border-sky-500/40 flex items-start gap-2 text-[10px] text-sky-200">
                                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  {isTr
                                    ? 'Muhalefet modunda stratejik boğazlara, baraj kapaklarına, ablukalara ve sabotaj/hava saldırılarına müdahale edemezsiniz. Yalnızca mevcut durumu izleyebilirsiniz.'
                                    : 'In Opposition Mode, strategic straits, dam gates, blockades and covert/air operations are locked until election victory. Read-only monitoring only.'}
                                </span>
                              </div>
                            )}

                            {/* Hydrological KPI Strip */}
                            <div className="grid grid-cols-3 gap-1.5 font-mono-num">
                              <div className="cmd-kpi-cell">
                                <div className="cmd-section-label">{isTr ? 'Kontrolümde' : 'Controlled'}</div>
                                <div className="text-xs font-bold text-emerald-400 mt-0.5">{myStraitsCount + myDamsCount}</div>
                                <div className="text-[9px] text-slate-400">{myStraitsCount} {isTr ? 'Boğ.' : 'Str.'} · {myDamsCount} {isTr ? 'Brj.' : 'Dam'}</div>
                              </div>
                              <div className="cmd-kpi-cell">
                                <div className="cmd-section-label">{isTr ? 'Ort. Debi' : 'Avg Flow'}</div>
                                <div className={`text-xs font-bold mt-0.5 ${avgFlowPct < 60 ? 'text-rose-400' : avgFlowPct < 85 ? 'text-amber-300' : 'text-cyan-300'}`}>%{avgFlowPct}</div>
                                <div className="text-[9px] text-slate-400">{isTr ? 'Havza Akışı' : 'Basin Flow'}</div>
                              </div>
                              <div className="cmd-kpi-cell">
                                <div className="cmd-section-label">{isTr ? 'Kriz Alarmı' : 'Alerts'}</div>
                                <div className={`text-xs font-bold mt-0.5 ${restrictedAlerts > 0 ? 'text-rose-400' : 'text-slate-300'}`}>{restrictedAlerts}</div>
                                <div className="text-[9px] text-slate-400">{isTr ? 'Kısıt/Abluka' : 'Active'}</div>
                              </div>
                            </div>

                            {/* Detailed Strategic Water Leverage Summary */}
                            <div className="p-2.5 rounded-lg bg-cyan-950/35 border border-cyan-500/30 space-y-1.5 text-[10px]">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-cyan-200">
                                  {isTr ? 'Hidropolitik Güç & Geçiş Geliri' : 'Hydropolitical Leverage & Transit Income'}
                                </span>
                                <span className="font-mono-num text-emerald-300 font-bold">
                                  {formatCurrencyAmount(playerC.economy.tradeProfile?.canalRevenueMonthly || 0, playerC, { lang })}/{isTr ? 'ay' : 'mo'}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5 text-[9px] text-slate-300">
                                <div className="px-2 py-1 rounded bg-slate-950/70 border border-slate-800 flex justify-between font-mono-num">
                                  <span>{isTr ? 'Boğaz Geliri Çarpanı' : 'Strait Toll Avg'}</span>
                                  <b className="text-sky-300">
                                    {(
                                      STRATEGIC_STRAITS.reduce((s, st) => s + (state.straitStates?.[st.id]?.tollMultiplier ?? 1), 0) /
                                      Math.max(1, STRATEGIC_STRAITS.length)
                                    ).toFixed(2)}x
                                  </b>
                                </div>
                                <div className="px-2 py-1 rounded bg-slate-950/70 border border-slate-800 flex justify-between font-mono-num">
                                  <span>{isTr ? 'Su Baskısı Riski' : 'Water Tension'}</span>
                                  <b className={restrictedAlerts > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                                    {restrictedAlerts > 0 ? (isTr ? 'Yüksek' : 'High') : (isTr ? 'Dengeli' : 'Stable')}
                                  </b>
                                </div>
                              </div>
                              <div className="text-[9px] text-slate-400 leading-snug">
                                {isTr
                                  ? 'Boğaz ablukası ticaret ve petrol akışını keser; baraj kapaklarını kısmak mansap komşularda tarım kaybı ve diplomatik kriz üretir.'
                                  : 'Strait blockades halt oil/trade transit; restricting upstream dams hurts downstream crops and sparks diplomatic tension.'}
                              </div>
                            </div>

                            {/* Water & Strait Search + 3-Way Filter */}
                            <div className="space-y-1.5">
                              <div className="relative">
                                <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-2" />
                                <input
                                  type="text"
                                  value={dipWaterSearch}
                                  onChange={(e) => setDipWaterSearch(e.target.value)}
                                  placeholder={isTr ? 'Boğaz veya baraj ara...' : 'Filter straits or dams...'}
                                  className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-7 pr-2.5 py-1.5 text-[10px] text-slate-100"
                                />
                              </div>
                              <div className="grid grid-cols-3 gap-1 text-[10px]">
                                {(
                                  [
                                    ['all', isTr ? 'Tümü' : 'All'],
                                    ['mine', isTr ? 'Kontrolümde' : 'Controlled'],
                                    ['foreign', isTr ? 'Yabancı' : 'Foreign'],
                                  ] as const
                                ).map(([fId, fLbl]) => (
                                  <button
                                    key={fId}
                                    type="button"
                                    onClick={() => setDipWaterFilter(fId)}
                                    className={`py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 transition ${
                                      dipWaterFilter === fId
                                        ? 'bg-cyan-500 text-slate-950'
                                        : 'bg-slate-950 text-slate-300 border border-slate-800 hover:bg-slate-800'
                                    }`}
                                  >
                                    {fLbl}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Strategic Straits */}
                            <div className="space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                                <span>{isTr ? 'Stratejik Boğazlar' : 'Strategic Straits'}</span>
                                <span className="font-mono-num text-cyan-300">{filteredStraits.length}</span>
                              </div>
                              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                                {filteredStraits.length === 0 ? (
                                  <div className="text-[10px] text-slate-500">
                                    {isTr ? 'Eşleşen boğaz bulunamadı.' : 'No matching straits.'}
                                  </div>
                                ) : (
                                  filteredStraits.map((stDef) => {
                                    const stState = state.straitStates?.[stDef.id];
                                    const ctrl = canControl(state, playerC.id, 'strait', stDef.id);
                                    const statusText = stState?.policy === 'closed'
                                      ? (isTr ? 'KAPALI' : 'CLOSED')
                                      : stState?.blockadedByCountryId
                                      ? (isTr ? 'ABLUKA' : 'BLOCKADE')
                                      : `${stState?.tollMultiplier ?? 1}x`;
                                    const statusTone = stState?.policy === 'closed' || stState?.blockadedByCountryId
                                      ? 'text-rose-400'
                                      : ctrl.seviye === 'full'
                                      ? 'text-emerald-400'
                                      : ctrl.seviye === 'treaty'
                                      ? 'text-sky-300'
                                      : 'text-slate-400';
                                    return (
                                      <div key={stDef.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-[10px]">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-semibold text-slate-100 truncate">{stDef.nameTR}</span>
                                          <span className={`font-mono-num font-bold shrink-0 ${statusTone}`}>
                                            {statusText}
                                          </span>
                                        </div>
                                        <div className="text-slate-400 leading-snug">{ctrl.sebep}</div>
                                        {playerC.isOppositionMode ? (
                                          <div className="text-[9px] text-sky-300/80 flex items-center gap-1 pt-0.5">
                                            <Lock className="w-2.5 h-2.5 shrink-0" />
                                            <span>{isTr ? 'İktidar yetkisi (Salt izleme)' : 'Ruling authority (Read-only)'}</span>
                                          </div>
                                        ) : ctrl.izinVar && ctrl.seviye === 'full' ? (
                                          <div className="grid grid-cols-4 gap-1 pt-0.5">
                                            {([
                                              ['open', 1, isTr ? 'Açık' : 'Open'],
                                              ['toll', 2, '2x'],
                                              ['toll', 3.5, '3.5x'],
                                              ['closed', 1, isTr ? 'Kapat' : 'Close'],
                                            ] as const).map(([pol, mult, lbl], idx) => {
                                              const isActive =
                                                (pol === 'closed' && stState?.policy === 'closed') ||
                                                (pol === 'open' && stState?.policy !== 'closed' && (stState?.tollMultiplier ?? 1) <= 1) ||
                                                (pol === 'toll' && stState?.policy !== 'closed' && (stState?.tollMultiplier ?? 1) === mult);
                                              return (
                                                <button
                                                  key={idx}
                                                  type="button"
                                                  onClick={() => mutate((d) => setStraitPolicyAction(d, playerC.id, stDef.id, pol, mult).msg)}
                                                  className={`py-1 rounded font-semibold whitespace-nowrap transition ${
                                                    isActive
                                                      ? pol === 'closed' ? 'bg-rose-700 text-white' : 'bg-emerald-600 text-white'
                                                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                                  }`}
                                                >
                                                  {lbl}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        ) : (
                                          <div className="flex flex-wrap gap-1 pt-0.5">
                                            {ctrl.mümkünEylemler.includes('request_transit') && (
                                              <button
                                                type="button"
                                                onClick={() => onSetTab('agreements')}
                                                className="px-2 py-1 rounded bg-sky-900/60 hover:bg-sky-800 text-sky-200 font-semibold whitespace-nowrap shrink-0"
                                              >
                                                {isTr ? 'Geçiş Hakkı İste' : 'Request Transit'}
                                              </button>
                                            )}
                                            {ctrl.mümkünEylemler.includes('naval_blockade') && (
                                              <button
                                                type="button"
                                                onClick={() => mutate((d) => toggleStraitNavalBlockade(d, playerC.id, stDef.id).msg)}
                                                className="px-2 py-1 rounded bg-rose-800 hover:bg-rose-700 text-white font-semibold whitespace-nowrap shrink-0"
                                              >
                                                {isTr ? 'Deniz Ablukası' : 'Naval Blockade'}
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>

                            {/* River Basins & Dams with Visual Flow & Impact Telemetry */}
                            <div className="pt-2 border-t border-slate-800 space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-200 flex items-center justify-between">
                                <span>{isTr ? 'Nehir Havzaları & Baraj Kontrolü' : 'River Basins & Dam Control'}</span>
                                <span className="font-mono-num text-cyan-300">{filteredDams.length}</span>
                              </div>
                              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                                {filteredDams.length === 0 ? (
                                  <div className="text-[10px] text-slate-500">
                                    {isTr ? 'Eşleşen baraj bulunamadı.' : 'No matching dams.'}
                                  </div>
                                ) : (
                                  filteredDams.map((dam) => {
                                    const dCtrl = canControl(state, playerC.id, 'dam', dam.damId);
                                    const ownerC = dCtrl.ownerCountryId ? state.countries[dCtrl.ownerCountryId] : undefined;
                                    const flowPct = dam.flowMode === 'closed' ? 15 : dam.flowMode === 'restricted' ? 55 : 100;
                                    const energyPct = Math.round(((dam.flowMode === 'closed' ? 40 : dam.flowMode === 'restricted' ? 85 : 100) * Math.max(0.25, (dam.integrity ?? 100) / 100)));
                                    const tensionPct = dam.flowMode === 'closed' ? 85 : dam.flowMode === 'restricted' ? 48 : 12;
                                    const flowColor = dam.flowMode === 'closed' ? 'bg-rose-500' : dam.flowMode === 'restricted' ? 'bg-amber-400' : 'bg-cyan-400';
                                    const flowLabel = dam.flowMode === 'closed'
                                      ? (isTr ? 'KAPALI' : 'CLOSED')
                                      : dam.flowMode === 'restricted'
                                      ? (isTr ? 'KISITLI' : 'LIMITED')
                                      : (isTr ? 'AÇIK' : 'OPEN');
                                    const roleLabel = dam.upstreamRole === 'up'
                                      ? (isTr ? 'Memba (Üst)' : 'Upstream')
                                      : dam.upstreamRole === 'mid'
                                      ? (isTr ? 'Orta Havza' : 'Midstream')
                                      : (isTr ? 'Mansap (Alt)' : 'Downstream');

                                    return (
                                      <div key={dam.damId} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-[10px]">
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="min-w-0">
                                            <div className="font-semibold text-slate-100 truncate">{dam.damName}</div>
                                            <div className="text-[9px] text-slate-400 mt-0.5">
                                              {ownerC?.iso2 || dCtrl.ownerCountryId} · {roleLabel} · {isTr ? 'Sağlamlık' : 'Integrity'} %{Math.round(dam.integrity ?? 100)}
                                            </div>
                                          </div>
                                          <span className={`font-mono-num font-bold shrink-0 ${
                                            dam.flowMode === 'closed' ? 'text-rose-400' : dam.flowMode === 'restricted' ? 'text-amber-300' : 'text-cyan-300'
                                          }`}>
                                            %{flowPct} · {flowLabel}
                                          </span>
                                        </div>

                                        {/* Hydrological Flow Bar */}
                                        <div className="space-y-1">
                                          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                                            <div className={`h-full transition-all ${flowColor}`} style={{ width: `${flowPct}%` }} />
                                          </div>
                                          <div className="flex items-center justify-between text-[9px] font-mono-num text-slate-400">
                                            <span>{isTr ? 'Sulama/Gıda' : 'Irrigation'}: <b className="text-slate-200">%{flowPct}</b></span>
                                            <span>{isTr ? 'Hidro Enerji' : 'Power'}: <b className="text-slate-200">%{energyPct}</b></span>
                                            <span>{isTr ? 'Gerilim' : 'Tension'}: <b className={tensionPct >= 70 ? 'text-rose-400' : tensionPct >= 40 ? 'text-amber-300' : 'text-emerald-400'}>%{tensionPct}</b></span>
                                          </div>
                                        </div>

                                        <div className="text-slate-400 leading-snug">{dCtrl.sebep}</div>
                                        {playerC.isOppositionMode ? (
                                          <div className="text-[9px] text-sky-300/80 flex items-center gap-1 pt-0.5">
                                            <Lock className="w-2.5 h-2.5 shrink-0" />
                                            <span>{isTr ? 'İktidar yetkisi (Salt izleme)' : 'Ruling authority (Read-only)'}</span>
                                          </div>
                                        ) : dCtrl.izinVar && dCtrl.seviye === 'full' ? (
                                          <div className="grid grid-cols-3 gap-1 pt-0.5">
                                            <button
                                              type="button"
                                              onClick={() => mutate((d) => setDamFlowAction(d, playerC.id, dam.damId, 'open').msg)}
                                              className={`py-1 rounded font-semibold whitespace-nowrap ${
                                                dam.flowMode === 'open' ? 'bg-emerald-700 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                              }`}
                                            >
                                              {isTr ? 'Açık (%100)' : 'Open (100%)'}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => mutate((d) => setDamFlowAction(d, playerC.id, dam.damId, 'restricted').msg)}
                                              className={`py-1 rounded font-semibold whitespace-nowrap ${
                                                dam.flowMode === 'restricted' ? 'bg-amber-600 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                              }`}
                                            >
                                              {isTr ? 'Kısıtla (%55)' : 'Limit (55%)'}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => mutate((d) => setDamFlowAction(d, playerC.id, dam.damId, 'closed').msg)}
                                              className={`py-1 rounded font-semibold whitespace-nowrap ${
                                                dam.flowMode === 'closed' ? 'bg-rose-700 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                              }`}
                                            >
                                              {isTr ? 'Kes (%15)' : 'Close (15%)'}
                                            </button>
                                          </div>
                                        ) : (
                                          <div className="flex flex-wrap gap-1 pt-0.5">
                                            <button
                                              type="button"
                                              onClick={() => onSetTab('agreements')}
                                              className="px-2 py-1 rounded bg-sky-900/60 hover:bg-sky-800 text-sky-200 font-semibold whitespace-nowrap shrink-0"
                                            >
                                              {isTr ? 'Su Paylaşım Anlaşması' : 'Water Treaty'}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => mutate((d) => covertSabotageDam(d, playerC.id, dam.damId).msg)}
                                              className="px-2 py-1 rounded bg-amber-900/60 hover:bg-amber-800 text-amber-200 font-semibold whitespace-nowrap shrink-0"
                                            >
                                              {isTr ? 'Gizli Sabotaj' : 'Covert Sabotage'}
                                            </button>
                                            {dCtrl.mümkünEylemler.includes('airstrike') && (
                                              <button
                                                type="button"
                                                onClick={() => mutate((d) => airstrikeDam(d, playerC.id, dam.damId).msg)}
                                                className="px-2 py-1 rounded bg-rose-800 hover:bg-rose-700 text-white font-semibold whitespace-nowrap shrink-0"
                                              >
                                                {isTr ? 'Hava Saldırısı' : 'Airstrike'}
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>

                            {/* Balanced Long-Term Strategic Dam Construction */}
                            {!playerC.isOppositionMode && (() => {
                              const eligibleDamProvs = getEligibleDamProvinces(state, playerC.id);
                              const damQueue = playerC.economy.damBuildQueue || [];
                              const usedDams = getCountryBuiltStrategicDamCount(state, playerC.id);
                              const canBuildMore = usedDams < MAX_NEW_STRATEGIC_DAMS_PER_COUNTRY;
                              return (
                                <div className="pt-2 border-t border-slate-800 space-y-2 text-[10px]">
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold uppercase tracking-wider text-sky-300">
                                      {isTr ? 'Yeni Stratejik Baraj İnşası' : 'New Strategic Dam Construction'}
                                    </span>
                                    <span className="font-mono-num text-slate-400">
                                      {usedDams} / {MAX_NEW_STRATEGIC_DAMS_PER_COUNTRY}
                                    </span>
                                  </div>
                                  <div className="text-[9px] text-slate-400 leading-snug">
                                    {isTr
                                      ? `Yalnızca uygun nehir/havza illerine kurulabilir. Dengeli maliyet (${formatCurrencyAmount(STRATEGIC_DAM_COST_USD, playerC, { lang })}) ve uzun yapım süresi (270–360 gün). Tamamlandığında +85 MW enerji ve su rezervi sağlar.`
                                      : `Restricted to suitable river/basin provinces. Balanced cost (${formatCurrencyAmount(STRATEGIC_DAM_COST_USD, playerC, { lang })}) and 270–360 days build time (+85 MW hydro power).`}
                                  </div>
                                  {damQueue.length > 0 && (
                                    <div className="space-y-1">
                                      {damQueue.map((dq) => {
                                        const total = Math.max(1, dq.finishDay - dq.startedDay);
                                        const done = Math.max(0, Math.min(total, state.day - dq.startedDay));
                                        const pct = Math.round((done / total) * 100);
                                        const rem = Math.max(0, dq.finishDay - state.day);
                                        return (
                                          <div key={dq.id} className="p-2 rounded bg-slate-950 border border-sky-700/40 space-y-1">
                                            <div className="flex justify-between gap-2">
                                              <span className="font-semibold text-sky-200 truncate">{dq.damName}</span>
                                              <span className="font-mono-num text-amber-300 shrink-0">{rem}{isTr ? 'g' : 'd'}</span>
                                            </div>
                                            <div className="h-1.5 rounded bg-slate-900 overflow-hidden">
                                              <div className="h-full bg-sky-400 transition-all" style={{ width: `${pct}%` }} />
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                  {canBuildMore && eligibleDamProvs.length > 0 ? (
                                    <div className="grid grid-cols-1 gap-1 max-h-36 overflow-y-auto pr-0.5">
                                      {eligibleDamProvs.slice(0, 6).map((ep) => {
                                        const estDays = ep.terrain === 'mountain' ? 360 : 300;
                                        return (
                                          <div key={ep.id} className="px-2 py-1.5 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                              <div className="font-semibold text-slate-100 truncate">{ep.name}</div>
                                              <div className="text-[9px] text-slate-400">
                                                {ep.riverRole ? (isTr ? 'Ana Nehir Havzası' : 'Major River Basin') : ep.riverNearId ? (isTr ? 'Nehir Kıyısı' : 'River Valley') : (isTr ? 'Dağlık Havza' : 'Highland Basin')} · {estDays}{isTr ? ' gün' : ' days'}
                                              </div>
                                            </div>
                                            <button
                                              type="button"
                                              disabled={playerC.economy.treasury < STRATEGIC_DAM_COST_USD}
                                              onClick={() => mutate((d) => startStrategicDamProject(d, playerC.id, ep.id).msg)}
                                              className="px-2 py-1 rounded bg-sky-700/70 hover:bg-sky-600 disabled:opacity-40 text-white font-semibold whitespace-nowrap shrink-0"
                                            >
                                              {isTr ? 'İnşa Et' : 'Build'}
                                            </button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <div className="text-[9px] text-slate-500">
                                      {!canBuildMore
                                        ? (isTr ? 'Yeni stratejik baraj kapasitesi doldu.' : 'Strategic dam build cap reached.')
                                        : (isTr ? 'Uygun nehir/havza ili kalmadı.' : 'No eligible basin provinces remaining.')}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Diplomacy Sub-Tab 2: Single Unified World Council */}
                  {dipSubTab === 'council' && (
                    <WorldCouncilPanel
                      state={state}
                      lang={lang}
                      selectedTargetCountryId={targetC?.id}
                      embedded
                      mutate={mutate}
                      onOpenPeace={onOpenPeace}
                      onRequestWarModal={onRequestDeclareWar}
                    />
                  )}

                  {/* Diplomacy Sub-Tab 3: Historical Memory & AI Personality */}
                  {dipSubTab === 'memory' && targetC && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">
                            {lang === 'en' ? 'Foreign Policy Trait' : 'Dış Politika Karakteri'}
                          </div>
                          <div className="text-[11px] font-semibold text-amber-300 truncate mt-0.5">
                            {getPersonalityLabelTR(targetC.aiPersonality)}
                          </div>
                        </div>
                        <div className="cmd-kpi-cell">
                          <div className="cmd-section-label">
                            {lang === 'en' ? 'Cyber Defense' : 'Siber Savunma'}
                          </div>
                          <div className="font-mono-num text-xs font-bold text-sky-300 mt-0.5">
                            %{Math.round(targetC.cyberDefense ?? 45)}
                          </div>
                        </div>
                      </div>

                      <div className="p-2.5 cmd-surface space-y-1.5">
                        <div className="text-[11px] font-semibold text-slate-200">
                          {getCountryNameIntl(targetC, lang)} —{' '}
                          {lang === 'en' ? 'Historical Memory' : 'Tarihsel Hafıza'} (
                          {(targetC.historicalMemory || []).length})
                        </div>
                        {(targetC.historicalMemory || []).length === 0 ? (
                          <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-400">
                            {lang === 'en'
                              ? 'No recent diplomatic grievances or gratitude records yet.'
                              : 'Bu devletin yakın tarihli diplomatik kırgınlık veya şükran kaydı henüz oluşmadı.'}
                          </div>
                        ) : (
                          (targetC.historicalMemory || []).map((m) => {
                            const relC = state.countries[m.targetCountryId];
                            return (
                              <div
                                key={m.id}
                                className="p-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-[10px]"
                              >
                                <div className="min-w-0">
                                  <div className="text-slate-100 truncate font-medium">{m.label}</div>
                                  <div className="text-slate-400">
                                    {lang === 'en' ? 'Country' : 'İlgili'}:{' '}
                                    {relC ? getCountryNameIntl(relC, lang) : m.targetCountryId}
                                  </div>
                                </div>
                                <span
                                  className={`font-mono-num font-bold shrink-0 ${
                                    m.weight >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {m.weight > 0 ? `+${m.weight}` : m.weight}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Bilateral & Global Diplomatic History */}
                      {(() => {
                        const hist = (state.diplomaticHistory || [])
                          .filter(
                            (h) =>
                              h.actorId === targetC.id ||
                              h.targetId === targetC.id ||
                              h.actorId === playerC.id
                          )
                          .slice(0, 12);
                        return (
                          <div className="p-2.5 cmd-surface space-y-1.5">
                            <div className="text-[11px] font-semibold text-amber-300">
                              {lang === 'en' ? 'Recent Diplomatic Actions' : 'Son Diplomatik Eylemler'} ({hist.length})
                            </div>
                            {hist.length === 0 ? (
                              <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-400">
                                {lang === 'en' ? 'No diplomatic action logs yet.' : 'Henüz diplomatik işlem kaydı yok.'}
                              </div>
                            ) : (
                              hist.map((h) => (
                                <div key={h.id} className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] space-y-0.5">
                                  <div className="text-slate-100">{h.summary}</div>
                                  <div className="text-[9px] text-slate-500 font-mono-num">{h.dateStr}</div>
                                </div>
                              ))
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* CONSTRUCTION TAB (Modern 3-Subtab Layout: Katalog / Kuyruk / Mevcut) */}
              {activeTab === 'construction' && (() => {
                ensureMunicipalitiesInitialized(state, playerC);
                const controlledPartyId = getPlayerControlledPartyId(playerC);
                const ownProvList = Object.values(state.provinces).filter((pr) => pr.owner === playerC.id);
                const myMayorCities = controlledPartyId
                  ? ownProvList.filter((pr) => pr.mayorPartyId === controlledPartyId)
                  : [];
                const isSelectedOwned = Boolean(selectedProv && selectedProv.owner === playerC.id);
                const isSelectedPlayerMunicipality = Boolean(
                  isSelectedOwned && (!playerC.isOppositionMode || (controlledPartyId && selectedProv?.mayorPartyId === controlledPartyId))
                );
                const scenarioYear = getScenarioYearFromState(state);
                const myQueue = (state.constructionQueue || []).filter((p) => p.countryId === playerC.id);
                const countryMaxQueue = getCountryConstructionQueueLimit(state, playerC.id);
                const provSlotLimit =
                  isSelectedOwned && selectedProv
                    ? getProvinceActiveConstructionLimit(selectedProv)
                    : 0;
                const qText = constSearch.trim().toLowerCase();
                const sizeBadgeLabel: Record<BuildingSizeClass, string> = {
                  small: t(lang, 'constSizeSmall'),
                  medium: t(lang, 'constSizeMedium'),
                  large: t(lang, 'constSizeLarge'),
                  mega: t(lang, 'constSizeMega'),
                };
                const stateBuildings = BUILDINGS.filter((b) => !MUNICIPAL_ONLY_CATEGORIES.has(b.category));
                const filteredBuildings = stateBuildings.filter((b) => {
                  if (constCategoryFilter !== 'all' && b.category !== constCategoryFilter) return false;
                  if (
                    qText &&
                    !b.nameTR.toLowerCase().includes(qText) &&
                    !b.nameEN.toLowerCase().includes(qText) &&
                    !b.descTR.toLowerCase().includes(qText) &&
                    !b.descEN.toLowerCase().includes(qText)
                  ) {
                    return false;
                  }
                  return true;
                });
                const builtEntries =
                  isSelectedOwned && selectedProv
                    ? BUILDINGS.filter((b) => (selectedProv.buildings[b.id as BuildingType] || 0) > 0).map((b) => ({
                        def: b,
                        lvl: selectedProv.buildings[b.id as BuildingType] || 0,
                      }))
                    : [];
                const builtIncome = builtEntries.reduce((s, e) => s + (e.def.monthlyRevenue || 0) * e.lvl, 0);
                const builtUpkeep = builtEntries.reduce((s, e) => s + (e.def.monthlyUpkeep || 0) * e.lvl, 0);

                return (
                  <div className="space-y-3.5">
                    {/* Sleek Target Province & Infrastructure Summary */}
                    <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[10px] text-slate-400">
                            {lang === 'en' ? 'Selected Construction Site' : 'Hedef Şehir / İl'}
                          </div>
                          <div className="font-display font-bold text-[15px] text-slate-50 truncate mt-0.5">
                            {isSelectedOwned && selectedProv
                              ? `${selectedProv.isCapital ? '★ ' : ''}${selectedProv.name}`
                              : lang === 'en'
                              ? 'Select a province on the map'
                              : 'Haritadan bir ilinizi seçin'}
                          </div>
                          {isSelectedOwned && selectedProv && (
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {selectedProv.mayorPartyName || (lang === 'en' ? 'Local Council' : 'Yerel Yönetim')} ·{' '}
                              <span className="font-mono-num tabular-nums text-emerald-300">
                                {builtEntries.length} {lang === 'en' ? 'structures' : 'yapı'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-slate-800 pt-2.5 border-t border-slate-800/80 font-mono-num tabular-nums">
                        <div className="pr-2">
                          <div className="text-[9px] text-slate-500">{lang === 'en' ? 'Queue' : 'Kuyruk'}</div>
                          <div className="text-xs font-bold text-sky-300 mt-0.5">{myQueue.length}/{countryMaxQueue}</div>
                        </div>
                        <div className="px-2.5">
                          <div className="text-[9px] text-slate-500">{lang === 'en' ? 'City Slots' : 'İl Slotu'}</div>
                          <div className="text-xs font-bold text-emerald-400 mt-0.5">{isSelectedOwned ? provSlotLimit : '—'}</div>
                        </div>
                        <div className="pl-2.5">
                          <div className="text-[9px] text-slate-500">{lang === 'en' ? 'Net Yield' : 'Net Gelir'}</div>
                          <div className={`text-xs font-bold mt-0.5 ${(builtIncome - builtUpkeep) >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                            {isSelectedOwned
                              ? `${builtIncome - builtUpkeep >= 0 ? '+' : ''}${formatCurrencyAmount(builtIncome - builtUpkeep, playerC, { lang, compact: true })}`
                              : '—'}
                          </div>
                        </div>
                      </div>

                      {playerC.isOppositionMode && isSelectedOwned && !isSelectedPlayerMunicipality && (
                        <div className="pt-2 border-t border-rose-500/25 text-rose-200 text-[10px]">
                          {lang === 'en'
                            ? `Governed by ${selectedProv?.mayorPartyName || 'another party'}. Select one of your municipalities (${myMayorCities.map((m) => m.name).slice(0, 3).join(', ') || 'none'}).`
                            : `Bu şehir ${selectedProv?.mayorPartyName || 'diğer parti'} yönetimindedir. Yalnızca kendi belediyelerinizde (${myMayorCities.map((m) => m.name).slice(0, 3).join(', ') || 'yok'}) inşaat yapabilirsiniz.`}
                        </div>
                      )}
                    </div>

                    {/* Clean Underline Navigation Subtabs */}
                    <div className="grid grid-cols-3 border-b border-slate-800 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setConstSubTab('catalog')}
                        className={`py-2 font-semibold border-b-2 transition-colors whitespace-nowrap ${
                          constSubTab === 'catalog'
                            ? 'border-amber-400 text-amber-300'
                            : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lang === 'en' ? 'Catalog' : 'Katalog'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConstSubTab('queue')}
                        className={`py-2 font-semibold border-b-2 transition-colors whitespace-nowrap ${
                          constSubTab === 'queue'
                            ? 'border-amber-400 text-amber-300'
                            : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lang === 'en' ? `Queue (${myQueue.length})` : `Kuyruk (${myQueue.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConstSubTab('built')}
                        className={`py-2 font-semibold border-b-2 transition-colors whitespace-nowrap ${
                          constSubTab === 'built'
                            ? 'border-amber-400 text-amber-300'
                            : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lang === 'en' ? `Built (${builtEntries.length})` : `Mevcut (${builtEntries.length})`}
                      </button>
                    </div>

                    {/* SUBTAB: QUEUE */}
                    {constSubTab === 'queue' && (
                      <div className="space-y-2">
                        {myQueue.length === 0 ? (
                          <div className="py-8 px-4 rounded-xl bg-slate-900/50 border border-slate-800/80 text-center space-y-1">
                            <Hammer className="w-5 h-5 text-slate-600 mx-auto mb-1" />
                            <div className="text-[11px] font-semibold text-slate-300">{t(lang, 'constEmptyQueue')}</div>
                            <div className="text-[10px] text-slate-500">
                              {lang === 'en' ? 'Start a project from the Catalog tab.' : 'Katalog sekmesinden yeni bir proje başlatın.'}
                            </div>
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-800/80 rounded-xl bg-slate-900/80 border border-slate-800 max-h-[430px] overflow-y-auto">
                            {myQueue.map((proj) => {
                              const bDef = BUILDINGS.find((x) => x.id === proj.buildingType);
                              const prov = state.provinces[proj.provinceId];
                              const pct = Math.max(
                                0,
                                Math.min(100, Math.round(((proj.totalDays - proj.daysRemaining) / Math.max(1, proj.totalDays)) * 100))
                              );
                              return (
                                <div key={proj.id} className="p-3 space-y-2 text-[10px]">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="font-semibold text-slate-100 text-[11px] truncate">
                                        {(lang === 'en' ? bDef?.nameEN : bDef?.nameTR) || proj.buildingType}{' '}
                                        <span className="text-amber-300 font-mono-num">Sv.{proj.targetLevel}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                        {prov?.name || proj.provinceId} · {proj.daysRemaining} {t(lang, 'constDaysLeft')}
                                      </div>
                                    </div>
                                    <span className="font-mono-num tabular-nums text-[11px] font-bold text-emerald-300 shrink-0">
                                      %{pct}
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className={`h-full transition-all ${proj.isPaused ? 'bg-rose-500' : 'bg-amber-400'}`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between gap-1.5">
                                    {proj.isPaused ? (
                                      <span className="text-rose-400 flex items-center gap-1 font-medium">
                                        <PauseCircle className="w-3 h-3" />
                                        {t(lang, 'constPausedSiege')}
                                      </span>
                                    ) : (
                                      <span className="text-slate-500">{lang === 'en' ? 'Active construction' : 'Yapım sürüyor'}</span>
                                    )}
                                    <div className="flex items-center gap-2">
                                      {!proj.rushed && (
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => rushConstruction(d, playerC.id, proj.id).msg)}
                                          className="text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-0.5 whitespace-nowrap"
                                        >
                                          <Zap className="w-3 h-3" />
                                          {t(lang, 'constRushBtn')}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => cancelConstruction(d, playerC.id, proj.id).msg)}
                                        className="text-rose-300 hover:text-rose-200 font-semibold whitespace-nowrap"
                                      >
                                        {t(lang, 'constCancelBtn')}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* SUBTAB: BUILT */}
                    {constSubTab === 'built' && (
                      <div className="space-y-2.5">
                        {!isSelectedOwned || !selectedProv ? (
                          <div className="py-8 px-4 rounded-xl bg-slate-900/50 border border-slate-800/80 text-center text-[11px] text-slate-400">
                            {lang === 'en' ? 'Select one of your provinces on the map to inspect its structures.' : 'Mevcut yapıları görmek için haritadan kendi ilinizi seçin.'}
                          </div>
                        ) : builtEntries.length === 0 ? (
                          <div className="py-8 px-4 rounded-xl bg-slate-900/50 border border-slate-800/80 text-center text-[11px] text-slate-400">
                            {lang === 'en' ? 'No buildings constructed in this province yet.' : 'Bu ilde henüz tamamlanmış bir yapı bulunmuyor.'}
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between px-1 text-[10px] font-mono-num tabular-nums">
                              <span className="text-emerald-300">
                                {lang === 'en' ? 'Income' : 'Gelir'}: +{formatCurrencyAmount(builtIncome, playerC, { lang, compact: true })}/ay
                              </span>
                              <span className="text-rose-300">
                                {lang === 'en' ? 'Upkeep' : 'Bakım'}: -{formatCurrencyAmount(builtUpkeep, playerC, { lang, compact: true })}/ay
                              </span>
                            </div>
                            <div className="divide-y divide-slate-800/80 rounded-xl bg-slate-900/80 border border-slate-800 max-h-[395px] overflow-y-auto">
                              {builtEntries.map(({ def: b, lvl }) => {
                                const maxLvl = b.maxLevel || MAX_BUILDING_LEVEL;
                                const pct = Math.min(100, Math.round((lvl / Math.max(1, maxLvl)) * 100));
                                return (
                                  <div key={b.id} className="px-3 py-2.5 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="font-medium text-slate-100 truncate">{lang === 'en' ? b.nameEN : b.nameTR}</span>
                                      <span className="font-mono-num tabular-nums text-amber-300 font-semibold shrink-0">Sv.{lvl}/{maxLvl}</span>
                                    </div>
                                    <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                                      <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                                    </div>
                                    <div className="flex flex-wrap gap-x-2.5 text-[10px] font-mono-num tabular-nums text-slate-400">
                                      {(b.monthlyRevenue || 0) > 0 && (
                                        <span className="text-emerald-300">+{formatCurrencyAmount((b.monthlyRevenue || 0) * lvl, playerC, { lang, compact: true })}/ay</span>
                                      )}
                                      {(b.monthlyUpkeep || 0) > 0 && (
                                        <span className="text-rose-300/90">-{formatCurrencyAmount((b.monthlyUpkeep || 0) * lvl, playerC, { lang, compact: true })}/ay</span>
                                      )}
                                      {b.monthlyResource && (
                                        <span className="text-amber-300">+{b.monthlyResource.amount * lvl} {RESOURCE_INFO_TR[b.monthlyResource.type] || b.monthlyResource.type}</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* SUBTAB: CATALOG */}
                    {constSubTab === 'catalog' && (
                      <div className="space-y-2.5">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                          <input
                            type="text"
                            value={constSearch}
                            onChange={(e) => setConstSearch(e.target.value)}
                            placeholder={
                              lang === 'en'
                                ? 'Search buildings...'
                                : 'Bina ara (Fabrika, Liman, Üs, Karargah)...'
                            }
                            className="w-full bg-slate-950/90 border border-slate-800 focus:border-amber-400/60 rounded-lg pl-8 pr-3 py-2 text-[11px] text-slate-100 outline-none"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 px-1 text-[10px] text-slate-400">
                          <span className="truncate">
                            {lang === 'en'
                              ? 'Civic, Energy, Food & Science are managed by Municipalities.'
                              : 'Altyapı, Enerji, Tarım ve Bilim belediyelerce yürütülür.'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSetTab('municipalities')}
                            className="text-amber-300 font-semibold hover:underline whitespace-nowrap shrink-0"
                          >
                            {lang === 'en' ? 'Municipalities →' : 'Belediyeler →'}
                          </button>
                        </div>

                        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950/80 border border-slate-800/80 overflow-x-auto">
                          {BUILDING_CATEGORIES.filter((cat) => !MUNICIPAL_ONLY_CATEGORIES.has(cat.id)).map((cat) => {
                            const count =
                              cat.id === 'all'
                                ? stateBuildings.length
                                : stateBuildings.filter((b) => b.category === cat.id).length;
                            const label = BUILDING_CATEGORY_LABELS[lang]?.[cat.id] || cat.labelTR;
                            const active = constCategoryFilter === cat.id;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setConstCategoryFilter(cat.id)}
                                className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition whitespace-nowrap shrink-0 ${
                                  active
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                                }`}
                              >
                                {label} ({count})
                              </button>
                            );
                          })}
                        </div>

                        <div className="divide-y divide-slate-800/80 rounded-xl bg-slate-900/80 border border-slate-800 max-h-[395px] overflow-y-auto">
                          {filteredBuildings.map((b) => {
                            const bId = b.id as BuildingType;
                            const isOwned = Boolean(selectedProv && selectedProv.owner === playerC.id);
                            const isMunicipal = isMunicipalBuilding(bId);
                            const oppBlocked = Boolean(playerC.isOppositionMode && (!isSelectedPlayerMunicipality || !isMunicipal));
                            const curLvl = isOwned && selectedProv ? selectedProv.buildings[bId] || 0 : 0;
                            const maxLvl = b.maxLevel || MAX_BUILDING_LEVEL;
                            const isMaxed = curLvl >= maxLvl;
                            const compat =
                              isOwned && selectedProv
                                ? oppBlocked
                                  ? {
                                      ok: false,
                                      reason: !isSelectedPlayerMunicipality
                                        ? (lang === 'en' ? 'Only your party municipalities' : 'Sadece kendi partinizin belediyesi')
                                        : (lang === 'en' ? 'State strategic project (election required)' : 'Devlet yetkisi (seçim sonrası açılır)'),
                                    }
                                  : canConstructBuildingInProvince(selectedProv, bId, playerC.government, scenarioYear, lang)
                                : {
                                    ok: false,
                                    reason: lang === 'en' ? 'Select one of your provinces' : 'Kendi ilinizi seçin',
                                  };
                            const pendingSameTypeCount =
                              isOwned && selectedProv
                                ? (state.constructionQueue || []).filter(
                                    (q) => q.provinceId === selectedProv.id && q.buildingType === bId
                                  ).length
                                : 0;
                            const nextCost = getBuildingUpgradeCost(b, curLvl + pendingSameTypeCount, playerC.economy.inflation);
                            const estDays =
                              isOwned && selectedProv
                                ? getProvinceConstructionDurationDays(b, curLvl + pendingSameTypeCount + 1, selectedProv)
                                : b.baseDays;
                            const disabled = !isOwned || isMaxed || !compat.ok;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                disabled={disabled}
                                title={!compat.ok ? compat.reason : undefined}
                                onClick={() =>
                                  selectedProv &&
                                  mutate((d) => startConstruction(d, playerC.id, selectedProv.id, bId).msg)
                                }
                                className="w-full p-3 hover:bg-slate-800/50 disabled:opacity-45 disabled:cursor-not-allowed text-left flex justify-between items-start gap-3 transition"
                              >
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-100 text-[11px] truncate">
                                      {lang === 'tr' ? b.nameTR : b.nameEN}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 leading-snug line-clamp-2">
                                    {!compat.ok && isOwned ? (
                                      <span className="text-rose-300">{compat.reason}</span>
                                    ) : lang === 'tr' ? (
                                      b.descTR
                                    ) : (
                                      b.descEN
                                    )}
                                  </div>
                                  <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className={`h-full transition-all ${isMaxed ? 'bg-amber-400' : 'bg-emerald-400'}`}
                                      style={{ width: `${Math.min(100, Math.round((curLvl / Math.max(1, maxLvl)) * 100))}%` }}
                                    />
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-mono-num tabular-nums text-slate-400">
                                    <span className={isMaxed ? 'text-amber-300' : 'text-slate-300'}>
                                      Sv.{curLvl}/{maxLvl}
                                    </span>
                                    <span>·</span>
                                    <span>{sizeBadgeLabel[b.sizeClass]} {estDays}{lang === 'en' ? 'd' : 'g'}</span>
                                    {(b.monthlyRevenue || 0) > 0 && (
                                      <>
                                        <span>·</span>
                                        <span className="text-emerald-300">
                                          +{formatCurrencyAmount(b.monthlyRevenue || 0, playerC, { lang, compact: true })}/ay
                                        </span>
                                      </>
                                    )}
                                    {b.monthlyResource && (
                                      <>
                                        <span>·</span>
                                        <span className="text-amber-300">
                                          +{b.monthlyResource.amount} {RESOURCE_INFO_TR[b.monthlyResource.type] || b.monthlyResource.type}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                                <div className="text-right shrink-0 font-mono-num tabular-nums">
                                  <div className={`text-[11px] font-bold ${isMaxed ? 'text-amber-300' : 'text-slate-100'}`}>
                                    {isMaxed
                                      ? lang === 'en' ? 'MAX' : 'AZAMİ'
                                      : formatCurrencyAmount(nextCost, playerC, { lang, compact: true })}
                                  </div>
                                  {b.monthlyUpkeep && b.monthlyUpkeep > 0 ? (
                                    <div className="text-[9px] text-slate-500 mt-0.5">
                                      -{formatCurrencyAmount(b.monthlyUpkeep, playerC, { lang, compact: true })}/ay
                                    </div>
                                  ) : null}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* RESEARCH & LEADER DEVELOPMENT TAB */}
              {activeTab === 'research' && (() => {
                const currentYear = getCurrentYear(state);
                const rs = playerC.researchSystem || ensureCountryResearchSystem(state, playerC);
                const visibleNodes = getVisibleTechCatalog(state, playerC);
                const apInfo = computeMonthlyApOutput(state, playerC);
                const eras: Array<{ id: '1914' | '1920' | '1939' | 'coldwar' | '2026'; titleTR: string; titleEN: string }> = [
                  { id: '1914', titleTR: '1914 · Sanayi & Cihan Harbi', titleEN: '1914 · Industrial & Great War' },
                  { id: '1920', titleTR: '1920 · İstiklal & Harekat', titleEN: '1920 · Independence & Maneuver' },
                  { id: '1939', titleTR: '1939 · Mekanize & II. Dünya Savaşı', titleEN: '1939 · Mechanized & WWII' },
                  { id: 'coldwar', titleTR: 'Soğuk Savaş · Jet & Füze Çağı', titleEN: 'Cold War · Jet & Missile Era' },
                  { id: '2026', titleTR: '2026 · Yapay Zeka, Kuantum & 5. Nesil', titleEN: '2026 · AI, Quantum & 5th Gen' },
                ];
                const pendingActionStates = Object.values(rs.techStates).filter(
                  (ts) => ts.status === 'prototype_pending' || ts.status === 'prototype_failed' || ts.status === 'production_ready'
                );
                const activeProjectNode = playerC.activeTechId
                  ? SCENARIO_TECH_CATALOG.find((n) => n.id === playerC.activeTechId) || null
                  : null;
                const activeTs = activeProjectNode ? rs.techStates[activeProjectNode.id] : undefined;
                const activeDynCost = activeProjectNode ? getDynamicTechCost(state, playerC, activeProjectNode) : null;
                const activePct =
                  activeProjectNode && activeDynCost
                    ? Math.min(
                        100,
                        Math.round(((activeTs?.progressAp ?? playerC.techProgress) / Math.max(1, activeDynCost.apCost)) * 100)
                      )
                    : 0;
                const activeAssignedCount = activeProjectNode
                  ? rs.scientists.filter((s) => s.assignedTechId === activeProjectNode.id).length
                  : 0;
                const activeEtaMonths =
                  activeProjectNode && activeDynCost && apInfo.totalAp > 0
                    ? Math.max(
                        1,
                        Math.ceil(
                          Math.max(0, activeDynCost.apCost - (activeTs?.progressAp ?? playerC.techProgress)) / apInfo.totalAp
                        )
                      )
                    : null;

                const partnerC =
                  state.countries[intlPartnerId] && intlPartnerId !== playerC.id
                    ? state.countries[intlPartnerId]
                    : foreignTargetCountries[0] || null;
                const partnerSellableTechs = partnerC
                  ? partnerC.completedTechs
                      .map((tid) => SCENARIO_TECH_CATALOG.find((n) => n.id === tid))
                      .filter((n): n is NonNullable<typeof n> => Boolean(n && n.minUnlockYear <= currentYear && !playerC.completedTechs.includes(n.id)))
                  : [];
                const chosenIntlTech =
                  partnerSellableTechs.find((t) => t.id === intlTechId) || partnerSellableTechs[0] || null;
                const annualIncomeRef = Math.max(18000, (playerC.economy.monthlyIncome || 2000) * 12);

                const leaderStatsMeta: Array<{ key: keyof StatBlock; labelTR: string; labelEN: string; descTR: string; descEN: string }> = [
                  { key: 'management', labelTR: 'Yönetim & Vizyon', labelEN: 'Management & Vision', descTR: 'Devlet kurumları ve genel reform hızını artırır.', descEN: 'Improves state administration and reform pace.' },
                  { key: 'admin', labelTR: 'İdari Disiplin', labelEN: 'Administration', descTR: 'Vergi tahsilatı ve bürokratik verimliliği güçlendirir.', descEN: 'Strengthens tax collection and bureaucracy.' },
                  { key: 'military', labelTR: 'Askerî Strateji', labelEN: 'Military Strategy', descTR: 'Cephe taktikleri ve ordu organizasyonunu yükseltir.', descEN: 'Boosts tactical combat and army organization.' },
                  { key: 'finance', labelTR: 'Maliye & Ekonomi', labelEN: 'Finance & Economy', descTR: 'Bütçe dengesi ve ticari müzakere gücünü artırır.', descEN: 'Improves fiscal balance and trade leverage.' },
                  { key: 'diplomacy', labelTR: 'Diplomasi & İtibar', labelEN: 'Diplomacy', descTR: 'Anlaşma kabulü ve ittifak nüfuzunu güçlendirir.', descEN: 'Enhances treaty acceptance and alliance influence.' },
                  { key: 'intrigue', labelTR: 'İstihbarat & Entrika', labelEN: 'Intelligence & Intrigue', descTR: 'Gizli operasyon başarı şansını ve savunmayı artırır.', descEN: 'Increases covert op success and counter-intel.' },
                ];

                return (
                  <div className="space-y-3">
                    {/* Capacity & Historical Year Summary */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Year / Speed' : 'Yıl / Hız'}</div>
                        <div className="font-mono-num text-xs font-bold text-amber-300 mt-0.5">
                          {currentYear} · {apInfo.totalAp} AP
                        </div>
                      </div>
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Completed' : 'Tamamlanan'}</div>
                        <div className="font-mono-num text-xs font-bold text-emerald-400 mt-0.5">
                          {playerC.completedTechs.length}/{visibleNodes.length}
                        </div>
                      </div>
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Foreign Dep.' : 'Yabancı Bağ.'}</div>
                        <div className={`font-mono-num text-xs font-bold mt-0.5 ${rs.security.foreignDependencyPct > 50 ? 'text-rose-400' : 'text-sky-300'}`}>
                          %{rs.security.foreignDependencyPct}
                        </div>
                      </div>
                    </div>

                    {/* Active Project Spotlight */}
                    {activeProjectNode && activeDynCost && (
                      <div className="p-3 cmd-surface border-amber-500/35 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="cmd-section-label text-amber-300">
                              {lang === 'en' ? 'Active Research Project' : 'Aktif Araştırma Projesi'}
                            </div>
                            <div className="text-xs font-semibold text-slate-100 truncate mt-0.5">
                              {lang === 'en' ? activeProjectNode.nameEN : activeProjectNode.nameTR}
                            </div>
                          </div>
                          <span className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                            {Math.round(activeTs?.progressAp ?? playerC.techProgress)} / {activeDynCost.apCost} AP
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                          <div className="h-full bg-amber-400 transition-all" style={{ width: `${activePct}%` }} />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 font-mono-num">
                          <span>{TRL_LABELS[activeTs?.trl || 1]} · %{activePct}</span>
                          <span>
                            {activeAssignedCount} {lang === 'en' ? 'scientists' : 'uzman'}
                            {activeEtaMonths !== null
                              ? ` · ~${activeEtaMonths} ${lang === 'en' ? 'mo left' : 'ay kaldı'}`
                              : ''}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Opposition Mode: Personal & Party Strategy Focus Only */}
                    {playerC.isOppositionMode && (
                      <div className="p-2.5 cmd-surface border-sky-500/30 text-[10px] text-sky-200 flex items-start gap-2">
                        <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {lang === 'en'
                            ? 'National labs, TRL projects and defense licenses require executive power. In Opposition, develop your personal leader & party skills.'
                            : 'Ulusal laboratuvarlar, TRL savunma projeleri ve devlet lisansları iktidar yetkisindedir. Muhalefette yalnızca kişisel lider ve parti becerilerinizi geliştirebilirsiniz.'}
                        </span>
                      </div>
                    )}

                    {/* 2 Sub-tabs (Removed Labs/Kurum & Licenses/Lisans; Budget moved to Economy -> Spend & Rate) */}
                    {!playerC.isOppositionMode && (
                      <div className="cmd-subtabs grid grid-cols-2 gap-1 text-[10px]">
                        {([
                          { id: 'projects', label: lang === 'en' ? 'Projects' : 'Projeler' },
                          { id: 'leader', label: lang === 'en' ? 'Leader' : 'Lider' },
                        ] as const).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setRdSubTab(tab.id)}
                            className={`cmd-tab-btn py-1.5 px-1 shrink-0 ${
                              rdSubTab === tab.id ? 'cmd-tab-active' : 'cmd-tab-idle'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {!playerC.isOppositionMode && rdSubTab === 'projects' && (
                      <div className="space-y-2.5">
                        {rs.versaillesArmsCap && currentYear < 1935 && (
                          <div className="p-2 rounded bg-rose-950/50 border border-rose-500/40 text-[10px] text-rose-200">
                            {lang === 'en'
                              ? 'Treaty of Versailles Restriction: Pre-1935 advanced military R&D projects are under international inspection.'
                              : 'Versay Antlaşması Kısıtlaması: 1935 öncesi ileri askeri silah Ar-Ge projeleri uluslararası denetim altındadır.'}
                          </div>
                        )}

                        {pendingActionStates.length > 0 && (
                          <div className="p-2.5 rounded bg-amber-950/35 border border-amber-500/45 space-y-1.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              {lang === 'en'
                                ? 'Prototypes & Mass Production Ready'
                                : 'Prototip & Seri Üretim Bekleyen Projeler'}
                            </div>
                            {pendingActionStates.map((ts) => {
                              const node = SCENARIO_TECH_CATALOG.find((n) => n.id === ts.techId);
                              if (!node) return null;
                              const isProto = ts.status === 'prototype_pending' || ts.status === 'prototype_failed';
                              return (
                                <div key={ts.techId} className="p-1.5 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-[10px]">
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-100 truncate">
                                      {lang === 'en' ? node.nameEN : node.nameTR}
                                    </div>
                                    <div className="text-amber-300 font-mono-num">
                                      {TRL_LABELS[ts.trl] || `TRL ${ts.trl}`}
                                      {ts.status === 'prototype_failed'
                                        ? lang === 'en'
                                          ? ' · Field failure!'
                                          : ' · Saha arızası!'
                                        : ''}
                                    </div>
                                  </div>
                                  {isProto ? (
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => runPrototypeTest(d, playerC.id, node.id).msg)}
                                      className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                                    >
                                      {lang === 'en' ? 'Prototype Test' : 'Prototip Testi'}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => produceTechEquipment(d, playerC.id, node.id).msg)}
                                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap shrink-0"
                                    >
                                      {lang === 'en' ? 'Mass Produce (TRL 9)' : 'Seri Üret (TRL 9)'}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Era & Status Filters */}
                        <div className="p-2 cmd-surface space-y-1.5">
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            {(
                              state.scenarioId === '2026'
                                ? ([
                                    ['all', lang === 'en' ? 'All Technologies' : 'Tüm Teknolojiler'],
                                    ['2026', lang === 'en' ? 'Modern / Next-Gen' : 'Güncel & Yeni Nesil'],
                                  ] as const)
                                : ([
                                    ['all', lang === 'en' ? 'All Projects' : 'Tüm Projeler'],
                                    ['1914', '1914'],
                                    ['1920', '1920'],
                                    ['1939', '1939'],
                                    ['coldwar', lang === 'en' ? 'Cold War' : 'Soğuk Savaş'],
                                    ['2026', '2026'],
                                  ] as const)
                            ).map(([eId, eLbl]) => (
                              <button
                                key={eId}
                                type="button"
                                onClick={() => setRdEraFilter(eId)}
                                className={`px-2 py-0.5 rounded font-semibold whitespace-nowrap transition ${
                                  rdEraFilter === eId
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:bg-slate-800'
                                }`}
                              >
                                {eLbl}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-3 gap-1 text-[10px]">
                            {(
                              [
                                ['all', lang === 'en' ? 'All Projects' : 'Tümü'],
                                ['available', lang === 'en' ? 'Available' : 'Uygun'],
                                ['completed', lang === 'en' ? 'Completed' : 'Biten'],
                              ] as const
                            ).map(([sId, sLbl]) => (
                              <button
                                key={sId}
                                type="button"
                                onClick={() => setRdStatusFilter(sId)}
                                className={`py-1 rounded font-semibold whitespace-nowrap transition ${
                                  rdStatusFilter === sId
                                    ? 'bg-sky-500 text-slate-950'
                                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:bg-slate-800'
                                }`}
                              >
                                {sLbl}
                              </button>
                            ))}
                          </div>
                        </div>

                        {eras
                          .filter((era) => rdEraFilter === 'all' || era.id === rdEraFilter)
                          .map((era) => {
                            const nodes = visibleNodes.filter((n) => {
                              if ((n.eraGroup || '1914') !== era.id) return false;
                              const isDone = playerC.completedTechs.includes(n.id);
                              if (rdStatusFilter === 'completed') return isDone;
                              if (rdStatusFilter === 'available') return !isDone;
                              return true;
                            });
                            if (nodes.length === 0) return null;
                            return (
                              <div key={era.id} className="space-y-1.5">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 border-b border-slate-800 pb-0.5">
                                  {lang === 'en' ? era.titleEN : era.titleTR}
                                </div>
                                {nodes.map((node) => {
                                  const ts = rs.techStates[node.id];
                                  const done = playerC.completedTechs.includes(node.id);
                                  const active = playerC.activeTechId === node.id;
                                  const missingReqs = (node.requires || []).filter((r) => !playerC.completedTechs.includes(r));
                                  const missingLabs: string[] = [];
                                  if (node.requiredInfra?.minLabs) {
                                    for (const [labKey, minLvl] of Object.entries(node.requiredInfra.minLabs)) {
                                      if (!minLvl) continue;
                                      const curLvl = rs.institutions[labKey as keyof typeof rs.institutions] || 0;
                                      if (curLvl < minLvl) {
                                        const lName = INSTITUTION_DEFS.find((d) => d.id === labKey)?.nameTR || labKey;
                                        missingLabs.push(`${lName} Sv.${minLvl}`);
                                      }
                                    }
                                  }
                                  const locked = !done && !active && (missingReqs.length > 0 || missingLabs.length > 0);
                                  const dynCost = getDynamicTechCost(state, playerC, node);
                                  const tierMeta = TIER_META[node.tier];
                                  const reqNames = missingReqs
                                    .map((rid) => {
                                      const rNode = SCENARIO_TECH_CATALOG.find((x) => x.id === rid);
                                      return (lang === 'en' ? rNode?.nameEN : rNode?.nameTR) || rid;
                                    })
                                    .join(', ');
                                  const isProtoStage = ts?.status === 'prototype_pending' || ts?.status === 'prototype_failed';
                                  const isProdReady = ts?.status === 'production_ready';
                                  const pct = active
                                    ? Math.min(100, Math.round(((ts?.progressAp ?? playerC.techProgress) / Math.max(1, dynCost.apCost)) * 100))
                                    : 0;

                                  return (
                                    <div
                                      key={node.id}
                                      className={`w-full p-2.5 rounded-lg border text-left space-y-1 ${
                                        done && !isProdReady
                                          ? 'bg-emerald-950/35 border-emerald-700/80 text-emerald-200'
                                          : isProtoStage || isProdReady
                                          ? 'bg-amber-950/30 border-amber-500/70'
                                          : active
                                          ? 'bg-amber-500/15 border-amber-500'
                                          : locked
                                          ? 'bg-slate-950/60 border-slate-800/70 opacity-65'
                                          : 'bg-slate-900 border-slate-800'
                                      }`}
                                    >
                                      <div className="flex justify-between items-center gap-2 font-semibold text-[11px]">
                                        <span className="truncate">{lang === 'en' ? node.nameEN : node.nameTR}</span>
                                        <span className="font-mono-num shrink-0 text-[10px] text-amber-300">
                                          {isProdReady
                                            ? lang === 'en'
                                              ? 'TRL 8 · PROD'
                                              : 'TRL 8 · ÜRETİM'
                                            : isProtoStage
                                            ? lang === 'en'
                                              ? 'TRL 6 · PROTO'
                                              : 'TRL 6 · PROTOTİP'
                                            : done
                                            ? `TRL ${ts?.trl || 9} · ${lang === 'en' ? 'ACTIVE' : 'AKTİF'}`
                                            : active
                                            ? `${Math.round(ts?.progressAp ?? playerC.techProgress)}/${dynCost.apCost} AP`
                                            : `${dynCost.apCost} AP · ${formatCurrencyAmount(dynCost.moneyCost, playerC, { lang, compact: true })}`}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between gap-2 text-[9px] text-slate-400">
                                        <span>{tierMeta.labelTR} · ~{dynCost.durationMonths} {lang === 'en' ? 'mo' : 'ay'}</span>
                                        <span className="font-mono-num">
                                          {lang === 'en'
                                            ? `Inv ${node.inventionYear} · Proto ${node.prototypeYear} · Field ${node.firstUseYear}`
                                            : `İcat ${node.inventionYear} · Prototip ${node.prototypeYear} · Kullanım ${node.firstUseYear}`}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-slate-300">
                                        {lang === 'en' ? node.descEN : node.descTR}
                                      </div>
                                      {node.weaponTier && (
                                        <div className="text-[10px] text-sky-300 font-medium">
                                          {lang === 'en' ? 'Weapon Model' : 'Silah Modeli'}: {node.weaponTier.modelNameTR} (+%{node.weaponTier.bonusPct})
                                        </div>
                                      )}
                                      {active && (
                                        <div className="space-y-1">
                                          <div className="w-full h-1.5 bg-slate-950 rounded overflow-hidden">
                                            <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                                          </div>
                                          <div className="text-[9px] text-amber-300 font-mono-num">
                                            {TRL_LABELS[ts?.trl || 1]} (%{pct})
                                          </div>
                                        </div>
                                      )}
                                      {locked && (
                                        <div className="text-[9px] text-rose-300">
                                          {reqNames ? `${lang === 'en' ? 'Requires' : 'Ön Koşul'}: ${reqNames}` : ''}
                                          {reqNames && missingLabs.length > 0 ? ' · ' : ''}
                                          {missingLabs.length > 0 ? `${lang === 'en' ? 'Lab' : 'Kurum'}: ${missingLabs.join(', ')}` : ''}
                                        </div>
                                      )}
                                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                                        {isProtoStage ? (
                                          <button
                                            type="button"
                                            onClick={() => mutate((d) => runPrototypeTest(d, playerC.id, node.id).msg)}
                                            className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[10px] whitespace-nowrap shrink-0"
                                          >
                                            {lang === 'en' ? 'Run Prototype Test (TRL 6→8)' : 'Prototip Testi Yap (TRL 6→8)'}
                                          </button>
                                        ) : isProdReady ? (
                                          <button
                                            type="button"
                                            onClick={() => mutate((d) => produceTechEquipment(d, playerC.id, node.id).msg)}
                                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[10px] whitespace-nowrap shrink-0"
                                          >
                                            {lang === 'en' ? 'Mass Produce & Equip (TRL 9)' : 'Seri Üret & Orduya Ver (TRL 9)'}
                                          </button>
                                        ) : done && node.requiresPrototype ? (
                                          <button
                                            type="button"
                                            onClick={() => mutate((d) => produceTechEquipment(d, playerC.id, node.id).msg)}
                                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[9px] whitespace-nowrap shrink-0"
                                          >
                                            {lang === 'en' ? 'Extra Production (+Gear)' : 'Ek Seri Üretim (+Ekipman)'}
                                          </button>
                                        ) : !done && !active ? (
                                          <button
                                            type="button"
                                            disabled={locked}
                                            onClick={() => mutate((d) => startAdvancedTechResearch(d, playerC.id, node.id).msg)}
                                            className={`px-2.5 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                                              locked
                                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                                : 'bg-sky-600 hover:bg-sky-500 text-white'
                                            }`}
                                          >
                                            {lang === 'en' ? 'Start Research' : 'Araştırmayı Başlat'}
                                          </button>
                                        ) : null}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* Leader Development Sub-tab (Always available, including Opposition Mode) */}
                    {(playerC.isOppositionMode || rdSubTab === 'leader') && (
                      <div className="space-y-2.5">
                        {!leader ? (
                          <div className="p-3 cmd-surface text-[11px] text-slate-400">
                            {lang === 'en' ? 'No active leader found.' : 'Aktif devlet lideri bulunamadı.'}
                          </div>
                        ) : (
                          <>
                            <div className="p-2.5 cmd-surface flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <PortraitAvatar character={leader} size={42} />
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs text-amber-300 truncate flex items-center gap-1.5">
                                    <Award className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{leader.name}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {lang === 'en'
                                      ? 'Invest AP & treasury into executive training (+3 per course).'
                                      : 'Bilim Puanı (AP) ve hazine kaynağıyla lider yeteneklerini geliştirin (+3/eğitim).'}
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-[9px] uppercase text-slate-400">
                                  {lang === 'en' ? 'AP Pool' : 'Bilim Havuzu'}
                                </div>
                                <div className="font-mono-num text-xs font-bold text-sky-300">
                                  {Math.round(playerC.researchPoints || 0)} AP
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-1.5">
                              {leaderStatsMeta.map((sm) => {
                                const curVal = Math.round(leader.stats[sm.key] ?? 25);
                                const { moneyCost, apCost, gain } = getLeaderSkillTrainingCost(curVal);
                                const isMax = curVal >= 100 || gain <= 0;
                                const canAfford =
                                  !isMax &&
                                  playerC.economy.treasury >= moneyCost &&
                                  (playerC.researchPoints || 0) >= apCost;

                                return (
                                  <div
                                    key={sm.key}
                                    className="p-2.5 cmd-surface space-y-1.5 text-[10px]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="font-semibold text-[11px] text-slate-100 truncate">
                                          {lang === 'en' ? sm.labelEN : sm.labelTR}
                                        </div>
                                        <div className="text-slate-400 truncate">
                                          {lang === 'en' ? sm.descEN : sm.descTR}
                                        </div>
                                      </div>
                                      <span className="font-mono-num font-bold text-xs text-amber-300 shrink-0">
                                        {curVal}/100
                                      </span>
                                    </div>
                                    <div className="h-1.5 w-full rounded bg-slate-950 overflow-hidden">
                                      <div
                                        className={`h-full transition-all ${
                                          curVal >= 75 ? 'bg-emerald-500' : curVal >= 45 ? 'bg-sky-400' : 'bg-amber-400'
                                        }`}
                                        style={{ width: `${curVal}%` }}
                                      />
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-0.5">
                                      <span className="font-mono-num text-slate-400">
                                        {isMax
                                          ? lang === 'en'
                                            ? 'Mastery reached'
                                            : 'Azami ustalık seviyesinde'
                                          : `${apCost} AP · ${formatCurrencyAmount(moneyCost, playerC, { lang, compact: true })}`}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={!canAfford}
                                        onClick={() => mutate((d) => trainLeaderSkill(d, playerC.id, sm.key, lang).msg)}
                                        className={`px-2.5 py-1 rounded font-semibold whitespace-nowrap shrink-0 ${
                                          canAfford
                                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                        }`}
                                      >
                                        {isMax
                                          ? lang === 'en'
                                            ? 'MAX'
                                            : 'AZAMİ'
                                          : lang === 'en'
                                          ? `Train (+${gain})`
                                          : `Geliştir (+${gain})`}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Labs/Kurum & Licenses/Lisans removed; Budget moved to Economy -> Spend & Rate */}
                  </div>
                );
              })()}

              {/* PERSON / KİŞİ, EVLİLİK & VARİSLER TAB (Modern 3-Subtab Layout) */}
              {activeTab === 'dynasty' && (() => {
                const caps = getPersonalDiversionCaps(playerC);
                const relTargetCountry = state.countries[personalRelCountryId] || targetC || playerC;
                const relTargetLeader = relTargetCountry ? state.characters[relTargetCountry.leaderId] : null;
                const personPool: Array<{ char: NonNullable<typeof leader>; roleLabel: string }> = [];
                const seenCharIds = new Set<string>();
                const pushChar = (ch: typeof leader | undefined | null, roleLabel: string) => {
                  if (!ch || !ch.isAlive || ch.id === leader?.id || seenCharIds.has(ch.id)) return;
                  seenCharIds.add(ch.id);
                  personPool.push({ char: ch, roleLabel });
                };
                if (relTargetLeader) {
                  pushChar(relTargetLeader, relTargetCountry.id === playerC.id ? 'Lider' : 'Devlet Başkanı');
                  if (relTargetLeader.spouseId) pushChar(state.characters[relTargetLeader.spouseId], 'Lider Eşi');
                  for (const cid of relTargetLeader.childrenIds || []) {
                    pushChar(state.characters[cid], 'Liderin Çocuğu');
                  }
                }
                for (const ch of Object.values(state.characters)) {
                  if (ch.countryId === relTargetCountry.id) {
                    const isFacLeader = relTargetCountry.factions.some((f) => f.leaderCharId === ch.id);
                    const rLbl = isFacLeader
                      ? 'Örgüt Lideri'
                      : ch.role === 'spouse'
                      ? 'Eş'
                      : ch.role === 'heir'
                      ? 'Varis'
                      : ch.role === 'general'
                      ? 'General'
                      : ch.role === 'marshal'
                      ? 'Mareşal'
                      : 'Akraba / Elit';
                    pushChar(ch, rLbl);
                  }
                }
                const psych = leader ? ensureLeaderPsych(leader) : null;
                const retiredChars = Object.values(state.characters).filter(
                  (ch) => ch.countryId === playerC.id && ch.isAlive && ch.psych?.isRetired
                );
                const adultChildren = (leader?.childrenIds || [])
                  .map((id) => state.characters[id])
                  .filter((ch): ch is NonNullable<typeof ch> => Boolean(ch && ch.isAlive && ch.age >= 18));

                return (
                  <div className="space-y-3">
                    {/* 3-KPI Modern Strip */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Leader' : 'Lider'}</div>
                        <div className="font-semibold text-[11px] text-amber-300 truncate mt-0.5">{leader?.name || (lang === 'en' ? 'None' : 'Yok')}</div>
                      </div>
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Circle' : 'Aile / Elit'}</div>
                        <div className="font-mono-num text-xs font-bold text-sky-300 mt-0.5">{personPool.length}</div>
                      </div>
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Private Vault' : 'Kişisel Kasa'}</div>
                        <div className="font-mono-num text-xs font-bold text-emerald-400 mt-0.5">
                          {formatCurrencyAmount(playerC.economy.secretTreasury, playerC, { lang, compact: true })}
                        </div>
                      </div>
                    </div>

                    {/* Clean 4 Subtabs (İlişkiler separated into its own dedicated view) */}
                    <div className="cmd-subtabs grid grid-cols-4 gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setDynastySubTab('leader')}
                        className={`cmd-tab-btn py-1.5 px-1 ${
                          dynastySubTab === 'leader' ? 'cmd-tab-active' : 'cmd-tab-idle'
                        }`}
                      >
                        {lang === 'en' ? 'Leader' : 'Lider'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDynastySubTab('family')}
                        className={`cmd-tab-btn py-1.5 px-1 ${
                          dynastySubTab === 'family' ? 'cmd-tab-active' : 'cmd-tab-idle'
                        }`}
                      >
                        {lang === 'en' ? 'Family' : 'Aile & Varis'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDynastySubTab('wealth')}
                        className={`cmd-tab-btn py-1.5 px-1 ${
                          dynastySubTab === 'wealth' ? 'cmd-tab-active' : 'cmd-tab-idle'
                        }`}
                      >
                        {lang === 'en' ? 'Wealth' : 'Servet'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDynastySubTab('relations')}
                        className={`cmd-tab-btn py-1.5 px-1 ${
                          dynastySubTab === 'relations' ? 'cmd-tab-active' : 'cmd-tab-idle'
                        }`}
                      >
                        {lang === 'en' ? 'Relations' : 'İlişkiler'}
                      </button>
                    </div>

                    {/* SUBTAB: LEADER */}
                    {dynastySubTab === 'leader' && leader && psych && (() => {
                      const statRows = [
                        { lbl: lang === 'en' ? 'Mgt' : 'Yön', val: leader.stats.management, cls: 'bg-amber-400' },
                        { lbl: lang === 'en' ? 'Adm' : 'İda', val: leader.stats.admin, cls: 'bg-sky-400' },
                        { lbl: lang === 'en' ? 'Mil' : 'Ask', val: leader.stats.military, cls: 'bg-rose-400' },
                        { lbl: lang === 'en' ? 'Fin' : 'Fin', val: leader.stats.finance, cls: 'bg-emerald-400' },
                        { lbl: lang === 'en' ? 'Dip' : 'Dip', val: leader.stats.diplomacy, cls: 'bg-indigo-400' },
                        { lbl: lang === 'en' ? 'Int' : 'Kur', val: leader.stats.intrigue, cls: 'bg-purple-400' },
                      ];
                      const psychRows = [
                        { lbl: lang === 'en' ? 'Stress' : 'Stres', val: psych.stress, barCls: psych.stress >= 70 ? 'bg-rose-500' : 'bg-amber-400', txtCls: psych.stress >= 70 ? 'text-rose-400' : 'text-amber-300' },
                        { lbl: lang === 'en' ? 'Mood' : 'Mutluluk', val: psych.happiness, barCls: 'bg-emerald-500', txtCls: 'text-emerald-400' },
                        { lbl: lang === 'en' ? 'Anger' : 'Öfke', val: psych.anger, barCls: 'bg-orange-400', txtCls: 'text-orange-300' },
                        { lbl: lang === 'en' ? 'Fear' : 'Korku', val: psych.fear, barCls: 'bg-sky-400', txtCls: 'text-sky-300' },
                      ];
                      return (
                        <div className="space-y-2.5">
                          <div className="p-3.5 rounded-xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/25 border border-white/10 space-y-3">
                            <div className="flex items-center gap-3">
                              <div className="ring-2 ring-amber-400/40 rounded-full shrink-0">
                                <PortraitAvatar character={leader} size={64} />
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="font-display font-bold text-[15px] text-amber-300 truncate">{leader.name}</div>
                                <div className="text-[10px] text-slate-300 font-mono-num">
                                  {leader.age} {lang === 'en' ? 'years old' : 'yaş'} · {playerC.nameTR}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {leader.spouseId && state.characters[leader.spouseId]
                                    ? `${lang === 'en' ? 'Spouse:' : 'Eş:'} ${state.characters[leader.spouseId].name}`
                                    : lang === 'en' ? 'Unmarried' : 'Bekâr'}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-x-3 gap-y-2 text-[10px] font-mono-num">
                              {statRows.map((st) => (
                                <div key={st.lbl} className="space-y-0.5">
                                  <div className="flex justify-between">
                                    <span className="text-slate-400">{st.lbl}</span>
                                    <span className="text-slate-100 font-bold">{st.val}</span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden">
                                    <div className={`h-full ${st.cls}`} style={{ width: `${Math.max(5, Math.min(100, st.val))}%` }} />
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono-num">
                              {psychRows.map((pr) => (
                                <div key={pr.lbl} className="p-2 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1">
                                  <div className="text-[9px] text-slate-400 truncate">{pr.lbl}</div>
                                  <div className={`font-bold ${pr.txtCls}`}>%{pr.val}</div>
                                  <div className="h-1 rounded-full bg-slate-900 overflow-hidden">
                                    <div className={`h-full ${pr.barCls}`} style={{ width: `${Math.max(4, Math.min(100, pr.val))}%` }} />
                                  </div>
                                </div>
                              ))}
                            </div>

                            {psych.illness && (
                              <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-[10px] text-rose-200 flex items-center justify-between gap-2">
                                <span>{lang === 'en' ? 'Health Alert' : 'Sağlık Uyarısı'}: {psych.illness}</span>
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => seekMedicalTreatment(d, playerC.id).msg)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white whitespace-nowrap shrink-0 font-semibold"
                                >
                                  {lang === 'en' ? `Treat (${formatCurrencyAmount(1800, playerC, { lang })})` : `Tedavi (${formatCurrencyAmount(1800, playerC, { lang })})`}
                                </button>
                              </div>
                            )}

                            <div className={`grid ${state.statelessOrg?.active && playerC.isStatelessOrg ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5 text-[10px]`}>
                              <button
                                type="button"
                                onClick={() => mutate((d) => takeLeaderVacation(d, playerC.id).msg)}
                                className="py-1.5 px-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-200 font-semibold whitespace-nowrap"
                              >
                                {lang === 'en' ? 'Rest' : 'İstirahat'}
                              </button>
                              {!(state.statelessOrg?.active && playerC.isStatelessOrg) && (
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => attemptTermExtension(d, playerC.id).msg)}
                                  className="py-1.5 px-1.5 rounded-lg bg-amber-900/50 hover:bg-amber-800 text-amber-200 font-semibold whitespace-nowrap"
                                >
                                  {lang === 'en' ? '+2Y Term' : 'Uzat (+2Y)'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => mutate((d) => resignToRetirement(d, playerC.id).msg)}
                                className="py-1.5 px-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-200 font-semibold whitespace-nowrap"
                              >
                                {lang === 'en' ? 'Retire' : 'Emekli Ol'}
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => onOpenFamilyTree(playerC.id)}
                              className="py-2.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-1.5"
                            >
                              <GitFork className="w-3.5 h-3.5" />
                              {lang === 'en' ? 'Family Tree' : 'Görsel Soy Ağacı'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                mutate((d) => {
                                  const opened = triggerContextualLeaderDialogue(d, 'domestic_cabinet', playerC.id, {
                                    force: true,
                                    lang,
                                  });
                                  return opened
                                    ? lang === 'en' ? 'Cabinet briefing started.' : 'Kabine ve danışman görüşmesi başlatıldı.'
                                    : lang === 'en' ? 'A dialogue is already open.' : 'Zaten açık bir görüşme penceresi var.';
                                })
                              }
                              className="py-2.5 px-2 rounded-xl bg-sky-600/85 hover:bg-sky-500 text-white font-bold flex items-center justify-center gap-1.5"
                            >
                              <Users className="w-3.5 h-3.5" />
                              {lang === 'en' ? 'Meet Cabinet' : 'Kabineyle Görüş'}
                            </button>
                          </div>

                          {retiredChars.length > 0 && (
                            <div className="p-3 rounded-xl bg-slate-900/90 border border-white/10 space-y-1.5 text-[10px]">
                              <div className="font-semibold text-amber-300 text-xs">{lang === 'en' ? 'Retired Statespeople' : 'Emekli Devlet Adamları'}</div>
                              {retiredChars.map((rc) => (
                                <div key={rc.id} className="flex items-center justify-between gap-1.5 p-2 rounded-lg bg-slate-950 border border-slate-800">
                                  <span className="text-slate-200 truncate font-medium">{rc.name}</span>
                                  <div className="flex gap-1 shrink-0">
                                    {!rc.psych?.wroteBook && (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => retireActionPublishBook(d, playerC.id, rc.id).msg)}
                                        className="px-2 py-1 rounded bg-amber-600/30 text-amber-200 font-semibold"
                                      >
                                        {lang === 'en' ? 'Memoir' : 'Anı Kitabı'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => mutate((d) => attemptRetiredComeback(d, playerC.id, rc.id).msg)}
                                      className="px-2 py-1 rounded bg-emerald-700 text-white font-semibold"
                                    >
                                      {lang === 'en' ? 'Return' : 'Siyasete Dön'}
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* SUBTAB: FAMILY & HEIRS */}
                    {dynastySubTab === 'family' && (
                      <div className="space-y-2.5">
                        {!leader?.spouseId ? (
                          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-2 text-[10px]">
                            <div className="font-bold text-amber-300 text-xs">{lang === 'en' ? 'Marriage Options' : 'Evlilik Seçenekleri'}</div>
                            {(() => {
                              const orgList = Object.values(state.armedGroups || {}).filter(
                                (g) => g && g.status !== 'dissolved'
                              );
                              const chosenOrgId =
                                marriageOrgId && orgList.some((g) => g.id === marriageOrgId)
                                  ? marriageOrgId
                                  : orgList[0]?.id || '';
                              const showOrgPicker = Boolean(state.statelessOrg?.active) && orgList.length > 0;
                              return (
                                <div className="space-y-1.5">
                                  {showOrgPicker && (
                                    <select
                                      value={chosenOrgId}
                                      onChange={(e) => setMarriageOrgId(e.target.value)}
                                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-[10px] outline-none focus:border-amber-400"
                                    >
                                      {orgList.map((g) => {
                                        const relScore = state.statelessOrg?.orgRelations?.[g.id]?.score ?? 0;
                                        return (
                                          <option key={g.id} value={g.id}>
                                            {g.shortName} · {g.leader?.name || (lang === 'en' ? 'Leader' : 'Lider')} ({relScore >= 0 ? `+${relScore}` : relScore})
                                          </option>
                                        );
                                      })}
                                    </select>
                                  )}
                                  <button
                                    onClick={() =>
                                      mutate((d) =>
                                        arrangeMarriage(
                                          d,
                                          playerC.id,
                                          'faction',
                                          undefined,
                                          showOrgPicker ? chosenOrgId : undefined
                                        ).msg
                                      )
                                    }
                                    className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-left font-medium text-slate-100"
                                  >
                                    {showOrgPicker
                                      ? lang === 'en'
                                        ? 'Marry Selected Org Leader Family (+35 Relation)'
                                        : 'Seçili Örgüt Lideri Ailesiyle Evlen (+35 İlişki)'
                                      : lang === 'en'
                                      ? 'Marry Faction Leader Family (+35 Loyalty)'
                                      : 'Örgüt Lideri Ailesiyle Evlen (+35 Sadakat)'}
                                  </button>
                                </div>
                              );
                            })()}
                            <button onClick={() => mutate((d) => arrangeMarriage(d, playerC.id, 'oligarch').msg)} className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-left font-medium text-slate-100">
                              {lang === 'en'
                                ? `Marry Media & Finance Oligarch (+${formatCurrencyAmount(25000, playerC, { lang })})`
                                : `Medya & Finans Oligarkıyla Evlen (+${formatCurrencyAmount(25000, playerC, { lang })} Servet)`}
                            </button>
                            <button onClick={() => mutate((d) => arrangeMarriage(d, playerC.id, 'foreign', targetCountryId).msg)} className="w-full py-2 px-3 rounded-lg bg-sky-900/60 hover:bg-sky-800 text-left font-medium text-sky-100">
                              {lang === 'en' ? 'Marry Foreign Leader Family (+45 Relation)' : 'Yabancı Lider Ailesiyle Evlen (+45 İlişki)'}
                            </button>
                          </div>
                        ) : (
                          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-2 text-[10px]">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-bold text-emerald-300 text-xs">{lang === 'en' ? 'Raise Child & Heir' : 'Çocuk & Varis Yetiştir'}</div>
                              <span className="text-[9px] text-slate-400 font-mono-num">{lang === 'en' ? 'Cooldown: 300d' : 'Aralık: 300 gün'}</span>
                            </div>
                            <input value={childName} onChange={(e) => setChildName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100" />
                            <div className="grid grid-cols-2 gap-1.5">
                              <select value={childGender} onChange={(e) => setChildGender(e.target.value as 'male' | 'female')} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100">
                                <option value="male">{lang === 'en' ? 'Male' : 'Erkek'}</option>
                                <option value="female">{lang === 'en' ? 'Female' : 'Kadın'}</option>
                              </select>
                              <select value={childEdu} onChange={(e) => setChildEdu(e.target.value as typeof childEdu)} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100">
                                <option value="military">{lang === 'en' ? 'Military Academy' : 'Askeri Akademi'}</option>
                                <option value="economics">{lang === 'en' ? 'Economics' : 'Ekonomi'}</option>
                                <option value="religious">{lang === 'en' ? 'Religion & Diplomacy' : 'Din & Diplomasi'}</option>
                                <option value="spoiled">{lang === 'en' ? 'Spoiled' : 'Şımarık'}</option>
                              </select>
                            </div>
                            <button onClick={() => mutate((d) => haveChild(d, playerC.id, childName, childGender, childEdu).msg)} className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
                              {lang === 'en' ? 'Have Child' : 'Çocuk Sahibi Ol'}
                            </button>
                          </div>
                        )}

                        {adultChildren.length > 0 && (
                          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-2.5 text-[10px]">
                            <div className="font-bold text-amber-300 text-xs">{lang === 'en' ? 'Political Testament & Careers' : 'Siyasi Vasiyet & Aile Kariyeri'}</div>
                            <div className="flex gap-1.5">
                              <select
                                value={testamentSuccessorId || adultChildren[0]?.id || ''}
                                onChange={(e) => setTestamentSuccessorId(e.target.value)}
                                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                              >
                                {adultChildren.map((ch) => (
                                  <option key={ch.id} value={ch.id}>{ch.name} ({ch.age}y)</option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  mutate((d) =>
                                    setPoliticalTestament(
                                      d,
                                      playerC.id,
                                      testamentSuccessorId || adultChildren[0].id,
                                      testamentNote
                                    ).msg
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold whitespace-nowrap shrink-0"
                              >
                                {lang === 'en' ? 'Set Will' : 'Vasiyet Yaz'}
                              </button>
                            </div>
                            <input
                              value={testamentNote}
                              onChange={(e) => setTestamentNote(e.target.value)}
                              placeholder={lang === 'en' ? 'Political testament note...' : 'Siyasi vasiyet notunuz...'}
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                            />
                            <div className="space-y-1.5 pt-1 border-t border-slate-800">
                              {adultChildren.map((ch) => (
                                <div key={ch.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <PortraitAvatar character={ch} size={28} />
                                      <span className="font-semibold text-slate-100 truncate">{ch.name}</span>
                                    </div>
                                    <span className="text-slate-400 font-mono-num shrink-0">
                                      {ch.politicalCareerRole && ch.politicalCareerRole !== 'none' ? ch.politicalCareerRole.toUpperCase() : `${ch.age} ${lang === 'en' ? 'yrs' : 'yaş'}`}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-4 gap-1">
                                    <button type="button" onClick={() => mutate((d) => enterChildIntoPolitics(d, playerC.id, ch.id, 'mp').msg)} className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">{lang === 'en' ? 'MP' : 'MV'}</button>
                                    <button type="button" onClick={() => mutate((d) => enterChildIntoPolitics(d, playerC.id, ch.id, 'minister').msg)} className="py-1 rounded bg-amber-900/50 hover:bg-amber-800 text-amber-200">{lang === 'en' ? 'Minister' : 'Bakan'}</button>
                                    <button type="button" onClick={() => mutate((d) => enterChildIntoPolitics(d, playerC.id, ch.id, 'party_leader').msg)} className="py-1 rounded bg-rose-900/50 hover:bg-rose-800 text-rose-200">{lang === 'en' ? 'Party' : 'Parti'}</button>
                                    <button type="button" onClick={() => mutate((d) => sendChildStudyAbroad(d, playerC.id, ch.id, studyAbroadCid).msg)} className="py-1 rounded bg-sky-900/60 hover:bg-sky-800 text-sky-200">{lang === 'en' ? 'Study' : 'Okut'}</button>
                                  </div>
                                </div>
                              ))}
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="text-slate-400">{lang === 'en' ? `Study Abroad (${formatCurrencyAmount(2500, playerC, { lang })}):` : `Eğitim Ülkesi (${formatCurrencyAmount(2500, playerC, { lang })}):`}</span>
                                <select
                                  value={studyAbroadCid}
                                  onChange={(e) => setStudyAbroadCid(e.target.value)}
                                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
                                >
                                  {foreignTargetCountries.slice(0, 25).map((fc) => (
                                    <option key={fc.id} value={fc.id}>{fc.nameTR}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenFamilyTree(playerC.id)}
                          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-1.5 text-[11px]"
                        >
                          <GitFork className="w-3.5 h-3.5" />
                          {lang === 'en' ? 'Open Visual Family Tree' : 'Görsel Soy Ağacını Aç'}
                        </button>
                      </div>
                    )}

                    {/* SUBTAB: WEALTH */}
                    {dynastySubTab === 'wealth' && (
                      <div className="space-y-2.5">
                        <div className="p-3 cmd-surface border-amber-500/25 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-amber-300">{lang === 'en' ? 'Personal Wealth & Transfers' : 'Kişisel Servet & Aktarım'}</span>
                            <span className="text-[10px] text-slate-400 font-mono-num">{lang === 'en' ? 'Safe: 20%/yr' : 'Sınır: %20/yıl'}</span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-num">
                            {([
                              { lbl: lang === 'en' ? 'Cash' : 'Para', val: playerC.economy.secretTreasury, used: playerC.economy.annualDiverted, cap: caps.moneyCap, cls: 'text-amber-300', bar: 'bg-amber-400' },
                              { lbl: lang === 'en' ? 'Oil' : 'Petrol', val: playerC.economy.secretOil || 0, used: playerC.economy.annualDivertedOil || 0, cap: caps.oilCap, cls: 'text-sky-300', bar: 'bg-sky-400' },
                              { lbl: lang === 'en' ? 'Food' : 'Gıda', val: playerC.economy.secretFood || 0, used: playerC.economy.annualDivertedFood || 0, cap: caps.foodCap, cls: 'text-emerald-300', bar: 'bg-emerald-400' },
                            ] as const).map((item) => {
                              const pct = Math.min(100, Math.round((item.used / Math.max(1, item.cap)) * 100));
                              return (
                                <div key={item.lbl} className="p-2 cmd-inset space-y-1">
                                  <div className="text-[9px] text-slate-400 truncate">{item.lbl}</div>
                                  <div className={`${item.cls} font-bold`}>{item.val.toLocaleString('tr-TR')}</div>
                                  <div className="h-1 rounded-full bg-slate-900 overflow-hidden">
                                    <div className={`h-full ${pct >= 90 ? 'bg-rose-500' : item.bar}`} style={{ width: `${Math.max(2, pct)}%` }} />
                                  </div>
                                  <div className="text-[9px] text-slate-500">{item.used}/{item.cap}</div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="space-y-1.5 text-[10px]">
                            {([
                              { key: 'money', label: lang === 'en' ? 'Cash (+2,500)' : 'Para (+2.500)', amt: 2500 },
                              { key: 'oil', label: lang === 'en' ? 'Oil (+15)' : 'Petrol (+15)', amt: 15 },
                              { key: 'food', label: lang === 'en' ? 'Food (+15)' : 'Gıda (+15)', amt: 15 },
                            ] as const).map((item) => (
                              <div key={item.key} className="grid grid-cols-3 gap-1">
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => divertPersonalResource(d, playerC.id, item.key, item.amt, false).msg)}
                                  className="py-1.5 px-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 font-semibold whitespace-nowrap transition"
                                >
                                  {item.label}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => divertPersonalResource(d, playerC.id, item.key, item.amt, true).msg)}
                                  className="py-1.5 px-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/35 text-rose-200 font-semibold whitespace-nowrap transition"
                                >
                                  {lang === 'en' ? 'Exceed Cap!' : 'Sınırı Aş!'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => injectPersonalResourceToState(d, playerC.id, item.key, item.amt).msg)}
                                  className="py-1.5 px-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold whitespace-nowrap transition"
                                >
                                  {lang === 'en' ? 'Donate Back' : 'Devlete Ver'}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SUBTAB: INTERPERSONAL RELATIONS (Dedicated Section) */}
                    {dynastySubTab === 'relations' && (
                      <div className="space-y-2.5">
                        <div className="p-3 cmd-surface space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs text-sky-300">{lang === 'en' ? 'Interpersonal Relations' : 'Kişilerarası İlişkiler'}</span>
                            <span className="font-mono-num text-[10px] text-slate-400">{personPool.length} {lang === 'en' ? 'people' : 'kişi'}</span>
                          </div>
                          <select
                            value={relTargetCountry.id}
                            onChange={(e) => setPersonalRelCountryId(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-100"
                          >
                            <option value={playerC.id}>{lang === 'en' ? 'Own Country' : 'Kendi Ülkem'} — {playerC.nameTR}</option>
                            {foreignTargetCountries.slice(0, 60).map((fc) => (
                              <option key={fc.id} value={fc.id}>#{fc.globalRank} {fc.nameTR}</option>
                            ))}
                          </select>

                          <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-0.5">
                            {personPool.length === 0 ? (
                              <div className="text-[10px] text-slate-500">{lang === 'en' ? 'No registered characters found.' : 'Kayıtlı kişi bulunamadı.'}</div>
                            ) : (
                              personPool.slice(0, 18).map(({ char: ch, roleLabel }) => {
                                const score = leader ? computeCharacterRelation(state, leader, ch).total : 0;
                                const isAffairPartner = Boolean(leader?.affairPartnerIds?.includes(ch.id));
                                const isImmediateFamily = Boolean(
                                  leader &&
                                    (leader.spouseId === ch.id ||
                                      leader.fatherId === ch.id ||
                                      leader.motherId === ch.id ||
                                      leader.childrenIds.includes(ch.id) ||
                                      ch.childrenIds.includes(leader.id))
                                );
                                const canSecretAffair = Boolean(
                                  leader && ch.id !== relTargetCountry.leaderId && ch.age >= 18 && ch.isAlive && !isImmediateFamily
                                );
                                const hasElectionPact = ch.electionPactCountryId === playerC.id;
                                return (
                                  <div key={ch.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <PortraitAvatar character={ch} size={32} />
                                        <div className="min-w-0">
                                          <div className="text-[11px] font-semibold text-slate-100 truncate">{ch.name}</div>
                                          <div className="text-[9px] text-slate-400 truncate">
                                            {roleLabel} · {ch.age} {lang === 'en' ? 'y' : 'yaş'}
                                            {hasElectionPact ? ' · Seçim Paktı' : ''}
                                            {isAffairPartner ? ' · Gizli İlişki' : ''}
                                          </div>
                                        </div>
                                      </div>
                                      <span className={`font-mono-num text-[11px] font-bold shrink-0 ${score >= 25 ? 'text-emerald-400' : score <= -25 ? 'text-rose-400' : 'text-amber-300'}`}>
                                        {score > 0 ? `+${score}` : score}
                                      </span>
                                    </div>
                                    {leader && (
                                      <div className="space-y-1 text-[9px]">
                                        <div className="grid grid-cols-4 gap-1">
                                          <button type="button" onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'gift').msg)} className="py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-200">{lang === 'en' ? 'Gift' : 'Hediye'}</button>
                                          <button type="button" onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'talk').msg)} className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">{lang === 'en' ? 'Talk' : 'Görüş'}</button>
                                          <button type="button" onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'bond').msg)} className="py-1 rounded bg-emerald-900/50 hover:bg-emerald-800 text-emerald-200">{lang === 'en' ? 'Bond' : 'Yakınlaş'}</button>
                                          <button type="button" onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'pressure').msg)} className="py-1 rounded bg-rose-900/50 hover:bg-rose-800 text-rose-200">{lang === 'en' ? 'Press' : 'Baskı'}</button>
                                        </div>
                                        <div className="grid grid-cols-3 gap-1">
                                          <button type="button" onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'secret_meeting').msg)} className="py-1 rounded bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200">{lang === 'en' ? 'Secret' : 'Gizli'}</button>
                                          <button type="button" onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'election_pact').msg)} className="py-1 rounded bg-sky-950/80 hover:bg-sky-900 text-sky-200">{hasElectionPact ? (lang === 'en' ? 'Pact On' : 'Pakt Aktif') : (lang === 'en' ? 'Pact' : 'Seçim Paktı')}</button>
                                          <button type="button" onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'share_secret').msg)} className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300">{lang === 'en' ? 'Secret+' : 'Sır Paylaş'}</button>
                                        </div>
                                        {canSecretAffair && (
                                          <div className="grid grid-cols-3 gap-1">
                                            <button type="button" onClick={() => mutate((d) => attemptConsentingForbiddenAffair(d, playerC.id, ch.id, 'flirt_or_letter').msg)} className="py-1 rounded bg-purple-950/70 hover:bg-purple-900 border border-purple-500/35 text-purple-200">{lang === 'en' ? 'Letter' : 'Mektup'}</button>
                                            <button type="button" onClick={() => mutate((d) => attemptConsentingForbiddenAffair(d, playerC.id, ch.id, 'secret_meeting').msg)} className="py-1 rounded bg-purple-950/80 hover:bg-purple-900 border border-purple-500/40 text-purple-200">{lang === 'en' ? 'Meet' : 'Özel Görüş'}</button>
                                            <button type="button" onClick={() => mutate((d) => attemptConsentingForbiddenAffair(d, playerC.id, ch.id, 'affair_night').msg)} className="py-1 rounded bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 text-rose-200">{isAffairPartner ? (lang === 'en' ? 'Continue' : 'Sürdür') : (lang === 'en' ? 'Affair' : 'Yakınlaşma')}</button>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* MUNICIPALITIES TAB (Dedicated Local Governments & Budgets Sidebar Drawer) */}
              {activeTab === 'municipalities' && (() => {
                ensureMunicipalitiesInitialized(state, playerC);
                const ownProvs = Object.values(state.provinces)
                  .filter((p) => p.owner === playerC.id)
                  .sort((a, b) => (b.isCapital ? 1 : 0) - (a.isCapital ? 1 : 0) || (b.population || 0) - (a.population || 0));
                const controlledPartyId = getPlayerControlledPartyId(playerC);
                const rulingParty = playerC.parties?.find((p) => p.isRuling);
                const isMyCity = (p: typeof ownProvs[number]) =>
                  playerC.isOppositionMode
                    ? Boolean(controlledPartyId && p.mayorPartyId === controlledPartyId)
                    : p.mayorPartyId === rulingParty?.id || p.mayorPartyName === playerC.partyName;
                const myMayorCount = ownProvs.filter(isMyCity).length;
                const muniBudgetPct = playerC.economy.municipalBudgetPct ?? 10;
                const totalCityFunds = ownProvs.reduce((s, p) => s + (p.municipalBudget || 0), 0);
                const totalAutoBuilt = ownProvs.reduce((s, p) => s + (p.municipalBuiltCount || 0), 0);
                const mq = muniSearch.trim().toLowerCase();
                const filteredCities = ownProvs.filter((p) => {
                  if (muniFilter === 'mine' && !isMyCity(p)) return false;
                  if (muniFilter === 'other' && isMyCity(p)) return false;
                  if (mq && !p.name.toLowerCase().includes(mq) && !(p.mayorPartyName || '').toLowerCase().includes(mq)) return false;
                  return true;
                });

                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Controlled' : 'Bizdeki'}</div>
                        <div className="font-mono-num text-xs font-bold text-sky-300 mt-0.5">{myMayorCount}/{ownProvs.length}</div>
                      </div>
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Share' : 'Bütçe Payı'}</div>
                        <div className="font-mono-num text-xs font-bold text-amber-300 mt-0.5">%{muniBudgetPct}</div>
                      </div>
                      <div className="cmd-kpi-cell">
                        <div className="cmd-section-label">{lang === 'en' ? 'Total Funds' : 'Toplam Kasa'}</div>
                        <div className="font-mono-num text-xs font-bold text-emerald-400 mt-0.5">
                          {formatCurrencyAmount(totalCityFunds, playerC, { lang, compact: true })}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 cmd-surface border-sky-500/25 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-sky-200">
                          {lang === 'en' ? 'Central Municipal Budget Share' : 'Aylık Belediye Bütçe Payı'}
                        </span>
                        <span className="font-mono-num font-bold text-amber-300">%{muniBudgetPct}</span>
                      </div>
                      {playerC.isOppositionMode ? (
                        <div className="text-[10px] text-slate-400">
                          {lang === 'en'
                            ? 'Only the ruling government can adjust the national municipal budget share.'
                            : 'Merkezi belediye bütçe payını yalnızca iktidar değiştirebilir. Kendi belediyelerinizi aşağıdan takip edebilirsiniz.'}
                        </div>
                      ) : (
                        <>
                          <input
                            type="range"
                            min={0}
                            max={40}
                            value={muniBudgetPct}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              mutate((d) => {
                                ensureMunicipalitiesInitialized(d, d.countries[playerC.id]);
                                return setMunicipalBudgetPct(d, playerC.id, val).msg;
                              });
                            }}
                            className="w-full accent-sky-400"
                          />
                          <div className="flex items-center justify-between text-[9px] text-slate-400">
                            <span>{lang === 'en' ? `Auto-built projects: ${totalAutoBuilt}` : `Otomatik tamamlanan proje: ${totalAutoBuilt}`}</span>
                            <span>{lang === 'en' ? '0% – 40%' : '%0 – %40'}</span>
                          </div>
                        </>
                      )}
                      <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-300 leading-relaxed">
                        {lang === 'en'
                          ? 'Municipalities automatically construct Infrastructure & Transport, Science & Tech, Mining & Energy, Food & Agriculture, and Social facilities based on city needs and allocated budget.'
                          : 'Belediyeler ayırdığınız bütçe ile o ildeki ihtiyaca göre Altyapı & Ulaşım, Bilim & Teknoloji, Maden & Enerji, Gıda & Tarım ve Halk & Sosyal projelerini doğrudan inşa eder.'}
                      </div>
                    </div>

                    {selectedProv && selectedProv.owner === playerC.id && (
                      <div className="p-3 rounded-xl bg-sky-950/35 border border-sky-500/35 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-100 truncate">
                            {selectedProv.isCapital ? '★ ' : ''}{selectedProv.name}
                          </div>
                          <div className="text-[10px] text-sky-300 truncate">{selectedProv.mayorPartyName || (lang === 'en' ? 'Local Council' : 'Yerel Meclis')}</div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {formatCurrencyAmount(selectedProv.municipalBudget || 0, playerC, { lang, compact: true })} · {selectedProv.municipalBuiltCount || 0} {lang === 'en' ? 'auto' : 'oto'}
                          </div>
                        </div>
                        {!playerC.isOppositionMode && (
                          <button
                            type="button"
                            onClick={() => mutate((d) => transferProvinceMunicipalityBudget(d, playerC.id, selectedProv.id, 500).msg)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/35 hover:bg-emerald-600/55 border border-emerald-400/40 text-emerald-100 font-semibold text-[10px] whitespace-nowrap shrink-0"
                          >
                            +{formatCurrencyAmount(500, playerC, { lang, compact: true })}
                          </button>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={muniSearch}
                          onChange={(e) => setMuniSearch(e.target.value)}
                          placeholder={lang === 'en' ? 'Search city or party...' : 'Şehir veya parti ara...'}
                          className="w-full bg-slate-950 border border-slate-700/80 focus:border-sky-400/60 rounded-xl pl-8 pr-3 py-2 text-[11px] text-slate-100 outline-none"
                        />
                      </div>
                      <div className="cmd-subtabs grid grid-cols-3 gap-1 text-[10px]">
                        {([
                          ['all', lang === 'en' ? `All (${ownProvs.length})` : `Tümü (${ownProvs.length})`],
                          ['mine', lang === 'en' ? `Ours (${myMayorCount})` : `Bizim (${myMayorCount})`],
                          ['other', lang === 'en' ? `Other (${ownProvs.length - myMayorCount})` : `Diğer (${ownProvs.length - myMayorCount})`],
                        ] as const).map(([fid, flbl]) => (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => setMuniFilter(fid)}
                            className={`py-1 rounded-lg font-semibold transition ${
                              muniFilter === fid ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {flbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
                      {filteredCities.slice(0, 80).map((p) => {
                        const mine = isMyCity(p);
                        return (
                          <div key={p.id} className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-[11px] text-slate-100 truncate">
                                  {p.isCapital ? '★ ' : ''}{p.name}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-semibold shrink-0 ${mine ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30' : 'bg-slate-800 text-slate-400'}`}>
                                  {p.mayorPartyName || (lang === 'en' ? 'Council' : 'Meclis')}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono-num mt-0.5">
                                {lang === 'en' ? 'Fund:' : 'Kasa:'} <b className="text-emerald-300">{formatCurrencyAmount(p.municipalBudget || 0, playerC, { lang, compact: true })}</b> · {lang === 'en' ? 'Auto:' : 'Oto:'} {p.municipalBuiltCount || 0}
                                {p.lastMunicipalBuild ? <span className="text-sky-300/90 ml-1">· {p.lastMunicipalBuild}</span> : null}
                              </div>
                              {!playerC.isOppositionMode && (
                                <select
                                  value={p.municipalPriority || 'balanced'}
                                  onChange={(e) =>
                                    mutate((d) =>
                                      setProvinceMunicipalPriority(
                                        d,
                                        playerC.id,
                                        p.id,
                                        e.target.value as 'balanced' | 'social' | 'food' | 'mining_energy' | 'infrastructure' | 'science'
                                      ).msg
                                    )
                                  }
                                  className="mt-1 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[9px] text-slate-300 outline-none focus:border-sky-400"
                                >
                                  <option value="balanced">{lang === 'en' ? 'Auto (City Need)' : 'Öncelik: İhtiyaca Göre'}</option>
                                  <option value="infrastructure">{lang === 'en' ? 'Infrastructure & Transit' : 'Altyapı & Ulaşım'}</option>
                                  <option value="science">{lang === 'en' ? 'Science & Tech' : 'Bilim & Teknoloji'}</option>
                                  <option value="mining_energy">{lang === 'en' ? 'Mining & Energy' : 'Maden & Enerji'}</option>
                                  <option value="food">{lang === 'en' ? 'Food & Agriculture' : 'Gıda & Tarım'}</option>
                                  <option value="social">{lang === 'en' ? 'Public & Social' : 'Halk & Sosyal'}</option>
                                </select>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onFocusProvince(p.id)}
                                title={lang === 'en' ? 'Focus on map' : 'Haritada göster'}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300"
                              >
                                <MapPin className="w-3.5 h-3.5" />
                              </button>
                              {!playerC.isOppositionMode && (
                                <button
                                  type="button"
                                  onClick={() => mutate((d) => transferProvinceMunicipalityBudget(d, playerC.id, p.id, 500).msg)}
                                  className="px-2 py-1.5 rounded-lg bg-emerald-700/40 hover:bg-emerald-600/60 border border-emerald-500/35 text-emerald-100 font-semibold text-[10px] whitespace-nowrap"
                                >
                                  +{formatCurrencyAmount(500, playerC, { lang, compact: true })}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
              </div>
            </aside>
          )}
        </div>

        {/* Right Map Label Editor Panel */}
        {labelEditorOpen && (
          <MapLabelEditorPanel
            state={state}
            filter={labelEditorFilter}
            countryOverrides={countryLabelOverrides}
            provinceOverrides={provinceLabelOverrides}
            selectedTarget={selectedEditLabel}
            dirty={labelEditorDirty}
            saving={labelEditorSaving}
            statusMsg={labelEditorStatus}
            onChangeFilter={onChangeLabelEditorFilter}
            onSelectTarget={onSelectEditLabel}
            onUpdateCoord={onUpdateEditLabelCoord}
            onResetTarget={onResetEditLabel}
            onSaveDatabase={onSaveLabelsDatabase}
            onResetAll={onResetAllLabels}
            onFocusCountry={onFocusCountry}
            onFocusProvince={onFocusProvince}
            onClose={onToggleLabelEditor}
          />
        )}

        {/* Right Country Info Card (shown when viewing country borders and a country is clicked) */}
        {!labelEditorOpen && !selectedProv && !provStatsPanelOpen && selectedCountryId && state.countries[selectedCountryId] && (() => {
          const selC = state.countries[selectedCountryId];
          const selLeader = state.characters[selC.leaderId] || null;
          const selGov = GOVERNMENTS.find((g) => g.id === selC.government);
          const selRel = RELIGIONS.find((r) => r.id === selC.religionId);
          const selPeople = getPeopleById(selC.peopleId || selC.civilizationId);
          const selIsAltHistory = isAlternateHistoryPeople(selC.id, selPeople.id, selC.region, selC.civilizationId);
          const selOwnedProvs = Object.values(state.provinces).filter((p) => p.owner === selC.id);
          const selAdmin = partitionProvsIntoRealRegions(selC.id, selOwnedProvs);
          const selProvCount = selAdmin.realCount;
          const selUnitLabel = lang === 'en' ? selAdmin.unitLabelEN : selAdmin.unitLabelTR;
          const selTopRegions = [...selAdmin.regions]
            .sort((a, b) => Number(b.isCapital) - Number(a.isCapital) || b.population - a.population)
            .slice(0, 6);
          const isOwnCountry = selC.id === playerC.id;
          const relObj = !isOwnCountry ? playerC.relations[selC.id] : undefined;
          const activeWarWithSel = !isOwnCountry
            ? Object.values(state.wars).find(
                (w) =>
                  (w.attackers.includes(playerC.id) && w.defenders.includes(selC.id)) ||
                  (w.defenders.includes(playerC.id) && w.attackers.includes(selC.id))
              )
            : undefined;
          const vassalMaster = selC.vassalOf ? state.countries[selC.vassalOf] : null;
          const relScore = relObj?.score ?? 0;

          return (
            <aside className="pointer-events-auto w-80 max-w-[90vw] max-h-full self-start flex flex-col cmd-drawer rounded-2xl text-xs overflow-hidden">
              <div className="h-1 w-full shrink-0" style={{ backgroundColor: selC.color || '#f59e0b' }} />
              <div className="shrink-0 px-3.5 py-2.5 cmd-header-bar flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-display font-bold text-amber-300 truncate">
                    {lang === 'en' ? 'Country Profile' : 'Ülke Bilgileri'}
                  </span>
                </div>
                <button
                  onClick={() => onSelectCountry(null)}
                  title={lang === 'en' ? 'Close' : 'Kapat'}
                  className="text-slate-400 hover:text-white p-0.5 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 p-3.5 pb-5 space-y-3 overflow-y-auto">
                {/* Country Name, Code & Global Rank */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-slate-100 leading-tight truncate">
                      {selC.customName || selC.nameTR}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                      <span className="font-mono-num text-slate-300">{selC.iso2 || selC.id}</span>
                      <span className="text-slate-600">·</span>
                      <span>{lang === 'en' ? 'Capital' : 'Başkent'}: <b className="text-slate-200">{selC.capital}</b></span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[9px] uppercase tracking-wider text-slate-500">{lang === 'en' ? 'Rank' : 'Sıra'}</div>
                    <div className="font-mono-num font-bold text-sm text-amber-300 leading-none">#{selC.globalRank}</div>
                  </div>
                </div>

                {/* Diplomatic / Sovereign Status */}
                {(isOwnCountry || vassalMaster) && (
                  <div className="flex flex-wrap gap-1 text-[10px]">
                    {isOwnCountry && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold">
                        Yönettiğin Devlet
                      </span>
                    )}
                    {vassalMaster && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-500/40 text-purple-300">
                        Vasal ({vassalMaster.nameTR})
                      </span>
                    )}
                  </div>
                )}

                {/* Leader & Regime */}
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selLeader && <PortraitAvatar character={selLeader} size={42} />}
                    <div className="min-w-0 leading-snug">
                      <div className="font-semibold text-slate-100 truncate">
                        {selLeader ? `${selLeader.name} (${selLeader.age})` : 'Devlet Yönetimi'}
                      </div>
                      <div className="text-[11px] text-amber-300 truncate">{selGov?.nameTR || selC.government}</div>
                      <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-1">
                        <span>{selRel?.nameTR || selC.religionId} · {selPeople.nameTR}</span>
                        {selIsAltHistory && (
                          <span className="px-1 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold">
                            Alternatif Tarih
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenFamilyTree(selC.id)}
                    title="Liderin Soy Ağacını Görüntüle"
                    className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <GitFork className="w-3 h-3" />
                    Soy Ağacı
                  </button>
                </div>

                {/* Fog of War Intel Banner (for foreign countries) */}
                {!isOwnCountry && (() => {
                  const fog = getIntelLevel(state, playerC.id, selC.id);
                  const fogLabels = [
                    t(lang, 'fogLevel0'),
                    t(lang, 'fogLevel1'),
                    t(lang, 'fogLevel2'),
                    t(lang, 'fogLevel3'),
                  ];
                  return (
                    <div className="p-2 rounded bg-slate-900 border border-sky-500/35 space-y-1.5 text-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sky-300 font-semibold flex items-center gap-1 truncate">
                          <Eye className="w-3 h-3 shrink-0" />
                          {fogLabels[fog.level] || fogLabels[0]}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            mutate((d) => {
                              const r = launchSpyReconOp(d, playerC.id, selC.id);
                              triggerContextualLeaderDialogue(d, 'intel_crisis', selC.id, {
                                actionId: 'spy_recon',
                                succeeded: r.ok,
                                lang,
                              });
                              return r.msg;
                            })
                          }
                          className="px-2 py-0.5 rounded bg-sky-600/30 hover:bg-sky-600/50 border border-sky-500/40 text-sky-200 font-semibold shrink-0"
                        >
                          {t(lang, 'fogRunRecon')}
                        </button>
                      </div>
                      <div className="text-slate-500">
                        Kaynak: {fog.source} · Güncelleme: Gün {fog.updatedDay}
                      </div>
                    </div>
                  );
                })()}

                {/* National Stats Grid (Fog-of-War aware) */}
                {(() => {
                  const visPop = getVisible(state, playerC.id, selC.id, 'population');
                  const visInflation = getVisible(state, playerC.id, selC.id, 'inflation');
                  const visTroops = getVisible(state, playerC.id, selC.id, 'troops');
                  const visArmyCnt = getVisible(state, playerC.id, selC.id, 'armyCount');
                  const visStability = getVisible(state, playerC.id, selC.id, 'stability');
                  const visTreasury = getVisible(state, playerC.id, selC.id, 'treasury');
                  const visGold = getVisible(state, playerC.id, selC.id, 'gold');
                  const visTech = getVisible(state, playerC.id, selC.id, 'techCount');
                  const runRecon = () =>
                    mutate((d) => {
                      const r = launchSpyReconOp(d, playerC.id, selC.id);
                      triggerContextualLeaderDialogue(d, 'intel_crisis', selC.id, {
                        actionId: 'spy_recon',
                        succeeded: r.ok,
                        lang,
                      });
                      return r.msg;
                    });
                  return (
                    <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[11px]">
                      <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Users className="w-3 h-3 text-sky-400" /> Nüfus & İl
                        </div>
                        <div className="text-slate-100 font-semibold mt-0.5">
                          {visPop.hidden ? (
                            <button type="button" onClick={runRecon} title={t(lang, 'fogHintUnknown')} className="text-sky-400 hover:underline">
                              ???
                            </button>
                          ) : (
                            visPop.displayText
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">{selProvCount} İl · {selC.areaKm2.toLocaleString('tr-TR')} km²</div>
                      </div>

                      <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Coins className="w-3 h-3 text-emerald-400" /> Para & Bütçe
                        </div>
                        <div className="text-emerald-400 font-semibold mt-0.5 truncate">
                          {visTreasury.hidden ? (
                            <button type="button" onClick={runRecon} title={t(lang, 'fogHintUnknown')} className="text-sky-400 hover:underline">
                              {selC.currencyCode} · ???
                            </button>
                          ) : (
                            `${selC.currencyCode} · ${visTreasury.displayText}`
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {formatUnitRate(selC.usdRate, selC.currencyCode, lang)} · Enf {visInflation.hidden ? '???' : visInflation.displayText}
                        </div>
                      </div>

                      <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                        <div className="text-[10px] text-slate-400">Ordu & Güç</div>
                        <div className="text-amber-300 font-semibold mt-0.5">
                          {visTroops.hidden ? (
                            <button type="button" onClick={runRecon} title={t(lang, 'fogHintUnknown')} className="text-sky-400 hover:underline">
                              ???
                            </button>
                          ) : (
                            `${visArmyCnt.displayText} Birlik · ${visTroops.displayText}`
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Teknoloji: {visTech.hidden ? '???' : visTech.displayText} · Altın: {visGold.hidden ? '???' : visGold.displayText}
                        </div>
                      </div>

                      <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                        <div className="text-[10px] text-slate-400">Refah & Meşruiyet</div>
                        <div className="text-slate-100 font-semibold mt-0.5">
                          {visStability.hidden ? '???' : visStability.displayText} / %{Math.round(selC.legitimacy)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {selC.mobilization === 'none' ? 'Barış Düzeni' : selC.mobilization === 'partial' ? 'Kısmi Seferberlik' : 'Genel Seferberlik'}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Relations score for foreign countries */}
                {!isOwnCountry && (
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[11px]">
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-400">Diplomatik İlişki</span>
                      <span
                        className={`font-mono-num font-semibold ${
                          relScore >= 25 ? 'text-emerald-400' : relScore <= -25 ? 'text-rose-400' : 'text-amber-300'
                        }`}
                      >
                        {relScore > 0 ? `+${Math.round(relScore)}` : Math.round(relScore)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${
                          relScore >= 25 ? 'bg-emerald-500' : relScore <= -25 ? 'bg-rose-500' : 'bg-amber-400'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, (relScore + 100) / 2))}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Collapsible Provinces & Regions Summary directly inside Country Profile */}
                <div className="rounded-lg bg-slate-900/90 border border-slate-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setRegionsCardOpen((v) => !v)}
                    className="w-full px-2.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition text-left"
                  >
                    <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5 min-w-0">
                      {regionsCardOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{lang === 'en' ? 'Provinces & Regions' : 'İller & Bölgeler'}</span>
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-300 font-semibold shrink-0">
                      {selProvCount} {selUnitLabel}
                    </span>
                  </button>
                  {regionsCardOpen && (
                    <div className="px-2.5 pb-2.5 pt-1 border-t border-slate-800/80 space-y-2">
                      {selTopRegions.length > 0 ? (
                        <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                          {selTopRegions.map((reg) => {
                            const rPop =
                              reg.population >= 1_000_000
                                ? `${(reg.population / 1_000_000).toFixed(1)}M`
                                : reg.population >= 1000
                                ? `${Math.round(reg.population / 1000)}K`
                                : String(reg.population);
                            return (
                              <button
                                key={reg.key}
                                type="button"
                                onClick={() => {
                                  onSelectProvince(reg.representativeProvId);
                                  onFocusProvince(reg.representativeProvId);
                                  setProvInspectorTab('detail');
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-950/75 hover:bg-slate-800 border border-slate-800/80 text-[10px] transition"
                              >
                                <span className="truncate text-slate-100 font-medium">
                                  {reg.isCapital ? '★ ' : ''}
                                  {lang === 'en' ? reg.nameEN : reg.nameTR}
                                </span>
                                <span className="font-mono-num text-slate-400 shrink-0">
                                  {rPop} · <span className="text-amber-300">{RESOURCE_INFO_TR[reg.primaryResource] || reg.primaryResource}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-500">
                          {lang === 'en' ? 'No provinces under direct control.' : 'Doğrudan kontrol altında il bulunmuyor.'}
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <button
                          onClick={() => onFocusCountry(selC.id)}
                          className="py-1.5 px-2 rounded bg-sky-600/80 hover:bg-sky-500 text-white font-semibold text-[11px]"
                        >
                          {lang === 'en' ? 'Zoom to Borders' : 'İlleri Gör (Yakınlaş)'}
                        </button>
                        <button
                          onClick={() => {
                            setProvStatsPanelOpen(true);
                            setProvInspectorTab('list');
                          }}
                          className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-[11px]"
                        >
                          {lang === 'en' ? `All (${selProvCount})` : `Tüm Liste (${selProvCount})`}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Relations & Ties Card ("İlişkiler & Bağlar" + "Haritada Göster") */}
                {selectedCountryRelations && (() => {
                  const rs = selectedCountryRelations;
                  const isMapHighlighted = highlightedRelationsCountryId === selC.id;
                  const sections: Array<{
                    key: string;
                    title: string;
                    colorCls: string;
                    entries: typeof rs.alliances;
                  }> = [
                    { key: 'alliances', title: 'İttifaklar', colorCls: 'text-emerald-300', entries: rs.alliances },
                    { key: 'vassals', title: 'Vasal & Metbu Bağları', colorCls: 'text-purple-300', entries: rs.vassalLinks },
                    { key: 'wars', title: 'Aktif Savaşlar', colorCls: 'text-rose-300', entries: rs.wars },
                    { key: 'trade', title: 'Ticaret Ortakları', colorCls: 'text-amber-300', entries: rs.topTradePartners },
                    { key: 'agreements', title: 'Anlaşmalar & Ambargolar', colorCls: 'text-sky-300', entries: rs.agreementsAndEmbargoes },
                    { key: 'military', title: 'Askeri Üs, Geçiş & Silah', colorCls: 'text-cyan-300', entries: rs.militaryTies },
                  ];
                  return (
                    <div className="rounded bg-slate-900 border border-slate-800 overflow-hidden">
                      <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-slate-900/90">
                        <button
                          type="button"
                          onClick={() => setRelationsCardOpen((v) => !v)}
                          className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 text-left min-w-0"
                        >
                          {relationsCardOpen ? (
                            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">İlişkiler &amp; Bağlar</span>
                        </button>
                        {onToggleHighlightRelations && (
                          <button
                            type="button"
                            onClick={() => onToggleHighlightRelations(selC.id)}
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
                              isMapHighlighted
                                ? 'bg-emerald-600 text-white border-emerald-400'
                                : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-amber-400 hover:text-white'
                            }`}
                          >
                            <MapPin className="w-3 h-3" />
                            Haritada Göster
                          </button>
                        )}
                      </div>

                      {relationsCardOpen && (
                        <div className="p-2.5 pt-1.5 border-t border-slate-800 space-y-2 text-[10px]">
                          {rs.intlMemberships.length > 0 && (
                            <div className="space-y-1">
                              <div className="font-semibold text-indigo-300">Uluslararası Üyelikler</div>
                              <div className="flex flex-wrap gap-1">
                                {rs.intlMemberships.map((m, i) => (
                                  <span
                                    key={i}
                                    className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-200"
                                  >
                                    {m.labelTR}: <b className="text-amber-300">{m.badgeTR}</b>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {sections.map((sec) => {
                            if (sec.entries.length === 0) return null;
                            const isExpanded = Boolean(expandedRelSections[sec.key]);
                            const shown = isExpanded ? sec.entries : sec.entries.slice(0, 5);
                            return (
                              <div key={sec.key} className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className={`font-semibold ${sec.colorCls}`}>{sec.title}</span>
                                  {sec.entries.length > 5 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedRelSections((prev) => ({
                                          ...prev,
                                          [sec.key]: !prev[sec.key],
                                        }))
                                      }
                                      className="text-amber-300 hover:underline font-semibold"
                                    >
                                      {isExpanded ? 'Daralt' : `Tümü (${sec.entries.length})`}
                                    </button>
                                  )}
                                </div>
                                <div className="space-y-0.5">
                                  {shown.map((e, idx) => (
                                    <button
                                      key={`${sec.key}_${e.countryId}_${idx}`}
                                      type="button"
                                      onClick={() => onSelectCountry(e.countryId)}
                                      className="w-full text-left px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800/80 flex items-center justify-between gap-2 transition"
                                    >
                                      <span className="text-slate-100 font-medium truncate">{e.countryNameTR}</span>
                                      <span className="text-slate-400 font-mono-num truncate max-w-[140px]">{e.detailTR}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}

                          {sections.every((s) => s.entries.length === 0) && (
                            <div className="text-slate-500">
                              Bu devletin aktif ittifak, savaş veya ikili ticaret bağı bulunmuyor.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Armed Group Threats in Country Info */}
                {(() => {
                  const threats = Object.values(state.armedGroups || {})
                    .filter((g) => g.status !== 'dissolved')
                    .map((g) => ({ grp: g, score: computeThreatScoreForCountry(state, selC.id, g) }))
                    .filter((x) => x.score >= 18)
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 4);
                  return (
                    <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-rose-300">
                          {isOwnCountry ? 'Ülkemdeki Tehditler' : 'Silahlı Örgüt Tehditleri'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMilSubTab('intel');
                            setIntrigueSubTab('armed_groups');
                            onSetTab('military');
                          }}
                          className="text-[10px] text-amber-300 hover:underline font-semibold"
                        >
                          Örgütleri Yönet
                        </button>
                      </div>
                      {threats.length === 0 ? (
                        <div className="text-[10px] text-slate-400">Aktif yüksek düzeyli örgüt tehdidi tespit edilmedi.</div>
                      ) : (
                        <div className="space-y-1">
                          {threats.map(({ grp, score }) => (
                            <div key={grp.id} className="flex items-center justify-between text-[10px] bg-slate-950 border border-slate-800/80 rounded px-2 py-1">
                              <span className="text-slate-200 font-medium truncate">{grp.shortName}</span>
                              <span className="font-mono-num text-rose-400 shrink-0">
                                Tehdit %{score} · {grp.fighters.toLocaleString('tr-TR')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Country Actions */}
                {isOwnCountry ? (
                  <div className="grid grid-cols-3 gap-1.5">
                    <button onClick={() => onSetTab('economy')} className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-medium">
                      Ekonomi
                    </button>
                    <button onClick={() => onSetTab('politics')} className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 font-medium">
                      Siyaset
                    </button>
                    <button onClick={() => onSetTab('military')} className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-medium">
                      Ordu
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <DiplomacyActionsBar
                      state={state}
                      targetCountryId={selC.id}
                      context="country_info"
                      lang={lang}
                      mutate={mutate}
                      onOpenPeace={onOpenPeace}
                      onRequestWarModal={onRequestDeclareWar}
                    />
                    <div className={`grid ${activeWarWithSel ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5`}>
                      <button
                        type="button"
                        onClick={() => {
                          setTargetCountryId(selC.id);
                          onSetTab('diplomacy');
                        }}
                        className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium"
                      >
                        Diplomaside Aç
                      </button>
                      {activeWarWithSel && (
                        <button
                          type="button"
                          onClick={() => onOpenWarScreen(activeWarWithSel.id)}
                          className="py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold"
                        >
                          Savaş Durumu
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          );
        })()}

        {/* Right Selected Province & State Statistics Inspector */}
        {!labelEditorOpen && (selectedProv || provStatsPanelOpen) && (() => {
          const ownerC = selectedProv ? state.countries[selectedProv.owner] : statsCountry;
          const coreC = selectedProv ? state.countries[selectedProv.core] : null;
          const activeSubTab = selectedProv ? provInspectorTab : 'list';
          const provArmies = selectedProv
            ? Object.values(state.armies).filter((a) => a.provinceId === selectedProv.id)
            : [];
          const totalGarrison = provArmies.reduce((s, a) => s + a.manpower, 0);
          const ownerTotalPop = ownerC ? Math.max(1, ownerC.population) : 1;
          const popSharePct = selectedProv ? ((selectedProv.population / ownerTotalPop) * 100).toFixed(1) : '0';
          const effectiveTax = selectedProv && ownerC
            ? Math.round(selectedProv.taxIncome * (0.45 + ownerC.economy.taxRate / 55))
            : 0;
          const provReligion = selectedProv
            ? RELIGIONS.find((r) => r.id === (selectedProv.religionId || ownerC?.religionId))
            : null;
          const strongholdFaction = selectedProv && ownerC
            ? ownerC.factions.find((f) => f.strongholdProvinces.includes(selectedProv.id))
            : null;
          const builtList = selectedProv
            ? Object.entries(selectedProv.buildings || {}).filter(([, lvl]) => (lvl || 0) > 0)
            : [];
          const terrainMeta = selectedProv
            ? TERRAIN_INFO_TR[selectedProv.terrain] || { label: selectedProv.terrain, defBonus: '%0' }
            : null;
          const provWeather = selectedProv ? getProvinceWeather(state, selectedProv) : null;
          const occupierC = selectedProv?.occupiedBy ? state.countries[selectedProv.occupiedBy] : null;
          const activeBattle = selectedProv
            ? Object.values(state.battles || {}).find((b) => b.provinceId === selectedProv.id) || null
            : null;

          const isOwnProv = Boolean(selectedProv && selectedProv.owner === playerC.id);
          const provIntel = selectedProv && !isOwnProv
            ? getIntelLevel(state, playerC.id, selectedProv.owner)
            : { level: 3 as const, source: lang === 'en' ? 'Direct Admin' : 'Doğrudan İdare', updatedDay: state.day };
          const provIntelLvl = isOwnProv ? 3 : provIntel.level;
          const approxNum = (n: number, step = 10000) => `~${Math.max(step, Math.round(n / step) * step).toLocaleString('tr-TR')}`;
          const listCountryIsOwn = statsCountry?.id === playerC.id;
          const listIntel = statsCountry && !listCountryIsOwn
            ? getIntelLevel(state, playerC.id, statsCountry.id)
            : { level: 3 as const, source: lang === 'en' ? 'Direct Admin' : 'Doğrudan İdare', updatedDay: state.day };
          const listIntelLvl = listCountryIsOwn ? 3 : listIntel.level;
          const runProvRecon = (targetOwnerId: string) =>
            mutate((d) => {
              const r = launchSpyReconOp(d, playerC.id, targetOwnerId);
              triggerContextualLeaderDialogue(d, 'intel_crisis', targetOwnerId, {
                actionId: 'spy_recon',
                succeeded: r.ok,
                lang,
              });
              return r.msg;
            });

          return (
            <aside className="pointer-events-auto w-80 max-w-[90vw] max-h-full self-start flex flex-col cmd-drawer rounded-2xl text-xs overflow-hidden">
              <div className="h-1 w-full shrink-0" style={{ backgroundColor: ownerC?.color || '#38bdf8' }} />
              {/* Panel Header */}
              <div className="shrink-0 px-3.5 py-2.5 cmd-header-bar flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-display font-bold text-amber-300 truncate">
                    {lang === 'en' ? 'Province Info' : 'İl Bilgileri'}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setProvStatsPanelOpen(false);
                    onSelectProvince(null);
                    onSelectCountry(null);
                  }}
                  title={lang === 'en' ? 'Close' : 'Kapat'}
                  className="text-slate-400 hover:text-white p-0.5 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Sub-tab Switcher */}
              <div className="shrink-0 grid grid-cols-2 border-b border-slate-800 bg-slate-950 text-[11px] font-semibold">
                <button
                  disabled={!selectedProv}
                  onClick={() => setProvInspectorTab('detail')}
                  className={`py-2 transition ${
                    activeSubTab === 'detail'
                      ? 'bg-amber-500/15 text-amber-300 border-b-2 border-amber-400'
                      : 'text-slate-400 hover:text-slate-200 disabled:opacity-40'
                  }`}
                >
                  {selectedProv ? selectedProv.name : (lang === 'en' ? 'Province' : 'Seçili İl')}
                </button>
                <button
                  onClick={() => setProvInspectorTab('list')}
                  className={`py-2 transition ${
                    activeSubTab === 'list'
                      ? 'bg-sky-500/15 text-sky-300 border-b-2 border-sky-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {countryProvTotals.unitLabel} ({countryProvTotals.realCount})
                </button>
              </div>

              {/* TAB 1: SELECTED PROVINCE DETAILED STATS */}
              {activeSubTab === 'detail' && selectedProv && (
                <div className="flex-1 min-h-0 p-3.5 pb-5 space-y-3 overflow-y-auto">
                  {ownerC && (
                    <button
                      type="button"
                      onClick={() => {
                        setProvStatsPanelOpen(false);
                        onSelectProvince(null);
                        onSelectCountry(ownerC.id);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg cmd-inset hover:bg-slate-800 text-[10px] font-semibold text-amber-300 transition"
                    >
                      ← {ownerC.nameTR} ({lang === 'en' ? 'Country Profile' : 'Ülke Bilgileri'})
                    </button>
                  )}
                  {state.statelessOrg?.active && selectedProv.owner !== state.statelessOrg.orgId && (() => {
                    const orgRef = state.statelessOrg!;
                    const hasCenterHere = Boolean(orgRef.baseProvinceIds?.includes(selectedProv.id));
                    return (
                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const draft: GameState = {
                                ...state,
                                statelessOrg: {
                                  ...orgRef,
                                  baseProvinceIds: [...(orgRef.baseProvinceIds || [])],
                                  actionLog: [...orgRef.actionLog],
                                },
                              };
                              const res = orgSetTargetProvince(draft, selectedProv.id);
                              notify(lang === 'en' ? res.msgEN : res.msgTR);
                              if (res.ok) onUpdateState(draft);
                            }}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-purple-600/80 hover:bg-purple-500 text-white font-semibold text-[10px] transition"
                          >
                            {orgRef.targetProvinceId === selectedProv.id
                              ? lang === 'en'
                                ? '✓ Targeted'
                                : '✓ Hedef Seçildi'
                              : lang === 'en'
                              ? 'Set Uprising Target'
                              : 'Hedef Seç'}
                          </button>
                          <button
                            type="button"
                            disabled={orgRef.funding < 1500}
                            onClick={() => {
                              const draft: GameState = {
                                ...state,
                                countries: { ...state.countries },
                                provinces: { ...state.provinces, [selectedProv.id]: { ...selectedProv } },
                                armies: { ...state.armies },
                                wars: { ...state.wars },
                                news: [...state.news],
                                statelessOrg: {
                                  ...orgRef,
                                  baseProvinceIds: [...(orgRef.baseProvinceIds || [])],
                                  actionLog: [...orgRef.actionLog],
                                },
                              };
                              if (draft.countries[orgRef.orgId]) {
                                draft.countries[orgRef.orgId] = {
                                  ...draft.countries[orgRef.orgId],
                                  economy: { ...draft.countries[orgRef.orgId].economy },
                                  relations: { ...draft.countries[orgRef.orgId].relations },
                                };
                              }
                              const res = orgLaunchUprising(draft, selectedProv.id);
                              notify(lang === 'en' ? res.msgEN : res.msgTR);
                              if (res.ok) {
                                onUpdateState(draft);
                                setOrgPanelOpen(true);
                              }
                            }}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-[10px] transition"
                          >
                            {lang === 'en' ? 'Popular Uprising' : 'Halk Ayaklanması'}
                          </button>
                        </div>
                        {!hasCenterHere ? (
                          (() => {
                            const provPricing = getCenterPricingForProvince(selectedProv);
                            return (
                              <div className="space-y-1">
                                <div className="text-[9px] text-slate-400 flex items-center justify-between">
                                  <span>{lang === 'en' ? provPricing.tierLabelEN : provPricing.tierLabelTR}</span>
                                  <span className="font-mono-num">
                                    {lang === 'en'
                                      ? `Rent: $${provPricing.monthlyRent.toLocaleString()}/mo`
                                      : `Kira: $${provPricing.monthlyRent.toLocaleString('tr-TR')}/ay`}
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-1">
                                  {(['rent', 'own'] as const).map((mode) => {
                                    const cCost = mode === 'own' ? provPricing.ownCost : provPricing.rentCost;
                                    return (
                                      <button
                                        key={mode}
                                        type="button"
                                        disabled={orgRef.funding < cCost}
                                        onClick={() => {
                                          const draft: GameState = {
                                            ...state,
                                            countries: { ...state.countries },
                                            statelessOrg: {
                                              ...orgRef,
                                              baseProvinceIds: [...(orgRef.baseProvinceIds || [])],
                                              baseDetails: orgRef.baseDetails
                                                ? Object.fromEntries(Object.entries(orgRef.baseDetails).map(([k, v]) => [k, { ...v }]))
                                                : undefined,
                                              actionLog: [...orgRef.actionLog],
                                            },
                                          };
                                          if (draft.countries[orgRef.orgId]) {
                                            draft.countries[orgRef.orgId] = {
                                              ...draft.countries[orgRef.orgId],
                                              economy: { ...draft.countries[orgRef.orgId].economy },
                                            };
                                          }
                                          const res = orgEstablishCenter(draft, selectedProv.id, mode);
                                          notify(lang === 'en' ? res.msgEN : res.msgTR);
                                          if (res.ok) onUpdateState(draft);
                                        }}
                                        className="py-1.5 px-1.5 rounded-lg bg-slate-900 hover:bg-purple-950/70 border border-purple-500/35 disabled:opacity-40 text-purple-200 font-semibold text-[9px] transition"
                                      >
                                        {mode === 'rent'
                                          ? lang === 'en' ? `Rent Center ($${cCost.toLocaleString()})` : `Kiralık Merkez ($${cCost.toLocaleString('tr-TR')})`
                                          : lang === 'en' ? `Buy Center ($${cCost.toLocaleString()})` : `Satılık Merkez ($${cCost.toLocaleString('tr-TR')})`}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="p-1.5 rounded-lg bg-purple-950/40 border border-purple-500/35 space-y-1">
                            <div className="text-[9px] text-purple-200 font-semibold">
                              ✓ {lang === 'en' ? 'Center active — recruit light infantry:' : 'Merkez kurulu — hafif piyade bas:'}
                            </div>
                            <div className="grid grid-cols-3 gap-1">
                              {(['militia', 'infantry', 'mg_infantry'] as const).map((ut) => {
                                const sp = ORG_LIGHT_UNIT_SPECS[ut];
                                return (
                                  <button
                                    key={ut}
                                    type="button"
                                    onClick={() => {
                                      const draft: GameState = {
                                        ...state,
                                        countries: { ...state.countries },
                                        armies: { ...state.armies },
                                        statelessOrg: {
                                          ...orgRef,
                                          baseProvinceIds: [...(orgRef.baseProvinceIds || [])],
                                          equipmentStock: orgRef.equipmentStock ? { ...orgRef.equipmentStock } : undefined,
                                          actionLog: [...orgRef.actionLog],
                                        },
                                      };
                                      if (draft.countries[orgRef.orgId]) {
                                        draft.countries[orgRef.orgId] = {
                                          ...draft.countries[orgRef.orgId],
                                          economy: { ...draft.countries[orgRef.orgId].economy },
                                        };
                                      }
                                      const res = orgRecruitUnitAtCenter(draft, selectedProv.id, ut);
                                      notify(lang === 'en' ? res.msgEN : res.msgTR);
                                      if (res.ok) onUpdateState(draft);
                                    }}
                                    className="py-1 rounded bg-slate-900 hover:bg-rose-950/80 border border-slate-700 text-[9px] font-semibold text-slate-200 transition text-center"
                                  >
                                    <div>
                                      {ut === 'militia' ? (lang === 'en' ? 'Militia' : 'Milis') : ut === 'infantry' ? (lang === 'en' ? 'Infantry' : 'Piyade') : lang === 'en' ? 'MG' : 'Makineli'}
                                    </div>
                                    <div className="text-[8px] text-amber-300 font-mono-num">${sp.cost.toLocaleString('tr-TR')}</div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  {/* Title & Territorial Status */}
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-display font-bold text-base text-slate-100 leading-tight">
                        {selectedProv.isCapital ? '★ ' : ''}
                        {selectedProv.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-300">{ownerC?.nameTR || selectedProv.owner}</span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono-num text-slate-500">{selectedProv.code}</span>
                        {statsCountryAdmin?.isGrouped && (() => {
                          const reg = statsCountryAdmin.regions.find((r) => r.provIds.includes(selectedProv.id));
                          return reg ? (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-sky-300">{lang === 'en' ? reg.nameEN : reg.nameTR}</span>
                            </>
                          ) : null;
                        })()}
                      </div>
                      {occupierC && (
                        <div className="mt-1 inline-block px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-600/70 text-[10px] text-amber-200 font-semibold">
                          Geçici İşgal: {occupierC.nameTR}
                        </div>
                      )}
                      {!occupierC && (selectedProv.occupationProgress || 0) > 0 && (
                        <div className="mt-1 inline-block px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-700/60 text-[10px] text-rose-200 font-mono-num">
                          Kuşatma Sürüyor: %{Math.round(selectedProv.occupationProgress || 0)}
                        </div>
                      )}
                      {selectedProv.core !== selectedProv.owner && (
                        <div className="mt-1 inline-block px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-700/60 text-[10px] text-rose-300">
                          İlhak Edilmiş Bölge (Anavatan: {coreC?.nameTR || selectedProv.core})
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-medium text-slate-200">
                        {terrainMeta?.label}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-mono-num">
                        {terrainMeta?.defBonus}
                      </span>
                      {provWeather && (
                        <span className="text-[10px] text-sky-300 font-mono-num">
                          {provWeather.labelTR} ({Math.round(provWeather.speedMult * 100)}% Hız)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Key Metadata (Capital, Strait, Dam, Stronghold, Disaster, Refugees) */}
                  {(selectedProv.isCapital || selectedProv.strait || selectedProv.riverRole || (selectedProv.buildings.dam || 0) > 0 || selectedProv.damName || strongholdFaction || selectedProv.disasterType || (selectedProv.refugeePop || 0) > 0) && (
                    <div className="text-[10px] text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                      {selectedProv.isCapital && (
                        <span className="text-amber-300 font-semibold inline-flex items-center gap-1">
                          <Landmark className="w-3 h-3" />
                          Başkent · {ownerC?.capital || selectedProv.name} (+%80 Vergi)
                        </span>
                      )}
                      {selectedProv.strait && (
                        <span className="text-cyan-300">
                          {STRAIT_LABELS_TR[selectedProv.strait] || selectedProv.strait}
                        </span>
                      )}
                      {(selectedProv.riverRole || (selectedProv.buildings.dam || 0) > 0 || selectedProv.damName) && (
                        <span className="text-sky-300">
                          Baraj: {getProvinceDamName(selectedProv)}
                        </span>
                      )}
                      {strongholdFaction && (
                        <span className="text-purple-300">
                          Örgüt Kalesi: {strongholdFaction.name}
                        </span>
                      )}
                      {selectedProv.disasterType && (
                        <span className="text-rose-400 font-semibold">
                          Aktif Doğal Afet Bölgesi
                        </span>
                      )}
                      {(selectedProv.refugeePop || 0) > 0 && (
                        <span className="text-amber-200 font-mono-num">
                          Mülteci: ~{Math.round((selectedProv.refugeePop || 0) / 1000)}K
                        </span>
                      )}
                    </div>
                  )}

                  {/* Foreign Province Intel-Report Gate Banner */}
                  {!isOwnProv && (
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-sky-500/35 space-y-1.5 text-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sky-300 font-semibold flex items-center gap-1 truncate">
                          <Eye className="w-3 h-3 shrink-0" />
                          {lang === 'en' ? `Intel Level ${provIntelLvl}/3` : `İstihbarat Sv.${provIntelLvl}/3`}
                        </span>
                        <button
                          type="button"
                          onClick={() => runProvRecon(selectedProv.owner)}
                          className="px-2 py-0.5 rounded bg-sky-600/30 hover:bg-sky-600/50 border border-sky-500/40 text-sky-200 font-semibold whitespace-nowrap shrink-0"
                        >
                          {t(lang, 'fogRunRecon')}
                        </button>
                      </div>
                      <div className="h-1 rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className={`h-full transition-all ${provIntelLvl === 0 ? 'bg-rose-500' : provIntelLvl === 1 ? 'bg-amber-400' : provIntelLvl === 2 ? 'bg-sky-400' : 'bg-emerald-400'}`}
                          style={{ width: `${Math.max(8, Math.round((provIntelLvl / 3) * 100))}%` }}
                        />
                      </div>
                      <div className="text-slate-400">
                        {lang === 'en' ? 'Source' : 'Kaynak'}: {provIntel.source} · {lang === 'en' ? 'Day' : 'Gün'} {provIntel.updatedDay}
                      </div>
                    </div>
                  )}

                  {/* Demography & Economy Grid (Intel-Gated for Foreign Provinces) */}
                  {(() => {
                    const demo = getProvinceDemographics(selectedProv, ownerC);
                    const popDisplay = provIntelLvl >= 3
                      ? selectedProv.population.toLocaleString('tr-TR')
                      : provIntelLvl >= 1
                      ? approxNum(selectedProv.population, provIntelLvl === 2 ? 10000 : 50000)
                      : '???';
                    const taxDisplay = provIntelLvl >= 3
                      ? `+${effectiveTax.toLocaleString('tr-TR')} ${ownerC?.currencyCode}`
                      : provIntelLvl === 2
                      ? `~+${Math.round(effectiveTax / 10) * 10} ${ownerC?.currencyCode}`
                      : '???';
                    const densityDisplay = provIntelLvl >= 2
                      ? `${provIntelLvl === 2 ? '~' : ''}${demo.densityPerKm2.toLocaleString('tr-TR')} ${lang === 'en' ? '/km²' : 'kişi/km²'}`
                      : '???';
                    const milPopDisplay = provIntelLvl >= 3
                      ? demo.militaryAgePop.toLocaleString('tr-TR')
                      : provIntelLvl === 2
                      ? approxNum(demo.militaryAgePop, 5000)
                      : '???';
                    const popBarPct = Math.max(4, Math.min(100, Number(popSharePct) * 4));
                    const taxBarPct = Math.max(5, Math.min(100, (effectiveTax / Math.max(1, selectedProv.taxIncome * 2 || 40)) * 100));
                    const urbanBarPct = Math.max(5, Math.min(100, demo.urbanizationPct || 0));
                    const milBarPct = Math.max(5, Math.min(100, (demo.militaryAgePop / Math.max(1, selectedProv.population || 1)) * 260));
                    const fortLabel =
                      state.scenarioId === '2026'
                        ? (lang === 'en' ? 'Provincial HQ' : 'İl Merkez Binası')
                        : state.scenarioId === '1939'
                        ? (lang === 'en' ? 'Fortified Sector' : 'Müstahkem Mevki')
                        : state.scenarioId === '1920'
                        ? (lang === 'en' ? 'Garrison' : 'Garnizon')
                        : (lang === 'en' ? 'Fortification' : 'İstihkam');

                    return (
                      <div className="p-2.5 cmd-surface space-y-2 text-[11px]">
                        <div>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-slate-400">
                              {lang === 'en' ? 'Population' : 'Nüfus'}
                              {provIntelLvl >= 2 && <span className="text-slate-500 ml-1">({lang === 'en' ? 'Share' : 'Pay'} %{popSharePct})</span>}
                            </span>
                            <span className={`font-mono-num tabular-nums font-semibold ${provIntelLvl === 0 ? 'text-sky-400' : 'text-slate-100'}`}>
                              {popDisplay}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-sky-400" style={{ width: `${provIntelLvl >= 2 ? popBarPct : 0}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-slate-400">
                              {lang === 'en' ? 'Monthly Tax' : 'Aylık Vergi'}
                              {provIntelLvl >= 3 && <span className="text-slate-500 ml-1">({lang === 'en' ? 'Base' : 'Taban'}: {selectedProv.taxIncome})</span>}
                            </span>
                            <span className={`font-mono-num tabular-nums font-semibold ${provIntelLvl < 2 ? 'text-sky-400' : 'text-emerald-400'}`}>
                              {taxDisplay}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${provIntelLvl >= 2 ? taxBarPct : 0}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-slate-400">
                              {lang === 'en' ? 'Density & Urban' : 'Yoğunluk & Şehirleşme'}
                              {provIntelLvl >= 2 && <span className="text-slate-500 ml-1">(%{demo.urbanizationPct})</span>}
                            </span>
                            <span className={`font-mono-num tabular-nums font-semibold ${provIntelLvl < 2 ? 'text-sky-400' : 'text-sky-300'}`}>
                              {densityDisplay}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-cyan-400" style={{ width: `${provIntelLvl >= 2 ? urbanBarPct : 0}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-slate-400">
                              {lang === 'en' ? 'Manpower Pool' : 'Askerlik Çağı'}
                              <span className="text-slate-500 ml-1">({RESOURCE_INFO_TR[selectedProv.resource] || selectedProv.resource.toUpperCase()} · {selectedProv.victoryPoints} VP)</span>
                            </span>
                            <span className={`font-mono-num tabular-nums font-semibold ${provIntelLvl < 2 ? 'text-sky-400' : 'text-amber-300'}`}>
                              {milPopDisplay}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-amber-400" style={{ width: `${provIntelLvl >= 2 ? milBarPct : 0}%` }} />
                          </div>
                        </div>

                        {provIntelLvl >= 2 ? (
                          <>
                            <div>
                              <div className="flex justify-between mb-0.5">
                                <span className="text-slate-400">{lang === 'en' ? 'Public Loyalty' : 'Halk Sadakati'}</span>
                                <span className={`font-mono-num tabular-nums font-semibold ${selectedProv.loyalty < 45 ? 'text-rose-400' : 'text-emerald-400'}`}>
                                  {provIntelLvl === 2 ? '~' : ''}%{Math.round(selectedProv.loyalty)}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full ${selectedProv.loyalty < 45 ? 'bg-rose-500' : selectedProv.loyalty < 70 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                  style={{ width: `${Math.max(0, Math.min(100, selectedProv.loyalty))}%` }}
                                />
                              </div>
                            </div>

                            <div>
                              <div className="flex justify-between mb-0.5">
                                <span className="text-slate-400">
                                  {lang === 'en' ? 'Assimilation' : 'Asimilasyon'} {selectedProv.isAssimilating ? (lang === 'en' ? '(Active)' : '(Aktif)') : ''}
                                </span>
                                <span className="font-mono-num tabular-nums text-sky-300 font-semibold">
                                  {provIntelLvl === 2 ? '~' : ''}%{Math.round(selectedProv.assimilation)}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-sky-500"
                                  style={{ width: `${Math.max(0, Math.min(100, selectedProv.assimilation))}%` }}
                                />
                              </div>
                            </div>

                            <div className="flex justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/80 font-mono-num tabular-nums">
                              <span>{lang === 'en' ? 'Unrest' : 'Huzursuzluk'}: <b className="text-slate-200">{provIntelLvl === 2 ? '~' : ''}%{Math.round(selectedProv.unrest || 0)}</b></span>
                              <span>{fortLabel}: <b className="text-slate-200">{provIntelLvl >= 3 ? `Sv.${selectedProv.fortLevel}` : '?'}</b></span>
                              <span>{lang === 'en' ? 'Adj.' : 'Komşu'}: <b className="text-slate-200">{selectedProv.neighbors.length}</b></span>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                            <span>{lang === 'en' ? 'Loyalty, unrest & HQ level require Intel Lv.2+.' : `Sadakat, huzursuzluk ve ${fortLabel.toLowerCase()} için İstihbarat Sv.2+ gerekli.`}</span>
                            <button
                              type="button"
                              onClick={() => runProvRecon(selectedProv.owner)}
                              className="text-sky-300 hover:underline font-semibold shrink-0"
                            >
                              {lang === 'en' ? 'Scan' : 'Keşif'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Active Battle Card */}
                  {activeBattle && (() => {
                    const atkRemain = activeBattle.attackerArmyIds.reduce(
                      (s, id) => s + (state.armies[id]?.manpower || 0),
                      0
                    );
                    const defRemain = activeBattle.defenderArmyIds.reduce(
                      (s, id) => s + (state.armies[id]?.manpower || 0),
                      0
                    );
                    const atkName = state.countries[activeBattle.attackerCountryId]?.nameTR || activeBattle.attackerCountryId;
                    const defName = state.countries[activeBattle.defenderCountryId]?.nameTR || activeBattle.defenderCountryId;
                    const phaseLabel =
                      activeBattle.phase === 'skirmish'
                        ? 'İlk Çatışma'
                        : activeBattle.phase === 'assault'
                        ? 'Ana Taarruz'
                        : 'Yarma Harekâtı';
                    const daysElapsed = Math.max(1, state.day - activeBattle.startDay + 1);
                    const estRem = activeBattle.estimatedRemainingDays ?? Math.max(1, 10 - daysElapsed);
                    const prog = Math.max(5, Math.min(99, activeBattle.progress ?? 12));
                    return (
                      <div className="p-2.5 rounded bg-rose-950/60 border border-rose-500/70 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-rose-300">
                          <span className="flex items-center gap-1">
                            <Swords className="w-3.5 h-3.5 text-rose-400" />
                            Aktif Muharebe · {phaseLabel}
                          </span>
                          <span className="font-mono-num text-amber-300">{daysElapsed}. Gün (~{estRem}g kaldı)</span>
                        </div>
                        <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all"
                            style={{ width: `${prog}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-num">
                          <div className="p-1.5 rounded bg-slate-950/80 border border-slate-800">
                            <div className="text-amber-300 font-semibold truncate">{atkName}</div>
                            <div className="text-slate-200">Kalan: {atkRemain.toLocaleString('tr-TR')}</div>
                            <div className="text-rose-400">
                              Anlık: -{(activeBattle.lastDayAttackerLoss ?? 0).toLocaleString('tr-TR')} · Top: -{activeBattle.attackerCasualties.toLocaleString('tr-TR')}
                            </div>
                          </div>
                          <div className="p-1.5 rounded bg-slate-950/80 border border-slate-800">
                            <div className="text-sky-300 font-semibold truncate">{defName}</div>
                            <div className="text-slate-200">Kalan: {defRemain.toLocaleString('tr-TR')}</div>
                            <div className="text-rose-400">
                              Anlık: -{(activeBattle.lastDayDefenderLoss ?? 0).toLocaleString('tr-TR')} · Top: -{activeBattle.defenderCasualties.toLocaleString('tr-TR')}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => onOpenClashBattle(activeBattle.id)}
                          className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px]"
                        >
                          Çatışma Modunu Aç (%{prog})
                        </button>
                      </div>
                    );
                  })()}

                  {/* Stationed Armies (Intel-Gated for Foreign Provinces) */}
                  <div className="p-2.5 cmd-surface space-y-1.5">
                    <div className="flex justify-between items-center text-[11px] font-semibold text-slate-300">
                      <span className="flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-blue-400" /> {lang === 'en' ? 'Stationed Forces' : 'İldeki Kuvvetler'}
                      </span>
                      <span className="font-mono-num text-amber-300">
                        {provIntelLvl === 0
                          ? '???'
                          : totalGarrison > 0
                          ? `${provIntelLvl < 3 ? '~' : ''}${(Math.round(totalGarrison / (provIntelLvl === 1 ? 5000 : 1000)) * (provIntelLvl === 1 ? 5 : 1))}K`
                          : (lang === 'en' ? 'None' : 'Yok')}
                      </span>
                    </div>
                    {provIntelLvl === 0 ? (
                      <div className="text-[10px] text-slate-400 flex items-center justify-between gap-2">
                        <span>{lang === 'en' ? 'Garrison hidden under fog of war.' : 'Savaş sisi nedeniyle garnizon gizli.'}</span>
                        <button type="button" onClick={() => runProvRecon(selectedProv.owner)} className="text-sky-300 hover:underline font-semibold shrink-0">
                          {lang === 'en' ? 'Recon' : 'Keşif'}
                        </button>
                      </div>
                    ) : provArmies.length > 0 ? (
                      provIntelLvl === 1 ? (
                        <div className="text-[10px] text-slate-400">
                          {lang === 'en'
                            ? `Estimated ${provArmies.length} unit group(s) detected. Raise Intel to Lv.2+ for details.`
                            : `Tahmini ${provArmies.length} birlik grubu tespit edildi. Detaylar için İstihbarat Sv.2+ gerekli.`}
                        </div>
                      ) : (
                        <div className="space-y-1 max-h-24 overflow-y-auto">
                          {provArmies.map((a) => {
                            const ownArmy = a.ownerId === playerC.id;
                            return (
                              <div
                                key={a.id}
                                onClick={() => ownArmy && onSelectArmies([a.id])}
                                className={`flex justify-between text-[10px] bg-slate-950 px-2 py-1 rounded border ${
                                  ownArmy
                                    ? selectedArmyIds.includes(a.id)
                                      ? 'border-amber-400 cursor-pointer'
                                      : 'border-slate-700 hover:border-amber-500/60 cursor-pointer'
                                    : 'border-slate-800'
                                }`}
                              >
                                <span className="text-slate-200 truncate">{provIntelLvl >= 3 ? a.name : (lang === 'en' ? 'Identified Unit' : 'Tespit Edilen Birlik')}</span>
                                <span className="font-mono-num text-slate-400 shrink-0 ml-1">
                                  {(a.manpower / 1000).toFixed(1)}K{provIntelLvl >= 3 ? ` · ${lang === 'en' ? 'Mor' : 'Moral'} %${Math.round(a.morale)}` : ''}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      <div className="text-[10px] text-slate-500">{lang === 'en' ? 'No stationed units.' : 'Bu ilde konuşlu birlik bulunmuyor.'}</div>
                    )}
                  </div>

                  {/* Active Constructions in Selected Province */}
                  {(() => {
                    const provQueue = provIntelLvl >= 3
                      ? (state.constructionQueue || []).filter((q) => q.provinceId === selectedProv.id)
                      : [];
                    const slotLimit =
                      selectedProv.owner === playerC.id
                        ? getProvinceActiveConstructionLimit(selectedProv)
                        : 0;
                    const activeInProv = provQueue.filter((q) => !q.isPaused).length;
                    return (
                      <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="flex items-center gap-1 font-semibold text-amber-300">
                            <Hammer className="w-3.5 h-3.5" /> {t(lang, 'provActiveConstructions')} ({provQueue.length})
                          </span>
                          {selectedProv.owner === playerC.id && (
                            <span className="font-mono-num text-[10px] text-slate-400">
                              Slot {activeInProv}/{slotLimit}
                            </span>
                          )}
                        </div>
                        {provQueue.length === 0 ? (
                          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                            <span>{t(lang, 'provQueueEmpty')}</span>
                            {selectedProv.owner === playerC.id && (
                              <button
                                type="button"
                                onClick={() => onSetTab('construction')}
                                className="text-amber-300 hover:underline font-semibold shrink-0"
                              >
                                + İnşaat Başlat
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {provQueue.map((proj) => {
                              const bDef = BUILDINGS.find((b) => b.id === proj.buildingType);
                              const pct = Math.max(
                                4,
                                Math.min(
                                  99,
                                  Math.round(((proj.totalDays - proj.daysRemaining) / Math.max(1, proj.totalDays)) * 100)
                                )
                              );
                              const ownProj = proj.countryId === playerC.id;
                              return (
                                <div
                                  key={proj.id}
                                  className="p-2 rounded bg-slate-950 border border-slate-800 space-y-1 text-[10px]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-100 truncate">
                                      {bDef?.nameTR || proj.buildingType} (Sv.{proj.targetLevel})
                                    </span>
                                    <span className="font-mono-num text-amber-300 shrink-0">
                                      {proj.daysRemaining} {t(lang, 'constDaysLeft')}
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                                    <div
                                      className={`h-full ${proj.isPaused ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between gap-1.5">
                                    {proj.isPaused ? (
                                      <span className="text-rose-400 flex items-center gap-1">
                                        <PauseCircle className="w-3 h-3" />
                                        {proj.pauseReason === 'siege' ? t(lang, 'constPausedSiege') : 'Kuyrukta'}
                                      </span>
                                    ) : (
                                      <span className="text-slate-400 font-mono-num">%{pct}</span>
                                    )}
                                    {ownProj && (
                                      <div className="flex items-center gap-1">
                                        {!proj.rushed && (
                                          <button
                                            type="button"
                                            onClick={() => mutate((d) => rushConstruction(d, playerC.id, proj.id).msg)}
                                            className="px-1.5 py-0.5 rounded bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-amber-200 font-semibold flex items-center gap-0.5"
                                          >
                                            <Zap className="w-2.5 h-2.5" />
                                            {t(lang, 'constRushBtn')}
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => mutate((d) => cancelConstruction(d, playerC.id, proj.id).msg)}
                                          className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 font-semibold"
                                        >
                                          {t(lang, 'constCancelBtn')}
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Built Infrastructure & Hydrology (Collapsible Accordion, Intel-Gated) */}
                  <div className="cmd-surface overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setProvBuiltOpen((v) => !v)}
                      className="w-full px-2.5 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-200 hover:bg-slate-800/40 transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-amber-400" />
                        <span>{t(lang, 'provBuiltBuildings')}</span>
                        <span className="font-mono-num tabular-nums text-slate-400 font-normal">
                          ({provIntelLvl >= 3 ? builtList.length : '?'})
                        </span>
                      </span>
                      <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${provBuiltOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {provBuiltOpen && (
                      <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/70 space-y-1.5 max-h-56 overflow-y-auto">
                        {provIntelLvl < 3 ? (
                          <div className="text-[10px] text-slate-400 flex items-center justify-between gap-2">
                            <span>
                              {lang === 'en'
                                ? 'Detailed infrastructure & levels require Intel Lv.3.'
                                : 'Bina türleri ve seviyeleri için İstihbarat Sv.3 gerekli.'}
                            </span>
                            <button type="button" onClick={() => runProvRecon(selectedProv.owner)} className="text-sky-300 hover:underline font-semibold shrink-0">
                              {lang === 'en' ? 'Recon' : 'Keşif'}
                            </button>
                          </div>
                        ) : builtList.length > 0 ? (
                          <div className="divide-y divide-slate-800/60">
                            {builtList.map(([bId, lvl]) => {
                              const bDef = BUILDINGS.find((b) => b.id === bId);
                              return (
                                <div key={bId} className="py-1 flex items-center justify-between gap-2 text-[10px]">
                                  <span className="text-slate-200 truncate">{lang === 'en' ? (bDef?.nameEN || bId) : (bDef?.nameTR || bId)}</span>
                                  <span className="font-mono-num tabular-nums text-amber-300 font-semibold shrink-0">
                                    Sv.{lvl}/{bDef?.maxLevel || MAX_BUILDING_LEVEL}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500">{lang === 'en' ? 'No buildings constructed yet.' : 'Henüz bina inşa edilmemiş.'}</div>
                        )}
                      </div>
                    )}
                    {(selectedProv.riverNearId || selectedProv.lakeNearId || selectedProv.bridgeDestroyed || (selectedProv.floodUntilDay && selectedProv.floodUntilDay > state.day)) && (
                      <div className="flex flex-wrap gap-1 pt-1 text-[10px]">
                        {selectedProv.riverNearId && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-500/40 text-sky-200">
                            Nehir Havzası {selectedProv.bridgeDestroyed ? '· Köprü Yıkık' : '· Köprü Sağlam'}
                          </span>
                        )}
                        {selectedProv.lakeNearId && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/40 text-cyan-200">
                            Göl Kıyısı (Tarım/Balıkçılık)
                          </span>
                        )}
                        {selectedProv.floodUntilDay && selectedProv.floodUntilDay > state.day && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200">
                            Aktif Sel Taşkını
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Move Dispatch when armies are selected */}
                  {selectedArmyIds.length > 0 && (
                    <button
                      onClick={() =>
                        mutate((d) => {
                          let lastMsg = '';
                          let okCount = 0;
                          for (const aid of selectedArmyIds) {
                            const res = orderArmyMove(d, playerC.id, aid, selectedProv.id);
                            if (res.ok) okCount++;
                            lastMsg = res.msg;
                          }
                          return okCount > 1
                            ? `${okCount} birlik ${selectedProv.name} hedefine sevk edildi.`
                            : lastMsg;
                        })
                      }
                      className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      Seçili Orduyu Buraya Sevk Et ({selectedArmyIds.length})
                    </button>
                  )}

                  {/* Quick Actions */}
                  {selectedProv.owner === playerC.id ? (
                    <div className="space-y-1.5">
                      <div className={`grid gap-1.5 ${isCoastalWatersProvince(selectedProv) ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        <button
                          onClick={() => onSetTab('construction')}
                          className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-100 text-[11px] font-semibold"
                        >
                          {lang === 'en' ? 'Buildings & Upgrades' : 'Tüm Binalar & İnşaat'}
                        </button>
                        {isCoastalWatersProvince(selectedProv) && (
                          <button
                            onClick={() => mutate((d) => recruitUnit(d, playerC.id, selectedProv.id, 'navy').msg)}
                            className="py-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white text-[11px] font-semibold"
                          >
                            {lang === 'en' ? '+ Recruit Fleet' : '+ Donanma Bas'}
                          </button>
                        )}
                      </div>
                      {(selectedProv.riverNearId || Boolean(selectedProv.riverRole)) && (
                        <div className={`grid gap-1.5 ${selectedProv.bridgeDestroyed ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          <button
                            onClick={() => mutate((d) => constructBuilding(d, playerC.id, selectedProv.id, 'dam').msg)}
                            className="py-1 rounded bg-cyan-900/60 hover:bg-cyan-800 border border-cyan-500/40 text-cyan-100 text-[11px] font-semibold whitespace-nowrap shrink-0"
                          >
                            {lang === 'en' ? '+ Build Dam' : '+ Baraj İnşa Et'}
                          </button>
                          {selectedProv.bridgeDestroyed && (
                            <button
                              onClick={() => mutate((d) => rebuildBridge(d, playerC.id, selectedProv.id).msg)}
                              className="py-1 rounded bg-emerald-900/60 hover:bg-emerald-800 border border-emerald-500/40 text-emerald-100 text-[11px] font-semibold whitespace-nowrap shrink-0"
                            >
                              {lang === 'en' ? 'Repair Bridge' : 'Köprüyü Onar'}
                            </button>
                          )}
                        </div>
                      )}
                      {selectedProv.assimilation < 100 && (
                        <button
                          onClick={() =>
                            mutate((d) => {
                              d.provinces[selectedProv.id].isAssimilating = true;
                              d.provinces[selectedProv.id].isConvertingReligion = true;
                              return `${selectedProv.name} için asimilasyon ve din dönüştürme başlatıldı.`;
                            })
                          }
                          className="w-full py-1.5 rounded bg-amber-600/30 border border-amber-500/40 text-amber-200"
                        >
                          Asimile Et & Din Dönüştür
                        </button>
                      )}
                    </div>
                  ) : (
                    (() => {
                      const isEnemyAtWar = isCountryAtWarWithProvince(state, playerC.id, selectedProv);
                      if (!isEnemyAtWar) {
                        return null;
                      }
                      const airStatus = getAirStrikeRangeStatus(state, playerC.id, selectedProv.id);
                      return (
                        <div className="space-y-1.5">
                          <button
                            onClick={() => mutate((d) => airStrikeProvince(d, playerC.id, selectedProv.id).msg)}
                            className="w-full py-1.5 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plane className="w-3.5 h-3.5" />
                            Hava / SİHA Saldırısı Düzenle
                          </button>
                          <div className="text-[10px] font-mono-num text-slate-400 text-center">
                            {!airStatus.hasCombatAir
                              ? 'Saldırı için Jet, Bombardıman, SİHA veya Uçak Gemisi kurun'
                              : airStatus.inRange
                                ? `${airStatus.baseProvinceName} menzilinde (${airStatus.dist}/${airStatus.maxRange} km) · 15 Petrol`
                                : `Menzil dışı (${airStatus.dist}/${airStatus.maxRange} km) — Sınıra Hava Üssü kurun`}
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}

              {/* TAB 2: COUNTRY PROVINCE & STATE STATISTICS LIST (Intel-Gated for Foreign Countries) */}
              {activeSubTab === 'list' && (
                <div className="flex-1 min-h-0 p-3 pb-5 space-y-2.5 overflow-y-auto">
                  <div className="text-[11px] font-semibold text-slate-200 flex items-center justify-between">
                    <span>{statsCountry?.nameTR || (lang === 'en' ? 'Country' : 'Ülke')} — {lang === 'en' ? 'Province Report' : 'İl & Eyalet Raporu'}</span>
                    <span className="font-mono-num text-amber-400">{countryProvTotals.realCount} {countryProvTotals.unitLabel}</span>
                  </div>

                  {!listCountryIsOwn && statsCountry && (
                    <div className="p-2 rounded-lg bg-slate-900 border border-sky-500/35 flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-sky-300 font-semibold flex items-center gap-1 truncate">
                        <Eye className="w-3 h-3 shrink-0" />
                        {lang === 'en' ? `Intel Lv.${listIntelLvl}/3` : `İstihbarat Sv.${listIntelLvl}/3`}
                      </span>
                      <button
                        type="button"
                        onClick={() => runProvRecon(statsCountry.id)}
                        className="px-2 py-0.5 rounded bg-sky-600/30 hover:bg-sky-600/50 border border-sky-500/40 text-sky-200 font-semibold whitespace-nowrap shrink-0"
                      >
                        {t(lang, 'fogRunRecon')}
                      </button>
                    </div>
                  )}

                  {/* Country Aggregate Summary Cards */}
                  <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                    <div className="cmd-kpi-cell">
                      <div className="text-slate-400">
                        {countryProvTotals.realCount} {countryProvTotals.unitLabel} · {lang === 'en' ? 'Pop.' : 'Nüfus'}
                      </div>
                      <div className="font-semibold text-xs mt-0.5 text-slate-100">
                        {listIntelLvl === 0 ? `~${(countryProvTotals.pop / 1_000_000).toFixed(1)}M` : `${listIntelLvl < 3 ? '~' : ''}${(countryProvTotals.pop / 1_000_000).toFixed(2)}M`}
                      </div>
                    </div>
                    <div className="cmd-kpi-cell">
                      <div className="text-slate-400">{lang === 'en' ? 'Loyalty / Tax' : 'Ort. Sadakat / Vergi'}</div>
                      <div className={`font-semibold text-xs mt-0.5 ${listIntelLvl < 2 ? 'text-sky-400' : 'text-emerald-400'}`}>
                        {listIntelLvl < 2 ? '???' : `${listIntelLvl === 2 ? '~' : ''}%${countryProvTotals.avgLoyalty} · ${countryProvTotals.tax.toLocaleString('tr-TR')}`}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-1.5 col-span-2 justify-between text-slate-300">
                      <span className="flex items-center gap-1"><Mountain className="w-3 h-3 text-stone-400" /> {lang === 'en' ? 'Mtn' : 'Dağlık'}: <b>{countryProvTotals.mountains}</b></span>
                      <span>{lang === 'en' ? 'Coast' : 'Kıyı'}: <b>{countryProvTotals.coast}</b></span>
                      <span>{lang === 'en' ? 'Other' : 'Diğer'}: <b>{Math.max(0, countryProvTotals.realCount - countryProvTotals.mountains - countryProvTotals.coast)}</b></span>
                    </div>
                  </div>

                  {/* Search & Sort Controls */}
                  <input
                    value={provSearch}
                    onChange={(e) => setProvSearch(e.target.value)}
                    placeholder={lang === 'en' ? 'Search province or region...' : 'İl veya bölge ara...'}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px]"
                  />
                  <div className="grid grid-cols-4 gap-1 text-[10px]">
                    {([
                      ['population', lang === 'en' ? 'Pop' : 'Nüfus'],
                      ['tax', lang === 'en' ? 'Tax' : 'Vergi'],
                      ['loyalty', lang === 'en' ? 'Loy' : 'Sadakat'],
                      ['name', lang === 'en' ? 'Name' : 'Ad'],
                    ] as const).map(([key, lbl]) => (
                      <button
                        key={key}
                        onClick={() => setProvSortBy(key)}
                        className={`py-1 rounded-lg border ${
                          provSortBy === key
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {/* Scrollable Real Region / Province List */}
                  <div className="space-y-1 max-h-72 overflow-y-auto pr-0.5">
                    {statsCountryProvs.map((p, idx) => {
                      const active = selectedProv?.id === p.id;
                      const popTxt =
                        p.population >= 1_000_000
                          ? `${(p.population / 1_000_000).toFixed(1)}M`
                          : `${Math.max(1, Math.round(p.population / 1000))}K`;
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            onSelectProvince(p.id);
                            onFocusProvince(p.id);
                            setProvInspectorTab('detail');
                          }}
                          className={`w-full text-left p-2 rounded-lg border transition ${
                            active
                              ? 'bg-amber-500/15 border-amber-400'
                              : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800'
                          }`}
                        >
                          <div className="flex justify-between items-center font-semibold">
                            <span className="text-slate-100 truncate">
                              <span className="text-slate-500 font-mono-num mr-1">#{idx + 1}</span>
                              {p.isCapital ? '★ ' : ''}
                              {p.name}
                            </span>
                            <span className="font-mono-num text-[10px] text-amber-300 shrink-0 ml-1">
                              {RESOURCE_INFO_TR[p.resource] || p.resource}
                            </span>
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-400 font-mono-num mt-0.5">
                            <span>{lang === 'en' ? 'Pop' : 'Nüf'} {listIntelLvl < 3 ? `~${popTxt}` : popTxt}</span>
                            <span>{lang === 'en' ? 'Tax' : 'Vergi'} {listIntelLvl < 2 ? '???' : `+${p.taxIncome}`}</span>
                            <span className={listIntelLvl < 2 ? 'text-slate-500' : p.loyalty < 45 ? 'text-rose-400' : 'text-emerald-400'}>
                              {lang === 'en' ? 'Loy' : 'Sad'} {listIntelLvl < 2 ? '???' : `%${Math.round(p.loyalty)}`}
                            </span>
                            <span>{lang === 'en' ? 'Bld' : 'Bina'} {listIntelLvl < 3 ? '?' : p.buildingCount}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </aside>
          );
        })()}
      </div>

      {/* Floating Clash Mode Theater Panel */}
      {!labelEditorOpen && activeClashBattleId && (
        <ClashModePanel
          state={state}
          battleId={activeClashBattleId}
          onSelectBattle={onOpenClashBattle}
          onClose={onCloseClashBattle}
          onSetSpeed={onSetSpeed}
          onFocusProvince={onFocusProvince}
          onOpenWarScreen={onOpenWarScreen}
          onUpdateState={onUpdateState}
          onNotify={notify}
        />
      )}

      {/* Found Sovereign Nation Modal (Stateless Sect / Org Mode) */}
      {foundNationOpen && state.statelessOrg?.active && (
        <FoundNationModal
          state={state}
          lang={lang}
          onUpdateState={onUpdateState}
          onClose={() => setFoundNationOpen(false)}
        />
      )}

      {/* Floating Army Inspector Panel (Collapsible: opens only via on-map 'Detayları Göster' or military tab button) */}
      {!labelEditorOpen && selectedArmyIds.length > 0 && armyInspectorOpen && (
        <ArmyInspectorPanel
          state={state}
          selectedArmyIds={selectedArmyIds}
          moveTargetMode={armyMoveTargetMode}
          airStrikeTargetMode={airStrikeTargetMode}
          onToggleMoveTargetMode={onToggleArmyMoveTargetMode}
          onToggleAirStrikeTargetMode={onToggleAirStrikeTargetMode}
          onCloseInspector={onCloseArmyInspector}
          onSelectArmies={onSelectArmies}
          onUpdateState={onUpdateState}
          onNotify={notify}
        />
      )}

      {/* BOTTOM BAR: Live News Feed + Map Modes + MP Chat */}
      <footer className="pointer-events-none px-3 pb-3 flex flex-wrap items-end justify-between gap-3">
        {/* Live News & MP Chat */}
        <div className="pointer-events-auto w-80 max-w-[90vw] bg-slate-950/92 border border-slate-800 rounded-lg p-2.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{t(lang, 'worldNewsFeed')}</span>
            {onOpenNewspaper && (
              <button
                type="button"
                onClick={onOpenNewspaper}
                className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Newspaper className="w-3 h-3" />
                {t(lang, 'newspaper')}
              </button>
            )}
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
            {state.news.slice(0, 6).map((n) => {
              const isCouncilNews =
                n.actionTab === 'diplomacy:council' ||
                (n.category === 'diplomacy' && /konsey/i.test(n.title));
              return (
                <div
                  key={n.id}
                  onClick={
                    isCouncilNews
                      ? () => {
                          onSetTab('diplomacy');
                          setDipSubTab('council');
                        }
                      : undefined
                  }
                  className={`leading-snug border-b border-slate-900 pb-1 ${
                    isCouncilNews ? 'cursor-pointer hover:bg-slate-900/70 rounded px-1 -mx-1 transition' : ''
                  }`}
                >
                  <span className="text-[10px] font-mono-num text-amber-400 mr-1.5">{n.dateStr}</span>
                  <span className={`font-medium ${isCouncilNews ? 'text-sky-300 hover:underline' : 'text-slate-200'}`}>
                    {n.title}
                  </span>
                </div>
              );
            })}
          </div>

          {state.isMultiplayer && (
            <div className="pt-1 border-t border-slate-800 space-y-1">
              <div className="max-h-16 overflow-y-auto text-[11px] text-blue-200 space-y-0.5">
                {chatMessages.slice(-4).map((m, i) => (
                  <div key={i}>
                    <b>{m.from}:</b> {m.text}
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  onSendChat(chatInput.trim());
                  setChatInput('');
                }}
                className="flex gap-1"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={t(lang, 'mpChatPlaceholder')}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px]"
                />
                <button type="submit" className="px-2 rounded bg-blue-600 text-white">
                  <Send className="w-3 h-3" />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* 9 Pure Map Modes (Agreements moved cleanly to Left Rail) */}
        <div className="pointer-events-auto bg-slate-950/92 border border-slate-800 rounded-lg p-1 flex flex-wrap items-center gap-1">
          {(
            [
              ['political', t(lang, 'mapPolitical')],
              ['war', t(lang, 'mapWar')],
              ['resources', t(lang, 'mapResources')],
              ['loyalty', t(lang, 'mapLoyalty')],
              ['alliances', t(lang, 'mapAlliances')],
              ['terrain', t(lang, 'mapTerrain')],
              ['water', t(lang, 'mapWater')],
              ['religion', t(lang, 'mapReligion')],
              ['factions', t(lang, 'mapFactions')],
            ] as [MapMode, string][]
          ).map(([mode, lbl]) => (
            <button
              key={mode}
              onClick={() => onSetMapMode(mode)}
              className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 transition ${
                mapMode === mode ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </footer>

      {showTradeCenter && (
        <TradeCenterPanel
          state={state}
          onClose={() => setShowTradeCenter(false)}
          mutate={mutate}
          selectedProvinceId={selectedProv?.id ?? null}
        />
      )}

      {/* In-Game Map & Gameplay Settings Modal */}
      {showInGameSettings && settings && onUpdateSettings && (
        <div className="pointer-events-auto fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0f172a] border border-slate-700 shadow-2xl overflow-hidden text-xs">
            <div className="px-4 py-3 bg-[#131c31] border-b border-slate-800 flex items-center justify-between">
              <span className="font-display font-bold text-amber-300 uppercase tracking-wider">
                {t(lang, 'settings')}
              </span>
              <button
                type="button"
                onClick={() => setShowInGameSettings(false)}
                className="text-slate-400 hover:text-white p-0.5 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <div className="text-slate-300 font-medium mb-1">{t(lang, 'language')}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    ['tr', 'Türkçe (TR)'],
                    ['en', 'English (EN)'],
                  ] as const).map(([code, lbl]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, language: code })}
                      className={`py-1.5 px-2 rounded font-semibold border transition ${
                        (settings.language || 'tr') === code
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>{t(lang, 'zoomSensitivity')}</span>
                  <span className="font-mono-num text-amber-300">
                    {(settings.zoomSensitivity ?? 1.0).toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={settings.zoomSensitivity ?? 1.0}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      zoomSensitivity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>{t(lang, 'unitBadgeScale')}</span>
                  <span className="font-mono-num text-sky-300">
                    {Math.round((settings.unitBadgeScale ?? 1.18) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={1.4}
                  step={0.02}
                  value={settings.unitBadgeScale ?? 1.18}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      unitBadgeScale: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-500"
                />
              </div>

              <div>
                <div className="text-slate-300 font-medium mb-1">
                  {t(lang, 'foreignUnitVisibility')}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    ['war_only', t(lang, 'visWarOnly')],
                    ['war_and_border', t(lang, 'visWarAndBorder')],
                    ['all', t(lang, 'visAll')],
                  ] as const).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          foreignUnitVisibility: val,
                        })
                      }
                      className={`py-1.5 px-2 rounded font-semibold border transition truncate ${
                        (settings.foreignUnitVisibility || 'war_only') === val
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">{lang !== 'en' ? 'Otomatik Kayıt' : 'Auto-Save'}</span>
                  <input
                    type="checkbox"
                    checked={settings.autoSaveEnabled}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        autoSaveEnabled: e.target.checked,
                      })
                    }
                    className="accent-amber-500"
                  />
                </div>
                {settings.autoSaveEnabled && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      {lang !== 'en' ? 'Kayıt Sıklığı' : 'Save Interval'}
                    </span>
                    <div className="flex gap-1">
                      {([1, 3, 6] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              autoSaveIntervalMonths: m,
                            })
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition ${
                            (settings.autoSaveIntervalMonths ?? 1) === m
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {m} {lang !== 'en' ? 'Ay' : 'Mo'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">
                    {lang !== 'en' ? 'Önemli Olayda Duraklat' : 'Pause on Major Events'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.pauseOnMajorEvent ?? true}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        pauseOnMajorEvent: e.target.checked,
                      })
                    }
                    className="accent-amber-500"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">
                    {lang !== 'en' ? 'Sınır Hareketi Uyarıları' : 'Border Activity Alerts'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.borderAlertsEnabled ?? true}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        borderAlertsEnabled: e.target.checked,
                      })
                    }
                    className="accent-amber-500"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">{t(lang, 'lowSpecMode')}</span>
                  <input
                    type="checkbox"
                    checked={settings.lowSpecMode}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        lowSpecMode: e.target.checked,
                      })
                    }
                    className="accent-amber-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowInGameSettings(false)}
                  className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
                >
                  {t(lang, 'close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const GameHUD = React.memo(GameHUDInner);
