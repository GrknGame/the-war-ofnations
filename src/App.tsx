import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GameSettings,
  GameSpeed,
  GameState,
  MapMode,
  PeaceOfferTerms,
  ScenarioId,
  UserProfile,
  WarJustificationId,
} from './types/game';
import { GameSetupOptions, WorldMapRaw, createInitialGameState, loadWorldMapData } from './engine/state';
import { advanceGameDay } from './engine/simulation';
import { airStrikeProvince, applyOccupationPolicy, applyPeaceTreaty, orderArmyMove, orderNavalMoveToCoord } from './engine/military';
import { declareWar, resolveForeignCoupRegime, respondUltimatum } from './engine/diplomacy';
import { triggerContextualLeaderDialogue } from './engine/leaderDialogues';
import { resolveExileChoice, resolveRegencyChoice } from './engine/politics';
import {
  coerceSafeMapMode,
  loadGameSettings,
  loadLastSave,
  loadSaveById,
  loadUserProfile,
  normalizeLoadedGameState,
  saveGameOfflineAndCloud,
  saveGameSettings,
  saveUserProfile,
} from './network/saveSystem';
import { ChatMessage, RoomLobbyState, mpClient } from './network/multiplayer';
import { gameAudio } from './visuals/audio';
import { MainMenu } from './components/MainMenu';
import { SetupModal } from './components/SetupModal';
import { WorldMapCanvas, EditLabelTarget } from './components/WorldMapCanvas';
import { GameHUD, HudTab } from './components/GameHUD';
import { GameModals } from './components/Modals';
import { NewspaperOverlay } from './components/NewspaperOverlay';
import { ScenarioEditorModal } from './components/ScenarioEditorModal';
import { LabelCoord, resetAllMapLabelsInDatabase, saveMapLabelsToDatabase } from './network/mapLabelsApi';
import { measureClick, recordPerfSample } from './utils/perfMonitor';

const MAP_MODES: MapMode[] = ['political', 'war', 'resources', 'loyalty', 'alliances', 'terrain', 'religion', 'factions', 'water'];
const SPEED_MS: Record<GameSpeed, number> = {
  0: 0,
  1: 3000, // 3s/day
  2: 1000, // 1s/day
  3: 200,  // 0.2s/day
};

