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
    <div className="fixed inset-0 z-[80] flex flex-col justify-between bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.22),_rgba(15,23,42,0.98)_55%,_rgba(2,6,23,1))] p-4 text-slate-100 sm:p-8">
      {/* Top Match Info */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-display text-base font-black uppercase tracking-[0.2em] text-amber-300 sm:text-xl">
            Himachal Royale Lite
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-300">
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-300">
              v4.4
            </span>
            <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">
              {variantSpec.id === 'classic'
                ? `CLASSIC BR · ${modeSpec.shortLabel}`
                : variantSpec.shortLabel}
            </span>
            <span className="flex items-center gap-1 text-sky-300">
              <MapPin className="h-3.5 w-3.5" />
              {dropZone === 'LahaulSpiti' ? 'Lahaul-Spiti' : dropZone}
            </span>
            <span className="font-mono text-emerald-300">Room: {roomCode}</span>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-500/50 bg-emerald-950/50 px-3 py-1.5 text-right">
          <div className="flex items-center justify-end gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Anti-Cheat Active
          </div>
          <div className="font-mono text-[11px] font-bold text-slate-200">
            Warmup in {remainSec}s
          </div>
        </div>
      </div>

      {/* Center Emblem + Fair-Play / Ban Policy Card */}
      <div className="mx-auto my-auto flex w-full max-w-xl flex-col items-center gap-4 text-center">
        <div className="flex flex-col items-center gap-2">
          <HimachalCrest size="lg" className="scale-125" />
          <div className="mt-1 font-display text-xl font-black uppercase tracking-[0.25em] text-white sm:text-3xl">
            Deploying Squad
          </div>
          <p className="text-xs font-semibold text-sky-200/90 sm:text-sm">
            {LOADING_TIPS[tipIndex]}
          </p>
        </div>

        {/* Fair Play & Ban Rules */}
        <div className="w-full rounded-xl border border-rose-500/55 bg-slate-950/90 p-4 text-left shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-300">
            <ShieldBan className="h-4 w-4 text-rose-400" />
            <span>Zero-Tolerance Anti-Cheat &amp; Ban Policy</span>
          </div>
          <ul className="mt-2 space-y-1.5 text-[11px] font-semibold leading-snug text-slate-300 sm:text-xs">
            <li className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Aimbot, wallhack, speedhack, ESP, or modified client files trigger an immediate{' '}
                <strong className="text-rose-300">Permanent Account Ban</strong> and RP reset.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Leaving Ranked Classic matches after boarding the plane incurs a{' '}
                <strong className="text-amber-300">-25 RP Fair-Play Penalty</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                Respectful squad comms only — voice abuse or teaming in Solo mode is automatically flagged.
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom 5-Second Progress Bar */}
      <div className="mx-auto w-full max-w-2xl space-y-2">
        <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider">
          <span className="text-amber-300">{statusText}</span>
          <span className="font-mono text-white">{Math.round(progress)}%</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900 shadow-inner">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
