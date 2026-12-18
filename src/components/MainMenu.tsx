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
} from 'lucide-react';
import { GameSettings, ScenarioId, UserProfile } from '../types/game';
import { TRANSLATIONS } from '../i18n/translations';
import { PortraitAvatar } from './PortraitAvatar';
import { generateRandomDNA } from '../visuals/portrait';
import { SaveSlotMeta, deleteSaveById, listAllSaves } from '../network/saveSystem';
import { RoomLobbyState } from '../network/multiplayer';
import { WorldMapRaw } from '../engine/state';
import { SCENARIOS } from '../data/factionsAndLore';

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
  const t = TRANSLATIONS[settings.language];
  const [panel, setPanel] = useState<'home' | 'saves' | 'mp' | 'settings'>('home');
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
    import('../network/apiClient')
      .then(({ safeApiFetch }) => safeApiFetch('/api/network-info'))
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

  return (
    <div className="min-h-screen w-full bg-[#090e17] text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Ambient subtle cartographic backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 22% 28%, rgba(245, 158, 11, 0.16), transparent 45%), radial-gradient(circle at 78% 72%, rgba(37, 99, 235, 0.16), transparent 48%)',
        }}
      />

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-slate-800/80 bg-slate-950/60 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-[#091322] border border-amber-500/50 overflow-hidden shadow-sm shrink-0 flex items-center justify-center">
            <img
              src="/assets/war_of_nations_emblem_1797586333459.jpg"
              alt={t.appTitle}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold tracking-wide text-amber-400 uppercase">{t.appTitle}</h1>
            <p className="text-xs text-slate-400">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center rounded bg-slate-900 border border-slate-700 p-0.5 text-[11px] font-semibold">
            {([
              ['tr', 'TR'],
              ['en', 'EN'],
            ] as const).map(([code, lbl]) => (
              <button
                key={code}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, language: code })}
                className={`px-2 py-1 rounded transition ${
                  settings.language === code
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button
            onClick={() => setPanel(panel === 'settings' ? 'home' : 'settings')}
            className="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 hover:border-amber-500/60 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            {t.settings}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Column */}
        <section className="lg:col-span-5 space-y-3">
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-sm uppercase tracking-widest text-amber-400/90 mb-2">
              {t.cmdCenter}
            </h2>

            <button
              onClick={onOpenSetup}
              className="w-full py-3.5 px-4 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-between transition"
            >
              <span className="flex items-center gap-2.5">
                <Play className="w-4 h-4 fill-current" />
                {t.singleplayer} — {t.newGame}
              </span>
              <span className="text-xs opacity-80">{t.nationsCount}</span>
            </button>

            <button
              onClick={onContinueLastSave}
              disabled={saves.length === 0}
              className="w-full py-3 px-4 rounded bg-slate-800/90 hover:bg-slate-800 disabled:opacity-45 border border-slate-700 text-slate-100 font-medium text-sm flex items-center justify-between transition"
            >
              <span className="flex items-center gap-2.5">
                <RotateCcw className="w-4 h-4 text-emerald-400" />
                {t.continueLastSave}
              </span>
              {saves[0] && (
                <span className="text-xs text-slate-400 font-mono-num">{saves[0].dateStr}</span>
              )}
            </button>

            <button
              onClick={() => setPanel(panel === 'saves' ? 'home' : 'saves')}
              className="w-full py-2.5 px-4 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-sm flex items-center justify-between"
            >
              <span>{t.savedGames} ({saves.length})</span>
              <span className="text-xs text-slate-500">{t.localAndCloud}</span>
            </button>

            <button
              onClick={() => setPanel(panel === 'mp' ? 'home' : 'mp')}
              className="w-full py-3 px-4 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 font-medium text-sm flex items-center justify-between transition"
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-blue-400" />
                {t.multiplayer}
              </span>
              <span className="text-xs text-blue-300">{t.roomCodeLan}</span>
            </button>

            <button
              onClick={onOpenEditor}
              className="w-full py-2.5 px-4 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-sm flex items-center gap-2.5"
            >
              <Edit3 className="w-4 h-4 text-amber-400" />
              {t.scenarioEditor}
            </button>

            <button
              onClick={onOpenLabelEditor}
              className="w-full py-2.5 px-4 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-sm flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <Move className="w-4 h-4 text-sky-400" />
                {t.labelEditor}
              </span>
              <span className="text-[11px] text-sky-400">{t.dragAndSave}</span>
            </button>
          </div>

          {/* Profile Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5">
            <div className="text-xs uppercase tracking-wider text-slate-400 mb-3">{t.playerProfile}</div>
            <div className="flex items-center gap-4">
              <PortraitAvatar
                dna={profile.customDna}
                age={38}
                customImageUrl={profile.avatarDataUrl}
                size={68}
              />
              <div className="flex-1 space-y-2">
                <input
                  value={profile.username}
                  onChange={(e) => onUpdateProfile({ ...profile, username: e.target.value })}
                  maxLength={28}
                  placeholder={t.username}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      onUpdateProfile({
                        ...profile,
                        avatarDataUrl: undefined,
                        customDna: generateRandomDNA(profile.customDna.gender, 'military'),
                      })
                    }
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
                  >
                    <Dices className="w-3.5 h-3.5 text-amber-400" />
                    {t.randomizeAvatar}
                  </button>
                  <label className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-blue-400" />
                    {t.uploadAvatar}
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Contextual Panel */}
        <section className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-lg p-6 min-h-[420px]">
          {panel === 'home' && !lobby && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-lg text-slate-100">{t.heroHeadline}</h3>
                <p className="text-sm text-slate-400 mt-1">
                  {t.heroDesc}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {SCENARIOS.map((sc) => (
                  <div key={sc.id} className="p-3.5 rounded bg-slate-950/70 border border-slate-800">
                    <div className="font-semibold text-amber-400">{settings.language === 'tr' ? sc.nameTR : sc.nameEN}</div>
                    <div className="text-slate-400 mt-1 leading-relaxed">{settings.language === 'tr' ? sc.descTR : sc.descEN}</div>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-800 pt-4 text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                <span>{settings.language === 'en' ? '195 Countries · 3,556 Provinces' : '195 Ülke · 3.556 Eyalet'}</span>
                <span>·</span>
                <span>{settings.language === 'en' ? '38 Peoples · 10 Religions · 5 Regimes' : '38 Halk / Köken · 10 Din · 5 Rejim'}</span>
                <span>·</span>
                <span>{t.roomCodeLan}</span>
                <span>·</span>
                <span>{t.mapWater}</span>
              </div>
            </div>
          )}

          {panel === 'saves' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base text-amber-400">{t.savedCampaigns}</h3>
                <button onClick={() => setPanel('home')} className="text-xs text-slate-400 hover:text-white">
                  {t.close}
                </button>
              </div>
              {saves.length === 0 ? (
                <div className="text-sm text-slate-500 py-10 text-center">{t.noSavesYet}</div>
              ) : (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {saves.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-3 rounded bg-slate-950 border border-slate-800"
                    >
                      <div>
                        <div className="text-sm font-medium text-slate-100">{s.name}</div>
                        <div className="text-xs text-slate-400 font-mono-num">
                          {s.scenarioId} · {s.dateStr} · {s.mode === 'multiplayer' ? t.multiplayer : t.singleplayer}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onLoadSave(s.id)}
                          className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                        >
                          {t.loadBtn}
                        </button>
                        <button
                          onClick={async () => {
                            await deleteSaveById(s.id);
                            setSaves((prev) => prev.filter((x) => x.id !== s.id));
                          }}
                          className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300"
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
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base text-blue-400 flex items-center gap-2">
                  <Wifi className="w-4 h-4" />
                  {t.multiplayer}
                </h3>
                {!lobby && (
                  <button onClick={() => setPanel('home')} className="text-xs text-slate-400 hover:text-white">
                    {t.close}
                  </button>
                )}
              </div>

              {mpError && (
                <div className="p-2.5 rounded bg-rose-950/60 border border-rose-700 text-xs text-rose-200">
                  {settings.language === 'en'
                    ? `Room not found or connection error (${mpError}).`
                    : `Oda bulunamadı veya bağlantı hatası (${mpError}).`}
                </div>
              )}

              {!lobby ? (
                <div className="space-y-5">
                  {lanIps.length > 0 && (
                    <div className="p-3 rounded bg-slate-950 border border-slate-800 text-xs text-slate-300">
                      <div className="text-slate-400 mb-1">{t.lanAddressHint}</div>
                      <div className="font-mono-num text-amber-400">
                        {lanIps.map((ip) => `http://${ip}:3000`).join(' · ')}
                      </div>
                    </div>
                  )}

                  {/* Join by Room Code */}
                  <div className="p-4 rounded bg-slate-950 border border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-slate-300">{t.joinRoom}</div>
                    <div className="flex gap-2">
                      <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="TWON-X7K"
                        className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm font-mono-num uppercase text-slate-100"
                      />
                      <button
                        onClick={() => joinCode.trim() && onJoinMpRoom(joinCode.trim())}
                        className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white"
                      >
                        {t.join}
                      </button>
                    </div>
                  </div>

                  {/* Host New Room */}
                  <div className="p-4 rounded bg-slate-950 border border-slate-800 space-y-3">
                    <div className="text-xs font-semibold text-slate-300">{t.hostLanGame}</div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={mpScenario}
                        onChange={(e) => setMpScenario(e.target.value as ScenarioId)}
                        className="bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-xs text-slate-100"
                      >
                        {SCENARIOS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {settings.language === 'en' ? s.nameEN : s.nameTR}
                          </option>
                        ))}
                      </select>
                      <select
                        value={mpCountry}
                        onChange={(e) => setMpCountry(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-xs text-slate-100"
                      >
                        {(mapData?.countries || []).map((c) => (
                          <option key={c.iso3} value={c.iso3}>
                            {settings.language === 'en' ? c.nameEN : c.nameTR} ({c.iso3})
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={() => onCreateMpRoom(mpCountry, mpScenario)}
                      className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
                    >
                      {t.createRoom}
                    </button>

                    {mpSaves.length > 0 && (
                      <div className="pt-2 border-t border-slate-800 space-y-1.5">
                        <div className="text-xs text-slate-400">{t.loadMpSave}</div>
                        {mpSaves.map((ms) => (
                          <button
                            key={ms.id}
                            onClick={() => onCreateMpRoom(ms.countryId, ms.scenarioId as ScenarioId, ms.id)}
                            className="w-full text-left px-3 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs flex justify-between"
                          >
                            <span>{ms.name}</span>
                            <span className="text-amber-400 font-mono-num">{t.openRoomBtn}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Active Lobby View */
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded bg-slate-950 border border-blue-500/40">
                    <div>
                      <div className="text-xs text-slate-400">{t.roomCode}</div>
                      <div className="text-xl font-mono-num font-bold text-amber-400 tracking-wider">
                        {lobby.code}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(lobby.code);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="px-3 py-1.5 rounded bg-slate-800 text-xs text-slate-200 flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {t.copyBtn}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs text-slate-400">{t.playersInRoom} ({lobby.players.length})</div>
                    {lobby.players.map((p) => {
                      const isMe = p.playerId === profile.playerId;
                      return (
                        <div
                          key={p.playerId}
                          className="flex items-center justify-between p-2.5 rounded bg-slate-950 border border-slate-800"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-sm font-medium text-slate-100">{p.username}</span>
                            {p.isHost && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                HOST
                              </span>
                            )}
                          </div>
                          {isMe && !lobby.hasSavedSnapshot ? (
                            <select
                              value={p.countryId}
                              onChange={(e) => onUpdateMpCountry(e.target.value)}
                              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                            >
                              {(mapData?.countries || []).map((c) => (
                                <option key={c.iso3} value={c.iso3}>
                                  {settings.language === 'en' ? c.nameEN : c.nameTR}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs font-mono-num text-amber-400">{p.countryId}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-2 pt-2">
                    {lobby.hostId === profile.playerId ? (
                      <button
                        onClick={onStartMpGame}
                        className="flex-1 py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white"
                      >
                        {t.startGame}
                      </button>
                    ) : (
                      <div className="flex-1 py-2.5 rounded bg-slate-800 text-center text-xs text-slate-300">
                        {t.waitingHost}
                      </div>
                    )}
                    <button
                      onClick={onLeaveMpLobby}
                      className="px-4 py-2.5 rounded bg-slate-800 hover:bg-rose-900/60 text-xs text-slate-300"
                    >
                      {t.leaveBtn}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {panel === 'settings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base text-amber-400">{t.settings}</h3>
                <button onClick={() => setPanel('home')} className="text-xs text-slate-400 hover:text-white">
                  {t.close}
                </button>
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">{t.language}</label>
                  <select
                    value={settings.language}
                    onChange={(e) => onUpdateSettings({ ...settings, language: e.target.value as GameSettings['language'] })}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm"
                  >
                    <option value="tr">Türkçe (TR)</option>
                    <option value="en">English (EN)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 flex justify-between mb-1">
                    <span>{t.volume}</span>
                    <span className="font-mono-num">{settings.muted ? t.mutedLabel : `${settings.volume}%`}</span>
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
                    <span className="font-mono-num">{settings.sensitivity.toFixed(1)}x</span>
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
                <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-100">{t.fontSizeLabel}</span>
                    <span className="text-xs text-amber-300 font-mono-num font-semibold">
                      %{(Math.round((settings.fontScale ?? 1.0) * 100))} ({(settings.fontScale ?? 1.0).toFixed(2)}x)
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
                          className={`py-1 rounded font-semibold border transition ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {lbl} ({val.toFixed(2)}x)
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-xs text-slate-400 pt-1 border-t border-slate-800/70">
                    Örnek görünüm: <span className="text-slate-100 font-medium">Türkiye · 10.000 TL · Ekonomi & Diplomasi</span>
                  </div>
                </div>
                <label className="flex items-center justify-between p-3 rounded bg-slate-950 border border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-sm text-slate-100">{t.lowSpecMode}</div>
                    <div className="text-xs text-slate-400">Eski sistemlerde ekstra net ve akıcı 60 FPS harita modu</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.lowSpecMode}
                    onChange={(e) => onUpdateSettings({ ...settings, lowSpecMode: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded bg-slate-950 border border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-sm text-slate-100">Dalga Animasyonu</div>
                    <div className="text-xs text-slate-400">
                      {(settings.waveAnimationEnabled ?? true) ? 'Açık' : 'Kapalı'} — Deniz dalgaları ve kıyı köpüğü efekti
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.waveAnimationEnabled ?? true}
                    onChange={(e) => onUpdateSettings({ ...settings, waveAnimationEnabled: e.target.checked })}
                    className="w-4 h-4 accent-sky-500"
                  />
                </label>
                <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-100">Devlet Dışı Örgüt Aktivitesi</span>
                    <span className="text-xs text-amber-300 font-semibold">
                      {(settings.armedGroupActivity || 'normal') === 'off'
                        ? 'Kapalı'
                        : settings.armedGroupActivity === 'low'
                        ? 'Düşük'
                        : settings.armedGroupActivity === 'high'
                        ? 'Yüksek'
                        : 'Normal'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-xs">
                    {([
                      ['off', 'Kapalı'],
                      ['low', 'Düşük'],
                      ['normal', 'Normal'],
                      ['high', 'Yüksek'],
                    ] as const).map(([val, lbl]) => {
                      const active = (settings.armedGroupActivity || 'normal') === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, armedGroupActivity: val })}
                          className={`py-1.5 rounded font-semibold border transition ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Wave 2 Controls: Map Units, Portrait Quality, Event Frequency */}
                <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
                  <div>
                    <div className="text-slate-300 font-medium mb-1">{t.armyDisplayMode} & {t.armySymbolStyle}</div>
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
                          className={`py-1 rounded font-semibold border transition ${
                            (settings.armyDisplayMode || 'detailed') === val
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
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
                          className={`py-1 rounded font-semibold border transition ${
                            (settings.armySymbolStyle || 'nato') === val
                              ? 'bg-sky-500 text-slate-950 border-sky-400'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                    <div>
                      <div className="text-slate-400 mb-1">{t.portraitStyleLabel}</div>
                      <select
                        value={settings.portraitStyle || 'realistic'}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, portraitStyle: e.target.value as GameSettings['portraitStyle'] })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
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
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                      >
                        <option value="off">{t.freqOff}</option>
                        <option value="rare">{t.freqRare}</option>
                        <option value="normal">{t.freqNormal}</option>
                        <option value="frequent">{t.freqFrequent}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Wave 3 Controls: Zoom Sensitivity, Unit Badge Size, Foreign Unit Visibility */}
                <div className="p-3 rounded bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>{t.zoomSensitivity}</span>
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
                        onUpdateSettings({ ...settings, zoomSensitivity: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>{t.unitBadgeScale}</span>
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
                        onUpdateSettings({ ...settings, unitBadgeScale: Number(e.target.value) })
                      }
                      className="w-full accent-sky-500"
                    />
                  </div>
                  <div>
                    <div className="text-slate-300 font-medium mb-1">{t.foreignUnitVisibility}</div>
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
                          className={`py-1 px-1.5 rounded font-semibold border transition truncate ${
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
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
