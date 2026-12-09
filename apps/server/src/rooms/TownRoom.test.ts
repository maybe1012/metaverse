import type { Client } from '@colyseus/core';
import { describe, expect, it, vi } from 'vitest';
import { MAX_KARAOKE_QUEUE, TownRoom } from './TownRoom.js';

type HandlerFn = (client: Client, payload: unknown) => void;

class TestableTownRoom extends TownRoom {
  public handlers = new Map<string, HandlerFn>();
  public broadcasts: { type: string | number; message: unknown }[] = [];
  public fakeClients: Client[] = [];

  constructor() {
    super();
    this.clients = this.fakeClients as unknown as TownRoom['clients'];
  }

  protected override bindMessage<T>(
    type: string,
    handler: (client: Client, payload: T) => void
  ): void {
    this.handlers.set(type, handler as HandlerFn);
  }

  override broadcast(type: string | number, message?: unknown): void {
    this.broadcasts.push({ type, message });
  }

  trigger(type: string, client: Client, payload: unknown) {
    const fn = this.handlers.get(type);
    if (!fn) throw new Error(`Missing handler: ${type}`);
    fn(client, payload);
  }
}

function makeClient(sessionId: string) {
  const sent: { type: string | number; message: unknown }[] = [];
  const client = {
    sessionId,
    send: vi.fn((type: string | number, message: unknown) => {
      sent.push({ type, message });
    })
  } as unknown as Client;
  return { client, sent };
}

