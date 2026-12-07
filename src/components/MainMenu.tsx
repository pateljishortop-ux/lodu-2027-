import {
  BarChart3,
  BookOpen,
  Bot,
  Dices,
  Film,
  Flag,
  Gamepad2,
  HelpCircle,
  Play,
  Settings,
  Trees,
  TrendingUp,
  Trophy,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CountryFlag } from './CountryFlag';
import { DailyBonusButton } from './DailyRewardModal';
import { RippleButton } from './MaterialPrimitives';
import { PWAInstallButton, ShareWebLinkButton } from './PWAControls';
import { NAMES } from '../game/constants';
import { CountryCode } from '../game/countryFlags';
import { DailyRewardState } from '../game/dailyRewards';
import { PlayerStatsMap } from '../game/stats';
import { getBoardTheme } from '../game/themes';

export type HubGame = 'ludo' | 'snakes';

interface MainMenuProps {
  accent: string;
  soundOn: boolean;
  hubGame: HubGame;
  onSelectHubGame: (game: HubGame) => void;
  stats: PlayerStatsMap;
  onPlayPrimary: () => void;
  onPlaySecondary: () => void;
  onPlayAuto: () => void;
  onOpenTournament: () => void;
  onOpenReplay: () => void;
  replayMoveCount: number;
  onOpenSettings: () => void;
  onOpenFlags: () => void;
  onOpenThemes: () => void;
  onOpenHighScore: () => void;
  onOpenRules: () => void;
  onOpenGuide: () => void;
  onOpenDailyRewards: () => void;
  onToggleSound: () => void;
  playerFlags: CountryCode[];
  showPlayerFlags: boolean;
  activeThemeId: string;
  rewardState: DailyRewardState;
}

const GAME_META: Record<
  HubGame,
  {
    title: string;
    subtitle: string;
    playLabel: string;
    highlightTitle: string;
    highlightDesc: string;
  }
> = {
  ludo: {
    title: '3D LUDO',
    subtitle: '2P to 10P Multiplayer · Scenic 3D Trees · 20 Themes',
    playLabel: 'Play Ludo',
    highlightTitle: 'Up to 10 Players & Scenic Garden',
    highlightDesc:
      'Play 2P, 4P, 6P, 8P or 10P with live perimeter docks, 3D trees & flowers around the board, and 20 colorful High-CPM country themes.',
  },
  snakes: {
    title: 'साँप-सीढ़ी 3D',
    subtitle: '1–100 3D Board · Up to 10 Players · 20 Themes',
    playLabel: 'Play Saap-Seedhi',
    highlightTitle: 'Climb Ladders, Dodge Snakes',
    highlightDesc:
      'Classic 1–100 Snakes & Ladders board in full 3D for 2P–10P squads, surrounded by swaying trees, wooden ladders, and 3D snakes.',
  },
};

const HUB_GAMES: Array<{ id: HubGame; label: string; Icon: typeof Dices }> = [
  { id: 'ludo', label: '3D Ludo', Icon: Dices },
  { id: 'snakes', label: 'साँप-सीढ़ी', Icon: TrendingUp },
];

function HeroEmblemSvg() {
  return (
    <svg viewBox="0 0 120 96" className="h-16 w-20 shrink-0 sm:h-20 sm:w-24 lg:h-24 lg:w-28" aria-hidden="true">
      <ellipse cx="60" cy="84" rx="44" ry="8" fill="rgba(6, 10, 24, 0.45)" />
      <g transform="translate(14, 14)">
        <polygon points="28,4 52,17 28,30 4,17" fill="#ffffff" />
        <polygon points="4,17 28,30 28,58 4,45" fill="#dfe6f7" />
        <polygon points="52,17 28,30 28,58 52,45" fill="#c3cee8" />
        <circle cx="28" cy="17" r="4.2" fill="#ff3b5c" />
        <circle cx="12" cy="30" r="2.8" fill="#182144" />
        <circle cx="20" cy="44" r="2.8" fill="#182144" />
        <circle cx="36" cy="34" r="2.8" fill="#182144" />
        <circle cx="44" cy="29" r="2.8" fill="#182144" />
        <circle cx="40" cy="42" r="2.8" fill="#182144" />
      </g>
      <g transform="translate(64, 10)">
        <ellipse cx="24" cy="64" rx="18" ry="7" fill="#d92646" />
        <path d="M9,62 C9,44 16,35 24,35 C32,35 39,44 39,62 Z" fill="#ff3b5c" />
        <circle cx="24" cy="23" r="13" fill="#ff3b5c" />
        <ellipse cx="19" cy="18" rx="4.5" ry="3" transform="rotate(-24 19 18)" fill="rgba(255,255,255,0.45)" />
        <ellipse cx="24" cy="34" rx="10" ry="2.8" fill="#fff9eb" />
      </g>
    </svg>
  );
}

