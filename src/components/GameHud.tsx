import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Car,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Crown,
  DoorOpen,
  Flame,
  Hand,
  HeartHandshake,
  LogOut,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PackageOpen,
  Plane,
  Radio,
  RotateCw,
  Settings,
  Skull,
  Smile,
  Sun,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type { HudSnapshot } from '../game/GameEngine.ts';
import {
  EMOTE_CATALOG,
  SCOPE_MAGNIFICATIONS,
  HIMACHAL_DROP_ZONES,
  HIMACHAL_HISTORIC_SITES,
  VEHICLE_SPEC_MAP,
  VOICE_PACK_LINES,
  WEAPON_SPECS,
  ZONE_SCHEDULE_10MIN,
  getAttachmentSpec,
  type ActiveWeaponSlot,
  type AttachmentId,
  type EmoteId,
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
import { ARMOR_LEVEL_STATS } from '../shared/combat.ts';
import { ControlButtonIcon } from './ControlIcons.tsx';
import { EmoteIcon, MatchItemIcon } from './GameItemIcons.tsx';
import { HimachalCrest } from './HimachalCrest.tsx';
import { WeaponSilhouette } from './WeaponSilhouette.tsx';
import { useFullscreenStatus } from '../utils/fullscreen.ts';

interface GameHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  killFeed: KillFeedItem[];
  voiceMessages: VoiceChatMessage[];
  muted: boolean;
  isTouchDevice: boolean;
  isRotatedPortrait?: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestExit?: () => void;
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
  onPlaneJump: () => void;
  onOpenParachute: () => void;
  onToggleCrouch: () => void;
  onToggleProne: () => void;
  onReload: () => void;
  onCycleFireMode?: () => void;
  onMedkit: () => void;
  onUseConsumable: (kind: 'medkit' | 'firstaid' | 'bandage' | 'cooldrink' | 'painkiller') => void;
  onThrowGrenade: (kind: 'frag' | 'smoke' | 'molotov') => void;
  onPlayEmote: (emoteId: EmoteId) => void;
  onReviveHold: (holding: boolean) => void;
  onInteract: () => void;
  onToggleDoor: () => void;
  onToggleVehicle: () => void;
  onSwitchWeapon: (weapon: WeaponId) => void;
  onSelectSlot: (slot: ActiveWeaponSlot) => void;
  onTogglePerspective: () => void;
  onSelectScope: (scope: ScopeMagnification) => void;
  onToggleCanted: () => void;
  onPlaceMarker: (kind: TacticalMarker['kind']) => void;
  onTriggerHorn: () => void;
  onVehicleBoost: (active: boolean) => void;
  onTriggerSlide: () => void;
  onToggleAutoSprint: () => void;
  onToggleFollowLeader?: (following: boolean) => void;
  onToggleVoiceSpeaker?: () => void;
  voiceMicStatus?: 'idle' | 'connecting' | 'live' | 'denied' | 'unavailable';
  onCycleSpectate?: (dir: -1 | 1) => void;
  onRecallSquad?: () => void;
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
    case 'vest1':
      return 'Lv.1 Police Vest';
    case 'vest2':
      return 'Lv.2 Tactical Vest';
    case 'vest3':
      return 'Lv.3 Military Vest';
    case 'helmet1':
      return 'Lv.1 Motorcycle Helmet';
    case 'helmet2':
      return 'Lv.2 Military Helmet';
    case 'helmet3':
      return 'Lv.3 Spetsnaz Helmet';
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
    case 'molotov':
      return 'Molotov Cocktail';
    case 'medkit':
      return 'Medical Kit';
    case 'firstaid':
      return 'First Aid Kit';
    case 'bandage':
      return 'Bandage';
    case 'cooldrink':
      return 'Cool Drink';
    case 'painkiller':
      return 'Painkillers';
    case 'armor':
      return 'Kevlar Vest';
    case 'helmet':
      return 'Combat Helmet';
    case 'ammo':
      return 'Ammo Box (+60)';
    case 'jerrycan':
      return 'Fuel Jerrycan';
    case 'repairkit':
      return 'Vehicle Repair Kit';
    default: {
      const att = getAttachmentSpec(kind as AttachmentId);
      if (att) return att.name;
      return WEAPON_SPECS[kind as WeaponId]?.name ?? kind;
    }
  }
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settings,
  killFeed,
  voiceMessages,
  muted,
  isTouchDevice,
  isRotatedPortrait = false,
  onToggleMute,
  onPause,
  onRequestExit,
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
  onPlaneJump,
  onOpenParachute,
  onToggleCrouch,
  onToggleProne,
  onReload,
  onCycleFireMode,
  onMedkit,
  onUseConsumable,
  onThrowGrenade,
  onPlayEmote,
  onReviveHold,
  onInteract,
  onToggleDoor,
  onToggleVehicle,
  onSwitchWeapon: _onSwitchWeapon,
  onSelectSlot,
  onTogglePerspective,
  onSelectScope,
  onToggleCanted,
  onPlaceMarker,
  onTriggerHorn,
  onVehicleBoost,
  onTriggerSlide,
  onToggleAutoSprint,
  onToggleFollowLeader,
  onToggleVoiceSpeaker,
  voiceMicStatus = 'idle',
  onCycleSpectate,
  onRecallSquad,
}) => {
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const lastJoyVecRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const [joyAnchorPct, setJoyAnchorPct] = useState<{ xPct: number; yPct: number } | null>(null);
  const [voicePackOpen, setVoicePackOpen] = useState(false);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const [markMenuOpen, setMarkMenuOpen] = useState(false);
  const [mobileScale, setMobileScale] = useState(1);
  const { isFullscreen, toggleFullscreen } = useFullscreenStatus();

  const joyPointerIdRef = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const aimPointerIdRef = useRef<number | null>(null);
  const aimLast = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const compute = () => {
      const w = isRotatedPortrait ? window.innerHeight : window.innerWidth;
      const h = isRotatedPortrait ? window.innerWidth : window.innerHeight;
      setMobileScale(Math.min(1, Math.max(0.62, Math.min(w / 760, h / 410))));
    };
    compute();
    window.addEventListener('resize', compute);
    window.addEventListener('orientationchange', compute);
    window.visualViewport?.addEventListener('resize', compute);
    return () => {
      window.removeEventListener('resize', compute);
      window.removeEventListener('orientationchange', compute);
      window.visualViewport?.removeEventListener('resize', compute);
    };
  }, [isRotatedPortrait]);

  const useMobileControls =
    settings.controlMode === 'mobile' || (settings.controlMode === 'auto' && isTouchDevice);

  const resetJoyState = () => {
    joyPointerIdRef.current = null;
    joyOrigin.current = null;
    setJoyAnchorPct(null);
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    if (lastJoyVecRef.current.x !== 0 || lastJoyVecRef.current.z !== 0) {
      lastJoyVecRef.current.x = 0;
      lastJoyVecRef.current.z = 0;
      onMobileMove(0, 0);
    }
  };

  useEffect(() => {
    if (
      !useMobileControls ||
      hud.inPlane ||
      hud.matchPhase === 'boarding' ||
      hud.matchPhase === 'warmup'
    ) {
      resetJoyState();
      aimPointerIdRef.current = null;
      aimLast.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useMobileControls, isRotatedPortrait, hud.inPlane, hud.matchPhase]);

  useEffect(() => {
    const clearAllPointers = () => {
      if (joyPointerIdRef.current !== null) {
        resetJoyState();
      }
      aimPointerIdRef.current = null;
      aimLast.current = null;
    };
    const onWinPointerEnd = (ev: PointerEvent) => {
      if (joyPointerIdRef.current === ev.pointerId) {
        resetJoyState();
      }
      if (aimPointerIdRef.current === ev.pointerId) {
        aimPointerIdRef.current = null;
        aimLast.current = null;
      }
    };
    const onVisChange = () => {
      if (document.hidden) clearAllPointers();
    };
    window.addEventListener('blur', clearAllPointers);
    window.addEventListener('pointerup', onWinPointerEnd);
    window.addEventListener('pointercancel', onWinPointerEnd);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      clearAllPointers();
      window.removeEventListener('blur', clearAllPointers);
      window.removeEventListener('pointerup', onWinPointerEnd);
      window.removeEventListener('pointercancel', onWinPointerEnd);
      document.removeEventListener('visibilitychange', onVisChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateJoyFromPointer = (clientX: number, clientY: number) => {
    if (!joyOrigin.current) return;
    const rawDx = clientX - joyOrigin.current.x;
    const rawDy = clientY - joyOrigin.current.y;
    const dx = isRotatedPortrait ? rawDy : rawDx;
    const dy = isRotatedPortrait ? -rawDx : rawDy;
    const maxR = Math.round(34 * mobileScale);
    const dist = Math.hypot(dx, dy);
    const clamped = dist > maxR ? maxR / dist : 1;
    const nx = dx * clamped;
    const ny = dy * clamped;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0px)`;
    }
    const normDist = Math.min(1, dist / maxR);
    const deadzone = 0.08;
    if (normDist <= deadzone) {
      if (lastJoyVecRef.current.x !== 0 || lastJoyVecRef.current.z !== 0) {
        lastJoyVecRef.current.x = 0;
        lastJoyVecRef.current.z = 0;
        onMobileMove(0, 0);
      }
      return;
    }
    // Slight aggressive response curve so pushing joystick immediately feels fast & snappy
    const scaled = Math.min(1, Math.pow((normDist - deadzone) / (1 - deadzone), 0.85));
    const dirX = dist > 0.001 ? nx / dist : 0;
    const dirY = dist > 0.001 ? ny / dist : 0;
    const mx = dirX * scaled;
    const mz = dirY * scaled;
    if (
      Math.abs(mx - lastJoyVecRef.current.x) > 0.004 ||
      Math.abs(mz - lastJoyVecRef.current.z) > 0.004
    ) {
      lastJoyVecRef.current.x = mx;
      lastJoyVecRef.current.z = mz;
      onMobileMove(mx, mz);
    }
  };

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerIdRef.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    joyPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoyFromPointer(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoyFromPointer(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    resetJoyState();
  };

  // Full-Viewport Touch Controls: Left Half = Dynamic Floating Movement Joystick, Right Half = 360 Camera Look
  const handleViewportTouchDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!useMobileControls) return;
    if (settings.controlMode === 'auto' && e.pointerType === 'mouse') return;
    const winW = Math.max(1, window.innerWidth);
    const winH = Math.max(1, window.innerHeight);
    const xFrac = isRotatedPortrait ? e.clientY / winH : e.clientX / winW;
    const yFrac = isRotatedPortrait ? (winW - e.clientX) / winW : e.clientY / winH;

    if (!hud.inPlane && hud.matchPhase !== 'boarding' && xFrac < 0.5 && joyPointerIdRef.current === null) {
      joyPointerIdRef.current = e.pointerId;
      joyOrigin.current = { x: e.clientX, y: e.clientY };
      setJoyAnchorPct({
        xPct: Math.max(7, Math.min(46, xFrac * 100)),
        yPct: Math.max(14, Math.min(88, yFrac * 100)),
      });
      if (joyKnobRef.current) {
        joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      lastJoyVecRef.current.x = 0;
      lastJoyVecRef.current.z = 0;
      onMobileMove(0, 0);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore unsupported capture
      }
      return;
    }

    if (aimPointerIdRef.current !== null) return;
    aimPointerIdRef.current = e.pointerId;
    aimLast.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
  };

  const handleViewportTouchMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current === e.pointerId) {
      updateJoyFromPointer(e.clientX, e.clientY);
      return;
    }
    if (aimPointerIdRef.current !== e.pointerId || !aimLast.current) return;
    const rawDx = e.clientX - aimLast.current.x;
    const rawDy = e.clientY - aimLast.current.y;
    aimLast.current = { x: e.clientX, y: e.clientY };
    const dx = isRotatedPortrait ? rawDy : rawDx;
    const dy = isRotatedPortrait ? -rawDx : rawDy;
    onMobileAim(dx * 1.45, dy * 1.45);
  };

  const handleViewportTouchEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current === e.pointerId) {
      resetJoyState();
      return;
    }
    if (aimPointerIdRef.current !== e.pointerId) return;
    aimPointerIdRef.current = null;
    aimLast.current = null;
  };

  const mapWorldToMini = (wx: number, wz: number) => ({
    x: ((wx + 280) / 560) * 116,
    y: ((wz + 280) / 560) * 116,
  });

  const playerMini = mapWorldToMini(
    hud.inPlane ? hud.planeX : hud.playerX,
    hud.inPlane ? hud.planeZ : hud.playerZ
  );
  const zoneMini = mapWorldToMini(hud.zoneX, hud.zoneZ);
  const zoneMiniR = (hud.zoneRadius / 560) * 116;
  const nextZoneMini = mapWorldToMini(hud.nextZoneX, hud.nextZoneZ);
  const nextZoneMiniR = (hud.nextZoneRadius / 560) * 116;
  const redZoneMini = mapWorldToMini(hud.redZone.x, hud.redZone.z);
  const redZoneMiniR = (hud.redZone.radius / 560) * 116;
  const planeStartMini = mapWorldToMini(hud.planeStartX, hud.planeStartZ);
  const planeEndMini = mapWorldToMini(hud.planeEndX, hud.planeEndZ);
  const planeMini = mapWorldToMini(hud.planeX, hud.planeZ);

  const mins = Math.floor(hud.remainingSec / 60);
  const secs = String(hud.remainingSec % 60).padStart(2, '0');
  const elapsedSec = Math.max(0, 840 - hud.remainingSec);
  const activeZoneCfg =
    ZONE_SCHEDULE_10MIN.find((z) => z.stage === hud.zoneStage) ?? ZONE_SCHEDULE_10MIN[0];
  const zoneStageRem = hud.remainingSec <= 0 ? 0 : Math.max(0, activeZoneCfg.endSec - elapsedSec);
  const zMins = Math.floor(zoneStageRem / 60);
  const zSecs = String(zoneStageRem % 60).padStart(2, '0');

  const presetRing =
    settings.fingerPreset === '3finger'
      ? 'border-emerald-400/90 text-emerald-100 bg-slate-950/78'
      : settings.fingerPreset === '4finger'
      ? 'border-cyan-400/90 text-cyan-100 bg-slate-950/78'
      : 'border-slate-300/80 text-white bg-slate-950/78';

  const getLayout = (id: MobileControlId) => settings.mobileLayout[id];
  const controlPosStyle = (
    xPct: number,
    yPct: number,
    sz: number,
    opacity = 0.9
  ): React.CSSProperties => {
    const half = Math.ceil(sz / 2) + 4;
    return {
      left: `clamp(${half}px, ${xPct}%, calc(100% - ${half}px))`,
      top: `clamp(${half}px, ${yPct}%, calc(100% - ${half}px))`,
      width: `${sz}px`,
      height: `${sz}px`,
      opacity,
      transform: 'translate(-50%, -50%)',
    };
  };

  const onGroundCombat =
    !hud.inPlane && !hud.freefalling && !hud.parachuting && !hud.inVehicle && !hud.knocked;
  const isAirborne = hud.freefalling || hud.parachuting;
  const showKillBanner =
    hud.lastKillEvent !== null && Date.now() - hud.lastKillEvent.timestamp < 3200;
  const activeWeaponSpec = WEAPON_SPECS[hud.weapon];
  const isTdmMode = hud.modeVariant.startsWith('tdm_');
  const isTrainingMode = hud.modeVariant === 'training';

  const compassDeg = (((-hud.playerYaw * 180) / Math.PI) % 360 + 360) % 360;
  const compassCardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const compassDir = compassCardinals[Math.round(compassDeg / 45) % 8];
  const compassOffsets = [-90, -60, -30, 0, 30, 60, 90];

  const altPct = Math.max(0, Math.min(100, (hud.parachuteAltM / 1400) * 100));
  const landingAssistActive = isAirborne && hud.parachuteAltM <= 140 && hud.parachuteAltM > 2;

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
    <div className="pointer-events-none fixed inset-0 z-20 select-none overflow-hidden text-slate-100">
      {/* Full-Viewport Touch 360 Camera Layer when in Mobile Touch Control Mode */}
      {useMobileControls && (
        <div
          onPointerDown={handleViewportTouchDown}
          onPointerMove={handleViewportTouchMove}
          onPointerUp={handleViewportTouchEnd}
          onPointerCancel={handleViewportTouchEnd}
          onLostPointerCapture={handleViewportTouchEnd}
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

      {/* TOP-LEFT: Match Alive/Kills/Time Strip + Squadmates (1-4 Numbered Badges & HP Bars) */}
      <div className="hr-safe-left hr-safe-top fixed z-10 flex flex-col items-start gap-1 desktop:gap-1.5">
        {isAirborne ? (
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-slate-950/88 px-2 py-1 shadow-xl desktop:gap-2 desktop:px-2.5 desktop:py-1.5">
            <HimachalCrest size="sm" className="h-7 w-12 compact:h-6 compact:w-10" />
            <div className="text-left leading-tight">
              <div className="font-display text-xs font-extrabold uppercase tracking-wider text-amber-300">
                {hud.parachuting ? 'Parachute Open' : 'Freefall Drop'}
              </div>
              <div className="font-mono text-[10px] font-bold text-sky-300">
                {hud.district === 'LahaulSpiti' ? 'Lahaul-Spiti' : hud.district} · Alive {hud.aliveCount}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-stretch overflow-hidden rounded border border-slate-600/80 bg-slate-950/90 shadow-lg">
            <div className="flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 text-slate-950">
              <span className="font-mono text-xs font-black tabular-nums leading-none">
                {hud.aliveCount}
              </span>
              <span className="text-[8px] font-black uppercase tracking-wider text-slate-700">
                Alive
              </span>
            </div>
            <div className="flex items-center gap-1 border-l border-slate-700 px-1.5 py-0.5">
              <span className="font-mono text-xs font-black tabular-nums leading-none text-amber-300">
                {hud.kills}
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-slate-300">
                Killed
              </span>
            </div>
            <div className="flex items-center border-l border-slate-700 px-1.5 py-0.5">
              <span className="font-mono text-[10px] font-bold tabular-nums text-sky-300">
                {mins}:{secs}
              </span>
            </div>
          </div>
        )}

        {/* Squadmates 1-4 Cards (Self #1 + Squadmates #2..4) */}
        <div className="flex flex-col gap-0.5 desktop:gap-1">
          <div className="flex w-28 items-center justify-between gap-1 rounded border border-amber-400/55 bg-slate-950/85 px-1.5 py-0.5 text-[8px] wide:w-32 desktop:w-44 desktop:text-[9px]">
            <div className="flex min-w-0 items-center gap-1">
              <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm bg-amber-400 text-[8px] font-black text-slate-950">
                1
              </span>
              {hud.isJumpLeader && hud.squadmates.length > 0 && (
                <Crown className="h-2.5 w-2.5 shrink-0 text-amber-300" />
              )}
              <span className={`truncate font-bold ${hud.knocked ? 'text-rose-400' : 'text-amber-200'}`}>
                You
              </span>
            </div>
            <div className="flex items-center gap-1">
              {hud.knocked && <span className="font-mono text-[8px] font-black text-rose-400">KNOCK</span>}
              <div className="h-1.5 w-10 overflow-hidden rounded-sm bg-slate-800">
                <div
                  className={`h-full ${hud.knocked ? 'bg-rose-500' : 'bg-emerald-400'}`}
                  style={{ width: `${hud.knocked ? hud.bleedHp : hud.hp}%` }}
                />
              </div>
            </div>
          </div>

          {hud.squadmates.map((mate, idx) => {
            const num = mate.squadNumber ?? idx + 2;
            const badgeCls =
              num === 2
                ? 'bg-sky-400 text-slate-950'
                : num === 3
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-purple-400 text-slate-950';
            return (
              <div
                key={mate.id}
                className="flex w-28 items-center justify-between gap-1 rounded border border-slate-700/80 bg-slate-950/85 px-1.5 py-0.5 text-[8px] wide:w-32 desktop:w-44 desktop:text-[9px]"
              >
                <div className="flex min-w-0 items-center gap-1">
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm text-[8px] font-black ${badgeCls}`}
                  >
                    {num}
                  </span>
                  <span
                    className={`truncate font-bold ${
                      !mate.alive
                        ? 'text-slate-500 line-through'
                        : mate.knocked
                        ? 'text-rose-400'
                        : 'text-sky-200'
                    }`}
                  >
                    {mate.name}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {mate.knocked && mate.alive && (
                    <span className="font-mono text-[8px] font-black text-rose-400">KNOCK</span>
                  )}
                  <div className="h-1.5 w-10 overflow-hidden rounded-sm bg-slate-800">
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
            );
          })}
        </div>
      </div>

      {/* TOP-CENTER: BGMI Tactical Compass with Center Pointer */}
      {settings.hudExtras.compassEnabled && (
        <div className="pointer-events-none fixed left-1/2 top-[max(0.25rem,var(--hr-safe-top))] z-10 hidden -translate-x-1/2 flex-col items-center wide:flex">
          <div className="h-0 w-0 border-x-[4px] border-t-[5px] border-x-transparent border-t-amber-400" />
          <div className="flex items-center gap-2 rounded border border-slate-600/50 bg-slate-950/75 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-300 shadow desktop:gap-2.5 desktop:px-3 desktop:text-[10px]">
            {compassOffsets.map((off) => {
              const deg = Math.round(((compassDeg + off) % 360 + 360) % 360);
              const isCenter = off === 0;
              return (
                <div
                  key={off}
                  className={`flex-col items-center leading-none ${
                    Math.abs(off) >= 90 ? 'hidden desktop:flex' : 'flex'
                  } ${
                    isCenter ? 'font-black text-amber-300' : 'text-slate-400'
                  }`}
                >
                  <span className={`h-1.5 w-px ${isCenter ? 'bg-amber-400' : 'bg-slate-500/70'}`} />
                  <span className="mt-0.5 tabular-nums">
                    {isCenter ? `${compassDir} ${deg}°` : deg}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TDM 40-Kill Scoreboard */}
      {isTdmMode && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(var(--hr-safe-top)+2rem)] z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/92 px-3 py-0.5 text-[11px] font-black desktop:top-11 desktop:gap-3 desktop:px-4 desktop:py-1 desktop:text-xs">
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
        <div className="pointer-events-none fixed left-1/2 top-[calc(var(--hr-safe-top)+2rem)] z-10 max-w-[calc(100%-2rem)] -translate-x-1/2 truncate rounded border border-emerald-400/60 bg-slate-950/90 px-2.5 py-0.5 font-mono text-[10.5px] font-black text-emerald-300 desktop:top-11 desktop:px-3 desktop:py-1 desktop:text-xs">
          TARGET HIT: -{hud.lastTrainingHitDmg} DMG · {activeWeaponSpec.name} ({hud.activeScope})
        </div>
      )}

      {/* Tactical Marker Pings */}
      {hud.markers.length > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(var(--hr-safe-top)+3.75rem)] z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap justify-center gap-1 desktop:top-20">
          {hud.markers.slice(0, 2).map((mk) => (
            <div
              key={mk.id}
              className="rounded border border-amber-400/70 bg-slate-950/90 px-2 py-0.5 text-[9.5px] font-black uppercase text-amber-300 desktop:text-[10px]"
            >
              [{mk.kind}] {mk.label}
            </div>
          ))}
        </div>
      )}

      {/* Center Directional Gunfire & Enemy Footstep Radar Ring */}
      {onGroundCombat && hud.nearbyFootprints.length > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-48 w-48">
            {hud.nearbyFootprints.slice(0, 7).map((fp, i) => {
              const isGunfire = fp.kind === 'gunfire';
              const alpha = isGunfire
                ? Math.max(0.45, 1 - fp.distM / 80)
                : Math.max(0.28, 1 - fp.distM / 46);
              const strokeCol = isGunfire ? '#ef4444' : fp.kind === 'vehicle' ? '#38bdf8' : '#f97316';
              return (
                <svg
                  key={`${fp.kind}_${i}`}
                  viewBox="0 0 160 160"
                  className="absolute inset-0 h-48 w-48"
                  style={{
                    transform: `rotate(${fp.angleRelRad}rad)`,
                    opacity: alpha,
                  }}
                >
                  <path
                    d={isGunfire ? 'M 54 13 A 70 70 0 0 1 106 13' : 'M 60 16 A 68 68 0 0 1 100 16'}
                    fill="none"
                    stroke={strokeCol}
                    strokeWidth={isGunfire ? '5.5' : '4'}
                    strokeLinecap="round"
                  />
                  {isGunfire ? (
                    <g>
                      <polygon points="80,2 84,12 76,12" fill="#fca5a5" stroke="#dc2626" strokeWidth="1" />
                      <text
                        x="80"
                        y="24"
                        textAnchor="middle"
                        fontSize="7"
                        fontWeight="900"
                        fill="#fecaca"
                        stroke="#020617"
                        strokeWidth="1.2"
                        paintOrder="stroke"
                      >
                        {fp.distM}m
                      </text>
                    </g>
                  ) : (
                    <>
                      <ellipse cx="77" cy="12" rx="2.1" ry="3.6" fill={strokeCol} />
                      <ellipse cx="83" cy="14" rx="2.1" ry="3.6" fill={strokeCol} />
                    </>
                  )}
                </svg>
              );
            })}
          </div>
        </div>
      )}

      {/* Kill / Knockdown Confirmation Banner */}
      {showKillBanner && hud.lastKillEvent && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(var(--hr-safe-top)+4.5rem)] z-20 max-w-[calc(100%-2rem)] -translate-x-1/2 desktop:top-24">
          <div
            className={`flex items-center gap-2 rounded-xl border-2 bg-slate-950/95 px-3 py-1.5 shadow-2xl desktop:gap-2.5 desktop:px-4 desktop:py-2 ${
              hud.lastKillEvent.knocked ? 'border-orange-400' : 'border-amber-400'
            }`}
          >
            <Skull
              className={`h-5 w-5 ${
                hud.lastKillEvent.headshot
                  ? 'text-rose-400'
                  : hud.lastKillEvent.knocked
                  ? 'text-orange-400'
                  : 'text-amber-400'
              }`}
            />
            <div className="text-left">
              <div
                className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider ${
                  hud.lastKillEvent.knocked ? 'text-orange-300' : 'text-amber-300'
                }`}
              >
                <span>
                  {hud.lastKillEvent.knocked ? 'KNOCKED DOWN' : 'ELIMINATED'} {hud.lastKillEvent.victim}
                </span>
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
            <circle
              cx="100"
              cy="100"
              r="75"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="0.9"
              strokeOpacity="0.85"
            />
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

      {/* TOP-RIGHT: BGMI Quick Utility Rail + Himachal Minimap + Kill Feed + Voice Radio */}
      <div className="hr-safe-right hr-safe-top fixed z-10 flex max-w-[calc(100%-0.75rem)] flex-col items-end gap-1 desktop:gap-1.5">
        <div className="flex items-start gap-1 desktop:gap-1.5">
          {/* Quick Utility Icons + Voice Channel Left of Minimap */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex flex-col items-end gap-1"
          >
            <div className="flex items-center gap-0.5 desktop:gap-1">
              {(useMobileControls || !isFullscreen) && (
                <button
                  type="button"
                  onClick={() => toggleFullscreen(isTouchDevice)}
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-600/80 bg-slate-950/90 text-sky-300 hover:border-amber-400 desktop:h-7 desktop:w-7"
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
                >
                  {isFullscreen ? <Minimize2 className="h-3 w-3 desktop:h-3.5 desktop:w-3.5" /> : <Maximize2 className="h-3 w-3 desktop:h-3.5 desktop:w-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={onToggleMute}
                className="flex h-6 w-6 items-center justify-center rounded border border-slate-600/80 bg-slate-950/90 text-slate-200 hover:border-amber-400 desktop:h-7 desktop:w-7"
                aria-label="Toggle Audio"
                title="Speaker"
              >
                {muted ? (
                  <VolumeX className="h-3 w-3 text-rose-400 desktop:h-3.5 desktop:w-3.5" />
                ) : (
                  <Volume2 className="h-3 w-3 text-amber-400 desktop:h-3.5 desktop:w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setBagOpen((v) => !v)}
                className="flex h-6 w-6 items-center justify-center rounded border border-slate-600/80 bg-slate-950/90 text-slate-200 hover:border-amber-400 hover:text-amber-300 desktop:h-7 desktop:w-7"
                title="Backpack & Scope Optics"
                aria-label="Open Backpack"
              >
                <Backpack className="h-3 w-3 desktop:h-3.5 desktop:w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex h-6 w-6 items-center justify-center rounded border border-slate-600/80 bg-slate-950/90 text-slate-200 hover:border-amber-400 desktop:h-7 desktop:w-7"
                aria-label="Settings"
                title="Settings"
              >
                <Settings className="h-3 w-3 desktop:h-3.5 desktop:w-3.5" />
              </button>
              {onRequestExit && (
                <button
                  type="button"
                  onClick={onRequestExit}
                  className="flex h-6 items-center gap-1 rounded border border-rose-500/70 bg-rose-950/85 px-1.5 text-[9.5px] font-black uppercase text-rose-200 hover:bg-rose-900 desktop:h-7"
                  aria-label="Exit Match"
                  title="Exit Match"
                >
                  <LogOut className="h-3 w-3 desktop:h-3.5 desktop:w-3.5" />
                  <span className="hidden desktop:inline">Exit</span>
                </button>
              )}
              <button
                type="button"
                onClick={onPause}
                className="flex h-6 w-6 items-center justify-center rounded border border-slate-500/80 bg-slate-950/90 text-white hover:border-amber-400 desktop:h-7 desktop:w-7"
                aria-label="Pause Menu"
                title="Pause Menu [Esc]"
              >
                <X className="h-3.5 w-3.5 desktop:h-4 desktop:w-4" />
              </button>
            </div>

            {/* Voice Channel Switcher (TEAM | ALL), Mic Toggle & Quick Voice Pack */}
            <div className="flex items-center gap-1 rounded border border-slate-700/85 bg-slate-950/88 p-0.5 text-[9px] font-extrabold">
              <button
                type="button"
                onClick={() => onChangeVoiceChannel('team')}
                className={`rounded px-1.5 py-0.5 uppercase transition ${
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
                className={`rounded px-1.5 py-0.5 uppercase transition ${
                  settings.voiceChannel === 'all'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                ALL
              </button>
              <div className="h-3.5 w-px bg-slate-700" />
              <button
                type="button"
                onClick={onToggleMic}
                className={`flex items-center rounded px-1.5 py-0.5 ${
                  voiceMicStatus === 'denied' || voiceMicStatus === 'unavailable'
                    ? 'bg-rose-600 text-white'
                    : settings.micEnabled
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
                title={
                  voiceMicStatus === 'denied'
                    ? 'Allow mic permission in browser settings'
                    : 'Toggle Live Voice Mic'
                }
                aria-label="Toggle Voice Microphone"
              >
                {settings.micEnabled ? (
                  <Mic className="h-3 w-3" />
                ) : (
                  <MicOff className="h-3 w-3" />
                )}
              </button>
              {onToggleVoiceSpeaker && (
                <button
                  type="button"
                  onClick={onToggleVoiceSpeaker}
                  className={`flex items-center rounded px-1.5 py-0.5 ${
                    settings.voiceMuted
                      ? 'bg-rose-900/90 text-rose-200'
                      : 'bg-slate-800 text-sky-300 hover:text-white'
                  }`}
                  title={settings.voiceMuted ? 'Unmute Voice Speaker' : 'Mute Voice Speaker'}
                  aria-label="Toggle Voice Speaker"
                >
                  {settings.voiceMuted ? (
                    <VolumeX className="h-3 w-3" />
                  ) : (
                    <Volume2 className="h-3 w-3" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEmoteMenuOpen((v) => !v);
                  setVoicePackOpen(false);
                }}
                className={`flex items-center rounded px-1.5 py-0.5 ${
                  emoteMenuOpen ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-amber-300'
                }`}
                title="Emotes [J]"
                aria-label="Open Emotes"
              >
                <Smile className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setVoicePackOpen((v) => !v);
                  setEmoteMenuOpen(false);
                }}
                className={`flex items-center rounded px-1.5 py-0.5 ${
                  voicePackOpen ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-amber-300'
                }`}
                title="Quick Voice Pack"
              >
                <MessageSquare className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                className="flex items-center rounded bg-slate-800 px-1.5 py-0.5 text-sky-300 hover:text-amber-300"
                title="Open 3D Himachal Map"
                aria-label="Open 3D Map"
              >
                <MapIcon className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* BGMI Top-Right Minimap Card */}
          <div className="flex flex-col items-end gap-0.5">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onOpenMap}
              className="pointer-events-auto overflow-hidden rounded border border-slate-500/75 bg-slate-950/92 p-0.5 shadow-xl transition hover:border-amber-400"
              title="Open Full 3D Himachal Map [M]"
            >
              <svg
                width="116"
                height="116"
                viewBox="0 0 116 116"
                className="block h-[74px] w-[74px] rounded-sm bg-[#111916] desktop:h-[108px] desktop:w-[108px] compact:h-[68px] compact:w-[68px]"
              >
                <defs>
                  <linearGradient id="miniRelief" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor="#1e562b" />
                    <stop offset="48%" stopColor="#466c36" />
                    <stop offset="72%" stopColor="#755c3c" />
                    <stop offset="92%" stopColor="#d8e1ec" />
                    <stop offset="100%" stopColor="#f8fafc" />
                  </linearGradient>
                </defs>
                <path
                  d="M 17 24 L 35 11 L 60 8 L 88 17 L 105 37 L 110 65 L 94 80 L 89 103 L 64 110 L 43 96 L 24 90 L 11 63 L 8 39 Z"
                  fill="url(#miniRelief)"
                  stroke="#64748b"
                  strokeWidth="0.7"
                />
                <path
                  d="M 33 9 Q 38 45 34 65 T 60 101 L 84 110"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                  strokeOpacity="0.65"
                />
                {hud.redZone.active && (
                  <circle
                    cx={redZoneMini.x}
                    cy={redZoneMini.y}
                    r={Math.max(4, redZoneMiniR)}
                    fill="rgba(239, 68, 68, 0.34)"
                    stroke="#ef4444"
                    strokeWidth="1.2"
                  />
                )}
                <circle
                  cx={zoneMini.x}
                  cy={zoneMini.y}
                  r={Math.max(2, zoneMiniR)}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  strokeDasharray="3 2"
                />
                <circle
                  cx={nextZoneMini.x}
                  cy={nextZoneMini.y}
                  r={Math.max(2, nextZoneMiniR)}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="0.95"
                />
                {hud.airdrops
                  .filter((d) => !d.looted)
                  .map((d) => {
                    const dp = mapWorldToMini(d.x, d.z);
                    return (
                      <rect
                        key={d.id}
                        x={dp.x - 2.1}
                        y={dp.y - 2.1}
                        width="4.2"
                        height="4.2"
                        fill="#ef4444"
                        stroke="#38bdf8"
                        strokeWidth="0.75"
                      />
                    );
                  })}
                {hud.recallWindowOpen &&
                  hud.recallTowers?.map((t) => {
                    const tp = mapWorldToMini(t.x, t.z);
                    const active = t.ready;
                    return (
                      <g key={t.id}>
                        <polygon
                          points={`${tp.x},${tp.y - 2.9} ${tp.x + 2.6},${tp.y} ${tp.x},${tp.y + 2.9} ${tp.x - 2.6},${tp.y}`}
                          fill={active ? '#38bdf8' : '#f59e0b'}
                          stroke="#020617"
                          strokeWidth="0.6"
                        />
                      </g>
                    );
                  })}
                {hud.matchPhase === 'plane' && hud.planeProgress < 1 && (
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
                    <circle
                      cx={planeMini.x}
                      cy={planeMini.y}
                      r="3"
                      fill="#f59e0b"
                      stroke="#0f172a"
                      strokeWidth="0.8"
                    />
                  </>
                )}
                {HIMACHAL_DROP_ZONES.map((dz) => {
                  const p = mapWorldToMini(dz.x, dz.z);
                  return (
                    <g key={dz.id}>
                      <circle cx={p.x} cy={p.y} r="1" fill="#fde68a" />
                      <text
                        x={p.x + 1.6}
                        y={p.y + 1.1}
                        fontSize="3.8"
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
                {HIMACHAL_HISTORIC_SITES.map((site) => {
                  const sp = mapWorldToMini(site.x, site.z);
                  const pinColor =
                    site.kind === 'frontier'
                      ? '#f87171'
                      : site.kind === 'uprising'
                        ? '#fb923c'
                        : '#94a3b8';
                  return (
                    <g key={site.id}>
                      <polygon
                        points={`${sp.x},${sp.y - 1.5} ${sp.x + 1.5},${sp.y} ${sp.x},${sp.y + 1.5} ${sp.x - 1.5},${sp.y}`}
                        fill={pinColor}
                        stroke="#020617"
                        strokeWidth="0.35"
                      />
                      <text
                        x={sp.x + 1.9}
                        y={sp.y + 1.0}
                        fontSize="2.75"
                        fill="#e2e8f0"
                        fontWeight="700"
                        stroke="#020617"
                        strokeWidth="0.3"
                        paintOrder="stroke"
                      >
                        {site.shortLabel}
                      </text>
                    </g>
                  );
                })}
                {hud.nearbyFootprints.map((fp, idx) => {
                  const fpPos = mapWorldToMini(fp.x, fp.z);
                  return (
                    <g key={`fp_${idx}`}>
                      <circle cx={fpPos.x} cy={fpPos.y} r="2.1" fill="#f97316" fillOpacity="0.85" />
                      <circle
                        cx={fpPos.x}
                        cy={fpPos.y}
                        r="3.3"
                        fill="none"
                        stroke="#fb923c"
                        strokeWidth="0.55"
                      />
                    </g>
                  );
                })}
                {hud.actorsForMinimap
                  .filter((a) => a.alive)
                  .map((a, idx) => {
                    const dist = Math.hypot(a.x - hud.playerX, a.z - hud.playerZ);
                    if (!a.isTeammate && dist > 110) return null;
                    const p = mapWorldToMini(a.x, a.z);
                    if (a.isTeammate) {
                      const num = a.squadNumber ?? idx + 2;
                      return (
                        <g key={`mm_mate_${idx}`}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={3}
                            fill={a.knocked ? '#f43f5e' : '#38bdf8'}
                            stroke="#ffffff"
                            strokeWidth="0.5"
                          />
                          <text
                            x={p.x}
                            y={p.y + 1.1}
                            textAnchor="middle"
                            fontSize="3.6"
                            fontWeight="900"
                            fill="#020617"
                          >
                            {num}
                          </text>
                        </g>
                      );
                    }
                    return <circle key={idx} cx={p.x} cy={p.y} r={1.5} fill="#ef4444" />;
                  })}
                <g
                  transform={`translate(${playerMini.x}, ${playerMini.y}) rotate(${
                    (-hud.playerYaw * 180) / Math.PI
                  })`}
                >
                  <polygon
                    points="0,-3.8 2.8,2.8 0,1.4 -2.8,2.8"
                    fill="#facc15"
                    stroke="#020617"
                    strokeWidth="0.6"
                  />
                </g>
              </svg>
            </button>

            <div className="flex w-[78px] flex-col gap-0.5 desktop:w-[112px] compact:w-[72px]">
              <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400"
                  style={{ width: `${Math.max(8, Math.min(100, (hud.remainingSec / 840) * 100))}%` }}
                />
              </div>
              <div className="flex items-center justify-between px-0.5 text-[7.5px] font-bold uppercase tracking-wider text-slate-300 sm:text-[8px]">
                <span className="truncate text-amber-300">
                  Z{hud.zoneStage} {zMins}:{zSecs} · 4×4km
                </span>
                {settings.graphics.showFps && (
                  <span className="font-mono text-emerald-300">{hud.fps}F</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 rounded bg-slate-950/75 px-1 py-0.5 text-[7.5px] font-bold text-slate-200 sm:text-[8px]">
                <span className="flex items-center gap-1 truncate">
                  {hud.weather.condition === 'storm' ? (
                    <CloudLightning className="h-2.5 w-2.5 shrink-0 text-sky-400" />
                  ) : hud.weather.condition === 'rain' ? (
                    <CloudRain className="h-2.5 w-2.5 shrink-0 text-sky-400" />
                  ) : hud.weather.condition === 'snow' ? (
                    <CloudSnow className="h-2.5 w-2.5 shrink-0 text-sky-200" />
                  ) : hud.weather.condition === 'fog' ? (
                    <CloudFog className="h-2.5 w-2.5 shrink-0 text-slate-300" />
                  ) : hud.weather.condition === 'cloudy' ? (
                    <Cloud className="h-2.5 w-2.5 shrink-0 text-slate-300" />
                  ) : (
                    <Sun className="h-2.5 w-2.5 shrink-0 text-amber-300" />
                  )}
                  <span className="truncate">{hud.weather.label}</span>
                </span>
                <span className="shrink-0 font-mono text-sky-300">{hud.weather.temperatureC}°C</span>
              </div>
            </div>
          </div>
        </div>

        {/* Kill Feed Stacked Under Top-Right Minimap */}
        {killFeed.length > 0 && (
          <div className="flex flex-col items-end gap-1">
            {killFeed.slice(0, 3).map((kf) => (
              <div
                key={kf.id}
                className="flex items-center gap-1.5 rounded border-r-2 border-rose-500 bg-slate-950/82 px-2 py-0.5 text-[10px] font-semibold text-slate-100 shadow"
              >
                <span className="font-bold text-amber-300">{kf.killer}</span>
                <span className="rounded bg-slate-800 px-1 py-0.2 font-mono text-[9px] text-slate-300">
                  {kf.weapon}
                </span>
                <span className="font-bold text-rose-300">{kf.victim}</span>
              </div>
            ))}
          </div>
        )}

        {hud.activeEmote && (() => {
          const activeSpec = EMOTE_CATALOG.find((e) => e.id === hud.activeEmote) ?? EMOTE_CATALOG[0];
          return (
            <div className="flex items-center gap-1.5 rounded-full border border-amber-400/85 bg-slate-950/92 px-2.5 py-1 shadow-xl">
              <EmoteIcon emoteId={hud.activeEmote} className="h-5 w-5 animate-bounce" />
              <span className="text-[10.5px] font-black uppercase tracking-wider text-amber-300">
                {activeSpec.shortLabel}
              </span>
            </div>
          );
        })()}

        {emoteMenuOpen && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="hr-scroll-thin pointer-events-auto grid max-h-40 w-52 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-amber-400/75 bg-slate-950/95 p-1.5 shadow-xl wide:w-64 wide:grid-cols-3 desktop:max-h-60"
          >
            <div className="col-span-2 flex items-center justify-between px-1 text-[9px] font-bold uppercase tracking-wider text-amber-300 wide:col-span-3">
              <span>Emotes [J]</span>
              <span className="rounded bg-sky-500/20 px-1 py-0.5 text-[8px] text-sky-300">4.4 NEW</span>
            </div>
            {EMOTE_CATALOG.map((em) => (
              <button
                key={em.id}
                type="button"
                onClick={() => {
                  onPlayEmote(em.id);
                  setEmoteMenuOpen(false);
                }}
                className={`flex items-center gap-1 rounded px-1.5 py-1.5 text-left text-[9.5px] font-bold ${
                  hud.activeEmote === em.id
                    ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400'
                    : 'bg-slate-900 text-slate-200 hover:bg-amber-500/20 hover:text-amber-300'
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

        {voicePackOpen && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="hr-scroll-thin pointer-events-auto flex max-h-44 w-44 flex-col gap-1 overflow-y-auto rounded-lg border border-slate-700 bg-slate-950/95 p-1.5 shadow-xl wide:w-48 desktop:max-h-64"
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

        {voiceMessages.slice(0, 2).map((vm) => (
          <div
            key={vm.id}
            className="max-w-[205px] rounded border border-slate-700/80 bg-slate-950/90 px-2 py-0.5 text-[10px]"
          >
            <span
              className={
                vm.channel === 'all' ? 'font-bold text-amber-400' : 'font-bold text-sky-400'
              }
            >
              [{vm.channel.toUpperCase()}] {vm.senderName}:
            </span>{' '}
            <span className="text-slate-200">{vm.text}</span>
          </div>
        ))}
      </div>

      {/* PARACHUTE / FREEFALL VERTICAL ALTITUDE GAUGE (1400m MAX, 300m AUTO-OPEN), AIRSPEED & LANDING ASSIST */}
      {isAirborne && (
        <div className="hr-safe-left pointer-events-none fixed top-1/2 z-10 flex -translate-y-1/2 items-center gap-2 desktop:left-5">
          <div className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-600/85 bg-slate-950/92 px-2 py-1.5 shadow-xl desktop:gap-1 desktop:px-2.5 desktop:py-2.5">
            <span className="text-[7.5px] font-black uppercase tracking-widest text-slate-300 desktop:text-[8px]">
              1400M DROP
            </span>
            <div className="relative h-28 w-2.5 overflow-hidden rounded-full border border-slate-700 bg-slate-900 desktop:h-44 desktop:w-3 compact:h-20">
              <div
                className="absolute bottom-0 left-0 right-0 transition-all duration-100"
                style={{
                  height: `${altPct}%`,
                  background:
                    'linear-gradient(to top, #ef4444 0%, #f59e0b 22%, #22c55e 55%, #38bdf8 100%)',
                }}
              />
              {/* 300m BGMI Auto-Parachute Threshold Tick (300 / 1400 = 21.43%) */}
              <div
                className="absolute left-0 right-0 h-0.5 bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]"
                style={{ bottom: `${(300 / 1400) * 100}%` }}
              />
            </div>
            <span className="font-mono text-xs font-extrabold tabular-nums text-amber-300">
              {hud.parachuteAltM}m
            </span>
            <span className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-amber-300">
              300m Auto
            </span>
            <div className="mt-0.5 flex flex-col items-center border-t border-slate-700/80 pt-1">
              <span className="font-mono text-[11px] font-black tabular-nums text-sky-300">
                {hud.skydivingSpeedKmh} <span className="text-[8px] font-bold text-slate-400">km/h</span>
              </span>
              <span
                className={`text-[8px] font-black uppercase tracking-wider ${
                  hud.skydivingPitchMode === 'dive' || hud.skydivingPitchMode === 'chute_dive'
                    ? 'text-orange-400'
                    : hud.skydivingPitchMode === 'flare'
                    ? 'text-emerald-400'
                    : 'text-sky-300'
                }`}
              >
                {hud.skydivingPitchMode === 'dive'
                  ? 'HEAD-DOWN DIVE'
                  : hud.skydivingPitchMode === 'chute_dive'
                  ? 'CHUTE DIVE'
                  : hud.skydivingPitchMode === 'flare'
                  ? 'FLARE'
                  : hud.parachuting
                  ? 'CHUTE GLIDE'
                  : 'FREEFALL'}
              </span>
            </div>
          </div>

          {landingAssistActive && (
            <div className="rounded border-2 border-amber-400 bg-slate-950/94 px-3 py-1.5 shadow-lg">
              <div className="font-display text-sm font-extrabold uppercase tracking-widest text-amber-300">
                LANDING ASSIST
              </div>
              <div className="text-[9px] font-bold uppercase text-emerald-300">
                Touchdown Flip Ready · {hud.district}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Match Phase Banners: 45s Warmup -> 10s Stair-Lift Boarding -> C-130 Takeoff -> 1400m Jump -> Parachute */}
      {hud.matchPhase === 'warmup' && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(var(--hr-safe-top)+2rem)] z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col items-center gap-1 desktop:top-12">
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-slate-950/92 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-amber-300 shadow-xl desktop:gap-2 desktop:px-3.5 desktop:py-1.5 desktop:text-xs">
            <Plane className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              {hud.syncWaitingForParty
                ? 'Syncing Squad · Waiting...'
                : `Warmup · Boarding in ${hud.phaseCountdownSec}s`}
            </span>
          </div>
        </div>
      )}

      {hud.recalledNotice && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(var(--hr-safe-top)+4.4rem)] z-20 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg border border-sky-400/80 bg-slate-950/95 px-3.5 py-1.5 text-center text-[11px] font-black uppercase tracking-wider text-sky-300 shadow-2xl">
          {hud.recalledNotice}
        </div>
      )}

      {hud.spectating && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-[calc(var(--hr-safe-bottom)+0.75rem)] left-1/2 z-20 flex w-[min(32rem,calc(100%-1.5rem))] -translate-x-1/2 flex-col gap-1.5 rounded-xl border border-sky-400/65 bg-slate-950/94 px-3 py-2 text-slate-100 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-sky-300">
                Spectating
              </span>
              <span className="truncate text-xs font-black text-white desktop:text-sm">
                {hud.spectateTargetName ?? 'Squadmate'}
              </span>
              <span className="text-[10px] font-bold text-amber-300">
                {hud.spectateTargetKills ?? 0} Kills
              </span>
            </div>
            <div className="text-[10px] font-bold uppercase text-emerald-300">
              {hud.canBeRecalled ? 'Teammate can Recall you!' : 'No Recall Left'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded bg-slate-800">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, hud.spectateTargetHp ?? 0))}%` }}
              />
            </div>
            <span className="w-10 text-right font-mono text-[10px] font-bold text-slate-200">
              {hud.spectateTargetHp ?? 0} HP
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCycleSpectate?.(-1)}
                disabled={(hud.aliveTeammatesCount ?? 0) <= 1}
                className="flex items-center gap-0.5 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-black uppercase text-slate-100 hover:border-sky-400 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => onCycleSpectate?.(1)}
                disabled={(hud.aliveTeammatesCount ?? 0) <= 1}
                className="flex items-center gap-0.5 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-black uppercase text-slate-100 hover:border-sky-400 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={onRequestExit}
              className="flex items-center gap-1 rounded border border-emerald-400/70 bg-emerald-600/90 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-950 hover:bg-emerald-500"
            >
              <LogOut className="h-3 w-3" />
              Exit · 0 RP Loss
            </button>
          </div>
        </div>
      )}

      {hud.matchPhase === 'boarding' && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(var(--hr-safe-top)+2rem)] z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col items-center gap-1 desktop:top-12">
          <div className="flex flex-col items-center rounded-lg border border-sky-400/80 bg-slate-950/95 px-3 py-1 text-center shadow-2xl desktop:px-4 desktop:py-1.5">
            <div className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-amber-300 desktop:gap-2 desktop:text-xs">
              <Plane className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>C-130J Stair-Lift Boarding · Takeoff in {hud.phaseCountdownSec}s</span>
            </div>
            <div className="text-[9.5px] font-bold uppercase tracking-wide text-sky-300 desktop:text-[10px]">
              {hud.phaseCountdownSec > 4
                ? 'Ascend Escalator into Cargo Hold · Pilot PA Active'
                : 'Rear Ramp Locked · Full Throttle Runway Takeoff'}
            </div>
          </div>
        </div>
      )}

      {hud.matchPhase === 'plane' && hud.inPlane && (
        <div className="fixed left-1/2 top-[calc(var(--hr-safe-top)+2rem)] z-10 flex w-[min(17.5rem,calc(100%-2rem))] -translate-x-1/2 flex-col items-center gap-1.5 desktop:top-12 desktop:gap-2">
          <div className="flex w-full flex-col gap-1 rounded-lg border border-amber-400/70 bg-slate-950/92 px-3 py-1.5 shadow-xl desktop:gap-1.5 desktop:px-4 desktop:py-2">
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
            disabled={hud.planeJumpUnlockSec > 0}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlaneJump();
            }}
            className={`pointer-events-auto rounded-lg border-2 px-6 py-2.5 text-sm font-black uppercase tracking-widest shadow-2xl ${
              hud.planeJumpUnlockSec > 0
                ? 'cursor-not-allowed border-slate-500 bg-slate-900/95 text-amber-300'
                : 'border-amber-300 bg-amber-500 text-slate-950 hover:bg-amber-400 active:scale-95'
            }`}
          >
            {hud.planeJumpUnlockSec > 0
              ? `Wait For Drop Zone (${hud.planeJumpUnlockSec}s)`
              : useMobileControls
              ? 'Jump From Plane'
              : 'Jump From Plane [Space]'}
          </button>
          {!hud.isJumpLeader && hud.squadmates.length > 0 && onToggleFollowLeader && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onToggleFollowLeader(!hud.followingJumpLeader)}
              className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[10px] font-black uppercase tracking-wider shadow-lg ${
                hud.followingJumpLeader
                  ? 'border-sky-300 bg-sky-500 text-slate-950'
                  : 'border-slate-600 bg-slate-950/90 text-sky-300 hover:border-sky-400'
              }`}
            >
              <Crown className="h-3 w-3" />
              {hud.followingJumpLeader
                ? `Following ${hud.jumpLeaderName ?? 'Leader'} (Tap Unfollow)`
                : `Follow ${hud.jumpLeaderName ?? 'Leader'} Jump`}
            </button>
          )}
        </div>
      )}

      {hud.canOpenParachute && (
        <div className="fixed left-1/2 top-[calc(var(--hr-safe-top)+2.25rem)] z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col items-center gap-1.5 desktop:top-14 desktop:gap-2">
          <div className="rounded-md border border-sky-400/60 bg-slate-950/90 px-3 py-1 text-center text-[10.5px] font-bold uppercase tracking-wider text-sky-300 desktop:text-xs">
            {hud.followingJumpLeader
              ? `Following ${hud.jumpLeaderName ?? 'Leader'} Drop`
              : `Skydiving Over ${hud.district} — Steer to Target`}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenParachute();
              }}
              className="pointer-events-auto rounded-lg border-2 border-emerald-300 bg-emerald-500 px-5 py-2 text-xs font-black uppercase tracking-widest text-slate-950 shadow-2xl hover:bg-emerald-400 active:scale-95 desktop:px-6 desktop:py-2.5 desktop:text-sm"
            >
              {useMobileControls ? 'Open Parachute' : 'Open Parachute [Space]'}
            </button>
            {!hud.isJumpLeader && hud.squadmates.length > 0 && onToggleFollowLeader && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onToggleFollowLeader(!hud.followingJumpLeader)}
                className={`pointer-events-auto rounded-lg border px-3 py-1.5 text-[10.5px] font-black uppercase desktop:py-2 desktop:text-[11px] ${
                  hud.followingJumpLeader
                    ? 'border-sky-300 bg-sky-500 text-slate-950'
                    : 'border-slate-600 bg-slate-950/90 text-sky-300'
                }`}
              >
                {hud.followingJumpLeader ? 'Unfollow Leader' : 'Follow Leader'}
              </button>
            )}
          </div>
        </div>
      )}

      {hud.parachuting && (
        <div className="fixed left-1/2 top-[calc(var(--hr-safe-top)+2rem)] z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col items-center gap-1 desktop:top-12 desktop:gap-1.5">
          <div className="rounded-md border border-amber-400/50 bg-slate-950/90 px-3 py-1 text-center text-[10.5px] font-bold uppercase tracking-wider text-amber-300 desktop:text-xs">
            Parachute Open — Gliding to {hud.district}
          </div>
          {!hud.isJumpLeader && hud.squadmates.length > 0 && onToggleFollowLeader && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onToggleFollowLeader(!hud.followingJumpLeader)}
              className={`pointer-events-auto rounded-full border px-3 py-0.5 text-[10px] font-black uppercase ${
                hud.followingJumpLeader
                  ? 'border-sky-300 bg-sky-500 text-slate-950'
                  : 'border-slate-600 bg-slate-950/90 text-sky-300'
              }`}
            >
              {hud.followingJumpLeader ? 'Unfollow Leader' : 'Follow Leader'}
            </button>
          )}
        </div>
      )}

      {hud.redZone.active && (
        <div className="fixed left-1/2 top-[calc(var(--hr-safe-top)+3.75rem)] z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-md border border-red-500 bg-red-950/92 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-red-200 shadow-lg desktop:top-20 desktop:text-xs">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span className="truncate">Red Bombing Zone Active — Take Cover Inside a Pahadi House!</span>
        </div>
      )}

      {hud.outsideZoneWarning && (
        <div className="fixed left-1/2 top-[calc(var(--hr-safe-top)+5.35rem)] z-10 max-w-[calc(100%-2rem)] -translate-x-1/2 truncate rounded-md border border-sky-400 bg-sky-950/92 px-3 py-1 text-center text-[10px] font-black uppercase tracking-wider text-sky-200 desktop:top-28 desktop:text-xs">
          Outside Blue Zone {hud.zoneStage} — Taking Health Damage! Run Inside White Circle
        </div>
      )}

      {hud.knocked && (
        <div className="fixed bottom-[calc(var(--hr-safe-bottom)+5.5rem)] left-1/2 z-10 flex w-[min(16rem,calc(100%-2rem))] -translate-x-1/2 flex-col items-center gap-1 rounded-lg border border-rose-500 bg-rose-950/95 px-3 py-1.5 text-center desktop:bottom-32 desktop:px-4 desktop:py-2">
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
      {!hud.inPlane &&
      !hud.freefalling &&
      !hud.parachuting &&
      !hud.knocked &&
      hud.nearbyKnockedTeammate ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 flex-col items-center gap-1"
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onReviveHold(true);
            }}
            onPointerUp={() => onReviveHold(false)}
            onPointerLeave={() => onReviveHold(false)}
            onClick={(e) => e.currentTarget.blur()}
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
      ) : !hud.inPlane &&
        !hud.freefalling &&
        !hud.parachuting &&
        !hud.knocked &&
        !hud.spectating &&
        hud.nearbyRecallTower &&
        (hud.deadRecallableTeammatesCount ?? 0) > 0 ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.currentTarget.blur();
            onRecallSquad?.();
          }}
          className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-lg border-2 border-sky-400 bg-slate-950/95 px-4 py-2 text-xs font-black uppercase tracking-wider text-sky-300 shadow-xl desktop:bottom-28"
        >
          <Radio className="h-4 w-4 text-sky-400" />
          {useMobileControls
            ? `Recall Squad (${hud.deadRecallableTeammatesCount}) · ${hud.nearbyRecallTower.name}`
            : `[F] Recall Squad (${hud.deadRecallableTeammatesCount}) · ${hud.nearbyRecallTower.name}`}
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.nearbyAirDrop ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.currentTarget.blur();
            onInteract();
          }}
          className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 items-center gap-2 rounded-lg border-2 border-amber-400 bg-slate-950/95 px-4 py-2 text-xs font-black uppercase tracking-wider text-amber-300 shadow-xl"
        >
          <PackageOpen className="h-4 w-4 text-rose-400" />
          {useMobileControls
            ? 'Loot Air Drop (AWM/M249 + Lv.3)'
            : 'Loot Air Drop (AWM/M249 + Lv.3) [F]'}
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.inVehicle ? (() => {
        const veh = hud.inVehicle;
        const vehSpec = VEHICLE_SPEC_MAP[veh.kind];
        const hpPct = veh.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((veh.hp / veh.maxHp) * 100))) : 100;
        const fuelPct = Math.max(0, Math.min(100, Math.round(veh.fuel ?? 100)));
        const rpmPct = Math.min(100, Math.max(8, Math.round((hud.vehicleSpeedKmh / 115) * 100)));
        return (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 items-center gap-2.5 rounded-lg border border-sky-400/80 bg-slate-950/95 px-3 py-1.5 text-xs shadow-xl"
          >
            <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded border border-amber-400/60 bg-slate-900">
              <span className="text-[7px] font-black uppercase leading-none text-slate-400">GEAR</span>
              <span
                className={`font-mono text-sm font-black leading-tight ${
                  hud.vehicleGear === 'R'
                    ? 'text-rose-400'
                    : hud.vehicleGear === 'N'
                    ? 'text-slate-300'
                    : 'text-amber-300'
                }`}
              >
                {hud.vehicleGear}
              </span>
            </div>
            <div className="flex min-w-[118px] flex-col gap-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="max-w-[78px] truncate text-[9px] font-extrabold uppercase text-sky-300">
                  {vehSpec?.name ?? '4x4 Jeep'}
                </span>
                <span className="font-mono text-xs font-black tabular-nums text-white">
                  {hud.vehicleSpeedKmh} <span className="text-[8.5px] font-bold text-slate-400">km/h</span>
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-all duration-100"
                  style={{ width: `${rpmPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[8px] font-bold text-slate-400">
                <span className={hpPct < 30 ? 'text-rose-400' : 'text-emerald-300'}>HP {hpPct}%</span>
                <span className={fuelPct < 20 ? 'text-amber-400' : 'text-sky-300'}>FUEL {fuelPct}%</span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleVehicle();
              }}
              className="flex shrink-0 items-center gap-1 rounded border border-sky-400/60 bg-sky-500/20 px-2 py-1.5 text-[10px] font-black uppercase tracking-wider text-sky-200 transition hover:bg-sky-500/35"
            >
              <Car className="h-3.5 w-3.5" />
              <span>{useMobileControls ? 'Exit' : 'Exit [F]'}</span>
            </button>
          </div>
        );
      })() : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.nearbyDoor ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onToggleDoor();
          }}
          className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-lg"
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
          onClick={(e) => {
            e.currentTarget.blur();
            onInteract();
          }}
          className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-lg"
        >
          {WEAPON_SPECS[hud.nearbyLoot.kind as WeaponId] ? (
            <WeaponSilhouette weaponId={hud.nearbyLoot.kind as WeaponId} className="h-5 w-12 shrink-0" />
          ) : (
            <MatchItemIcon kind={hud.nearbyLoot.kind} className="h-6 w-6 shrink-0" />
          )}
          <span className="truncate max-w-[160px]">{formatLootLabel(hud.nearbyLoot.kind, hud.nearbyLoot)}</span>
          {!useMobileControls && (
            <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-950">
              F
            </span>
          )}
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.canVaultWindow ? (
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          onClick={(e) => e.currentTarget.blur()}
          className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-cyan-400 bg-slate-950/95 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-cyan-200 shadow-lg active:scale-95"
        >
          <span>{useMobileControls ? 'Vault Through Window' : 'Vault Through Window [Space]'}</span>
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.canClimbWall ? (
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          onClick={(e) => e.currentTarget.blur()}
          className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-200 shadow-lg active:scale-95"
        >
          <span>{useMobileControls ? 'Climb Wall' : 'Climb Wall [Space]'}</span>
        </button>
      ) : !hud.inPlane && !hud.freefalling && !hud.parachuting && hud.nearbyVehicle ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleVehicle();
          }}
          className="pointer-events-auto fixed bottom-[calc(var(--hr-safe-bottom)+5rem)] left-1/2 z-10 max-w-[calc(100%-1.5rem)] desktop:bottom-28 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-emerald-400 bg-slate-950/95 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-emerald-300 shadow-lg"
        >
          <Car className="h-4 w-4" />
          {useMobileControls
            ? `Drive ${hud.nearbyVehicle.kind.toUpperCase()}`
            : `Drive ${hud.nearbyVehicle.kind.toUpperCase()} [F]`}
        </button>
      ) : null}

      {/* BOTTOM-CENTER: Reference Weapon Silhouette + Gear Badges + Boost/HP Bar + Weapon Slots */}
      {!isAirborne && !hud.inPlane && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-[max(0.2rem,var(--hr-safe-bottom))] left-1/2 z-10 flex max-w-[96%] origin-bottom -translate-x-1/2 scale-[0.76] flex-col items-center gap-0.5 wide:scale-[0.82] desktop:bottom-2.5 desktop:scale-100 desktop:gap-1 compact:scale-[0.74]"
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

          {/* Quick Icon Medical & Boost Strip */}
          {(hud.medkits > 0 ||
            hud.firstAids > 0 ||
            hud.bandages > 0 ||
            hud.coolDrinks > 0 ||
            hud.painkillers > 0) && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1">
              {hud.medkits > 0 && (
                <button
                  type="button"
                  onClick={() => onUseConsumable('medkit')}
                  title="Medkit"
                  className="flex items-center gap-1 rounded border border-emerald-500/70 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-black text-emerald-300 hover:bg-emerald-950"
                >
                  <MatchItemIcon kind="medkit" className="h-4 w-4" />
                  <span className="font-mono">{hud.medkits}</span>
                </button>
              )}
              {hud.firstAids > 0 && (
                <button
                  type="button"
                  onClick={() => onUseConsumable('firstaid')}
                  title="First Aid Kit"
                  className="flex items-center gap-1 rounded border border-emerald-400/60 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-black text-emerald-200 hover:bg-emerald-950"
                >
                  <MatchItemIcon kind="firstaid" className="h-4 w-4" />
                  <span className="font-mono">{hud.firstAids}</span>
                </button>
              )}
              {hud.bandages > 0 && (
                <button
                  type="button"
                  onClick={() => onUseConsumable('bandage')}
                  title="Bandage"
                  className="flex items-center gap-1 rounded border border-teal-400/60 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-black text-teal-200 hover:bg-teal-950"
                >
                  <MatchItemIcon kind="bandage" className="h-4 w-4" />
                  <span className="font-mono">{hud.bandages}</span>
                </button>
              )}
              {hud.coolDrinks > 0 && (
                <button
                  type="button"
                  onClick={() => onUseConsumable('cooldrink')}
                  title="Energy Drink"
                  className="flex items-center gap-1 rounded border border-amber-400/60 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-black text-amber-300 hover:bg-amber-950"
                >
                  <MatchItemIcon kind="cooldrink" className="h-4 w-4" />
                  <span className="font-mono">{hud.coolDrinks}</span>
                </button>
              )}
              {hud.painkillers > 0 && (
                <button
                  type="button"
                  onClick={() => onUseConsumable('painkiller')}
                  title="Painkillers"
                  className="flex items-center gap-1 rounded border border-orange-400/60 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-black text-orange-300 hover:bg-orange-950"
                >
                  <MatchItemIcon kind="painkiller" className="h-4 w-4" />
                  <span className="font-mono">{hud.painkillers}</span>
                </button>
              )}
            </div>
          )}

          {/* 3-Slot Weapon Strip + Fists + Desktop Extras */}
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 px-1">
            {(
              [
                {
                  slot: 1 as ActiveWeaponSlot,
                  label: '1',
                  weaponId: hud.weaponSlots.slot1,
                  empty: 'Slot 1',
                },
                {
                  slot: 2 as ActiveWeaponSlot,
                  label: '2',
                  weaponId: hud.weaponSlots.slot2,
                  empty: 'Slot 2',
                },
                {
                  slot: 3 as ActiveWeaponSlot,
                  label: '3',
                  weaponId: hud.weaponSlots.slot3,
                  empty: 'Sidearm',
                },
              ] as const
            ).map(({ slot, label, weaponId, empty }) => {
              const active = hud.activeSlot === slot && weaponId !== null;
              const spec = weaponId ? WEAPON_SPECS[weaponId] : null;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={!weaponId}
                  onClick={() => weaponId && onSelectSlot(slot)}
                  className={`flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-extrabold transition ${
                    active
                      ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                      : weaponId
                      ? 'border-slate-600 bg-slate-950/95 text-slate-200 hover:border-amber-400/70'
                      : 'border-slate-800 bg-slate-950/85 text-slate-400'
                  }`}
                >
                  <span
                    className={`rounded px-1 font-mono text-[8px] ${
                      active ? 'bg-slate-950 text-amber-300' : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {label}
                  </span>
                  {weaponId ? (
                    <>
                      <WeaponSilhouette weaponId={weaponId} className="h-3.5 w-8 shrink-0" />
                      <span className="max-w-[56px] truncate uppercase">
                        {spec?.name.split(' ')[0]}
                      </span>
                    </>
                  ) : (
                    <span className="text-[8px] uppercase">{empty}</span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onSelectSlot(0)}
              className={`flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-extrabold uppercase transition ${
                hud.activeSlot === 0 || hud.armedWeapon === null
                  ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                  : 'border-slate-700 bg-slate-950/95 text-slate-300 hover:text-white'
              }`}
              title="Holster Weapon / Fists [X]"
            >
              <Hand className="h-3 w-3" />
              <span>Fists</span>
            </button>

            {!useMobileControls && (
              <>
                <button
                  type="button"
                  onClick={onTogglePerspective}
                  className="shrink-0 rounded border border-sky-500/60 bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-black uppercase text-sky-300 hover:bg-sky-950"
                >
                  {hud.perspective.toUpperCase()}
                </button>
                {settings.basic.quickScopeSwitch && (
                  <button
                    type="button"
                    onClick={() => setScopeMenuOpen((v) => !v)}
                    className="shrink-0 rounded border border-amber-500/60 bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300"
                  >
                    {hud.cantedActive ? 'Canted' : hud.activeScope.toUpperCase()}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onThrowGrenade('frag')}
                  className="flex shrink-0 items-center gap-1 rounded border border-orange-500/70 bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-bold text-orange-300 hover:bg-orange-950"
                  title="Throw Frag Grenade [G]"
                >
                  <MatchItemIcon kind="frag" className="h-3.5 w-3.5" />
                  <span className="tabular-nums">{hud.fragCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onThrowGrenade('smoke')}
                  className="flex shrink-0 items-center gap-1 rounded border border-slate-500 bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-bold text-slate-300 hover:bg-slate-800"
                  title="Throw Smoke Grenade [B]"
                >
                  <Wind className="h-3 w-3" />
                  <span className="tabular-nums">{hud.smokeCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onThrowGrenade('molotov')}
                  className="flex shrink-0 items-center gap-1 rounded border border-amber-500/70 bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 hover:bg-amber-950"
                  title="Throw Molotov Cocktail [T]"
                >
                  <Flame className="h-3 w-3 text-orange-400" />
                  <span className="tabular-nums">{hud.molotovCount}</span>
                </button>
              </>
            )}
          </div>

          {/* Reference Tactical Bottom Bar: Gear Icons Left + Gold-Trimmed Active Weapon + Boost/HP Bar */}
          <div className="pointer-events-auto flex items-center gap-2.5 rounded border border-amber-400/50 bg-slate-950/90 px-2.5 py-1.5 shadow-xl">
            {/* Gear Icon Cluster (Backpack + Vest + Helmet) */}
            <div className="flex items-center gap-1.5 text-[9px] font-bold">
              <button
                type="button"
                onClick={() => setBagOpen((v) => !v)}
                className="flex items-center gap-0.5 rounded bg-slate-800/90 px-1 py-0.5 text-amber-200 hover:bg-slate-700"
                title="Open Backpack & Scope Attachments"
              >
                <MatchItemIcon
                  kind={hud.bagLevel >= 3 ? 'bag3' : hud.bagLevel === 2 ? 'bag2' : 'bag1'}
                  className="h-4 w-4"
                />
                <span className="font-mono">L{hud.bagLevel}</span>
              </button>
              {(() => {
                const vestLv = Math.max(0, Math.min(3, Math.round(hud.vestLevel))) as 0 | 1 | 2 | 3;
                const helmLv = Math.max(0, Math.min(3, Math.round(hud.helmetLevel))) as 0 | 1 | 2 | 3;
                const vestDef = ARMOR_LEVEL_STATS[vestLv].reductionPct;
                const helmDef = ARMOR_LEVEL_STATS[helmLv].reductionPct;
                return (
                  <>
                    <span
                      className="flex items-center gap-0.5 rounded bg-slate-800/80 px-1 py-0.5 text-sky-300"
                      title={`Vest Lv.${vestLv} · ${hud.armor} HP · ${vestDef}% Damage Reduction`}
                    >
                      <MatchItemIcon
                        kind={vestLv >= 3 ? 'vest3' : vestLv === 2 ? 'vest2' : 'vest1'}
                        className="h-4 w-4"
                      />
                      <span className="font-mono text-[9px] font-bold leading-none tabular-nums">
                        {vestLv > 0 ? `L${vestLv}` : '—'}
                      </span>
                      <span className="font-mono text-[10px] leading-none tabular-nums">{hud.armor}</span>
                    </span>
                    <span
                      className="flex items-center gap-0.5 rounded bg-slate-800/80 px-1 py-0.5 text-amber-300"
                      title={`Helmet Lv.${helmLv} · ${hud.helmetHp} HP · ${helmDef}% Headshot Reduction`}
                    >
                      <MatchItemIcon
                        kind={helmLv >= 3 ? 'helmet3' : helmLv === 2 ? 'helmet2' : 'helmet1'}
                        className="h-4 w-4"
                      />
                      <span className="font-mono text-[9px] font-bold leading-none tabular-nums">
                        {helmLv > 0 ? `L${helmLv}` : '—'}
                      </span>
                      <span className="font-mono text-[10px] leading-none tabular-nums">{hud.helmetHp}</span>
                    </span>
                  </>
                );
              })()}
            </div>

            <div className="h-5 w-px bg-slate-700" />

            {/* Active Weapon Silhouette + Ammo + Integrated Boost/HP Strip */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                {hud.armedWeapon ? (
                  <div className="flex items-center gap-1.5">
                    <WeaponSilhouette weaponId={hud.armedWeapon} className="h-5 w-16 shrink-0" />
                    <div className="leading-none">
                      <div className="font-display text-xs font-extrabold uppercase tracking-wide text-white">
                        {WEAPON_SPECS[hud.armedWeapon].name}
                      </div>
                      <div className="font-mono text-[8px] font-bold text-amber-400">
                        {WEAPON_SPECS[hud.armedWeapon].caliber}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 px-1">
                    <Hand className="h-3.5 w-3.5 text-amber-300" />
                    <span className="font-display text-xs font-extrabold uppercase text-amber-200">
                      Fists
                    </span>
                  </div>
                )}

                {hud.armedWeapon && hud.armedWeapon !== 'knife' ? (
                  <div className="flex items-center gap-1.5">
                    {hud.canSwitchFireMode && onCycleFireMode ? (
                      <button
                        type="button"
                        onClick={onCycleFireMode}
                        className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider transition active:scale-95 ${
                          hud.fireMode === 'auto'
                            ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                            : hud.fireMode === 'burst'
                            ? 'border-sky-400/80 bg-sky-500/20 text-sky-200 hover:bg-sky-500/35'
                            : 'border-white/30 bg-white/10 text-slate-100 hover:bg-white/20'
                        }`}
                        title={useMobileControls ? 'Fire Mode' : 'Fire Mode [N]'}
                      >
                        {hud.fireMode.toUpperCase()}
                      </button>
                    ) : (
                      <span className="rounded-[2px] border border-white/15 bg-white/5 px-1 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-slate-300">
                        {hud.fireMode.toUpperCase()}
                      </span>
                    )}
                    <span className="font-mono text-xs font-black tabular-nums text-amber-300">
                      {hud.reloading ? 'RELOAD' : `${hud.ammoInMag}/${hud.reserveAmmo}`}
                    </span>
                    <button
                      type="button"
                      onClick={onReload}
                      className={`flex items-center gap-0.5 rounded-[2px] border px-1.5 py-0.5 text-[9px] font-black uppercase transition active:scale-95 ${
                        hud.reloading
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                      }`}
                      title={useMobileControls ? 'Reload' : 'Reload [R]'}
                    >
                      <RotateCw className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ) : (
                  <span className="font-mono text-[10px] font-black uppercase text-slate-400">
                    {hud.armedWeapon === 'knife' ? 'MELEE' : 'UNARMED'}
                  </span>
                )}
              </div>

              {/* 4-Stage Segmented BGMI Boost + Crisp Health Bar */}
              <div className="flex items-center gap-1.5">
                <div className="flex flex-1 flex-col gap-0.5">
                  <div
                    className="grid w-24 grid-cols-4 gap-0.5 desktop:w-40"
                    title={`Boost ${hud.boost}%`}
                  >
                    {[20, 40, 30, 10].map((segCap, segIdx) => {
                      const prevStart = segIdx === 0 ? 0 : segIdx === 1 ? 20 : segIdx === 2 ? 60 : 90;
                      const fillPct = Math.max(0, Math.min(100, ((hud.boost - prevStart) / segCap) * 100));
                      return (
                        <div key={segIdx} className="h-1 overflow-hidden rounded-sm bg-slate-800">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-150"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="h-2 w-24 overflow-hidden rounded-sm border border-slate-700/80 bg-slate-900 desktop:w-40">
                    <div
                      className={`h-full transition-all duration-150 ${
                        hud.hp > 50
                          ? 'bg-slate-100'
                          : hud.hp > 25
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, hud.hp))}%` }}
                    />
                  </div>
                </div>
                <span className="w-6 text-right font-mono text-[10px] font-extrabold tabular-nums text-white">
                  {hud.hp}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP CONTROLS MODE vs MOBILE CUSTOM TOUCH HUD */}
      {!useMobileControls ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="hr-safe-bottom hr-safe-right pointer-events-auto fixed z-10 flex flex-col items-end gap-1"
        >
          {onGroundCombat && (
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={onToggleCrouch}
                className={`rounded border px-2 py-1 text-[9px] font-extrabold uppercase ${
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
                className={`rounded border px-2 py-1 text-[9px] font-extrabold uppercase ${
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
                    className={`rounded border px-2 py-1 text-[9px] font-extrabold uppercase ${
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
                    className={`rounded border px-2 py-1 text-[9px] font-extrabold uppercase ${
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
          <div className="pointer-events-none hidden max-w-[205px] rounded bg-slate-950/88 px-2 py-0.5 text-right text-[9px] font-medium leading-tight tracking-wide text-slate-300 lg:block">
            {hud.pointerLocked
              ? 'WASD · V/RMB Scope · F Loot · Space Jump · R Reload'
              : 'Click View: Aim · F Loot · Space Jump · G/B Nades'}
          </div>
        </div>
      ) : (
        <div className="hr-safe-inset pointer-events-none fixed inset-0 z-10">
          <div className="relative h-full w-full">
          {/* Virtual Joystick: Touch anywhere on Left Half to anchor dynamically + fixed visual ring */}
          {!hud.inPlane &&
            (() => {
              const j = getLayout('joystick');
              const sz = Math.max(66, Math.round(92 * j.scale * mobileScale));
              const knobSz = Math.max(24, Math.round(32 * j.scale * mobileScale));
              const activeXPct = joyAnchorPct ? joyAnchorPct.xPct : j.xPct;
              const activeYPct = joyAnchorPct ? joyAnchorPct.yPct : j.yPct;
              return (
                <div
                  onPointerDown={handleJoyStart}
                  onPointerMove={handleJoyMove}
                  onPointerUp={handleJoyEnd}
                  onPointerCancel={handleJoyEnd}
                  onLostPointerCapture={handleJoyEnd}
                  style={controlPosStyle(activeXPct, activeYPct, sz, joyAnchorPct ? 0.96 : j.opacity ?? 0.92)}
                  className={`pointer-events-auto absolute flex touch-none items-center justify-center rounded-full border-2 bg-slate-950/70 ring-2 ring-amber-300/25 ${
                    joyAnchorPct
                      ? 'border-amber-300 shadow-[0_0_22px_rgba(245,158,11,0.65)]'
                      : 'border-amber-400/90 shadow-[0_0_16px_rgba(245,158,11,0.4)]'
                  }`}
                >
                  {/* Inner Concentric Track Ring */}
                  <div className="pointer-events-none absolute inset-2.5 rounded-full border border-slate-400/35" />
                  {/* 4 Directional Triangle Notches */}
                  <span className="pointer-events-none absolute top-1 text-[7px] leading-none text-amber-300/90">
                    ▲
                  </span>
                  <span className="pointer-events-none absolute bottom-1 text-[7px] leading-none text-amber-300/90">
                    ▼
                  </span>
                  <span className="pointer-events-none absolute left-1 text-[7px] leading-none text-amber-300/90">
                    ◄
                  </span>
                  <span className="pointer-events-none absolute right-1 text-[7px] leading-none text-amber-300/90">
                    ►
                  </span>
                  {/* Movable Thumb Knob */}
                  <div
                    ref={joyKnobRef}
                    className="rounded-full border-2 border-amber-200/80 bg-slate-900/90 shadow-[inset_0_0_8px_rgba(245,158,11,0.35)] will-change-transform"
                    style={{
                      width: `${knobSz}px`,
                      height: `${knobSz}px`,
                      transform: 'translate3d(0px, 0px, 0px)',
                    }}
                  />
                  {isAirborne && (
                    <span className="pointer-events-none absolute -bottom-4 font-display text-[10px] font-extrabold uppercase tracking-widest text-amber-200">
                      STEER
                    </span>
                  )}
                </div>
              );
            })()}

          {/* Contextual Jump / Jump Plane / Open Parachute Button */}
          {(() => {
            const item = getLayout('jump');
            const sz = Math.round(48 * item.scale * mobileScale);
            const showActionText = hud.inPlane || hud.canOpenParachute;
            const planeLocked = hud.inPlane && hud.planeJumpUnlockSec > 0;
            return (
              <button
                type="button"
                disabled={planeLocked}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (!planeLocked) onJump();
                }}
                style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.92)}
                className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 shadow-lg ${
                  planeLocked
                    ? 'cursor-not-allowed border-slate-500 bg-slate-900/90 text-[10px] font-black text-amber-300'
                    : showActionText
                    ? 'border-amber-200 bg-amber-500 text-[9px] font-black uppercase text-slate-950 active:scale-95'
                    : `${presetRing} active:scale-95`
                }`}
                aria-label={hud.inPlane ? 'Jump From Plane' : hud.canOpenParachute ? 'Open Parachute' : 'Jump'}
              >
                {showActionText ? (
                  hud.inPlane ? (planeLocked ? `${hud.planeJumpUnlockSec}s` : 'JUMP') : 'CHUTE'
                ) : (
                  <ControlButtonIcon id="jump" className="h-[62%] w-[62%]" />
                )}
              </button>
            );
          })()}

          {/* Ground Combat Custom Finger Buttons */}
          {onGroundCombat && (
            <>
              {/* Dual-Ring Golden Crossed-Bullets Fire Triggers (matches Reference Image 2) */}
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
                const sz = Math.round(64 * item.scale * mobileScale);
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
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.95)}
                    className="pointer-events-auto absolute flex touch-none items-center justify-center rounded-full border-2 border-amber-300 bg-slate-950/82 shadow-[0_0_18px_rgba(245,158,11,0.45)] ring-2 ring-amber-400/45 active:scale-95"
                    aria-label="Fire Weapon"
                  >
                    <span className="pointer-events-none absolute inset-1 rounded-full border border-amber-200/50" />
                    <ControlButtonIcon id={fid} className="h-[68%] w-[68%]" />
                  </button>
                );
              })}

              {/* FPP / TPP Switch + Slide + Tactical Mark + Sprint Lock */}
              {settings.advanced.fppSwap &&
                (() => {
                  const item = getLayout('fpp_tpp');
                  if (!item || item.visible === false) return null;
                  const sz = Math.round(40 * item.scale * mobileScale);
                  return (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onTogglePerspective();
                      }}
                      style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.88)}
                      className={`pointer-events-auto absolute flex flex-col items-center justify-center rounded-full border-2 active:scale-95 ${presetRing}`}
                      aria-label="Toggle FPP/TPP View"
                    >
                      <ControlButtonIcon id="fpp_tpp" className="h-[52%] w-[52%]" />
                      <span className="text-[7px] font-black uppercase leading-none">
                        {hud.perspective.toUpperCase()}
                      </span>
                    </button>
                  );
                })()}

              {(isTdmMode || isTrainingMode || settings.basic.slideArena) &&
                (() => {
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
                      style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.88)}
                      className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                        hud.sliding ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                      }`}
                      aria-label="Tactical Slide"
                    >
                      <ControlButtonIcon id="slide" className="h-[60%] w-[60%]" />
                    </button>
                  );
                })()}

              {settings.advanced.universalMark &&
                (() => {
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
                      style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.88)}
                      className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${presetRing}`}
                      aria-label="Universal Mark"
                    >
                      <ControlButtonIcon id="mark" className="h-[58%] w-[58%]" />
                    </button>
                  );
                })()}

              {(() => {
                const item = getLayout('sprint_lock');
                if (!item || item.visible === false) return null;
                const sz = Math.round(38 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleAutoSprint();
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.88)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                      hud.autoSprinting ? 'border-emerald-300 bg-emerald-500 text-slate-950' : presetRing
                    }`}
                    aria-label="Auto Sprint"
                  >
                    <ControlButtonIcon id="sprint_lock" className="h-[60%] w-[60%]" />
                  </button>
                );
              })()}

              {/* Crosshair Scope Button */}
              {(() => {
                const item = getLayout('scope');
                if (item.visible === false) return null;
                const sz = Math.round(54 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onScope();
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.94)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                      hud.scoped
                        ? 'border-amber-200 bg-amber-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.55)]'
                        : 'border-slate-200/85 bg-slate-950/80 text-white shadow-[0_0_12px_rgba(15,23,42,0.5)]'
                    }`}
                    aria-label="Aim Down Sights"
                  >
                    <ControlButtonIcon id="scope" className="h-[66%] w-[66%]" />
                  </button>
                );
              })()}

              {settings.basic.quickScopeSwitch &&
                (() => {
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
                      style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.88)}
                      className={`pointer-events-auto absolute flex flex-col items-center justify-center rounded-full border-2 active:scale-95 ${presetRing}`}
                      aria-label="Quick Scope Switch"
                    >
                      <ControlButtonIcon id="quick_scope" className="h-[50%] w-[50%]" />
                      <span className="text-[7px] font-black uppercase leading-none">
                        {hud.activeScope.replace('red_dot', 'RD')}
                      </span>
                    </button>
                  );
                })()}

              {/* Crouch & Prone Silhouettes */}
              {(() => {
                const item = getLayout('crouch');
                const sz = Math.round(46 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleCrouch();
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                      hud.posture === 'crouch' ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                    }`}
                    aria-label="Crouch"
                  >
                    <ControlButtonIcon id="crouch" className="h-[62%] w-[62%]" />
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('prone');
                const sz = Math.round(46 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleProne();
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                      hud.posture === 'prone' ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                    }`}
                    aria-label="Prone"
                  >
                    <ControlButtonIcon id="prone" className="h-[66%] w-[66%]" />
                  </button>
                );
              })()}

              {/* Peek Left / Peek Right Silhouettes */}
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
                        style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                        className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                          hud.peekLean < -0.25
                            ? 'border-amber-200 bg-amber-500 text-slate-950'
                            : 'border-amber-400/80 bg-slate-950/78 text-amber-200'
                        }`}
                        aria-label="Peek Left"
                      >
                        <ControlButtonIcon id="peek_left" className="h-[62%] w-[62%]" />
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
                        style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                        className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                          hud.peekLean > 0.25
                            ? 'border-amber-200 bg-amber-500 text-slate-950'
                            : 'border-amber-400/80 bg-slate-950/78 text-amber-200'
                        }`}
                        aria-label="Peek Right"
                      >
                        <ControlButtonIcon id="peek_right" className="h-[62%] w-[62%]" />
                      </button>
                    );
                  })()}
                </>
              )}

              {/* Reload, Medkit, Frag, Smoke Silhouettes */}
              {(() => {
                const item = getLayout('reload');
                const sz = Math.round(44 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onReload();
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${
                      hud.reloading ? 'border-amber-300 bg-amber-500 text-slate-950' : presetRing
                    }`}
                    aria-label="Reload Weapon"
                  >
                    <ControlButtonIcon id="reload" className="h-[62%] w-[62%]" />
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('medkit');
                const sz = Math.round(42 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onMedkit();
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${presetRing}`}
                    aria-label="Use Medkit"
                  >
                    <ControlButtonIcon id="medkit" className="h-[62%] w-[62%] text-white" />
                    <span className="absolute -bottom-0.5 right-0 rounded-full bg-slate-950 px-1 font-mono text-[8px] font-black text-emerald-300">
                      {hud.medkits}
                    </span>
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('frag');
                const sz = Math.round(42 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onThrowGrenade('frag');
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${presetRing}`}
                    aria-label="Throw Frag Grenade"
                  >
                    <ControlButtonIcon id="frag" className="h-[62%] w-[62%] text-orange-300" />
                    <span className="absolute -bottom-0.5 right-0 rounded-full bg-slate-950 px-1 font-mono text-[8px] font-black text-orange-300">
                      {hud.fragCount}
                    </span>
                  </button>
                );
              })()}

              {(() => {
                const item = getLayout('smoke');
                const sz = Math.round(42 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onThrowGrenade('smoke');
                    }}
                    style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.9)}
                    className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 active:scale-95 ${presetRing}`}
                    aria-label="Throw Smoke Grenade"
                  >
                    <ControlButtonIcon id="smoke" className="h-[62%] w-[62%] text-slate-200" />
                    <span className="absolute -bottom-0.5 right-0 rounded-full bg-slate-950 px-1 font-mono text-[8px] font-black text-sky-300">
                      {hud.smokeCount}
                    </span>
                  </button>
                );
              })()}

              {hud.molotovCount > 0 && (() => {
                const item = getLayout('smoke');
                const sz = Math.round(38 * item.scale * mobileScale);
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onThrowGrenade('molotov');
                    }}
                    style={controlPosStyle(Math.min(20, item.xPct + 7), item.yPct, sz, item.opacity ?? 0.9)}
                    className="pointer-events-auto absolute flex items-center justify-center rounded-full border-2 border-orange-400/80 bg-slate-950/85 active:scale-95"
                    aria-label="Throw Molotov Cocktail"
                  >
                    <MatchItemIcon kind="molotov" className="h-[66%] w-[66%]" />
                    <span className="absolute -bottom-0.5 right-0 rounded-full bg-slate-950 px-1 font-mono text-[8px] font-black text-amber-300">
                      {hud.molotovCount}
                    </span>
                  </button>
                );
              })()}

              {/* Contextual Door & Drive Circular Mobile Buttons (non-overlapping layout coordinates) */}
              {hud.nearbyDoor &&
                (() => {
                  const item = getLayout('door');
                  if (!item || item.visible === false) return null;
                  const sz = Math.round(42 * item.scale * mobileScale);
                  return (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onToggleDoor();
                      }}
                      style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.92)}
                      className="pointer-events-auto absolute flex items-center justify-center rounded-full border-2 border-amber-300 bg-slate-950/88 text-amber-200 shadow-lg active:scale-95"
                      aria-label="Open or Close Door"
                    >
                      <ControlButtonIcon id="door" className="h-[60%] w-[60%]" />
                    </button>
                  );
                })()}

              {(hud.nearbyVehicle || hud.inVehicle) &&
                (() => {
                  const item = getLayout('drive');
                  if (!item || item.visible === false) return null;
                  const sz = Math.round(44 * item.scale * mobileScale);
                  return (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onToggleVehicle();
                      }}
                      style={controlPosStyle(item.xPct, item.yPct, sz, item.opacity ?? 0.92)}
                      className="pointer-events-auto absolute flex items-center justify-center rounded-full border-2 border-sky-400 bg-slate-950/88 text-sky-200 shadow-lg active:scale-95"
                      aria-label="Drive or Exit Vehicle"
                    >
                      <ControlButtonIcon id="drive" className="h-[60%] w-[60%]" />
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
                style={controlPosStyle(74, 64, Math.max(38, Math.round(44 * mobileScale)), 0.92)}
                className="pointer-events-auto absolute flex items-center justify-center rounded-full border-2 border-amber-300 bg-slate-950/90 text-[9px] font-black uppercase text-amber-300"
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
                style={controlPosStyle(88, 64, Math.max(42, Math.round(50 * mobileScale)), 0.94)}
                className="pointer-events-auto absolute flex items-center justify-center rounded-full border-2 border-sky-400 bg-sky-500/30 text-[9px] font-black uppercase text-sky-200"
              >
                Nitro
              </button>
            </>
          )}
          </div>
        </div>
      )}

      {/* Mark Radial Strip */}
      {markMenuOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed left-1/2 top-[calc(var(--hr-safe-top)+5.5rem)] z-30 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap justify-center gap-1.5 rounded-lg border border-amber-400/70 bg-slate-950/95 p-1.5 shadow-xl desktop:top-28"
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

      {/* BGMI-Style In-Match Backpack, Weapons & Gear Overlay */}
      {bagOpen && (() => {
        const maxWeight = 150 + Math.min(3, Math.max(0, hud.bagLevel)) * 150;
        const usedWeight = Math.min(
          maxWeight,
          Math.round(
            hud.reserveAmmo * 0.55 +
              hud.medkits * 20 +
              hud.firstAids * 10 +
              hud.bandages * 2 +
              hud.coolDrinks * 4 +
              hud.painkillers * 10 +
              (hud.fragCount + hud.smokeCount + hud.molotovCount) * 14 +
              hud.jerryCans * 20 +
              hud.repairKits * 12
          )
        );
        const slotCards: Array<{ slot: ActiveWeaponSlot; weaponId: WeaponId | null; label: string }> = [
          { slot: 1, weaponId: hud.weaponSlots.slot1, label: 'SLOT 1' },
          { slot: 2, weaponId: hud.weaponSlots.slot2, label: 'SLOT 2' },
          { slot: 3, weaponId: hud.weaponSlots.slot3, label: 'SIDEARM' },
        ];
        const activeWeaponSpec = WEAPON_SPECS[hud.weapon];
        const ammoLabel = activeWeaponSpec?.caliber ?? '5.56mm';
        const bagRows: Array<{
          key: string;
          label: string;
          count: number;
          iconKind: LootKind;
          onClick?: () => void;
        }> = [
          ...(hud.reserveAmmo > 0
            ? [{ key: 'ammo', label: ammoLabel, count: hud.reserveAmmo, iconKind: 'ammo' as LootKind }]
            : []),
          ...(hud.fragCount > 0
            ? [
                {
                  key: 'frag',
                  label: 'Frag Grenade',
                  count: hud.fragCount,
                  iconKind: 'frag' as LootKind,
                  onClick: () => {
                    onThrowGrenade('frag');
                    setBagOpen(false);
                  },
                },
              ]
            : []),
          ...(hud.smokeCount > 0
            ? [
                {
                  key: 'smoke',
                  label: 'Smoke Grenade',
                  count: hud.smokeCount,
                  iconKind: 'smoke' as LootKind,
                  onClick: () => {
                    onThrowGrenade('smoke');
                    setBagOpen(false);
                  },
                },
              ]
            : []),
          ...(hud.molotovCount > 0
            ? [
                {
                  key: 'molotov',
                  label: 'Molotov Cocktail',
                  count: hud.molotovCount,
                  iconKind: 'molotov' as LootKind,
                  onClick: () => {
                    onThrowGrenade('molotov');
                    setBagOpen(false);
                  },
                },
              ]
            : []),
          ...(hud.medkits > 0
            ? [
                {
                  key: 'medkit',
                  label: 'Med Kit',
                  count: hud.medkits,
                  iconKind: 'medkit' as LootKind,
                  onClick: () => onUseConsumable('medkit'),
                },
              ]
            : []),
          ...(hud.firstAids > 0
            ? [
                {
                  key: 'firstaid',
                  label: 'First Aid Kit',
                  count: hud.firstAids,
                  iconKind: 'firstaid' as LootKind,
                  onClick: () => onUseConsumable('firstaid'),
                },
              ]
            : []),
          ...(hud.bandages > 0
            ? [
                {
                  key: 'bandage',
                  label: 'Bandage',
                  count: hud.bandages,
                  iconKind: 'bandage' as LootKind,
                  onClick: () => onUseConsumable('bandage'),
                },
              ]
            : []),
          ...(hud.painkillers > 0
            ? [
                {
                  key: 'painkiller',
                  label: 'Painkiller',
                  count: hud.painkillers,
                  iconKind: 'painkiller' as LootKind,
                  onClick: () => onUseConsumable('painkiller'),
                },
              ]
            : []),
          ...(hud.coolDrinks > 0
            ? [
                {
                  key: 'cooldrink',
                  label: 'Energy Drink',
                  count: hud.coolDrinks,
                  iconKind: 'cooldrink' as LootKind,
                  onClick: () => onUseConsumable('cooldrink'),
                },
              ]
            : []),
        ];

        return (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed inset-0 z-40 flex h-full w-full justify-end"
          >
            {/* Click-outside left stage area */}
            <button
              type="button"
              aria-label="Close Backpack"
              onClick={() => setBagOpen(false)}
              className="h-full min-w-0 flex-1 bg-transparent"
            />

            {/* Left vertical Helmet / Vest / Bag durability strip */}
            <div className="flex shrink-0 flex-col items-center gap-2 pt-3 pr-2">
              {[
                {
                  id: 'helm',
                  lv: hud.helmetLevel,
                  kind: (hud.helmetLevel >= 3 ? 'helmet3' : hud.helmetLevel === 2 ? 'helmet2' : 'helmet1') as LootKind,
                  pct: Math.min(100, Math.round((hud.helmetHp / Math.max(1, hud.helmetLevel * 80 || 80)) * 100)),
                },
                {
                  id: 'vest',
                  lv: hud.vestLevel,
                  kind: (hud.vestLevel >= 3 ? 'vest3' : hud.vestLevel === 2 ? 'vest2' : 'vest1') as LootKind,
                  pct: Math.min(100, Math.round((hud.armor / 100) * 100)),
                },
                {
                  id: 'bag',
                  lv: hud.bagLevel,
                  kind: (hud.bagLevel >= 3 ? 'bag3' : hud.bagLevel === 2 ? 'bag2' : 'bag1') as LootKind,
                  pct: Math.min(100, Math.round((usedWeight / Math.max(1, maxWeight)) * 100)),
                },
              ].map((g) => (
                <div
                  key={g.id}
                  className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-[2px] border bg-[#0f141e]/86 ${
                    g.lv > 0 ? 'border-white/25' : 'border-white/10 opacity-45'
                  }`}
                >
                  <MatchItemIcon kind={g.kind} className="h-8 w-8" />
                  <span className="absolute -left-1.5 -top-1 rounded-[2px] bg-[#1e2636] px-1 text-[8px] font-black text-amber-300 border border-white/15">
                    L{g.lv}
                  </span>
                  <div className="absolute inset-x-1 bottom-0.5 h-1 overflow-hidden rounded-full bg-black/70">
                    <div
                      className={`h-full ${g.id === 'bag' ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${g.lv > 0 ? g.pct : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Center Dark Weapon Slots & Attachments Column */}
            <div className="flex h-full w-[38%] max-w-[330px] min-w-[205px] shrink-0 flex-col border-l border-white/15 bg-[rgba(16,20,28,0.92)] text-white">
              <div className="hr-scroll-thin min-h-0 flex-1 space-y-1.5 overflow-y-auto p-1.5">
                {slotCards.map(({ slot, weaponId, label }) => {
                  const spec = weaponId ? WEAPON_SPECS[weaponId] : null;
                  const isEq = hud.activeSlot === slot && Boolean(weaponId);
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!weaponId}
                      onClick={() => onSelectSlot(slot)}
                      className={`relative flex w-full flex-col rounded-[2px] border p-1.5 text-left transition ${
                        isEq
                          ? 'border-amber-400/90 bg-[rgba(32,38,50,0.96)]'
                          : 'border-white/10 bg-[rgba(22,27,36,0.86)] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-black uppercase">
                        <span className="truncate text-white">
                          {spec ? spec.name : label}
                        </span>
                        <span className="font-mono text-[9px] text-slate-300 tabular-nums">
                          {spec
                            ? isEq
                              ? `${spec.caliber} ${hud.ammoInMag}/${hud.reserveAmmo}`
                              : `${spec.caliber} ${spec.magSize}`
                            : 'EMPTY'}
                        </span>
                      </div>
                      <div className="relative my-1 flex h-12 items-center justify-center">
                        {isEq && (
                          <span className="absolute left-0 top-0 text-[9.5px] font-extrabold text-amber-400">
                            Equipped
                          </span>
                        )}
                        {weaponId ? (
                          <WeaponSilhouette weaponId={weaponId} className="h-11 w-full text-slate-100" />
                        ) : (
                          <span className="text-[9px] font-bold uppercase text-slate-500">No Weapon</span>
                        )}
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {(
                          [
                            { slotKey: 'optic', fallback: 'Optic' },
                            { slotKey: 'muzzle', fallback: 'Muzzle' },
                            { slotKey: 'grip', fallback: 'Grip' },
                            { slotKey: 'magazine', fallback: 'Mag' },
                            { slotKey: 'stock', fallback: 'Stock' },
                          ] as const
                        ).map((att) => {
                          const attId = isEq ? hud.attachments[att.slotKey] : null;
                          const attSpec = attId ? getAttachmentSpec(attId) : undefined;
                          return (
                            <div
                              key={att.slotKey}
                              className={`truncate rounded-[1px] border px-0.5 py-0.5 text-center text-[7.5px] font-bold ${
                                attSpec
                                  ? 'border-amber-400/55 bg-slate-800 text-amber-200'
                                  : 'border-white/10 bg-black/40 text-slate-500'
                              }`}
                              title={attSpec?.name ?? att.fallback}
                            >
                              {attSpec ? attSpec.shortLabel : att.fallback}
                            </div>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}

                {/* Quick Optics Strip */}
                <div className="rounded-[2px] border border-white/10 bg-black/35 p-1.5">
                  <div className="mb-1 text-[8.5px] font-black uppercase tracking-wider text-amber-300">
                    Quick Optics
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {SCOPE_MAGNIFICATIONS.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onSelectScope(sc.id)}
                        className={`rounded-[2px] border px-1.5 py-0.5 text-[9px] font-black uppercase ${
                          hud.activeScope === sc.id && !hud.cantedActive
                            ? 'border-amber-400 bg-amber-400 text-slate-950'
                            : 'border-white/15 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={onToggleCanted}
                      className={`rounded-[2px] border px-1.5 py-0.5 text-[9px] font-black uppercase ${
                        hud.cantedActive
                          ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                          : 'border-white/15 bg-slate-900 text-cyan-300'
                      }`}
                    >
                      Canted
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Far-Right Light-Grey Backpack X/600 Column */}
            <div className="flex h-full w-[24%] max-w-[205px] min-w-[140px] shrink-0 flex-col border-l border-slate-500/50 bg-[rgba(22,26,34,0.94)]">
              <div className="flex shrink-0 items-center justify-between border-b border-white/15 px-2 py-1.5 text-white">
                <div className="leading-tight">
                  <div className="text-[11px] font-black">Backpack</div>
                  <div className="font-mono text-[10px] font-bold text-slate-300 tabular-nums">
                    {usedWeight}/{maxWeight}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBagOpen(false)}
                  aria-label="Close Backpack"
                  className="flex h-6 w-6 items-center justify-center rounded text-slate-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="hr-scroll-thin min-h-0 flex-1 overflow-y-auto bg-[rgba(218,222,228,0.92)] p-1 text-slate-900">
                {bagRows.length === 0 ? (
                  <div className="py-8 text-center text-[10px] font-bold text-slate-600">
                    Backpack Empty
                  </div>
                ) : (
                  <div className="divide-y divide-slate-400/60 border border-slate-400/70 bg-white/80">
                    {bagRows.map((row) => (
                      <button
                        key={row.key}
                        type="button"
                        disabled={!row.onClick}
                        onClick={row.onClick}
                        className={`flex w-full items-center gap-2 px-1.5 py-1.5 text-left ${
                          row.onClick ? 'hover:bg-amber-100' : 'cursor-default'
                        }`}
                      >
                        <MatchItemIcon kind={row.iconKind} className="h-7 w-7 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[10px] font-extrabold text-slate-900">
                            {row.label}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-black text-slate-900 tabular-nums">
                          {row.count}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
