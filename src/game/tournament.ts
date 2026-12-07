import { NAMES } from './constants';

export type TournamentEntrantMode = 'human' | 'ai';

export type TournamentMatchId = 'sf1' | 'sf2' | 'final';

export type TournamentMatchStatus = 'pending' | 'in_progress' | 'completed';

export type TournamentPhase = 'in_round' | 'between_rounds' | 'champion';

export interface TournamentEntrant {
  playerIndex: number;
  seed: number;
  name: string;
  mode: TournamentEntrantMode;
  wins: number;
  losses: number;
  eliminated: boolean;
}

export interface TournamentMatch {
  id: TournamentMatchId;
  roundNumber: 1 | 2 | 3;
  label: string;
  playerA: number | null;
  playerB: number | null;
  winner: number | null;
  loser: number | null;
  status: TournamentMatchStatus;
  simulated: boolean;
}

export interface TournamentBracket {
  active: boolean;
  currentRoundIndex: 0 | 1 | 2;
  phase: TournamentPhase;
  entrants: TournamentEntrant[];
  matches: [TournamentMatch, TournamentMatch, TournamentMatch];
  champion: number | null;
  runnerUp: number | null;
}

export interface TournamentStandingRow {
  rank: number;
  entrant: TournamentEntrant;
  statusLabel: string;
  isChampion: boolean;
  isRunnerUp: boolean;
  isEliminated: boolean;
  isActiveNow: boolean;
}

export function createTournamentBracket(
  entrantModes: ReadonlyArray<TournamentEntrantMode>,
): TournamentBracket {
  const entrants: TournamentEntrant[] = [0, 1, 2, 3].map((playerIndex) => ({
    playerIndex,
    seed: playerIndex + 1,
    name: NAMES[playerIndex],
    mode: entrantModes[playerIndex] === 'human' ? 'human' : 'ai',
    wins: 0,
    losses: 0,
    eliminated: false,
  }));

  // Opposite-corner matchups ensure balanced 26-step spacing on the 3D Ludo board
  const matches: [TournamentMatch, TournamentMatch, TournamentMatch] = [
    {
      id: 'sf1',
      roundNumber: 1,
      label: 'Semifinal 1',
      playerA: 0,
      playerB: 2,
      winner: null,
      loser: null,
      status: 'in_progress',
      simulated: false,
    },
    {
      id: 'sf2',
      roundNumber: 2,
      label: 'Semifinal 2',
      playerA: 1,
      playerB: 3,
      winner: null,
      loser: null,
      status: 'pending',
      simulated: false,
    },
    {
      id: 'final',
      roundNumber: 3,
      label: 'Grand Final',
      playerA: null,
      playerB: null,
      winner: null,
      loser: null,
      status: 'pending',
      simulated: false,
    },
  ];

  return {
    active: true,
    currentRoundIndex: 0,
    phase: 'in_round',
    entrants,
    matches,
    champion: null,
    runnerUp: null,
  };
}

export function cloneTournamentBracket(bracket: TournamentBracket): TournamentBracket {
  return {
    ...bracket,
    entrants: bracket.entrants.map((e) => ({ ...e })),
    matches: [
      { ...bracket.matches[0] },
      { ...bracket.matches[1] },
      { ...bracket.matches[2] },
    ],
  };
}

export function recordTournamentRoundResult(
  bracket: TournamentBracket,
  winnerIndex: number,
  simulated = false,
): TournamentBracket {
  const next = cloneTournamentBracket(bracket);
  const idx = next.currentRoundIndex;
  const match = next.matches[idx];
  if (!match || match.status === 'completed') {
    return next;
  }

  const loserIndex =
    match.playerA === winnerIndex
      ? match.playerB
      : match.playerB === winnerIndex
        ? match.playerA
        : null;

  match.winner = winnerIndex;
  match.loser = loserIndex;
  match.status = 'completed';
  match.simulated = simulated;

  const winEntrant = next.entrants.find((e) => e.playerIndex === winnerIndex);
  if (winEntrant) {
    winEntrant.wins += 1;
  }
  if (loserIndex !== null) {
    const loseEntrant = next.entrants.find((e) => e.playerIndex === loserIndex);
    if (loseEntrant) {
      loseEntrant.losses += 1;
      loseEntrant.eliminated = true;
    }
  }

  if (idx === 0) {
    next.matches[2].playerA = winnerIndex;
    next.phase = 'between_rounds';
  } else if (idx === 1) {
    next.matches[2].playerB = winnerIndex;
    next.phase = 'between_rounds';
  } else {
    next.champion = winnerIndex;
    next.runnerUp = loserIndex;
    next.phase = 'champion';
  }

  return next;
}

export function advanceToNextTournamentRound(bracket: TournamentBracket): TournamentBracket {
  const next = cloneTournamentBracket(bracket);
  if (next.phase === 'champion') return next;
  const nextIdx = Math.min(2, next.currentRoundIndex + 1) as 0 | 1 | 2;
  next.currentRoundIndex = nextIdx;
  next.phase = 'in_round';
  next.matches[nextIdx].status = 'in_progress';
  return next;
}

export function getTournamentMatchForNextAction(bracket: TournamentBracket): TournamentMatch {
  if (bracket.phase === 'between_rounds') {
    const nextIdx = Math.min(2, bracket.currentRoundIndex + 1) as 0 | 1 | 2;
    return bracket.matches[nextIdx];
  }
  return bracket.matches[bracket.currentRoundIndex];
}

export function isMatchAllAi(bracket: TournamentBracket, match: TournamentMatch): boolean {
  if (match.playerA === null || match.playerB === null) return false;
  const a = bracket.entrants.find((e) => e.playerIndex === match.playerA);
  const b = bracket.entrants.find((e) => e.playerIndex === match.playerB);
  return a?.mode === 'ai' && b?.mode === 'ai';
}

export function getTournamentStandings(bracket: TournamentBracket): TournamentStandingRow[] {
  const activeMatch = bracket.matches[bracket.currentRoundIndex];

  const sorted = [...bracket.entrants].sort((a, b) => {
    if (bracket.champion === a.playerIndex) return -1;
    if (bracket.champion === b.playerIndex) return 1;
    if (bracket.runnerUp === a.playerIndex) return -1;
    if (bracket.runnerUp === b.playerIndex) return 1;
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.wins !== b.wins) return b.wins - a.wins;
    return a.seed - b.seed;
  });

  return sorted.map((entrant, idx) => {
    const isChampion = bracket.champion === entrant.playerIndex;
    const isRunnerUp = bracket.runnerUp === entrant.playerIndex;
    const isActiveNow =
      bracket.phase === 'in_round' &&
      (activeMatch.playerA === entrant.playerIndex || activeMatch.playerB === entrant.playerIndex);

    let statusLabel = 'Up Next';
    if (isChampion) {
      statusLabel = 'Champion';
    } else if (isRunnerUp) {
      statusLabel = 'Runner-Up';
    } else if (entrant.eliminated) {
      statusLabel = 'Eliminated';
    } else if (isActiveNow) {
      statusLabel = `Playing ${activeMatch.label}`;
    } else if (entrant.wins > 0) {
      statusLabel = 'In Grand Final';
    } else {
      statusLabel = 'Semifinalist';
    }

    return {
      rank: idx + 1,
      entrant,
      statusLabel,
      isChampion,
      isRunnerUp,
      isEliminated: entrant.eliminated,
      isActiveNow,
    };
  });
}
