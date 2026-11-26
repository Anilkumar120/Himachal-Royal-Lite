import React, { useRef, useState } from 'react';
import {
  Backpack,
  Car,
  Crosshair,
  DoorOpen,
  Flame,
  HeartHandshake,
  HeartPulse,
  MessageSquare,
  Mic,
  MicOff,
  PackageOpen,
  Pause,
  RotateCw,
  Settings,
  Shield,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { HudSnapshot } from '../game/GameEngine.ts';
import {
  ALL_WEAPON_IDS,
  HIMACHAL_DROP_ZONES,
  VOICE_PACK_LINES,
  WEAPON_SPECS,
  type GameSettings,
  type KillFeedItem,
  type LootKind,
  type VoiceChatMessage,
  type WeaponId,
} from '../shared/types.ts';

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
  onToggleMic: () => void;
  onChangeVoiceChannel: (channel: 'team' | 'all') => void;
  onSendVoicePack: (lineId: string, text: string) => void;
  onMobileMove: (x: number, z: number) => void;
  onMobileAim: (dx: number, dy: number) => void;
  onMobileFire: (firing: boolean) => void;
  onPeek: (dir: -1 | 1, active: boolean) => void;
  onScope: () => void;
  onJump: () => void;
  onReload: () => void;
  onMedkit: () => void;
  onThrowGrenade: (kind: 'frag' | 'smoke') => void;
  onReviveHold: (holding: boolean) => void;
  onInteract: () => void;
  onToggleDoor: () => void;
  onToggleVehicle: () => void;
  onSwitchWeapon: (weapon: WeaponId) => void;
}

