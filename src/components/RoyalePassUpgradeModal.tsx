import React from 'react';
import { Check, Coins, Crown, Sparkles, X } from 'lucide-react';
import {
  ROYAL_PASS_COST,
  ROYAL_PASS_PLUS_COST,
  RP_ELITE_PLUS_BONUS_LEVELS,
  RP_SEASON_INFO,
  type PlayerProfile,
} from '../shared/types.ts';
import { gameAudio } from '../game/audio.ts';
import { RewardThumb } from './RewardThumb.tsx';

export interface RoyalePassUpgradeModalProps {
  user: PlayerProfile;
  busy: boolean;
  errorMsg?: string | null;
  onPurchase: (tier: 'elite' | 'elite_plus') => void;
  onClose: () => void;
}

const ELITE_PREVIEWS = [
  { kind: 'skin' as const, skinId: 'outfit_rp_valkyrie_bloom', label: 'Lv.1 Valkyrie' },
  { kind: 'skin' as const, skinId: 'helm_rp_valkyrie_crown', label: 'Lv.1 Circlet' },
  { kind: 'skin' as const, skinId: 'gun_rp_kar98_glacier', label: 'Lv.50 Kar98K' },
  { kind: 'skin' as const, skinId: 'outfit_rp_sovereign_empress_f', label: 'Lv.100 Duo' },
];

const PLUS_PREVIEWS = [
  { kind: 'skin' as const, skinId: 'outfit_rp_winter_monarch', label: 'Lv.10 Monarch' },
  { kind: 'vehicle_skin' as const, vehicleSkinId: 'veh_rp_thar_obsidian', label: 'Lv.20 Thar' },
  { kind: 'skin' as const, skinId: 'gun_rp_scarl_valkyrie', label: 'Lv.25 SCAR-L' },
  { kind: 'premium_coupon' as const, label: '×2 Prem Ticket' },
];

