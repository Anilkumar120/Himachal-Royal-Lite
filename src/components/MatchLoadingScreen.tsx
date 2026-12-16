import React, { useEffect, useState } from 'react';
import { MapPin, ShieldAlert, ShieldBan, ShieldCheck } from 'lucide-react';
import {
  GAME_MODE_VARIANTS,
  MATCH_MODES,
  type GameModeVariant,
  type HimachalDistrict,
  type MatchModeId,
} from '../shared/types.ts';
import { HimachalCrest } from './HimachalCrest.tsx';

interface MatchLoadingScreenProps {
  open: boolean;
  mode: MatchModeId;
  modeVariant: GameModeVariant;
  dropZone: HimachalDistrict;
  roomCode: string;
  durationMs?: number;
}

const LOADING_TIPS = [
  'Land with your Squad Leader by keeping Follow Leader active during C-130 takeoff.',
  'Use Snowstorm cover and Pahadi stone walls to flank enemy squads.',
  'Red Airdrop smoke drops Level 3 Armor and AWM sniper rifles across Himachal ridges.',
  'Crouch or Prone inside tall grass and pine shadows to reduce enemy footsteps radar range.',
];

export const MatchLoadingScreen: React.FC<MatchLoadingScreenProps> = ({
  open,
  mode,
  modeVariant,
  dropZone,
  roomCode,
  durationMs = 1500,
}) => {
  const [progress, setProgress] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setProgress(0);
      return;
    }
    setTipIndex(Math.floor(Math.random() * LOADING_TIPS.length));
    const start = performance.now();
    let raf = 0;
    const step = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (pct < 100) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open, durationMs]);

  if (!open) return null;

  const variantSpec =
    GAME_MODE_VARIANTS.find((v) => v.id === modeVariant) ?? GAME_MODE_VARIANTS[0];
  const modeSpec = MATCH_MODES.find((m) => m.id === mode) ?? MATCH_MODES[0];
  const remainSec = Math.max(1, Math.ceil(((100 - progress) / 100) * (durationMs / 1000)));
  const statusText =
    progress < 30
      ? 'Syncing 3D Terrain & Squad Roster...'
      : progress < 65
      ? 'Verifying Fair-Play Anti-Cheat Shield...'
      : progress < 92
      ? 'Preparing 45s Spawn Island Warmup...'
      : 'Deploying Into Blue-Zone Staging Area...';

  return (
    <div className="hr-safe-pad hr-scroll-thin fixed inset-0 z-[80] flex flex-col justify-between gap-2 overflow-y-auto overflow-x-hidden bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.22),_rgba(15,23,42,0.98)_55%,_rgba(2,6,23,1))] text-slate-100 desktop:p-8">
      {/* Top Match Info */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-sm font-black uppercase tracking-[0.2em] text-amber-300 wide:text-lg desktop:text-xl">
            Himachal Royale Lite
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold text-slate-300 wide:gap-2 wide:text-xs">
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-sky-300">
              v4.4
            </span>
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">
              {variantSpec.id === 'classic'
                ? `CLASSIC BR · ${modeSpec.shortLabel}`
                : variantSpec.shortLabel}
            </span>
            <span className="flex items-center gap-1 text-sky-300">
              <MapPin className="h-3 w-3 shrink-0" />
              {dropZone === 'LahaulSpiti' ? 'Lahaul-Spiti' : dropZone}
            </span>
            <span className="font-mono text-emerald-300">Room: {roomCode}</span>
          </div>
        </div>

        <div className="shrink-0 rounded-lg border border-emerald-500/50 bg-emerald-950/50 px-2.5 py-1 text-right wide:px-3 wide:py-1.5">
          <div className="flex items-center justify-end gap-1 text-[9.5px] font-black uppercase tracking-wider text-emerald-300 wide:text-[10px]">
            <ShieldCheck className="h-3 w-3 shrink-0 wide:h-3.5 wide:w-3.5" />
            Anti-Cheat Active
          </div>
          <div className="font-mono text-[10px] font-bold text-slate-200 wide:text-[11px]">
            Warmup in {remainSec}s
          </div>
        </div>
      </div>

      {/* Center Emblem + Fair-Play / Ban Policy Card */}
      <div className="mx-auto my-auto flex w-full max-w-xl shrink-0 flex-col items-center gap-3 text-center compact:max-w-3xl compact:flex-row compact:items-center compact:gap-4 compact:text-left">
        <div className="flex flex-col items-center gap-1.5 compact:w-5/12 compact:shrink-0 compact:items-start">
          <HimachalCrest size="lg" className="h-24 w-44 desktop:h-36 desktop:w-64 compact:h-16 compact:w-28" />
          <div className="font-display text-lg font-black uppercase tracking-[0.22em] text-white desktop:text-3xl compact:text-base">
            Deploying Squad
          </div>
          <p className="text-[11px] font-semibold leading-snug text-sky-200/90 desktop:text-sm compact:text-[10.5px]">
            {LOADING_TIPS[tipIndex]}
          </p>
        </div>

        {/* Fair Play & Ban Rules */}
        <div className="w-full min-w-0 rounded-xl border border-rose-500/55 bg-slate-950/90 p-3 text-left shadow-2xl desktop:p-4 compact:p-2.5">
          <div className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-rose-300 desktop:text-xs">
            <ShieldBan className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span className="truncate">Zero-Tolerance Anti-Cheat &amp; Ban Policy</span>
          </div>
          <ul className="mt-1.5 space-y-1 text-[10.5px] font-semibold leading-snug text-slate-300 desktop:mt-2 desktop:space-y-1.5 desktop:text-xs compact:text-[10px]">
            <li className="flex items-start gap-1.5">
              <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
              <span>
                Aimbot, wallhack, speedhack, ESP, or modified client files trigger an immediate{' '}
                <strong className="text-rose-300">Permanent Account Ban</strong> and RP reset.
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
              <span>
                Leaving Ranked Classic matches after boarding the plane incurs a{' '}
                <strong className="text-amber-300">-25 RP Fair-Play Penalty</strong>.
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
              <span>
                Respectful squad comms only — voice abuse or teaming in Solo mode is automatically flagged.
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Progress Bar */}
      <div className="mx-auto w-full max-w-2xl shrink-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[10.5px] font-extrabold uppercase tracking-wider wide:text-xs">
          <span className="min-w-0 truncate text-amber-300">{statusText}</span>
          <span className="shrink-0 font-mono text-white">{Math.round(progress)}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900 shadow-inner desktop:h-3">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
