import { Bot, Crown, FastForward, Home, Play, RotateCcw, Trophy, User, X } from 'lucide-react';
import { CountryFlag } from './CountryFlag';
import { RippleButton } from './MaterialPrimitives';
import { CSSCOL, NAMES } from '../game/constants';
import { COUNTRY_BY_CODE, CountryCode } from '../game/countryFlags';
import {
  TournamentBracket,
  TournamentEntrantMode,
  TournamentMatch,
  getTournamentMatchForNextAction,
  getTournamentStandings,
  isMatchAllAi,
} from '../game/tournament';

interface TournamentSetupModalProps {
  open: boolean;
  accent: string;
  modes: TournamentEntrantMode[];
  playerFlags: CountryCode[];
  showPlayerFlags: boolean;
  onChangeModes: (next: TournamentEntrantMode[]) => void;
  onStart: () => void;
  onClose: () => void;
}

const TOURNAMENT_PRESETS: Array<{ label: string; modes: TournamentEntrantMode[] }> = [
  { label: '1 Human + 3 AI', modes: ['human', 'ai', 'ai', 'ai'] },
  { label: '2 Human + 2 AI', modes: ['human', 'human', 'ai', 'ai'] },
  { label: '4 Human Cup', modes: ['human', 'human', 'human', 'human'] },
  { label: 'All AI Cup', modes: ['ai', 'ai', 'ai', 'ai'] },
];

