import { Room, type Client } from '@colyseus/core';
import { ArraySchema, MapSchema, Schema, type } from '@colyseus/schema';
import { clampCoord, sanitizeChatText, sanitizeNickname } from './townUtils.js';

export class PlayerState extends Schema {
  @type('string') id = '';
  @type('string') nickname = '멜로우친구';
  @type('string') avatarColor = '#FF9EBB';
  @type('string') accessory = 'ribbon';
  @type('string') statusBadge = '🌸 산책 중';
  @type('string') drink = '';
  @type('boolean') voiceActive = false;
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 4;
  @type('number') rotationY = 0;
}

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
}

export interface JoinOptions {
  roomCode?: string;
  nickname?: string;
  avatarColor?: string;
  accessory?: string;
  statusBadge?: string;
}

interface MovePayload {
  x: number;
  z: number;
  rotationY?: number;
}

interface ProfilePayload {
  nickname?: string;
  avatarColor?: string;
  accessory?: string;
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

const ALLOWED_EMOJIS = new Set(['❤️', '✨', '👏', '💃', '☕', '🎤']);

export class TownRoom extends Room<TownState> {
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
      this.broadcast('chat', {
        sessionId: client.sessionId,
        nickname: player.nickname,
        text: clean,
        timestamp: Date.now()
      });
    });

    this.bindMessage<string>('emoji', (client, emoji) => {
      if (typeof emoji !== 'string') return;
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
      } else {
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
  }

  onJoin(client: Client, options?: JoinOptions): void {
    const player = new PlayerState();
    player.id = client.sessionId;
    player.nickname = sanitizeNickname(options?.nickname);
    player.avatarColor = typeof options?.avatarColor === 'string' ? options.avatarColor : '#FF9EBB';
    player.accessory = typeof options?.accessory === 'string' ? options.accessory : 'ribbon';
    player.statusBadge =
      typeof options?.statusBadge === 'string' ? options.statusBadge.slice(0, 28) : '🌸 산책 중';
    player.x = (Math.random() - 0.5) * 4;
    player.z = 4 + (Math.random() - 0.5) * 2;
    this.state.players.set(client.sessionId, player);
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
  }
}
