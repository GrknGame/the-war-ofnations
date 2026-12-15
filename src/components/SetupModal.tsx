import React, { useMemo, useState } from 'react';
import { Dices, Search, ArrowLeft, Play, Users, Plus, Trash2 } from 'lucide-react';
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
import { PortraitAvatar } from './PortraitAvatar';
import { generateRandomDNA, generateSeededPeopleDNA } from '../visuals/portrait';
import {
  generateRandomPartyLeaderName,
  generateRandomPartyName,
  getRealCountryParties,
  getScenarioRealLeaderName,
} from '../data/politicalParties';
import { getRealLeaderFamily } from '../data/realLeaderFamilies';

interface Props {
  mapData: WorldMapRaw;
  lang: Language;
  onCancel: () => void;
  onStart: (opts: GameSetupOptions) => void;
}

export const SetupModal: React.FC<Props> = ({ mapData, lang, onCancel, onStart }) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.tr;
  const [scenarioId, setScenarioId] = useState<ScenarioId>('2026');
  const [countryId, setCountryId] = useState<string>('TUR');
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');

  const selectedMeta = useMemo(
    () => mapData.countries.find((c) => c.iso3 === countryId) || mapData.countries[0],
    [mapData.countries, countryId]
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
    () =>
      selectedMeta
        ? getScenarioCountryMeta(selectedMeta.iso3, scenarioId, selectedMeta)
        : undefined,
    [selectedMeta, scenarioId]
  );

  const realLeaderDna = useMemo(
    () =>
      histPreset?.dna ||
      generateRandomDNA('male', (selectedScenarioMeta?.government || selectedMeta?.gov) === 'military_dict' ? 'military' : 'suit'),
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
    const meta = mapData.countries.find((c) => c.iso3 === iso3);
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
    return mapData.countries.filter((c) => {
      if (regionFilter !== 'all' && c.region !== regionFilter) return false;
      if (!q) return true;
      const eraMeta = getScenarioCountryMeta(c.iso3, scenarioId, c);
      return (
        c.nameTR.toLowerCase().includes(q) ||
        c.nameEN.toLowerCase().includes(q) ||
        eraMeta.nameTR.toLowerCase().includes(q) ||
        eraMeta.nameEN.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q)
      );
    });
  }, [mapData.countries, regionFilter, search, scenarioId]);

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

  return (
    <div className="min-h-screen w-full bg-[#090e17] text-slate-100 flex flex-col">
      <header className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
        <button
          onClick={onCancel}
          className="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t.back}
        </button>
        <h2 className="font-display text-lg text-amber-400 tracking-wide truncate px-3">
          {t.newGame} — {selectedMeta ? getCountryNameIntl({ id: selectedMeta.iso3, iso2: selectedMeta.iso2, iso3: selectedMeta.iso3, nameTR: selectedScenarioMeta?.nameTR || selectedMeta.nameTR, nameEN: selectedScenarioMeta?.nameEN || selectedMeta.nameEN }, lang) : ''}
        </h2>
        <button
          onClick={() =>
            onStart({
              scenarioId,
              countryId,
              useHistoricalLeader,
              customCountryName: customCountryName.trim() || undefined,
              partyMode: useHistoricalLeader ? undefined : partyMode,
              selectedExistingPartyId:
                !useHistoricalLeader && partyMode === 'existing' ? activeExistingPartyId : undefined,
              customPartyName:
                !useHistoricalLeader && partyMode === 'new'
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
              customAncestry:
                !useHistoricalLeader && ancestryEnabled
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
          className="px-5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Play className="w-4 h-4 fill-current" />
          {t.startGame}
        </button>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto">
        {/* Column 1: Era & 195-Country Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">{t.selectScenario}</div>
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                onClick={() => handleSelectScenario(s.id)}
                className={`w-full text-left p-2.5 rounded border text-xs transition ${
                  scenarioId === s.id
                    ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">{lang === 'tr' ? s.nameTR : s.nameEN}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{lang === 'tr' ? s.descTR : s.descEN}</div>
              </button>
            ))}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">{t.selectCountry}</div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchCountry}
                className="w-full bg-slate-950 border border-slate-700 rounded pl-8 pr-3 py-1.5 text-xs text-slate-100"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {[
                ['all', lang === 'en' ? 'All' : 'Tümü'],
                ['mena', 'MENA'],
                ['west', lang === 'en' ? 'Europe/West' : 'Avrupa/Batı'],
                ['asia', lang === 'en' ? 'Asia' : 'Asya'],
                ['africa', lang === 'en' ? 'Africa' : 'Afrika'],
                ['latam', 'Latin Am.'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setRegionFilter(k)}
                  className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap shrink-0 ${
                    regionFilter === k ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-950 text-slate-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="max-h-[300px] overflow-y-auto space-y-1 pr-1">
              {filteredCountries.map((c) => {
                const eraMeta = getScenarioCountryMeta(c.iso3, scenarioId, c);
                return (
                <button
                  key={c.iso3}
                  onClick={() => handleSelectCountry(c.iso3)}
                  className={`w-full text-left px-2.5 py-2 rounded border text-xs flex items-center justify-between gap-2 ${
                    countryId === c.iso3
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="min-w-0 truncate">
                    <span className="text-slate-500 font-mono-num mr-1.5">#{c.rank}</span>
                    {getCountryNameIntl({ id: c.iso3, iso2: c.iso2, iso3: c.iso3, nameTR: eraMeta.nameTR, nameEN: eraMeta.nameEN }, lang)}
                  </span>
                  <span className="text-[11px] font-mono-num text-amber-400 shrink-0">{c.currencyCode}</span>
                </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Column 2: Leader, Party & Custom Ancestry Customizer */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                {lang === 'en' ? 'Leader & State Identity' : 'Lider & Devlet Kimliği'}
              </span>
              <div className="flex rounded overflow-hidden border border-slate-700 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setUseHistoricalLeader(true)}
                  className={`px-2 py-1 whitespace-nowrap shrink-0 ${useHistoricalLeader ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-950 text-slate-400'}`}
                >
                  {scenarioId === '2026' ? (lang === 'en' ? 'Real Leader' : 'Gerçek Lider') : t.historicalLeader}
                </button>
                <button
                  type="button"
                  onClick={() => setUseHistoricalLeader(false)}
                  className={`px-2 py-1 whitespace-nowrap shrink-0 ${!useHistoricalLeader ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-950 text-slate-400'}`}
                >
                  {t.customLeader}
                </button>
              </div>
            </div>

            {useHistoricalLeader ? (
              <div className="space-y-2.5">
                <div className="p-3 rounded bg-slate-950 border border-slate-800 flex items-center gap-3">
                  <PortraitAvatar dna={realLeaderDna} age={realLeaderAge} size={76} />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-100 truncate">{realLeaderName}</div>
                    <div className="text-xs text-slate-400">
                      {lang === 'en'
                        ? `Age ${realLeaderAge} · ${scenarioId} Era Historical Leader`
                        : `Yaş ${realLeaderAge} · ${scenarioId} Dönemi Gerçek Lideri`}
                    </div>
                    <div className="text-[11px] text-amber-400 mt-1 truncate">
                      {lang === 'en' ? 'Ruling:' : 'İktidar:'} {scenarioParties[0]?.name}
                    </div>
                    {realFamilyPreview && (
                      <div className="text-[10px] text-emerald-400 mt-0.5 truncate">
                        {lang === 'en' ? 'Family:' : 'Aile:'}{' '}
                        {realFamilyPreview.spouse
                          ? `${lang === 'en' ? 'Spouse' : 'Eş'} (${realFamilyPreview.spouse.name})`
                          : lang === 'en'
                          ? 'Dynasty recorded'
                          : 'Aile kayıtlı'}
                        {realFamilyPreview.children?.length
                          ? ` · ${realFamilyPreview.children.length} ${lang === 'en' ? 'Children' : 'Çocuk'}`
                          : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    {lang === 'en' ? `${scenarioId} Era Opposition & Parties` : `${scenarioId} Dönemi Muhalefet & Partiler`}
                  </div>
                  {scenarioParties.slice(1).map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                      <span className="truncate">{p.name}</span>
                      <span className="text-amber-300 shrink-0 truncate max-w-[45%]">{p.leaderName}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <PortraitAvatar dna={{ ...dna, gender }} age={leaderAge} size={76} />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex gap-1">
                      <input
                        value={leaderName}
                        onChange={(e) => setLeaderName(e.target.value)}
                        placeholder={t.leaderName}
                        className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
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
                        title="Rastgele Lider Adı Üret"
                        className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 shrink-0"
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
                        onChange={(e) => setLeaderAge(Number(e.target.value))}
                        className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono-num"
                      />
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                        className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs"
                      >
                        <option value="male">{t.male}</option>
                        <option value="female">{t.female}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setDna(generateRandomDNA(gender, dna.outfit))}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-400"
                        title="Rastgele Portre"
                      >
                        <Dices className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Portrait Feature Selectors */}
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <select
                    value={dna.faceShape}
                    onChange={(e) => setDna({ ...dna, faceShape: e.target.value as PortraitDNA['faceShape'] })}
                    className="bg-slate-950 border border-slate-800 rounded px-2 py-1"
                  >
                    <option value="oval">Oval Yüz</option>
                    <option value="square">Kare Çene</option>
                    <option value="round">Yuvarlak Yüz</option>
                  </select>
                  <select
                    value={dna.hairStyle}
                    onChange={(e) => setDna({ ...dna, hairStyle: e.target.value as PortraitDNA['hairStyle'] })}
                    className="bg-slate-950 border border-slate-800 rounded px-2 py-1"
                  >
                    <option value="short">Kısa Saç</option>
                    <option value="slickBack">Arkaya Taralı</option>
                    <option value="sidePart">Yandan Ayırmalı</option>
                    <option value="long">Uzun Saç</option>
                    <option value="bun">Topuz</option>
                    <option value="bald">Kel</option>
                  </select>
                  <select
                    value={dna.facialHair}
                    onChange={(e) => setDna({ ...dna, facialHair: e.target.value as PortraitDNA['facialHair'] })}
                    className="bg-slate-950 border border-slate-800 rounded px-2 py-1"
                  >
                    <option value="none">Sakalsız</option>
                    <option value="mustache">Bıyıklı</option>
                    <option value="beard">Tam Sakal</option>
                    <option value="goatee">Top Sakal</option>
                  </select>
                  <select
                    value={dna.outfit}
                    onChange={(e) => setDna({ ...dna, outfit: e.target.value as PortraitDNA['outfit'] })}
                    className="bg-slate-950 border border-slate-800 rounded px-2 py-1"
                  >
                    <option value="suit">Takım Elbise</option>
                    <option value="military">Mareşal Üniforma</option>
                    <option value="royal">Hükümdar Kağtanı</option>
                    <option value="traditional">Geleneksel</option>
                  </select>
                  <select
                    value={dna.accessory}
                    onChange={(e) => setDna({ ...dna, accessory: e.target.value as PortraitDNA['accessory'] })}
                    className="bg-slate-950 border border-slate-800 rounded px-2 py-1"
                  >
                    <option value="none">Aksesuarsız</option>
                    <option value="kalpak">Kalpak</option>
                    <option value="glasses">Gözlük</option>
                    <option value="medals">Madalya</option>
                    <option value="scar">Yara İzi</option>
                  </select>
                  <select
                    value={dna.eyeStyle}
                    onChange={(e) => setDna({ ...dna, eyeStyle: e.target.value as PortraitDNA['eyeStyle'] })}
                    className="bg-slate-950 border border-slate-800 rounded px-2 py-1"
                  >
                    <option value="calm">Sakin Bakış</option>
                    <option value="stern">Sert Bakış</option>
                    <option value="cunning">Kurnaz Bakış</option>
                  </select>
                </div>

                {/* Party Selection Mode: Existing vs New Party */}
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-300">Siyasi Parti Tercihi</span>
                    <div className="flex rounded overflow-hidden border border-slate-700 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPartyMode('existing')}
                        className={`px-2 py-0.5 whitespace-nowrap shrink-0 ${partyMode === 'existing' ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-900 text-slate-400'}`}
                      >
                        Var Olan Parti
                      </button>
                      <button
                        type="button"
                        onClick={() => setPartyMode('new')}
                        className={`px-2 py-0.5 whitespace-nowrap shrink-0 ${partyMode === 'new' ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-900 text-slate-400'}`}
                      >
                        Yeni Parti Kur
                      </button>
                    </div>
                  </div>

                  {partyMode === 'existing' ? (
                    <select
                      value={activeExistingPartyId}
                      onChange={(e) => setSelectedExistingPartyId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      {scenarioParties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (Lider: {p.leaderName})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex gap-1">
                      <input
                        value={customPartyName}
                        onChange={(e) => setCustomPartyName(e.target.value)}
                        placeholder="Yeni Parti Adı (Boşsa rastgele)"
                        className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCustomPartyName(
                            generateRandomPartyName({ kind: 'custom', government })
                          )
                        }
                        title="Rastgele Siyasi Parti Adı Üret"
                        className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 shrink-0"
                      >
                        <Dices className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Custom Ancestry Builder (only for custom leaders) */}
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ancestryEnabled}
                        onChange={(e) => setAncestryEnabled(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <Users className="w-3.5 h-3.5" />
                      Geçmiş Soyağacını Oluştur
                    </label>
                    {ancestryEnabled && (
                      <button
                        type="button"
                        onClick={handleFillCulturalAncestry}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Dices className="w-3 h-3" />
                        Otomatik Doldur
                      </button>
                    )}
                  </div>

                  {ancestryEnabled && (
                    <div className="space-y-2 pt-1 text-[11px]">
                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          value={fatherName}
                          onChange={(e) => setFatherName(e.target.value)}
                          placeholder="Baba Adı"
                          className="col-span-6 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                        />
                        <input
                          type="number"
                          min={35}
                          max={105}
                          value={fatherAge}
                          onChange={(e) => setFatherAge(Number(e.target.value))}
                          className="col-span-2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono-num"
                          title="Baba Yaşı"
                        />
                        <label className="col-span-4 flex items-center gap-1 text-[10px] text-slate-300 justify-end cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fatherAlive}
                            onChange={(e) => setFatherAlive(e.target.checked)}
                            className="accent-emerald-500"
                          />
                          Hayatta
                        </label>
                      </div>

                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          value={motherName}
                          onChange={(e) => setMotherName(e.target.value)}
                          placeholder="Anne Adı"
                          className="col-span-6 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                        />
                        <input
                          type="number"
                          min={35}
                          max={105}
                          value={motherAge}
                          onChange={(e) => setMotherAge(Number(e.target.value))}
                          className="col-span-2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono-num"
                          title="Anne Yaşı"
                        />
                        <label className="col-span-4 flex items-center gap-1 text-[10px] text-slate-300 justify-end cursor-pointer">
                          <input
                            type="checkbox"
                            checked={motherAlive}
                            onChange={(e) => setMotherAlive(e.target.checked)}
                            className="accent-emerald-500"
                          />
                          Hayatta
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={paternalGF}
                          onChange={(e) => setPaternalGF(e.target.value)}
                          placeholder="Baba Tarafı Dede"
                          className="bg-slate-900 border border-slate-700 rounded px-2 py-1"
                        />
                        <input
                          value={paternalGM}
                          onChange={(e) => setPaternalGM(e.target.value)}
                          placeholder="Baba Tarafı Babaanne"
                          className="bg-slate-900 border border-slate-700 rounded px-2 py-1"
                        />
                        <input
                          value={maternalGF}
                          onChange={(e) => setMaternalGF(e.target.value)}
                          placeholder="Anne Tarafı Dede"
                          className="bg-slate-900 border border-slate-700 rounded px-2 py-1"
                        />
                        <input
                          value={maternalGM}
                          onChange={(e) => setMaternalGM(e.target.value)}
                          placeholder="Anne Tarafı Anneanne"
                          className="bg-slate-900 border border-slate-700 rounded px-2 py-1"
                        />
                      </div>

                      {/* Extended Relatives: Amca, Hala, Dayı, Teyze */}
                      <div className="pt-2 border-t border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Amca, Hala, Dayı & Teyzeler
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
                            className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[10px] text-amber-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            Akraba Ekle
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
                              className="col-span-3 bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[10px] text-slate-200"
                            >
                              <option value="uncle_paternal">Amca</option>
                              <option value="aunt_paternal">Hala</option>
                              <option value="uncle_maternal">Dayı</option>
                              <option value="aunt_maternal">Teyze</option>
                            </select>
                            <input
                              value={rel.name}
                              onChange={(e) =>
                                setExtendedRelatives((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                                )
                              }
                              placeholder="Ad Soyad"
                              className="col-span-4 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px]"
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
                              className="col-span-2 bg-slate-900 border border-slate-700 rounded px-1 py-1 font-mono-num text-[11px]"
                              title="Yaş"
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
                              Hayatta
                            </label>
                            <button
                              type="button"
                              onClick={() => setExtendedRelatives((prev) => prev.filter((_, i) => i !== idx))}
                              className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400"
                              title="Kaldır"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        {extendedRelatives.length > 0 && (
                          <div className="text-[10px] text-slate-500">
                            Hayatta seçtiğiniz akrabalar oyun içinde devlet kademelerinde görev alabilir ve kuracağınız kukla devletlerin başına geçebilir.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="pt-1">
              <input
                value={customCountryName}
                onChange={(e) => setCustomCountryName(e.target.value)}
                placeholder={`${t.countryName} (${selectedScenarioMeta?.nameTR || selectedMeta?.nameTR})`}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* 2 Leader Traits */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">{t.traits}</div>
            <div className="grid grid-cols-1 gap-1.5">
              {LEADER_TRAITS.map((tr) => {
                const active = traits.includes(tr.id);
                return (
                  <button
                    key={tr.id}
                    onClick={() => toggleTrait(tr.id)}
                    className={`text-left p-2 rounded border text-xs ${
                      active ? 'bg-amber-500/15 border-amber-500 text-amber-100' : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-semibold">{lang === 'tr' ? tr.nameTR : tr.nameEN}</div>
                    <div className="text-[11px] text-slate-400">{lang === 'tr' ? tr.descTR : tr.descEN}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Column 3: Halk / Etnik Köken (38), Religion (10), Government (5) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  {lang === 'en' ? 'People / Ethnicity (38 Options)' : 'Halk / Etnik Köken (38 Seçenek)'}
                </label>
                {isAltHistory && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-300 text-[10px] font-semibold whitespace-nowrap shrink-0">
                    {lang === 'en' ? 'Alternate History' : 'Alternatif Tarih'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  value={peopleSearch}
                  onChange={(e) => setPeopleSearch(e.target.value)}
                  placeholder={lang === 'en' ? 'Search people / language...' : 'Halk / dil ailesi ara...'}
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100"
                />
                <select
                  value={peopleGroupFilter}
                  onChange={(e) => setPeopleGroupFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="all">{lang === 'en' ? 'All Regions (6 Groups)' : 'Tüm Bölgeler (6 Grup)'}</option>
                  {PEOPLE_GROUPS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nameTR}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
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
                      className={`w-full text-left p-2 rounded border text-xs transition ${
                        selected
                          ? 'bg-amber-500/15 border-amber-500 text-amber-100'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{p.nameTR}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">{grp?.nameTR}</span>
                      </div>
                      <div className="text-[10px] text-sky-300 mt-0.5">
                        {p.regionTR} · Dil Ailesi: {p.languageFamilyTR}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{p.descTR}</div>
                      <div className="text-[10px] text-emerald-400 mt-0.5">{p.bonusSummaryTR}</div>
                    </button>
                  );
                })}
              </div>

              {activePeople && (
                <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[11px] space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-300">Seçili: {activePeople.nameTR}</span>
                    {isAltHistory && (
                      <span className="text-[10px] text-amber-300">Alternatif Tarih</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {activePeople.regionTR} · {activePeople.languageFamilyTR}
                  </div>
                  <div className="text-[10px] text-emerald-400">{activePeople.bonusSummaryTR}</div>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-amber-400 block mb-1.5">
                {t.religion} ({lang === 'en' ? '10 Options' : '10 Seçenek'})
              </label>
              <select
                value={religionId}
                onChange={(e) => setReligionId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-2 text-xs text-slate-100"
              >
                {RELIGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {lang === 'tr' ? r.nameTR : r.nameEN}
                  </option>
                ))}
              </select>
              {activeRel && (
                <div className="mt-1.5 p-2 rounded bg-slate-950 border border-slate-800 text-[11px]">
                  <div className="text-emerald-400">+ {lang === 'tr' ? activeRel.prosTR : activeRel.prosEN}</div>
                  <div className="text-rose-400">− {lang === 'tr' ? activeRel.consTR : activeRel.consEN}</div>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-amber-400 block mb-1.5">
                {t.government} ({lang === 'en' ? '5 Systems' : '5 Sistem'})
              </label>
              <div className="space-y-1.5">
                {GOVERNMENTS.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => setGovernment(g.id)}
                    className={`w-full text-left p-2 rounded border text-xs ${
                      government === g.id
                        ? 'bg-amber-500/15 border-amber-500 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-semibold">{lang === 'tr' ? g.nameTR : g.nameEN}</div>
                    <div className="text-[11px] text-emerald-400">+ {lang === 'tr' ? g.prosTR : g.prosEN}</div>
                    <div className="text-[11px] text-rose-400">− {lang === 'tr' ? g.consTR : g.consEN}</div>
                  </button>
                ))}
              </div>
              {activeGov && (
                <div className="mt-2 text-[11px] text-slate-400">
                  {activeGov.hasElections
                    ? lang === 'en'
                      ? 'Parliamentary/presidential elections are held every 5 years.'
                      : '5 yılda bir meclis/başkanlık seçimi yapılır.'
                    : lang === 'en'
                    ? 'Authoritarian rule without elections; carries coup and sanction risk.'
                    : 'Seçimsiz otoriter yönetim; darbe ve yaptırım riski.'}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
