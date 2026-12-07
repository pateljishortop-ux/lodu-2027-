export type CharacterSkinId =
  | 'classic'
  | 'royal_gold'
  | 'cyber_neon'
  | 'emerald_dragon'
  | 'crimson_samurai'
  | 'cosmic_prism';

export const ALL_CHARACTER_SKIN_IDS: readonly CharacterSkinId[] = [
  'classic',
  'royal_gold',
  'cyber_neon',
  'emerald_dragon',
  'crimson_samurai',
  'cosmic_prism',
] as const;

export function isCharacterSkinId(val: unknown): val is CharacterSkinId {
  return (
    typeof val === 'string' &&
    (ALL_CHARACTER_SKIN_IDS as readonly string[]).includes(val)
  );
}

export interface CharacterSkinMeta {
  id: CharacterSkinId;
  name: string;
  subtitle: string;
  unlockSource: 'default' | 'daily' | 'shop';
  unlockDay?: number;
  coinCost?: number;
  primaryHex: string;
  accentHex: string;
  badgeText: string;
}

export const CHARACTER_SKINS: readonly CharacterSkinMeta[] = [
  {
    id: 'classic',
    name: 'Classic Squad',
    subtitle: 'Original 70-character glossy finish',
    unlockSource: 'default',
    primaryHex: '#3b82f6',
    accentHex: '#eef1ff',
    badgeText: 'Default',
  },
  {
    id: 'royal_gold',
    name: 'Royal Gold Crown',
    subtitle: '24K gold sheen & sculpted royal crown',
    unlockSource: 'daily',
    unlockDay: 3,
    coinCost: 450,
    primaryHex: '#ffd166',
    accentHex: '#fff3c4',
    badgeText: 'Day 3 Bonus',
  },
  {
    id: 'cyber_neon',
    name: 'Cyber Neon Halo',
    subtitle: 'Electric cyan trim & glowing visor halo',
    unlockSource: 'daily',
    unlockDay: 5,
    coinCost: 700,
    primaryHex: '#19d3ff',
    accentHex: '#f472b6',
    badgeText: 'Day 5 Bonus',
  },
  {
    id: 'emerald_dragon',
    name: 'Emerald Dragon',
    subtitle: 'Jade spirit horns & emerald aura ring',
    unlockSource: 'shop',
    coinCost: 500,
    primaryHex: '#16c768',
    accentHex: '#ffd166',
    badgeText: '500 Coins',
  },
  {
    id: 'crimson_samurai',
    name: 'Crimson Samurai',
    subtitle: 'Kabuto crescent crest & scarlet lacquer',
    unlockSource: 'shop',
    coinCost: 800,
    primaryHex: '#ff3b5c',
    accentHex: '#ffd166',
    badgeText: '800 Coins',
  },
  {
    id: 'cosmic_prism',
    name: 'Cosmic Prism',
    subtitle: 'Star crown & orbiting dual astral gems',
    unlockSource: 'daily',
    unlockDay: 7,
    coinCost: 1200,
    primaryHex: '#a855f7',
    accentHex: '#19d3ff',
    badgeText: 'Day 7 Jackpot',
  },
] as const;

export const SKIN_BY_ID: Record<CharacterSkinId, CharacterSkinMeta> = {
  classic: CHARACTER_SKINS[0],
  royal_gold: CHARACTER_SKINS[1],
  cyber_neon: CHARACTER_SKINS[2],
  emerald_dragon: CHARACTER_SKINS[3],
  crimson_samurai: CHARACTER_SKINS[4],
  cosmic_prism: CHARACTER_SKINS[5],
};

export interface DailyRewardTier {
  day: number;
  title: string;
  coins: number;
  skinId?: CharacterSkinId;
}

export const DAILY_REWARD_SCHEDULE: readonly DailyRewardTier[] = [
  { day: 1, title: 'Starter Bonus', coins: 150 },
  { day: 2, title: 'Double Coins', coins: 250 },
  { day: 3, title: 'Royal Skin', coins: 100, skinId: 'royal_gold' },
  { day: 4, title: 'Gold Vault', coins: 400 },
  { day: 5, title: 'Neon Skin', coins: 150, skinId: 'cyber_neon' },
  { day: 6, title: 'Super Stash', coins: 600 },
  { day: 7, title: 'Cosmic Jackpot', coins: 1000, skinId: 'cosmic_prism' },
] as const;

export const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface DailyRewardState {
  coins: number;
  streak: number;
  lastClaimAt: number;
  unlockedSkins: CharacterSkinId[];
  equippedSkin: CharacterSkinId;
  totalClaims: number;
}

export const DEFAULT_DAILY_REWARD_STATE: DailyRewardState = {
  coins: 100,
  streak: 0,
  lastClaimAt: 0,
  unlockedSkins: ['classic'],
  equippedSkin: 'classic',
  totalClaims: 0,
};

const DAILY_REWARDS_STORAGE_KEY = 'ludo3d_daily_rewards_v1';

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeUnlockedSkins(raw: unknown): CharacterSkinId[] {
  const set = new Set<CharacterSkinId>(['classic']);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (isCharacterSkinId(item)) {
        set.add(item);
      }
    }
  }
  return Array.from(set);
}

