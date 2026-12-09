import { describe, expect, it } from 'vitest';
import {
  createInitialBubbleState,
  createInitialMoleState,
  popBubbleCell,
  stepBubbleState,
  stepMoleState,
  whackMoleHole
} from './stressGames';

describe('stressGames — Mole Smash & Bubble Rush', () => {
  it('awards combo points for hitting an active mole and penalizes bomb hits safely', () => {
    const state = createInitialMoleState();
    state.holes[2] = { active: true, kind: 'golden', label: '보너스★', ttl: 1, whackFlash: 0 };
    const hitRes = whackMoleHole(state, 2);
    expect(hitRes.hitKind).toBe('golden');
    expect(hitRes.pointsDelta).toBeGreaterThanOrEqual(320);
    expect(state.combo).toBe(1);
    expect(state.hits).toBe(1);

    state.holes[4] = { active: true, kind: 'bomb', label: '폭탄💣', ttl: 1, whackFlash: 0 };
    const bombRes = whackMoleHole(state, 4);
    expect(bombRes.hitKind).toBe('bomb');
    expect(state.combo).toBe(0);
    expect(state.score).toBeGreaterThanOrEqual(0);
  });

  it('ends mole game cleanly when timer reaches 0', () => {
    const state = createInitialMoleState();
    stepMoleState(state, 31);
    expect(state.gameOver).toBe(true);
    expect(state.timeLeft).toBe(0);
  });

  it('pops lit bubbles, refills board, and ends when bubble rush timer hits 0', () => {
    const state = createInitialBubbleState();
    const litIdx = state.cells.findIndex((c) => c.lit);
    expect(litIdx).toBeGreaterThanOrEqual(0);

    const res = popBubbleCell(state, litIdx);
    expect(res.popped).toBe(true);
    expect(res.pointsDelta).toBeGreaterThan(0);
    expect(state.poppedCount).toBeGreaterThanOrEqual(1);
    expect(state.cells.filter((c) => c.lit).length).toBeGreaterThanOrEqual(5);

    stepBubbleState(state, 26);
    expect(state.gameOver).toBe(true);
  });
});
