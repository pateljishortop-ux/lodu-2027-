import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dices,
  HelpCircle,
  Play,
  Star,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { HubGame } from './MainMenu';
import { RippleButton } from './MaterialPrimitives';
import { PIPS } from '../game/constants';

interface HowToPlayOverlayProps {
  game: HubGame;
  accent: string;
  isFirstTime: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

interface StepInfo {
  title: string;
  subtitle: string;
  description: string;
  hint: string;
}

const GAME_TUTORIAL_META: Record<
  HubGame,
  {
    name: string;
    badge: string;
    Icon: typeof Dices;
    steps: [StepInfo, StepInfo, StepInfo];
  }
> = {
  ludo: {
    name: '3D Ludo',
    badge: 'How to Play · 3D Ludo',
    Icon: Dices,
    steps: [
      {
        title: 'Roll a 6 to Enter',
        subtitle: 'Step 1 of 3 · Dice & Yard',
        description:
          'Tap Roll Dice on your turn. Rolling a 6 brings a 3D character out of the Yard and awards a bonus roll!',
        hint: 'Try it: Tap Roll Dice below to unlock your token',
      },
      {
        title: 'Capture Rivals & Use Safe Stars',
        subtitle: 'Step 2 of 3 · Combat & Safety',
        description:
          'Tap a glowing token or quick chip to hop forward. Land on enemy tokens to send them back (bonus roll!), or rest on Star tiles safely.',
        hint: 'Try it: Tap your glowing Red token to advance',
      },
      {
        title: 'Race All 4 Tokens Home',
        subtitle: 'Step 3 of 3 · Victory',
        description:
          'Guide all 4 characters into the center Ghar triangle first. Drag the 3D board anytime to rotate or pinch to zoom.',
        hint: 'Try it: Tap to send the final token into Ghar',
      },
    ],
  },
  snakes: {
    name: 'साँप-सीढ़ी 3D',
    badge: 'How to Play · Saap-Seedhi',
    Icon: TrendingUp,
    steps: [
      {
        title: 'Roll & Climb Toward 100',
        subtitle: 'Step 1 of 3 · Dice & Bonus Turns',
        description:
          'Roll the dice to move your 3D Hero across squares 1 to 100. Rolling a 6 gives you an extra bonus turn!',
        hint: 'Try it: Tap Roll Dice to see a 6 bonus move',
      },
      {
        title: 'Climb Ladders, Dodge Snakes',
        subtitle: 'Step 2 of 3 · Shortcuts & Traps',
        description:
          'Land at the base of a wooden ladder to shoot up rows. Avoid a snake head—or you will slide all the way down to its tail!',
        hint: 'Try it: Test both Ladder Climb and Snake Slide',
      },
      {
        title: 'Exact Roll Finishes at 100',
        subtitle: 'Step 3 of 3 · Winning Rule',
        description:
          'To win on Square 100, you must roll the exact remaining steps. Bigger rolls stay put until your next turn.',
        hint: 'Try it: Compare an exact roll vs an overshoot roll',
      },
    ],
  },
};

function MiniDice({ value }: { value: number }) {
  const pips = PIPS[value] || PIPS[6];
  return (
    <svg viewBox="0 0 100 100" className="h-9 w-9" aria-hidden="true">
      {pips.map(([px, py], i) => (
        <circle
          key={i}
          cx={px * 100}
          cy={py * 100}
          r={value === 1 ? 14 : 10}
          fill={value === 1 ? '#ff3b5c' : '#eef1ff'}
        />
      ))}
    </svg>
  );
}

function LudoDemo({ step, accent, onInteracted }: { step: number; accent: string; onInteracted: () => void }) {
  const [rolled6, setRolled6] = useState(false);
  const [trackPos, setTrackPos] = useState(0);
  const [gharDone, setGharDone] = useState(false);

  if (step === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#111830] p-4">
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#ff3b5c]/35 bg-[#1b2442] px-3 py-2">
            <span
              className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-black text-white shadow"
              style={{ backgroundColor: '#ff3b5c' }}
            >
              R1
            </span>
            <div>
              <div className="text-[12px] font-extrabold text-[#eef1ff]">
                {rolled6 ? 'Unlocked on Track!' : 'Waiting in Yard'}
              </div>
              <div className="text-[11px] text-[#aeb6d6]">
                {rolled6 ? 'Bonus Turn Earned' : 'Needs a 6 to exit'}
              </div>
            </div>
          </div>

          <RippleButton
            type="button"
            onClick={() => {
              setRolled6(true);
              onInteracted();
            }}
            className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl px-4 text-[13px] font-black text-[#1a1630] shadow-md"
            style={{ backgroundColor: accent }}
          >
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#161e36]">
              {rolled6 ? (
                <MiniDice value={6} />
              ) : (
                <Dices className="h-5 w-5 text-[#ffd166]" aria-hidden="true" />
              )}
            </div>
            <span>{rolled6 ? 'Rolled 6!' : 'Roll Dice'}</span>
          </RippleButton>
        </div>
      </div>
    );
  }

  if (step === 1) {
    const tiles = [
      { label: 'Start', safe: false },
      { label: 'Step 2', safe: false },
      { label: 'Rival', rival: trackPos < 2 },
      { label: 'Safe', safe: true },
    ];
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#111830] p-4">
        <div className="grid w-full grid-cols-4 gap-2">
          {tiles.map((t, idx) => {
            const hasHero = trackPos === idx;
            return (
              <div
                key={t.label}
                className="relative flex h-14 flex-col items-center justify-center rounded-xl border text-[11px] font-bold"
                style={{
                  backgroundColor: t.safe ? '#16c7681f' : '#1b2442',
                  borderColor: hasHero ? accent : t.safe ? '#16c76866' : 'rgba(255,255,255,0.1)',
                }}
              >
                {t.safe && <Star className="h-4 w-4 text-[#16c768]" aria-hidden="true" />}
                {t.rival && !hasHero && (
                  <span className="h-5 w-5 rounded-full border-2 border-white/60 bg-[#19d3ff]" />
                )}
                {hasHero && (
                  <span
                    className="grid h-7 w-7 place-items-center rounded-full border-2 border-white text-[10px] font-black text-white shadow"
                    style={{ backgroundColor: '#ff3b5c' }}
                  >
                    R1
                  </span>
                )}
                <span className="mt-0.5 text-[10px] text-[#aeb6d6]">{t.label}</span>
              </div>
            );
          })}
        </div>
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[12px] font-bold text-[#ffd166]">
            {trackPos === 2
              ? 'Captured Blue! Bonus Roll!'
              : trackPos === 3
                ? 'Safe on Star Tile!'
                : 'Tap button to hop forward'}
          </span>
          <RippleButton
            type="button"
            onClick={() => {
              setTrackPos((p) => (p >= 3 ? 0 : p + 1));
              onInteracted();
            }}
            className="min-h-[38px] cursor-pointer rounded-full px-4 text-[12px] font-black text-[#1a1630]"
            style={{ backgroundColor: accent }}
          >
            {trackPos >= 3 ? 'Reset Track' : 'Move R1'}
          </RippleButton>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#111830] p-4">
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {[0, 1, 2, 3].map((i) => {
            const inside = i < 3 || gharDone;
            return (
              <span
                key={i}
                className="grid h-8 w-8 place-items-center rounded-full border-2 text-[11px] font-black transition-transform"
                style={{
                  backgroundColor: inside ? '#ff3b5c' : 'transparent',
                  borderColor: inside ? '#ffffff' : 'rgba(255,255,255,0.25)',
                  color: '#ffffff',
                  transform: inside ? 'scale(1)' : 'scale(0.9)',
                }}
              >
                {inside ? '✓' : '4'}
              </span>
            );
          })}
        </div>
        <RippleButton
          type="button"
          onClick={() => {
            setGharDone((v) => !v);
            onInteracted();
          }}
          className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-[12px] font-black text-[#1a1630]"
          style={{ backgroundColor: gharDone ? '#16c768' : accent }}
        >
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <span>{gharDone ? '4/4 Ghar · Win!' : 'Send #4 Home'}</span>
        </RippleButton>
      </div>
    </div>
  );
}

function SnakesDemo({ step, accent, onInteracted }: { step: number; accent: string; onInteracted: () => void }) {
  const [sq, setSq] = useState(1);
  const [boardTest, setBoardTest] = useState<'idle' | 'ladder' | 'snake'>('idle');
  const [exactResult, setExactResult] = useState<'idle' | 'win' | 'bounce'>('idle');

  if (step === 0) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111830] p-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#aeb6d6]">
            Hero Square
          </div>
          <div className="font-display text-[26px] font-black leading-none text-[#ffd166] tabular-nums">
            {sq} / 100
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#16c768]">
            {sq === 7 ? 'Rolled 6 · Bonus Roll Ready!' : sq > 7 ? 'Rolled 4 · Advancing!' : 'Tap to test roll'}
          </div>
        </div>

        <RippleButton
          type="button"
          onClick={() => {
            setSq((s) => (s === 1 ? 7 : s === 7 ? 11 : 1));
            onInteracted();
          }}
          className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-2xl px-4 text-[13px] font-black text-[#1a1630]"
          style={{ backgroundColor: accent }}
        >
          <Dices className="h-5 w-5" aria-hidden="true" />
          <span>{sq === 1 ? 'Roll 6' : sq === 7 ? 'Bonus Roll' : 'Reset'}</span>
        </RippleButton>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111830] p-4">
        <div className="grid grid-cols-2 gap-2">
          <RippleButton
            type="button"
            onClick={() => {
              setBoardTest('ladder');
              onInteracted();
            }}
            className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#16c768]/50 bg-[#16c768]/15 px-3 text-[12px] font-extrabold text-[#16c768]"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
            <span>Ladder 14 → 48</span>
          </RippleButton>
          <RippleButton
            type="button"
            onClick={() => {
              setBoardTest('snake');
              onInteracted();
            }}
            className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#ff3b5c]/50 bg-[#ff3b5c]/15 px-3 text-[12px] font-extrabold text-[#ff3b5c]"
          >
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
            <span>Snake 62 → 19</span>
          </RippleButton>
        </div>
        <div className="rounded-xl bg-[#1b2442] px-3 py-2 text-center text-[12px] font-bold text-[#eef1ff]">
          {boardTest === 'ladder'
            ? 'Climbed up to Square 48!'
            : boardTest === 'snake'
              ? 'Oops! Slid down to Square 19!'
              : 'Tap either tile above to preview movement'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-[#111830] p-4">
      <div className="flex items-center justify-between text-[12px] font-bold">
        <span className="text-[#aeb6d6]">Currently on Square 97 (Need 3)</span>
        <span className="text-[#ffd166]">
          {exactResult === 'win' ? '100 · Victory!' : exactResult === 'bounce' ? 'Stays at 97' : 'Pick a roll'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <RippleButton
          type="button"
          onClick={() => {
            setExactResult('win');
            onInteracted();
          }}
          className="min-h-[42px] cursor-pointer rounded-xl px-3 text-[12px] font-black text-[#1a1630]"
          style={{ backgroundColor: exactResult === 'win' ? '#16c768' : accent }}
        >
          Roll 3 (Exact!)
        </RippleButton>
        <RippleButton
          type="button"
          onClick={() => {
            setExactResult('bounce');
            onInteracted();
          }}
          className="min-h-[42px] cursor-pointer rounded-xl border border-white/15 bg-[#1b2442] px-3 text-[12px] font-bold text-[#eef1ff]"
        >
          Roll 5 (Too High)
        </RippleButton>
      </div>
    </div>
  );
}

export function HowToPlayOverlay({
  game,
  accent,
  isFirstTime,
  onComplete,
  onSkip,
}: HowToPlayOverlayProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [interactedSteps, setInteractedSteps] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setStepIndex(0);
    setInteractedSteps({});
  }, [game]);

  const meta = GAME_TUTORIAL_META[game];
  const step = meta.steps[stepIndex];
  const isLastStep = stepIndex === meta.steps.length - 1;
  const Icon = meta.Icon;

  const markInteracted = () => {
    setInteractedSteps((prev) => (prev[stepIndex] ? prev : { ...prev, [stepIndex]: true }));
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#090c16]/75 p-4"
      style={{
        paddingTop: 'max(16px, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${meta.name} How to Play`}
        className="m3-sheet-enter box-border flex w-[min(480px,100%)] flex-col gap-4 rounded-[28px] border border-white/14 bg-[#181d2c]/96 p-5 shadow-[0_20px_54px_rgba(0,0,0,0.72)] sm:p-6"
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl"
              style={{ backgroundColor: `${accent}24`, color: accent }}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#aeb6d6]">
                <HelpCircle className="h-3.5 w-3.5" style={{ color: accent }} aria-hidden="true" />
                <span>{meta.badge}</span>
              </div>
              <h2 className="m-0 mt-0.5 text-[20px] font-black leading-tight text-[#eef1ff]">
                {step.title}
              </h2>
            </div>
          </div>

          <RippleButton
            type="button"
            onClick={onSkip}
            aria-label="Skip tutorial"
            className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/12 bg-[#22283a] px-3 text-[12px] font-bold text-[#aeb6d6] hover:bg-white/10 hover:text-[#eef1ff]"
          >
            <span>Skip</span>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </RippleButton>
        </div>

        {/* Step Indicator Bars */}
        <div className="flex items-center gap-2">
          {meta.steps.map((s, idx) => {
            const active = idx === stepIndex;
            const done = idx < stepIndex || Boolean(interactedSteps[idx]);
            return (
              <button
                key={s.title}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Go to step ${idx + 1}`}
                className="h-2 flex-1 cursor-pointer rounded-full transition-all"
                style={{
                  backgroundColor: active ? accent : done ? `${accent}70` : 'rgba(255,255,255,0.14)',
                }}
              />
            );
          })}
          <span className="ml-1 shrink-0 text-[11px] font-bold text-[#aeb6d6] tabular-nums">
            {stepIndex + 1}/{meta.steps.length}
          </span>
        </div>

        {/* Description Card */}
        <div className="rounded-2xl border border-white/8 bg-[#22283a] p-4">
          <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: accent }}>
            {step.subtitle}
          </div>
          <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-[#dce4ff]">{step.description}</p>
        </div>

        {/* Interactive Mini Sandbox */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-1 text-[12px] font-bold">
            <span className="text-[#ffd166]">{step.hint}</span>
            {interactedSteps[stepIndex] && (
              <span className="inline-flex items-center gap-1 text-[#16c768]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tried!</span>
              </span>
            )}
          </div>

          {game === 'ludo' && (
            <LudoDemo step={stepIndex} accent={accent} onInteracted={markInteracted} />
          )}
          {game === 'snakes' && (
            <SnakesDemo step={stepIndex} accent={accent} onInteracted={markInteracted} />
          )}
        </div>

        {/* Footer Navigation Buttons */}
        <div className="flex items-center justify-between gap-2.5 pt-1">
          <RippleButton
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="flex min-h-[46px] cursor-pointer items-center justify-center gap-1 rounded-full border border-white/12 bg-[#22283a] px-4 text-[13px] font-bold text-[#eef1ff] hover:bg-[#2c3348] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </RippleButton>

          {isLastStep ? (
            <RippleButton
              type="button"
              onClick={onComplete}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-black text-[#1a1630] shadow-[0_6px_18px_rgba(0,0,0,0.42)] hover:brightness-105"
              style={{ backgroundColor: accent }}
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>{isFirstTime ? `Start ${meta.name}` : 'Got It, Let’s Play!'}</span>
            </RippleButton>
          ) : (
            <RippleButton
              type="button"
              onClick={() => setStepIndex((i) => Math.min(meta.steps.length - 1, i + 1))}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 text-[14px] font-black text-[#1a1630] shadow-[0_6px_18px_rgba(0,0,0,0.42)] hover:brightness-105"
              style={{ backgroundColor: accent }}
            >
              <span>Next Step</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </RippleButton>
          )}
        </div>
      </section>
    </div>
  );
}
