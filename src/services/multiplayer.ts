import { AsyncChallengeData, MatchType, MultiplayerRoomState, TrapType } from '../types/game';
import { isCloudConfigured } from './storage';

const FIREBASE_DB_URL = (import.meta.env.VITE_FIREBASE_DB_URL as string | undefined)?.replace(/\/$/, '');

export const TRAP_INFO_RO: Record<TrapType, { name: string; desc: string; emoji: string }> = {
  gheata: {
    name: 'Capcană de Gheață',
    desc: 'Îngheață 2 celule libere pe tabla adversarului!',
    emoji: '🧊',
  },
  blocuri_surpriza: {
    name: 'Blocuri Surpriză',
    desc: 'Aruncă 3 bomboane aleatorii pe tabla adversarului!',
    emoji: '🎁',
  },
  ceata_dulce: {
    name: 'Ceață Dulce',
    desc: 'Acoperă tabla adversarului cu vată de zahăr 5 secunde!',
    emoji: '☁️',
  },
};

export function generateSeed(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function generateRoomCode(): string {
  return String(1000 + Math.floor(Math.random() * 9000));
}

/**
 * Asynchronous Score Challenge encoding/decoding (deterministic piece seed + target score)
 * Format: BB-<SEED>-<SCORE>-<BASE36_NAME>
 */
export function encodeAsyncChallenge(data: AsyncChallengeData): string {
  const safeName = encodeURIComponent(data.creatorName.slice(0, 16));
  const payload = `${data.seed}|${Math.max(0, Math.round(data.targetScore))}|${safeName}`;
  return `BB-${btoa(payload).replace(/=+$/, '')}`;
}

export function decodeAsyncChallenge(code: string): AsyncChallengeData | null {
  try {
    const clean = code.trim();
    const raw = clean.startsWith('BB-') ? clean.slice(3) : clean;
    const padded = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    const decoded = atob(padded);
    const [seed, scoreStr, encodedName] = decoded.split('|');
    if (!seed || !scoreStr) return null;
    const targetScore = Number.parseInt(scoreStr, 10);
    if (Number.isNaN(targetScore)) return null;
    return {
      seed,
      targetScore,
      creatorName: encodedName ? decodeURIComponent(encodedName) : 'Prieten',
      createdAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export function buildChallengeShareUrl(code: string): string {
  const url = new URL(window.location.href);
  url.search = `?provocare=${encodeURIComponent(code)}`;
  return url.toString();
}

export function getChallengeCodeFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('provocare');
}

/**
 * Dual-transport 1v1 Room Manager:
 * - Uses Firebase Realtime Database (Free Spark Plan REST) when VITE_FIREBASE_DB_URL is set.
 * - Uses BroadcastChannel + localStorage automatically when running without cloud config
 *   (allows instant 2-tab live 1v1 testing on the same device) + optional AI Bot mode.
 */

const LOCAL_ROOM_PREFIX = 'bomboane_room_';

function readLocalRoom(code: string): MultiplayerRoomState | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_ROOM_PREFIX}${code}`);
    return raw ? (JSON.parse(raw) as MultiplayerRoomState) : null;
  } catch {
    return null;
  }
}

function writeLocalRoom(room: MultiplayerRoomState) {
  try {
    localStorage.setItem(`${LOCAL_ROOM_PREFIX}${room.code}`, JSON.stringify(room));
  } catch {
    // ignore
  }
}

export class RoomConnection {
  private code: string;
  private playerId: string;
  private channel: BroadcastChannel | null = null;
  private pollTimer: number | null = null;
  private onUpdate: (room: MultiplayerRoomState) => void;

  constructor(code: string, playerId: string, onUpdate: (room: MultiplayerRoomState) => void) {
    this.code = code;
    this.playerId = playerId;
    this.onUpdate = onUpdate;
  }

  public setOnUpdate(onUpdate: (room: MultiplayerRoomState) => void) {
    this.onUpdate = onUpdate;
  }

  public async createRoom(
    playerName: string,
    matchType: MatchType = 'survivor',
    durationSec = 120
  ): Promise<MultiplayerRoomState> {
    const room: MultiplayerRoomState = {
      code: this.code,
      status: 'waiting',
      matchType,
      durationSec: matchType === 'timed' ? durationSec : 0,
      startedAt: null,
      round: 1,
      seed: generateSeed(8),
      hostId: this.playerId,
      players: {
        [this.playerId]: {
          id: this.playerId,
          name: playerName,
          score: 0,
          linesCleared: 0,
          alive: true,
          ready: true,
          lastUpdated: Date.now(),
        },
      },
      traps: [],
      createdAt: Date.now(),
    };

    if (isCloudConfigured()) {
      await fetch(`${FIREBASE_DB_URL}/rooms/${this.code}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(room),
      });
    } else {
      writeLocalRoom(room);
    }

    this.subscribe();
    return room;
  }

  public async joinRoom(playerName: string): Promise<MultiplayerRoomState | null> {
    let room: MultiplayerRoomState | null = null;

    if (isCloudConfigured()) {
      const res = await fetch(`${FIREBASE_DB_URL}/rooms/${this.code}.json`);
      if (res.ok) {
        room = (await res.json()) as MultiplayerRoomState | null;
      }
    } else {
      room = readLocalRoom(this.code);
    }

    if (!room) return null;

    // Backwards-safe defaults for any older room objects
    room.matchType = room.matchType ?? 'survivor';
    room.durationSec = room.durationSec ?? 0;
    room.round = room.round ?? 1;

    room.players = room.players || {};
    room.players[this.playerId] = {
      id: this.playerId,
      name: playerName,
      score: 0,
      linesCleared: 0,
      alive: true,
      ready: true,
      lastUpdated: Date.now(),
    };

    if (Object.keys(room.players).length >= 2 && room.status === 'waiting') {
      room.status = 'playing';
      room.startedAt = Date.now();
    }

    await this.pushRoom(room);
    this.subscribe();
    return room;
  }

  public async addBotOpponent(): Promise<MultiplayerRoomState | null> {
    const room = await this.fetchRoom();
    if (!room) return null;
    const botId = 'bot_cofetar';
    room.players[botId] = {
      id: botId,
      name: 'Botul Cofetar 🤖',
      score: 0,
      linesCleared: 0,
      alive: true,
      ready: true,
      lastUpdated: Date.now(),
    };
    room.status = 'playing';
    room.startedAt = Date.now();
    await this.pushRoom(room);
    return room;
  }

  public async finishTimedMatch(): Promise<void> {
    if (isCloudConfigured()) {
      try {
        await fetch(`${FIREBASE_DB_URL}/rooms/${this.code}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'finished' }),
        });
        const updated = await this.fetchRoom();
        if (updated) this.onUpdate(updated);
      } catch {
        // ignore transient network errors
      }
      return;
    }
    const room = await this.fetchRoom();
    if (!room || room.status === 'finished') return;
    room.status = 'finished';
    await this.pushRoom(room);
  }

  public async requestRematch(): Promise<MultiplayerRoomState | null> {
    const room = await this.fetchRoom();
    if (!room) return null;
    const now = Date.now();
    const resetPlayers: MultiplayerRoomState['players'] = {};
    for (const [id, p] of Object.entries(room.players)) {
      resetPlayers[id] = {
        ...p,
        score: 0,
        linesCleared: 0,
        alive: true,
        ready: true,
        lastUpdated: now,
      };
    }
    const nextRoom: MultiplayerRoomState = {
      ...room,
      status: 'playing',
      startedAt: now,
      round: (room.round ?? 1) + 1,
      seed: generateSeed(8),
      players: resetPlayers,
      traps: [],
    };
    await this.pushRoom(nextRoom);
    return nextRoom;
  }

  public async updateMyProgress(score: number, linesCleared: number, alive: boolean): Promise<void> {
    if (isCloudConfigured()) {
      try {
        // Atomic PATCH on only this player's node so concurrent opponent moves can NEVER overwrite alive:false!
        await fetch(
          `${FIREBASE_DB_URL}/rooms/${this.code}/players/${encodeURIComponent(this.playerId)}.json`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              score,
              linesCleared,
              alive,
              lastUpdated: Date.now(),
            }),
          }
        );
        if (!alive) {
          await fetch(`${FIREBASE_DB_URL}/rooms/${this.code}.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'finished' }),
          });
        }
        const updated = await this.fetchRoom();
        if (updated) this.onUpdate(updated);
      } catch {
        // ignore transient network errors
      }
      return;
    }

    const room = await this.fetchRoom();
    if (!room || !room.players[this.playerId]) return;
    room.players[this.playerId] = {
      ...room.players[this.playerId],
      score,
      linesCleared,
      alive,
      lastUpdated: Date.now(),
    };
    if (!alive) {
      room.status = 'finished';
    }
    await this.pushRoom(room);
  }

  public async sendTrap(fromName: string, toId: string, type: TrapType): Promise<void> {
    const room = await this.fetchRoom();
    if (!room) return;
    const traps = Array.isArray(room.traps) ? [...room.traps] : [];
    traps.push({
      id: `trap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fromId: this.playerId,
      fromName,
      toId,
      type,
      timestamp: Date.now(),
    });
    room.traps = traps.slice(-20);
    await this.pushRoom(room);
  }

  public async updateBotTick(
    botScoreDelta: number,
    botLinesDelta: number,
    sendTrapToPlayer?: TrapType
  ): Promise<void> {
    const room = await this.fetchRoom();
    if (!room || room.status !== 'playing') return;
    const bot = room.players['bot_cofetar'];
    if (!bot || !bot.alive) return;

    bot.score += botScoreDelta;
    bot.linesCleared += botLinesDelta;
    bot.lastUpdated = Date.now();

    if (sendTrapToPlayer) {
      const traps = Array.isArray(room.traps) ? [...room.traps] : [];
      traps.push({
        id: `trap_bot_${Date.now()}`,
        fromId: 'bot_cofetar',
        fromName: bot.name,
        toId: this.playerId,
        type: sendTrapToPlayer,
        timestamp: Date.now(),
      });
      room.traps = traps.slice(-20);
    }

    await this.pushRoom(room);
  }

  private async fetchRoom(): Promise<MultiplayerRoomState | null> {
    if (isCloudConfigured()) {
      try {
        const res = await fetch(`${FIREBASE_DB_URL}/rooms/${this.code}.json`);
        if (!res.ok) return null;
        return (await res.json()) as MultiplayerRoomState | null;
      } catch {
        return null;
      }
    }
    return readLocalRoom(this.code);
  }

  private async pushRoom(room: MultiplayerRoomState): Promise<void> {
    if (isCloudConfigured()) {
      try {
        await fetch(`${FIREBASE_DB_URL}/rooms/${this.code}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(room),
        });
      } catch {
        // ignore transient network errors
      }
    } else {
      writeLocalRoom(room);
      this.channel?.postMessage(room);
    }
    this.onUpdate(room);
  }

  private subscribe() {
    if (!isCloudConfigured() && typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`bomboane_room_${this.code}`);
      this.channel.onmessage = (event) => {
        if (event.data) {
          this.onUpdate(event.data as MultiplayerRoomState);
        }
      };
    }

    this.pollTimer = window.setInterval(async () => {
      const room = await this.fetchRoom();
      if (room) this.onUpdate(room);
    }, isCloudConfigured() ? 800 : 800);
  }

  public disconnect() {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.channel?.close();
    this.channel = null;
  }
}
