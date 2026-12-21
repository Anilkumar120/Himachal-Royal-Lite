import React, { useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Coins,
  Crown,
  Gamepad2,
  MapPin,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Moon,
  Package,
  Palette,
  RefreshCw,
  RotateCw,
  Settings,
  Shield,
  Smile,
  Sparkles,
  Sun,
  Trophy,
  Upload,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type LobbyCameraFocus } from '../game/GameEngine.ts';
import type { GlbAvatarState } from '../game/glbCharacter.ts';
import { HimachalCrest } from './HimachalCrest.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { useFullscreenStatus } from '../utils/fullscreen.ts';
import {
  EMOTE_CATALOG,
  GAME_MODE_VARIANTS,
  computeRankTier,
  computeRpLevel,
  countClaimableRpRewards,
  LOBBY_THEMES,
  MATCH_MODES,
  PET_CATALOG,
  type EmoteId,
  type GameModeVariant,
  type GameSettings,
  type HimachalDistrict,
  type LobbyPartyState,
  type LobbyThemeId,
  type MatchModeId,
  type PetId,
  type PlayerProfile,
} from '../shared/types.ts';
import { EmoteIcon, PetPortraitIcon } from './GameItemIcons.tsx';
import type { LiveWeatherState } from '../shared/weather.ts';

function getLobbyReliefFallback(variant: GameModeVariant, zone: HimachalDistrict): string {
  const label =
    variant === 'classic'
      ? zone.toUpperCase()
      : variant === 'tdm_warehouse'
      ? 'KANGRA'
      : variant === 'tdm_hangar'
      ? 'SHIMLA'
      : variant === 'tdm_ruins'
      ? 'SUJANPUR'
      : 'RANGE';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 72"><rect width="112" height="72" fill="#0f172a"/><path d="M0 54 L28 32 L54 44 L82 24 L112 42 L112 72 L0 72 Z" fill="#1e293b"/><text x="56" y="42" fill="#fbbf24" font-family="sans-serif" font-size="11" font-weight="800" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface LobbyHudProps {
  user: PlayerProfile | null;
  settings: GameSettings;
  selectedModeVariant: GameModeVariant;
  selectedMode: MatchModeId;
  selectedZone: HimachalDistrict;
  isRankedMatch?: boolean;
  mapPreviewUrls?: Partial<Record<GameModeVariant, string>>;
  selectedPet: PetId;
  liveWeather: LiveWeatherState;
  offlineMode: boolean;
  roomCode: string;
  isOnline: boolean;
  activeLobbyFocus: LobbyCameraFocus;
  activeLobbyTheme?: LobbyThemeId;
  isRotatedPortrait?: boolean;
  onSelectLobbyFocus: (focus: LobbyCameraFocus) => void;
  onCycleLobbyTheme?: () => void;
  onRotateLobby: (deltaX: number) => void;
  onLobbyTap: (clientX: number, clientY: number) => void;
  onLobbyHover?: (clientX: number, clientY: number) => 'none' | 'hero' | 'pet';
  onLobbyParallax?: (normX: number, normY: number) => void;
  matchingCountdownSec?: number | null;
  onCancelMatching?: () => void;
  onDeploy: () => void;
  onOpenAuth: () => void;
  onOpenModeSelect: () => void;
  onOpenSquadSearch: () => void;
  onOpenArmory: () => void;
  onOpenXSuits?: () => void;
  onOpenGarage?: () => void;
  onOpenShop: () => void;
  onOpenWorkshop?: () => void;
  onOpenCrates?: () => void;
  onOpenSpin?: () => void;
  onOpenLeaderboard: () => void;
  onOpenSeason?: () => void;
  onOpenCommunity: () => void;
  onOpenCrew?: () => void;
  onOpenCustomizeHud: () => void;
  onOpenSettings: () => void;
  glbAvatarState?: GlbAvatarState;
  onUploadGlbFile?: (file: File) => void;
  onUseSampleSoldierGlb?: () => void;
  onUseBuiltinHero?: () => void;
  onToggleGlbFlip?: () => void;
  onPlayEmote?: (emoteId: EmoteId) => void;
  activeEmote?: EmoteId | null;
  equippedEmotes?: EmoteId[];
  lobbyParty?: LobbyPartyState | null;
  localUserId?: string;
  onTransferLeader?: (targetUserId: string) => void;
  onToggleFollowLeader?: (following: boolean) => void;
  onToggleReady?: (ready: boolean) => void;
  onLeaveParty?: () => void;
  onKickMember?: (targetUserId: string) => void;
  onToggleLobbyMic?: () => void;
  onToggleLobbySpeaker?: () => void;
  voiceMicStatus?: 'idle' | 'connecting' | 'live' | 'denied' | 'unavailable';
  speakingPeerIds?: string[];
}

