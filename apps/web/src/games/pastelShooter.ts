export const GAME_WIDTH = 460;
export const GAME_HEIGHT = 520;

export type EnemyKind = 'slime' | 'cloud' | 'boss';
export type PowerUpKind = 'multishot' | 'fever' | 'heal';

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

export interface EnemyBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

export interface Enemy {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  kind: EnemyKind;
  label: string;
  points: number;
  fireTimer?: number;
}

export interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: PowerUpKind;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

export interface ShooterState {
  playerX: number;
  playerY: number;
  hp: number;
  maxHp: number;
  score: number;
  combo: number;
  maxCombo: number;
  enemiesDefeated: number;
  wave: number;
  feverGauge: number;
  feverTimer: number;
  multiShotTimer: number;
  fireCooldown: number;
  spawnTimer: number;
  invincibleTimer: number;
  shakeTimer: number;
  nextEnemyId: number;
  gameOver: boolean;
  bullets: Bullet[];
  enemyBullets: EnemyBullet[];
  enemies: Enemy[];
  powerUps: PowerUp[];
  particles: Particle[];
}

export interface StepInput {
  dt: number;
  moveX: number; // -1..1
  moveY: number; // -1..1
  pointerX?: number | null;
  pointerY?: number | null;
  firing: boolean;
}

export interface StepEvents {
  shotFired: boolean;
  enemyHit: boolean;
  enemyDefeated: boolean;
  feverActivated: boolean;
  powerUpCollected: boolean;
  playerDamaged: boolean;
}

const LIFESTYLE_TEMPTATIONS = ['야식', '늦잠', '지각', '충동구매', '칼로리', '월요병'];
const BOSS_TITLES = ['👑 야식 대왕', '👑 월요병 킹', '👑 지름신 여왕'];

export function computeHitScore(basePoints: number, combo: number, isFever: boolean): number {
  const comboMultiplier = 1 + Math.min(2, Math.floor(combo / 3) * 0.25);
  const feverMultiplier = isFever ? 2 : 1;
  return Math.round(basePoints * comboMultiplier * feverMultiplier);
}

export function createInitialShooterState(): ShooterState {
  return {
    playerX: GAME_WIDTH / 2,
    playerY: GAME_HEIGHT - 64,
    hp: 3,
    maxHp: 3,
    score: 0,
    combo: 0,
    maxCombo: 0,
    enemiesDefeated: 0,
    wave: 1,
    feverGauge: 0,
    feverTimer: 0,
    multiShotTimer: 0,
    fireCooldown: 0,
    spawnTimer: 0.35,
    invincibleTimer: 0,
    shakeTimer: 0,
    nextEnemyId: 1,
    gameOver: false,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    powerUps: [],
    particles: []
  };
}

function spawnEnemyForWave(state: ShooterState): Enemy {
  const id = state.nextEnemyId++;
  const roll = (id * 37) % 10;
  const kind: EnemyKind = id % 10 === 0 ? 'boss' : roll >= 5 ? 'cloud' : 'slime';
  const radius = kind === 'boss' ? 30 : kind === 'cloud' ? 21 : 18;
  const baseHp = kind === 'boss' ? 7 + state.wave * 2 : kind === 'cloud' ? 2 : 1;
  const x = 36 + ((id * 97) % (GAME_WIDTH - 72));
  const speedBoost = Math.min(115, state.wave * 11);
  const vy = (kind === 'boss' ? 42 : kind === 'cloud' ? 72 : 95) + speedBoost;
  const vx = kind === 'cloud' ? (id % 2 === 0 ? 48 : -48) : kind === 'boss' ? 32 : 0;

  return {
    id,
    x,
    y: -radius,
    vx,
    vy,
    radius,
    hp: baseHp,
    maxHp: baseHp,
    kind,
    label:
      kind === 'boss'
        ? BOSS_TITLES[state.wave % BOSS_TITLES.length]!
        : LIFESTYLE_TEMPTATIONS[id % LIFESTYLE_TEMPTATIONS.length]!,
    points: kind === 'boss' ? 450 : kind === 'cloud' ? 160 : 110,
    fireTimer: kind === 'boss' ? 1.15 : kind === 'cloud' ? 1.65 : 99
  };
}

