import React, { useEffect, useState } from 'react';
import {
  Play,
  RotateCcw,
  Users,
  Sliders,
  Edit3,
  Upload,
  Dices,
  Trash2,
  Copy,
  Check,
  Wifi,
  Move,
  FolderOpen,
  ArrowRight,
  Globe,
  X,
  BookOpen,
} from 'lucide-react';
import { GameSettings, ScenarioId, UserProfile } from '../types/game';
import { TRANSLATIONS } from '../i18n/translations';
import { PortraitAvatar } from './PortraitAvatar';
import { GameGuideModal } from './GameGuideModal';
import { generateRandomDNA } from '../visuals/portrait';
import { SaveSlotMeta, deleteSaveById, listAllSaves } from '../network/saveSystem';
import { safeApiFetch } from '../network/apiClient';
import { RoomLobbyState } from '../network/multiplayer';
import { WorldMapRaw } from '../engine/state';
import { SCENARIOS } from '../data/factionsAndLore';
import { getSpecialStatesForScenario } from '../data/specialStatesCatalog';
import menuBackdrop from '../assets/images/menu_warroom_globe_1797688399169.jpg';
import appEmblem from '../assets/images/war_of_nations_emblem_1797586333459.jpg';

interface Props {
  profile: UserProfile;
  settings: GameSettings;
  mapData: WorldMapRaw | null;
  lobby: RoomLobbyState | null;
  mpError: string | null;
  onUpdateProfile: (p: UserProfile) => void;
  onUpdateSettings: (s: GameSettings) => void;
  onOpenSetup: () => void;
  onContinueLastSave: () => void;
  onLoadSave: (saveId: string) => void;
  onCreateMpRoom: (countryId: string, scenarioId: ScenarioId, savedSaveId?: string) => void;
  onJoinMpRoom: (code: string) => void;
  onUpdateMpCountry: (countryId: string) => void;
  onStartMpGame: () => void;
  onLeaveMpLobby: () => void;
  onOpenEditor: () => void;
  onOpenLabelEditor: () => void;
}

