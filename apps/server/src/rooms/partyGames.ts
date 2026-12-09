/**
 * Rules of the two party games played together in the arcade: a rock-paper-scissors
 * knockout and a ladder game. Pure functions over plain state objects, so the rules can be
 * tested without a room, timers or a network.
 */

// ───────────────────────── Rock · Paper · Scissors knockout ─────────────────────────

export type RpsChoice = 'rock' | 'paper' | 'scissors';
export type RpsPhase = 'lobby' | 'choosing' | 'reveal' | 'finished';
export type RpsRoundResult = 'win' | 'draw' | 'timeout';

export interface RpsPlayer {
  id: string;
  nickname: string;
  alive: boolean;
  choice: RpsChoice | null;
}

export interface RpsState {
  phase: RpsPhase;
  round: number;
  players: RpsPlayer[];
  /** Epoch ms when the current choosing phase ends. */
  deadline: number;
  winnerId: string | null;
  lastResult: RpsRoundResult | null;
  /** Players knocked out by the round that was just revealed. */
  lastEliminated: string[];
}

export const RPS_MAX_PLAYERS = 16;
export const RPS_CHOOSE_MS = 10_000;
export const RPS_REVEAL_MS = 4_000;

const RPS_CHOICES: RpsChoice[] = ['rock', 'paper', 'scissors'];
const RPS_BEATS: Record<RpsChoice, RpsChoice> = {
  rock: 'scissors',
  scissors: 'paper',
  paper: 'rock'
};

export function createRpsState(): RpsState {
  return {
    phase: 'lobby',
    round: 0,
    players: [],
    deadline: 0,
    winnerId: null,
    lastResult: null,
    lastEliminated: []
  };
}

export function isRpsChoice(value: unknown): value is RpsChoice {
  return typeof value === 'string' && (RPS_CHOICES as string[]).includes(value);
}

const alivePlayers = (state: RpsState) => state.players.filter((p) => p.alive);

/** Joining is only possible while waiting in the lobby. */
export function rpsJoin(state: RpsState, id: string, nickname: string): boolean {
  if (state.phase !== 'lobby') return false;
  if (state.players.some((p) => p.id === id)) return false;
  if (state.players.length >= RPS_MAX_PLAYERS) return false;
  state.players.push({ id, nickname, alive: true, choice: null });
  return true;
}

/** Removes a player (left the game or the room). Returns false when they were not in it. */
export function rpsLeave(state: RpsState, id: string): boolean {
  const before = state.players.length;
  state.players = state.players.filter((p) => p.id !== id);
  return state.players.length !== before;
}

export function rpsStart(state: RpsState, starterId: string, now: number): boolean {
  if (state.phase !== 'lobby') return false;
  if (state.players.length < 2) return false;
  if (!state.players.some((p) => p.id === starterId)) return false;
  for (const player of state.players) {
    player.alive = true;
    player.choice = null;
  }
  state.round = 1;
  state.winnerId = null;
  state.lastResult = null;
  state.lastEliminated = [];
  state.phase = 'choosing';
  state.deadline = now + RPS_CHOOSE_MS;
  return true;
}

/** Records a choice. A choice cannot be changed once made. */
export function rpsChoose(state: RpsState, id: string, choice: RpsChoice): boolean {
  if (state.phase !== 'choosing') return false;
  const player = state.players.find((p) => p.id === id);
  if (!player || !player.alive || player.choice) return false;
  player.choice = choice;
  return true;
}

export function rpsEveryoneChose(state: RpsState): boolean {
  const alive = alivePlayers(state);
  return alive.length > 0 && alive.every((p) => p.choice !== null);
}

/**
 * Ends the choosing phase and shows the hands.
 * - Whoever did not choose in time is out.
 * - Exactly two kinds of hands on the table: the losing hand is out.
 * - One kind, or all three: a draw, everyone who chose plays again.
 */
