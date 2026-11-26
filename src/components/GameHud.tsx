import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Car,
  Crosshair,
  DoorOpen,
  Flame,
  HeartHandshake,
  HeartPulse,
  Map as MapIcon,
  MessageSquare,
  Mic,
  MicOff,
  PackageOpen,
  Pause,
  Plane,
  RotateCw,
  Settings,
  Shield,
  Skull,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { HudSnapshot } from '../game/GameEngine.ts';
import {
  SCOPE_MAGNIFICATIONS,
  ALL_WEAPON_IDS,
  HIMACHAL_DROP_ZONES,
  VOICE_PACK_LINES,
  WEAPON_SPECS,
  type GameSettings,
  type KillFeedItem,
  type LootKind,
  type LootNodeState,
  type MobileControlId,
  type ScopeMagnification,
  type TacticalMarker,
  type VoiceChatMessage,
  type WeaponId,
} from '../shared/types.ts';
import { WeaponSilhouette } from './WeaponSilhouette.tsx';

interface GameHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  killFeed: KillFeedItem[];
  voiceMessages: VoiceChatMessage[];
  muted: boolean;
  isTouchDevice: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onOpenMap: () => void;
  onToggleMic: () => void;
  onChangeVoiceChannel: (channel: 'team' | 'all') => void;
  onSendVoicePack: (lineId: string, text: string) => void;
  onMobileMove: (x: number, z: number) => void;
  onMobileAim: (dx: number, dy: number) => void;
  onMobileFire: (firing: boolean) => void;
  onPeek: (dir: -1 | 1, active: boolean) => void;
  onScope: () => void;
  onJump: () => void;
  onSkipWarmup: () => void;
  onPlaneJump: () => void;
  onOpenParachute: () => void;
  onToggleCrouch: () => void;
  onToggleProne: () => void;
  onReload: () => void;
  onMedkit: () => void;
  onThrowGrenade: (kind: 'frag' | 'smoke') => void;
  onReviveHold: (holding: boolean) => void;
  onInteract: () => void;
  onToggleDoor: () => void;
  onToggleVehicle: () => void;
  onSwitchWeapon: (weapon: WeaponId) => void;
  onTogglePerspective: () => void;
  onSelectScope: (scope: ScopeMagnification) => void;
  onToggleCanted: () => void;
  onPlaceMarker: (kind: TacticalMarker['kind']) => void;
  onTriggerHorn: () => void;
  onVehicleBoost: (active: boolean) => void;
  onTriggerSlide: () => void;
  onToggleAutoSprint: () => void;
}

