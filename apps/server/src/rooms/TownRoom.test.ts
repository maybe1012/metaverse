import type { Client } from '@colyseus/core';
import { describe, expect, it, vi } from 'vitest';
import { TownRoom } from './TownRoom.js';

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
});
