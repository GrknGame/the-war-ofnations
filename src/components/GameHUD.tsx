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
  Move,
  Dices,
  GitFork,
  UserPlus,
  Newspaper,
  Plane,
} from 'lucide-react';
import {
  ArmyUnit,
  BuildingType,
  Faction,
  GameSpeed,
  GameState,
  Language,
  MapMode,
  UnitType,
} from '../types/game';
import { PortraitAvatar } from './PortraitAvatar';
import { formatGameDate } from '../engine/dynasty';
import {
  computeMonthlyBudget,
  constructBuilding,
  createTradeContract,
  divertPersonalResource,
  generateAdvisorReport,
  getPersonalDiversionCaps,
  injectPersonalResourceToState,
  printUnbackedMoney,
  repayDebt,
  takeLoan,
  TradableResource,
} from '../engine/economy';
import {
  appointGeneralFromPool,
  assignFactionLeader,
  attemptEarlyCoronation,
  banPoliticalParty,
  computeInstabilityCoupRisk,
  createPlayerFaction,
  exileAction,
  factionAction,
  fundForeignFaction,
  launchForeignFactionCivilWar,
  oppositionAttemptCoup,
  oppositionStartCivilWar,
  resolveBetrayalIntervention,
  settleSponsoredCivilWarPartition,
  triggerArtificialCrisis,
} from '../engine/politics';
import { getLivingFamilyCandidates } from '../engine/state';
import { generateRandomPartyLeaderName } from '../data/politicalParties';
import {
  UNIT_COSTS,
  airStrikeProvince,
  assignAirTransportToArmy,
  formatWarDuration,
  getAirStrikeRangeStatus,
  getCountryNavalTransportCapacity,
  getProvinceWeather,
  getUsedNavalTransportLoad,
  isAirTransportUnit,
  isCoastalWatersProvince,
  mergeArmiesInProvince,
  mergeSelectedArmies,
  orderArmyMove,
  recruitUnit,
  sendArmiesToFrontline,
  setMobilization,
  setStraitsToll,
  toggleDamCutoff,
} from '../engine/military';
import {
  attemptForeignCoup,
  createCoalition,
  inviteToCoalition,
  joinCoalition,
  launchCoalitionWar,
  leaveCoalition,
  sendDiplomaticEnvoy,
  sendUltimatum,
  toggleRelationImprovement,
} from '../engine/diplomacy';
import {
  computeCharacterRelation,
  initiateCharacterAffairIntrigue,
  performCharacterDiplomacyAction,
} from '../engine/relations';
import { haveSecretAffair, launchIntriguePlot } from '../engine/intrigue';
import { arrangeMarriage, haveChild } from '../engine/dynasty';
import { BUILDINGS, CIVILIZATIONS, GOVERNMENTS, RELIGIONS, RESEARCH_TREE } from '../data/factionsAndLore';
import { ChatMessage } from '../network/multiplayer';
import { MapLabelEditorPanel } from './MapLabelEditorPanel';
import { EditLabelTarget } from './WorldMapCanvas';
import { LabelCoord } from '../network/mapLabelsApi';
import { ArmyInspectorPanel } from './ArmyInspectorPanel';
import { ClashModePanel } from './ClashModePanel';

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
  gibraltar: 'Cebelitarık Boğazı',
  suez: 'Süveyş Kanalı',
  panama: 'Panama Kanalı',
};

export type HudTab =
  | 'economy'
  | 'politics'
  | 'military'
  | 'diplomacy'
  | 'construction'
  | 'research'
  | 'dynasty'
  | 'intrigue'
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
  externalToast?: { msg: string; seq: number } | null;
  diplomacyCountryTarget?: { id: string; seq: number } | null;
  chatMessages: ChatMessage[];
  onSetTab: (t: HudTab) => void;
  onSetMapMode: (m: MapMode) => void;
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
}

const TUTORIAL_STEPS = [
  '1/18 Hoş Geldiniz! Yukarıda Hazinenizi, Gizli Kasanızı ve Küresel Sıralamanızı (#) görebilirsiniz.',
  '2/18 Sağ üstten oyun hızını (10sn / 5sn / 1sn) yönetebilir veya Space ile duraklatabilirsiniz.',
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
  '15/18 Boğazlar & Su Savaşları: Boğazlardan geçiş ücreti alın, baraj kapaklarıyla komşunuzu susuz bırakın.',
  '16/18 İnşaat & Asimilasyon (S): 12 farklı bina kurun, fethedilen şehirleri asimile edin.',
  '17/18 Araştırma (R) & Kişi: Bilimle lider puanlarınızı geliştirin, evlenin, varis yetiştirin ve kişisel ilişkiler kurun.',
  '18/18 İstihbarat & Entrika: Karalama, suikast veya gizli aşklarla siyaseti şekillendirin. İyi seferler!',
];

