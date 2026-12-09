import { describe, expect, it } from 'vitest';
import {
  createInitialMoleState,
  getArcadeTier,
  stepMoleState,
  whackMoleHole
} from './stressGames';
import {
  createInitialMergeState,
  dropMergePiece,
  MERGE_DANGER_Y,
  MERGE_TIERS,
  setMergeCursor,
  stepMergeState
} from './sweetMerge';

describe('stressGames & sweetMerge — Competitive Depth & Tiers', () => {
  it('computes arcade tier progress and next rank motivation', () => {
    const low = getArcadeTier(800);
    expect(low.label).toBe('브론즈 베베');
    expect(low.pointsToNext).toBe(200);

    const high = getArcadeTier(9500);
    expect(high.label).toBe('로얄 멜로우 퀸');
    expect(high.nextLabel).toBeNull();
  });

  it('triggers immediate gameOver on 3 bomb hits and awards bonus time on strawberry hits', () => {
    const state = createInitialMoleState();
    state.holes[0] = { active: true, kind: 'time', label: '+1.5초🍓', ttl: 1, whackFlash: 0 };
    whackMoleHole(state, 0);
    expect(state.timeLeft).toBeGreaterThan(30);
    expect(state.combo).toBe(1);

    for (let i = 0; i < 3; i += 1) {
      state.holes[i] = { active: true, kind: 'bomb', label: '폭탄조심', ttl: 1, whackFlash: 0 };
      whackMoleHole(state, i);
    }
    expect(state.lives).toBe(0);
    expect(state.gameOver).toBe(true);
  });

  it('ends mole game cleanly when timer runs out', () => {
    const state = createInitialMoleState();
    stepMoleState(state, 31);
    expect(state.gameOver).toBe(true);
  });

  it('merges touching identical desserts and triggers danger-line overflow game over', () => {
    const mergeState = createInitialMergeState();
    setMergeCursor(mergeState, 220);
    expect(dropMergePiece(mergeState)).toBe(true);

    mergeState.bodies = [
      { id: 1, level: 0, x: 200, y: 400, vx: 0, vy: 0, radius: MERGE_TIERS[0]!.radius, age: 1 },
      { id: 2, level: 0, x: 205, y: 400, vx: 0, vy: 0, radius: MERGE_TIERS[0]!.radius, age: 1 }
    ];

    const ev = stepMergeState(mergeState, 0.016);
    expect(ev.merged).toBe(true);
    expect(ev.highestMergedLevel).toBe(1);
    expect(mergeState.bodies).toHaveLength(1);
    expect(mergeState.score).toBeGreaterThanOrEqual(25);

    // Stack settled bodies from floor past danger line so gravity keeps overflow above MERGE_DANGER_Y
    mergeState.bodies = [
      { id: 10, level: 7, x: 230, y: 432, vx: 0, vy: 0, radius: MERGE_TIERS[7]!.radius, age: 2 },
      { id: 11, level: 6, x: 230, y: 302, vx: 0, vy: 0, radius: MERGE_TIERS[6]!.radius, age: 2 },
      { id: 12, level: 5, x: 230, y: 191, vx: 0, vy: 0, radius: MERGE_TIERS[5]!.radius, age: 2 },
      { id: 13, level: 4, x: 230, y: 97, vx: 0, vy: 0, radius: MERGE_TIERS[4]!.radius, age: 2 }
    ];
    expect(mergeState.bodies[3]!.y - mergeState.bodies[3]!.radius).toBeLessThan(MERGE_DANGER_Y);
    for (let i = 0; i < 85; i += 1) {
      stepMergeState(mergeState, 0.03);
    }
    expect(mergeState.gameOver).toBe(true);
  });
});
