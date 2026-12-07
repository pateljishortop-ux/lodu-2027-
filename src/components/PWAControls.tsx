import { useState } from 'react';
import { Check, Download, Share2, WifiOff, X } from 'lucide-react';
import { RippleButton } from './MaterialPrimitives';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const SHARED_WEB_LINK =
  'https://ais-pre-lpohmu6xb4wd2qmqbth5nu-341327299701.asia-east1.run.app';

function getLiveShareUrl(): string {
  if (
    typeof window !== 'undefined' &&
    window.location.origin &&
    !window.location.origin.includes('localhost')
  ) {
    return window.location.origin;
  }
  return SHARED_WEB_LINK;
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleDownloadClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyDownloadLink = async () => {
    try {
      await navigator.clipboard.writeText(getLiveShareUrl());
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      setLinkCopied(false);
    }
  };

  const downloadUrl = getLiveShareUrl();

  return (
    <>
      <RippleButton
        type="button"
        onClick={() => void handleDownloadClick()}
        aria-label="Download Offline App"
        title="App Download / Home Screen Install Karo"
        className={`flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#16c768]/45 bg-[#16c768]/18 font-extrabold text-[#16c768] shadow-[0_4px_12px_rgba(0,0,0,0.3)] hover:bg-[#16c768]/28 ${
          compact ? 'min-h-[44px] px-2.5 text-[11px] sm:px-3 sm:text-[12px]' : 'min-h-[44px] px-4 text-[13px]'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Download App</span>
      </RippleButton>

      {showGuide && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#090c16]/75 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Download & Install Remix 3D Ludo"
            className="w-[min(390px,100%)] rounded-[24px] border border-white/15 bg-[#181d2c] p-5 shadow-[0_18px_48px_rgba(0,0,0,0.7)]"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="m-0 text-[18px] font-bold text-[#eef1ff]">
                Download &amp; Offline Install
              </h3>
              <RippleButton
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </RippleButton>
            </div>

            <p className="m-0 mb-3 text-[12px] leading-relaxed text-[#b8c3e6]">
              Har Android, iPhone/iPad, aur Windows/Mac PC par bina Play Store ke install hota hai — touch swipe, mouse, aur keyboard (Space, 1-4, WASD/Arrows) sabke saath 100% offline chalta hai.
            </p>

            <div className="mb-3.5 rounded-2xl border border-white/10 bg-[#111830] p-3">
              <div className="mb-1 text-[11px] font-bold tracking-wide text-[#ffd166]">
                Direct Download Link
              </div>
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate rounded-lg bg-[#18203a] px-2.5 py-1.5 text-[11px] text-[#dce4ff]">
                  {downloadUrl}
                </span>
                <RippleButton
                  type="button"
                  onClick={() => void handleCopyDownloadLink()}
                  className="min-h-[36px] shrink-0 cursor-pointer rounded-lg bg-[#253054] px-3 text-[11px] font-bold text-[#eef1ff] hover:bg-[#313f6e]"
                >
                  {linkCopied ? 'Copied!' : 'Copy'}
                </RippleButton>
              </div>
            </div>

            {isIOS ? (
              <ol className="m-0 mb-4 list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-[#d7dcf2]">
                <li>
                  Is link ko <strong>Safari</strong> browser mein kholein (iPhone / iPad).
                </li>
                <li>
                  Neeche <strong>Share</strong> icon dabakar <strong>Add to Home Screen</strong> chunein.
                </li>
                <li>
                  Home screen se open karein — bina internet bhi full offline chalega!
                </li>
              </ol>
            ) : (
              <ol className="m-0 mb-4 list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-[#d7dcf2]">
                <li>
                  <strong>Mobile (Android):</strong> Chrome mein menu (<strong>⋮</strong>) → <strong>Install App / Add to Home screen</strong> tap karein.
                </li>
                <li>
                  <strong>PC (Windows / Mac):</strong> Chrome ya Edge address bar ke right side par <strong>Install (⊕)</strong> icon dabayein.
                </li>
                <li>
                  Install hote hi device par <strong>3D Ludo</strong> app icon aa jayega (100% offline ready).
                </li>
              </ol>
            )}

            <div className="flex gap-2">
              {isInstallable && (
                <RippleButton
                  type="button"
                  onClick={() => void install()}
                  className="min-h-[44px] flex-1 cursor-pointer rounded-full bg-[#16c768] text-[14px] font-bold text-[#0c1a12]"
                >
                  Install Now
                </RippleButton>
              )}
              <RippleButton
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] flex-1 cursor-pointer rounded-full bg-[#ffd166] text-[14px] font-bold text-[#1a1630]"
              >
                Samajh gaya
              </RippleButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ShareWebLinkButton({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl =
      typeof window !== 'undefined' &&
      window.location.origin &&
      !window.location.origin.includes('localhost')
        ? window.location.origin
        : SHARED_WEB_LINK;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Remix 3D Ludo',
          text: '3D Ludo & Saap-Seedhi online & offline khelo!',
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy if user cancels or share fails
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <RippleButton
      type="button"
      onClick={() => void handleShare()}
      aria-label="Copy or Share Web Link"
      title="Web Link Copy / Share Karo"
      className={`flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#161e36]/90 font-bold text-[#dce4ff] shadow-[0_4px_12px_rgba(0,0,0,0.35)] hover:bg-[#212b4a] ${
        compact ? 'min-h-[44px] px-2.5 text-[11px] sm:px-3 sm:text-[12px]' : 'min-h-[44px] px-4 text-[13px]'
      }`}
    >
      {copied ? (
        <>
          <Check className="h-4 w-4 shrink-0 text-[#16c768]" aria-hidden="true" />
          <span className="whitespace-nowrap text-[#16c768]">Link Copied</span>
        </>
      ) : (
        <>
          <Share2 className="h-4 w-4 shrink-0 text-[#ffd166]" aria-hidden="true" />
          <span className="whitespace-nowrap">Web Link</span>
        </>
      )}
    </RippleButton>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-xl border border-[#ffd166]/40 bg-[#181d2c]/95 px-3 py-1.5 text-[12px] font-bold text-[#ffd166] shadow-[0_8px_22px_rgba(0,0,0,0.55)]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Offline Mode · Ready to Play</span>
    </div>
  );
}