export const RoyalePassUpgradeModal: React.FC<RoyalePassUpgradeModalProps> = ({
  user,
  busy,
  errorMsg,
  onPurchase,
  onClose,
}) => {
  const hasElite = Boolean(user.royalPassUnlocked);
  const hasPlus = Boolean(user.royalPassPlus);
  const plusCost = hasElite
    ? Math.max(0, ROYAL_PASS_PLUS_COST - ROYAL_PASS_COST)
    : ROYAL_PASS_PLUS_COST;

  const canAffordElite = user.coins >= ROYAL_PASS_COST;
  const canAffordPlus = user.coins >= plusCost;

  return (
    <div
      className="hr-modal-backdrop z-[75] bg-black/82 text-slate-100"
      onClick={() => {
        if (!busy) {
          gameAudio.playUiClick();
          onClose();
        }
      }}
    >
      <div
        className="hr-modal-panel relative flex max-w-4xl flex-col overflow-hidden rounded-lg border border-amber-400/35 bg-[#090e1a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0d1424] px-3 py-2 wide:px-5 wide:py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Crown className="h-4 w-4 shrink-0 text-amber-400" />
            <h3 className="font-display truncate text-lg wide:text-2xl font-extrabold tracking-wider text-white uppercase">
              Upgrade Royale Pass · {RP_SEASON_INFO.code}
            </h3>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-xs wide:text-sm font-bold text-amber-300 tabular-nums">
              <Coins className="h-3.5 w-3.5" />
              <span>{user.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                gameAudio.playUiClick();
                onClose();
              }}
              aria-label="Close upgrade modal"
              className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Split Comparison Body */}
        <div className="hr-scroll-thin relative grid flex-1 min-h-0 grid-cols-2 gap-2.5 wide:gap-4 overflow-y-auto p-2.5 wide:p-4">
          {/* ELITE PASS (Left - Ivory / Silver) */}
          <div className="flex flex-col justify-between overflow-hidden rounded-md border border-slate-300/35 bg-gradient-to-b from-[#171f30] to-[#0c111d]">
            <div>
              <div className="bg-gradient-to-r from-slate-100 via-slate-200 to-slate-300 px-3 py-1.5 wide:px-4 wide:py-2.5 text-slate-950">
                <div className="text-[9px] wide:text-[10px] font-extrabold tracking-[0.2em] uppercase text-slate-700">
                  Lv. 1–100 Track
                </div>
                <div className="font-display text-lg wide:text-2xl font-black tracking-wide uppercase leading-tight">
                  Elite Pass
                </div>
              </div>

              <ul className="space-y-1 wide:space-y-1.5 px-3 py-2 wide:px-4 wide:py-3 text-[10px] wide:text-xs text-slate-200">
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-sky-300" />
                  <span>Unlocks all 100 Elite dual-slot rewards (outfits, guns, cars, planes)</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-sky-300" />
                  <span>Instant Lv.1 Radiant Valkyrie Set & Winged Circlet</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-sky-300" />
                  <span>Earn back up to {RP_SEASON_INFO.totalCoinRebate.toLocaleString()} Coins in rebates</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-sky-300" />
                  <span>100% earned with free in-game Coins</span>
                </li>
              </ul>

              <div className="grid grid-cols-4 gap-1 px-2.5 wide:px-4 pb-2">
                {ELITE_PREVIEWS.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-col items-center rounded border border-white/10 bg-slate-950/80 p-1"
                  >
                    <div className="aspect-square w-full">
                      <RewardThumb kind={item.kind} skinId={item.skinId} rarity="Mythic" eager />
                    </div>
                    <span className="mt-0.5 w-full truncate text-center text-[8px] wide:text-[9px] font-semibold text-slate-300">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 p-2.5 wide:p-3.5">
              <button
                type="button"
                disabled={busy || hasElite || !canAffordElite}
                onClick={() => {
                  gameAudio.playUiClick();
                  onPurchase('elite');
                }}
                className={`whitespace-nowrap shrink-0 flex w-full items-center justify-center gap-1.5 rounded py-2 wide:py-2.5 text-xs wide:text-sm font-extrabold tracking-wider uppercase transition tabular-nums ${
                  hasElite
                    ? 'border border-emerald-400/40 bg-emerald-950/80 text-emerald-200 cursor-default'
                    : canAffordElite
                    ? 'bg-slate-100 text-slate-950 hover:bg-white'
                    : 'border border-white/15 bg-slate-900 text-slate-400 cursor-not-allowed'
                }`}
              >
                {hasElite ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Active</span>
                  </>
                ) : (
                  <>
                    <Coins className="h-3.5 w-3.5 text-amber-600" />
                    <span>Unlock · {ROYAL_PASS_COST.toLocaleString()}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* ELITE PASS PLUS (Right - 24K Gold) */}
          <div className="flex flex-col justify-between overflow-hidden rounded-md border border-amber-400/75 bg-gradient-to-b from-[#291b09] via-[#171108] to-[#0d0a06]">
            <div>
              <div className="bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 px-3 py-1.5 wide:px-4 wide:py-2.5 text-slate-950">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] wide:text-[10px] font-extrabold tracking-[0.2em] uppercase text-amber-950">
                    +{RP_ELITE_PLUS_BONUS_LEVELS} Instant Levels
                  </span>
                  <span className="text-[9px] wide:text-[10px] font-black uppercase text-amber-950">
                    Save 1,300 C
                  </span>
                </div>
                <div className="font-display text-lg wide:text-2xl font-black tracking-wide uppercase leading-tight">
                  Elite Pass Plus
                </div>
              </div>

              <ul className="space-y-1 wide:space-y-1.5 px-3 py-2 wide:px-4 wide:py-3 text-[10px] wide:text-xs text-amber-50">
                <li className="flex items-start gap-1.5">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
                  <span>Includes everything in Elite Pass (Lv. 1–100)</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
                  <span>
                    <strong className="text-amber-300">+{RP_ELITE_PLUS_BONUS_LEVELS} RP Levels</strong> instantly unlocked
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
                  <span>Bonus: 2 Premium Crate Coupons + 300 Coins right away</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
                  <span>Jump straight to Frost Monarch, Bone Thar & SCAR-L</span>
                </li>
              </ul>

              <div className="grid grid-cols-4 gap-1 px-2.5 wide:px-4 pb-2">
                {PLUS_PREVIEWS.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-col items-center rounded border border-amber-400/30 bg-stone-950/85 p-1"
                  >
                    <div className="aspect-square w-full">
                      <RewardThumb
                        kind={item.kind}
                        skinId={'skinId' in item ? item.skinId : undefined}
                        vehicleSkinId={'vehicleSkinId' in item ? item.vehicleSkinId : undefined}
                        rarity="Conqueror"
                        eager
                      />
                    </div>
                    <span className="mt-0.5 w-full truncate text-center text-[8px] wide:text-[9px] font-semibold text-amber-200">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-amber-400/20 p-2.5 wide:p-3.5">
              <button
                type="button"
                disabled={busy || hasPlus || !canAffordPlus}
                onClick={() => {
                  gameAudio.playUiClick();
                  onPurchase('elite_plus');
                }}
                className={`relative overflow-hidden whitespace-nowrap shrink-0 flex w-full items-center justify-center gap-1.5 rounded py-2 wide:py-2.5 text-xs wide:text-sm font-extrabold tracking-wider uppercase transition tabular-nums ${
                  hasPlus
                    ? 'border border-emerald-400/40 bg-emerald-950/80 text-emerald-200 cursor-default'
                    : canAffordPlus
                    ? 'hr-rp-sheen bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 text-slate-950 hover:brightness-105'
                    : 'border border-amber-400/25 bg-stone-900 text-amber-200/50 cursor-not-allowed'
                }`}
              >
                {hasPlus ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Elite+ Active</span>
                  </>
                ) : (
                  <>
                    <Coins className="h-3.5 w-3.5 text-amber-900" />
                    <span>
                      {hasElite ? 'Upgrade' : 'Unlock'} · {plusCost.toLocaleString()}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Center Hex Crest Divider (wide screens) */}
          <div className="pointer-events-none hidden wide:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-14 w-12 items-center justify-center hr-hex-crest bg-gradient-to-b from-amber-300 to-amber-600 p-[2px]">
            <div className="flex h-full w-full flex-col items-center justify-center hr-hex-crest bg-[#090d16]">
              <span className="font-display text-sm font-black leading-none text-amber-300">
                {RP_SEASON_INFO.code}
              </span>
              <span className="text-[8px] font-bold tracking-wider text-slate-300 uppercase">
                100 RP
              </span>
            </div>
          </div>
        </div>

        {/* Footer Hint / Error */}
        {(errorMsg || (!hasElite && !canAffordElite)) && (
          <div className="shrink-0 border-t border-white/10 bg-[#0b101d] px-4 py-1.5 text-center text-[11px] font-semibold text-amber-200">
            {errorMsg ??
              'Need more Coins? Claim your Daily Check-In mission (+160 Coins) or finish matches to earn free Coins.'}
          </div>
        )}
      </div>
    </div>
  );
};
