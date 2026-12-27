import React, { useMemo, useState } from 'react';
import {
  Dices,
  Search,
  ArrowLeft,
  Play,
  Users,
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  Check,
  X,
  Crown,
  Landmark,
  Shield,
} from 'lucide-react';
import {
  GOVERNMENTS,
  HISTORICAL_CHARACTERS,
  LEADER_TRAITS,
  RELIGIONS,
  SCENARIOS,
  getScenarioCountryMeta,
} from '../data/factionsAndLore';
import {
  PEOPLE_GROUPS,
  PEOPLES_CATALOG,
  getDefaultPeopleForCountry,
  getPeopleById,
  getPeopleLegacyCiv,
  isAlternateHistoryPeople,
} from '../data/peoplesCatalog';
import { CustomExtendedRelative, GameSetupOptions, WorldMapRaw } from '../engine/state';
import { GovernmentType, Language, PortraitDNA, ScenarioId } from '../types/game';
import { TRANSLATIONS, getCountryNameIntl } from '../i18n/translations';
import { PORTRAIT_ARCHETYPES, PORTRAIT_GALLERY, PortraitAvatar } from './PortraitAvatar';
import { generateRandomDNA, generateSeededPeopleDNA } from '../visuals/portrait';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getRealCountryParties,
  getScenarioRealLeaderName,
} from '../data/politicalParties';
import { getRealLeaderFamily } from '../data/realLeaderFamilies';
import { getSpecialStatesForScenario } from '../data/specialStatesCatalog';
import {
  ORG_DOCTRINES,
  ORG_EDICTS_CATALOG,
  ORG_TRAITS_CATALOG,
  OrgDoctrineId,
  OrgEdictGroup,
  getEdictProsCons,
} from '../engine/statelessOrg';
import menuBackdrop from '../assets/images/menu_warroom_globe_1797688399169.jpg';

interface Props {
  mapData: WorldMapRaw;
  lang: Language;
  onCancel: () => void;
  onStart: (opts: GameSetupOptions) => void;
}

