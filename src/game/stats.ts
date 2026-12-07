import { MAX_PLAYERS } from './constants';

export interface PlayerStat {
  wins: number;
  gamesPlayed: number;
}

export type PlayerStatsMap = PlayerStat[];

const STORAGE_KEY = 'ludo3d_player_stats_v1';

export function createEmptyStats(): PlayerStatsMap {
  return Array.from({ length: MAX_PLAYERS }, () => ({ wins: 0, gamesPlayed: 0 }));
}

function sanitizeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

export function loadStats(): PlayerStatsMap {
  const empty = createEmptyStats();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return empty;
    return Array.from({ length: MAX_PLAYERS }, (_, idx) => {
      const entry = parsed[idx] as Partial<PlayerStat> | null | undefined;
      const wins = sanitizeCount(entry?.wins);
      const gamesPlayed = Math.max(wins, sanitizeCount(entry?.gamesPlayed));
      return { wins, gamesPlayed };
    });
  } catch {
    return empty;
  }
}

export function saveStats(stats: PlayerStatsMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function recordGameWin(
  stats: PlayerStatsMap,
  winnerIndex: number,
  activePlayers: boolean[] = Array.from({ length: MAX_PLAYERS }, () => true),
): PlayerStatsMap {
  return Array.from({ length: MAX_PLAYERS }, (_, idx) => {
    const entry = stats[idx] ?? { wins: 0, gamesPlayed: 0 };
    return {
      wins: idx === winnerIndex ? entry.wins + 1 : entry.wins,
      gamesPlayed: activePlayers[idx] ? entry.gamesPlayed + 1 : entry.gamesPlayed,
    };
  });
}
