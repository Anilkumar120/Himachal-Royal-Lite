import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAUpdateBanner: React.FC = () => {
  const [updateReady, setUpdateReady] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const onRefresh = () => setUpdateReady(true);
    window.addEventListener('pwa-need-refresh', onRefresh);
    return () => window.removeEventListener('pwa-need-refresh', onRefresh);
  }, []);

  if (!updateReady) return null;

  const applyUpdate = async () => {
    setUpdating(true);
    try {
      if (window.__himachalApplyUpdate) {
        await window.__himachalApplyUpdate(true);
      } else {
        const url = new URL(window.location.href);
        url.searchParams.set('v', String(Date.now()));
        window.location.replace(url.toString());
      }
    } catch {
      window.location.reload();
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex max-w-xs items-center gap-3 rounded-xl border border-amber-400/80 bg-slate-950/95 px-3.5 py-2.5 text-xs text-slate-100 shadow-2xl sm:max-w-sm">
      <RefreshCw className={`h-4 w-4 shrink-0 text-amber-400 ${updating ? 'animate-spin' : ''}`} />
      <div className="min-w-0 flex-1">
        <div className="font-extrabold uppercase tracking-wider text-amber-300">
          App Update Ready
        </div>
        <div className="text-[11px] leading-tight text-slate-300">
          New Himachal Royale Lite build synced. Update in-app without reinstalling.
        </div>
      </div>
      <button
        type="button"
        onClick={applyUpdate}
        disabled={updating}
        className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400 disabled:opacity-60"
      >
        {updating ? 'Updating...' : 'Update Now'}
      </button>
    </div>
  );
};

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500 font-bold uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        {compact ? 'Install App' : 'Install Mobile App'}
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900/95 font-semibold uppercase tracking-wider text-slate-200 transition hover:border-amber-400/70 hover:text-amber-300 whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-3 py-2 text-xs'
        }`}
      >
        <Smartphone className="h-3.5 w-3.5 text-amber-400" />
        {compact ? (isIOS ? 'iOS App' : 'Mobile App') : isIOS ? 'Install on iPhone' : 'Download on Mobile'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/90 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
            <h3 className="text-base font-bold uppercase tracking-wide text-amber-400">
              Install Himachal Royale Lite
            </h3>
            {isIOS ? (
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
                <br />
                3. Launches standalone outside browser tabs &amp; updates in-app when online.
              </p>
            ) : (
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                1. Open your mobile browser menu (<strong>⋮</strong>).
                <br />
                2. Tap <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
                <br />
                3. Opens standalone outside Chrome &amp; updates automatically in-app.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-amber-400"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