export const LobbyHud: React.FC<LobbyHudProps> = ({
  user,
  settings,
  selectedModeVariant,
  selectedMode,
  selectedZone,
  isRankedMatch = true,
  mapPreviewUrls,
  selectedPet,
  liveWeather,
  offlineMode,
  roomCode,
  isOnline,
  activeLobbyFocus,
  activeLobbyTheme = 'golden_waterfall',
  isRotatedPortrait = false,
  onSelectLobbyFocus,
  onCycleLobbyTheme,
  onRotateLobby,
  onLobbyTap,
  onLobbyHover,
  onLobbyParallax,
  matchingCountdownSec,
  onCancelMatching,
  onDeploy,
  onOpenAuth,
  onOpenModeSelect,
  onOpenSquadSearch,
  onOpenArmory,
  onOpenXSuits,
  onOpenGarage,
  onOpenShop,
  onOpenWorkshop,
  onOpenCrates,
  onOpenSpin,
  onOpenLeaderboard,
  onOpenSeason,
  onOpenCommunity,
  onOpenCrew,
  onOpenCustomizeHud,
  onOpenSettings,
  glbAvatarState,
  onUploadGlbFile,
  onUseSampleSoldierGlb,
  onUseBuiltinHero,
  onToggleGlbFlip,
  onPlayEmote,
  activeEmote,
  equippedEmotes,
  lobbyParty,
  localUserId,
  onTransferLeader,
  onToggleFollowLeader,
  onToggleReady,
  onLeaveParty,
  onKickMember,
  onToggleLobbyMic,
  onToggleLobbySpeaker,
  voiceMicStatus = 'idle',
  speakingPeerIds = [],
}) => {
  const dragPointerRef = useRef<number | null>(null);
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const downPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const [hoverTarget, setHoverTarget] = useState<'none' | 'hero' | 'pet'>('none');
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreenStatus();

  const activeVariant =
    GAME_MODE_VARIANTS.find((v) => v.id === selectedModeVariant) ?? GAME_MODE_VARIANTS[0];
  const activeMode = MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[0];
  const activeMapThumb =
    mapPreviewUrls?.[selectedModeVariant] ?? getLobbyReliefFallback(selectedModeVariant, selectedZone);
  const partyMembers = lobbyParty?.members ?? [];
  const hasSharedParty = partyMembers.length > 1;
  const effectiveLocalId = localUserId ?? user?.id ?? '';
  const localPartyMember = partyMembers.find((m) => m.id === effectiveLocalId) ?? null;
  const isPartyLeader =
    !hasSharedParty || !lobbyParty || lobbyParty.leaderId === effectiveLocalId;
  const orderedPartyMembers =
    partyMembers.length > 0
      ? [
          ...(localPartyMember ? [localPartyMember] : []),
          ...partyMembers.filter((m) => m.id !== effectiveLocalId),
        ]
      : [];
  const teamSize = Math.max(
    selectedModeVariant === 'classic' ? activeMode.playerTeamSize : 4,
    orderedPartyMembers.length
  );
  const level = user?.level ?? 1;
  const rankPts = user?.rankPoints ?? 1200;
  const rankTier = computeRankTier(rankPts);
  const activePetSpec = PET_CATALOG.find((p) => p.id === selectedPet);
  const rpProgress = computeRpLevel(user);
  const rpTier = rpProgress.rpLevel;
  const claimableRp = countClaimableRpRewards(user);
  const WeatherIcon =
    liveWeather.condition === 'storm'
      ? CloudLightning
      : liveWeather.condition === 'rain'
      ? CloudRain
      : liveWeather.condition === 'snow'
      ? CloudSnow
      : liveWeather.condition === 'fog'
      ? CloudFog
      : liveWeather.condition === 'cloudy'
      ? Cloud
      : liveWeather.isNight
      ? Moon
      : Sun;

  const handleCheckUpdate = async () => {
    setUpdateMsg('Sync...');
    try {
      const res = await window.__himachalCheckUpdate?.();
      setUpdateMsg(res === 'update_ready' ? 'New!' : res === 'offline' ? 'Off' : 'v4.4');
    } catch {
      setUpdateMsg('v4.4');
    }
    setTimeout(() => setUpdateMsg(null), 2600);
  };

  const bottomMenuItems = [
    { id: 'theme', label: 'X-SUIT', onClick: onOpenXSuits ?? onOpenArmory, icon: Palette },
    { id: 'season', label: 'SEASON', onClick: onOpenSeason ?? onOpenLeaderboard, icon: Trophy },
    { id: 'workshop', label: 'WORKSHOP', onClick: onOpenWorkshop ?? onOpenShop, icon: Sparkles },
    { id: 'crew', label: 'CREW', onClick: onOpenCrew ?? onOpenSquadSearch, icon: Users },
    { id: 'inventory', label: 'INVENTORY', onClick: onOpenArmory, icon: Package },
    { id: 'hud', label: 'CUSTOM HUD', onClick: onOpenCustomizeHud, icon: Gamepad2 },
  ] as const;

  return (
    <div className="hr-safe-pad-tight pointer-events-none fixed inset-0 z-10 flex h-full w-full flex-col justify-between gap-1 overflow-hidden text-slate-100 select-none desktop:p-2.5">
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
      <div className="relative z-10 flex shrink-0 items-start justify-between gap-1.5">
        {/* Top-Left: Avatar + Name + Rank Tier Badge */}
        <div className="pointer-events-auto flex min-w-0 shrink items-center gap-1">
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex min-w-0 max-w-[155px] items-center gap-1.5 rounded-md border border-amber-400/60 bg-slate-950/90 px-1.5 py-0.5 text-left shadow-lg hover:border-amber-300 wide:max-w-[195px] desktop:py-1"
          >
            <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded border border-amber-400/80 bg-gradient-to-b from-amber-500/25 to-slate-950 font-mono text-[11px] font-black text-amber-300 desktop:h-8 desktop:w-8 desktop:text-xs">
              {level}
              <span className="absolute -bottom-1 -right-1 rounded bg-amber-400 px-0.5 text-[6px] font-black uppercase text-slate-950">
                LV
              </span>
            </div>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1 truncate text-[10.5px] font-extrabold tracking-wide text-white desktop:text-[11px]">
                {user?.crew?.tag && (
                  <span
                    className="shrink-0 rounded px-1 py-0.2 text-[8px] font-black text-slate-950"
                    style={{ backgroundColor: user.crew.emblemColor }}
                  >
                    {user.crew.tag}
                  </span>
                )}
                <span className="truncate">{user?.name ?? 'Guest Warrior'}</span>
              </div>
              <div className="flex items-center gap-1 whitespace-nowrap text-[9px] font-bold desktop:text-[9.5px]">
                <span style={{ color: rankTier.colorHex }}>{rankTier.name}</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-sky-300">{rankPts}</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSquadSearch}
            className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-1.5 text-[10px] font-extrabold uppercase text-emerald-300 shadow-lg hover:border-emerald-400 desktop:h-9 desktop:px-2"
            title="Search Players by ID & Send Squad Invites"
          >
            <UserPlus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Top-Center: Compact Quick Icon Bar */}
        <div className="pointer-events-auto hidden shrink-0 items-center gap-0.5 rounded-md border border-slate-700/80 bg-slate-950/85 px-1 py-0.5 shadow-lg wide:flex desktop:py-1">
          <button
            type="button"
            onClick={handleCheckUpdate}
            className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-bold uppercase text-sky-300 hover:bg-slate-800"
            title="Check In-App Update"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {updateMsg && <span>{updateMsg}</span>}
          </button>
          <div className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-slate-800 hover:text-amber-300"
            title="Inventory & Armory"
          >
            <Package className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden desktop:inline">Armory</span>
          </button>
          <div className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onClick={onOpenSeason ?? onOpenLeaderboard}
            className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-slate-800 hover:text-amber-300 desktop:px-2"
            title="Season & Rank Leaderboard"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden desktop:inline">Season</span>
          </button>
          <div className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onClick={onOpenCommunity}
            className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-slate-800 hover:text-amber-300 desktop:px-2"
            title="Missions"
          >
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden desktop:inline">Missions</span>
          </button>
          <div className="h-3.5 w-px bg-slate-700" />
          <div
            className="flex items-center gap-1 px-1 py-0.5 text-[10px] font-bold text-slate-200 desktop:px-1.5"
            title={`${liveWeather.district} Live Weather (${liveWeather.label}) · ${liveWeather.istTimeLabel}`}
          >
            <WeatherIcon
              className={`h-3.5 w-3.5 ${
                liveWeather.condition === 'rain' || liveWeather.condition === 'storm'
                  ? 'text-sky-400'
                  : liveWeather.isNight
                  ? 'text-indigo-300'
                  : 'text-amber-300'
              }`}
            />
            <span>{liveWeather.temperatureC}°C</span>
          </div>
        </div>

        {/* Top-Right: Coins + RP + PWA + Fullscreen + Settings */}
        <div className="hr-no-scrollbar pointer-events-auto flex min-w-0 shrink items-center justify-end gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={onOpenShop}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-400/60 bg-slate-950/90 px-1.5 py-1 text-[10.5px] font-black text-amber-300 shadow hover:bg-slate-900 wide:px-2 wide:text-[11px]"
            title="Coins"
          >
            <Coins className="h-3 w-3 text-amber-400 wide:h-3.5 wide:w-3.5" />
            <span className="font-mono tabular-nums">{user?.coins ?? 0}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-400/80 bg-slate-950/95 px-1.5 py-1 text-[10.5px] font-black uppercase text-amber-300 shadow-lg hover:border-amber-300 hover:bg-slate-900 wide:px-2 wide:text-[11px]"
            title="Royale Pass"
          >
            <Crown className="h-3 w-3 text-amber-400 wide:h-3.5 wide:w-3.5" />
            <span className="font-mono tabular-nums">Lv.{rpTier}</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => toggleFullscreen(false)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-950/90 text-sky-300 hover:border-amber-400 hover:text-amber-300"
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-950/90 text-slate-200 hover:border-amber-400"
            aria-label="Open Settings"
            title="Settings & Controls"
          >
            <Settings className="h-3.5 w-3.5 text-amber-400" />
          </button>
        </div>
      </div>

      {/* MIDDLE ROW: Left Vertical Squad 1-4 Stack & Right Royal Pass / Prize Path Stack (Center Hero Open!) */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-between gap-2">
        {/* Left Edge: Vertical Squad 1-4 Cards (4-Player Shared Lobby + Leader Transfer + Follow Drop) */}
        <div className="hr-no-scrollbar pointer-events-auto flex max-h-full flex-col gap-1 overflow-y-auto desktop:gap-1.5 compact:gap-0.5">
          <div className="flex items-center justify-between gap-1 px-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-300">
            <div className="flex items-center gap-1">
              <Users className="h-3 w-3 text-amber-400" />
              <span>
                Squad {Math.max(1, orderedPartyMembers.length)}/{Math.min(4, Math.max(1, teamSize))}
              </span>
            </div>
            {hasSharedParty && onLeaveParty && (
              <button
                type="button"
                onClick={onLeaveParty}
                className="rounded border border-rose-500/60 bg-rose-950/70 px-1.5 py-0.2 text-[8px] font-black uppercase text-rose-300 hover:bg-rose-900"
              >
                Leave
              </button>
            )}
          </div>
          {[1, 2, 3, 4].map((slotNum) => {
            const member = orderedPartyMembers[slotNum - 1];
            const isSelf = slotNum === 1 || (member && member.id === effectiveLocalId);
            const isSlotActive = slotNum <= Math.max(1, teamSize);
            const isLeader = member ? lobbyParty?.leaderId === member.id : isSelf;
            const numColor =
              slotNum === 1
                ? 'bg-amber-400 text-slate-950'
                : slotNum === 2
                ? 'bg-sky-400 text-slate-950'
                : slotNum === 3
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-purple-400 text-slate-950';
            return (
              <div
                key={slotNum}
                className={`flex w-28 shrink-0 items-center gap-1 rounded border px-1 py-0.5 shadow-md transition wide:w-36 wide:gap-1.5 wide:px-1.5 wide:py-1 desktop:w-44 compact:py-0.5 ${
                  isSelf
                    ? 'border-amber-400/75 bg-slate-950/92 text-white'
                    : member
                    ? 'border-emerald-400/70 bg-slate-950/92 text-white'
                    : isSlotActive
                    ? 'border-slate-700 bg-slate-950/88 text-slate-200 hover:border-sky-400'
                    : 'border-slate-800/70 bg-slate-950/50 text-slate-600'
                }`}
              >
                <button
                  type="button"
                  onClick={
                    isSelf
                      ? onOpenAuth
                      : !member && isSlotActive
                      ? onOpenSquadSearch
                      : undefined
                  }
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  <span
                    className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-sm font-mono text-[10px] font-black desktop:h-6 desktop:w-6 desktop:text-[11px] ${
                      member || isSlotActive ? numColor : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {slotNum}
                    {isLeader && (member || isSelf) && (
                      <Crown className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-slate-950 text-amber-300" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1 truncate text-[10px] font-extrabold">
                      <span className="truncate">
                        {member
                          ? member.name
                          : isSelf
                          ? user?.name ?? 'You'
                          : isSlotActive
                          ? offlineMode || !isOnline
                            ? `Bot Unit ${slotNum}`
                            : '+ Invite Mate'
                          : 'Solo Lock'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[8px] font-semibold uppercase text-slate-400">
                      {member ? (
                        <>
                          <span>Lv.{member.level}</span>
                          {isLeader ? (
                            <span className="text-amber-300">Leader</span>
                          ) : member.followingLeader ? (
                            <span className="text-sky-300">Follow</span>
                          ) : (
                            <span className={member.ready ? 'text-emerald-300' : 'text-slate-400'}>
                              {member.ready ? 'Ready' : 'Wait'}
                            </span>
                          )}
                        </>
                      ) : (
                        <span>{isSelf ? `Lv.${level}` : isSlotActive ? 'Open Slot' : 'Locked'}</span>
                      )}
                    </div>
                  </div>
                </button>

                {/* Leader can transfer leadership or kick joined teammates */}
                {member && !isSelf && isPartyLeader && (
                  <div className="flex shrink-0 items-center gap-0.5">
                    {onTransferLeader && (
                      <button
                        type="button"
                        onClick={() => onTransferLeader(member.id)}
                        title={`Transfer Jump & Lobby Leader to ${member.name}`}
                        className="rounded border border-amber-400/50 bg-amber-500/15 p-1 text-amber-300 hover:bg-amber-500/35"
                      >
                        <Crown className="h-2.5 w-2.5" />
                      </button>
                    )}
                    {onKickMember && (
                      <button
                        type="button"
                        onClick={() => onKickMember(member.id)}
                        title={`Remove ${member.name}`}
                        className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:border-rose-400 hover:text-rose-300"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Non-leader teammate can toggle Follow Jump Leader */}
                {member && isSelf && hasSharedParty && !isPartyLeader && onToggleFollowLeader && (
                  <button
                    type="button"
                    onClick={() => onToggleFollowLeader(!member.followingLeader)}
                    title="Follow Squad Leader out of the C-130 Plane"
                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[8px] font-black uppercase ${
                      member.followingLeader
                        ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-sky-400'
                    }`}
                  >
                    {member.followingLeader ? 'Follow On' : 'Follow'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Side: Compact Prize Path / Royal Pass Showcase */}
        <div className="hr-no-scrollbar pointer-events-auto flex max-h-full w-32 shrink-0 flex-col gap-1 overflow-x-hidden overflow-y-auto wide:w-36 desktop:w-44 desktop:gap-1.5">
          <div className="overflow-hidden rounded-md border border-amber-400/75 bg-slate-950/92 shadow-xl">
            <button
              type="button"
              onClick={onOpenShop}
              className="flex w-full items-center justify-between bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-2 py-1 text-left text-slate-950 transition hover:brightness-105 desktop:py-1.5 compact:py-0.5"
            >
              <div className="min-w-0 leading-tight">
                <div className="font-display truncate text-xs font-extrabold uppercase tracking-wider sm:text-sm">
                  Royale Pass
                </div>
                <div className="text-[8.5px] font-black uppercase text-slate-900/80 tabular-nums">
                  {user?.royalPassPlus ? 'Elite+' : user?.royalPassUnlocked ? 'Elite' : 'Free'} · Lv.{rpTier}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {claimableRp > 0 && (
                  <span className="rounded-sm bg-rose-600 px-1 text-[9px] font-black leading-[14px] text-white tabular-nums">
                    {claimableRp > 99 ? '99' : claimableRp}
                  </span>
                )}
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-950" />
              </div>
            </button>

            <div className="grid grid-cols-2 divide-x divide-slate-800 border-t border-amber-500/30 bg-slate-950/95">
              <button
                type="button"
                onClick={onOpenCrates ?? onOpenShop}
                className="flex flex-col items-center justify-center gap-0.5 py-1 text-[9px] font-extrabold uppercase text-amber-300 hover:bg-slate-900"
              >
                <Box className="h-3.5 w-3.5 text-amber-400" />
                <span>Crates</span>
              </button>
              <button
                type="button"
                onClick={onOpenSpin ?? onOpenShop}
                className="flex flex-col items-center justify-center gap-0.5 py-1 text-[9px] font-extrabold uppercase text-sky-300 hover:bg-slate-900"
              >
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                <span>Spin</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={onOpenShop}
              className="flex min-w-0 items-center justify-center gap-0.5 overflow-hidden rounded border border-slate-700 bg-slate-950/90 px-1 py-1.5 text-[8.5px] font-extrabold uppercase text-amber-300 shadow hover:border-amber-400 wide:gap-1 wide:text-[9.5px]"
            >
              <Crown className="h-3 w-3 shrink-0 text-amber-400" />
              <span className="truncate">Pass</span>
            </button>
            <button
              type="button"
              onClick={onOpenGarage ?? onOpenArmory}
              className="flex min-w-0 items-center justify-center gap-0.5 overflow-hidden rounded border border-slate-700 bg-slate-950/90 px-1 py-1 text-[8.5px] font-extrabold uppercase text-slate-200 shadow hover:border-amber-400 wide:gap-1 wide:text-[9.5px]"
              title="3D Car Garage & Pets"
            >
              {activePetSpec ? (
                <PetPortraitIcon
                  petId={selectedPet}
                  variantId={user?.equippedPetVariant}
                  className="h-3.5 w-3.5 shrink-0 wide:h-4 wide:w-4"
                />
              ) : (
                <HimachalCrest size="sm" className="h-3 w-3 shrink-0 wide:h-3.5 wide:w-3.5" />
              )}
              <span className="truncate">{activePetSpec ? 'Garage' : 'Hero'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCommunity}
            className="flex items-center justify-between rounded border border-slate-600/90 bg-slate-950/90 px-2 py-1 text-left shadow-lg transition hover:border-emerald-400 desktop:py-1.5 compact:py-0.5"
          >
            <div className="leading-tight">
              <div className="font-display text-[11px] font-extrabold uppercase tracking-wider text-white sm:text-xs">
                Missions
              </div>
              <div className="text-[8.5px] font-semibold text-emerald-300">Daily Rewards</div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-amber-400" />
          </button>
        </div>
      </div>

      {/* Interactive GSAP 3D Camera Focus Presets + Hint */}
      <div className="relative z-10 flex shrink-0 justify-center">
        <div className="hr-no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-md border border-slate-700/85 bg-slate-950/90 px-1.5 py-0.5 shadow-lg wide:gap-1 desktop:py-1">
          <Camera className="mr-0.5 h-3 w-3 shrink-0 text-amber-400" />
          {(
            [
              { id: 'hero', label: 'Hero' },
              { id: 'face', label: 'Close' },
              { id: 'weapon', label: 'Weapon' },
              { id: 'car', label: 'Car' },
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
                className={`shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider transition wide:px-2 wide:text-[10px] ${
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
          <span className="hidden whitespace-nowrap border-l border-slate-700 pl-2 text-[9px] font-semibold text-slate-400 desktop:inline">
            {hoverTarget === 'pet'
              ? 'Tap Pet to Jump'
              : hoverTarget === 'hero'
              ? 'Tap Hero to Inspect'
              : 'Tap 3D Hero / Pet · Drag 360°'}
          </span>
        </div>
      </div>

      {/* BOTTOM BAR: Bottom-Left Map/Mode Card + Bold Yellow START CTA | Bottom-Center/Right Horizontal Nav Bar */}
      <div className="relative z-10 flex shrink-0 items-end justify-between gap-1.5 wide:gap-2">
        {/* Bottom-Left: Map/Mode Selector Stacked Directly ABOVE Bold Yellow START Button */}
        <div className="pointer-events-auto flex w-36 shrink-0 flex-col gap-1 wide:w-44 desktop:w-52">
          <button
            type="button"
            onClick={onOpenModeSelect}
            className="flex items-center justify-between gap-1 rounded-md border border-slate-500/80 border-l-4 border-l-amber-400 bg-slate-950/94 p-1 text-left shadow-lg transition hover:border-amber-400 wide:gap-1.5 desktop:p-1.5"
          >
            <div className="h-6 w-9 shrink-0 overflow-hidden rounded border border-slate-700 bg-slate-900 wide:h-7 wide:w-11 desktop:h-8 desktop:w-12">
              <img
                src={activeMapThumb}
                alt={activeVariant.shortLabel}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-1 truncate text-[10.5px] font-extrabold uppercase text-amber-300">
                <MapPin className="h-3 w-3 shrink-0 text-amber-400" />
                <span className="truncate">
                  {selectedModeVariant === 'classic'
                    ? `${selectedZone === 'LahaulSpiti' ? 'Lahaul-Spiti' : selectedZone}`
                    : activeVariant.shortLabel}
                </span>
              </div>
              <div className="truncate text-[8.5px] font-bold text-slate-300">
                {selectedModeVariant === 'classic'
                  ? `${isRankedMatch ? 'RANKED' : 'UNRANKED'} · ${activeMode.shortLabel}`
                  : activeVariant.badge}{' '}
                · {settings.hudExtras.viewPerspective.toUpperCase()}
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>

          {hasSharedParty && !isPartyLeader ? (
            <button
              type="button"
              onClick={() => onToggleReady?.(!(localPartyMember?.ready ?? true))}
              className={`font-display w-full whitespace-nowrap rounded-md border-2 py-0.5 text-sm font-extrabold uppercase tracking-[0.12em] shadow-xl transition active:scale-95 wide:py-1 wide:text-base desktop:py-1.5 desktop:text-xl ${
                localPartyMember?.ready
                  ? 'border-emerald-300 bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'border-amber-300 bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {localPartyMember?.ready ? 'READY · WAIT LEADER' : 'TAP TO READY'}
            </button>
          ) : matchingCountdownSec !== null && matchingCountdownSec !== undefined ? (
            <button
              type="button"
              onClick={onCancelMatching ?? onDeploy}
              className="font-display w-full whitespace-nowrap rounded-md border-2 border-emerald-300 bg-slate-950 py-1 text-xs font-extrabold uppercase tracking-[0.1em] text-emerald-300 shadow-[0_8px_28px_rgba(16,185,129,0.35)] transition hover:border-rose-400 hover:text-rose-300 active:scale-95 wide:text-sm desktop:py-2 desktop:text-base"
            >
              MATCHING 0:0{matchingCountdownSec} · CANCEL
            </button>
          ) : (
            <button
              type="button"
              onClick={onDeploy}
              className="font-display w-full rounded-md border-2 border-amber-200 bg-gradient-to-b from-[#fbd047] via-[#f5b922] to-[#d9950b] py-0.5 text-base font-extrabold uppercase tracking-[0.2em] text-slate-950 shadow-[0_8px_28px_rgba(245,185,34,0.45)] transition hover:brightness-105 active:scale-95 wide:py-1 wide:text-xl desktop:py-1.5 desktop:text-2xl"
            >
              START
            </button>
          )}
        </div>

        {/* Bottom-Center & Bottom-Right: Custom .GLB Model Loader + Squad Chat + Horizontal Icon Nav Strip */}
        <div className="pointer-events-auto flex min-w-0 flex-1 flex-col items-end gap-1">
          <div className="flex max-w-full items-center justify-end gap-1">
            <input
              ref={glbInputRef}
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadGlbFile?.(file);
                }
                e.currentTarget.value = '';
              }}
            />
            {glbAvatarState && glbAvatarState.sourceType === 'custom' && glbAvatarState.enabled && (
              <div className="hidden items-center gap-1 rounded border border-slate-700/90 bg-slate-950/92 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 shadow wide:flex">
                <span className="max-w-[90px] truncate">{glbAvatarState.sourceLabel}</span>
                <button
                  type="button"
                  onClick={onToggleGlbFlip}
                  title="Rotate custom .glb 180°"
                  className="rounded bg-slate-800 px-1 py-0.5 text-slate-200 hover:bg-slate-700"
                >
                  <RotateCw className="h-2.5 w-2.5 text-sky-400" />
                </button>
                <button
                  type="button"
                  onClick={onUseBuiltinHero}
                  title="Switch back to sculpted operator"
                  className="rounded bg-slate-800 px-1 py-0.5 text-slate-200 hover:text-amber-300"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            )}
            {onToggleLobbyMic && (
              <button
                type="button"
                onClick={onToggleLobbyMic}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2 py-1 text-[9.5px] font-bold shadow ${
                  voiceMicStatus === 'denied' || voiceMicStatus === 'unavailable'
                    ? 'border-rose-500/80 bg-rose-950/90 text-rose-200'
                    : settings.micEnabled
                    ? speakingPeerIds.includes(effectiveLocalId)
                      ? 'border-emerald-300 bg-emerald-400 text-slate-950 ring-2 ring-emerald-300/70'
                      : 'border-emerald-400/90 bg-emerald-500/90 text-slate-950'
                    : 'border-slate-700/90 bg-slate-950/88 text-slate-200 hover:border-emerald-400'
                }`}
                title={
                  voiceMicStatus === 'denied'
                    ? 'Mic blocked — allow microphone permission'
                    : settings.micEnabled
                    ? 'Mute Lobby Mic'
                    : 'Turn On Lobby Mic'
                }
                aria-label="Toggle Lobby Microphone"
              >
                {settings.micEnabled ? (
                  <Mic className="h-3 w-3 shrink-0" />
                ) : (
                  <MicOff className="h-3 w-3 shrink-0" />
                )}
                <span className="hidden uppercase tracking-wider sm:inline">
                  {voiceMicStatus === 'denied' ? 'Blocked' : settings.micEnabled ? 'Mic On' : 'Mic'}
                </span>
              </button>
            )}
            {onToggleLobbySpeaker && (
              <button
                type="button"
                onClick={onToggleLobbySpeaker}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2 py-1 text-[9.5px] font-bold shadow ${
                  settings.voiceMuted
                    ? 'border-rose-500/60 bg-slate-950/88 text-rose-300'
                    : 'border-slate-700/90 bg-slate-950/88 text-sky-300 hover:border-sky-400'
                }`}
                title={settings.voiceMuted ? 'Unmute Squad Speaker' : 'Mute Squad Speaker'}
                aria-label="Toggle Lobby Speaker"
              >
                {settings.voiceMuted ? (
                  <VolumeX className="h-3 w-3 shrink-0" />
                ) : (
                  <Volume2 className="h-3 w-3 shrink-0" />
                )}
                <span className="hidden uppercase tracking-wider sm:inline">
                  {settings.voiceMuted ? 'Muted' : 'Spk'}
                </span>
              </button>
            )}
            {onCycleLobbyTheme && (
              <button
                type="button"
                onClick={onCycleLobbyTheme}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-700/90 bg-slate-950/88 px-2 py-1 text-[9.5px] font-bold text-sky-300 shadow hover:border-amber-400 hover:text-amber-300"
                title="Switch 3D Lobby Stage Theme"
              >
                <Palette className="h-3 w-3 shrink-0" />
                <span className="hidden uppercase tracking-wider sm:inline">
                  {LOBBY_THEMES.find((t) => t.id === activeLobbyTheme)?.label ?? 'Theme'}
                </span>
              </button>
            )}
            <div className="relative">
              {activeEmote && (() => {
                const activeSpec = EMOTE_CATALOG.find((e) => e.id === activeEmote) ?? EMOTE_CATALOG[0];
                return (
                  <div className="mb-1.5 flex items-center gap-1.5 rounded-lg border border-amber-400/85 bg-slate-950 px-2.5 py-1 shadow-2xl">
                    <EmoteIcon emoteId={activeEmote} className="h-5 w-5 animate-bounce" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                      {activeSpec.shortLabel}
                    </span>
                  </div>
                );
              })()}
              {emoteMenuOpen && (
                <div className="hr-scroll-thin absolute bottom-full right-0 mb-1.5 grid max-h-40 w-52 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-amber-400/75 bg-slate-950/95 p-1.5 shadow-2xl wide:w-64 wide:grid-cols-3 desktop:max-h-60">
                  <div className="col-span-2 flex items-center justify-between px-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300 wide:col-span-3">
                    <span>Emotes · Hero &amp; Pet</span>
                    <span className="rounded bg-sky-500/20 px-1 py-0.5 text-[8px] text-sky-300">4.4 NEW</span>
                  </div>
                  {(equippedEmotes && equippedEmotes.length > 0
                    ? [
                        ...equippedEmotes
                          .map((id) => EMOTE_CATALOG.find((e) => e.id === id))
                          .filter((e): e is (typeof EMOTE_CATALOG)[number] => Boolean(e)),
                        ...EMOTE_CATALOG.filter((e) => !equippedEmotes.includes(e.id)),
                      ]
                    : EMOTE_CATALOG
                  ).map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => {
                        onPlayEmote?.(em.id);
                        setEmoteMenuOpen(false);
                      }}
                      className={`relative flex items-center justify-start gap-1 rounded border px-1.5 py-1.5 text-[9px] font-extrabold uppercase transition ${
                        activeEmote === em.id
                          ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-100 hover:border-amber-400 hover:bg-amber-500/20 hover:text-amber-300'
                      }`}
                    >
                      <EmoteIcon emoteId={em.id} className="h-4 w-4 shrink-0" />
                      <span className="truncate">{em.shortLabel}</span>
                      {em.isNew41 && (
                        <span className="ml-auto rounded bg-sky-500/25 px-0.5 text-[7px] font-black text-sky-300">
                          4.4
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setEmoteMenuOpen((v) => !v)}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2 py-1 text-[9.5px] font-bold shadow ${
                  emoteMenuOpen || activeEmote
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-700/90 bg-slate-950/88 text-amber-300 hover:border-amber-400'
                }`}
                title="Trigger 3D Character & Pet Emotes"
              >
                <Smile className="h-3 w-3 shrink-0" />
                <span className="uppercase tracking-wider">Emote</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenSquadSearch}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-700/90 bg-slate-950/88 px-2 py-1 text-[9.5px] font-bold text-slate-200 shadow hover:border-amber-400"
            >
              <MessageSquare className="h-3 w-3 shrink-0 text-amber-400" />
              <span className="uppercase tracking-wider">Squad</span>
              {user?.id && (
                <span className="hidden rounded bg-slate-800 px-1 font-mono text-[8.5px] text-sky-300 desktop:inline">
                  {user.id.slice(0, 8)}
                </span>
              )}
            </button>
          </div>

          <nav
            aria-label="Lobby Bottom Bar"
            className="hr-no-scrollbar flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-md border border-slate-700/85 bg-slate-950/92 px-1 py-0.5 shadow-xl desktop:gap-1 desktop:px-1.5 desktop:py-1"
          >
            {bottomMenuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="font-display group flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.08em] text-slate-200 transition hover:bg-amber-500/20 hover:text-amber-300 wide:px-2 desktop:text-[11px]"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-amber-400" />
                  <span className="hidden wide:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
};
