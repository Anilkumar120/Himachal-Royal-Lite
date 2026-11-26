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
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-amber-400/80 bg-slate-950/95 px-4 py-2.5 text-xs text-slate-100 shadow-2xl">
      <RefreshCw className={`h-4 w-4 text-amber-400 ${updating ? 'animate-spin' : ''}`} />
      <div>
        <div className="font-extrabold uppercase tracking-wider text-amber-300">
          App Update Ready
        </div>
        <div className="text-[11px] text-slate-300">
          New Himachal Royale update synced. Tap to install inside app.
        </div>
      </div>
      <button
        type="button"
        onClick={applyUpdate}
        disabled={updating}
        className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400 disabled:opacity-60"
      >
        {updating ? 'Updating...' : 'Update Now'}
      </button>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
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
        className="flex items-center gap-2 rounded-lg border border-amber-400/60 bg-amber-500 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 transition hover:bg-amber-400"
      >
        <Download className="h-4 w-4" />
        Install Mobile App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-900/95 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-200 transition hover:border-amber-400/70 hover:text-amber-300"
      >
        <Smartphone className="h-4 w-4 text-amber-400" />
        {isIOS ? 'Install on iPhone' : 'Download on Mobile'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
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
                3. Opens as a standalone app (not Chrome/Safari tabs) &amp; auto-updates when online.
              </p>
            ) : (
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                1. Open your mobile browser menu (<strong>⋮</strong>).
                <br />
                2. Tap <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
                <br />
                3. Opens standalone outside Chrome &amp; updates automatically in-app like Play Store.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-amber-400"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
