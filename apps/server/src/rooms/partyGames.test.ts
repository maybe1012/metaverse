import { describe, expect, it } from 'vitest';
import {
  LADDER_MAX_ENTRIES,
  LADDER_ROWS,
  RPS_CHOOSE_MS,
  createLadderState,
  createRpsState,
  generateLadderRungs,
  ladderAdd,
  ladderAdvance,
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
  rpsView,
  traceLadderPath
} from './partyGames.js';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('rock-paper-scissors knockout', () => {
  const lobbyOf = (...ids: string[]) => {
    const state = createRpsState();
    for (const id of ids) rpsJoin(state, id, `닉-${id}`);
    return state;
  };

  it('needs two players, and only a participant can start', () => {
    const state = lobbyOf('a');
    expect(rpsStart(state, 'a', 0)).toBe(false);
    rpsJoin(state, 'b', 'B');
    expect(rpsJoin(state, 'b', 'B')).toBe(false);
    expect(rpsStart(state, 'stranger', 0)).toBe(false);
    expect(rpsStart(state, 'a', 1000)).toBe(true);
    expect(state.phase).toBe('choosing');
    expect(state.deadline).toBe(1000 + RPS_CHOOSE_MS);
    expect(rpsJoin(state, 'late', 'L')).toBe(false);
  });

  it('hides hands until the reveal and does not allow changing a choice', () => {
    const state = lobbyOf('a', 'b');
    rpsStart(state, 'a', 0);
    expect(rpsChoose(state, 'a', 'rock')).toBe(true);
    expect(rpsChoose(state, 'a', 'paper')).toBe(false);
    expect(rpsEveryoneChose(state)).toBe(false);
    const hidden = rpsView(state, 4000);
    expect(hidden.remainingMs).toBe(RPS_CHOOSE_MS - 4000);
    expect(hidden.players.find((p) => p.id === 'a')).toMatchObject({ chosen: true, choice: null });

    rpsChoose(state, 'b', 'scissors');
    expect(rpsEveryoneChose(state)).toBe(true);
    rpsResolveRound(state);
    expect(rpsView(state, 0).players.map((p) => p.choice)).toEqual(['rock', 'scissors']);
    expect(state.lastEliminated).toEqual(['b']);
    rpsAdvance(state, 0);
    expect(state.phase).toBe('finished');
    expect(state.winnerId).toBe('a');
  });

  it('plays on through draws and knocks players out round by round until one is left', () => {
    const state = lobbyOf('a', 'b', 'c', 'd');
    rpsStart(state, 'a', 0);
    // All three hands on the table: a draw, nobody is out
    rpsChoose(state, 'a', 'rock');
    rpsChoose(state, 'b', 'paper');
    rpsChoose(state, 'c', 'scissors');
    rpsChoose(state, 'd', 'rock');
    rpsResolveRound(state);
    expect(state.lastResult).toBe('draw');
    expect(state.lastEliminated).toEqual([]);
    rpsAdvance(state, 100);
    expect(state.phase).toBe('choosing');
    expect(state.round).toBe(2);
    expect(state.players.every((p) => p.choice === null)).toBe(true);

    // Paper beats rock: a and d are out
    rpsChoose(state, 'a', 'rock');
    rpsChoose(state, 'b', 'paper');
    rpsChoose(state, 'c', 'paper');
    rpsChoose(state, 'd', 'rock');
    rpsResolveRound(state);
    expect(state.lastResult).toBe('win');
    expect(state.lastEliminated.sort()).toEqual(['a', 'd']);
    rpsAdvance(state, 200);
    expect(state.round).toBe(3);
    // Knocked-out players can no longer choose
    expect(rpsChoose(state, 'a', 'paper')).toBe(false);

    rpsChoose(state, 'b', 'scissors');
    rpsChoose(state, 'c', 'paper');
    rpsResolveRound(state);
    rpsAdvance(state, 300);
    expect(state.phase).toBe('finished');
    expect(state.winnerId).toBe('b');
  });

  it('knocks out whoever runs out of time, and ends without a winner when nobody plays', () => {
    const state = lobbyOf('a', 'b', 'c');
    rpsStart(state, 'a', 0);
    rpsChoose(state, 'a', 'rock');
    rpsChoose(state, 'b', 'rock');
    rpsResolveRound(state);
    expect(state.lastEliminated).toEqual(['c']);
    expect(state.lastResult).toBe('timeout');
    rpsAdvance(state, 0);
    expect(state.phase).toBe('choosing');

    rpsResolveRound(state);
    rpsAdvance(state, 0);
    expect(state.phase).toBe('finished');
    expect(state.winnerId).toBeNull();

    rpsReset(state);
    expect(state.phase).toBe('lobby');
    expect(state.players.map((p) => p.alive)).toEqual([true, true, true]);
  });

  it('gives the win to the last player when the others leave mid-game', () => {
    const state = lobbyOf('a', 'b');
    rpsStart(state, 'a', 0);
    expect(rpsLeave(state, 'b')).toBe(true);
    rpsAdvance(state, 0);
    expect(state.phase).toBe('finished');
    expect(state.winnerId).toBe('a');
  });
});

