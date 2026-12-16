import React, { useEffect, useState } from 'react';
import { Check, Crown, MapPin, ShieldAlert, Users, X } from 'lucide-react';
import { GAME_MODE_VARIANTS, MATCH_MODES, type SquadInviteItem } from '../shared/types.ts';
import { HimachalCrest } from './HimachalCrest.tsx';

interface LobbyInvitePopupProps {
  invite: SquadInviteItem | null;
  onRespond: (invite: SquadInviteItem, accept: boolean) => void;
}

export const LobbyInvitePopup: React.FC<LobbyInvitePopupProps> = ({ invite, onRespond }) => {
  const [remainMs, setRemainMs] = useState(10_000);

  useEffect(() => {
    if (!invite) return;
    const deadline = invite.expiresAtMs ?? Date.now() + 10_000;
    const update = () => {
      const left = Math.max(0, deadline - Date.now());
      setRemainMs(left);
      if (left <= 0) {
        onRespond(invite, false);
      }
    };
    update();
    const timer = window.setInterval(update, 100);
    return () => window.clearInterval(timer);
  }, [invite, onRespond]);

  if (!invite) return null;

  const pct = Math.max(0, Math.min(100, (remainMs / 10_000) * 100));
  const secs = Math.max(1, Math.ceil(remainMs / 1000));
  const modeSpec = MATCH_MODES.find((m) => m.id === invite.matchMode);
  const variantSpec = invite.modeVariant
    ? GAME_MODE_VARIANTS.find((v) => v.id === invite.modeVariant)
    : undefined;

  return (
    <div className="hr-safe-px pointer-events-none fixed inset-x-0 top-[calc(var(--hr-safe-top)+2.75rem)] z-[65] flex max-h-[calc(100%-var(--hr-safe-top)-var(--hr-safe-bottom)-3rem)] justify-center compact:top-[calc(var(--hr-safe-top)+0.4rem)] compact:max-h-[calc(100%-var(--hr-safe-top)-var(--hr-safe-bottom)-0.8rem)]">
      <div className="pointer-events-auto flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl border-2 border-amber-400/90 bg-slate-950 text-slate-100 shadow-[0_18px_48px_rgba(0,0,0,0.85)]">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-gradient-to-r from-amber-500/20 via-slate-900 to-slate-950 px-3 py-2 wide:px-3.5 wide:py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <HimachalCrest size="sm" className="h-7 w-14 shrink-0 compact:hidden" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-amber-300 wide:text-[11px]">
                <Users className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate">Squad Match Invitation</span>
              </div>
              <div className="truncate text-[9.5px] font-bold text-slate-400 wide:text-[10px]">
                Respond before timer expires
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
              {secs}s
            </span>
            <button
              type="button"
              onClick={() => onRespond(invite, false)}
              aria-label="Close invite popup"
              className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-rose-400 hover:text-rose-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="hr-scroll-thin min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3 wide:space-y-3 wide:p-3.5 compact:space-y-2 compact:p-2.5">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/85 px-2.5 py-1.5 wide:px-3 wide:py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate text-xs font-black text-white wide:text-sm">{invite.fromName}</span>
                {typeof invite.fromLevel === 'number' && (
                  <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-black text-amber-300">
                    Lv.{invite.fromLevel}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-300">
                {invite.fromDistrict && (
                  <span className="flex items-center gap-0.5 text-sky-300">
                    <MapPin className="h-2.5 w-2.5" />
                    {invite.fromDistrict === 'LahaulSpiti' ? 'Lahaul-Spiti' : invite.fromDistrict}
                  </span>
                )}
                <span className="text-slate-600">·</span>
                <span className="text-emerald-300">
                  {variantSpec && variantSpec.id !== 'classic'
                    ? variantSpec.shortLabel
                    : modeSpec?.label ?? invite.matchMode.toUpperCase()}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono text-amber-200">{invite.roomCode}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>Accepting joins {invite.fromName}&apos;s live lobby squad (max 4 players).</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRespond(invite, false)}
              className="flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-300 transition hover:border-rose-400/70 hover:text-rose-300 wide:py-2 wide:text-xs"
            >
              <X className="h-3.5 w-3.5 shrink-0" />
              Decline
            </button>
            <button
              type="button"
              onClick={() => onRespond(invite, true)}
              className="flex items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-emerald-500 py-1.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-lg transition hover:bg-emerald-400 active:scale-95 wide:py-2 wide:text-xs"
            >
              <Check className="h-3.5 w-3.5 shrink-0 wide:h-4 wide:w-4" />
              Accept &amp; Join
            </button>
          </div>
        </div>

        {/* Live 10s countdown strip */}
        <div className="h-1.5 w-full bg-slate-900">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-100 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
