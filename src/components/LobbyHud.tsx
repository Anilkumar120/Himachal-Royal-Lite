import React, { useRef, useState } from 'react';
import {
  ChevronRight,
  Coins,
  Crown,
  Gamepad2,
  MapPin,
  MessageSquare,
  Package,
  RefreshCw,
  Settings,
  Shield,
  ShoppingBag,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { HimachalCrest } from './HimachalCrest.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import {
  GAME_MODE_VARIANTS,
  getMatchTierForLevel,
  MATCH_MODES,
  PET_CATALOG,
  type GameModeVariant,
  type GameSettings,
  type HimachalDistrict,
  type MatchModeId,
  type PetId,
  type PlayerProfile,
} from '../shared/types.ts';

interface LobbyHudProps {
  user: PlayerProfile | null;
  settings: GameSettings;
  selectedModeVariant: GameModeVariant;
  selectedMode: MatchModeId;
  selectedZone: HimachalDistrict;
  selectedPet: PetId;
  offlineMode: boolean;
  roomCode: string;
  isOnline: boolean;
  onRotateLobby: (deltaX: number) => void;
  onDeploy: () => void;
  onOpenAuth: () => void;
  onOpenModeSelect: () => void;
  onOpenSquadSearch: () => void;
  onOpenArmory: () => void;
  onOpenShop: () => void;
  onOpenLeaderboard: () => void;
  onOpenCommunity: () => void;
  onOpenCustomizeHud: () => void;
  onOpenSettings: () => void;
}