export function MainMenu({
  accent,
  soundOn,
  hubGame,
  onSelectHubGame,
  stats,
  onPlayPrimary,
  onPlaySecondary,
  onPlayAuto,
  onOpenTournament,
  onOpenReplay,
  replayMoveCount,
  onOpenSettings,
  onOpenFlags,
  onOpenThemes,
  onOpenHighScore,
  onOpenRules,
  onOpenGuide,
  onOpenDailyRewards,
  onToggleSound,
  playerFlags,
  showPlayerFlags,
  activeThemeId,
  rewardState,
}: MainMenuProps) {
  let topTeamIdx = 0;
  let topWins = 0;
  let totalMatches = 0;
  for (let i = 0; i < stats.length; i++) {
    if (stats[i].wins > topWins) {
      topWins = stats[i].wins;
      topTeamIdx = i;
    }
    if (stats[i].gamesPlayed > totalMatches) {
      totalMatches = stats[i].gamesPlayed;
    }
  }

  const meta = GAME_META[hubGame];
  const activeTheme = getBoardTheme(activeThemeId);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-gradient-to-b from-[#0b1124]/82 via-[#111830]/58 to-[#0b1124]/88"
      style={{
        paddingTop: 'max(14px, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Top Utility Row */}
      <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-2 sm:gap-4">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <RippleButton
            type="button"
            onClick={onOpenFlags}
            aria-label="Customize All-Player Country Flags"
            title="Desh Jhanda & USA High-CPM Flags"
            className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#161e36]/90 px-2.5 text-[11px] font-bold text-[#eef1ff] shadow-[0_4px_12px_rgba(0,0,0,0.35)] hover:bg-[#212b4a]"
          >
            <Flag className="h-3.5 w-3.5 text-[#ffd166]" aria-hidden="true" />
            {showPlayerFlags ? (
              <span className="flex items-center gap-1">
                {playerFlags.slice(0, 4).map((code, idx) => (
                  <CountryFlag key={`${code}-${idx}`} code={code} className="h-3 w-4.5" />
                ))}
              </span>
            ) : (
              <span className="text-[#aeb6d6]">Flags Off</span>
            )}
          </RippleButton>

          <RippleButton
            type="button"
            onClick={onOpenThemes}
            aria-label="Choose from 20 colorful themes"
            title="20 High-CPM Colorful Themes & Trees"
            className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#161e36]/90 px-2.5 text-[11px] font-bold text-[#eef1ff] shadow-[0_4px_12px_rgba(0,0,0,0.35)] hover:bg-[#212b4a]"
          >
            <Trees className="h-3.5 w-3.5 text-[#16c768]" aria-hidden="true" />
            <span className="whitespace-nowrap">20 Themes</span>
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/30"
              style={{ backgroundColor: activeTheme.accentHex }}
              aria-hidden="true"
            />
          </RippleButton>

          <DailyBonusButton rewardState={rewardState} onClick={onOpenDailyRewards} />

          <RippleButton
            type="button"
            onClick={onOpenReplay}
            aria-label="Watch Last Game Replay"
            title="Watch Last Game Replay"
            className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#161e36]/90 px-2.5 text-[11px] font-bold text-[#eef1ff] shadow-[0_4px_12px_rgba(0,0,0,0.35)] hover:bg-[#212b4a]"
          >
            <Film className="h-3.5 w-3.5 text-[#19d3ff]" aria-hidden="true" />
            <span className="whitespace-nowrap">Replay</span>
            {replayMoveCount > 0 && (
              <span className="text-[#ffd166] tabular-nums">· {replayMoveCount}</span>
            )}
          </RippleButton>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <PWAInstallButton compact />
          <ShareWebLinkButton compact />
          <RippleButton
            type="button"
            onClick={onOpenGuide}
            aria-label="Interactive How to Play"
            className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#161e36]/90 px-2.5 text-[12px] font-bold text-[#dce4ff] shadow-[0_4px_12px_rgba(0,0,0,0.35)] hover:bg-[#212b4a] sm:px-3 sm:text-[13px]"
          >
            <HelpCircle className="h-4 w-4 text-[#19d3ff]" aria-hidden="true" />
            <span className="whitespace-nowrap">How to Play</span>
          </RippleButton>

          <RippleButton
            type="button"
            onClick={onOpenRules}
            aria-label="Game Rules"
            className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#161e36]/90 px-2.5 text-[12px] font-bold text-[#dce4ff] shadow-[0_4px_12px_rgba(0,0,0,0.35)] hover:bg-[#212b4a] sm:px-3 sm:text-[13px]"
          >
            <BookOpen className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
            <span className="whitespace-nowrap">Rules</span>
          </RippleButton>

          <RippleButton
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute Sound' : 'Unmute Sound'}
            className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl border border-white/12 bg-[#161e36]/90 text-[#eef1ff] shadow-[0_4px_12px_rgba(0,0,0,0.35)] hover:bg-[#212b4a]"
          >
            {soundOn ? (
              <Volume2 className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
            )}
          </RippleButton>
        </div>
      </div>

      {/* Main Responsive Stage */}
      <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col justify-between gap-4 py-3 md:justify-center md:gap-7 lg:max-w-[920px] lg:gap-7">
        {/* Large 3D Game Title */}
        <header className="flex flex-col items-center text-center">
          <div className="mb-1 flex items-center justify-center gap-3 sm:gap-4">
            <HeroEmblemSvg />
            <div className="text-left">
              <h1 className="font-display ludo-title-3d m-0 text-[36px] font-black leading-[0.95] tracking-[0.02em] text-balance text-[#ffffff] sm:text-[50px] lg:text-[60px]">
                {meta.title}
              </h1>
              <p className="m-0 mt-1.5 text-[12px] font-bold tracking-wide text-[#c7d2f2] sm:text-[14px]">
                {meta.subtitle}
              </p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12 md:gap-6 lg:mx-auto lg:flex lg:w-full lg:max-w-[820px] lg:flex-col lg:items-stretch lg:gap-5">
          {/* Tablet Landscape Left Split / Desktop Wide Info Strip */}
          <section
            aria-label="Match Highlights"
            className="hidden rounded-[26px] border border-white/12 bg-[#161e36]/92 p-5 shadow-[0_14px_38px_rgba(0,0,0,0.52)] md:col-span-5 md:flex md:flex-col md:justify-between md:gap-4 lg:order-2 lg:flex-row lg:items-center lg:gap-5 lg:px-6 lg:py-4"
          >
            <div className="lg:max-w-[420px]">
              <div className="text-[12px] font-bold tracking-wide text-[#aeb6d6]">
                2-in-1 3D Board Hub
              </div>
              <h2 className="font-display m-0 mt-1 text-[22px] font-extrabold leading-tight text-balance text-[#eef1ff]">
                {meta.highlightTitle}
              </h2>
              <p className="m-0 mt-1.5 text-[13px] leading-relaxed text-[#b8c3e6]">
                {meta.highlightDesc}
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#111830] px-4 py-3 lg:min-w-[230px]">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-[#ffd166]" aria-hidden="true" />
                <div>
                  <div className="text-[11px] font-semibold text-[#9aa6cc]">Top Team</div>
                  <div className="text-[14px] font-extrabold text-[#eef1ff]">
                    {topWins > 0 ? `${NAMES[topTeamIdx]} · ${topWins}W` : 'No matches yet'}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold text-[#9aa6cc]">Played</div>
                <div className="text-[15px] font-extrabold text-[#ffd166] tabular-nums">
                  {totalMatches}
                </div>
              </div>
            </div>
          </section>

          {/* Primary Menu Controls */}
          <section
            aria-label="Main Menu Actions"
            className="mx-auto flex w-full max-w-[460px] flex-col gap-3 rounded-[28px] border border-white/12 bg-[#161e36]/94 p-4 shadow-[0_16px_42px_rgba(0,0,0,0.58)] sm:p-5 md:col-span-7 md:max-w-none lg:order-1 lg:p-6"
          >
            {/* 2-Game Hub Selector */}
            <div
              role="radiogroup"
              aria-label="Select 3D Game"
              className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#111830] p-1.5"
            >
              {HUB_GAMES.map(({ id, label, Icon }) => {
                const selected = hubGame === id;
                return (
                  <RippleButton
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelectHubGame(id)}
                    className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-extrabold transition-colors"
                    style={{
                      backgroundColor: selected ? '#212b4a' : 'transparent',
                      color: selected ? accent : '#aeb6d6',
                      boxShadow: selected
                        ? `inset 0 0 0 1.5px ${accent}99, 0 3px 10px rgba(0,0,0,0.35)`
                        : 'none',
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{label}</span>
                  </RippleButton>
                );
              })}
            </div>

            {/* Prominent Play Button */}
            <RippleButton
              type="button"
              onClick={onPlayPrimary}
              className="flex min-h-[60px] w-full cursor-pointer items-center justify-center gap-3 rounded-2xl px-6 text-[19px] font-black tracking-wide text-[#1a1630] shadow-[0_10px_26px_rgba(0,0,0,0.45)] transition-transform active:scale-[0.98] hover:brightness-105 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] sm:min-h-[64px] sm:text-[21px]"
              style={{
                backgroundColor: accent,
                boxShadow: '0 10px 26px rgba(0,0,0,0.45), inset 0 -3px 0 rgba(0,0,0,0.18)',
              }}
            >
              <Play className="h-6 w-6 fill-current" aria-hidden="true" />
              <span className="whitespace-nowrap">{meta.playLabel}</span>
            </RippleButton>

            {/* Secondary Board Game Actions */}
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <RippleButton
                type="button"
                onClick={onPlaySecondary}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/12 bg-[#212b4a] px-3 text-[13px] font-extrabold text-[#ffd166] shadow-[0_4px_12px_rgba(0,0,0,0.3)] hover:bg-[#2a365c]"
              >
                <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Multiplayer</span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={onPlayAuto}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/12 bg-[#212b4a] px-3 text-[13px] font-extrabold text-[#eef1ff] shadow-[0_4px_12px_rgba(0,0,0,0.3)] hover:bg-[#2a365c]"
              >
                <Bot className="h-4 w-4 shrink-0 text-[#aeb6d6]" aria-hidden="true" />
                <span className="whitespace-nowrap">Watch AI</span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={onOpenSettings}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#1b2440] px-3 text-[13px] font-bold text-[#eef1ff] shadow-[0_4px_12px_rgba(0,0,0,0.28)] hover:bg-[#253054]"
              >
                <Settings className="h-4 w-4 shrink-0 text-[#19d3ff]" aria-hidden="true" />
                <span className="whitespace-nowrap">Settings</span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={onOpenHighScore}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#1b2440] px-3 text-[13px] font-bold text-[#eef1ff] shadow-[0_4px_12px_rgba(0,0,0,0.28)] hover:bg-[#253054]"
              >
                <BarChart3 className="h-4 w-4 shrink-0 text-[#16c768]" aria-hidden="true" />
                <span className="whitespace-nowrap">
                  High Score{totalMatches > 0 ? ` · ${topWins}` : ''}
                </span>
              </RippleButton>

              {hubGame === 'ludo' && (
                <RippleButton
                  type="button"
                  onClick={onOpenTournament}
                  className="col-span-2 flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#ffd166]/35 bg-[#212b4a] px-4 text-[13px] font-extrabold text-[#eef1ff] shadow-[0_4px_14px_rgba(0,0,0,0.34)] hover:bg-[#2a365c] lg:col-span-4"
                >
                  <Trophy className="h-4 w-4 shrink-0 text-[#ffd166]" aria-hidden="true" />
                  <span className="whitespace-nowrap">4-Player Bracket Tournament</span>
                  <span className="hidden text-[11px] font-semibold text-[#aeb6d6] sm:inline">
                    · Semifinals → Grand Final
                  </span>
                </RippleButton>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Bottom Hub Navigation Bar */}
      <nav
        aria-label="Hub Navigation"
        className="mx-auto mt-2 flex w-full max-w-[540px] items-center justify-around rounded-2xl border border-white/12 bg-[#161e36]/95 p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.48)]"
      >
        <RippleButton
          type="button"
          onClick={() => onSelectHubGame(hubGame)}
          className="flex min-h-[48px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-extrabold transition-colors"
          style={{
            backgroundColor: `${accent}24`,
            color: accent,
          }}
        >
          <Gamepad2 className="h-4 w-4" aria-hidden="true" />
          <span>Games</span>
        </RippleButton>

        <RippleButton
          type="button"
          onClick={onOpenHighScore}
          className="flex min-h-[48px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-bold text-[#dce4ff] transition-colors hover:bg-white/8"
        >
          <BarChart3 className="h-4 w-4 text-[#16c768]" aria-hidden="true" />
          <span>Stats</span>
        </RippleButton>

        <RippleButton
          type="button"
          onClick={onOpenRules}
          className="flex min-h-[48px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-bold text-[#dce4ff] transition-colors hover:bg-white/8"
        >
          <BookOpen className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
          <span>Rules</span>
        </RippleButton>

        <RippleButton
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-[48px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-bold text-[#dce4ff] transition-colors hover:bg-white/8"
        >
          <Settings className="h-4 w-4 text-[#19d3ff]" aria-hidden="true" />
          <span>Settings</span>
        </RippleButton>
      </nav>
    </div>
  );
}