export const GameHUD: React.FC<Props> = ({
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
  externalToast,
  diplomacyCountryTarget,
  chatMessages,
  onSetTab,
  onSetMapMode,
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
}) => {
  const playerC = state.countries[state.playerCountryId];
  const leader = playerC ? state.characters[playerC.leaderId] : null;
  const selectedProv = selectedProvinceId !== null ? state.provinces[selectedProvinceId] : null;
  const [feedback, setFeedback] = useState<string | null>(null);
  const [advisorOpen, setAdvisorOpen] = useState(false);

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

  // Local UI form controls
  const [targetCountryId, setTargetCountryId] = useState('USA');
  const [tradeRes, setTradeRes] = useState<TradableResource>('oil');
  const [tradeBarter, setTradeBarter] = useState(false);
  const [tradeBlackMarket, setTradeBlackMarket] = useState(false);
  const [childName, setChildName] = useState('Şehzade Alp');
  const [childGender, setChildGender] = useState<'male' | 'female'>('male');
  const [childEdu, setChildEdu] = useState<'military' | 'economics' | 'religious' | 'spoiled'>('military');
  const [chatInput, setChatInput] = useState('');
  const [dipSearch, setDipSearch] = useState('');
  const [recruitBranch, setRecruitBranch] = useState<'land' | 'air' | 'navy'>('land');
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

  const mutate = (fn: (draft: GameState) => string | void) => {
    const draft = structuredClone(state);
    const msg = fn(draft);
    onUpdateState(draft);
    if (msg) notify(msg);
  };

  const budget = useMemo(
    () => (playerC ? computeMonthlyBudget(state, playerC) : { income: 0, expense: 0, net: 0, resProd: {}, oilNeed: 0, foodNeed: 0 }),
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
    () => (playerC ? getLivingFamilyCandidates(state, playerC.id) : []),
    [state, playerC]
  );

  const coupRisk = useMemo(
    () => (playerC ? computeInstabilityCoupRisk(state, playerC.id) : { instabilityScore: 0, dailyChance: 0, label: 'Düşük' }),
    [state, playerC]
  );

  const filteredDipCountries = useMemo(() => {
    const q = dipSearch.toLowerCase();
    return Object.values(state.countries)
      .filter((c) => c.id !== state.playerCountryId && !c.id.startsWith('REB_'))
      .filter((c) => !q || c.nameTR.toLowerCase().includes(q) || c.nameEN.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .sort((a, b) => a.globalRank - b.globalRank)
      .slice(0, 80);
  }, [state.countries, state.playerCountryId, dipSearch]);

  const activeOwnerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of Object.values(state.provinces)) ids.add(p.owner);
    return ids;
  }, [state.provinces]);

  const foreignTargetCountries = useMemo(
    () =>
      Object.values(state.countries)
        .filter((c) => c.id !== state.playerCountryId && activeOwnerIds.has(c.id) && !c.id.startsWith('REB_'))
        .sort((a, b) => a.globalRank - b.globalRank),
    [state.countries, state.playerCountryId, activeOwnerIds]
  );

  const foreignSponsoredFactions = useMemo(() => {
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
  }, [state.countries, state.playerCountryId, activeOwnerIds]);

  const sponsoredCivilWars = useMemo(
    () =>
      Object.values(state.wars).filter(
        (w) => w.isFactionCivilWar && w.sponsorCountryId === state.playerCountryId
      ),
    [state.wars, state.playerCountryId]
  );

  const myNavalWarnings = useMemo(
    () =>
      (state.navalWarnings || []).filter(
        (w) => w.trespasserCountryId === state.playerCountryId || w.ownerCountryId === state.playerCountryId
      ),
    [state.navalWarnings, state.playerCountryId]
  );

  const playerFirstCoastalProv = useMemo(
    () =>
      Object.values(state.provinces).find(
        (p) => p.owner === state.playerCountryId && isCoastalWatersProvince(p)
      ) || null,
    [state.provinces, state.playerCountryId]
  );

  const statsCountry = selectedProv
    ? state.countries[selectedProv.owner] || playerC
    : selectedCountryId
    ? state.countries[selectedCountryId] || playerC
    : playerC;
  const statsCountryProvs = useMemo(() => {
    if (!statsCountry) return [];
    const list = Object.values(state.provinces).filter((p) => p.owner === statsCountry.id);
    const q = provSearch.trim().toLowerCase();
    const filtered = q
      ? list.filter((p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q))
      : list;
    return filtered.sort((a, b) => {
      if (provSortBy === 'population') return b.population - a.population;
      if (provSortBy === 'tax') return b.taxIncome - a.taxIncome;
      if (provSortBy === 'loyalty') return b.loyalty - a.loyalty;
      return a.name.localeCompare(b.name, 'tr');
    });
  }, [state.provinces, statsCountry, provSearch, provSortBy]);

  const countryProvTotals = useMemo(() => {
    if (!statsCountry) return { count: 0, pop: 0, tax: 0, avgLoyalty: 0, mountains: 0, coast: 0 };
    const all = Object.values(state.provinces).filter((p) => p.owner === statsCountry.id);
    const count = all.length;
    const pop = all.reduce((s, p) => s + p.population, 0);
    const tax = all.reduce((s, p) => s + p.taxIncome, 0);
    const avgLoyalty = count > 0 ? Math.round(all.reduce((s, p) => s + p.loyalty, 0) / count) : 0;
    const mountains = all.filter((p) => p.terrain === 'mountain').length;
    const coast = all.filter((p) => p.terrain === 'coastal').length;
    return { count, pop, tax, avgLoyalty, mountains, coast };
  }, [state.provinces, statsCountry]);

  if (!playerC) return null;

  const targetC = state.countries[targetCountryId] || filteredDipCountries[0];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
      {/* TOP BAR */}
      <header className="pointer-events-auto bg-slate-950/95 border-b border-slate-800 px-3 py-2 flex items-center justify-between gap-3">
        {/* Identity + Rank */}
        <div className="flex items-center gap-2.5 min-w-0">
          {leader && <PortraitAvatar character={leader} size={38} />}
          <div className="leading-tight truncate">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm text-amber-400 truncate">{playerC.nameTR}</span>
              <span className="text-[11px] font-mono-num text-slate-400">#{playerC.globalRank}</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {leader?.name} · {playerC.regentId ? 'Naip Konseyi' : playerC.partyName}
            </div>
          </div>
        </div>

        {/* Treasury, Secret Vault & Resources */}
        <div className="hidden xl:flex items-center gap-4 text-xs font-mono-num">
          <div>
            <span className="text-slate-400 mr-1">Hazine:</span>
            <span className="text-emerald-400 font-semibold">
              {playerC.economy.treasury.toLocaleString()} {playerC.currencyCode}
            </span>
            <span className={`ml-1 text-[11px] ${budget.net >= 0 ? 'text-emerald-500' : 'text-rose-400'}`}>
              ({budget.net >= 0 ? '+' : ''}{budget.net})
            </span>
            <div className="text-[10px] text-slate-500">1 USD = {playerC.usdRate} {playerC.currencyCode}</div>
          </div>

          <div>
            <span className="text-slate-400 mr-1">Gizli Kasa:</span>
            <span className="text-amber-400 font-semibold">{playerC.economy.secretTreasury.toLocaleString()}</span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-300 border-l border-slate-800 pl-3">
            <span>Petrol: <b className={playerC.economy.resources.oil <= 0 ? 'text-rose-400' : 'text-slate-100'}>{playerC.economy.resources.oil}</b></span>
            <span>Altın: <b>{playerC.economy.resources.gold}</b></span>
            <span>Gıda: <b className={playerC.economy.resources.food <= 0 ? 'text-rose-400' : 'text-emerald-300'}>{playerC.economy.resources.food}</b></span>
            <span>Meşruiyet: <b className={playerC.legitimacy < 32 ? 'text-rose-400' : 'text-sky-300'}>{Math.round(playerC.legitimacy)}%</b></span>
            <span>Refah: <b className="text-amber-300">{Math.round(playerC.stability)}%</b></span>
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
              <span>Çatışma Modu ({activeBattlesList.length})</span>
            </button>
          )}
          {myWars.length > 0 && (
            <button
              onClick={() => onOpenWarScreen(myWars[0].id)}
              title="Aktif Savaşlar & Cephe Ekranı"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-950/90 border border-rose-500/70 text-[11px] text-rose-100 hover:bg-rose-900 font-semibold"
            >
              <Swords className="w-3.5 h-3.5 text-rose-400" />
              <span>Savaş ({myWars.length})</span>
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
            <button onClick={() => onSetSpeed(0)} title="Duraklat (Space)" className={`p-1.5 ${state.speed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}>
              <Pause className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onSetSpeed(1)} title="1x (10sn/gün)" className={`px-2 py-1 text-[11px] font-mono-num ${state.speed === 1 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}>
              1x
            </button>
            <button onClick={() => onSetSpeed(2)} title="2x (5sn/gün)" className={`px-2 py-1 text-[11px] font-mono-num ${state.speed === 2 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}>
              2x
            </button>
            <button onClick={() => onSetSpeed(3)} title="3x (1sn/gün)" className={`px-1.5 py-1 text-[11px] font-mono-num flex items-center ${state.speed === 3 ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}>
              <FastForward className="w-3 h-3 mr-0.5" />3x
            </button>
          </div>

          <button onClick={onSaveGame} title="Kaydet" className="p-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-400 hover:bg-slate-800">
            <Save className="w-4 h-4" />
          </button>
          {onOpenNewspaper && (
            <button
              onClick={onOpenNewspaper}
              title="Dünya Postası Gazetesi"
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
          <button onClick={onOpenChronicle} title="Tarih Defteri" className="p-1.5 rounded bg-slate-900 border border-slate-700 text-amber-400 hover:bg-slate-800">
            <ScrollText className="w-4 h-4" />
          </button>
          <button onClick={onOpenGuide} title="Kılavuz & Sözlük (?)" className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800">
            <HelpCircle className="w-4 h-4" />
          </button>
          <button onClick={onExitToMenu} title="Ana Menü" className="p-1.5 rounded bg-slate-900 border border-slate-700 text-rose-400 hover:bg-slate-800">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tutorial Step Banner (18 steps) */}
      {state.tutorialStep >= 0 && state.tutorialStep < TUTORIAL_STEPS.length && (
        <div className="pointer-events-auto mx-auto mt-2 bg-slate-950/95 border border-amber-500/60 rounded-lg px-4 py-2 flex items-center gap-3 text-xs shadow-xl max-w-2xl">
          <span className="text-amber-300 font-medium">{TUTORIAL_STEPS[state.tutorialStep]}</span>
          <button
            onClick={() =>
              mutate((d) => {
                d.tutorialStep = d.tutorialStep + 1 >= TUTORIAL_STEPS.length ? -1 : d.tutorialStep + 1;
              })
            }
            className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-semibold shrink-0"
          >
            {state.tutorialStep === 17 ? 'Bitir' : 'İleri'}
          </button>
          <button
            onClick={() =>
              mutate((d) => {
                d.tutorialStep = -1;
              })
            }
            className="text-slate-400 hover:text-white shrink-0"
          >
            Geç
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
          <nav className="bg-slate-950/95 border border-slate-800 rounded-lg p-1.5 flex flex-col gap-1">
            {[
              { id: 'economy', icon: Coins, label: 'Ekonomi (E)' },
              { id: 'politics', icon: Landmark, label: 'Siyaset (H)' },
              { id: 'military', icon: Swords, label: 'Ordu (Q)' },
              { id: 'diplomacy', icon: Globe, label: 'Diplomasi (D)' },
              { id: 'construction', icon: Hammer, label: 'İnşaat (S)' },
              { id: 'research', icon: FlaskConical, label: 'Bilim (R)' },
              { id: 'dynasty', icon: Crown, label: 'Kişi' },
              { id: 'intrigue', icon: EyeOff, label: 'Entrika' },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSetTab(active ? null : (item.id as HudTab))}
                  title={item.label}
                  className={`p-2.5 rounded flex items-center justify-center transition ${
                    active ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
            <div className="border-t border-slate-800 my-0.5" />
            <button
              onClick={() => {
                const opening = !(provStatsPanelOpen || selectedProv !== null);
                if (opening) {
                  setProvStatsPanelOpen(true);
                  if (!selectedProv) setProvInspectorTab('list');
                } else {
                  setProvStatsPanelOpen(false);
                  onSelectProvince(null);
                }
              }}
              title="İl & Eyalet İstatistikleri"
              className={`p-2.5 rounded flex items-center justify-center transition ${
                provStatsPanelOpen || selectedProv ? 'bg-sky-500 text-slate-950' : 'text-sky-300 hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleLabelEditor}
              title="Harita Etiket Düzenleyici"
              className={`p-2.5 rounded flex items-center justify-center transition ${
                labelEditorOpen ? 'bg-amber-500 text-slate-950' : 'text-amber-300 hover:bg-slate-800'
              }`}
            >
              <Move className="w-4 h-4" />
            </button>
          </nav>

          {/* Active Management Drawer */}
          {activeTab && (
            <aside className="w-[380px] max-w-[85vw] max-h-full overflow-y-auto bg-slate-950/95 border border-slate-800 rounded-lg p-4 space-y-3 text-xs shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider">
                  {activeTab === 'economy' && 'Ekonomi & Hazine'}
                  {activeTab === 'politics' && 'Siyaset, Örgütler & Kabine'}
                  {activeTab === 'military' && 'Ordu & Cephe Komutanlığı'}
                  {activeTab === 'diplomacy' && 'Dışişleri, Boğazlar & Su Savaşları'}
                  {activeTab === 'construction' && 'Şehir İnşaat & Dönüşüm'}
                  {activeTab === 'research' && 'Bilim & Lider Gelişimi'}
                  {activeTab === 'dynasty' && 'Kişi, Evlilik & Varisler'}
                  {activeTab === 'intrigue' && 'İstihbarat & Gizli Operasyonlar'}
                </h3>
                <button onClick={() => onSetTab(null)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* ECONOMY TAB */}
              {activeTab === 'economy' && (
                <div className="space-y-3">
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1 font-mono-num">
                    <div className="flex justify-between"><span>Gelir / Gider:</span><span className="text-emerald-400">+{budget.income} / -{budget.expense}</span></div>
                    <div className="flex justify-between"><span>Enflasyon / Faiz:</span><span className="text-amber-300">%{playerC.economy.inflation} / %{playerC.economy.interestRate}</span></div>
                    <div className="flex justify-between"><span>Devlet Borcu:</span><span className="text-rose-400">{playerC.economy.debt.toLocaleString()} {playerC.currencyCode}</span></div>
                  </div>

                  {/* Ask Economic Advisor */}
                  <div className="space-y-2">
                    <button
                      onClick={() => setAdvisorOpen(!advisorOpen)}
                      className="w-full py-2 rounded bg-blue-600/20 border border-blue-500/40 text-blue-200 font-semibold hover:bg-blue-600/30"
                    >
                      Danışmana Sor
                    </button>
                    {advisor && (
                      <div className="p-3 rounded bg-slate-900 border border-slate-700 space-y-2">
                        <div className={advisor.statusColor === 'rose' ? 'text-rose-400 font-semibold' : advisor.statusColor === 'amber' ? 'text-amber-300 font-semibold' : 'text-emerald-400 font-semibold'}>
                          {advisor.headline}
                        </div>
                        {advisor.recommendations.map((rec) => (
                          <button
                            key={rec.id}
                            onClick={() =>
                              mutate((d) => {
                                rec.apply(d);
                                return `Uygulandı: ${rec.label}`;
                              })
                            }
                            className="w-full text-left p-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800"
                          >
                            <div className="text-slate-100 font-medium">{rec.label}</div>
                            <div className="text-[11px] text-emerald-400">{rec.impact}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tax & Interest */}
                  <div className="space-y-2">
                    <label className="flex justify-between text-slate-300">
                      <span>Vergi Oranı</span><span className="font-mono-num">%{playerC.economy.taxRate}</span>
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={55}
                      disabled={playerC.isOppositionMode}
                      value={playerC.economy.taxRate}
                      onChange={(e) => mutate((d) => { d.countries[playerC.id].economy.taxRate = Number(e.target.value); })}
                      className="w-full accent-amber-500"
                    />
                    <label className="flex justify-between text-slate-300">
                      <span>Politika Faizi</span><span className="font-mono-num">%{playerC.economy.interestRate}</span>
                    </label>
                    <input
                      type="range"
                      min={2}
                      max={40}
                      step={0.5}
                      disabled={playerC.isOppositionMode}
                      value={playerC.economy.interestRate}
                      onChange={(e) => mutate((d) => { d.countries[playerC.id].economy.interestRate = Number(e.target.value); })}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  {/* 5 Spending Sliders */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-800">
                    {(['military', 'welfare', 'research', 'intel', 'media'] as const).map((sk) => (
                      <div key={sk}>
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span>{sk === 'military' ? 'Savunma' : sk === 'welfare' ? 'Halk Refahı' : sk === 'research' ? 'Bilim & Ar-Ge' : sk === 'intel' ? 'İstihbarat' : 'Medya'}</span>
                          <span className="font-mono-num">%{playerC.economy.spending[sk]}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={playerC.economy.spending[sk]}
                          onChange={(e) => mutate((d) => { d.countries[playerC.id].economy.spending[sk] = Number(e.target.value); })}
                          className="w-full accent-blue-500"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Treasury Actions (Personal Wealth Diversion moved to Kişi tab) */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1 text-[11px]">
                    <button onClick={() => mutate((d) => printUnbackedMoney(d, playerC.id, 12000).msg)} className="p-2 rounded bg-rose-500/15 border border-rose-500/40 text-rose-200 hover:bg-rose-500/25">
                      Para Bas (+12K)
                    </button>
                    <button onClick={() => mutate((d) => { takeLoan(d, playerC.id, 10000); return '10.000 Dış Borç Alındı.'; })} className="p-2 rounded bg-slate-900 border border-slate-700 hover:bg-slate-800">
                      Kredi (+10K)
                    </button>
                    <button onClick={() => mutate((d) => { repayDebt(d, playerC.id, 10000); return 'Borç Ödemesi Yapıldı.'; })} className="p-2 rounded bg-slate-900 border border-slate-700 hover:bg-slate-800">
                      Borç Öde (10K)
                    </button>
                  </div>

                  {/* Trade & Black Market Contract */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                    <div className="font-semibold text-slate-300">Ticaret / Takas / Karaborsa (2 Yıllık)</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select value={targetCountryId} onChange={(e) => setTargetCountryId(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
                        {filteredDipCountries.slice(0, 40).map((c) => <option key={c.id} value={c.id}>{c.nameTR}</option>)}
                      </select>
                      <select value={tradeRes} onChange={(e) => setTradeRes(e.target.value as TradableResource)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
                        {['oil', 'food', 'gold', 'silver', 'iron', 'uranium', 'lithium'].map((r) => <option key={r} value={r}>{r.toUpperCase()}</option>)}
                      </select>
                    </div>
                    <div className="flex gap-3 text-[11px]">
                      <label className="flex items-center gap-1"><input type="checkbox" checked={tradeBarter} onChange={(e) => setTradeBarter(e.target.checked)} /> Gıda Takası</label>
                      <label className="flex items-center gap-1"><input type="checkbox" checked={tradeBlackMarket} onChange={(e) => setTradeBlackMarket(e.target.checked)} /> Karaborsa</label>
                    </div>
                    <button
                      onClick={() => mutate((d) => createTradeContract(d, targetCountryId, playerC.id, tradeRes, 15, 2, tradeBarter, 'food', 20, tradeBlackMarket).msg)}
                      className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      İthalat Sözleşmesi İmzala
                    </button>
                  </div>
                </div>
              )}

              {/* POLITICS TAB */}
              {activeTab === 'politics' && (
                <div className="space-y-3">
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

                  {/* Exile Mode */}
                  {playerC.isExileMode && (
                    <div className="p-3 rounded bg-indigo-950/60 border border-indigo-500/60 space-y-2">
                      <div className="font-bold text-indigo-300">SÜRGÜN HÜKÜMETİ ({state.countries[playerC.exileHostId || '']?.nameTR})</div>
                      <button onClick={() => mutate((d) => exileAction(d, playerC.id, 'sleeper_cell').msg)} className="w-full py-1.5 rounded bg-slate-800 border border-slate-700">
                        Uyuyan Hücrelerle Sabotaj (3.000 Gizli Kasa)
                      </button>
                      <button onClick={() => mutate((d) => exileAction(d, playerC.id, 'return_invasion').msg)} className="w-full py-1.5 rounded bg-emerald-600 text-white font-semibold">
                        Anavatana Dönüş Çıkarması (12.000 Gizli Kasa)
                      </button>
                    </div>
                  )}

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
                      const targetFacCid = newFacTargetCountryId || playerC.id;
                      const targetFacC = state.countries[targetFacCid] || playerC;
                      const isForeignFac = targetFacCid !== playerC.id;
                      const facCost = isForeignFac ? 3500 : 2000;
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
                                value={newFacCivId || targetFacC.civilizationId}
                                onChange={(e) => setNewFacCivId(e.target.value)}
                                className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                              >
                                {CIVILIZATIONS.map((cv) => (
                                  <option key={cv.id} value={cv.id}>
                                    {cv.nameTR}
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
                      const facCiv = CIVILIZATIONS.find((x) => x.id === (f.civilizationId || playerC.civilizationId));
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
                                      value={reassignCivId || playerC.civilizationId}
                                      onChange={(e) => setReassignCivId(e.target.value)}
                                      className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-slate-200"
                                    >
                                      {CIVILIZATIONS.map((cv) => (
                                        <option key={cv.id} value={cv.id}>
                                          {cv.nameTR}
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
                              Silahlandır (2.500)
                            </button>
                            <button
                              type="button"
                              onClick={() => mutate((d) => launchForeignFactionCivilWar(d, playerC.id, fc.id, ff.id).msg)}
                              className="flex-1 py-1 px-2 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold whitespace-nowrap shrink-0"
                            >
                              İç Savaş Başlat (4.000)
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

                  {/* Political Parties & Lawfare */}
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-300">Siyasi Partiler</div>
                    {playerC.parties.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800">
                        <div className="min-w-0">
                          <div className={`truncate ${p.isBanned ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                            {p.name} ({p.popularity}%)
                          </div>
                          {p.leaderName && (
                            <div className="text-[10px] text-slate-400 truncate">
                              Lider: <span className="text-slate-300">{p.leaderName}</span>
                              {p.isRuling ? <span className="ml-1.5 text-amber-400">· İktidar</span> : null}
                            </div>
                          )}
                        </div>
                        {!p.isRuling && !p.isBanned && (
                          <button onClick={() => mutate((d) => banPoliticalParty(d, playerC.id, p.id).msg)} className="text-[11px] text-rose-400 hover:underline shrink-0">
                            Kapat (Lawfare)
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* MILITARY TAB */}
              {activeTab === 'military' && (
                <div className="space-y-3">
                  {/* Mobilization */}
                  <div className="grid grid-cols-3 gap-1">
                    {(['none', 'partial', 'general'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => mutate((d) => { setMobilization(d, playerC.id, m); return `Seferberlik: ${m}`; })}
                        className={`py-1.5 rounded border text-[11px] font-semibold ${
                          playerC.mobilization === m ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        {m === 'none' ? 'Barış Düzeni' : m === 'partial' ? 'Kısmi Seferberlik' : 'Genel Seferberlik'}
                      </button>
                    ))}
                  </div>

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
                    const coastalTargetPid =
                      selectedProv?.owner === playerC.id && isCoastalWatersProvince(selectedProv)
                        ? selectedProv.id
                        : playerFirstCoastalProv?.id;
                    const landTargetPid = selectedProv?.owner === playerC.id ? selectedProv.id : capitalProv?.id;
                    const airTargetProv =
                      selectedProv?.owner === playerC.id && ((selectedProv.buildings.airbase || 0) > 0 || selectedProv.isCapital)
                        ? selectedProv
                        : playerAirbases[0] || capitalProv;

                    const branchUnits = (Object.keys(UNIT_COSTS) as UnitType[]).filter(
                      (u) => UNIT_COSTS[u].category === recruitBranch
                    );

                    const freeAirTransports = myArmies.filter((a) => isAirTransportUnit(a.unitType));
                    const selectedLandArmy = selectedArmyIds
                      .map((id) => state.armies[id])
                      .find((a) => a && a.ownerId === playerC.id && UNIT_COSTS[a.unitType]?.category === 'land');

                    return (
                      <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-200 truncate">
                            Birlik Kur ({recruitBranch === 'navy'
                              ? coastalTargetPid !== undefined
                                ? state.provinces[coastalTargetPid]?.name
                                : 'Kıyı Yok'
                              : recruitBranch === 'air'
                                ? airTargetProv?.name || playerC.capital
                                : landTargetPid !== undefined
                                  ? state.provinces[landTargetPid]?.name
                                  : playerC.capital})
                          </span>
                          <span className="text-[10px] font-mono-num text-cyan-300 whitespace-nowrap shrink-0">
                            Deniz Nakliye: {navalCapUsed.toLocaleString('tr-TR')} / {navalCapTotal.toLocaleString('tr-TR')}
                          </span>
                        </div>

                        {/* Branch Tabs */}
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
                          <div className="text-[10px] text-cyan-300/90">
                            Deniz taşıma gemileri filo birleşmeden tüm orduların kıtalararası geçişini sağlar.
                          </div>
                        )}

                        {/* Branch Unit Cards */}
                        <div className="space-y-1">
                          {branchUnits.map((uType) => {
                            const spec = UNIT_COSTS[uType];
                            const targetPid =
                              recruitBranch === 'navy'
                                ? coastalTargetPid
                                : recruitBranch === 'air'
                                  ? airTargetProv?.id
                                  : landTargetPid;
                            const needsDedicatedAirbase =
                              (uType === 'bomber' || uType === 'air_transport_heavy') &&
                              !(targetPid !== undefined && (state.provinces[targetPid]?.buildings.airbase || 0) > 0);
                            return (
                              <button
                                key={uType}
                                disabled={targetPid === undefined || needsDedicatedAirbase}
                                onClick={() => {
                                  if (targetPid !== undefined) {
                                    mutate((d) => recruitUnit(d, playerC.id, targetPid, uType).msg);
                                  }
                                }}
                                className="w-full p-2 rounded bg-slate-950 hover:bg-slate-800 disabled:opacity-45 border border-slate-800 text-left flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-slate-100 font-semibold flex items-center gap-1.5">
                                    {recruitBranch === 'navy' ? (
                                      <Anchor className="w-3 h-3 text-cyan-400 shrink-0" />
                                    ) : recruitBranch === 'air' ? (
                                      <Plane className="w-3 h-3 text-sky-400 shrink-0" />
                                    ) : (
                                      <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                                    )}
                                    <span className="truncate">{spec.nameTR}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                    {spec.descTR}
                                  </div>
                                  <div className="text-[10px] text-slate-300 font-mono-num mt-0.5">
                                    {(spec.manpower / 1000).toFixed(1)}K Asker · Güç {spec.power}x
                                    {spec.navalTransportCapacity ? ` · +${(spec.navalTransportCapacity / 1000).toFixed(0)}K Deniz Kap.` : ''}
                                    {spec.airTransportCapacity ? ` · +${(spec.airTransportCapacity / 1000).toFixed(0)}K Hava Kap.` : ''}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-[11px] text-amber-400 font-mono-num font-bold">
                                    {spec.cost.toLocaleString()} {playerC.currencyCode}
                                  </div>
                                  {recruitBranch === 'navy' && targetPid === undefined && (
                                    <div className="text-[9px] text-rose-400">Kıyı Gerekli</div>
                                  )}
                                  {needsDedicatedAirbase && (
                                    <div className="text-[9px] text-rose-400">Hava Üssü Şart</div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>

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

                  {/* Active Armies */}
                  <div className="space-y-1.5">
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
                            Cepheye Sevk Et
                          </button>
                        )}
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
                            Seçilileri Birleştir
                          </button>
                        )}
                        <button
                          onClick={() => onSelectArmies([])}
                          className="ml-auto px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                        >
                          Temizle
                        </button>
                      </div>
                    )}

                    {myArmies.map((a: ArmyUnit) => {
                      const isSel = selectedArmyIds.includes(a.id);
                      const destId = a.destinationProvinceId || a.targetProvinceId;
                      const destName = destId ? state.provinces[destId]?.name : null;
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
                          className={`p-2 rounded border cursor-pointer transition flex items-center justify-between gap-2 ${
                            isSel
                              ? 'bg-amber-500/15 border-amber-400'
                              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-100 truncate">{a.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono-num truncate">
                              {state.provinces[a.provinceId]?.name} · {(a.manpower / 1000).toFixed(1)}K · Moral %{Math.round(a.morale)} · Teçh %{Math.round(a.equipment ?? 100)}
                            </div>
                            {destName && (
                              <div className="text-[10px] text-amber-300 truncate">
                                → {destName} (%{Math.round(a.moveProgress)})
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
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
                      );
                    })}
                  </div>
                </div>
              )}

              {/* DIPLOMACY TAB */}
              {activeTab === 'diplomacy' && (
                <div className="space-y-3">
                  <input
                    value={dipSearch}
                    onChange={(e) => setDipSearch(e.target.value)}
                    placeholder="Ülke ara..."
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                  <select
                    value={targetC?.id || ''}
                    onChange={(e) => setTargetCountryId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-2"
                  >
                    {filteredDipCountries.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.globalRank} {c.nameTR} ({c.id})
                      </option>
                    ))}
                  </select>

                  {targetC && (() => {
                    const activeWarWithTarget = Object.values(state.wars).find(
                      (w) =>
                        (w.attackers.includes(playerC.id) && w.defenders.includes(targetC.id)) ||
                        (w.defenders.includes(playerC.id) && w.attackers.includes(targetC.id))
                    );
                    return (
                      <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex justify-between font-semibold">
                          <span className="text-amber-300">{targetC.nameTR}</span>
                          <span className="font-mono-num">
                            İlişki: {playerC.relations[targetC.id]?.score || 0} · Sıra #{targetC.globalRank}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                          <div className="min-w-0 flex flex-wrap gap-x-2">
                            <span className="truncate">
                              Lider: <span className="text-slate-200">{state.characters[targetC.leaderId]?.name || targetC.parties[0]?.leaderName}</span>
                            </span>
                            <span className="truncate">
                              İktidar: <span className="text-slate-200">{targetC.partyName}</span>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenFamilyTree(targetC.id)}
                            className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <GitFork className="w-3 h-3" />
                            Soy Ağacı
                          </button>
                        </div>
                        {targetC.parties.length > 0 && (
                          <div className="space-y-1 py-0.5">
                            {targetC.parties.slice(0, 4).map((p) => (
                              <div key={p.id} className="flex items-center justify-between gap-2 text-[10px] px-2 py-1 rounded bg-slate-950/70 border border-slate-800/80">
                                <span className={`truncate ${p.isRuling ? 'text-amber-300 font-medium' : 'text-slate-300'}`}>
                                  {p.name}
                                </span>
                                <span className="text-slate-400 shrink-0 truncate max-w-[44%]">
                                  {p.leaderName ? `${p.leaderName} · ` : ''}%{p.popularity}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          {(() => {
                            const isImproving = Boolean(playerC.activeEnvoyTargets?.includes(targetC.id));
                            return (
                              <button
                                onClick={() => mutate((d) => toggleRelationImprovement(d, playerC.id, targetC.id).msg)}
                                className={`p-1.5 rounded font-medium ${
                                  isImproving
                                    ? 'bg-emerald-700/80 hover:bg-emerald-600 text-white border border-emerald-400/50'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                }`}
                              >
                                {isImproving ? 'İlişki Geliştirme Aktif (Durdur)' : 'İlişki Geliştirmeyi Başlat'}
                              </button>
                            );
                          })()}
                          <button onClick={() => mutate((d) => sendDiplomaticEnvoy(d, playerC.id, targetC.id, 'nap').msg)} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700">Saldırmazlık Paktı</button>
                          <button onClick={() => mutate((d) => sendDiplomaticEnvoy(d, playerC.id, targetC.id, 'alliance').msg)} className="p-1.5 rounded bg-emerald-800/60 hover:bg-emerald-700">Askeri İttifak</button>
                          <button onClick={() => mutate((d) => sendDiplomaticEnvoy(d, playerC.id, targetC.id, 'military_access').msg)} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700">Askeri Geçiş İzni</button>
                          <button onClick={() => mutate((d) => sendDiplomaticEnvoy(d, playerC.id, targetC.id, 'sanction').msg)} className="p-1.5 rounded bg-amber-900/50 hover:bg-amber-800">Ekonomik Yaptırım</button>
                          <button onClick={() => mutate((d) => sendDiplomaticEnvoy(d, playerC.id, targetC.id, 'casus_belli').msg)} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700">Savaş Sebebi Üret</button>
                          <button onClick={() => mutate((d) => sendUltimatum(d, playerC.id, targetC.id, 'tribute').msg)} className="p-1.5 rounded bg-orange-900/60 hover:bg-orange-800">Ültimatom Çek</button>
                          {activeWarWithTarget ? (
                            <button
                              onClick={() => onOpenPeace(activeWarWithTarget.id)}
                              className="p-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
                            >
                              Barış Teklifi Gönder
                            </button>
                          ) : (
                            <button
                              onClick={() => onRequestDeclareWar(targetC.id)}
                              className="p-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold"
                            >
                              SAVAŞ İLAN ET
                            </button>
                          )}
                        </div>

                        {activeWarWithTarget && (
                          <button
                            onClick={() => onOpenWarScreen(activeWarWithTarget.id)}
                            className="w-full py-1.5 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold"
                          >
                            Savaş Ekranı (Skor: {activeWarWithTarget.warScore > 0 ? `+${activeWarWithTarget.warScore}` : activeWarWithTarget.warScore})
                          </button>
                        )}

                        <button
                          onClick={() => mutate((d) => attemptForeignCoup(d, playerC.id, targetC.id, 8000).msg)}
                          className="w-full py-2 rounded bg-purple-700/70 hover:bg-purple-600 text-white font-semibold"
                        >
                          Dış Darbe Tezgahla (8.000){targetC.globalRank <= 15 ? ' · Süper Güç Kalkanı!' : ''}
                        </button>
                      </div>
                    );
                  })()}

                  {/* Coalitions Management */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-300">Koalisyonlar ({(state.coalitions || []).length})</span>
                      {targetC && (
                        <span className="text-[10px] text-slate-400 truncate">Hedef: {targetC.nameTR}</span>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        value={coalitionNameInput}
                        onChange={(e) => setCoalitionNameInput(e.target.value)}
                        placeholder={targetC ? `${targetC.nameTR} Karşıtı Koalisyon` : 'Koalisyon Adı'}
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
                        className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                      >
                        Koalisyon Kur
                      </button>
                    </div>

                    {(state.coalitions || []).length === 0 ? (
                      <div className="text-[10px] text-slate-500">
                        Henüz aktif koalisyon yok. Seçili hedef devlete karşı koalisyon kurup müttefik davet edebilirsiniz.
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
                                    Hedef: <span className="text-rose-300">{targetCoalC?.nameTR || coal.targetCountryId}</span> · {coal.memberIds.length} Üye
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
                                    Katıl
                                  </button>
                                )}
                                {canInvite && targetC && (
                                  <button
                                    type="button"
                                    onClick={() => mutate((d) => inviteToCoalition(d, playerC.id, targetC.id, coal.id).msg)}
                                    className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold whitespace-nowrap shrink-0"
                                  >
                                    {targetC.nameTR} Davet Et
                                  </button>
                                )}
                                {isLeader && (
                                  <button
                                    type="button"
                                    onClick={() => mutate((d) => launchCoalitionWar(d, playerC.id, coal.id).msg)}
                                    className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold whitespace-nowrap shrink-0"
                                  >
                                    Koalisyon Savaşı Başlat
                                  </button>
                                )}
                                {isMember && (
                                  <button
                                    type="button"
                                    onClick={() => mutate((d) => leaveCoalition(d, playerC.id, coal.id).msg)}
                                    className="ml-auto px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 whitespace-nowrap shrink-0"
                                  >
                                    Ayrıl
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Straits & Water Wars */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                    <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                      <Anchor className="w-3.5 h-3.5" />
                      Stratejik Boğazlar & <Droplets className="w-3.5 h-3.5" /> Su Savaşları
                    </div>
                    <div className="flex gap-1.5">
                      {[1, 2, 3.5].map((m) => (
                        <button
                          key={m}
                          onClick={() => mutate((d) => setStraitsToll(d, playerC.id, m).msg)}
                          className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 font-mono-num"
                        >
                          Boğaz {m}x
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => mutate((d) => toggleDamCutoff(d, playerC.id).msg)}
                      className={`w-full py-1.5 rounded font-semibold ${playerC.damCutoffActive ? 'bg-rose-600 text-white' : 'bg-cyan-700/60 text-cyan-100'}`}
                    >
                      {playerC.damCutoffActive ? 'Barajları Yeniden Aç' : 'Nehir Barajını Kapat (Su Savaşı)'}
                    </button>
                  </div>

                  <button onClick={onOpenEditor} className="w-full py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white">
                    Senaryo & Olay Editörünü Aç
                  </button>
                </div>
              )}

              {/* CONSTRUCTION TAB */}
              {activeTab === 'construction' && (
                <div className="space-y-2">
                  <div className="text-slate-400">
                    Hedef İl: <strong className="text-amber-300">{selectedProv?.owner === playerC.id ? selectedProv.name : 'Haritadan kendi ilinizi seçin'}</strong>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {BUILDINGS.map((b) => {
                      const curLvl = selectedProv?.owner === playerC.id ? selectedProv.buildings[b.id as BuildingType] || 0 : 0;
                      return (
                        <button
                          key={b.id}
                          disabled={!selectedProv || selectedProv.owner !== playerC.id}
                          onClick={() =>
                            selectedProv &&
                            mutate((d) => constructBuilding(d, playerC.id, selectedProv.id, b.id as BuildingType).msg)
                          }
                          className="p-2 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-45 border border-slate-800 text-left flex justify-between items-center gap-2"
                        >
                          <div>
                            <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                              <span>{b.nameTR}</span>
                              {curLvl > 0 && (
                                <span className="text-[10px] font-mono-num text-emerald-400">Sv.{curLvl}</span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400">{b.descTR}</div>
                          </div>
                          <span className="font-mono-num text-amber-400 shrink-0">{b.costTreasury.toLocaleString()}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* RESEARCH TAB */}
              {activeTab === 'research' && (
                <div className="space-y-2">
                  <div className="text-slate-400 font-mono-num">Araştırma Puanı: {playerC.researchPoints}</div>
                  {RESEARCH_TREE.map((node) => {
                    const done = playerC.completedTechs.includes(node.id);
                    const active = playerC.activeTechId === node.id;
                    return (
                      <button
                        key={node.id}
                        disabled={done}
                        onClick={() =>
                          mutate((d) => {
                            d.countries[playerC.id].activeTechId = node.id;
                            return `Araştırma başladı: ${node.nameTR}`;
                          })
                        }
                        className={`w-full p-2.5 rounded border text-left ${
                          done ? 'bg-emerald-950/40 border-emerald-700 text-emerald-300' : active ? 'bg-amber-500/15 border-amber-500' : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex justify-between font-semibold">
                          <span>{node.nameTR}</span>
                          <span className="font-mono-num">{done ? 'TAMAM' : active ? `${playerC.techProgress}/${node.cost}` : `${node.cost} RP`}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{node.descTR}</div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* PERSON / KİŞİ, EVLİLİK & VARİSLER TAB */}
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

                return (
                  <div className="space-y-3">
                    {leader && (
                      <div className="p-3 rounded bg-slate-900 border border-slate-800 flex items-center gap-3">
                        <PortraitAvatar character={leader} size={60} />
                        <div className="min-w-0">
                          <div className="font-semibold text-amber-300 truncate">{leader.name} ({leader.age} yaş)</div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            Yön {leader.stats.management} · İda {leader.stats.admin} · Ask {leader.stats.military} · Fin {leader.stats.finance} · Dip {leader.stats.diplomacy} · Kur {leader.stats.intrigue}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Personal Wealth & Resource Diversion (Money / Oil / Food with 20% threshold) */}
                    <div className="p-2.5 rounded bg-slate-900 border border-amber-500/35 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-300">Kişisel Servet & Kaynak Aktarımı</span>
                        <span className="text-[10px] text-slate-400 font-mono-num">Güvenli Sınır: %20/yıl</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-num">
                        <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                          <div className="text-slate-400">Kişisel Para</div>
                          <div className="text-amber-300 font-bold">{playerC.economy.secretTreasury.toLocaleString('tr-TR')}</div>
                          <div className="text-[9px] text-slate-500">{playerC.economy.annualDiverted}/{caps.moneyCap}</div>
                        </div>
                        <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                          <div className="text-slate-400">Kişisel Petrol</div>
                          <div className="text-sky-300 font-bold">{(playerC.economy.secretOil || 0).toLocaleString('tr-TR')}</div>
                          <div className="text-[9px] text-slate-500">{playerC.economy.annualDivertedOil || 0}/{caps.oilCap}</div>
                        </div>
                        <div className="p-1.5 rounded bg-slate-950 border border-slate-800">
                          <div className="text-slate-400">Kişisel Gıda</div>
                          <div className="text-emerald-300 font-bold">{(playerC.economy.secretFood || 0).toLocaleString('tr-TR')}</div>
                          <div className="text-[9px] text-slate-500">{playerC.economy.annualDivertedFood || 0}/{caps.foodCap}</div>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-[10px]">
                        {([
                          { key: 'money', label: 'Para (+2.500)', amt: 2500 },
                          { key: 'oil', label: 'Petrol (+15)', amt: 15 },
                          { key: 'food', label: 'Gıda (+15)', amt: 15 },
                        ] as const).map((item) => (
                          <div key={item.key} className="grid grid-cols-3 gap-1">
                            <button
                              type="button"
                              onClick={() => mutate((d) => divertPersonalResource(d, playerC.id, item.key, item.amt, false).msg)}
                              className="py-1 px-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-medium whitespace-nowrap shrink-0"
                            >
                              {item.label}
                            </button>
                            <button
                              type="button"
                              title="%20 yıllık sınırı aşarsanız yolsuzluk skandalı basına yansır!"
                              onClick={() => mutate((d) => divertPersonalResource(d, playerC.id, item.key, item.amt, true).msg)}
                              className="py-1 px-1.5 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 font-medium whitespace-nowrap shrink-0"
                            >
                              Sınırı Aş!
                            </button>
                            <button
                              type="button"
                              onClick={() => mutate((d) => injectPersonalResourceToState(d, playerC.id, item.key, item.amt).msg)}
                              className="py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0"
                            >
                              Devlete Ver
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        %20 sınırını aşan aktarımlar gazetelere manşet olur; halk meşruiyeti ve kişi ilişkileri düşer.
                      </div>
                    </div>

                    {/* Mutual Character-to-Character Relations (Foreign Leaders, Spouses, Children & Domestic Elites) */}
                    <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sky-300">Kişilerarası İlişkiler (Eş, Çocuk, Lider)</span>
                      </div>
                      <select
                        value={relTargetCountry.id}
                        onChange={(e) => setPersonalRelCountryId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                      >
                        <option value={playerC.id}>Kendi Ülkem — {playerC.nameTR}</option>
                        {foreignTargetCountries.slice(0, 60).map((fc) => (
                          <option key={fc.id} value={fc.id}>
                            #{fc.globalRank} {fc.nameTR} (Lider, Eş & Çocukları)
                          </option>
                        ))}
                      </select>

                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                        {personPool.length === 0 ? (
                          <div className="text-[10px] text-slate-500">Bu ülkede etkileşim kurulabilecek kayıtlı kişi bulunamadı.</div>
                        ) : (
                          personPool.slice(0, 12).map(({ char: ch, roleLabel }) => {
                            const score = leader ? computeCharacterRelation(state, leader, ch).total : 0;
                            const isAffairPartner = Boolean(leader?.affairPartnerIds?.includes(ch.id));
                            const canSecretAffair = Boolean(
                              leader &&
                                ch.countryId !== playerC.id &&
                                ch.id !== relTargetCountry.leaderId &&
                                ch.age >= 18 &&
                                ch.isAlive
                            );
                            return (
                              <div key={ch.id} className="p-2 rounded bg-slate-950 border border-slate-800 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <PortraitAvatar character={ch} size={28} />
                                    <div className="min-w-0">
                                      <div className="text-[11px] font-semibold text-slate-100 truncate">{ch.name}</div>
                                      <div className="text-[10px] text-slate-400 truncate">
                                        {roleLabel} · {ch.age} yaş
                                        {ch.isIllegitimate ? ' · Gayriresmi' : ''}
                                        {ch.isSecret ? ' · Gizli' : ''}
                                        {isAffairPartner ? ' · Gizli İlişki Aktif' : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    className={`font-mono-num text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                      score >= 25 ? 'text-emerald-400' : score <= -25 ? 'text-rose-400' : 'text-amber-300'
                                    }`}
                                  >
                                    {score > 0 ? `+${score}` : score}
                                  </span>
                                </div>
                                {leader && (
                                  <div className="space-y-1 text-[10px]">
                                    <div className="grid grid-cols-4 gap-1">
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'gift').msg)}
                                        className="py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 whitespace-nowrap shrink-0"
                                      >
                                        Hediye
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'talk').msg)}
                                        className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0"
                                      >
                                        Görüş
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'bond').msg)}
                                        className="py-1 rounded bg-emerald-900/50 hover:bg-emerald-800 text-emerald-200 whitespace-nowrap shrink-0"
                                      >
                                        Yakınlaş
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => performCharacterDiplomacyAction(d, playerC.id, leader.id, ch.id, 'pressure').msg)}
                                        className="py-1 rounded bg-rose-900/50 hover:bg-rose-800 text-rose-200 whitespace-nowrap shrink-0"
                                      >
                                        Baskı
                                      </button>
                                    </div>
                                    {canSecretAffair && (
                                      <button
                                        type="button"
                                        onClick={() => mutate((d) => initiateCharacterAffairIntrigue(d, playerC.id, leader.id, ch.id).msg)}
                                        className="w-full py-1 rounded bg-purple-950/80 hover:bg-purple-900 border border-purple-500/40 text-purple-200 font-medium whitespace-nowrap shrink-0"
                                      >
                                        {isAffairPartner ? 'Gizli İlişkiyi Sürdür (Gayriresmi Çocuk)' : 'Gizli İlişki (Entrika)'}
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

                    {!leader?.spouseId && (
                      <div className="space-y-1.5">
                        <div className="font-semibold text-slate-300">Evlilik Seçenekleri</div>
                        <button onClick={() => mutate((d) => arrangeMarriage(d, playerC.id, 'faction').msg)} className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700">Örgüt Lideri Ailesiyle Evlen (+35 Sadakat)</button>
                        <button onClick={() => mutate((d) => arrangeMarriage(d, playerC.id, 'oligarch').msg)} className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700">Medya & Finans Oligarkıyla Evlen (+25.000 Kişisel Servet)</button>
                        <button onClick={() => mutate((d) => arrangeMarriage(d, playerC.id, 'foreign', targetCountryId).msg)} className="w-full py-1.5 rounded bg-blue-800/60 hover:bg-blue-700">Yabancı Lider Ailesiyle Evlen (+45 İlişki)</button>
                      </div>
                    )}

                    {leader?.spouseId && (
                      <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2">
                        <div className="font-semibold text-slate-300">Çocuk & Varis Yetiştir (Max 4)</div>
                        <input value={childName} onChange={(e) => setChildName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1" />
                        <div className="grid grid-cols-2 gap-1.5">
                          <select value={childGender} onChange={(e) => setChildGender(e.target.value as 'male' | 'female')} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
                            <option value="male">Erkek</option>
                            <option value="female">Kadın</option>
                          </select>
                          <select value={childEdu} onChange={(e) => setChildEdu(e.target.value as typeof childEdu)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
                            <option value="military">Askeri Akademi</option>
                            <option value="economics">Ekonomi</option>
                            <option value="religious">Din & Diplomasi</option>
                            <option value="spoiled">Şımarık</option>
                          </select>
                        </div>
                        <button onClick={() => mutate((d) => haveChild(d, playerC.id, childName, childGender, childEdu).msg)} className="w-full py-1.5 rounded bg-emerald-600 text-white font-semibold">
                          Çocuk Sahibi Ol
                        </button>
                      </div>
                    )}

                    <button onClick={() => onOpenFamilyTree(playerC.id)} className="w-full py-2 rounded bg-amber-500 text-slate-950 font-semibold">
                      Görsel Soy Ağacını Aç
                    </button>
                  </div>
                );
              })()}

              {/* INTRIGUE TAB */}
              {activeTab === 'intrigue' && (
                <div className="space-y-2.5">
                  <div className="text-[11px] text-slate-400">Hedef Ülke: <strong className="text-amber-300">{targetC?.nameTR}</strong></div>
                  {[
                    { type: 'smear', label: 'Karalama Kampanyası (2.500)', desc: 'Rakibin meşruiyetini -16 düşürür.' },
                    { type: 'false_flag', label: 'Sahte Bayrak Operasyonu (3.000)', desc: '2 yıllık meşru Savaş Sebebi üretir.' },
                    { type: 'split_faction', label: 'İç Örgüt Bölme (2.500)', desc: 'Hedef ülkedeki en büyük örgütün gücünü kırar.' },
                    { type: 'accident', label: 'Şüpheli Kaza / Suikast (4.500)', desc: 'Rakip lideri gizlice tasfiye eder.' },
                    { type: 'blackmail_marriage', label: 'Şantaj & Sus Payı (2.000)', desc: 'Gizli kasaya +25.000 gelir sağlar.' },
                  ].map((op) => (
                    <button
                      key={op.type}
                      onClick={() =>
                        mutate((d) =>
                          launchIntriguePlot(
                            d,
                            playerC.id,
                            op.type as 'smear',
                            targetC?.leaderId,
                            targetC?.id,
                            2500
                          ).msg
                        )
                      }
                      className="w-full p-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-left"
                    >
                      <div className="font-semibold text-slate-100">{op.label}</div>
                      <div className="text-[11px] text-slate-400">{op.desc}</div>
                    </button>
                  ))}

                  <div className="p-2.5 rounded bg-purple-950/30 border border-purple-700/40 space-y-1.5">
                    <div className="font-semibold text-purple-300">Gizli Aşk & Evlilik Dışı Varis</div>
                    <button
                      onClick={() => mutate((d) => haveSecretAffair(d, playerC.id, 'faction_leader').msg)}
                      className="w-full py-1.5 rounded bg-purple-700/60 hover:bg-purple-600 text-white"
                    >
                      Gizli İlişki Başlat (+Örgüt Sadakati / İfşa Riski!)
                    </button>
                  </div>
                </div>
              )}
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
          const selCiv = CIVILIZATIONS.find((c) => c.id === selC.civilizationId);
          const selArmies = Object.values(state.armies).filter((a) => a.ownerId === selC.id);
          const selTroops = selArmies.reduce((s, a) => s + a.manpower, 0);
          const selProvCount = Object.values(state.provinces).filter((p) => p.owner === selC.id).length;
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
            <aside className="pointer-events-auto w-80 max-w-[90vw] max-h-full self-start flex flex-col bg-slate-950/95 border border-slate-800 rounded-lg shadow-2xl text-xs overflow-hidden">
              <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/70">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-display font-bold text-amber-400 truncate">Ülke Bilgileri</span>
                </div>
                <button
                  onClick={() => onSelectCountry(null)}
                  title="Kapat"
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
                      <span>Başkent: <b className="text-slate-200">{selC.capital}</b></span>
                    </div>
                  </div>
                  <div className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 font-mono-num font-bold text-[11px] shrink-0">
                    #{selC.globalRank}
                  </div>
                </div>

                {/* Diplomatic / Sovereign Status */}
                <div className="flex flex-wrap gap-1 text-[10px]">
                  {isOwnCountry && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold">
                      Yönettiğin Devlet
                    </span>
                  )}
                  {(activeWarWithSel || relObj?.atWar) && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-500/60 text-rose-200 font-semibold">
                      Savaşta
                    </span>
                  )}
                  {relObj && relObj.allianceUntilDay > state.day && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
                      Müttefik
                    </span>
                  )}
                  {relObj && relObj.nonAggressionUntilDay > state.day && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300">
                      Saldırmazlık Paktı
                    </span>
                  )}
                  {relObj?.militaryAccess && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300">
                      Askeri Geçiş
                    </span>
                  )}
                  {relObj?.embargo && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-500/40 text-orange-300">
                      Ambargo
                    </span>
                  )}
                  {vassalMaster && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-500/40 text-purple-300">
                      Vasal ({vassalMaster.nameTR})
                    </span>
                  )}
                </div>

                {/* Leader & Regime */}
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selLeader && <PortraitAvatar character={selLeader} size={42} />}
                    <div className="min-w-0 leading-snug">
                      <div className="font-semibold text-slate-100 truncate">
                        {selLeader ? `${selLeader.name} (${selLeader.age})` : 'Devlet Yönetimi'}
                      </div>
                      <div className="text-[11px] text-amber-300 truncate">{selGov?.nameTR || selC.government}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {selRel?.nameTR || selC.religionId} · {selCiv?.nameTR || selC.civilizationId}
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

                {/* National Stats Grid */}
                <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[11px]">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Users className="w-3 h-3 text-sky-400" /> Nüfus & İl
                    </div>
                    <div className="text-slate-100 font-semibold mt-0.5">
                      {(selC.population / 1_000_000).toFixed(2)}M
                    </div>
                    <div className="text-[10px] text-slate-500">{selProvCount} İl · {selC.areaKm2.toLocaleString('tr-TR')} km²</div>
                  </div>

                  <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Coins className="w-3 h-3 text-emerald-400" /> Para & Enflasyon
                    </div>
                    <div className="text-emerald-400 font-semibold mt-0.5">{selC.currencyCode}</div>
                    <div className="text-[10px] text-slate-500">
                      1 USD = {selC.usdRate} · Enf %{selC.economy.inflation}
                    </div>
                  </div>

                  <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                    <div className="text-[10px] text-slate-400">Güç Puanı</div>
                    <div className="text-amber-300 font-semibold mt-0.5">
                      {Math.round(selC.powerScore).toLocaleString('tr-TR')}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {selC.mobilization === 'none' ? 'Barış Düzeni' : selC.mobilization === 'partial' ? 'Kısmi Seferberlik' : 'Genel Seferberlik'}
                    </div>
                  </div>

                  <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                    <div className="text-[10px] text-slate-400">Refah & Meşruiyet</div>
                    <div className="text-slate-100 font-semibold mt-0.5">
                      %{Math.round(selC.stability)} / %{Math.round(selC.legitimacy)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Ordu: {selArmies.length} Birlik ({(selTroops / 1000).toFixed(1)}K)
                    </div>
                  </div>
                </div>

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

                {/* Zoom into provinces + Province stats list */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => onFocusCountry(selC.id)}
                    className="py-1.5 px-2 rounded bg-sky-600/80 hover:bg-sky-500 text-white font-semibold"
                  >
                    İlleri Gör (Yakınlaş)
                  </button>
                  <button
                    onClick={() => {
                      setProvStatsPanelOpen(true);
                      setProvInspectorTab('list');
                    }}
                    className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                  >
                    İl İstatistikleri ({selProvCount})
                  </button>
                </div>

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
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          setTargetCountryId(selC.id);
                          onSetTab('diplomacy');
                        }}
                        className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium"
                      >
                        Diplomaside Aç
                      </button>
                      <button
                        onClick={() => mutate((d) => toggleRelationImprovement(d, playerC.id, selC.id).msg)}
                        className={`py-1.5 px-2 rounded font-medium ${
                          playerC.activeEnvoyTargets?.includes(selC.id)
                            ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                            : 'bg-emerald-800/70 hover:bg-emerald-700 text-emerald-100'
                        }`}
                      >
                        {playerC.activeEnvoyTargets?.includes(selC.id)
                          ? 'İlişki Geliştirme (Durdur)'
                          : 'İlişki Geliştirmeyi Başlat'}
                      </button>
                    </div>
                    {activeWarWithSel ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => onOpenWarScreen(activeWarWithSel.id)}
                          className="py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold"
                        >
                          Savaş Durumu
                        </button>
                        <button
                          onClick={() => onOpenPeace(activeWarWithSel.id)}
                          className="py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                        >
                          Barış Masası ({activeWarWithSel.warScore})
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => onRequestDeclareWar(selC.id)}
                        className="w-full py-1.5 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold"
                      >
                        Savaş İlan Et
                      </button>
                    )}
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

          return (
            <aside className="pointer-events-auto w-80 max-w-[90vw] max-h-full self-start flex flex-col bg-slate-950/95 border border-slate-800 rounded-lg shadow-2xl text-xs overflow-hidden">
              {/* Panel Header */}
              <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/70">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-display font-bold text-amber-400 truncate">
                    İl & Eyalet İstatistikleri
                  </span>
                </div>
                <button
                  onClick={() => {
                    setProvStatsPanelOpen(false);
                    onSelectProvince(null);
                    onSelectCountry(null);
                  }}
                  title="Kapat"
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
                  className={`py-1.5 transition ${
                    activeSubTab === 'detail'
                      ? 'bg-amber-500/15 text-amber-300 border-b-2 border-amber-400'
                      : 'text-slate-400 hover:text-slate-200 disabled:opacity-40'
                  }`}
                >
                  {selectedProv ? selectedProv.name : 'Seçili İl'}
                </button>
                <button
                  onClick={() => setProvInspectorTab('list')}
                  className={`py-1.5 transition ${
                    activeSubTab === 'list'
                      ? 'bg-sky-500/15 text-sky-300 border-b-2 border-sky-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Ülke İlleri ({countryProvTotals.count})
                </button>
              </div>

              {/* TAB 1: SELECTED PROVINCE DETAILED STATS */}
              {activeSubTab === 'detail' && selectedProv && (
                <div className="flex-1 min-h-0 p-3.5 pb-5 space-y-3 overflow-y-auto">
                  {/* Title & Territorial Status */}
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-display font-bold text-base text-slate-100 leading-tight">
                        {selectedProv.isCapital ? '★ ' : ''}
                        {selectedProv.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => {
                            if (ownerC) {
                              setProvStatsPanelOpen(false);
                              onSelectProvince(null);
                              onSelectCountry(ownerC.id);
                            }
                          }}
                          className="text-amber-300 hover:underline text-left"
                        >
                          {ownerC?.nameTR || selectedProv.owner}
                        </button>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono-num text-slate-500">{selectedProv.code}</span>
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

                  {/* Key Badges (Capital, Strait, Dam, Stronghold) */}
                  {(selectedProv.isCapital || selectedProv.strait || selectedProv.riverRole || strongholdFaction) && (
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      {selectedProv.isCapital && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold inline-flex items-center gap-1">
                          <Landmark className="w-3 h-3" />
                          Başkent Sarayı · {ownerC?.capital || selectedProv.name} (+%80 Vergi)
                        </span>
                      )}
                      {selectedProv.strait && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300">
                          {STRAIT_LABELS_TR[selectedProv.strait] || selectedProv.strait}
                        </span>
                      )}
                      {selectedProv.riverRole && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-500/20 border border-blue-500/40 text-blue-300">
                          Nehir Baraj Havzası
                        </span>
                      )}
                      {strongholdFaction && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-500/40 text-purple-300">
                          Örgüt Kalesi: {strongholdFaction.name}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Demography & Economy Grid */}
                  <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[11px]">
                    <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Users className="w-3 h-3 text-sky-400" /> Nüfus
                      </div>
                      <div className="text-slate-100 font-semibold mt-0.5">
                        {selectedProv.population.toLocaleString('tr-TR')}
                      </div>
                      <div className="text-[10px] text-slate-500">Ülke payı %{popSharePct}</div>
                    </div>

                    <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Coins className="w-3 h-3 text-emerald-400" /> Aylık Vergi
                      </div>
                      <div className="text-emerald-400 font-semibold mt-0.5">
                        +{effectiveTax.toLocaleString('tr-TR')} {ownerC?.currencyCode}
                      </div>
                      <div className="text-[10px] text-slate-500">Taban: {selectedProv.taxIncome}</div>
                    </div>

                    <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                      <div className="text-[10px] text-slate-400">Ana Kaynak</div>
                      <div className="text-amber-300 font-semibold mt-0.5">
                        {RESOURCE_INFO_TR[selectedProv.resource] || selectedProv.resource.toUpperCase()}
                      </div>
                    </div>

                    <div className="p-2 rounded bg-slate-900 border border-slate-800/80">
                      <div className="text-[10px] text-slate-400">Zafer Puanı / Din</div>
                      <div className="text-slate-100 font-semibold mt-0.5">
                        {selectedProv.victoryPoints} VP · {provReligion?.nameTR || '—'}
                      </div>
                    </div>
                  </div>

                  {/* Loyalty, Assimilation & Unrest Progress Bars */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-2 text-[11px]">
                    <div>
                      <div className="flex justify-between mb-0.5">
                        <span className="text-slate-400">Halk Sadakati</span>
                        <span className={`font-mono-num font-semibold ${selectedProv.loyalty < 45 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          %{Math.round(selectedProv.loyalty)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${selectedProv.loyalty < 45 ? 'bg-rose-500' : selectedProv.loyalty < 70 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                          style={{ width: `${Math.max(0, Math.min(100, selectedProv.loyalty))}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-0.5">
                        <span className="text-slate-400">
                          Asimilasyon {selectedProv.isAssimilating ? '(Aktif)' : ''}
                        </span>
                        <span className="font-mono-num text-sky-300 font-semibold">
                          %{Math.round(selectedProv.assimilation)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-sky-500"
                          style={{ width: `${Math.max(0, Math.min(100, selectedProv.assimilation))}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex justify-between text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/80 font-mono-num">
                      <span>Huzursuzluk: <b className="text-slate-200">%{Math.round(selectedProv.unrest || 0)}</b></span>
                      <span>Kale: <b className="text-slate-200">Sv.{selectedProv.fortLevel}</b></span>
                      <span>Komşu: <b className="text-slate-200">{selectedProv.neighbors.length}</b></span>
                    </div>
                  </div>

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

                  {/* Stationed Armies */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex justify-between items-center text-[11px] font-semibold text-slate-300">
                      <span className="flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-blue-400" /> İldeki Kuvvetler
                      </span>
                      <span className="font-mono-num text-amber-300">
                        {totalGarrison > 0 ? `${(totalGarrison / 1000).toFixed(1)}K` : 'Yok'}
                      </span>
                    </div>
                    {provArmies.length > 0 ? (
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
                              <span className="text-slate-200 truncate">{a.name}</span>
                              <span className="font-mono-num text-slate-400 shrink-0 ml-1">
                                {(a.manpower / 1000).toFixed(1)}K · Moral %{Math.round(a.morale)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-500">Bu ilde konuşlu birlik bulunmuyor.</div>
                    )}
                  </div>

                  {/* Built Infrastructure */}
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                      <Building2 className="w-3.5 h-3.5 text-amber-400" /> Kurulu Binalar ({builtList.length})
                    </div>
                    {builtList.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {builtList.map(([bId, lvl]) => {
                          const bDef = BUILDINGS.find((b) => b.id === bId);
                          return (
                            <span key={bId} className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-200">
                              {bDef?.nameTR || bId} <b className="text-amber-400">x{lvl}</b>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-500">Henüz bina inşa edilmemiş.</div>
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
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => mutate((d) => recruitUnit(d, playerC.id, selectedProv.id, 'infantry').msg)}
                          className="py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                        >
                          + Piyade Bas
                        </button>
                        {isCoastalWatersProvince(selectedProv) ? (
                          <button
                            onClick={() => mutate((d) => recruitUnit(d, playerC.id, selectedProv.id, 'navy').msg)}
                            className="py-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white font-semibold"
                          >
                            + Donanma Bas
                          </button>
                        ) : (
                          <button
                            onClick={() => mutate((d) => constructBuilding(d, playerC.id, selectedProv.id, 'airbase').msg)}
                            className="py-1.5 rounded bg-sky-800 hover:bg-sky-700 text-white font-semibold"
                          >
                            + Hava Üssü Kur
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => onSetTab('construction')}
                          className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                        >
                          Tüm Binalar
                        </button>
                        <button
                          onClick={() => mutate((d) => recruitUnit(d, playerC.id, selectedProv.id, 'air').msg)}
                          className="py-1 rounded bg-sky-700/70 hover:bg-sky-600 text-sky-100 text-[11px] font-semibold"
                        >
                          + Jet Filosu
                        </button>
                      </div>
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

              {/* TAB 2: COUNTRY PROVINCE & STATE STATISTICS LIST */}
              {activeSubTab === 'list' && (
                <div className="flex-1 min-h-0 p-3 pb-5 space-y-2.5 overflow-y-auto">
                  <div className="text-[11px] font-semibold text-slate-200 flex items-center justify-between">
                    <span>{statsCountry?.nameTR || 'Ülke'} — İl & Eyalet Raporu</span>
                    <span className="font-mono-num text-amber-400">{countryProvTotals.count} İl</span>
                  </div>

                  {/* Country Aggregate Summary Cards */}
                  <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Toplam İl Nüfusu</div>
                      <div className="text-slate-100 font-semibold text-xs mt-0.5">
                        {(countryProvTotals.pop / 1_000_000).toFixed(2)}M
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Ort. Sadakat / Vergi</div>
                      <div className="text-emerald-400 font-semibold text-xs mt-0.5">
                        %{countryProvTotals.avgLoyalty} · {countryProvTotals.tax.toLocaleString('tr-TR')}
                      </div>
                    </div>
                    <div className="p-1.5 rounded bg-slate-900 border border-slate-800 flex items-center gap-1.5 col-span-2 justify-between text-slate-300">
                      <span className="flex items-center gap-1"><Mountain className="w-3 h-3 text-stone-400" /> Dağlık: <b>{countryProvTotals.mountains}</b></span>
                      <span>Kıyı: <b>{countryProvTotals.coast}</b></span>
                      <span>Diğer: <b>{Math.max(0, countryProvTotals.count - countryProvTotals.mountains - countryProvTotals.coast)}</b></span>
                    </div>
                  </div>

                  {/* Search & Sort Controls */}
                  <input
                    value={provSearch}
                    onChange={(e) => setProvSearch(e.target.value)}
                    placeholder="İl veya eyalet ara..."
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-[11px]"
                  />
                  <div className="grid grid-cols-4 gap-1 text-[10px]">
                    {([
                      ['population', 'Nüfus'],
                      ['tax', 'Vergi'],
                      ['loyalty', 'Sadakat'],
                      ['name', 'Ad'],
                    ] as const).map(([key, lbl]) => (
                      <button
                        key={key}
                        onClick={() => setProvSortBy(key)}
                        className={`py-1 rounded border ${
                          provSortBy === key
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {/* Scrollable Province List */}
                  <div className="space-y-1 max-h-72 overflow-y-auto pr-0.5">
                    {statsCountryProvs.map((p, idx) => {
                      const active = selectedProv?.id === p.id;
                      const bCount = Object.values(p.buildings || {}).reduce((s, n) => s + (n || 0), 0);
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            onSelectProvince(p.id);
                            onFocusProvince(p.id);
                            setProvInspectorTab('detail');
                          }}
                          className={`w-full text-left p-2 rounded border transition ${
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
                            <span>Nüf {(p.population / 1000).toFixed(0)}K</span>
                            <span>Vergi +{p.taxIncome}</span>
                            <span className={p.loyalty < 45 ? 'text-rose-400' : 'text-emerald-400'}>
                              Sad %{Math.round(p.loyalty)}
                            </span>
                            <span>Bina {bCount}</span>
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
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Dünya Haber Akışı</span>
            {onOpenNewspaper && (
              <button
                type="button"
                onClick={onOpenNewspaper}
                className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Newspaper className="w-3 h-3" />
                Gazete
              </button>
            )}
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
            {state.news.slice(0, 6).map((n) => (
              <div key={n.id} className="leading-snug border-b border-slate-900 pb-1">
                <span className="text-[10px] font-mono-num text-amber-400 mr-1.5">{n.dateStr}</span>
                <span className="text-slate-200 font-medium">{n.title}</span>
              </div>
            ))}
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
                  placeholder="Çok oyunculu sohbet..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px]"
                />
                <button type="submit" className="px-2 rounded bg-blue-600 text-white">
                  <Send className="w-3 h-3" />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* 8 Map Modes */}
        <div className="pointer-events-auto bg-slate-950/92 border border-slate-800 rounded-lg p-1 flex flex-wrap gap-1">
          {(
            [
              ['political', 'Siyasi'],
              ['war', 'Savaş'],
              ['resources', 'Kaynak'],
              ['loyalty', 'Sadakat'],
              ['alliances', 'İttifak'],
              ['terrain', 'Arazi'],
              ['religion', 'Din'],
              ['factions', 'Örgütler'],
            ] as [MapMode, string][]
          ).map(([mode, lbl]) => (
            <button
              key={mode}
              onClick={() => onSetMapMode(mode)}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                mapMode === mode ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
};
