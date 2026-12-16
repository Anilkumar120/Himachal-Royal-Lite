import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export const OfflineIndicator: React.FC<{ pendingSyncCount?: number }> = ({ pendingSyncCount = 0 }) => {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingSyncCount === 0) return null;

  return (
    <div className="hr-safe-left hr-safe-top pointer-events-none fixed z-40 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-lg border border-amber-500/50 bg-slate-950/90 px-2.5 py-1 text-[10px] font-semibold text-amber-300 wide:text-xs">
      <WifiOff className="h-3 w-3 shrink-0 text-amber-400 wide:h-3.5 wide:w-3.5" />
      <span className="truncate">
        {!isOnline
          ? 'Mountain Offline Mode Active — Playing Cached Local Arena'
          : `${pendingSyncCount} Offline Match Synced`}
      </span>
    </div>
  );
};