export function sanitizeDailyRewardState(raw: Partial<DailyRewardState> | null | undefined): DailyRewardState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DAILY_REWARD_STATE, unlockedSkins: ['classic'] };
  }
  const unlockedSkins = sanitizeUnlockedSkins(raw.unlockedSkins);
  const equippedSkin =
    isCharacterSkinId(raw.equippedSkin) && unlockedSkins.includes(raw.equippedSkin)
      ? raw.equippedSkin
      : 'classic';
  const now = Date.now();
  const rawLastClaim = clampInt(raw.lastClaimAt, 0, now + 60_000, 0);
  return {
    coins: clampInt(raw.coins, 0, 10_000_000, DEFAULT_DAILY_REWARD_STATE.coins),
    streak: clampInt(raw.streak, 0, 365, 0),
    lastClaimAt: rawLastClaim,
    unlockedSkins,
    equippedSkin,
    totalClaims: clampInt(raw.totalClaims, 0, 100_000, 0),
  };
}

export function loadDailyRewards(): DailyRewardState {
  try {
    const raw = window.localStorage.getItem(DAILY_REWARDS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DAILY_REWARD_STATE, unlockedSkins: ['classic'] };
    return sanitizeDailyRewardState(JSON.parse(raw) as Partial<DailyRewardState>);
  } catch {
    return { ...DEFAULT_DAILY_REWARD_STATE, unlockedSkins: ['classic'] };
  }
}

export function saveDailyRewards(state: DailyRewardState): void {
  try {
    window.localStorage.setItem(DAILY_REWARDS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function canClaimDailyReward(state: DailyRewardState, now = Date.now()): boolean {
  if (state.lastClaimAt <= 0) return true;
  if (state.lastClaimAt > now + 60_000) return false;
  return now - state.lastClaimAt >= DAILY_COOLDOWN_MS;
}

export function msUntilNextClaim(state: DailyRewardState, now = Date.now()): number {
  if (canClaimDailyReward(state, now)) return 0;
  return Math.max(0, state.lastClaimAt + DAILY_COOLDOWN_MS - now);
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getActiveStreakStep(state: DailyRewardState, now = Date.now()): number {
  if (state.lastClaimAt <= 0) return 0;
  const elapsed = now - state.lastClaimAt;
  // Reset streak to Day 1 if player missed more than 48 hours since last claim
  if (elapsed > DAILY_COOLDOWN_MS * 2) {
    return 0;
  }
  return state.streak % DAILY_REWARD_SCHEDULE.length;
}

export interface ClaimRewardResult {
  claimed: boolean;
  tier: DailyRewardTier;
  unlockedNewSkin?: CharacterSkinMeta;
  nextState: DailyRewardState;
}

export function claimDailyReward(
  state: DailyRewardState,
  now = Date.now(),
): ClaimRewardResult | null {
  if (!canClaimDailyReward(state, now)) {
    return null;
  }

  const dayIndex = getActiveStreakStep(state, now);
  const tier = DAILY_REWARD_SCHEDULE[dayIndex];
  const unlockedSet = new Set<CharacterSkinId>(state.unlockedSkins);
  let unlockedNewSkin: CharacterSkinMeta | undefined;
  let nextEquipped = state.equippedSkin;

  if (tier.skinId) {
    if (!unlockedSet.has(tier.skinId)) {
      unlockedNewSkin = SKIN_BY_ID[tier.skinId];
    }
    unlockedSet.add(tier.skinId);
    nextEquipped = tier.skinId;
  }

  const nextStreak = dayIndex + 1 >= DAILY_REWARD_SCHEDULE.length ? 0 : dayIndex + 1;

  const nextState: DailyRewardState = {
    coins: Math.min(10_000_000, state.coins + tier.coins),
    streak: nextStreak,
    lastClaimAt: now,
    unlockedSkins: Array.from(unlockedSet),
    equippedSkin: nextEquipped,
    totalClaims: Math.min(100_000, state.totalClaims + 1),
  };

  return {
    claimed: true,
    tier,
    unlockedNewSkin,
    nextState,
  };
}

export function unlockSkinWithCoins(
  state: DailyRewardState,
  skinId: CharacterSkinId,
): DailyRewardState | null {
  const skin = SKIN_BY_ID[skinId];
  if (!skin) return null;
  if (state.unlockedSkins.includes(skinId)) {
    return { ...state, equippedSkin: skinId };
  }
  const cost = skin.coinCost ?? 0;
  if (cost <= 0 || state.coins < cost) {
    return null;
  }
  return {
    ...state,
    coins: state.coins - cost,
    unlockedSkins: [...state.unlockedSkins, skinId],
    equippedSkin: skinId,
  };
}

export function equipCharacterSkin(
  state: DailyRewardState,
  skinId: CharacterSkinId,
): DailyRewardState {
  if (!state.unlockedSkins.includes(skinId)) return state;
  return { ...state, equippedSkin: skinId };
}

export function mergeCloudRewardState(
  local: DailyRewardState,
  cloud: Partial<DailyRewardState> | null | undefined,
): DailyRewardState {
  if (!cloud) return local;
  const cleanCloud = sanitizeDailyRewardState(cloud);
  const mergedSkins = Array.from(
    new Set<CharacterSkinId>([...local.unlockedSkins, ...cleanCloud.unlockedSkins]),
  );
  const useCloudStreak = cleanCloud.lastClaimAt >= local.lastClaimAt;
  const preferredEquipped = useCloudStreak ? cleanCloud.equippedSkin : local.equippedSkin;
  return {
    coins: Math.max(local.coins, cleanCloud.coins),
    streak: useCloudStreak ? cleanCloud.streak : local.streak,
    lastClaimAt: Math.max(local.lastClaimAt, cleanCloud.lastClaimAt),
    unlockedSkins: mergedSkins,
    equippedSkin: mergedSkins.includes(preferredEquipped) ? preferredEquipped : 'classic',
    totalClaims: Math.max(local.totalClaims, cleanCloud.totalClaims),
  };
}