function formatLootLabel(kind: LootKind, node?: LootNodeState | null): string {
  switch (kind) {
    case 'death_box':
      return node?.deathLoot?.victimName
        ? `Death Crate (${node.deathLoot.victimName})`
        : 'Enemy Death Crate';
    case 'bag1':
      return 'Lv.1 Backpack';
    case 'bag2':
      return 'Lv.2 Backpack';
    case 'bag3':
      return 'Lv.3 Backpack';
    case 'scope4x':
      return '4x Tactical Scope';
    case 'comp':
      return 'Compensator';
    case 'extmag':
      return 'Extended Mag';
    case 'frag':
      return 'Frag Grenade';
    case 'smoke':
      return 'Smoke Grenade';
    case 'medkit':
      return 'Medical Kit';
    case 'armor':
      return 'Kevlar Vest';
    case 'helmet':
      return 'Combat Helmet';
    case 'ammo':
      return 'Ammo Box (+60)';
    default:
      return WEAPON_SPECS[kind]?.name ?? kind;
  }
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settings,
  killFeed,
  voiceMessages,
  muted,
  isTouchDevice,
  onToggleMute,
  onPause,
  onOpenSettings,
  onOpenMap,
  onToggleMic,
  onChangeVoiceChannel,
  onSendVoicePack,
  onMobileMove,
  onMobileAim,
  onMobileFire,
  onPeek,
  onScope,
  onJump,
  onSkipWarmup,
  onPlaneJump,
  onOpenParachute,
  onToggleCrouch,
  onToggleProne,
  onReload,
  onMedkit,
  onThrowGrenade,
  onReviveHold,
  onInteract,
  onToggleDoor,
  onToggleVehicle,
  onSwitchWeapon,
  onTogglePerspective,
  onSelectScope,
  onToggleCanted,
  onPlaceMarker,
  onTriggerHorn,
  onVehicleBoost,
  onTriggerSlide,
  onToggleAutoSprint,
}) => {
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [voicePackOpen, setVoicePackOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const [markMenuOpen, setMarkMenuOpen] = useState(false);
  const [mobileScale, setMobileScale] = useState(1);

  const joyPointerIdRef = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const aimPointerIdRef = useRef<number | null>(null);
  const aimLast = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setMobileScale(Math.min(1, Math.max(0.66, Math.min(w / 760, h / 410))));
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, []);

  const useMobileControls =
    settings.controlMode === 'mobile' || (settings.controlMode === 'auto' && isTouchDevice);

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId || !joyOrigin.current) return;
    e.stopPropagation();
    const dx = e.clientX - joyOrigin.current.x;
    const dy = e.clientY - joyOrigin.current.y;
    const maxR = 38;
    const dist = Math.hypot(dx, dy);
    const clamped = dist > maxR ? maxR / dist : 1;
    const nx = dx * clamped;
    const ny = dy * clamped;
    setJoyOffset({ x: nx, y: ny });
    onMobileMove(nx / maxR, ny / maxR);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerIdRef.current = null;
    joyOrigin.current = null;
    setJoyOffset({ x: 0, y: 0 });
    onMobileMove(0, 0);
  };

  // Full-Viewport 360-Degree Touch Camera Look (tracks independent pointerId)
  const handleViewportTouchDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!useMobileControls) return;
    if (aimPointerIdRef.current !== null) return;
    aimPointerIdRef.current = e.pointerId;
    aimLast.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleViewportTouchMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerIdRef.current !== e.pointerId || !aimLast.current) return;
    const dx = e.clientX - aimLast.current.x;
    const dy = e.clientY - aimLast.current.y;
    aimLast.current = { x: e.clientX, y: e.clientY };
    onMobileAim(dx * 1.45, dy * 1.45);
  };

  const handleViewportTouchEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerIdRef.current !== e.pointerId) return;
    aimPointerIdRef.current = null;
    aimLast.current = null;
  };

  const mapWorldToMini = (wx: number, wz: number) => ({
    x: ((wx + 280) / 560) * 124,
    y: ((wz + 280) / 560) * 124,
  });

  const playerMini = mapWorldToMini(hud.inPlane ? hud.planeX : hud.playerX, hud.inPlane ? hud.planeZ : hud.playerZ);
  const zoneMini = mapWorldToMini(hud.zoneX, hud.zoneZ);
  const zoneMiniR = (hud.zoneRadius / 560) * 124;
  const nextZoneMini = mapWorldToMini(hud.nextZoneX, hud.nextZoneZ);
  const nextZoneMiniR = (hud.nextZoneRadius / 560) * 124;
  const redZoneMini = mapWorldToMini(hud.redZone.x, hud.redZone.z);
  const redZoneMiniR = (hud.redZone.radius / 560) * 124;
  const planeStartMini = mapWorldToMini(hud.planeStartX, hud.planeStartZ);
  const planeEndMini = mapWorldToMini(hud.planeEndX, hud.planeEndZ);
  const planeMini = mapWorldToMini(hud.planeX, hud.planeZ);

  const mins = Math.floor(hud.remainingSec / 60);
  const secs = String(hud.remainingSec % 60).padStart(2, '0');

  const presetRing =
    settings.fingerPreset === '3finger'
      ? 'border-emerald-400/90 text-emerald-200 bg-slate-950/80'
      : settings.fingerPreset === '4finger'
      ? 'border-cyan-400/90 text-cyan-100 bg-slate-950/80'
      : 'border-amber-400/90 text-amber-100 bg-slate-950/80';

  const getLayout = (id: MobileControlId) => settings.mobileLayout[id];

  const onGroundCombat = !hud.inPlane && !hud.freefalling && !hud.parachuting && !hud.inVehicle && !hud.knocked;
  const showKillBanner =
    hud.lastKillEvent !== null && Date.now() - hud.lastKillEvent.timestamp < 3200;
  const activeWeaponSpec = WEAPON_SPECS[hud.weapon];
  const isTdmMode = hud.modeVariant.startsWith('tdm_');
  const isTrainingMode = hud.modeVariant === 'training';
  const compassDeg = (((-hud.playerYaw * 180) / Math.PI) % 360 + 360) % 360;
  const compassCardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const compassDir = compassCardinals[Math.round(compassDeg / 45) % 8];

  const damageHex =
    settings.basic.damageEffectColor === 'green'
      ? '#22c55e'
      : settings.basic.damageEffectColor === 'yellow'
      ? '#eab308'
      : '#991b1b';
  const damageRgb =
    settings.basic.damageEffectColor === 'green'
      ? 'rgba(34, 197, 94, 0.72)'
      : settings.basic.damageEffectColor === 'yellow'
      ? 'rgba(234, 179, 8, 0.72)'
      : 'rgba(185, 28, 28, 0.78)';
  const crosshairHex =
    settings.crosshair.color === 'green'
      ? '#4ade80'
      : settings.crosshair.color === 'cyan'
      ? '#22d3ee'
      : settings.crosshair.color === 'red'
      ? '#f87171'
      : settings.crosshair.color === 'white'
      ? '#ffffff'
      : '#fcd34d';
  const hitmarkerHex =
    hud.hitmarker === 'head'
      ? '#ef4444'
      : settings.crosshair.hitColor === 'green'
      ? '#4ade80'
      : settings.crosshair.hitColor === 'yellow'
      ? '#facc15'
      : settings.crosshair.hitColor === 'cyan'
      ? '#22d3ee'
      : '#ffffff';

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-20 select-none overflow-hidden text-slate-100 ${
        settings.graphics.notchSafeArea ? 'px-1' : ''
      }`}
    >
      {/* Full-Viewport Touch 360 Camera Layer when in Mobile Touch Control Mode */}
      {useMobileControls && (
        <div
          onPointerDown={handleViewportTouchDown}
          onPointerMove={handleViewportTouchMove}
          onPointerUp={handleViewportTouchEnd}
          onPointerCancel={handleViewportTouchEnd}
          className="pointer-events-auto fixed inset-0 z-0 touch-none bg-transparent"
          aria-label="Touch anywhere to rotate 360 camera"
        />
      )}

      {/* Hit Receive Edge Vignette + Blood Splatters + Directional Damage Indicator Arc */}
      {hud.damageFlashSec > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-hidden"
          style={{
            opacity: Math.min(0.95, hud.damageFlashSec),
            boxShadow: `inset 0 0 105px ${damageRgb}`,
          }}
        >
          <svg
            viewBox="0 0 400 220"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <g fill={damageHex} fillOpacity="0.58">
              <circle cx="28" cy="36" r="14" />
              <circle cx="44" cy="46" r="6" />
              <circle cx="20" cy="58" r="5" />
              <path d="M24 44 L18 76 L26 70 Z" />
              <circle cx="372" cy="42" r="16" />
              <circle cx="354" cy="54" r="7" />
              <path d="M372 52 L380 86 L368 78 Z" />
              <circle cx="34" cy="186" r="17" />
              <circle cx="52" cy="176" r="6" />
              <circle cx="368" cy="182" r="15" />
              <circle cx="346" cy="192" r="6" />
              <circle cx="196" cy="14" r="9" />
              <circle cx="208" cy="206" r="10" />
            </g>
          </svg>
          <svg
            viewBox="0 0 200 200"
            className="relative h-60 w-60"
            style={{ transform: `rotate(${hud.damageIndicatorAngleRad}rad)` }}
          >
            <path
              d="M 62 22 A 86 86 0 0 1 138 22"
              fill="none"
              stroke={damageHex}
              strokeWidth="10"
              strokeLinecap="round"
              strokeOpacity="0.92"
            />
          </svg>
        </div>
      )}

      {/* Top-Center Tactical Compass Bar */}
      {settings.hudExtras.compassEnabled && (
        <div className="pointer-events-none fixed left-1/2 top-2 z-10 flex -translate-x-1/2 items-center gap-2 rounded border border-slate-700/80 bg-slate-950/88 px-3 py-0.5 font-mono text-[10px] font-black text-slate-200">
          <span className="text-slate-500">{Math.round((compassDeg + 315) % 360)}°</span>
          <span className="text-amber-400">
            {compassDir} · {Math.round(compassDeg)}°
          </span>
          <span className="text-slate-500">{Math.round((compassDeg + 45) % 360)}°</span>
        </div>
      )}

      {/* TDM 40-Kill Scoreboard */}
      {isTdmMode && (
        <div className="pointer-events-none fixed left-1/2 top-9 z-10 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-slate-700 bg-slate-950/92 px-4 py-1 text-xs font-black">
          <span className="text-sky-400">BLUE {hud.tdmBlueScore}</span>
          <span className="text-[10px] text-slate-400">/ 40</span>
          <span className="text-rose-400">{hud.tdmRedScore} RED</span>
        </div>
      )}

      {/* TDM 3s Respawn Countdown */}
      {isTdmMode && hud.tdmRespawnSec > 0 && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55">
          <div className="rounded-xl border border-sky-400/70 bg-slate-900 px-6 py-4 text-center shadow-2xl">
            <div className="text-xs font-black uppercase tracking-wider text-sky-300">
              Eliminated · TDM Respawning
            </div>
            <div className="mt-1 font-mono text-3xl font-black text-amber-400">
              {Math.ceil(hud.tdmRespawnSec)}s
            </div>
          </div>
        </div>
      )}

      {/* Training Ground Target Hit Readout */}
      {isTrainingMode && hud.lastTrainingHitDmg !== null && (
        <div className="pointer-events-none fixed left-1/2 top-11 z-10 -translate-x-1/2 rounded border border-emerald-400/60 bg-slate-950/90 px-3 py-1 font-mono text-xs font-black text-emerald-300">
          TARGET HIT: -{hud.lastTrainingHitDmg} DMG · {activeWeaponSpec.name} ({hud.activeScope})
        </div>
      )}

      {/* Tactical Marker Pings */}
      {hud.markers.length > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-10 flex -translate-x-1/2 gap-1.5">
          {hud.markers.slice(0, 2).map((mk) => (
            <div
              key={mk.id}
              className="rounded border border-amber-400/70 bg-slate-950/90 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-300"
            >
              [{mk.kind}] {mk.label}
            </div>
          ))}
        </div>
      )}

      {/* Center Directional Sound & Enemy Footstep Radar Ring */}
      {onGroundCombat && hud.nearbyFootprints.length > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-44 w-44">
            {hud.nearbyFootprints.slice(0, 6).map((fp, i) => {
              const alpha = Math.max(0.28, 1 - fp.distM / 46);
              const strokeCol =
                fp.kind === 'gunfire' ? '#ef4444' : fp.kind === 'vehicle' ? '#38bdf8' : '#f97316';
              return (
                <svg
                  key={`${fp.kind}_${i}`}
                  viewBox="0 0 160 160"
                  className="absolute inset-0 h-44 w-44"
                  style={{
                    transform: `rotate(${fp.angleRelRad}rad)`,
                    opacity: alpha,
                  }}
                >
                  <path
                    d="M 60 14 A 68 68 0 0 1 100 14"
                    fill="none"
                    stroke={strokeCol}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  {/* Dual Boot Print Stamp at Radar Edge */}
                  <ellipse cx="77" cy="11" rx="2.1" ry="3.6" fill={strokeCol} />
                  <ellipse cx="83" cy="13" rx="2.1" ry="3.6" fill={strokeCol} />
                </svg>
              );
            })}
          </div>
        </div>
      )}

      {/* BGMI Top-Center Kill Confirmation Effect Banner */}
      {showKillBanner && hud.lastKillEvent && (
        <div className="pointer-events-none fixed left-1/2 top-24 z-20 -translate-x-1/2">
          <div className="flex items-center gap-2.5 rounded-xl border-2 border-amber-400 bg-slate-950/95 px-4 py-2 shadow-2xl">
            <Skull
              className={`h-5 w-5 ${
                hud.lastKillEvent.headshot ? 'text-rose-400' : 'text-amber-400'
              }`}
            />
            <div className="text-left">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                <span>ELIMINATED {hud.lastKillEvent.victim}</span>
                {hud.lastKillEvent.headshot && (
                  <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                    HEADSHOT
                  </span>
                )}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-300">
                Weapon: {hud.lastKillEvent.weapon}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scope Vignette Overlay */}
      {hud.scoped && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <svg viewBox="0 0 200 200" className="h-[88vmin] w-[88vmin] opacity-90">
            <circle cx="100" cy="100" r="88" fill="none" stroke="#0f172a" strokeWidth="26" />
            <circle cx="100" cy="100" r="75" fill="none" stroke="#f59e0b" strokeWidth="0.9" strokeOpacity="0.85" />
            <line x1="25" y1="100" x2="175" y2="100" stroke="#0f172a" strokeWidth="0.8" />
            <line x1="100" y1="25" x2="100" y2="175" stroke="#0f172a" strokeWidth="0.8" />
            <circle cx="100" cy="100" r="1.5" fill="#ef4444" />
            {hud.hasScope4x && (
              <text x="108" y="92" fontSize="6" fill="#fbbf24" fontWeight="800">
                4X
              </text>
            )}
          </svg>
        </div>
      )}

      {/* Center Crosshair & Hitmarker */}
      {onGroundCombat && (
        <div className="fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div
            className="relative h-8 w-8"
            style={{ transform: `scale(${settings.crosshair.size})` }}
          >
            <span
              className="absolute left-1/2 top-0 h-2 w-0.5 -translate-x-1/2"
              style={{ backgroundColor: crosshairHex }}
            />
            <span
              className="absolute bottom-0 left-1/2 h-2 w-0.5 -translate-x-1/2"
              style={{ backgroundColor: crosshairHex }}
            />
            <span
              className="absolute left-0 top-1/2 h-0.5 w-2 -translate-y-1/2"
              style={{ backgroundColor: crosshairHex }}
            />
            <span
              className="absolute right-0 top-1/2 h-0.5 w-2 -translate-y-1/2"
              style={{ backgroundColor: crosshairHex }}
            />
            {hud.hitmarker !== 'none' && (
              <svg viewBox="0 0 24 24" className="absolute inset-0 h-8 w-8">
                <path
                  d="M4 4L9 9M20 4L15 9M4 20L9 15M20 20L15 15"
                  stroke={hitmarkerHex}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Top-Left 100-Player Alive / Kills / Zone Timer / Level Tier / FPS / Controls */}
      <div className="hr-hud-topbar fixed left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
        <div className="hr-hud-compact flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 text-xs sm:gap-2.5 sm:px-3">
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Alive</span>
            <span className="font-mono text-base font-extrabold tabular-nums text-amber-400">
              {hud.aliveCount}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-slate-500">/{hud.totalCount}</span>
          </div>
          <div className="h-4 w-px bg-slate-700" />
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kills</span>
            <span className="font-mono text-base font-extrabold tabular-nums text-emerald-400">
              {hud.kills}
            </span>
          </div>
          <div className="h-4 w-px bg-slate-700" />
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300">Z{hud.zoneStage}/4</span>
            <span className="tabular-nums text-white">{mins}:{secs}</span>
          </div>
          {settings.graphics.showFps && (
            <>
              <div className="h-4 w-px bg-slate-700" />
              <span className="font-mono text-[10px] font-black text-emerald-300">{hud.fps} FPS</span>
            </>
          )}
          <div className="hidden h-4 w-px bg-slate-700 sm:block" />
          <div className="hidden rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300 sm:block">
            Lv.{hud.playerLevel} · {hud.matchTierName}
          </div>
          <div className="h-4 w-px bg-slate-700" />
          <div className="font-bold uppercase tracking-wider text-sky-300">
            {hud.district === 'LahaulSpiti' ? 'Lahaul-Spiti' : hud.district}
          </div>
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onToggleMute}
          className="pointer-events-auto rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 text-slate-200 hover:border-amber-400"
          aria-label="Toggle Audio"
        >
          {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
        </button>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onOpenSettings}
          className="pointer-events-auto rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 text-slate-200 hover:border-amber-400"
          aria-label="Settings"
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onPause}
          className="pointer-events-auto rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 text-slate-200 hover:border-amber-400"
          aria-label="Pause"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>

      {/* Squadmate HP Status (Top-Left below header) */}
      {hud.squadmates.length > 0 && (
        <div className="fixed left-3 top-14 z-10 flex flex-col gap-1">
          {hud.squadmates.map((mate) => (
            <div
              key={mate.id}
              className="flex w-44 items-center justify-between gap-2 rounded border border-slate-700/80 bg-slate-950/85 px-2.5 py-1 text-[10px]"
            >
              <span
                className={`truncate font-bold ${
                  !mate.alive
                    ? 'text-slate-500 line-through'
                    : mate.knocked
                    ? 'text-rose-400'
                    : 'text-sky-300'
                }`}
              >
                {mate.name}
              </span>
              <div className="flex items-center gap-1.5">
                {mate.knocked && mate.alive && (
                  <span className="font-mono font-black text-rose-400">KNOCK</span>
                )}
                <div className="h-1.5 w-14 overflow-hidden rounded-sm bg-slate-800">
                  <div
                    className={`h-full ${
                      !mate.alive
                        ? 'bg-slate-600'
                        : mate.knocked
                        ? 'bg-rose-500'
                        : 'bg-emerald-400'
                    }`}
                    style={{
                      width: `${!mate.alive ? 0 : mate.knocked ? mate.bleedHp : mate.hp}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Kill Feed */}
      <div
        className={`fixed left-3 z-10 flex flex-col gap-1 ${
          hud.squadmates.length > 0 ? 'top-36' : 'top-14'
        }`}
      >
        {killFeed.slice(0, 3).map((kf) => (
          <div
            key={kf.id}
            className="rounded border-l-2 border-amber-400 bg-slate-950/85 px-2.5 py-1 text-[11px] font-medium text-slate-200"
          >
            <span className="font-bold text-amber-300">{kf.killer}</span>{' '}
            <span className="text-slate-400">[{kf.weapon}]</span>{' '}
            <span className="font-bold text-rose-300">{kf.victim}</span>
          </div>
        ))}
      </div>

      {/* Top-Center Match Phase Banner: 45s Warmup -> 10s C-130 Plane Boarding -> 1400m Jump -> Parachute */}
      {hud.matchPhase === 'warmup' && (
        <div className="fixed left-1/2 top-14 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5">
          <div className="flex items-center gap-3 rounded-lg border border-amber-400/70 bg-slate-950/92 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-xl">
            <span>Himachal Warmup Island · Boarding Plane in {hud.phaseCountdownSec}s</span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onSkipWarmup}
              className="pointer-events-auto rounded bg-amber-500 px-2.5 py-1 text-[10px] font-black text-slate-950 hover:bg-amber-400"
            >
              Board C-130 Now
            </button>
          </div>
        </div>
      )}

      {hud.matchPhase === 'boarding' && (
        <div className="fixed left-1/2 top-14 z-10 flex -translate-x-1/2 flex-col items-center gap-1 rounded-lg border border-sky-400/70 bg-slate-950/92 px-5 py-2 text-center shadow-xl">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-sky-300">
            <Plane className="h-4 w-4 text-amber-400" />
            All {hud.playersInPlane}/100 Players Boarded C-130 Plane · Takeoff in {hud.phaseCountdownSec}s
          </div>
          <div className="text-[10px] text-slate-300">
            Look around Himachal Pradesh in 360° · Pick your landing state
          </div>
        </div>
      )}

      {hud.matchPhase === 'plane' && hud.inPlane && (
        <div className="fixed left-1/2 top-14 z-10 flex -translate-x-1/2 flex-col items-center gap-2">
          <div className="flex w-72 flex-col gap-1.5 rounded-lg border border-amber-400/70 bg-slate-950/92 px-4 py-2 shadow-xl">
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider">
              <span className="flex items-center gap-1.5 text-amber-300">
                <Plane className="h-3.5 w-3.5" />
                {hud.planeDistanceM} / 1,400 m
              </span>
              <span className="text-sky-300">In Plane: {hud.playersInPlane}/100</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.planeProgress * 100)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onPlaneJump}
            className="pointer-events-auto rounded-xl border-2 border-amber-300 bg-amber-500 px-6 py-2.5 text-sm font-black uppercase tracking-widest text-slate-950 shadow-2xl hover:bg-amber-400 active:scale-95"
          >
            {useMobileControls ? 'Jump From Plane' : 'Jump From Plane [Space]'}
          </button>
        </div>
      )}

      {hud.canOpenParachute && (
        <div className="fixed left-1/2 top-16 z-10 flex -translate-x-1/2 flex-col items-center gap-2">
          <div className="rounded-md border border-sky-400/60 bg-slate-950/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-300">
            Skydiving Over {hud.district} — Steer to Target
          </div>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onOpenParachute}
            className="pointer-events-auto rounded-xl border-2 border-emerald-300 bg-emerald-500 px-6 py-2.5 text-sm font-black uppercase tracking-widest text-slate-950 shadow-2xl hover:bg-emerald-400 active:scale-95"
          >
            {useMobileControls ? 'Open Parachute' : 'Open Parachute [Space]'}
          </button>
        </div>
      )}

      {hud.parachuting && (
        <div className="fixed left-1/2 top-16 z-10 -translate-x-1/2 rounded-md border border-amber-400/50 bg-slate-950/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
          Parachute Open — Gliding to {hud.district}
        </div>
      )}

      {/* Top-Right 3D Tilted Himachal Pradesh Relief Minimap & ALL / TEAM Voice Chat */}
      <div className="fixed right-3 top-3 z-10 flex flex-col items-end gap-2">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onOpenMap}
          className="pointer-events-auto rounded-lg border border-slate-700/90 bg-slate-950/90 p-1.5 text-left transition hover:border-amber-400"
          title="Open 3D Himachal Map"
        >
          <div className="mb-1 flex items-center justify-between gap-2 px-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
            <span className="flex items-center gap-1">
              <MapIcon className="h-3 w-3 text-sky-400" />
              Himachal 3D
            </span>
            <span className="rounded bg-amber-500/20 px-1 text-[8px] text-amber-200">
              {useMobileControls ? 'TAP' : 'MAP [M]'}
            </span>
          </div>
          <div
            style={{
              transform: 'perspective(460px) rotateX(22deg)',
              transformOrigin: 'center bottom',
            }}
            className="rounded shadow-[0_8px_16px_rgba(0,0,0,0.65)]"
          >
            <svg width="124" height="124" viewBox="0 0 124 124" className="block rounded bg-[#111916]">
              <defs>
                <linearGradient id="miniRelief" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1e562b" />
                  <stop offset="48%" stopColor="#466c36" />
                  <stop offset="72%" stopColor="#755c3c" />
                  <stop offset="92%" stopColor="#d8e1ec" />
                  <stop offset="100%" stopColor="#f8fafc" />
                </linearGradient>
              </defs>
              {/* Himachal Topographic Relief Silhouette */}
              <path
                d="M 18 26 L 38 12 L 64 9 L 94 18 L 112 40 L 118 70 L 100 86 L 95 110 L 68 117 L 46 102 L 26 96 L 12 68 L 9 42 Z"
                fill="url(#miniRelief)"
                stroke="#64748b"
                strokeWidth="0.7"
              />
              {/* Beas & Satluj Rivers */}
              <path
                d="M 35 10 Q 40 48 36 70 T 64 108 L 90 118"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.8"
                strokeOpacity="0.65"
              />
              {/* Red Bombing Zone Circle */}
              {hud.redZone.active && (
                <circle
                  cx={redZoneMini.x}
                  cy={redZoneMini.y}
                  r={Math.max(4, redZoneMiniR)}
                  fill="rgba(239, 68, 68, 0.34)"
                  stroke="#ef4444"
                  strokeWidth="1.3"
                />
              )}
              {/* Blue Electric Zone Circle */}
              <circle
                cx={zoneMini.x}
                cy={zoneMini.y}
                r={Math.max(2, zoneMiniR)}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.3"
                strokeDasharray="3 2"
              />
              {/* Next Safe White Zone Circle */}
              <circle
                cx={nextZoneMini.x}
                cy={nextZoneMini.y}
                r={Math.max(2, nextZoneMiniR)}
                fill="none"
                stroke="#ffffff"
                strokeWidth="1"
              />
              {/* Air Drop Crates */}
              {hud.airdrops
                .filter((d) => !d.looted)
                .map((d) => {
                  const dp = mapWorldToMini(d.x, d.z);
                  return (
                    <g key={d.id}>
                      <rect
                        x={dp.x - 2.3}
                        y={dp.y - 2.3}
                        width="4.6"
                        height="4.6"
                        fill="#ef4444"
                        stroke="#38bdf8"
                        strokeWidth="0.8"
                      />
                    </g>
                  );
                })}
              {/* C-130 Cargo Plane Dotted Route & Live Plane Marker */}
              {(hud.matchPhase === 'boarding' || (hud.matchPhase === 'plane' && hud.planeProgress < 1)) && (
                <>
                  <line
                    x1={planeStartMini.x}
                    y1={planeStartMini.y}
                    x2={planeEndMini.x}
                    y2={planeEndMini.y}
                    stroke="#f59e0b"
                    strokeWidth="1.1"
                    strokeDasharray="3 2"
                  />
                  <circle cx={planeMini.x} cy={planeMini.y} r="3.2" fill="#f59e0b" stroke="#0f172a" strokeWidth="0.8" />
                </>
              )}
              {HIMACHAL_DROP_ZONES.map((dz) => {
                const p = mapWorldToMini(dz.x, dz.z);
                return (
                  <g key={dz.id}>
                    <circle cx={p.x} cy={p.y} r="1.1" fill="#fde68a" />
                    <text
                      x={p.x + 1.8}
                      y={p.y + 1.2}
                      fontSize="4"
                      fill="#f8fafc"
                      fontWeight="700"
                      stroke="#020617"
                      strokeWidth="0.35"
                      paintOrder="stroke"
                    >
                      {dz.id === 'LahaulSpiti' ? 'Spiti' : dz.id}
                    </text>
                  </g>
                );
              })}
              {/* Nearby Enemy Footprints on Minimap */}
              {hud.nearbyFootprints.map((fp, idx) => {
                const fpPos = mapWorldToMini(fp.x, fp.z);
                return (
                  <g key={`fp_${idx}`}>
                    <circle cx={fpPos.x} cy={fpPos.y} r="2.2" fill="#f97316" fillOpacity="0.85" />
                    <circle cx={fpPos.x} cy={fpPos.y} r="3.5" fill="none" stroke="#fb923c" strokeWidth="0.6" />
                  </g>
                );
              })}
              {hud.actorsForMinimap
                .filter((a) => a.alive)
                .map((a, idx) => {
                  const dist = Math.hypot(a.x - hud.playerX, a.z - hud.playerZ);
                  if (!a.isTeammate && dist > 110) return null;
                  const p = mapWorldToMini(a.x, a.z);
                  return (
                    <circle
                      key={idx}
                      cx={p.x}
                      cy={p.y}
                      r={a.isTeammate ? 2.2 : 1.5}
                      fill={a.isTeammate ? (a.knocked ? '#f43f5e' : '#38bdf8') : '#ef4444'}
                    />
                  );
                })}
              <g
                transform={`translate(${playerMini.x}, ${playerMini.y}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}
              >
                <polygon points="0,-4 3,3 0,1.5 -3,3" fill="#22c55e" stroke="#ffffff" strokeWidth="0.6" />
              </g>
            </svg>
          </div>
        </button>

        {/* Voice Channel Switcher (ALL vs TEAM), Mic Toggle, & Voice Pack */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto flex items-center gap-1 rounded-lg border border-slate-700/90 bg-slate-950/90 p-1 text-[10px] font-extrabold"
        >
          <button
            type="button"
            onClick={() => onChangeVoiceChannel('team')}
            className={`rounded px-2 py-1 uppercase transition ${
              settings.voiceChannel === 'team'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            TEAM
          </button>
          <button
            type="button"
            onClick={() => onChangeVoiceChannel('all')}
            className={`rounded px-2 py-1 uppercase transition ${
              settings.voiceChannel === 'all'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            ALL
          </button>
          <div className="h-4 w-px bg-slate-700" />
          <button
            type="button"
            onClick={onToggleMic}
            className={`flex items-center gap-1 rounded px-2 py-1 ${
              settings.micEnabled
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
            title="Toggle Live Voice Mic"
          >
            {settings.micEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setVoicePackOpen((v) => !v)}
            className={`flex items-center gap-1 rounded px-2 py-1 ${
              voicePackOpen ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-amber-300'
            }`}
            title="Quick Voice Pack"
          >
            <MessageSquare className="h-3.5 w-3.5" />
          </button>
        </div>

        {voicePackOpen && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex w-48 flex-col gap-1 rounded-lg border border-slate-700 bg-slate-950/95 p-1.5 shadow-xl"
          >
            <div className="px-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Voice Pack ({settings.voiceChannel.toUpperCase()})
            </div>
            {VOICE_PACK_LINES.map((line) => (
              <button
                key={line.id}
                type="button"
                onClick={() => {
                  onSendVoicePack(line.id, line.text);
                  setVoicePackOpen(false);
                }}
                className="rounded bg-slate-900 px-2 py-1.5 text-left text-[11px] font-bold text-slate-200 hover:bg-amber-500/20 hover:text-amber-300"
              >
                {line.label}
              </button>
            ))}
          </div>
        )}

        {/* Recent Incoming Voice Radio Captions */}
        {voiceMessages.slice(0, 2).map((vm) => (
          <div
            key={vm.id}
            className="max-w-[210px] rounded border border-slate-700/80 bg-slate-950/90 px-2.5 py-1 text-[10px]"
          >
            <span className={vm.channel === 'all' ? 'font-bold text-amber-400' : 'font-bold text-sky-400'}>
              [{vm.channel.toUpperCase()}] {vm.senderName}:
            </span>{' '}
            <span className="text-slate-200">{vm.text}</span>
          </div>
        ))}
      </div>

      {hud.redZone.active && (
        <div className="fixed left-1/2 top-16 z-10 flex -translate-x-1/2 items-center gap-2 rounded-md border border-red-500 bg-red-950/92 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-red-200 shadow-lg">
          <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
          <span>Red Bombing Zone Active — Take Cover Inside a Pahadi House!</span>
        </div>
      )}

      {hud.outsideZoneWarning && (
        <div className="fixed left-1/2 top-24 z-10 -translate-x-1/2 rounded-md border border-sky-400 bg-sky-950/92 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-sky-200">
          Outside Blue Zone {hud.zoneStage} — Taking Health Damage! Run Inside White Circle
        </div>
      )}

      {hud.knocked && (
        <div className="fixed bottom-32 left-1/2 z-10 flex w-64 -translate-x-1/2 flex-col items-center gap-1 rounded-lg border border-rose-500 bg-rose-950/95 px-4 py-2 text-center">
          <div className="text-xs font-black uppercase tracking-wider text-rose-300">
            KNOCKED DOWN · CRAWL TO COVER
          </div>
          <div className="h-2 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-rose-500" style={{ width: `${hud.bleedHp}%` }} />
          </div>
          <div className="font-mono text-[10px] text-rose-200">
            Bleedout {hud.bleedHp}% · Waiting for Squadmate Revive
          </div>
        </div>
      )}

      {/* Contextual Action Prompts: Revive / AirDrop / Vehicle / Door / Floor Loot */}
      {!hud.inPlane && !hud.freefalling && !hud.parachuting && !hud.knocked && hud.nearbyKnockedTeammate ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-28 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-1"
        >
          <button
            type="button"
            onPointerDown={() => onReviveHold(true)}
            onPointerUp={() => onReviveHold(false)}
            onPointerLeave={() => onReviveHold(false)}
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-emerald-400 bg-slate-950/95 px-4 py-2 text-xs font-black uppercase tracking-wider text-emerald-300 shadow-lg"
          >
            <HeartHandshake className="h-4 w-4" />
            {useMobileControls
              ? `Hold to Revive ${hud.nearbyKnockedTeammate.name}`
              : `Hold [R] Revive ${hud.nearbyKnockedTeammate.name}`}
          </button>
          {hud.reviveProgress > 0 && (
            <div className="h-2 w-44 overflow-hidden rounded bg-slate-900">
              <div
                className="h-full bg-emerald-400"
                style={{ width: `${Math.round(hud.reviveProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.nearbyAirDrop ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onInteract}
          className="pointer-events-auto fixed bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border-2 border-amber-400 bg-slate-950/95 px-4 py-2 text-xs font-black uppercase tracking-wider text-amber-300 shadow-xl"
        >
          <PackageOpen className="h-4 w-4 text-rose-400" />
          {useMobileControls
            ? 'Loot Air Drop (AWM/M249 + Lv.3)'
            : 'Loot Air Drop (AWM/M249 + Lv.3) [F]'}
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.inVehicle ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onToggleVehicle}
          className="pointer-events-auto fixed bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2.5 rounded-lg border border-sky-400 bg-slate-950/95 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-sky-300 shadow-lg"
        >
          <Car className="h-4 w-4" />
          <span className="font-mono tabular-nums">{hud.vehicleSpeedKmh} km/h</span>
          <span className="text-slate-400">|</span>
          <span>{useMobileControls ? 'Exit Car' : 'Exit Car [F]'}</span>
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.nearbyDoor ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onToggleDoor}
          className="pointer-events-auto fixed bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-lg"
        >
          <DoorOpen className="h-4 w-4" />
          {hud.nearbyDoor.open
            ? useMobileControls
              ? 'Close House Door'
              : 'Close House Door [F]'
            : useMobileControls
            ? 'Open House Door'
            : 'Open House Door [F]'}
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.nearbyLoot ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onInteract}
          className="pointer-events-auto fixed bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-amber-300 shadow-lg"
        >
          <PackageOpen className="h-4 w-4" />
          {useMobileControls
            ? `Loot ${formatLootLabel(hud.nearbyLoot.kind, hud.nearbyLoot)}`
            : `Loot ${formatLootLabel(hud.nearbyLoot.kind, hud.nearbyLoot)} [F]`}
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.nearbyVehicle ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onToggleVehicle}
          className="pointer-events-auto fixed bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-emerald-400 bg-slate-950/95 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-emerald-300 shadow-lg"
        >
          <Car className="h-4 w-4" />
          {useMobileControls
            ? `Drive ${hud.nearbyVehicle.kind.toUpperCase()}`
            : `Drive ${hud.nearbyVehicle.kind.toUpperCase()} [F]`}
        </button>
      ) : null}

      {/* Bottom-Center Weapons, Bag/Attachments & HP/Armor/Ammo */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed bottom-3 left-1/2 z-10 flex max-w-[94vw] -translate-x-1/2 flex-col items-center gap-1.5"
      >
        {/* Quick Scope Magnification Bar */}
        {scopeMenuOpen && settings.basic.quickScopeSwitch && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/95 p-1">
            {SCOPE_MAGNIFICATIONS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  onSelectScope(sc.id);
                  setScopeMenuOpen(false);
                }}
                className={`rounded px-2 py-1 text-[10px] font-black uppercase ${
                  hud.activeScope === sc.id && !hud.cantedActive
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {sc.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                onToggleCanted();
                setScopeMenuOpen(false);
              }}
              className={`rounded px-2 py-1 text-[10px] font-black uppercase ${
                hud.cantedActive ? 'bg-cyan-400 text-slate-950' : 'text-cyan-300 hover:bg-slate-800'
              }`}
            >
              Canted
            </button>
          </div>
        )}

        <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto px-1">
          {ALL_WEAPON_IDS.map((wId) => {
            const spec = WEAPON_SPECS[wId];
            const active = hud.weapon === wId;
            return (
              <button
                key={wId}
                type="button"
                onClick={() => onSwitchWeapon(wId)}
                className={`shrink-0 rounded border px-2 py-1 text-[10px] font-bold transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                    : 'border-slate-700 bg-slate-950/85 text-slate-400 hover:text-slate-200'
                }`}
              >
                {spec.slot}.{spec.name.split(' ')[0]}
              </button>
            );
          })}
          {!useMobileControls && (
            <>
              <button
                type="button"
                onClick={onTogglePerspective}
                className="shrink-0 rounded border border-sky-500/60 bg-slate-950/85 px-2 py-1 text-[10px] font-black uppercase text-sky-300 hover:bg-sky-950"
              >
                {hud.perspective.toUpperCase()}
              </button>
              {settings.basic.quickScopeSwitch && (
                <button
                  type="button"
                  onClick={() => setScopeMenuOpen((v) => !v)}
                  className="shrink-0 rounded border border-amber-500/60 bg-slate-950/85 px-2 py-1 text-[10px] font-black uppercase text-amber-300"
                >
                  {hud.cantedActive ? 'Canted' : hud.activeScope.toUpperCase()}
                </button>
              )}
              <button
                type="button"
                onClick={() => onThrowGrenade('frag')}
                className="flex shrink-0 items-center gap-1 rounded border border-orange-500/70 bg-slate-950/85 px-2 py-1 text-[10px] font-bold text-orange-300 hover:bg-orange-950"
                title="Throw Frag Grenade [G]"
              >
                <Flame className="h-3.5 w-3.5" />
                <span className="tabular-nums">{hud.fragCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onThrowGrenade('smoke')}
                className="flex shrink-0 items-center gap-1 rounded border border-slate-500 bg-slate-950/85 px-2 py-1 text-[10px] font-bold text-slate-300 hover:bg-slate-800"
                title="Throw Smoke Grenade [B]"
              >
                <Wind className="h-3.5 w-3.5" />
                <span className="tabular-nums">{hud.smokeCount}</span>
              </button>
              <button
                type="button"
                onClick={onMedkit}
                className="flex shrink-0 items-center gap-1 rounded border border-emerald-600/70 bg-slate-950/85 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-950"
              >
                <HeartPulse className="h-3.5 w-3.5" />
                <span className="tabular-nums">{hud.medkits}</span>
              </button>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-700/90 bg-slate-950/92 px-2.5 py-1.5">
          {/* Authentic Real Weapon Silhouette + Caliber */}
          <div className="hidden items-center gap-2 sm:flex">
            <WeaponSilhouette weaponId={hud.weapon} className="h-7 w-20 shrink-0" />
            <div className="leading-tight">
              <div className="text-[10px] font-black uppercase text-white">
                {activeWeaponSpec.name}
              </div>
              <div className="font-mono text-[9px] font-bold text-amber-400">
                {activeWeaponSpec.caliber}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:hidden">
            <WeaponSilhouette weaponId={hud.weapon} className="h-5 w-14 shrink-0" />
            <span className="font-mono text-[9px] font-bold text-amber-300">
              {activeWeaponSpec.caliber}
            </span>
          </div>

          <div className="h-5 w-px bg-slate-700" />

          <button
            type="button"
            onClick={() => setBagOpen((v) => !v)}
            className="flex items-center gap-1 rounded bg-purple-950/60 px-1.5 py-1 text-[10px] font-bold text-purple-300 hover:bg-purple-900/70"
            title="Open Backpack & Scope Attachments"
          >
            <Backpack className="h-3.5 w-3.5" />
            <span>Lv.{hud.bagLevel}</span>
          </button>
          {(hud.hasScope4x || hud.hasComp || hud.hasExtMag) && (
            <div className="hidden items-center gap-1 font-mono text-[9px] font-bold text-cyan-300 sm:flex">
              {hud.hasScope4x && <span className="rounded bg-cyan-950 px-1">4X</span>}
              {hud.hasComp && <span className="rounded bg-cyan-950 px-1">CMP</span>}
              {hud.hasExtMag && <span className="rounded bg-cyan-950 px-1">EXT</span>}
            </div>
          )}
          <div className="h-5 w-px bg-slate-700" />
          <div className="flex items-center gap-1">
            <Shield className="h-3.5 w-3.5 text-sky-400" />
            <span className="w-5 font-mono text-[11px] font-bold tabular-nums text-sky-300">{hud.armor}</span>
          </div>
          <div className="h-2.5 w-16 overflow-hidden rounded-sm bg-slate-800 sm:w-28">
            <div
              className={`h-full transition-all duration-150 ${
                hud.hp > 50 ? 'bg-emerald-500' : hud.hp > 25 ? 'bg-amber-400' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hud.hp))}%` }}
            />
          </div>
          <span className="w-6 font-mono text-[11px] font-extrabold tabular-nums text-white">{hud.hp}</span>

          <div className="h-5 w-px bg-slate-700" />

          <div className="flex items-center gap-1.5">
            <div className="font-mono text-xs font-black tabular-nums text-amber-300">
              {hud.reloading ? 'RELOAD...' : `${hud.ammoInMag} / ${hud.reserveAmmo}`}
            </div>
            <button
              type="button"
              onClick={onReload}
              className={`flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-black uppercase transition active:scale-95 ${
                hud.reloading
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
              }`}
              title={useMobileControls ? 'Reload Ammo' : 'Reload Ammo [R]'}
            >
              <RotateCw className="h-3 w-3" />
              <span>{useMobileControls ? 'Reload' : 'Reload [R]'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* DESKTOP CONTROLS MODE vs MOBILE CUSTOM TOUCH HUD */}
      {!useMobileControls ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed bottom-3 right-3 z-10 flex flex-col items-end gap-1.5"
        >
          {onGroundCombat && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleCrouch}
                className={`rounded border px-2 py-1 text-[10px] font-extrabold uppercase ${
                  hud.posture === 'crouch'
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-600 bg-slate-950/90 text-slate-200'
                }`}
              >
                Crouch [C]
              </button>
              <button
                type="button"
                onClick={onToggleProne}
                className={`rounded border px-2 py-1 text-[10px] font-extrabold uppercase ${
                  hud.posture === 'prone'
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-600 bg-slate-950/90 text-slate-200'
                }`}
              >
                Prone [Z]
              </button>
              {settings.peekEnabled && (
                <>
                  <button
                    type="button"
                    onPointerDown={() => onPeek(-1, true)}
                    onPointerUp={() => settings.peekMode === 'hold' && onPeek(-1, false)}
                    className={`rounded border px-2 py-1 text-[10px] font-extrabold uppercase ${
                      hud.peekLean < -0.25
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-600 bg-slate-950/90 text-slate-200'
                    }`}
                  >
                    Peek-L [Q]
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onPeek(1, true)}
                    onPointerUp={() => settings.peekMode === 'hold' && onPeek(1, false)}
                    className={`rounded border px-2 py-1 text-[10px] font-extrabold uppercase ${
                      hud.peekLean > 0.25
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-600 bg-slate-950/90 text-slate-200'
                    }`}
                  >
                    Peek-R [E]
                  </button>
                </>
              )}
            </div>
          )}
          <div className="pointer-events-none rounded bg-slate-950/85 px-2.5 py-1 text-[10px] font-medium tracking-wide text-slate-300">
            {hud.pointerLocked
              ? 'WASD Move · C Crouch · Z Prone · Q/E Peek · V/RMB Scope · F Door/Loot/Car · Space Jump/Parachute · G/B Nades · R Reload/Revive'
              : 'Click View for 360° Mouse Aim · C Crouch · Z Prone · Q/E Peek · F Door/Loot · Space Jump/Chute'}
          </div>
        </div>
      ) : (
        <div className="pointer-events-none fixed inset-0 z-10">
          {/* Virtual Joystick (movable & viewport-responsive via mobileScale) */}
          {!hud.inPlane && (() => {
            const j = getLayout('joystick');
            const sz = Math.round(92 * j.scale * mobileScale);
            return (
              <div
                onPointerDown={handleJoyStart}
                onPointerMove={handleJoyMove}
                onPointerUp={handleJoyEnd}
                onPointerCancel={handleJoyEnd}
                style={{
                  left: `${j.xPct}%`,
                  top: `${j.yPct}%`,
                  width: `${sz}px`,
                  height: `${sz}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`pointer-events-auto fixed flex touch-none items-center justify-center rounded-full border-2 ${presetRing}`}
              >
                <div
                  className="h-9 w-9 rounded-full border border-amber-300 bg-amber-400/75"
                  style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
                />
              </div>
            );
          })()}

          {/* Contextual Jump / Jump Plane / Open Parachute Button */}
          {(() => {
            const item = getLayout('jump');
            const sz = Math.round(48 * item.scale * mobileScale);
            const label = hud.inPlane ? 'JUMP' : hud.canOpenParachute ? 'CHUTE' : 'JUMP';
            return (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                style={{
                  left: `${item.xPct}%`,
                  top: `${item.yPct}%`,
                  width: `${sz}px`,
                  height: `${sz}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[9px] font-black uppercase shadow-lg active:scale-95 ${
                  hud.inPlane || hud.canOpenParachute
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : presetRing
                }`}
              >
                {label}
              </button>
            );
          })()}

          {/* Ground Combat Custom Finger Buttons */}
          {onGroundCombat && (
            <>
              {(['fire_left', 'fire_right'] as const).map((fid) => {
                if (
                  fid === 'fire_left' &&
                  (settings.basic.leftFireMode === 'close' ||
                    (settings.basic.leftFireMode === 'scope' && !hud.scoped))
                ) {
                  return null;
                }
                const item = getLayout(fid);
                if (item.visible === false) return null;
                const sz = Math.round(58 * item.scale * mobileScale);
                return (
                  <button
                    key={fid}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onMobileFire(true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      onMobileFire(false);
                    }}
                    onPointerCancel={() => onMobileFire(false)}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      opacity: item.opacity ?? 0.92,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="pointer-events-auto fixed flex touch-none items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/90 text-[10px] font-black uppercase text-slate-950 shadow-lg active:scale-95"
                  >
                    FIRE
                  </button>
                );
              })}

              {/* FPP / TPP Switch + Slide + Tactical Mark + Sprint Lock */}
              {settings.advanced.fppSwap && (() => {
                const item = getLayout('fpp_tpp');
                if (!item || item.visible === false) return null;
                const sz = Math.round(38 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onTogglePerspective();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      opacity: item.opacity ?? 0.88,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase ${presetRing}`}
                  >
                    {hud.perspective.toUpperCase()}
                  </button>
                );
              })()}

              {(isTdmMode || isTrainingMode || settings.basic.slideArena) && (() => {
                const item = getLayout('slide');
                if (!item || item.visible === false) return null;
                const sz = Math.round(40 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onTriggerSlide();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      opacity: item.opacity ?? 0.88,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase ${
                      hud.sliding ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                    }`}
                  >
                    Slide
                  </button>
                );
              })()}

              {settings.advanced.universalMark && (() => {
                const item = getLayout('mark');
                if (!item || item.visible === false) return null;
                const sz = Math.round(38 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setMarkMenuOpen((v) => !v);
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      opacity: item.opacity ?? 0.88,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase ${presetRing}`}
                  >
                    Mark
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('sprint_lock');
                if (!item || item.visible === false) return null;
                const sz = Math.round(36 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleAutoSprint();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      opacity: item.opacity ?? 0.85,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[7px] font-black uppercase ${
                      hud.autoSprinting ? 'border-emerald-300 bg-emerald-500 text-slate-950' : presetRing
                    }`}
                  >
                    Run
                  </button>
                );
              })()}

              {/* Scope */}
              {(() => {
                const item = getLayout('scope');
                if (item.visible === false) return null;
                const sz = Math.round(50 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onScope();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      opacity: item.opacity ?? 0.92,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 active:scale-95 ${
                      hud.scoped ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                    }`}
                  >
                    <Crosshair className="h-4 w-4" />
                  </button>
                );
              })()}

              {settings.basic.quickScopeSwitch && (() => {
                const item = getLayout('quick_scope');
                if (!item || item.visible === false) return null;
                const sz = Math.round(38 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setScopeMenuOpen((v) => !v);
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      opacity: item.opacity ?? 0.88,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase ${presetRing}`}
                  >
                    {hud.activeScope.replace('red_dot', 'RD')}
                  </button>
                );
              })()}

              {/* Crouch & Prone */}
              {(() => {
                const item = getLayout('crouch');
                const sz = Math.round(44 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleCrouch();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase active:scale-95 ${
                      hud.posture === 'crouch' ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                    }`}
                  >
                    Crouch
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('prone');
                const sz = Math.round(44 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleProne();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase active:scale-95 ${
                      hud.posture === 'prone' ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                    }`}
                  >
                    Prone
                  </button>
                );
              })()}

              {/* Peek Left / Peek Right */}
              {settings.peekEnabled && (
                <>
                  {(() => {
                    const item = getLayout('peek_left');
                    const sz = Math.round(42 * item.scale * mobileScale);
                    return (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onPeek(-1, true);
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          if (settings.peekMode === 'hold') onPeek(-1, false);
                        }}
                        onPointerCancel={() => settings.peekMode === 'hold' && onPeek(-1, false)}
                        style={{
                          left: `${item.xPct}%`,
                          top: `${item.yPct}%`,
                          width: `${sz}px`,
                          height: `${sz}px`,
                          transform: 'translate(-50%, -50%)',
                        }}
                        className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase ${
                          hud.peekLean < -0.25 ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                        }`}
                      >
                        Peek-L
                      </button>
                    );
                  })()}
                  {(() => {
                    const item = getLayout('peek_right');
                    const sz = Math.round(42 * item.scale * mobileScale);
                    return (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onPeek(1, true);
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          if (settings.peekMode === 'hold') onPeek(1, false);
                        }}
                        onPointerCancel={() => settings.peekMode === 'hold' && onPeek(1, false)}
                        style={{
                          left: `${item.xPct}%`,
                          top: `${item.yPct}%`,
                          width: `${sz}px`,
                          height: `${sz}px`,
                          transform: 'translate(-50%, -50%)',
                        }}
                        className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 text-[8px] font-black uppercase ${
                          hud.peekLean > 0.25 ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                        }`}
                      >
                        Peek-R
                      </button>
                    );
                  })()}
                </>
              )}

              {/* Reload, Medkit, Frag, Smoke */}
              {(() => {
                const item = getLayout('reload');
                const sz = Math.round(42 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onReload();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex items-center justify-center rounded-full border-2 active:scale-95 ${presetRing}`}
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('medkit');
                const sz = Math.round(40 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onMedkit();
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex flex-col items-center justify-center rounded-full border-2 text-[8px] font-black ${presetRing}`}
                  >
                    <HeartPulse className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{hud.medkits}</span>
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('frag');
                const sz = Math.round(40 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onThrowGrenade('frag');
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex flex-col items-center justify-center rounded-full border-2 text-[8px] font-black ${presetRing}`}
                  >
                    <Flame className="h-3.5 w-3.5 text-orange-400" />
                    <span>{hud.fragCount}</span>
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('smoke');
                const sz = Math.round(40 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onThrowGrenade('smoke');
                    }}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      width: `${sz}px`,
                      height: `${sz}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`pointer-events-auto fixed flex flex-col items-center justify-center rounded-full border-2 text-[8px] font-black ${presetRing}`}
                  >
                    <Wind className="h-3.5 w-3.5 text-slate-300" />
                    <span>{hud.smokeCount}</span>
                  </button>
                );
              })()}
            </>
          )}

          {/* Vehicle Horn & Nitro Boost Buttons when driving */}
          {hud.inVehicle && (
            <>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onTriggerHorn();
                }}
                style={{ left: '72%', top: '64%', width: '44px', height: '44px', transform: 'translate(-50%, -50%)' }}
                className="pointer-events-auto fixed flex items-center justify-center rounded-full border-2 border-amber-300 bg-slate-950/90 text-[9px] font-black uppercase text-amber-300"
              >
                Horn
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onVehicleBoost(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onVehicleBoost(false);
                }}
                onPointerCancel={() => onVehicleBoost(false)}
                style={{ left: '88%', top: '64%', width: '50px', height: '50px', transform: 'translate(-50%, -50%)' }}
                className="pointer-events-auto fixed flex items-center justify-center rounded-full border-2 border-sky-400 bg-sky-500/30 text-[9px] font-black uppercase text-sky-200"
              >
                Nitro
              </button>
            </>
          )}
        </div>
      )}

      {/* Mark Radial Strip */}
      {markMenuOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed left-1/2 top-28 z-30 flex -translate-x-1/2 gap-1.5 rounded-lg border border-amber-400/70 bg-slate-950/95 p-1.5 shadow-xl"
        >
          {(
            [
              { k: 'enemy', lbl: 'Enemy Ahead' },
              { k: 'loot', lbl: 'Supplies' },
              { k: 'defend', lbl: 'Defend' },
              { k: 'move', lbl: 'Move' },
            ] as const
          ).map((m) => (
            <button
              key={m.k}
              type="button"
              onClick={() => {
                onPlaceMarker(m.k);
                setMarkMenuOpen(false);
              }}
              className="rounded bg-slate-800 px-2.5 py-1 text-[10px] font-black uppercase text-amber-300 hover:bg-amber-500 hover:text-slate-950"
            >
              {m.lbl}
            </button>
          ))}
        </div>
      )}

      {/* Backpack & Optics Drawer Modal */}
      {bagOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
                <Backpack className="h-4 w-4" />
                Tactical Backpack (Lv.{hud.bagLevel})
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                className="rounded bg-slate-800 px-2 py-1 text-xs font-bold text-slate-300 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                <div className="font-bold text-white">
                  Weapon: {activeWeaponSpec.name} ({activeWeaponSpec.caliber})
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  Mag: {hud.ammoInMag} / Reserve: {hud.reserveAmmo} · Armor: {hud.armor} · Medkits: {hud.medkits} · Frags: {hud.fragCount} · Smoke: {hud.smokeCount}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-black uppercase text-sky-300">
                  Equip Optic Magnification
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SCOPE_MAGNIFICATIONS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onSelectScope(sc.id)}
                      className={`rounded border px-2.5 py-1 text-[11px] font-black uppercase ${
                        hud.activeScope === sc.id && !hud.cantedActive
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={onToggleCanted}
                    className={`rounded border px-2.5 py-1 text-[11px] font-black uppercase ${
                      hud.cantedActive
                        ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                        : 'border-slate-700 bg-slate-950 text-cyan-300'
                    }`}
                  >
                    Canted Sight
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
