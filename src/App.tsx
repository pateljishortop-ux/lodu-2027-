import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  Compass,
  Dices,
  Eye,
  EyeOff,
  Film,
  Flag,
  Gamepad2,
  HelpCircle,
  Home,
  Menu,
  MoreVertical,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Trees,
  TrendingUp,
  Trophy,
  User,
  Users,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import { CloudProfileCard } from './components/CloudProfileCard';
import { CornerAvatarCard } from './components/CornerAvatarCard';
import { CountryFlag } from './components/CountryFlag';
import { CountryFlagPickerPanel } from './components/CountryFlagPickerPanel';
import { DailyRewardModal } from './components/DailyRewardModal';
import { HowToPlayOverlay } from './components/HowToPlayOverlay';
import { HubGame, MainMenu } from './components/MainMenu';
import { MilestonePopup } from './components/MilestonePopup';
import { ThemePickerModal } from './components/ThemePickerModal';
import { ReplayViewerSheet } from './components/ReplayViewerSheet';
import { TournamentBracketModal, TournamentSetupModal } from './components/TournamentModal';
import {
  MaterialCheckbox,
  MaterialRadioGroup,
  MaterialSegmentedButtons,
  MaterialSlider,
  MaterialSwitch,
  RippleButton,
} from './components/MaterialPrimitives';
import { OfflineIndicator, PWAInstallButton, ShareWebLinkButton } from './components/PWAControls';
import { SfxPack, VoiceLang } from './game/audio';
import { CSSCOL, MAX_PLAYERS, NAMES, PIPS } from './game/constants';
import { COUNTRY_BY_CODE, toFirestoreCountryCode } from './game/countryFlags';
import {
  CharacterSkinId,
  claimDailyReward,
  DailyRewardState,
  equipCharacterSkin,
  loadDailyRewards,
  saveDailyRewards,
  SKIN_BY_ID,
  unlockSkinWithCoins,
} from './game/dailyRewards';
import {
  GameMode,
  HudSnapshot,
  LudoEngine,
  MilestoneEvent,
  PlayerMode,
  TeamTokenInfo,
} from './game/ludoEngine';
import {
  createEmptyStats,
  loadStats,
  PlayerStatsMap,
  recordGameWin,
  saveStats,
} from './game/stats';
import { BoardThemeDef, getBoardTheme } from './game/themes';
import {
  clearLastReplay,
  GameReplayRecord,
  loadLastReplay,
} from './game/replay';
import { TournamentEntrantMode } from './game/tournament';
import {
  ChaalColorMode,
  DEFAULT_SEEN_TUTORIALS,
  DEFAULT_UI_PREFS,
  DiceBtnPosition,
  HudStyle,
  loadSeenTutorials,
  loadUiPrefs,
  saveSeenTutorials,
  saveUiPrefs,
  SeenTutorialsMap,
  TauntMode,
  UiPrefs,
} from './game/uiPrefs';
import { triggerHaptic, useHapticFeedback } from './hooks/useHapticFeedback';
import {
  CloudMatchEntry,
  fetchRecentMatches,
  loadOrCreateCloudProfile,
  recordCloudMatch,
  saveCloudProfile,
  statsMapToArrays,
} from './lib/cloudSync';
import { auth, googleAuthProvider } from './lib/firebase';

const VOICE_OPTIONS: Array<{ value: VoiceLang; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'en', label: 'English' },
];

const TAUNT_OPTIONS: Array<{ value: TauntMode; label: string }> = [
  { value: 'mix', label: 'HI + EN' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'en', label: 'English' },
  { value: 'off', label: 'Off' },
];

const ACCENT_SWATCHES = [
  { label: 'Gold', color: '#ffd166' },
  { label: 'Cyan', color: '#19d3ff' },
  { label: 'Emerald', color: '#16c768' },
  { label: 'Coral', color: '#ff3b5c' },
] as const;

const INITIAL_HUD: HudSnapshot = {
  gameMode: 'ludo',
  started: false,
  over: false,
  turn: 0,
  winner: -1,
  auto: false,
  zoomOn: true,
  soundOn: true,
  voiceLang: 'off',
  sfxPack: 'arcade',
  volume: 0.85,
  homeCounts: Array(MAX_PLAYERS).fill(0),
  teams: Array.from({ length: MAX_PLAYERS }, () => []),
  waitingTap: false,
  waitingRoll: false,
  manualDice: true,
  speedMul: 1,
  showHighlights: true,
  chaalColorMode: 'rainbow',
  advanceChaalFx: true,
  fightAnimOn: true,
  shadowsOn: true,
  elev: 0.74,
  zoomMul: 1.0,
  playerModes: Array.from({ length: MAX_PLAYERS }, (_, i) =>
    i === 0 ? 'human' : i < 4 ? 'ai' : 'off',
  ),
  tournament: null,
};

function makeEvenModes(humans: number, ais = 0): PlayerMode[] {
  return Array.from({ length: MAX_PLAYERS }, (_, i) => {
    if (i < humans) return 'human';
    if (i < humans + ais) return 'ai';
    return 'off';
  });
}

const MP_PRESETS: Array<{
  label: string;
  modes: PlayerMode[];
}> = [
  {
    label: '2P Even',
    modes: ['human', 'off', 'human', 'off', 'off', 'off', 'off', 'off', 'off', 'off'],
  },
  { label: '4P Even', modes: makeEvenModes(4) },
  { label: '6P Even', modes: makeEvenModes(6) },
  { label: '8P Even', modes: makeEvenModes(8) },
  { label: '10P Full', modes: makeEvenModes(10) },
  {
    label: '4P + 4 AI (8P)',
    modes: ['human', 'ai', 'human', 'ai', 'human', 'ai', 'human', 'ai', 'off', 'off'],
  },
  { label: '1P + 9 AI (10P)', modes: makeEvenModes(1, 9) },
];

type ActiveSheet = 'none' | 'squad' | 'stats' | 'settings' | 'rules' | 'replay';
type SettingsTab = 'gameplay' | 'flags' | 'ui' | 'camera' | 'audio';
type PendingLaunch =
  | { kind: 'primary'; game: HubGame }
  | { kind: 'auto'; game: HubGame }
  | {
      kind: 'multiplayer';
      game: GameMode;
      modes: PlayerMode[];
    }
  | { kind: 'tournament'; modes: TournamentEntrantMode[] }
  | { kind: 'switchMode'; mode: GameMode };

function tokenStatusLabel(tk: TeamTokenInfo, gameMode: GameMode = 'ludo'): string {
  if (gameMode === 'snakes') {
    return tk.p <= 0 ? 'Start Pad' : `Square ${tk.p}/100`;
  }
  if (tk.p === -1) return 'Yard';
  if (tk.p === 56) return 'Ghar';
  if (tk.p >= 51) return `Home ${tk.p - 50}/6`;
  return `Step ${tk.p + 1}/51`;
}