export function rpsResolveRound(state: RpsState): void {
  if (state.phase !== 'choosing') return;
  const alive = alivePlayers(state);
  const choosers = alive.filter((p) => p.choice !== null);
  const eliminated: string[] = [];

  if (choosers.length === 0) {
    // Nobody played: the game ends without a winner instead of looping forever
    for (const player of alive) {
      player.alive = false;
      eliminated.push(player.id);
    }
    state.lastResult = 'timeout';
  } else {
    for (const player of alive) {
      if (player.choice === null) {
        player.alive = false;
        eliminated.push(player.id);
      }
    }
    const kinds = new Set(choosers.map((p) => p.choice as RpsChoice));
    if (kinds.size === 2) {
      const [a, b] = Array.from(kinds) as [RpsChoice, RpsChoice];
      const winning = RPS_BEATS[a] === b ? a : b;
      for (const player of choosers) {
        if (player.choice !== winning) {
          player.alive = false;
          eliminated.push(player.id);
        }
      }
      state.lastResult = 'win';
    } else {
      state.lastResult = eliminated.length > 0 ? 'timeout' : 'draw';
    }
  }

  state.lastEliminated = eliminated;
  state.phase = 'reveal';
}

/** After the hands were shown: crown the winner or start the next round. */
export function rpsAdvance(state: RpsState, now: number): void {
  if (state.phase !== 'reveal' && state.phase !== 'choosing') return;
  const alive = alivePlayers(state);
  if (alive.length <= 1) {
    state.phase = 'finished';
    state.winnerId = alive[0]?.id ?? null;
    return;
  }
  for (const player of state.players) player.choice = null;
  state.round += 1;
  state.phase = 'choosing';
  state.deadline = now + RPS_CHOOSE_MS;
}

/** Back to the lobby with the same people, ready for another game. */
export function rpsReset(state: RpsState): void {
  for (const player of state.players) {
    player.alive = true;
    player.choice = null;
  }
  state.phase = 'lobby';
  state.round = 0;
  state.winnerId = null;
  state.lastResult = null;
  state.lastEliminated = [];
  state.deadline = 0;
}

/** What clients are told. Hands stay hidden until they are revealed. */
export function rpsView(state: RpsState, now: number) {
  const showHands = state.phase === 'reveal' || state.phase === 'finished';
  return {
    phase: state.phase,
    round: state.round,
    remainingMs: state.phase === 'choosing' ? Math.max(0, state.deadline - now) : 0,
    winnerId: state.winnerId,
    lastResult: state.lastResult,
    lastEliminated: state.lastEliminated,
    players: state.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      alive: p.alive,
      chosen: p.choice !== null,
      choice: showHands ? p.choice : null
    }))
  };
}

// ───────────────────────────────── Ladder game ─────────────────────────────────

export type LadderPhase = 'setup' | 'revealing' | 'done';

export interface LadderEntry {
  id: string;
  name: string;
  /** Session that added "myself"; null for a name typed in by someone. */
  ownerId: string | null;
}

export interface LadderPath {
  /** Corner points of the walk as [column, row]; row 0 is the top, LADDER_ROWS + 1 the bottom. */
  points: [number, number][];
  endColumn: number;
}

export interface LadderState {
  phase: LadderPhase;
  entries: LadderEntry[];
  /** One prize / outcome per column, written by the participants. */
  results: string[];
  /** rungs[row][col] is a bridge between column col and col + 1. */
  rungs: boolean[][];
  paths: LadderPath[];
  /** How many participants have finished walking down. */
  revealed: number;
  nextId: number;
}

export const LADDER_MAX_ENTRIES = 8;
export const LADDER_ROWS = 10;
export const LADDER_STEP_MS = 4_500;
export const LADDER_NAME_MAX = 10;
export const LADDER_RESULT_MAX = 12;

export function createLadderState(): LadderState {
  return { phase: 'setup', entries: [], results: [], rungs: [], paths: [], revealed: 0, nextId: 1 };
}