export default function App() {
  const [mapData, setMapData] = useState<WorldMapRaw | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());

  const [view, setView] = useState<'menu' | 'setup' | 'game'>('menu');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = gameState;

  // UI state inside game
  const [activeTab, setActiveTab] = useState<HudTab>(null);
  const [mapMode, setMapMode] = useState<MapMode>('political');
  const [selectedProvinceId, setSelectedProvinceId] = useState<number | null>(null);
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);
  const [selectedArmyIds, setSelectedArmyIds] = useState<string[]>([]);
  const [armyMoveTargetMode, setArmyMoveTargetMode] = useState(false);
  const [airStrikeTargetMode, setAirStrikeTargetMode] = useState(false);
  const [armyInspectorOpen, setArmyInspectorOpen] = useState(false);
  const [showAgreementsOnMap, setShowAgreementsOnMap] = useState(false);
  const [showArmedGroupsOverlay, setShowArmedGroupsOverlay] = useState(true);
  const [highlightedRelationsCountryId, setHighlightedRelationsCountryId] = useState<string | null>(null);
  const [rightStatsPanelOpen, setRightStatsPanelOpen] = useState(false);
  const [hudToast, setHudToast] = useState<{ msg: string; seq: number } | null>(null);
  const [focusProvinceRequest, setFocusProvinceRequest] = useState<{ id: number; seq: number } | null>(null);
  const [focusCountryRequest, setFocusCountryRequest] = useState<{ iso3: string; seq: number } | null>(null);
  const [newspaperOpen, setNewspaperOpen] = useState(false);
  const [diplomacyFocusReq, setDiplomacyFocusReq] = useState<{ id: string; seq: number } | null>(null);
  const [diplomacyCouncilSeq, setDiplomacyCouncilSeq] = useState(0);

  const handleSetTab = (t: HudTab) => {
    if ((t as string) === 'council') {
      setActiveTab('diplomacy');
      setDiplomacyCouncilSeq((s) => s + 1);
      return;
    }
    setActiveTab(t);
  };

  // Modals & Editors
  const [peaceWarId, setPeaceWarId] = useState<string | null>(null);
  const [peaceAnnexIds, setPeaceAnnexIds] = useState<number[]>([]);
  const [peaceMapPickMode, setPeaceMapPickMode] = useState(false);
  const [pendingWarTargetId, setPendingWarTargetId] = useState<string | null>(null);
  const [warScreenId, setWarScreenId] = useState<string | null>(null);
  const [activeClashBattleId, setActiveClashBattleId] = useState<string | null>(null);
  const seenPlayerBattleIdsRef = useRef<Set<string>>(new Set());
  const [showFamilyTree, setShowFamilyTree] = useState(false);
  const [familyTreeCountryId, setFamilyTreeCountryId] = useState<string | null>(null);
  const [showChronicle, setShowChronicle] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showCurrencyTable, setShowCurrencyTable] = useState(false);
  const [showPortraitGallery, setShowPortraitGallery] = useState(false);
  const [showMissingTranslations, setShowMissingTranslations] = useState(false);
  const [showDecisionHistory, setShowDecisionHistory] = useState(false);

  // Map Label Editor state
  const [labelEditorOpen, setLabelEditorOpen] = useState(false);
  const [labelEditorFilter, setLabelEditorFilter] = useState<'both' | 'countries' | 'provinces'>('both');
  const [countryLabelOverrides, setCountryLabelOverrides] = useState<Record<string, LabelCoord>>({});
  const [provinceLabelOverrides, setProvinceLabelOverrides] = useState<Record<number, LabelCoord>>({});
  const [selectedEditLabel, setSelectedEditLabel] = useState<EditLabelTarget>(null);
  const [labelEditorDirty, setLabelEditorDirty] = useState(false);
  const [labelEditorSaving, setLabelEditorSaving] = useState(false);
  const [labelEditorStatus, setLabelEditorStatus] = useState<string | null>(null);

  // Multiplayer state
  const [lobby, setLobby] = useState<RoomLobbyState | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const lobbyRef = useRef<RoomLobbyState | null>(null);
  lobbyRef.current = lobby;

  useEffect(() => {
    gameAudio.volume = settings.volume / 100;
    gameAudio.muted = settings.muted;
    const clamped = Math.max(0.85, Math.min(1.25, settings.fontScale ?? 1.0));
    document.documentElement.style.setProperty('--twon-font-scale', String(clamped));
    document.documentElement.lang = settings.language || 'tr';
  }, [settings]);

  useEffect(() => {
    loadWorldMapData()
      .then((raw) => {
        setMapData(raw);
        const cOv: Record<string, LabelCoord> = {};
        for (const c of raw.countries) {
          if (c.labelX !== undefined && c.labelY !== undefined) {
            cOv[c.iso3] = { x: c.labelX, y: c.labelY };
          }
        }
        const pOv: Record<number, LabelCoord> = {};
        for (const p of raw.provinces) {
          if (p.labelX !== undefined && p.labelY !== undefined) {
            pOv[p.id] = { x: p.labelX, y: p.labelY };
          }
        }
        setCountryLabelOverrides(cOv);
        setProvinceLabelOverrides(pOv);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Harita yüklenemedi.'));
  }, []);

  // Configure Multiplayer WebSocket callbacks
  useEffect(() => {
    mpClient.setHandlers({
      onRoomLobby: (r) => {
        setMpError(null);
        setLobby(r);
      },
      onGameStarted: (r, snapshot) => {
        setLobby(r);
        const myPlayer = r.players.find((p) => p.playerId === profile.playerId);
        const myCountry = myPlayer?.countryId || snapshot.playerCountryId;
        const localized: GameState = normalizeLoadedGameState({
          ...snapshot,
          playerCountryId: myCountry,
          isMultiplayer: true,
          roomCode: r.code,
          speed: r.speed,
        });
        seenPlayerBattleIdsRef.current.clear();
        setActiveClashBattleId(null);
        setGameState(localized);
        setView('game');
      },
      onStateSync: (snapshot) => {
        setGameState((prev) =>
          normalizeLoadedGameState({
            ...snapshot,
            playerCountryId: prev?.playerCountryId || snapshot.playerCountryId,
            isMultiplayer: true,
          })
        );
      },
      onSpeedSync: (speed) => {
        setGameState((prev) => (prev ? { ...prev, speed } : prev));
      },
      onPlayerAction: (_fromPid, fromCountryId, action) => {
        // Host executes remote player's authoritative action
        const cur = stateRef.current;
        if (!cur) return;
        const next = structuredClone(cur);
        if (action.type === 'MOVE_ARMY') {
          orderArmyMove(
            next,
            fromCountryId,
            String(action.payload.armyId),
            Number(action.payload.targetProvinceId)
          );
        } else if (action.type === 'REPLACE_STATE' && action.payload.state) {
          // Merge country-scoped changes from guest if needed
        }
        setGameState(next);
        mpClient.broadcastStateSync(next);
      },
      onChat: (msg) => {
        setChatMessages((prev) => [...prev.slice(-40), msg]);
      },
      onError: (err) => setMpError(err),
    });
  }, [profile.playerId]);

  const isMpHost = !gameState?.isMultiplayer || lobby?.hostId === profile.playerId;

  // Simulation Day Tick Timer (3 speeds: 3s / 1s / 0.2s)
  useEffect(() => {
    if (view !== 'game' || !gameState || gameState.speed === 0) return;
    if (gameState.isMultiplayer && !isMpHost) return; // Host runs authoritative simulation

    const intervalMs = SPEED_MS[gameState.speed];
    const timer = window.setInterval(() => {
      setGameState((prev) => {
        if (!prev || prev.speed === 0 || prev.pendingModals.decisionEvent || prev.pendingModals.leaderDialogue) {
          return prev;
        }
        const next = advanceGameDay(prev, {
          armedGroupActivity: settings.armedGroupActivity,
          eventFrequency: settings.eventFrequency,
        });
        if (next.isMultiplayer) {
          mpClient.broadcastStateSync(next);
        }
        // Auto-save according to user-configured interval
        const autoSaveDays = Math.max(30, (settings.autoSaveIntervalMonths || 1) * 30);
        if (settings.autoSaveEnabled && next.day > 0 && next.day % autoSaveDays === 0) {
          const saveStart = performance.now();
          const assignments: Record<string, string> = {};
          lobbyRef.current?.players.forEach((p) => {
            assignments[p.playerId] = p.countryId;
          });
          saveGameOfflineAndCloud(
            next,
            profile.playerId,
            undefined,
            Object.keys(assignments).length > 0 ? assignments : undefined,
            `autosave_${next.scenarioId}_${next.playerCountryId}`
          )
            .then(() => {
              recordPerfSample('background', 'autoSave', performance.now() - saveStart);
            })
            .catch(() => {});
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [view, gameState?.speed, gameState?.isMultiplayer, isMpHost, settings.autoSaveEnabled, settings.autoSaveIntervalMonths, settings.armedGroupActivity, settings.eventFrequency, profile.playerId]);

  // Auto-surface Clash Mode when a battle involving the player first starts
  useEffect(() => {
    if (view !== 'game' || !gameState || labelEditorOpen) return;
    const battles = Object.values(gameState.battles || {});
    const playerCid = gameState.playerCountryId;
    const playerBattles = battles.filter(
      (b) => b.attackerCountryId === playerCid || b.defenderCountryId === playerCid
    );

    const newBattle = playerBattles.find((b) => !seenPlayerBattleIdsRef.current.has(b.id));
    for (const b of playerBattles) {
      seenPlayerBattleIdsRef.current.add(b.id);
    }

    if (newBattle) {
      const provName = gameState.provinces[newBattle.provinceId]?.name || 'Cephe';
      setActiveClashBattleId((prev) => prev || newBattle.id);
      setHudToast({ msg: `⚔ ${provName} bölgesinde muharebe başladı!`, seq: Date.now() });
    }
  }, [view, gameState?.battles, gameState?.playerCountryId, gameState?.provinces, labelEditorOpen]);

  useEffect(() => {
    if (selectedArmyIds.length === 0) {
      setArmyInspectorOpen(false);
      setAirStrikeTargetMode(false);
    }
  }, [selectedArmyIds.length]);

  useEffect(() => {
    if (!gameState) return;
    const pId = gameState.playerCountryId;
    const inWar = Object.values(gameState.wars || {}).some(
      (w) => w.attackers.includes(pId) || w.defenders.includes(pId)
    );
    if (!inWar && airStrikeTargetMode) {
      setAirStrikeTargetMode(false);
    }
  }, [gameState?.wars, gameState?.playerCountryId, airStrikeTargetMode]);

  const resolvedPeaceWarId =
    peaceWarId || gameState?.pendingModals.peaceVictory?.warId || null;

  useEffect(() => {
    setPeaceMapPickMode(false);
    if (!resolvedPeaceWarId || !gameState) {
      setPeaceAnnexIds([]);
      return;
    }
    const w = gameState.wars[resolvedPeaceWarId];
    if (!w) {
      setPeaceAnnexIds([]);
      return;
    }
    const isAtk = w.attackers.includes(gameState.playerCountryId);
    const mySide = isAtk ? w.attackers : w.defenders;
    const enemyIds = isAtk ? w.defenders : w.attackers;
    const preselected = Object.values(gameState.provinces)
      .filter((p) => enemyIds.includes(p.owner) && p.occupiedBy && mySide.includes(p.occupiedBy))
      .sort((a, b) => b.victoryPoints - a.victoryPoints)
      .slice(0, 6)
      .map((p) => p.id);
    setPeaceAnnexIds(preselected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedPeaceWarId]);

  const handleSetSpeed = useCallback(
    (s: GameSpeed) => {
      gameAudio.click();
      if (gameState?.isMultiplayer) {
        mpClient.setSpeed(s);
      }
      setGameState((prev) => (prev ? { ...prev, speed: s } : prev));
    },
    [gameState?.isMultiplayer]
  );

  const handleUpdateState = useCallback(
    (next: GameState) => {
      setGameState(next);
      if (next.isMultiplayer && isMpHost) {
        mpClient.broadcastStateSync(next);
      }
    },
    [isMpHost]
  );

  const handleMoveEditLabel = useCallback((target: NonNullable<EditLabelTarget>, x: number, y: number) => {
    const rx = Math.round(Math.max(0, Math.min(2200, x)) * 10) / 10;
    const ry = Math.round(Math.max(0, Math.min(1100, y)) * 10) / 10;
    if (target.kind === 'country') {
      setCountryLabelOverrides((prev) => ({ ...prev, [target.id]: { x: rx, y: ry } }));
    } else {
      setProvinceLabelOverrides((prev) => ({ ...prev, [target.id]: { x: rx, y: ry } }));
    }
    setLabelEditorDirty(true);
    setLabelEditorStatus(null);
  }, []);

  const handleResetEditLabel = useCallback(
    (target: NonNullable<EditLabelTarget>) => {
      if (target.kind === 'country') {
        setCountryLabelOverrides((prev) => {
          const next = { ...prev };
          delete next[target.id];
          return next;
        });
        if (mapData) {
          const c = mapData.countries.find((mc) => mc.iso3 === target.id);
          if (c) {
            delete c.labelX;
            delete c.labelY;
          }
        }
      } else {
        setProvinceLabelOverrides((prev) => {
          const next = { ...prev };
          delete next[target.id];
          return next;
        });
        if (mapData) {
          const mp = mapData.provinces.find((p) => p.id === target.id);
          if (mp) {
            delete mp.labelX;
            delete mp.labelY;
          }
        }
        setGameState((prev) => {
          if (!prev || !prev.provinces[target.id]) return prev;
          const nextProvs = { ...prev.provinces };
          const copy = { ...nextProvs[target.id] };
          delete copy.labelX;
          delete copy.labelY;
          nextProvs[target.id] = copy;
          return { ...prev, provinces: nextProvs };
        });
      }
      setLabelEditorDirty(true);
      setLabelEditorStatus(null);
    },
    [mapData]
  );

  const handleSaveLabelsDatabase = useCallback(async () => {
    setLabelEditorSaving(true);
    const res = await saveMapLabelsToDatabase(countryLabelOverrides, provinceLabelOverrides);
    if (mapData) {
      for (const c of mapData.countries) {
        const ov = countryLabelOverrides[c.iso3];
        if (ov) {
          c.labelX = ov.x;
          c.labelY = ov.y;
        } else {
          delete c.labelX;
          delete c.labelY;
        }
      }
      for (const p of mapData.provinces) {
        const ov = provinceLabelOverrides[p.id];
        if (ov) {
          p.labelX = ov.x;
          p.labelY = ov.y;
        } else {
          delete p.labelX;
          delete p.labelY;
        }
      }
    }
    setGameState((prev) => {
      if (!prev) return prev;
      const nextProvs = { ...prev.provinces };
      for (const [idStr, p] of Object.entries(nextProvs)) {
        const ov = provinceLabelOverrides[Number(idStr)];
        if (ov) {
          nextProvs[Number(idStr)] = { ...p, labelX: ov.x, labelY: ov.y };
        } else if (p.labelX !== undefined || p.labelY !== undefined) {
          const copy = { ...p };
          delete copy.labelX;
          delete copy.labelY;
          nextProvs[Number(idStr)] = copy;
        }
      }
      return { ...prev, provinces: nextProvs };
    });
    gameAudio.coin();
    setLabelEditorSaving(false);
    setLabelEditorDirty(false);
    setLabelEditorStatus(
      res.savedServer
        ? `Veritabanına kaydedildi (${res.countCountries} ülke, ${res.countProvinces} il).`
        : `Yerel önbelleğe kaydedildi (${res.countCountries} ülke, ${res.countProvinces} il).`
    );
  }, [countryLabelOverrides, provinceLabelOverrides, mapData]);

  const handleResetAllLabels = useCallback(async () => {
    await resetAllMapLabelsInDatabase();
    setCountryLabelOverrides({});
    setProvinceLabelOverrides({});
    if (mapData) {
      for (const c of mapData.countries) {
        delete c.labelX;
        delete c.labelY;
      }
      for (const p of mapData.provinces) {
        delete p.labelX;
        delete p.labelY;
      }
    }
    setGameState((prev) => {
      if (!prev) return prev;
      const nextProvs: GameState['provinces'] = {};
      for (const [idStr, p] of Object.entries(prev.provinces)) {
        if (p.labelX !== undefined || p.labelY !== undefined) {
          const copy = { ...p };
          delete copy.labelX;
          delete copy.labelY;
          nextProvs[Number(idStr)] = copy;
        } else {
          nextProvs[Number(idStr)] = p;
        }
      }
      return { ...prev, provinces: nextProvs };
    });
    setLabelEditorDirty(false);
    setLabelEditorStatus('Tüm özel etiket konumları varsayılana sıfırlandı.');
  }, [mapData]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (view !== 'game') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();

      if (e.key === ' ') {
        e.preventDefault();
        handleSetSpeed(stateRef.current?.speed === 0 ? 1 : 0);
      } else if (e.key === '1' && !e.shiftKey) handleSetSpeed(1);
      else if (e.key === '2' && !e.shiftKey) handleSetSpeed(2);
      else if (e.key === '3' && !e.shiftKey) handleSetSpeed(3);
      else if (e.shiftKey && Number(e.key) >= 1 && Number(e.key) <= 8) {
        setMapMode(MAP_MODES[Number(e.key) - 1]);
      } else if (k === 'm') {
        setMapMode((prev) => MAP_MODES[(MAP_MODES.indexOf(prev) + 1) % MAP_MODES.length]);
      } else if (k === 'e') setActiveTab((p) => (p === 'economy' ? null : 'economy'));
      else if (k === 'h') setActiveTab((p) => (p === 'politics' ? null : 'politics'));
      else if (k === 'q') setActiveTab((p) => (p === 'military' ? null : 'military'));
      else if (k === 'd') setActiveTab((p) => (p === 'diplomacy' ? null : 'diplomacy'));
      else if (k === 's') setActiveTab((p) => (p === 'construction' ? null : 'construction'));
      else if (k === 'r') setActiveTab((p) => (p === 'research' ? null : 'research'));
      else if (e.key === '?') setShowGuide((p) => !p);
      else if (e.key === 'Escape') {
        setActiveTab(null);
        setArmyMoveTargetMode(false);
        setAirStrikeTargetMode(false);
        setPeaceMapPickMode(false);
        setArmyInspectorOpen(false);
        setPendingWarTargetId(null);
        setWarScreenId(null);
        setActiveClashBattleId(null);
        setShowGuide(false);
        setShowChronicle(false);
        setShowFamilyTree(false);
        setShowEditor(false);
        setShowCurrencyTable(false);
        setShowPortraitGallery(false);
        setShowMissingTranslations(false);
        setShowDecisionHistory(false);
        setNewspaperOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, handleSetSpeed]);

  const handleStartSinglePlayer = (opts: GameSetupOptions) => {
    measureClick('Oyunu Başlat', 'handleStartSinglePlayer', () => {
      if (!mapData) return;
      gameAudio.warHorn();
      seenPlayerBattleIdsRef.current.clear();
      setActiveClashBattleId(null);
      const fresh = createInitialGameState(opts, mapData);
      setGameState(fresh);
      setView('game');
    });
  };

  const handleContinueLastSave = async () => {
    const rec = await loadLastSave();
    if (!rec) return;
    const normalized = normalizeLoadedGameState(rec.state);
    seenPlayerBattleIdsRef.current = new Set(
      Object.values(normalized.battles || {})
        .filter((b) => b.attackerCountryId === normalized.playerCountryId || b.defenderCountryId === normalized.playerCountryId)
        .map((b) => b.id)
    );
    setActiveClashBattleId(null);
    setGameState(normalized);
    setView('game');
  };

  const handleLoadSave = async (id: string) => {
    const rec = await loadSaveById(id);
    if (!rec) return;
    const normalized = normalizeLoadedGameState(rec.state);
    seenPlayerBattleIdsRef.current = new Set(
      Object.values(normalized.battles || {})
        .filter((b) => b.attackerCountryId === normalized.playerCountryId || b.defenderCountryId === normalized.playerCountryId)
        .map((b) => b.id)
    );
    setActiveClashBattleId(null);
    setGameState(normalized);
    setView('game');
  };

  const handleCreateMpRoom = async (countryId: string, scenarioId: ScenarioId, savedSaveId?: string) => {
    let savedSnapshot: GameState | undefined;
    let savedAssignments: Record<string, string> | undefined;
    if (savedSaveId) {
      const rec = await loadSaveById(savedSaveId);
      if (rec) {
        savedSnapshot = normalizeLoadedGameState(rec.state);
        savedAssignments = rec.playerAssignments;
      }
    }
    await mpClient.createRoom({
      playerId: profile.playerId,
      username: profile.username,
      avatarDataUrl: profile.avatarDataUrl,
      countryId,
      scenarioId,
      savedAssignments,
      savedSnapshot,
    });
  };

  const handleStartMpGame = () => {
    if (!mapData || !lobby) return;
    const hostPlayer = lobby.players.find((p) => p.isHost) || lobby.players[0];
    const extras = lobby.players
      .filter((p) => p.playerId !== hostPlayer.playerId)
      .map((p) => ({ countryId: p.countryId }));

    const meta = mapData.countries.find((c) => c.iso3 === hostPlayer.countryId) || mapData.countries[0];
    const snapshot = createInitialGameState(
      {
        scenarioId: lobby.scenarioId as ScenarioId,
        countryId: hostPlayer.countryId,
        useHistoricalLeader: true,
        civilizationId: meta.civ,
        religionId: meta.rel,
        government: meta.gov,
        traits: ['charismatic_orator'],
        dna: profile.customDna,
        isMultiplayer: true,
        roomCode: lobby.code,
        extraPlayerCountries: extras,
      },
      mapData
    );
    mpClient.startGame(snapshot, 1);
  };

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#090e17] text-rose-400 flex items-center justify-center p-6 text-sm">
        Harita yüklenemedi: {loadError}
      </div>
    );
  }

  if (!mapData) {
    return (
      <div className="min-h-screen bg-[#090e17] text-amber-400 flex flex-col items-center justify-center gap-3">
        <div className="w-14 h-14 rounded-lg bg-[#091322] border border-amber-500/50 overflow-hidden shadow-lg flex items-center justify-center">
          <img
            src="/assets/war_of_nations_emblem_1797586333459.jpg"
            alt="The War of Nations"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="font-display text-xl tracking-widest">THE WAR OF NATIONS</div>
        <div className="text-xs text-slate-400">195 Ülke & 3.556 Eyalet harita verisi hazırlanıyor...</div>
      </div>
    );
  }

  if (view === 'setup') {
    return (
      <SetupModal
        mapData={mapData}
        lang={settings.language}
        onCancel={() => setView('menu')}
        onStart={handleStartSinglePlayer}
      />
    );
  }

  if (view === 'game' && gameState) {
    const activePeaceWar = peaceWarId ? gameState.wars[peaceWarId] || null : null;
    const effectivePeaceWar =
      activePeaceWar ||
      (gameState.pendingModals.peaceVictory
        ? gameState.wars[gameState.pendingModals.peaceVictory.warId] || null
        : null);
    const peacePickEnemyIds = effectivePeaceWar
      ? effectivePeaceWar.attackers.includes(gameState.playerCountryId)
        ? effectivePeaceWar.defenders
        : effectivePeaceWar.attackers
      : [];

    return (
      <div className="relative w-screen h-screen overflow-hidden bg-[#07111f] text-slate-100">
        <WorldMapCanvas
          state={gameState}
          mapData={mapData}
          mapMode={mapMode}
          selectedProvinceId={selectedProvinceId}
          selectedCountryId={selectedCountryId}
          selectedArmyIds={selectedArmyIds}
          armyMoveTargetMode={armyMoveTargetMode}
          airStrikeTargetMode={airStrikeTargetMode}
          peaceMapPickMode={peaceMapPickMode && Boolean(effectivePeaceWar)}
          peacePickEnemyIds={peacePickEnemyIds}
          peaceSelectedProvinceIds={peaceAnnexIds}
          armyInspectorOpen={armyInspectorOpen}
          sensitivity={settings.sensitivity}
          zoomSensitivity={settings.zoomSensitivity ?? 1.0}
          unitBadgeScale={settings.unitBadgeScale ?? 1.18}
          foreignUnitVisibility={settings.foreignUnitVisibility || 'war_only'}
          fontScale={settings.fontScale ?? 1.0}
          lang={settings.language}
          preferredMapMode={gameState.preferredMapMode || 'flat'}
          armyDisplayMode={settings.armyDisplayMode}
          armySymbolStyle={settings.armySymbolStyle}
          lowSpecMode={settings.lowSpecMode}
          waveAnimationEnabled={settings.waveAnimationEnabled}
          showAgreementsOnMap={showAgreementsOnMap}
          showArmedGroupsOverlay={showArmedGroupsOverlay}
          highlightedRelationsCountryId={highlightedRelationsCountryId}
          rightPanelOpen={Boolean(
            labelEditorOpen || selectedProvinceId !== null || selectedCountryId !== null || rightStatsPanelOpen
          )}
          focusProvinceRequest={focusProvinceRequest}
          focusCountryRequest={focusCountryRequest}
          labelEditorActive={labelEditorOpen}
          labelEditorFilter={labelEditorFilter}
          countryLabelOverrides={countryLabelOverrides}
          provinceLabelOverrides={provinceLabelOverrides}
          selectedEditLabel={selectedEditLabel}
          onSelectEditLabel={setSelectedEditLabel}
          onMoveEditLabel={handleMoveEditLabel}
          onSelectProvince={(pid) => {
            if (pid !== null) {
              gameAudio.click();
              setSelectedCountryId(null);
              setHighlightedRelationsCountryId(null);
            }
            setSelectedProvinceId(pid);
          }}
          onSelectCountry={(cId) => {
            if (cId !== null) {
              gameAudio.click();
              setSelectedProvinceId(null);
            }
            if (cId !== highlightedRelationsCountryId) {
              setHighlightedRelationsCountryId(null);
            }
            setSelectedCountryId(cId);
          }}
          onSelectArmies={(ids, armMoveMode = false) => {
            setSelectedArmyIds(ids);
            setArmyMoveTargetMode(ids.length > 0 && armMoveMode);
            setAirStrikeTargetMode(false);
            setArmyInspectorOpen(ids.length > 0);
          }}
          onToggleArmyInspector={() => {
            gameAudio.click();
            setArmyInspectorOpen((prev) => !prev);
          }}
          onMoveArmyOrder={(armyId, targetProvinceId) => {
            measureClick('Ordu Sevk', 'onMoveArmyOrder', () => {
              const latest = stateRef.current;
              if (!latest) return;
              if (latest.isMultiplayer && !isMpHost) {
                mpClient.sendAction({ type: 'MOVE_ARMY', payload: { armyId, targetProvinceId } });
                return;
              }
              const targetArmy = latest.armies[armyId];
              if (!targetArmy) return;
              const next: GameState = {
                ...latest,
                armies: { ...latest.armies, [armyId]: { ...targetArmy, routeQueue: [...(targetArmy.routeQueue || [])], seaWaypoints: targetArmy.seaWaypoints ? [...targetArmy.seaWaypoints] : [] } },
                battles: { ...latest.battles },
                pendingModals: { ...latest.pendingModals },
              };
              const res = orderArmyMove(next, next.playerCountryId, armyId, targetProvinceId);
              if (res.ok) {
                stateRef.current = next;
                handleUpdateState(next);
              }
              setHudToast({ msg: res.msg, seq: Date.now() });
              setArmyMoveTargetMode(false);
            });
          }}
          onMoveNavalToCoord={(armyId, wx, wy) => {
            measureClick('Filo Sevk', 'onMoveNavalToCoord', () => {
              const latest = stateRef.current;
              if (!latest) return;
              const targetArmy = latest.armies[armyId];
              if (!targetArmy) return;
              const next: GameState = {
                ...latest,
                armies: { ...latest.armies, [armyId]: { ...targetArmy, seaWaypoints: targetArmy.seaWaypoints ? [...targetArmy.seaWaypoints] : [] } },
                battles: { ...latest.battles },
              };
              const res = orderNavalMoveToCoord(next, next.playerCountryId, armyId, wx, wy);
              if (res.ok) {
                stateRef.current = next;
                handleUpdateState(next);
              }
              setHudToast({ msg: res.msg, seq: Date.now() });
              setArmyMoveTargetMode(false);
            });
          }}
          onAirStrikeOrder={(targetProvinceId) => {
            measureClick('Hava Saldırısı', 'onAirStrikeOrder', () => {
              const latest = stateRef.current;
              if (!latest) return;
              const next = structuredClone(latest);
              const res = airStrikeProvince(next, next.playerCountryId, targetProvinceId, selectedArmyIds[0]);
              if (res.ok) {
                stateRef.current = next;
                handleUpdateState(next);
              }
              setHudToast({ msg: res.msg, seq: Date.now() });
              setAirStrikeTargetMode(false);
            });
          }}
          onTogglePeaceProvince={(pid) => {
            gameAudio.click();
            setPeaceAnnexIds((prev) =>
              prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
            );
          }}
          onOpenWarScreen={(wId) => setWarScreenId(wId)}
          onOpenPeace={(wId) => setPeaceWarId(wId)}
          onCancelArmyMoveTargetMode={() => setArmyMoveTargetMode(false)}
          onOpenClashBattle={(batId) => {
            gameAudio.click();
            setActiveClashBattleId(batId);
          }}
        />

        <GameHUD
          state={gameState}
          lang={settings.language}
          activeTab={activeTab}
          mapMode={mapMode}
          selectedProvinceId={selectedProvinceId}
          selectedCountryId={selectedCountryId}
          selectedArmyIds={selectedArmyIds}
          armyMoveTargetMode={armyMoveTargetMode}
          airStrikeTargetMode={airStrikeTargetMode}
          armyInspectorOpen={armyInspectorOpen}
          showAgreementsOnMap={showAgreementsOnMap}
          showArmedGroupsOverlay={showArmedGroupsOverlay}
          highlightedRelationsCountryId={highlightedRelationsCountryId}
          onToggleHighlightRelations={(cId) =>
            setHighlightedRelationsCountryId((prev) => (prev === cId ? null : cId))
          }
          onRightStatsPanelOpenChange={setRightStatsPanelOpen}
          externalToast={hudToast}
          diplomacyCountryTarget={diplomacyFocusReq}
          diplomacyCouncilSeq={diplomacyCouncilSeq}
          chatMessages={chatMessages}
          onSetTab={handleSetTab}
          onSetMapMode={(m) => setMapMode(coerceSafeMapMode(m))}
          onToggleAgreementsOnMap={() => setShowAgreementsOnMap((v) => !v)}
          onToggleArmedGroupsOverlay={() => setShowArmedGroupsOverlay((v) => !v)}
          onSetSpeed={handleSetSpeed}
          onSelectProvince={(pid) => {
            if (pid !== null) {
              setSelectedCountryId(null);
              setHighlightedRelationsCountryId(null);
            }
            setSelectedProvinceId(pid);
          }}
          onSelectCountry={(cId) => {
            if (cId !== null) setSelectedProvinceId(null);
            if (cId !== highlightedRelationsCountryId) {
              setHighlightedRelationsCountryId(null);
            }
            setSelectedCountryId(cId);
          }}
          onSelectArmies={(ids, armMoveMode = false) => {
            setSelectedArmyIds(ids);
            setArmyMoveTargetMode(ids.length > 0 && armMoveMode);
            setArmyInspectorOpen(ids.length > 0);
          }}
          onToggleArmyMoveTargetMode={() => {
            setAirStrikeTargetMode(false);
            setArmyMoveTargetMode((p) => !p);
          }}
          onToggleAirStrikeTargetMode={() => {
            setArmyMoveTargetMode(false);
            setAirStrikeTargetMode((p) => !p);
          }}
          onToggleArmyInspector={() => {
            gameAudio.click();
            setArmyInspectorOpen((prev) => !prev);
          }}
          onCloseArmyInspector={() => setArmyInspectorOpen(false)}
          onFocusProvince={(pid) => setFocusProvinceRequest((prev) => ({ id: pid, seq: (prev?.seq || 0) + 1 }))}
          onFocusCountry={(iso3) => setFocusCountryRequest((prev) => ({ iso3, seq: (prev?.seq || 0) + 1 }))}
          onUpdateState={handleUpdateState}
          onSaveGame={async () => {
            const assignments: Record<string, string> = {};
            lobby?.players.forEach((p) => {
              assignments[p.playerId] = p.countryId;
            });
            await saveGameOfflineAndCloud(
              gameState,
              profile.playerId,
              undefined,
              Object.keys(assignments).length > 0 ? assignments : undefined
            );
            gameAudio.coin();
          }}
          onRequestDeclareWar={(targetId) => setPendingWarTargetId(targetId)}
          onOpenWarScreen={(wId) => setWarScreenId(wId)}
          onOpenPeace={(wId) => setPeaceWarId(wId)}
          activeClashBattleId={activeClashBattleId}
          onOpenClashBattle={(batId) => setActiveClashBattleId(batId)}
          onCloseClashBattle={() => setActiveClashBattleId(null)}
          onOpenFamilyTree={(cId) => {
            setFamilyTreeCountryId(cId || gameState.playerCountryId);
            setShowFamilyTree(true);
          }}
          onOpenChronicle={() => setShowChronicle(true)}
          onOpenNewspaper={() => {
            gameAudio.click();
            setNewspaperOpen((p) => !p);
          }}
          onOpenGuide={() => setShowGuide(true)}
          onOpenEditor={() => setShowEditor(true)}
          onOpenCurrencyTable={() => setShowCurrencyTable(true)}
          onOpenPortraitGallery={() => setShowPortraitGallery(true)}
          onOpenMissingTranslations={() => setShowMissingTranslations(true)}
          onOpenDecisionHistory={() => setShowDecisionHistory(true)}
          onSendChat={(text) => mpClient.sendChat(text)}
          onExitToMenu={() => {
            mpClient.disconnect();
            setLobby(null);
            setLabelEditorOpen(false);
            setArmyInspectorOpen(false);
            setNewspaperOpen(false);
            setSelectedArmyIds([]);
            seenPlayerBattleIdsRef.current.clear();
            setActiveClashBattleId(null);
            setView('menu');
          }}
          labelEditorOpen={labelEditorOpen}
          labelEditorFilter={labelEditorFilter}
          countryLabelOverrides={countryLabelOverrides}
          provinceLabelOverrides={provinceLabelOverrides}
          selectedEditLabel={selectedEditLabel}
          labelEditorDirty={labelEditorDirty}
          labelEditorSaving={labelEditorSaving}
          labelEditorStatus={labelEditorStatus}
          onToggleLabelEditor={() => {
            gameAudio.click();
            setLabelEditorOpen((prev) => !prev);
          }}
          onChangeLabelEditorFilter={setLabelEditorFilter}
          onSelectEditLabel={setSelectedEditLabel}
          onUpdateEditLabelCoord={handleMoveEditLabel}
          onResetEditLabel={handleResetEditLabel}
          onSaveLabelsDatabase={handleSaveLabelsDatabase}
          onResetAllLabels={handleResetAllLabels}
          settings={settings}
          onUpdateSettings={(s) => {
            setSettings(s);
            saveGameSettings(s);
          }}
        />

        <NewspaperOverlay
          state={gameState}
          isOpen={newspaperOpen}
          onToggleOpen={() => {
            gameAudio.click();
            setNewspaperOpen((p) => !p);
          }}
          onClose={() => setNewspaperOpen(false)}
          onFocusCountry={(iso3) => setFocusCountryRequest((prev) => ({ iso3, seq: (prev?.seq || 0) + 1 }))}
          onFocusProvince={(pid) => setFocusProvinceRequest((prev) => ({ id: pid, seq: (prev?.seq || 0) + 1 }))}
          onOpenDiplomacyWith={(cId) => {
            setNewspaperOpen(false);
            setActiveTab('diplomacy');
            setDiplomacyFocusReq((prev) => ({ id: cId, seq: (prev?.seq || 0) + 1 }));
          }}
        />

        <GameModals
          state={gameState}
          lang={settings.language}
          onUpdateState={handleUpdateState}
          onPeaceSign={(warId, terms: PeaceOfferTerms) => {
            measureClick('Barış İmzala', 'onPeaceSign', () => {
              const next = structuredClone(gameState);
              const res = applyPeaceTreaty(next, warId, next.playerCountryId, terms);
              if (res.ok) {
                gameAudio.peace();
                setPeaceWarId(null);
                const stillAtWar = Object.values(next.wars || {}).some(
                  (w) => w.attackers.includes(next.playerCountryId) || w.defenders.includes(next.playerCountryId)
                );
                if (!stillAtWar) setAirStrikeTargetMode(false);
              }
              handleUpdateState(next);
              setHudToast({ msg: res.msg, seq: Date.now() });
            });
          }}
          onConfirmDeclareWar={(targetId, justification) => {
            measureClick('Savaş İlan Et', 'onConfirmDeclareWar', () => {
              const next = structuredClone(gameState);
              const res = declareWar(next, next.playerCountryId, targetId, justification);
              if (res.ok) {
                gameAudio.warHorn();
                triggerContextualLeaderDialogue(next, 'war_crisis', targetId, {
                  actionId: 'declare_war',
                  force: true,
                  lang: settings.language,
                });
              }
              handleUpdateState(next);
              setPendingWarTargetId(null);
              setHudToast({ msg: res.msg, seq: Date.now() });
            });
          }}
          pendingWarTargetId={pendingWarTargetId}
          onCancelDeclareWar={() => setPendingWarTargetId(null)}
          activeWarScreen={warScreenId ? gameState.wars[warScreenId] || null : null}
          onCloseWarScreen={() => setWarScreenId(null)}
          onOpenPeace={(wId) => setPeaceWarId(wId)}
          onOpenClashBattle={(batId) => {
            setWarScreenId(null);
            setActiveClashBattleId(batId);
            const bat = gameState.battles?.[batId];
            if (bat) setFocusProvinceRequest((prev) => ({ id: bat.provinceId, seq: (prev?.seq || 0) + 1 }));
          }}
          onResolveRegency={(regent, praetorian) => {
            const next = structuredClone(gameState);
            resolveRegencyChoice(next, next.playerCountryId, regent, praetorian);
            handleUpdateState(next);
          }}
          onResolveForeignCoup={(mode, cfg) => {
            const targetId = gameState.pendingModals.foreignCoupSuccess?.targetCountryId;
            if (!targetId) return;
            const next = structuredClone(gameState);
            const newsItem = resolveForeignCoupRegime(next, next.playerCountryId, targetId, mode, cfg);
            next.news.unshift(newsItem);
            handleUpdateState(next);
          }}
          onResolveOccupation={(policy, vassalConfig) => {
            const occ = gameState.pendingModals.occupationChoice;
            if (!occ) return;
            const next = structuredClone(gameState);
            applyOccupationPolicy(next, occ.countryId, occ.provinceIds, policy, vassalConfig);
            handleUpdateState(next);
          }}
          onResolveExile={(hostId) => {
            const next = structuredClone(gameState);
            resolveExileChoice(next, next.playerCountryId, hostId);
            handleUpdateState(next);
          }}
          onRespondUltimatum={(ultId, resp, gId) => {
            const next = structuredClone(gameState);
            respondUltimatum(next, ultId, resp, gId);
            handleUpdateState(next);
          }}
          activePeaceWar={activePeaceWar}
          peaceAnnexIds={peaceAnnexIds}
          onChangePeaceAnnexIds={setPeaceAnnexIds}
          peaceMapPickMode={peaceMapPickMode}
          onTogglePeaceMapPickMode={setPeaceMapPickMode}
          onClosePeace={() => {
            setPeaceMapPickMode(false);
            setPeaceWarId(null);
          }}
          showFamilyTree={showFamilyTree}
          familyTreeCountryId={familyTreeCountryId}
          onChangeFamilyTreeCountry={setFamilyTreeCountryId}
          onCloseFamilyTree={() => {
            setShowFamilyTree(false);
            setFamilyTreeCountryId(null);
          }}
          showChronicle={showChronicle}
          onCloseChronicle={() => setShowChronicle(false)}
          showGuide={showGuide}
          onCloseGuide={() => setShowGuide(false)}
          showCurrencyTable={showCurrencyTable}
          onCloseCurrencyTable={() => setShowCurrencyTable(false)}
          showPortraitGallery={showPortraitGallery}
          onClosePortraitGallery={() => setShowPortraitGallery(false)}
          showMissingTranslations={showMissingTranslations}
          onCloseMissingTranslations={() => setShowMissingTranslations(false)}
          showDecisionHistory={showDecisionHistory}
          onCloseDecisionHistory={() => setShowDecisionHistory(false)}
        />

        {showEditor && (
          <ScenarioEditorModal
            state={gameState}
            onClose={() => setShowEditor(false)}
            onUpdateState={handleUpdateState}
          />
        )}
      </div>
    );
  }

  return (
    <>
      <MainMenu
        profile={profile}
        settings={settings}
        mapData={mapData}
        lobby={lobby}
        mpError={mpError}
        onUpdateProfile={(p) => {
          setProfile(p);
          saveUserProfile(p);
        }}
        onUpdateSettings={(s) => {
          setSettings(s);
          saveGameSettings(s);
        }}
        onOpenSetup={() => setView('setup')}
        onContinueLastSave={handleContinueLastSave}
        onLoadSave={handleLoadSave}
        onCreateMpRoom={handleCreateMpRoom}
        onJoinMpRoom={(code) =>
          mpClient.joinRoom({
            code,
            playerId: profile.playerId,
            username: profile.username,
            avatarDataUrl: profile.avatarDataUrl,
          })
        }
        onUpdateMpCountry={(cId) => mpClient.updatePlayer(cId, true)}
        onStartMpGame={handleStartMpGame}
        onLeaveMpLobby={() => {
          mpClient.disconnect();
          setLobby(null);
        }}
        onOpenEditor={() => {
          if (!mapData) return;
          const base = createInitialGameState(
            {
              scenarioId: '2026',
              countryId: 'TUR',
              useHistoricalLeader: true,
              civilizationId: 'ottoman',
              religionId: 'islam',
              government: 'republic',
              traits: ['charismatic_orator'],
              dna: profile.customDna,
            },
            mapData
          );
          seenPlayerBattleIdsRef.current.clear();
          setActiveClashBattleId(null);
          setGameState(base);
          setView('game');
          setShowEditor(true);
        }}
        onOpenLabelEditor={() => {
          if (!mapData) return;
          const base = createInitialGameState(
            {
              scenarioId: '2026',
              countryId: 'TUR',
              useHistoricalLeader: true,
              civilizationId: 'ottoman',
              religionId: 'islam',
              government: 'republic',
              traits: ['charismatic_orator'],
              dna: profile.customDna,
            },
            mapData
          );
          base.speed = 0;
          seenPlayerBattleIdsRef.current.clear();
          setActiveClashBattleId(null);
          setGameState(base);
          setLabelEditorOpen(true);
          setView('game');
        }}
      />
    </>
  );
}
