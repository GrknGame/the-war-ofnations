import { GameSettings, GameState, MapMode, UserProfile } from '../types/game';
import { formatGameDate } from '../engine/dynasty';
import { generateRandomDNA } from '../visuals/portrait';
import { getDefaultPeopleForCountry, getPeopleById } from '../data/peoplesCatalog';
import { initializeWaterAndStraits } from '../engine/waterControl';
import { initializeWeaponInventories } from '../engine/warfareAdvanced';
import { syncWorldCouncilSeats } from '../engine/worldSystems';
import { initializeArmedGroups } from '../engine/armedGroups';
import { normalizeLegacySavesPopulation } from '../data/provincePopulation';
import { ensurePortAnchorsOnState, relocateStrandedNavalUnits } from '../engine/navalAnchors';
import { auditInvalidAgreementsOnSaveLoad } from '../engine/internationalTrade';
import { getCurrencySpecForMeta } from '../data/currencyData';
import { ensureCentralBankState } from '../engine/centralBank';
import { ensureSocialClassesInitialized } from '../engine/socialClasses';
import { safeApiFetch } from './apiClient';
import { Language } from '../types/game';

const PROFILE_KEY = 'twon_user_profile_v1';
const SETTINGS_KEY = 'twon_settings_v1';
const LAST_SAVE_ID_KEY = 'twon_last_save_id';
const IDB_NAME = 'TheWarOfNationsDB';
const IDB_STORE = 'saves';

export interface SaveSlotMeta {
  id: string;
  userId: string;
  name: string;
  mode: 'single' | 'multiplayer';
  countryId: string;
  scenarioId: string;
  dateStr: string;
  savedAt: number;
  playerAssignments?: Record<string, string>;
}

export interface SaveRecord extends SaveSlotMeta {
  state: GameState;
}

export function getDefaultWaveAnimationEnabled(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {}
  return true;
}

export function coerceSafeMapMode(mode: unknown): MapMode {
  const valid: MapMode[] = ['political', 'war', 'resources', 'loyalty', 'alliances', 'terrain', 'religion', 'factions', 'water'];
  if (typeof mode === 'string' && (valid as string[]).includes(mode)) {
    return mode as MapMode;
  }
  return 'political';
}

