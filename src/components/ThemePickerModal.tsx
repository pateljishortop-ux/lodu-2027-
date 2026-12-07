import { Check, Palette, Trees, X } from 'lucide-react';
import { CountryFlag } from './CountryFlag';
import { RippleButton } from './MaterialPrimitives';
import { BOARD_THEMES, BoardThemeDef } from '../game/themes';

interface ThemePickerModalProps {
  open: boolean;
  activeThemeId: string;
  onSelectTheme: (theme: BoardThemeDef) => void;
  onClose: () => void;
}

function hexToCss(num: number): string {
  return `#${num.toString(16).padStart(6, '0')}`;
}

export function ThemePickerModal({
  open,
  activeThemeId,
  onSelectTheme,
  onClose,
}: ThemePickerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-auto bg-[#090c16]/82 p-4"
      style={{
        paddingLeft: 'max(14px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(14px, env(safe-area-inset-right, 0px))',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="20 Colorful High-CPM Themes"
        className="m3-sheet-enter box-border flex max-h-[88dvh] w-[min(640px,100%)] flex-col overflow-hidden rounded-[28px] border border-white/14 bg-[#181d2c] shadow-[0_18px_52px_rgba(0,0,0,0.72)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#16c768]/18 text-[#16c768]">
              <Trees className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="m-0 truncate text-[19px] font-extrabold text-[#eef1ff]">
                20 Colorful High-CPM Themes
              </h2>
              <p className="m-0 truncate text-[12px] text-[#aeb6d6]">
                Ped-paodhe, 3D board, sky &amp; accent — USA &amp; Tier-1 country styles
              </p>
            </div>
          </div>
          <RippleButton
            type="button"
            onClick={onClose}
            aria-label="Close themes"
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </RippleButton>
        </div>

        <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2">
          {BOARD_THEMES.map((theme) => {
            const active = theme.id === activeThemeId;
            return (
              <RippleButton
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme)}
                className="flex min-h-[76px] cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-transform active:scale-[0.99]"
                style={{
                  backgroundColor: active ? `${theme.accentHex}1F` : '#22283a',
                  borderColor: active ? theme.accentHex : 'rgba(255,255,255,0.1)',
                }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <CountryFlag code={theme.countryCode} className="h-5 w-7" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-extrabold text-[#eef1ff]">
                        {theme.name}
                      </span>
                      {active && (
                        <span
                          className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[#121628]"
                          style={{ backgroundColor: theme.accentHex }}
                        >
                          <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] font-medium text-[#aeb6d6]">
                      {theme.nameHi}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold"
                        style={{
                          backgroundColor: `${theme.accentHex}24`,
                          color: theme.accentHex,
                        }}
                      >
                        {theme.cpmBadge}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live 4-Swatch Preview: Sky, Board Tray, Trees, Blossom/Accent */}
                <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-[#141929] p-1.5">
                  <span
                    className="h-3.5 w-3.5 rounded-md border border-white/15"
                    style={{ backgroundColor: hexToCss(theme.skyHex) }}
                    title="Sky"
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-md border border-white/15"
                    style={{ backgroundColor: hexToCss(theme.outerTrayHex) }}
                    title="Board Tray"
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-md border border-white/15"
                    style={{ backgroundColor: hexToCss(theme.foliageHexA) }}
                    title="Trees"
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-md border border-white/15"
                    style={{ backgroundColor: theme.accentHex }}
                    title="Accent"
                  />
                </div>
              </RippleButton>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#151a28] px-5 py-3">
          <div className="flex items-center gap-2 text-[12px] text-[#aeb6d6]">
            <Palette className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
            <span>Kisi bhi theme par tap karein — turant 3D board &amp; trees update honge</span>
          </div>
          <RippleButton
            type="button"
            onClick={onClose}
            className="min-h-[40px] shrink-0 cursor-pointer rounded-full bg-[#ffd166] px-5 text-[13px] font-extrabold text-[#1a1630]"
          >
            Done
          </RippleButton>
        </div>
      </div>
    </div>
  );
}
