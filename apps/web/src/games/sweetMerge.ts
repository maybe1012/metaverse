import { GAME_HEIGHT, GAME_WIDTH } from './pastelShooter';

export interface MergeTier {
  level: number;
  name: string;
  emoji: string;
  radius: number;
  color: string;
  rim: string;
  points: number;
}

export const MERGE_TIERS: MergeTier[] = [
  { level: 0, name: '체리', emoji: '🍒', radius: 17, color: '#FDA4AF', rim: '#FB7185', points: 10 },
  { level: 1, name: '딸기', emoji: '🍓', radius: 23, color: '#FF9EBB', rim: '#F43F5E', points: 25 },
  { level: 2, name: '탕후루', emoji: '🍡', radius: 29, color: '#FCA5A5', rim: '#EF4444', points: 55 },
  { level: 3, name: '마카롱', emoji: '🧁', radius: 36, color: '#FDE68A', rim: '#F59E0B', points: 100 },
  { level: 4, name: '도넛', emoji: '🍩', radius: 43, color: '#FDBA74', rim: '#EA580C', points: 170 },
  { level: 5, name: '크로플', emoji: '🥐', radius: 51, color: '#E9D5FF', rim: '#A855F7', points: 270 },
  { level: 6, name: '케이크', emoji: '🍰', radius: 60, color: '#BAE6FD', rim: '#0284C7', points: 420 },
  { level: 7, name: '홀케이크', emoji: '🎂', radius: 70, color: '#FBCFE8', rim: '#EC4899', points: 680 },
  { level: 8, name: '로얄티아라', emoji: '👑', radius: 82, color: '#FEF08A', rim: '#D97706', points: 1200 }
];

export const MERGE_WALL_LEFT = 22;
export const MERGE_WALL_RIGHT = GAME_WIDTH - 22;
export const MERGE_FLOOR_Y = GAME_HEIGHT - 18;
export const MERGE_DANGER_Y = 86;
export const MERGE_SPAWN_Y = 48;

export interface MergeBody {
  id: number;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
}

export interface MergeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

export interface SweetMergeState {
  bodies: MergeBody[];
  particles: MergeParticle[];
  nextBodyId: number;
  currentLevel: number;
  nextLevel: number;
  cursorX: number;
  dropCooldown: number;
  score: number;
  combo: number;
  maxCombo: number;
  chainTimer: number;
  merges: number;
  highestLevel: number;
  dangerTimer: number;
  gameOver: boolean;
}

function randomSpawnLevel(): number {
  const r = Math.random();
  if (r < 0.36) return 0;
  if (r < 0.66) return 1;
  if (r < 0.88) return 2;
  return 3;
}

export function createInitialMergeState(): SweetMergeState {
  return {
    bodies: [],
    particles: [],
    nextBodyId: 1,
    currentLevel: 0,
    nextLevel: 1,
    cursorX: GAME_WIDTH / 2,
    dropCooldown: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    chainTimer: 0,
    merges: 0,
    highestLevel: 0,
    dangerTimer: 0,
    gameOver: false
  };
}

export function setMergeCursor(state: SweetMergeState, x: number): void {
  const tier = MERGE_TIERS[state.currentLevel] ?? MERGE_TIERS[0]!;
  const minX = MERGE_WALL_LEFT + tier.radius + 2;
  const maxX = MERGE_WALL_RIGHT - tier.radius - 2;
  state.cursorX = Math.max(minX, Math.min(maxX, x));
}

export function dropMergePiece(state: SweetMergeState): boolean {
  if (state.gameOver || state.dropCooldown > 0) return false;
  const tier = MERGE_TIERS[state.currentLevel] ?? MERGE_TIERS[0]!;
  const minX = MERGE_WALL_LEFT + tier.radius + 2;
  const maxX = MERGE_WALL_RIGHT - tier.radius - 2;
  const clampedX = Math.max(minX, Math.min(maxX, state.cursorX));

  state.bodies.push({
    id: state.nextBodyId++,
    level: tier.level,
    x: clampedX,
    y: MERGE_SPAWN_Y,
    vx: 0,
    vy: 60,
    radius: tier.radius,
    age: 0
  });
  state.currentLevel = state.nextLevel;
  state.nextLevel = randomSpawnLevel();
  state.dropCooldown = 0.42;
  return true;
}

export interface MergeStepEvents {
  merged: boolean;
  highestMergedLevel: number;
  comboCount: number;
}

