import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  HelpCircle,
  Lock,
  RefreshCw,
  User,
  UserCheck,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { HimachalCrest } from './HimachalCrest.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { requestAppFullscreen } from '../utils/fullscreen.ts';
import {
  HIMACHAL_DROP_ZONES,
  type HimachalDistrict,
  type LanguageRegionSettings,
} from '../shared/types.ts';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    const start = performance.now();
    const duration = 1500;
    let rafId = 0;

    const tick = (now: number) => {
      const pct = Math.min(100, 18 + ((now - start) / duration) * 82);
      setProgress(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-30 flex h-full w-full flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-slate-950/75 via-slate-950/20 to-slate-950/88 px-5 py-4 text-slate-100 select-none sm:py-6">
      <div className="flex w-full max-w-5xl items-center justify-between text-[11px] font-bold uppercase tracking-widest text-slate-300">
        <span>Himachal Pradesh · 13 Districts</span>
        <span className="font-mono text-amber-300">v1.5.0</span>
      </div>

      {/* Center Emblem */}
      <div className="my-auto flex flex-col items-center text-center">
        <HimachalCrest size="lg" />
        <p className="font-display mt-2 text-base font-bold uppercase tracking-[0.28em] text-amber-200 drop-shadow sm:text-xl">
          Play · Explore · Win
        </p>
      </div>

      {/* Bottom PRESS TO START CTA + Slim Engine Sync Bar */}
      <div className="flex w-full max-w-sm flex-col items-center gap-3 pb-2">
        <button
          type="button"
          onClick={() => {
            if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
              void requestAppFullscreen(true);
            }
            onComplete();
          }}
          className="font-display w-full max-w-[270px] rounded-md border-2 border-amber-300/85 bg-slate-950/80 px-8 py-3 text-2xl font-extrabold uppercase tracking-[0.2em] text-white shadow-[0_0_24px_rgba(245,158,11,0.45)] transition hover:border-amber-200 hover:bg-amber-500 hover:text-slate-950 active:scale-95"
        >
          PRESS TO START
        </button>

        <div className="w-full space-y-1">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-300">
            <span>{progress >= 100 ? 'Himachal Engine Ready' : 'Synchronizing Alpine Terrain'}</span>
            <span className="font-mono text-amber-300">{Math.round(progress)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full border border-slate-700/80 bg-slate-950/90">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

interface FullScreenLoginProps {
  isOnline: boolean;
  selectedZone: HimachalDistrict;
  language: LanguageRegionSettings['uiLanguage'];
  providers: {
    googleConfigured: boolean;
    facebookConfigured: boolean;
  } | null;
  authError: string | null;
  onChangeLanguage: (lang: LanguageRegionSettings['uiLanguage']) => void;
  onLogin: (name: string, password: string) => Promise<void>;
  onRegister: (name: string, password: string, district: HimachalDistrict) => Promise<void>;
  onGuestContinue: () => Promise<void>;
  onOAuthLogin: (provider: 'google' | 'facebook', district: HimachalDistrict) => Promise<void>;
  onOpenAuthModal: () => void;
  onClearAuthError?: () => void;
}

export const FullScreenLogin: React.FC<FullScreenLoginProps> = ({
  isOnline,
  selectedZone,
  language,
  providers,
  authError,
  onChangeLanguage,
  onLogin,
  onRegister,
  onGuestContinue,
  onOAuthLogin,
  onClearAuthError,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('PahadiScout');
  const [password, setPassword] = useState('');
  const [district, setDistrict] = useState<HimachalDistrict>(selectedZone);
  const [agreePrivacy, setAgreePrivacy] = useState(true);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [policyWarning, setPolicyWarning] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const checkConsent = (): boolean => {
    if (!agreePrivacy || !agreeTerms) {
      setPolicyWarning('Accept Privacy Policy & Terms of Service to enter Himachal Royale Lite.');
      return false;
    }
    setPolicyWarning(null);
    return true;
  };

  const handleCheckUpdate = async () => {
    setStatusNote('Checking latest game update...');
    try {
      const fn = (window as unknown as { __himachalCheckUpdate?: () => Promise<boolean> })
        .__himachalCheckUpdate;
      const found = fn ? await fn() : false;
      setStatusNote(
        found
          ? 'New update available! Tap Update Now at bottom-right.'
          : 'You are on the latest Himachal Royale Lite build (v1.5.0).'
      );
    } catch {
      setStatusNote('Offline mode active — build v1.5.0 cached.');
    }
  };

  const handleRepair = async () => {
    setStatusNote('Clearing stale caches & repairing client...');
    const fn = (window as unknown as { __himachalRepairApp?: () => Promise<void> }).__himachalRepairApp;
    if (fn) await fn();
    else window.location.reload();
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkConsent()) return;
    const cleanName = username.trim();
    if (!cleanName || cleanName.length < 3) {
      setPolicyWarning('Enter a warrior username (at least 3 letters or numbers).');
      return;
    }
    if (!password || password.length < 4) {
      setPolicyWarning('Enter a password (at least 4 characters).');
      return;
    }
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      void requestAppFullscreen(true);
    }
    setBusyAction(mode);
    try {
      if (mode === 'login') {
        await onLogin(username.trim(), password);
      } else {
        await onRegister(username.trim(), password, district);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleGuest = async () => {
    if (!checkConsent()) return;
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      void requestAppFullscreen(true);
    }
    setBusyAction('guest');
    try {
      await onGuestContinue();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSocial = async (provider: 'google' | 'facebook') => {
    if (!checkConsent()) return;
    if (!isOnline) {
      setPolicyWarning('Connect to the internet for Google/Facebook sign-in, or tap Guest Play.');
      return;
    }
    setBusyAction(provider);
    try {
      await onOAuthLogin(provider, district);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-950/75 via-slate-950/35 to-slate-950/88 p-2.5 text-slate-100 select-none sm:p-4">
      {/* Top Bar: Version + Update + PWA (Left) / Lang + Help + Repair (Right) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md border border-slate-700 bg-slate-950/90 px-2 py-1 font-mono text-[10px] font-bold text-slate-300">
            v1.5.0
          </span>
          <button
            type="button"
            onClick={handleCheckUpdate}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-300 hover:border-amber-400"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Update</span>
          </button>
          <PWAInstallButton compact />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChangeLanguage(language === 'en' ? 'hi' : language === 'hi' ? 'pahadi' : 'en')
            }
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold uppercase text-sky-300 hover:border-sky-400"
          >
            <Globe className="h-3 w-3" />
            {language === 'en' ? 'EN' : language === 'hi' ? 'HI' : 'PAHADI'}
          </button>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-200 hover:border-amber-400"
          >
            <HelpCircle className="h-3 w-3 text-amber-400" />
            Help
          </button>
          <button
            type="button"
            onClick={handleRepair}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300 hover:border-emerald-400"
          >
            <Wrench className="h-3 w-3" />
            Repair
          </button>
        </div>
      </div>

      {/* Center Stone Temple Portal Login Frame (No Vertical Scroll) */}
      <div className="my-auto flex w-full flex-col items-center justify-center">
        <div className="w-full max-w-[360px] rounded-xl border-2 border-amber-500/45 bg-[#0c141d]/94 px-5 py-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
          <div className="flex flex-col items-center">
            <HimachalCrest size="sm" className="h-16 w-32" />
            <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300/90">
              {mode === 'login' ? 'Warrior Login' : 'Create Permanent ID'}
            </div>
          </div>

          {!isOnline && (
            <div className="mt-2 flex items-center justify-center gap-1.5 rounded border border-amber-500/50 bg-amber-950/75 px-2.5 py-1 text-[10px] font-bold text-amber-200">
              <WifiOff className="h-3 w-3 shrink-0" />
              <span>Offline Ready · Tap Guest Play</span>
            </div>
          )}

          {(policyWarning || authError) && (
            <div className="mt-2 flex items-center gap-1.5 rounded border border-rose-500/60 bg-rose-950/85 px-2.5 py-1.5 text-[10px] font-bold text-rose-200">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{policyWarning ?? authError}</span>
            </div>
          )}

          {statusNote && (
            <div className="mt-2 flex items-center gap-1.5 rounded border border-emerald-500/60 bg-emerald-950/70 px-2.5 py-1 text-[10px] font-bold text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{statusNote}</span>
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="mt-3 space-y-2.5">
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                minLength={3}
                maxLength={18}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setPolicyWarning(null);
                  onClearAuthError?.();
                }}
                placeholder="Username (min 3 chars)"
                aria-label="Username"
                className="w-full rounded-md border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                minLength={4}
                maxLength={40}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="w-full rounded-md border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {mode === 'signup' && (
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value as HimachalDistrict)}
                aria-label="Home Himachal District"
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
              >
                {HIMACHAL_DROP_ZONES.map((dz) => (
                  <option key={dz.id} value={dz.id}>
                    {dz.id} — {dz.subtitle}
                  </option>
                ))}
              </select>
            )}

            <button
              type="submit"
              disabled={busyAction !== null}
              className="font-display w-full rounded-md bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 py-2 text-lg font-extrabold uppercase tracking-[0.2em] text-slate-950 shadow-lg transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
            >
              {busyAction === 'login'
                ? 'ENTERING...'
                : busyAction === 'signup'
                ? 'CREATING ID...'
                : mode === 'login'
                ? 'LOGIN'
                : 'CREATE ID (+500 COINS)'}
            </button>
          </form>

          <div className="mt-2 flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                setMode((m) => (m === 'login' ? 'signup' : 'login'));
                setPolicyWarning(null);
                onClearAuthError?.();
              }}
              className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 hover:text-amber-200"
            >
              {mode === 'login' ? 'SIGN UP · NEW WARRIOR' : 'BACK TO LOGIN'}
            </button>
          </div>

          {/* Facebook / Google / Instant Guest Row */}
          <div className="mt-2.5 flex items-center justify-center gap-2 border-t border-slate-800 pt-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleSocial('facebook')}
              title="Login with Facebook"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-blue-400 bg-[#1877F2] text-sm font-black text-white hover:bg-blue-500 disabled:opacity-50"
            >
              f
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleSocial('google')}
              title={providers?.googleConfigured ? 'Login with Google' : 'Google Sign-In'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-sm font-black text-slate-900 hover:bg-slate-100 disabled:opacity-50"
            >
              G
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleGuest}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-emerald-400/70 bg-emerald-500 px-3 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>{busyAction === 'guest' ? 'Entering...' : 'Guest Play'}</span>
            </button>
          </div>

          {/* Compact Policy Checkboxes */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-medium text-slate-400">
            <label className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={agreePrivacy}
                onChange={(e) => {
                  setAgreePrivacy(e.target.checked);
                  setPolicyWarning(null);
                }}
                className="h-3 w-3 accent-amber-400"
              />
              <span>Privacy Policy</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => {
                  setAgreeTerms(e.target.checked);
                  setPolicyWarning(null);
                }}
                className="h-3 w-3 accent-amber-400"
              />
              <span>Fair Play Terms</span>
            </label>
          </div>
        </div>
      </div>

      {/* Quiet Bottom Caption */}
      <div className="text-center text-[10px] font-semibold tracking-wider text-slate-400">
        Himachal Royale Lite · 100% Free-to-Play (Coins &amp; Level 1–100)
      </div>

      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-sm font-black uppercase text-amber-400">
                <HelpCircle className="h-4 w-4" />
                Himachal Royale Lite Support
              </div>
              <button type="button" onClick={() => setHelpOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <p>
                <strong>Sign Up / Login:</strong> Save your Warrior Name, Level (1–100), Coins, 7-Slot Skins, Royal Pass &amp; 3D Pets across devices.
              </p>
              <p>
                <strong>Guest Play:</strong> Enter the Himachal Lobby immediately—works online and offline with smart bots.
              </p>
              <p>
                <strong>Repair Client:</strong> Clears cached service-worker bundles without uninstalling your mobile app.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
