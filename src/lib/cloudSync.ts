import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CountryCode,
  DEFAULT_PLAYER_FLAGS,
  FirestoreCountryCode,
  isCountryCode,
  toFirestoreCountryCode,
} from '../game/countryFlags';
import {
  CharacterSkinId,
  isCharacterSkinId,
  mergeCloudRewardState,
  sanitizeUnlockedSkins,
} from '../game/dailyRewards';
import { PlayerStatsMap } from '../game/stats';
import { HudStyle } from '../game/uiPrefs';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface CloudProfilePayload {
  displayName: string;
  playerFlags: [FirestoreCountryCode, FirestoreCountryCode, FirestoreCountryCode, FirestoreCountryCode];
  showPlayerFlags: boolean;
  teamWins: [number, number, number, number];
  teamGames: [number, number, number, number];
  accent: string;
  hudStyle: HudStyle;
  coins: number;
  dailyStreak: number;
  lastDailyClaimAt: number;
  unlockedSkins: CharacterSkinId[];
  equippedSkin: CharacterSkinId;
}

export interface CloudMatchEntry {
  id: string;
  game: 'ludo' | 'snakes';
  winner: string;
  score: number;
  countryCode: CountryCode;
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : min;
  return Math.min(max, Math.max(min, n));
}

function sanitizeDisplayName(name: string | null | undefined, email: string | null | undefined): string {
  const raw = (name || email?.split('@')[0] || 'Player').trim();
  return raw.slice(0, 80) || 'Player';
}

export function sanitizeCloudFlags(
  raw: unknown,
): [FirestoreCountryCode, FirestoreCountryCode, FirestoreCountryCode, FirestoreCountryCode] {
  const arr = Array.isArray(raw) ? raw : [];
  return [
    toFirestoreCountryCode(isCountryCode(arr[0]) ? arr[0] : DEFAULT_PLAYER_FLAGS[0]),
    toFirestoreCountryCode(isCountryCode(arr[1]) ? arr[1] : DEFAULT_PLAYER_FLAGS[1]),
    toFirestoreCountryCode(isCountryCode(arr[2]) ? arr[2] : DEFAULT_PLAYER_FLAGS[2]),
    toFirestoreCountryCode(isCountryCode(arr[3]) ? arr[3] : DEFAULT_PLAYER_FLAGS[3]),
  ];
}

function sanitizeHex(val: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(val) ? val : '#ffd166';
}

export function statsMapToArrays(stats: PlayerStatsMap): {
  teamWins: [number, number, number, number];
  teamGames: [number, number, number, number];
} {
  return {
    teamWins: [
      clampInt(stats[0]?.wins, 0, 1000000),
      clampInt(stats[1]?.wins, 0, 1000000),
      clampInt(stats[2]?.wins, 0, 1000000),
      clampInt(stats[3]?.wins, 0, 1000000),
    ],
    teamGames: [
      clampInt(stats[0]?.gamesPlayed, 0, 1000000),
      clampInt(stats[1]?.gamesPlayed, 0, 1000000),
      clampInt(stats[2]?.gamesPlayed, 0, 1000000),
      clampInt(stats[3]?.gamesPlayed, 0, 1000000),
    ],
  };
}

