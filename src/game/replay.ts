import { MAX_PLAYERS } from './constants';

export type ReplaySpeed = 0.5 | 1 | 2 | 4;

export type ReplayOutcome =
  | 'start'
  | 'move'
  | 'spawn'
  | 'capture'
  | 'home'
  | 'no_move'
  | 'ladder'
  | 'snake'
  | 'win';

export interface ReplayMoveEvent {
  step: number;
  turnPlayer: number;
  dice: number | null;
  tokenIdx: number | null;
  tokenName: string | null;
  fromPos: number | null;
  toPos: number | null;
  outcome: ReplayOutcome;
  capturedPlayer?: number | null;
  summary: string;
  positions: number[][];
}

export interface GameReplayRecord {
  id: string;
  gameMode: 'ludo' | 'snakes';
  savedAt: number;
  playerModes: Array<'human' | 'ai' | 'off'>;
  winner: number | null;
  moves: ReplayMoveEvent[];
}

export const REPLAY_SPEEDS: ReadonlyArray<ReplaySpeed> = [0.5, 1, 2, 4];
export const REPLAY_STORAGE_KEY = 'ludo3d.lastReplay.v1';
const MAX_REPLAY_MOVES = 600;

function isValidMode(v: unknown): v is 'human' | 'ai' | 'off' {
  return v === 'human' || v === 'ai' || v === 'off';
}

export function saveLastReplay(record: GameReplayRecord): void {
  try {
    const trimmedMoves =
      record.moves.length > MAX_REPLAY_MOVES
        ? [record.moves[0], ...record.moves.slice(-(MAX_REPLAY_MOVES - 1))]
        : record.moves;
    const payload: GameReplayRecord = {
      ...record,
      moves: trimmedMoves,
    };
    window.localStorage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadLastReplay(): GameReplayRecord | null {
  try {
    const raw = window.localStorage.getItem(REPLAY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameReplayRecord> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed.gameMode !== 'ludo' && parsed.gameMode !== 'snakes') ||
      !Array.isArray(parsed.moves) ||
      parsed.moves.length === 0
    ) {
      return null;
    }

    const playerModes: Array<'human' | 'ai' | 'off'> = Array.from(
      { length: MAX_PLAYERS },
      (_, idx) => (Array.isArray(parsed.playerModes) && isValidMode(parsed.playerModes[idx]) ? parsed.playerModes[idx] : 'off'),
    );

    const moves: ReplayMoveEvent[] = parsed.moves
      .filter((m): m is ReplayMoveEvent => Boolean(m && typeof m === 'object' && Array.isArray(m.positions)))
      .map((m, idx) => ({
        step: typeof m.step === 'number' ? m.step : idx,
        turnPlayer: typeof m.turnPlayer === 'number' ? m.turnPlayer : 0,
        dice: typeof m.dice === 'number' ? m.dice : null,
        tokenIdx: typeof m.tokenIdx === 'number' ? m.tokenIdx : null,
        tokenName: typeof m.tokenName === 'string' ? m.tokenName : null,
        fromPos: typeof m.fromPos === 'number' ? m.fromPos : null,
        toPos: typeof m.toPos === 'number' ? m.toPos : null,
        outcome: m.outcome ?? 'move',
        capturedPlayer: typeof m.capturedPlayer === 'number' ? m.capturedPlayer : null,
        summary: typeof m.summary === 'string' ? m.summary : `Move ${idx}`,
        positions: m.positions.slice(0, MAX_PLAYERS).map((row) => (Array.isArray(row) ? row.map(Number) : [])),
      }));

    if (moves.length === 0) return null;

    return {
      id: typeof parsed.id === 'string' ? parsed.id : String(parsed.savedAt ?? Date.now()),
      gameMode: parsed.gameMode,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      playerModes,
      winner: typeof parsed.winner === 'number' ? parsed.winner : null,
      moves,
    };
  } catch {
    return null;
  }
}

export function clearLastReplay(): void {
  try {
    window.localStorage.removeItem(REPLAY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
