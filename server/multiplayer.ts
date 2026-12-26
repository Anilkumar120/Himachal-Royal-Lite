import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AIRSTRIP_CENTER_X,
  AIRSTRIP_ELEVATION,
  AIRSTRIP_PLANE_Z,
  createPlaneRoute,
  evaluatePlaneTransform,
  PARACHUTE_AUTO_OPEN_WORLD_AGL,
  PLANE_FLIGHT_METERS,
  surfaceHeightAt,
} from '../src/shared/terrainMath.ts';
import { resolveCombatDamage } from '../src/shared/combat.ts';
import { refreshWeatherClock, type LiveWeatherState } from '../src/shared/weather.ts';
import { fetchLiveHimachalWeather, getCachedOrFallbackWeather } from './weatherService.ts';
import {
  buildWorldCollisionData,
  findOpenRescuePosition,
  getClimbableSurfaceHeightAt,
  getFloorPadHeightAt,
  getRockSurfaceHeightAt,
  hasLineOfSight,
  isValidWallClimbStep,
  isValidWindowVaultStep,
  moveWithCollisions,
  resolveEntityCollisions,
} from '../src/shared/worldColliders.ts';
import {
  ALL_SKIN_CATALOG,
  ALL_WEAPON_IDS,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_EQUIPPED_SKINS,
  DEFAULT_VEHICLE_SKIN,
  EMOTE_CATALOG,
  getMatchTierForLevel,
  HIMACHAL_DROP_ZONES,
  MATCH_MODES,
  MAX_RECALLS_PER_PLAYER,
  normalizeEquippedSkins,
  PLANE_JUMP_LOCK_SEC,
  RECALL_CLOSE_SEC,
  RECALL_CLOSE_ZONE_STAGE,
  RECALL_COOLDOWN_SEC,
  RECALL_TOWERS,
  VEHICLE_SPEC_MAP,
  WEAPON_SPECS,
  ZONE_SCHEDULE_10MIN,
  type AirDropState,
  type CreatureId,
  type DoorSyncState,
  type EmoteId,
  type EquippedSkins,
  type GameModeVariant,
  type HimachalDistrict,
  type IndoorSpot,
  type LobbyPartyMember,
  type LobbyPartyState,
  type LootKind,
  type LootNodeState,
  type MatchModeId,
  type MatchPhase,
  type MatchWinnerMember,
  type PetId,
  type PetVariantId,
  type PlayerPosture,
  type RecallTowerState,
  type RedZoneState,
  type RemoteActorState,
  type RoomSnapshot,
  type SquadInviteItem,
  type VehicleKind,
  type VehicleState,
  type WeaponId,
} from '../src/shared/types.ts';
import {
  createSquadInvite,
  getUserById,
  listSquadInvitesForUser,
  recordMatchResult,
  removeSquadInvite,
  sanitizeCreature,
  sanitizeDistrict,
  sanitizeName,
  sanitizeWeapon,
  verifySessionToken,
} from './store.ts';

export interface ActiveRoomSummary {
  roomId: string;
  mode: MatchModeId;
  modeVariant: GameModeVariant;
  matchPhase: MatchPhase;
  humanCount: number;
  aliveCount: number;
  tierName: string;
  hostName: string;
}

interface ServerActor extends RemoteActorState {
  patrolTargetX: number;
  patrolTargetZ: number;
  fireCooldownMs: number;
  botJumpProgress: number;
  zoneDmgAccum: number;
  botStuckSec: number;
  damageDealt: number;
  campSpot?: IndoorSpot | null;
  campTimerSec?: number;
  lastDamagedAtMs?: number;
  lastAttackerId?: string;
  lastAttackerWeapon?: string;
  respawnAtMs?: number;
  ws?: WebSocket;
  recordedResult?: boolean;
  followingLeader?: boolean;
  recallable?: boolean;
  timesRecalled?: number;
  eliminatedPlacement?: number;
}

interface GameRoom {
  id: string;
  mode: MatchModeId;
  modeVariant: GameModeVariant;
  tdmBlueScore: number;
  tdmRedScore: number;
  tdmCenter: { x: number; z: number };
  targetLevel: number;
  matchTierName: string;
  phase: 'active' | 'ended';
  matchPhase: MatchPhase;
  phaseTimerSec: number;
  phaseEndsAtMs: number;
  expectedPartyIds: Set<string>;
  syncHoldUntilMs: number;
  planeProgress: number;
  planeStartX: number;
  planeStartZ: number;
  planeEndX: number;
  planeEndZ: number;
  planeX: number;
  planeY: number;
  planeZ: number;
  planeYaw: number;
  createdAt: number;
  elapsedSec: number;
  zoneStage: 1 | 2 | 3 | 4;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  nextZoneX: number;
  nextZoneZ: number;
  nextZoneRadius: number;
  spawnedDropStages: Set<number>;
  airdrops: Map<string, AirDropState>;
  recallTowers: Map<string, RecallTowerState>;
  redZone: RedZoneState;
  artilleryAccumSec: number;
  actors: Map<string, ServerActor>;
  jumpLeaders: Map<string, string>;
  vehicles: Map<string, VehicleState>;
  loot: Map<string, LootNodeState>;
  doors: Map<string, DoorSyncState>;
  winnerId: string | null;
  winnerName: string | null;
  mvpName?: string | null;
  mvpKills?: number;
  mvpDamage?: number;
  winningTeam?: MatchWinnerMember[];
  medals?: string[];
  weather: LiveWeatherState;
  weatherDistrict: HimachalDistrict;
  lastWeatherRefreshMs: number;
  lastTickMs: number;
  zoneClockSec: number;
  zeroZoneTimerSec: number;
  lastAliveTrack: number;
  lastElimAtSec: number;
  doorsDirty: boolean;
  snapshotSeq: number;
}

const TARGET_ROOM_POPULATION = 100;
const MATCH_DURATION_SEC = 840; // 14 minutes (4 zones)
const WARMUP_DURATION_SEC = 45;
const BOARDING_DURATION_SEC = 10;
const PLANE_DURATION_SEC = 44;

const BOT_CALLSIGNS = [
  'ShimlaGhost', 'ManaliYeti', 'KangraFalcon', 'UnaStriker', 'HamirpurViper',
  'SujanpurRaja', 'SolangSniper', 'KulluShadow', 'DharamshalaAce', 'MandiEagle',
  'ChambaWolf', 'PalampurRanger', 'BilaspurHawk', 'KasauliScout', 'KinnaurApex',
  'SpitiNomad', 'DalhousieFox', 'RohruBlaze', 'NahanTiger', 'KeylongFrost',
];

function sanitizeMode(raw: unknown): MatchModeId {
  if (typeof raw === 'string' && MATCH_MODES.some((m) => m.id === raw)) {
    return raw as MatchModeId;
  }
  return 'squad';
}

function sanitizeModeVariant(raw: unknown): GameModeVariant {
  if (
    raw === 'classic' ||
    raw === 'tdm_warehouse' ||
    raw === 'tdm_hangar' ||
    raw === 'tdm_ruins'
  ) {
    return raw;
  }
  return 'classic';
}

function getTdmArenaCenter(variant: GameModeVariant): { x: number; z: number } {
  if (variant === 'tdm_hangar') return { x: 168, z: -152 };
  if (variant === 'tdm_ruins') return { x: 0, z: -12 };
  return { x: -176, z: 36 };
}

function pickBotEquippedSkins(seed: number, targetLevel: number): EquippedSkins {
  const tierIndex = targetLevel >= 66 ? 4 : targetLevel >= 36 ? 3 : targetLevel >= 16 ? 2 : 1;
  const pickFrom = (cat: keyof EquippedSkins, offset: number): string => {
    const pool = ALL_SKIN_CATALOG.filter(
      (s) =>
        s.category === cat &&
        ((s.unlockLevel ?? 1) <= Math.max(5, targetLevel + 12) || tierIndex >= 3)
    );
    if (pool.length === 0) return DEFAULT_EQUIPPED_SKINS[cat] ?? 'veh_factory';
    return pool[(seed + offset) % pool.length].id;
  };
  return {
    outfit: pickFrom('outfit', 1),
    gun: pickFrom('gun', 2),
    bag: pickFrom('bag', 3),
    helmet: pickFrom('helmet', 4),
    cap: pickFrom('cap', 5),
    pants: pickFrom('pants', 6),
    parachute: pickFrom('parachute', 7),
  };
}

function createLootForRoom(indoorSpots: IndoorSpot[]): Map<string, LootNodeState> {
  const loot = new Map<string, LootNodeState>();
  const postDropPool: LootKind[] = [
    'akm47', 'm416lite', 'scarl', 'ump45', 'm249', 's12k', 'kar98k', 'awm', 'p92', 'knife',
    'bag1', 'bag2', 'bag3', 'scope4x', 'comp', 'extmag',
    'frag', 'smoke', 'medkit', 'firstaid', 'bandage', 'cooldrink', 'painkiller',
    'vest1', 'vest2', 'vest3', 'helmet1', 'helmet2', 'helmet3', 'ammo',
  ];
  let idx = 0;
  for (const spot of indoorSpots) {
    for (let j = 0; j < 2; j++) {
      const x = spot.x + (j === 0 ? -1.1 : 1.1);
      const z = spot.z + (j === 0 ? -0.9 : 0.9);
      const kind = postDropPool[(idx * 5 + j * 3) % postDropPool.length];
      const id = `loot_${idx++}`;
      loot.set(id, { id, kind, x, y: spot.y, z, claimed: false });
    }
  }
  for (const dz of HIMACHAL_DROP_ZONES) {
    // Town perimeter crates
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.25;
      const dist = 10 + (i % 4) * 7;
      const x = dz.x + Math.cos(ang) * dist;
      const z = dz.z + Math.sin(ang) * dist;
      const kind = postDropPool[(idx + i * 2) % postDropPool.length];
      const id = `loot_${idx++}`;
      loot.set(id, { id, kind, x, z, claimed: false });
    }
  }
  return loot;
}

function createVehiclesForRoom(
  worldData: ReturnType<typeof buildWorldCollisionData>
): Map<string, VehicleState> {
  const vehicles = new Map<string, VehicleState>();
  const kinds: VehicleKind[] = ['thar', 'uaz_closed', 'buggy', 'dacia', 'pickup_open', 'motorcycle'];
  HIMACHAL_DROP_ZONES.forEach((dz, i) => {
    const kind = kinds[i % kinds.length];
    const spec = VEHICLE_SPEC_MAP[kind] ?? VEHICLE_SPEC_MAP.uaz_closed;
    const rawX = dz.x + 18;
    const rawZ = dz.z - 14;
    const safePos = resolveEntityCollisions(
      worldData.colliders,
      () => true,
      rawX,
      rawZ,
      surfaceHeightAt(rawX, rawZ),
      2.3
    );
    const padY = getFloorPadHeightAt(safePos.x, safePos.z, worldData.floorPads);
    const gY = surfaceHeightAt(safePos.x, safePos.z);
    const y = padY !== null ? Math.max(padY, gY) : gY;
    const id = `veh_${i}`;
    vehicles.set(id, {
      id,
      kind,
      x: safePos.x,
      y,
      z: safePos.z,
      yaw: (i * 0.9) % (Math.PI * 2),
      driverId: null,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      fuel: spec.fuelCapacity,
      engineOn: true,
      headlightsOn: false,
      braking: false,
      tyres: Array.from({ length: Math.max(0, spec.tyreCount) }, () => true),
      passengers: Array.from({ length: Math.max(1, spec.seats) }, () => null),
      skinId: DEFAULT_VEHICLE_SKIN,
    });
  });
  return vehicles;
}

function createDoorsForRoom(doorEntries: Array<{ id: string }>): Map<string, DoorSyncState> {
  const doors = new Map<string, DoorSyncState>();
  for (const d of doorEntries) {
    doors.set(d.id, { id: d.id, open: false });
  }
  return doors;
}

function computeZoneState(elapsedSec: number): {
  stage: 1 | 2 | 3 | 4;
  radius: number;
  nextRadius: number;
  dpsOutside: number;
} {
  const clamped = Math.max(0, Math.min(MATCH_DURATION_SEC, elapsedSec));
  const cfg =
    ZONE_SCHEDULE_10MIN.find((z) => clamped >= z.startSec && clamped <= z.endSec) ??
    ZONE_SCHEDULE_10MIN[ZONE_SCHEDULE_10MIN.length - 1];
  const progress = Math.max(0, Math.min(1, (clamped - cfg.startSec) / (cfg.endSec - cfg.startSec)));
  let radius = cfg.startRadius + (cfg.endRadius - cfg.startRadius) * progress;
  let dpsOutside = cfg.dpsOutside;
  // Final sudden-death collapse over the last 45s of Zone 4 down to 0m so Ranked/Classic matches never stall
  if (clamped >= 795) {
    const fin = Math.min(1, (clamped - 795) / 45);
    const overtimeSec = Math.max(0, elapsedSec - MATCH_DURATION_SEC);
    radius = Math.max(0, radius * (1 - fin));
    dpsOutside = Math.round(cfg.dpsOutside * (1 + fin * 1.8) + overtimeSec * 2.2);
  }
  return {
    stage: cfg.stage,
    radius,
    nextRadius: clamped >= 795 ? 0 : cfg.endRadius,
    dpsOutside,
  };
}