export const MainMenu: React.FC<Props> = ({
  profile,
  settings,
  mapData,
  lobby,
  mpError,
  onUpdateProfile,
  onUpdateSettings,
  onOpenSetup,
  onContinueLastSave,
  onLoadSave,
  onCreateMpRoom,
  onJoinMpRoom,
  onUpdateMpCountry,
  onStartMpGame,
  onLeaveMpLobby,
  onOpenEditor,
  onOpenLabelEditor,
}) => {
  const isEn = settings.language === 'en';
  const t = TRANSLATIONS[settings.language];
  const [panel, setPanel] = useState<'home' | 'saves' | 'mp' | 'settings'>('home');
  const [showGuide, setShowGuide] = useState(false);
  const [saves, setSaves] = useState<SaveSlotMeta[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [mpScenario, setMpScenario] = useState<ScenarioId>('2026');
  const [mpCountry, setMpCountry] = useState('TUR');
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    listAllSaves(profile.playerId).then(setSaves).catch(() => {});
  }, [profile.playerId, panel]);

  useEffect(() => {
    safeApiFetch('/api/network-info')
      .then((r) => (r && r.ok ? r.json() : null))
      .then((d) => {
        if (d) setLanIps((d as { lanIps?: string[] }).lanIps || []);
      })
      .catch(() => {});
  }, []);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProfile({ ...profile, avatarDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const mpSaves = saves.filter((s) => s.mode === 'multiplayer');
  const specialAddedCount = mapData
    ? getSpecialStatesForScenario('2026').filter(
        (s) => !mapData.countries.some((c) => c.iso3 === s.iso3)
      ).length
    : 21;
  const totalCountries = (mapData?.countries.length ?? 195) + specialAddedCount;
  const totalProvinces = (mapData?.provinces.length ?? 3556) + specialAddedCount;
  const fmtCount = (n: number) => n.toLocaleString(isEn ? 'en-US' : 'tr-TR');

  return (
    <div className="min-h-screen w-full bg-[#060b14] text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Full-viewport atmospheric war-room backdrop */}
      <img
        src={menuBackdrop}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover object-center scale-[1.01]"
      />
      {/* Measured contrast scrim so typography remains crisp over the globe */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#050912]/94 via-[#060b14]/78 to-[#060b14]/48"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#050912]/72 via-transparent to-[#050912]/88"
      />

      {/* Minimal 3-Zone Top Navigation Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-6 lg:px-10 py-4 border-b border-white/10 bg-[#060b14]/45 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#091322] border border-amber-400/40 overflow-hidden shadow-md shrink-0">
            <img
              src={appEmblem}
              alt={t.appTitle}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base sm:text-lg font-bold tracking-[0.08em] text-amber-300 uppercase truncate">
              {t.appTitle}
            </div>
            <div className="text-[11px] tracking-wide text-slate-300/80 truncate">{t.appSubtitle}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center rounded-lg bg-slate-950/70 border border-white/15 p-0.5 text-xs font-semibold">
            {([
              ['tr', 'TR'],
              ['en', 'EN'],
            ] as const).map(([code, lbl]) => (
              <button
                key={code}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, language: code })}
                className={`px-2.5 py-1 rounded-md transition whitespace-nowrap shrink-0 ${
                  settings.language === code
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPanel(panel === 'settings' ? 'home' : 'settings')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
              panel === 'settings'
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-slate-950/65 border-white/15 text-slate-200 hover:border-amber-400/50 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {t.settings}
          </button>
        </div>
      </header>

      {/* Main Asymmetric Hero & Contextual Panel */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Open Hero Column */}
        <section className="lg:col-span-6 space-y-7">
          <div className="space-y-4">
            <div className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-400/90 flex items-center gap-2">
              <Globe className="w-3.5 h-3.5" />
              <span>{t.cmdCenter}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl xl:text-[56px] font-bold tracking-tight text-white leading-[1.06] drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
              {t.heroHeadline}
            </h1>
            <p className="text-sm sm:text-base text-slate-200/85 max-w-xl leading-relaxed">
              {t.heroDesc}
            </p>
          </div>

          {/* Primary & Secondary Action Stack */}
          <div className="space-y-3 max-w-lg">
            <button
              type="button"
              onClick={onOpenSetup}
              className="group w-full py-4 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-base flex items-center justify-between transition shadow-[0_12px_36px_rgba(245,158,11,0.28)]"
            >
              <span className="flex items-center gap-3 whitespace-nowrap">
                <Play className="w-5 h-5 fill-current" />
                <span>{t.newGame}</span>
              </span>
              <span className="flex items-center gap-2 text-xs font-semibold opacity-85 whitespace-nowrap">
                <span className="tabular-nums">
                  {isEn ? `${fmtCount(totalCountries)} Nations` : `${fmtCount(totalCountries)} Ülke`}
                </span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onContinueLastSave}
                disabled={saves.length === 0}
                className="py-3 px-4 rounded-xl bg-slate-900/75 hover:bg-slate-800/85 disabled:opacity-40 disabled:cursor-not-allowed border border-white/15 text-slate-100 font-medium text-sm flex items-center justify-between gap-2 backdrop-blur-md transition whitespace-nowrap"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <RotateCcw className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">{t.continueLastSave}</span>
                </span>
                {saves[0] && (
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">{saves[0].dateStr}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setPanel(panel === 'mp' ? 'home' : 'mp')}
                className={`py-3 px-4 rounded-xl border font-medium text-sm flex items-center justify-between gap-2 backdrop-blur-md transition whitespace-nowrap ${
                  panel === 'mp' || lobby
                    ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                    : 'bg-slate-900/75 hover:bg-sky-500/15 border-white/15 hover:border-sky-400/40 text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{t.multiplayer}</span>
                </span>
                <span className="text-[11px] text-sky-300/90 shrink-0">LAN</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPanel(panel === 'saves' ? 'home' : 'saves')}
                className={`px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition whitespace-nowrap shrink-0 ${
                  panel === 'saves'
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'bg-slate-950/55 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                <span className="tabular-nums">
                  {t.savedGames} ({saves.length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="px-3.5 py-2 rounded-lg bg-slate-950/55 hover:bg-slate-900/80 border border-white/10 hover:border-amber-400/50 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-2 transition whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>{isEn ? 'Guide' : 'Bilgi'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenEditor}
                className="px-3.5 py-2 rounded-lg bg-slate-950/55 hover:bg-slate-900/80 border border-white/10 hover:border-white/25 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-2 transition whitespace-nowrap shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                <span>{t.scenarioEditor}</span>
              </button>

              <button
                type="button"
                onClick={onOpenLabelEditor}
                className="px-3.5 py-2 rounded-lg bg-slate-950/55 hover:bg-slate-900/80 border border-white/10 hover:border-white/25 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-2 transition whitespace-nowrap shrink-0"
              >
                <Move className="w-3.5 h-3.5 text-sky-400" />
                <span>{t.labelEditor}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right Glass Showcase / Contextual Sub-panel */}
        <section className="lg:col-span-6 w-full">
          {panel === 'home' && !lobby && (
            <div className="bg-[#09111f]/74 backdrop-blur-xl border border-white/12 rounded-2xl p-6 shadow-[0_24px_64px_rgba(0,0,0,0.48)] space-y-6">
              {/* Commander Profile */}
              <div className="flex items-center gap-4 pb-5 border-b border-white/10">
                <PortraitAvatar
                  dna={profile.customDna}
                  age={42}
                  customImageUrl={profile.avatarDataUrl}
                  portraitStyle={settings.portraitStyle || 'realistic'}
                  size={74}
                  className="rounded-xl border-amber-400/45 shadow-lg"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    {t.playerProfile}
                  </div>
                  <input
                    value={profile.username}
                    onChange={(e) => onUpdateProfile({ ...profile, username: e.target.value })}
                    maxLength={28}
                    placeholder={t.username}
                    className="w-full bg-slate-950/70 border border-white/15 rounded-lg px-3 py-1.5 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 transition"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          avatarDataUrl: undefined,
                          customDna: generateRandomDNA(profile.customDna.gender, 'military'),
                        })
                      }
                      className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 flex items-center gap-1.5 whitespace-nowrap transition"
                    >
                      <Dices className="w-3.5 h-3.5 text-amber-400" />
                      {t.randomizeAvatar}
                    </button>
                    <label className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition">
                      <Upload className="w-3.5 h-3.5 text-sky-400" />
                      {t.uploadAvatar}
                      <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                    </label>
                  </div>
                </div>
              </div>

              {/* Clean Feature Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-950/55 border border-white/10">
                  <div className="text-amber-300 font-semibold tabular-nums">
                    {isEn ? `${fmtCount(totalCountries)} Nations` : `${fmtCount(totalCountries)} Ülke`}
                  </div>
                  <div className="text-slate-400 mt-1 tabular-nums">
                    {isEn ? `${fmtCount(totalProvinces)} Provinces` : `${fmtCount(totalProvinces)} Eyalet`}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950/55 border border-white/10">
                  <div className="text-sky-300 font-semibold">
                    {isEn ? 'Live Strategy' : 'Gerçek Zamanlı'}
                  </div>
                  <div className="text-slate-400 mt-1">
                    {isEn ? 'Diplomacy, Economy & War' : 'Diplomasi, Ekonomi & Savaş'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950/55 border border-white/10">
                  <div className="text-emerald-300 font-semibold">
                    {isEn ? 'Dynasty & Aging' : 'Aile & Yaşlanma'}
                  </div>
                  <div className="text-slate-400 mt-1">
                    {isEn ? 'Realistic Portraits' : 'Gerçekçi İnsan Portreleri'}
                  </div>
                </div>
              </div>

              {/* Clean Footer Summary */}
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span className="tabular-nums">
                  {isEn ? '38 Peoples · 10 Religions · 5 Regimes' : '38 Halk · 10 Din · 5 Rejim'}
                </span>
                <span>{t.mapWater}</span>
              </div>
            </div>
          )}

          {panel === 'saves' && (
            <div className="bg-[#09111f]/86 backdrop-blur-xl border border-white/12 rounded-2xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="font-display text-base font-semibold text-amber-300">{t.savedCampaigns}</h3>
                <button
                  type="button"
                  onClick={() => setPanel('home')}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition"
                  aria-label={t.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {saves.length === 0 ? (
                <div className="text-sm text-slate-400 py-14 text-center">{t.noSavesYet}</div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {saves.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-white/10 hover:border-white/20 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 truncate">{s.name}</div>
                        <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                          {s.scenarioId} · {s.dateStr} · {s.mode === 'multiplayer' ? t.multiplayer : t.singleplayer}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLoadSave(s.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap transition"
                        >
                          {t.loadBtn}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteSaveById(s.id);
                            setSaves((prev) => prev.filter((x) => x.id !== s.id));
                          }}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-400 hover:text-rose-200 transition"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {(panel === 'mp' || lobby) && (
            <div className="bg-[#09111f]/86 backdrop-blur-xl border border-white/12 rounded-2xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="font-display text-base font-semibold text-sky-300 flex items-center gap-2">
                  <Wifi className="w-4 h-4" />
                  {t.multiplayer}
                </h3>
                {!lobby && (
                  <button
                    type="button"
                    onClick={() => setPanel('home')}
                    className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition"
                    aria-label={t.close}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {mpError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                  {isEn
                    ? `Room not found or connection error (${mpError}).`
                    : `Oda bulunamadı veya bağlantı hatası (${mpError}).`}
                </div>
              )}

              {!lobby ? (
                <div className="space-y-4">
                  {lanIps.length > 0 && (
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-white/10 text-xs text-slate-300">
                      <div className="text-slate-400 mb-1">{t.lanAddressHint}</div>
                      <div className="font-mono-num text-amber-300 break-all">
                        {lanIps.map((ip) => `http://${ip}:3000`).join(' · ')}
                      </div>
                    </div>
                  )}

                  {/* Join by Room Code */}
                  <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-300">{t.joinRoom}</div>
                    <div className="flex gap-2">
                      <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="TWON-X7K"
                        className="flex-1 bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-sm font-mono-num uppercase text-slate-100 focus:outline-none focus:border-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() => joinCode.trim() && onJoinMpRoom(joinCode.trim())}
                        className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-sm font-semibold text-white whitespace-nowrap transition"
                      >
                        {t.join}
                      </button>
                    </div>
                  </div>

                  {/* Host New Room */}
                  <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-3">
                    <div className="text-xs font-semibold text-slate-300">{t.hostLanGame}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={mpScenario}
                        onChange={(e) => setMpScenario(e.target.value as ScenarioId)}
                        className="bg-slate-900 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-slate-100"
                      >
                        {SCENARIOS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {isEn ? s.nameEN : s.nameTR}
                          </option>
                        ))}
                      </select>
                      <select
                        value={mpCountry}
                        onChange={(e) => setMpCountry(e.target.value)}
                        className="bg-slate-900 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-slate-100"
                      >
                        {(mapData?.countries || []).map((c) => (
                          <option key={c.iso3} value={c.iso3}>
                            {isEn ? c.nameEN : c.nameTR} ({c.iso3})
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCreateMpRoom(mpCountry, mpScenario)}
                      className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition"
                    >
                      {t.createRoom}
                    </button>

                    {mpSaves.length > 0 && (
                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <div className="text-xs text-slate-400">{t.loadMpSave}</div>
                        {mpSaves.map((ms) => (
                          <button
                            key={ms.id}
                            type="button"
                            onClick={() => onCreateMpRoom(ms.countryId, ms.scenarioId as ScenarioId, ms.id)}
                            className="w-full text-left px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs flex justify-between transition"
                          >
                            <span className="truncate">{ms.name}</span>
                            <span className="text-amber-300 font-mono-num shrink-0">{t.openRoomBtn}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Active Lobby View */
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/75 border border-sky-400/35">
                    <div>
                      <div className="text-xs text-slate-400">{t.roomCode}</div>
                      <div className="text-xl font-mono-num font-bold text-amber-300 tracking-wider">
                        {lobby.code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(lobby.code);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-slate-100 flex items-center gap-1.5 whitespace-nowrap transition"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {t.copyBtn}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs text-slate-400 tabular-nums">
                      {t.playersInRoom} ({lobby.players.length})
                    </div>
                    {lobby.players.map((p) => {
                      const isMe = p.playerId === profile.playerId;
                      return (
                        <div
                          key={p.playerId}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-950/70 border border-white/10"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-sm font-medium text-slate-100 truncate">{p.username}</span>
                            {p.isHost && (
                              <span className="text-[11px] font-semibold text-amber-300 shrink-0">HOST</span>
                            )}
                          </div>
                          {isMe && !lobby.hasSavedSnapshot ? (
                            <select
                              value={p.countryId}
                              onChange={(e) => onUpdateMpCountry(e.target.value)}
                              className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-xs text-slate-100"
                            >
                              {(mapData?.countries || []).map((c) => (
                                <option key={c.iso3} value={c.iso3}>
                                  {isEn ? c.nameEN : c.nameTR}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs font-mono-num text-amber-300">{p.countryId}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-2 pt-2">
                    {lobby.hostId === profile.playerId ? (
                      <button
                        type="button"
                        onClick={onStartMpGame}
                        className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white transition"
                      >
                        {t.startGame}
                      </button>
                    ) : (
                      <div className="flex-1 py-2.5 rounded-lg bg-slate-800 text-center text-xs text-slate-300">
                        {t.waitingHost}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={onLeaveMpLobby}
                      className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-xs text-slate-200 transition"
                    >
                      {t.leaveBtn}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {panel === 'settings' && (
            <div className="bg-[#09111f]/86 backdrop-blur-xl border border-white/12 rounded-2xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="font-display text-base font-semibold text-amber-300">{t.settings}</h3>
                <button
                  type="button"
                  onClick={() => setPanel('home')}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition"
                  aria-label={t.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-sm max-h-[460px] overflow-y-auto pr-1">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">{t.language}</label>
                  <select
                    value={settings.language}
                    onChange={(e) => onUpdateSettings({ ...settings, language: e.target.value as GameSettings['language'] })}
                    className="w-full bg-slate-950/80 border border-white/15 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="tr">Türkçe (TR)</option>
                    <option value="en">English (EN)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 flex justify-between mb-1">
                    <span>{t.volume}</span>
                    <span className="tabular-nums">{settings.muted ? t.mutedLabel : `${settings.volume}%`}</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.volume}
                    onChange={(e) => onUpdateSettings({ ...settings, volume: Number(e.target.value), muted: false })}
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 flex justify-between mb-1">
                    <span>{t.sensitivity}</span>
                    <span className="tabular-nums">{settings.sensitivity.toFixed(1)}x</span>
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={settings.sensitivity}
                    onChange={(e) => onUpdateSettings({ ...settings, sensitivity: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-100">{t.fontSizeLabel}</span>
                    <span className="text-xs text-amber-300 tabular-nums font-semibold">
                      {Math.round((settings.fontScale ?? 1.0) * 100)}% ({(settings.fontScale ?? 1.0).toFixed(2)}x)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.25}
                    step={0.05}
                    value={settings.fontScale ?? 1.0}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        fontScale: Math.max(0.85, Math.min(1.25, Number(Number(e.target.value).toFixed(2)))),
                      })
                    }
                    className="w-full accent-amber-500"
                  />
                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    {([
                      [0.85, t.fontSmallest],
                      [1.0, t.fontNormal],
                      [1.25, t.fontLargest],
                    ] as const).map(([val, lbl]) => {
                      const active = Math.abs((settings.fontScale ?? 1.0) - val) < 0.01;
                      return (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, fontScale: val })}
                          className={`py-1.5 rounded-lg font-semibold border transition whitespace-nowrap ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {lbl} ({val.toFixed(2)}x)
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950/70 border border-white/10 cursor-pointer">
                  <div>
                    <div className="text-sm text-slate-100">{t.lowSpecMode}</div>
                    <div className="text-xs text-slate-400">
                      {isEn ? 'High-clarity smooth 60 FPS map mode' : 'Eski sistemlerde ekstra net ve akıcı 60 FPS harita modu'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.lowSpecMode}
                    onChange={(e) => onUpdateSettings({ ...settings, lowSpecMode: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950/70 border border-white/10 cursor-pointer">
                  <div>
                    <div className="text-sm text-slate-100">{isEn ? 'Wave Animation' : 'Dalga Animasyonu'}</div>
                    <div className="text-xs text-slate-400">
                      {isEn
                        ? (settings.waveAnimationEnabled ?? true) ? 'On — Sea waves and coastal foam' : 'Off'
                        : (settings.waveAnimationEnabled ?? true) ? 'Açık — Deniz dalgaları ve kıyı köpüğü efekti' : 'Kapalı'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.waveAnimationEnabled ?? true}
                    onChange={(e) => onUpdateSettings({ ...settings, waveAnimationEnabled: e.target.checked })}
                    className="w-4 h-4 accent-sky-500"
                  />
                </label>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-white/10 space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="text-sm text-slate-100">{isEn ? 'Auto-Save' : 'Otomatik Kayıt'}</div>
                      <div className="text-xs text-slate-400">
                        {isEn
                          ? settings.autoSaveEnabled ? `Saves every ${settings.autoSaveIntervalMonths || 1} month(s)` : 'Disabled — manual save only'
                          : settings.autoSaveEnabled ? `Her ${settings.autoSaveIntervalMonths || 1} ayda bir otomatik kaydeder` : 'Kapalı — yalnızca elle kayıt'}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.autoSaveEnabled}
                      onChange={(e) => onUpdateSettings({ ...settings, autoSaveEnabled: e.target.checked })}
                      className="w-4 h-4 accent-emerald-500"
                    />
                  </label>
                  {settings.autoSaveEnabled && (
                    <div className="grid grid-cols-3 gap-1.5 text-xs pt-1">
                      {([1, 3, 6] as const).map((mo) => {
                        const active = (settings.autoSaveIntervalMonths || 1) === mo;
                        return (
                          <button
                            key={mo}
                            type="button"
                            onClick={() => onUpdateSettings({ ...settings, autoSaveIntervalMonths: mo })}
                            className={`py-1.5 rounded-lg font-semibold border transition ${
                              active
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {isEn ? `Every ${mo}m` : `${mo} Ay`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/10">
                    <div>
                      <div className="text-sm text-slate-100">{isEn ? 'Pause on Major Event' : 'Önemli Olayda Duraklat'}</div>
                      <div className="text-xs text-slate-400">
                        {isEn ? 'Automatically pause when major crises arrive' : 'Büyük kriz ve savaş olaylarında zamanı durdur'}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.pauseOnMajorEvent ?? true}
                      onChange={(e) => onUpdateSettings({ ...settings, pauseOnMajorEvent: e.target.checked })}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/10">
                    <div>
                      <div className="text-sm text-slate-100">{isEn ? 'Border & Naval Warnings' : 'Sınır & Donanma Uyarıları'}</div>
                      <div className="text-xs text-slate-400">
                        {isEn ? 'Neighboring leaders react to troop buildups' : 'Sınıra/kıyıya asker sevk edilince komşu liderler tepki verir'}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.borderAlertsEnabled ?? true}
                      onChange={(e) => onUpdateSettings({ ...settings, borderAlertsEnabled: e.target.checked })}
                      className="w-4 h-4 accent-sky-500"
                    />
                  </label>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-100">
                      {isEn ? 'Non-State Armed Group Activity' : 'Devlet Dışı Örgüt Aktivitesi'}
                    </span>
                    <span className="text-xs text-amber-300 font-semibold">
                      {(settings.armedGroupActivity || 'normal') === 'off'
                        ? isEn ? 'Off' : 'Kapalı'
                        : settings.armedGroupActivity === 'low'
                        ? isEn ? 'Low' : 'Düşük'
                        : settings.armedGroupActivity === 'high'
                        ? isEn ? 'High' : 'Yüksek'
                        : 'Normal'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-xs">
                    {([
                      ['off', isEn ? 'Off' : 'Kapalı'],
                      ['low', isEn ? 'Low' : 'Düşük'],
                      ['normal', 'Normal'],
                      ['high', isEn ? 'High' : 'Yüksek'],
                    ] as const).map(([val, lbl]) => {
                      const active = (settings.armedGroupActivity || 'normal') === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, armedGroupActivity: val })}
                          className={`py-1.5 rounded-lg font-semibold border transition ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-white/10 space-y-2.5 text-xs">
                  <div>
                    <div className="text-slate-300 font-medium mb-1.5">
                      {t.armyDisplayMode} & {t.armySymbolStyle}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 mb-1.5">
                      {([
                        ['detailed', t.armyDetailed],
                        ['simple', t.armySimple],
                        ['off', t.armyOff],
                      ] as const).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, armyDisplayMode: val })}
                          className={`py-1.5 rounded-lg font-semibold border transition ${
                            (settings.armyDisplayMode || 'detailed') === val
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-white/10 text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        ['nato', t.natoSymbols],
                        ['badge', t.badgeSymbols],
                      ] as const).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, armySymbolStyle: val })}
                          className={`py-1.5 rounded-lg font-semibold border transition ${
                            (settings.armySymbolStyle || 'nato') === val
                              ? 'bg-sky-500 text-slate-950 border-sky-400'
                              : 'bg-slate-900 border-white/10 text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                    <div>
                      <div className="text-slate-400 mb-1">{t.portraitStyleLabel}</div>
                      <select
                        value={settings.portraitStyle || 'realistic'}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, portraitStyle: e.target.value as GameSettings['portraitStyle'] })
                        }
                        className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                      >
                        <option value="realistic">{t.portraitRealistic}</option>
                        <option value="illustration">{t.portraitIllustration}</option>
                        <option value="simple">{t.portraitSimple}</option>
                      </select>
                    </div>
                    <div>
                      <div className="text-slate-400 mb-1">{t.eventFrequencyLabel}</div>
                      <select
                        value={settings.eventFrequency || 'normal'}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, eventFrequency: e.target.value as GameSettings['eventFrequency'] })
                        }
                        className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                      >
                        <option value="off">{t.freqOff}</option>
                        <option value="rare">{t.freqRare}</option>
                        <option value="normal">{t.freqNormal}</option>
                        <option value="frequent">{t.freqFrequent}</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-white/10 space-y-2.5 text-xs">
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>{t.zoomSensitivity}</span>
                      <span className="tabular-nums text-amber-300">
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
                        onUpdateSettings({ ...settings, zoomSensitivity: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>{t.unitBadgeScale}</span>
                      <span className="tabular-nums text-sky-300">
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
                        onUpdateSettings({ ...settings, unitBadgeScale: Number(e.target.value) })
                      }
                      className="w-full accent-sky-500"
                    />
                  </div>
                  <div>
                    <div className="text-slate-300 font-medium mb-1.5">{t.foreignUnitVisibility}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        ['war_only', t.visWarOnly],
                        ['war_and_border', t.visWarAndBorder],
                        ['all', t.visAll],
                      ] as const).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, foreignUnitVisibility: val })}
                          className={`py-1.5 px-1.5 rounded-lg font-semibold border transition truncate ${
                            (settings.foreignUnitVisibility || 'war_only') === val
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
      {showGuide && (
        <GameGuideModal lang={settings.language} onClose={() => setShowGuide(false)} />
      )}
    </div>
  );
};
