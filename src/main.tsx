/// <reference types="vite-plugin-pwa/client" />
import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __himachalApplyUpdate?: (reloadPage?: boolean) => Promise<void>;
    __himachalCheckUpdate?: () => Promise<'update_ready' | 'up_to_date' | 'offline'>;
    __himachalRepairApp?: () => Promise<void>;
  }
}

let swRegistration: ServiceWorkerRegistration | undefined;
let initialBuildId: string | null = null;
let latestAvailableBuildId: string | null = null;
let reloadingForUpdate = false;
let updateAppliedInSession = false;

const IS_PROD_BUILD = import.meta.env.PROD;
const BUILD_DISMISS_KEY = 'hr_dismissed_build_id';
const BUILD_APPLIED_KEY = 'hr_applied_build_id';

function isBuildDismissed(buildId: string): boolean {
  try {
    return (
      sessionStorage.getItem(BUILD_DISMISS_KEY) === buildId ||
      sessionStorage.getItem(BUILD_APPLIED_KEY) === buildId
    );
  } catch {
    return false;
  }
}

export function dismissPendingUpdateBanner(): void {
  if (!latestAvailableBuildId) return;
  try {
    sessionStorage.setItem(BUILD_DISMISS_KEY, latestAvailableBuildId);
  } catch {
    // ignore storage errors
  }
}

async function repairCachedAppData(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => false)));
    }
  } catch {
    // Ignore storage cleanup restrictions
  }
  window.location.replace(`${window.location.origin}/`);
}

window.__himachalRepairApp = repairCachedAppData;

async function checkServerVersion(): Promise<'update_ready' | 'up_to_date' | 'offline'> {
  if (!navigator.onLine) return 'offline';
  try {
    const res = await fetch('/api/app/version', { cache: 'no-store' });
    if (!res.ok) return 'up_to_date';
    const data = (await res.json()) as { version?: string; buildId?: string };
    const nextBuild = data.buildId || data.version || '';
    if (!nextBuild) return 'up_to_date';
    if (!initialBuildId) {
      initialBuildId = nextBuild;
      return 'up_to_date';
    }
    if (nextBuild !== initialBuildId && !updateAppliedInSession && !isBuildDismissed(nextBuild)) {
      latestAvailableBuildId = nextBuild;
      window.dispatchEvent(new CustomEvent('pwa-need-refresh', { detail: { buildId: nextBuild } }));
      return 'update_ready';
    }
    return 'up_to_date';
  } catch {
    return 'offline';
  }
}

let userRequestedUpdate = false;
let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (!IS_PROD_BUILD || updateAppliedInSession) return;
      if (latestAvailableBuildId && isBuildDismissed(latestAvailableBuildId)) return;
      window.dispatchEvent(new CustomEvent('pwa-need-refresh'));
    },
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (!registration || !IS_PROD_BUILD) return;
      if (registration.waiting && !updateAppliedInSession) {
        window.dispatchEvent(new CustomEvent('pwa-need-refresh'));
      }
      window.setInterval(() => {
        if (navigator.onLine && document.visibilityState === 'visible') {
          registration.update().catch(() => {});
          void checkServerVersion();
        }
      }, 10 * 60 * 1000);
    },
  });
}

window.__himachalApplyUpdate = async (reloadPage = true) => {
  if (reloadingForUpdate) return;
  userRequestedUpdate = true;
  updateAppliedInSession = true;
  if (latestAvailableBuildId) {
    try {
      sessionStorage.setItem(BUILD_APPLIED_KEY, latestAvailableBuildId);
    } catch {
      // ignore
    }
  }
  try {
    await updateSW?.(false);
    if (swRegistration?.waiting) {
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  } catch {
    // Fallback below
  }
  if (reloadPage && !reloadingForUpdate) {
    reloadingForUpdate = true;
    window.setTimeout(() => {
      window.location.replace(`${window.location.origin}/`);
    }, 350);
  }
};

window.__himachalCheckUpdate = async () => {
  if (!navigator.onLine) return 'offline';
  if (!IS_PROD_BUILD) {
    return 'up_to_date';
  }
  try {
    if (swRegistration) {
      await swRegistration.update();
      if ((swRegistration.waiting || swRegistration.installing) && !updateAppliedInSession) {
        window.dispatchEvent(new CustomEvent('pwa-need-refresh'));
        return 'update_ready';
      }
    }
  } catch {
    // Continue to server version check
  }
  return checkServerVersion();
};

if (typeof window !== 'undefined') {
  if (IS_PROD_BUILD) {
    void checkServerVersion();
  }
  if ('serviceWorker' in navigator && IS_PROD_BUILD) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (userRequestedUpdate && !reloadingForUpdate) {
        reloadingForUpdate = true;
        window.location.reload();
      }
    });
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Himachal Royale Lite runtime error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="hr-safe-pad hr-scroll-thin flex h-full w-full items-center justify-center overflow-y-auto bg-slate-950 text-slate-100">
          <div className="my-auto w-full max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-5 shadow-2xl">
            <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-400">
              Himachal Royale Lite · Recovery
            </div>
            <h1 className="mt-1 text-xl font-black text-white">
              Display Recovery Needed
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {this.state.message}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={() => {
                  void repairCachedAppData();
                }}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-700"
              >
                Clear Cached Data &amp; Repair
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
