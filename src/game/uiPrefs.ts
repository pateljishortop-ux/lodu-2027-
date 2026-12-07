import { CountryCode, DEFAULT_PLAYER_FLAGS, normalizePlayerFlags } from './countryFlags';
import { TauntMode } from './captureTaunts';
import { ChaalColorMode } from './movementFx';
import { DEFAULT_THEME_ID, THEME_BY_ID } from './themes';

export type { ChaalColorMode, CountryCode, TauntMode };
export type DiceBtnPosition = 'left' | 'center' | 'right';
export type HudStyle = 'minimal' | 'classic';

export interface UiPrefs {
  themeId: string;
  accent: string;
  rainbowTheme: boolean;
  chaalColorMode: ChaalColorMode;
  advanceChaalFx: boolean;
  fightAnimOn: boolean;
  showPlayerFlags: boolean;
  playerFlags: CountryCode[];
  hudStyle: HudStyle;
  showScoreCards: boolean;
  showSnackbar: boolean;
  showFab: boolean;
  showBottomNav: boolean;
  showTokenChips: boolean;
  showTurnBadge: boolean;
  diceBtnPos: DiceBtnPosition;
  hapticsOn: boolean;
  tauntMode: TauntMode;
}

export const DEFAULT_UI_PREFS: UiPrefs = {
  themeId: DEFAULT_THEME_ID,
  accent: '#ffd166',
  rainbowTheme: true,
  chaalColorMode: 'rainbow',
  advanceChaalFx: true,
  fightAnimOn: true,
  showPlayerFlags: true,
  playerFlags: [...DEFAULT_PLAYER_FLAGS],
  hudStyle: 'minimal',
  showScoreCards: true,
  showSnackbar: true,
  showFab: true,
  showBottomNav: true,
  showTokenChips: true,
  showTurnBadge: true,
  diceBtnPos: 'center',
  hapticsOn: true,
  tauntMode: 'mix',
};

const UI_PREFS_KEY = 'ludo3d_ui_prefs_v2';

export function loadUiPrefs(): UiPrefs {
  try {
    const raw = window.localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return DEFAULT_UI_PREFS;
    const parsed = JSON.parse(raw) as Partial<UiPrefs> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_UI_PREFS;
    const playerFlags = normalizePlayerFlags(parsed.playerFlags);
    const themeId =
      typeof parsed.themeId === 'string' && THEME_BY_ID[parsed.themeId]
        ? parsed.themeId
        : DEFAULT_UI_PREFS.themeId;
    return {
      themeId,
      accent:
        typeof parsed.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accent)
          ? parsed.accent
          : DEFAULT_UI_PREFS.accent,
      rainbowTheme:
        typeof parsed.rainbowTheme === 'boolean'
          ? parsed.rainbowTheme
          : DEFAULT_UI_PREFS.rainbowTheme,
      chaalColorMode:
        parsed.chaalColorMode === 'rainbow' ||
        parsed.chaalColorMode === 'team' ||
        parsed.chaalColorMode === 'cyan'
          ? parsed.chaalColorMode
          : DEFAULT_UI_PREFS.chaalColorMode,
      advanceChaalFx:
        typeof parsed.advanceChaalFx === 'boolean'
          ? parsed.advanceChaalFx
          : DEFAULT_UI_PREFS.advanceChaalFx,
      fightAnimOn:
        typeof parsed.fightAnimOn === 'boolean'
          ? parsed.fightAnimOn
          : DEFAULT_UI_PREFS.fightAnimOn,
      showPlayerFlags:
        typeof parsed.showPlayerFlags === 'boolean'
          ? parsed.showPlayerFlags
          : DEFAULT_UI_PREFS.showPlayerFlags,
      playerFlags,
      hudStyle:
        parsed.hudStyle === 'minimal' || parsed.hudStyle === 'classic'
          ? parsed.hudStyle
          : DEFAULT_UI_PREFS.hudStyle,
      showScoreCards:
        typeof parsed.showScoreCards === 'boolean'
          ? parsed.showScoreCards
          : DEFAULT_UI_PREFS.showScoreCards,
      showSnackbar:
        typeof parsed.showSnackbar === 'boolean'
          ? parsed.showSnackbar
          : DEFAULT_UI_PREFS.showSnackbar,
      showFab: typeof parsed.showFab === 'boolean' ? parsed.showFab : DEFAULT_UI_PREFS.showFab,
      showBottomNav:
        typeof parsed.showBottomNav === 'boolean'
          ? parsed.showBottomNav
          : DEFAULT_UI_PREFS.showBottomNav,
      showTokenChips:
        typeof parsed.showTokenChips === 'boolean'
          ? parsed.showTokenChips
          : DEFAULT_UI_PREFS.showTokenChips,
      showTurnBadge:
        typeof parsed.showTurnBadge === 'boolean'
          ? parsed.showTurnBadge
          : DEFAULT_UI_PREFS.showTurnBadge,
      diceBtnPos:
        parsed.diceBtnPos === 'left' ||
        parsed.diceBtnPos === 'center' ||
        parsed.diceBtnPos === 'right'
          ? parsed.diceBtnPos
          : DEFAULT_UI_PREFS.diceBtnPos,
      hapticsOn:
        typeof parsed.hapticsOn === 'boolean'
          ? parsed.hapticsOn
          : DEFAULT_UI_PREFS.hapticsOn,
      tauntMode:
        parsed.tauntMode === 'mix' ||
        parsed.tauntMode === 'hi' ||
        parsed.tauntMode === 'en' ||
        parsed.tauntMode === 'off'
          ? parsed.tauntMode
          : DEFAULT_UI_PREFS.tauntMode,
    };
  } catch {
    return DEFAULT_UI_PREFS;
  }
}

export function saveUiPrefs(prefs: UiPrefs): void {
  try {
    window.localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export type TutorialGameKey = 'ludo' | 'snakes';
export type SeenTutorialsMap = Record<TutorialGameKey, boolean>;

export const DEFAULT_SEEN_TUTORIALS: SeenTutorialsMap = {
  ludo: false,
  snakes: false,
};

const TUTORIALS_SEEN_KEY = 'ludo3d_tutorials_seen_v1';

export function loadSeenTutorials(): SeenTutorialsMap {
  try {
    const raw = window.localStorage.getItem(TUTORIALS_SEEN_KEY);
    if (!raw) return { ...DEFAULT_SEEN_TUTORIALS };
    const parsed = JSON.parse(raw) as Partial<SeenTutorialsMap> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SEEN_TUTORIALS };
    return {
      ludo: Boolean(parsed.ludo),
      snakes: Boolean(parsed.snakes),
    };
  } catch {
    return { ...DEFAULT_SEEN_TUTORIALS };
  }
}

export function saveSeenTutorials(seen: SeenTutorialsMap): void {
  try {
    window.localStorage.setItem(TUTORIALS_SEEN_KEY, JSON.stringify(seen));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