export const LobbyHud: React.FC<LobbyHudProps> = ({
  user,
  settings,
  selectedModeVariant,
  selectedMode,
  selectedZone,
  selectedPet,
  offlineMode,
  roomCode,
  isOnline,
  onRotateLobby,
  onDeploy,
  onOpenAuth,
  onOpenModeSelect,
  onOpenSquadSearch,
  onOpenArmory,
  onOpenShop,
  onOpenLeaderboard,
  onOpenCommunity,
  onOpenCustomizeHud,
  onOpenSettings,
}) => {
  const dragPointerRef = useRef<number | null>(null);
  const lastXRef = useRef<number>(0);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  const activeVariant =
    GAME_MODE_VARIANTS.find((v) => v.id === selectedModeVariant) ?? GAME_MODE_VARIANTS[0];
  const activeMode = MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[0];
  const teamSize = selectedModeVariant === 'classic' ? activeMode.playerTeamSize : 4;
  const level = user?.level ?? 1;
  const tier = getMatchTierForLevel(level);
  const activePetSpec = PET_CATALOG.find((p) => p.id === selectedPet);

  const handleCheckUpdate = async () => {
    setUpdateMsg('Checking...');
    try {
      const fn = (window as unknown as { __himachalCheckUpdate?: () => Promise<boolean> })
        .__himachalCheckUpdate;
      const found = fn ? await fn() : false;
      setUpdateMsg(found ? 'Update Ready!' : 'v1.5.0');
    } catch {
      setUpdateMsg('Offline');
    }
    setTimeout(() => setUpdateMsg(null), 2600);
  };

  const rightMenuItems = [
    { id: 'shop', label: 'SHOP', onClick: onOpenShop, icon: ShoppingBag },
    { id: 'inventory', label: 'INVENTORY', onClick: onOpenArmory, icon: Package },
    { id: 'rank', label: 'RANK', onClick: onOpenLeaderboard, icon: Trophy },
    { id: 'hud', label: 'CUSTOM HUD', onClick: onOpenCustomizeHud, icon: Gamepad2 },
    { id: 'missions', label: 'MISSIONS', onClick: onOpenCommunity, icon: Shield },
    { id: 'crew', label: 'CREW', onClick: onOpenSquadSearch, icon: Users },
  ] as const;

  return (
    <div className="hr-safe-pad pointer-events-none fixed inset-0 z-10 flex h-dvh w-screen flex-col justify-between overflow-hidden p-2 text-slate-100 select-none sm:p-3.5">
      {/* Unobstructed Center 360° Drag Surface to Rotate 3D Character & Pet */}
      <div
        onPointerDown={(e) => {
          dragPointerRef.current = e.pointerId;
          lastXRef.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (dragPointerRef.current !== e.pointerId) return;
          const dx = e.clientX - lastXRef.current;
          lastXRef.current = e.clientX;
          onRotateLobby(dx);
        }}
        onPointerUp={(e) => {
          if (dragPointerRef.current === e.pointerId) dragPointerRef.current = null;
        }}
        onPointerCancel={() => {
          dragPointerRef.current = null;
        }}
        className="pointer-events-auto fixed inset-x-0 top-16 bottom-20 z-0 cursor-grab touch-none bg-transparent active:cursor-grabbing"
        aria-label="Drag to rotate 3D operator and pet"
      />

      {/* TOP BAR */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Top-Left: Player Profile Card + HimachalCrest + Squad 1-4 Slots */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-2 rounded-md border border-amber-400/55 bg-slate-950/90 px-2 py-1 text-left shadow-lg hover:border-amber-300"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-amber-400/70 bg-gradient-to-b from-slate-800 to-slate-950 font-mono text-sm font-black text-amber-400">
                {level}
              </div>
              <HimachalCrest size="sm" className="hidden h-9 w-16 sm:block" />
              <div className="min-w-0 leading-tight">
                <div className="max-w-[120px] truncate text-xs font-extrabold text-white">
                  {user?.name ?? 'Guest Warrior'}
                </div>
                <div className="text-[10px] font-bold text-amber-300/90">
                  {user?.district ?? selectedZone} · {tier.name}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenSquadSearch}
              className="flex h-11 items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2.5 text-[10px] font-extrabold uppercase text-emerald-300 shadow-lg hover:border-emerald-400"
              title="Search Players by ID & Send Squad Invites"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add / ID</span>
            </button>
          </div>

          {/* Squad 1-4 Slots Strip */}
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4].map((slotNum) => {
              const isSelf = slotNum === 1;
              const isSlotActive = slotNum <= teamSize;
              const numColor =
                slotNum === 1
                  ? 'bg-amber-400 text-slate-950'
                  : slotNum === 2
                  ? 'bg-sky-400 text-slate-950'
                  : slotNum === 3
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-purple-400 text-slate-950';
              return (
                <button
                  key={slotNum}
                  type="button"
                  onClick={isSelf ? onOpenAuth : onOpenSquadSearch}
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                    isSelf
                      ? 'border-amber-400/70 bg-slate-950/90 text-white'
                      : isSlotActive
                      ? 'border-slate-700 bg-slate-950/85 text-slate-300 hover:border-sky-400'
                      : 'border-slate-800/80 bg-slate-950/45 text-slate-600'
                  }`}
                >
                  <span
                    className={`flex h-3.5 w-3.5 items-center justify-center rounded-sm text-[9px] font-black ${
                      isSlotActive ? numColor : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {slotNum}
                  </span>
                  <span className="hidden max-w-[60px] truncate sm:inline">
                    {isSelf
                      ? user?.name ?? 'You'
                      : isSlotActive
                      ? offlineMode || !isOnline
                        ? 'Bot'
                        : '+ Invite'
                      : 'Off'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Top-Right: Currency (Coins + RP) & Utility Icons */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={onOpenShop}
            className="flex items-center gap-1.5 rounded-md border border-amber-400/60 bg-slate-950/90 px-2.5 py-1.5 text-xs font-black text-amber-300 shadow hover:bg-slate-900"
          >
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono tabular-nums">{user?.coins ?? 0}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-[10px] font-black uppercase text-amber-300 shadow hover:bg-amber-500/30"
          >
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">RP &amp; Spin</span>
          </button>

          <button
            type="button"
            onClick={handleCheckUpdate}
            className="hidden items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2 py-1.5 text-[10px] font-bold uppercase text-sky-300 hover:border-sky-400 sm:flex"
            title="Check In-App Update"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{updateMsg ?? 'Update'}</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-950/90 text-slate-200 hover:border-amber-400"
            aria-label="Open Settings"
          >
            <Settings className="h-4 w-4 text-amber-400" />
          </button>
        </div>
      </div>

      {/* MIDDLE ROW: Open 3D Hero Center + Right Vertical Navigation Rail (Matches Reference Lobby) */}
      <div className="relative z-10 my-auto flex items-center justify-end">
        <nav
          aria-label="Lobby Quick Menu"
          className="pointer-events-auto flex w-28 flex-col gap-1 sm:w-36"
        >
          {rightMenuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="font-display group flex items-center justify-between rounded border border-slate-700/80 bg-slate-950/88 px-3 py-1.5 text-right text-sm font-bold uppercase tracking-[0.14em] text-slate-100 shadow-lg transition hover:border-amber-400 hover:bg-amber-500/20 hover:text-amber-300 sm:py-2 sm:text-base"
              >
                <Icon className="h-3.5 w-3.5 text-slate-400 transition group-hover:text-amber-400" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* BOTTOM BAR: Left Chat/Squad Strip & Right START + Map Mode Selector (Matches Reference Lobby) */}
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-2">
        {/* Bottom-Left: Chat / Comms & Companion Info */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSquadSearch}
            className="flex items-center gap-2 rounded-md border border-slate-700/90 bg-slate-950/90 px-3 py-2 text-xs font-bold text-slate-200 shadow-lg hover:border-amber-400"
          >
            <MessageSquare className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider">Squad Chat / ID</span>
            {user?.id && (
              <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300 sm:inline">
                {user.id.slice(0, 10)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenArmory}
            className="hidden items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-950/85 px-2.5 py-2 text-[10px] font-bold uppercase text-slate-300 hover:border-amber-400 sm:flex"
          >
            <span>
              {activePetSpec ? `Pet: ${activePetSpec.name}` : 'Drag Center to Rotate 360°'}
            </span>
          </button>
        </div>

        {/* Bottom-Right: Bold Yellow START CTA + Battle Royale Map Selector directly below */}
        <div className="pointer-events-auto flex w-44 flex-col gap-1 sm:w-52">
          <button
            type="button"
            onClick={onDeploy}
            className="font-display w-full rounded-md border-2 border-amber-200 bg-[#f5b922] py-2 text-2xl font-extrabold uppercase tracking-[0.22em] text-slate-950 shadow-[0_8px_28px_rgba(245,185,34,0.45)] transition hover:bg-amber-300 active:scale-95 sm:py-2.5 sm:text-3xl"
          >
            START
          </button>

          <button
            type="button"
            onClick={onOpenModeSelect}
            className="flex items-center justify-between gap-1.5 rounded-md border border-slate-600/90 bg-slate-950/94 px-2.5 py-1.5 text-left shadow-lg transition hover:border-amber-400"
          >
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1 truncate text-[10px] font-extrabold uppercase text-amber-300">
                <MapPin className="h-3 w-3 shrink-0 text-amber-400" />
                <span>
                  {selectedModeVariant === 'classic'
                    ? `BR · ${activeMode.shortLabel} (${selectedZone === 'LahaulSpiti' ? 'Spiti' : selectedZone})`
                    : activeVariant.shortLabel}
                </span>
              </div>
              <div className="truncate text-[9px] font-semibold text-slate-400">
                {settings.hudExtras.viewPerspective.toUpperCase()} ·{' '}
                {offlineMode || !isOnline ? 'Offline Bots' : `Online · ${roomCode}`}
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>
        </div>
      </div>
    </div>
  );
};
