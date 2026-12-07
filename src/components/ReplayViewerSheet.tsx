import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  Film,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { CountryFlag } from './CountryFlag';
import { RippleButton } from './MaterialPrimitives';
import {
  BASE_CELLS,
  CSSCOL,
  HOME,
  NAMES,
  PATH,
  SAFE,
  START,
} from '../game/constants';
import { CountryCode } from '../game/countryFlags';
import {
  GameReplayRecord,
  REPLAY_SPEEDS,
  ReplaySpeed,
} from '../game/replay';
import { LADDERS, SNAKES, squareToRowCol } from '../game/snakesConstants';

interface ReplayViewerSheetProps {
  open: boolean;
  replay: GameReplayRecord | null;
  accent: string;
  playerFlags: CountryCode[];
  showPlayerFlags: boolean;
  onClearReplay: () => void;
  onClose: () => void;
}

const LUDO_CORNER_BOXES = [
  { player: 0, x: 0, y: 0 },
  { player: 1, x: 9, y: 0 },
  { player: 2, x: 9, y: 9 },
  { player: 3, x: 0, y: 9 },
] as const;

const LUDO_EXTRA_DOCK_BOXES = [
  { player: 4, x: 5.9, y: -3.65, w: 2.2, h: 2.2 },
  { player: 5, x: 15.45, y: 5.9, w: 2.2, h: 2.2 },
  { player: 6, x: 5.9, y: 15.45, w: 2.2, h: 2.2 },
  { player: 7, x: -3.65, y: 5.9, w: 2.2, h: 2.2 },
  { player: 8, x: 15.45, y: 0.9, w: 2.2, h: 2.2 },
  { player: 9, x: -3.65, y: 10.9, w: 2.2, h: 2.2 },
] as const;

function getLudoTokenXY(player: number, idx: number, p: number): [number, number] {
  if (p < 0) {
    const cell = BASE_CELLS[player]?.[idx] ?? [1.5, 1.5];
    return [cell[0] + 0.5, cell[1] + 0.5];
  }
  if (p <= 50) {
    const abs = (START[player] + p) % 52;
    const cell = PATH[abs];
    return [cell[0] + 0.5, cell[1] + 0.5];
  }
  if (p <= 55) {
    const cell = HOME[player][p - 51];
    return [cell[0] + 0.5, cell[1] + 0.5];
  }
  // Home Finish pocket inside the center 3x3 home diamond
  const laneTip = HOME[player][4];
  const lx = laneTip[0] + 0.5;
  const ly = laneTip[1] + 0.5;
  const cx = 7.5 + (lx - 7.5) * 0.42;
  const cy = 7.5 + (ly - 7.5) * 0.42;
  const spread = (idx - 1.5) * 0.16;
  const isHorizontal = Math.abs(lx - 7.5) > Math.abs(ly - 7.5);
  return isHorizontal ? [cx, cy + spread] : [cx + spread, cy];
}

function getSnakesTokenXY(player: number, sq: number): [number, number] {
  if (sq <= 0) {
    return [0.55 + player * 0.95, 10.55];
  }
  const { row, col } = squareToRowCol(sq);
  return [col + 0.5, row + 0.5];
}