export function attachMultiplayerServer(httpServer: HttpServer): {
  getActiveRooms: () => ActiveRoomSummary[];
  pushLobbyInvite: (invite: SquadInviteItem) => boolean;
} {
  const wss = new WebSocketServer({ noServer: true });
  const worldData = buildWorldCollisionData();
  const doorEntries: Array<{ id: string; x: number; y: number; z: number }> = [
    ...worldData.houses.map((h) => ({ id: h.doorId, x: h.doorX, y: h.doorY, z: h.doorZ })),
    ...worldData.warehouses.flatMap((w) => [
      { id: w.frontDoorId, x: w.frontDoorX, y: w.frontDoorY, z: w.frontDoorZ },
      { id: w.backDoorId, x: w.backDoorX, y: w.backDoorY, z: w.backDoorZ },
    ]),
  ];
  const walkHeightAt = (x: number, z: number, currentY?: number): number => {
    let y = surfaceHeightAt(x, z);
    const padY = getFloorPadHeightAt(x, z, worldData.floorPads, currentY);
    if (padY !== null && padY > y) y = padY;
    const rockY = getRockSurfaceHeightAt(worldData.colliders, x, z, currentY);
    if (rockY !== null && rockY > y) y = rockY;
    const wallY = getClimbableSurfaceHeightAt(worldData.colliders, x, z, currentY);
    if (wallY !== null && wallY > y) y = wallY;
    return y;
  };
  const roomDoorChecker = (room: GameRoom) => (doorId: string): boolean =>
    room.doors.get(doorId)?.open ?? false;

  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url ?? '').split('?')[0];
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });
  const rooms = new Map<string, GameRoom>();

  // Persistent Lobby Presence, 4-Player Shared Parties & 10-Second Live Invites
  const lobbyClients = new Map<string, { ws: WebSocket; member: LobbyPartyMember; partyId: string }>();
  const parties = new Map<string, LobbyPartyState>();
  const pendingInvites = new Map<string, SquadInviteItem>();

  function sendToLobbyUser(userId: string, payload: Record<string, unknown>): boolean {
    const client = lobbyClients.get(userId);
    if (!client || client.ws.readyState !== WebSocket.OPEN) return false;
    client.ws.send(JSON.stringify(payload));
    return true;
  }

  function broadcastPartyState(party: LobbyPartyState): void {
    const msg = { type: 'lobby:party_state', party };
    for (const m of party.members) {
      sendToLobbyUser(m.id, msg);
    }
  }

  function ensureSoloPartyForMember(member: LobbyPartyMember, opts?: { roomCode?: string; mode?: MatchModeId; modeVariant?: GameModeVariant; dropZone?: HimachalDistrict }): LobbyPartyState {
    const partyId = `P_${member.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12)}`;
    const roomClean =
      (opts?.roomCode ?? '').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 16) ||
      `HP-${member.id.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase() || 'SQUAD1'}`;
    const party: LobbyPartyState = {
      partyId,
      roomCode: roomClean,
      leaderId: member.id,
      mode: opts?.mode ?? 'squad',
      modeVariant: opts?.modeVariant ?? 'classic',
      dropZone: opts?.dropZone ?? member.district,
      members: [{ ...member, ready: true, followingLeader: false }],
    };
    parties.set(partyId, party);
    return party;
  }

  function findPartyContainingUser(userId: string): LobbyPartyState | undefined {
    const client = lobbyClients.get(userId);
    if (client) {
      const p = parties.get(client.partyId);
      if (p && p.members.some((m) => m.id === userId)) return p;
    }
    for (const p of parties.values()) {
      if (p.members.some((m) => m.id === userId)) return p;
    }
    return undefined;
  }

  function removeUserFromCurrentParty(userId: string): void {
    const existing = findPartyContainingUser(userId);
    if (!existing) return;
    existing.members = existing.members.filter((m) => m.id !== userId);
    if (existing.members.length === 0) {
      parties.delete(existing.partyId);
      return;
    }
    if (existing.leaderId === userId) {
      existing.leaderId = existing.members[0].id;
      existing.members[0].followingLeader = false;
      existing.members[0].ready = true;
    }
    broadcastPartyState(existing);
  }

  function pushLobbyInvite(invite: SquadInviteItem): boolean {
    const enriched: SquadInviteItem = {
      ...invite,
      expiresAtMs: invite.expiresAtMs ?? Date.now() + 10_000,
    };
    pendingInvites.set(enriched.id, enriched);
    return sendToLobbyUser(enriched.toId, { type: 'lobby:invite_received', invite: enriched });
  }

  function getOrCreateRoom(
    rawRoomId: string,
    requestedMode: MatchModeId,
    requestedVariant: GameModeVariant = 'classic'
  ): GameRoom {
    const cleanId =
      rawRoomId.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 16) || 'HIMACHAL-1';
    const existing = rooms.get(cleanId);
    if (existing && existing.phase === 'active') {
      const connectedHumans = Array.from(existing.actors.values()).filter(
        (a) => !a.isBot && a.ws && a.ws.readyState === WebSocket.OPEN
      );
      if (
        connectedHumans.length > 0 ||
        (existing.matchPhase === 'warmup' &&
          existing.mode === requestedMode &&
          existing.modeVariant === requestedVariant)
      ) {
        return existing;
      }
      rooms.delete(cleanId);
    }

    const isTdm = requestedVariant.startsWith('tdm_');
    const tdmCenter = getTdmArenaCenter(requestedVariant);
    const modeSpec = MATCH_MODES.find((m) => m.id === requestedMode) ?? MATCH_MODES[0];
    const centerDz = HIMACHAL_DROP_ZONES[Math.floor(Math.random() * HIMACHAL_DROP_ZONES.length)];
    const route = createPlaneRoute();
    const initNextX = isTdm ? tdmCenter.x : centerDz.x * 0.35;
    const initNextZ = isTdm ? tdmCenter.z : centerDz.z * 0.35;
    const initTier = getMatchTierForLevel(1);
    const room: GameRoom = {
      id: cleanId,
      mode: modeSpec.id,
      modeVariant: requestedVariant,
      tdmBlueScore: 0,
      tdmRedScore: 0,
      tdmCenter,
      targetLevel: 1,
      matchTierName: initTier.name,
      phase: 'active',
      matchPhase: isTdm ? 'plane' : 'warmup',
      phaseTimerSec: isTdm ? 0 : WARMUP_DURATION_SEC,
      phaseEndsAtMs: isTdm ? Date.now() : Date.now() + WARMUP_DURATION_SEC * 1000,
      expectedPartyIds: new Set(),
      syncHoldUntilMs: 0,
      planeProgress: isTdm ? 1 : 0,
      planeStartX: route.startX,
      planeStartZ: route.startZ,
      planeEndX: route.endX,
      planeEndZ: route.endZ,
      planeX: route.startX,
      planeY: 112,
      planeZ: route.startZ,
      planeYaw: route.yaw,
      createdAt: Date.now(),
      elapsedSec: 0,
      zoneStage: 1,
      zoneX: isTdm ? tdmCenter.x : initNextX,
      zoneZ: isTdm ? tdmCenter.z : initNextZ,
      zoneRadius: isTdm ? 52 : ZONE_SCHEDULE_10MIN[0].startRadius,
      nextZoneX: initNextX,
      nextZoneZ: initNextZ,
      nextZoneRadius: isTdm ? 52 : ZONE_SCHEDULE_10MIN[0].endRadius,
      spawnedDropStages: new Set(),
      airdrops: new Map(),
      recallTowers: new Map(
        (isTdm ? [] : RECALL_TOWERS).map((t) => [t.id, { ...t, ready: true, cooldownSec: 0 }])
      ),
      redZone: {
        active: false,
        x: 0,
        z: 0,
        radius: 46,
        countdownSec: 32,
        timerSec: 0,
      },
      artilleryAccumSec: 0,
      actors: new Map(),
      jumpLeaders: new Map(),
      vehicles: isTdm ? new Map() : createVehiclesForRoom(worldData),
      loot: isTdm ? new Map() : createLootForRoom(worldData.indoorSpots),
      doors: createDoorsForRoom(doorEntries),
      winnerId: null,
      winnerName: null,
      mvpName: null,
      mvpKills: 0,
      mvpDamage: 0,
      winningTeam: [],
      medals: [],
      weather: { ...getCachedOrFallbackWeather('Shimla'), isNight: false },
      weatherDistrict: 'Shimla',
      lastWeatherRefreshMs: 0,
      lastTickMs: Date.now(),
      zoneClockSec: 0,
      zeroZoneTimerSec: 0,
      lastAliveTrack: isTdm ? 8 : TARGET_ROOM_POPULATION,
      lastElimAtSec: 0,
      doorsDirty: true,
      snapshotSeq: 0,
    };
    void fetchLiveHimachalWeather('Shimla').then((w) => {
      room.weather = { ...w, isNight: false };
      room.lastWeatherRefreshMs = Date.now();
    });

    if (isTdm) {
      // Spawn 3 Blue Team bots + 4 Red Team bots (8-player 4v4 arena with human taking 1st Blue slot)
      for (let i = 0; i < 7; i++) {
        const isBlue = i < 3;
        const teamId = isBlue ? 'team_player' : 'team_tdm_red';
        const lane = isBlue ? i + 1 : i - 3;
        const rawX = tdmCenter.x + (isBlue ? -18 : 18);
        const rawZ = tdmCenter.z + (lane - 1.5) * 6;
        const safe = resolveEntityCollisions(
          worldData.colliders,
          () => true,
          rawX,
          rawZ,
          walkHeightAt(rawX, rawZ),
          0.55
        );
        const id = `bot_${cleanId}_tdm_${i}`;
        const botLevel = Math.max(1, Math.min(100, room.targetLevel + ((i % 7) - 3)));
        room.actors.set(id, {
          id,
          teamId,
          name: isBlue ? `Blue_${BOT_CALLSIGNS[i].slice(0, 7)}` : `Red_${BOT_CALLSIGNS[i + 5].slice(0, 7)}`,
          district: HIMACHAL_DROP_ZONES[i % HIMACHAL_DROP_ZONES.length].id,
          skinId: COSMETIC_CATALOG[i % COSMETIC_CATALOG.length].id,
          equippedSkins: pickBotEquippedSkins(i, botLevel),
          level: botLevel,
          creatureId: CREATURE_CATALOG[i % CREATURE_CATALOG.length].id,
          isBot: true,
          x: safe.x,
          y: walkHeightAt(safe.x, safe.z),
          z: safe.z,
          yaw: isBlue ? -Math.PI / 2 : Math.PI / 2,
          hp: 100,
          armor: 75,
          vestLevel: 2,
          helmetLevel: 2,
          helmetHp: 75,
          alive: true,
          knocked: false,
          bleedHp: 100,
          parachuting: false,
          inPlane: false,
          posture: 'stand',
          inVehicleId: null,
          weapon: ALL_WEAPON_IDS[i % 6],
          peekLean: 0,
          kills: 0,
          damageDealt: 0,
          patrolTargetX: tdmCenter.x + (Math.random() - 0.5) * 14,
          patrolTargetZ: tdmCenter.z + (Math.random() - 0.5) * 14,
          fireCooldownMs: 650 + i * 180,
          botJumpProgress: 1,
          zoneDmgAccum: 0,
          botStuckSec: 0,
        });
      }
      rooms.set(cleanId, room);
      return room;
    }

    // Reserve playerTeamSize slots for Team 0 ("team_player") and fill rest up to 100
    const botTotal = TARGET_ROOM_POPULATION - 1;
    const playerTeammateBotCount = Math.max(0, modeSpec.playerTeamSize - 1);

    for (let i = 0; i < botTotal; i++) {
      const isPlayerTeammate = i < playerTeammateBotCount;
      const enemyTeamSize = modeSpec.enemyTeamSize;
      const teamId = isPlayerTeammate
        ? 'team_player'
        : `team_ai_${Math.floor((i - playerTeammateBotCount) / enemyTeamSize) + 1}`;
      const teamSeed = isPlayerTeammate
        ? 0
        : Math.floor((i - playerTeammateBotCount) / enemyTeamSize) + 1;

      const dz = HIMACHAL_DROP_ZONES[teamSeed % HIMACHAL_DROP_ZONES.length];
      // Bots start on Warmup Spawn Island around Sujanpur Chaugan Meadow (0, -12) with outer clearance
      const warmupAngle = (i * 2.399) % (Math.PI * 2);
      const warmupDist = 9 + (i % 20) * 1.4;
      const rawWarmX = Math.cos(warmupAngle) * warmupDist;
      const rawWarmZ = -12 + Math.sin(warmupAngle) * warmupDist;
      const rawWarmY = walkHeightAt(rawWarmX, rawWarmZ);
      const resolvedWarm = resolveEntityCollisions(
        worldData.colliders,
        () => false,
        rawWarmX,
        rawWarmZ,
        rawWarmY,
        0.55
      );
      const x = resolvedWarm.x;
      const z = resolvedWarm.z;
      const y = walkHeightAt(x, z);
      const id = `bot_${cleanId}_${i}`;
      const skin = COSMETIC_CATALOG[i % COSMETIC_CATALOG.length].id;
      const creature = CREATURE_CATALOG[i % CREATURE_CATALOG.length].id;
      const weapon = ALL_WEAPON_IDS[i % ALL_WEAPON_IDS.length];
      const callsign = isPlayerTeammate
        ? `Mate_${BOT_CALLSIGNS[i % BOT_CALLSIGNS.length].slice(0, 8)}`
        : `${BOT_CALLSIGNS[i % BOT_CALLSIGNS.length]}${Math.floor(i / BOT_CALLSIGNS.length) || ''}`;

      const botLevel = Math.max(1, Math.min(100, room.targetLevel + ((i % 7) - 3)));
      // Strictly respect 10s plane wait before any bot jumps; ~15% ride to final drop point
      const minBotJump = PLANE_JUMP_LOCK_SEC / PLANE_DURATION_SEC + 0.02;
      const botJumpProgress =
        i % 7 === 0 ? 0.996 : Math.min(0.94, minBotJump + ((teamSeed * 0.137 + (i % 5) * 0.02) % (0.9 - minBotJump)));
      room.actors.set(id, {
        id,
        teamId,
        name: callsign,
        district: dz.id,
        skinId: skin,
        equippedSkins: pickBotEquippedSkins(i, botLevel),
        level: botLevel,
        creatureId: creature,
        isBot: true,
        x,
        y,
        z,
        yaw: warmupAngle,
        hp: 100,
        armor: 0,
        vestLevel: 0,
        helmetLevel: 0,
        helmetHp: 0,
        alive: true,
        knocked: false,
        bleedHp: 100,
        freefalling: false,
        parachuting: false,
        inPlane: false,
        posture: 'stand',
        inVehicleId: null,
        weapon,
        peekLean: 0,
        kills: 0,
        damageDealt: 0,
        campSpot: null,
        campTimerSec: 0,
        patrolTargetX: (Math.random() - 0.5) * 34,
        patrolTargetZ: -12 + (Math.random() - 0.5) * 34,
        fireCooldownMs: 900 + (i % 15) * 240,
        botJumpProgress,
        zoneDmgAccum: 0,
        botStuckSec: 0,
      });
    }

    rooms.set(cleanId, room);
    return room;
  }

  function broadcast(room: GameRoom, payload: unknown, excludeId?: string): void {
    const raw = JSON.stringify(payload);
    for (const actor of room.actors.values()) {
      if (!actor.isBot && actor.ws && actor.ws.readyState === WebSocket.OPEN && actor.id !== excludeId) {
        try {
          actor.ws.send(raw);
        } catch {
          // Ignore stale/closing sockets so one bad client never freezes the room tick
        }
      }
    }
  }

  function broadcastToTeam(room: GameRoom, teamId: string, payload: unknown, excludeId?: string): void {
    const raw = JSON.stringify(payload);
    for (const actor of room.actors.values()) {
      if (
        !actor.isBot &&
        actor.teamId === teamId &&
        actor.ws &&
        actor.ws.readyState === WebSocket.OPEN &&
        actor.id !== excludeId
      ) {
        try {
          actor.ws.send(raw);
        } catch {
          // Ignore stale/closing sockets
        }
      }
    }
  }

  function finalizePlayer(actor: ServerActor, won: boolean, placement: number): void {
    if (actor.isBot || actor.recordedResult) return;
    actor.recordedResult = true;
    const profile = getUserById(actor.id);
    if (profile) {
      recordMatchResult({
        playerId: profile.id,
        name: profile.name,
        district: profile.district,
        provider: profile.provider,
        kills: actor.kills,
        won,
        placement,
      });
    }
  }

  function checkTeamVictory(room: GameRoom): void {
    if (room.phase !== 'active') return;
    if (room.modeVariant.startsWith('tdm_')) {
      const winBlue = room.tdmBlueScore >= 40;
      const winRed = room.tdmRedScore >= 40;
      if (!winBlue && !winRed) return;
      const winTeamId = winBlue ? 'team_player' : 'team_tdm_red';
      room.phase = 'ended';
      const allActors = Array.from(room.actors.values());
      const teamPool = allActors.filter((a) => a.teamId === winTeamId);
      const mvpPool = allActors
        .slice()
        .sort((a, b) => (b.kills * 120 + b.damageDealt) - (a.kills * 120 + a.damageDealt));
      const mvpActor = mvpPool[0] ?? teamPool[0] ?? allActors[0];
      room.winnerId = teamPool[0]?.id ?? null;
      room.winnerName = winBlue ? 'Blue Squad (TDM)' : 'Red Squad (TDM)';
      room.mvpName = mvpActor?.name ?? room.winnerName;
      room.mvpKills = mvpActor?.kills ?? 0;
      room.mvpDamage = Math.round(mvpActor?.damageDealt ?? 0);
      room.winningTeam = teamPool.slice(0, 4).map((m) => ({
        id: m.id,
        name: m.name,
        kills: m.kills,
        damageDealt: Math.round(m.damageDealt),
        alive: true,
        isMvp: m.id === mvpActor?.id,
        isLocal: false,
        creatureId: m.creatureId,
        skinId: m.skinId,
        equippedSkins: m.equippedSkins,
      }));
      room.medals = [
        winBlue ? '4v4 Arena Champions' : 'Red Squad Victory',
        `MVP: ${room.mvpName}`,
      ];
      for (const a of allActors) {
        if (!a.isBot) {
          finalizePlayer(a, a.teamId === winTeamId, a.teamId === winTeamId ? 1 : 2);
        }
      }
      return;
    }
    const allActors = Array.from(room.actors.values());
    const aliveActors = allActors.filter((a) => a.alive);
    const livingTeams = new Set(aliveActors.map((a) => a.teamId));
    if (livingTeams.size <= 1 && allActors.length > 0) {
      let winTeamId: string;
      let leadWinner: ServerActor;
      if (aliveActors.length > 0) {
        winTeamId = aliveActors[0].teamId;
        leadWinner = aliveActors.find((a) => !a.isBot) ?? aliveActors[0];
      } else {
        // Simultaneous final elimination: award winner deterministically by kills & damage (preferring human)
        const ranked = allActors
          .slice()
          .sort(
            (a, b) =>
              ((b.isBot ? 0 : 10000) + b.kills * 120 + b.damageDealt) -
              ((a.isBot ? 0 : 10000) + a.kills * 120 + a.damageDealt)
          );
        leadWinner = ranked[0];
        winTeamId = leadWinner.teamId;
      }
      room.phase = 'ended';
      room.winnerId = leadWinner.id;
      room.winnerName = leadWinner.name;

      // Determine Match MVP across all participants by kills * 120 + damageDealt
      const mvpPool = allActors
        .slice()
        .sort((a, b) => (b.kills * 120 + b.damageDealt) - (a.kills * 120 + a.damageDealt));
      const mvpActor = mvpPool[0] ?? leadWinner;
      room.mvpName = mvpActor.name;
      room.mvpKills = mvpActor.kills;
      room.mvpDamage = Math.round(mvpActor.damageDealt);

      const squadActors = allActors
        .filter((a) => a.teamId === winTeamId)
        .slice(0, 4);
      room.winningTeam = squadActors.map((m) => ({
        id: m.id,
        name: m.name,
        kills: m.kills,
        damageDealt: Math.round(m.damageDealt),
        alive: m.alive,
        isMvp: m.id === mvpActor.id,
        isLocal: false,
        creatureId: m.creatureId,
        skinId: m.skinId,
        equippedSkins: m.equippedSkins,
      }));
      const medals = ['Winner Winner Sher-e-Himachal', `MVP: ${mvpActor.name}`];
      if (squadActors.length > 1 && squadActors.every((m) => m.alive)) {
        medals.push('Full Squad Unbroken');
      }
      if (mvpActor.damageDealt >= 300) {
        medals.push('Sharpshooter');
      }
      room.medals = medals;

      for (const a of room.actors.values()) {
        if (!a.isBot && a.teamId === winTeamId) {
          finalizePlayer(a, true, 1);
        }
      }
    }
  }

  function eliminateActor(
    room: GameRoom,
    attackerId: string,
    target: ServerActor,
    weaponName: string,
    headshot = false
  ): void {
    if (!target.alive) return;
    target.alive = false;
    target.knocked = false;
    target.hp = 0;
    if (target.inVehicleId) {
      const veh = room.vehicles.get(target.inVehicleId);
      if (veh && veh.driverId === target.id) veh.driverId = null;
      target.inVehicleId = null;
    }
    const attacker = room.actors.get(attackerId);
    if (attacker && attacker.id !== target.id && attacker.teamId !== target.teamId) {
      attacker.kills += 1;
    }

    if (room.modeVariant.startsWith('tdm_')) {
      if (target.teamId === 'team_player') room.tdmRedScore += 1;
      else room.tdmBlueScore += 1;
      target.respawnAtMs = Date.now() + 3000;
      broadcast(room, {
        type: 'kill',
        id: `k_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        attackerId: attacker ? attacker.id : null,
        killer: attacker ? attacker.name : 'Arena',
        victim: target.name,
        victimId: target.id,
        weapon: weaponName,
        headshot,
      });
      checkTeamVictory(room);
      return;
    }

    room.lastElimAtSec = room.elapsedSec;
    const aliveList = Array.from(room.actors.values()).filter((a) => a.alive);
    const aliveTeamMates = aliveList.filter((a) => a.teamId === target.teamId);
    const recallWindowOpen =
      room.zoneStage <= RECALL_CLOSE_ZONE_STAGE && room.elapsedSec < RECALL_CLOSE_SEC;
    const canBeRecalled =
      recallWindowOpen && (target.timesRecalled ?? 0) < MAX_RECALLS_PER_PLAYER;
    target.eliminatedPlacement = aliveList.length + 1;
    target.recallable = aliveTeamMates.length > 0 && canBeRecalled;

    if (aliveTeamMates.length === 0) {
      finalizePlayer(target, false, aliveList.length + 1);
    } else if (!target.isBot && target.ws && target.ws.readyState === WebSocket.OPEN) {
      // Duo/Squad spectate mode: keep WS alive so player watches teammates and can be recalled or exit safely!
      target.ws.send(
        JSON.stringify({
          type: 'eliminated',
          actorId: target.id,
          teamAliveCount: aliveTeamMates.length,
          canBeRecalled: target.recallable,
          placement: target.eliminatedPlacement,
          kills: target.kills,
          damageDealt: Math.round(target.damageDealt),
          killer: attacker ? attacker.name : 'Blue Zone',
          weapon: weaponName,
          aliveTeammates: aliveTeamMates.map((m) => ({
            id: m.id,
            name: m.name,
            hp: Math.round(m.hp),
            kills: m.kills,
          })),
        })
      );
    }

    // Drop a lootable Death Crate ("Death Box") from any eliminated player or enemy
    if (!target.inPlane) {
      const boxId = `dbox_${Date.now()}_${target.id.slice(0, 10)}`;
      const deathBox: LootNodeState = {
        id: boxId,
        kind: 'death_box',
        x: target.x,
        y: surfaceHeightAt(target.x, target.z),
        z: target.z,
        claimed: false,
        deathLoot: {
          victimName: target.name,
          weapon: target.weapon,
          ammo: 45,
          medkits: 1,
          armorBoost: 30,
          bagLevel: 2,
        },
      };
      room.loot.set(boxId, deathBox);
      broadcast(room, { type: 'loot:spawned', node: deathBox });
    }

    broadcast(room, {
      type: 'kill',
      id: `k_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      attackerId: attacker ? attacker.id : null,
      killer: attacker ? attacker.name : 'Blue Zone',
      victim: target.name,
      victimId: target.id,
      weapon: weaponName,
      headshot,
    });

    // BGMI squad wipe rule: if any squad now has 0 non-knocked standing members, all knocked members die together
    const standingInTeam = aliveList.some((a) => a.teamId === target.teamId && !a.knocked);
    if (!standingInTeam) {
      for (const mate of aliveList) {
        if (mate.teamId === target.teamId && mate.knocked) {
          mate.alive = false;
          mate.knocked = false;
          mate.hp = 0;
          mate.recallable = false;
          mate.eliminatedPlacement = aliveList.length;
          finalizePlayer(mate, false, aliveList.length);
        }
      }
      // Also finalize previously eliminated members of this wiped squad
      for (const deadMate of room.actors.values()) {
        if (!deadMate.alive && deadMate.teamId === target.teamId) {
          deadMate.recallable = false;
          finalizePlayer(deadMate, false, deadMate.eliminatedPlacement ?? aliveList.length + 1);
        }
      }
    }

    checkTeamVictory(room);
  }

  function applyDamage(
    room: GameRoom,
    attackerId: string,
    target: ServerActor,
    rawDamage: number,
    weaponName: string,
    opts?: {
      weaponId?: WeaponId;
      isHeadshot?: boolean;
      distanceM?: number;
      bypassArmor?: boolean;
    }
  ): void {
    // Zero damage allowed during 45s Warmup / 10s Plane Boarding / inside plane, or friendly fire!
    if (
      !target.alive ||
      room.phase !== 'active' ||
      room.matchPhase === 'warmup' ||
      room.matchPhase === 'boarding' ||
      target.inPlane
    ) {
      return;
    }
    const attacker = room.actors.get(attackerId);
    if (attacker && attacker.teamId === target.teamId) {
      return;
    }

    target.lastDamagedAtMs = Date.now();
    if (attacker && attacker.id !== target.id && attacker.teamId !== target.teamId) {
      target.lastAttackerId = attacker.id;
      target.lastAttackerWeapon = weaponName;
    }

    const spec = opts?.weaponId ? WEAPON_SPECS[opts.weaponId] : undefined;
    const isHeadshot = Boolean(opts?.isHeadshot);
    const resolved = opts?.bypassArmor
      ? {
          hpDamage: Math.max(1, Math.round(rawDamage)),
          rawScaledDamage: Math.max(1, Math.round(rawDamage)),
          nextVestLevel: target.vestLevel ?? 0,
          nextVestHp: target.armor,
          nextHelmetLevel: target.helmetLevel ?? 0,
          nextHelmetHp: target.helmetHp ?? 0,
          mitigatedByArmor: false,
        }
      : resolveCombatDamage({
          weaponDamage: rawDamage,
          category: spec?.category ?? 'AR',
          weaponRange: spec?.range ?? 150,
          distanceM: opts?.distanceM ?? 0,
          isHeadshot,
          vestHp: target.armor,
          vestLevel: target.vestLevel ?? 0,
          helmetHp: target.helmetHp ?? 0,
          helmetLevel: target.helmetLevel ?? 0,
          knocked: target.knocked,
        });

    if (!Number.isFinite(target.hp)) target.hp = 0;
    if (!Number.isFinite(target.bleedHp)) target.bleedHp = 0;
    if (target.knocked) {
      const knockDmg = Number.isFinite(resolved.hpDamage) ? resolved.hpDamage : 12;
      if (attacker && attacker.id !== target.id) {
        attacker.damageDealt += knockDmg;
      }
      target.bleedHp = Math.max(0, target.bleedHp - knockDmg);
      if (target.bleedHp <= 0) {
        eliminateActor(room, attackerId, target, weaponName, isHeadshot);
      } else if (!target.isBot && target.ws && target.ws.readyState === WebSocket.OPEN) {
        try {
          target.ws.send(
            JSON.stringify({
              type: 'damaged',
              hp: target.hp,
              armor: target.armor,
              knocked: true,
              bleedHp: target.bleedHp,
              fromId: attackerId,
            })
          );
        } catch {
          // ignore closed socket
        }
      }
      return;
    }

    if (!opts?.bypassArmor) {
      target.armor = resolved.nextVestHp;
      target.vestLevel = resolved.nextVestLevel;
      target.helmetHp = resolved.nextHelmetHp;
      target.helmetLevel = resolved.nextHelmetLevel;
    }
    const dealt = Number.isFinite(resolved.hpDamage) ? resolved.hpDamage : 12;
    if (attacker && attacker.id !== target.id) {
      attacker.damageDealt += dealt;
    }
    target.hp = Math.max(0, target.hp - dealt);

    if (target.hp <= 0) {
      // No knockdown state in TDM (instant kill + 3s respawn)
      const hasStandingTeammate =
        !room.modeVariant.startsWith('tdm_') &&
        Array.from(room.actors.values()).some(
          (a) => a.alive && !a.knocked && a.id !== target.id && a.teamId === target.teamId
        );
      if (hasStandingTeammate) {
        target.knocked = true;
        target.hp = 100;
        target.bleedHp = 100;
        if (target.inVehicleId) {
          const veh = room.vehicles.get(target.inVehicleId);
          if (veh && veh.driverId === target.id) veh.driverId = null;
          target.inVehicleId = null;
        }
        if (attacker && !attacker.isBot && attacker.ws && attacker.ws.readyState === WebSocket.OPEN) {
          attacker.ws.send(
            JSON.stringify({
              type: 'knock',
              victim: target.name,
              victimId: target.id,
              weapon: weaponName,
              headshot: isHeadshot,
            })
          );
        }
        if (!target.isBot && target.ws && target.ws.readyState === WebSocket.OPEN) {
          target.ws.send(
            JSON.stringify({
              type: 'damaged',
              hp: 100,
              armor: target.armor,
              knocked: true,
              bleedHp: 100,
              fromId: attackerId,
            })
          );
        }
        return;
      }

      eliminateActor(room, attackerId, target, weaponName, isHeadshot);
    } else if (!target.isBot && target.ws && target.ws.readyState === WebSocket.OPEN) {
      target.ws.send(
        JSON.stringify({
          type: 'damaged',
          hp: target.hp,
          armor: target.armor,
          knocked: false,
          bleedHp: target.bleedHp,
          fromId: attackerId,
        })
      );
    }
  }

  wss.on('connection', (ws: WebSocket) => {
    let currentRoom: GameRoom | null = null;
    let currentActorId: string | null = null;
    let lobbyUserId: string | null = null;

    const buildMemberFromMsg = (m: Record<string, unknown>, uid: string | null): LobbyPartyMember => {
      const user = uid ? getUserById(uid) : null;
      const memberId = user?.id ?? (typeof m.userId === 'string' && m.userId ? m.userId.slice(0, 40) : `guest_${Math.random().toString(36).slice(2, 10)}`);
      const xSuitLevelsRaw = m.xSuitLevels && typeof m.xSuitLevels === 'object' ? (m.xSuitLevels as Record<string, number>) : user?.xSuitLevels;
      return {
        id: memberId,
        name: user ? user.name : sanitizeName(m.name),
        level: user?.level ?? (typeof m.level === 'number' ? Math.max(1, Math.min(100, Math.round(m.level))) : 1),
        district: sanitizeDistrict(m.district ?? user?.district),
        skinId: typeof m.skinId === 'string' ? m.skinId : user?.equippedSkin ?? 'default',
        creatureId: sanitizeCreature(m.creatureId ?? user?.creatureId),
        equippedSkins: normalizeEquippedSkins((m.equippedSkins as Partial<EquippedSkins> | undefined) ?? user?.equippedSkins),
        xSuitLevels: xSuitLevelsRaw,
        preferredWeapon: sanitizeWeapon(m.preferredWeapon ?? user?.preferredWeapon),
        equippedPet: (typeof m.equippedPet === 'string' ? m.equippedPet : user?.equippedPet ?? 'snow_leopard') as PetId,
        equippedPetVariant: (typeof m.equippedPetVariant === 'string' ? m.equippedPetVariant : user?.equippedPetVariant ?? 'snow') as PetVariantId,
        ready: true,
        followingLeader: false,
        activeEmote: null,
      };
    };

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString('utf8')) as Record<string, unknown>;
      } catch {
        return;
      }

      // =========================================================================
      // LOBBY PARTY, LIVE 10-SECOND INVITES, LEADER TRANSFER & SQUAD START
      // =========================================================================
      if (msg.type === 'lobby:hello') {
        const token = typeof msg.token === 'string' ? msg.token : '';
        const uid = verifySessionToken(token);
        const member = buildMemberFromMsg(msg, uid);
        lobbyUserId = member.id;

        const existingParty = findPartyContainingUser(member.id);
        let party: LobbyPartyState;
        if (existingParty) {
          party = existingParty;
          const idx = party.members.findIndex((m) => m.id === member.id);
          if (idx >= 0) {
            party.members[idx] = {
              ...member,
              ready: party.members[idx].ready,
              followingLeader: party.leaderId === member.id ? false : party.members[idx].followingLeader,
            };
          } else if (party.members.length < 4) {
            party.members.push({ ...member, ready: true, followingLeader: party.leaderId !== member.id });
          }
          lobbyClients.set(member.id, { ws, member: party.members.find((m) => m.id === member.id) ?? member, partyId: party.partyId });
          broadcastPartyState(party);
        } else {
          party = ensureSoloPartyForMember(member, {
            roomCode: typeof msg.roomCode === 'string' ? msg.roomCode : undefined,
            mode: sanitizeMode(msg.mode),
            modeVariant: sanitizeModeVariant(msg.modeVariant),
            dropZone: sanitizeDistrict(msg.district),
          });
          lobbyClients.set(member.id, { ws, member: party.members[0], partyId: party.partyId });
          sendToLobbyUser(member.id, { type: 'lobby:party_state', party });
        }
        // Flush any live or persisted unexpired squad invites waiting for this user
        const nowMs = Date.now();
        const deliveredIds = new Set<string>();
        for (const inv of pendingInvites.values()) {
          if (inv.toId === member.id && (!inv.expiresAtMs || inv.expiresAtMs > nowMs)) {
            deliveredIds.add(inv.id);
            sendToLobbyUser(member.id, { type: 'lobby:invite_received', invite: inv });
          }
        }
        for (const inv of listSquadInvitesForUser(member.id)) {
          if (!deliveredIds.has(inv.id)) {
            pendingInvites.set(inv.id, inv);
            sendToLobbyUser(member.id, { type: 'lobby:invite_received', invite: inv });
          }
        }
        return;
      }

      if (msg.type === 'lobby:update_profile' && lobbyUserId) {
        const client = lobbyClients.get(lobbyUserId);
        const party = findPartyContainingUser(lobbyUserId);
        if (!client || !party) return;
        const idx = party.members.findIndex((m) => m.id === lobbyUserId);
        if (idx === -1) return;
        const cur = party.members[idx];
        const updated: LobbyPartyMember = {
          ...cur,
          name: typeof msg.name === 'string' ? sanitizeName(msg.name) : cur.name,
          level: typeof msg.level === 'number' ? Math.max(1, Math.min(100, Math.round(msg.level))) : cur.level,
          district: msg.district ? sanitizeDistrict(msg.district) : cur.district,
          skinId: typeof msg.skinId === 'string' ? msg.skinId : cur.skinId,
          creatureId: msg.creatureId ? sanitizeCreature(msg.creatureId) : cur.creatureId,
          equippedSkins: msg.equippedSkins ? normalizeEquippedSkins(msg.equippedSkins as Partial<EquippedSkins>) : cur.equippedSkins,
          xSuitLevels: msg.xSuitLevels && typeof msg.xSuitLevels === 'object' ? (msg.xSuitLevels as Record<string, number>) : cur.xSuitLevels,
          preferredWeapon: msg.preferredWeapon ? sanitizeWeapon(msg.preferredWeapon) : cur.preferredWeapon,
          equippedPet: typeof msg.equippedPet === 'string' ? (msg.equippedPet as PetId) : cur.equippedPet,
          equippedPetVariant: typeof msg.equippedPetVariant === 'string' ? (msg.equippedPetVariant as PetVariantId) : cur.equippedPetVariant,
        };
        party.members[idx] = updated;
        client.member = updated;
        if (party.leaderId === lobbyUserId) {
          if (msg.mode) party.mode = sanitizeMode(msg.mode);
          if (msg.modeVariant) party.modeVariant = sanitizeModeVariant(msg.modeVariant);
          if (msg.dropZone) party.dropZone = sanitizeDistrict(msg.dropZone);
          if (typeof msg.roomCode === 'string' && msg.roomCode.trim()) {
            party.roomCode = msg.roomCode.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 16) || party.roomCode;
          }
        }
        broadcastPartyState(party);
        return;
      }

      if (msg.type === 'lobby:emote' && lobbyUserId) {
        const party = findPartyContainingUser(lobbyUserId);
        if (!party) return;
        const emoteId = typeof msg.emoteId === 'string' ? (msg.emoteId as EmoteId) : null;
        for (const m of party.members) {
          sendToLobbyUser(m.id, { type: 'lobby:member_emote', userId: lobbyUserId, emoteId });
        }
        return;
      }

      if (msg.type === 'voice:signal' && msg.scope === 'lobby' && lobbyUserId) {
        const party = findPartyContainingUser(lobbyUserId);
        if (!party) return;
        const toId = typeof msg.toId === 'string' ? msg.toId : '';
        const sender = party.members.find((m) => m.id === lobbyUserId);
        const signalPayload = {
          type: 'voice:signal',
          scope: 'lobby',
          channel: 'team',
          fromId: lobbyUserId,
          fromName: sender?.name ?? 'Squad Mate',
          toId: toId || undefined,
          teamId: party.partyId,
          signalKind: msg.signalKind,
          sdp: msg.sdp,
          candidate: msg.candidate,
        };
        if (toId) {
          if (party.members.some((m) => m.id === toId) && toId !== lobbyUserId) {
            sendToLobbyUser(toId, signalPayload);
          }
        } else {
          for (const m of party.members) {
            if (m.id !== lobbyUserId) {
              sendToLobbyUser(m.id, signalPayload);
            }
          }
        }
        return;
      }

      if (msg.type === 'lobby:voice_audio' && lobbyUserId) {
        const party = findPartyContainingUser(lobbyUserId);
        if (!party) return;
        const audioB64 = typeof msg.audioB64 === 'string' ? msg.audioB64 : '';
        const mimeType = typeof msg.mimeType === 'string' ? msg.mimeType.slice(0, 48) : 'audio/webm';
        if (!audioB64 || audioB64.length > 140000) return;
        const sender = party.members.find((m) => m.id === lobbyUserId);
        const payload = {
          type: 'voice:audio',
          scope: 'lobby',
          senderId: lobbyUserId,
          senderName: sender?.name ?? 'Squad Mate',
          teamId: party.partyId,
          channel: 'team',
          mimeType,
          audioB64,
        };
        for (const m of party.members) {
          if (m.id !== lobbyUserId) {
            sendToLobbyUser(m.id, payload);
          }
        }
        return;
      }

      if (msg.type === 'lobby:invite' && lobbyUserId) {
        const toUserId = typeof msg.toUserId === 'string' ? msg.toUserId : '';
        const party = findPartyContainingUser(lobbyUserId);
        const sender = party?.members.find((m) => m.id === lobbyUserId) ?? lobbyClients.get(lobbyUserId)?.member;
        if (!party || !sender || !toUserId || toUserId === lobbyUserId) return;
        if (party.members.length >= 4) {
          sendToLobbyUser(lobbyUserId, { type: 'lobby:error', message: 'Lobby squad already has 4/4 players.' });
          return;
        }
        if (party.members.some((m) => m.id === toUserId)) {
          sendToLobbyUser(lobbyUserId, { type: 'lobby:error', message: 'Player is already in your lobby.' });
          return;
        }
        const now = Date.now();
        const senderUser = getUserById(lobbyUserId);
        let invite: SquadInviteItem | null = null;
        if (senderUser) {
          const res = createSquadInvite({
            fromUser: senderUser,
            toUserId,
            roomCode: party.roomCode,
            matchMode: party.mode,
            modeVariant: party.modeVariant,
            partyId: party.partyId,
          });
          if ('invite' in res) invite = res.invite;
        }
        if (!invite) {
          invite = {
            id: `inv_${Math.random().toString(36).slice(2, 12)}`,
            fromId: sender.id,
            fromName: sender.name,
            fromLevel: sender.level,
            fromDistrict: sender.district,
            toId: toUserId,
            roomCode: party.roomCode,
            matchMode: party.mode,
            modeVariant: party.modeVariant,
            partyId: party.partyId,
            expiresAtMs: now + 10_000,
            createdAt: new Date(now).toISOString(),
          };
        }
        const delivered = pushLobbyInvite(invite);
        sendToLobbyUser(lobbyUserId, { type: 'lobby:invite_sent', invite, online: delivered });
        return;
      }

      if (msg.type === 'lobby:invite_respond' && lobbyUserId) {
        const inviteId = typeof msg.inviteId === 'string' ? msg.inviteId : '';
        const accept = msg.accept === true;
        const invite =
          pendingInvites.get(inviteId) ??
          listSquadInvitesForUser(lobbyUserId).find((i) => i.id === inviteId);
        pendingInvites.delete(inviteId);
        removeSquadInvite(lobbyUserId, inviteId);

        const responderClient = lobbyClients.get(lobbyUserId);
        if (!responderClient) return;

        if (!accept) {
          if (invite) {
            sendToLobbyUser(invite.fromId, {
              type: 'lobby:invite_declined',
              inviteId,
              byId: lobbyUserId,
              byName: responderClient.member.name,
              fromName: responderClient.member.name,
            });
          }
          return;
        }

        if (!invite || (invite.expiresAtMs && Date.now() > invite.expiresAtMs + 1500)) {
          sendToLobbyUser(lobbyUserId, { type: 'lobby:error', message: 'Invite expired after 10 seconds.' });
          return;
        }

        const hostParty = (invite.partyId ? parties.get(invite.partyId) : undefined) ?? findPartyContainingUser(invite.fromId);
        if (!hostParty) {
          sendToLobbyUser(lobbyUserId, { type: 'lobby:error', message: 'Host lobby is no longer active.' });
          return;
        }
        if (hostParty.members.length >= 4 && !hostParty.members.some((m) => m.id === lobbyUserId)) {
          sendToLobbyUser(lobbyUserId, { type: 'lobby:error', message: 'Squad lobby is full (4/4).' });
          return;
        }

        if (!hostParty.members.some((m) => m.id === lobbyUserId)) {
          removeUserFromCurrentParty(lobbyUserId);
          const joinedMember: LobbyPartyMember = {
            ...responderClient.member,
            ready: true,
            followingLeader: hostParty.leaderId !== lobbyUserId,
          };
          hostParty.members.push(joinedMember);
          responderClient.partyId = hostParty.partyId;
          responderClient.member = joinedMember;
        }
        broadcastPartyState(hostParty);
        return;
      }

      if (msg.type === 'lobby:transfer_leader' && lobbyUserId) {
        const targetId =
          typeof msg.targetUserId === 'string'
            ? msg.targetUserId
            : typeof msg.targetId === 'string'
            ? msg.targetId
            : '';
        const party = findPartyContainingUser(lobbyUserId);
        if (!party || party.leaderId !== lobbyUserId) return;
        if (!party.members.some((m) => m.id === targetId)) return;
        party.leaderId = targetId;
        party.members = party.members.map((m) => ({
          ...m,
          followingLeader: m.id === targetId ? false : m.followingLeader,
          ready: m.id === targetId ? true : m.ready,
        }));
        broadcastPartyState(party);
        return;
      }

      if (msg.type === 'lobby:toggle_follow' && lobbyUserId) {
        const party = findPartyContainingUser(lobbyUserId);
        if (!party || party.leaderId === lobbyUserId) return;
        const m = party.members.find((x) => x.id === lobbyUserId);
        if (!m) return;
        m.followingLeader = typeof msg.following === 'boolean' ? msg.following : !m.followingLeader;
        broadcastPartyState(party);
        return;
      }

      if (msg.type === 'lobby:toggle_ready' && lobbyUserId) {
        const party = findPartyContainingUser(lobbyUserId);
        if (!party) return;
        const m = party.members.find((x) => x.id === lobbyUserId);
        if (!m) return;
        m.ready = typeof msg.ready === 'boolean' ? msg.ready : !m.ready;
        broadcastPartyState(party);
        return;
      }

      if (msg.type === 'lobby:leave_party' && lobbyUserId) {
        const client = lobbyClients.get(lobbyUserId);
        if (!client) return;
        removeUserFromCurrentParty(lobbyUserId);
        const solo = ensureSoloPartyForMember(client.member);
        client.partyId = solo.partyId;
        client.member = solo.members[0];
        sendToLobbyUser(lobbyUserId, { type: 'lobby:party_state', party: solo });
        return;
      }

      if (msg.type === 'lobby:kick_member' && lobbyUserId) {
        const targetId =
          typeof msg.targetUserId === 'string'
            ? msg.targetUserId
            : typeof msg.targetId === 'string'
            ? msg.targetId
            : '';
        const party = findPartyContainingUser(lobbyUserId);
        if (!party || party.leaderId !== lobbyUserId || targetId === lobbyUserId) return;
        const kicked = party.members.find((m) => m.id === targetId);
        if (!kicked) return;
        party.members = party.members.filter((m) => m.id !== targetId);
        broadcastPartyState(party);
        const targetClient = lobbyClients.get(targetId);
        if (targetClient) {
          const solo = ensureSoloPartyForMember(targetClient.member);
          targetClient.partyId = solo.partyId;
          targetClient.member = solo.members[0];
          sendToLobbyUser(targetId, { type: 'lobby:party_state', party: solo });
          sendToLobbyUser(targetId, { type: 'lobby:kicked' });
          sendToLobbyUser(targetId, { type: 'lobby:error', message: 'You were removed from the squad lobby.' });
        }
        return;
      }

      if (msg.type === 'lobby:start_match' && lobbyUserId) {
        const party = findPartyContainingUser(lobbyUserId);
        if (!party || party.leaderId !== lobbyUserId) return;
        if (msg.mode) party.mode = sanitizeMode(msg.mode);
        const overrideVariant = msg.modeVariant ? sanitizeModeVariant(msg.modeVariant) : party.modeVariant;
        party.modeVariant = overrideVariant;
        if (msg.dropZone) party.dropZone = sanitizeDistrict(msg.dropZone);
        if (typeof msg.roomCode === 'string' && msg.roomCode.trim()) {
          party.roomCode =
            msg.roomCode.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 16) || party.roomCode;
        }
        const effectiveMode: MatchModeId =
          party.members.length >= 3 ? 'squad' : party.members.length === 2 && party.mode === 'solo' ? 'duo' : party.mode;
        party.mode = effectiveMode;
        const matchRoomCode =
          party.roomCode || `HP-${party.partyId.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase() || 'LIVE1'}`;
        party.roomCode = matchRoomCode;

        // Pre-create synchronized room immediately so all squadmates share one authoritative clock & plane route
        const preRoom = getOrCreateRoom(matchRoomCode, party.mode, party.modeVariant);
        const startedAtMs = Date.now();
        if (!party.modeVariant.startsWith('tdm_')) {
          preRoom.expectedPartyIds = new Set(party.members.map((m) => m.id));
          preRoom.syncHoldUntilMs = party.members.length > 1 ? startedAtMs + 9500 : 0;
          preRoom.matchPhase = 'warmup';
          preRoom.phaseTimerSec = WARMUP_DURATION_SEC;
          preRoom.phaseEndsAtMs = startedAtMs + WARMUP_DURATION_SEC * 1000 + (preRoom.syncHoldUntilMs ? 4000 : 0);
        }
        preRoom.jumpLeaders.set(`team_p_${party.partyId}`, party.leaderId);

        const payload = {
          type: 'lobby:match_starting',
          partyId: party.partyId,
          roomCode: matchRoomCode,
          leaderId: party.leaderId,
          mode: party.mode,
          modeVariant: party.modeVariant,
          dropZone: party.dropZone,
          party,
          startedAtMs,
          warmupEndsAtMs: preRoom.phaseEndsAtMs,
        };
        for (const m of party.members) {
          sendToLobbyUser(m.id, payload);
        }
        return;
      }

      if (msg.type === 'join') {
        const token = typeof msg.token === 'string' ? msg.token : '';
        const uid = verifySessionToken(token);
        const user = uid ? getUserById(uid) : null;
        const roomId = typeof msg.roomId === 'string' ? msg.roomId : 'HIMACHAL-1';
        const requestedMode = sanitizeMode(msg.mode);
        const requestedVariant = sanitizeModeVariant(msg.modeVariant);
        const dropId = sanitizeDistrict(msg.dropZone);
        const dropZone = HIMACHAL_DROP_ZONES.find((d) => d.id === dropId) ?? HIMACHAL_DROP_ZONES[0];
        const cleanPartyId =
          typeof msg.partyId === 'string' && msg.partyId.trim()
            ? msg.partyId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)
            : '';
        const requestedLeaderId = typeof msg.leaderId === 'string' ? msg.leaderId : '';

        const room = getOrCreateRoom(roomId, requestedMode, requestedVariant);
        currentRoom = room;
        const actorId = user ? user.id : `anon_${Math.random().toString(36).slice(2, 10)}`;
        currentActorId = actorId;

        const isTdmRoom = room.modeVariant.startsWith('tdm_');
        const modeSpec = MATCH_MODES.find((m) => m.id === room.mode) ?? MATCH_MODES[0];

        const preferredTeamId = cleanPartyId ? `team_p_${cleanPartyId}` : 'team_player';
        const existingPartyMates = Array.from(room.actors.values()).filter(
          (a) => !a.isBot && a.teamId === preferredTeamId && a.alive
        );
        const playerTeamMembers = Array.from(room.actors.values()).filter(
          (a) => !a.isBot && a.teamId === 'team_player' && a.alive
        );

        let assignedTeamId = cleanPartyId ? preferredTeamId : 'team_player';
        if (isTdmRoom) {
          if (playerTeamMembers.length >= 4 && !cleanPartyId) {
            assignedTeamId = 'team_tdm_red';
            for (const [bId, bActor] of room.actors.entries()) {
              if (bActor.isBot && bActor.teamId === 'team_tdm_red') {
                room.actors.delete(bId);
                break;
              }
            }
          } else {
            assignedTeamId = 'team_player';
            for (const [bId, bActor] of room.actors.entries()) {
              if (bActor.isBot && bActor.teamId === 'team_player') {
                room.actors.delete(bId);
                break;
              }
            }
          }
        } else if (cleanPartyId) {
          assignedTeamId = preferredTeamId;
          // If party team replaces initial bots from team_player or other solo slots, keep room <= 100
          if (existingPartyMates.length === 0) {
            // Re-team up to 0 bots initially; keep human party pure (or allow bots in team_player only)
          }
        } else if (playerTeamMembers.length >= modeSpec.playerTeamSize) {
          assignedTeamId = `team_h_${actorId.slice(0, 8)}`;
        } else if (playerTeamMembers.length > 0) {
          // Replace one teammate AI bot to make room for real human friend in same room!
          for (const [bId, bActor] of room.actors.entries()) {
            if (bActor.isBot && bActor.teamId === 'team_player') {
              room.actors.delete(bId);
              break;
            }
          }
        }

        if (requestedLeaderId) {
          room.jumpLeaders.set(assignedTeamId, requestedLeaderId);
        } else if (!room.jumpLeaders.has(assignedTeamId)) {
          room.jumpLeaders.set(assignedTeamId, actorId);
        }

        // Keep total actors <= 100
        if (!isTdmRoom && room.actors.size >= TARGET_ROOM_POPULATION) {
          for (const [bId, bActor] of room.actors.entries()) {
            if (bActor.isBot && bActor.teamId !== assignedTeamId) {
              room.actors.delete(bId);
              break;
            }
          }
        }

        const isWarmup = !isTdmRoom && room.matchPhase === 'warmup';
        const isInPlanePhase = !isTdmRoom && (room.matchPhase === 'boarding' || room.matchPhase === 'plane');
        const spawnOffsetAngle = Math.random() * Math.PI * 2;
        const rawSx = isTdmRoom
          ? room.tdmCenter.x + (assignedTeamId === 'team_player' ? -18 : 18)
          : isWarmup
          ? Math.cos(spawnOffsetAngle) * 11
          : isInPlanePhase
          ? room.planeX
          : dropZone.x + Math.cos(spawnOffsetAngle) * 14;
        const rawSz = isTdmRoom
          ? room.tdmCenter.z + (Math.random() - 0.5) * 10
          : isWarmup
          ? -12 + Math.sin(spawnOffsetAngle) * 11
          : isInPlanePhase
          ? room.planeZ
          : dropZone.z + Math.sin(spawnOffsetAngle) * 14;
        const resolvedHuman =
          isWarmup || isTdmRoom
            ? resolveEntityCollisions(
                worldData.colliders,
                roomDoorChecker(room),
                rawSx,
                rawSz,
                walkHeightAt(rawSx, rawSz),
                0.58
              )
            : { x: rawSx, z: rawSz };
        const sx = resolvedHuman.x;
        const sz = resolvedHuman.z;
        const sy =
          isWarmup || isTdmRoom
            ? walkHeightAt(sx, sz)
            : isInPlanePhase
            ? room.planeY
            : walkHeightAt(sx, sz) + 48;

        const joinedLevel = user?.level ?? (typeof msg.level === 'number' ? Math.max(1, Math.min(100, Math.round(msg.level))) : 1);
        const existingHumanCount = Array.from(room.actors.values()).filter((a) => !a.isBot).length;
        if (existingHumanCount === 0) {
          room.targetLevel = joinedLevel;
          const tier = getMatchTierForLevel(joinedLevel);
          room.matchTierName = tier.name;
          let idx = 0;
          for (const b of room.actors.values()) {
            if (b.isBot) {
              const blv = Math.max(1, Math.min(100, joinedLevel + ((idx % 9) - 4)));
              b.level = blv;
              if (!isTdmRoom) {
                b.armor = 0;
                b.vestLevel = 0;
                b.helmetLevel = 0;
                b.helmetHp = 0;
              }
              b.equippedSkins = pickBotEquippedSkins(idx, blv);
              idx += 1;
            }
          }
        }

        const actor: ServerActor = {
          id: actorId,
          teamId: assignedTeamId,
          name: user ? user.name : sanitizeName(msg.name),
          district: user ? user.district : dropId,
          skinId: typeof msg.skinId === 'string' ? msg.skinId : user?.equippedSkin ?? 'default',
          equippedSkins: normalizeEquippedSkins(
            (msg.equippedSkins as Partial<EquippedSkins> | undefined) ?? user?.equippedSkins
          ),
          level: joinedLevel,
          creatureId: sanitizeCreature(msg.creatureId ?? user?.creatureId),
          isBot: false,
          x: sx,
          y: sy,
          z: sz,
          yaw: isTdmRoom ? (assignedTeamId === 'team_player' ? -Math.PI / 2 : Math.PI / 2) : 0,
          hp: 100,
          armor: isTdmRoom ? 75 : 0,
          vestLevel: isTdmRoom ? 2 : 0,
          helmetLevel: isTdmRoom ? 2 : 0,
          helmetHp: isTdmRoom ? 75 : 0,
          alive: true,
          knocked: false,
          bleedHp: 100,
          parachuting: !isTdmRoom && !isWarmup && !isInPlanePhase,
          inPlane: isInPlanePhase,
          posture: 'stand',
          inVehicleId: null,
          weapon: sanitizeWeapon(msg.weapon ?? user?.preferredWeapon),
          peekLean: 0,
          activeEmote: null,
          kills: 0,
          damageDealt: 0,
          patrolTargetX: sx,
          patrolTargetZ: sz,
          fireCooldownMs: 0,
          botJumpProgress: 0.996,
          zoneDmgAccum: 0,
          botStuckSec: 0,
          followingLeader: Boolean(msg.followingLeader) && room.jumpLeaders.get(assignedTeamId) !== actorId,
          ws,
        };
        room.actors.set(actorId, actor);

        // If all expected duo/squad members have now joined the warmup, release sync hold immediately so everyone starts the exact same countdown!
        if (room.syncHoldUntilMs > 0 && room.expectedPartyIds.size > 0) {
          const allJoined = Array.from(room.expectedPartyIds).every((uidExpected) =>
            room.actors.has(uidExpected)
          );
          if (allJoined) {
            room.syncHoldUntilMs = 0;
            if (room.matchPhase === 'warmup') {
              room.phaseTimerSec = Math.min(room.phaseTimerSec, WARMUP_DURATION_SEC);
              room.phaseEndsAtMs = Date.now() + room.phaseTimerSec * 1000;
            }
          }
        }

        const voicePeers = Array.from(room.actors.values())
          .filter((a) => !a.isBot && a.id !== actorId && a.ws && a.ws.readyState === WebSocket.OPEN)
          .map((a) => ({ id: a.id, name: a.name, teamId: a.teamId }));

        ws.send(
          JSON.stringify({
            type: 'joined',
            actorId,
            teamId: assignedTeamId,
            jumpLeaderId: room.jumpLeaders.get(assignedTeamId) ?? actorId,
            mode: room.mode,
            modeVariant: room.modeVariant,
            roomId: room.id,
            targetLevel: room.targetLevel,
            matchPhase: room.matchPhase,
            phaseCountdownSec: Math.ceil(room.phaseTimerSec),
            phaseEndsAtMs: room.phaseEndsAtMs,
            syncWaitingForParty: room.syncHoldUntilMs > Date.now(),
            planeProgress: room.planeProgress,
            planePos: { x: room.planeX, y: room.planeY, z: room.planeZ },
            planeRoute: {
              startX: room.planeStartX,
              startZ: room.planeStartZ,
              endX: room.planeEndX,
              endZ: room.planeEndZ,
              yaw: room.planeYaw,
            },
            spawn: { x: sx, y: sy, z: sz },
            loot: Array.from(room.loot.values()),
            vehicles: Array.from(room.vehicles.values()),
            doors: Array.from(room.doors.values()),
            recallTowers: Array.from(room.recallTowers.values()),
            recallWindowOpen:
              room.zoneStage <= RECALL_CLOSE_ZONE_STAGE && room.elapsedSec < RECALL_CLOSE_SEC,
            voicePeers,
          })
        );
        return;
      }

      if (!currentRoom || !currentActorId) return;
      const actor = currentRoom.actors.get(currentActorId);
      if (!actor) return;

      if (msg.type === 'warmup:skip') {
        return;
      }

      if (msg.type === 'team:set_follow') {
        const isLeader = currentRoom.jumpLeaders.get(actor.teamId) === actor.id;
        actor.followingLeader = !isLeader && Boolean(msg.following);
        return;
      }

      if (msg.type === 'plane:jump' && currentRoom.matchPhase === 'plane' && actor.inPlane) {
        if (currentRoom.planeProgress * PLANE_DURATION_SEC < PLANE_JUMP_LOCK_SEC) {
          return;
        }
        actor.inPlane = false;
        actor.freefalling = true;
        actor.parachuting = false;
        actor.followingLeader = false;
        actor.x = currentRoom.planeX;
        actor.y = currentRoom.planeY - 3;
        actor.z = currentRoom.planeZ;

        // If Jump Leader jumps, launch all teammates who enabled Follow Leader!
        if (currentRoom.jumpLeaders.get(actor.teamId) === actor.id) {
          let offsetIdx = 1;
          for (const mate of currentRoom.actors.values()) {
            if (
              mate.id !== actor.id &&
              mate.teamId === actor.teamId &&
              mate.alive &&
              mate.inPlane &&
              mate.followingLeader
            ) {
              mate.inPlane = false;
              mate.freefalling = true;
              mate.parachuting = false;
              mate.x = Math.max(-255, Math.min(255, currentRoom.planeX + offsetIdx * 2.2));
              mate.y = currentRoom.planeY - 3.5;
              mate.z = Math.max(-255, Math.min(255, currentRoom.planeZ + offsetIdx * 1.6));
              offsetIdx += 1;
              if (mate.ws && mate.ws.readyState === WebSocket.OPEN) {
                mate.ws.send(
                  JSON.stringify({
                    type: 'team:leader_jumped',
                    leaderId: actor.id,
                    x: mate.x,
                    y: mate.y,
                    z: mate.z,
                  })
                );
              }
            }
          }
        }
        return;
      }

      if (msg.type === 'state' && actor.alive) {
        const planeLocked =
          (currentRoom.matchPhase === 'plane' || currentRoom.matchPhase === 'boarding') &&
          actor.inPlane;
        const prevY = actor.y;
        if (!planeLocked) {
          if (typeof msg.y === 'number' && Number.isFinite(msg.y)) {
            actor.y = Math.max(-5, Math.min(200, msg.y));
          }
          if (typeof msg.freefalling === 'boolean') {
            actor.freefalling = msg.freefalling;
          }
          if (typeof msg.parachuting === 'boolean') {
            actor.parachuting = msg.parachuting;
          }
          if (typeof msg.inVehicleId === 'string' || msg.inVehicleId === null) {
            const nextVid = msg.inVehicleId;
            if (actor.inVehicleId && actor.inVehicleId !== nextVid) {
              const oldVeh = currentRoom.vehicles.get(actor.inVehicleId);
              if (oldVeh && oldVeh.driverId === actor.id) oldVeh.driverId = null;
            }
            if (nextVid) {
              const veh = currentRoom.vehicles.get(nextVid);
              if (veh && (!veh.driverId || veh.driverId === actor.id)) {
                veh.driverId = actor.id;
                actor.inVehicleId = nextVid;
              }
            } else {
              actor.inVehicleId = null;
            }
          }
          if (
            typeof msg.x === 'number' &&
            Number.isFinite(msg.x) &&
            typeof msg.z === 'number' &&
            Number.isFinite(msg.z)
          ) {
            const clampedX = Math.max(-258, Math.min(258, msg.x));
            const clampedZ = Math.max(-258, Math.min(258, msg.z));
            if (actor.parachuting || actor.freefalling) {
              actor.x = clampedX;
              actor.z = clampedZ;
            } else {
              const radius = actor.inVehicleId ? 1.6 : 0.58;
              const stepDist = Math.hypot(clampedX - actor.x, clampedZ - actor.z);
              const doorChecker = roomDoorChecker(currentRoom);
              let resolved =
                stepDist <= 10
                  ? moveWithCollisions(
                      worldData.colliders,
                      doorChecker,
                      actor.x,
                      actor.z,
                      clampedX - actor.x,
                      clampedZ - actor.z,
                      actor.y,
                      radius
                    )
                  : resolveEntityCollisions(
                      worldData.colliders,
                      doorChecker,
                      clampedX,
                      clampedZ,
                      actor.y,
                      radius
                    );
              if (
                !actor.inVehicleId &&
                (msg.vaulting === true ||
                  (stepDist <= 4.0 && Math.hypot(resolved.x - clampedX, resolved.z - clampedZ) > 0.25)) &&
                isValidWindowVaultStep(
                  worldData.colliders,
                  actor.x,
                  prevY,
                  actor.z,
                  clampedX,
                  actor.y,
                  clampedZ
                )
              ) {
                resolved = resolveEntityCollisions(
                  worldData.colliders,
                  doorChecker,
                  clampedX,
                  clampedZ,
                  Math.max(prevY, actor.y),
                  0.46,
                  true
                );
              } else if (
                !actor.inVehicleId &&
                (msg.vaulting === true ||
                  (stepDist <= 3.8 && Math.hypot(resolved.x - clampedX, resolved.z - clampedZ) > 0.2)) &&
                isValidWallClimbStep(
                  worldData.colliders,
                  actor.x,
                  prevY,
                  actor.z,
                  clampedX,
                  actor.y,
                  clampedZ
                )
              ) {
                resolved = resolveEntityCollisions(
                  worldData.colliders,
                  doorChecker,
                  clampedX,
                  clampedZ,
                  Math.max(prevY, actor.y) + 0.14,
                  0.38,
                  false
                );
              }
              actor.x = resolved.x;
              actor.z = resolved.z;
            }
            if (actor.inVehicleId) {
              const veh = currentRoom.vehicles.get(actor.inVehicleId);
              if (veh && veh.driverId === actor.id) {
                veh.x = actor.x;
                veh.y = actor.y;
                veh.z = actor.z;
                if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) {
                  veh.yaw = msg.yaw;
                }
              }
            }
          }
        }
        if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) {
          actor.yaw = msg.yaw;
        }
        if (typeof msg.peekLean === 'number' && Number.isFinite(msg.peekLean)) {
          actor.peekLean = Math.max(-1, Math.min(1, msg.peekLean));
        }
        if (msg.posture === 'stand' || msg.posture === 'crouch' || msg.posture === 'prone') {
          actor.posture = msg.posture as PlayerPosture;
        }
        if (typeof msg.weapon === 'string' && msg.weapon in WEAPON_SPECS) {
          actor.weapon = msg.weapon as WeaponId;
        }
        if (
          msg.activeEmote === null ||
          EMOTE_CATALOG.some((em) => em.id === msg.activeEmote)
        ) {
          actor.activeEmote = msg.activeEmote as EmoteId | null;
        }
      } else if (msg.type === 'heal' && actor.alive && !actor.knocked && !actor.inPlane) {
        if (typeof msg.hp === 'number' && Number.isFinite(msg.hp)) {
          const targetHp = Math.max(1, Math.min(100, Math.round(msg.hp)));
          if (Date.now() - (actor.lastDamagedAtMs ?? 0) > 400) {
            actor.hp = Math.max(actor.hp, targetHp);
          }
        }
      } else if (msg.type === 'gear' && actor.alive) {
        if (typeof msg.armor === 'number' && Number.isFinite(msg.armor)) {
          actor.armor = Math.max(0, Math.min(100, Math.round(msg.armor)));
        }
        if (typeof msg.vestLevel === 'number' && Number.isFinite(msg.vestLevel)) {
          actor.vestLevel = Math.max(0, Math.min(3, Math.round(msg.vestLevel)));
        }
        if (typeof msg.helmetLevel === 'number' && Number.isFinite(msg.helmetLevel)) {
          actor.helmetLevel = Math.max(0, Math.min(3, Math.round(msg.helmetLevel)));
        }
        if (typeof msg.helmetHp === 'number' && Number.isFinite(msg.helmetHp)) {
          actor.helmetHp = Math.max(0, Math.min(100, Math.round(msg.helmetHp)));
        }
      } else if (msg.type === 'fire' && actor.alive && !actor.knocked && !actor.inPlane) {
        broadcast(
          currentRoom,
          {
            type: 'tracer',
            fromId: actor.id,
            ox: actor.x,
            oy: actor.y + (actor.posture === 'prone' ? 0.55 : actor.posture === 'crouch' ? 1.05 : 1.45),
            oz: actor.z,
            dx: typeof msg.dx === 'number' ? msg.dx : 0,
            dy: typeof msg.dy === 'number' ? msg.dy : 0,
            dz: typeof msg.dz === 'number' ? msg.dz : -1,
            weapon: actor.weapon,
          },
          actor.id
        );
      } else if (msg.type === 'hit' && actor.alive && !actor.knocked && !actor.inPlane) {
        if (currentRoom.matchPhase === 'warmup' || currentRoom.matchPhase === 'boarding') return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const target = currentRoom.actors.get(targetId);
        if (target && target.alive && !target.inPlane && target.id !== actor.id && target.teamId !== actor.teamId) {
          const dist = Math.hypot(target.x - actor.x, target.z - actor.z);
          const isUnarmedMelee = msg.melee === true;
          const reqWeapon =
            typeof msg.weapon === 'string' && Object.prototype.hasOwnProperty.call(WEAPON_SPECS, msg.weapon)
              ? (msg.weapon as WeaponId)
              : actor.weapon;
          if (reqWeapon !== actor.weapon) {
            actor.weapon = reqWeapon;
          }
          const spec = WEAPON_SPECS[reqWeapon];
          const attackerEyeY =
            actor.y + (actor.posture === 'prone' ? 0.55 : actor.posture === 'crouch' ? 1.05 : 1.52);
          const peekShiftX = -Math.cos(actor.yaw) * (actor.peekLean ?? 0) * 0.48;
          const peekShiftZ = Math.sin(actor.yaw) * (actor.peekLean ?? 0) * 0.48;
          const eyeX = actor.x + peekShiftX;
          const eyeZ = actor.z + peekShiftZ;
          const targetChestY =
            target.y + (target.knocked || target.posture === 'prone' ? 0.45 : target.posture === 'crouch' ? 0.85 : 1.18);
          const targetHeadY =
            target.y + (target.knocked || target.posture === 'prone' ? 0.58 : target.posture === 'crouch' ? 1.2 : 1.66);
          const doorChecker = roomDoorChecker(currentRoom);
          const sideX = dist > 0.1 ? -(target.z - actor.z) / dist : 0;
          const sideZ = dist > 0.1 ? (target.x - actor.x) / dist : 0;
          const hasLos =
            hasLineOfSight(worldData.colliders, doorChecker, eyeX, attackerEyeY, eyeZ, target.x, targetChestY, target.z) ||
            hasLineOfSight(worldData.colliders, doorChecker, eyeX, attackerEyeY, eyeZ, target.x, targetHeadY, target.z) ||
            hasLineOfSight(worldData.colliders, doorChecker, eyeX, attackerEyeY + 0.12, eyeZ, target.x, targetHeadY + 0.14, target.z) ||
            hasLineOfSight(worldData.colliders, doorChecker, eyeX, attackerEyeY + 0.25, eyeZ, target.x, targetHeadY + 0.28, target.z) ||
            hasLineOfSight(
              worldData.colliders,
              doorChecker,
              eyeX,
              attackerEyeY,
              eyeZ,
              target.x + sideX * 0.48,
              targetChestY,
              target.z + sideZ * 0.48
            ) ||
            hasLineOfSight(
              worldData.colliders,
              doorChecker,
              eyeX,
              attackerEyeY,
              eyeZ,
              target.x - sideX * 0.48,
              targetChestY,
              target.z - sideZ * 0.48
            );
          const maxAllowedDist = isUnarmedMelee ? 4.2 : spec.range + 45;
          if (dist <= maxAllowedDist && hasLos) {
            const isHead = !isUnarmedMelee && msg.headshot === true;
            const hitDist =
              typeof msg.distanceM === 'number' && Number.isFinite(msg.distanceM)
                ? Math.max(0, Math.min(spec.range + 45, msg.distanceM))
                : dist;
            applyDamage(
              currentRoom,
              actor.id,
              target,
              isUnarmedMelee ? 28 : spec.damage,
              isUnarmedMelee ? 'Fists' : spec.name,
              {
                weaponId: isUnarmedMelee ? 'knife' : reqWeapon,
                isHeadshot: isHead,
                distanceM: hitDist,
              }
            );
          }
        }
      } else if (msg.type === 'grenade:hit' && actor.alive && !actor.knocked && !actor.inPlane) {
        if (currentRoom.matchPhase === 'warmup' || currentRoom.matchPhase === 'boarding') return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const dmg = typeof msg.damage === 'number' ? Math.max(0, Math.min(95, msg.damage)) : 0;
        const target = currentRoom.actors.get(targetId);
        if (target && target.alive && !target.inPlane && target.teamId !== actor.teamId && dmg > 0) {
          applyDamage(currentRoom, actor.id, target, dmg, 'Frag Grenade', { bypassArmor: true });
        }
      } else if (msg.type === 'vehicle:hit' && actor.alive && !actor.knocked && actor.inVehicleId) {
        if (currentRoom.matchPhase === 'warmup' || currentRoom.matchPhase === 'boarding') return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const dmg = typeof msg.damage === 'number' ? Math.max(20, Math.min(140, Math.round(msg.damage))) : 75;
        const target = currentRoom.actors.get(targetId);
        if (target && target.alive && !target.inPlane && target.teamId !== actor.teamId) {
          if (Math.hypot(target.x - actor.x, target.z - actor.z) < 8) {
            applyDamage(currentRoom, actor.id, target, dmg, 'Vehicle Impact', { bypassArmor: true });
          }
        }
      } else if (msg.type === 'revive' && actor.alive && !actor.knocked) {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const target = currentRoom.actors.get(targetId);
        if (target && target.alive && target.knocked && target.teamId === actor.teamId) {
          const d = Math.hypot(target.x - actor.x, target.z - actor.z);
          if (d <= 5.0) {
            target.knocked = false;
            target.hp = 35;
            target.bleedHp = 100;
            if (!target.isBot && target.ws && target.ws.readyState === WebSocket.OPEN) {
              target.ws.send(JSON.stringify({ type: 'revived', hp: 35, byName: actor.name }));
            }
          }
        }
      } else if (msg.type === 'door:toggle' && actor.alive) {
        const doorId = typeof msg.doorId === 'string' ? msg.doorId : '';
        const door = currentRoom.doors.get(doorId);
        if (door) {
          door.open = typeof msg.open === 'boolean' ? msg.open : !door.open;
          currentRoom.doorsDirty = true;
          broadcast(currentRoom, { type: 'door:updated', doorId, open: door.open }, actor.id);
        }
      } else if (msg.type === 'loot:claim' && actor.alive) {
        const lootId = typeof msg.lootId === 'string' ? msg.lootId : '';
        const node = currentRoom.loot.get(lootId);
        if (node && !node.claimed) {
          node.claimed = true;
          if (node.kind === 'vest1' || node.kind === 'armor') {
            if ((actor.vestLevel ?? 0) < 1) actor.vestLevel = 1;
            actor.armor = Math.max(actor.armor, 50);
          } else if (node.kind === 'vest2') {
            if ((actor.vestLevel ?? 0) < 2) actor.vestLevel = 2;
            actor.armor = Math.max(actor.armor, 75);
          } else if (node.kind === 'vest3') {
            actor.vestLevel = 3;
            actor.armor = 100;
          } else if (node.kind === 'helmet1' || node.kind === 'helmet') {
            if ((actor.helmetLevel ?? 0) < 1) actor.helmetLevel = 1;
            actor.helmetHp = Math.max(actor.helmetHp ?? 0, 50);
          } else if (node.kind === 'helmet2') {
            if ((actor.helmetLevel ?? 0) < 2) actor.helmetLevel = 2;
            actor.helmetHp = Math.max(actor.helmetHp ?? 0, 75);
          } else if (node.kind === 'helmet3') {
            actor.helmetLevel = 3;
            actor.helmetHp = 100;
          } else if (node.kind === 'medkit') {
            actor.hp = Math.min(100, actor.hp + 45);
          } else if (node.kind === 'firstaid') {
            actor.hp = Math.min(100, Math.max(actor.hp, 75));
          } else if (node.kind === 'death_box' && node.deathLoot) {
            if ((actor.vestLevel ?? 0) < 2) actor.vestLevel = 2;
            actor.armor = Math.min(100, actor.armor + node.deathLoot.armorBoost);
            if ((actor.helmetLevel ?? 0) < 2) {
              actor.helmetLevel = 2;
              actor.helmetHp = Math.max(actor.helmetHp ?? 0, 65);
            }
            actor.hp = Math.min(100, actor.hp + 25);
          }
          broadcast(currentRoom, { type: 'loot:claimed', lootId, byId: actor.id });
        }
      } else if (msg.type === 'airdrop:claim' && actor.alive) {
        const dropId = typeof msg.dropId === 'string' ? msg.dropId : '';
        const drop = currentRoom.airdrops.get(dropId);
        if (drop && !drop.looted && drop.landed) {
          drop.looted = true;
          actor.vestLevel = 3;
          actor.armor = 100;
          actor.helmetLevel = 3;
          actor.helmetHp = 100;
          broadcast(currentRoom, { type: 'airdrop:claimed', dropId, byId: actor.id });
        }
      } else if (msg.type === 'recall:activate' && actor.alive && !actor.knocked) {
        if (currentRoom.modeVariant.startsWith('tdm_')) return;
        const recallWindowOpen =
          currentRoom.zoneStage <= RECALL_CLOSE_ZONE_STAGE && currentRoom.elapsedSec < RECALL_CLOSE_SEC;
        if (!recallWindowOpen) return;
        const towerId = typeof msg.towerId === 'string' ? msg.towerId : '';
        const tower = currentRoom.recallTowers.get(towerId);
        if (!tower || !tower.ready) return;
        if (Math.hypot(actor.x - tower.x, actor.z - tower.z) > 10.5) return;

        const recallTargets = Array.from(currentRoom.actors.values()).filter(
          (m) => m.teamId === actor.teamId && !m.alive && m.recallable && (m.timesRecalled ?? 0) < MAX_RECALLS_PER_PLAYER
        );
        if (recallTargets.length === 0) return;

        const spawnY = surfaceHeightAt(tower.x, tower.z) + 64;
        const revivedIds: string[] = [];
        for (let i = 0; i < recallTargets.length; i++) {
          const mate = recallTargets[i];
          const offsetAngle = (i / Math.max(1, recallTargets.length)) * Math.PI * 2;
          const rx = tower.x + Math.cos(offsetAngle) * 3.5;
          const rz = tower.z + Math.sin(offsetAngle) * 3.5;
          mate.alive = true;
          mate.knocked = false;
          mate.hp = 100;
          mate.armor = 0;
          mate.vestLevel = 0;
          mate.helmetLevel = 0;
          mate.helmetHp = 0;
          mate.bleedHp = 100;
          mate.inPlane = false;
          mate.freefalling = false;
          mate.parachuting = true;
          mate.inVehicleId = null;
          mate.x = rx;
          mate.y = spawnY;
          mate.z = rz;
          mate.recallable = false;
          mate.timesRecalled = (mate.timesRecalled ?? 0) + 1;
          mate.recordedResult = false;
          revivedIds.push(mate.id);
          if (!mate.isBot && mate.ws && mate.ws.readyState === WebSocket.OPEN) {
            mate.ws.send(
              JSON.stringify({
                type: 'recalled',
                x: rx,
                y: spawnY,
                z: rz,
                hp: 100,
                byName: actor.name,
                towerName: tower.name,
              })
            );
          }
        }
        tower.ready = false;
        tower.cooldownSec = RECALL_COOLDOWN_SEC;
        broadcast(currentRoom, {
          type: 'recall:completed',
          towerId: tower.id,
          towerName: tower.name,
          teamId: actor.teamId,
          byName: actor.name,
          revivedIds,
        });
      } else if (msg.type === 'player:leave') {
        const aliveCount = Array.from(currentRoom.actors.values()).filter((a) => a.alive).length;
        if (!actor.alive) {
          actor.recallable = false;
          finalizePlayer(actor, false, actor.eliminatedPlacement ?? aliveCount + 1);
        } else {
          actor.alive = false;
          actor.knocked = false;
          actor.hp = 0;
          if (actor.inVehicleId) {
            const veh = currentRoom.vehicles.get(actor.inVehicleId);
            if (veh && veh.driverId === actor.id) veh.driverId = null;
            actor.inVehicleId = null;
          }
          checkTeamVictory(currentRoom);
        }
      } else if (msg.type === 'voice:signal') {
        const channel = msg.channel === 'all' ? 'all' : 'team';
        if (!actor.alive && channel === 'all') return;
        const toId = typeof msg.toId === 'string' ? msg.toId : '';
        const signalPayload = {
          type: 'voice:signal',
          scope: 'match',
          channel,
          fromId: actor.id,
          fromName: actor.name,
          toId: toId || undefined,
          teamId: actor.teamId,
          signalKind: msg.signalKind,
          sdp: msg.sdp,
          candidate: msg.candidate,
        };
        if (toId) {
          const target = currentRoom.actors.get(toId);
          if (
            target &&
            !target.isBot &&
            target.ws &&
            target.ws.readyState === WebSocket.OPEN &&
            (channel === 'all' || target.teamId === actor.teamId)
          ) {
            target.ws.send(JSON.stringify(signalPayload));
          }
        } else if (channel === 'all') {
          broadcast(currentRoom, signalPayload, actor.id);
        } else {
          broadcastToTeam(currentRoom, actor.teamId, signalPayload, actor.id);
        }
      } else if (msg.type === 'voice:pack') {
        const channel = msg.channel === 'all' ? 'all' : 'team';
        if (!actor.alive && channel === 'all') return;
        const text = typeof msg.text === 'string' ? msg.text.slice(0, 140) : '';
        if (!text) return;
        const voiceMsg = {
          type: 'voice:pack',
          id: `vp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: actor.id,
          senderName: actor.name,
          teamId: actor.teamId,
          channel,
          text,
          timestamp: Date.now(),
        };
        if (channel === 'all') {
          broadcast(currentRoom, voiceMsg, actor.id);
        } else {
          broadcastToTeam(currentRoom, actor.teamId, voiceMsg, actor.id);
        }
      } else if (msg.type === 'voice:audio') {
        const channel = msg.channel === 'all' ? 'all' : 'team';
        if (!actor.alive && channel === 'all') return;
        const audioB64 = typeof msg.audioB64 === 'string' ? msg.audioB64 : '';
        const mimeType = typeof msg.mimeType === 'string' ? msg.mimeType.slice(0, 48) : 'audio/webm';
        if (!audioB64 || audioB64.length > 140000) return;
        const payload = {
          type: 'voice:audio',
          scope: 'match',
          senderId: actor.id,
          senderName: actor.name,
          teamId: actor.teamId,
          channel,
          mimeType,
          audioB64,
        };
        if (channel === 'all') {
          broadcast(currentRoom, payload, actor.id);
        } else {
          broadcastToTeam(currentRoom, actor.teamId, payload, actor.id);
        }
      }
    });

    ws.on('close', () => {
      if (lobbyUserId) {
        const entry = lobbyClients.get(lobbyUserId);
        if (entry && entry.ws === ws) {
          lobbyClients.delete(lobbyUserId);
          removeUserFromCurrentParty(lobbyUserId);
        }
      }
      if (currentRoom && currentActorId) {
        const actor = currentRoom.actors.get(currentActorId);
        if (actor) {
          actor.ws = undefined;
          actor.alive = false;
          actor.knocked = false;
          if (actor.inVehicleId) {
            const veh = currentRoom.vehicles.get(actor.inVehicleId);
            if (veh && veh.driverId === actor.id) veh.driverId = null;
          }
          // Squad-wipe any knocked teammates if this disconnected player was the last standing member
          if (!currentRoom.modeVariant.startsWith('tdm_')) {
            const roomActors = Array.from(currentRoom.actors.values());
            const hasStanding = roomActors.some((m) => m.alive && !m.knocked && m.teamId === actor.teamId);
            if (!hasStanding) {
              for (const m of roomActors) {
                if (m.alive && m.knocked && m.teamId === actor.teamId) {
                  m.alive = false;
                  m.knocked = false;
                  m.hp = 0;
                }
              }
            }
          }
          checkTeamVictory(currentRoom);
        }
        const anyHumans = Array.from(currentRoom.actors.values()).some(
          (a) => !a.isBot && a.ws && a.ws.readyState === WebSocket.OPEN
        );
        if (!anyHumans) {
          rooms.delete(currentRoom.id);
        }
      }
    });
  });

  // 10Hz authoritative 100-player simulation & snapshot tick
  setInterval(() => {
    const now = Date.now();
    for (const [roomId, room] of rooms.entries()) {
      try {
      const dt = Math.min((now - room.lastTickMs) / 1000, 0.15);
      room.lastTickMs = now;

      if (room.phase === 'active') {
        const actors = Array.from(room.actors.values());
        const aliveActors = actors.filter((a) => a.alive);

        if (room.matchPhase === 'warmup') {
          const waitingForSquad =
            room.syncHoldUntilMs > now &&
            room.expectedPartyIds.size > 0 &&
            !Array.from(room.expectedPartyIds).every((uidExpected) => room.actors.has(uidExpected));
          if (!waitingForSquad) {
            room.syncHoldUntilMs = 0;
            room.phaseTimerSec = Math.max(0, room.phaseTimerSec - dt);
            room.phaseEndsAtMs = now + room.phaseTimerSec * 1000;
          } else {
            room.phaseEndsAtMs = now + room.phaseTimerSec * 1000;
          }
          const isDoorOpen = roomDoorChecker(room);
          for (const actor of aliveActors) {
            if (actor.isBot) {
              if (Math.hypot(actor.patrolTargetX - actor.x, actor.patrolTargetZ - actor.z) < 3) {
                const a = Math.random() * Math.PI * 2;
                const d = 10 + Math.random() * 22;
                actor.patrolTargetX = Math.cos(a) * d;
                actor.patrolTargetZ = -12 + Math.sin(a) * d;
              }
              let dx = actor.patrolTargetX - actor.x;
              let dz = actor.patrolTargetZ - actor.z;
              // Keep clear of stationary/human players during warmup so bots do not crowd them
              for (const other of aliveActors) {
                if (other.isBot) continue;
                const hx = actor.x - other.x;
                const hz = actor.z - other.z;
                const hd = Math.hypot(hx, hz);
                if (hd > 0.01 && hd < 3.6) {
                  dx = hx;
                  dz = hz;
                  actor.patrolTargetX = actor.x + (hx / hd) * 9;
                  actor.patrolTargetZ = actor.z + (hz / hd) * 9;
                  break;
                }
              }
              const len = Math.hypot(dx, dz) || 1;
              const moved = moveWithCollisions(
                worldData.colliders,
                isDoorOpen,
                actor.x,
                actor.z,
                (dx / len) * 4.2 * dt,
                (dz / len) * 4.2 * dt,
                actor.y,
                0.55
              );
              actor.x = moved.x;
              actor.z = moved.z;
              actor.y = walkHeightAt(actor.x, actor.z);
              actor.yaw = Math.atan2(dx, dz);
            }
          }
          if (room.phaseTimerSec <= 0) {
            room.matchPhase = 'boarding';
            room.phaseTimerSec = BOARDING_DURATION_SEC;
            room.phaseEndsAtMs = now + BOARDING_DURATION_SEC * 1000;
            room.planeProgress = 0;
            room.planeX = AIRSTRIP_CENTER_X;
            room.planeY = Math.max(AIRSTRIP_ELEVATION, walkHeightAt(AIRSTRIP_CENTER_X, AIRSTRIP_PLANE_Z));
            room.planeZ = AIRSTRIP_PLANE_Z;
            for (const actor of aliveActors) {
              actor.inPlane = false;
              actor.parachuting = false;
            }
          }
        } else if (room.matchPhase === 'boarding') {
          room.phaseTimerSec = Math.max(0, room.phaseTimerSec - dt);
          room.phaseEndsAtMs = now + room.phaseTimerSec * 1000;
          const boardElapsed = BOARDING_DURATION_SEC - room.phaseTimerSec;
          const isDoorOpen = roomDoorChecker(room);
          for (const actor of aliveActors) {
            if (!actor.isBot) continue;
            if (boardElapsed >= 5.0) {
              actor.inPlane = true;
              actor.x = AIRSTRIP_CENTER_X;
              actor.y = room.planeY + 1.2;
              actor.z = AIRSTRIP_PLANE_Z;
            } else {
              const targetX = AIRSTRIP_CENTER_X;
              const targetZ = AIRSTRIP_PLANE_Z - 8.2;
              const dx = targetX - actor.x;
              const dz = targetZ - actor.z;
              const len = Math.hypot(dx, dz) || 1;
              if (len > 1.4) {
                const moved = moveWithCollisions(
                  worldData.colliders,
                  isDoorOpen,
                  actor.x,
                  actor.z,
                  (dx / len) * 6.2 * dt,
                  (dz / len) * 6.2 * dt,
                  actor.y,
                  0.55
                );
                actor.x = moved.x;
                actor.z = moved.z;
                actor.y = walkHeightAt(actor.x, actor.z);
                actor.yaw = Math.atan2(dx, dz);
              } else {
                actor.inPlane = true;
              }
            }
          }
          if (room.phaseTimerSec <= 0) {
            room.matchPhase = 'plane';
            room.phaseTimerSec = PLANE_DURATION_SEC;
            room.phaseEndsAtMs = now + PLANE_DURATION_SEC * 1000;
            room.planeProgress = 0;
            const p0 = evaluatePlaneTransform(
              {
                startX: room.planeStartX,
                startZ: room.planeStartZ,
                endX: room.planeEndX,
                endZ: room.planeEndZ,
                yaw: room.planeYaw,
              },
              0
            );
            room.planeY = p0.y;
            room.planeX = p0.x;
            room.planeZ = p0.z;
            for (const actor of aliveActors) {
              actor.inPlane = true;
              actor.freefalling = false;
              actor.parachuting = false;
              actor.x = room.planeX;
              actor.y = room.planeY;
              actor.z = room.planeZ;
            }
          }
        } else if (room.matchPhase === 'plane') {
          const isTdmRoom = room.modeVariant.startsWith('tdm_');
          room.elapsedSec += dt;
          if (aliveActors.length < room.lastAliveTrack) {
            room.lastAliveTrack = aliveActors.length;
            room.lastElimAtSec = room.elapsedSec;
          }
          const noElimSec = Math.max(0, room.elapsedSec - room.lastElimAtSec);
          const pastDropWindow = !isTdmRoom && room.elapsedSec >= PLANE_DURATION_SEC + 16;

          // Process 3s TDM respawns
          if (isTdmRoom) {
            for (const a of actors) {
              if (!a.alive && a.respawnAtMs && now >= a.respawnAtMs) {
                a.respawnAtMs = undefined;
                const isBlue = a.teamId === 'team_player';
                const rx = room.tdmCenter.x + (isBlue ? -18 : 18);
                const rz = room.tdmCenter.z + (Math.random() - 0.5) * 14;
                const safeR = resolveEntityCollisions(
                  worldData.colliders,
                  roomDoorChecker(room),
                  rx,
                  rz,
                  walkHeightAt(rx, rz),
                  0.55
                );
                a.x = safeR.x;
                a.z = safeR.z;
                a.y = walkHeightAt(a.x, a.z);
                a.hp = 100;
                a.armor = 75;
                a.vestLevel = 2;
                a.helmetLevel = 2;
                a.helmetHp = 75;
                a.alive = true;
                a.knocked = false;
                a.inPlane = false;
                a.freefalling = false;
                a.parachuting = false;
              }
            }
          }

          let activeZoneState = computeZoneState(room.zoneClockSec);
          if (!isTdmRoom) {
            room.planeProgress = Math.min(1, room.planeProgress + dt / PLANE_DURATION_SEC);
            const pt = evaluatePlaneTransform(
              {
                startX: room.planeStartX,
                startZ: room.planeStartZ,
                endX: room.planeEndX,
                endZ: room.planeEndZ,
                yaw: room.planeYaw,
              },
              room.planeProgress
            );
            room.planeX = pt.x;
            room.planeY = pt.y;
            room.planeZ = pt.z;
            room.phaseTimerSec = Math.max(0, (1 - room.planeProgress) * PLANE_DURATION_SEC);

            // Dynamic endgame circle acceleration when few players remain (prevents stalling at last 5-10 survivors)
            let zoneSpeedMult = 1.0;
            if (pastDropWindow) {
              if (aliveActors.length <= 3) zoneSpeedMult = 4.6;
              else if (aliveActors.length <= 6) zoneSpeedMult = 3.5;
              else if (aliveActors.length <= 10) zoneSpeedMult = 2.5;
              else if (aliveActors.length <= 14) zoneSpeedMult = 1.65;
              if (aliveActors.length <= 10 && noElimSec >= 18) {
                zoneSpeedMult = Math.min(6.0, zoneSpeedMult + 1.8);
              }
            }
            room.zoneClockSec += dt * zoneSpeedMult;

            const zone = computeZoneState(room.zoneClockSec);
            activeZoneState = zone;
            if (room.zoneStage !== zone.stage) {
              room.zoneStage = zone.stage;
              const targetDz = HIMACHAL_DROP_ZONES[(zone.stage * 3) % HIMACHAL_DROP_ZONES.length];
              const sf = zone.stage >= 3 ? 0.14 : 0.28;
              room.nextZoneX = room.zoneX + (targetDz.x * sf - room.zoneX) * 0.5;
              room.nextZoneZ = room.zoneZ + (targetDz.z * sf - room.zoneZ) * 0.5;
            }
            const centerLerpRate = pastDropWindow && aliveActors.length <= 10 ? 0.52 : 0.1;
            room.zoneX += (room.nextZoneX - room.zoneX) * Math.min(1, dt * centerLerpRate);
            room.zoneZ += (room.nextZoneZ - room.zoneZ) * Math.min(1, dt * centerLerpRate);
            let nextRad = zone.radius;
            if (room.zoneClockSec >= 720) {
              const lateP = Math.min(1, (room.zoneClockSec - 720) / 85);
              nextRad = Math.max(0, zone.radius * (1 - lateP));
            }
            if (pastDropWindow && aliveActors.length <= 10 && noElimSec >= 12) {
              nextRad = Math.min(nextRad, Math.max(0, room.zoneRadius - 3.6 * dt));
            } else if (pastDropWindow && aliveActors.length <= 8 && room.zoneRadius <= 18) {
              nextRad = Math.min(nextRad, Math.max(0, room.zoneRadius - 1.35 * dt));
            }
            room.zoneRadius = Number.isFinite(nextRad) ? Math.max(0, Math.min(room.zoneRadius, nextRad)) : 0;
            room.nextZoneRadius = room.zoneClockSec >= 720 ? 0 : Math.min(room.zoneRadius, zone.nextRadius);
            if (room.zoneRadius <= 0.25) {
              room.zeroZoneTimerSec += dt;
            }

            // Spawn 1 Unique Air Drop on dry collision-free terrain inside Safe Zone for every Zone Stage (1..4)
            if (!room.spawnedDropStages.has(zone.stage)) {
              room.spawnedDropStages.add(zone.stage);
              let dx = Math.max(-230, Math.min(230, room.nextZoneX));
              let dz = Math.max(-230, Math.min(230, room.nextZoneZ));
              let targetY = surfaceHeightAt(dx, dz);
              for (let attempt = 0; attempt < 16; attempt++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.random() * Math.max(18, room.nextZoneRadius * 0.58);
                const cx = Math.max(-230, Math.min(230, room.nextZoneX + Math.cos(ang) * rad));
                const cz = Math.max(-230, Math.min(230, room.nextZoneZ + Math.sin(ang) * rad));
                const cy = surfaceHeightAt(cx, cz);
                const safePos = resolveEntityCollisions(
                  worldData.colliders,
                  roomDoorChecker(room),
                  cx,
                  cz,
                  cy,
                  1.4
                );
                const sy = surfaceHeightAt(safePos.x, safePos.z);
                const farFromExisting = Array.from(room.airdrops.values()).every(
                  (d) => Math.hypot(d.x - safePos.x, d.z - safePos.z) >= 65
                );
                dx = safePos.x;
                dz = safePos.z;
                targetY = sy;
                if (sy >= 0.45 && farFromExisting && Math.hypot(safePos.x - cx, safePos.z - cz) < 0.5) {
                  break;
                }
              }
              const dropId = `drop_z${zone.stage}_${Date.now()}`;
              room.airdrops.set(dropId, {
                id: dropId,
                x: dx,
                y: targetY + 95,
                z: dz,
                targetY,
                landed: false,
                looted: false,
                parachuteOpen: true,
                zoneStage: zone.stage,
              });
            }
          }

          for (const ad of room.airdrops.values()) {
            if (!ad.landed) {
              ad.y = Math.max(ad.targetY, ad.y - 11.5 * dt);
              if (ad.y <= ad.targetY + 0.05) {
                ad.y = ad.targetY;
                ad.landed = true;
                ad.parachuteOpen = false;
              }
            }
          }

          // Cyclic Red Bombing Zone Artillery Strikes (Classic BR only)
          if (!isTdmRoom && room.planeProgress > 0.2) {
            if (room.redZone.active) {
              room.redZone.timerSec = Math.max(0, room.redZone.timerSec - dt);
              room.artilleryAccumSec += dt;
              if (room.artilleryAccumSec >= 1.45) {
                room.artilleryAccumSec = 0;
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.sqrt(Math.random()) * room.redZone.radius;
                const bx = room.redZone.x + Math.cos(ang) * rad;
                const bz = room.redZone.z + Math.sin(ang) * rad;
                const by = surfaceHeightAt(bx, bz);
                broadcast(room, { type: 'artillery', x: bx, y: by, z: bz });

                for (const target of aliveActors) {
                  if (target.inPlane || target.freefalling || target.parachuting) continue;
                  // Real indoor roof cover across houses, 2F rooms, warehouses & watchtowers
                  if (getFloorPadHeightAt(target.x, target.z, worldData.floorPads, target.y) !== null) continue;
                  const distShell = Math.hypot(target.x - bx, target.z - bz);
                  if (distShell < 14) {
                    applyDamage(
                      room,
                      'redzone',
                      target,
                      Math.round(45 * (1 - distShell / 14)),
                      'Red Zone Artillery',
                      { bypassArmor: true }
                    );
                  }
                }
              }
              if (room.redZone.timerSec <= 0) {
                room.redZone.active = false;
                room.redZone.countdownSec = 36;
              }
            } else {
              room.redZone.countdownSec = Math.max(0, room.redZone.countdownSec - dt);
              if (room.redZone.countdownSec <= 0) {
                const ang = Math.random() * Math.PI * 2;
                const dist = Math.random() * Math.max(20, room.zoneRadius * 0.55);
                room.redZone = {
                  active: true,
                  x: Math.max(-210, Math.min(210, room.zoneX + Math.cos(ang) * dist)),
                  z: Math.max(-210, Math.min(210, room.zoneZ + Math.sin(ang) * dist)),
                  radius: 44,
                  countdownSec: 0,
                  timerSec: 18,
                };
              }
            }
          }

          const isDoorOpen = roomDoorChecker(room);
          for (let i = 0; i < aliveActors.length; i++) {
            const actor = aliveActors[i];
            if (room.phase !== 'active') break;
            if (!actor.alive) continue;
            // Guard against NaN coordinates or bots permanently stuck airborne/in-plane after flight ends
            if (
              actor.isBot &&
              (!Number.isFinite(actor.x) ||
                !Number.isFinite(actor.y) ||
                !Number.isFinite(actor.z) ||
                (!isTdmRoom &&
                  room.elapsedSec >= PLANE_DURATION_SEC + 38 &&
                  (actor.inPlane || actor.freefalling || actor.parachuting)))
            ) {
              const rescuePos = findOpenRescuePosition(
                worldData.colliders,
                worldData.floorPads,
                isDoorOpen,
                Number.isFinite(actor.x) ? actor.x : room.zoneX,
                Number.isFinite(actor.z) ? actor.z : room.zoneZ,
                room.zoneX,
                room.zoneZ,
                surfaceHeightAt,
                0.58,
                i
              );
              actor.x = rescuePos.x;
              actor.y = rescuePos.y;
              actor.z = rescuePos.z;
              actor.inPlane = false;
              actor.freefalling = false;
              actor.parachuting = false;
              actor.botStuckSec = 0;
            }
            if (actor.inPlane) {
              if (
                (actor.isBot && room.planeProgress >= actor.botJumpProgress) ||
                room.planeProgress >= 0.995
              ) {
                actor.inPlane = false;
                actor.freefalling = true;
                actor.parachuting = false;
                actor.x = Math.max(-252, Math.min(252, room.planeX + (actor.isBot ? (Math.random() - 0.5) * 8 : 0)));
                actor.z = Math.max(-252, Math.min(252, room.planeZ + (actor.isBot ? (Math.random() - 0.5) * 8 : 0)));
                actor.y = room.planeY - 4;
              } else {
                actor.x = room.planeX;
                actor.y = room.planeY;
                actor.z = room.planeZ;
                continue;
              }
            }

            if (actor.isBot && (actor.freefalling || actor.parachuting)) {
              const dz = HIMACHAL_DROP_ZONES.find((d) => d.id === actor.district) ?? HIMACHAL_DROP_ZONES[0];
              const gdx = dz.x - actor.x;
              const gdz = dz.z - actor.z;
              const glen = Math.hypot(gdx, gdz) || 1;
              const horizSpd = actor.freefalling ? 22 : 13;
              if (glen > 2) {
                actor.x = Math.max(-255, Math.min(255, actor.x + (gdx / glen) * horizSpd * dt));
                actor.z = Math.max(-255, Math.min(255, actor.z + (gdz / glen) * horizSpd * dt));
                actor.yaw = Math.atan2(gdx, gdz);
              }
              actor.y -= (actor.freefalling ? 25 : 8.2) * dt;
              const floor = walkHeightAt(actor.x, actor.z);
              if (actor.freefalling && actor.y <= floor + PARACHUTE_AUTO_OPEN_WORLD_AGL) {
                actor.freefalling = false;
                actor.parachuting = true;
              }
              if (actor.y <= floor) {
                const landed = resolveEntityCollisions(
                  worldData.colliders,
                  isDoorOpen,
                  actor.x,
                  actor.z,
                  floor,
                  0.55
                );
                actor.x = landed.x;
                actor.z = landed.z;
                actor.y = walkHeightAt(actor.x, actor.z, floor);
                actor.freefalling = false;
                actor.parachuting = false;
                actor.patrolTargetX = actor.x + (Math.random() - 0.5) * 28;
                actor.patrolTargetZ = actor.z + (Math.random() - 0.5) * 28;
                if (i % 3 === 0 && worldData.indoorSpots.length > 0) {
                  let bestSpot: IndoorSpot | null = null;
                  let bestD = 105;
                  for (const sp of worldData.indoorSpots) {
                    const ds = Math.hypot(sp.x - actor.x, sp.z - actor.z);
                    const dzDist = Math.hypot(sp.x - room.zoneX, sp.z - room.zoneZ);
                    if (ds < bestD && dzDist < room.zoneRadius * 0.9) {
                      bestD = ds;
                      bestSpot = sp;
                    }
                  }
                  if (bestSpot) {
                    actor.campSpot = bestSpot;
                    actor.campTimerSec = 22 + (i % 14);
                  }
                }
              }
              continue;
            }

            if (actor.knocked) {
              const knockedDistZone = Math.hypot(actor.x - room.zoneX, actor.z - room.zoneZ);
              const bleedMult = !isTdmRoom && knockedDistZone > room.zoneRadius ? 2.2 : 1.0;
              actor.bleedHp = Math.max(0, (Number.isFinite(actor.bleedHp) ? actor.bleedHp : 0) - 5.2 * bleedMult * dt);
              if (actor.bleedHp <= 0) {
                eliminateActor(
                  room,
                  actor.lastAttackerId ?? 'bleed',
                  actor,
                  actor.lastAttackerWeapon ?? 'Bleedout'
                );
                continue;
              }
            }

            const distFromZone = Math.hypot(actor.x - room.zoneX, actor.z - room.zoneZ);
            if (!isTdmRoom && distFromZone > room.zoneRadius && !actor.freefalling && !actor.parachuting && !actor.inPlane) {
              const zeroBoost = room.zoneRadius <= 0.25 ? 18 + Math.floor(room.zeroZoneTimerSec * 2.6) : 0;
              const zoneDps = activeZoneState.dpsOutside + zeroBoost;
              const zoneStageNow = activeZoneState.stage;
              actor.zoneDmgAccum += zoneDps * dt;
              if (actor.zoneDmgAccum >= 1) {
                const tickDmg = Math.floor(actor.zoneDmgAccum);
                actor.zoneDmgAccum -= tickDmg;
                applyDamage(room, 'zone', actor, tickDmg, `Zone ${zoneStageNow}`, { bypassArmor: true });
                if (!actor.alive) continue;
              }
            } else {
              actor.zoneDmgAccum = 0;
            }

            if (actor.isBot && !actor.knocked && !actor.inPlane && !actor.freefalling && !actor.parachuting) {
              const endgameAggro = aliveActors.length <= 14 || room.elapsedSec >= 540;
              if (endgameAggro) {
                actor.campSpot = null;
              }
              if (actor.campSpot) {
                actor.campTimerSec = Math.max(0, (actor.campTimerSec ?? 0) - dt);
                const spotZone = Math.hypot(actor.campSpot.x - room.zoneX, actor.campSpot.z - room.zoneZ);
                if (spotZone > room.zoneRadius * 0.88 || (actor.campTimerSec ?? 0) <= 0) {
                  actor.campSpot = null;
                  actor.posture = 'stand';
                }
              }

              const knockedMate = aliveActors.find(
                (m) => m.id !== actor.id && m.teamId === actor.teamId && m.knocked && !m.inPlane
              );

              let nearestEnemy: ServerActor | null = null;
              let nearestDist = endgameAggro ? 380 : 90;
              for (let j = 0; j < aliveActors.length; j++) {
                const other = aliveActors[j];
                if (!other.alive || other.teamId === actor.teamId || other.freefalling || other.parachuting || other.inPlane) continue;
                const d = Math.hypot(other.x - actor.x, other.z - actor.z);
                if (d < nearestDist) {
                  nearestDist = d;
                  nearestEnemy = other;
                }
              }

              if (knockedMate && Math.hypot(knockedMate.x - actor.x, knockedMate.z - actor.z) < 28) {
                actor.patrolTargetX = knockedMate.x;
                actor.patrolTargetZ = knockedMate.z;
                if (Math.hypot(knockedMate.x - actor.x, knockedMate.z - actor.z) < 2.6 && Math.random() < dt * 0.45) {
                  knockedMate.knocked = false;
                  knockedMate.hp = 35;
                  knockedMate.bleedHp = 100;
                  if (!knockedMate.isBot && knockedMate.ws && knockedMate.ws.readyState === WebSocket.OPEN) {
                    knockedMate.ws.send(JSON.stringify({ type: 'revived', hp: 35, byName: actor.name }));
                  }
                }
              } else if (distFromZone > room.zoneRadius * 0.65) {
                actor.campSpot = null;
                actor.posture = 'stand';
                actor.patrolTargetX = room.zoneX + (Math.random() - 0.5) * Math.min(20, room.zoneRadius * 0.32);
                actor.patrolTargetZ = room.zoneZ + (Math.random() - 0.5) * Math.min(20, room.zoneRadius * 0.32);
              } else if (actor.campSpot && !endgameAggro) {
                actor.patrolTargetX = actor.campSpot.x;
                actor.patrolTargetZ = actor.campSpot.z;
                actor.posture =
                  Math.hypot(actor.campSpot.x - actor.x, actor.campSpot.z - actor.z) < 2.2 ? 'crouch' : 'stand';
              } else if (nearestEnemy && (nearestDist > 12 || endgameAggro)) {
                actor.posture = 'stand';
                actor.patrolTargetX = nearestEnemy.x;
                actor.patrolTargetZ = nearestEnemy.z;
              } else if (actor.teamId === 'team_player') {
                const humanLead = aliveActors.find((h) => !h.isBot && h.teamId === 'team_player' && !h.inPlane);
                if (humanLead && Math.hypot(humanLead.x - actor.x, humanLead.z - actor.z) > 16) {
                  actor.patrolTargetX = humanLead.x + (Math.random() - 0.5) * 8;
                  actor.patrolTargetZ = humanLead.z + (Math.random() - 0.5) * 8;
                }
              } else if (Math.hypot(actor.patrolTargetX - actor.x, actor.patrolTargetZ - actor.z) < 5) {
                actor.patrolTargetX = room.zoneX + (Math.random() - 0.5) * Math.min(90, room.zoneRadius * 0.68);
                actor.patrolTargetZ = room.zoneZ + (Math.random() - 0.5) * Math.min(90, room.zoneRadius * 0.68);
              }

              // Bots auto-open doors along their path (squared distance check)
              for (let di = 0; di < doorEntries.length; di++) {
                const de = doorEntries[di];
                const ddx = de.x - actor.x;
                const ddz = de.z - actor.z;
                if (ddx * ddx + ddz * ddz < 6.76 && Math.abs(actor.y - (de.y - 1.2)) < 3.0) {
                  const ds = room.doors.get(de.id);
                  if (ds && !ds.open) {
                    ds.open = true;
                    room.doorsDirty = true;
                    broadcast(room, { type: 'door:updated', doorId: de.id, open: true });
                  }
                }
              }

              const tier = getMatchTierForLevel(room.targetLevel);
              const engageRange = endgameAggro ? 102 : 74;
              const hasTargetLos = Boolean(
                nearestEnemy &&
                  nearestDist <= engageRange &&
                  hasLineOfSight(
                    worldData.colliders,
                    isDoorOpen,
                    actor.x,
                    actor.y + 1.45,
                    actor.z,
                    nearestEnemy.x,
                    nearestEnemy.y + 1.2,
                    nearestEnemy.z
                  )
              );

              const dx = actor.patrolTargetX - actor.x;
              const dz = actor.patrolTargetZ - actor.z;
              const len = Math.hypot(dx, dz) || 1;
              if (len > 1.8) {
                const speed = nearestEnemy ? (endgameAggro ? 6.6 : 5.6) : endgameAggro ? 6.2 : 4.8;
                const jitter = Math.sin(room.elapsedSec * 1.3 + actor.botJumpProgress * 20) * 0.16;
                let dirX = dx / len - (dz / len) * jitter;
                let dirZ = dz / len + (dx / len) * jitter;
                if (actor.botStuckSec > 0.25) {
                  const sideSign = i % 2 === 0 ? 1 : -1;
                  const detourAng = sideSign * (1.25 + (Math.floor(room.elapsedSec * 0.6 + i) % 2) * 0.55);
                  const cD = Math.cos(detourAng);
                  const sD = Math.sin(detourAng);
                  const rxD = dirX * cD - dirZ * sD;
                  const rzD = dirX * sD + dirZ * cD;
                  dirX = rxD;
                  dirZ = rzD;
                }
                const prevX = actor.x;
                const prevZ = actor.z;
                const movedBot = moveWithCollisions(
                  worldData.colliders,
                  isDoorOpen,
                  actor.x,
                  actor.z,
                  dirX * speed * dt,
                  dirZ * speed * dt,
                  actor.y,
                  0.55
                );
                const movedDist = Math.hypot(movedBot.x - prevX, movedBot.z - prevZ);
                const rescueThreshold = endgameAggro && noElimSec >= 18 ? 1.25 : 1.9;
                if (movedDist < speed * dt * 0.35) {
                  actor.botStuckSec = Math.min(3.0, actor.botStuckSec + dt);
                  if (actor.botStuckSec >= rescueThreshold) {
                    const rescue = findOpenRescuePosition(
                      worldData.colliders,
                      worldData.floorPads,
                      isDoorOpen,
                      actor.x,
                      actor.z,
                      room.zoneX,
                      room.zoneZ,
                      surfaceHeightAt,
                      0.58,
                      i + Math.floor(room.elapsedSec)
                    );
                    actor.x = rescue.x;
                    actor.z = rescue.z;
                    actor.y = rescue.y;
                    actor.campSpot = null;
                    actor.botStuckSec = 0;
                  } else {
                    actor.x = movedBot.x;
                    actor.z = movedBot.z;
                    actor.y = walkHeightAt(actor.x, actor.z, actor.y);
                  }
                } else {
                  actor.botStuckSec = Math.max(0, actor.botStuckSec - dt * 1.4);
                  actor.x = movedBot.x;
                  actor.z = movedBot.z;
                  actor.y = walkHeightAt(actor.x, actor.z, actor.y);
                }
              } else if (endgameAggro && nearestEnemy && !hasTargetLos) {
                // Trapped vertically (different floor) or separated by a thin wall at close XZ range
                actor.botStuckSec = Math.min(3.0, actor.botStuckSec + dt);
                if (actor.botStuckSec >= 1.6) {
                  const rescue = findOpenRescuePosition(
                    worldData.colliders,
                    worldData.floorPads,
                    isDoorOpen,
                    aliveActors.length <= 8 ? room.zoneX : actor.x,
                    aliveActors.length <= 8 ? room.zoneZ : actor.z,
                    room.zoneX,
                    room.zoneZ,
                    surfaceHeightAt,
                    0.58,
                    i + Math.floor(room.elapsedSec)
                  );
                  actor.x = rescue.x;
                  actor.z = rescue.z;
                  actor.y = rescue.y;
                  actor.botStuckSec = 0;
                }
              }

              // Bots loot nearby unclaimed armor, helmets, healing & Death Boxes (staggered + squared dist)
              const allowEndgameHealLoot = !(endgameAggro && room.zoneRadius <= 28);
              const wantsLoot =
                (actor.vestLevel ?? 0) < 3 ||
                (actor.helmetLevel ?? 0) < 3 ||
                (allowEndgameHealLoot && actor.hp < 85);
              if (wantsLoot && ((i + room.snapshotSeq) & 3) === 0) {
                for (const node of room.loot.values()) {
                  if (node.claimed) continue;
                  const ldx = node.x - actor.x;
                  const ldz = node.z - actor.z;
                  if (ldx * ldx + ldz * ldz >= 6.76) continue;
                  let picked = false;
                  if (node.kind === 'death_box') {
                    if ((actor.vestLevel ?? 0) < 2) actor.vestLevel = 2;
                    actor.armor = Math.min(100, actor.armor + 30);
                    if ((actor.helmetLevel ?? 0) < 2) {
                      actor.helmetLevel = 2;
                      actor.helmetHp = Math.max(actor.helmetHp ?? 0, 65);
                    }
                    if (allowEndgameHealLoot) actor.hp = Math.min(100, actor.hp + 25);
                    if (node.deathLoot?.weapon && WEAPON_SPECS[node.deathLoot.weapon]) {
                      actor.weapon = node.deathLoot.weapon;
                    }
                    picked = true;
                  } else if (node.kind === 'vest1' && (actor.vestLevel ?? 0) < 1) {
                    actor.vestLevel = 1;
                    actor.armor = 50;
                    picked = true;
                  } else if (node.kind === 'vest2' && (actor.vestLevel ?? 0) < 2) {
                    actor.vestLevel = 2;
                    actor.armor = 75;
                    picked = true;
                  } else if (node.kind === 'vest3' && (actor.vestLevel ?? 0) < 3) {
                    actor.vestLevel = 3;
                    actor.armor = 100;
                    picked = true;
                  } else if (node.kind === 'helmet1' && (actor.helmetLevel ?? 0) < 1) {
                    actor.helmetLevel = 1;
                    actor.helmetHp = 50;
                    picked = true;
                  } else if (node.kind === 'helmet2' && (actor.helmetLevel ?? 0) < 2) {
                    actor.helmetLevel = 2;
                    actor.helmetHp = 75;
                    picked = true;
                  } else if (node.kind === 'helmet3' && (actor.helmetLevel ?? 0) < 3) {
                    actor.helmetLevel = 3;
                    actor.helmetHp = 100;
                    picked = true;
                  } else if (allowEndgameHealLoot && node.kind === 'medkit' && actor.hp < 85) {
                    actor.hp = 100;
                    picked = true;
                  } else if (allowEndgameHealLoot && node.kind === 'firstaid' && actor.hp < 70) {
                    actor.hp = Math.min(75, actor.hp + 50);
                    picked = true;
                  }
                  if (picked) {
                    node.claimed = true;
                    broadcast(room, { type: 'loot:claimed', lootId: node.id, byId: actor.id });
                    break;
                  }
                }
              }

              if (nearestEnemy && hasTargetLos) {
                actor.yaw = Math.atan2(nearestEnemy.x - actor.x, nearestEnemy.z - actor.z);
                actor.fireCooldownMs -= dt * 1000;
                if (actor.fireCooldownMs <= 0) {
                  actor.fireCooldownMs = nearestEnemy.isBot
                    ? endgameAggro
                      ? Math.max(540, tier.botReactionMs * 0.95 + Math.random() * 420)
                      : Math.max(950, tier.botReactionMs * (room.elapsedSec < 180 ? 2.1 : 1.35) + Math.random() * 720)
                    : tier.botReactionMs + Math.random() * (endgameAggro ? 480 : 680);
                  const aimLen = Math.hypot(
                    nearestEnemy.x - actor.x,
                    nearestEnemy.y - actor.y,
                    nearestEnemy.z - actor.z
                  ) || 1;
                  // Send bot-vs-bot tracers only to humans within 115m to cut WebSocket traffic
                  const tracerPayload = JSON.stringify({
                    type: 'tracer',
                    fromId: actor.id,
                    ox: actor.x,
                    oy: actor.y + 1.45,
                    oz: actor.z,
                    dx: (nearestEnemy.x - actor.x) / aimLen,
                    dy: (nearestEnemy.y - actor.y) / aimLen,
                    dz: (nearestEnemy.z - actor.z) / aimLen,
                    weapon: actor.weapon,
                  });
                  const involveHuman = !nearestEnemy.isBot;
                  for (const rec of room.actors.values()) {
                    if (rec.isBot || !rec.ws || rec.ws.readyState !== WebSocket.OPEN) continue;
                    if (!involveHuman) {
                      const rx = rec.x - actor.x;
                      const rz = rec.z - actor.z;
                      if (rx * rx + rz * rz > 115 * 115) continue;
                    }
                    try {
                      rec.ws.send(tracerPayload);
                    } catch {
                      // ignore closed socket
                    }
                  }
                  const hitProb = nearestEnemy.isBot
                    ? endgameAggro
                      ? Math.min(0.68, Math.max(0.46, tier.botAccuracy * 1.95))
                      : Math.min(0.46, tier.botAccuracy * (room.elapsedSec < 180 ? 0.55 : 0.85))
                    : tier.botAccuracy;
                  if (Math.random() < hitProb) {
                    const botSpec = WEAPON_SPECS[actor.weapon] ?? WEAPON_SPECS[ALL_WEAPON_IDS[0]];
                    applyDamage(room, actor.id, nearestEnemy, botSpec.damage, botSpec.name, {
                      weaponId: actor.weapon,
                      isHeadshot: Math.random() < 0.12,
                      distanceM: nearestDist,
                    });
                  }
                }
              } else {
                actor.yaw = Math.atan2(dx, dz);
              }
            }
          }

          // Solid Actor-to-Actor Horizontal Separation (prevents players & bots overlapping bodies)
          const minActorSep = 0.90;
          const minActorSepSq = minActorSep * minActorSep;
          const standingNow = aliveActors.filter(
            (a) => a.alive && !a.inPlane && !a.freefalling && !a.parachuting && !a.inVehicleId
          );
          for (let si = 0; si < standingNow.length; si++) {
            const a = standingNow[si];
            for (let sj = si + 1; sj < standingNow.length; sj++) {
              const b = standingNow[sj];
              if (Math.abs(a.y - b.y) > 1.7) continue;
              let sdx = a.x - b.x;
              let sdz = a.z - b.z;
              const sdSq = sdx * sdx + sdz * sdz;
              if (sdSq >= minActorSepSq) continue;
              const sd = Math.sqrt(sdSq);
              if (sd < 0.001) {
                sdx = Math.cos((si + sj) * 1.3);
                sdz = Math.sin((si + sj) * 1.3);
              } else {
                sdx /= sd;
                sdz /= sd;
              }
              const push = (minActorSep - sd) * 0.5;
              if (a.isBot) {
                const aSafe = resolveEntityCollisions(
                  worldData.colliders,
                  isDoorOpen,
                  a.x + sdx * push,
                  a.z + sdz * push,
                  a.y,
                  0.55
                );
                a.x = aSafe.x;
                a.z = aSafe.z;
              }
              if (b.isBot) {
                const bSafe = resolveEntityCollisions(
                  worldData.colliders,
                  isDoorOpen,
                  b.x - sdx * push,
                  b.z - sdz * push,
                  b.y,
                  0.55
                );
                b.x = bSafe.x;
                b.z = bSafe.z;
              }
            }
          }

          // Authoritative Sudden-Death Match Completion Guarantee (0m storm, max duration, or stalled top-8 endgame)
          const stalledFinale =
            !isTdmRoom &&
            room.phase === 'active' &&
            room.elapsedSec >= PLANE_DURATION_SEC + 30 &&
            aliveActors.length <= 8 &&
            room.zoneRadius <= 2.5 &&
            noElimSec >= 30;
          if (
            !isTdmRoom &&
            room.phase === 'active' &&
            (room.elapsedSec >= MATCH_DURATION_SEC + 10 || room.zeroZoneTimerSec >= 10 || stalledFinale)
          ) {
            const remaining = Array.from(room.actors.values()).filter((a) => a.alive);
            if (remaining.length > 0) {
              remaining.sort(
                (a, b) =>
                  ((b.knocked ? 0 : 1000) +
                    (Number.isFinite(b.hp) ? b.hp : 0) * 2 +
                    b.kills * 120 -
                    Math.hypot(b.x - room.zoneX, b.z - room.zoneZ)) -
                  ((a.knocked ? 0 : 1000) +
                    (Number.isFinite(a.hp) ? a.hp : 0) * 2 +
                    a.kills * 120 -
                    Math.hypot(a.x - room.zoneX, a.z - room.zoneZ))
              );
              const winTeamId = remaining[0].teamId;
              for (const loser of remaining) {
                if (loser.teamId !== winTeamId) {
                  eliminateActor(room, 'zone', loser, 'Final Sudden-Death Storm');
                }
              }
            }
            checkTeamVictory(room);
          } else if (room.phase === 'active') {
            checkTeamVictory(room);
          }
        }
      }

      room.snapshotSeq += 1;
      for (const tower of room.recallTowers.values()) {
        if (!tower.ready && tower.cooldownSec > 0) {
          tower.cooldownSec = Math.max(0, tower.cooldownSec - dt);
          if (tower.cooldownSec <= 0) {
            tower.ready = true;
          }
        }
      }
      if (now - room.lastWeatherRefreshMs > 90_000) {
        room.lastWeatherRefreshMs = now;
        void fetchLiveHimachalWeather(room.weatherDistrict).then((w) => {
          room.weather = { ...w, isNight: false };
        });
      } else if (room.snapshotSeq % 10 === 0) {
        room.weather = { ...refreshWeatherClock(room.weather), isNight: false };
      }

      const aliveOnly = Array.from(room.actors.values()).filter((a) => a.alive);
      const deadTeammates = Array.from(room.actors.values())
        .filter((a) => !a.alive && !a.isBot && a.recallable)
        .map((a) => ({ id: a.id, name: a.name, teamId: a.teamId, recallable: Boolean(a.recallable) }));
      const playersInPlane = aliveOnly.filter((a) => a.inPlane).length;
      const recallWindowOpen =
        !room.modeVariant.startsWith('tdm_') &&
        room.zoneStage <= RECALL_CLOSE_ZONE_STAGE &&
        room.elapsedSec < RECALL_CLOSE_SEC;
      const snapshot: RoomSnapshot = {
        roomId: room.id,
        mapName: 'Himachal Pradesh',
        mode: room.mode,
        modeVariant: room.modeVariant,
        tdmBlueScore: room.tdmBlueScore,
        tdmRedScore: room.tdmRedScore,
        matchTierName: room.matchTierName,
        targetLevel: room.targetLevel,
        matchPhase: room.matchPhase,
        phaseCountdownSec: Math.round(room.phaseTimerSec * 100) / 100,
        phaseEndsAtMs: room.phaseEndsAtMs,
        syncWaitingForParty: room.syncHoldUntilMs > now,
        recallWindowOpen,
        recallTowers: Array.from(room.recallTowers.values()).map((t) => ({
          ...t,
          cooldownSec: Math.ceil(t.cooldownSec),
        })),
        deadTeammates,
        planeProgress: Math.round(room.planeProgress * 100000) / 100000,
        planeDistanceM: Math.round(room.planeProgress * PLANE_FLIGHT_METERS),
        planeStartX: room.planeStartX,
        planeStartZ: room.planeStartZ,
        planeEndX: room.planeEndX,
        planeEndZ: room.planeEndZ,
        planeX: Math.round(room.planeX * 100) / 100,
        planeY: room.planeY,
        planeZ: Math.round(room.planeZ * 100) / 100,
        planeYaw: room.planeYaw,
        playersInPlane,
        jumpLeaderIds: Object.fromEntries(room.jumpLeaders),
        phase: room.phase,
        aliveCount: aliveOnly.length,
        totalCount: room.actors.size,
        zoneStage: room.zoneStage,
        zoneX: room.zoneX,
        zoneZ: room.zoneZ,
        zoneRadius: room.zoneRadius,
        nextZoneX: room.nextZoneX,
        nextZoneZ: room.nextZoneZ,
        nextZoneRadius: room.nextZoneRadius,
        airdrops: Array.from(room.airdrops.values()).map((d) => ({
          ...d,
          y: Math.round(d.y * 10) / 10,
        })),
        redZone: {
          ...room.redZone,
          countdownSec: Math.ceil(room.redZone.countdownSec),
          timerSec: Math.ceil(room.redZone.timerSec),
        },
        elapsedSec: Math.floor(room.elapsedSec),
        remainingSec: Math.max(0, MATCH_DURATION_SEC - Math.floor(room.elapsedSec)),
        actors: aliveOnly.map((a) => ({
          id: a.id,
          teamId: a.teamId,
          name: a.name,
          district: a.district,
          skinId: a.skinId,
          equippedSkins: a.equippedSkins,
          level: a.level,
          creatureId: a.creatureId,
          isBot: a.isBot,
          x: Math.round(a.x * 10) / 10,
          y: Math.round(a.y * 10) / 10,
          z: Math.round(a.z * 10) / 10,
          yaw: Math.round(a.yaw * 100) / 100,
          hp: Math.round(a.hp),
          armor: Math.round(a.armor),
          vestLevel: a.vestLevel ?? 0,
          helmetLevel: a.helmetLevel ?? 0,
          helmetHp: Math.round(a.helmetHp ?? 0),
          alive: a.alive,
          knocked: a.knocked,
          bleedHp: Math.round(a.bleedHp),
          freefalling: Boolean(a.freefalling),
          parachuting: a.parachuting,
          inPlane: a.inPlane,
          posture: a.posture,
          inVehicleId: a.inVehicleId,
          weapon: a.weapon,
          peekLean: Math.round(a.peekLean * 100) / 100,
          activeEmote: a.activeEmote ?? null,
          kills: a.kills,
          damageDealt: Math.round(a.damageDealt),
          recallable: Boolean(a.recallable),
          timesRecalled: a.timesRecalled ?? 0,
        })),
        vehicles: Array.from(room.vehicles.values()),
        doors: room.doorsDirty || room.snapshotSeq % 20 === 1 ? Array.from(room.doors.values()) : [],
        weather: { ...room.weather, isNight: false },
        winnerId: room.winnerId,
        winnerName: room.winnerName,
        mvpName: room.mvpName,
        mvpKills: room.mvpKills,
        mvpDamage: room.mvpDamage,
        winningTeam: room.winningTeam,
        medals: room.medals,
      };
      room.doorsDirty = false;

      broadcast(room, { type: 'snapshot', snapshot });

      if (room.phase === 'ended' && now - room.createdAt > 30000 && !aliveOnly.some((a) => !a.isBot)) {
        rooms.delete(roomId);
      }
      } catch (roomErr) {
        console.error('Room tick recovered:', roomId, roomErr);
        try {
          if (room.phase === 'active') checkTeamVictory(room);
        } catch {
          // ignore secondary error
        }
      }
    }
  }, 100);

  return {
    pushLobbyInvite,
    getActiveRooms: () => {
      const summaries: ActiveRoomSummary[] = [];
      for (const room of rooms.values()) {
        if (room.phase !== 'active') continue;
        const actors = Array.from(room.actors.values());
        const connectedHumans = actors.filter(
          (a) => !a.isBot && a.ws && a.ws.readyState === WebSocket.OPEN
        );
        if (connectedHumans.length === 0) continue;
        summaries.push({
          roomId: room.id,
          mode: room.mode,
          modeVariant: room.modeVariant,
          matchPhase: room.matchPhase,
          humanCount: connectedHumans.length,
          aliveCount: actors.filter((a) => a.alive).length,
          tierName: room.matchTierName,
          hostName: connectedHumans[0]?.name ?? 'Squad Host',
        });
      }
      return summaries;
    },
  };
}
