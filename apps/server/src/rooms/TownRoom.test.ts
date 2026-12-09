import type { Client } from '@colyseus/core';
import { describe, expect, it, vi } from 'vitest';
import { MAX_KARAOKE_QUEUE, TownRoom } from './TownRoom.js';
import type { TownDirectory, WhisperRecord } from '../services/townDirectory.js';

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

  it('delivers whispers only to the two people involved and stores them for signed-in accounts', async () => {
    const saved: WhisperRecord[] = [];
    const directory: TownDirectory = {
      resolveUserId: async (token) => (token.startsWith('tok-') ? `user-${token.slice(4)}` : null),
      saveWhisper: async (fromUserId, toUserId, text) => {
        saved.push({ fromUserId, toUserId, text, createdAt: saved.length + 1 });
      },
      listWhispers: async (a, b) =>
        saved.filter(
          (m) => (m.fromUserId === a && m.toUserId === b) || (m.fromUserId === b && m.toUserId === a)
        )
    };
    TownRoom.directory = directory;
    try {
      const room = new TestableTownRoom();
      room.onCreate();
      const { client: c1, sent: sent1 } = makeClient('c1');
      const { client: c2, sent: sent2 } = makeClient('c2');
      const { client: c3, sent: sent3 } = makeClient('c3');
      room.fakeClients.push(c1, c2, c3);
      room.onJoin(c1, { nickname: '초코', deviceToken: 'tok-a' });
      room.onJoin(c2, { nickname: '딸기', deviceToken: 'tok-b' });
      room.onJoin(c3, { nickname: '손님' });
      await Promise.resolve();
      await Promise.resolve();

      room.trigger('whisper', c1, { to: 'c2', text: '  안녕!  ' });
      await Promise.resolve();
      const got2 = sent2.find((m) => m.type === 'whisper')?.message as { text: string; recorded: boolean };
      expect(got2.text).toBe('안녕!');
      expect(got2.recorded).toBe(true);
      expect(sent1.some((m) => m.type === 'whisper')).toBe(true);
      expect(sent3.some((m) => m.type === 'whisper')).toBe(false);
      expect(room.broadcasts.some((b) => b.type === 'whisper')).toBe(false);
      expect(saved).toEqual([{ fromUserId: 'user-a', toUserId: 'user-b', text: '안녕!', createdAt: 1 }]);

      // The other side opens the conversation later and gets the stored history
      room.trigger('whisper_history', c2, 'c1');
      await Promise.resolve();
      await Promise.resolve();
      const history = sent2.find((m) => m.type === 'whisper_history')?.message as {
        recorded: boolean;
        messages: { mine: boolean; text: string }[];
      };
      expect(history.recorded).toBe(true);
      expect(history.messages).toEqual([{ mine: false, text: '안녕!', timestamp: 1 }]);

      // A guest can whisper, but nothing is stored
      room.trigger('whisper', c3, { to: 'c1', text: '저는 손님' });
      await Promise.resolve();
      const fromGuest = sent1.filter((m) => m.type === 'whisper').at(-1)?.message as { recorded: boolean };
      expect(fromGuest.recorded).toBe(false);
      expect(saved).toHaveLength(1);

      // Nobody there, empty text, or whispering to yourself: nothing is delivered
      room.trigger('whisper', c1, { to: 'ghost', text: '거기 있어?' });
      expect(sent1.some((m) => m.type === 'whisper_failed')).toBe(true);
      const before = sent1.length;
      room.trigger('whisper', c1, { to: 'c1', text: '혼잣말' });
      room.trigger('whisper', c1, { to: 'c2', text: '   ' });
      expect(sent1.length).toBe(before);
    } finally {
      TownRoom.directory = null;
    }
  });

  it('runs a rock-paper-scissors knockout and a ladder game for the whole room', () => {
    vi.useFakeTimers();
    try {
      const room = new TestableTownRoom();
      room.onCreate();
      const { client: c1, sent: sent1 } = makeClient('c1');
      const { client: c2 } = makeClient('c2');
      const { client: c3 } = makeClient('c3');
      room.fakeClients.push(c1, c2, c3);
      room.onJoin(c1, { nickname: '초코' });
      room.onJoin(c2, { nickname: '딸기' });
      room.onJoin(c3, { nickname: '민트' });
      const lastState = <T>(type: string) =>
        room.broadcasts.filter((b) => b.type === type).at(-1)?.message as T;
      type Rps = { phase: string; round: number; winnerId: string | null; players: { id: string; choice: string | null; alive: boolean }[] };

      for (const c of [c1, c2, c3]) room.trigger('rps_join', c, null);
      room.trigger('rps_start', c1, null);
      expect(lastState<Rps>('rps_state').phase).toBe('choosing');

      // Two players choose, the third lets the clock run out
      room.trigger('rps_choose', c1, 'rock');
      room.trigger('rps_choose', c2, 'scissors');
      expect(lastState<Rps>('rps_state').players.every((p) => p.choice === null)).toBe(true);
      vi.advanceTimersByTime(10_000);
      const reveal = lastState<Rps>('rps_state');
      expect(reveal.phase).toBe('reveal');
      expect(reveal.players.filter((p) => p.alive).map((p) => p.id)).toEqual(['c1']);
      vi.advanceTimersByTime(4_000);
      expect(lastState<Rps>('rps_state')).toMatchObject({ phase: 'finished', winnerId: 'c1' });

      // Next game: everyone chooses at once, so the result comes without waiting
      room.trigger('rps_reset', c2, null);
      room.trigger('rps_start', c2, null);
      room.trigger('rps_choose', c1, 'paper');
      room.trigger('rps_choose', c2, 'paper');
      room.trigger('rps_choose', c3, 'rock');
      expect(lastState<Rps>('rps_state').phase).toBe('reveal');
      vi.advanceTimersByTime(4_000);
      expect(lastState<Rps>('rps_state')).toMatchObject({ phase: 'choosing', round: 2 });
      // One of the two finalists leaves the room: the other wins
      room.onLeave(c2);
      expect(lastState<Rps>('rps_state')).toMatchObject({ phase: 'finished', winnerId: 'c1' });

      // Ladder: a line per participant, results written by players, revealed one by one
      type Ladder = { phase: string; revealed: number; entries: { name: string }[]; results: string[]; paths: unknown[] };
      room.trigger('ladder_add', c1, { self: true });
      room.trigger('ladder_add', c3, { self: true });
      room.trigger('ladder_add', c3, { name: '손님' });
      room.trigger('ladder_result', c3, { index: 0, text: '설거지' });
      expect(lastState<Ladder>('ladder_state')).toMatchObject({
        phase: 'setup',
        entries: [{ name: '초코' }, { name: '민트' }, { name: '손님' }],
        results: ['설거지', '', ''],
        paths: []
      });
      room.trigger('ladder_start', c1, null);
      expect(lastState<Ladder>('ladder_state')).toMatchObject({ phase: 'revealing', revealed: 0 });
      vi.advanceTimersByTime(4_500);
      expect(lastState<Ladder>('ladder_state').revealed).toBe(1);
      vi.advanceTimersByTime(9_000);
      expect(lastState<Ladder>('ladder_state')).toMatchObject({ phase: 'done', revealed: 3 });

      // Someone who opens the game late gets the current state of both games
      room.trigger('party_sync', c1, null);
      expect(sent1.filter((m) => m.type === 'ladder_state').at(-1)?.message).toMatchObject({ phase: 'done' });
      room.onDispose();
    } finally {
      vi.useRealTimers();
    }
  });
});
