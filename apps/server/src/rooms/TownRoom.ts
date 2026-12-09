import { Room, type Client } from '@colyseus/core';
import { ArraySchema, MapSchema, Schema, type } from '@colyseus/schema';
import { clampCoord, sanitizeChatText, sanitizeNickname } from './townUtils.js';

export class PlayerState extends Schema {
  @type('string') id = '';
  @type('string') nickname = '멜로우친구';
  @type('string') avatarColor = '#FF9EBB';
  @type('string') accessory = 'ribbon';
  @type('string') appearanceJson = '';
  @type('string') statusBadge = '🌸 산책 중';
  @type('string') drink = '';
  @type('string') oxVote = '';
  @type('boolean') voiceActive = false;
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 4;
  @type('number') rotationY = 0;
  @type('string') poseMode = 'stand';
  @type('number') seatHeight = 0.45;
  /** Which space the player is in: the plaza or one of the interiors. x/y/z are local to it. */
  @type('string') zone = 'plaza';
}

const PLAYER_ZONES = new Set(['plaza', 'study', 'cinema', 'arcade', 'cafe', 'karaoke']);

export class KaraokeQueueItemState extends Schema {
  @type('string') id = '';
  @type('string') title = '';
  @type('string') artist = '';
  @type('string') youtubeUrl = '';
  @type('string') requestedBy = '';
  @type('number') keyOffset = 0;
}

export class TownState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type([KaraokeQueueItemState]) karaokeQueue = new ArraySchema<KaraokeQueueItemState>();
  @type(KaraokeQueueItemState) karaokeCurrent: KaraokeQueueItemState = new KaraokeQueueItemState();
  @type('string') oxQuestion = '';
  @type('string') sharedVideoId = '';
}

export interface JoinOptions {
  roomCode?: string;
  nickname?: string;
  avatarColor?: string;
  accessory?: string;
  appearanceJson?: string;
  statusBadge?: string;
}

interface MovePayload {
  x: number;
  z: number;
  /** Height above the floor (raised seats inside interiors). Absent means on the floor. */
  y?: number;
  rotationY?: number;
}

interface ProfilePayload {
  nickname?: string;
  avatarColor?: string;
  accessory?: string;
  appearanceJson?: string;
}

interface RtcSignalPayload {
  targetId?: string;
  sdp?: unknown;
  candidate?: unknown;
}

interface KaraokeAddPayload {
  title?: string;
  artist?: string;
  youtubeUrl?: string;
  keyOffset?: number;
}

interface DoodleStrokePayload {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

const ALLOWED_EMOJIS = new Set(['❤️', '✨', '👏', '💃', '☕', '🎤']);

/** Generous for a friends-only town, but stops one invite link from filling server memory. */
export const MAX_TOWN_CLIENTS = 50;
export const MAX_KARAOKE_QUEUE = 50;
/** Chat / emoji / dice / doodle budget per client inside one window. */
const BURST_WINDOW_MS = 3000;
const BURST_LIMITS = { chat: 8, emoji: 12, dice: 6, doodle: 400 } as const;

function clampUnit(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(1, value));
}

export class TownRoom extends Room<TownState> {
  maxClients = MAX_TOWN_CLIENTS;

  private burstCounters = new Map<string, { windowStart: number; count: number }>();

  /** Returns false when the client already used up its budget for this kind of message. */
  private allowBurst(sessionId: string, kind: keyof typeof BURST_LIMITS): boolean {
    const key = `${kind}:${sessionId}`;
    const now = Date.now();
    const entry = this.burstCounters.get(key);
    if (!entry || now - entry.windowStart >= BURST_WINDOW_MS) {
      this.burstCounters.set(key, { windowStart: now, count: 1 });
      return true;
    }
    if (entry.count >= BURST_LIMITS[kind]) return false;
    entry.count += 1;
    return true;
  }

  private findClient(sessionId: string): Client | undefined {
    return this.clients.find((c) => c.sessionId === sessionId);
  }

  protected bindMessage<T>(type: string, handler: (client: Client, payload: T) => void): void {
    this.onMessage(type, handler);
  }

