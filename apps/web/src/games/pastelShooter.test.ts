import { describe, expect, it } from 'vitest';
import {
  computeHitScore,
  createInitialShooterState,
  stepShooterState
} from './pastelShooter';

describe('pastelShooter engine', () => {
  it('computes combo and fever score multipliers accurately', () => {
    expect(computeHitScore(100, 1, false)).toBe(100);
    expect(computeHitScore(100, 6, false)).toBe(150);
    expect(computeHitScore(100, 6, true)).toBe(300);
  });

  it('defeats enemies with bullets and increments combo and score', () => {
    const state = createInitialShooterState();
    state.enemies.push({
      id: 2,
      x: state.playerX,
      y: state.playerY - 120,
      vx: 0,
      vy: 10,
      radius: 17,
      hp: 1,
      maxHp: 1,
      kind: 'slime',
      label: '버그',
      points: 100
    });

    // Fire shot
    const fireEvents = stepShooterState(state, {
      dt: 0.016,
      moveX: 0,
      moveY: 0,
      firing: true
    });
    expect(fireEvents.shotFired).toBe(true);

    // Advance until bullet hits enemy
    let defeated = false;
    for (let i = 0; i < 15; i += 1) {
      const ev = stepShooterState(state, {
        dt: 0.016,
        moveX: 0,
        moveY: 0,
        firing: false
      });
      if (ev.enemyDefeated) {
        defeated = true;
        break;
      }
    }

    expect(defeated).toBe(true);
    expect(state.enemiesDefeated).toBe(1);
    expect(state.combo).toBe(1);
    expect(state.score).toBeGreaterThanOrEqual(100);
  });

  it('triggers gameOver when HP drops to zero on collision', () => {
    const state = createInitialShooterState();
    state.hp = 1;
    state.enemies.push({
      id: 3,
      x: state.playerX,
      y: state.playerY,
      vx: 0,
      vy: 0,
      radius: 20,
      hp: 2,
      maxHp: 2,
      kind: 'cloud',
      label: '야근',
      points: 140
    });

    const ev = stepShooterState(state, { dt: 0.016, moveX: 0, moveY: 0, firing: false });
    expect(ev.playerDamaged).toBe(true);
    expect(state.hp).toBe(0);
    expect(state.gameOver).toBe(true);
  });

  it('damages player when enemies escape defense line or enemy bullets hit', () => {
    const state = createInitialShooterState();
    state.hp = 2;
    state.enemies.push({
      id: 4,
      x: 50,
      y: 600,
      vx: 0,
      vy: 100,
      radius: 17,
      hp: 1,
      maxHp: 1,
      kind: 'slime',
      label: '야식',
      points: 110
    });

    const escapeEv = stepShooterState(state, { dt: 0.016, moveX: 0, moveY: 0, firing: false });
    expect(escapeEv.playerDamaged).toBe(true);
    expect(state.hp).toBe(1);

    state.invincibleTimer = 0;
    state.enemyBullets.push({
      x: state.playerX,
      y: state.playerY,
      vx: 0,
      vy: 100,
      color: '#F43F5E'
    });
    const bulletEv = stepShooterState(state, { dt: 0.016, moveX: 0, moveY: 0, firing: false });
    expect(bulletEv.playerDamaged).toBe(true);
    expect(state.hp).toBe(0);
    expect(state.gameOver).toBe(true);
  });
});