function cleanLabel(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Adds a participant; every participant adds one vertical line. */
export function ladderAdd(state: LadderState, rawName: unknown, ownerId: string | null): boolean {
  if (state.phase !== 'setup') return false;
  if (state.entries.length >= LADDER_MAX_ENTRIES) return false;
  const name = cleanLabel(rawName, LADDER_NAME_MAX);
  if (!name) return false;
  if (ownerId && state.entries.some((e) => e.ownerId === ownerId)) return false;
  state.entries.push({ id: `e${state.nextId}`, name, ownerId });
  state.nextId += 1;
  state.results.push('');
  return true;
}

export function ladderRemove(state: LadderState, entryId: unknown): boolean {
  if (state.phase !== 'setup') return false;
  const index = state.entries.findIndex((e) => e.id === entryId);
  if (index < 0) return false;
  state.entries.splice(index, 1);
  // The line disappears, and with it the last result slot (texts stay with their column)
  state.results.splice(state.results.length - 1, 1);
  return true;
}

export function ladderSetResult(state: LadderState, index: unknown, rawText: unknown): boolean {
  if (state.phase !== 'setup') return false;
  if (typeof index !== 'number' || !Number.isInteger(index)) return false;
  if (index < 0 || index >= state.results.length) return false;
  state.results[index] = cleanLabel(rawText, LADDER_RESULT_MAX);
  return true;
}

/** Random bridges: never two side by side in a row, and every neighbouring pair gets at least one. */
export function generateLadderRungs(columns: number, random: () => number = Math.random): boolean[][] {
  const gaps = Math.max(0, columns - 1);
  const rungs: boolean[][] = [];
  for (let row = 0; row < LADDER_ROWS; row += 1) {
    const line: boolean[] = [];
    for (let col = 0; col < gaps; col += 1) {
      const leftTaken = col > 0 && line[col - 1] === true;
      line.push(!leftTaken && random() < 0.42);
    }
    rungs.push(line);
  }
  for (let col = 0; col < gaps; col += 1) {
    if (rungs.some((line) => line[col])) continue;
    const free = rungs.filter(
      (line) => line[col - 1] !== true && line[col + 1] !== true
    );
    const target = free[Math.floor(random() * free.length)] ?? rungs[0];
    if (target) target[col] = true;
  }
  return rungs;
}

/** Walks down from a column, crossing every bridge it meets. */
export function traceLadderPath(rungs: boolean[][], startColumn: number): LadderPath {
  let column = startColumn;
  const points: [number, number][] = [[column, 0]];
  rungs.forEach((line, index) => {
    const row = index + 1;
    if (line[column]) {
      points.push([column, row], [column + 1, row]);
      column += 1;
    } else if (column > 0 && line[column - 1]) {
      points.push([column, row], [column - 1, row]);
      column -= 1;
    }
  });
  points.push([column, rungs.length + 1]);
  return { points, endColumn: column };
}

export function ladderStart(state: LadderState, random: () => number = Math.random): boolean {
  if (state.phase !== 'setup') return false;
  if (state.entries.length < 2) return false;
  state.results = state.results.map((text) => text || '통과');
  state.rungs = generateLadderRungs(state.entries.length, random);
  state.paths = state.entries.map((_, index) => traceLadderPath(state.rungs, index));
  state.revealed = 0;
  state.phase = 'revealing';
  return true;
}

/** One more participant reached the bottom. Returns true while there is someone left to walk. */
export function ladderAdvance(state: LadderState): boolean {
  if (state.phase !== 'revealing') return false;
  state.revealed += 1;
  if (state.revealed >= state.entries.length) {
    state.revealed = state.entries.length;
    state.phase = 'done';
    return false;
  }
  return true;
}

/** Same people, a fresh ladder and empty results. */
export function ladderReset(state: LadderState): void {
  state.phase = 'setup';
  state.results = state.entries.map(() => '');
  state.rungs = [];
  state.paths = [];
  state.revealed = 0;
}

/** Drops the "myself" entry of someone who left the room (only while still setting up). */
export function ladderForget(state: LadderState, ownerId: string): boolean {
  if (state.phase !== 'setup') return false;
  const entry = state.entries.find((e) => e.ownerId === ownerId);
  return entry ? ladderRemove(state, entry.id) : false;
}

export function ladderView(state: LadderState) {
  const started = state.phase !== 'setup';
  return {
    phase: state.phase,
    entries: state.entries,
    results: state.results,
    rows: LADDER_ROWS,
    stepMs: LADDER_STEP_MS,
    // The ladder itself stays covered until the reveal starts
    rungs: started ? state.rungs : [],
    paths: started ? state.paths : [],
    revealed: state.revealed
  };
}
