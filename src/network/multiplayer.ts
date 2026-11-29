import { GameSpeed, GameState, ScenarioId } from '../types/game';

export interface LobbyPlayer {
  playerId: string;
  username: string;
  avatarDataUrl?: string;
  countryId: string;
  isHost: boolean;
  ready: boolean;
  customSetup?: unknown;
}

export interface RoomLobbyState {
  code: string;
  hostId: string;
  scenarioId: string;
  started: boolean;
  speed: GameSpeed;
  hasSavedSnapshot?: boolean;
  savedAssignments?: Record<string, string>;
  players: LobbyPlayer[];
}

export interface ChatMessage {
  from: string;
  countryId: string;
  text: string;
  ts: number;
}

export interface MultiplayerAction {
  type: string;
  payload: Record<string, unknown>;
}

export type MpEventHandler = {
  onRoomLobby?: (room: RoomLobbyState) => void;
  onGameStarted?: (room: RoomLobbyState, snapshot: GameState) => void;
  onStateSync?: (snapshot: GameState) => void;
  onSpeedSync?: (speed: GameSpeed, by: string) => void;
  onPlayerAction?: (fromPlayerId: string, fromCountryId: string, action: MultiplayerAction) => void;
  onChat?: (msg: ChatMessage) => void;
  onError?: (err: string) => void;
};

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: MpEventHandler = {};
  public connected = false;

  setHandlers(h: MpEventHandler) {
    this.handlers = h;
  }

  connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        resolve();
      };
      ws.onerror = () => {
        this.connected = false;
        reject(new Error('WebSocket bağlantısı kurulamadı.'));
      };
      ws.onclose = () => {
        this.connected = false;
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as Record<string, unknown>;
          const type = String(msg.type || '');
          if (type === 'ROOM_CREATED' || type === 'ROOM_UPDATED' || type === 'ROOM_JOINED') {
            this.handlers.onRoomLobby?.(msg.room as RoomLobbyState);
            if (type === 'ROOM_JOINED' && msg.snapshot) {
              this.handlers.onGameStarted?.(msg.room as RoomLobbyState, msg.snapshot as GameState);
            }
          } else if (type === 'GAME_STARTED') {
            this.handlers.onGameStarted?.(msg.room as RoomLobbyState, msg.snapshot as GameState);
          } else if (type === 'STATE_SYNC') {
            this.handlers.onStateSync?.(msg.snapshot as GameState);
          } else if (type === 'SPEED_SYNC') {
            this.handlers.onSpeedSync?.(msg.speed as GameSpeed, String(msg.by || ''));
          } else if (type === 'PLAYER_ACTION') {
            this.handlers.onPlayerAction?.(
              String(msg.fromPlayerId || ''),
              String(msg.fromCountryId || ''),
              msg.action as MultiplayerAction
            );
          } else if (type === 'CHAT_MSG') {
            this.handlers.onChat?.(msg as unknown as ChatMessage);
          } else if (type === 'ROOM_ERROR') {
            this.handlers.onError?.(String(msg.error || 'ROOM_ERROR'));
          }
        } catch {}
      };
    });
  }

  send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  async createRoom(opts: {
    playerId: string;
    username: string;
    avatarDataUrl?: string;
    countryId: string;
    scenarioId: ScenarioId;
    savedAssignments?: Record<string, string>;
    savedSnapshot?: GameState;
  }) {
    await this.connect();
    this.send({ type: 'CREATE_ROOM', ...opts });
  }

  async joinRoom(opts: {
    code: string;
    playerId: string;
    username: string;
    avatarDataUrl?: string;
    countryId?: string;
  }) {
    await this.connect();
    this.send({ type: 'JOIN_ROOM', ...opts });
  }

  updatePlayer(countryId: string, ready = true) {
    this.send({ type: 'UPDATE_PLAYER', countryId, ready });
  }

  startGame(snapshot: GameState, speed: GameSpeed) {
    this.send({ type: 'START_GAME', snapshot, speed });
  }

  setSpeed(speed: GameSpeed) {
    this.send({ type: 'SET_SPEED', speed });
  }

  broadcastStateSync(snapshot: GameState) {
    this.send({ type: 'STATE_SYNC', snapshot });
  }

  sendAction(action: MultiplayerAction) {
    this.send({ type: 'PLAYER_ACTION', action });
  }

  sendChat(text: string) {
    this.send({ type: 'CHAT_MSG', text });
  }

  disconnect() {
    this.ws?.close();
    this.ws = null;
    this.connected = false;
  }
}

export const mpClient = new MultiplayerClient();
