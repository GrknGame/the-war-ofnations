import React, { useMemo, useState } from 'react';
import { Dices, Search, ArrowLeft, Play } from 'lucide-react';
import {
  CIVILIZATIONS,
  GOVERNMENTS,
  HISTORICAL_CHARACTERS,
  LEADER_TRAITS,
  RELIGIONS,
  SCENARIOS,
} from '../data/factionsAndLore';
import { GameSetupOptions, WorldMapRaw } from '../engine/state';
import { GovernmentType, Language, PortraitDNA, ScenarioId } from '../types/game';
import { TRANSLATIONS } from '../i18n/translations';
import { PortraitAvatar } from './PortraitAvatar';
import { generateRandomDNA } from '../visuals/portrait';
import { generateRandomPartyName } from '../data/politicalParties';

interface Props {
  mapData: WorldMapRaw;
  lang: Language;
  onCancel: () => void;
  onStart: (opts: GameSetupOptions) => void;
}

export const SetupModal: React.FC<Props> = ({ mapData, lang, onCancel, onStart }) => {
  const t = TRANSLATIONS[lang];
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
  const [customPartyName, setCustomPartyName] = useState('');
  const [leaderName, setLeaderName] = useState('Alparslan Demir');
  const [leaderAge, setLeaderAge] = useState(42);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [civilizationId, setCivilizationId] = useState(selectedMeta?.civ || 'ottoman');
  const [religionId, setReligionId] = useState(selectedMeta?.rel || 'islam');
  const [government, setGovernment] = useState<GovernmentType>(selectedMeta?.gov || 'republic');
  const [traits, setTraits] = useState<string[]>(['charismatic_orator', 'econ_professor']);
  const [dna, setDna] = useState<PortraitDNA>(generateRandomDNA('male', 'suit'));

  const handleSelectCountry = (iso3: string) => {
    setCountryId(iso3);
    const meta = mapData.countries.find((c) => c.iso3 === iso3);
    if (meta) {
      setCivilizationId(meta.civ);
      setReligionId(meta.rel);
      setGovernment(meta.gov);
      setCustomCountryName('');
      setCustomPartyName('');
    }
  };

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mapData.countries.filter((c) => {
      if (regionFilter !== 'all' && c.region !== regionFilter) return false;
      if (!q) return true;
      return (
        c.nameTR.toLowerCase().includes(q) ||
        c.nameEN.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q)
      );
    });
  }, [mapData.countries, regionFilter, search]);

  const toggleTrait = (id: string) => {
    setTraits((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const activeCiv = CIVILIZATIONS.find((c) => c.id === civilizationId);
  const activeRel = RELIGIONS.find((r) => r.id === religionId);
  const activeGov = GOVERNMENTS.find((g) => g.id === government);

  return (
    <div className="min-h-screen w-full bg-[#090e17] text-slate-100 flex flex-col">
      <header className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
        <button
          onClick={onCancel}
          className="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-300 hover:text-white flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t.back}
        </button>
        <h2 className="font-display text-lg text-amber-400 tracking-wide">
          {t.newGame} — {selectedMeta?.nameTR}
        </h2>
        <button
          onClick={() =>
            onStart({
              scenarioId,
              countryId,
              useHistoricalLeader: Boolean(histPreset && useHistoricalLeader),
              customCountryName: customCountryName.trim() || undefined,
              customPartyName: customPartyName.trim() || undefined,
              leaderName,
              leaderAge,
              gender,
              civilizationId,
              religionId,
              government,
              traits,
              dna: { ...dna, gender },
            })
          }
          className="px-5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2"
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
                onClick={() => setScenarioId(s.id)}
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
                ['all', 'Tümü'],
                ['mena', 'MENA'],
                ['west', 'Avrupa/Batı'],
                ['asia', 'Asya'],
                ['africa', 'Afrika'],
                ['latam', 'Latin Am.'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setRegionFilter(k)}
                  className={`px-2 py-0.5 rounded text-[11px] ${
                    regionFilter === k ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-950 text-slate-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="max-h-[300px] overflow-y-auto space-y-1 pr-1">
              {filteredCountries.map((c) => (
                <button
                  key={c.iso3}
                  onClick={() => handleSelectCountry(c.iso3)}
                  className={`w-full text-left px-2.5 py-2 rounded border text-xs flex items-center justify-between ${
                    countryId === c.iso3
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="truncate">
                    <span className="text-slate-500 font-mono-num mr-1.5">#{c.rank}</span>
                    {lang === 'tr' ? c.nameTR : c.nameEN}
                  </span>
                  <span className="text-[11px] font-mono-num text-amber-400 shrink-0">{c.currencyCode}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Column 2: Leader & Portrait Customizer */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">Lider & Devlet Kimliği</span>
              {histPreset && (
                <div className="flex rounded overflow-hidden border border-slate-700 text-[11px]">
                  <button
                    onClick={() => setUseHistoricalLeader(true)}
                    className={`px-2 py-1 ${useHistoricalLeader ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-950 text-slate-400'}`}
                  >
                    {t.historicalLeader}
                  </button>
                  <button
                    onClick={() => setUseHistoricalLeader(false)}
                    className={`px-2 py-1 ${!useHistoricalLeader ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-950 text-slate-400'}`}
                  >
                    {t.customLeader}
                  </button>
                </div>
              )}
            </div>

            {histPreset && useHistoricalLeader ? (
              <div className="p-3 rounded bg-slate-950 border border-slate-800 flex items-center gap-3">
                <PortraitAvatar dna={histPreset.dna} age={histPreset.age} size={76} />
                <div>
                  <div className="font-semibold text-slate-100">{histPreset.name}</div>
                  <div className="text-xs text-slate-400">Yaş {histPreset.age} · Tarihi Lider</div>
                  <div className="text-[11px] text-amber-400 mt-1">
                    Askeri {histPreset.stats.military || 32} · Diplomasi {histPreset.stats.diplomacy || 32}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <PortraitAvatar dna={{ ...dna, gender }} age={leaderAge} size={76} />
                  <div className="flex-1 space-y-1.5">
                    <input
                      value={leaderName}
                      onChange={(e) => setLeaderName(e.target.value)}
                      placeholder={t.leaderName}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
                    />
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
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <input
                value={customCountryName}
                onChange={(e) => setCustomCountryName(e.target.value)}
                placeholder={`${t.countryName} (${selectedMeta?.nameTR})`}
                className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1">
                <input
                  value={customPartyName}
                  onChange={(e) => setCustomPartyName(e.target.value)}
                  placeholder={
                    !useHistoricalLeader || customCountryName.trim()
                      ? `${t.rulingParty} (Boşsa rastgele)`
                      : `${t.rulingParty}`
                  }
                  className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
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

        {/* Column 3: Civilization (20), Religion (10), Government (5) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-amber-400 block mb-1.5">
                {t.civilization} (20 Seçenek)
              </label>
              <select
                value={civilizationId}
                onChange={(e) => setCivilizationId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-2 text-xs text-slate-100"
              >
                {CIVILIZATIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'tr' ? c.nameTR : c.nameEN}
                  </option>
                ))}
              </select>
              {activeCiv && (
                <div className="mt-1.5 p-2 rounded bg-slate-950 border border-slate-800 text-[11px]">
                  <div className="text-emerald-400">+ {lang === 'tr' ? activeCiv.prosTR : activeCiv.prosEN}</div>
                  <div className="text-rose-400">− {lang === 'tr' ? activeCiv.consTR : activeCiv.consEN}</div>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-amber-400 block mb-1.5">
                {t.religion} (10 Seçenek)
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
                {t.government} (5 Sistem)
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
                  {activeGov.hasElections ? '5 yılda bir meclis/başkanlık seçimi yapılır.' : 'Seçimsiz otoriter yönetim; darbe ve yaptırım riski.'}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