export function normalizeLoadedGameState(rawState: GameState): GameState {
  const mutable = rawState as unknown as Record<string, unknown>;
  if ('blackMarketNetworks' in mutable) {
    delete mutable.blackMarketNetworks;
  }

  if (Array.isArray(rawState.contracts)) {
    rawState.contracts = rawState.contracts.filter((c) => {
      const legacy = c as unknown as { isBlackMarket?: boolean };
      if (legacy.isBlackMarket) return false;
      delete legacy.isBlackMarket;
      return true;
    });
  } else {
    rawState.contracts = [];
  }

  if (!Array.isArray(rawState.agreements)) rawState.agreements = [];
  if (!Array.isArray(rawState.agreementProposals)) rawState.agreementProposals = [];
  if (!Array.isArray(rawState.agreementHistory)) rawState.agreementHistory = [];
  if (!Array.isArray(rawState.incomingArmsOffers)) rawState.incomingArmsOffers = [];
  if (!Array.isArray(rawState.constructionQueue)) rawState.constructionQueue = [];
  if (!Array.isArray(rawState.aidShipments)) rawState.aidShipments = [];
  if (!rawState.humanitarianPoints) rawState.humanitarianPoints = {};
  if (!rawState.intelFog) rawState.intelFog = {};
  if (!Array.isArray(rawState.delayedEventEffects)) rawState.delayedEventEffects = [];
  if (!Array.isArray(rawState.decisionHistory)) rawState.decisionHistory = [];
  if (!Array.isArray(rawState.queuedDecisionEventIds)) rawState.queuedDecisionEventIds = [];
  if (!Array.isArray(rawState.diplomaticHistory)) rawState.diplomaticHistory = [];
  if (typeof rawState.visibilityRevision !== 'number') rawState.visibilityRevision = 1;
  if (typeof rawState.globalGoldPriceUsd !== 'number') rawState.globalGoldPriceUsd = 2650;
  if (!Array.isArray(rawState.goldPriceHistory) || rawState.goldPriceHistory.length === 0) {
    rawState.goldPriceHistory = [rawState.globalGoldPriceUsd];
  }

  for (const c of Object.values(rawState.countries || {})) {
    if (!c.peopleId) {
      const fallback = c.civilizationId
        ? getPeopleById(c.civilizationId)
        : getDefaultPeopleForCountry(c.id, c.region, c.civilizationId);
      c.peopleId = fallback.id;
    }
    const spec = getCurrencySpecForMeta(c.iso3 || c.id, c.currencyCode, c.currencyName, c.usdRate);
    c.currencyCode = spec.code;
    c.currencyName = spec.nameTR;
    if (!c.baseUsdRate || Math.abs(c.baseUsdRate - spec.usdRate) > spec.usdRate * 0.25) {
      c.baseUsdRate = spec.usdRate;
    }
    if (!c.usdRate || (c.id === 'TUR' && c.usdRate < 40)) {
      c.usdRate = spec.usdRate;
    }
    if (!Array.isArray(c.economy.fxHistory) || c.economy.fxHistory.length === 0) {
      c.economy.fxHistory = [c.usdRate];
    }
    if (c.economy.militaryFuelPriority === undefined) {
      c.economy.militaryFuelPriority = false;
    }
    const unifiedOil = Math.max(0, Math.round(c.economy.resources?.oil || 0));
    if (c.economy.resources) {
      c.economy.resources.oil = unifiedOil;
    }
    c.economy.fuelReserve = unifiedOil;
    if (c.economy.industrialChains) {
      c.economy.industrialChains.fuel = unifiedOil;
    }
    ensureCentralBankState(rawState, c);
    ensureSocialClassesInitialized(c);
    for (const rel of Object.values(c.relations || {})) {
      if (rel.militaryAccess) {
        if (rel.militaryAccessGiven === undefined) rel.militaryAccessGiven = true;
        if (rel.militaryAccessReceived === undefined) rel.militaryAccessReceived = true;
      }
    }
  }
  for (const a of Object.values(rawState.armies || {})) {
    if (a.fuelLevel === undefined) a.fuelLevel = 100;
    a.outOfFuel = Boolean(a.outOfFuel);
  }

  normalizeLegacySavesPopulation(rawState);
  initializeWaterAndStraits(rawState);
  initializeWeaponInventories(rawState);
  syncWorldCouncilSeats(rawState, false);
  initializeArmedGroups(rawState);
  ensurePortAnchorsOnState(rawState);
  relocateStrandedNavalUnits(rawState);
  auditInvalidAgreementsOnSaveLoad(rawState);
  return rawState;
}

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw) as UserProfile;
  } catch {}
  const fresh: UserProfile = {
    playerId: `plr_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    username: 'Başkomutan',
    customDna: generateRandomDNA('male', 'military'),
  };
  saveUserProfile(fresh);
  return fresh;
}

export function saveUserProfile(p: UserProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {}
}

export function detectBrowserLanguage(): Language {
  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      const code = navigator.language.toLowerCase().slice(0, 2);
      if (code === 'en') return 'en';
      if (code === 'tr') return 'tr';
    }
  } catch {}
  return 'tr';
}

export function getDefaultPortraitStyle(): GameSettings['portraitStyle'] {
  try {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return 'simple';
  } catch {}
  return 'realistic';
}

export function loadGameSettings(): GameSettings {
  const defaultWave = getDefaultWaveAnimationEnabled();
  const defaultLang = detectBrowserLanguage();
  const defaultPortrait = getDefaultPortraitStyle();
  const clampFontScale = (v: unknown) =>
    typeof v === 'number' && !Number.isNaN(v) ? Math.max(0.85, Math.min(1.25, Number(v.toFixed(2)))) : 1.0;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      const validLang: Language =
        parsed.language === 'tr' || parsed.language === 'en' ? parsed.language : defaultLang;
      return {
        language: validLang,
        volume: typeof parsed.volume === 'number' ? parsed.volume : 55,
        muted: Boolean(parsed.muted),
        sensitivity: typeof parsed.sensitivity === 'number' ? parsed.sensitivity : 1.0,
        lowSpecMode: Boolean(parsed.lowSpecMode),
        autoSaveEnabled: parsed.autoSaveEnabled !== false,
        autoSaveIntervalMonths:
          parsed.autoSaveIntervalMonths === 1 || parsed.autoSaveIntervalMonths === 3 || parsed.autoSaveIntervalMonths === 6
            ? parsed.autoSaveIntervalMonths
            : 1,
        pauseOnMajorEvent: typeof parsed.pauseOnMajorEvent === 'boolean' ? parsed.pauseOnMajorEvent : true,
        borderAlertsEnabled: typeof parsed.borderAlertsEnabled === 'boolean' ? parsed.borderAlertsEnabled : true,
        waveAnimationEnabled:
          typeof parsed.waveAnimationEnabled === 'boolean' ? parsed.waveAnimationEnabled : defaultWave,
        armedGroupActivity: parsed.armedGroupActivity || 'normal',
        fontScale: clampFontScale(parsed.fontScale),
        armyDisplayMode: parsed.armyDisplayMode || 'detailed',
        armySymbolStyle: parsed.armySymbolStyle || 'nato',
        portraitStyle: parsed.portraitStyle || defaultPortrait,
        eventFrequency: parsed.eventFrequency || 'normal',
        zoomSensitivity: typeof parsed.zoomSensitivity === 'number' ? Math.max(0.5, Math.min(2.0, parsed.zoomSensitivity)) : 1.0,
        unitBadgeScale: typeof parsed.unitBadgeScale === 'number' ? Math.max(0.9, Math.min(1.4, parsed.unitBadgeScale)) : 1.18,
        foreignUnitVisibility:
          parsed.foreignUnitVisibility === 'war_only' ||
          parsed.foreignUnitVisibility === 'war_and_border' ||
          parsed.foreignUnitVisibility === 'all'
            ? parsed.foreignUnitVisibility
            : 'war_only',
      };
    }
  } catch {}
  return {
    language: defaultLang,
    volume: 55,
    muted: false,
    sensitivity: 1.0,
    lowSpecMode: false,
    autoSaveEnabled: true,
    autoSaveIntervalMonths: 1,
    pauseOnMajorEvent: true,
    borderAlertsEnabled: true,
    waveAnimationEnabled: defaultWave,
    armedGroupActivity: 'normal',
    fontScale: 1.0,
    armyDisplayMode: 'detailed',
    armySymbolStyle: 'nato',
    portraitStyle: defaultPortrait,
    eventFrequency: 'normal',
    zoomSensitivity: 1.0,
    unitBadgeScale: 1.18,
    foreignUnitVisibility: 'war_only',
  };
}

export function saveGameSettings(s: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {}
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveGameOfflineAndCloud(
  state: GameState,
  userId: string,
  slotName?: string,
  playerAssignments?: Record<string, string>,
  overrideId?: string
): Promise<SaveSlotMeta> {
  const c = state.countries[state.playerCountryId];
  const dateStr = formatGameDate(state);
  const id = overrideId || `save_${state.scenarioId}_${state.playerCountryId}_${Date.now()}`;
  const record: SaveRecord = {
    id,
    userId,
    name: slotName || `${c?.nameTR || state.playerCountryId} (${dateStr})`,
    mode: state.isMultiplayer ? 'multiplayer' : 'single',
    countryId: state.playerCountryId,
    scenarioId: state.scenarioId,
    dateStr,
    savedAt: Date.now(),
    playerAssignments,
    state,
  };

  // 1. Offline IndexedDB
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    localStorage.setItem(LAST_SAVE_ID_KEY, id);
  } catch (err) {
    console.warn('IndexedDB save fallback:', err);
  }

  // 2. Cloud backup via Express API (skipped automatically on static hosts)
  try {
    const serialized = JSON.stringify({
      id: record.id,
      userId: record.userId,
      name: record.name,
      mode: record.mode,
      countryId: record.countryId,
      scenarioId: record.scenarioId,
      dateStr: record.dateStr,
      payload: { state, playerAssignments },
    });
    if (serialized.length < 18_000_000) {
      await safeApiFetch('/api/saves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
      });
    }
  } catch {
    // Offline mode safely keeps local IndexedDB save
  }

  const { state: _st, ...meta } = record;
  return meta;
}

export async function listAllSaves(userId: string): Promise<SaveSlotMeta[]> {
  const map = new Map<string, SaveSlotMeta>();

  // Offline IDB
  try {
    const db = await openDB();
    const localList = await new Promise<SaveRecord[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve((req.result as SaveRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    for (const r of localList) {
      const { state: _s, ...meta } = r;
      map.set(meta.id, meta);
    }
  } catch {}

  // Cloud saves
  try {
    const res = await safeApiFetch(`/api/saves?userId=${encodeURIComponent(userId)}`);
    if (res && res.ok) {
      const data = (await res.json()) as { saves: SaveSlotMeta[] };
      for (const s of data.saves || []) {
        if (!map.has(s.id)) map.set(s.id, s);
      }
    }
  } catch {}

  return Array.from(map.values()).sort((a, b) => b.savedAt - a.savedAt);
}

export async function loadSaveById(id: string): Promise<SaveRecord | null> {
  try {
    const db = await openDB();
    const local = await new Promise<SaveRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve(req.result as SaveRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (local) {
      local.state = normalizeLoadedGameState(local.state);
      return local;
    }
  } catch {}

  try {
    const res = await safeApiFetch(`/api/saves/${encodeURIComponent(id)}`);
    if (res && res.ok) {
      const data = (await res.json()) as {
        save: SaveSlotMeta & { payload: { state: GameState; playerAssignments?: Record<string, string> } };
      };
      return {
        ...data.save,
        state: normalizeLoadedGameState(data.save.payload.state),
        playerAssignments: data.save.payload.playerAssignments,
      };
    }
  } catch {}

  return null;
}

export async function loadLastSave(): Promise<SaveRecord | null> {
  const id = localStorage.getItem(LAST_SAVE_ID_KEY);
  if (!id) return null;
  return loadSaveById(id);
}

export async function deleteSaveById(id: string) {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
    });
  } catch {}
  try {
    await safeApiFetch(`/api/saves/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {}
}
