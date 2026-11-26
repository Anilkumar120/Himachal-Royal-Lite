import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crosshair,
  Globe,
  LogOut,
  MapPin,
  Settings,
  Sliders,
  Sparkles,
  Trophy,
  Upload,
  UserCheck,
  Users,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ALL_WEAPON_IDS,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  HIMACHAL_DROP_ZONES,
  MATCH_MODES,
  WEAPON_SPECS,
  type CreatureId,
  type GameSettings,
  type HimachalDistrict,
  type LeaderboardEntry,
  type MatchModeId,
  type PlayerProfile,
  type QualityTier,
  type WeaponId,
} from '../shared/types.ts';

interface AuthProvidersStatus {
  googleConfigured: boolean;
  facebookConfigured: boolean;
  googleCallbackUrl: string;
  facebookCallbackUrl: string;
}

interface AuthModalProps {
  open: boolean;
  providers: AuthProvidersStatus | null;
  onClose: () => void;
  onGuestLogin: (name: string, district: HimachalDistrict) => Promise<void>;
  onOAuthLogin: (provider: 'google' | 'facebook', district: HimachalDistrict) => Promise<void>;
  authError: string | null;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  providers,
  onClose,
  onGuestLogin,
  onOAuthLogin,
  authError,
}) => {
  const [name, setName] = useState('PahadiScout');
  const [district, setDistrict] = useState<HimachalDistrict>('Shimla');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submitGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onGuestLogin(name, district);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-extrabold uppercase tracking-wider">Free Player Sign-In</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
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

          {authError && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/50 p-2.5 text-xs text-amber-200">
              {authError}
              {providers && (
                <div className="mt-1.5 space-y-0.5 font-mono text-[10px] text-slate-300">
                  <div>Google Callback: {providers.googleCallbackUrl}</div>
                  <div>Facebook Callback: {providers.facebookCallbackUrl}</div>
                </div>
              )}
            </div>
          )}

          <div className="relative py-2">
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
                Callsign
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
              className="w-full rounded-lg bg-amber-500 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              {busy ? 'Entering Lobby...' : 'Play Free as Guest'}
            </button>
          </form>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[84vh] w-full max-w-2xl flex-col rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-extrabold uppercase tracking-wider">
              Himachal Regional Leaderboard
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 px-5 py-2.5">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFilterChange(f)}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                activeFilter === f
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {f === 'All' ? 'All Himachal' : f}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No matches recorded for this region yet. Drop into Himachal to claim Rank #1!
            </div>
          ) : (
            <table className="w-full text-left text-xs">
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
                {entries.map((e, idx) => (
                  <tr key={e.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                    <td className="py-2.5 pr-2 font-mono font-bold text-amber-400">#{idx + 1}</td>
                    <td className="py-2.5 font-semibold text-white">{e.name}</td>
                    <td className="py-2.5 text-sky-300">{e.district}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-emerald-400">{e.wins}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{e.kills}</td>
                    <td className="py-2.5 text-right font-mono font-bold tabular-nums text-amber-300">
                      {e.score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

interface ArmoryModalProps {
  open: boolean;
  user: PlayerProfile | null;
  selectedCreature: CreatureId;
  selectedSkin: string;
  selectedWeapon: WeaponId;
  faceDataUrl?: string;
  onClose: () => void;
  onSelectCreature: (c: CreatureId) => void;
  onSelectSkin: (s: string) => void;
  onSelectWeapon: (w: WeaponId) => void;
  onUpdateFace: (dataUrl?: string) => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  open,
  selectedCreature,
  selectedSkin,
  selectedWeapon,
  faceDataUrl,
  onClose,
  onSelectCreature,
  onSelectSkin,
  onSelectWeapon,
  onUpdateFace,
}) => {
  const [tab, setTab] = useState<'creature' | 'guns' | 'face'>('creature');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  if (!open) return null;

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const handleClose = () => {
    stopCamera();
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-extrabold uppercase tracking-wider">
              Free Armory: Creature, All Guns & Real Face
            </h2>
          </div>
          <button type="button" onClick={handleClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-2 border-b border-slate-800 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('creature')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase ${
              tab === 'creature' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            1. Creature & Outfit (Free)
          </button>
          <button
            type="button"
            onClick={() => setTab('guns')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase ${
              tab === 'guns' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            2. All 8 Mobile Guns (Free)
          </button>
          <button
            type="button"
            onClick={() => setTab('face')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase ${
              tab === 'face' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            3. Add Your Real Face
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'creature' && (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Choose Creature Archetype
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {CREATURE_CATALOG.map((c) => {
                    const active = selectedCreature === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectCreature(c.id)}
                        className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/15'
                            : 'border-slate-700 bg-slate-950/80 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="h-2.5 w-8 rounded-sm" style={{ backgroundColor: c.cssAccent }} />
                          {active && (
                            <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-400">
                              <Check className="h-3 w-3" /> Selected
                            </span>
                          )}
                        </div>
                        <div className="mt-2 text-sm font-bold text-white">{c.name}</div>
                        <div className="mt-0.5 text-xs text-slate-400">{c.tagline}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Armor & Kullu Cap Skins (100% Free)
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {COSMETIC_CATALOG.map((skin) => {
                    const active = selectedSkin === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => onSelectSkin(skin.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/15'
                            : 'border-slate-700 bg-slate-950/80 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="h-2 w-6 rounded" style={{ backgroundColor: skin.accentHex }} />
                          <span className="text-[10px] font-bold uppercase text-amber-300">FREE</span>
                        </div>
                        <div className="mt-1.5 text-xs font-bold text-white">{skin.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'guns' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ALL_WEAPON_IDS.map((wId) => {
                const spec = WEAPON_SPECS[wId];
                const active = selectedWeapon === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => onSelectWeapon(wId)}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-slate-700 bg-slate-950/80 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                        <Crosshair className="h-4 w-4 text-amber-400" />
                        {spec.slot}. {spec.name}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                        {spec.category}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-4 font-mono text-[11px] text-slate-300">
                      <span>DMG: {spec.damage}{spec.pellets ? `x${spec.pellets}` : ''}</span>
                      <span>MAG: {spec.magSize}</span>
                      <span>RNG: {spec.range}m</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'face' && (
            <div className="flex flex-col items-center gap-4 text-center">
              <p className="max-w-md text-xs leading-relaxed text-slate-300">
                Put your real face directly onto your 3D Himachal operator! Take a quick selfie or upload any photo from your phone/computer.
              </p>

              <div className="flex h-36 w-36 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-slate-950">
                {faceDataUrl ? (
                  <img src={faceDataUrl} alt="Player Face" className="h-full w-full object-cover" />
                ) : (
                  <span className="px-3 text-xs text-slate-500">Default Soldier Face</span>
                )}
              </div>

              {cameraOpen && (
                <div className="flex flex-col items-center gap-2">
                  <video ref={videoRef} playsInline muted className="h-44 w-44 rounded-xl border border-slate-600 object-cover" />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={captureSelfie}
                      className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold uppercase text-slate-950 hover:bg-emerald-400"
                    >
                      Capture Selfie
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold uppercase text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {camError && <p className="text-xs text-amber-300">{camError}</p>}

              <div className="flex flex-wrap items-center justify-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-400">
                  <Upload className="h-4 w-4" />
                  Upload Face Photo
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>

                {!cameraOpen && (
                  <button
                    type="button"
                    onClick={startSelfieCamera}
                    className="flex items-center gap-2 rounded-lg border border-sky-500 bg-sky-950/60 px-4 py-2.5 text-xs font-extrabold uppercase text-sky-300 hover:bg-sky-900"
                  >
                    <Camera className="h-4 w-4" />
                    Take Live Selfie
                  </button>
                )}

                {faceDataUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateFace(undefined)}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold uppercase text-slate-300 hover:bg-slate-700"
                  >
                    Reset Face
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-extrabold uppercase tracking-wider">
              Himachal 10-Min 4-Zone Match & Squad Mode
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-700 bg-[#14221e] p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-300">
              <span>Select Parachute Drop Zone</span>
              <span className="text-amber-400">{selectedZone}</span>
            </div>
            <svg viewBox="0 0 280 280" className="w-full rounded-lg border border-slate-700/80 bg-[#1a2e26]">
              <path
                d="M 85 10 Q 95 110 85 160 T 145 250 L 210 275"
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="5"
                strokeOpacity="0.45"
              />
              <line
                x1="20"
                y1="240"
                x2="260"
                y2="35"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                strokeOpacity="0.6"
              />
              {HIMACHAL_DROP_ZONES.map((dz) => {
                const cx = ((dz.x + 250) / 500) * 280;
                const cy = ((dz.z + 250) / 500) * 280;
                const active = selectedZone === dz.id;
                return (
                  <g
                    key={dz.id}
                    onClick={() => onSelectZone(dz.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 16 : 11}
                      fill={active ? '#f59e0b' : '#1e293b'}
                      fillOpacity={active ? 0.32 : 0.75}
                      stroke={active ? '#fbbf24' : '#94a3b8'}
                      strokeWidth={active ? 2 : 1.2}
                    />
                    <circle cx={cx} cy={cy} r="3.5" fill={active ? '#fbbf24' : '#e2e8f0'} />
                    <text
                      x={cx}
                      y={cy - 14}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill={active ? '#fde68a' : '#e2e8f0'}
                    >
                      {dz.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Team Formation Mode (100 Players)
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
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
  onLogout: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  user,
  onUpdateSettings,
  onOpenAuth,
  onLogout,
  onClose,
}) => {
  const [tab, setTab] = useState<'graphics' | 'controls' | 'sensitivity' | 'audio' | 'account'>('graphics');

  if (!open) return null;

  const patch = (partial: Partial<GameSettings>) => {
    onUpdateSettings({ ...settings, ...partial });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-extrabold uppercase tracking-wider">
              Game Settings & Controls
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 px-5 py-2.5">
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
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase ${
                tab === t.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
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
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div>
                  <div className="font-bold text-white">Peek & Lean Angle (Q / E)</div>
                  <div className="text-[11px] text-slate-400">Lean left/right around house doors, trees & boulders</div>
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
                  <div className="font-bold text-white">Auto-Loot Backpacks, Bags, Medkits & Scopes</div>
                  <div className="text-[11px] text-slate-400">Pick up gear upgrades, grenades & ammo automatically</div>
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
