import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Camera,
  Car,
  Check,
  Crosshair,
  Crown,
  Gamepad2,
  Globe,
  Lock,
  LogOut,
  MapPin,
  Minus,
  Monitor,
  Move,
  PawPrint,
  Plane,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Sliders,
  Smartphone,
  Smile,
  Sparkles,
  Trophy,
  Upload,
  UserCheck,
  Users,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import type { HudSnapshot } from '../game/GameEngine.ts';
import { BgmiInventoryModal, type BgmiInventoryModalProps } from './BgmiInventoryModal.tsx';
import {
  ALL_SKIN_CATALOG,
  ALL_WEAPON_IDS,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_VEHICLE_SKIN,
  EMOTE_CATALOG,
  HIMACHAL_DROP_ZONES,
  MATCH_MODES,
  MOBILE_PRESET_LAYOUTS,
  PET_CATALOG,
  SKIN_CATEGORY_LABELS,
  VEHICLE_SKIN_CATALOG,
  VEHICLE_SPEC_MAP,
  WEAPON_SPECS,
  XSUIT_CATALOG,
  computeRankTier,
  isFemaleCreature,
  type ControlLayoutItem,
  type CreatureId,
  type EmoteId,
  type EquippedSkins,
  type FingerPreset,
  type GameSettings,
  type HimachalDistrict,
  type LeaderboardEntry,
  type MatchModeId,
  type MobileControlId,
  type PetId,
  type PetVariantId,
  type PlayerProfile,
  type QualityTier,
  type SkinCategory,
  type VehicleKind,
  type WeaponId,
} from '../shared/types.ts';
import { CreaturePortraitIcon, EmoteIcon, PetPortraitIcon, SkinItemIcon } from './GameItemIcons.tsx';
import { RewardThumb } from './RewardThumb.tsx';
import { WeaponSilhouette } from './WeaponSilhouette.tsx';

interface AuthProvidersStatus {
  googleConfigured: boolean;
  firebaseGoogleEnabled?: boolean;
  facebookConfigured: boolean;
  googleCallbackUrl: string;
  googleCallbackUrls?: string[];
  facebookCallbackUrl: string;
}

