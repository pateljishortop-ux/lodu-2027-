import { Flag, Home, Sparkles, Swords } from 'lucide-react';
import { MascotSvg } from './CornerAvatarCard';
import { CountryFlag } from './CountryFlag';
import { CSSCOL, NAMES } from '../game/constants';
import { CountryCode } from '../game/countryFlags';
import { MilestoneEvent, MilestoneType } from '../game/ludoEngine';

interface MilestonePopupProps {
  event: MilestoneEvent;
  countryFlag?: CountryCode;
  showFlag?: boolean;
}

function MilestoneIcon({ type }: { type: MilestoneType }) {
  if (type === 'first_home') {
    return <Home className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (type === 'first_capture') {
    return <Swords className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (type === 'snakes_halfway') {
    return <Flag className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  return <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />;
}

export function MilestonePopup({
  event,
  countryFlag,
  showFlag = true,
}: MilestonePopupProps) {
  const playerColor = CSSCOL[event.player] ?? '#ffd166';
  const playerName = NAMES[event.player] ?? 'Player';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${playerName}: ${event.title} ${event.subtitle}`}
      className="pointer-events-none fixed inset-x-0 top-14 z-30 flex justify-center px-3 sm:top-16"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div
        key={event.id}
        className="milestone-card-enter relative flex w-auto max-w-[min(390px,92vw)] items-center gap-3.5 overflow-hidden rounded-[24px] border bg-[#141c34]/95 px-4 py-3 shadow-[0_18px_42px_rgba(0,0,0,0.68)]"
        style={{
          borderColor: `${playerColor}88`,
          boxShadow: `0 18px 42px rgba(0,0,0,0.68), 0 0 28px ${playerColor}3D`,
        }}
      >
        {/* Subtle team-colored top highlight strip */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${playerColor}, transparent)`,
          }}
        />

        {/* Enlarged Avatar Medallion with Halo Ring */}
        <div className="relative shrink-0">
          <span
            aria-hidden="true"
            className="milestone-halo-ring pointer-events-none absolute -inset-1.5 rounded-full border-2"
            style={{
              borderColor: playerColor,
              boxShadow: `0 0 18px ${playerColor}99`,
            }}
          />
          <div
            className="milestone-avatar-pop relative h-16 w-16 rounded-full p-1 sm:h-20 sm:w-20"
            style={{
              backgroundColor: playerColor,
              boxShadow: `0 6px 20px ${playerColor}66`,
            }}
          >
            <MascotSvg player={event.player} />
          </div>
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-[#141c34] text-[#111830] shadow-md sm:h-7 sm:w-7"
            style={{ backgroundColor: '#ffd166' }}
          >
            <MilestoneIcon type={event.type} />
          </span>
        </div>

        {/* Player Identity & Milestone Details */}
        <div className="min-w-0 flex-1 pr-1">
          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#111830]"
              style={{ backgroundColor: '#ffd166' }}
            >
              Milestone
            </span>
            {showFlag && countryFlag && (
              <CountryFlag code={countryFlag} className="h-3.5 w-5 rounded-[3px]" />
            )}
          </div>

          <div className="font-display mt-1 truncate text-[22px] font-black leading-none tracking-tight text-[#eef1ff] sm:text-[24px]">
            {playerName}
          </div>

          <div
            className="mt-1 truncate text-[13px] font-extrabold leading-tight sm:text-[14px]"
            style={{ color: playerColor }}
          >
            {event.title}
          </div>

          <div className="mt-0.5 truncate text-[11px] font-semibold text-[#c7d0ee] sm:text-[12px]">
            {event.subtitle}
          </div>
        </div>

        {/* Compositor-only Auto-Dismiss Indicator Bar */}
        <div
          aria-hidden="true"
          className="milestone-timer-bar pointer-events-none absolute inset-x-0 bottom-0 h-[3px]"
          style={{ backgroundColor: playerColor }}
        />
      </div>
    </div>
  );
}
