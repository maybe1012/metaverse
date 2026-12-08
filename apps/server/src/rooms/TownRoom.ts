import { Room, type Client } from '@colyseus/core';
import { MapSchema, Schema, type } from '@colyseus/schema';
import { clampCoord, sanitizeChatText, sanitizeNickname } from './townUtils.js';

export class PlayerState extends Schema {
  @type('string') id = '';
  @type('string') nickname = '멜로우친구';
  @type('string') avatarColor = '#FF9EBB';
  @type('string') accessory = 'ribbon';
  @type('string') statusBadge = '';
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 4;
  @type('number') rotationY = 0;
}

export class TownState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}

interface JoinOptions {
  nickname?: string;
  avatarColor?: string;
  accessory?: string;
}

interface MovePayload {
  x: number;
  z: number;
  rotationY?: number;
}

export class TownRoom extends Room<TownState> {
  onCreate(): void {
    this.setState(new TownState());

    this.onMessage('move', (client, payload: MovePayload) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !payload) return;
      player.x = clampCoord(payload.x);
      player.z = clampCoord(payload.z);
      if (typeof payload.rotationY === 'number' && Number.isFinite(payload.rotationY)) {
        player.rotationY = payload.rotationY;
      }
    });

    this.onMessage('status', (client, badge: string) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.statusBadge = typeof badge === 'string' ? badge.slice(0, 24) : '';
    });

    this.onMessage('chat', (client, text: string) => {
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

    this.onMessage('emoji', (client, emoji: string) => {
      if (typeof emoji !== 'string') return;
      this.broadcast('emoji', {
        sessionId: client.sessionId,
        emoji: emoji.slice(0, 8)
      });
    });
  }

  onJoin(client: Client, options?: JoinOptions): void {
    const player = new PlayerState();
    player.id = client.sessionId;
    player.nickname = sanitizeNickname(options?.nickname);
    player.avatarColor = typeof options?.avatarColor === 'string' ? options.avatarColor : '#FF9EBB';
    player.accessory = typeof options?.accessory === 'string' ? options.accessory : 'ribbon';
    player.x = (Math.random() - 0.5) * 4;
    player.z = 4 + (Math.random() - 0.5) * 2;
    this.state.players.set(client.sessionId, player);
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
  }
}
