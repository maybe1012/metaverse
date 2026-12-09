export type ArcadeGameId = 'merge' | 'shooter' | 'mole';

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  shortName: string;
  title: string;
  emoji: string;
  accent: string;
  description: string;
  statusBadge: string;
}

export const ARCADE_GAMES: ArcadeGameMeta[] = [
  {
    id: 'merge',
    shortName: '스위트 머지',
    title: '딸기 스위트 머지',
    emoji: '🍓',
    accent: '#F472B6',
    description: '같은 디저트를 통통 합쳐 로얄 티아라(👑)에 도전하세요! 선을 넘기면 게임 오버!',
    statusBadge: '🍓 스위트 머지 중'
  },
  {
    id: 'shooter',
    shortName: '매직 슈팅',
    title: '💖 매직 하트 슈팅',
    emoji: '💖',
    accent: '#38BDF8',
    description: '야식·늦잠 유혹몬과 탄막을 피해 하트 빔으로 명예의 전당을 노리세요!',
    statusBadge: '💖 매직 슈팅 중'
  },
  {
    id: 'mole',
    shortName: '럭키 팡팡',
    title: '🎀 스피드 럭키 팡팡!',
    emoji: '🎀',
    accent: '#34D399',
    description: '30초 안에 유혹몬과 다이아만 빠르게 터치! 💣폭탄 3번 건드리면 즉시 탈락!',
    statusBadge: '🎀 럭키 팡팡 중'
  }
];

export interface ArcadeTierInfo {
  label: string;
  emoji: string;
  color: string;
  nextLabel: string | null;
  pointsToNext: number;
}

const TIER_LADDER = [
  { threshold: 0, label: '브론즈 베베', emoji: '🌱', color: '#94A3B8' },
  { threshold: 1000, label: '실버 리본', emoji: '🎀', color: '#38BDF8' },
  { threshold: 2500, label: '골드 스위트', emoji: '💖', color: '#F472B6' },
  { threshold: 5000, label: '다이아 프린세스', emoji: '💎', color: '#A855F7' },
  { threshold: 9000, label: '로얄 멜로우 퀸', emoji: '👑', color: '#F59E0B' }
];

export function getArcadeTier(score: number): ArcadeTierInfo {
  let current = TIER_LADDER[0]!;
  let next: (typeof TIER_LADDER)[number] | null = null;
  for (let i = 0; i < TIER_LADDER.length; i += 1) {
    if (score >= TIER_LADDER[i]!.threshold) {
      current = TIER_LADDER[i]!;
      next = TIER_LADDER[i + 1] ?? null;
    }
  }
  return {
    label: current.label,
    emoji: current.emoji,
    color: current.color,
    nextLabel: next ? `${next.emoji} ${next.label}` : null,
    pointsToNext: next ? Math.max(0, next.threshold - score) : 0
  };
}

export type MoleKind = 'normal' | 'golden' | 'time' | 'bomb';

export interface MoleHoleState {
  active: boolean;
  kind: MoleKind;
  label: string;
  ttl: number;
  whackFlash: number;
}

export interface MoleGameState {
  holes: MoleHoleState[];
  timeLeft: number;
  lives: number;
  score: number;
  combo: number;
  maxCombo: number;
  hits: number;
  spawnTimer: number;
  gameOver: boolean;
}

const CUTE_TARGETS = ['야식🍔', '알람⏰', '충동🛍️', '월요병🌀', '지각🏃', '다크🐻'];

export function createInitialMoleState(): MoleGameState {
  return {
    holes: Array.from({ length: 9 }, () => ({
      active: false,
      kind: 'normal',
      label: '',
      ttl: 0,
      whackFlash: 0
    })),
    timeLeft: 30,
    lives: 3,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hits: 0,
    spawnTimer: 0.2,
    gameOver: false
  };
}

export function whackMoleHole(
  state: MoleGameState,
  index: number
): { hitKind: MoleKind | null; missed: boolean; pointsDelta: number } {
  if (state.gameOver || index < 0 || index >= state.holes.length) {
    return { hitKind: null, missed: false, pointsDelta: 0 };
  }
  const hole = state.holes[index]!;
  if (!hole.active) {
    state.combo = 0;
    state.timeLeft = Math.max(0, state.timeLeft - 0.4);
    return { hitKind: null, missed: true, pointsDelta: 0 };
  }

  const hitKind = hole.kind;
  hole.active = false;
  hole.ttl = 0;
  hole.whackFlash = 0.24;

  if (hitKind === 'bomb') {
    state.combo = 0;
    state.lives = Math.max(0, state.lives - 1);
    state.score = Math.max(0, state.score - 150);
    if (state.lives <= 0) {
      state.gameOver = true;
      for (const h of state.holes) h.active = false;
    }
    return { hitKind, missed: false, pointsDelta: -150 };
  }

  state.combo += 1;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  state.hits += 1;
  if (hitKind === 'time') {
    state.timeLeft = Math.min(35, state.timeLeft + 1.5);
  }
  const base = hitKind === 'golden' ? 360 : hitKind === 'time' ? 200 : 120;
  const mult = 1 + Math.min(1.8, Math.floor(state.combo / 3) * 0.3);
  const delta = Math.round(base * mult);
  state.score += delta;
  return { hitKind, missed: false, pointsDelta: delta };
}

export function stepMoleState(state: MoleGameState, dt: number): void {
  if (state.gameOver) return;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft <= 0) {
    state.gameOver = true;
    for (const h of state.holes) h.active = false;
    return;
  }

  for (const h of state.holes) {
    if (h.whackFlash > 0) h.whackFlash = Math.max(0, h.whackFlash - dt);
    if (h.active) {
      h.ttl -= dt;
      if (h.ttl <= 0) {
        h.active = false;
      }
    }
  }

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    const emptyIndices = state.holes
      .map((h, i) => (h.active ? -1 : i))
      .filter((i) => i >= 0);

    if (emptyIndices.length > 0) {
      const pickIdx = emptyIndices[Math.floor(Math.random() * emptyIndices.length)]!;
      const roll = Math.random();
      const kind: MoleKind =
        roll < 0.14 ? 'golden' : roll < 0.24 ? 'time' : roll < 0.38 ? 'bomb' : 'normal';
      const label =
        kind === 'golden'
          ? '다이아💎'
          : kind === 'time'
            ? '+1.5초🍓'
            : kind === 'bomb'
              ? '폭탄조심'
              : CUTE_TARGETS[Math.floor(Math.random() * CUTE_TARGETS.length)]!;
      const elapsedRatio = 1 - state.timeLeft / 30;
      state.holes[pickIdx] = {
        active: true,
        kind,
        label,
        ttl: Math.max(0.58, 1.25 - elapsedRatio * 0.5),
        whackFlash: 0
      };
    }

    const pace = Math.max(0.24, 0.58 - (1 - state.timeLeft / 30) * 0.28);
    state.spawnTimer = pace;
  }
}
