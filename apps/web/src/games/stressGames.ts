export type ArcadeGameId = 'shooter' | 'mole' | 'bubble';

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
    id: 'shooter',
    shortName: '별빛 슈팅',
    title: '파스텔 별빛 슈팅',
    emoji: '🚀',
    accent: '#38BDF8',
    description: '몰려오는 야근·버그·피로를 별빛 탄환으로 시원하게 날려버리세요!',
    statusBadge: '🎮 별빛 슈팅 중'
  },
  {
    id: 'mole',
    shortName: '두더지 팡팡',
    title: '스트레스 두더지 팡팡!',
    emoji: '🔨',
    accent: '#F472B6',
    description: '30초 동안 튀어나오는 야근·버그 두더지를 팡팡 두드려 스트레스를 날려보세요!',
    statusBadge: '🔨 두더지 팡팡 중'
  },
  {
    id: 'bubble',
    shortName: '버블 톡톡',
    title: '무한 뽁뽁이 버블 톡톡!',
    emoji: '🫧',
    accent: '#34D399',
    description: '25초 동안 반짝이는 버블을 톡톡 터뜨리는 초고속 힐링 콤보 러시!',
    statusBadge: '🫧 버블 톡톡 중'
  }
];

export type MoleKind = 'normal' | 'golden' | 'bomb';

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
  score: number;
  combo: number;
  maxCombo: number;
  hits: number;
  spawnTimer: number;
  gameOver: boolean;
}

const MOLE_STRESS_WORDS = ['야근', '버그', '회의', '피로', '마감', '잔업'];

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
    score: 0,
    combo: 0,
    maxCombo: 0,
    hits: 0,
    spawnTimer: 0.25,
    gameOver: false
  };
}

export function whackMoleHole(
  state: MoleGameState,
  index: number
): { hitKind: MoleKind | null; pointsDelta: number } {
  if (state.gameOver || index < 0 || index >= state.holes.length) {
    return { hitKind: null, pointsDelta: 0 };
  }
  const hole = state.holes[index]!;
  if (!hole.active) {
    state.combo = 0;
    return { hitKind: null, pointsDelta: 0 };
  }

  const hitKind = hole.kind;
  hole.active = false;
  hole.ttl = 0;
  hole.whackFlash = 0.25;

  if (hitKind === 'bomb') {
    state.combo = 0;
    state.score = Math.max(0, state.score - 120);
    return { hitKind, pointsDelta: -120 };
  }

  state.combo += 1;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  state.hits += 1;
  const base = hitKind === 'golden' ? 320 : 110;
  const mult = 1 + Math.min(1.5, Math.floor(state.combo / 3) * 0.25);
  const delta = Math.round(base * mult);
  state.score += delta;
  return { hitKind, pointsDelta: delta };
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
      const kind: MoleKind = roll < 0.14 ? 'golden' : roll < 0.26 ? 'bomb' : 'normal';
      const label =
        kind === 'golden'
          ? '보너스★'
          : kind === 'bomb'
            ? '폭탄💣'
            : MOLE_STRESS_WORDS[Math.floor(Math.random() * MOLE_STRESS_WORDS.length)]!;
      const elapsedRatio = 1 - state.timeLeft / 30;
      state.holes[pickIdx] = {
        active: true,
        kind,
        label,
        ttl: Math.max(0.65, 1.35 - elapsedRatio * 0.5),
        whackFlash: 0
      };
    }

    const pace = Math.max(0.28, 0.65 - (1 - state.timeLeft / 30) * 0.3);
    state.spawnTimer = pace;
  }
}

export type BubbleTone = 'pink' | 'mint' | 'lavender' | 'butter' | 'star';

export interface BubbleCell {
  id: number;
  lit: boolean;
  tone: BubbleTone;
  popFlash: number;
}

export interface BubbleGameState {
  cells: BubbleCell[];
  timeLeft: number;
  score: number;
  combo: number;
  maxCombo: number;
  poppedCount: number;
  feverTicks: number;
  gameOver: boolean;
}

const BUBBLE_TONES: BubbleTone[] = ['pink', 'mint', 'lavender', 'butter'];

function randomNormalTone(): BubbleTone {
  return BUBBLE_TONES[Math.floor(Math.random() * BUBBLE_TONES.length)]!;
}

function refillLitBubbles(cells: BubbleCell[], desiredLit = 5) {
  let litCount = cells.filter((c) => c.lit).length;
  const unlit = cells.filter((c) => !c.lit);
  while (litCount < desiredLit && unlit.length > 0) {
    const pickPos = Math.floor(Math.random() * unlit.length);
    const chosen = unlit.splice(pickPos, 1)[0]!;
    chosen.lit = true;
    chosen.tone = Math.random() < 0.16 ? 'star' : randomNormalTone();
    litCount += 1;
  }
}

export function createInitialBubbleState(): BubbleGameState {
  const cells: BubbleCell[] = Array.from({ length: 25 }, (_, id) => ({
    id,
    lit: false,
    tone: randomNormalTone(),
    popFlash: 0
  }));
  refillLitBubbles(cells, 6);
  return {
    cells,
    timeLeft: 25,
    score: 0,
    combo: 0,
    maxCombo: 0,
    poppedCount: 0,
    feverTicks: 0,
    gameOver: false
  };
}

export function popBubbleCell(
  state: BubbleGameState,
  index: number
): { popped: boolean; isStar: boolean; pointsDelta: number } {
  if (state.gameOver || index < 0 || index >= state.cells.length) {
    return { popped: false, isStar: false, pointsDelta: 0 };
  }
  const cell = state.cells[index]!;
  if (!cell.lit) {
    state.combo = 0;
    return { popped: false, isStar: false, pointsDelta: 0 };
  }

  const isStar = cell.tone === 'star';
  cell.lit = false;
  cell.popFlash = 0.25;
  state.combo += 1;
  state.maxCombo = Math.max(state.maxCombo, state.combo);

  let cleared = 1;
  if (isStar) {
    state.feverTicks = 4;
    const rowStart = Math.floor(index / 5) * 5;
    for (let i = rowStart; i < rowStart + 5; i += 1) {
      if (state.cells[i]?.lit) {
        state.cells[i]!.lit = false;
        state.cells[i]!.popFlash = 0.28;
        cleared += 1;
      }
    }
  }

  state.poppedCount += cleared;
  const comboBoost = 1 + Math.min(2, state.combo * 0.08);
  const feverBoost = state.feverTicks > 0 ? 1.5 : 1;
  const delta = Math.round((isStar ? 220 : 80) * cleared * comboBoost * feverBoost);
  state.score += delta;

  refillLitBubbles(state.cells, 6);
  return { popped: true, isStar, pointsDelta: delta };
}

export function stepBubbleState(state: BubbleGameState, dt: number): void {
  if (state.gameOver) return;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.feverTicks > 0) {
    state.feverTicks = Math.max(0, state.feverTicks - dt);
  }
  for (const c of state.cells) {
    if (c.popFlash > 0) c.popFlash = Math.max(0, c.popFlash - dt);
  }
  if (state.timeLeft <= 0) {
    state.gameOver = true;
  }
}
