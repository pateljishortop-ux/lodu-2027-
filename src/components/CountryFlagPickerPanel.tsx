import { Flag, Sparkles } from 'lucide-react';
import { CountryFlag } from './CountryFlag';
import { MaterialSwitch, RippleButton } from './MaterialPrimitives';
import { CSSCOL, NAMES } from '../game/constants';
import {
  COUNTRY_BY_CODE,
  COUNTRY_FLAGS,
  CountryCode,
  HIGH_CPM_SQUAD_PRESETS,
  normalizePlayerFlags,
} from '../game/countryFlags';

interface CountryFlagPickerPanelProps {
  accent: string;
  showFlags: boolean;
  onToggleShowFlags?: () => void;
  playerFlags: CountryCode[];
  onChangePlayerFlags: (next: CountryCode[]) => void;
  activePlayer: number;
  onSelectPlayer: (idx: number) => void;
  compact?: boolean;
}

export function CountryFlagPickerPanel({
  accent,
  showFlags,
  onToggleShowFlags,
  playerFlags,
  onChangePlayerFlags,
  activePlayer,
  onSelectPlayer,
  compact = false,
}: CountryFlagPickerPanelProps) {
  const normalizedFlags = normalizePlayerFlags(playerFlags);
  const safeIdx = activePlayer >= 0 && activePlayer < NAMES.length ? activePlayer : 0;
  const currentCode = normalizedFlags[safeIdx] ?? 'IN';
  const currentInfo = COUNTRY_BY_CODE[currentCode] ?? COUNTRY_BY_CODE.US;

  const setFlagForActivePlayer = (code: CountryCode) => {
    const next = [...normalizedFlags];
    next[safeIdx] = code;
    onChangePlayerFlags(next);
  };

  return (
    <div className="rounded-2xl border border-white/12 bg-[#22283a] p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#ffd166]/15 text-[#ffd166]">
            <Flag className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-bold text-[#eef1ff]">
              Desh Jhanda · 20 High-CPM Flags (10P Ready)
            </div>
            <div className="truncate text-[11px] text-[#aeb6d6]">
              Sabhi 10 players ke 3D hero aur HUD par apna ya High-CPM desh ka flag
            </div>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#16c768]/18 px-2 py-0.5 text-[10px] font-extrabold text-[#16c768]">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>USA #1 CPM</span>
        </span>
      </div>

      {!compact && onToggleShowFlags && (
        <div className="mb-3">
          <MaterialSwitch
            accent={accent}
            checked={showFlags}
            onChange={onToggleShowFlags}
            label="All-Player 3D & HUD Flags"
            description="Sabhi players ke 3D characters, board aur scorecards par jhanda dikhao"
          />
        </div>
      )}

      {/* One-Tap Suggested High-CPM Flag Packs */}
      <div className="mb-3">
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9aa6cc]">
          Suggested High-CPM Squad Packs
        </div>
        <div className="flex flex-wrap gap-1.5">
          {HIGH_CPM_SQUAD_PRESETS.map((preset) => {
            const isActivePack = preset.flags.every((f, i) => normalizedFlags[i] === f);
            return (
              <RippleButton
                key={preset.id}
                type="button"
                onClick={() => onChangePlayerFlags([...preset.flags])}
                className="flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors"
                style={{
                  backgroundColor: isActivePack ? `${accent}24` : '#181d2c',
                  borderColor: isActivePack ? accent : 'rgba(255,255,255,0.1)',
                  color: isActivePack ? '#ffffff' : '#dce4ff',
                }}
              >
                <span className="flex items-center gap-0.5">
                  {preset.flags.slice(0, 4).map((code, idx) => (
                    <CountryFlag key={`${preset.id}-${idx}`} code={code} className="h-2.5 w-3.5" />
                  ))}
                </span>
                <span>{preset.label.split('(')[0].trim()}</span>
              </RippleButton>
            );
          })}
        </div>
      </div>

      {/* Player Tabs (1..10 Players) */}
      <div className="mb-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {NAMES.map((name, idx) => {
          const selected = safeIdx === idx;
          const code = normalizedFlags[idx] ?? 'IN';
          return (
            <RippleButton
              key={name}
              type="button"
              onClick={() => onSelectPlayer(idx)}
              className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition-colors"
              style={{
                backgroundColor: selected ? `${CSSCOL[idx]}2B` : '#181d2c',
                borderColor: selected ? CSSCOL[idx] : 'rgba(255,255,255,0.1)',
                color: '#eef1ff',
              }}
            >
              <CountryFlag code={code} className="h-3 w-4.5" />
              <span className="truncate">{name}</span>
            </RippleButton>
          );
        })}
      </div>

      {/* Active Player Flag Readout */}
      <div className="mb-2 flex items-center justify-between rounded-xl bg-[#181d2c] px-3 py-1.5 text-[11px]">
        <span className="font-semibold text-[#aeb6d6]">
          <strong style={{ color: CSSCOL[safeIdx] }}>
            P{safeIdx + 1} · {NAMES[safeIdx]}
          </strong>{' '}
          Flag:
        </span>
        <span className="flex items-center gap-1.5 font-extrabold text-[#eef1ff]">
          <CountryFlag code={currentCode} className="h-3 w-4.5" />
          <span>{currentInfo.nameHi}</span>
          <span className="rounded-md bg-[#ffd166]/18 px-1.5 py-0.5 text-[10px] font-bold text-[#ffd166]">
            {currentInfo.cpmBadge}
          </span>
        </span>
      </div>

      {/* Country Flag Selection Grid (USA #1 High-CPM + Tier-1 + Apna Desh India) */}
      <div
        className={`grid gap-1.5 ${
          compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {COUNTRY_FLAGS.map((item) => {
          const selected = currentCode === item.code;
          return (
            <RippleButton
              key={item.code}
              type="button"
              onClick={() => setFlagForActivePlayer(item.code)}
              className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-colors"
              style={{
                backgroundColor: selected ? `${accent}24` : '#181d2c',
                borderColor: selected ? accent : 'rgba(255,255,255,0.09)',
              }}
            >
              <CountryFlag code={item.code} className="h-4 w-6" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-extrabold leading-tight text-[#eef1ff]">
                  {item.name}
                </div>
                <div
                  className="truncate text-[10px] font-bold"
                  style={{
                    color:
                      item.code === 'US'
                        ? '#ffd166'
                        : item.code === 'IN'
                          ? '#ff9f43'
                          : item.isHighCpm
                            ? '#19d3ff'
                            : '#9aa6cc',
                  }}
                >
                  {item.cpmBadge}
                </div>
              </div>
            </RippleButton>
          );
        })}
      </div>
    </div>
  );
}