describe('ladder game', () => {
  it('adds a line per participant and lets results be written per column', () => {
    const state = createLadderState();
    expect(ladderAdd(state, '  초코  ', 's1')).toBe(true);
    expect(ladderAdd(state, '또 나', 's1')).toBe(false);
    expect(ladderAdd(state, '', null)).toBe(false);
    expect(ladderAdd(state, '딸기', null)).toBe(true);
    expect(ladderAdd(state, '아주아주아주아주 긴 이름입니다', null)).toBe(true);
    expect(state.entries.map((e) => e.name)).toEqual(['초코', '딸기', '아주아주아주아주 긴']);
    expect(state.results).toEqual(['', '', '']);

    expect(ladderSetResult(state, 0, '커피 쏘기')).toBe(true);
    expect(ladderSetResult(state, 5, '범위 밖')).toBe(false);
    expect(ladderRemove(state, state.entries[1]!.id)).toBe(true);
    expect(state.entries).toHaveLength(2);
    expect(state.results).toEqual(['커피 쏘기', '']);

    for (let i = 0; i < 20; i += 1) ladderAdd(state, `친구${i}`, null);
    expect(state.entries).toHaveLength(LADDER_MAX_ENTRIES);
  });

  it('never puts two bridges side by side and connects every neighbouring pair', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const columns = 2 + (seed % 7);
      const rungs = generateLadderRungs(columns, seeded(seed));
      expect(rungs).toHaveLength(LADDER_ROWS);
      for (const line of rungs) {
        for (let col = 1; col < line.length; col += 1) {
          expect(line[col] && line[col - 1]).toBeFalsy();
        }
      }
      for (let col = 0; col < columns - 1; col += 1) {
        expect(rungs.some((line) => line[col])).toBe(true);
      }
    }
  });

  it('sends every participant to a different result', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const columns = 2 + (seed % 7);
      const rungs = generateLadderRungs(columns, seeded(seed * 7));
      const ends = Array.from({ length: columns }, (_, i) => traceLadderPath(rungs, i).endColumn);
      expect([...ends].sort((a, b) => a - b)).toEqual(Array.from({ length: columns }, (_, i) => i));
    }
    // A hand-made ladder: one bridge between column 0 and 1 swaps them
    const path = traceLadderPath([[true, false], [false, false]], 0);
    expect(path.endColumn).toBe(1);
    expect(path.points).toEqual([[0, 0], [0, 1], [1, 1], [1, 3]]);
  });

  it('keeps the ladder covered until the reveal, then reveals one participant at a time', () => {
    const state = createLadderState();
    ladderAdd(state, '초코', 's1');
    expect(ladderStart(state, seeded(3))).toBe(false);
    ladderAdd(state, '딸기', 's2');
    ladderAdd(state, '민트', null);
    ladderSetResult(state, 1, '당첨');
    expect(ladderView(state).rungs).toEqual([]);

    expect(ladderStart(state, seeded(3))).toBe(true);
    expect(state.results).toEqual(['통과', '당첨', '통과']);
    expect(ladderAdd(state, '늦은 친구', null)).toBe(false);
    expect(ladderSetResult(state, 0, '바꿔치기')).toBe(false);
    const view = ladderView(state);
    expect(view.paths).toHaveLength(3);
    expect(view.revealed).toBe(0);

    expect(ladderAdvance(state)).toBe(true);
    expect(ladderAdvance(state)).toBe(true);
    expect(ladderAdvance(state)).toBe(false);
    expect(state.phase).toBe('done');
    expect(state.revealed).toBe(3);

    ladderReset(state);
    expect(state.phase).toBe('setup');
    expect(state.entries).toHaveLength(3);
    expect(state.results).toEqual(['', '', '']);
  });
});