function formatLootLabel(kind: LootKind): string {
  switch (kind) {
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
  onToggleMic,
  onChangeVoiceChannel,
  onSendVoicePack,
  onMobileMove,
  onMobileAim,
  onMobileFire,
  onPeek,
  onScope,
  onJump,
  onReload,
  onMedkit,
  onThrowGrenade,
  onReviveHold,
  onInteract,
  onToggleDoor,
  onToggleVehicle,
  onSwitchWeapon,
}) => {
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [voicePackOpen, setVoicePackOpen] = useState(false);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const aimLast = useRef<{ x: number; y: number } | null>(null);

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current) return;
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

  const handleJoyEnd = () => {
    joyOrigin.current = null;
    setJoyOffset({ x: 0, y: 0 });
    onMobileMove(0, 0);
  };

  const handleAimStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    aimLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!aimLast.current) return;
    const dx = e.clientX - aimLast.current.x;
    const dy = e.clientY - aimLast.current.y;
    aimLast.current = { x: e.clientX, y: e.clientY };
    onMobileAim(dx * 1.35, dy * 1.35);
  };

  const handleAimEnd = () => {
    aimLast.current = null;
  };

  const mapWorldToMini = (wx: number, wz: number) => ({
    x: ((wx + 280) / 560) * 116,
    y: ((wz + 280) / 560) * 116,
  });

  const playerMini = mapWorldToMini(hud.playerX, hud.playerZ);
  const zoneMini = mapWorldToMini(hud.zoneX, hud.zoneZ);
  const zoneMiniR = (hud.zoneRadius / 560) * 116;

  const mins = Math.floor(hud.remainingSec / 60);
  const secs = String(hud.remainingSec % 60).padStart(2, '0');

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none overflow-hidden text-slate-100">
      {/* Scope Vignette Overlay */}
      {hud.scoped && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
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
      {!hud.parachuting && !hud.inVehicle && !hud.knocked && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-8 w-8">
            <span className="absolute left-1/2 top-0 h-2 w-0.5 -translate-x-1/2 bg-amber-300/90" />
            <span className="absolute bottom-0 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-amber-300/90" />
            <span className="absolute left-0 top-1/2 h-0.5 w-2 -translate-y-1/2 bg-amber-300/90" />
            <span className="absolute right-0 top-1/2 h-0.5 w-2 -translate-y-1/2 bg-amber-300/90" />
            {hud.hitmarker !== 'none' && (
              <svg viewBox="0 0 24 24" className="absolute inset-0 h-8 w-8">
                <path
                  d="M4 4L9 9M20 4L15 9M4 20L9 15M20 20L15 15"
                  stroke={hud.hitmarker === 'head' ? '#ef4444' : '#ffffff'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Top-Left 100-Player Alive / Kills / 10-Min 4-Zone Timer / Controls */}
      <div className="fixed left-3 top-3 flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-2.5 rounded-lg border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs">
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
          <div className="h-4 w-px bg-slate-700" />
          <div className="font-bold uppercase tracking-wider text-sky-300">{hud.district}</div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="pointer-events-auto rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 text-slate-200 hover:border-amber-400"
          aria-label="Toggle Audio"
        >
          {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="pointer-events-auto rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 text-slate-200 hover:border-amber-400"
          aria-label="Settings"
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onPause}
          className="pointer-events-auto rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 text-slate-200 hover:border-amber-400"
          aria-label="Pause"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>

      {/* Squadmate HP Status (Top-Left below header) */}
      {hud.squadmates.length > 0 && (
        <div className="fixed left-3 top-14 flex flex-col gap-1">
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
        className={`fixed left-3 flex flex-col gap-1 ${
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

      {/* Top-Right Minimap & ALL / TEAM Voice Chat Controls */}
      <div className="fixed right-3 top-3 flex flex-col items-end gap-2">
        <div className="rounded-lg border border-slate-700/90 bg-slate-950/90 p-1.5">
          <svg width="116" height="116" viewBox="0 0 116 116" className="block rounded bg-[#182620]">
            <circle
              cx={zoneMini.x}
              cy={zoneMini.y}
              r={Math.max(2, zoneMiniR)}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.2"
              strokeDasharray="3 2"
            />
            {HIMACHAL_DROP_ZONES.map((dz) => {
              const p = mapWorldToMini(dz.x, dz.z);
              return (
                <g key={dz.id}>
                  <circle cx={p.x} cy={p.y} r="1.5" fill="#fbbf24" />
                  <text x={p.x + 2.5} y={p.y + 1.5} fontSize="5.2" fill="#cbd5e1" fontWeight="600">
                    {dz.id}
                  </text>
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
                    r={a.isTeammate ? 2.4 : 1.7}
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

        {/* Voice Channel Switcher (ALL vs TEAM), Mic Toggle, & Voice Pack */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-slate-700/90 bg-slate-950/90 p-1 text-[10px] font-extrabold">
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
          <div className="pointer-events-auto flex w-48 flex-col gap-1 rounded-lg border border-slate-700 bg-slate-950/95 p-1.5 shadow-xl">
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

      {/* Parachute Landing / Outside Zone Danger / Knocked Overlay */}
      {hud.parachuting && (
        <div className="fixed left-1/2 top-16 -translate-x-1/2 rounded-md border border-amber-400/50 bg-slate-950/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
          Parachute Deploying — Steer to Land
        </div>
      )}

      {hud.outsideZoneWarning && (
        <div className="fixed left-1/2 top-24 -translate-x-1/2 rounded-md border border-rose-500 bg-rose-950/90 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-rose-200">
          Outside Zone {hud.zoneStage} — Taking Health Damage! Run Inside Safe Circle
        </div>
      )}

      {hud.knocked && (
        <div className="fixed bottom-32 left-1/2 flex w-64 -translate-x-1/2 flex-col items-center gap-1 rounded-lg border border-rose-500 bg-rose-950/95 px-4 py-2 text-center">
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

      {/* Contextual Action Prompts: Revive / Door Open-Close / Vehicle / Floor Loot */}
      {!hud.knocked && hud.nearbyKnockedTeammate ? (
        <div className="fixed bottom-28 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1">
          <button
            type="button"
            onPointerDown={() => onReviveHold(true)}
            onPointerUp={() => onReviveHold(false)}
            onPointerLeave={() => onReviveHold(false)}
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-emerald-400 bg-slate-950/95 px-4 py-2 text-xs font-black uppercase tracking-wider text-emerald-300 shadow-lg"
          >
            <HeartHandshake className="h-4 w-4" />
            Hold [R] Revive {hud.nearbyKnockedTeammate.name}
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
      ) : hud.inVehicle ? (
        <button
          type="button"
          onClick={onToggleVehicle}
          className="pointer-events-auto fixed bottom-28 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-lg border border-sky-400 bg-slate-950/95 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-sky-300 shadow-lg"
        >
          <Car className="h-4 w-4" />
          <span className="font-mono tabular-nums">{hud.vehicleSpeedKmh} km/h</span>
          <span className="text-slate-400">|</span>
          <span>Exit Car [F]</span>
        </button>
      ) : hud.nearbyDoor ? (
        <button
          type="button"
          onClick={onToggleDoor}
          className="pointer-events-auto fixed bottom-28 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-lg"
        >
          <DoorOpen className="h-4 w-4" />
          {hud.nearbyDoor.open ? 'Close House Door [F]' : 'Open House Door [F]'}
        </button>
      ) : hud.nearbyLoot ? (
        <button
          type="button"
          onClick={onInteract}
          className="pointer-events-auto fixed bottom-28 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400 bg-slate-950/95 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-amber-300 shadow-lg"
        >
          <PackageOpen className="h-4 w-4" />
          Loot {formatLootLabel(hud.nearbyLoot.kind)} [F]
        </button>
      ) : hud.nearbyVehicle ? (
        <button
          type="button"
          onClick={onToggleVehicle}
          className="pointer-events-auto fixed bottom-28 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-emerald-400 bg-slate-950/95 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-emerald-300 shadow-lg"
        >
          <Car className="h-4 w-4" />
          Drive {hud.nearbyVehicle.kind.toUpperCase()} [F]
        </button>
      ) : null}

      {/* Bottom-Center Gear (Bag/Attachments/Grenades/Meds), Weapons & HP/Armor/Ammo */}
      <div className="fixed bottom-3 left-1/2 flex max-w-[94vw] -translate-x-1/2 flex-col items-center gap-1.5">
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
        </div>

        <div className="flex items-center gap-2.5 rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-purple-300" title="Backpack Level">
            <Backpack className="h-3.5 w-3.5" />
            <span>Lv.{hud.bagLevel}</span>
          </div>
          {(hud.hasScope4x || hud.hasComp || hud.hasExtMag) && (
            <div className="flex items-center gap-1 font-mono text-[9px] font-bold text-cyan-300">
              {hud.hasScope4x && <span className="rounded bg-cyan-950 px-1">4X</span>}
              {hud.hasComp && <span className="rounded bg-cyan-950 px-1">CMP</span>}
              {hud.hasExtMag && <span className="rounded bg-cyan-950 px-1">EXT</span>}
            </div>
          )}
          <div className="h-4 w-px bg-slate-700" />
          <div className="flex items-center gap-1">
            <Shield className="h-3.5 w-3.5 text-sky-400" />
            <span className="w-6 font-mono text-xs font-bold tabular-nums text-sky-300">{hud.armor}</span>
          </div>
          <div className="h-2.5 w-24 overflow-hidden rounded-sm bg-slate-800 sm:w-32">
            <div
              className={`h-full transition-all duration-150 ${
                hud.hp > 50 ? 'bg-emerald-500' : hud.hp > 25 ? 'bg-amber-400' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hud.hp))}%` }}
            />
          </div>
          <span className="w-7 font-mono text-xs font-extrabold tabular-nums text-white">{hud.hp}</span>
          <div className="h-4 w-px bg-slate-700" />
          <div className="font-mono text-xs font-bold tabular-nums text-amber-300">
            {hud.reloading ? 'RELOAD...' : `${hud.ammoInMag} / ${hud.reserveAmmo}`}
          </div>
        </div>
      </div>

      {/* Peek Left & Peek Right Buttons (Always shown if Peek enabled on touch or desktop tactical access) */}
      {settings.peekEnabled && !hud.parachuting && !hud.inVehicle && !hud.knocked && (
        <div
          className={`pointer-events-auto fixed flex gap-1.5 ${
            isTouchDevice ? 'bottom-36 left-4' : 'bottom-12 right-3'
          }`}
        >
          <button
            type="button"
            onPointerDown={() => onPeek(-1, true)}
            onPointerUp={() => settings.peekMode === 'hold' && onPeek(-1, false)}
            onPointerCancel={() => settings.peekMode === 'hold' && onPeek(-1, false)}
            className={`rounded-lg border px-2.5 py-2 text-[11px] font-black uppercase ${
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
            onPointerCancel={() => settings.peekMode === 'hold' && onPeek(1, false)}
            className={`rounded-lg border px-2.5 py-2 text-[11px] font-black uppercase ${
              hud.peekLean > 0.25
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-slate-600 bg-slate-950/90 text-slate-200'
            }`}
          >
            Peek-R [E]
          </button>
        </div>
      )}

      {/* Desktop Controls Hint vs Mobile Touch Joystick + Combat Cluster */}
      {!isTouchDevice ? (
        <div className="fixed bottom-3 right-3 rounded bg-slate-950/80 px-2.5 py-1 text-[10px] font-medium tracking-wide text-slate-400">
          {hud.pointerLocked
            ? 'WASD Move · Q/E Peek · V/RMB Scope · F Door/Loot/Car · G Frag · B Smoke · R Reload/Revive · H Med'
            : 'Click View to Aim · Q/E Peek · F Open Door/Loot · 1-8 Guns'}
        </div>
      ) : (
        <>
          {/* Virtual Touch Joystick */}
          <div
            onPointerDown={handleJoyStart}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className="pointer-events-auto fixed bottom-6 left-4 flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-slate-500/60 bg-slate-950/60"
          >
            <div
              className="h-10 w-10 rounded-full border border-amber-300 bg-amber-400/75"
              style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
            />
          </div>

          {/* Right Drag-to-Aim Pad */}
          <div
            onPointerDown={handleAimStart}
            onPointerMove={handleAimMove}
            onPointerUp={handleAimEnd}
            onPointerCancel={handleAimEnd}
            className="pointer-events-auto fixed bottom-28 right-4 h-36 w-44 touch-none rounded-xl border border-slate-700/20 bg-transparent"
          />

          {/* Right Action Cluster */}
          <div className="pointer-events-auto fixed bottom-5 right-4 flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onReload}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-600 bg-slate-900/90 text-slate-200 active:scale-95"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onJump}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-600 bg-slate-900/90 text-[10px] font-bold uppercase text-slate-200 active:scale-95"
              >
                Jump
              </button>
            </div>
            <button
              type="button"
              onClick={onScope}
              className={`flex h-12 w-12 items-center justify-center rounded-full border active:scale-95 ${
                hud.scoped
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-slate-600 bg-slate-900/90 text-amber-300'
              }`}
            >
              <Crosshair className="h-5 w-5" />
            </button>
            <button
              type="button"
              onPointerDown={() => onMobileFire(true)}
              onPointerUp={() => onMobileFire(false)}
              onPointerCancel={() => onMobileFire(false)}
              className="flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500 text-xs font-extrabold uppercase text-slate-950 shadow-lg active:scale-95"
            >
              FIRE
            </button>
          </div>
        </>
      )}
    </div>
  );
};