interface AuthModalProps {
  open: boolean;
  providers: AuthProvidersStatus | null;
  promptReason?: string | null;
  onClose: () => void;
  onRegister: (name: string, password: string, district: HimachalDistrict) => Promise<void>;
  onLogin: (name: string, password: string) => Promise<void>;
  onGuestLogin: (name: string, district: HimachalDistrict) => Promise<void>;
  onOAuthLogin: (provider: 'google' | 'facebook', district: HimachalDistrict) => Promise<void>;
  authError: string | null;
  onClearAuthError?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  providers,
  promptReason,
  onClose,
  onRegister,
  onLogin,
  onGuestLogin,
  onOAuthLogin,
  authError,
  onClearAuthError,
}) => {
  const [authTab, setAuthTab] = useState<'register' | 'login' | 'quick'>('register');
  const [name, setName] = useState('PahadiScout');
  const [password, setPassword] = useState('');
  const [district, setDistrict] = useState<HimachalDistrict>('Shimla');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const switchTab = (tab: 'register' | 'login' | 'quick') => {
    setAuthTab(tab);
    onClearAuthError?.();
  };

  const submitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onRegister(name.trim(), password, district);
    } finally {
      setBusy(false);
    }
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onLogin(name.trim(), password);
    } finally {
      setBusy(false);
    }
  };

  const submitGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onGuestLogin(name.trim() || 'PahadiScout', district);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/85">
      <div className="hr-modal-panel hr-scroll-thin flex max-h-[min(100%,680px)] w-full max-w-md flex-col overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-3.5 text-slate-100 shadow-2xl desktop:p-5 compact:p-3">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 pb-2.5 desktop:pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <UserCheck className="h-4 w-4 shrink-0 text-amber-400 desktop:h-5 desktop:w-5" />
            <h2 className="truncate text-xs font-extrabold uppercase tracking-wider wide:text-sm desktop:text-base">
              Player Account & Registration
            </h2>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {promptReason && (
          <div className="mt-3 rounded-lg border border-amber-400/50 bg-amber-950/40 px-3 py-2 text-xs font-semibold text-amber-200">
            {promptReason}
          </div>
        )}

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => switchTab('register')}
            className={`rounded-md py-1.5 text-[11px] font-extrabold uppercase ${
              authTab === 'register' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => switchTab('login')}
            className={`rounded-md py-1.5 text-[11px] font-extrabold uppercase ${
              authTab === 'login' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchTab('quick')}
            className={`rounded-md py-1.5 text-[11px] font-extrabold uppercase ${
              authTab === 'quick' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Guest / Social
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {authError && (
            <div className="rounded-lg border border-rose-500/50 bg-rose-950/50 p-2.5 text-xs text-rose-200">
              <div>{authError}</div>
              {providers && !providers.firebaseGoogleEnabled && (
                <div className="mt-2 space-y-1 border-t border-rose-500/30 pt-2 font-mono text-[10px] text-slate-200">
                  <div className="font-sans text-[10px] font-bold uppercase text-amber-300">
                    Authorized Google Redirect URI(s) (add to Google Cloud Console):
                  </div>
                  {(providers.googleCallbackUrls?.length
                    ? providers.googleCallbackUrls
                    : [providers.googleCallbackUrl]
                  ).map((cbUrl) => (
                    <div key={cbUrl} className="flex items-center justify-between gap-2 rounded bg-slate-950/80 px-2 py-1">
                      <span className="truncate">{cbUrl}</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(cbUrl).catch(() => {})}
                        className="shrink-0 rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[9px] font-sans font-bold uppercase text-sky-300 hover:border-sky-400"
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {authTab === 'register' && (
            <form onSubmit={submitRegister} className="space-y-3">
              <p className="text-[11px] text-slate-300">
                Create your permanent Himachal warrior ID. Your Level (1–100), Coins, Royal Pass &amp; skins stay saved across matches!
              </p>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Custom Warrior Name (Min 3 Characters)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={18}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    onClearAuthError?.();
                  }}
                  placeholder="Enter your warrior name (min 3 chars)"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Password (min 4 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={40}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Protect your Level 1-100 progress"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Home Himachal District
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value as HimachalDistrict)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {HIMACHAL_DROP_ZONES.map((dz) => (
                    <option key={dz.id} value={dz.id}>
                      {dz.id} — {dz.subtitle}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-amber-500 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
              >
                {busy ? 'Creating Warrior Account...' : 'Register & Keep Level 1-100 (+500 Coins)'}
              </button>
            </form>
          )}

          {authTab === 'login' && (
            <form onSubmit={submitLogin} className="space-y-3">
              <p className="text-[11px] text-slate-300">
                Sign in with your registered warrior name &amp; password to restore your saved Level, Coins &amp; skins.
              </p>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Warrior Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={18}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Registered name"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-emerald-500 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {busy ? 'Signing In...' : 'Sign In & Load Progress'}
              </button>
            </form>
          )}

          {authTab === 'quick' && (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Home Himachal District (Leaderboard Region)
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value as HimachalDistrict)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {HIMACHAL_DROP_ZONES.map((dz) => (
                    <option key={dz.id} value={dz.id}>
                      {dz.id} — {dz.subtitle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onOAuthLogin('google', district)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-600 bg-white px-3 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-slate-200"
                >
                  <Globe className="h-4 w-4 text-blue-600" />
                  Google Login
                </button>
                <button
                  type="button"
                  onClick={() => onOAuthLogin('facebook', district)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-blue-500 bg-[#1877F2] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-blue-600"
                >
                  <Users className="h-4 w-4" />
                  Facebook Login
                </button>
              </div>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-800" />
                </div>
                <div className="relative flex justify-center text-[10px] font-bold uppercase tracking-widest">
                  <span className="bg-slate-900 px-2 text-slate-400">Instant Free Guest Access</span>
                </div>
              </div>

              <form onSubmit={submitGuest} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Guest Callsign
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter warrior name"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-slate-800 py-2.5 text-xs font-extrabold uppercase tracking-wider text-amber-300 transition hover:bg-slate-700 disabled:opacity-60"
                >
                  {busy ? 'Entering Lobby...' : 'Play Free as Guest'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface LeaderboardModalProps {
  open: boolean;
  entries: LeaderboardEntry[];
  onClose: () => void;
  onFilterChange: (district: string) => void;
  activeFilter: string;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  entries,
  onClose,
  onFilterChange,
  activeFilter,
}) => {
  if (!open) return null;

  const filters = ['All', ...HIMACHAL_DROP_ZONES.map((d) => d.id)];

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/85">
      <div className="hr-modal-panel flex max-h-[min(100%,680px)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 desktop:px-5 desktop:py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <Trophy className="h-4 w-4 shrink-0 text-amber-400 desktop:h-5 desktop:w-5" />
            <h2 className="truncate text-xs font-extrabold uppercase tracking-wider wide:text-sm desktop:text-base">
              Himachal Regional Leaderboard
            </h2>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="hr-no-scrollbar flex shrink-0 flex-nowrap gap-1.5 overflow-x-auto border-b border-slate-800 px-3 py-1.5 desktop:flex-wrap desktop:px-5 desktop:py-2.5">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFilterChange(f)}
              className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-bold transition ${
                activeFilter === f
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {f === 'All' ? 'All Himachal' : f}
            </button>
          ))}
        </div>

        <div className="hr-scroll-thin min-h-0 flex-1 overflow-y-auto p-3 desktop:p-4">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No matches recorded for this region yet. Drop into Himachal to claim Rank #1!
            </div>
          ) : (
            <div className="hr-scroll-thin overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2">Warrior</th>
                  <th className="py-2">District</th>
                  <th className="py-2 text-right">Wins</th>
                  <th className="py-2 text-right">Kills</th>
                  <th className="py-2 text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e, idx) => {
                  const rankTier = computeRankTier(e.score);
                  return (
                    <tr key={e.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                      <td className="py-2.5 pr-2 font-mono font-bold text-amber-400">#{idx + 1}</td>
                      <td className="py-2.5 font-semibold text-white">
                        <span>{e.name}</span>
                        <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                          Lv.{e.level ?? 1}
                        </span>
                        <span
                          className="ml-1.5 rounded border border-white/10 bg-slate-950 px-1.5 py-0.5 text-[9px] font-black uppercase"
                          style={{ color: rankTier.colorHex }}
                        >
                          {rankTier.name}
                        </span>
                      </td>
                      <td className="py-2.5 text-sky-300">{e.district}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-emerald-400">{e.wins}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{e.kills}</td>
                      <td className="py-2.5 text-right font-mono font-bold tabular-nums text-amber-300">
                        {e.score}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export type ArmoryTabId =
  | 'skins'
  | 'xsuits'
  | 'garage'
  | 'weapons'
  | 'operators'
  | 'pets'
  | 'emotes'
  | 'supplies'
  | 'face';

export const ArmoryModal: React.FC<BgmiInventoryModalProps> = (props) => (
  <BgmiInventoryModal {...props} />
);

interface ArmoryModalProps {
  open: boolean;
  initialTab?: ArmoryTabId;
  user: PlayerProfile | null;
  selectedCreature: CreatureId;
  selectedSkin: string;
  equippedSkins: EquippedSkins;
  equippedVehicleSkins?: Record<string, string>;
  xSuitLevels?: Record<string, number>;
  selectedWeapon: WeaponId;
  selectedPet: PetId;
  selectedPetVariant: PetVariantId;
  selectedZone?: HimachalDistrict;
  faceDataUrl?: string;
  isRotatedPortrait?: boolean;
  onRotateHero?: (deltaX: number) => void;
  onPreviewVehicle?: (kind: VehicleKind | null, skinId?: string) => void;
  onEquipVehicleSkin?: (kind: VehicleKind, skinId: string) => void;
  onPlayEmote?: (emoteId: EmoteId) => void;
  onEquipEmoteWheel?: (emotes: EmoteId[]) => void;
  onClose: () => void;
  onSelectCreature: (c: CreatureId) => void;
  onSelectSkin: (s: string) => void;
  onEquipSlotSkin: (category: SkinCategory, skinId: string) => void;
  onSelectWeapon: (w: WeaponId) => void;
  onSelectPet: (pet: PetId, variant?: PetVariantId) => void;
  onSelectZone?: (zone: HimachalDistrict) => void;
  onUpdateFace: (dataUrl?: string) => void;
  onRenamePlayer?: (newName: string) => Promise<void>;
}

const GARAGE_VEHICLE_KINDS: VehicleKind[] = [
  'thar',
  'uaz_closed',
  'coupe_rb',
  'dacia',
  'mirado',
  'monster_truck',
  'motorcycle',
  'moto_sidecar',
];

const RARITY_STYLES: Record<string, { border: string; accent: string; text: string }> = {
  Conqueror: {
    border: 'border-amber-300/90',
    accent: 'bg-gradient-to-r from-amber-300 via-yellow-500 to-rose-500',
    text: 'text-amber-200',
  },
  Mythic: {
    border: 'border-rose-500/80',
    accent: 'bg-gradient-to-r from-rose-500 to-amber-400',
    text: 'text-rose-300',
  },
  Legendary: {
    border: 'border-amber-400/80',
    accent: 'bg-amber-400',
    text: 'text-amber-300',
  },
  Epic: {
    border: 'border-purple-400/75',
    accent: 'bg-purple-500',
    text: 'text-purple-300',
  },
  Rare: {
    border: 'border-sky-400/75',
    accent: 'bg-sky-400',
    text: 'text-sky-300',
  },
  Common: {
    border: 'border-slate-600',
    accent: 'bg-slate-400',
    text: 'text-slate-300',
  },
};

const _LegacyArmoryModal: React.FC<ArmoryModalProps> = ({
  open,
  initialTab,
  user,
  selectedCreature,
  selectedSkin,
  equippedSkins,
  equippedVehicleSkins = {},
  xSuitLevels = {},
  selectedWeapon,
  selectedPet,
  selectedPetVariant,
  selectedZone = 'Shimla',
  faceDataUrl,
  isRotatedPortrait = false,
  onRotateHero,
  onPreviewVehicle,
  onEquipVehicleSkin,
  onPlayEmote,
  onEquipEmoteWheel,
  onClose,
  onSelectCreature,
  onSelectSkin,
  onEquipSlotSkin,
  onSelectWeapon,
  onSelectPet,
  onSelectZone,
  onUpdateFace,
  onRenamePlayer,
}) => {
  const [tab, setTab] = useState<ArmoryTabId>(initialTab ?? 'skins');
  const [skinCategory, setSkinCategory] = useState<SkinCategory>('outfit');
  const [outfitGenderFilter, setOutfitGenderFilter] = useState<'all' | 'female' | 'male'>('all');
  const [garageVehicle, setGarageVehicle] = useState<VehicleKind>('thar');
  const [charFilter, setCharFilter] = useState<'all' | 'woman' | 'man' | 'girl' | 'boy'>('all');
  const [renameDraft, setRenameDraft] = useState(user?.name ?? '');
  const [renameBusy, setRenameBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const heroDragPtrRef = useRef<number | null>(null);
  const heroLastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (user?.name) setRenameDraft(user.name);
  }, [user?.name]);

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) {
      onPreviewVehicle?.(null);
      return;
    }
    if (tab === 'garage') {
      onPreviewVehicle?.(garageVehicle, equippedVehicleSkins[garageVehicle] ?? DEFAULT_VEHICLE_SKIN);
    } else {
      onPreviewVehicle?.(null);
    }
  }, [open, tab, garageVehicle, equippedVehicleSkins, onPreviewVehicle]);

  if (!open) return null;

  const unlockedSet = new Set([
    ...ALL_SKIN_CATALOG.filter((s) => s.unlockSource === 'starter').map((s) => s.id),
    ...VEHICLE_SKIN_CATALOG.filter((v) => v.unlockSource === 'starter').map((v) => v.id),
    ...(user?.unlockedSkins ?? []),
  ]);
  const activeCreatureSpec = CREATURE_CATALOG.find((c) => c.id === selectedCreature) ?? CREATURE_CATALOG[0];
  const activeWeaponSpec = WEAPON_SPECS[selectedWeapon];
  const activePetSpec = PET_CATALOG.find((p) => p.id === selectedPet);
  const findSkinName = (cat: SkinCategory, id: string) =>
    ALL_SKIN_CATALOG.find((s) => s.category === cat && s.id === id) ??
    ALL_SKIN_CATALOG.find((s) => s.category === cat);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const handleClose = () => {
    stopCamera();
    onPreviewVehicle?.(null);
    onClose();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d')!;
        const minSide = Math.min(img.width, img.height);
        ctx.drawImage(
          img,
          (img.width - minSide) / 2,
          (img.height - minSide) / 2,
          minSide,
          minSide,
          0,
          0,
          256,
          256
        );
        onUpdateFace(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const startSelfieCamera = async () => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 320, height: 320 },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCamError('Camera permission denied or unavailable. Please use Upload Photo instead!');
    }
  };

  const captureSelfie = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const minSide = Math.min(vid.videoWidth || 256, vid.videoHeight || 256);
    const sx = ((vid.videoWidth || 256) - minSide) / 2;
    const sy = ((vid.videoHeight || 256) - minSide) / 2;
    ctx.drawImage(vid, sx, sy, minSide, minSide, 0, 0, 256, 256);
    onUpdateFace(canvas.toDataURL('image/jpeg', 0.86));
    stopCamera();
  };

  const leftSlots: Array<{
    key: string;
    label: string;
    value: string;
    category?: SkinCategory;
    skinId?: string;
    isPet?: boolean;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'xsuit',
      label: 'X-Suit',
      value: findSkinName('xsuit', equippedSkins.xsuit ?? 'xsuit_none')?.name ?? 'None',
      category: 'xsuit',
      skinId: equippedSkins.xsuit ?? 'xsuit_none',
      active: tab === 'xsuits',
      onClick: () => setTab('xsuits'),
    },
    {
      key: 'helmet',
      label: 'Helmet',
      value: findSkinName('helmet', equippedSkins.helmet)?.name ?? 'Helmet',
      category: 'helmet',
      skinId: equippedSkins.helmet,
      active: tab === 'skins' && skinCategory === 'helmet',
      onClick: () => {
        setTab('skins');
        setSkinCategory('helmet');
      },
    },
    {
      key: 'cap',
      label: 'Headgear',
      value: findSkinName('cap', equippedSkins.cap)?.name ?? 'Cap',
      category: 'cap',
      skinId: equippedSkins.cap,
      active: tab === 'skins' && skinCategory === 'cap',
      onClick: () => {
        setTab('skins');
        setSkinCategory('cap');
      },
    },
    {
      key: 'outfit',
      label: 'Outfit',
      value: findSkinName('outfit', equippedSkins.outfit)?.name ?? 'Ranger',
      category: 'outfit',
      skinId: equippedSkins.outfit,
      active: tab === 'skins' && skinCategory === 'outfit',
      onClick: () => {
        setTab('skins');
        setSkinCategory('outfit');
      },
    },
    {
      key: 'pants',
      label: 'Bottoms',
      value: findSkinName('pants', equippedSkins.pants)?.name ?? 'Cargo',
      category: 'pants',
      skinId: equippedSkins.pants,
      active: tab === 'skins' && skinCategory === 'pants',
      onClick: () => {
        setTab('skins');
        setSkinCategory('pants');
      },
    },
    {
      key: 'bag',
      label: 'Backpack',
      value: findSkinName('bag', equippedSkins.bag)?.name ?? 'Pack',
      category: 'bag',
      skinId: equippedSkins.bag,
      active: tab === 'skins' && skinCategory === 'bag',
      onClick: () => {
        setTab('skins');
        setSkinCategory('bag');
      },
    },
    {
      key: 'gun',
      label: activeWeaponSpec.name,
      value: findSkinName('gun', equippedSkins.gun)?.name ?? 'Factory',
      category: 'gun',
      skinId: equippedSkins.gun,
      active: tab === 'skins' && skinCategory === 'gun',
      onClick: () => {
        setTab('skins');
        setSkinCategory('gun');
      },
    },
    {
      key: 'parachute',
      label: 'Parachute',
      value: findSkinName('parachute', equippedSkins.parachute)?.name ?? 'Canopy',
      category: 'parachute',
      skinId: equippedSkins.parachute,
      active: tab === 'skins' && skinCategory === 'parachute',
      onClick: () => {
        setTab('skins');
        setSkinCategory('parachute');
      },
    },
    {
      key: 'plane',
      label: 'Drop Plane',
      value: findSkinName('plane', equippedSkins.plane ?? 'plane_hercules')?.name ?? 'Hercules',
      category: 'plane',
      skinId: equippedSkins.plane ?? 'plane_hercules',
      active: tab === 'skins' && skinCategory === 'plane',
      onClick: () => {
        setTab('skins');
        setSkinCategory('plane');
      },
    },
    {
      key: 'pet',
      label: 'Pet',
      value: activePetSpec ? activePetSpec.name : 'None',
      isPet: true,
      active: tab === 'pets',
      onClick: () => setTab('pets'),
    },
  ];

  return (
    <div className="hr-safe-pad-tight fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-gradient-to-r from-slate-950/95 via-slate-950/15 to-slate-950/95 text-slate-100 select-none desktop:p-3">
      {/* BGMI 4.4 Slim Top Bar */}
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-amber-400/50 border-t-amber-300/70 bg-slate-950/95 px-2.5 py-1.5 shadow-xl desktop:px-3 desktop:py-2">
        <div className="flex min-w-0 items-center gap-2 desktop:gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400 hover:text-white desktop:h-8 desktop:w-8"
            aria-label="Back to Lobby"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h2 className="font-display truncate text-sm font-extrabold uppercase tracking-[0.14em] text-amber-300 wide:text-base desktop:text-lg">
              Inventory &amp; Tactical Armory
            </h2>
            <div className="truncate text-[9.5px] font-semibold text-slate-400 desktop:text-[10px]">
              {user?.name ?? 'PahadiScout'} · Lv.{user?.level ?? 1} · {activeCreatureSpec.name} · Drop: {selectedZone}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 desktop:gap-2">
          <button
            type="button"
            onClick={() => setTab('face')}
            className={`hidden shrink-0 whitespace-nowrap items-center gap-1.5 rounded border px-2 py-1 text-[10px] font-extrabold uppercase wide:flex desktop:px-2.5 desktop:py-1.5 ${
              tab === 'face'
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Face Scan</span>
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="font-display shrink-0 whitespace-nowrap rounded border border-amber-200 bg-[#f5b922] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-lg hover:bg-amber-300 desktop:px-4 desktop:text-sm desktop:tracking-widest"
          >
            Equip &amp; Exit
          </button>
        </div>
      </div>

      {/* Main 3-Column BGMI 4.4 Workspace (Left 8-Slot Rack | Open 3D Hero Stage | Right Item Grid) */}
      <div className="relative z-10 mt-1.5 flex min-h-0 flex-1 items-stretch justify-between gap-1.5 desktop:mt-2 desktop:gap-2">
        {/* LEFT: 8-Slot Icon Gear Column */}
        <div className="hr-scroll-thin flex w-14 shrink-0 flex-col gap-1 overflow-y-auto rounded-lg border border-slate-700/90 border-t-amber-400/35 bg-slate-950/95 p-1 shadow-2xl wide:w-36 desktop:w-48 desktop:p-1.5">
          <div className="px-1 text-[9px] font-black uppercase tracking-wider text-amber-300">
            Loadout
          </div>
          {leftSlots.map((slot) => (
            <button
              key={slot.key}
              type="button"
              onClick={slot.onClick}
              className={`flex items-center gap-2 rounded border px-1.5 py-1 text-left transition ${
                slot.active
                  ? 'border-amber-400 bg-amber-500/20 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                  : 'border-slate-800 bg-slate-900/85 hover:border-slate-600'
              }`}
            >
              {slot.isPet ? (
                <PetPortraitIcon
                  petId={selectedPet}
                  variantId={selectedPetVariant}
                  className="h-8 w-8 shrink-0"
                />
              ) : (
                <SkinItemIcon
                  skinId={slot.skinId}
                  category={slot.category}
                  weaponId={selectedWeapon}
                  className="h-8 w-8 shrink-0"
                />
              )}
              <div className="hidden min-w-0 flex-1 leading-tight wide:block">
                <div className="truncate text-[8px] font-bold uppercase text-slate-400">{slot.label}</div>
                <div className="truncate text-[10px] font-extrabold text-white">{slot.value}</div>
              </div>
            </button>
          ))}

          {/* Operator Portrait Card at Bottom of Left Rack */}
          <button
            type="button"
            onClick={() => setTab('operators')}
            className={`mt-auto flex items-center justify-center gap-2 rounded border p-1 text-left transition wide:justify-start wide:p-1.5 ${
              tab === 'operators'
                ? 'border-sky-400 bg-sky-500/15'
                : 'border-slate-800 bg-slate-900/90 hover:border-slate-600'
            }`}
          >
            <CreaturePortraitIcon
              creatureId={selectedCreature}
              faceDataUrl={faceDataUrl}
              className="h-8 w-8 shrink-0 wide:h-9 wide:w-9"
            />
            <div className="hidden min-w-0 leading-tight wide:block">
              <div className="text-[8px] font-bold uppercase text-sky-300">Operator</div>
              <div className="truncate text-[10px] font-extrabold text-white">{activeCreatureSpec.name}</div>
            </div>
          </button>
        </div>

        {/* CENTER: Unobstructed Transparent 3D Viewport (Drag to Rotate Live Hero + Pet) */}
        <div
          onPointerDown={(e) => {
            heroDragPtrRef.current = e.pointerId;
            heroLastPosRef.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (heroDragPtrRef.current !== e.pointerId || !onRotateHero) return;
            const rawDx = e.clientX - heroLastPosRef.current.x;
            const rawDy = e.clientY - heroLastPosRef.current.y;
            heroLastPosRef.current = { x: e.clientX, y: e.clientY };
            onRotateHero(isRotatedPortrait ? rawDy : rawDx);
          }}
          onPointerUp={() => {
            heroDragPtrRef.current = null;
          }}
          onPointerCancel={() => {
            heroDragPtrRef.current = null;
          }}
          className="relative hidden min-w-[100px] flex-1 cursor-grab touch-none flex-col items-center justify-end pb-2 active:cursor-grabbing wide:flex"
          aria-label="Drag center to rotate 3D operator"
        >
          <div className="pointer-events-none max-w-full truncate rounded border border-amber-400/35 bg-slate-950/95 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider text-slate-200 shadow-lg desktop:px-3 desktop:text-[10px]">
            Drag to Rotate 3D Hero · {activeWeaponSpec.name}
          </div>
        </div>

        {/* RIGHT: BGMI 4.4 Compact Icon-Tabbed Armory & Skin Grid */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-700/90 border-t-amber-400/45 bg-slate-950/96 shadow-2xl wide:w-[320px] wide:flex-none desktop:w-[440px]">
          {/* Right Top Compact Icon Tabs */}
          <div className="hr-no-scrollbar flex shrink-0 flex-nowrap gap-1 overflow-x-auto border-b border-slate-800 bg-slate-900/90 p-1 desktop:grid desktop:grid-cols-8 desktop:p-1.5">
            {(
              [
                { id: 'skins', label: 'Skins', icon: Shield },
                { id: 'xsuits', label: 'X-Suits', icon: Crown },
                { id: 'garage', label: 'Cars', icon: Car },
                { id: 'weapons', label: 'Guns', icon: Crosshair },
                { id: 'operators', label: 'Heroes', icon: Users },
                { id: 'pets', label: 'Pets', icon: PawPrint },
                { id: 'emotes', label: 'Emotes', icon: Smile },
                { id: 'face', label: 'Face', icon: Camera },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex shrink-0 flex-col items-center justify-center gap-0.5 rounded px-2.5 py-1 text-[8.5px] font-extrabold uppercase transition desktop:px-0 desktop:py-1.5 ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-slate-950/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate whitespace-nowrap">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Tab Content */}
          <div className="hr-scroll-thin min-h-0 flex-1 overflow-y-auto p-2 desktop:p-2.5">
            {tab === 'skins' && (
              <div className="space-y-2.5">
                <div className="hr-scroll-thin flex gap-1 overflow-x-auto pb-1">
                  {(Object.keys(SKIN_CATEGORY_LABELS) as SkinCategory[]).map((cat) => {
                    const CatIcon =
                      cat === 'bag'
                        ? Backpack
                        : cat === 'parachute' || cat === 'plane'
                        ? Plane
                        : cat === 'gun'
                        ? Crosshair
                        : cat === 'xsuit'
                        ? Crown
                        : Shield;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSkinCategory(cat)}
                        className={`flex shrink-0 items-center gap-1 rounded border px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                          skinCategory === cat
                            ? 'border-amber-400 bg-amber-500 text-slate-950'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <CatIcon className="h-3 w-3" />
                        <span>{SKIN_CATEGORY_LABELS[cat].split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>

                {skinCategory === 'outfit' && (
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'all', label: 'All Outfits' },
                        { id: 'female', label: 'Girl / Woman' },
                        { id: 'male', label: 'Man / Boy' },
                      ] as const
                    ).map((gf) => (
                      <button
                        key={gf.id}
                        type="button"
                        onClick={() => setOutfitGenderFilter(gf.id)}
                        className={`rounded border px-2 py-0.5 text-[9.5px] font-extrabold uppercase transition ${
                          outfitGenderFilter === gf.id
                            ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {gf.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {ALL_SKIN_CATALOG.filter((s) => {
                    if (s.category !== skinCategory) return false;
                    if (skinCategory === 'outfit' && outfitGenderFilter !== 'all') {
                      return s.gender === outfitGenderFilter || !s.gender || s.gender === 'unisex';
                    }
                    return true;
                  }).map((skin) => {
                    const unlocked = unlockedSet.has(skin.id);
                    const equipped = equippedSkins[skin.category] === skin.id;
                    const rar = RARITY_STYLES[skin.rarity] ?? RARITY_STYLES.Common;
                    const curFemale = isFemaleCreature(selectedCreature);
                    const switchesGender =
                      skin.category === 'outfit' &&
                      unlocked &&
                      ((skin.gender === 'female' && !curFemale) ||
                        (skin.gender === 'male' && curFemale));
                    const genderLabel =
                      skin.gender === 'female'
                        ? 'Female'
                        : skin.gender === 'male'
                        ? 'Male'
                        : skin.category === 'outfit'
                        ? 'Unisex'
                        : null;
                    const sourceLabel = unlocked
                      ? null
                      : skin.unlockSource === 'pass'
                      ? `RP Lv.${skin.unlockLevel ?? 1}`
                      : skin.unlockSource === 'level'
                      ? `Lv.${skin.unlockLevel ?? 1}`
                      : skin.unlockSource === 'rp_shop'
                      ? 'RP Shop'
                      : skin.unlockSource === 'crate'
                      ? 'Crate'
                      : skin.unlockSource === 'spin'
                      ? 'Spin'
                      : null;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onEquipSlotSkin(skin.category, skin.id)}
                        className={`relative flex flex-col justify-between overflow-hidden rounded-lg border p-2 text-left transition ${
                          equipped
                            ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                            : unlocked
                            ? `${rar.border} bg-slate-900/90 hover:border-amber-300`
                            : 'cursor-not-allowed border-slate-800 bg-slate-950/60 opacity-55'
                        }`}
                      >
                        <span className={`absolute inset-x-0 top-0 h-1 ${rar.accent}`} />
                        {genderLabel && (
                          <span className="absolute left-1.5 top-2 z-10 rounded-sm bg-black/75 px-1 text-[7.5px] font-extrabold uppercase text-slate-200">
                            {genderLabel}
                          </span>
                        )}
                        <div className="mt-1 flex items-center justify-center">
                          <RewardThumb
                            kind="skin"
                            skinId={skin.id}
                            rarity={skin.rarity}
                            alt={skin.name}
                            className={skin.category === 'gun' ? 'h-14 w-full' : 'h-16 w-16'}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <span className="truncate text-[10px] font-extrabold text-white">
                            {skin.name}
                          </span>
                          {equipped ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : !unlocked ? (
                            <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                          ) : null}
                        </div>
                        <div className={`truncate text-[8.5px] font-black uppercase ${rar.text}`}>
                          {skin.rarity}
                          {sourceLabel ? ` · ${sourceLabel}` : ''}
                          {switchesGender
                            ? ` · Switches to ${skin.gender === 'female' ? 'Girl' : 'Man'}`
                            : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'xsuits' && (
              <div className="space-y-2.5">
                <div className="rounded-lg border border-amber-400/40 bg-slate-900/90 p-2.5 text-[11px] text-slate-300">
                  <div className="font-black uppercase text-amber-300">Mythic X-Suit Collection</div>
                  <div className="text-[10px] text-slate-400">
                    Equips radiant 3D Wings, Halo Crown, Chest Reactor &amp; Lobby Aura. Upgrade Star Level 1–5 inside Workshop!
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 wide:grid-cols-2">
                  {XSUIT_CATALOG.map((xs) => {
                    const unlocked = xs.id === 'xsuit_none' || unlockedSet.has(xs.id);
                    const equipped = equippedSkins.xsuit === xs.id;
                    const lv = xSuitLevels[xs.id] ?? 1;
                    return (
                      <button
                        key={xs.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onEquipSlotSkin('xsuit', xs.id)}
                        className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition ${
                          equipped
                            ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_14px_rgba(245,158,11,0.28)]'
                            : unlocked
                            ? 'border-rose-500/60 bg-slate-900/90 hover:border-amber-300'
                            : 'cursor-not-allowed border-slate-800 bg-slate-950/60 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {xs.id === 'xsuit_none' ? (
                            <SkinItemIcon skinId={xs.id} category="xsuit" className="h-12 w-12 shrink-0" />
                          ) : (
                            <RewardThumb kind="skin" skinId={xs.id} rarity={xs.rarity} className="h-14 w-14 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-black text-white">{xs.name}</span>
                              {equipped ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              ) : !unlocked ? (
                                <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                              ) : null}
                            </div>
                            <div className="text-[9.5px] font-bold text-amber-300">
                              {xs.id === 'xsuit_none' ? 'Standard Outfit' : `Star Lv.${lv}/5 · ${xs.wingStyle.toUpperCase()} WINGS`}
                            </div>
                            <div className="truncate text-[9px] text-slate-400">{xs.title}</div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'garage' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-sky-500/35 bg-slate-900/90 p-2 text-[10px]">
                  <div>
                    <div className="font-black uppercase text-sky-300">3D Vehicle Garage Studio</div>
                    <div className="text-slate-400">Preview real clearcoat metallic skins on your 3D vehicle</div>
                  </div>
                  <span className="rounded bg-slate-800 px-2 py-1 font-mono text-[9px] font-bold text-amber-300">
                    {VEHICLE_SPEC_MAP[garageVehicle]?.name}
                  </span>
                </div>

                <div className="hr-scroll-thin flex gap-1 overflow-x-auto pb-1">
                  {GARAGE_VEHICLE_KINDS.map((vk) => {
                    const spec = VEHICLE_SPEC_MAP[vk];
                    const active = garageVehicle === vk;
                    return (
                      <button
                        key={vk}
                        type="button"
                        onClick={() => setGarageVehicle(vk)}
                        className={`shrink-0 rounded border px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                          active
                            ? 'border-amber-400 bg-amber-500 text-slate-950'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {spec?.name ?? vk}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {VEHICLE_SKIN_CATALOG.map((vs) => {
                    const currentSkin = equippedVehicleSkins[garageVehicle] ?? DEFAULT_VEHICLE_SKIN;
                    const active = currentSkin === vs.id;
                    const owned = vs.unlockSource === 'starter' || unlockedSet.has(vs.id) || active;
                    const rar = RARITY_STYLES[vs.rarity] ?? RARITY_STYLES.Common;
                    const lockHint =
                      vs.unlockSource === 'pass'
                        ? 'Royale Pass'
                        : vs.unlockSource === 'crate'
                        ? 'Crate'
                        : vs.unlockSource === 'rp_shop'
                        ? 'RP Shop'
                        : vs.unlockSource === 'spin'
                        ? 'Lucky Spin'
                        : 'Locked';
                    return (
                      <button
                        key={vs.id}
                        type="button"
                        disabled={!owned}
                        onClick={() => {
                          if (!owned) return;
                          onEquipVehicleSkin?.(garageVehicle, vs.id);
                          onPreviewVehicle?.(garageVehicle, vs.id);
                        }}
                        className={`relative flex flex-col justify-between overflow-hidden rounded-lg border p-2 text-left transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                            : owned
                            ? `${rar.border} bg-slate-900/90 hover:border-amber-300`
                            : 'cursor-not-allowed border-slate-800 bg-slate-950/60 opacity-55'
                        }`}
                      >
                        <span className={`absolute inset-x-0 top-0 h-1 ${rar.accent}`} />
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-10 w-12 shrink-0 rounded border border-white/15 bg-slate-950/85 p-0.5">
                            <RewardThumb
                              kind="vehicle_skin"
                              vehicleSkinId={vs.id}
                              vehicleKind={vs.preferredVehicleKind ?? garageVehicle}
                              rarity={vs.rarity}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[10.5px] font-extrabold text-white">{vs.name}</div>
                            <div className={`truncate text-[8.5px] font-black uppercase ${rar.text}`}>
                              {vs.rarity} · {owned ? `Clearcoat ${Math.round((vs.clearcoat ?? 0.45) * 100)}%` : lockHint}
                            </div>
                          </div>
                          {active ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : !owned ? (
                            <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'weapons' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-amber-300">
                  <span>Primary Loadout ({ALL_WEAPON_IDS.length} Weapons)</span>
                  <span className="font-mono text-white">{activeWeaponSpec.name}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 wide:grid-cols-2">
                  {ALL_WEAPON_IDS.map((wId) => {
                    const spec = WEAPON_SPECS[wId];
                    const active = selectedWeapon === wId;
                    const dmgPct = Math.min(100, Math.round((spec.damage / 100) * 100));
                    const rngPct = Math.min(100, Math.round((spec.range / 280) * 100));
                    const rofPct = Math.min(100, Math.max(12, Math.round((1 - spec.fireRateMs / 1200) * 100)));
                    return (
                      <button
                        key={wId}
                        type="button"
                        onClick={() => onSelectWeapon(wId)}
                        className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_14px_rgba(245,158,11,0.22)]'
                            : 'border-slate-700 bg-slate-900/90 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-extrabold uppercase text-white">
                            {spec.name}
                          </span>
                          <span className="font-mono text-[9px] font-bold text-amber-300">
                            {spec.caliber}
                          </span>
                        </div>
                        <div className="my-1.5 flex items-center justify-center rounded bg-slate-950/90 py-1.5">
                          <WeaponSilhouette weaponId={wId} className="h-7 w-24" />
                        </div>
                        <div className="space-y-1 text-[8.5px] font-bold uppercase text-slate-400">
                          <div className="flex items-center gap-1.5">
                            <span className="w-7">DMG</span>
                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                              <div className="h-full bg-rose-400" style={{ width: `${dmgPct}%` }} />
                            </div>
                            <span className="w-6 text-right font-mono text-slate-200">{spec.damage}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-7">RNG</span>
                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                              <div className="h-full bg-sky-400" style={{ width: `${rngPct}%` }} />
                            </div>
                            <span className="w-6 text-right font-mono text-slate-200">{spec.range}m</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-7">ROF</span>
                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                              <div className="h-full bg-amber-400" style={{ width: `${rofPct}%` }} />
                            </div>
                            <span className="w-6 text-right font-mono text-slate-200">{spec.magSize}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'operators' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'woman', label: 'Women' },
                      { id: 'man', label: 'Men' },
                      { id: 'girl', label: 'Girls' },
                      { id: 'boy', label: 'Boys' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCharFilter(f.id)}
                      className={`rounded px-2.5 py-1 text-[10px] font-black uppercase transition ${
                        charFilter === f.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {CREATURE_CATALOG.filter((c) => {
                    if (charFilter === 'all') return true;
                    return c.gender === charFilter;
                  }).map((c) => {
                    const active = selectedCreature === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectCreature(c.id)}
                        className={`flex items-center gap-2 rounded-lg border p-2 text-left transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <CreaturePortraitIcon creature={c} className="h-12 w-12 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[8px] font-black uppercase text-sky-300">{c.gender}</span>
                            {active && <Check className="h-3 w-3 shrink-0 text-amber-300" />}
                          </div>
                          <div className="truncate text-[10.5px] font-extrabold text-white">{c.name}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Field Uniform Tint
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {COSMETIC_CATALOG.map((skin) => (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => onSelectSkin(skin.id)}
                        className={`rounded border px-2 py-1.5 text-[9px] font-extrabold uppercase ${
                          selectedSkin === skin.id
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-slate-800 bg-slate-900 text-slate-300'
                        }`}
                      >
                        <span
                          className="mb-0.5 block h-1.5 w-full rounded-sm"
                          style={{ backgroundColor: skin.accentHex }}
                        />
                        <span className="block truncate">{skin.name.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400">
                    <span>Drop Sector</span>
                    <span className="text-sky-300">{selectedZone}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {HIMACHAL_DROP_ZONES.map((dz) => (
                      <button
                        key={dz.id}
                        type="button"
                        onClick={() => onSelectZone?.(dz.id)}
                        className={`rounded border px-2 py-1 text-left text-[9px] font-extrabold ${
                          selectedZone === dz.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-800 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {dz.id === 'LahaulSpiti' ? 'Spiti' : dz.id}
                      </button>
                    ))}
                  </div>
                </div>

                {onRenamePlayer && user && (
                  <div className="border-t border-slate-800 pt-2">
                    <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">Rename Warrior</div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        maxLength={18}
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={renameBusy || renameDraft.trim().length < 2}
                        onClick={async () => {
                          setRenameBusy(true);
                          try {
                            await onRenamePlayer(renameDraft.trim());
                          } finally {
                            setRenameBusy(false);
                          }
                        }}
                        className="rounded bg-amber-400 px-3 py-1.5 text-[10px] font-black uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                      >
                        {renameBusy ? '...' : 'Save'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'pets' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
                  <div>
                    <div className="text-xs font-black uppercase text-amber-300">3D Companion Pets</div>
                    <div className="text-[10px] text-slate-400">Walks beside you in lobby &amp; combat</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPet('none')}
                    className={`rounded border px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                      selectedPet === 'none'
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {selectedPet === 'none' ? 'Unequipped' : 'Unequip'}
                  </button>
                </div>

                {PET_CATALOG.map((pet) => {
                  const isActivePet = selectedPet === pet.id;
                  const activeVariant = isActivePet ? selectedPetVariant : pet.variants[0].id;
                  return (
                    <div
                      key={pet.id}
                      className={`rounded-lg border p-2.5 ${
                        isActivePet ? 'border-amber-400 bg-amber-500/10' : 'border-slate-700 bg-slate-900/90'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <PetPortraitIcon
                            petId={pet.id}
                            variantId={activeVariant}
                            className="h-11 w-11 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black uppercase text-white">{pet.name}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectPet(pet.id, pet.variants[0].id)}
                          className={`shrink-0 rounded px-2.5 py-1 text-[10px] font-black uppercase ${
                            isActivePet ? 'bg-emerald-500 text-slate-950' : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {isActivePet ? 'Equipped' : 'Equip'}
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {pet.variants.map((v) => {
                          const varActive = isActivePet && selectedPetVariant === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => onSelectPet(pet.id, v.id)}
                              className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[10px] font-extrabold uppercase ${
                                varActive
                                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                                  : 'border-slate-700 bg-slate-950 text-slate-300'
                              }`}
                            >
                              <PetPortraitIcon petId={pet.id} variantId={v.id} className="h-5 w-5" />
                              {v.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'emotes' && (
              <div className="space-y-3">
                <div className="rounded-lg border border-amber-400/35 bg-slate-900/90 p-2.5 text-[10px]">
                  <div className="font-black uppercase text-amber-300">Tactical &amp; 4.4 Update Emote Wheel</div>
                  <div className="text-slate-400">
                    All rigged emotes including the BGMI 4.4 Frost &amp; Championship set animate your 3D character &amp; pet.
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 desktop:grid-cols-3 desktop:gap-2">
                  {EMOTE_CATALOG.map((em) => {
                    const wheel = user?.equippedEmotes ?? EMOTE_CATALOG.map((e) => e.id);
                    const pinned = wheel.includes(em.id);
                    return (
                      <div
                        key={em.id}
                        className="flex min-w-0 flex-col justify-between gap-2 rounded-lg border border-slate-700 bg-slate-900/90 p-2 desktop:p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <EmoteIcon emoteId={em.id} className="h-9 w-9 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="truncate text-xs font-black text-white">{em.name}</span>
                              {em.isNew41 && (
                                <span className="shrink-0 rounded bg-sky-500/25 px-1 py-0.5 text-[8px] font-black text-sky-300">
                                  4.4
                                </span>
                              )}
                            </div>
                            <div className="text-[9px] text-amber-300">{em.durationSec.toFixed(1)}s · Hero &amp; Pet FX</div>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => onPlayEmote?.(em.id)}
                            className="flex-1 whitespace-nowrap rounded bg-amber-500 px-1.5 py-1 text-[9px] font-black uppercase text-slate-950 hover:bg-amber-400 desktop:px-2 desktop:text-[9.5px]"
                          >
                            Play 3D
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextWheel = pinned
                                ? wheel.filter((id) => id !== em.id)
                                : [...wheel, em.id];
                              if (nextWheel.length > 0) {
                                onEquipEmoteWheel?.(nextWheel);
                              }
                            }}
                            className={`shrink-0 whitespace-nowrap rounded border px-1.5 py-1 text-[9px] font-bold uppercase desktop:px-2 desktop:text-[9.5px] ${
                              pinned
                                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                                : 'border-slate-700 bg-slate-950 text-slate-300'
                            }`}
                          >
                            {pinned ? 'In Wheel' : '+ Wheel'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'face' && (
              <div className="flex flex-col items-center gap-3 py-2 text-center">
                <p className="text-xs leading-relaxed text-slate-300">
                  Apply your real face photo onto your 3D Himachal operator!
                </p>
                <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-xl border-2 border-amber-400/70 bg-slate-900">
                  {faceDataUrl ? (
                    <img src={faceDataUrl} alt="Player Face" className="h-full w-full object-cover" />
                  ) : (
                    <span className="px-3 text-xs text-slate-500">Default Face</span>
                  )}
                </div>

                {cameraOpen && (
                  <div className="flex flex-col items-center gap-2">
                    <video ref={videoRef} playsInline muted className="h-40 w-40 rounded-xl border border-slate-600 object-cover" />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={captureSelfie}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold uppercase text-slate-950"
                      >
                        Capture
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold uppercase text-slate-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {camError && <p className="text-xs text-amber-300">{camError}</p>}

                <div className="flex flex-wrap justify-center gap-2">
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-400">
                    <Upload className="h-3.5 w-3.5" />
                    Upload Photo
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                  {!cameraOpen && (
                    <button
                      type="button"
                      onClick={startSelfieCamera}
                      className="flex items-center gap-1.5 rounded-lg border border-sky-500 bg-sky-950/60 px-3.5 py-2 text-xs font-extrabold uppercase text-sky-300 hover:bg-sky-900"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Selfie
                    </button>
                  )}
                  {faceDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateFace(undefined)}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold uppercase text-slate-300"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface TacticalMapModalProps {
  open: boolean;
  selectedZone: HimachalDistrict;
  selectedMode: MatchModeId;
  roomCode: string;
  offlineMode: boolean;
  quality: QualityTier;
  isOnline: boolean;
  onSelectZone: (zone: HimachalDistrict) => void;
  onSelectMode: (mode: MatchModeId) => void;
  onRoomCodeChange: (code: string) => void;
  onToggleOfflineMode: (offline: boolean) => void;
  onQualityChange: (q: QualityTier) => void;
  onClose: () => void;
  onDeploy: () => void;
}

export const TacticalMapModal: React.FC<TacticalMapModalProps> = ({
  open,
  selectedZone,
  selectedMode,
  roomCode,
  offlineMode,
  quality,
  isOnline,
  onSelectZone,
  onSelectMode,
  onRoomCodeChange,
  onToggleOfflineMode,
  onQualityChange,
  onClose,
  onDeploy,
}) => {
  if (!open) return null;
  const activeModeSpec = MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[0];

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/85">
      <div className="hr-modal-panel flex max-h-[min(100%,680px)] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 desktop:px-5 desktop:py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-amber-400 desktop:h-5 desktop:w-5" />
            <h2 className="truncate text-xs font-extrabold uppercase tracking-wider wide:text-sm desktop:text-base">
              Himachal Pradesh Map (12 Districts) · 45s Warmup + 1,400m C-130 Drop
            </h2>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="hr-scroll-thin grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 wide:grid-cols-2 desktop:gap-4 desktop:p-5">
          <div className="min-w-0 rounded-xl border border-slate-700 bg-[#121c18] p-2.5 desktop:p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-300 desktop:text-[11px]">
              <span className="truncate">Map: Himachal Pradesh · Tap District Marker</span>
              <span className="shrink-0 text-amber-400">{selectedZone}</span>
            </div>
            <svg viewBox="0 0 300 300" className="mx-auto aspect-square w-full max-w-[260px] rounded-lg border border-slate-700/80 bg-[#131d19] desktop:max-w-none">
              <defs>
                <linearGradient id="hpReliefGrad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1f5c2e" />
                  <stop offset="42%" stopColor="#456e35" />
                  <stop offset="68%" stopColor="#7a5e3b" />
                  <stop offset="86%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#f8fafc" />
                </linearGradient>
                <filter id="hpReliefShadow" x="-10%" y="-10%" width="120%" height="120%">
                  <feDropShadow dx="3" dy="4" stdDeviation="3" floodColor="#020617" floodOpacity="0.65" />
                </filter>
              </defs>
              {/* Shaded Topographic Silhouette of Himachal Pradesh */}
              <path
                d="M 48 64 L 94 34 L 154 24 L 222 46 L 266 96 L 284 166 L 242 204 L 228 262 L 166 278 L 116 244 L 68 230 L 32 162 L 24 102 Z"
                fill="url(#hpReliefGrad)"
                stroke="#94a3b8"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                filter="url(#hpReliefShadow)"
              />
              {/* Himalayan Ridge Contour Lines */}
              <path
                d="M 76 74 Q 140 55 215 92 M 64 128 Q 148 112 246 146 M 88 188 Q 160 176 225 224"
                fill="none"
                stroke="#0f172a"
                strokeOpacity="0.28"
                strokeWidth="1.3"
              />
              {/* Beas & Satluj Rivers */}
              <path
                d="M 86 24 Q 96 118 88 168 T 152 256 L 216 282"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="4.2"
                strokeOpacity="0.62"
              />
              <path
                d="M 278 134 Q 204 168 120 206 T 42 216"
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="2.8"
                strokeOpacity="0.52"
              />
              {/* C-130 Cargo Plane 1400m Flight Path */}
              <line
                x1="28"
                y1="258"
                x2="272"
                y2="42"
                stroke="#f59e0b"
                strokeWidth="1.8"
                strokeDasharray="5 4"
                strokeOpacity="0.82"
              />
              {HIMACHAL_DROP_ZONES.map((dz) => {
                const cx = 14 + ((dz.x + 250) / 500) * 272;
                const cy = 14 + ((dz.z + 250) / 500) * 272;
                const active = selectedZone === dz.id;
                const label = dz.id === 'LahaulSpiti' ? 'Lahaul-Spiti' : dz.id;
                return (
                  <g
                    key={dz.id}
                    onClick={() => onSelectZone(dz.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 13 : 8.5}
                      fill={active ? '#f59e0b' : '#0f172a'}
                      fillOpacity={active ? 0.35 : 0.72}
                      stroke={active ? '#fbbf24' : '#cbd5e1'}
                      strokeWidth={active ? 2 : 1}
                    />
                    <circle cx={cx} cy={cy} r="3" fill={active ? '#fbbf24' : '#ffffff'} />
                    <text
                      x={cx}
                      y={cy - 10}
                      textAnchor="middle"
                      fontSize="7.6"
                      fontWeight="800"
                      fill={active ? '#fde68a' : '#f8fafc'}
                      stroke="#020617"
                      strokeWidth="0.45"
                      paintOrder="stroke"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
              <span>West Green Valleys · East Snow Himalayas</span>
              <span className="font-semibold text-amber-300">Plane Route: 1,400m</span>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Team Formation Mode (100 Players)
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 wide:grid-cols-3">
                  {MATCH_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMode(m.id)}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-extrabold transition ${
                        selectedMode === m.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {m.shortLabel}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{activeModeSpec.description}</p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Server / Offline Connection
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => onToggleOfflineMode(false)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold ${
                      !offlineMode && isOnline
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Online Match
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleOfflineMode(true)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold ${
                      offlineMode || !isOnline
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <WifiOff className="h-3.5 w-3.5" />
                    Offline Mountain Mode
                  </button>
                </div>
              </div>

              {!offlineMode && isOnline && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Squad / Match Room Code
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={roomCode}
                    onChange={(e) => onRoomCodeChange(e.target.value.toUpperCase())}
                    placeholder="HIMACHAL-1"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-amber-300 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Graphics Preset
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(['lite', 'balanced', 'hd'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => onQualityChange(tier)}
                      className={`rounded-lg border py-1.5 text-xs font-bold uppercase ${
                        quality === tier
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                      }`}
                    >
                      {tier === 'lite' ? 'Lite' : tier === 'balanced' ? 'Balanced' : 'HD Ultra'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onDeploy}
              className="w-full rounded-lg bg-amber-500 py-3 text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg hover:bg-amber-400"
            >
              Drop {activeModeSpec.shortLabel} ({selectedZone})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  user: PlayerProfile | null;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenAuth: () => void;
  onOpenCustomizeHud: () => void;
  onLogout: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  user,
  onUpdateSettings,
  onOpenAuth,
  onOpenCustomizeHud,
  onLogout,
  onClose,
}) => {
  const [tab, setTab] = useState<'graphics' | 'controls' | 'sensitivity' | 'audio' | 'account'>('graphics');

  if (!open) return null;

  const patch = (partial: Partial<GameSettings>) => {
    onUpdateSettings({ ...settings, ...partial });
  };

  return (
    <div className="hr-modal-backdrop z-50 bg-slate-950/85">
      <div className="hr-modal-panel flex max-h-[min(100%,680px)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 desktop:px-5 desktop:py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <Settings className="h-4 w-4 shrink-0 text-amber-400 desktop:h-5 desktop:w-5" />
            <h2 className="truncate text-xs font-extrabold uppercase tracking-wider wide:text-sm desktop:text-base">
              Game Settings & Controls
            </h2>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="hr-no-scrollbar flex shrink-0 flex-nowrap gap-1.5 overflow-x-auto border-b border-slate-800 px-3 py-1.5 desktop:flex-wrap desktop:px-5 desktop:py-2.5">
          {(
            [
              { id: 'graphics', label: 'Graphics' },
              { id: 'controls', label: 'Controls & Peek' },
              { id: 'sensitivity', label: 'Sensitivity' },
              { id: 'audio', label: 'Audio & Voice' },
              { id: 'account', label: 'Login & Account' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold uppercase desktop:px-3 desktop:py-1.5 desktop:text-xs ${
                tab === t.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="hr-scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-3 text-xs desktop:p-5">
          {tab === 'graphics' && (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 font-bold uppercase text-slate-400">Graphics Quality</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['lite', 'balanced', 'hd'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => patch({ quality: q })}
                      className={`rounded-lg border py-2.5 font-bold uppercase ${
                        settings.quality === q
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-bold uppercase text-slate-400">Frame Rate Limit</div>
                <div className="grid grid-cols-2 gap-2">
                  {([30, 60] as const).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => patch({ fpsCap: fps })}
                      className={`rounded-lg border py-2 font-bold ${
                        settings.fpsCap === fps
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {fps} FPS {fps === 60 ? '(Smooth)' : '(Battery Saver)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="font-bold text-white">Shimla & Manali Snowfall</div>
                  <div className="text-[11px] text-slate-400">Real-time snow particles in mountain zones</div>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ snowEnabled: !settings.snowEnabled })}
                  className={`rounded-md px-3 py-1.5 font-extrabold uppercase ${
                    settings.snowEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.snowEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="font-bold text-white">Real-Time Shadows</div>
                  <div className="text-[11px] text-slate-400">Dynamic pine tree & building shadows</div>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ shadowsEnabled: !settings.shadowsEnabled })}
                  className={`rounded-md px-3 py-1.5 font-extrabold uppercase ${
                    settings.shadowsEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.shadowsEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-3">
              {/* Separate Mobile vs Desktop Control Scheme */}
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 font-bold uppercase text-amber-300">
                  Control Mode (Desktop vs Mobile Separate)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'auto', label: 'Auto Detect', Icon: Gamepad2 },
                      { id: 'mobile', label: 'Mobile Touch', Icon: Smartphone },
                      { id: 'desktop', label: 'Desktop KB+M', Icon: Monitor },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => patch({ controlMode: id })}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 font-bold ${
                        settings.controlMode === id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-400">
                  Mobile Touch gives full-screen 360° touch look, custom finger buttons & crouch/prone. Desktop uses WASD + C (Crouch) + Z (Prone) + Q/E Peek + Mouse 360°.
                </div>
              </div>

              {/* BGMI 3-Finger / 4-Finger / 5-Finger Preset & Drag-Drop HUD Editor */}
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold uppercase text-sky-300">Mobile Finger Control Preset</span>
                  <span className="text-[10px] font-semibold uppercase text-slate-400">
                    Active: {settings.fingerPreset.replace('finger', ' Finger')}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['3finger', '4finger', '5finger'] as FingerPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        patch({
                          fingerPreset: preset,
                          mobileLayout: { ...MOBILE_PRESET_LAYOUTS[preset] },
                        })
                      }
                      className={`rounded-lg border py-2 font-extrabold uppercase ${
                        settings.fingerPreset === preset
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {preset === '3finger' ? '3 Finger' : preset === '4finger' ? '4 Finger' : '5 Finger'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCustomizeHud();
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400"
                >
                  <Move className="h-4 w-4" />
                  Customize Mobile Controls (Drag &amp; Drop Layout)
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="font-bold text-white">Peek &amp; Lean Angle (Q / E)</div>
                  <div className="text-[11px] text-slate-400">Lean left/right around house doors, trees &amp; boulders</div>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ peekEnabled: !settings.peekEnabled })}
                  className={`rounded-md px-3 py-1.5 font-extrabold uppercase ${
                    settings.peekEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.peekEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div>
                <div className="mb-1.5 font-bold uppercase text-slate-400">Peek Lean Mode</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['toggle', 'hold'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => patch({ peekMode: m })}
                      className={`rounded-lg border py-2 font-bold uppercase ${
                        settings.peekMode === m
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {m === 'toggle' ? 'Tap to Toggle' : 'Hold to Lean'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="font-bold text-white">Auto-Open House Doors</div>
                  <div className="text-[11px] text-slate-400">Automatically open Pahadi house doors when walking close</div>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ autoOpenDoors: !settings.autoOpenDoors })}
                  className={`rounded-md px-3 py-1.5 font-extrabold uppercase ${
                    settings.autoOpenDoors ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.autoOpenDoors ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="font-bold text-white">Auto-Loot Backpacks, Bags, Medkits &amp; Scopes</div>
                  <div className="text-[11px] text-slate-400">Pick up gear upgrades, grenades &amp; ammo automatically</div>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ autoLoot: !settings.autoLoot })}
                  className={`rounded-md px-3 py-1.5 font-extrabold uppercase ${
                    settings.autoLoot ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.autoLoot ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {tab === 'sensitivity' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold text-white">
                    <Sliders className="h-4 w-4 text-amber-400" />
                    Camera & Free Look Sensitivity
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {Math.round(settings.lookSensitivity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={settings.lookSensitivity}
                  onChange={(e) => patch({ lookSensitivity: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold text-white">
                    <Crosshair className="h-4 w-4 text-sky-400" />
                    Scope / 4x ADS Sensitivity
                  </span>
                  <span className="font-mono font-bold text-sky-300">
                    {Math.round(settings.scopeSensitivity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.6}
                  step={0.05}
                  value={settings.scopeSensitivity}
                  onChange={(e) => patch({ scopeSensitivity: Number(e.target.value) })}
                  className="w-full accent-sky-400"
                />
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold text-white">
                    <Volume2 className="h-4 w-4 text-amber-400" />
                    Master Audio & Voice Pack Volume
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {Math.round(settings.masterVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>

              <div>
                <div className="mb-1.5 font-bold uppercase text-slate-400">Default Voice Chat Channel</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => patch({ voiceChannel: 'team' })}
                    className={`rounded-lg border py-2.5 font-bold uppercase ${
                      settings.voiceChannel === 'team'
                        ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                        : 'border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    TEAM ONLY (Squadmates)
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ voiceChannel: 'all' })}
                    className={`rounded-lg border py-2.5 font-bold uppercase ${
                      settings.voiceChannel === 'all'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    ALL PLAYERS (Public Room)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="font-bold text-white">Mute Incoming Player Voice</div>
                  <div className="text-[11px] text-slate-400">Silence live mic streams from other players</div>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ voiceMuted: !settings.voiceMuted })}
                  className={`rounded-md px-3 py-1.5 font-extrabold uppercase ${
                    settings.voiceMuted ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {settings.voiceMuted ? 'Muted' : 'Listening'}
                </button>
              </div>
            </div>
          )}

          {tab === 'account' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Active Player Account
                </div>
                {user ? (
                  <div className="mt-2 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-black text-white">{user.name}</div>
                      <div className="text-xs text-sky-300">
                        Provider: {user.provider.toUpperCase()} · District: {user.district}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-amber-300">
                        Wins: {user.wins} · Kills: {user.kills} · Matches: {user.matches}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 text-slate-400">Not signed in yet (Guest plays free offline or online).</div>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
                >
                  <UserCheck className="h-4 w-4" />
                  Switch Account (Google / FB / Guest)
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      onClose();
                    }}
                    className="flex items-center justify-center gap-2 rounded-lg border border-rose-500/60 bg-rose-950/50 px-4 py-2.5 text-xs font-extrabold uppercase text-rose-300 hover:bg-rose-950"
                  >
                    <LogOut className="h-4 w-4" />
                    Log Out
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CustomizeControlsModalProps {
  open: boolean;
  fingerPreset: FingerPreset;
  layout: Record<MobileControlId, ControlLayoutItem>;
  onSave: (preset: FingerPreset, layout: Record<MobileControlId, ControlLayoutItem>) => void;
  onClose: () => void;
}

export const CustomizeControlsModal: React.FC<CustomizeControlsModalProps> = ({
  open,
  fingerPreset,
  layout,
  onSave,
  onClose,
}) => {
  const [preset, setPreset] = useState<FingerPreset>(fingerPreset);
  const [draft, setDraft] = useState<Record<MobileControlId, ControlLayoutItem>>(() => ({ ...layout }));
  const [selectedId, setSelectedId] = useState<MobileControlId>('fire_left');
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragIdRef = useRef<MobileControlId | null>(null);

  useEffect(() => {
    if (open) {
      setPreset(fingerPreset);
      setDraft({ ...layout });
    }
  }, [open, fingerPreset, layout]);

  if (!open) return null;

  const ringClass =
    preset === '3finger'
      ? 'border-emerald-400 text-emerald-200 bg-emerald-950/65'
      : preset === '4finger'
      ? 'border-cyan-400 text-cyan-100 bg-cyan-950/65'
      : 'border-amber-400 text-amber-100 bg-amber-950/65';

  const applyPreset = (p: FingerPreset) => {
    setPreset(p);
    setDraft({ ...MOBILE_PRESET_LAYOUTS[p] });
  };

  const resetCurrentPreset = () => {
    setDraft({ ...MOBILE_PRESET_LAYOUTS[preset] });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const id = dragIdRef.current;
    const area = canvasRef.current;
    if (!id || !area) return;
    const rect = area.getBoundingClientRect();
    const xPct = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
    setDraft((prev) => ({
      ...prev,
      [id]: { ...prev[id], xPct: Math.round(xPct * 10) / 10, yPct: Math.round(yPct * 10) / 10 },
    }));
  };

  const selectedItem = draft[selectedId];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b1318] text-slate-100 select-none">
      {/* Top BGMI Customize Toolbar */}
      <div className="hr-no-scrollbar flex shrink-0 flex-nowrap items-center justify-between gap-2 overflow-x-auto border-b border-slate-700 bg-slate-950 pb-2 pl-[max(0.75rem,var(--hr-safe-left))] pr-[max(0.75rem,var(--hr-safe-right))] pt-[max(0.5rem,var(--hr-safe-top))]">
        <div className="flex shrink-0 items-center gap-1.5">
          {(['3finger', '4finger', '5finger'] as FingerPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => applyPreset(p)}
              className={`shrink-0 whitespace-nowrap rounded border px-2 py-1 text-[10px] font-black uppercase desktop:px-2.5 desktop:text-[11px] ${
                preset === p
                  ? p === '3finger'
                    ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                    : p === '4finger'
                    ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                    : 'border-amber-400 bg-amber-400 text-slate-950'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {p === '3finger' ? '3 Finger' : p === '4finger' ? '4 Finger' : '5 Finger'}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs">
          <span className="whitespace-nowrap font-bold text-slate-300">
            {selectedItem.label} Size:
          </span>
          <input
            type="range"
            min={0.7}
            max={1.45}
            step={0.05}
            value={selectedItem.scale}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                [selectedId]: { ...prev[selectedId], scale: Number(e.target.value) },
              }))
            }
            className="w-20 accent-amber-400 desktop:w-24"
          />
          <span className="w-9 font-mono text-[11px] text-amber-300">
            {Math.round(selectedItem.scale * 100)}%
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 desktop:gap-2">
          <button
            type="button"
            onClick={resetCurrentPreset}
            className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded bg-sky-500 px-2.5 py-1 text-[11px] font-extrabold uppercase text-slate-950 hover:bg-sky-400 desktop:px-3 desktop:py-1.5 desktop:text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(preset, draft);
              onClose();
            }}
            className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded bg-amber-400 px-3 py-1 text-[11px] font-black uppercase text-slate-950 hover:bg-amber-300 desktop:px-3.5 desktop:py-1.5 desktop:text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
            aria-label="Close Layout Editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Drag-and-Drop Mobile Battlefield Canvas */}
      <div
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          dragIdRef.current = null;
        }}
        onPointerCancel={() => {
          dragIdRef.current = null;
        }}
        className="relative min-h-0 flex-1 touch-none overflow-hidden bg-gradient-to-b from-[#1a2c38] via-[#21362a] to-[#131d21]"
      >
        {/* Subtle Reference Grid & Minimap/Squad Mock Regions */}
        <div className="pointer-events-none absolute inset-0 opacity-20">
          <div className="h-full w-full bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:28px_28px]" />
        </div>
        <div className="pointer-events-none absolute right-3 top-3 h-16 w-16 rounded border border-slate-500/40 bg-slate-950/60 p-1 text-[7.5px] font-bold uppercase text-slate-400 desktop:h-20 desktop:w-20 desktop:text-[8px]">
          Minimap Area
        </div>
        <div className="pointer-events-none absolute left-3 top-3 h-12 w-28 rounded border border-slate-500/40 bg-slate-950/60 p-1.5 text-[7.5px] font-bold uppercase text-slate-400 desktop:h-14 desktop:w-32 desktop:text-[8px]">
          Squad Status
        </div>
        <div className="pointer-events-none absolute bottom-[max(0.5rem,var(--hr-safe-bottom))] left-1/2 max-w-[calc(100%-1.5rem)] -translate-x-1/2 truncate rounded border border-slate-600/50 bg-slate-950/75 px-3 py-1 text-[9.5px] font-semibold text-slate-300 desktop:text-[10px]">
          Drag any circle button to reposition · Select to adjust button scale · Press Save
        </div>

        {(Object.values(draft) as ControlLayoutItem[]).map((item) => {
          const isJoystick = item.id === 'joystick';
          const isSelected = selectedId === item.id;
          const basePx = isJoystick ? 82 : item.id === 'fire_left' || item.id === 'fire_right' || item.id === 'scope' ? 54 : 44;
          const sizePx = Math.round(basePx * item.scale);
          return (
            <div
              key={item.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                dragIdRef.current = item.id;
                setSelectedId(item.id);
              }}
              style={{
                left: `${item.xPct}%`,
                top: `${item.yPct}%`,
                width: `${sizePx}px`,
                height: `${sizePx}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute flex cursor-grab touch-none items-center justify-center rounded-full border-2 text-center font-extrabold uppercase tracking-tight shadow-lg active:cursor-grabbing ${ringClass} ${
                isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-950' : ''
              }`}
            >
              <span className="px-1 text-[9px] leading-tight">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface InGame3DMapModalProps {
  open: boolean;
  hud: HudSnapshot;
  onClose: () => void;
}

export const InGame3DMapModal: React.FC<InGame3DMapModalProps> = ({
  open,
  hud,
  onClose,
}) => {
  const [tiltDeg, setTiltDeg] = useState(34);
  const [yawDeg, setYawDeg] = useState(-10);
  const [zoom, setZoom] = useState(1);
  const [legendOpen, setLegendOpen] = useState(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth, window.innerHeight) > 500 : true
  );

  if (!open) return null;

  const toMap = (wx: number, wz: number) => ({
    x: ((wx + 280) / 560) * 300,
    y: ((wz + 280) / 560) * 300,
  });

  const playerP = toMap(hud.inPlane ? hud.planeX : hud.playerX, hud.inPlane ? hud.planeZ : hud.playerZ);
  const blueP = toMap(hud.zoneX, hud.zoneZ);
  const blueR = (hud.zoneRadius / 560) * 300;
  const whiteP = toMap(hud.nextZoneX, hud.nextZoneZ);
  const whiteR = (hud.nextZoneRadius / 560) * 300;
  const redP = toMap(hud.redZone.x, hud.redZone.z);
  const redR = (hud.redZone.radius / 560) * 300;
  const planeStart = toMap(hud.planeStartX, hud.planeStartZ);
  const planeEnd = toMap(hud.planeEndX, hud.planeEndZ);
  const planeNow = toMap(hud.planeX, hud.planeZ);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="hr-modal-backdrop z-50 bg-slate-950/88"
    >
      <div className="hr-modal-panel flex h-full max-h-[min(100%,680px)] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 desktop:px-4 desktop:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-amber-400 desktop:h-5 desktop:w-5" />
            <div className="min-w-0">
              <h2 className="truncate text-xs font-black uppercase tracking-wider wide:text-sm desktop:text-base">
                Himachal Pradesh · 3D Tactical Relief Map
              </h2>
              <div className="truncate text-[9.5px] font-bold uppercase text-slate-400 desktop:text-[10px]">
                Zone {hud.zoneStage}/4 · Alive {hud.aliveCount}/{hud.totalCount} · Sector: {hud.district}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 desktop:gap-2">
            <button
              type="button"
              onClick={() => setLegendOpen((v) => !v)}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[9.5px] font-extrabold uppercase text-amber-300 hover:border-amber-400 desktop:px-2.5 desktop:py-1.5 desktop:text-[10px]"
            >
              {legendOpen ? 'Hide Legend' : 'Show Legend'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-extrabold uppercase text-slate-200 hover:border-amber-400 hover:text-white desktop:px-3 desktop:py-1.5 desktop:text-xs"
            >
              Close
            </button>
          </div>
        </div>

        {/* Interactive 3D Map Viewport + Right-Side Zoom Slider */}
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden bg-[#0c1418] p-2 pr-12 desktop:p-4">
          <div className="absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-950/92 p-1 text-[10px] font-black shadow-xl desktop:right-3 desktop:gap-1.5 desktop:p-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.25) * 100) / 100))}
              className="flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-amber-300 hover:bg-slate-700 desktop:h-7 desktop:w-7"
              aria-label="Zoom In Map"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0.85}
              max={2.2}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-16 w-3 accent-amber-400 desktop:h-24"
              style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              aria-label="Map Zoom Slider"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.85, Math.round((z - 0.25) * 100) / 100))}
              className="flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-sky-300 hover:bg-slate-700 desktop:h-7 desktop:w-7"
              aria-label="Zoom Out Map"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] uppercase text-amber-300 hover:bg-amber-500/35"
            >
              AUTO
            </button>
          </div>

          <div
            className="flex h-full w-full items-center justify-center transition-transform duration-150"
            style={{
              transform: `perspective(850px) scale(${zoom}) rotateX(${tiltDeg}deg) rotateZ(${yawDeg}deg)`,
              transformStyle: 'preserve-3d',
            }}
          >
            <svg
              viewBox="0 0 300 300"
              className="aspect-square h-[min(100%,340px)] w-auto max-w-full rounded-xl border-2 border-slate-600/80 bg-[#121d19] shadow-[0_28px_48px_rgba(0,0,0,0.8)]"
            >
              <defs>
                <linearGradient id="hp3dMapGrad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1f6632" />
                  <stop offset="44%" stopColor="#4c7a38" />
                  <stop offset="70%" stopColor="#7f613c" />
                  <stop offset="88%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#f8fafc" />
                </linearGradient>
              </defs>
              {/* Relief Terrain Silhouette */}
              <path
                d="M 48 64 L 94 34 L 154 24 L 222 46 L 266 96 L 284 166 L 242 204 L 228 262 L 166 278 L 116 244 L 68 230 L 32 162 L 24 102 Z"
                fill="url(#hp3dMapGrad)"
                stroke="#94a3b8"
                strokeOpacity="0.6"
                strokeWidth="1.4"
              />
              {/* Himalayan Ridge Lines */}
              <path
                d="M 76 74 Q 140 55 215 92 M 64 128 Q 148 112 246 146 M 88 188 Q 160 176 225 224"
                fill="none"
                stroke="#0f172a"
                strokeOpacity="0.3"
                strokeWidth="1.2"
              />
              {/* Beas & Satluj Rivers */}
              <path
                d="M 86 24 Q 96 118 88 168 T 152 256 L 216 282"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="4"
                strokeOpacity="0.65"
              />
              <path
                d="M 278 134 Q 204 168 120 206 T 42 216"
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="2.8"
                strokeOpacity="0.55"
              />

              {/* Red Bombing Zone Circle */}
              {hud.redZone.active && (
                <g>
                  <circle
                    cx={redP.x}
                    cy={redP.y}
                    r={Math.max(8, redR)}
                    fill="rgba(239, 68, 68, 0.34)"
                    stroke="#ef4444"
                    strokeWidth="2.2"
                  />
                  <text
                    x={redP.x}
                    y={redP.y + 2}
                    textAnchor="middle"
                    fontSize="7"
                    fontWeight="900"
                    fill="#fecaca"
                    stroke="#020617"
                    strokeWidth="0.6"
                    paintOrder="stroke"
                  >
                    RED ZONE
                  </text>
                </g>
              )}

              {/* Blue Electric Zone Circle */}
              <circle
                cx={blueP.x}
                cy={blueP.y}
                r={Math.max(5, blueR)}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.2"
                strokeDasharray="6 4"
              />

              {/* Next White Safe Zone Circle */}
              <circle
                cx={whiteP.x}
                cy={whiteP.y}
                r={Math.max(4, whiteR)}
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
              />

              {/* Recall Towers */}
              {hud.recallWindowOpen &&
                hud.recallTowers?.map((t) => {
                  const tp = toMap(t.x, t.z);
                  return (
                    <g key={t.id}>
                      <polygon
                        points={`${tp.x},${tp.y - 6} ${tp.x + 5.5},${tp.y} ${tp.x},${tp.y + 6} ${tp.x - 5.5},${tp.y}`}
                        fill={t.ready ? '#38bdf8' : '#f59e0b'}
                        stroke="#020617"
                        strokeWidth="1.2"
                      />
                      <text
                        x={tp.x}
                        y={tp.y + 12}
                        textAnchor="middle"
                        fontSize="6"
                        fontWeight="900"
                        fill={t.ready ? '#bae6fd' : '#fde68a'}
                        stroke="#020617"
                        strokeWidth="0.8"
                        paintOrder="stroke"
                      >
                        {t.ready ? 'RECALL' : `${t.cooldownSec}s`}
                      </text>
                    </g>
                  );
                })}

              {/* C-130 Cargo Plane Route */}
              {hud.matchPhase === 'plane' && hud.planeProgress < 1 && (
                <>
                  <line
                    x1={planeStart.x}
                    y1={planeStart.y}
                    x2={planeEnd.x}
                    y2={planeEnd.y}
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <circle cx={planeNow.x} cy={planeNow.y} r="5.5" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.2" />
                </>
              )}

              {/* 13 Himachal Districts */}
              {HIMACHAL_DROP_ZONES.map((dz) => {
                const p = toMap(dz.x, dz.z);
                return (
                  <g key={dz.id}>
                    <circle cx={p.x} cy={p.y} r="2.8" fill="#fde68a" stroke="#020617" strokeWidth="0.8" />
                    <text
                      x={p.x}
                      y={p.y - 5}
                      textAnchor="middle"
                      fontSize="7"
                      fontWeight="800"
                      fill="#f8fafc"
                      stroke="#020617"
                      strokeWidth="0.55"
                      paintOrder="stroke"
                    >
                      {dz.id === 'LahaulSpiti' ? 'Lahaul-Spiti' : dz.id}
                    </text>
                  </g>
                );
              })}

              {/* Air Drop Crates */}
              {hud.airdrops
                .filter((d) => !d.looted)
                .map((d) => {
                  const dp = toMap(d.x, d.z);
                  return (
                    <g key={d.id}>
                      <rect
                        x={dp.x - 4.5}
                        y={dp.y - 4.5}
                        width="9"
                        height="9"
                        rx="1.2"
                        fill="#ef4444"
                        stroke="#38bdf8"
                        strokeWidth="1.4"
                      />
                      <text
                        x={dp.x}
                        y={dp.y + 11}
                        textAnchor="middle"
                        fontSize="6"
                        fontWeight="900"
                        fill="#fde047"
                        stroke="#020617"
                        strokeWidth="0.5"
                        paintOrder="stroke"
                      >
                        DROP
                      </text>
                    </g>
                  );
                })}

              {/* Nearby Footprints */}
              {hud.nearbyFootprints.map((fp, idx) => {
                const fpp = toMap(fp.x, fp.z);
                return (
                  <circle
                    key={`m_fp_${idx}`}
                    cx={fpp.x}
                    cy={fpp.y}
                    r="4.2"
                    fill="#f97316"
                    fillOpacity="0.85"
                    stroke="#fed7aa"
                    strokeWidth="0.9"
                  />
                );
              })}

              {/* Squadmates (Numbered 1-4 Circles) */}
              {hud.actorsForMinimap
                .filter((a) => a.alive && a.isTeammate)
                .map((a, idx) => {
                  const p = toMap(a.x, a.z);
                  const num = a.squadNumber ?? idx + 2;
                  const fillCol = a.knocked
                    ? '#f43f5e'
                    : num === 2
                    ? '#38bdf8'
                    : num === 3
                    ? '#34d399'
                    : '#c084fc';
                  return (
                    <g key={`mate_${idx}`}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="5.5"
                        fill={fillCol}
                        stroke="#ffffff"
                        strokeWidth="1"
                      />
                      <text
                        x={p.x}
                        y={p.y + 2}
                        textAnchor="middle"
                        fontSize="6.5"
                        fontWeight="900"
                        fill="#020617"
                      >
                        {num}
                      </text>
                    </g>
                  );
                })}

              {/* Local Player Arrow + Squad #1 */}
              <g transform={`translate(${playerP.x}, ${playerP.y}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}>
                <polygon points="0,-8 6,6 0,3 -6,6" fill="#facc15" stroke="#020617" strokeWidth="1" />
              </g>
            </svg>
          </div>
        </div>

        {/* 3D Tilt / Rotate Controls & Collapsible Legend */}
        <div className="flex shrink-0 flex-col gap-1.5 border-t border-slate-800 bg-slate-950/90 px-3 py-1.5 text-[11px] desktop:flex-row desktop:flex-wrap desktop:items-center desktop:justify-between desktop:gap-3 desktop:px-4 desktop:py-3 desktop:text-xs">
          <div className="hr-no-scrollbar flex flex-nowrap items-center gap-2.5 overflow-x-auto desktop:gap-3">
            <label className="flex shrink-0 whitespace-nowrap items-center gap-1.5 font-bold text-slate-300 desktop:gap-2">
              <span>3D Tilt:</span>
              <input
                type="range"
                min={0}
                max={55}
                value={tiltDeg}
                onChange={(e) => setTiltDeg(Number(e.target.value))}
                className="w-20 accent-amber-400 desktop:w-24"
              />
            </label>
            <label className="flex shrink-0 whitespace-nowrap items-center gap-1.5 font-bold text-slate-300 desktop:gap-2">
              <span>Rotate:</span>
              <input
                type="range"
                min={-45}
                max={45}
                value={yawDeg}
                onChange={(e) => setYawDeg(Number(e.target.value))}
                className="w-20 accent-sky-400 desktop:w-24"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setTiltDeg(34);
                setYawDeg(-10);
                setZoom(1);
              }}
              className="shrink-0 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300 hover:border-amber-400 desktop:px-2.5 desktop:py-1 desktop:text-[11px]"
            >
              Reset 3D
            </button>
          </div>

          {legendOpen && (
            <div className="flex flex-wrap items-center gap-2 text-[9.5px] font-bold uppercase desktop:gap-3 desktop:text-[10px]">
              <span className="flex items-center gap-1 text-sky-300">
                <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-dashed border-sky-400" />
                Blue Zone
              </span>
              <span className="flex items-center gap-1 text-white">
                <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-white" />
                Safe White Zone
              </span>
              <span className="flex items-center gap-1 text-red-400">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500/70" />
                Red Zone
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <span className="inline-block h-2.5 w-2.5 border border-sky-400 bg-red-500" />
                Air Drop
              </span>
              <span className="flex items-center gap-1 text-orange-400">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-orange-500" />
                Footprints
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

