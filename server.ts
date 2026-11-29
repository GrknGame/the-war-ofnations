import express from 'express';
import http from 'http';
import os from 'os';
import fs from 'fs';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const DATA_DIR = path.join(process.cwd(), '.data');
const SAVES_FILE = path.join(DATA_DIR, 'cloud_saves.json');
const MAP_LABELS_FILE = path.join(DATA_DIR, 'map_labels.json');
const WORLD_MAP_FILE = path.join(process.cwd(), 'public', 'data', 'world_map.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface CloudSaveRecord {
  id: string;
  userId: string;
  name: string;
  mode: 'single' | 'multiplayer';
  countryId: string;
  scenarioId: string;
  dateStr: string;
  savedAt: number;
  payload: unknown;
}

function readCloudSaves(): CloudSaveRecord[] {
  try {
    if (!fs.existsSync(SAVES_FILE)) return [];
    return JSON.parse(fs.readFileSync(SAVES_FILE, 'utf8')) as CloudSaveRecord[];
  } catch {
    return [];
  }
}

function writeCloudSaves(saves: CloudSaveRecord[]) {
  try {
    fs.writeFileSync(SAVES_FILE, JSON.stringify(saves), 'utf8');
  } catch (err) {
    console.error('Failed to persist cloud saves:', err);
  }
}

interface MapLabelStore {
  countries: Record<string, { x: number; y: number }>;
  provinces: Record<string, { x: number; y: number }>;
  updatedAt: number;
}

function readMapLabels(): MapLabelStore {
  try {
    if (!fs.existsSync(MAP_LABELS_FILE)) {
      return { countries: {}, provinces: {}, updatedAt: 0 };
    }
    const parsed = JSON.parse(fs.readFileSync(MAP_LABELS_FILE, 'utf8')) as Partial<MapLabelStore>;
    return {
      countries: parsed.countries && typeof parsed.countries === 'object' ? parsed.countries : {},
      provinces: parsed.provinces && typeof parsed.provinces === 'object' ? parsed.provinces : {},
      updatedAt: Number(parsed.updatedAt || 0),
    };
  } catch {
    return { countries: {}, provinces: {}, updatedAt: 0 };
  }
}

function syncWorldMapJsonLabels(store: MapLabelStore) {
  try {
    if (!fs.existsSync(WORLD_MAP_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(WORLD_MAP_FILE, 'utf8')) as {
      countries?: Array<{ iso3: string; labelX?: number; labelY?: number }>;
      provinces?: Array<{ id: number; labelX?: number; labelY?: number }>;
    };
    if (Array.isArray(raw.countries)) {
      for (const c of raw.countries) {
        const ov = store.countries[c.iso3];
        if (ov) {
          c.labelX = ov.x;
          c.labelY = ov.y;
        } else {
          delete c.labelX;
          delete c.labelY;
        }
      }
    }
    if (Array.isArray(raw.provinces)) {
      for (const p of raw.provinces) {
        const ov = store.provinces[String(p.id)];
        if (ov) {
          p.labelX = ov.x;
          p.labelY = ov.y;
        } else {
          delete p.labelX;
          delete p.labelY;
        }
      }
    }
    fs.writeFileSync(WORLD_MAP_FILE, JSON.stringify(raw), 'utf8');
  } catch (err) {
    console.error('Failed to sync world_map.json labels:', err);
  }
}

interface RoomPlayer {
  playerId: string;
  username: string;
  avatarDataUrl?: string;
  countryId: string;
  isHost: boolean;
  ready: boolean;
  customSetup?: unknown;
  ws: WebSocket;
}

interface GameRoom {
  code: string;
  hostId: string;
  scenarioId: string;
  started: boolean;
  speed: 0 | 1 | 2 | 3; // 0=paused, 1=10s/day, 2=5s/day, 3=1s/day
  savedAssignments?: Record<string, string>;
  latestSnapshot?: unknown;
  players: Map<string, RoomPlayer>;
  createdAt: number;
}

const rooms = new Map<string, GameRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'TWON-';
  for (let i = 0; i < 3; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  if (rooms.has(code)) return generateRoomCode();
  return code;
}

function getLocalLanAddresses(): string[] {
  const ifaces = os.networkInterfaces();
  const addrs: string[] = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addrs.push(iface.address);
      }
    }
  }
  return addrs;
}

