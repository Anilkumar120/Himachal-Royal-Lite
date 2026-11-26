import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export const OfflineIndicator: React.FC<{ pendingSyncCount?: number }> = ({ pendingSyncCount = 0 }) => {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingSyncCount === 0) return null;

  return (
    <div className="pointer-events-none fixed left-3 top-3 z-40 flex items-center gap-2 rounded-lg border border-amber-500/50 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-amber-300">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>
        {!isOnline
          ? 'Mountain Offline Mode Active — Playing Cached Local Arena'
          : `${pendingSyncCount} Offline Match Synced`}
      </span>
    </div>
  );
};