export function stepShooterState(state: ShooterState, input: StepInput): StepEvents {
  const events: StepEvents = {
    shotFired: false,
    enemyHit: false,
    enemyDefeated: false,
    feverActivated: false,
    powerUpCollected: false,
    playerDamaged: false
  };

  if (state.gameOver) return events;

  const dt = Math.min(0.05, Math.max(0, input.dt));

  // Timers
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  state.feverTimer = Math.max(0, state.feverTimer - dt);
  state.multiShotTimer = Math.max(0, state.multiShotTimer - dt);
  state.invincibleTimer = Math.max(0, state.invincibleTimer - dt);
  state.shakeTimer = Math.max(0, state.shakeTimer - dt);

  // Move player
  const speed = 290;
  if (typeof input.pointerX === 'number' && typeof input.pointerY === 'number') {
    state.playerX += (input.pointerX - state.playerX) * Math.min(1, dt * 14);
    state.playerY += (input.pointerY - state.playerY) * Math.min(1, dt * 14);
  } else {
    state.playerX += input.moveX * speed * dt;
    state.playerY += input.moveY * speed * dt;
  }
  state.playerX = Math.max(24, Math.min(GAME_WIDTH - 24, state.playerX));
  state.playerY = Math.max(40, Math.min(GAME_HEIGHT - 28, state.playerY));

  const isFever = state.feverTimer > 0;

  // Shooting
  if (input.firing && state.fireCooldown <= 0) {
    events.shotFired = true;
    state.fireCooldown = isFever ? 0.09 : 0.16;
    const isMulti = isFever || state.multiShotTimer > 0;
    state.bullets.push({
      x: state.playerX,
      y: state.playerY - 18,
      vx: 0,
      vy: -470,
      color: isFever ? '#FFE082' : '#FF85A9'
    });
    if (isMulti) {
      state.bullets.push(
        { x: state.playerX - 10, y: state.playerY - 12, vx: -85, vy: -450, color: '#9BE3C8' },
        { x: state.playerX + 10, y: state.playerY - 12, vx: 85, vy: -450, color: '#C9B6F2' }
      );
    }
  }

  // Spawn enemies
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.enemies.push(spawnEnemyForWave(state));
    state.spawnTimer = Math.max(0.32, 1.05 - state.wave * 0.07);
  }

  // Update bullets
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  state.bullets = state.bullets.filter(
    (b) => b.y > -20 && b.y < GAME_HEIGHT + 20 && b.x > -20 && b.x < GAME_WIDTH + 20
  );

  // Update enemies & collisions
  const survivingEnemies: Enemy[] = [];
  for (const enemy of state.enemies) {
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.x < enemy.radius || enemy.x > GAME_WIDTH - enemy.radius) {
      enemy.vx *= -1;
      enemy.x = Math.max(enemy.radius, Math.min(GAME_WIDTH - enemy.radius, enemy.x));
    }

    // Bullet hits
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      if (!bullet) continue;
      if (Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y) <= enemy.radius + 7) {
        state.bullets.splice(i, 1);
        enemy.hp -= 1;
        events.enemyHit = true;
        if (enemy.hp <= 0) break;
      }
    }

    if (enemy.hp <= 0) {
      events.enemyDefeated = true;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.enemiesDefeated += 1;
      state.wave = 1 + Math.floor(state.enemiesDefeated / 12);
      state.score += computeHitScore(enemy.points, state.combo, isFever);
      state.shakeTimer = Math.max(state.shakeTimer, enemy.kind === 'boss' ? 0.25 : 0.08);

      if (!isFever) {
        state.feverGauge = Math.min(100, state.feverGauge + (enemy.kind === 'boss' ? 35 : 14));
        if (state.feverGauge >= 100) {
          state.feverGauge = 0;
          state.feverTimer = 6;
          events.feverActivated = true;
        }
      }

      // Burst particles
      for (let p = 0; p < 6; p += 1) {
        const angle = (Math.PI * 2 * p) / 6;
        state.particles.push({
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(angle) * 90,
          vy: Math.sin(angle) * 90,
          color: p % 2 === 0 ? '#FF9EBB' : '#FFE59E',
          life: 0.45
        });
      }

      // Enemies shoot projectiles to create genuine dodging tension
      if (enemy.fireTimer !== undefined && enemy.y > 24 && enemy.y < GAME_HEIGHT - 120) {
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0) {
          if (enemy.kind === 'boss') {
            enemy.fireTimer = Math.max(0.95, 1.5 - state.wave * 0.08);
            state.enemyBullets.push(
              { x: enemy.x, y: enemy.y + enemy.radius, vx: -65, vy: 215, color: '#A855F7' },
              { x: enemy.x, y: enemy.y + enemy.radius, vx: 0, vy: 235, color: '#FB7185' },
              { x: enemy.x, y: enemy.y + enemy.radius, vx: 65, vy: 215, color: '#A855F7' }
            );
          } else if (enemy.kind === 'cloud') {
            enemy.fireTimer = 2.0;
            const dx = state.playerX - enemy.x;
            const dy = Math.max(40, state.playerY - enemy.y);
            const norm = Math.hypot(dx, dy);
            state.enemyBullets.push({
              x: enemy.x,
              y: enemy.y + enemy.radius,
              vx: (dx / norm) * 185,
              vy: (dy / norm) * 185,
              color: '#F43F5E'
            });
          }
        }
      }

      // Drop rare power-up (heal only at reduced drop frequency so runs maintain real stakes)
      if (enemy.id % 6 === 0) {
        const dropRoll = (enemy.id / 6) % 4;
        const kind: PowerUpKind =
          dropRoll === 0 && state.hp < state.maxHp ? 'heal' : dropRoll === 2 ? 'fever' : 'multishot';
        state.powerUps.push({
          x: enemy.x,
          y: enemy.y,
          vy: 120,
          kind
        });
      }
      continue;
    }

    // Player collision
    if (
      state.invincibleTimer <= 0 &&
      Math.hypot(enemy.x - state.playerX, enemy.y - state.playerY) <= enemy.radius + 12
    ) {
      state.hp = Math.max(0, state.hp - 1);
      state.combo = 0;
      state.invincibleTimer = 1.05;
      state.shakeTimer = 0.28;
      events.playerDamaged = true;
      if (state.hp <= 0) {
        state.gameOver = true;
      }
      continue;
    }

    if (enemy.y < GAME_HEIGHT + enemy.radius + 8) {
      survivingEnemies.push(enemy);
    } else {
      // Missing an enemy breaks defense: Lose 1 HP + combo!
      state.combo = 0;
      if (state.invincibleTimer <= 0) {
        state.hp = Math.max(0, state.hp - 1);
        state.invincibleTimer = 0.7;
        state.shakeTimer = 0.22;
        events.playerDamaged = true;
        if (state.hp <= 0) {
          state.gameOver = true;
        }
      }
    }
  }
  state.enemies = survivingEnemies;

  // Update enemy bullets & fair dodge hitbox (11px)
  const nextEnemyBullets: EnemyBullet[] = [];
  for (const eb of state.enemyBullets) {
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    if (
      state.invincibleTimer <= 0 &&
      Math.hypot(eb.x - state.playerX, eb.y - state.playerY) <= 11
    ) {
      state.hp = Math.max(0, state.hp - 1);
      state.combo = 0;
      state.invincibleTimer = 1.05;
      state.shakeTimer = 0.28;
      events.playerDamaged = true;
      if (state.hp <= 0) {
        state.gameOver = true;
      }
      continue;
    }
    if (eb.y < GAME_HEIGHT + 20 && eb.x > -20 && eb.x < GAME_WIDTH + 20) {
      nextEnemyBullets.push(eb);
    }
  }
  state.enemyBullets = nextEnemyBullets;

  // Update power-ups
  const nextPowerUps: PowerUp[] = [];
  for (const pu of state.powerUps) {
    pu.y += pu.vy * dt;
    if (Math.hypot(pu.x - state.playerX, pu.y - state.playerY) <= 24) {
      events.powerUpCollected = true;
      if (pu.kind === 'multishot') {
        state.multiShotTimer = 8;
      } else if (pu.kind === 'fever') {
        state.feverTimer = 6;
        events.feverActivated = true;
      } else if (pu.kind === 'heal') {
        state.hp = Math.min(state.maxHp, state.hp + 1);
      }
      continue;
    }
    if (pu.y < GAME_HEIGHT + 20) nextPowerUps.push(pu);
  }
  state.powerUps = nextPowerUps;

  // Update particles
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  return events;
}
