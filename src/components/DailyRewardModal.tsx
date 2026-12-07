import { useEffect, useState } from 'react';
import { Check, Clock, Coins, Crown, Gift, Lock, Sparkles, X } from 'lucide-react';
import { RippleButton } from './MaterialPrimitives';
import {
  CHARACTER_SKINS,
  CharacterSkinId,
  DAILY_REWARD_SCHEDULE,
  DailyRewardState,
  SKIN_BY_ID,
  canClaimDailyReward,
  formatCountdown,
  getActiveStreakStep,
  msUntilNextClaim,
} from '../game/dailyRewards';

function SkinEmblemSvg({
  skinId,
  primaryHex,
  accentHex,
}: {
  skinId: CharacterSkinId;
  primaryHex: string;
  accentHex: string;
}) {
  return (
    <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="#111830" stroke={primaryHex} strokeWidth="2" />
      <circle cx="24" cy="27" r="9.5" fill={primaryHex} opacity="0.92" />
      <circle cx="20.5" cy="25" r="1.4" fill="#111830" />
      <circle cx="27.5" cy="25" r="1.4" fill="#111830" />
      {skinId === 'royal_gold' && (
        <path
          d="M15 17 L18 10 L24 14 L30 10 L33 17 Z"
          fill="#ffd166"
          stroke="#fff3c4"
          strokeWidth="1.2"
        />
      )}
      {skinId === 'cyber_neon' && (
        <ellipse
          cx="24"
          cy="13"
          rx="11"
          ry="3.2"
          fill="none"
          stroke={accentHex}
          strokeWidth="2.4"
        />
      )}
      {skinId === 'emerald_dragon' && (
        <>
          <path d="M16 18 L12 9 L20 15 Z" fill="#ffd166" />
          <path d="M32 18 L36 9 L28 15 Z" fill="#ffd166" />
        </>
      )}
      {skinId === 'crimson_samurai' && (
        <path
          d="M14 15 L24 8 L34 15 L28 17 L24 12 L20 17 Z"
          fill="#ffd166"
        />
      )}
      {skinId === 'cosmic_prism' && (
        <>
          <ellipse cx="24" cy="13" rx="11" ry="3" fill="none" stroke="#19d3ff" strokeWidth="2" />
          <polygon points="24,5 26,10 31,10 27,13 28,18 24,15 20,18 21,13 17,10 22,10" fill="#ffd166" />
        </>
      )}
      {skinId === 'classic' && (
        <circle cx="24" cy="14" r="3" fill={accentHex} opacity="0.7" />
      )}
    </svg>
  );
}