export function ReplayViewerSheet({
  open,
  replay,
  accent,
  playerFlags,
  showPlayerFlags,
  onClearReplay,
  onClose,
}: ReplayViewerSheetProps) {
  const [step, setStep] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<ReplaySpeed>(1);

  const moves = replay?.moves ?? [];
  const totalSteps = moves.length;
  const maxStep = Math.max(0, totalSteps - 1);
  const clampedStep = Math.min(step, maxStep);
  const activeEvent = moves[clampedStep] ?? null;

  useEffect(() => {
    if (!open) {
      setPlaying(false);
      return;
    }
    setStep(0);
    setPlaying(moves.length > 1);
  }, [open, replay?.id]);

  useEffect(() => {
    if (!open || !playing || totalSteps <= 1) return;
    if (clampedStep >= maxStep) {
      setPlaying(false);
      return;
    }
    const intervalMs = Math.max(160, Math.round(1150 / speed));
    const timer = window.setTimeout(() => {
      setStep((prev) => {
        if (prev + 1 >= maxStep) {
          setPlaying(false);
          return maxStep;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [open, playing, clampedStep, maxStep, speed, totalSteps]);

  const tokenRenderList = useMemo(() => {
    if (!replay || !activeEvent) return [];
    const list: Array<{
      key: string;
      player: number;
      idx: number;
      x: number;
      y: number;
      isMoved: boolean;
    }> = [];

    const rawPoints: Array<{
      key: string;
      player: number;
      idx: number;
      x: number;
      y: number;
      isMoved: boolean;
    }> = [];

    const isSnakes = replay.gameMode === 'snakes';
    replay.playerModes.forEach((mode, pl) => {
      if (mode === 'off') return;
      const row = activeEvent.positions[pl] ?? [];
      const tokenCount = isSnakes ? 1 : 4;
      for (let idx = 0; idx < tokenCount; idx++) {
        const pos = row[idx] ?? (isSnakes ? 0 : -1);
        const [x, y] = isSnakes
          ? getSnakesTokenXY(pl, pos)
          : getLudoTokenXY(pl, idx, pos);
        rawPoints.push({
          key: `${pl}-${idx}`,
          player: pl,
          idx,
          x,
          y,
          isMoved: activeEvent.turnPlayer === pl && activeEvent.tokenIdx === idx,
        });
      }
    });

    // Apply tiny fan-out when multiple tokens share the same board cell
    const bucketCounts = new Map<string, number>();
    const bucketSeen = new Map<string, number>();
    rawPoints.forEach((pt) => {
      const k = `${Math.round(pt.x * 4)}:${Math.round(pt.y * 4)}`;
      bucketCounts.set(k, (bucketCounts.get(k) ?? 0) + 1);
    });
    rawPoints.forEach((pt) => {
      const k = `${Math.round(pt.x * 4)}:${Math.round(pt.y * 4)}`;
      const count = bucketCounts.get(k) ?? 1;
      const indexInBucket = bucketSeen.get(k) ?? 0;
      bucketSeen.set(k, indexInBucket + 1);
      if (count > 1) {
        const angle = (indexInBucket / count) * Math.PI * 2;
        const radius = isSnakes ? 0.18 : 0.16;
        list.push({
          ...pt,
          x: pt.x + Math.cos(angle) * radius,
          y: pt.y + Math.sin(angle) * radius,
        });
      } else {
        list.push(pt);
      }
    });

    return list;
  }, [replay, activeEvent]);

  const moveVector = useMemo(() => {
    if (
      !replay ||
      !activeEvent ||
      activeEvent.fromPos === null ||
      activeEvent.toPos === null ||
      activeEvent.fromPos === activeEvent.toPos
    ) {
      return null;
    }
    const pl = activeEvent.turnPlayer;
    const idx = activeEvent.tokenIdx ?? 0;
    const [x1, y1] =
      replay.gameMode === 'snakes'
        ? getSnakesTokenXY(pl, activeEvent.fromPos)
        : getLudoTokenXY(pl, idx, activeEvent.fromPos);
    const [x2, y2] =
      replay.gameMode === 'snakes'
        ? getSnakesTokenXY(pl, activeEvent.toPos)
        : getLudoTokenXY(pl, idx, activeEvent.toPos);
    return { x1, y1, x2, y2, color: CSSCOL[pl] ?? accent };
  }, [replay, activeEvent, accent]);

  if (!open) return null;

  const transitionMs = Math.max(110, Math.round(320 / speed));
  const hasExtraDocks =
    replay?.gameMode === 'ludo' && replay.playerModes.slice(4).some((m) => m !== 'off');
  const activeCount = replay ? replay.playerModes.filter((m) => m !== 'off').length : 0;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <div
        className="fixed inset-0 bg-black/62"
        onClick={onClose}
        aria-hidden="true"
      />
      <section
        aria-modal="true"
        role="dialog"
        aria-label="Last Game Replay Viewer"
        className="m3-sheet-enter relative z-10 max-h-[91dvh] w-full max-w-[620px] overflow-y-auto rounded-t-[28px] border-t border-white/12 bg-[#181d2c] px-4 pb-6 pt-3 shadow-[0_-12px_38px_rgba(0,0,0,0.72)] sm:px-6"
        style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom, 0px))' }}
      >
        {/* Drag Handle */}
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[#aeb6d6]/40" aria-hidden="true" />

        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl"
              style={{ backgroundColor: `${accent}22`, color: accent }}
            >
              <Film className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="m-0 truncate text-[19px] font-black leading-tight text-[#eef1ff]">
                Last Game Replay
              </h2>
              {replay && totalSteps > 1 ? (
                <p className="m-0 truncate text-[12px] text-[#aeb6d6] tabular-nums">
                  {replay.gameMode === 'snakes' ? 'साँप-सीढ़ी 3D' : '3D Ludo'} · {activeCount}P ·{' '}
                  {totalSteps - 1} moves
                  {replay.winner !== null ? ` · Winner: ${NAMES[replay.winner]}` : ''}
                </p>
              ) : (
                <p className="m-0 text-[12px] text-[#aeb6d6]">
                  Saved automatically in local storage
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {replay && totalSteps > 1 && (
              <RippleButton
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStep(0);
                  onClearReplay();
                }}
                aria-label="Clear saved replay"
                title="Clear saved replay"
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10 hover:text-[#ff5c8a]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </RippleButton>
            )}
            <RippleButton
              type="button"
              onClick={onClose}
              aria-label="Close replay viewer"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </RippleButton>
          </div>
        </div>

        {/* Empty State */}
        {!replay || totalSteps <= 1 || !activeEvent ? (
          <div className="rounded-2xl border border-white/10 bg-[#111830] p-6 text-center">
            <Film className="mx-auto mb-2.5 h-8 w-8 text-[#aeb6d6]" aria-hidden="true" />
            <p className="m-0 text-[15px] font-bold text-[#eef1ff]">
              Abhi koi saved replay nahi hai
            </p>
            <p className="m-0 mt-1 text-[13px] text-[#aeb6d6]">
              3D Ludo ya Saap-Seedhi mein kam se kam 1 chaal khelein — har move apne aap local storage mein save ho jayega.
            </p>
            <RippleButton
              type="button"
              onClick={onClose}
              className="mt-4 min-h-[44px] cursor-pointer rounded-full px-6 text-[14px] font-bold text-[#1a1630]"
              style={{ backgroundColor: accent }}
            >
              Thik Hai
            </RippleButton>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Board State Transition Canvas */}
            <div className="rounded-2xl border border-white/10 bg-[#111830] p-3">
              <div className="mx-auto aspect-square w-full max-w-[320px]">
                {replay.gameMode === 'ludo' ? (
                  <svg
                    viewBox={hasExtraDocks ? '-4.1 -4.1 23.2 23.2' : '-0.25 -0.25 15.5 15.5'}
                    className="h-full w-full overflow-visible"
                    role="img"
                    aria-label="Ludo board replay state"
                  >
                    {/* Board Background */}
                    <rect
                      x={0}
                      y={0}
                      width={15}
                      height={15}
                      rx={0.5}
                      fill="#1a223b"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth={0.1}
                    />

                    {/* Outer 52-Cell Path */}
                    {PATH.map(([c, r], idx) => {
                      const startPlayer = START.findIndex((s) => s === idx);
                      const isStart = startPlayer >= 0 && startPlayer < 4;
                      const isSafe = SAFE.has(idx);
                      return (
                        <g key={`p-${idx}`}>
                          <rect
                            x={c + 0.04}
                            y={r + 0.04}
                            width={0.92}
                            height={0.92}
                            rx={0.12}
                            fill={
                              isStart
                                ? `${CSSCOL[startPlayer]}55`
                                : isSafe
                                  ? '#2b365c'
                                  : '#202948'
                            }
                            stroke="rgba(255,255,255,0.1)"
                            strokeWidth={0.04}
                          />
                          {isSafe && (
                            <circle
                              cx={c + 0.5}
                              cy={r + 0.5}
                              r={0.14}
                              fill={isStart ? CSSCOL[startPlayer] : '#ffd166'}
                              opacity={0.75}
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* 4 Corner Yards */}
                    {LUDO_CORNER_BOXES.map(({ player, x, y }) => {
                      const pc = CSSCOL[player];
                      const active = replay.playerModes[player] !== 'off';
                      return (
                        <g key={`yard-${player}`} opacity={active ? 1 : 0.35}>
                          <rect
                            x={x + 0.08}
                            y={y + 0.08}
                            width={5.84}
                            height={5.84}
                            rx={0.35}
                            fill={`${pc}26`}
                            stroke={pc}
                            strokeWidth={0.1}
                          />
                          <rect
                            x={x + 0.85}
                            y={y + 0.85}
                            width={4.3}
                            height={4.3}
                            rx={0.28}
                            fill="#141a2e"
                          />
                          {BASE_CELLS[player].map(([bx, by], bIdx) => (
                            <circle
                              key={`b-${player}-${bIdx}`}
                              cx={bx + 0.5}
                              cy={by + 0.5}
                              r={0.44}
                              fill={`${pc}33`}
                              stroke={pc}
                              strokeWidth={0.06}
                            />
                          ))}
                        </g>
                      );
                    })}

                    {/* Extra Perimeter Docks for 6P–10P */}
                    {hasExtraDocks &&
                      LUDO_EXTRA_DOCK_BOXES.map(({ player, x, y, w, h }) => {
                        if (replay.playerModes[player] === 'off') return null;
                        const pc = CSSCOL[player];
                        return (
                          <g key={`dock-${player}`}>
                            <rect
                              x={x}
                              y={y}
                              width={w}
                              height={h}
                              rx={0.25}
                              fill={`${pc}22`}
                              stroke={pc}
                              strokeWidth={0.08}
                            />
                            {BASE_CELLS[player].map(([bx, by], bIdx) => (
                              <circle
                                key={`eb-${player}-${bIdx}`}
                                cx={bx + 0.5}
                                cy={by + 0.5}
                                r={0.35}
                                fill={`${pc}33`}
                              />
                            ))}
                          </g>
                        );
                      })}

                    {/* 4 Home Lanes */}
                    {[0, 1, 2, 3].map((pl) =>
                      HOME[pl].map(([c, r], idx) => (
                        <rect
                          key={`hl-${pl}-${idx}`}
                          x={c + 0.05}
                          y={r + 0.05}
                          width={0.9}
                          height={0.9}
                          rx={0.12}
                          fill={`${CSSCOL[pl]}44`}
                          stroke={CSSCOL[pl]}
                          strokeWidth={0.05}
                        />
                      )),
                    )}

                    {/* Center 3x3 Home Diamond */}
                    <polygon points="6,6 9,6 7.5,7.5" fill={`${CSSCOL[1]}88`} />
                    <polygon points="9,6 9,9 7.5,7.5" fill={`${CSSCOL[2]}88`} />
                    <polygon points="9,9 6,9 7.5,7.5" fill={`${CSSCOL[3]}88`} />
                    <polygon points="6,9 6,6 7.5,7.5" fill={`${CSSCOL[0]}88`} />
                    <rect
                      x={6}
                      y={6}
                      width={3}
                      height={3}
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth={0.07}
                    />

                    {/* Move Vector Overlay */}
                    {moveVector && (
                      <line
                        x1={moveVector.x1}
                        y1={moveVector.y1}
                        x2={moveVector.x2}
                        y2={moveVector.y2}
                        stroke={moveVector.color}
                        strokeWidth={0.16}
                        strokeDasharray="0.26 0.18"
                        strokeLinecap="round"
                        opacity={0.85}
                      />
                    )}

                    {/* Animated Tokens */}
                    {tokenRenderList.map((tk) => {
                      const pc = CSSCOL[tk.player] ?? '#ffd166';
                      return (
                        <g
                          key={tk.key}
                          style={{
                            transform: `translate(${tk.x}px, ${tk.y}px)`,
                            transition: `transform ${transitionMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                          }}
                        >
                          {tk.isMoved && (
                            <circle
                              r={0.54}
                              fill="none"
                              stroke="#ffd166"
                              strokeWidth={0.11}
                              opacity={0.9}
                            />
                          )}
                          <circle
                            r={0.34}
                            fill={pc}
                            stroke="#ffffff"
                            strokeWidth={0.09}
                          />
                        </g>
                      );
                    })}
                  </svg>
                ) : (
                  <svg
                    viewBox="-0.25 -0.25 10.5 11.45"
                    className="h-full w-full overflow-visible"
                    role="img"
                    aria-label="Snakes and Ladders board replay state"
                  >
                    <rect
                      x={0}
                      y={0}
                      width={10}
                      height={10}
                      rx={0.28}
                      fill="#1a223b"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth={0.08}
                    />

                    {/* 100 Squares */}
                    {Array.from({ length: 100 }, (_, i) => {
                      const sq = i + 1;
                      const { row, col } = squareToRowCol(sq);
                      const alt = (row + col) % 2 === 0;
                      return (
                        <g key={`sq-${sq}`}>
                          <rect
                            x={col + 0.03}
                            y={row + 0.03}
                            width={0.94}
                            height={0.94}
                            rx={0.08}
                            fill={
                              sq === 100
                                ? '#ffd16638'
                                : sq === 1
                                  ? '#16c76830'
                                  : alt
                                    ? '#222b4a'
                                    : '#1a223b'
                            }
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth={0.03}
                          />
                          <text
                            x={col + 0.16}
                            y={row + 0.36}
                            fontSize={0.26}
                            fontWeight={700}
                            fill={sq === 100 ? '#ffd166' : 'rgba(238,241,255,0.45)'}
                          >
                            {sq}
                          </text>
                        </g>
                      );
                    })}

                    {/* Ladders */}
                    {LADDERS.map((lad) => {
                      const a = squareToRowCol(lad.from);
                      const b = squareToRowCol(lad.to);
                      return (
                        <line
                          key={`lad-${lad.from}`}
                          x1={a.col + 0.5}
                          y1={a.row + 0.5}
                          x2={b.col + 0.5}
                          y2={b.row + 0.5}
                          stroke="#f6cf78"
                          strokeWidth={0.14}
                          strokeDasharray="0.16 0.14"
                          opacity={0.78}
                        />
                      );
                    })}

                    {/* Snakes */}
                    {SNAKES.map((snk) => {
                      const a = squareToRowCol(snk.from);
                      const b = squareToRowCol(snk.to);
                      const x1 = a.col + 0.5;
                      const y1 = a.row + 0.5;
                      const x2 = b.col + 0.5;
                      const y2 = b.row + 0.5;
                      const cx = (x1 + x2) / 2 + snk.bend * 0.9;
                      const cy = (y1 + y2) / 2;
                      return (
                        <path
                          key={`snk-${snk.from}`}
                          d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                          fill="none"
                          stroke="#ff5c8a"
                          strokeWidth={0.13}
                          strokeLinecap="round"
                          opacity={0.75}
                        />
                      );
                    })}

                    {/* Staging Apron for square 0 */}
                    <rect
                      x={0}
                      y={10.12}
                      width={10}
                      height={0.85}
                      rx={0.2}
                      fill="#141a2e"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth={0.05}
                    />

                    {/* Move Vector */}
                    {moveVector && (
                      <line
                        x1={moveVector.x1}
                        y1={moveVector.y1}
                        x2={moveVector.x2}
                        y2={moveVector.y2}
                        stroke={moveVector.color}
                        strokeWidth={0.14}
                        strokeDasharray="0.22 0.14"
                        strokeLinecap="round"
                      />
                    )}

                    {/* Animated Player Tokens */}
                    {tokenRenderList.map((tk) => {
                      const pc = CSSCOL[tk.player] ?? '#ffd166';
                      return (
                        <g
                          key={tk.key}
                          style={{
                            transform: `translate(${tk.x}px, ${tk.y}px)`,
                            transition: `transform ${transitionMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                          }}
                        >
                          {tk.isMoved && (
                            <circle
                              r={0.42}
                              fill="none"
                              stroke="#ffd166"
                              strokeWidth={0.09}
                            />
                          )}
                          <circle
                            r={0.27}
                            fill={pc}
                            stroke="#ffffff"
                            strokeWidth={0.07}
                          />
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>

            {/* Active Move Summary Card */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#22283a] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                {showPlayerFlags && (
                  <CountryFlag
                    code={playerFlags[activeEvent.turnPlayer] ?? 'US'}
                    className="h-3.5 w-5 shrink-0"
                  />
                )}
                <span
                  className="h-3 w-3 shrink-0 rounded-[4px]"
                  style={{ backgroundColor: CSSCOL[activeEvent.turnPlayer] ?? accent }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#aeb6d6] tabular-nums">
                    Step {clampedStep} / {maxStep}
                  </div>
                  <div className="truncate text-[13px] font-extrabold text-[#eef1ff]">
                    {activeEvent.summary}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#141a2e] px-2.5 py-1.5 text-[13px] font-black text-[#ffd166] tabular-nums">
                <Dices className="h-4 w-4" aria-hidden="true" />
                <span>{activeEvent.dice ?? '—'}</span>
              </div>
            </div>

            {/* Scrubber Slider */}
            <div className="px-1">
              <input
                type="range"
                aria-label="Replay step scrubber"
                min={0}
                max={maxStep}
                step={1}
                value={clampedStep}
                onChange={(e) => {
                  setPlaying(false);
                  setStep(Number(e.target.value));
                }}
                className="h-2 w-full cursor-pointer appearance-none rounded-full outline-none"
                style={{
                  accentColor: accent,
                  background: `linear-gradient(to right, ${accent} 0%, ${accent} ${
                    maxStep > 0 ? (clampedStep / maxStep) * 100 : 0
                  }%, rgba(255,255,255,0.16) ${
                    maxStep > 0 ? (clampedStep / maxStep) * 100 : 0
                  }%, rgba(255,255,255,0.16) 100%)`,
                }}
              />
            </div>

            {/* Transport & Speed Controls */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-center gap-1.5">
                <RippleButton
                  type="button"
                  disabled={clampedStep === 0}
                  onClick={() => {
                    setPlaying(false);
                    setStep(0);
                  }}
                  aria-label="Jump to start"
                  className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl border border-white/12 bg-[#22283a] text-[#eef1ff] hover:bg-[#2c3348] disabled:cursor-default disabled:opacity-40"
                >
                  <SkipBack className="h-4 w-4" aria-hidden="true" />
                </RippleButton>
                <RippleButton
                  type="button"
                  disabled={clampedStep === 0}
                  onClick={() => {
                    setPlaying(false);
                    setStep((s) => Math.max(0, s - 1));
                  }}
                  aria-label="Previous move"
                  className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl border border-white/12 bg-[#22283a] text-[#eef1ff] hover:bg-[#2c3348] disabled:cursor-default disabled:opacity-40"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </RippleButton>
                <RippleButton
                  type="button"
                  onClick={() => {
                    if (!playing && clampedStep >= maxStep) {
                      setStep(0);
                    }
                    setPlaying((p) => !p);
                  }}
                  aria-label={playing ? 'Pause replay' : 'Play replay'}
                  className="flex h-11 min-w-[104px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-black text-[#1a1630] shadow-[0_4px_14px_rgba(0,0,0,0.4)] hover:brightness-105"
                  style={{ backgroundColor: accent }}
                >
                  {playing ? (
                    <>
                      <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>{clampedStep >= maxStep ? 'Replay' : 'Play'}</span>
                    </>
                  )}
                </RippleButton>
                <RippleButton
                  type="button"
                  disabled={clampedStep >= maxStep}
                  onClick={() => {
                    setPlaying(false);
                    setStep((s) => Math.min(maxStep, s + 1));
                  }}
                  aria-label="Next move"
                  className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl border border-white/12 bg-[#22283a] text-[#eef1ff] hover:bg-[#2c3348] disabled:cursor-default disabled:opacity-40"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </RippleButton>
                <RippleButton
                  type="button"
                  disabled={clampedStep >= maxStep}
                  onClick={() => {
                    setPlaying(false);
                    setStep(maxStep);
                  }}
                  aria-label="Jump to end"
                  className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl border border-white/12 bg-[#22283a] text-[#eef1ff] hover:bg-[#2c3348] disabled:cursor-default disabled:opacity-40"
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                </RippleButton>
              </div>

              {/* Speed Controls */}
              <div
                role="group"
                aria-label="Replay playback speed"
                className="flex items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#111830] p-1"
              >
                {REPLAY_SPEEDS.map((spd) => {
                  const selected = speed === spd;
                  return (
                    <RippleButton
                      key={spd}
                      type="button"
                      onClick={() => setSpeed(spd)}
                      className="min-h-[36px] min-w-[44px] cursor-pointer rounded-lg px-2 text-[12px] font-extrabold tabular-nums transition-colors"
                      style={{
                        backgroundColor: selected ? accent : 'transparent',
                        color: selected ? '#1a1630' : '#aeb6d6',
                      }}
                    >
                      {spd}x
                    </RippleButton>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Move History Strip */}
            <div className="max-h-[140px] divide-y divide-white/8 overflow-y-auto rounded-2xl border border-white/10 bg-[#111830]">
              {moves.map((mv, idx) => {
                const selected = idx === clampedStep;
                const pc = CSSCOL[mv.turnPlayer] ?? '#ffd166';
                return (
                  <button
                    key={mv.step}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setStep(idx);
                    }}
                    className="flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-[12px] transition-colors hover:bg-white/6"
                    style={{
                      backgroundColor: selected ? `${accent}1c` : 'transparent',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-6 shrink-0 text-[11px] font-bold text-[#8e98bd] tabular-nums">
                        #{mv.step}
                      </span>
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                        style={{ backgroundColor: pc }}
                        aria-hidden="true"
                      />
                      <span
                        className={`truncate ${
                          selected ? 'font-extrabold text-[#eef1ff]' : 'font-semibold text-[#c7d0ee]'
                        }`}
                      >
                        {mv.summary}
                      </span>
                    </div>
                    {mv.dice !== null && (
                      <span className="shrink-0 text-[11px] font-bold text-[#ffd166] tabular-nums">
                        [{mv.dice}]
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