export function TournamentSetupModal({
  open,
  accent,
  modes,
  playerFlags,
  showPlayerFlags,
  onChangeModes,
  onStart,
  onClose,
}: TournamentSetupModalProps) {
  if (!open) return null;

  const toggleSlot = (idx: number) => {
    const next = [...modes];
    next[idx] = next[idx] === 'human' ? 'ai' : 'human';
    onChangeModes(next);
  };

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-auto bg-[#090c16]/82 py-4"
      style={{
        paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="4-Player Bracket Tournament Setup"
        className="m3-sheet-enter box-border max-h-[88dvh] w-[min(540px,100%)] overflow-y-auto rounded-[28px] border border-white/12 bg-[#181d2c] p-5 shadow-[0_16px_44px_rgba(0,0,0,0.68)] sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl"
              style={{ backgroundColor: `${accent}22`, color: accent }}
            >
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display m-0 text-[22px] font-black leading-tight text-[#eef1ff]">
                4-Player Bracket Tournament
              </h2>
              <p className="m-0 text-[12px] text-[#aeb6d6]">
                2 Semifinals · Grand Final · Live Bracket Standing
              </p>
            </div>
          </div>
          <RippleButton
            type="button"
            onClick={onClose}
            aria-label="Close tournament setup"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </RippleButton>
        </div>

        {/* Presets */}
        <div className="mb-3.5 flex flex-wrap gap-1.5">
          {TOURNAMENT_PRESETS.map((preset) => {
            const active = preset.modes.every((m, idx) => modes[idx] === m);
            return (
              <RippleButton
                key={preset.label}
                type="button"
                onClick={() => onChangeModes([...preset.modes])}
                className="min-h-[40px] cursor-pointer rounded-xl border px-3 text-[12px] font-bold transition-colors"
                style={{
                  backgroundColor: active ? accent : '#22283a',
                  borderColor: active ? accent : 'rgba(255,255,255,0.12)',
                  color: active ? '#1a1630' : '#eef1ff',
                }}
              >
                {preset.label}
              </RippleButton>
            );
          })}
        </div>

        {/* 4 Seeded Entrants */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((idx) => {
            const mode = modes[idx] ?? 'ai';
            const pc = CSSCOL[idx];
            return (
              <RippleButton
                key={NAMES[idx]}
                type="button"
                onClick={() => toggleSlot(idx)}
                className="flex min-h-[64px] cursor-pointer flex-col justify-between rounded-2xl border bg-[#22283a] p-3 text-left transition-colors hover:bg-[#283047]"
                style={{
                  borderColor: mode === 'human' ? pc : 'rgba(255,255,255,0.12)',
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {showPlayerFlags && (
                      <CountryFlag code={playerFlags[idx] ?? 'US'} className="h-3 w-4.5" />
                    )}
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                      style={{ backgroundColor: pc }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[13px] font-extrabold text-[#eef1ff]">
                      {NAMES[idx]}
                    </span>
                  </div>
                  {mode === 'human' ? (
                    <User className="h-3.5 w-3.5 shrink-0 text-[#ffd166]" aria-hidden="true" />
                  ) : (
                    <Bot className="h-3.5 w-3.5 shrink-0 text-[#aeb6d6]" aria-hidden="true" />
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold text-[#aeb6d6]">
                  <span className="tabular-nums">Seed #{idx + 1}</span>
                  <span style={{ color: mode === 'human' ? accent : '#aeb6d6' }}>
                    {mode === 'human' ? 'Human' : 'AI Bot'}
                  </span>
                </div>
              </RippleButton>
            );
          })}
        </div>

        {/* Matchup Preview */}
        <div className="mb-4 rounded-2xl border border-white/10 bg-[#111830] p-3.5">
          <div className="mb-2 text-[11px] font-bold tracking-wide text-[#aeb6d6]">
            Bracket Matchups (Opposite-Corner Balanced 1v1)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl bg-[#1a223b] px-3 py-2 text-[12px] font-bold text-[#eef1ff]">
              <span className="text-[#9aa6cc]">SF 1</span>
              <span>
                {NAMES[0]} vs {NAMES[2]}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#1a223b] px-3 py-2 text-[12px] font-bold text-[#eef1ff]">
              <span className="text-[#9aa6cc]">SF 2</span>
              <span>
                {NAMES[1]} vs {NAMES[3]}
              </span>
            </div>
          </div>
        </div>

        <RippleButton
          type="button"
          onClick={onStart}
          className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-black text-[#1a1630] shadow-[0_6px_18px_rgba(0,0,0,0.45)] hover:brightness-105"
          style={{ backgroundColor: accent }}
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>Start 4-Player Tournament</span>
        </RippleButton>
      </div>
    </div>
  );
}

interface BracketMatchCardProps {
  match: TournamentMatch;
  bracket: TournamentBracket;
  playerFlags: CountryCode[];
  showPlayerFlags: boolean;
  accent: string;
}

function BracketSlotRow({
  playerIdx,
  match,
  bracket,
  playerFlags,
  showPlayerFlags,
}: {
  playerIdx: number | null;
  match: TournamentMatch;
  bracket: TournamentBracket;
  playerFlags: CountryCode[];
  showPlayerFlags: boolean;
}) {
  if (playerIdx === null) {
    const waitText = match.id === 'final' ? 'TBD · Winner' : 'TBD';
    return (
      <div className="flex min-h-[38px] items-center justify-between rounded-xl border border-dashed border-white/12 bg-[#141a2e]/70 px-2.5 py-1.5 text-[12px] font-semibold text-[#7f8bb2]">
        <span>{waitText}</span>
        <span>—</span>
      </div>
    );
  }

  const pc = CSSCOL[playerIdx];
  const entrant = bracket.entrants.find((e) => e.playerIndex === playerIdx);
  const isWinner = match.winner === playerIdx;
  const isLoser = match.loser === playerIdx;
  const isLive = match.status === 'in_progress';

  return (
    <div
      className="flex min-h-[38px] items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-colors"
      style={{
        backgroundColor: isWinner ? `${pc}22` : isLive ? '#212b4a' : '#181f36',
        borderColor: isWinner ? pc : isLive ? `${pc}99` : 'rgba(255,255,255,0.1)',
        opacity: isLoser ? 0.52 : 1,
      }}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {showPlayerFlags && (
          <CountryFlag code={playerFlags[playerIdx] ?? 'US'} className="h-3 w-4.5 shrink-0" />
        )}
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
          style={{ backgroundColor: pc }}
          aria-hidden="true"
        />
        <span className="truncate text-[12px] font-extrabold text-[#eef1ff]">
          {NAMES[playerIdx]}
        </span>
        <span className="shrink-0 text-[10px] font-semibold text-[#9aa6cc]">
          {entrant?.mode === 'human' ? 'You' : 'AI'}
        </span>
      </div>
      <span
        className="shrink-0 text-[11px] font-extrabold tabular-nums"
        style={{
          color: isWinner ? '#ffd166' : isLoser ? '#9aa6cc' : isLive ? '#19d3ff' : '#aeb6d6',
        }}
      >
        {isWinner ? 'WIN' : isLoser ? 'OUT' : isLive ? 'LIVE' : `#${entrant?.seed ?? ''}`}
      </span>
    </div>
  );
}

function BracketMatchCard({
  match,
  bracket,
  playerFlags,
  showPlayerFlags,
  accent,
}: BracketMatchCardProps) {
  const isLive = match.status === 'in_progress';
  const isDone = match.status === 'completed';

  return (
    <div
      className="rounded-2xl border bg-[#141a2d] p-3"
      style={{
        borderColor: isLive ? accent : isDone ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.08)',
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="text-[#eef1ff]">{match.label}</span>
        <span
          className="tabular-nums"
          style={{
            color: isLive ? accent : isDone ? '#16c768' : '#8e98bd',
          }}
        >
          {isLive
            ? 'In Progress'
            : isDone
              ? match.simulated
                ? 'Simulated'
                : 'Completed'
              : `Round ${match.roundNumber}`}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <BracketSlotRow
          playerIdx={match.playerA}
          match={match}
          bracket={bracket}
          playerFlags={playerFlags}
          showPlayerFlags={showPlayerFlags}
        />
        <BracketSlotRow
          playerIdx={match.playerB}
          match={match}
          bracket={bracket}
          playerFlags={playerFlags}
          showPlayerFlags={showPlayerFlags}
        />
      </div>
    </div>
  );
}

interface TournamentBracketModalProps {
  open: boolean;
  bracket: TournamentBracket | null;
  accent: string;
  playerFlags: CountryCode[];
  showPlayerFlags: boolean;
  onAdvanceRound: () => void;
  onSimulateRound: () => void;
  onStartNewTournament: () => void;
  onReturnHome: () => void;
  onResumeMatch: () => void;
}

export function TournamentBracketModal({
  open,
  bracket,
  accent,
  playerFlags,
  showPlayerFlags,
  onAdvanceRound,
  onSimulateRound,
  onStartNewTournament,
  onReturnHome,
  onResumeMatch,
}: TournamentBracketModalProps) {
  if (!open || !bracket || !bracket.active) return null;

  const [sf1, sf2, finalMatch] = bracket.matches;
  const currentMatch = bracket.matches[bracket.currentRoundIndex];
  const nextActionMatch = getTournamentMatchForNextAction(bracket);
  const nextIsAllAi = isMatchAllAi(bracket, nextActionMatch);
  const currentIsAllAi = isMatchAllAi(bracket, currentMatch);
  const standings = getTournamentStandings(bracket);

  let headline = `${currentMatch.label} — Live Standings`;
  let subline = 'Win 2 rounds (Semifinal + Grand Final) to claim the 3D Ludo Cup.';

  if (bracket.phase === 'champion' && bracket.champion !== null) {
    const champName = NAMES[bracket.champion];
    const champCountry = showPlayerFlags
      ? COUNTRY_BY_CODE[playerFlags[bracket.champion]]?.name
      : undefined;
    headline = `${champName} Wins the Tournament!`;
    subline = champCountry
      ? `Champion (${champCountry}) defeated ${NAMES[bracket.runnerUp ?? 0]} in the Grand Final.`
      : `Grand Final Champion defeated ${NAMES[bracket.runnerUp ?? 0]} cleanly.`;
  } else if (bracket.phase === 'between_rounds' && currentMatch.winner !== null) {
    const winnerName = NAMES[currentMatch.winner];
    headline = `${currentMatch.label} Complete`;
    subline = `${winnerName} advances to the Grand Final · Next up: ${nextActionMatch.label}.`;
  }

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-auto bg-[#090c16]/78 py-4"
      style={{
        paddingLeft: 'max(14px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(14px, env(safe-area-inset-right, 0px))',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tournament Bracket Standings"
        className="m3-sheet-enter box-border max-h-[90dvh] w-[min(700px,100%)] overflow-y-auto rounded-[28px] border border-white/14 bg-[#181d2c] p-5 shadow-[0_18px_48px_rgba(0,0,0,0.72)] sm:p-6"
      >
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl"
              style={{
                backgroundColor:
                  bracket.phase === 'champion' && bracket.champion !== null
                    ? `${CSSCOL[bracket.champion]}28`
                    : `${accent}22`,
                color:
                  bracket.phase === 'champion' && bracket.champion !== null
                    ? CSSCOL[bracket.champion]
                    : accent,
              }}
            >
              {bracket.phase === 'champion' ? (
                <Crown className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Trophy className="h-6 w-6" aria-hidden="true" />
              )}
            </span>
            <div>
              <div className="text-[11px] font-bold tracking-wide text-[#aeb6d6] tabular-nums">
                4-Player Bracket · Round {bracket.currentRoundIndex + 1} of 3
              </div>
              <h2 className="font-display m-0 text-[24px] font-black leading-tight text-balance text-[#eef1ff] sm:text-[28px]">
                {headline}
              </h2>
              <p className="m-0 mt-0.5 text-[13px] text-[#aeb6d6]">{subline}</p>
            </div>
          </div>

          {bracket.phase === 'in_round' && (
            <RippleButton
              type="button"
              onClick={onResumeMatch}
              aria-label="Close bracket overlay"
              className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </RippleButton>
          )}
        </div>

        {/* Visual Bracket Tree */}
        <div className="mb-4 grid grid-cols-1 items-center gap-3 rounded-2xl border border-white/10 bg-[#111830] p-3.5 sm:grid-cols-12">
          {/* Column 1: Semifinals */}
          <div className="flex flex-col gap-2.5 sm:col-span-5">
            <BracketMatchCard
              match={sf1}
              bracket={bracket}
              playerFlags={playerFlags}
              showPlayerFlags={showPlayerFlags}
              accent={accent}
            />
            <BracketMatchCard
              match={sf2}
              bracket={bracket}
              playerFlags={playerFlags}
              showPlayerFlags={showPlayerFlags}
              accent={accent}
            />
          </div>

          {/* Connector on desktop */}
          <div
            className="hidden h-28 flex-col justify-between py-6 sm:col-span-1 sm:flex"
            aria-hidden="true"
          >
            <div className="h-px w-full bg-white/20" />
            <div className="mx-auto h-full w-px bg-white/20" />
            <div className="h-px w-full bg-white/20" />
          </div>

          {/* Column 2: Grand Final + Champion */}
          <div className="flex flex-col gap-2.5 sm:col-span-6">
            <BracketMatchCard
              match={finalMatch}
              bracket={bracket}
              playerFlags={playerFlags}
              showPlayerFlags={showPlayerFlags}
              accent={accent}
            />

            {/* Champion Box */}
            <div
              className="flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5"
              style={{
                backgroundColor:
                  bracket.champion !== null ? `${CSSCOL[bracket.champion]}22` : '#141a2d',
                borderColor:
                  bracket.champion !== null ? CSSCOL[bracket.champion] : 'rgba(255,255,255,0.08)',
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Trophy
                  className="h-5 w-5 shrink-0"
                  style={{
                    color: bracket.champion !== null ? '#ffd166' : '#6c779c',
                  }}
                  aria-hidden="true"
                />
                {bracket.champion !== null ? (
                  <div className="flex min-w-0 items-center gap-2">
                    {showPlayerFlags && (
                      <CountryFlag
                        code={playerFlags[bracket.champion] ?? 'US'}
                        className="h-3.5 w-5 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-[#ffd166]">Champion</div>
                      <div className="truncate text-[14px] font-black text-[#eef1ff]">
                        {NAMES[bracket.champion]}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-[10px] font-bold text-[#8e98bd]">Cup Winner</div>
                    <div className="text-[13px] font-bold text-[#aeb6d6]">Awaiting Final</div>
                  </div>
                )}
              </div>
              <span className="shrink-0 text-[11px] font-bold text-[#aeb6d6] tabular-nums">
                {bracket.champion !== null ? '2-0' : 'Finalist'}
              </span>
            </div>
          </div>
        </div>

        {/* Standings After Round */}
        <div className="mb-5 overflow-hidden rounded-2xl border border-white/10 bg-[#141a2d]">
          <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[11px] font-bold text-[#aeb6d6]">
            <span>Current Bracket Standings</span>
            <span>W · L</span>
          </div>
          <div className="divide-y divide-white/8">
            {standings.map((row) => {
              const pc = CSSCOL[row.entrant.playerIndex];
              return (
                <div
                  key={row.entrant.playerIndex}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]"
                  style={{ opacity: row.isEliminated ? 0.6 : 1 }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="w-5 shrink-0 text-[12px] font-black tabular-nums"
                      style={{ color: row.isChampion ? '#ffd166' : '#9aa6cc' }}
                    >
                      #{row.rank}
                    </span>
                    {showPlayerFlags && (
                      <CountryFlag
                        code={playerFlags[row.entrant.playerIndex] ?? 'US'}
                        className="h-3.5 w-5 shrink-0"
                      />
                    )}
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                      style={{ backgroundColor: pc }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-extrabold text-[#eef1ff]">
                      {row.entrant.name}
                    </span>
                    <span className="hidden shrink-0 text-[11px] font-semibold text-[#9aa6cc] sm:inline">
                      · {row.entrant.mode === 'human' ? 'You' : 'AI'}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className="text-[11px] font-bold"
                      style={{
                        color: row.isChampion
                          ? '#ffd166'
                          : row.isActiveNow
                            ? '#19d3ff'
                            : row.isEliminated
                              ? '#8e98bd'
                              : '#16c768',
                      }}
                    >
                      {row.statusLabel}
                    </span>
                    <span className="w-8 text-right font-bold text-[#eef1ff] tabular-nums">
                      {row.entrant.wins}-{row.entrant.losses}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        {bracket.phase === 'between_rounds' && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <RippleButton
              type="button"
              onClick={onAdvanceRound}
              className="flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-black text-[#1a1630] shadow-[0_6px_18px_rgba(0,0,0,0.45)] hover:brightness-105"
              style={{ backgroundColor: accent }}
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>
                Start {nextActionMatch.label}
                {nextActionMatch.playerA !== null && nextActionMatch.playerB !== null
                  ? `: ${NAMES[nextActionMatch.playerA]} vs ${NAMES[nextActionMatch.playerB]}`
                  : ''}
              </span>
            </RippleButton>
            {nextIsAllAi && (
              <RippleButton
                type="button"
                onClick={onSimulateRound}
                className="flex min-h-[50px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#22283a] px-4 text-[13px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
              >
                <FastForward className="h-4 w-4 text-[#19d3ff]" aria-hidden="true" />
                <span>Quick Sim AI Match</span>
              </RippleButton>
            )}
            <RippleButton
              type="button"
              onClick={onReturnHome}
              className="flex min-h-[50px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#1b2236] px-4 text-[13px] font-bold text-[#aeb6d6] hover:bg-[#252d47]"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Exit</span>
            </RippleButton>
          </div>
        )}

        {bracket.phase === 'in_round' && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <RippleButton
              type="button"
              onClick={onResumeMatch}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-black text-[#1a1630]"
              style={{ backgroundColor: accent }}
            >
              <span>Back to {currentMatch.label}</span>
            </RippleButton>
            {currentIsAllAi && (
              <RippleButton
                type="button"
                onClick={onSimulateRound}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#22283a] px-4 text-[13px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
              >
                <FastForward className="h-4 w-4 text-[#19d3ff]" aria-hidden="true" />
                <span>Simulate AI Match</span>
              </RippleButton>
            )}
          </div>
        )}

        {bracket.phase === 'champion' && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <RippleButton
              type="button"
              onClick={onStartNewTournament}
              className="flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-black text-[#1a1630] shadow-[0_6px_18px_rgba(0,0,0,0.45)] hover:brightness-105"
              style={{ backgroundColor: accent }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Play New Tournament</span>
            </RippleButton>
            <RippleButton
              type="button"
              onClick={onReturnHome}
              className="flex min-h-[50px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#22283a] px-5 text-[14px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
            >
              <Home className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
              <span>Home</span>
            </RippleButton>
          </div>
        )}
      </div>
    </div>
  );
}
