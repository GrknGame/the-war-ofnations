import { GameSettings, GameState, UserProfile } from '../types/game';
import { formatGameDate } from '../engine/dynasty';
import { generateRandomDNA } from '../visuals/portrait';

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

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as GameSettings;
  } catch {}
  return {
    language: 'tr',
    volume: 55,
    muted: false,
    sensitivity: 1.0,
    lowSpecMode: false,
    autoSaveEnabled: true,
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

  // 2. Cloud backup via Express API
  try {
    await fetch('/api/saves', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: record.id,
        userId: record.userId,
        name: record.name,
        mode: record.mode,
        countryId: record.countryId,
        scenarioId: record.scenarioId,
        dateStr: record.dateStr,
        payload: { state, playerAssignments },
      }),
    });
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
    const res = await fetch(`/api/saves?userId=${encodeURIComponent(userId)}`);
    if (res.ok) {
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
    if (local) return local;
  } catch {}

  try {
    const res = await fetch(`/api/saves/${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = (await res.json()) as {
        save: SaveSlotMeta & { payload: { state: GameState; playerAssignments?: Record<string, string> } };
      };
      return {
        ...data.save,
        state: data.save.payload.state,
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
    await fetch(`/api/saves/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {}
}
