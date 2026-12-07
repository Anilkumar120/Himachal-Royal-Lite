import React, { useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronRight,
  Coins,
  Crown,
  Gamepad2,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Package,
  Palette,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { type LobbyCameraFocus } from '../game/GameEngine.ts';
import { HimachalCrest } from './HimachalCrest.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { useFullscreenStatus } from '../utils/fullscreen.ts';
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
import mapHimachalClassic from '../assets/images/map_himachal_classic_1796619411878.jpg';
import mapKangraWarehouse from '../assets/images/map_kangra_warehouse_1796619411264.jpg';
import mapShimlaHangar from '../assets/images/map_shimla_hangar_1796619411965.jpg';
import mapSujanpurRuins from '../assets/images/map_sujanpur_ruins_1796619411831.jpg';
import mapSolangTraining from '../assets/images/map_solang_training_1796619412322.jpg';

const LOBBY_MAP_THUMBS: Record<GameModeVariant, string> = {
  classic: mapHimachalClassic,
  tdm_warehouse: mapKangraWarehouse,
  tdm_hangar: mapShimlaHangar,
  tdm_ruins: mapSujanpurRuins,
  training: mapSolangTraining,
};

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
  activeLobbyFocus: LobbyCameraFocus;
  isRotatedPortrait?: boolean;
  onSelectLobbyFocus: (focus: LobbyCameraFocus) => void;
  onRotateLobby: (deltaX: number) => void;
  onLobbyTap: (clientX: number, clientY: number) => void;
  onLobbyHover?: (clientX: number, clientY: number) => 'none' | 'hero' | 'pet';
  onLobbyParallax?: (normX: number, normY: number) => void;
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
  activeLobbyFocus,
  isRotatedPortrait = false,
  onSelectLobbyFocus,
  onRotateLobby,
  onLobbyTap,
  onLobbyHover,
  onLobbyParallax,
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
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const downPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoverTarget, setHoverTarget] = useState<'none' | 'hero' | 'pet'>('none');
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreenStatus();

  const activeVariant =
    GAME_MODE_VARIANTS.find((v) => v.id === selectedModeVariant) ?? GAME_MODE_VARIANTS[0];
  const activeMode = MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[0];
  const activeMapThumb = LOBBY_MAP_THUMBS[selectedModeVariant] ?? mapHimachalClassic;
  const teamSize = selectedModeVariant === 'classic' ? activeMode.playerTeamSize : 4;
  const level = user?.level ?? 1;
  const tier = getMatchTierForLevel(level);
  const activePetSpec = PET_CATALOG.find((p) => p.id === selectedPet);
  const rpTier = Math.min(100, Math.max(1, user?.level ?? 1));
  const rpPoints = rpTier * 100 + ((user?.xp ?? 0) % 100);

  const handleCheckUpdate = async () => {
    setUpdateMsg('Sync...');
    try {
      const fn = (window as unknown as { __himachalCheckUpdate?: () => Promise<boolean> })
        .__himachalCheckUpdate;
      const found = fn ? await fn() : false;
      setUpdateMsg(found ? 'New!' : 'v1.5');
    } catch {
      setUpdateMsg('v1.5');
    }
    setTimeout(() => setUpdateMsg(null), 2600);
  };

  const bottomMenuItems = [
    { id: 'theme', label: 'THEME', onClick: onOpenArmory, icon: Palette },
    { id: 'season', label: 'SEASON', onClick: onOpenLeaderboard, icon: Trophy },
    { id: 'workshop', label: 'WORKSHOP', onClick: onOpenShop, icon: Sparkles },
    { id: 'crew', label: 'CREW', onClick: onOpenSquadSearch, icon: Users },
    { id: 'inventory', label: 'INVENTORY', onClick: onOpenArmory, icon: Package },
    { id: 'hud', label: 'CUSTOM HUD', onClick: onOpenCustomizeHud, icon: Gamepad2 },
  ] as const;

  return (
    <div className="hr-safe-pad pointer-events-none fixed inset-0 z-10 flex h-full w-full flex-col justify-between overflow-hidden p-2 text-slate-100 select-none sm:p-3">
      {/* Unobstructed Center 360° Drag & Tap Surface to Rotate / Interact with 3D Hero & Pet */}
      <div
        onPointerDown={(e) => {
          dragPointerRef.current = e.pointerId;
          lastPosRef.current = { x: e.clientX, y: e.clientY };
          downPosRef.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const normX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
          const normY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
          if (e.pointerType !== 'touch' || dragPointerRef.current === e.pointerId) {
            onLobbyParallax?.(isRotatedPortrait ? normY : normX, isRotatedPortrait ? -normX : normY);
          }
          if (dragPointerRef.current === e.pointerId) {
            const rawDx = e.clientX - lastPosRef.current.x;
            const rawDy = e.clientY - lastPosRef.current.y;
            lastPosRef.current = { x: e.clientX, y: e.clientY };
            onRotateLobby(isRotatedPortrait ? rawDy : rawDx);
            return;
          }
          if (onLobbyHover && e.pointerType !== 'touch') {
            const hit = onLobbyHover(e.clientX, e.clientY);
            if (hit !== hoverTarget) setHoverTarget(hit);
          }
        }}
        onPointerUp={(e) => {
          if (dragPointerRef.current === e.pointerId) {
            dragPointerRef.current = null;
            const movedDist = Math.hypot(
              e.clientX - downPosRef.current.x,
              e.clientY - downPosRef.current.y
            );
            if (movedDist < 6) {
              onLobbyTap(e.clientX, e.clientY);
            }
          }
        }}
        onPointerCancel={() => {
          dragPointerRef.current = null;
        }}
        onPointerLeave={() => {
          if (hoverTarget !== 'none') setHoverTarget('none');
          onLobbyParallax?.(0, 0);
        }}
        className={`pointer-events-auto fixed inset-x-0 top-14 bottom-16 z-0 touch-none bg-transparent ${
          hoverTarget !== 'none' ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
        aria-label="Drag center to rotate 3D operator and pet, or tap operator and pet to interact"
      />

      {/* TOP BAR: Left Profile + Center Quick Icons + Right Coins/RP/Fullscreen/Settings */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Top-Left: Avatar + Name + Level Badge */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-2 rounded-md border border-amber-400/60 bg-slate-950/90 px-2 py-1 text-left shadow-lg hover:border-amber-300"
          >
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded border border-amber-400/80 bg-gradient-to-b from-amber-500/25 to-slate-950 font-mono text-sm font-black text-amber-300">
              {level}
              <span className="absolute -bottom-1 -right-1 rounded bg-amber-400 px-1 text-[7px] font-black uppercase text-slate-950">
                LV
              </span>
            </div>
            <div className="min-w-[136px] leading-tight">
              <div className="max-w-[155px] truncate text-xs font-extrabold tracking-wide text-white sm:max-w-[180px]">
                {user?.name ?? 'Guest Warrior'}
              </div>
              <div className="flex items-center gap-1 whitespace-nowrap text-[10px] font-bold text-amber-300/95">
                <span>{user?.district ?? selectedZone}</span>
                <span className="text-slate-500">·</span>
                <span className="text-sky-300">{tier.name}</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSquadSearch}
            className="flex h-10 items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2 text-[10px] font-extrabold uppercase text-emerald-300 shadow-lg hover:border-emerald-400"
            title="Search Players by ID & Send Squad Invites"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">ID</span>
          </button>
        </div>

        {/* Top-Center: Compact Quick Icon Bar */}
        <div className="pointer-events-auto hidden items-center gap-1 rounded-md border border-slate-700/80 bg-slate-950/85 px-1.5 py-1 shadow-lg sm:flex">
          <button
            type="button"
            onClick={handleCheckUpdate}
            className="flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase text-sky-300 hover:bg-slate-800"
            title="Check In-App Update"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{updateMsg ?? 'Update'}</span>
          </button>
          <div className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-slate-800 hover:text-amber-300"
            title="Armory & 3D Character Lab"
          >
            <Package className="h-3.5 w-3.5 text-amber-400" />
            <span>Armory</span>
          </button>
          <div className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-slate-800 hover:text-amber-300"
            title="Rank Leaderboard"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>Rank</span>
          </button>
          <div className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onClick={onOpenCommunity}
            className="flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-slate-800 hover:text-amber-300"
            title="Missions & Events"
          >
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            <span>Missions</span>
          </button>
        </div>

        {/* Top-Right: Coins + RP + PWA + Fullscreen + Settings */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={onOpenShop}
            className="flex items-center gap-1 rounded-md border border-amber-400/60 bg-slate-950/90 px-2 py-1.5 text-[11px] font-black text-amber-300 shadow hover:bg-slate-900"
            title="Coins Balance"
          >
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono tabular-nums">{user?.coins ?? 0}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-500/20 px-2 py-1.5 text-[11px] font-black uppercase text-amber-300 shadow hover:bg-amber-500/30"
            title="Royal Pass Points"
          >
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono tabular-nums">RP {rpPoints}</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => toggleFullscreen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-950/90 text-sky-300 hover:border-amber-400 hover:text-amber-300"
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-950/90 text-slate-200 hover:border-amber-400"
            aria-label="Open Settings"
            title="Settings & Controls"
          >
            <Settings className="h-4 w-4 text-amber-400" />
          </button>
        </div>
      </div>

      {/* MIDDLE ROW: Left Vertical Squad 1-4 Stack & Right Royal Pass / Prize Path Stack (Center Hero Open!) */}
      <div className="relative z-10 my-auto flex items-center justify-between gap-2">
        {/* Left Edge: Vertical Squad 1-4 Cards (matches Reference Lobby) */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="flex items-center gap-1 px-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-300">
            <Users className="h-3 w-3 text-amber-400" />
            <span>
              Squad {Math.min(teamSize, 4)}/{teamSize}
            </span>
          </div>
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
                className={`flex w-28 items-center gap-1.5 rounded border px-1.5 py-1 text-left shadow-md transition sm:w-32 ${
                  isSelf
                    ? 'border-amber-400/75 bg-slate-950/92 text-white'
                    : isSlotActive
                    ? 'border-slate-700 bg-slate-950/88 text-slate-200 hover:border-sky-400'
                    : 'border-slate-800/70 bg-slate-950/50 text-slate-600'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-sm font-mono text-[11px] font-black ${
                    isSlotActive ? numColor : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  {slotNum}
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-[10px] font-extrabold">
                    {isSelf
                      ? user?.name ?? 'You'
                      : isSlotActive
                      ? offlineMode || !isOnline
                        ? `Bot Unit ${slotNum}`
                        : '+ Invite Mate'
                      : 'Solo Lock'}
                  </div>
                  <div className="text-[8px] font-semibold uppercase text-slate-400">
                    {isSelf ? `Lv.${level}` : isSlotActive ? 'Ready' : 'Locked'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Side: Featured Royal Pass / Prize Path Showcase + Crates/Spin/Missions */}
        <div className="pointer-events-auto flex w-36 flex-col gap-1.5 sm:w-44">
          {/* Featured Prize Path / Royal Pass Gold Card */}
          <div className="overflow-hidden rounded-md border border-amber-400/75 bg-slate-950/92 shadow-xl">
            <button
              type="button"
              onClick={onOpenShop}
              className="flex w-full items-center justify-between bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-2.5 py-2 text-left text-slate-950 transition hover:brightness-105"
            >
              <div className="leading-tight">
                <div className="font-display text-sm font-extrabold uppercase tracking-wider sm:text-base">
                  Prize Path
                </div>
                <div className="text-[9px] font-black uppercase tracking-wide text-slate-900/80">
                  {user?.royalPassUnlocked ? 'Elite Pass' : 'Free RP'} Tier {rpTier}
                </div>
              </div>
              <div className="flex items-center gap-0.5 rounded bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                <span>{rpTier}</span>
                <ChevronRight className="h-3 w-3" />
              </div>
            </button>

            <div className="grid grid-cols-2 divide-x divide-slate-800 border-t border-amber-500/30 bg-slate-950/95">
              <button
                type="button"
                onClick={onOpenShop}
                className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[9px] font-extrabold uppercase text-amber-300 hover:bg-slate-900"
              >
                <Box className="h-3.5 w-3.5 text-amber-400" />
                <span>Crates</span>
              </button>
              <button
                type="button"
                onClick={onOpenShop}
                className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[9px] font-extrabold uppercase text-sky-300 hover:bg-slate-900"
              >
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                <span>Spin 1x-10x</span>
              </button>
            </div>
          </div>

          {/* RP & Spin Strip */}
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={onOpenShop}
              className="flex items-center justify-center gap-1 rounded border border-slate-700 bg-slate-950/90 px-2 py-1.5 text-[10px] font-extrabold uppercase text-amber-300 shadow hover:border-amber-400"
            >
              <Crown className="h-3 w-3 text-amber-400" />
              <span>RP Pass</span>
            </button>
            <button
              type="button"
              onClick={onOpenArmory}
              className="flex items-center justify-center gap-1 rounded border border-slate-700 bg-slate-950/90 px-1.5 py-1.5 text-[10px] font-extrabold uppercase text-slate-200 shadow hover:border-amber-400"
            >
              <HimachalCrest size="sm" className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">{activePetSpec ? 'Pet' : 'Hero'}</span>
            </button>
          </div>

          {/* Play and Win / Missions Tile */}
          <button
            type="button"
            onClick={onOpenCommunity}
            className="flex items-center justify-between rounded border border-slate-600/90 bg-slate-950/90 px-2.5 py-1.5 text-left shadow-lg transition hover:border-emerald-400"
          >
            <div className="leading-tight">
              <div className="font-display text-xs font-extrabold uppercase tracking-wider text-white sm:text-sm">
                Play and Win
              </div>
              <div className="text-[9px] font-semibold text-emerald-300">
                Daily Missions &amp; Rewards
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-amber-400" />
          </button>
        </div>
      </div>

      {/* Interactive GSAP 3D Camera Focus Presets + Hint */}
      <div className="relative z-10 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-1 rounded-md border border-slate-700/85 bg-slate-950/90 px-1.5 py-1 shadow-lg">
          <Camera className="mr-0.5 h-3 w-3 text-amber-400" />
          {(
            [
              { id: 'hero', label: 'Hero' },
              { id: 'face', label: 'Close' },
              { id: 'weapon', label: 'Weapon' },
              { id: 'pet', label: 'Pet', disabled: selectedPet === 'none' },
              { id: 'wide', label: 'Wide' },
            ] as Array<{ id: LobbyCameraFocus; label: string; disabled?: boolean }>
          ).map((cam) => {
            const active = activeLobbyFocus === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                disabled={cam.disabled}
                onClick={() => onSelectLobbyFocus(cam.id)}
                className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider transition ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : cam.disabled
                    ? 'cursor-not-allowed text-slate-600'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-amber-300'
                }`}
              >
                {cam.label}
              </button>
            );
          })}
          <span className="hidden border-l border-slate-700 pl-2 text-[9px] font-semibold text-slate-400 md:inline">
            {hoverTarget === 'pet'
              ? 'Tap Pet to Jump'
              : hoverTarget === 'hero'
              ? 'Tap Hero to Inspect'
              : 'Tap 3D Hero / Pet · Drag 360°'}
          </span>
        </div>
      </div>

      {/* BOTTOM BAR: Bottom-Left Map/Mode Card + Bold Yellow START CTA | Bottom-Center/Right Horizontal Nav Bar */}
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-2">
        {/* Bottom-Left: Map/Mode Selector Stacked Directly ABOVE Bold Yellow START Button */}
        <div className="pointer-events-auto flex w-48 flex-col gap-1 sm:w-56">
          <button
            type="button"
            onClick={onOpenModeSelect}
            className="flex items-center justify-between gap-2 rounded-md border border-slate-600/90 bg-slate-950/94 p-1.5 text-left shadow-lg transition hover:border-amber-400"
          >
            <div className="h-9 w-14 shrink-0 overflow-hidden rounded border border-slate-700 bg-slate-900">
              <img
                src={activeMapThumb}
                alt={activeVariant.shortLabel}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-1 truncate text-[11px] font-extrabold uppercase text-amber-300">
                <MapPin className="h-3 w-3 shrink-0 text-amber-400" />
                <span className="truncate">
                  {selectedModeVariant === 'classic'
                    ? `${selectedZone === 'LahaulSpiti' ? 'Lahaul-Spiti' : selectedZone}`
                    : activeVariant.shortLabel}
                </span>
              </div>
              <div className="truncate text-[9px] font-semibold text-slate-300">
                {selectedModeVariant === 'classic' ? `Classic · ${activeMode.shortLabel}` : activeVariant.badge} ·{' '}
                {settings.hudExtras.viewPerspective.toUpperCase()} · {offlineMode || !isOnline ? 'Bots' : roomCode}
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onDeploy}
            className="font-display w-full rounded-md border-2 border-amber-200 bg-[#f5b922] py-1.5 text-2xl font-extrabold uppercase tracking-[0.22em] text-slate-950 shadow-[0_8px_28px_rgba(245,185,34,0.45)] transition hover:bg-amber-300 active:scale-95 sm:py-2 sm:text-3xl"
          >
            START
          </button>
        </div>

        {/* Bottom-Center & Bottom-Right: Squad Chat / ID + Horizontal Nav Strip (THEME | SEASON | WORKSHOP | CREW | INVENTORY | CUSTOM HUD) */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSquadSearch}
              className="flex items-center gap-1.5 rounded border border-slate-700/90 bg-slate-950/88 px-2.5 py-1 text-[10px] font-bold text-slate-200 shadow hover:border-amber-400"
            >
              <MessageSquare className="h-3 w-3 text-amber-400" />
              <span className="uppercase tracking-wider">Squad Chat / ID</span>
              {user?.id && (
                <span className="hidden rounded bg-slate-800 px-1 font-mono text-[9px] text-sky-300 md:inline">
                  {user.id.slice(0, 8)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenArmory}
              className="hidden items-center gap-1 rounded border border-slate-700/80 bg-slate-950/88 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-amber-400 md:flex"
            >
              <span>{activePetSpec ? `Pet: ${activePetSpec.name}` : '360° Rotate'}</span>
            </button>
          </div>

          <nav
            aria-label="Lobby Bottom Bar"
            className="flex flex-wrap items-center justify-end gap-1 rounded-md border border-slate-700/85 bg-slate-950/92 px-1.5 py-1 shadow-xl"
          >
            {bottomMenuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="font-display group flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-200 transition hover:bg-amber-500/20 hover:text-amber-300 sm:px-2.5 sm:text-xs"
                >
                  <Icon className="h-3 w-3 text-slate-400 transition group-hover:text-amber-400" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
};