export const SetupModal: React.FC<Props> = ({ mapData, lang, onCancel, onStart }) => {
  const isEn = lang === 'en';
  const t = TRANSLATIONS[lang] || TRANSLATIONS.tr;
  const [scenarioId, setScenarioId] = useState<ScenarioId>('2026');
  const [countryId, setCountryId] = useState<string>('TUR');
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [preferredMapMode, setPreferredMapMode] = useState<'flat' | 'globe'>('flat');
  const [setupStep, setSetupStep] = useState<1 | 2 | 3 | 4>(1);

  const specialStateEntries = useMemo(() => {
    const list = getSpecialStatesForScenario(scenarioId);
    return list.map((s) => ({
      iso3: s.iso3,
      iso2: s.iso3.slice(0, 2),
      nameTR: s.nameTR,
      nameEN: s.nameEN,
      region:
        s.lon > 120 && s.lat < 0
          ? 'asia'
          : s.lat < -30
          ? 'latam'
          : s.lon > 55
          ? 'asia'
          : s.lon > -20 && s.lon < 55 && s.lat > 32
          ? 'west'
          : s.lon > -20 && s.lon < 55
          ? 'africa'
          : 'latam',
      civ: s.civilizationId,
      rel: s.religionId,
      gov: s.gov,
      rank: s.globalRank,
      color: s.color,
      currencyCode: s.currencyCode,
      currencySymbol: s.currencySymbol,
      usdRate: s.usdRate,
      sovereigntyStatus: s.sovereigntyStatus,
      isSpecialState: true,
    }));
  }, [scenarioId]);

  const allCountries = useMemo(
    () => [
      ...mapData.countries.map((c) => ({ ...c, isSpecialState: false, sovereigntyStatus: undefined as string | undefined })),
      ...specialStateEntries.filter((s) => !mapData.countries.some((c) => c.iso3 === s.iso3)),
    ],
    [mapData.countries, specialStateEntries]
  );

  const selectedMeta = useMemo(
    () => allCountries.find((c) => c.iso3 === countryId) || allCountries[0],
    [allCountries, countryId]
  );

  const histPreset = HISTORICAL_CHARACTERS[scenarioId]?.[countryId]?.leader;

  const [useHistoricalLeader, setUseHistoricalLeader] = useState(true);
  const [customCountryName, setCustomCountryName] = useState('');
  const [partyMode, setPartyMode] = useState<'existing' | 'new'>('existing');
  const [selectedExistingPartyId, setSelectedExistingPartyId] = useState<string>('');
  const [customPartyName, setCustomPartyName] = useState('');
  const [leaderName, setLeaderName] = useState('Alparslan Demir');
  const [leaderAge, setLeaderAge] = useState(42);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [peopleId, setPeopleId] = useState(() =>
    getDefaultPeopleForCountry(selectedMeta?.iso3 || 'TUR', selectedMeta?.region, selectedMeta?.civ).id
  );
  const [peopleSearch, setPeopleSearch] = useState('');
  const [peopleGroupFilter, setPeopleGroupFilter] = useState<string>('all');
  const [religionId, setReligionId] = useState(selectedMeta?.rel || 'islam');
  const [government, setGovernment] = useState<GovernmentType>(selectedMeta?.gov || 'republic');
  const [traits, setTraits] = useState<string[]>(['charismatic_orator', 'econ_professor']);
  const [dna, setDna] = useState<PortraitDNA>(() =>
    generateSeededPeopleDNA(
      getDefaultPeopleForCountry(selectedMeta?.iso3 || 'TUR', selectedMeta?.region, selectedMeta?.civ).id,
      'male',
      'suit',
      selectedMeta?.iso3 || 'TUR'
    )
  );

  // Custom Leader portrait source: random auto-aging vs real selected preset / uploaded image
  const [portraitMode, setPortraitMode] = useState<'random' | 'real'>('random');
  const [selectedPortraitPreset, setSelectedPortraitPreset] = useState<string | undefined>(undefined);
  const [customLeaderImageUrl, setCustomLeaderImageUrl] = useState<string | undefined>(undefined);
  const [selectedArchetypeId, setSelectedArchetypeId] = useState<string>('statesman');
  const [startAsOpposition, setStartAsOpposition] = useState(false);
  const [startAsSectLeader, setStartAsSectLeader] = useState(false);
  const [orgKind, setOrgKind] = useState<'sect' | 'org'>('sect');
  const [orgName, setOrgName] = useState('');
  const [orgColor, setOrgColor] = useState('#a855f7');
  const [orgBio, setOrgBio] = useState('');
  const [orgDoctrine, setOrgDoctrine] = useState<OrgDoctrineId>('orthodox');
  const [orgTraits, setOrgTraits] = useState<string[]>(['cell_secrecy']);
  const [orgStarterEdicts, setOrgStarterEdicts] = useState<Record<string, boolean>>({});
  const [orgSetupEdictGroup, setOrgSetupEdictGroup] = useState<OrgEdictGroup>('men');

  // Custom ancestry builder (available only when creating a custom leader)
  const [ancestryEnabled, setAncestryEnabled] = useState(false);
  const [fatherName, setFatherName] = useState('');
  const [fatherAge, setFatherAge] = useState(68);
  const [fatherAlive, setFatherAlive] = useState(true);
  const [motherName, setMotherName] = useState('');
  const [motherAge, setMotherAge] = useState(65);
  const [motherAlive, setMotherAlive] = useState(true);
  const [paternalGF, setPaternalGF] = useState('');
  const [paternalGM, setPaternalGM] = useState('');
  const [maternalGF, setMaternalGF] = useState('');
  const [maternalGM, setMaternalGM] = useState('');
  const [extendedRelatives, setExtendedRelatives] = useState<CustomExtendedRelative[]>([]);

  const activePeople = useMemo(() => getPeopleById(peopleId), [peopleId]);
  const derivedCivId = activePeople.legacyCivId;

  const scenarioParties = useMemo(
    () =>
      getRealCountryParties(
        countryId,
        selectedMeta?.nameTR || countryId,
        scenarioId,
        undefined,
        undefined,
        selectedMeta?.region,
        derivedCivId
      ),
    [countryId, selectedMeta, scenarioId, derivedCivId]
  );

  const activeExistingPartyId = useMemo(() => {
    if (scenarioParties.some((p) => p.id === selectedExistingPartyId)) {
      return selectedExistingPartyId;
    }
    return scenarioParties[0]?.id || '';
  }, [scenarioParties, selectedExistingPartyId]);

  const realLeaderName = useMemo(
    () =>
      histPreset?.name ||
      getScenarioRealLeaderName(countryId, scenarioId, selectedMeta?.region, derivedCivId),
    [histPreset?.name, countryId, scenarioId, selectedMeta?.region, derivedCivId]
  );

  const realLeaderAge = histPreset?.age || 44 + ((selectedMeta?.rank || 1) % 15);
  const selectedScenarioMeta = useMemo(
    () => (selectedMeta ? getScenarioCountryMeta(selectedMeta.iso3, scenarioId, selectedMeta) : undefined),
    [selectedMeta, scenarioId]
  );

  const realLeaderDna = useMemo(
    () =>
      histPreset?.dna ||
      generateRandomDNA(
        'male',
        (selectedScenarioMeta?.government || selectedMeta?.gov) === 'military_dict' ? 'military' : 'suit'
      ),
    [histPreset?.dna, countryId, scenarioId, selectedScenarioMeta?.government, selectedMeta?.gov]
  );
  const realFamilyPreview = useMemo(
    () => getRealLeaderFamily(realLeaderName, scenarioId),
    [realLeaderName, scenarioId]
  );

  const handleSelectScenario = (nextScenario: ScenarioId) => {
    setScenarioId(nextScenario);
    setSelectedExistingPartyId('');
    if (selectedMeta) {
      const nextMeta = getScenarioCountryMeta(selectedMeta.iso3, nextScenario, selectedMeta);
      setGovernment(nextMeta.government);
    }
  };

  const handleSelectCountry = (iso3: string) => {
    setCountryId(iso3);
    const meta = allCountries.find((c) => c.iso3 === iso3);
    if (meta) {
      const defPeople = getDefaultPeopleForCountry(iso3, meta.region, meta.civ);
      const eraMeta = getScenarioCountryMeta(iso3, scenarioId, meta);
      setPeopleId(defPeople.id);
      setDna(generateSeededPeopleDNA(defPeople.id, gender, dna.outfit, iso3));
      setReligionId(meta.rel);
      setGovernment(eraMeta.government);
      setCustomCountryName('');
      setCustomPartyName('');
      setSelectedExistingPartyId('');
      setLeaderName(
        generateRandomPartyLeaderName({
          countryId: iso3,
          region: meta.region,
          civilizationId: defPeople.legacyCivId,
          gender,
        })
      );
    }
  };

  const handleRandomizePortrait = () => {
    setDna(generateRandomDNA(gender, dna.outfit));
    if (portraitMode === 'real') {
      const pool = PORTRAIT_GALLERY.filter((p) => p.gender === gender);
      const list = pool.length > 0 ? pool : PORTRAIT_GALLERY;
      const picked = list[Math.floor(Math.random() * list.length)];
      setCustomLeaderImageUrl(undefined);
      setSelectedPortraitPreset(picked.id);
    } else {
      setCustomLeaderImageUrl(undefined);
      setSelectedPortraitPreset(undefined);
    }
  };

  const handleLeaderImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPortraitMode('real');
        setSelectedPortraitPreset(undefined);
        setCustomLeaderImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFillCulturalAncestry = () => {
    const used: string[] = [];
    const pick = (g: 'male' | 'female') => {
      const n = generateRandomPartyLeaderName({
        countryId,
        region: selectedMeta?.region,
        civilizationId: derivedCivId,
        gender: g,
        exclude: used,
      });
      used.push(n);
      return n;
    };
    setFatherName(pick('male'));
    setMotherName(pick('female'));
    setPaternalGF(pick('male'));
    setPaternalGM(pick('female'));
    setMaternalGF(pick('male'));
    setMaternalGM(pick('female'));
    setExtendedRelatives((prev) =>
      prev.length > 0
        ? prev.map((rel) => ({
            ...rel,
            name: pick(rel.relation.startsWith('uncle') ? 'male' : 'female'),
          }))
        : [
            { relation: 'uncle_paternal', name: pick('male'), age: Math.max(36, fatherAge - 4), isAlive: true },
            { relation: 'uncle_maternal', name: pick('male'), age: Math.max(35, motherAge - 3), isAlive: true },
          ]
    );
  };

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCountries.filter((c) => {
      if (regionFilter === 'special') return c.isSpecialState;
      if (regionFilter !== 'all' && c.region !== regionFilter) return false;
      if (!q) return true;
      const eraMeta = getScenarioCountryMeta(c.iso3, scenarioId, c as any);
      return (
        c.nameTR.toLowerCase().includes(q) ||
        c.nameEN.toLowerCase().includes(q) ||
        eraMeta.nameTR.toLowerCase().includes(q) ||
        eraMeta.nameEN.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q)
      );
    });
  }, [allCountries, regionFilter, search, scenarioId]);

  const toggleTrait = (id: string) => {
    setTraits((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const isAltHistory = isAlternateHistoryPeople(countryId, peopleId, selectedMeta?.region, selectedMeta?.civ);
  const filteredPeoples = useMemo(() => {
    const q = peopleSearch.trim().toLowerCase();
    return PEOPLES_CATALOG.filter((p) => {
      if (peopleGroupFilter !== 'all' && p.groupId !== peopleGroupFilter) return false;
      if (!q) return true;
      return (
        p.nameTR.toLowerCase().includes(q) ||
        p.regionTR.toLowerCase().includes(q) ||
        p.languageFamilyTR.toLowerCase().includes(q)
      );
    });
  }, [peopleSearch, peopleGroupFilter]);
  const activeRel = RELIGIONS.find((r) => r.id === religionId);
  const activeGov = GOVERNMENTS.find((g) => g.id === government);

  const selectedCountryDisplay = selectedMeta
    ? getCountryNameIntl(
        {
          id: selectedMeta.iso3,
          iso2: selectedMeta.iso2,
          iso3: selectedMeta.iso3,
          nameTR: selectedScenarioMeta?.nameTR || selectedMeta.nameTR,
          nameEN: selectedScenarioMeta?.nameEN || selectedMeta.nameEN,
        },
        lang
      )
    : '';

  const filteredGallery = useMemo(() => {
    const matchesGender = PORTRAIT_GALLERY.filter((p) => p.gender === gender);
    const others = PORTRAIT_GALLERY.filter((p) => p.gender !== gender);
    return [...matchesGender, ...others];
  }, [gender]);

  return (
    <div className="min-h-screen w-full bg-[#060b14] text-slate-100 flex flex-col relative overflow-hidden">
      {/* Subtle atmospheric war-room backdrop */}
      <img
        src={menuBackdrop}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover object-center opacity-28 scale-[1.02]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#050912]/90 via-[#060b14]/88 to-[#050912]/95"
      />

      {/* Modern Sticky Top Bar */}
      <header className="relative z-20 sticky top-0 px-6 lg:px-10 py-3.5 border-b border-white/10 bg-[#050a14]/82 backdrop-blur-2xl flex items-center justify-between gap-4 shadow-[0_8px_32px_rgba(0,0,0,0.35)]">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t.back}
        </button>

        <div className="min-w-0 text-center">
          <div className="text-[10px] uppercase tracking-[0.22em] text-amber-400 font-semibold flex items-center justify-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400/90" />
            <span>{t.newGame} · {scenarioId}</span>
            {startAsSectLeader && (
              <span className="text-purple-300">
                · {orgKind === 'sect' ? (isEn ? 'Sect' : 'Tarikat') : (isEn ? 'Organization' : 'Örgüt')}
              </span>
            )}
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide truncate mt-0.5">
            {startAsSectLeader
              ? (orgName.trim() || (orgKind === 'sect' ? (isEn ? 'New Sect' : 'Yeni Tarikat') : (isEn ? 'New Organization' : 'Yeni Örgüt')))
              : selectedCountryDisplay}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {setupStep > 1 && (
            <button
              type="button"
              onClick={() => setSetupStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev))}
              className="px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-100 whitespace-nowrap transition"
            >
              {isEn ? 'Previous' : 'Önceki'}
            </button>
          )}
          {setupStep < 4 ? (
            <button
              type="button"
              onClick={() => setSetupStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev))}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_8px_24px_rgba(245,158,11,0.25)] transition"
            >
              {isEn ? 'Next' : 'İleri'}
              <span>→</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onStart({
                  scenarioId,
                  countryId,
                  preferredMapMode,
                  useHistoricalLeader: startAsOpposition || startAsSectLeader ? false : useHistoricalLeader,
                  startAsOpposition: startAsSectLeader ? false : startAsOpposition,
                  startAsSectLeader,
                  orgKind: startAsSectLeader ? orgKind : undefined,
                  orgName: startAsSectLeader ? orgName.trim() || undefined : undefined,
                  orgColor: startAsSectLeader ? orgColor : undefined,
                  orgBio: startAsSectLeader ? orgBio.trim() || undefined : undefined,
                  orgDoctrine: startAsSectLeader ? orgDoctrine : undefined,
                  orgTraits: startAsSectLeader ? orgTraits : undefined,
                  orgStarterEdicts: startAsSectLeader ? orgStarterEdicts : undefined,
                  customCountryName: startAsSectLeader ? undefined : customCountryName.trim() || undefined,
                  partyMode: !startAsOpposition && !startAsSectLeader && useHistoricalLeader ? undefined : partyMode,
                  selectedExistingPartyId:
                    (startAsOpposition || !useHistoricalLeader) && !startAsSectLeader && partyMode === 'existing'
                      ? activeExistingPartyId
                      : undefined,
                  customPartyName:
                    (startAsOpposition || !useHistoricalLeader) && !startAsSectLeader && partyMode === 'new'
                      ? customPartyName.trim() || undefined
                      : undefined,
                  leaderName,
                  leaderAge,
                  gender,
                  peopleId,
                  civilizationId: getPeopleLegacyCiv(peopleId),
                  religionId,
                  government,
                  traits,
                  dna: { ...dna, gender },
                  customLeaderImageUrl:
                    (!useHistoricalLeader || startAsSectLeader || startAsOpposition) && portraitMode === 'real'
                      ? customLeaderImageUrl
                      : undefined,
                  leaderPortraitPreset:
                    (!useHistoricalLeader || startAsSectLeader || startAsOpposition) && !customLeaderImageUrl
                      ? portraitMode === 'real'
                        ? selectedPortraitPreset
                        : (() => {
                            const arch = PORTRAIT_ARCHETYPES.find((a) => a.id === selectedArchetypeId);
                            return arch ? (gender === 'female' ? arch.femalePreset : arch.malePreset) : undefined;
                          })()
                      : undefined,
                  customAncestry:
                    (!useHistoricalLeader || startAsSectLeader || startAsOpposition) && ancestryEnabled
                      ? {
                          enabled: true,
                          fatherName: fatherName.trim() || undefined,
                          fatherAge,
                          fatherAlive,
                          motherName: motherName.trim() || undefined,
                          motherAge,
                          motherAlive,
                          paternalGrandfatherName: paternalGF.trim() || undefined,
                          paternalGrandmotherName: paternalGM.trim() || undefined,
                          maternalGrandfatherName: maternalGF.trim() || undefined,
                          maternalGrandmotherName: maternalGM.trim() || undefined,
                          extendedRelatives: extendedRelatives
                            .filter((r) => r.name.trim().length > 0)
                            .map((r) => ({ ...r, name: r.name.trim() })),
                        }
                      : undefined,
                })
              }
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 shadow-[0_8px_24px_rgba(245,158,11,0.28)] transition"
            >
              <Play className="w-4 h-4 fill-current" />
              {t.startGame}
            </button>
          )}
        </div>
      </header>

      {/* Clean Horizontal Step Navigation */}
      <nav className="relative z-20 px-6 lg:px-10 py-2.5 border-b border-white/8 bg-[#070d18]/78 backdrop-blur-xl">
        <div className="max-w-[1160px] mx-auto grid grid-cols-2 sm:grid-cols-4 gap-2">
          {([
            [1, isEn ? 'Era & Starting Region' : 'Dönem & Ülke'],
            [2, isEn ? 'Role & Identity' : 'Rol & Kimlik'],
            [
              3,
              startAsSectLeader
                ? isEn ? 'Leader & Org Profile' : 'Lider & Örgüt'
                : isEn ? 'Leader & Appearance' : 'Lider & Görünüm',
            ],
            [4, isEn ? 'People, Faith & Regime' : 'Halk, Din & Yönetim'],
          ] as const).map(([stepNum, label]) => {
            const active = setupStep === stepNum;
            const passed = setupStep > stepNum;
            return (
              <button
                key={stepNum}
                type="button"
                onClick={() => setSetupStep(stepNum)}
                className={`py-2 px-3 rounded-xl border text-left transition flex items-center gap-2.5 ${
                  active
                    ? 'bg-amber-500/12 border-amber-400/50 text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.08)]'
                    : passed
                    ? 'bg-emerald-500/[0.06] border-emerald-400/25 text-emerald-200 hover:border-emerald-400/45'
                    : 'bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-slate-200 hover:border-white/15'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : passed
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/[0.06] text-slate-400'
                  }`}
                >
                  {passed ? <Check className="w-3.5 h-3.5" /> : stepNum}
                </span>
                <span className="text-[11px] font-semibold truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Spacious Workspace */}
      <main className="relative z-10 flex-1 max-w-[1160px] w-full mx-auto p-5 lg:p-7 overflow-y-auto">
        <div className={`grid gap-6 items-start ${setupStep === 1 ? 'grid-cols-1 lg:grid-cols-12' : setupStep === 3 || setupStep === 4 ? 'grid-cols-1 lg:grid-cols-12 max-w-[1060px] mx-auto' : 'grid-cols-1 max-w-[960px] mx-auto'}`}>
        {/* Step 1: Scenario & Country Selection */}
        <div className={`${setupStep === 1 ? 'lg:col-span-5' : 'hidden'} space-y-5`}>
          <div className="bg-[#09111f]/78 backdrop-blur-xl border border-white/12 rounded-2xl p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
                {t.selectScenario}
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">{scenarioId}</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {SCENARIOS.map((s) => {
                const active = scenarioId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectScenario(s.id)}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition ${
                      active
                        ? 'bg-amber-500/15 border-amber-400/70 text-amber-100 shadow-[inset_0_0_0_1px_rgba(251,191,36,0.2)]'
                        : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25 hover:bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13px]">{isEn ? s.nameEN : s.nameTR}</span>
                      {active && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      {isEn ? s.descEN : s.descTR}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-[0.14em] text-sky-300">
                  {isEn ? 'World Map Mode' : 'Harita Görünümü'}
                </span>
                <span className="text-slate-400">
                  {preferredMapMode === 'globe' ? (isEn ? '3D Globe' : '3B Küre') : (isEn ? '2D Flat' : '2B Düz')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPreferredMapMode('flat')}
                  className={`py-2 px-3 rounded-xl border font-semibold transition ${
                    preferredMapMode === 'flat'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  🗺️ {isEn ? 'Flat Map (2D)' : 'Düz Harita (2B)'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredMapMode('globe')}
                  className={`py-2 px-3 rounded-xl border font-semibold transition ${
                    preferredMapMode === 'globe'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  🌍 {isEn ? 'Globe World (3D)' : 'Küre Dünya (3B)'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className={`${setupStep === 1 ? 'lg:col-span-7' : 'hidden'} space-y-5`}>
          <div className="bg-[#09111f]/78 backdrop-blur-xl border border-white/12 rounded-2xl p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
                {t.selectCountry}
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {filteredCountries.length}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchCountry}
                className="w-full bg-slate-950/75 border border-white/12 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 transition"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                ['all', isEn ? 'All' : 'Tümü'],
                ['mena', 'MENA'],
                ['west', isEn ? 'Europe/West' : 'Avrupa/Batı'],
                ['asia', isEn ? 'Asia' : 'Asya'],
                ['africa', isEn ? 'Africa' : 'Afrika'],
                ['latam', 'Latin Am.'],
                ['special', isEn ? 'Territories' : 'Özel / Mikro'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setRegionFilter(k)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition ${
                    regionFilter === k
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-950/70 border border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
              {filteredCountries.map((c) => {
                const eraMeta = getScenarioCountryMeta(c.iso3, scenarioId, c);
                const active = countryId === c.iso3;
                return (
                  <button
                    key={c.iso3}
                    type="button"
                    onClick={() => handleSelectCountry(c.iso3)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition ${
                      active
                        ? 'bg-sky-500/20 border-sky-400/70 text-white font-medium'
                        : 'bg-slate-950/60 border-white/8 text-slate-300 hover:border-white/20 hover:bg-slate-900/70'
                    }`}
                  >
                    <span className="min-w-0 truncate flex items-center gap-1.5">
                      <span className="text-slate-500 tabular-nums">#{c.rank}</span>
                      <span className="truncate">
                        {getCountryNameIntl(
                          {
                            id: c.iso3,
                            iso2: c.iso2,
                            iso3: c.iso3,
                            nameTR: eraMeta.nameTR,
                            nameEN: eraMeta.nameEN,
                          },
                          lang
                        )}
                      </span>
                      {c.isSpecialState && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200 shrink-0">
                          {c.sovereigntyStatus === 'limited_recognition'
                            ? isEn ? 'Limited' : 'Sınırlı'
                            : c.sovereigntyStatus === 'unrecognized'
                            ? isEn ? 'De facto' : 'De facto'
                            : c.sovereigntyStatus === 'micronation'
                            ? isEn ? 'Micro' : 'Mikro'
                            : c.sovereigntyStatus === 'government_in_exile'
                            ? isEn ? 'Exile' : 'Sürgün'
                            : isEn ? 'Territory' : 'Bölge'}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] tabular-nums text-amber-300/90 shrink-0">
                      {c.currencyCode}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Step 2 & 3: Role, Identity, Leader & Traits */}
        <div className={`${setupStep === 2 ? 'lg:col-span-12 block max-w-[960px] mx-auto w-full' : setupStep === 3 ? 'lg:col-span-7 block' : 'hidden'} space-y-5`}>
          <div className="bg-[#091220]/82 backdrop-blur-xl border border-white/[0.09] rounded-2xl p-6 shadow-2xl space-y-6">
            <div className={`${setupStep === 3 ? 'flex' : 'hidden'} items-center justify-between gap-2`}>
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
                {isEn ? 'Leader & Appearance' : 'Lider & Görünüm'}
              </span>
              <div className="flex rounded-lg bg-slate-950/80 border border-white/12 p-0.5 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setUseHistoricalLeader(true)}
                  className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition ${
                    useHistoricalLeader
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {scenarioId === '2026' ? (isEn ? 'Real Leader' : 'Gerçek Lider') : t.historicalLeader}
                </button>
                <button
                  type="button"
                  onClick={() => setUseHistoricalLeader(false)}
                  className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition ${
                    !useHistoricalLeader
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.customLeader}
                </button>
              </div>
            </div>

            {/* Play Role Cards: Ruling Government vs Opposition vs Sect/Org */}
            <div className={`${setupStep === 2 ? 'block' : 'hidden'} space-y-5`}>
              <div className="space-y-2.5">
                <div className="flex items-end justify-between gap-2 border-b border-white/[0.07] pb-2.5">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
                      {isEn ? 'Starting Role & Identity' : 'Başlangıç Rolü & Kimlik'}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isEn
                        ? `Choose how you will begin your campaign in ${selectedCountryDisplay}.`
                        : `${selectedCountryDisplay} içinde hangi konumda başlayacağınızı seçin.`}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono-num text-slate-500 uppercase tracking-wider shrink-0">
                    {scenarioId}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setStartAsOpposition(false);
                      setStartAsSectLeader(false);
                    }}
                    className={`group p-4 rounded-xl border text-left transition flex flex-col gap-2 ${
                      !startAsOpposition && !startAsSectLeader
                        ? 'bg-amber-500/12 border-amber-400/65 text-amber-50 shadow-[0_0_28px_rgba(245,158,11,0.10)]'
                        : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20 hover:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        !startAsOpposition && !startAsSectLeader
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/[0.05] text-amber-300'
                      }`}>
                        <Crown className="w-4 h-4" />
                      </span>
                      {!startAsOpposition && !startAsSectLeader && <Check className="w-4 h-4 text-amber-300" />}
                    </div>
                    <div>
                      <div className="text-sm font-bold">{isEn ? 'Ruling Leader' : 'İktidar Lideri'}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {isEn ? 'Command the state, treasury, diplomacy, and armies.' : 'Devleti, hazineyi, diplomasiyi ve orduları doğrudan yönet.'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStartAsSectLeader(false);
                      setStartAsOpposition(true);
                      setUseHistoricalLeader(false);
                      if (scenarioParties[1]) {
                        setSelectedExistingPartyId(scenarioParties[1].id);
                        setPartyMode('existing');
                        setLeaderName(scenarioParties[1].leaderName || '');
                      }
                    }}
                    className={`group p-4 rounded-xl border text-left transition flex flex-col gap-2 ${
                      startAsOpposition && !startAsSectLeader
                        ? 'bg-sky-500/12 border-sky-400/65 text-sky-50 shadow-[0_0_28px_rgba(14,165,233,0.10)]'
                        : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20 hover:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        startAsOpposition && !startAsSectLeader
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-white/[0.05] text-sky-300'
                      }`}>
                        <Landmark className="w-4 h-4" />
                      </span>
                      {startAsOpposition && !startAsSectLeader && <Check className="w-4 h-4 text-sky-300" />}
                    </div>
                    <div>
                      <div className="text-sm font-bold">{isEn ? 'Opposition' : 'Muhalefet'}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {isEn ? 'Build rallies, media, and alliances to win power.' : 'Miting, medya ve ittifaklarla seçimde iktidarı kazan.'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStartAsOpposition(false);
                      setStartAsSectLeader(true);
                      setUseHistoricalLeader(false);
                      if (!orgName.trim()) {
                        setOrgName(orgKind === 'sect' ? 'Yeni Şafak Tarikatı' : 'Özgürlük Cephesi');
                      }
                    }}
                    className={`group p-4 rounded-xl border text-left transition flex flex-col gap-2 ${
                      startAsSectLeader
                        ? 'bg-purple-500/14 border-purple-400/65 text-purple-50 shadow-[0_0_28px_rgba(168,85,247,0.12)]'
                        : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20 hover:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        startAsSectLeader
                          ? 'bg-purple-500 text-white'
                          : 'bg-white/[0.05] text-purple-300'
                      }`}>
                        <Shield className="w-4 h-4" />
                      </span>
                      {startAsSectLeader && <Check className="w-4 h-4 text-purple-300" />}
                    </div>
                    <div>
                      <div className="text-sm font-bold">{isEn ? 'Sect / Org' : 'Tarikat / Örgüt'}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {isEn ? 'Start landless, grow power & followers, found a state.' : 'Topraksız başla, güçlen, halk desteğiyle devlet kur.'}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {startAsOpposition && !startAsSectLeader && (
                <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
                  <div className="text-[11px] text-sky-200/90 leading-relaxed">
                    {isEn
                      ? 'Start in opposition and campaign (rallies, media, coalitions) until the election in 18 months!'
                      : 'Muhalefette başla; 18 ay sonraki seçime kadar miting, medya, teşkilat ve ittifakla iktidarı kazan!'}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {scenarioParties.slice(1).map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => {
                          setPartyMode('existing');
                          setSelectedExistingPartyId(op.id);
                          setLeaderName(op.leaderName || '');
                        }}
                        className={`px-2 py-1 rounded border text-[10px] whitespace-nowrap transition ${
                          partyMode === 'existing' && activeExistingPartyId === op.id
                            ? 'bg-sky-500/25 border-sky-400 text-white font-semibold'
                            : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-sky-400/50'
                        }`}
                      >
                        {op.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {startAsSectLeader && (
                <div className="space-y-3 text-xs text-purple-100 pt-3 border-t border-purple-500/25">
                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Start landless! Open rented or purchased centers inside the chosen country, grow public recognition & power, set member rules, spark a popular uprising, and proclaim your own nation.'
                      : 'Topraksız başla! Seçtiğin ülkede kiralık veya satılık merkezler aç, halk tanınırlığını ve gücünü büyüt, kurallar koy, halk ayaklanması başlat ve kendi devletini ilan et.'}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                      {isEn ? 'Movement Orientation' : 'Hareket Türü (Dini / Askeri)'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setOrgKind('sect');
                          setOrgColor('#a855f7');
                        }}
                        className={`py-2 px-3 rounded-xl border text-left transition ${
                          orgKind === 'sect'
                            ? 'bg-purple-500/25 border-purple-400 text-white'
                            : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-xs font-semibold">{isEn ? 'Religious (Sect)' : 'Dini (Tarikat)'}</div>
                        <div className="text-[10px] text-emerald-400 mt-0.5 leading-snug">
                          + {isEn ? 'High outreach, donations & morale' : 'Güçlü tebliğ, bağış ve moral'}
                        </div>
                        <div className="text-[10px] text-rose-400 leading-snug">
                          − {isEn ? 'Lower fighter pool (18% base)' : 'Düşük savaşabilir üye (%18 baz)'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOrgKind('org');
                          setOrgColor('#e11d48');
                        }}
                        className={`py-2 px-3 rounded-xl border text-left transition ${
                          orgKind === 'org'
                            ? 'bg-rose-500/25 border-rose-400 text-white'
                            : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-xs font-semibold">{isEn ? 'Military (Armed Org)' : 'Askeri (Silahlı Örgüt)'}</div>
                        <div className="text-[10px] text-emerald-400 mt-0.5 leading-snug">
                          + {isEn ? 'Larger fighter pool (28% base) & command' : 'Geniş savaşabilir üye (%28 baz)'}
                        </div>
                        <div className="text-[10px] text-rose-400 leading-snug">
                          − {isEn ? 'Higher security attention & lower appeal' : 'Daha yüksek güvenlik dikkati'}
                        </div>
                      </button>
                    </div>
                  </div>

                  {orgKind === 'sect' && (
                    <div className="space-y-1.5">
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                        {isEn ? 'Sect Faith / Religion' : 'Tarikatın Dini / İnancı'}
                      </label>
                      <select
                        value={religionId}
                        onChange={(e) => setReligionId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-purple-400 outline-none text-white text-xs"
                      >
                        {RELIGIONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {isEn ? r.nameEN : r.nameTR}
                          </option>
                        ))}
                      </select>
                      {activeRel && (
                        <div className="text-[10px] flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5">
                          <span className="text-emerald-400">+ {isEn ? activeRel.prosEN : activeRel.prosTR}</span>
                          <span className="text-rose-400">− {isEn ? activeRel.consEN : activeRel.consTR}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
                        {isEn ? 'Movement Name' : 'Tarikat / Örgüt Adı'}
                      </label>
                      <input
                        type="text"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder={isEn ? 'Sect / Organization name...' : 'Tarikat / Örgüt adı...'}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-purple-400 outline-none text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">
                        {isEn ? 'Banner Color' : 'Harita & Bayrak Rengi'}
                      </label>
                      <div className="flex items-center gap-2">
                        {['#a855f7', '#e11d48', '#10b981', '#f59e0b', '#0ea5e9', '#ef4444'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setOrgColor(c)}
                            className={`w-6 h-6 rounded-full border-2 transition ${
                              orgColor === c ? 'border-white scale-110' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Doctrine & Mission Bio */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-amber-300 mb-1">
                        {isEn ? 'Movement Doctrine' : 'Hareket Doktrini & Çizgisi'}
                      </label>
                      <select
                        value={orgDoctrine}
                        onChange={(e) => setOrgDoctrine(e.target.value as OrgDoctrineId)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-purple-400 outline-none text-white text-xs"
                      >
                        {ORG_DOCTRINES.map((d) => (
                          <option key={d.id} value={d.id}>
                            {isEn ? d.nameEN : d.nameTR}
                          </option>
                        ))}
                      </select>
                      {(() => {
                        const docObj = ORG_DOCTRINES.find((d) => d.id === orgDoctrine);
                        if (!docObj) return null;
                        return (
                          <div className="mt-1.5 space-y-0.5 text-[10px] leading-snug">
                            <div className="text-emerald-400">
                              + {(isEn ? docObj.prosEN : docObj.prosTR).join(' · ')}
                            </div>
                            <div className="text-rose-400">
                              − {(isEn ? docObj.consEN : docObj.consTR).join(' · ')}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
                        {isEn ? 'Manifesto / Description' : 'Tanıtım & Amaç (Manifesto)'}
                      </label>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={orgBio}
                        onChange={(e) => setOrgBio(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Write the movement identity, goals, or message...'
                            : 'Hareketin kimliğini, amacını ve mesajını yaz...'
                        }
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-purple-400 outline-none text-white text-xs resize-none"
                      />
                    </div>
                  </div>

                  {/* Organization Traits (Pros / Cons, up to 3) */}
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                        {isEn ? 'Movement Traits (Up to 3)' : 'Tarikat / Örgüt Özellikleri (En fazla 3)'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono-num">
                        {orgTraits.length}/3 {isEn ? 'selected' : 'seçili'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ORG_TRAITS_CATALOG.map((tr) => {
                        const selected = orgTraits.includes(tr.id);
                        const disabled = !selected && orgTraits.length >= 3;
                        return (
                          <button
                            key={tr.id}
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              setOrgTraits((prev) =>
                                prev.includes(tr.id)
                                  ? prev.filter((id) => id !== tr.id)
                                  : prev.length < 3
                                  ? [...prev, tr.id]
                                  : prev
                              )
                            }
                            className={`p-2 rounded-lg border text-left transition flex items-start justify-between gap-2 disabled:opacity-40 ${
                              selected
                                ? 'bg-amber-500/15 border-amber-400/70 text-white'
                                : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-[11px] font-semibold leading-snug">
                                {isEn ? tr.nameEN : tr.nameTR}
                              </div>
                              <div className="text-[9.5px] text-emerald-400 leading-snug">
                                + {(isEn ? tr.prosEN : tr.prosTR).join(' · ')}
                              </div>
                              <div className="text-[9.5px] text-rose-400 leading-snug">
                                − {(isEn ? tr.consEN : tr.consTR).join(' · ')}
                              </div>
                            </div>
                            <span
                              className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center mt-0.5 ${
                                selected
                                  ? 'bg-amber-400 border-amber-400 text-slate-950'
                                  : 'border-slate-600 text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pre-game Member Rules */}
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                        {isEn ? 'Starting Member Rules & Bans' : 'Başlangıç Kuralları & Yasaklar'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono-num">
                        {Object.values(orgStarterEdicts).filter(Boolean).length} {isEn ? 'selected' : 'seçili'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                      {([
                        ['men', isEn ? 'Men' : 'Erkekler'],
                        ['women', isEn ? 'Women' : 'Kadınlar'],
                        ['youth', isEn ? 'Youth' : 'Çocuk / Genç'],
                      ] as const).map(([g, label]) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setOrgSetupEdictGroup(g)}
                          className={`py-1 rounded text-[10px] font-semibold transition ${
                            orgSetupEdictGroup === g
                              ? 'bg-purple-500 text-white'
                              : 'text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ORG_EDICTS_CATALOG.filter((e) => e.group === orgSetupEdictGroup).map((edict) => {
                        const checked = Boolean(orgStarterEdicts[edict.id]);
                        const pc = getEdictProsCons(edict);
                        const pros = isEn ? pc.prosEN : pc.prosTR;
                        const cons = isEn ? pc.consEN : pc.consTR;
                        return (
                          <button
                            key={edict.id}
                            type="button"
                            onClick={() =>
                              setOrgStarterEdicts((prev) => ({
                                ...prev,
                                [edict.id]: !prev[edict.id],
                              }))
                            }
                            className={`p-2 rounded-lg border text-left transition flex items-start justify-between gap-2 ${
                              checked
                                ? 'bg-purple-500/20 border-purple-400/70 text-white'
                                : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-[11px] font-semibold leading-snug">
                                {isEn ? edict.titleEN : edict.titleTR}
                              </div>
                              {pros.length > 0 && (
                                <div className="text-[9.5px] text-emerald-400 leading-snug">
                                  + {pros.join(' · ')}
                                </div>
                              )}
                              {cons.length > 0 && (
                                <div className="text-[9.5px] text-rose-400 leading-snug">
                                  − {cons.join(' · ')}
                                </div>
                              )}
                            </div>
                            <span
                              className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center mt-0.5 ${
                                checked
                                  ? 'bg-purple-400 border-purple-400 text-slate-950'
                                  : 'border-slate-600 text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {setupStep === 3 && (useHistoricalLeader && !startAsSectLeader && !startAsOpposition ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/10 flex items-center gap-3.5">
                  <PortraitAvatar dna={realLeaderDna} age={realLeaderAge} size={78} className="rounded-xl" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-base text-white truncate">{realLeaderName}</div>
                    <div className="text-xs text-slate-400 tabular-nums">
                      {isEn
                        ? `Age ${realLeaderAge} · ${scenarioId} Era Leader`
                        : `Yaş ${realLeaderAge} · ${scenarioId} Dönemi Lideri`}
                    </div>
                    <div className="text-xs text-amber-300 truncate pt-0.5">
                      {isEn ? 'Ruling:' : 'İktidar:'} {scenarioParties[0]?.name}
                    </div>
                    {realFamilyPreview && (
                      <div className="text-[11px] text-emerald-400 truncate">
                        {isEn ? 'Family:' : 'Aile:'}{' '}
                        {realFamilyPreview.spouse
                          ? `${isEn ? 'Spouse' : 'Eş'} (${realFamilyPreview.spouse.name})`
                          : isEn
                          ? 'Dynasty recorded'
                          : 'Aile kayıtlı'}
                        {realFamilyPreview.children?.length
                          ? ` · ${realFamilyPreview.children.length} ${isEn ? 'Children' : 'Çocuk'}`
                          : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/55 border border-white/10 space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    {isEn ? `${scenarioId} Opposition & Parties` : `${scenarioId} Dönemi Partileri`}
                  </div>
                  {scenarioParties.slice(1).map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-xs text-slate-300">
                      <span className="truncate">{p.name}</span>
                      <span className="text-amber-300/90 shrink-0 truncate max-w-[45%]">{p.leaderName}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Leader Avatar Preview + Name/Age/Gender */}
                <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 flex items-center gap-3.5">
                  <PortraitAvatar
                    dna={{ ...dna, gender }}
                    age={leaderAge}
                    customImageUrl={portraitMode === 'real' ? customLeaderImageUrl : undefined}
                    presetId={
                      !customLeaderImageUrl
                        ? portraitMode === 'real'
                          ? selectedPortraitPreset
                          : (() => {
                              const arch = PORTRAIT_ARCHETYPES.find((a) => a.id === selectedArchetypeId);
                              return arch ? (gender === 'female' ? arch.femalePreset : arch.malePreset) : undefined;
                            })()
                        : undefined
                    }
                    size={80}
                    className="rounded-xl border-amber-400/45"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex gap-1.5">
                      <input
                        value={leaderName}
                        onChange={(e) => setLeaderName(e.target.value)}
                        placeholder={t.leaderName}
                        className="flex-1 min-w-0 bg-slate-900/90 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setLeaderName(
                            generateRandomPartyLeaderName({
                              countryId,
                              region: selectedMeta?.region,
                              civilizationId: getPeopleLegacyCiv(peopleId),
                              gender,
                            })
                          )
                        }
                        title={isEn ? 'Random Name' : 'Rastgele Lider Adı Üret'}
                        className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-amber-300 shrink-0 transition"
                      >
                        <Dices className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={20}
                        max={75}
                        value={leaderAge}
                        onChange={(e) => setLeaderAge(Math.max(20, Math.min(75, Number(e.target.value) || 40)))}
                        className="w-16 bg-slate-900/90 border border-white/15 rounded-lg px-2 py-1 text-xs tabular-nums text-white"
                      />
                      <select
                        value={gender}
                        onChange={(e) => {
                          const g = e.target.value as 'male' | 'female';
                          setGender(g);
                          setDna((prev) => ({ ...prev, gender: g }));
                          if (portraitMode === 'real' && selectedPortraitPreset) {
                            const match = PORTRAIT_GALLERY.find((p) => p.id === selectedPortraitPreset);
                            if (match && match.gender !== g) {
                              const next = PORTRAIT_GALLERY.find((p) => p.gender === g);
                              setSelectedPortraitPreset(next?.id);
                            }
                          }
                        }}
                        className="flex-1 bg-slate-900/90 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                      >
                        <option value="male">{t.male}</option>
                        <option value="female">{t.female}</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleRandomizePortrait}
                        className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-amber-300 transition"
                        title={isEn ? 'Random Portrait' : 'Rastgele Portre'}
                      >
                        <Dices className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Portrait Mode: Random (Auto-Aging) vs Real Image (Gallery / Upload) */}
                <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-300">
                      {isEn ? 'Leader Appearance' : 'Lider Görünümü'}
                    </span>
                    <div className="flex rounded-lg bg-slate-900 border border-white/12 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setPortraitMode('random');
                          setCustomLeaderImageUrl(undefined);
                          setSelectedPortraitPreset(undefined);
                        }}
                        className={`px-2.5 py-1 rounded-md flex items-center gap-1 whitespace-nowrap transition ${
                          portraitMode === 'random'
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Dices className="w-3 h-3" />
                        {isEn ? 'Random' : 'Rastgele'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPortraitMode('real');
                          if (!customLeaderImageUrl && !selectedPortraitPreset) {
                            const pick = PORTRAIT_GALLERY.find((p) => p.gender === gender) || PORTRAIT_GALLERY[0];
                            setSelectedPortraitPreset(pick.id);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-md flex items-center gap-1 whitespace-nowrap transition ${
                          portraitMode === 'real'
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <ImageIcon className="w-3 h-3" />
                        {isEn ? 'Real Image' : 'Gerçek Görsel'}
                      </button>
                    </div>
                  </div>

                  {portraitMode === 'random' ? (
                    <div className="space-y-2.5">
                      <div className="text-[11px] text-slate-400 leading-relaxed">
                        {isEn
                          ? 'Choose a visual archetype. Your leader, spouse, and children age automatically across life stages.'
                          : 'Görünüm tarzı seçin. Lideriniz, eşiniz ve çocuklarınız zamanla yaşlarına göre otomatik değişir.'}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {PORTRAIT_ARCHETYPES.map((arch) => {
                          const active = selectedArchetypeId === arch.id;
                          return (
                            <button
                              key={arch.id}
                              type="button"
                              onClick={() => {
                                setSelectedArchetypeId(arch.id);
                                setLeaderAge(arch.suggestedAge);
                                setCustomLeaderImageUrl(undefined);
                                setSelectedPortraitPreset(undefined);
                                setDna((prev) => ({ ...prev, outfit: arch.outfit, gender }));
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition whitespace-nowrap ${
                                active
                                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                                  : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                              }`}
                            >
                              {isEn ? arch.labelEN : arch.labelTR}
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                          {isEn ? 'Live Aging Preview' : 'Yaşlanma Önizlemesi'}
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {([
                            [10, isEn ? 'Child (10)' : 'Çocuk (10)'],
                            [25, isEn ? 'Youth (25)' : 'Genç (25)'],
                            [45, isEn ? 'Prime (45)' : 'Olgun (45)'],
                            [66, isEn ? 'Senior (66)' : 'Kıdemli (66)'],
                          ] as const).map(([sampleAge, label]) => (
                            <div key={sampleAge} className="flex flex-col items-center gap-1">
                              <PortraitAvatar
                                dna={{ ...dna, gender }}
                                age={sampleAge}
                                portraitStyle="illustration"
                                size={44}
                                className={`rounded-lg ${
                                  Math.abs(leaderAge - sampleAge) <= 12 ? 'border-amber-400/75 ring-1 ring-amber-400/40' : 'border-white/15 opacity-80'
                                }`}
                              />
                              <span className="text-[10px] text-slate-400 tabular-nums whitespace-nowrap">{label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <label className="flex-1 py-2 px-3 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap">
                          <Upload className="w-3.5 h-3.5" />
                          {isEn ? 'Upload Real Photo' : 'Cihazdan Gerçek Görsel Yükle'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleLeaderImageUpload}
                            className="hidden"
                          />
                        </label>
                        {customLeaderImageUrl && (
                          <button
                            type="button"
                            onClick={() => setCustomLeaderImageUrl(undefined)}
                            className="p-2 rounded-lg bg-white/8 hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-200 transition"
                            title={isEn ? 'Clear Uploaded Image' : 'Yüklenen Görseli Kaldır'}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        {isEn ? 'Or choose from realistic gallery:' : 'Veya hazır gerçekçi galeriden seç:'}
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {filteredGallery.map((item) => {
                          const selected = !customLeaderImageUrl && selectedPortraitPreset === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setCustomLeaderImageUrl(undefined);
                                setSelectedPortraitPreset(item.id);
                                setGender(item.gender);
                                setDna((prev) => ({ ...prev, gender: item.gender, outfit: item.outfit }));
                              }}
                              title={isEn ? item.labelEN : item.labelTR}
                              className={`relative aspect-square rounded-lg overflow-hidden border transition ${
                                selected
                                  ? 'border-amber-400 ring-2 ring-amber-400/40 scale-[1.03]'
                                  : 'border-white/15 hover:border-white/40 opacity-85 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={item.url}
                                alt={isEn ? item.labelEN : item.labelTR}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Party Selection Mode OR Sect/Org Identity Summary */}
                {startAsSectLeader ? (
                  <div className="p-3.5 rounded-xl bg-slate-950/65 border border-purple-400/25 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-purple-300">
                        {orgKind === 'sect'
                          ? isEn ? 'Sect Identity Summary' : 'Tarikat Kimlik Özeti'
                          : isEn ? 'Organization Identity Summary' : 'Örgüt Kimlik Özeti'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSetupStep(2)}
                        className="text-[10px] text-amber-300 hover:underline whitespace-nowrap"
                      >
                        {isEn ? 'Edit in Step 2' : '2. Adımda Düzenle'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: orgColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {orgName.trim() || (orgKind === 'sect' ? (isEn ? 'Unnamed Sect' : 'İsimsiz Tarikat') : (isEn ? 'Unnamed Organization' : 'İsimsiz Örgüt'))}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {orgKind === 'sect'
                            ? isEn ? 'Religious Sect' : 'Dini Tarikat'
                            : isEn ? 'Armed Organization' : 'Askeri Örgüt'}{' '}
                          ·{' '}
                          {(() => {
                            const docObj = ORG_DOCTRINES.find((d) => d.id === orgDoctrine);
                            return docObj ? (isEn ? docObj.nameEN : docObj.nameTR) : '';
                          })()}{' '}
                          · {isEn ? `Host: ${selectedCountryDisplay}` : `Başlangıç: ${selectedCountryDisplay}`}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/8 text-[10px]">
                      <div>
                        <span className="text-slate-400">{isEn ? 'Traits' : 'Özellikler'}: </span>
                        <span className="text-slate-200 font-medium">
                          {orgTraits.length > 0
                            ? orgTraits
                                .map((tid) => {
                                  const td = ORG_TRAITS_CATALOG.find((t) => t.id === tid);
                                  return td ? (isEn ? td.nameEN : td.nameTR) : tid;
                                })
                                .join(', ')
                            : isEn ? 'None selected' : 'Seçilmedi'}
                        </span>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="text-slate-400">{isEn ? 'Starter Rules' : 'Başlangıç Kuralları'}: </span>
                        <span className="text-amber-300 font-semibold">
                          {Object.values(orgStarterEdicts).filter(Boolean).length}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-300">
                        {isEn ? 'Political Party' : 'Siyasi Parti Tercihi'}
                      </span>
                      <div className="flex rounded-lg bg-slate-900 border border-white/12 p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setPartyMode('existing')}
                          className={`px-2 py-0.5 rounded-md whitespace-nowrap transition ${
                            partyMode === 'existing' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
                          }`}
                        >
                          {isEn ? 'Existing' : 'Var Olan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPartyMode('new')}
                          className={`px-2 py-0.5 rounded-md whitespace-nowrap transition ${
                            partyMode === 'new' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
                          }`}
                        >
                          {isEn ? 'New Party' : 'Yeni Parti'}
                        </button>
                      </div>
                    </div>

                    {partyMode === 'existing' ? (
                      <select
                        value={activeExistingPartyId}
                        onChange={(e) => setSelectedExistingPartyId(e.target.value)}
                        className="w-full bg-slate-900 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                      >
                        {scenarioParties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({isEn ? 'Leader' : 'Lider'}: {p.leaderName})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex gap-1.5">
                        <input
                          value={customPartyName}
                          onChange={(e) => setCustomPartyName(e.target.value)}
                          placeholder={isEn ? 'New party name (blank = random)' : 'Yeni Parti Adı (Boşsa rastgele)'}
                          className="flex-1 min-w-0 bg-slate-900 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setCustomPartyName(generateRandomPartyName({ kind: 'custom', government }))}
                          className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-amber-300 shrink-0"
                        >
                          <Dices className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Custom Ancestry Builder */}
                <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ancestryEnabled}
                        onChange={(e) => setAncestryEnabled(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <Users className="w-3.5 h-3.5" />
                      {isEn ? 'Custom Family Ancestry' : 'Geçmiş Soyağacını Oluştur'}
                    </label>
                    {ancestryEnabled && (
                      <button
                        type="button"
                        onClick={handleFillCulturalAncestry}
                        className="px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-[10px] text-amber-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Dices className="w-3 h-3" />
                        {isEn ? 'Auto Fill' : 'Otomatik Doldur'}
                      </button>
                    )}
                  </div>

                  {ancestryEnabled && (
                    <div className="space-y-2 pt-1 text-[11px]">
                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          value={fatherName}
                          onChange={(e) => setFatherName(e.target.value)}
                          placeholder={isEn ? 'Father Name' : 'Baba Adı'}
                          className="col-span-6 bg-slate-900 border border-white/12 rounded-md px-2 py-1"
                        />
                        <input
                          type="number"
                          min={35}
                          max={105}
                          value={fatherAge}
                          onChange={(e) => setFatherAge(Number(e.target.value))}
                          className="col-span-2 bg-slate-900 border border-white/12 rounded-md px-1.5 py-1 tabular-nums"
                        />
                        <label className="col-span-4 flex items-center gap-1 text-[10px] text-slate-300 justify-end cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fatherAlive}
                            onChange={(e) => setFatherAlive(e.target.checked)}
                            className="accent-emerald-500"
                          />
                          {isEn ? 'Alive' : 'Hayatta'}
                        </label>
                      </div>

                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          value={motherName}
                          onChange={(e) => setMotherName(e.target.value)}
                          placeholder={isEn ? 'Mother Name' : 'Anne Adı'}
                          className="col-span-6 bg-slate-900 border border-white/12 rounded-md px-2 py-1"
                        />
                        <input
                          type="number"
                          min={35}
                          max={105}
                          value={motherAge}
                          onChange={(e) => setMotherAge(Number(e.target.value))}
                          className="col-span-2 bg-slate-900 border border-white/12 rounded-md px-1.5 py-1 tabular-nums"
                        />
                        <label className="col-span-4 flex items-center gap-1 text-[10px] text-slate-300 justify-end cursor-pointer">
                          <input
                            type="checkbox"
                            checked={motherAlive}
                            onChange={(e) => setMotherAlive(e.target.checked)}
                            className="accent-emerald-500"
                          />
                          {isEn ? 'Alive' : 'Hayatta'}
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={paternalGF}
                          onChange={(e) => setPaternalGF(e.target.value)}
                          placeholder={isEn ? 'Paternal Grandfather' : 'Baba Tarafı Dede'}
                          className="bg-slate-900 border border-white/12 rounded-md px-2 py-1"
                        />
                        <input
                          value={paternalGM}
                          onChange={(e) => setPaternalGM(e.target.value)}
                          placeholder={isEn ? 'Paternal Grandmother' : 'Baba Tarafı Babaanne'}
                          className="bg-slate-900 border border-white/12 rounded-md px-2 py-1"
                        />
                        <input
                          value={maternalGF}
                          onChange={(e) => setMaternalGF(e.target.value)}
                          placeholder={isEn ? 'Maternal Grandfather' : 'Anne Tarafı Dede'}
                          className="bg-slate-900 border border-white/12 rounded-md px-2 py-1"
                        />
                        <input
                          value={maternalGM}
                          onChange={(e) => setMaternalGM(e.target.value)}
                          placeholder={isEn ? 'Maternal Grandmother' : 'Anne Tarafı Anneanne'}
                          className="bg-slate-900 border border-white/12 rounded-md px-2 py-1"
                        />
                      </div>

                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {isEn ? 'Uncles & Aunts' : 'Amca, Hala, Dayı & Teyzeler'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExtendedRelatives((prev) => [
                                ...prev,
                                {
                                  relation: prev.length % 2 === 0 ? 'uncle_paternal' : 'uncle_maternal',
                                  name: '',
                                  age: 54,
                                  isAlive: true,
                                },
                              ])
                            }
                            className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[10px] text-amber-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            {isEn ? 'Add' : 'Akraba Ekle'}
                          </button>
                        </div>
                        {extendedRelatives.map((rel, idx) => (
                          <div key={idx} className="grid grid-cols-12 gap-1 items-center">
                            <select
                              value={rel.relation}
                              onChange={(e) =>
                                setExtendedRelatives((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, relation: e.target.value as CustomExtendedRelative['relation'] }
                                      : item
                                  )
                                )
                              }
                              className="col-span-3 bg-slate-900 border border-white/12 rounded-md px-1 py-1 text-[10px] text-slate-200"
                            >
                              <option value="uncle_paternal">{isEn ? 'P. Uncle' : 'Amca'}</option>
                              <option value="aunt_paternal">{isEn ? 'P. Aunt' : 'Hala'}</option>
                              <option value="uncle_maternal">{isEn ? 'M. Uncle' : 'Dayı'}</option>
                              <option value="aunt_maternal">{isEn ? 'M. Aunt' : 'Teyze'}</option>
                            </select>
                            <input
                              value={rel.name}
                              onChange={(e) =>
                                setExtendedRelatives((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                                )
                              }
                              placeholder={isEn ? 'Full Name' : 'Ad Soyad'}
                              className="col-span-4 bg-slate-900 border border-white/12 rounded-md px-1.5 py-1 text-[11px]"
                            />
                            <input
                              type="number"
                              min={18}
                              max={95}
                              value={rel.age}
                              onChange={(e) =>
                                setExtendedRelatives((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, age: Number(e.target.value) } : item))
                                )
                              }
                              className="col-span-2 bg-slate-900 border border-white/12 rounded-md px-1 py-1 tabular-nums text-[11px]"
                            />
                            <label className="col-span-2 flex items-center gap-1 text-[10px] text-slate-300 justify-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={rel.isAlive}
                                onChange={(e) =>
                                  setExtendedRelatives((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, isAlive: e.target.checked } : item))
                                  )
                                }
                                className="accent-emerald-500"
                              />
                              {isEn ? 'Alive' : 'Hayatta'}
                            </label>
                            <button
                              type="button"
                              onClick={() => setExtendedRelatives((prev) => prev.filter((_, i) => i !== idx))}
                              className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {setupStep === 2 && !startAsSectLeader && (
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">{t.countryName}</label>
                <input
                  value={customCountryName}
                  onChange={(e) => setCustomCountryName(e.target.value)}
                  placeholder={selectedScenarioMeta?.nameTR || selectedMeta?.nameTR}
                  className="w-full bg-slate-950/75 border border-white/12 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            )}
          </div>
        </div>

        {/* 2 Leader Traits (aligned cleanly alongside Leader & Appearance in Step 3) */}
        <div className={`${setupStep === 3 ? 'lg:col-span-5 block' : 'hidden'} bg-[#091220]/82 backdrop-blur-xl border border-white/[0.09] rounded-2xl p-5 shadow-2xl space-y-3 lg:sticky lg:top-0`}>
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
                {t.traits}
              </span>
              <p className="text-[10.5px] text-slate-400 mt-0.5">
                {isEn ? 'Select up to 2 defining traits.' : 'Liderin tarzını belirleyen en fazla 2 özellik seç.'}
              </p>
            </div>
            <span className="text-xs font-mono-num font-bold text-amber-300 tabular-nums shrink-0">{traits.length}/2</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {LEADER_TRAITS.map((tr) => {
              const active = traits.includes(tr.id);
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => toggleTrait(tr.id)}
                  className={`text-left p-2.5 rounded-xl border text-xs transition ${
                    active
                      ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="font-semibold">{isEn ? tr.nameEN : tr.nameTR}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{isEn ? tr.descEN : tr.descTR}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 4: People / Ethnicity, Religion & Government (Sleek 2-column desktop layout) */}
        <div className={`${setupStep === 4 ? 'lg:col-span-12 block' : 'hidden'}`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: People / Ethnicity */}
            <div className="lg:col-span-6 bg-[#091220]/82 backdrop-blur-xl border border-white/[0.09] rounded-2xl p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
                <label className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
                  {isEn ? 'People / Ethnicity (38)' : 'Halk / Etnik Köken (38)'}
                </label>
                {isAltHistory && (
                  <span className="text-[10px] font-semibold text-amber-300 whitespace-nowrap shrink-0">
                    {isEn ? 'Alt History' : 'Alternatif Tarih'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  value={peopleSearch}
                  onChange={(e) => setPeopleSearch(e.target.value)}
                  placeholder={isEn ? 'Search people...' : 'Halk / dil ara...'}
                  className="bg-slate-950/75 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                />
                <select
                  value={peopleGroupFilter}
                  onChange={(e) => setPeopleGroupFilter(e.target.value)}
                  className="bg-slate-950/75 border border-white/12 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="all">{isEn ? 'All Regions' : 'Tüm Bölgeler'}</option>
                  {PEOPLE_GROUPS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nameTR}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                {filteredPeoples.map((p) => {
                  const selected = peopleId === p.id;
                  const grp = PEOPLE_GROUPS.find((g) => g.id === p.groupId);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPeopleId(p.id);
                        setDna(generateSeededPeopleDNA(p.id, gender, dna.outfit, countryId));
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                        selected
                          ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{p.nameTR}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">{grp?.nameTR}</span>
                      </div>
                      <div className="text-[10px] text-sky-300 mt-0.5">
                        {p.regionTR} · {p.languageFamilyTR}
                      </div>
                      <div className="text-[10px] text-emerald-400 mt-0.5">{p.bonusSummaryTR}</div>
                    </button>
                  );
                })}
              </div>

              {activePeople && (
                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[11px] space-y-0.5">
                  <div className="font-semibold text-amber-300">
                    {isEn ? 'Selected:' : 'Seçili:'} {activePeople.nameTR}
                  </div>
                  <div className="text-[10px] text-emerald-400">{activePeople.bonusSummaryTR}</div>
                </div>
              )}
            </div>

            {/* Right Column: Religion & Government System */}
            <div className="lg:col-span-6 space-y-5">
              <div className="bg-[#091220]/82 backdrop-blur-xl border border-white/[0.09] rounded-2xl p-5 shadow-2xl space-y-2.5">
                <label className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300 block border-b border-white/[0.07] pb-2">
                  {t.religion} ({isEn ? '10' : '10 Seçenek'})
                </label>
              <select
                value={religionId}
                onChange={(e) => setReligionId(e.target.value)}
                className="w-full bg-slate-950/75 border border-white/12 rounded-lg px-3 py-2 text-xs text-slate-100"
              >
                {RELIGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isEn ? r.nameEN : r.nameTR}
                  </option>
                ))}
              </select>
              {activeRel && (
                <div className="mt-2 p-2.5 rounded-xl bg-slate-950/65 border border-white/10 text-[11px] space-y-0.5">
                  <div className="text-emerald-400">+ {isEn ? activeRel.prosEN : activeRel.prosTR}</div>
                  <div className="text-rose-400">− {isEn ? activeRel.consEN : activeRel.consTR}</div>
                </div>
              )}
            </div>

              <div className="bg-[#091220]/82 backdrop-blur-xl border border-white/[0.09] rounded-2xl p-5 shadow-2xl space-y-2.5">
                <label className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300 block border-b border-white/[0.07] pb-2">
                  {t.government} ({isEn ? '5 Systems' : '5 Sistem'})
                </label>
              <div className="space-y-1.5">
                {GOVERNMENTS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGovernment(g.id)}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                      government === g.id
                        ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                        : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="font-semibold">{isEn ? g.nameEN : g.nameTR}</div>
                    <div className="text-[11px] text-emerald-400 mt-0.5">+ {isEn ? g.prosEN : g.prosTR}</div>
                    <div className="text-[11px] text-rose-400">− {isEn ? g.consEN : g.consTR}</div>
                  </button>
                ))}
              </div>
              {activeGov && (
                <div className="mt-2 text-[11px] text-slate-400 leading-relaxed">
                  {activeGov.hasElections
                    ? isEn
                      ? 'Parliamentary/presidential elections are held every 5 years.'
                      : '5 yılda bir meclis/başkanlık seçimi yapılır.'
                    : isEn
                    ? 'Authoritarian rule without elections; carries coup and sanction risk.'
                    : 'Seçimsiz otoriter yönetim; darbe ve yaptırım riski.'}
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
        </div>
      </main>

      {/* Calm Persistent Bottom Summary & Stepper Footer */}
      <footer className="relative z-20 sticky bottom-0 px-6 lg:px-8 py-3 border-t border-white/10 bg-[#060b14]/92 backdrop-blur-xl">
        <div className="max-w-[1160px] mx-auto flex items-center justify-between gap-4">
          <div className="text-[11px] text-slate-400 truncate">
            <span className="text-white font-semibold">{selectedCountryDisplay}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span>{scenarioId}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span className={startAsSectLeader ? 'text-purple-300 font-medium' : startAsOpposition ? 'text-sky-300 font-medium' : 'text-amber-300 font-medium'}>
              {startAsSectLeader
                ? orgKind === 'sect'
                  ? isEn ? `Sect (${activeRel?.nameEN || ''})` : `Dini Tarikat (${activeRel?.nameTR || ''})`
                  : isEn ? 'Armed Org' : 'Askeri Örgüt'
                : startAsOpposition
                ? isEn ? 'Opposition' : 'Muhalefet'
                : isEn ? 'Ruling Leader' : 'İktidar Lideri'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {setupStep > 1 && (
              <button
                type="button"
                onClick={() => setSetupStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev))}
                className="px-4 py-2 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 text-xs font-semibold text-slate-200 transition"
              >
                {isEn ? 'Previous' : 'Önceki'}
              </button>
            )}
            {setupStep < 4 ? (
              <button
                type="button"
                onClick={() => setSetupStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev))}
                className="px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-xs font-semibold text-amber-200 transition"
              >
                {isEn ? 'Next Step' : 'İleri'}
              </button>
            ) : (
              <span className="text-[11px] text-emerald-300 font-medium px-2">
                {isEn ? 'Ready — click Start Game above!' : 'Hazır — yukarıdan Oyunu Başlat!'}
              </span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