describe('TownRoom state & signaling', () => {
  it('syncs player join, clamped movement, chat, emoji, and leave', () => {
    const room = new TestableTownRoom();
    room.onCreate();

    const { client: c1 } = makeClient('c1');
    const { client: c2, sent: sent2 } = makeClient('c2');
    room.fakeClients.push(c1, c2);

    room.onJoin(c1, { nickname: '초코', avatarColor: '#9BE3C8', accessory: 'cat-ears' });
    room.onJoin(c2, { nickname: '딸기' });

    expect(room.state.players.size).toBe(2);
    expect(room.state.players.get('c1')?.nickname).toBe('초코');

    room.trigger('move', c1, { x: 100, z: -12, rotationY: 1.5 });
    expect(room.state.players.get('c1')?.x).toBe(24);
    expect(room.state.players.get('c1')?.z).toBe(-12);

    room.trigger('chat', c1, '  안녕 친구들!  ');
    expect(room.broadcasts).toContainEqual(
      expect.objectContaining({
        type: 'chat',
        message: expect.objectContaining({ sessionId: 'c1', nickname: '초코', text: '안녕 친구들!' })
      })
    );

    room.trigger('emoji', c1, '❤️');
    expect(room.broadcasts).toContainEqual(
      expect.objectContaining({
        type: 'emoji',
        message: expect.objectContaining({ sessionId: 'c1', emoji: '❤️' })
      })
    );

    room.trigger('voice_status', c1, true);
    expect(room.state.players.get('c1')?.voiceActive).toBe(true);

    room.trigger('rtc_offer', c1, { targetId: 'c2', sdp: { type: 'offer' } });
    expect(sent2).toHaveLength(1);
    expect(sent2[0]).toEqual({
      type: 'rtc_offer',
      message: { fromId: 'c1', sdp: { type: 'offer' } }
    });

    room.onLeave(c1);
    expect(room.state.players.size).toBe(1);
  });

  it('syncs shared karaoke queue add, next, and remove', () => {
    const room = new TestableTownRoom();
    room.onCreate();
    const { client: c1 } = makeClient('c1');
    room.fakeClients.push(c1);
    room.onJoin(c1, { nickname: '멜로우' });

    room.trigger('karaoke_add', c1, { title: '밤양갱', artist: '비비', keyOffset: 1 });
    room.trigger('karaoke_add', c1, { title: '벚꽃 엔딩', artist: '버스커 버스커', keyOffset: 0 });

    expect(room.state.karaokeCurrent.title).toBe('밤양갱');
    expect(room.state.karaokeQueue).toHaveLength(1);
    expect(room.state.karaokeQueue[0]?.title).toBe('벚꽃 엔딩');

    room.trigger('karaoke_next', c1, null);
    expect(room.state.karaokeCurrent.title).toBe('벚꽃 엔딩');
    expect(room.state.karaokeQueue).toHaveLength(0);
  });

  it('handles dice roll, OX quiz votes, doodle strokes, and shared screen', () => {
    const room = new TestableTownRoom();
    room.onCreate();
    const { client: c1 } = makeClient('c1');
    room.fakeClients.push(c1);
    room.onJoin(c1, { nickname: '멜로우' });

    room.trigger('roll_dice', c1, null);
    const diceMsg = room.broadcasts.find((b) => b.type === 'dice')?.message as { value: number };
    expect(diceMsg.value).toBeGreaterThanOrEqual(1);
    expect(diceMsg.value).toBeLessThanOrEqual(6);

    room.trigger('ox_start', c1, '오늘 치킨 먹을까요?');
    expect(room.state.oxQuestion).toBe('오늘 치킨 먹을까요?');
    room.trigger('ox_vote', c1, 'O');
    expect(room.state.players.get('c1')?.oxVote).toBe('O');

    room.trigger('shared_screen', c1, 'jfKfPfyJRdk');
    expect(room.state.sharedVideoId).toBe('jfKfPfyJRdk');
  });
  it('drops malformed doodle strokes, chat floods, and over-long karaoke queues', () => {
    const room = new TestableTownRoom();
    room.onCreate();
    const { client: c1 } = makeClient('c1');
    room.fakeClients.push(c1);
    room.onJoin(c1, {
      nickname: '멜로우',
      avatarColor: '#'.padEnd(200, 'F'),
      accessory: 'x'.repeat(200)
    });
    expect(room.state.players.get('c1')?.avatarColor.length).toBeLessThanOrEqual(16);
    expect(room.state.players.get('c1')?.accessory.length).toBeLessThanOrEqual(24);

    // Only x1 is a number: the other coordinates would have become NaN for every viewer
    room.trigger('doodle_stroke', c1, { x1: 0.2, color: '#FF9EBB' });
    room.trigger('doodle_stroke', c1, { x1: 0.2, y1: 'a', x2: null, y2: Number.NaN, color: '#FF9EBB' });
    expect(room.broadcasts.filter((b) => b.type === 'doodle_stroke')).toHaveLength(0);

    room.trigger('doodle_stroke', c1, { x1: -1, y1: 0.5, x2: 2, y2: 0.5, color: '#FF9EBB' });
    const stroke = room.broadcasts.find((b) => b.type === 'doodle_stroke')?.message as {
      x1: number;
      x2: number;
    };
    expect(stroke.x1).toBe(0);
    expect(stroke.x2).toBe(1);

    for (let i = 0; i < 30; i += 1) {
      room.trigger('chat', c1, `도배 ${i}`);
    }
    expect(room.broadcasts.filter((b) => b.type === 'chat')).toHaveLength(8);

    for (let i = 0; i < MAX_KARAOKE_QUEUE + 20; i += 1) {
      room.trigger('karaoke_add', c1, { title: `곡 ${i}`, artist: '가수' });
    }
    expect(room.state.karaokeCurrent.title).toBe('곡 0');
    expect(room.state.karaokeQueue).toHaveLength(MAX_KARAOKE_QUEUE);
  });

  it('tracks which space a player is in and their seat height inside it', () => {
    const room = new TestableTownRoom();
    room.onCreate();
    const { client: c1 } = makeClient('c1');
    room.fakeClients.push(c1);
    room.onJoin(c1, { nickname: '초코' });

    const player = room.state.players.get('c1')!;
    expect(player.zone).toBe('plaza');

    room.trigger('zone', c1, 'study');
    room.trigger('move', c1, { x: -1.35, z: -3.55, y: 0.18, rotationY: Math.PI });
    expect(player.zone).toBe('study');
    expect(player.y).toBeCloseTo(0.18);

    // Unknown spaces and broken heights fall back to safe values
    room.trigger('zone', c1, 'moon-base');
    expect(player.zone).toBe('plaza');
    room.trigger('move', c1, { x: 0, z: 0, y: Number.NaN });
    expect(player.y).toBe(0);
    room.trigger('move', c1, { x: 0, z: 0, y: 99 });
    expect(player.y).toBe(3);
    room.trigger('move', c1, { x: 1, z: 1 });
    expect(player.y).toBe(0);
  });
});
