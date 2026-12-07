import { User } from 'firebase/auth';
import { Cloud, LogIn, LogOut, Trophy } from 'lucide-react';
import { useState } from 'react';
import { CountryFlag } from './CountryFlag';
import { RippleButton } from './MaterialPrimitives';
import { CloudMatchEntry } from '../lib/cloudSync';

interface CloudProfileCardProps {
  accent: string;
  user: User | null;
  authReady: boolean;
  recentMatches: CloudMatchEntry[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function CloudProfileCard({
  accent,
  user,
  authReady,
  recentMatches,
  onSignIn,
  onSignOut,
}: CloudProfileCardProps) {
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const handleSignInClick = async () => {
    setBusy(true);
    setHint(null);
    try {
      await onSignIn();
    } catch {
      setHint('Sign-in poora nahi hua; offline local save chalu hai.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setBusy(true);
    setHint(null);
    try {
      await onSignOut();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#22283a] p-3.5">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
            style={{ backgroundColor: `${accent}22`, color: accent }}
          >
            <Cloud className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold text-[#eef1ff]">
              {user ? user.displayName || user.email || 'Synced Player' : 'Cloud Save & Match History'}
            </div>
            <div className="truncate text-[11px] text-[#aeb6d6]">
              {user
                ? 'Offline-first sync ON · Scores aur Desh Flags saved'
                : 'Google Sign-In se stats aur flags cloud par save rakho (Offline bhi chalta hai)'}
            </div>
          </div>
        </div>

        {authReady && !user && (
          <RippleButton
            type="button"
            disabled={busy}
            onClick={() => void handleSignInClick()}
            className="flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12px] font-extrabold text-[#1a1630] shadow-sm disabled:opacity-50"
            style={{ backgroundColor: accent }}
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{busy ? 'Opening...' : 'Sign In'}</span>
          </RippleButton>
        )}

        {authReady && user && (
          <RippleButton
            type="button"
            disabled={busy}
            onClick={() => void handleSignOutClick()}
            className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#181d2c] px-3 text-[11px] font-bold text-[#eef1ff] hover:bg-[#2c3348] disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5 text-[#aeb6d6]" aria-hidden="true" />
            <span>Sign Out</span>
          </RippleButton>
        )}
      </div>

      {hint && <p className="m-0 mt-2 text-[11px] font-medium text-[#ffd166]">{hint}</p>}

      {user && recentMatches.length > 0 && (
        <div className="mt-3 border-t border-white/10 pt-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9aa6cc]">
            <Trophy className="h-3.5 w-3.5 text-[#ffd166]" aria-hidden="true" />
            <span>Recent Saved Matches</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {recentMatches.slice(0, 4).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#181d2c] px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <CountryFlag code={m.countryCode} className="h-3 w-4.5" />
                  <span className="truncate font-bold uppercase text-[#dce4ff]">{m.game}</span>
                  <span className="truncate text-[#9aa6cc]">· {m.winner}</span>
                </div>
                <span className="shrink-0 font-bold text-[#ffd166] tabular-nums">{m.score}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