  onCreate(): void {
    this.setState(new TownState());

    this.bindMessage<MovePayload>('move', (client, payload) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !payload) return;
      player.x = clampCoord(payload.x);
      player.z = clampCoord(payload.z);
      player.y =
        typeof payload.y === 'number' && Number.isFinite(payload.y)
          ? Math.max(0, Math.min(3, payload.y))
          : 0;
      if (typeof payload.rotationY === 'number' && Number.isFinite(payload.rotationY)) {
        player.rotationY = payload.rotationY;
      }
    });

    this.bindMessage<ProfilePayload>('profile', (client, payload) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !payload) return;
      if (typeof payload.nickname === 'string') {
        player.nickname = sanitizeNickname(payload.nickname);
      }
      if (typeof payload.avatarColor === 'string') {
        player.avatarColor = payload.avatarColor.slice(0, 16);
      }
      if (typeof payload.accessory === 'string') {
        player.accessory = payload.accessory.slice(0, 24);
      }
      if (typeof payload.appearanceJson === 'string') {
        player.appearanceJson = payload.appearanceJson.slice(0, 512);
      }
    });

    this.bindMessage<{ poseMode?: string; seatHeight?: number }>('pose', (client, payload) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !payload) return;
      const mode = payload.poseMode;
      player.poseMode =
        mode === 'lounge-seated' || mode === 'study-seated' ? mode : 'stand';
      if (typeof payload.seatHeight === 'number' && Number.isFinite(payload.seatHeight)) {
        player.seatHeight = Math.max(0.25, Math.min(0.85, payload.seatHeight));
      }
    });

    this.bindMessage<string>('zone', (client, zone) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.zone = typeof zone === 'string' && PLAYER_ZONES.has(zone) ? zone : 'plaza';
    });

    this.bindMessage<string>('status', (client, badge) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.statusBadge = typeof badge === 'string' ? badge.slice(0, 28) : '';
    });

    this.bindMessage<string>('drink', (client, drink) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.drink = typeof drink === 'string' ? drink.slice(0, 24) : '';
    });

    this.bindMessage<string>('chat', (client, text) => {
      const player = this.state.players.get(client.sessionId);
      const clean = sanitizeChatText(text);
      if (!player || !clean) return;
      if (!this.allowBurst(client.sessionId, 'chat')) return;
      this.broadcast('chat', {
        sessionId: client.sessionId,
        nickname: player.nickname,
        text: clean,
        timestamp: Date.now()
      });
    });

    this.bindMessage<string>('emoji', (client, emoji) => {
      if (typeof emoji !== 'string') return;
      if (!this.allowBurst(client.sessionId, 'emoji')) return;
      const clean = ALLOWED_EMOJIS.has(emoji) ? emoji : emoji.slice(0, 4);
      this.broadcast('emoji', {
        sessionId: client.sessionId,
        emoji: clean,
        timestamp: Date.now()
      });
    });

    // WebRTC Voice Chat signaling
    this.bindMessage<boolean>('voice_status', (client, active) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.voiceActive = Boolean(active);
    });

    this.bindMessage<RtcSignalPayload>('rtc_offer', (client, payload) => {
      if (!payload?.targetId) return;
      const target = this.findClient(payload.targetId);
      target?.send('rtc_offer', { fromId: client.sessionId, sdp: payload.sdp });
    });

    this.bindMessage<RtcSignalPayload>('rtc_answer', (client, payload) => {
      if (!payload?.targetId) return;
      const target = this.findClient(payload.targetId);
      target?.send('rtc_answer', { fromId: client.sessionId, sdp: payload.sdp });
    });

    this.bindMessage<RtcSignalPayload>('rtc_ice', (client, payload) => {
      if (!payload?.targetId) return;
      const target = this.findClient(payload.targetId);
      target?.send('rtc_ice', { fromId: client.sessionId, candidate: payload.candidate });
    });

    // Shared Karaoke Queue sync (Issue #6)
    this.bindMessage<KaraokeAddPayload>('karaoke_add', (client, payload) => {
      const player = this.state.players.get(client.sessionId);
      const title = typeof payload?.title === 'string' ? payload.title.trim().slice(0, 80) : '';
      const artist = typeof payload?.artist === 'string' ? payload.artist.trim().slice(0, 60) : '';
      if (!title) return;

      const item = new KaraokeQueueItemState();
      item.id = `kq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      item.title = title;
      item.artist = artist || '미상';
      item.youtubeUrl =
        typeof payload.youtubeUrl === 'string' ? payload.youtubeUrl.trim().slice(0, 240) : '';
      item.requestedBy = player?.nickname ?? '멜로우친구';
      item.keyOffset = Math.max(-4, Math.min(4, Math.round(Number(payload.keyOffset ?? 0) || 0)));

      if (!this.state.karaokeCurrent.id) {
        this.state.karaokeCurrent = item;
      } else if (this.state.karaokeQueue.length < MAX_KARAOKE_QUEUE) {
        this.state.karaokeQueue.push(item);
      }
    });

    this.bindMessage<string>('karaoke_remove', (_client, id) => {
      const idx = this.state.karaokeQueue.findIndex((item) => item.id === id);
      if (idx >= 0) {
        this.state.karaokeQueue.splice(idx, 1);
      }
    });

    this.bindMessage<unknown>('karaoke_next', () => {
      const next = this.state.karaokeQueue.shift();
      this.state.karaokeCurrent = next ?? new KaraokeQueueItemState();
    });

    // Mini-game 1: Roll Dice in Plaza
    this.bindMessage<unknown>('roll_dice', (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      if (!this.allowBurst(client.sessionId, 'dice')) return;
      const value = Math.floor(Math.random() * 6) + 1;
      this.broadcast('dice', {
        sessionId: client.sessionId,
        nickname: player.nickname,
        value,
        timestamp: Date.now()
      });
    });

    // Mini-game 2: Live OX Quiz
    this.bindMessage<string>('ox_start', (_client, question) => {
      const clean = typeof question === 'string' ? question.trim().slice(0, 80) : '';
      this.state.oxQuestion = clean;
      this.state.players.forEach((p) => {
        p.oxVote = '';
      });
    });

    this.bindMessage<string>('ox_vote', (client, choice) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.oxVote = choice === 'O' || choice === 'X' ? choice : '';
    });

    // Mini-game 3: Collaborative Doodle Whiteboard
    this.bindMessage<DoodleStrokePayload>('doodle_stroke', (client, stroke) => {
      if (!stroke) return;
      const x1 = clampUnit(stroke.x1);
      const y1 = clampUnit(stroke.y1);
      const x2 = clampUnit(stroke.x2);
      const y2 = clampUnit(stroke.y2);
      // Every coordinate must be a real number, otherwise NaN would reach all whiteboards
      if (x1 === null || y1 === null || x2 === null || y2 === null) return;
      if (!this.allowBurst(client.sessionId, 'doodle')) return;
      this.broadcast('doodle_stroke', {
        x1,
        y1,
        x2,
        y2,
        color: typeof stroke.color === 'string' ? stroke.color.slice(0, 16) : '#FF9EBB'
      });
    });

    this.bindMessage<unknown>('doodle_clear', () => {
      this.broadcast('doodle_clear', { timestamp: Date.now() });
    });

    // Shared Courtyard Big Screen (YouTube ID)
    this.bindMessage<string>('shared_screen', (_client, videoId) => {
      const clean = typeof videoId === 'string' ? videoId.trim().slice(0, 16) : '';
      if (!clean || /^[a-zA-Z0-9_-]{11}$/.test(clean)) {
        this.state.sharedVideoId = clean;
      }
    });
  }

  onJoin(client: Client, options?: JoinOptions): void {
    const player = new PlayerState();
    player.id = client.sessionId;
    player.nickname = sanitizeNickname(options?.nickname);
    player.avatarColor =
      typeof options?.avatarColor === 'string' ? options.avatarColor.slice(0, 16) : '#FF9EBB';
    player.accessory =
      typeof options?.accessory === 'string' ? options.accessory.slice(0, 24) : 'ribbon';
    player.appearanceJson =
      typeof options?.appearanceJson === 'string' ? options.appearanceJson.slice(0, 512) : '';
    player.statusBadge =
      typeof options?.statusBadge === 'string' ? options.statusBadge.slice(0, 28) : '🌸 산책 중';
    player.x = (Math.random() - 0.5) * 4;
    player.z = 4 + (Math.random() - 0.5) * 2;
    this.state.players.set(client.sessionId, player);
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
    for (const key of Array.from(this.burstCounters.keys())) {
      if (key.endsWith(`:${client.sessionId}`)) this.burstCounters.delete(key);
    }
  }
}