export async function loadOrCreateCloudProfile(
  user: User,
  localFallback: CloudProfilePayload,
): Promise<CloudProfilePayload> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const cleanSkins = sanitizeUnlockedSkins(localFallback.unlockedSkins);
  const cleanEquipped =
    isCharacterSkinId(localFallback.equippedSkin) && cleanSkins.includes(localFallback.equippedSkin)
      ? localFallback.equippedSkin
      : 'classic';

  if (!snap.exists()) {
    const initialData = {
      uid: user.uid,
      displayName: sanitizeDisplayName(user.displayName, user.email),
      playerFlags: sanitizeCloudFlags(localFallback.playerFlags),
      showPlayerFlags: Boolean(localFallback.showPlayerFlags),
      teamWins: localFallback.teamWins.map((n) => clampInt(n, 0, 1000000)),
      teamGames: localFallback.teamGames.map((n) => clampInt(n, 0, 1000000)),
      templeBestScore: 0,
      smashBestScore: 0,
      chessWins: 0,
      accent: sanitizeHex(localFallback.accent),
      hudStyle: localFallback.hudStyle === 'classic' ? 'classic' : 'minimal',
      coins: clampInt(localFallback.coins, 0, 10000000),
      dailyStreak: clampInt(localFallback.dailyStreak, 0, 365),
      lastDailyClaimAt: clampInt(localFallback.lastDailyClaimAt, 0, 9999999999999),
      unlockedSkins: cleanSkins,
      equippedSkin: cleanEquipped,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(ref, initialData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return {
      ...localFallback,
      displayName: initialData.displayName,
      unlockedSkins: cleanSkins,
      equippedSkin: cleanEquipped,
    };
  }

  const data = snap.data();
  const mergedWins: [number, number, number, number] = [0, 1, 2, 3].map((i) =>
    Math.max(
      clampInt(Array.isArray(data.teamWins) ? data.teamWins[i] : 0, 0, 1000000),
      clampInt(localFallback.teamWins[i], 0, 1000000),
    ),
  ) as [number, number, number, number];
  const mergedGames: [number, number, number, number] = [0, 1, 2, 3].map((i) =>
    Math.max(
      clampInt(Array.isArray(data.teamGames) ? data.teamGames[i] : 0, 0, 1000000),
      clampInt(localFallback.teamGames[i], 0, 1000000),
    ),
  ) as [number, number, number, number];

  const mergedRewards = mergeCloudRewardState(
    {
      coins: localFallback.coins,
      streak: localFallback.dailyStreak,
      lastClaimAt: localFallback.lastDailyClaimAt,
      unlockedSkins: cleanSkins,
      equippedSkin: cleanEquipped,
      totalClaims: 0,
    },
    {
      coins: typeof data.coins === 'number' ? data.coins : undefined,
      streak: typeof data.dailyStreak === 'number' ? data.dailyStreak : undefined,
      lastClaimAt: typeof data.lastDailyClaimAt === 'number' ? data.lastDailyClaimAt : undefined,
      unlockedSkins: Array.isArray(data.unlockedSkins)
        ? sanitizeUnlockedSkins(data.unlockedSkins)
        : undefined,
      equippedSkin: isCharacterSkinId(data.equippedSkin) ? data.equippedSkin : undefined,
    },
  );

  const merged: CloudProfilePayload = {
    displayName: sanitizeDisplayName(
      typeof data.displayName === 'string' ? data.displayName : user.displayName,
      user.email,
    ),
    playerFlags: sanitizeCloudFlags(data.playerFlags),
    showPlayerFlags:
      typeof data.showPlayerFlags === 'boolean'
        ? data.showPlayerFlags
        : localFallback.showPlayerFlags,
    teamWins: mergedWins,
    teamGames: mergedGames,
    accent: sanitizeHex(typeof data.accent === 'string' ? data.accent : localFallback.accent),
    hudStyle:
      data.hudStyle === 'classic' || data.hudStyle === 'minimal'
        ? data.hudStyle
        : localFallback.hudStyle,
    coins: mergedRewards.coins,
    dailyStreak: mergedRewards.streak,
    lastDailyClaimAt: mergedRewards.lastClaimAt,
    unlockedSkins: mergedRewards.unlockedSkins,
    equippedSkin: mergedRewards.equippedSkin,
  };

  return merged;
}

export async function saveCloudProfile(
  uid: string,
  payload: CloudProfilePayload,
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const cleanSkins = sanitizeUnlockedSkins(payload.unlockedSkins).slice(0, 10);
  const cleanEquipped =
    isCharacterSkinId(payload.equippedSkin) && cleanSkins.includes(payload.equippedSkin)
      ? payload.equippedSkin
      : 'classic';
  try {
    await updateDoc(ref, {
      displayName: payload.displayName.slice(0, 80) || 'Player',
      playerFlags: sanitizeCloudFlags(payload.playerFlags),
      showPlayerFlags: Boolean(payload.showPlayerFlags),
      teamWins: payload.teamWins.map((n) => clampInt(n, 0, 1000000)),
      teamGames: payload.teamGames.map((n) => clampInt(n, 0, 1000000)),
      templeBestScore: 0,
      smashBestScore: 0,
      chessWins: 0,
      accent: sanitizeHex(payload.accent),
      hudStyle: payload.hudStyle === 'classic' ? 'classic' : 'minimal',
      coins: clampInt(payload.coins, 0, 10000000),
      dailyStreak: clampInt(payload.dailyStreak, 0, 365),
      lastDailyClaimAt: clampInt(payload.lastDailyClaimAt, 0, 9999999999999),
      unlockedSkins: cleanSkins,
      equippedSkin: cleanEquipped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordCloudMatch(
  uid: string,
  entry: Omit<CloudMatchEntry, 'id'>,
): Promise<void> {
  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/matches/${matchId}`;
  const ref = doc(db, 'users', uid, 'matches', matchId);
  try {
    await setDoc(ref, {
      ownerId: uid,
      game: entry.game,
      winner: entry.winner.slice(0, 32) || 'Winner',
      score: clampInt(entry.score, 0, 100000000),
      countryCode: toFirestoreCountryCode(isCountryCode(entry.countryCode) ? entry.countryCode : 'IN'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRecentMatches(uid: string): Promise<CloudMatchEntry[]> {
  const path = `users/${uid}/matches`;
  try {
    const q = query(
      collection(db, 'users', uid, 'matches'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(8),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        game: data.game === 'snakes' ? 'snakes' : 'ludo',
        winner: typeof data.winner === 'string' ? data.winner : 'Winner',
        score: clampInt(data.score, 0, 100000000),
        countryCode: isCountryCode(data.countryCode) ? data.countryCode : 'IN',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
