import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDriveDownload,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { HimachalCrest } from './HimachalCrest.tsx';

const OFFLINE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/assets/models/Soldier.glb',
  '/assets/models/Michelle.glb',
  '/assets/models/Xbot.glb',
  '/assets/models/RobotExpressive.glb',
  '/assets/models/Fox.glb',
  '/assets/models/Parrot.glb',
  '/assets/models/Flamingo.glb',
  '/assets/models/Stork.glb',
  '/assets/models/Horse.glb',
];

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
  const [showStoreModal, setShowStoreModal] = useState(false);
  const [packProgress, setPackProgress] = useState<number | null>(null);
  const [packReady, setPackReady] = useState(false);
  const [packError, setPackError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const inIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '/';

  useEffect(() => {
    if (!showStoreModal || typeof caches === 'undefined') return;
    caches
      .open('himachal-offline-pack-v1')
      .then((cache) => cache.keys())
      .then((keys) => {
        if (keys.length >= OFFLINE_ASSETS.length) {
          setPackReady(true);
        }
      })
      .catch(() => {});
  }, [showStoreModal]);

  if (isInstalled) {
    return null;
  }

  const handleDownloadOfflinePack = async () => {
    if (typeof caches === 'undefined') {
      setPackError('Browser storage unavailable in this context.');
      return;
    }
    setPackError(null);
    setPackProgress(1);
    try {
      const cache = await caches.open('himachal-offline-pack-v1');
      let done = 0;
      for (const assetUrl of OFFLINE_ASSETS) {
        try {
          const resp = await fetch(assetUrl, { cache: 'reload' });
          if (resp.ok) {
            await cache.put(assetUrl, resp);
          }
        } catch {
          // continue caching remaining assets
        }
        done += 1;
        setPackProgress(Math.round((done / OFFLINE_ASSETS.length) * 100));
      }
      setPackReady(true);
    } catch {
      setPackError('Could not save offline pack. Check browser storage permissions.');
    } finally {
      setPackProgress(null);
    }
  };

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(appUrl).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable && !inIframe) {
            void install();
          } else {
            setShowStoreModal(true);
          }
        }}
        className={`flex items-center gap-1.5 rounded-lg border font-bold uppercase tracking-wider transition whitespace-nowrap shrink-0 ${
          isInstallable
            ? 'border-amber-300 bg-amber-500 text-slate-950 hover:bg-amber-400'
            : 'border-emerald-500/60 bg-slate-900/95 text-emerald-300 hover:border-amber-400 hover:text-amber-300'
        } ${compact ? 'px-2 py-1 text-[10px]' : 'px-3.5 py-2 text-xs'}`}
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 text-amber-400" />
        )}
        {compact
          ? isInstallable
            ? 'Install'
            : 'Get App'
          : isInstallable
          ? 'Install Mobile App'
          : isIOS
          ? 'Get iOS / Mobile App'
          : 'Download App Store Build'}
      </button>

      {showStoreModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/92 p-3 sm:p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
            {/* Store-style App Banner */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/35 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-400/75 bg-slate-950 shadow-lg">
                  <HimachalCrest size="md" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-wide text-white">
                    Himachal Royale Lite
                  </h3>
                  <div className="text-[11px] font-bold text-emerald-400">
                    Pahadi Battlegrounds · Verified Web App
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[10px] font-bold text-slate-300">
                    <span className="flex items-center gap-0.5 text-amber-300">
                      <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                      4.9
                    </span>
                    <span>·</span>
                    <span>18 MB Offline</span>
                    <span>·</span>
                    <span className="flex items-center gap-0.5 text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      v2.2.0
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStoreModal(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 p-4 text-xs">
              {/* Primary 1-Tap Install if browser supports it directly */}
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setShowStoreModal(false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg hover:bg-emerald-400"
                >
                  <Download className="h-4 w-4" />
                  Install Directly Now
                </button>
              )}

              {/* Offline 3D Model & Game Resource Pack Downloader */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-black uppercase tracking-wider text-amber-300">
                      Offline 3D Game Pack
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400">
                      Downloads all 3D GLB heroes, pets &amp; assets directly to device storage.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={packProgress !== null}
                    onClick={() => void handleDownloadOfflinePack()}
                    className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[10.5px] font-black uppercase ${
                      packReady
                        ? 'border border-emerald-500/50 bg-emerald-950/60 text-emerald-300'
                        : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    {packReady ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Saved
                      </>
                    ) : (
                      <>
                        <HardDriveDownload className="h-3.5 w-3.5" />
                        {packProgress !== null ? `${packProgress}%` : 'Download'}
                      </>
                    )}
                  </button>
                </div>

                {packProgress !== null && (
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-150"
                      style={{ width: `${packProgress}%` }}
                    />
                  </div>
                )}
                {packError && <div className="mt-1.5 text-[10.5px] text-rose-400">{packError}</div>}
              </div>

              {/* Standalone Browser Launch (breaks out of iframe so Android/Desktop Install prompt triggers!) */}
              {inIframe && (
                <div className="rounded-xl border border-sky-500/45 bg-sky-950/40 p-3">
                  <div className="font-black uppercase tracking-wider text-sky-300">
                    Step 1 · Open Standalone Full-Screen Tab
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-300">
                    Browsers block app installation inside preview frames. Open in your mobile
                    browser tab to unlock the 1-tap Play Store-style Install popup:
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <a
                      href={appUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 py-2 text-[11px] font-black uppercase text-slate-950 hover:bg-sky-400"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open App Link
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-[11px] font-bold uppercase text-slate-200 hover:border-amber-400"
                    >
                      {copiedUrl ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedUrl ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}

              {/* Android & iOS Home-Screen Install Steps */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="font-black uppercase tracking-wider text-slate-200">
                  {isIOS ? 'iPhone / iPad (App Icon Setup)' : 'Android & Desktop App Icon Setup'}
                </div>
                {isIOS ? (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                    1. Open the game link in <strong>Safari</strong>.<br />
                    2. Tap the <strong>Share</strong> icon and choose{' '}
                    <strong>Add to Home Screen</strong>.<br />
                    3. Launch from your Home Screen just like an App Store game!
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                    1. Open the standalone tab in <strong>Chrome / Edge</strong>.<br />
                    2. Tap menu (<strong>⋮</strong>) → <strong>Install App</strong> /{' '}
                    <strong>Add to Home Screen</strong>.<br />
                    3. Creates a full-screen launcher icon on Android &amp; Desktop with auto-updates!
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
