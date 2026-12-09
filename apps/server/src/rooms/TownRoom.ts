import { Room, type Client } from '@colyseus/core';
import { ArraySchema, MapSchema, Schema, type } from '@colyseus/schema';
import { clampCoord, sanitizeChatText, sanitizeNickname } from './townUtils.js';
import type { TownDirectory } from '../services/townDirectory.js';
import {
  LADDER_STEP_MS,
  RPS_CHOOSE_MS,
  RPS_REVEAL_MS,
  createLadderState,
  createRpsState,
  isRpsChoice,
  ladderAdd,
  ladderAdvance,
  ladderForget,
  ladderRemove,
  ladderReset,
  ladderSetResult,
  ladderStart,
  ladderView,
  rpsAdvance,
  rpsChoose,
  rpsEveryoneChose,
  rpsJoin,
  rpsLeave,
  rpsReset,
  rpsResolveRound,
  rpsStart,
  rpsView
} from './partyGames.js';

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
  /** Device token of a signed-in account; lets whispers be stored under that account. */
  deviceToken?: string;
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
const BURST_LIMITS = { chat: 8, emoji: 12, dice: 6, doodle: 400, history: 6, party: 30 } as const;

function clampUnit(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(1, value));
}

/** How many stored whispers are sent back when a conversation is opened. */
export const WHISPER_HISTORY_LIMIT = 50;

export class TownRoom extends Room<TownState> {
  /** Database access for account lookup and stored whispers; null means "nothing is stored". */
  static directory: TownDirectory | null = null;

  maxClients = MAX_TOWN_CLIENTS;
  /** sessionId → account id, only for connections that proved a valid device token. Never synced to clients. */
  private userIds = new Map<string, string>();

  // Party games played together in the arcade (rules live in partyGames.ts)
  private rps = createRpsState();
  private ladder = createLadderState();
  private rpsTimer: ReturnType<typeof setTimeout> | null = null;
  private ladderTimer: ReturnType<typeof setTimeout> | null = null;

  private pushRps(): void {
    this.broadcast('rps_state', rpsView(this.rps, Date.now()));
  }

  private pushLadder(): void {
    this.broadcast('ladder_state', ladderView(this.ladder));
  }

  private scheduleRps(ms: number, run: () => void): void {
    if (this.rpsTimer) clearTimeout(this.rpsTimer);
    this.rpsTimer = setTimeout(() => {
      this.rpsTimer = null;
      run();
    }, ms);
  }

  /** Shows the hands, then either crowns the winner or starts the next round. */
  private revealRpsRound(): void {
    if (this.rps.phase !== 'choosing') return;
    rpsResolveRound(this.rps);
    this.pushRps();
    this.scheduleRps(RPS_REVEAL_MS, () => {
      rpsAdvance(this.rps, Date.now());
      this.pushRps();
      if (this.rps.phase === 'choosing') {
        this.scheduleRps(RPS_CHOOSE_MS, () => this.revealRpsRound());
      }
    });
  }

  /** Someone left the game or the room in the middle of it. */
  private settleRpsAfterLeave(): void {
    if (this.rps.phase === 'choosing') {
      const alive = this.rps.players.filter((p) => p.alive).length;
      if (alive <= 1) {
        if (this.rpsTimer) clearTimeout(this.rpsTimer);
        this.rpsTimer = null;
        rpsAdvance(this.rps, Date.now());
      } else if (rpsEveryoneChose(this.rps)) {
        this.revealRpsRound();
        return;
      }
    } else if (this.rps.phase === 'finished' && this.rps.players.length === 0) {
      rpsReset(this.rps);
    }
    this.pushRps();
  }

  private stepLadder(): void {
    if (this.ladderTimer) clearTimeout(this.ladderTimer);
    this.ladderTimer = setTimeout(() => {
      this.ladderTimer = null;
      const more = ladderAdvance(this.ladder);
      this.pushLadder();
      if (more) this.stepLadder();
    }, LADDER_STEP_MS);
  }