export function stepMergeState(state: SweetMergeState, dtRaw: number): MergeStepEvents {
  const events: MergeStepEvents = { merged: false, highestMergedLevel: 0, comboCount: 0 };
  if (state.gameOver) return events;

  const dt = Math.min(0.035, Math.max(0, dtRaw));
  state.dropCooldown = Math.max(0, state.dropCooldown - dt);
  if (state.chainTimer > 0) {
    state.chainTimer = Math.max(0, state.chainTimer - dt);
    if (state.chainTimer === 0) state.combo = 0;
  }

  const gravity = 820;
  const substeps = 2;
  const subDt = dt / substeps;

  for (let step = 0; step < substeps; step += 1) {
    for (const b of state.bodies) {
      b.age += subDt;
      b.vy += gravity * subDt;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.vx *= 0.992;

      if (b.x - b.radius < MERGE_WALL_LEFT) {
        b.x = MERGE_WALL_LEFT + b.radius;
        b.vx = Math.abs(b.vx) * 0.45;
      } else if (b.x + b.radius > MERGE_WALL_RIGHT) {
        b.x = MERGE_WALL_RIGHT - b.radius;
        b.vx = -Math.abs(b.vx) * 0.45;
      }
      if (b.y + b.radius > MERGE_FLOOR_Y) {
        b.y = MERGE_FLOOR_Y - b.radius;
        b.vy = -Math.abs(b.vy) * 0.22;
        if (Math.abs(b.vy) < 12) b.vy = 0;
        b.vx *= 0.92;
      }
    }

    // Circle-circle resolution + same-level merge detection
    const mergedIds = new Set<number>();
    const spawned: MergeBody[] = [];

    for (let i = 0; i < state.bodies.length; i += 1) {
      const a = state.bodies[i]!;
      if (mergedIds.has(a.id)) continue;

      for (let j = i + 1; j < state.bodies.length; j += 1) {
        const b = state.bodies[j]!;
        if (mergedIds.has(b.id)) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;

        if (dist < minDist) {
          if (a.level === b.level && a.level < MERGE_TIERS.length - 1) {
            mergedIds.add(a.id);
            mergedIds.add(b.id);
            const nextLvl = a.level + 1;
            const nextTier = MERGE_TIERS[nextLvl]!;
            const mx = Math.max(
              MERGE_WALL_LEFT + nextTier.radius,
              Math.min(MERGE_WALL_RIGHT - nextTier.radius, (a.x + b.x) / 2)
            );
            const my = Math.min(MERGE_FLOOR_Y - nextTier.radius, (a.y + b.y) / 2);

            spawned.push({
              id: state.nextBodyId++,
              level: nextLvl,
              x: mx,
              y: my,
              vx: (a.vx + b.vx) * 0.25,
              vy: -95,
              radius: nextTier.radius,
              age: 0.4
            });

            state.combo += 1;
            state.maxCombo = Math.max(state.maxCombo, state.combo);
            state.chainTimer = 1.35;
            state.merges += 1;
            state.highestLevel = Math.max(state.highestLevel, nextLvl);
            const bonusMult = 1 + Math.min(2, (state.combo - 1) * 0.35);
            state.score += Math.round(nextTier.points * bonusMult);

            events.merged = true;
            events.highestMergedLevel = Math.max(events.highestMergedLevel, nextLvl);
            events.comboCount = state.combo;

            for (let p = 0; p < 8; p += 1) {
              const ang = (Math.PI * 2 * p) / 8;
              state.particles.push({
                x: mx,
                y: my,
                vx: Math.cos(ang) * 115,
                vy: Math.sin(ang) * 115,
                color: p % 2 === 0 ? nextTier.rim : '#FFE082',
                life: 0.45
              });
            }
            break;
          }

          // Separate overlapping distinct tiers
          const nx = dist > 0.001 ? dx / dist : 0;
          const ny = dist > 0.001 ? dy / dist : 1;
          const overlap = minDist - dist;
          const totalMass = a.radius + b.radius;
          const ratioA = b.radius / totalMass;
          const ratioB = a.radius / totalMass;

          a.x -= nx * overlap * ratioA;
          a.y -= ny * overlap * ratioA;
          b.x += nx * overlap * ratioB;
          b.y += ny * overlap * ratioB;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const impulse = -(1.18 * velAlongNormal) * 0.5;
            a.vx -= impulse * nx * ratioA;
            a.vy -= impulse * ny * ratioA;
            b.vx += impulse * nx * ratioB;
            b.vy += impulse * ny * ratioB;
          }
        }
      }
    }

    if (mergedIds.size > 0) {
      state.bodies = state.bodies.filter((b) => !mergedIds.has(b.id)).concat(spawned);
    }
  }

  // Danger line check for settled fruits overflowing the box
  const hasOverflow = state.bodies.some((b) => b.age > 0.9 && b.y - b.radius < MERGE_DANGER_Y);
  if (hasOverflow) {
    state.dangerTimer += dt;
    if (state.dangerTimer >= 2.2) {
      state.gameOver = true;
    }
  } else {
    state.dangerTimer = Math.max(0, state.dangerTimer - dt * 1.5);
  }

  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  return events;
}