export function DailyBonusButton({
  rewardState,
  onClick,
}: {
  rewardState: DailyRewardState;
  onClick: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const ready = canClaimDailyReward(rewardState, now);
  const remaining = msUntilNextClaim(rewardState, now);

  return (
    <RippleButton
      type="button"
      onClick={onClick}
      aria-label={ready ? 'Claim 24-hour Daily Bonus' : 'Open Daily Rewards & Skins'}
      title="Daily Bonus & Special Skins"
      className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border px-2.5 text-[11px] font-extrabold shadow-[0_4px_12px_rgba(0,0,0,0.35)] sm:px-3 sm:text-[12px] ${
        ready
          ? 'border-[#ffd166]/65 bg-[#ffd166]/18 text-[#ffd166] hover:bg-[#ffd166]/28'
          : 'border-white/12 bg-[#161e36]/90 text-[#dce4ff] hover:bg-[#212b4a]'
      }`}
    >
      <Gift className="h-4 w-4 shrink-0 text-[#ffd166]" aria-hidden="true" />
      <span className="whitespace-nowrap">
        {ready ? 'Daily Bonus' : formatCountdown(remaining)}
      </span>
      <span aria-hidden="true" className="text-white/30">
        ·
      </span>
      <span className="flex items-center gap-1 whitespace-nowrap tabular-nums text-[#ffd166]">
        <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {rewardState.coins.toLocaleString()}
      </span>
    </RippleButton>
  );
}

interface DailyRewardModalProps {
  open: boolean;
  rewardState: DailyRewardState;
  lastClaimBanner: string | null;
  onClose: () => void;
  onClaimDaily: () => void;
  onEquipSkin: (skinId: CharacterSkinId) => void;
  onUnlockSkin: (skinId: CharacterSkinId) => void;
}

export function DailyRewardModal({
  open,
  rewardState,
  lastClaimBanner,
  onClose,
  onClaimDaily,
  onEquipSkin,
  onUnlockSkin,
}: DailyRewardModalProps) {
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTab] = useState<'daily' | 'skins'>('daily');

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const ready = canClaimDailyReward(rewardState, now);
  const remainingMs = msUntilNextClaim(rewardState, now);
  const activeIdx = getActiveStreakStep(rewardState, now);
  const activeTier = DAILY_REWARD_SCHEDULE[activeIdx];
  const equippedMeta = SKIN_BY_ID[rewardState.equippedSkin];

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#080b14]/80 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Daily Rewards and Special Character Skins"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-[min(660px,100%)] flex-col overflow-hidden rounded-[28px] border border-white/14 bg-[#161e36] shadow-[0_24px_64px_rgba(0,0,0,0.72)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display m-0 text-[22px] font-extrabold text-balance text-[#eef1ff]">
              Daily Rewards &amp; Skins
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[#aeb6d6]">
              <span className="flex items-center gap-1 text-[#ffd166] tabular-nums">
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                {rewardState.coins.toLocaleString()} Coins
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Skin: {equippedMeta.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {ready ? '24h Bonus Ready' : `Next in ${formatCountdown(remainingMs)}`}
              </span>
            </div>
          </div>

          <RippleButton
            type="button"
            onClick={onClose}
            aria-label="Close Daily Rewards"
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-[#aeb6d6] hover:bg-white/10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </RippleButton>
        </div>

        {/* Segmented Tab Switch */}
        <div className="border-b border-white/10 bg-[#111830]/60 px-5 py-2.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#111830] p-1">
            <button
              type="button"
              onClick={() => setTab('daily')}
              className={`min-h-[38px] cursor-pointer rounded-lg px-3 text-[13px] font-extrabold transition-colors whitespace-nowrap ${
                tab === 'daily'
                  ? 'bg-[#212b4a] text-[#ffd166]'
                  : 'text-[#aeb6d6] hover:text-[#eef1ff]'
              }`}
            >
              24h Daily Calendar
            </button>
            <button
              type="button"
              onClick={() => setTab('skins')}
              className={`min-h-[38px] cursor-pointer rounded-lg px-3 text-[13px] font-extrabold transition-colors whitespace-nowrap ${
                tab === 'skins'
                  ? 'bg-[#212b4a] text-[#19d3ff]'
                  : 'text-[#aeb6d6] hover:text-[#eef1ff]'
              }`}
            >
              Special Skins ({rewardState.unlockedSkins.length}/{CHARACTER_SKINS.length})
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {lastClaimBanner && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2.5 rounded-2xl border border-[#16c768]/45 bg-[#16c768]/14 px-4 py-3 text-[13px] font-bold text-[#9cf5c3]"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#16c768]" aria-hidden="true" />
              <span>{lastClaimBanner}</span>
            </div>
          )}

          {tab === 'daily' ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {DAILY_REWARD_SCHEDULE.map((tier, idx) => {
                  const isClaimedInCycle = idx < activeIdx || (!ready && idx === activeIdx && rewardState.lastClaimAt > 0 && idx < rewardState.streak);
                  const isCurrentReady = ready && idx === activeIdx;
                  const isNextLocked = !isClaimedInCycle && !isCurrentReady;
                  const skinMeta = tier.skinId ? SKIN_BY_ID[tier.skinId] : null;

                  return (
                    <div
                      key={tier.day}
                      className={`flex flex-col justify-between gap-2 rounded-2xl border p-3 transition-colors ${
                        tier.day === 7 ? 'col-span-2' : ''
                      } ${
                        isCurrentReady
                          ? 'border-[#ffd166] bg-[#242e52] shadow-[0_6px_18px_rgba(255,209,102,0.18)]'
                          : isClaimedInCycle
                            ? 'border-[#16c768]/35 bg-[#122628]/70'
                            : 'border-white/10 bg-[#111830]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                        <span className="text-[#aeb6d6]">Day {tier.day}</span>
                        {isClaimedInCycle ? (
                          <span className="flex items-center gap-1 text-[#16c768]">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Claimed
                          </span>
                        ) : isCurrentReady ? (
                          <span className="flex items-center gap-1 text-[#ffd166]">
                            <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                            Ready
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[#7b86ad]">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Locked
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 py-0.5">
                        {skinMeta ? (
                          <SkinEmblemSvg
                            skinId={skinMeta.id}
                            primaryHex={skinMeta.primaryHex}
                            accentHex={skinMeta.accentHex}
                          />
                        ) : (
                          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#ffd166]/40 bg-[#182142] text-[#ffd166]">
                            <Coins className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-extrabold text-[#eef1ff]">
                            {tier.title}
                          </div>
                          <div className="text-[12px] font-bold tabular-nums text-[#ffd166]">
                            +{tier.coins.toLocaleString()} Coins
                          </div>
                          {skinMeta && (
                            <div className="truncate text-[11px] font-semibold text-[#19d3ff]">
                              + {skinMeta.name}
                            </div>
                          )}
                        </div>
                      </div>

                      {isNextLocked && idx === activeIdx && !ready && (
                        <div className="text-[11px] font-semibold tabular-nums text-[#aeb6d6]">
                          Unlocks in {formatCountdown(remainingMs)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Primary 24h Claim CTA */}
              <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-[#111830] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-[14px] font-extrabold text-[#eef1ff]">
                    {ready
                      ? `Day ${activeTier.day} Bonus Ready!`
                      : 'Already Claimed Today'}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#aeb6d6]">
                    {ready
                      ? activeTier.skinId
                        ? `Claim +${activeTier.coins} Coins & unlock ${SKIN_BY_ID[activeTier.skinId].name}`
                        : `Claim +${activeTier.coins} Coins · Come back every 24h to keep streak`
                      : `Next 24h bonus available in ${formatCountdown(remainingMs)}`}
                  </div>
                </div>

                <RippleButton
                  type="button"
                  onClick={onClaimDaily}
                  disabled={!ready}
                  className={`min-h-[46px] shrink-0 cursor-pointer rounded-xl px-5 text-[14px] font-black whitespace-nowrap transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                    ready
                      ? 'bg-[#ffd166] text-[#1a1630] shadow-[0_6px_18px_rgba(255,209,102,0.3)] hover:brightness-105'
                      : 'border border-white/12 bg-[#1c2442] text-[#aeb6d6]'
                  }`}
                >
                  {ready
                    ? `Claim +${activeTier.coins} Coins`
                    : `Wait ${formatCountdown(remainingMs)}`}
                </RippleButton>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="m-0 text-[12px] leading-relaxed text-[#aeb6d6]">
                Equipped skin automatically decorates your 3D Hero &amp; Team 1 characters in 3D Ludo and Saap-Seedhi.
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {CHARACTER_SKINS.map((skin) => {
                  const unlocked = rewardState.unlockedSkins.includes(skin.id);
                  const equipped = rewardState.equippedSkin === skin.id;
                  const cost = skin.coinCost ?? 0;
                  const canAfford = cost > 0 && rewardState.coins >= cost;

                  return (
                    <div
                      key={skin.id}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 ${
                        equipped
                          ? 'border-[#16c768]/65 bg-[#12282a]/80'
                          : 'border-white/10 bg-[#111830]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <SkinEmblemSvg
                          skinId={skin.id}
                          primaryHex={skin.primaryHex}
                          accentHex={skin.accentHex}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="truncate text-[14px] font-extrabold text-[#eef1ff]">
                              {skin.name}
                            </div>
                            {equipped && (
                              <Crown className="h-4 w-4 shrink-0 text-[#16c768]" aria-hidden="true" />
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-[#aeb6d6]">
                            {skin.subtitle}
                          </div>
                          <div className="mt-1 text-[11px] font-bold text-[#ffd166]">
                            {unlocked ? 'Unlocked' : skin.badgeText}
                          </div>
                        </div>
                      </div>

                      {unlocked ? (
                        <RippleButton
                          type="button"
                          onClick={() => onEquipSkin(skin.id)}
                          disabled={equipped}
                          className={`min-h-[40px] w-full cursor-pointer rounded-xl px-4 text-[13px] font-extrabold whitespace-nowrap ${
                            equipped
                              ? 'border border-[#16c768]/45 bg-[#16c768]/20 text-[#16c768] cursor-default'
                              : 'bg-[#253054] text-[#eef1ff] hover:bg-[#313f6e]'
                          }`}
                        >
                          {equipped ? 'Equipped' : 'Equip Skin'}
                        </RippleButton>
                      ) : (
                        <RippleButton
                          type="button"
                          onClick={() => onUnlockSkin(skin.id)}
                          disabled={!canAfford}
                          className={`min-h-[40px] w-full cursor-pointer rounded-xl px-4 text-[13px] font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${
                            canAfford
                              ? 'bg-[#ffd166] text-[#1a1630] hover:brightness-105'
                              : 'border border-white/12 bg-[#1c2442] text-[#aeb6d6]'
                          }`}
                        >
                          {canAfford
                            ? `Unlock · ${cost.toLocaleString()} Coins`
                            : skin.unlockDay
                              ? `Day ${skin.unlockDay} or ${cost} Coins`
                              : `Need ${cost.toLocaleString()} Coins`}
                        </RippleButton>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