  private bindPartyGames(): void {
    this.bindMessage<null>('party_sync', (client) => {
      client.send('rps_state', rpsView(this.rps, Date.now()));
      client.send('ladder_state', ladderView(this.ladder));
    });

    // ── Rock · paper · scissors knockout ──
    this.bindMessage<null>('rps_join', (client) => {
      const player = this.state.players.get(client.sessionId);
      if (player && rpsJoin(this.rps, client.sessionId, player.nickname)) this.pushRps();
    });
    this.bindMessage<null>('rps_leave', (client) => {
      if (rpsLeave(this.rps, client.sessionId)) this.settleRpsAfterLeave();
    });
    this.bindMessage<null>('rps_start', (client) => {
      if (!rpsStart(this.rps, client.sessionId, Date.now())) return;
      this.pushRps();
      this.scheduleRps(RPS_CHOOSE_MS, () => this.revealRpsRound());
    });
    this.bindMessage<string>('rps_choose', (client, choice) => {
      if (!isRpsChoice(choice) || !rpsChoose(this.rps, client.sessionId, choice)) return;
      if (rpsEveryoneChose(this.rps)) {
        // Everybody is in: no need to wait for the clock
        this.revealRpsRound();
      } else {
        this.pushRps();
      }
    });
    this.bindMessage<null>('rps_reset', (client) => {
      if (this.rps.phase !== 'finished') return;
      if (!this.state.players.has(client.sessionId)) return;
      rpsReset(this.rps);
      this.pushRps();
    });

    // ── Ladder game ──
    this.bindMessage<{ name?: string; self?: boolean }>('ladder_add', (client, payload) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !this.allowBurst(client.sessionId, 'party')) return;
      const added = payload?.self
        ? ladderAdd(this.ladder, player.nickname, client.sessionId)
        : ladderAdd(this.ladder, payload?.name, null);
      if (added) this.pushLadder();
    });
    this.bindMessage<string>('ladder_remove', (client, entryId) => {
      if (!this.state.players.has(client.sessionId)) return;
      if (ladderRemove(this.ladder, entryId)) this.pushLadder();
    });
    this.bindMessage<{ index?: number; text?: string }>('ladder_result', (client, payload) => {
      if (!this.state.players.has(client.sessionId)) return;
      if (!this.allowBurst(client.sessionId, 'party')) return;
      if (ladderSetResult(this.ladder, payload?.index, payload?.text)) this.pushLadder();
    });
    this.bindMessage<null>('ladder_start', (client) => {
      if (!this.state.players.has(client.sessionId)) return;
      if (!ladderStart(this.ladder)) return;
      this.pushLadder();
      this.stepLadder();
    });
    this.bindMessage<null>('ladder_reset', (client) => {
      if (!this.state.players.has(client.sessionId) || this.ladder.phase !== 'done') return;
      ladderReset(this.ladder);
      this.pushLadder();
    });
  }

  onDispose(): void {
    if (this.rpsTimer) clearTimeout(this.rpsTimer);
    if (this.ladderTimer) clearTimeout(this.ladderTimer);
  }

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
    this.bindPartyGames();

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

    // 1:1 whisper: delivered only to the two people involved, and stored when both are signed in
    this.bindMessage<{ to?: string; text?: string }>('whisper', (client, payload) => {
      const player = this.state.players.get(client.sessionId);
      const to = typeof payload?.to === 'string' ? payload.to : '';
      const clean = sanitizeChatText(payload?.text);
      if (!player || !clean || !to || to === client.sessionId) return;
      if (!this.allowBurst(client.sessionId, 'chat')) return;
      const target = this.findClient(to);
      if (!target || !this.state.players.has(to)) {
        client.send('whisper_failed', { to, reason: 'offline' });
        return;
      }
      const fromUserId = this.userIds.get(client.sessionId);
      const toUserId = this.userIds.get(to);
      const directory = TownRoom.directory;
      const recorded = Boolean(directory && fromUserId && toUserId && fromUserId !== toUserId);
      const message = {
        from: client.sessionId,
        to,
        nickname: player.nickname,
        text: clean,
        timestamp: Date.now(),
        recorded
      };
      target.send('whisper', message);
      client.send('whisper', message);
      if (recorded && directory && fromUserId && toUserId) {
        void directory.saveWhisper(fromUserId, toUserId, clean).catch((error: unknown) => {
          console.error('whisper save failed:', error);
        });
      }
    });

    // Sent after signing in while already connected (the join happened as a guest)
    this.bindMessage<string>('identify', (client, token) => {
      if (!this.allowBurst(client.sessionId, 'history')) return;
      this.identify(client, token);
    });

    this.bindMessage<string>('whisper_history', (client, withSessionId) => {
      if (typeof withSessionId !== 'string' || !this.state.players.has(withSessionId)) return;
      if (!this.allowBurst(client.sessionId, 'history')) return;
      const myUserId = this.userIds.get(client.sessionId);
      const otherUserId = this.userIds.get(withSessionId);
      const directory = TownRoom.directory;
      if (!directory || !myUserId || !otherUserId || myUserId === otherUserId) {
        client.send('whisper_history', { with: withSessionId, recorded: false, messages: [] });
        return;
      }
      void directory
        .listWhispers(myUserId, otherUserId, WHISPER_HISTORY_LIMIT)
        .then((rows) => {
          client.send('whisper_history', {
            with: withSessionId,
            recorded: true,
            messages: rows.map((row) => ({
              mine: row.fromUserId === myUserId,
              text: row.text,
              timestamp: row.createdAt
            }))
          });
        })
        .catch((error: unknown) => {
          console.error('whisper history failed:', error);
          client.send('whisper_history', { with: withSessionId, recorded: false, messages: [] });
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

    this.identify(client, options?.deviceToken);
  }

  /** Finds out which account a connection belongs to (guests simply have none). */
  private identify(client: Client, rawToken: unknown): void {
    const directory = TownRoom.directory;
    const token = typeof rawToken === 'string' ? rawToken.slice(0, 256) : '';
    if (!directory || !token) return;
    void directory
      .resolveUserId(token)
      .then((userId) => {
        if (userId && this.state.players.has(client.sessionId)) {
          this.userIds.set(client.sessionId, userId);
        }
      })
      .catch((error: unknown) => {
        console.error('town identity lookup failed:', error);
      });
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
    this.userIds.delete(client.sessionId);
    if (rpsLeave(this.rps, client.sessionId)) this.settleRpsAfterLeave();
    if (ladderForget(this.ladder, client.sessionId)) this.pushLadder();
    for (const key of Array.from(this.burstCounters.keys())) {
      if (key.endsWith(`:${client.sessionId}`)) this.burstCounters.delete(key);
    }
  }
}