function serializeRoomLobby(room: GameRoom) {
  return {
    code: room.code,
    hostId: room.hostId,
    scenarioId: room.scenarioId,
    started: room.started,
    speed: room.speed,
    hasSavedSnapshot: Boolean(room.latestSnapshot),
    savedAssignments: room.savedAssignments || {},
    players: Array.from(room.players.values()).map((p) => ({
      playerId: p.playerId,
      username: p.username,
      avatarDataUrl: p.avatarDataUrl,
      countryId: p.countryId,
      isHost: p.isHost,
      ready: p.ready,
      customSetup: p.customSetup,
    })),
  };
}

function broadcastRoom(room: GameRoom, payload: unknown, excludePlayerId?: string) {
  const raw = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludePlayerId && player.playerId === excludePlayerId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(raw);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/network-info', (_req, res) => {
    res.json({
      lanIps: getLocalLanAddresses(),
      port: PORT,
      appUrl: process.env.APP_URL || '',
    });
  });

  app.get('/api/saves', (req, res) => {
    const userId = String(req.query.userId || 'local');
    const saves = readCloudSaves()
      .filter((s) => s.userId === userId)
      .map(({ payload: _p, ...meta }) => meta);
    res.json({ saves });
  });

  app.get('/api/saves/:id', (req, res) => {
    const save = readCloudSaves().find((s) => s.id === req.params.id);
    if (!save) {
      res.status(404).json({ error: 'Save not found' });
      return;
    }
    res.json({ save });
  });

  app.post('/api/saves', (req, res) => {
    const body = req.body as Partial<CloudSaveRecord>;
    if (!body || !body.id || !body.payload) {
      res.status(400).json({ error: 'Invalid save payload' });
      return;
    }
    const all = readCloudSaves().filter((s) => s.id !== body.id);
    const record: CloudSaveRecord = {
      id: String(body.id),
      userId: String(body.userId || 'local'),
      name: String(body.name || 'Save'),
      mode: body.mode === 'multiplayer' ? 'multiplayer' : 'single',
      countryId: String(body.countryId || 'TUR'),
      scenarioId: String(body.scenarioId || '2026'),
      dateStr: String(body.dateStr || '2026-01-01'),
      savedAt: Date.now(),
      payload: body.payload,
    };
    all.unshift(record);
    writeCloudSaves(all.slice(0, 40));
    res.json({ ok: true, id: record.id });
  });

  app.delete('/api/saves/:id', (req, res) => {
    const all = readCloudSaves().filter((s) => s.id !== req.params.id);
    writeCloudSaves(all);
    res.json({ ok: true });
  });

  app.get('/api/map-labels', (_req, res) => {
    res.json(readMapLabels());
  });

  app.post('/api/map-labels', (req, res) => {
    const body = req.body as Partial<MapLabelStore> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid label payload' });
      return;
    }

    const cleanCoord = (val: unknown, max: number) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return null;
      return Math.round(Math.max(0, Math.min(max, n)) * 10) / 10;
    };

    const nextCountries: Record<string, { x: number; y: number }> = {};
    if (body.countries && typeof body.countries === 'object') {
      for (const [iso3, pos] of Object.entries(body.countries)) {
        if (!/^[A-Z0-9_]{2,10}$/i.test(iso3) || !pos || typeof pos !== 'object') continue;
        const x = cleanCoord((pos as { x?: unknown }).x, 2200);
        const y = cleanCoord((pos as { y?: unknown }).y, 1100);
        if (x !== null && y !== null) nextCountries[iso3] = { x, y };
      }
    }

    const nextProvinces: Record<string, { x: number; y: number }> = {};
    if (body.provinces && typeof body.provinces === 'object') {
      for (const [pid, pos] of Object.entries(body.provinces)) {
        if (!/^\d+$/.test(pid) || !pos || typeof pos !== 'object') continue;
        const x = cleanCoord((pos as { x?: unknown }).x, 2200);
        const y = cleanCoord((pos as { y?: unknown }).y, 1100);
        if (x !== null && y !== null) nextProvinces[pid] = { x, y };
      }
    }

    const store: MapLabelStore = {
      countries: nextCountries,
      provinces: nextProvinces,
      updatedAt: Date.now(),
    };

    try {
      fs.writeFileSync(MAP_LABELS_FILE, JSON.stringify(store, null, 2), 'utf8');
      syncWorldMapJsonLabels(store);
      res.json({
        ok: true,
        countCountries: Object.keys(nextCountries).length,
        countProvinces: Object.keys(nextProvinces).length,
        updatedAt: store.updatedAt,
      });
    } catch (err) {
      console.error('Failed to save map labels:', err);
      res.status(500).json({ error: 'Failed to persist map labels' });
    }
  });

  app.delete('/api/map-labels', (_req, res) => {
    const empty: MapLabelStore = { countries: {}, provinces: {}, updatedAt: Date.now() };
    try {
      fs.writeFileSync(MAP_LABELS_FILE, JSON.stringify(empty, null, 2), 'utf8');
      syncWorldMapJsonLabels(empty);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to reset map labels' });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoomCode: string | null = null;
    let currentPlayerId: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'CREATE_ROOM') {
        const playerId = String(msg.playerId || `p_${Date.now()}`);
        const username = String(msg.username || 'Komutan').slice(0, 32);
        const countryId = String(msg.countryId || 'TUR');
        const scenarioId = String(msg.scenarioId || '2026');
        const code = generateRoomCode();

        const room: GameRoom = {
          code,
          hostId: playerId,
          scenarioId,
          started: false,
          speed: 0,
          savedAssignments: (msg.savedAssignments as Record<string, string>) || undefined,
          latestSnapshot: msg.savedSnapshot || undefined,
          players: new Map(),
          createdAt: Date.now(),
        };

        room.players.set(playerId, {
          playerId,
          username,
          avatarDataUrl: typeof msg.avatarDataUrl === 'string' ? msg.avatarDataUrl : undefined,
          countryId,
          isHost: true,
          ready: true,
          customSetup: msg.customSetup,
          ws,
        });

        rooms.set(code, room);
        currentRoomCode = code;
        currentPlayerId = playerId;

        ws.send(JSON.stringify({
          type: 'ROOM_CREATED',
          room: serializeRoomLobby(room),
        }));
        return;
      }

      if (type === 'JOIN_ROOM') {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'ROOM_ERROR', error: 'ROOM_NOT_FOUND' }));
          return;
        }
        const playerId = String(msg.playerId || `p_${Date.now()}`);
        const username = String(msg.username || 'Oyuncu').slice(0, 32);

        // Restore previous country assignment if loading a saved MP match
        let assignedCountry = String(msg.countryId || '');
        if (room.savedAssignments && room.savedAssignments[playerId]) {
          assignedCountry = room.savedAssignments[playerId];
        }
        if (!assignedCountry) {
          const taken = new Set(Array.from(room.players.values()).map((p) => p.countryId));
          const defaults = ['USA', 'RUS', 'CHN', 'DEU', 'GBR', 'FRA', 'IRN', 'IND', 'BRA', 'JPN'];
          assignedCountry = defaults.find((c) => !taken.has(c)) || 'USA';
        }

        room.players.set(playerId, {
          playerId,
          username,
          avatarDataUrl: typeof msg.avatarDataUrl === 'string' ? msg.avatarDataUrl : undefined,
          countryId: assignedCountry,
          isHost: playerId === room.hostId,
          ready: true,
          customSetup: msg.customSetup,
          ws,
        });

        currentRoomCode = code;
        currentPlayerId = playerId;

        ws.send(JSON.stringify({
          type: 'ROOM_JOINED',
          room: serializeRoomLobby(room),
          snapshot: room.started ? room.latestSnapshot : undefined,
        }));
        broadcastRoom(room, { type: 'ROOM_UPDATED', room: serializeRoomLobby(room) }, playerId);
        return;
      }

      if (!currentRoomCode || !currentPlayerId) return;
      const room = rooms.get(currentRoomCode);
      if (!room) return;
      const sender = room.players.get(currentPlayerId);
      if (!sender) return;

      if (type === 'UPDATE_PLAYER') {
        if (typeof msg.countryId === 'string') {
          const takenByOther = Array.from(room.players.values()).some(
            (p) => p.playerId !== currentPlayerId && p.countryId === msg.countryId
          );
          if (!takenByOther) sender.countryId = msg.countryId;
        }
        if (typeof msg.ready === 'boolean') sender.ready = msg.ready;
        if (msg.customSetup) sender.customSetup = msg.customSetup;
        broadcastRoom(room, { type: 'ROOM_UPDATED', room: serializeRoomLobby(room) });
        return;
      }

      if (type === 'START_GAME' && sender.isHost) {
        room.started = true;
        room.latestSnapshot = msg.snapshot;
        room.speed = (msg.speed as 0 | 1 | 2 | 3) || 1;
        broadcastRoom(room, {
          type: 'GAME_STARTED',
          room: serializeRoomLobby(room),
          snapshot: msg.snapshot,
        });
        return;
      }

      if (type === 'SET_SPEED') {
        const sp = Number(msg.speed);
        if (sp >= 0 && sp <= 3) {
          room.speed = sp as 0 | 1 | 2 | 3;
          broadcastRoom(room, {
            type: 'SPEED_SYNC',
            speed: room.speed,
            by: sender.username,
          });
        }
        return;
      }

      if (type === 'STATE_SYNC' && sender.isHost) {
        room.latestSnapshot = msg.snapshot;
        // Strip host private secret info before broadcasting to peers
        const publicSnap = { ...(msg.snapshot as Record<string, unknown>) };
        delete publicSnap.privateByPlayer;
        const privateMap = (msg.snapshot as Record<string, unknown>)?.privateByPlayer as
          | Record<string, unknown>
          | undefined;

        for (const player of room.players.values()) {
          if (player.playerId === currentPlayerId) continue;
          if (player.ws.readyState === WebSocket.OPEN) {
            player.ws.send(JSON.stringify({
              type: 'STATE_SYNC',
              snapshot: {
                ...publicSnap,
                myPrivateData: privateMap ? privateMap[player.playerId] : undefined,
              },
            }));
          }
        }
        return;
      }

      if (type === 'PLAYER_ACTION') {
        // Forward client action to Host so Host executes it authoritatively
        const host = room.players.get(room.hostId);
        if (host && host.ws.readyState === WebSocket.OPEN) {
          host.ws.send(JSON.stringify({
            type: 'PLAYER_ACTION',
            fromPlayerId: currentPlayerId,
            fromCountryId: sender.countryId,
            action: msg.action,
          }));
        }
        return;
      }

      if (type === 'CHAT_MSG') {
        broadcastRoom(room, {
          type: 'CHAT_MSG',
          from: sender.username,
          countryId: sender.countryId,
          text: String(msg.text || '').slice(0, 240),
          ts: Date.now(),
        });
      }
    });

    ws.on('close', () => {
      if (!currentRoomCode || !currentPlayerId) return;
      const room = rooms.get(currentRoomCode);
      if (!room) return;
      room.players.delete(currentPlayerId);
      if (room.players.size === 0) {
        rooms.delete(currentRoomCode);
      } else {
        // Reassign host if host left
        if (room.hostId === currentPlayerId) {
          const nextHost = room.players.values().next().value;
          if (nextHost) {
            nextHost.isHost = true;
            room.hostId = nextHost.playerId;
          }
        }
        broadcastRoom(room, { type: 'ROOM_UPDATED', room: serializeRoomLobby(room) });
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`The War Of Nations server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