function DiceFace({ value, rolling }: { value: string; rolling: boolean }) {
  const num = Number(value);
  const pips = num >= 1 && num <= 6 ? PIPS[num] : null;

  if (!pips) {
    return (
      <span
        className="font-display text-[28px] font-black leading-none tabular-nums"
        style={{ color: rolling ? '#ffd166' : '#eef1ff' }}
      >
        {value}
      </span>
    );
  }

  return (
    <svg viewBox="0 0 100 100" className="h-9 w-9" aria-hidden="true">
      {pips.map(([px, py], i) => (
        <circle
          key={i}
          cx={px * 100}
          cy={py * 100}
          r={num === 1 ? 14 : 9.5}
          fill={num === 1 ? '#ff3b5c' : '#eef1ff'}
        />
      ))}
    </svg>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LudoEngine | null>(null);

  const [hubGame, setHubGame] = useState<HubGame>('ludo');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const [message, setMessage] = useState<string>('Taiyar ho jao');
  const [msgPlayer, setMsgPlayer] = useState<number | null>(null);
  const [diceText, setDiceText] = useState<string>('-');
  const [diceRolling, setDiceRolling] = useState<boolean>(false);
  const [winInfo, setWinInfo] = useState<{ winner: number; isHuman: boolean } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [hudHidden, setHudHidden] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [overflowOpen, setOverflowOpen] = useState<boolean>(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>('none');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('gameplay');
  const [squadTab, setSquadTab] = useState<number>(0);
  const [flagPlayerTab, setFlagPlayerTab] = useState<number>(0);
  const [multiplayerOpen, setMultiplayerOpen] = useState<boolean>(false);
  const [mpGameMode, setMpGameMode] = useState<GameMode>('ludo');
  const [mpModes, setMpModes] = useState<PlayerMode[]>(() => [...MP_PRESETS[0].modes]);
  const [stats, setStats] = useState<PlayerStatsMap>(() => loadStats());
  const [uiPrefs, setUiPrefs] = useState<UiPrefs>(() => loadUiPrefs());
  const [seenTutorials, setSeenTutorials] = useState<SeenTutorialsMap>(() => loadSeenTutorials());
  const [tutorialGame, setTutorialGame] = useState<HubGame | null>(null);
  const [tutorialIsFirstTime, setTutorialIsFirstTime] = useState<boolean>(false);
  const [pendingLaunch, setPendingLaunch] = useState<PendingLaunch | null>(null);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [recentMatches, setRecentMatches] = useState<CloudMatchEntry[]>([]);
  const [rewardState, setRewardState] = useState<DailyRewardState>(() => loadDailyRewards());
  const [dailyRewardOpen, setDailyRewardOpen] = useState<boolean>(false);
  const [themePickerOpen, setThemePickerOpen] = useState<boolean>(false);
  const [tournamentSetupOpen, setTournamentSetupOpen] = useState<boolean>(false);
  const [tournamentModes, setTournamentModes] = useState<TournamentEntrantMode[]>([
    'human',
    'ai',
    'ai',
    'ai',
  ]);
  const [bracketModalOpen, setBracketModalOpen] = useState<boolean>(false);
  const [lastReplay, setLastReplay] = useState<GameReplayRecord | null>(() => loadLastReplay());
  const [replayToastVisible, setReplayToastVisible] = useState<boolean>(false);
  const [milestoneEvent, setMilestoneEvent] = useState<MilestoneEvent | null>(null);
  const [dailyClaimBanner, setDailyClaimBanner] = useState<string | null>(null);
  const cloudHydratedRef = useRef<boolean>(false);

  const anyStarted = hud.started;

  const haptics = useHapticFeedback({
    enabled: uiPrefs.hapticsOn,
    diceRolling,
    diceText,
    isHumanTurn: hud.started && !hud.auto && hud.playerModes[hud.turn] === 'human',
  });

  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  useEffect(() => {
    saveUiPrefs(uiPrefs);
  }, [uiPrefs]);

  useEffect(() => {
    saveSeenTutorials(seenTutorials);
  }, [seenTutorials]);

  useEffect(() => {
    saveDailyRewards(rewardState);
  }, [rewardState]);

  useEffect(() => {
    if (!replayToastVisible) return undefined;
    const timer = window.setTimeout(() => setReplayToastVisible(false), 6200);
    return () => window.clearTimeout(timer);
  }, [replayToastVisible]);

  useEffect(() => {
    if (!milestoneEvent) return undefined;
    const timer = window.setTimeout(() => setMilestoneEvent(null), 3000);
    return () => window.clearTimeout(timer);
  }, [milestoneEvent]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        cloudHydratedRef.current = false;
        setRecentMatches([]);
        return;
      }

      const { teamWins, teamGames } = statsMapToArrays(stats);
      const cloudFlags = [
        toFirestoreCountryCode(uiPrefs.playerFlags[0] ?? 'IN'),
        toFirestoreCountryCode(uiPrefs.playerFlags[1] ?? 'US'),
        toFirestoreCountryCode(uiPrefs.playerFlags[2] ?? 'GB'),
        toFirestoreCountryCode(uiPrefs.playerFlags[3] ?? 'CH'),
      ] as [
        ReturnType<typeof toFirestoreCountryCode>,
        ReturnType<typeof toFirestoreCountryCode>,
        ReturnType<typeof toFirestoreCountryCode>,
        ReturnType<typeof toFirestoreCountryCode>,
      ];
      void loadOrCreateCloudProfile(user, {
        displayName: user.displayName || user.email?.split('@')[0] || 'Player',
        playerFlags: cloudFlags,
        showPlayerFlags: uiPrefs.showPlayerFlags,
        teamWins,
        teamGames,
        accent: uiPrefs.accent,
        hudStyle: uiPrefs.hudStyle,
        coins: rewardState.coins,
        dailyStreak: rewardState.streak,
        lastDailyClaimAt: rewardState.lastClaimAt,
        unlockedSkins: rewardState.unlockedSkins,
        equippedSkin: rewardState.equippedSkin,
      })
        .then((merged) => {
          setStats((prev) =>
            Array.from({ length: MAX_PLAYERS }, (_, idx) =>
              idx < 4
                ? { wins: merged.teamWins[idx], gamesPlayed: merged.teamGames[idx] }
                : prev[idx] ?? { wins: 0, gamesPlayed: 0 },
            ),
          );
          setUiPrefs((prev) => ({
            ...prev,
            playerFlags: [...merged.playerFlags, ...prev.playerFlags.slice(4)],
            showPlayerFlags: merged.showPlayerFlags,
            accent: merged.accent,
            hudStyle: merged.hudStyle,
          }));
          setRewardState((prev) => ({
            ...prev,
            coins: merged.coins,
            streak: merged.dailyStreak,
            lastClaimAt: merged.lastDailyClaimAt,
            unlockedSkins: merged.unlockedSkins,
            equippedSkin: merged.equippedSkin,
          }));
          cloudHydratedRef.current = true;
          return fetchRecentMatches(user.uid).then((list) => setRecentMatches(list));
        })
        .catch(() => {
          cloudHydratedRef.current = true;
        });
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!authUser || !cloudHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      const { teamWins, teamGames } = statsMapToArrays(stats);
      const cloudFlags = [
        toFirestoreCountryCode(uiPrefs.playerFlags[0] ?? 'IN'),
        toFirestoreCountryCode(uiPrefs.playerFlags[1] ?? 'US'),
        toFirestoreCountryCode(uiPrefs.playerFlags[2] ?? 'GB'),
        toFirestoreCountryCode(uiPrefs.playerFlags[3] ?? 'CH'),
      ] as [
        ReturnType<typeof toFirestoreCountryCode>,
        ReturnType<typeof toFirestoreCountryCode>,
        ReturnType<typeof toFirestoreCountryCode>,
        ReturnType<typeof toFirestoreCountryCode>,
      ];
      void saveCloudProfile(authUser.uid, {
        displayName: authUser.displayName || authUser.email?.split('@')[0] || 'Player',
        playerFlags: cloudFlags,
        showPlayerFlags: uiPrefs.showPlayerFlags,
        teamWins,
        teamGames,
        accent: uiPrefs.accent,
        hudStyle: uiPrefs.hudStyle,
        coins: rewardState.coins,
        dailyStreak: rewardState.streak,
        lastDailyClaimAt: rewardState.lastClaimAt,
        unlockedSkins: rewardState.unlockedSkins,
        equippedSkin: rewardState.equippedSkin,
      }).catch(() => {
        // Offline queue / permission fallback handled silently
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    authUser,
    stats,
    uiPrefs.playerFlags,
    uiPrefs.showPlayerFlags,
    uiPrefs.accent,
    uiPrefs.hudStyle,
    rewardState.coins,
    rewardState.streak,
    rewardState.lastClaimAt,
    rewardState.unlockedSkins,
    rewardState.equippedSkin,
  ]);

  const handleCloudSignIn = async () => {
    await signInWithPopup(auth, googleAuthProvider);
  };

  const handleCloudSignOut = async () => {
    await signOut(auth);
  };

  const logCloudMatch = (
    game: 'ludo' | 'snakes',
    winner: string,
    score: number,
    countryIdx = 0,
  ) => {
    const user = auth.currentUser;
    if (!user) return;
    const countryCode = uiPrefs.playerFlags[countryIdx] ?? 'IN';
    void recordCloudMatch(user.uid, {
      game,
      winner,
      score: Math.max(0, Math.floor(score)),
      countryCode,
    })
      .then(() => fetchRecentMatches(user.uid).then((list) => setRecentMatches(list)))
      .catch(() => {
        // Ignore offline/transient sync errors
      });
  };

  const toggleHudVisibility = (hidden: boolean) => {
    setHudHidden(hidden);
    engineRef.current?.setHudHiddenMode(hidden);
  };

  const handleClaimDailyReward = () => {
    const res = claimDailyReward(rewardState, Date.now());
    if (!res) return;
    setRewardState(res.nextState);
    if (uiPrefs.hapticsOn) triggerHaptic('win');
    setDailyClaimBanner(
      res.unlockedNewSkin
        ? `Day ${res.tier.day} Claimed! +${res.tier.coins} Coins & Unlocked ${res.unlockedNewSkin.name}!`
        : `Day ${res.tier.day} Claimed! +${res.tier.coins} Coins added to your wallet!`,
    );
  };

  const handleUnlockSkin = (skinId: CharacterSkinId) => {
    const next = unlockSkinWithCoins(rewardState, skinId);
    if (!next) return;
    setRewardState(next);
    if (uiPrefs.hapticsOn) triggerHaptic('win');
    setDailyClaimBanner(`${SKIN_BY_ID[skinId].name} unlocked & equipped!`);
  };

  const handleEquipSkin = (skinId: CharacterSkinId) => {
    const next = equipCharacterSkin(rewardState, skinId);
    setRewardState(next);
    setDailyClaimBanner(`${SKIN_BY_ID[skinId].name} equipped!`);
  };

  const handleSelectBoardTheme = (theme: BoardThemeDef) => {
    setUiPrefs((prev) => ({
      ...prev,
      themeId: theme.id,
      accent: theme.accentHex,
      rainbowTheme: false,
    }));
  };

  useEffect(() => {
    const activeTheme = getBoardTheme(uiPrefs.themeId);
    engineRef.current?.setBoardTheme(activeTheme);
    engineRef.current?.setChaalFx(uiPrefs.chaalColorMode, uiPrefs.advanceChaalFx);
    engineRef.current?.setFightAnim(uiPrefs.fightAnimOn);
    engineRef.current?.setPlayerFlags(uiPrefs.playerFlags, uiPrefs.showPlayerFlags);
    engineRef.current?.setCharacterSkin(rewardState.equippedSkin);
    engineRef.current?.setTauntMode(uiPrefs.tauntMode);
  }, [
    uiPrefs.themeId,
    uiPrefs.chaalColorMode,
    uiPrefs.advanceChaalFx,
    uiPrefs.fightAnimOn,
    uiPrefs.playerFlags,
    uiPrefs.showPlayerFlags,
    uiPrefs.tauntMode,
    rewardState.equippedSkin,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setWebglError(null);

    try {
      const engine = new LudoEngine(container, {
        onHudChange: (snapshot) => setHud(snapshot),
        onMessage: (text, playerIndex) => {
          setMessage(text);
          setMsgPlayer(playerIndex);
        },
        onDiceChange: (text, rolling) => {
          setDiceText(text);
          setDiceRolling(rolling);
        },
        onWin: (winnerIndex, isHumanWinner, activePlayers) => {
          triggerHaptic('win');
          setMilestoneEvent(null);
          engine.triggerWinExplosion(winnerIndex);
          setWinInfo({ winner: winnerIndex, isHuman: isHumanWinner });
          setStats((prev) => recordGameWin(prev, winnerIndex, activePlayers));
          const savedReplay = loadLastReplay();
          if (savedReplay && savedReplay.moves.length > 1) {
            setLastReplay(savedReplay);
            setReplayToastVisible(true);
          }
          logCloudMatch(
            engine.getGameMode() === 'snakes' ? 'snakes' : 'ludo',
            NAMES[winnerIndex] || 'Winner',
            100,
            winnerIndex,
          );
        },
        onMilestone: (event) => setMilestoneEvent(event),
        onReplaySaved: (record) => setLastReplay(record),
        onWebGLError: (errMsg) => setWebglError(errMsg),
      });
      engineRef.current = engine;
      engine.setBoardTheme(getBoardTheme(uiPrefs.themeId));
      engine.setChaalFx(uiPrefs.chaalColorMode, uiPrefs.advanceChaalFx);
      engine.setFightAnim(uiPrefs.fightAnimOn);
      engine.setPlayerFlags(uiPrefs.playerFlags, uiPrefs.showPlayerFlags);
      engine.setCharacterSkin(rewardState.equippedSkin);
      engine.setTauntMode(uiPrefs.tauntMode);
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(
        'Aapke browser mein 3D WebGL graphics band ya unsupported hai. Chrome, Safari, Edge ya hardware acceleration on karke dobara kholein.',
      );
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectHubGame = (game: HubGame) => {
    setWinInfo(null);
    setMilestoneEvent(null);
    setDrawerOpen(false);
    setOverflowOpen(false);
    setActiveSheet('none');
    setHudHidden(false);
    setHubGame(game);
    engineRef.current?.previewGameMode(game);
  };

  const handleReturnToHub = () => {
    setWinInfo(null);
    setMilestoneEvent(null);
    setReplayToastVisible(false);
    setBracketModalOpen(false);
    setTournamentSetupOpen(false);
    setDrawerOpen(false);
    setOverflowOpen(false);
    setActiveSheet('none');
    setTutorialGame(null);
    setPendingLaunch(null);
    setTutorialIsFirstTime(false);
    setHudHidden(false);
    engineRef.current?.returnToMenu();
  };

  const executeLaunch = (launch: PendingLaunch) => {
    setWinInfo(null);
    setMilestoneEvent(null);
    setReplayToastVisible(false);
    setBracketModalOpen(false);
    setTournamentSetupOpen(false);
    setActiveSheet('none');
    setDrawerOpen(false);
    setOverflowOpen(false);
    setMultiplayerOpen(false);

    if (launch.kind === 'primary') {
      engineRef.current?.startGame(false, undefined, launch.game);
    } else if (launch.kind === 'auto') {
      engineRef.current?.startGame(true, undefined, launch.game);
    } else if (launch.kind === 'multiplayer') {
      setHubGame(launch.game);
      engineRef.current?.startMultiplayer(launch.modes, launch.game);
    } else if (launch.kind === 'tournament') {
      setHubGame('ludo');
      engineRef.current?.startTournament(launch.modes);
    } else if (launch.kind === 'switchMode') {
      setHubGame(launch.mode);
      engineRef.current?.switchGameMode(launch.mode);
    }
  };

  const launchWithFirstTimeTutorial = (targetGame: HubGame, launch: PendingLaunch) => {
    if (!seenTutorials[targetGame]) {
      setWinInfo(null);
      setActiveSheet('none');
      setDrawerOpen(false);
      setOverflowOpen(false);
      setMultiplayerOpen(false);
      if (hud.started) {
        engineRef.current?.returnToMenu();
      }
      setHubGame(targetGame);
      engineRef.current?.previewGameMode(targetGame);
      setPendingLaunch(launch);
      setTutorialIsFirstTime(true);
      setTutorialGame(targetGame);
      return;
    }
    executeLaunch(launch);
  };

  const openTutorialForGame = (targetGame: HubGame) => {
    setActiveSheet('none');
    setDrawerOpen(false);
    setOverflowOpen(false);
    setPendingLaunch(null);
    setTutorialIsFirstTime(false);
    setTutorialGame(targetGame);
  };

  const handleFinishTutorial = () => {
    if (!tutorialGame) return;
    const finishedGame = tutorialGame;
    const launch = pendingLaunch;
    setSeenTutorials((prev) => ({ ...prev, [finishedGame]: true }));
    setTutorialGame(null);
    setPendingLaunch(null);
    setTutorialIsFirstTime(false);
    if (launch) {
      executeLaunch(launch);
    }
  };

  const handlePlayPrimary = () => {
    launchWithFirstTimeTutorial(hubGame, { kind: 'primary', game: hubGame });
  };

  const handlePlaySecondary = () => {
    openMultiplayerModal();
  };

  const handlePlayAuto = () => {
    launchWithFirstTimeTutorial(hubGame, { kind: 'auto', game: hubGame });
  };

  const handleStartMultiplayer = () => {
    launchWithFirstTimeTutorial(mpGameMode, {
      kind: 'multiplayer',
      game: mpGameMode,
      modes: [...mpModes],
    });
  };

  const openTournamentSetup = () => {
    setActiveSheet('none');
    setDrawerOpen(false);
    setOverflowOpen(false);
    setMultiplayerOpen(false);
    setTournamentSetupOpen(true);
  };

  const handleStartTournament = () => {
    setTournamentSetupOpen(false);
    launchWithFirstTimeTutorial('ludo', {
      kind: 'tournament',
      modes: [...tournamentModes],
    });
  };

  const handleAdvanceTournamentRound = () => {
    setWinInfo(null);
    setReplayToastVisible(false);
    setBracketModalOpen(false);
    engineRef.current?.advanceTournamentRound();
  };

  const handleSimulateTournamentRound = () => {
    setWinInfo(null);
    engineRef.current?.simulateCurrentTournamentRound();
  };

  const openReplaySheet = () => {
    setDrawerOpen(false);
    setOverflowOpen(false);
    setReplayToastVisible(false);
    setLastReplay(loadLastReplay());
    setActiveSheet('replay');
  };

  const handleClearReplay = () => {
    clearLastReplay();
    setLastReplay(null);
  };

  const handleSwitchGameMode = (mode: GameMode) => {
    launchWithFirstTimeTutorial(mode, { kind: 'switchMode', mode });
  };

  const cycleMpMode = (idx: number) => {
    setMpModes((prev) => {
      const next = [...prev];
      const cur = next[idx];
      next[idx] = cur === 'human' ? 'ai' : cur === 'ai' ? 'off' : 'human';
      return next;
    });
  };

  const handleNewGame = () => {
    setWinInfo(null);
    setMilestoneEvent(null);
    setReplayToastVisible(false);
    setBracketModalOpen(false);
    setActiveSheet('none');
    setDrawerOpen(false);
    setOverflowOpen(false);
    engineRef.current?.newGame();
  };

  const handleToggleActiveSound = () => {
    engineRef.current?.toggleSound();
  };

  const handleSetActiveVolume = (vol: number) => {
    engineRef.current?.setVolume(vol);
  };

  const handleSetActiveSfxPack = (pack: SfxPack) => {
    engineRef.current?.setSfxPack(pack);
  };

  const handleSetActiveVoiceLang = (lang: VoiceLang) => {
    engineRef.current?.setVoiceLang(lang);
  };

  const handlePlayActiveTestSfx = () => {
    engineRef.current?.playTestSfx();
  };

  const handleSetTauntMode = (mode: TauntMode) => {
    setUiPrefs((prev) => ({ ...prev, tauntMode: mode }));
  };

  const handlePlayTestTaunt = () => {
    const preview = engineRef.current?.playTestTaunt();
    if (preview) {
      setMessage(`Taunt: "${preview.displayText}"`);
      setMsgPlayer(0);
    }
  };

  const activeSoundOn = hud.soundOn;
  const activeVolume = hud.volume;
  const activeSfxPack = hud.sfxPack;
  const activeVoiceLang = hud.voiceLang;

  const openSquadForTeam = (teamIdx: number) => {
    setSquadTab(teamIdx);
    setActiveSheet('squad');
    setDrawerOpen(false);
    setOverflowOpen(false);
  };

  const openMultiplayerModal = () => {
    setDrawerOpen(false);
    setOverflowOpen(false);
    setActiveSheet('none');
    setMpGameMode(hubGame === 'snakes' ? 'snakes' : 'ludo');
    setMultiplayerOpen(true);
  };

  const accent = uiPrefs.accent;
  const activeColor = msgPlayer !== null && msgPlayer >= 0 ? CSSCOL[msgPlayer] : accent;
  const selectableHumanTokens = hud.waitingTap
    ? (hud.teams[hud.turn] || []).filter((tk) => tk.selectable)
    : [];
  const mpActiveCount = mpModes.filter((m) => m !== 'off').length;
  const mpHumanCount = mpModes.filter((m) => m === 'human').length;
  const activeExtraPlayers = NAMES.map((_, idx) => idx).filter(
    (idx) => idx >= 4 && hud.playerModes[idx] !== 'off',
  );
  const classicActivePlayers = NAMES.map((_, idx) => idx).filter(
    (idx) => hud.playerModes[idx] !== 'off',
  );
  const activeTheme = getBoardTheme(uiPrefs.themeId);

  return (
    <div className="relative h-full w-full overflow-hidden touch-none bg-[#111830] text-[#eef1ff]">
      {/* Full-bleed WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Minimal Hidden-HUD Controls: Show HUD (top-right) + Roll Dice Button (bottom) */}
      {hud.started && hudHidden && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <div
              className="flex items-center gap-2 rounded-2xl bg-[#181d2c]/90 px-3 py-2 text-[12px] font-bold text-[#eef1ff] shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
              style={{ boxShadow: `0 4px 14px rgba(0,0,0,0.45), inset 0 0 0 1.5px ${CSSCOL[hud.turn]}` }}
            >
              {uiPrefs.showPlayerFlags && (
                <CountryFlag code={uiPrefs.playerFlags[hud.turn]} className="h-3.5 w-5" />
              )}
              <span
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: CSSCOL[hud.turn] }}
                aria-hidden="true"
              />
              <span>{NAMES[hud.turn]}</span>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <RippleButton
                type="button"
                onClick={handleReturnToHub}
                aria-label="Go to Home"
                className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-2xl bg-[#22283a] px-3.5 text-[13px] font-bold text-[#ffd166] shadow-[0_6px_18px_rgba(0,0,0,0.45)] hover:bg-[#2c3348]"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Home</span>
              </RippleButton>
              <RippleButton
                type="button"
                onClick={() => toggleHudVisibility(false)}
                aria-label="Show HUD"
                className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl bg-[#22283a] px-4 text-[13px] font-bold text-[#eef1ff] shadow-[0_6px_18px_rgba(0,0,0,0.45)] hover:bg-[#2c3348] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Show HUD</span>
              </RippleButton>
            </div>
          </div>

          <div
            className={`flex flex-col gap-2 ${
              uiPrefs.diceBtnPos === 'left'
                ? 'items-start'
                : uiPrefs.diceBtnPos === 'right'
                  ? 'items-end'
                  : 'items-center'
            }`}
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {uiPrefs.showTokenChips && selectableHumanTokens.length > 0 && (
              <div className="pointer-events-auto flex flex-wrap justify-center gap-1.5">
                {selectableHumanTokens.map((tk) => (
                  <RippleButton
                    key={tk.idx}
                    type="button"
                    onClick={() => engineRef.current?.selectTokenByIndex(tk.idx)}
                    className="min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-3.5 text-[12px] font-bold text-[#1a1630] shadow-[0_4px_14px_rgba(0,0,0,0.45)] hover:brightness-105"
                    style={{ backgroundColor: accent }}
                  >
                    {tk.name} ({tokenStatusLabel(tk, hud.gameMode)})
                  </RippleButton>
                ))}
              </div>
            )}

            <RippleButton
              type="button"
              haptic="roll"
              disabled={hud.over || !hud.waitingRoll}
              onClick={() => {
                haptics.vibrateDiceRoll();
                engineRef.current?.triggerDiceRoll();
              }}
              aria-label="Roll Dice"
              className="pointer-events-auto flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl px-5 shadow-[0_8px_24px_rgba(0,0,0,0.55)] transition-all hover:brightness-105 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] disabled:cursor-default disabled:opacity-75"
              style={{
                backgroundColor: hud.waitingRoll ? accent : '#22283a',
                color: hud.waitingRoll ? '#1a1630' : '#eef1ff',
                boxShadow: `0 8px 24px rgba(0,0,0,0.55), inset 0 0 0 2px ${
                  hud.waitingRoll ? accent : CSSCOL[hud.turn]
                }`,
              }}
            >
              <Dices className="h-6 w-6 shrink-0" aria-hidden="true" />
              <div className="text-left">
                <div className="text-[15px] font-bold leading-tight">
                  {hud.waitingRoll
                    ? 'Roll Dice'
                    : hud.waitingTap
                      ? `Dice: ${diceText} • Tap Token`
                      : diceRolling
                        ? 'Rolling...'
                        : `Dice: ${diceText}`}
                </div>
                <div className="text-[11px] font-medium opacity-80">
                  {hud.waitingRoll
                    ? `${NAMES[hud.turn]} ki baari • Touch karo`
                    : `${NAMES[hud.turn]} turn`}
                </div>
              </div>
            </RippleButton>
          </div>
        </div>
      )}

      {/* Minimal Mobile-Game HUD: 4 Corner Player Avatars + Top Utility Strip + Bottom-Center Roll Button */}
      {hud.started && !hudHidden && uiPrefs.hudStyle === 'minimal' && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2 sm:p-4"
          style={{
            paddingTop: 'max(8px, env(safe-area-inset-top, 0px))',
            paddingBottom: 'max(10px, env(safe-area-inset-bottom, 0px))',
            paddingLeft: 'max(8px, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(8px, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Top Row: Top-Left Red Avatar, Top-Center Minimal Controls, Top-Right Green Avatar */}
          <div className="flex items-start justify-between gap-1.5 sm:gap-3">
            {uiPrefs.showScoreCards ? (
              <CornerAvatarCard
                player={0}
                gameMode={hud.gameMode}
                mode={hud.playerModes[0]}
                autoAll={hud.auto}
                isTurn={hud.started && !hud.over && hud.turn === 0}
                isWinner={hud.winner === 0}
                homeCount={hud.homeCounts[0]}
                tokens={hud.teams[0] || []}
                countryFlag={uiPrefs.showPlayerFlags ? uiPrefs.playerFlags[0] : undefined}
                align="left"
                onClick={() => openSquadForTeam(0)}
              />
            ) : (
              <div className="w-[106px] sm:w-[166px]" />
            )}

            {/* Compact Top-Center Control Strip + Status Readout */}
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <div className="pointer-events-auto relative flex h-10 items-center gap-0.5 rounded-2xl border border-white/10 bg-[#161e36]/95 px-1 shadow-[0_6px_18px_rgba(0,0,0,0.45)] sm:h-11 sm:gap-1 sm:px-1.5">
                <RippleButton
                  type="button"
                  onClick={() => {
                    setOverflowOpen(false);
                    setDrawerOpen(true);
                  }}
                  aria-label="Open menu"
                  className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <Menu className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={handleReturnToHub}
                  aria-label="Go to Home"
                  title="Home"
                  className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-[#ffd166]/14 px-2.5 text-[12px] font-extrabold text-[#ffd166] hover:bg-[#ffd166]/24 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Home</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => engineRef.current?.toggleSound()}
                  aria-label={hud.soundOn ? 'Mute sound' : 'Unmute sound'}
                  title={hud.soundOn ? 'Mute sound' : 'Unmute sound'}
                  className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  {hud.soundOn ? (
                    <Volume2 className="h-4 w-4 text-[#ffd166] sm:h-5 sm:w-5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[#aeb6d6] sm:h-5 sm:w-5" aria-hidden="true" />
                  )}
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => engineRef.current?.resetView()}
                  aria-label="Reset isometric camera"
                  title="Reset isometric camera"
                  className="hidden h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] sm:grid"
                >
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => setOverflowOpen((v) => !v)}
                  aria-label="More options"
                  aria-expanded={overflowOpen}
                  className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <MoreVertical className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </RippleButton>

                {overflowOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setOverflowOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute left-1/2 top-12 z-30 min-w-[205px] -translate-x-1/2 overflow-hidden rounded-2xl border border-white/10 bg-[#1b2442] py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.58)]">
                      <RippleButton
                        type="button"
                        onClick={handleReturnToHub}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-bold text-[#ffd166] hover:bg-white/10"
                      >
                        <Home className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
                        <span>Home (Main Menu)</span>
                      </RippleButton>
                      <div className="my-1 border-t border-white/10" />
                      <RippleButton
                        type="button"
                        onClick={openMultiplayerModal}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <UserPlus className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
                        <span>Multiplayer</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={openReplaySheet}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <Film className="h-4 w-4 text-[#19d3ff]" aria-hidden="true" />
                        <span>Last Game Replay</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={() => {
                          setOverflowOpen(false);
                          setActiveSheet('stats');
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <BarChart3 className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Stats</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={() => {
                          setOverflowOpen(false);
                          setActiveSheet('settings');
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <SlidersHorizontal className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Settings &amp; UI</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={() => {
                          setOverflowOpen(false);
                          setActiveSheet('rules');
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <BookOpen className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Khel ke Niyam</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={() => {
                          setOverflowOpen(false);
                          engineRef.current?.resetView();
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10 sm:hidden"
                      >
                        <Compass className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Reset Camera</span>
                      </RippleButton>
                      {hud.started && (
                        <RippleButton
                          type="button"
                          onClick={() => {
                            setOverflowOpen(false);
                            toggleHudVisibility(true);
                          }}
                          className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                        >
                          <EyeOff className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                          <span>HUD Chhupao</span>
                        </RippleButton>
                      )}
                      <div className="my-1 border-t border-white/10" />
                      <RippleButton
                        type="button"
                        onClick={() =>
                          handleSwitchGameMode(hud.gameMode === 'ludo' ? 'snakes' : 'ludo')
                        }
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#19d3ff] hover:bg-white/10"
                      >
                        <TrendingUp className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {hud.gameMode === 'ludo' ? 'साँप-सीढ़ी Khelo' : '3D Ludo Khelo'}
                        </span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={handleNewGame}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#ffd166] hover:bg-white/10"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Naya Khel Shuru Karo</span>
                      </RippleButton>
                    </div>
                  </>
                )}
              </div>

              {hud.tournament?.active && (
                <RippleButton
                  type="button"
                  onClick={() => setBracketModalOpen(true)}
                  className="pointer-events-auto flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#ffd166]/40 bg-[#161e36]/95 px-3 py-1 text-[11px] font-extrabold text-[#ffd166] shadow-[0_4px_12px_rgba(0,0,0,0.4)] hover:bg-[#212b4a]"
                >
                  <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    {hud.tournament.matches[hud.tournament.currentRoundIndex].label} · View Bracket
                  </span>
                </RippleButton>
              )}

              {uiPrefs.showSnackbar && hud.started && (
                <p className="m-0 hidden max-w-[320px] truncate rounded-xl bg-[#161e36]/88 px-3 py-1 text-center text-[12px] font-semibold text-[#dce4ff] shadow-[0_3px_10px_rgba(0,0,0,0.35)] sm:block">
                  {message}
                </p>
              )}

              {/* Extra Players Compact Strip for 6P / 8P / 10P Matches */}
              {uiPrefs.showScoreCards && activeExtraPlayers.length > 0 && (
                <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1">
                  {activeExtraPlayers.map((pl) => {
                    const isTurn = hud.started && !hud.over && hud.turn === pl;
                    const pc = CSSCOL[pl];
                    return (
                      <div key={pl} className="relative">
                        {isTurn && (
                          <>
                            <span
                              aria-hidden="true"
                              className="turn-ring-glow pointer-events-none absolute -inset-[2px] z-0 rounded-[14px]"
                              style={{
                                border: `1.5px solid ${pc}`,
                                boxShadow: `0 0 10px ${pc}99`,
                              }}
                            />
                            <span
                              aria-hidden="true"
                              className="turn-ring-wave pointer-events-none absolute -inset-[2px] z-0 rounded-[14px]"
                              style={{
                                border: `1.5px solid ${pc}`,
                              }}
                            />
                          </>
                        )}
                        <RippleButton
                          type="button"
                          onClick={() => openSquadForTeam(pl)}
                          className="relative z-10 flex min-h-[30px] cursor-pointer items-center gap-1 rounded-xl border px-2 py-0.5 text-[10px] font-extrabold text-[#eef1ff] shadow-[0_4px_10px_rgba(0,0,0,0.42)]"
                          style={{
                            backgroundColor: isTurn ? '#212b4a' : '#161e36E8',
                            borderColor: isTurn ? pc : 'rgba(255,255,255,0.12)',
                          }}
                        >
                          {uiPrefs.showPlayerFlags && (
                            <CountryFlag
                              code={uiPrefs.playerFlags[pl] ?? 'US'}
                              className="h-2.5 w-3.5"
                            />
                          )}
                          <span
                            className="h-2 w-2 shrink-0 rounded-[2px]"
                            style={{ backgroundColor: pc }}
                            aria-hidden="true"
                          />
                          <span>{NAMES[pl]}</span>
                          <span className="text-[#aeb6d6] tabular-nums">
                            {hud.gameMode === 'snakes'
                              ? `${hud.homeCounts[pl]}/100`
                              : `${hud.homeCounts[pl]}/4`}
                          </span>
                        </RippleButton>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {uiPrefs.showScoreCards ? (
              <CornerAvatarCard
                player={1}
                gameMode={hud.gameMode}
                mode={hud.playerModes[1]}
                autoAll={hud.auto}
                isTurn={hud.started && !hud.over && hud.turn === 1}
                isWinner={hud.winner === 1}
                homeCount={hud.homeCounts[1]}
                tokens={hud.teams[1] || []}
                countryFlag={uiPrefs.showPlayerFlags ? uiPrefs.playerFlags[1] : undefined}
                align="right"
                onClick={() => openSquadForTeam(1)}
              />
            ) : (
              <div className="w-[106px] sm:w-[166px]" />
            )}
          </div>

          {/* Bottom Row: Bottom-Left Blue Avatar, Bottom-Center Hero Roll Button, Bottom-Right Yellow Avatar */}
          <div className="flex flex-col gap-2">
            {uiPrefs.showTokenChips && selectableHumanTokens.length > 0 && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
                {selectableHumanTokens.map((tk) => (
                  <RippleButton
                    key={tk.idx}
                    type="button"
                    onClick={() => engineRef.current?.selectTokenByIndex(tk.idx)}
                    className="min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-3.5 text-[12px] font-extrabold text-[#1a1630] shadow-[0_4px_14px_rgba(0,0,0,0.48)] hover:brightness-105"
                    style={{ backgroundColor: accent }}
                  >
                    {tk.name} · {tokenStatusLabel(tk, hud.gameMode)}
                  </RippleButton>
                ))}
              </div>
            )}

            <div className="flex items-end justify-between gap-1.5 sm:gap-3">
              {uiPrefs.showScoreCards ? (
                <CornerAvatarCard
                  player={3}
                  gameMode={hud.gameMode}
                  mode={hud.playerModes[3]}
                  autoAll={hud.auto}
                  isTurn={hud.started && !hud.over && hud.turn === 3}
                  isWinner={hud.winner === 3}
                  homeCount={hud.homeCounts[3]}
                  tokens={hud.teams[3] || []}
                  countryFlag={uiPrefs.showPlayerFlags ? uiPrefs.playerFlags[3] : undefined}
                  align="left"
                  onClick={() => openSquadForTeam(3)}
                />
              ) : (
                <div className="w-[106px] sm:w-[166px]" />
              )}

              {/* Bottom-Center Mobile-Game Roll Button + Compact Auto Toggle */}
              <div className="pointer-events-auto flex items-center justify-center gap-2">
                <RippleButton
                  type="button"
                  haptic="roll"
                  disabled={hud.over || !hud.waitingRoll}
                  onClick={() => {
                    haptics.vibrateDiceRoll();
                    engineRef.current?.triggerDiceRoll();
                  }}
                  aria-label={hud.waitingRoll ? 'Roll Dice' : `Dice: ${diceText}`}
                  className="flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.55)] transition-transform active:scale-95 hover:brightness-105 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] disabled:cursor-default disabled:opacity-90 sm:min-h-[60px] sm:px-5"
                  style={{
                    backgroundColor: hud.waitingRoll ? accent : '#1b2442',
                    color: hud.waitingRoll ? '#1a1630' : '#eef1ff',
                    boxShadow: hud.waitingRoll
                      ? `0 8px 24px rgba(0,0,0,0.55), 0 0 0 2.5px #ffffff55`
                      : `0 6px 18px rgba(0,0,0,0.48), 0 0 0 2px ${CSSCOL[hud.turn]}`,
                  }}
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#161e36] shadow-inner sm:h-10 sm:w-10">
                    {hud.waitingRoll ? (
                      <Dices className="h-5 w-5 text-[#ffd166] sm:h-6 sm:w-6" aria-hidden="true" />
                    ) : (
                      <DiceFace value={diceText} rolling={diceRolling} />
                    )}
                  </div>
                  <div className="text-left">
                    <div className="whitespace-nowrap text-[13px] font-black leading-tight sm:text-[15px]">
                      {hud.waitingRoll
                        ? 'Roll Dice'
                        : diceRolling
                          ? 'Rolling...'
                          : hud.waitingTap
                            ? `Rolled ${diceText}`
                            : `${NAMES[hud.turn]}`}
                    </div>
                    <div className="hidden whitespace-nowrap text-[11px] font-semibold opacity-80 sm:block">
                      {hud.waitingRoll
                        ? `${NAMES[hud.turn]} ki baari`
                        : hud.waitingTap
                          ? 'Tap a glowing token'
                          : diceRolling
                            ? 'Dice ghoom raha hai'
                            : `Dice: ${diceText}`}
                    </div>
                  </div>
                </RippleButton>

                {uiPrefs.showFab && (
                  <RippleButton
                    type="button"
                    disabled={hud.over}
                    aria-pressed={hud.auto}
                    aria-label="Toggle Auto Chaal"
                    title={hud.auto ? 'Auto chaal ON' : 'Auto chaal OFF'}
                    onClick={() => engineRef.current?.toggleAuto()}
                    className="hidden h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-2xl shadow-[0_6px_18px_rgba(0,0,0,0.48)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] disabled:cursor-not-allowed disabled:opacity-45 sm:grid"
                    style={{
                      backgroundColor: hud.auto ? accent : '#1b2442',
                      color: hud.auto ? '#1a1630' : '#eef1ff',
                      boxShadow: hud.auto
                        ? '0 6px 18px rgba(0,0,0,0.48)'
                        : '0 6px 18px rgba(0,0,0,0.48), 0 0 0 1px rgba(255,255,255,0.12)',
                    }}
                  >
                    <Bot className="h-5 w-5" aria-hidden="true" />
                  </RippleButton>
                )}
              </div>

              {uiPrefs.showScoreCards ? (
                <CornerAvatarCard
                  player={2}
                  gameMode={hud.gameMode}
                  mode={hud.playerModes[2]}
                  autoAll={hud.auto}
                  isTurn={hud.started && !hud.over && hud.turn === 2}
                  isWinner={hud.winner === 2}
                  homeCount={hud.homeCounts[2]}
                  tokens={hud.teams[2] || []}
                  countryFlag={uiPrefs.showPlayerFlags ? uiPrefs.playerFlags[2] : undefined}
                  align="right"
                  onClick={() => openSquadForTeam(2)}
                />
              ) : (
                <div className="w-[106px] sm:w-[166px]" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Classic Material Design 3 Edge-to-Edge HUD (selectable in Settings -> UI Components) */}
      {hud.started && !hudHidden && uiPrefs.hudStyle === 'classic' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
          {/* Top Section: Material 3 Top App Bar + 16dp Team Score Cards */}
          <div className="flex flex-col gap-2">
            {/* Top App Bar */}
            <header
              className="pointer-events-auto flex h-13 items-center justify-between gap-2 bg-[#181d2c]/95 px-2 shadow-[0_4px_14px_rgba(0,0,0,0.42)] sm:px-3"
              style={{
                paddingLeft: 'max(8px, env(safe-area-inset-left, 0px))',
                paddingRight: 'max(8px, env(safe-area-inset-right, 0px))',
              }}
            >
              <div className="flex min-w-0 items-center gap-1">
                <RippleButton
                  type="button"
                  onClick={() => {
                    setOverflowOpen(false);
                    setDrawerOpen(true);
                  }}
                  aria-label="Open menu"
                  className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </RippleButton>

                <div className="flex min-w-0 items-center gap-2 pl-1">
                  <span className="truncate text-[18px] font-bold tracking-[0.01em] text-[#eef1ff]">
                    {hud.gameMode === 'snakes' ? 'साँप-सीढ़ी 3D' : '3D Ludo'}
                  </span>
                  {uiPrefs.showTurnBadge && hud.started && !hud.over && (
                    <span
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-bold tracking-wide"
                      style={{
                        backgroundColor: `${CSSCOL[hud.turn]}29`,
                        color: '#eef1ff',
                      }}
                    >
                      {uiPrefs.showPlayerFlags && (
                        <CountryFlag code={uiPrefs.playerFlags[hud.turn]} className="h-3 w-4.5" />
                      )}
                      <span
                        className="h-2 w-2 rounded-[2px]"
                        style={{ backgroundColor: CSSCOL[hud.turn] }}
                        aria-hidden="true"
                      />
                      <span>{NAMES[hud.turn]}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="relative flex shrink-0 items-center gap-0.5">
                {hud.tournament?.active && (
                  <RippleButton
                    type="button"
                    onClick={() => setBracketModalOpen(true)}
                    aria-label="Open Tournament Bracket"
                    className="flex h-9 cursor-pointer items-center gap-1 rounded-full border border-[#ffd166]/35 bg-[#ffd166]/14 px-2.5 text-[11px] font-extrabold text-[#ffd166] hover:bg-[#ffd166]/24"
                  >
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="tabular-nums">
                      R{hud.tournament.currentRoundIndex + 1}/3
                    </span>
                  </RippleButton>
                )}
                <RippleButton
                  type="button"
                  onClick={handleReturnToHub}
                  aria-label="Go to Home"
                  title="Home"
                  className="flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#ffd166]/14 px-2.5 text-[12px] font-extrabold text-[#ffd166] hover:bg-[#ffd166]/24 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                  <span>Home</span>
                </RippleButton>
                <RippleButton
                  type="button"
                  onClick={() => engineRef.current?.toggleSound()}
                  aria-label={hud.soundOn ? 'Mute sound' : 'Unmute sound'}
                  title={hud.soundOn ? 'Awaaz Band Karo' : 'Awaaz Chalu Karo'}
                  className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  {hud.soundOn ? (
                    <Volume2 className="h-5 w-5 text-[#ffd166]" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-5 w-5 text-[#aeb6d6]" aria-hidden="true" />
                  )}
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => engineRef.current?.resetView()}
                  aria-label="Reset camera view"
                  title="Camera seedha karo"
                  className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => setOverflowOpen((v) => !v)}
                  aria-label="More options"
                  aria-expanded={overflowOpen}
                  className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#eef1ff] hover:bg-white/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <MoreVertical className="h-5 w-5" aria-hidden="true" />
                </RippleButton>

                {/* Overflow Menu */}
                {overflowOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setOverflowOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-1 top-12 z-30 min-w-[200px] overflow-hidden rounded-2xl bg-[#242b42] py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
                      <RippleButton
                        type="button"
                        onClick={handleReturnToHub}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-bold text-[#ffd166] hover:bg-white/10"
                      >
                        <Home className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
                        <span>Home (Main Menu)</span>
                      </RippleButton>
                      <div className="my-1 border-t border-white/10" />
                      <RippleButton
                        type="button"
                        onClick={openMultiplayerModal}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <UserPlus className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
                        <span>Multiplayer</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={openReplaySheet}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <Film className="h-4 w-4 text-[#19d3ff]" aria-hidden="true" />
                        <span>Last Game Replay</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={() => {
                          setOverflowOpen(false);
                          setActiveSheet('stats');
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <BarChart3 className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Stats</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={() => {
                          setOverflowOpen(false);
                          setActiveSheet('settings');
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <SlidersHorizontal className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Settings & Voice</span>
                      </RippleButton>
                      <RippleButton
                        type="button"
                        onClick={() => {
                          setOverflowOpen(false);
                          setActiveSheet('rules');
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                      >
                        <BookOpen className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Khel ke Niyam</span>
                      </RippleButton>
                      {hud.started && (
                        <RippleButton
                          type="button"
                          onClick={() => {
                            setOverflowOpen(false);
                            toggleHudVisibility(true);
                          }}
                          className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#eef1ff] hover:bg-white/10"
                        >
                          <EyeOff className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                          <span>HUD Chhupao</span>
                        </RippleButton>
                      )}
                      <div className="my-1 border-t border-white/10" />
                      <RippleButton
                        type="button"
                        onClick={handleNewGame}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-4 text-left text-[14px] font-medium text-[#ffd166] hover:bg-white/10"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Naya Khel Shuru Karo</span>
                      </RippleButton>
                    </div>
                  </>
                )}
              </div>
            </header>

            {/* Elevated 16dp Team Progress Cards (supports 2P to 10P) */}
            {uiPrefs.showScoreCards && (
              <div
                className="mx-auto w-full max-w-[760px] px-3"
                style={{
                  paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
                  paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
                }}
              >
                <div
                  className={`pointer-events-auto grid gap-1.5 sm:gap-2 ${
                    classicActivePlayers.length > 4
                      ? 'grid-cols-2 sm:grid-cols-5'
                      : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                {(classicActivePlayers.length > 0 ? classicActivePlayers : [0, 1, 2, 3]).map((i) => {
                  const name = NAMES[i];
                  const isTurn = hud.started && !hud.over && hud.turn === i;
                  const isOff = hud.playerModes[i] === 'off';
                  const pc = CSSCOL[i];
                  const tokens = hud.teams[i] || [];
                  return (
                    <div key={name} className="relative min-w-0">
                      {isTurn && !isOff && (
                        <>
                          <span
                            aria-hidden="true"
                            className="turn-ring-glow pointer-events-none absolute -inset-[3px] z-0 rounded-[19px]"
                            style={{
                              border: `1.5px solid ${pc}`,
                              boxShadow: `0 0 14px ${pc}99, 0 0 24px ${pc}44`,
                            }}
                          />
                          <span
                            aria-hidden="true"
                            className="turn-ring-wave pointer-events-none absolute -inset-[3px] z-0 rounded-[19px]"
                            style={{
                              border: `1.5px solid ${pc}`,
                              boxShadow: `0 0 10px ${pc}80`,
                            }}
                          />
                        </>
                      )}
                      <RippleButton
                        type="button"
                        disabled={isOff}
                        onClick={() => openSquadForTeam(i)}
                        className="relative z-10 w-full min-w-0 cursor-pointer rounded-2xl px-2.5 py-2 text-left transition-all focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] disabled:cursor-default disabled:opacity-40"
                        style={{
                          backgroundColor: isTurn ? '#242b42' : '#181d2cE8',
                          boxShadow: isTurn
                            ? `0 6px 18px rgba(0,0,0,0.52), 0 0 0 2px ${pc}`
                            : '0 3px 10px rgba(0,0,0,0.36)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold leading-tight sm:text-[13px]">
                            {uiPrefs.showPlayerFlags && (
                              <CountryFlag
                                code={uiPrefs.playerFlags[i] ?? 'US'}
                                className="h-3 w-4.5"
                              />
                            )}
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                              style={{ backgroundColor: pc }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{name}</span>
                          </div>
                          <span className="shrink-0 text-[11px] font-bold text-[#aeb6d6] tabular-nums">
                            {isOff
                              ? 'Off'
                              : hud.gameMode === 'snakes'
                                ? `${hud.homeCounts[i]}/100`
                                : `${hud.homeCounts[i]}/4`}
                          </span>
                        </div>

                        {hud.gameMode === 'snakes' ? (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12" aria-hidden="true">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, Math.max(0, hud.homeCounts[i]))}%`,
                                backgroundColor: pc,
                              }}
                            />
                          </div>
                        ) : (
                          <div className="mt-1.5 flex gap-1" aria-hidden="true">
                            {[0, 1, 2, 3].map((slotIdx) => {
                              const tk = tokens[slotIdx];
                              const atHome = tk && tk.p === 56;
                              const onTrack = tk && tk.p >= 0 && tk.p < 56;
                              return (
                                <span
                                  key={slotIdx}
                                  className="h-1.5 flex-1 rounded-full"
                                  style={{
                                    backgroundColor: atHome
                                      ? pc
                                      : onTrack
                                        ? `${pc}75`
                                        : 'rgba(255,255,255,0.12)',
                                  }}
                                />
                              );
                            })}
                          </div>
                        )}
                      </RippleButton>
                    </div>
                  );
                })}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Section: Quick Tap Chips + Elevated Snackbar & Dice + FAB + Bottom Navigation Bar */}
          <div className="flex flex-col">
            {/* Floating Action Strip above Bottom Navigation */}
            <div
              className="mx-auto mb-2.5 flex w-full max-w-[600px] flex-col gap-2 px-3"
              style={{
                paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
                paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
              }}
            >
              {/* Selectable Token Filter Chips when human turn */}
              {uiPrefs.showTokenChips && selectableHumanTokens.length > 0 && (
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
                  {selectableHumanTokens.map((tk) => (
                    <RippleButton
                      key={tk.idx}
                      type="button"
                      onClick={() => engineRef.current?.selectTokenByIndex(tk.idx)}
                      className="min-h-[40px] cursor-pointer whitespace-nowrap rounded-full px-4 text-[13px] font-bold text-[#1a1630] shadow-[0_4px_14px_rgba(0,0,0,0.45)] hover:brightness-105 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                      style={{ backgroundColor: accent }}
                    >
                      {tk.name} ({tokenStatusLabel(tk, hud.gameMode)})
                    </RippleButton>
                  ))}
                </div>
              )}

              {/* Manual Roll Dice Chip when waitingRoll in visible HUD */}
              {hud.waitingRoll && (
                <div className="pointer-events-auto flex justify-center">
                  <RippleButton
                    type="button"
                    haptic="roll"
                    onClick={() => {
                      haptics.vibrateDiceRoll();
                      engineRef.current?.triggerDiceRoll();
                    }}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-5 text-[14px] font-bold text-[#1a1630] shadow-[0_6px_18px_rgba(0,0,0,0.48)] hover:brightness-105"
                    style={{ backgroundColor: accent }}
                  >
                    <Dices className="h-4 w-4" aria-hidden="true" />
                    <span>Roll Dice ({NAMES[hud.turn]})</span>
                  </RippleButton>
                </div>
              )}

              {/* Dice Card + Material Snackbar + Stateful FAB */}
              {(uiPrefs.showSnackbar || uiPrefs.showFab) && (
                <div className="flex items-center justify-end gap-2.5">
                  {uiPrefs.showSnackbar && (
                    <>
                      <RippleButton
                        type="button"
                        haptic="roll"
                        disabled={!hud.waitingRoll}
                        onClick={() => {
                          haptics.vibrateDiceRoll();
                          engineRef.current?.triggerDiceRoll();
                        }}
                        aria-live="polite"
                        aria-label={hud.waitingRoll ? 'Roll Dice' : `Dice: ${diceText}`}
                        className="pointer-events-auto grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-2xl bg-[#22283a] shadow-[0_6px_18px_rgba(0,0,0,0.48)] transition-colors disabled:cursor-default"
                        style={{
                          boxShadow: `0 6px 18px rgba(0,0,0,0.48), inset 0 0 0 2px ${
                            hud.waitingRoll ? accent : activeColor
                          }`,
                        }}
                      >
                        <DiceFace value={diceText} rolling={diceRolling} />
                      </RippleButton>

                      {/* Material 3 Snackbar */}
                      <div className="flex min-h-[56px] min-w-0 flex-1 items-center justify-between gap-2.5 rounded-xl bg-[#242b42] px-3.5 py-2 shadow-[0_6px_18px_rgba(0,0,0,0.48)]">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                            style={{ backgroundColor: activeColor }}
                            aria-hidden="true"
                          />
                          <p className="m-0 min-w-0 flex-1 text-[14px] font-medium leading-[1.35] text-[#eef1ff]">
                            {message}
                          </p>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Material 3 Floating Action Button (FAB) for Auto Chaal */}
                  {uiPrefs.showFab && (
                    <RippleButton
                      type="button"
                      disabled={hud.over}
                      aria-pressed={hud.auto}
                      aria-label="Toggle Auto Chaal"
                      title={
                        hud.auto
                          ? 'Auto chaal ON (band karne ke liye dabao)'
                          : 'Auto chaal OFF (chalu karne ke liye dabao)'
                      }
                      onClick={() => engineRef.current?.toggleAuto()}
                      className="pointer-events-auto grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-2xl shadow-[0_6px_20px_rgba(0,0,0,0.52)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] disabled:cursor-not-allowed disabled:opacity-45"
                      style={{
                        backgroundColor: hud.auto ? accent : '#2c3348',
                        color: hud.auto ? '#1a1630' : '#eef1ff',
                      }}
                    >
                      <Bot className="h-6 w-6" aria-hidden="true" />
                    </RippleButton>
                  )}
                </div>
              )}
            </div>

            {/* Material Design 3 Bottom Navigation Bar */}
            {uiPrefs.showBottomNav && (
              <nav
                aria-label="Primary navigation"
                className="pointer-events-auto flex h-16 items-center justify-around bg-[#181d2c]/95 px-1.5 shadow-[0_-4px_16px_rgba(0,0,0,0.44)]"
                style={{
                  paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                }}
              >
              <RippleButton
                type="button"
                onClick={handleReturnToHub}
                className="flex h-14 min-w-[54px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
              >
                <span className="grid h-7 w-11 place-items-center rounded-full">
                  <Home className="h-5 w-5 text-[#ffd166]" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold tracking-wide text-[#ffd166]">
                  Home
                </span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={() => setActiveSheet('none')}
                className="flex h-14 min-w-[54px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
              >
                <span
                  className="grid h-7 w-12 place-items-center rounded-full transition-colors"
                  style={{
                    backgroundColor: activeSheet === 'none' ? '#ffd1662E' : 'transparent',
                  }}
                >
                  <Gamepad2
                    className="h-5 w-5"
                    style={{ color: activeSheet === 'none' ? '#ffd166' : '#aeb6d6' }}
                    aria-hidden="true"
                  />
                </span>
                <span
                  className="text-[11px] font-bold tracking-wide"
                  style={{ color: activeSheet === 'none' ? '#eef1ff' : '#aeb6d6' }}
                >
                  Board
                </span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={() => {
                  setSquadTab(hud.turn);
                  setActiveSheet(activeSheet === 'squad' ? 'none' : 'squad');
                }}
                className="flex h-14 min-w-[58px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
              >
                <span
                  className="grid h-7 w-12 place-items-center rounded-full transition-colors"
                  style={{
                    backgroundColor: activeSheet === 'squad' ? '#ffd1662E' : 'transparent',
                  }}
                >
                  <Users
                    className="h-5 w-5"
                    style={{ color: activeSheet === 'squad' ? '#ffd166' : '#aeb6d6' }}
                    aria-hidden="true"
                  />
                </span>
                <span
                  className="text-[11px] font-bold tracking-wide"
                  style={{ color: activeSheet === 'squad' ? '#eef1ff' : '#aeb6d6' }}
                >
                  Squad
                </span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={() => setActiveSheet(activeSheet === 'stats' ? 'none' : 'stats')}
                className="flex h-14 min-w-[58px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
              >
                <span
                  className="grid h-7 w-12 place-items-center rounded-full transition-colors"
                  style={{
                    backgroundColor: activeSheet === 'stats' ? '#ffd1662E' : 'transparent',
                  }}
                >
                  <BarChart3
                    className="h-5 w-5"
                    style={{ color: activeSheet === 'stats' ? '#ffd166' : '#aeb6d6' }}
                    aria-hidden="true"
                  />
                </span>
                <span
                  className="text-[11px] font-bold tracking-wide"
                  style={{ color: activeSheet === 'stats' ? '#eef1ff' : '#aeb6d6' }}
                >
                  Stats
                </span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={() => setActiveSheet(activeSheet === 'settings' ? 'none' : 'settings')}
                className="flex h-14 min-w-[58px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
              >
                <span
                  className="grid h-7 w-12 place-items-center rounded-full transition-colors"
                  style={{
                    backgroundColor: activeSheet === 'settings' ? '#ffd1662E' : 'transparent',
                  }}
                >
                  <SlidersHorizontal
                    className="h-5 w-5"
                    style={{ color: activeSheet === 'settings' ? '#ffd166' : '#aeb6d6' }}
                    aria-hidden="true"
                  />
                </span>
                <span
                  className="text-[11px] font-bold tracking-wide"
                  style={{ color: activeSheet === 'settings' ? '#eef1ff' : '#aeb6d6' }}
                >
                  Settings
                </span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={handleNewGame}
                className="flex h-14 min-w-[58px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
              >
                <span className="grid h-7 w-12 place-items-center rounded-full">
                  <RotateCcw className="h-5 w-5 text-[#aeb6d6]" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold tracking-wide text-[#aeb6d6]">
                  Naya Khel
                </span>
              </RippleButton>
            </nav>
            )}
          </div>
        </div>
      )}

      {/* Material 3 Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Navigation drawer"
            className="m3-drawer-enter relative z-10 flex h-full w-[min(300px,82vw)] flex-col justify-between rounded-r-[24px] bg-[#181d2c] p-4 shadow-[8px_0_30px_rgba(0,0,0,0.6)]"
          >
            <div>
              <div className="mb-4 flex items-center justify-between px-2 pt-1">
                <div>
                  <div className="mb-2 flex gap-1.5" aria-hidden="true">
                    {CSSCOL.slice(0, 5).map((c) => (
                      <span key={c} className="block h-1.5 w-5 rounded-full" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <h2 className="m-0 text-[22px] font-bold text-[#eef1ff]">
                    {hud.gameMode === 'snakes' ? 'साँप-सीढ़ी 3D' : '3D Ludo'}
                  </h2>
                  <p className="m-0 text-[12px] text-[#aeb6d6]">Up to 10 Players · 20 Themes</p>
                </div>
                <RippleButton
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </RippleButton>
              </div>

              <div className="flex flex-col gap-1">
                <RippleButton
                  type="button"
                  onClick={handleReturnToHub}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold text-[#ffd166] transition-colors hover:bg-white/10"
                >
                  <Home className="h-5 w-5" aria-hidden="true" />
                  <span>Home (Main Menu)</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold transition-colors"
                  style={{
                    backgroundColor: activeSheet === 'none' ? '#ffd16626' : 'transparent',
                    color: activeSheet === 'none' ? '#ffd166' : '#eef1ff',
                  }}
                >
                  <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                  <span>3D Board</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => openSquadForTeam(hud.turn)}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold transition-colors hover:bg-white/10"
                  style={{
                    backgroundColor: activeSheet === 'squad' ? '#ffd16626' : 'transparent',
                    color: activeSheet === 'squad' ? '#ffd166' : '#eef1ff',
                  }}
                >
                  <Users className="h-5 w-5" aria-hidden="true" />
                  <span>Match Squad &amp; Characters</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={openMultiplayerModal}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold text-[#eef1ff] transition-colors hover:bg-white/10"
                >
                  <UserPlus className="h-5 w-5 text-[#ffd166]" aria-hidden="true" />
                  <span>Multiplayer</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={openTournamentSetup}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold text-[#eef1ff] transition-colors hover:bg-white/10"
                >
                  <Trophy className="h-5 w-5 text-[#ffd166]" aria-hidden="true" />
                  <span>4P Bracket Tournament</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={openReplaySheet}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold text-[#eef1ff] transition-colors hover:bg-white/10"
                >
                  <Film className="h-5 w-5 text-[#19d3ff]" aria-hidden="true" />
                  <span>Last Game Replay</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => {
                    setActiveSheet('stats');
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold transition-colors hover:bg-white/10"
                  style={{
                    backgroundColor: activeSheet === 'stats' ? '#ffd16626' : 'transparent',
                    color: activeSheet === 'stats' ? '#ffd166' : '#eef1ff',
                  }}
                >
                  <BarChart3 className="h-5 w-5" aria-hidden="true" />
                  <span>Stats</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => {
                    setActiveSheet('settings');
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold transition-colors hover:bg-white/10"
                  style={{
                    backgroundColor: activeSheet === 'settings' ? '#ffd16626' : 'transparent',
                    color: activeSheet === 'settings' ? '#ffd166' : '#eef1ff',
                  }}
                >
                  <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                  <span>Settings & Voice</span>
                </RippleButton>

                <RippleButton
                  type="button"
                  onClick={() => {
                    setActiveSheet('rules');
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold transition-colors hover:bg-white/10"
                  style={{
                    backgroundColor: activeSheet === 'rules' ? '#ffd16626' : 'transparent',
                    color: activeSheet === 'rules' ? '#ffd166' : '#eef1ff',
                  }}
                >
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                  <span>Khel ke Niyam</span>
                </RippleButton>

                {hud.started && (
                  <RippleButton
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      toggleHudVisibility(true);
                    }}
                    className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left text-[14px] font-bold text-[#eef1ff] hover:bg-white/10"
                  >
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                    <span>HUD Chhupao</span>
                  </RippleButton>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
              <RippleButton
                type="button"
                onClick={() => handleSwitchGameMode(hud.gameMode === 'ludo' ? 'snakes' : 'ludo')}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-[#22283a] px-4 text-[13px] font-bold text-[#19d3ff] hover:bg-[#2c3348]"
              >
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                <span>
                  {hud.gameMode === 'ludo' ? 'Switch to साँप-सीढ़ी' : 'Switch to 3D Ludo'}
                </span>
              </RippleButton>
              <RippleButton
                type="button"
                onClick={handleNewGame}
                className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#ffd166] px-4 text-[14px] font-bold text-[#1a1630] shadow-[0_4px_12px_rgba(0,0,0,0.38)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Naya Khel</span>
              </RippleButton>
            </div>
          </aside>
        </div>
      )}

      {/* Material 3 Bottom Sheets (Squad / Settings / Rules) */}
      {activeSheet !== 'none' && activeSheet !== 'replay' && (
        <div className="fixed inset-0 z-30 flex items-end justify-center">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setActiveSheet('none')}
            aria-hidden="true"
          />
          <section
            aria-modal="true"
            role="dialog"
            className="m3-sheet-enter relative z-10 max-h-[82dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[28px] bg-[#181d2c] px-5 pb-6 pt-3 shadow-[0_-10px_34px_rgba(0,0,0,0.65)]"
            style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom, 0px))' }}
          >
            {/* Drag Handle */}
            <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[#aeb6d6]/40" aria-hidden="true" />

            {activeSheet === 'squad' && (
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="m-0 text-[20px] font-bold text-[#eef1ff]">
                    {hud.gameMode === 'snakes'
                      ? 'Match Hero (Saap-Seedhi)'
                      : 'Match Squad (Up to 10P)'}
                  </h2>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {anyStarted && (
                      <RippleButton
                        type="button"
                        onClick={handleReturnToHub}
                        aria-label="Go to Home"
                        className="flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#ffd166]/14 px-3 text-[12px] font-extrabold text-[#ffd166] hover:bg-[#ffd166]/24"
                      >
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Home</span>
                      </RippleButton>
                    )}
                    <RippleButton
                      type="button"
                      onClick={() => setActiveSheet('none')}
                      aria-label="Close"
                      className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </RippleButton>
                  </div>
                </div>

                {/* Filter Chips for Active Teams */}
                <div className="mb-3.5 flex flex-wrap gap-1.5">
                  {NAMES.map((name, i) => {
                    if (hud.started && hud.playerModes[i] === 'off') return null;
                    const selected = squadTab === i;
                    return (
                      <RippleButton
                        key={name}
                        type="button"
                        onClick={() => setSquadTab(i)}
                        className="flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition-colors"
                        style={{
                          backgroundColor: selected ? `${CSSCOL[i]}2E` : '#22283a',
                          borderColor: selected ? CSSCOL[i] : 'rgba(255,255,255,0.12)',
                          color: '#eef1ff',
                        }}
                      >
                        {uiPrefs.showPlayerFlags && (
                          <CountryFlag
                            code={uiPrefs.playerFlags[i] ?? 'US'}
                            className="h-3 w-4.5"
                          />
                        )}
                        <span
                          className="h-2.5 w-2.5 rounded-[3px]"
                          style={{ backgroundColor: CSSCOL[i] }}
                          aria-hidden="true"
                        />
                        <span>{name}</span>
                      </RippleButton>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {(hud.teams[squadTab] || []).map((tk) => {
                    const canTap = squadTab === hud.turn && tk.selectable && hud.waitingTap;
                    return (
                      <RippleButton
                        key={tk.idx}
                        type="button"
                        disabled={!canTap}
                        onClick={() => {
                          if (canTap) {
                            engineRef.current?.selectTokenByIndex(tk.idx);
                            setActiveSheet('none');
                          }
                        }}
                        className="flex min-h-[64px] flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_2px_8px_rgba(0,0,0,0.28)] disabled:cursor-default"
                        style={{
                          backgroundColor: canTap ? 'rgba(255,209,102,0.16)' : '#22283a',
                          borderColor: canTap ? '#ffd166' : 'rgba(255,255,255,0.08)',
                        }}
                      >
                        <span className="text-[15px] font-bold text-[#eef1ff]">{tk.name}</span>
                        <span className="text-[12px] font-medium text-[#aeb6d6] tabular-nums">
                          {canTap
                            ? 'Tap karo chalne ke liye'
                            : tokenStatusLabel(tk, hud.gameMode)}
                        </span>
                      </RippleButton>
                    );
                  })}
                </div>

                <div className="mt-3.5">
                  <CountryFlagPickerPanel
                    accent={accent}
                    showFlags={uiPrefs.showPlayerFlags}
                    playerFlags={uiPrefs.playerFlags}
                    onChangePlayerFlags={(next) =>
                      setUiPrefs((p) => ({ ...p, playerFlags: next }))
                    }
                    activePlayer={squadTab}
                    onSelectPlayer={setSquadTab}
                    compact
                  />
                </div>
              </div>
            )}

            {activeSheet === 'stats' && (
              <div>
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#ffd166]/15 text-[#ffd166]">
                      <Trophy className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="m-0 text-[20px] font-bold leading-tight text-[#eef1ff]">
                        Stats
                      </h2>
                      <p className="m-0 text-[12px] text-[#aeb6d6] tabular-nums">
                        Total Matches Played: {stats[0].gamesPlayed}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {anyStarted && (
                      <RippleButton
                        type="button"
                        onClick={handleReturnToHub}
                        aria-label="Go to Home"
                        className="flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#ffd166]/14 px-3 text-[12px] font-extrabold text-[#ffd166] hover:bg-[#ffd166]/24"
                      >
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Home</span>
                      </RippleButton>
                    )}
                    <RippleButton
                      type="button"
                      onClick={() => setActiveSheet('none')}
                      aria-label="Close"
                      className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </RippleButton>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {NAMES.map((name, i) => {
                    const entry = stats[i];
                    const winRate =
                      entry.gamesPlayed > 0
                        ? Math.round((entry.wins / entry.gamesPlayed) * 100)
                        : 0;
                    const pc = CSSCOL[i];
                    return (
                      <div
                        key={name}
                        className="rounded-2xl border border-white/10 bg-[#22283a] p-3 shadow-[0_2px_10px_rgba(0,0,0,0.28)]"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {uiPrefs.showPlayerFlags && (
                              <CountryFlag code={uiPrefs.playerFlags[i]} className="h-3.5 w-5" />
                            )}
                            <span
                              className="h-3 w-3 shrink-0 rounded-[4px]"
                              style={{ backgroundColor: pc }}
                              aria-hidden="true"
                            />
                            <span className="truncate text-[14px] font-bold text-[#eef1ff]">
                              {name}
                            </span>
                            <span className="shrink-0 text-[11px] font-medium text-[#aeb6d6]">
                              {hud.playerModes[i] === 'human' && !hud.auto
                                ? '(Human)'
                                : hud.playerModes[i] === 'off'
                                  ? '(Off)'
                                  : '(AI)'}
                            </span>
                          </div>
                          <span
                            className="shrink-0 rounded-lg px-1.5 py-0.5 text-[11px] font-bold tabular-nums"
                            style={{
                              backgroundColor: `${pc}26`,
                              color: '#eef1ff',
                            }}
                          >
                            {winRate}%
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-[#181d2c] px-3 py-2">
                            <div className="text-[11px] font-medium text-[#aeb6d6]">Wins</div>
                            <div className="mt-0.5 text-[20px] font-bold leading-none text-[#eef1ff] tabular-nums">
                              {entry.wins}
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#181d2c] px-3 py-2">
                            <div className="text-[11px] font-medium text-[#aeb6d6]">Games</div>
                            <div className="mt-0.5 text-[20px] font-bold leading-none text-[#eef1ff] tabular-nums">
                              {entry.gamesPlayed}
                            </div>
                          </div>
                        </div>

                        <div
                          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${winRate}%`,
                              backgroundColor: pc,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3">
                  <CloudProfileCard
                    accent={accent}
                    user={authUser}
                    authReady={authReady}
                    recentMatches={recentMatches}
                    onSignIn={handleCloudSignIn}
                    onSignOut={handleCloudSignOut}
                  />
                </div>

                <div className="mt-4 flex items-center justify-end">
                  <RippleButton
                    type="button"
                    disabled={stats.every((s) => s.gamesPlayed === 0 && s.wins === 0)}
                    onClick={() => setStats(createEmptyStats())}
                    className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#22283a] px-4 text-[13px] font-bold text-[#eef1ff] hover:bg-[#2c3348] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
                    <span>Reset Stats</span>
                  </RippleButton>
                </div>
              </div>
            )}

            {activeSheet === 'settings' && (
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[20px] font-bold text-[#eef1ff]">
                      Settings &amp; UI Options
                    </h2>
                    <p className="m-0 text-[12px] text-[#aeb6d6]">
                      UI components, camera, speed aur sound customize karo
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {anyStarted && (
                      <RippleButton
                        type="button"
                        onClick={handleReturnToHub}
                        aria-label="Go to Home"
                        className="flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#ffd166]/14 px-3 text-[12px] font-extrabold text-[#ffd166] hover:bg-[#ffd166]/24"
                      >
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Home</span>
                      </RippleButton>
                    )}
                    <RippleButton
                      type="button"
                      onClick={() => setActiveSheet('none')}
                      aria-label="Close"
                      className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </RippleButton>
                  </div>
                </div>

                {/* Material 3 Filter Chip Tabs */}
                <div className="mb-3.5 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'gameplay', label: 'Gameplay' },
                      { id: 'flags', label: 'Desh Flags (CPM)' },
                      { id: 'ui', label: 'UI Components' },
                      { id: 'camera', label: 'Camera & 3D' },
                      { id: 'audio', label: 'Audio' },
                    ] as const
                  ).map((tab) => {
                    const active = settingsTab === tab.id;
                    return (
                      <RippleButton
                        key={tab.id}
                        type="button"
                        onClick={() => setSettingsTab(tab.id)}
                        className="min-h-[36px] cursor-pointer rounded-full border px-3.5 text-[12px] font-bold transition-colors"
                        style={{
                          backgroundColor: active ? accent : '#22283a',
                          borderColor: active ? accent : 'rgba(255,255,255,0.12)',
                          color: active ? '#1a1630' : '#eef1ff',
                        }}
                      >
                        {tab.label}
                      </RippleButton>
                    );
                  })}
                </div>

                {settingsTab === 'gameplay' && (
                  <div className="flex flex-col gap-2.5">
                    <MaterialSwitch
                      accent={accent}
                      checked={hud.auto}
                      disabled={hud.over}
                      onChange={() => engineRef.current?.toggleAuto()}
                      label="Auto chaal"
                      description="Sabhi active teams apne aap chalengi"
                    />

                    <MaterialSwitch
                      accent={accent}
                      checked={hud.manualDice}
                      onChange={() => engineRef.current?.toggleManualDice()}
                      label="Manual Dice Roll (Tap to Roll)"
                      description="Human turn par button dabane par dice ghoomega"
                    />

                    <MaterialSlider
                      accent={accent}
                      label="Game Speed"
                      valueLabel={`${hud.speedMul.toFixed(2).replace(/\.00$/, '')}x`}
                      value={hud.speedMul}
                      min={0.75}
                      max={2.5}
                      step={0.25}
                      onChange={(val) => engineRef.current?.setSpeed(val)}
                    />

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 text-[13px] font-medium text-[#aeb6d6]">
                        Quick Speed Presets
                      </div>
                      <MaterialSegmentedButtons
                        accent={accent}
                        ariaLabel="Speed preset"
                        value={
                          hud.speedMul >= 1.9 ? '2' : hud.speedMul >= 1.4 ? '1.5' : '1'
                        }
                        onChange={(v) => engineRef.current?.setSpeed(Number(v))}
                        options={[
                          { value: '1', label: '1x Normal' },
                          { value: '1.5', label: '1.5x Fast' },
                          { value: '2', label: '2x Turbo' },
                        ]}
                      />
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[14px] font-bold text-[#eef1ff]">
                          Chaal Movement Color (रंग)
                        </span>
                        {uiPrefs.chaalColorMode === 'rainbow' && (
                          <span className="rainbow-gradient-bg h-2 w-14 rounded-full" aria-hidden="true" />
                        )}
                      </div>
                      <p className="m-0 mb-2.5 text-[11px] text-[#aeb6d6]">
                        Goti chalne par path highlight aur trail ka rang chuno
                      </p>
                      <MaterialSegmentedButtons<ChaalColorMode>
                        accent={accent}
                        ariaLabel="Chaal Movement Color"
                        value={uiPrefs.chaalColorMode}
                        onChange={(mode) =>
                          setUiPrefs((p) => ({
                            ...p,
                            chaalColorMode: mode,
                            rainbowTheme: mode === 'rainbow' ? true : p.rainbowTheme,
                          }))
                        }
                        options={[
                          { value: 'rainbow', label: 'Rainbow' },
                          { value: 'team', label: 'Team Color' },
                          { value: 'cyan', label: 'Cyan' },
                        ]}
                      />
                    </div>

                    <MaterialSwitch
                      accent={accent}
                      checked={uiPrefs.advanceChaalFx}
                      onChange={() =>
                        setUiPrefs((p) => ({ ...p, advanceChaalFx: !p.advanceChaalFx }))
                      }
                      label="Advance Chaal Trail & Burst"
                      description="Chamakte trail sparkles, dual landing rings aur 6 / capture bursts"
                    />

                    <MaterialSwitch
                      accent={accent}
                      checked={uiPrefs.fightAnimOn}
                      onChange={() =>
                        setUiPrefs((p) => ({ ...p, fightAnimOn: !p.fightAnimOn }))
                      }
                      label="All-Player Walk, Fast Run & Fight"
                      description="1-4 normal paidal walk, 5-6 fast run, real legs/hands aur 3D fight scene"
                    />

                    <RippleButton
                      type="button"
                      onClick={() => setSettingsTab('flags')}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[#ffd166]/35 bg-[#22283a] p-3.5 text-left hover:bg-[#2a3249]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[13px] font-bold text-[#eef1ff]">
                          <Flag className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
                          <span>All-Player Desh Jhanda (USA High-CPM)</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#aeb6d6]">
                          Apna desh aur USA #1 High-CPM country flags chuno
                        </div>
                      </div>
                      <span className="flex shrink-0 items-center gap-1">
                        {uiPrefs.playerFlags.slice(0, 4).map((code, idx) => (
                          <CountryFlag key={`${code}-${idx}`} code={code} className="h-3.5 w-5" />
                        ))}
                      </span>
                    </RippleButton>

                    <CloudProfileCard
                      accent={accent}
                      user={authUser}
                      authReady={authReady}
                      recentMatches={recentMatches}
                      onSignIn={handleCloudSignIn}
                      onSignOut={handleCloudSignOut}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div>
                        <div className="text-[13px] font-bold text-[#eef1ff]">
                          Offline App &amp; Web Link
                        </div>
                        <div className="text-[11px] text-[#aeb6d6]">
                          Home screen par install karke bina internet khelo ya link share karo
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PWAInstallButton />
                        <ShareWebLinkButton />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div>
                        <div className="text-[13px] font-bold text-[#eef1ff]">
                          How-to-Play Tutorials
                        </div>
                        <div className="text-[11px] text-[#aeb6d6]">
                          Dono games (3D Ludo aur साँप-सीढ़ी) ka interactive guide dubara dekho
                        </div>
                      </div>
                      <RippleButton
                        type="button"
                        onClick={() => setSeenTutorials({ ...DEFAULT_SEEN_TUTORIALS })}
                        disabled={Object.values(seenTutorials).every((v) => !v)}
                        className="min-h-[36px] shrink-0 cursor-pointer rounded-full border border-white/15 bg-[#181d2c] px-3.5 text-[12px] font-bold text-[#ffd166] hover:bg-[#2c3348] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {Object.values(seenTutorials).every((v) => !v) ? 'Ready' : 'Reset All'}
                      </RippleButton>
                    </div>
                  </div>
                )}

                {settingsTab === 'flags' && (
                  <div className="flex flex-col gap-2.5">
                    <CountryFlagPickerPanel
                      accent={accent}
                      showFlags={uiPrefs.showPlayerFlags}
                      onToggleShowFlags={() =>
                        setUiPrefs((p) => ({ ...p, showPlayerFlags: !p.showPlayerFlags }))
                      }
                      playerFlags={uiPrefs.playerFlags}
                      onChangePlayerFlags={(next) =>
                        setUiPrefs((p) => ({ ...p, playerFlags: next }))
                      }
                      activePlayer={flagPlayerTab}
                      onSelectPlayer={setFlagPlayerTab}
                    />
                  </div>
                )}

                {settingsTab === 'ui' && (
                  <div className="flex flex-col gap-2.5">
                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 text-[14px] font-medium text-[#eef1ff]">
                        HUD Layout Style
                      </div>
                      <MaterialSegmentedButtons<HudStyle>
                        accent={accent}
                        ariaLabel="HUD layout style"
                        value={uiPrefs.hudStyle}
                        onChange={(style) => setUiPrefs((p) => ({ ...p, hudStyle: style }))}
                        options={[
                          { value: 'minimal', label: 'Minimal Corners' },
                          { value: 'classic', label: 'Classic Dock' },
                        ]}
                      />
                    </div>

                    <RippleButton
                      type="button"
                      onClick={() => setThemePickerOpen(true)}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#16c768]/35 bg-[#22283a] p-3.5 text-left hover:bg-[#2a3249]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#16c768]/18 text-[#16c768]">
                          <Trees className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-bold text-[#eef1ff]">
                            20 Colorful High-CPM Themes (Ped-Paodhe &amp; Sky)
                          </div>
                          <div className="truncate text-[11px] text-[#aeb6d6]">
                            Active: {activeTheme.name} · {activeTheme.cpmBadge}
                          </div>
                        </div>
                      </div>
                      <CountryFlag code={activeTheme.countryCode} className="h-4 w-6" />
                    </RippleButton>

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2.5 flex items-center justify-between gap-2 text-[14px] font-medium text-[#eef1ff]">
                        <div className="flex items-center gap-2">
                          <Palette className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                          <span>Theme Accent Color</span>
                        </div>
                        {uiPrefs.rainbowTheme && (
                          <span className="rainbow-gradient-bg h-2 w-12 rounded-full" aria-hidden="true" />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <RippleButton
                          type="button"
                          onClick={() =>
                            setUiPrefs((p) => ({
                              ...p,
                              rainbowTheme: true,
                              chaalColorMode: 'rainbow',
                              advanceChaalFx: true,
                              accent: '#ff5c8a',
                            }))
                          }
                          className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[12px] font-bold"
                          style={{
                            backgroundColor: uiPrefs.rainbowTheme ? '#ff5c8a24' : '#181d2c',
                            borderColor: uiPrefs.rainbowTheme ? '#ff5c8a' : 'rgba(255,255,255,0.12)',
                            color: '#eef1ff',
                          }}
                        >
                          <span
                            className="rainbow-gradient-bg h-3.5 w-3.5 rounded-full"
                            aria-hidden="true"
                          />
                          <span>Rainbow</span>
                        </RippleButton>
                        {ACCENT_SWATCHES.map((sw) => {
                          const selected = !uiPrefs.rainbowTheme && uiPrefs.accent === sw.color;
                          return (
                            <RippleButton
                              key={sw.color}
                              type="button"
                              onClick={() =>
                                setUiPrefs((p) => ({ ...p, rainbowTheme: false, accent: sw.color }))
                              }
                              className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[12px] font-bold"
                              style={{
                                backgroundColor: selected ? `${sw.color}24` : '#181d2c',
                                borderColor: selected ? sw.color : 'rgba(255,255,255,0.12)',
                                color: '#eef1ff',
                              }}
                            >
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: sw.color }}
                                aria-hidden="true"
                              />
                              <span>{sw.label}</span>
                            </RippleButton>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <MaterialSwitch
                        accent={accent}
                        checked={uiPrefs.showScoreCards}
                        onChange={() =>
                          setUiPrefs((p) => ({ ...p, showScoreCards: !p.showScoreCards }))
                        }
                        label="Player Corner Avatars"
                        description="Chaar konon mein player cards"
                      />
                      <MaterialSwitch
                        accent={accent}
                        checked={uiPrefs.showSnackbar}
                        onChange={() =>
                          setUiPrefs((p) => ({ ...p, showSnackbar: !p.showSnackbar }))
                        }
                        label="Status & Dice Info"
                        description="Live chaal ka message"
                      />
                      <MaterialSwitch
                        accent={accent}
                        checked={uiPrefs.showFab}
                        onChange={() =>
                          setUiPrefs((p) => ({ ...p, showFab: !p.showFab }))
                        }
                        label="Auto-Play Button"
                        description="Bot auto-chaal toggle"
                      />
                      <MaterialSwitch
                        accent={accent}
                        checked={uiPrefs.showBottomNav}
                        onChange={() =>
                          setUiPrefs((p) => ({ ...p, showBottomNav: !p.showBottomNav }))
                        }
                        label="Bottom Nav (Classic)"
                        description="Classic layout mein neeche bar"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <MaterialCheckbox
                        accent={accent}
                        checked={uiPrefs.showTokenChips}
                        onChange={() =>
                          setUiPrefs((p) => ({ ...p, showTokenChips: !p.showTokenChips }))
                        }
                        label="Quick Token Chips"
                        description="Goti chunne ke chips"
                      />
                      <MaterialCheckbox
                        accent={accent}
                        checked={uiPrefs.showTurnBadge}
                        onChange={() =>
                          setUiPrefs((p) => ({ ...p, showTurnBadge: !p.showTurnBadge }))
                        }
                        label="Top Turn Badge"
                        description="Header mein active team"
                      />
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 text-[14px] font-medium text-[#eef1ff]">
                        Hidden HUD Dice Button Position
                      </div>
                      <MaterialRadioGroup<DiceBtnPosition>
                        accent={accent}
                        ariaLabel="Hidden HUD Roll Dice Button Position"
                        value={uiPrefs.diceBtnPos}
                        onChange={(pos) => setUiPrefs((p) => ({ ...p, diceBtnPos: pos }))}
                        options={[
                          { value: 'left', label: 'Left' },
                          { value: 'center', label: 'Center' },
                          { value: 'right', label: 'Right' },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {hud.started && (
                        <RippleButton
                          type="button"
                          onClick={() => {
                            setActiveSheet('none');
                            toggleHudVisibility(true);
                          }}
                          className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#22283a] px-4 text-[13px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
                        >
                          <EyeOff className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                          <span>HUD Chhupao</span>
                        </RippleButton>
                      )}
                      <RippleButton
                        type="button"
                        onClick={() => setUiPrefs(DEFAULT_UI_PREFS)}
                        className="ml-auto flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#22283a] px-4 text-[13px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
                      >
                        <RotateCcw className="h-4 w-4 text-[#aeb6d6]" aria-hidden="true" />
                        <span>Reset UI</span>
                      </RippleButton>
                    </div>
                  </div>
                )}

                {settingsTab === 'camera' && (
                  <div className="flex flex-col gap-2.5">
                    <MaterialSwitch
                      accent={accent}
                      checked={hud.zoomOn}
                      disabled={hud.over}
                      onChange={() => engineRef.current?.toggleZoom()}
                      label="Auto Camera Zoom & Follow"
                      description="Goti chalte waqt camera follow karega"
                    />

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 text-[14px] font-medium text-[#eef1ff]">
                        Camera View Presets
                      </div>
                      <MaterialSegmentedButtons
                        accent={accent}
                        ariaLabel="Camera View Preset"
                        value={
                          hud.elev >= 1.15 ? 'top' : hud.elev <= 0.64 ? 'low' : 'default'
                        }
                        onChange={(preset) =>
                          engineRef.current?.setCameraPreset(
                            preset as 'default' | 'top' | 'low',
                          )
                        }
                        options={[
                          { value: 'top', label: 'Top View' },
                          { value: 'default', label: 'Isometric' },
                          { value: 'low', label: 'Low Angle' },
                        ]}
                      />
                    </div>

                    <MaterialSlider
                      accent={accent}
                      label="Camera Tilt (Angle)"
                      valueLabel={`${Math.round((hud.elev / 1.3) * 100)}%`}
                      value={hud.elev}
                      min={0.6}
                      max={1.3}
                      step={0.05}
                      onChange={(val) => engineRef.current?.setCameraControl(val, undefined)}
                    />

                    <MaterialSlider
                      accent={accent}
                      label="Camera Distance (Zoom)"
                      valueLabel={`${hud.zoomMul.toFixed(2)}x`}
                      value={hud.zoomMul}
                      min={0.55}
                      max={1.25}
                      step={0.05}
                      onChange={(val) => engineRef.current?.setCameraControl(undefined, val)}
                    />

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <MaterialCheckbox
                        accent={accent}
                        checked={hud.showHighlights}
                        onChange={() => engineRef.current?.toggleHighlights()}
                        label="Path Highlight Tiles"
                        description="Chalne ka rasta chamkega"
                      />
                      <MaterialCheckbox
                        accent={accent}
                        checked={hud.shadowsOn}
                        onChange={() => engineRef.current?.toggleShadows()}
                        label="3D Shadows"
                        description="Board aur tokens ki parchhai"
                      />
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[14px] font-medium text-[#eef1ff]">
                          Chaal Color Mode
                        </span>
                        {uiPrefs.chaalColorMode === 'rainbow' && (
                          <span className="rainbow-gradient-bg h-2 w-12 rounded-full" aria-hidden="true" />
                        )}
                      </div>
                      <MaterialSegmentedButtons<ChaalColorMode>
                        accent={accent}
                        ariaLabel="3D Chaal Color Mode"
                        value={uiPrefs.chaalColorMode}
                        onChange={(mode) =>
                          setUiPrefs((p) => ({ ...p, chaalColorMode: mode }))
                        }
                        options={[
                          { value: 'rainbow', label: 'Rainbow' },
                          { value: 'team', label: 'Team' },
                          { value: 'cyan', label: 'Cyan' },
                        ]}
                      />
                    </div>

                    <MaterialSwitch
                      accent={accent}
                      checked={uiPrefs.advanceChaalFx}
                      onChange={() =>
                        setUiPrefs((p) => ({ ...p, advanceChaalFx: !p.advanceChaalFx }))
                      }
                      label="Advance 3D Trail & Bursts"
                      description="Rainbow hop sparkles aur landing ring wave"
                    />

                    <MaterialSwitch
                      accent={accent}
                      checked={uiPrefs.fightAnimOn}
                      onChange={() =>
                        setUiPrefs((p) => ({ ...p, fightAnimOn: !p.fightAnimOn }))
                      }
                      label="All-Player Walk, Fast Run & Fight"
                      description="1-4 normal paidal walk, 5-6 fast run, real legs/hands aur 3D fight scene"
                    />
                  </div>
                )}

                {settingsTab === 'audio' && (
                  <div className="flex flex-col gap-2.5">
                    <MaterialSwitch
                      accent={accent}
                      checked={activeSoundOn}
                      onChange={handleToggleActiveSound}
                      label="Awaaz (Sound SFX)"
                      description="Dice, chalne, safe star, kaatne aur jeetne ke sound effects"
                    />

                    <MaterialSwitch
                      accent={accent}
                      checked={uiPrefs.hapticsOn}
                      onChange={() => setUiPrefs((p) => ({ ...p, hapticsOn: !p.hapticsOn }))}
                      label="Haptic Vibration"
                      description={
                        haptics.supported
                          ? 'Button tap aur dice roll par halka vibration feedback'
                          : 'Is device/browser par vibration API available nahi hai'
                      }
                    />

                    <MaterialSlider
                      accent={accent}
                      label="SFX Volume"
                      valueLabel={`${Math.round(activeVolume * 100)}%`}
                      value={activeVolume}
                      min={0}
                      max={1}
                      step={0.05}
                      onChange={handleSetActiveVolume}
                    />

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[14px] font-medium text-[#eef1ff]">
                          Sound Effect Style
                        </span>
                        <RippleButton
                          type="button"
                          onClick={handlePlayActiveTestSfx}
                          className="flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#181d2c] px-3 text-[11px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Test</span>
                        </RippleButton>
                      </div>
                      <MaterialSegmentedButtons<SfxPack>
                        accent={accent}
                        ariaLabel="Sound effect style"
                        value={activeSfxPack}
                        onChange={handleSetActiveSfxPack}
                        options={[
                          { value: 'arcade', label: 'Arcade Pop' },
                          { value: 'crystal', label: 'Crystal Bell' },
                          { value: 'retro', label: 'Retro 8-Bit' },
                        ]}
                      />
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 text-[14px] font-medium text-[#eef1ff]">
                        Bol kar batao (Voice Announcements)
                      </div>
                      <MaterialSegmentedButtons
                        accent={accent}
                        ariaLabel="Voice language"
                        value={activeVoiceLang}
                        onChange={handleSetActiveVoiceLang}
                        options={VOICE_OPTIONS}
                      />
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[14px] font-medium text-[#eef1ff]">
                            Capture Taunts (Knockout Voice)
                          </div>
                          <div className="text-[11px] text-[#9aa3c7]">
                            Goti katne par context-aware Hindi/English taane
                          </div>
                        </div>
                        <RippleButton
                          type="button"
                          onClick={handlePlayTestTaunt}
                          className="flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#181d2c] px-3 text-[11px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Test</span>
                        </RippleButton>
                      </div>
                      <MaterialSegmentedButtons<TauntMode>
                        accent={accent}
                        ariaLabel="Capture taunt language"
                        value={uiPrefs.tauntMode}
                        onChange={handleSetTauntMode}
                        options={TAUNT_OPTIONS}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeSheet === 'rules' && (
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="m-0 text-[20px] font-bold text-[#eef1ff]">
                    {hubGame === 'snakes' ? 'साँप-सीढ़ी के नियम' : 'Khel ke Niyam'}
                  </h2>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {anyStarted && (
                      <RippleButton
                        type="button"
                        onClick={handleReturnToHub}
                        aria-label="Go to Home"
                        className="flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#ffd166]/14 px-3 text-[12px] font-extrabold text-[#ffd166] hover:bg-[#ffd166]/24"
                      >
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Home</span>
                      </RippleButton>
                    )}
                    <RippleButton
                      type="button"
                      onClick={() => setActiveSheet('none')}
                      aria-label="Close"
                      className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </RippleButton>
                  </div>
                </div>
                {hubGame === 'snakes' ? (
                  <ul className="m-0 mb-4 list-disc space-y-2 pl-5 text-[14px] leading-relaxed text-[#d7dcf2]">
                    <li>1 se 100 tak pahunchne ki daud — sabse pehle 100 par aane wala jeetega!</li>
                    <li>सीढ़ी (Ladder) ke neeche aane par goti seedha upar chadh jayegi.</li>
                    <li>साँप (Snake) ke sar par aane par goti poonchh tak neeche phisal jayegi.</li>
                    <li>6 aane par ek aur baar dice chalne ka bonus chance milta hai.</li>
                    <li>100 par pahunchne ke liye theek utna hi number chahiye jitna bacha ho.</li>
                  </ul>
                ) : (
                  <ul className="m-0 mb-4 list-disc space-y-2 pl-5 text-[14px] leading-relaxed text-[#d7dcf2]">
                    <li>Dice apne aap ghoomta hai aur number random aata hai.</li>
                    <li>6 aaye to goti bahar nikalo aur dobara chance lo.</li>
                    <li>Dushman ki goti kaatne par ya ghar pahunchne par extra chance milta hai.</li>
                    <li>Board par drag karke 3D view ghumao aur scroll/pinch se zoom karo.</li>
                    <li>Har khel mein 70 mein se 16 alag 3D characters chune jate hain.</li>
                  </ul>
                )}
                <div className="flex flex-col gap-2">
                  <RippleButton
                    type="button"
                    onClick={() => openTutorialForGame(hubGame)}
                    className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#19d3ff]/40 bg-[#22283a] text-[14px] font-bold text-[#19d3ff] hover:bg-[#2c3348]"
                  >
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Interactive Step-by-Step Guide</span>
                  </RippleButton>
                  <RippleButton
                    type="button"
                    onClick={() => setActiveSheet('none')}
                    className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#ffd166] text-[15px] font-bold text-[#1a1630] shadow-[0_4px_12px_rgba(0,0,0,0.38)]"
                  >
                    Samajh gaya
                  </RippleButton>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Responsive 2-Game Hub Main Menu */}
      {!anyStarted &&
        !webglError &&
        !multiplayerOpen &&
        activeSheet === 'none' &&
        tutorialGame === null &&
        !dailyRewardOpen &&
        !themePickerOpen &&
        !tournamentSetupOpen && (
          <MainMenu
            accent={accent}
            soundOn={activeSoundOn}
            hubGame={hubGame}
            onSelectHubGame={handleSelectHubGame}
            stats={stats}
            onPlayPrimary={handlePlayPrimary}
            onPlaySecondary={handlePlaySecondary}
            onPlayAuto={handlePlayAuto}
            onOpenTournament={openTournamentSetup}
            onOpenReplay={openReplaySheet}
            replayMoveCount={lastReplay && lastReplay.moves.length > 1 ? lastReplay.moves.length - 1 : 0}
            onOpenSettings={() => {
              setSettingsTab('gameplay');
              setActiveSheet('settings');
            }}
            onOpenFlags={() => {
              setSettingsTab('flags');
              setActiveSheet('settings');
            }}
            onOpenThemes={() => setThemePickerOpen(true)}
            onOpenHighScore={() => setActiveSheet('stats')}
            onOpenRules={() => setActiveSheet('rules')}
            onOpenGuide={() => openTutorialForGame(hubGame)}
            onOpenDailyRewards={() => {
              setDailyClaimBanner(null);
              setDailyRewardOpen(true);
            }}
            onToggleSound={handleToggleActiveSound}
            playerFlags={uiPrefs.playerFlags}
            showPlayerFlags={uiPrefs.showPlayerFlags}
            activeThemeId={uiPrefs.themeId}
            rewardState={rewardState}
          />
        )}

      {/* Last Game Replay Viewer Bottom Sheet */}
      <ReplayViewerSheet
        open={activeSheet === 'replay' && !webglError}
        replay={lastReplay}
        accent={accent}
        playerFlags={uiPrefs.playerFlags}
        showPlayerFlags={uiPrefs.showPlayerFlags}
        onClearReplay={handleClearReplay}
        onClose={() => setActiveSheet('none')}
      />

      {/* 4-Player Bracket Tournament Setup & Live Bracket Modal */}
      <TournamentSetupModal
        open={tournamentSetupOpen && !webglError}
        accent={accent}
        modes={tournamentModes}
        playerFlags={uiPrefs.playerFlags}
        showPlayerFlags={uiPrefs.showPlayerFlags}
        onChangeModes={setTournamentModes}
        onStart={handleStartTournament}
        onClose={() => setTournamentSetupOpen(false)}
      />

      <TournamentBracketModal
        open={Boolean(
          !webglError &&
            hud.tournament?.active &&
            activeSheet !== 'replay' &&
            (bracketModalOpen || winInfo !== null),
        )}
        bracket={hud.tournament}
        accent={accent}
        playerFlags={uiPrefs.playerFlags}
        showPlayerFlags={uiPrefs.showPlayerFlags}
        onAdvanceRound={handleAdvanceTournamentRound}
        onSimulateRound={handleSimulateTournamentRound}
        onStartNewTournament={() => {
          setWinInfo(null);
          setBracketModalOpen(false);
          setTournamentSetupOpen(true);
          engineRef.current?.returnToMenu();
        }}
        onReturnHome={handleReturnToHub}
        onResumeMatch={() => setBracketModalOpen(false)}
      />

      {/* 20 High-CPM Colorful Themes Modal */}
      <ThemePickerModal
        open={themePickerOpen && !webglError}
        activeThemeId={uiPrefs.themeId}
        onSelectTheme={handleSelectBoardTheme}
        onClose={() => setThemePickerOpen(false)}
      />

      {/* 24-Hour Daily Reward & Special Character Skins Modal */}
      <DailyRewardModal
        open={dailyRewardOpen && !webglError}
        rewardState={rewardState}
        lastClaimBanner={dailyClaimBanner}
        onClose={() => setDailyRewardOpen(false)}
        onClaimDaily={handleClaimDailyReward}
        onEquipSkin={handleEquipSkin}
        onUnlockSkin={handleUnlockSkin}
      />

      {/* Interactive First-Time / Step-by-Step How-to-Play Overlay */}
      {tutorialGame !== null && !webglError && (
        <HowToPlayOverlay
          game={tutorialGame}
          accent={accent}
          isFirstTime={tutorialIsFirstTime}
          onComplete={handleFinishTutorial}
          onSkip={handleFinishTutorial}
        />
      )}

      {/* Multiplayer Setup Material 3 Dialog */}
      {multiplayerOpen && !webglError && (
        <div
          className="fixed inset-0 z-40 grid place-items-center overflow-auto bg-[#090c16]/80 py-4"
          style={{
            paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Multiplayer Setup"
            className="box-border max-h-[88dvh] w-[min(560px,100%)] overflow-y-auto rounded-[28px] bg-[#181d2c] p-5 shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:p-6"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#ffd166]/15 text-[#ffd166]">
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="m-0 text-[22px] font-bold leading-tight text-[#eef1ff]">
                    2P to 10P Multiplayer
                  </h2>
                  <p className="m-0 text-[12px] text-[#aeb6d6]">
                    2P, 4P, 6P, 8P &amp; 10P Even Presets · Pass &amp; Play ya AI
                  </p>
                </div>
              </div>
              <RippleButton
                type="button"
                onClick={() => setMultiplayerOpen(false)}
                aria-label="Close multiplayer setup"
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </RippleButton>
            </div>

            {/* Game Mode Selector inside Multiplayer */}
            <div className="mb-3">
              <MaterialSegmentedButtons<GameMode>
                accent={accent}
                ariaLabel="Multiplayer game mode"
                value={mpGameMode}
                onChange={(m) => setMpGameMode(m)}
                options={[
                  { value: 'ludo', label: '3D Ludo (Up to 10P)' },
                  { value: 'snakes', label: 'साँप-सीढ़ी (Up to 10P)' },
                ]}
              />
            </div>

            {/* Quick Even Presets (2P / 4P / 6P / 8P / 10P) */}
            <div className="mb-3.5 flex flex-wrap gap-1.5">
              {MP_PRESETS.map((preset) => {
                const isSelected = preset.modes.every((m, idx) => mpModes[idx] === m);
                return (
                  <RippleButton
                    key={preset.label}
                    type="button"
                    onClick={() => setMpModes([...preset.modes])}
                    className="min-h-[36px] cursor-pointer rounded-full border px-3 text-[12px] font-bold transition-colors"
                    style={{
                      backgroundColor: isSelected ? '#ffd166' : '#22283a',
                      borderColor: isSelected ? '#ffd166' : 'rgba(255,255,255,0.12)',
                      color: isSelected ? '#1a1630' : '#eef1ff',
                    }}
                  >
                    {preset.label}
                  </RippleButton>
                );
              })}
            </div>

            {/* Per-Team Human / AI / Off Cards (10 Players) */}
            <div className="mb-3.5 grid grid-cols-2 gap-2">
              {NAMES.map((name, i) => {
                const mode = mpModes[i] ?? 'off';
                const pc = CSSCOL[i];
                return (
                  <RippleButton
                    key={name}
                    type="button"
                    onClick={() => cycleMpMode(i)}
                    className="flex min-h-[62px] cursor-pointer flex-col justify-between rounded-2xl border p-2.5 text-left transition-colors"
                    style={{
                      backgroundColor: mode === 'off' ? '#141826' : '#22283a',
                      borderColor:
                        mode === 'human'
                          ? pc
                          : mode === 'ai'
                            ? 'rgba(255,255,255,0.14)'
                            : 'rgba(255,255,255,0.06)',
                      opacity: mode === 'off' ? 0.56 : 1,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {uiPrefs.showPlayerFlags && (
                          <CountryFlag
                            code={uiPrefs.playerFlags[i] ?? 'US'}
                            className="h-3 w-4.5"
                          />
                        )}
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                          style={{ backgroundColor: pc }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-[13px] font-bold text-[#eef1ff]">
                          P{i + 1} · {name}
                        </span>
                      </div>
                      {mode === 'human' ? (
                        <User className="h-3.5 w-3.5 shrink-0 text-[#ffd166]" aria-hidden="true" />
                      ) : mode === 'ai' ? (
                        <Bot className="h-3.5 w-3.5 shrink-0 text-[#aeb6d6]" aria-hidden="true" />
                      ) : null}
                    </div>
                    <span className="text-[11px] font-bold text-[#aeb6d6]">
                      {mode === 'human' ? 'Human Player' : mode === 'ai' ? 'AI Bot' : 'Off (Band)'}
                    </span>
                  </RippleButton>
                );
              })}
            </div>

            <div className="mb-3.5">
              <CountryFlagPickerPanel
                accent={accent}
                showFlags={uiPrefs.showPlayerFlags}
                playerFlags={uiPrefs.playerFlags}
                onChangePlayerFlags={(next) =>
                  setUiPrefs((p) => ({ ...p, playerFlags: next }))
                }
                activePlayer={flagPlayerTab}
                onSelectPlayer={setFlagPlayerTab}
                compact
              />
            </div>

            <p className="m-0 mb-4 text-[12px] text-[#aeb6d6]">
              Kisi bhi card par tap karke Human / AI / Off badlein · Active: {mpActiveCount}/10.
              {mpActiveCount < 2
                ? ' Kam se kam 2 teams chalu rakho.'
                : mpHumanCount < 1
                  ? ' Kam se kam 1 Human player chuno.'
                  : ''}
            </p>

            <div className="flex flex-col gap-2">
              <RippleButton
                type="button"
                disabled={mpActiveCount < 2 || mpHumanCount < 1}
                onClick={handleStartMultiplayer}
                className="min-h-[50px] w-full cursor-pointer rounded-full bg-[#ffd166] px-5 text-[15px] font-bold text-[#1a1630] shadow-[0_4px_14px_rgba(0,0,0,0.4)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {mpActiveCount}-Player Match Shuru Karo
              </RippleButton>
            </div>
          </div>
        </div>
      )}

      {/* Win Material 3 Dialog (Ludo & Saap-Seedhi single matches) */}
      {winInfo && !hud.tournament?.active && activeSheet !== 'replay' && (
        <div
          className="fixed inset-0 z-40 grid place-items-center overflow-auto bg-[#090c16]/45 py-4"
          style={{
            paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${NAMES[winInfo.winner]} jeet gaya`}
            className="m3-sheet-enter box-border w-[min(420px,100%)] rounded-[28px] border border-white/15 bg-[#181d2c]/95 p-6 shadow-[0_18px_48px_rgba(0,0,0,0.68)]"
          >
            <div className="mb-3 flex items-center gap-3">
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl"
                style={{
                  backgroundColor: `${CSSCOL[winInfo.winner]}26`,
                  color: CSSCOL[winInfo.winner],
                }}
              >
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </span>
              {uiPrefs.showPlayerFlags && (
                <div className="flex items-center gap-1.5 rounded-xl bg-[#22283a] px-2.5 py-1.5">
                  <CountryFlag code={uiPrefs.playerFlags[winInfo.winner]} className="h-4 w-6" />
                  <span className="text-[12px] font-extrabold text-[#eef1ff]">
                    {COUNTRY_BY_CODE[uiPrefs.playerFlags[winInfo.winner]]?.name}
                  </span>
                </div>
              )}
              <div
                className="h-2 w-10 rounded-full"
                style={{ backgroundColor: CSSCOL[winInfo.winner] }}
                aria-hidden="true"
              />
            </div>
            <h1 className="font-display m-0 mb-2 text-[40px] font-black leading-none tracking-[0.01em] text-balance text-[#eef1ff]">
              {NAMES[winInfo.winner]} jeet gaya!
            </h1>
            <p className="m-0 mb-5 text-[15px] leading-[1.5] text-[#aeb6d6]">
              {hud.gameMode === 'snakes'
                ? winInfo.isHuman
                  ? 'Badhai ho! Tumne 100 par pahunch kar Saap-Seedhi jeet li.'
                  : '100 par sabse pehle pahunch kar jeet hasil ki.'
                : winInfo.isHuman
                  ? 'Badhai ho, tumhari team pehle ghar pahunchi.'
                  : 'Chaaron goti ghar pahunch gayi.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <RippleButton
                type="button"
                onClick={handleNewGame}
                className="min-h-[50px] flex-1 cursor-pointer rounded-full bg-[#ffd166] px-5 text-[15px] font-bold text-[#1a1630] shadow-[0_4px_14px_rgba(0,0,0,0.4)] hover:brightness-105"
              >
                Dobara khelo
              </RippleButton>
              {lastReplay && lastReplay.moves.length > 1 && (
                <RippleButton
                  type="button"
                  onClick={openReplaySheet}
                  className="flex min-h-[50px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#19d3ff]/40 bg-[#19d3ff]/12 px-4 text-[14px] font-bold text-[#19d3ff] hover:bg-[#19d3ff]/20"
                >
                  <Film className="h-4 w-4" aria-hidden="true" />
                  <span>Replay</span>
                </RippleButton>
              )}
              <RippleButton
                type="button"
                onClick={handleReturnToHub}
                className="flex min-h-[50px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#22283a] px-4 text-[14px] font-bold text-[#eef1ff] hover:bg-[#2c3348]"
              >
                <Home className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
                <span>Home</span>
              </RippleButton>
            </div>
          </div>
        </div>
      )}

      {/* WebGL Error Dialog */}
      {webglError && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#090c16]/85 p-4">
          <div className="box-border w-[min(420px,100%)] rounded-[28px] bg-[#181d2c] p-6 shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
            <h1 className="font-display m-0 mb-2 text-[32px] font-black leading-none text-[#eef1ff]">
              3D Ludo
            </h1>
            <p className="m-0 text-[15px] leading-[1.5] text-[#aeb6d6]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Subtle 'Replay Saved' Toast Notification after Match Completion */}
      {replayToastVisible &&
        lastReplay &&
        lastReplay.moves.length > 1 &&
        activeSheet !== 'replay' && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3"
            style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
          >
            <div className="m3-sheet-enter pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-[#19d3ff]/35 bg-[#161e36]/96 py-1.5 pl-3 pr-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.62)]">
              <Film className="h-4 w-4 shrink-0 text-[#19d3ff]" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[12px] font-extrabold leading-tight text-[#eef1ff]">
                  Replay Saved
                </div>
                <div className="text-[11px] font-semibold text-[#aeb6d6] tabular-nums">
                  {lastReplay.moves.length - 1} moves ready
                </div>
              </div>
              <RippleButton
                type="button"
                onClick={openReplaySheet}
                className="min-h-[38px] cursor-pointer whitespace-nowrap rounded-xl bg-[#19d3ff] px-3 text-[12px] font-black text-[#0d192b] hover:brightness-105"
              >
                Watch Replay
              </RippleButton>
              <RippleButton
                type="button"
                onClick={() => setReplayToastVisible(false)}
                aria-label="Dismiss replay saved notification"
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#aeb6d6] hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </RippleButton>
            </div>
          </div>
        )}

      {/* Animated Milestone Popup with Enlarged Player Avatar & Name */}
      {hud.started &&
        !winInfo &&
        milestoneEvent &&
        activeSheet !== 'replay' && (
          <MilestonePopup
            event={milestoneEvent}
            countryFlag={uiPrefs.playerFlags[milestoneEvent.player]}
            showFlag={uiPrefs.showPlayerFlags}
          />
        )}

      <OfflineIndicator />
    </div>
  );
}
