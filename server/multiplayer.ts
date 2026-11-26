import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { surfaceHeightAt } from '../src/shared/terrainMath.ts';
import {
  ALL_WEAPON_IDS,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  HIMACHAL_DROP_ZONES,
  MATCH_MODES,
  WEAPON_SPECS,
  ZONE_SCHEDULE_10MIN,
  type DoorSyncState,
  type LootKind,
  type LootNodeState,
  type MatchModeId,
  type RemoteActorState,
  type RoomSnapshot,
  type VehicleState,
  type WeaponId,
} from '../src/shared/types.ts';
import {
  getUserById,
  recordMatchResult,
  sanitizeCreature,
  sanitizeDistrict,
  sanitizeName,
  sanitizeWeapon,
  verifySessionToken,
} from './store.ts';

interface ServerActor extends RemoteActorState {
  patrolTargetX: number;
  patrolTargetZ: number;
  fireCooldownMs: number;
  ws?: WebSocket;
  recordedResult?: boolean;
}

interface GameRoom {
  id: string;
  mode: MatchModeId;
  phase: 'active' | 'ended';
  createdAt: number;
  elapsedSec: number;
  zoneStage: 1 | 2 | 3 | 4;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  nextZoneRadius: number;
  actors: Map<string, ServerActor>;
  vehicles: Map<string, VehicleState>;
  loot: Map<string, LootNodeState>;
  doors: Map<string, DoorSyncState>;
  winnerId: string | null;
  winnerName: string | null;
  lastTickMs: number;
}

const TARGET_ROOM_POPULATION = 100;
const MATCH_DURATION_SEC = 600; // 10 minutes
const DOOR_COUNT = 18; // 6 zones * 3 enterable Pahadi houses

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

function createLootForRoom(): Map<string, LootNodeState> {
  const loot = new Map<string, LootNodeState>();
  const postDropPool: LootKind[] = [
    'akm47', 'm416lite', 'scarl', 'ump45', 'm249', 's12k', 'kar98k', 'awm',
    'bag1', 'bag2', 'bag3', 'scope4x', 'comp', 'extmag',
    'frag', 'smoke', 'medkit', 'armor', 'helmet', 'ammo',
  ];
  let idx = 0;
  for (const dz of HIMACHAL_DROP_ZONES) {
    // House indoor spots (matching landmarks.ts house offsets)
    const houseOffsets = [
      { dx: -25, dz: 17 },
      { dx: 25, dz: -19 },
      { dx: -19, dz: -25 },
    ];
    for (const hs of houseOffsets) {
      for (let j = 0; j < 2; j++) {
        const x = dz.x + hs.dx + (j === 0 ? -1.1 : 1.1);
        const z = dz.z + hs.dz + (j === 0 ? -0.9 : 0.9);
        const kind = postDropPool[(idx * 5 + j * 3) % postDropPool.length];
        const id = `loot_${idx++}`;
        loot.set(id, { id, kind, x, z, claimed: false });
      }
    }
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

function createVehiclesForRoom(): Map<string, VehicleState> {
  const vehicles = new Map<string, VehicleState>();
  const kinds: VehicleState['kind'][] = ['thar', 'uaz', 'buggy'];
  HIMACHAL_DROP_ZONES.forEach((dz, i) => {
    const x = dz.x + 26;
    const z = dz.z - 22;
    const y = surfaceHeightAt(x, z);
    const id = `veh_${i}`;
    vehicles.set(id, {
      id,
      kind: kinds[i % kinds.length],
      x,
      y,
      z,
      yaw: (i * 0.9) % (Math.PI * 2),
      driverId: null,
    });
  });
  return vehicles;
}

function createDoorsForRoom(): Map<string, DoorSyncState> {
  const doors = new Map<string, DoorSyncState>();
  for (let i = 0; i < DOOR_COUNT; i++) {
    const id = `door_${i}`;
    doors.set(id, { id, open: false });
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
  const radius = cfg.startRadius + (cfg.endRadius - cfg.startRadius) * progress;
  return {
    stage: cfg.stage,
    radius,
    nextRadius: cfg.endRadius,
    dpsOutside: cfg.dpsOutside,
  };
}

export function attachMultiplayerServer(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });
  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url ?? '').split('?')[0];
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });
  const rooms = new Map<string, GameRoom>();

  function getOrCreateRoom(rawRoomId: string, requestedMode: MatchModeId): GameRoom {
    const cleanId =
      rawRoomId.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 16) || 'HIMACHAL-1';
    const existing = rooms.get(cleanId);
    if (existing && existing.phase === 'active') {
      return existing;
    }

    const modeSpec = MATCH_MODES.find((m) => m.id === requestedMode) ?? MATCH_MODES[0];
    const centerDz = HIMACHAL_DROP_ZONES[Math.floor(Math.random() * HIMACHAL_DROP_ZONES.length)];
    const room: GameRoom = {
      id: cleanId,
      mode: modeSpec.id,
      phase: 'active',
      createdAt: Date.now(),
      elapsedSec: 0,
      zoneStage: 1,
      zoneX: centerDz.x * 0.35,
      zoneZ: centerDz.z * 0.35,
      zoneRadius: ZONE_SCHEDULE_10MIN[0].startRadius,
      nextZoneRadius: ZONE_SCHEDULE_10MIN[0].endRadius,
      actors: new Map(),
      vehicles: createVehiclesForRoom(),
      loot: createLootForRoom(),
      doors: createDoorsForRoom(),
      winnerId: null,
      winnerName: null,
      lastTickMs: Date.now(),
    };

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
      const baseAngle = ((teamSeed * 2.399) % (Math.PI * 2));
      const memberOffset = (i % 4) * 0.32;
      const angle = baseAngle + memberOffset;
      const dist = isPlayerTeammate ? 10 + i * 3 : 16 + (teamSeed % 6) * 12;
      const x = Math.max(-245, Math.min(245, dz.x + Math.cos(angle) * dist));
      const z = Math.max(-245, Math.min(245, dz.z + Math.sin(angle) * dist));
      const y = surfaceHeightAt(x, z);
      const id = `bot_${cleanId}_${i}`;
      const skin = COSMETIC_CATALOG[i % COSMETIC_CATALOG.length].id;
      const creature = CREATURE_CATALOG[i % CREATURE_CATALOG.length].id;
      const weapon = ALL_WEAPON_IDS[i % ALL_WEAPON_IDS.length];
      const callsign = isPlayerTeammate
        ? `Mate_${BOT_CALLSIGNS[i % BOT_CALLSIGNS.length].slice(0, 8)}`
        : `${BOT_CALLSIGNS[i % BOT_CALLSIGNS.length]}${Math.floor(i / BOT_CALLSIGNS.length) || ''}`;

      room.actors.set(id, {
        id,
        teamId,
        name: callsign,
        district: dz.id,
        skinId: skin,
        creatureId: creature,
        isBot: true,
        x,
        y,
        z,
        yaw: angle,
        hp: 100,
        armor: 25,
        alive: true,
        knocked: false,
        bleedHp: 100,
        parachuting: false,
        inVehicleId: null,
        weapon,
        peekLean: 0,
        kills: 0,
        patrolTargetX: dz.x + Math.cos(angle + 1.1) * 20,
        patrolTargetZ: dz.z + Math.sin(angle + 1.1) * 20,
        fireCooldownMs: 900 + (i % 15) * 240,
      });
    }

    rooms.set(cleanId, room);
    return room;
  }

  function broadcast(room: GameRoom, payload: unknown, excludeId?: string): void {
    const raw = JSON.stringify(payload);
    for (const actor of room.actors.values()) {
      if (!actor.isBot && actor.ws && actor.ws.readyState === WebSocket.OPEN && actor.id !== excludeId) {
        actor.ws.send(raw);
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
        actor.ws.send(raw);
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
    const aliveActors = Array.from(room.actors.values()).filter((a) => a.alive);
    const livingTeams = new Set(aliveActors.map((a) => a.teamId));
    if (livingTeams.size <= 1 && aliveActors.length > 0) {
      const winTeamId = aliveActors[0].teamId;
      room.phase = 'ended';
      const leadHuman = aliveActors.find((a) => !a.isBot) ?? aliveActors[0];
      room.winnerId = leadHuman.id;
      room.winnerName = leadHuman.name;
      for (const a of room.actors.values()) {
        if (!a.isBot && a.teamId === winTeamId) {
          finalizePlayer(a, true, 1);
        }
      }
    }
  }

  function eliminateActor(room: GameRoom, attackerId: string, target: ServerActor, weaponName: string): void {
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

    const aliveList = Array.from(room.actors.values()).filter((a) => a.alive);
    finalizePlayer(target, false, aliveList.length + 1);
    broadcast(room, {
      type: 'kill',
      id: `k_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      killer: attacker ? attacker.name : 'Blue Zone',
      victim: target.name,
      victimId: target.id,
      weapon: weaponName,
    });

    // BGMI squad wipe rule: if any squad now has 0 non-knocked standing members, all knocked members die together
    const standingInTeam = aliveList.some((a) => a.teamId === target.teamId && !a.knocked);
    if (!standingInTeam) {
      for (const mate of aliveList) {
        if (mate.teamId === target.teamId && mate.knocked) {
          mate.alive = false;
          mate.knocked = false;
          mate.hp = 0;
          finalizePlayer(mate, false, aliveList.length);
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
    weaponName: string
  ): void {
    if (!target.alive || room.phase !== 'active') return;

    if (target.knocked) {
      target.bleedHp = Math.max(0, target.bleedHp - Math.round(rawDamage));
      if (target.bleedHp <= 0) {
        eliminateActor(room, attackerId, target, weaponName);
      } else if (!target.isBot && target.ws && target.ws.readyState === WebSocket.OPEN) {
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
      }
      return;
    }

    let dmg = rawDamage;
    if (target.armor > 0) {
      const absorbed = Math.min(target.armor, dmg * 0.45);
      target.armor = Math.max(0, target.armor - absorbed);
      dmg -= absorbed * 0.7;
    }
    target.hp = Math.max(0, target.hp - Math.round(dmg));

    if (target.hp <= 0) {
      // Check if an un-knocked teammate is alive to allow BGMI Knockdown
      const hasStandingTeammate = Array.from(room.actors.values()).some(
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

      eliminateActor(room, attackerId, target, weaponName);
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

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString('utf8')) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'join') {
        const token = typeof msg.token === 'string' ? msg.token : '';
        const uid = verifySessionToken(token);
        const user = uid ? getUserById(uid) : null;
        const roomId = typeof msg.roomId === 'string' ? msg.roomId : 'HIMACHAL-1';
        const requestedMode = sanitizeMode(msg.mode);
        const dropId = sanitizeDistrict(msg.dropZone);
        const dropZone = HIMACHAL_DROP_ZONES.find((d) => d.id === dropId) ?? HIMACHAL_DROP_ZONES[0];

        const room = getOrCreateRoom(roomId, requestedMode);
        currentRoom = room;
        const actorId = user ? user.id : `anon_${Math.random().toString(36).slice(2, 10)}`;
        currentActorId = actorId;

        const modeSpec = MATCH_MODES.find((m) => m.id === room.mode) ?? MATCH_MODES[0];

        // Assign player to 'team_player' if open slot exists, else create a squad
        const playerTeamMembers = Array.from(room.actors.values()).filter(
          (a) => !a.isBot && a.teamId === 'team_player' && a.alive
        );
        let assignedTeamId = 'team_player';
        if (playerTeamMembers.length >= modeSpec.playerTeamSize) {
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

        // Keep total actors <= 100
        if (room.actors.size >= TARGET_ROOM_POPULATION) {
          for (const [bId, bActor] of room.actors.entries()) {
            if (bActor.isBot && bActor.teamId !== assignedTeamId) {
              room.actors.delete(bId);
              break;
            }
          }
        }

        const spawnOffsetAngle = Math.random() * Math.PI * 2;
        const sx = dropZone.x + Math.cos(spawnOffsetAngle) * 14;
        const sz = dropZone.z + Math.sin(spawnOffsetAngle) * 14;
        const sy = surfaceHeightAt(sx, sz) + 48;

        const actor: ServerActor = {
          id: actorId,
          teamId: assignedTeamId,
          name: user ? user.name : sanitizeName(msg.name),
          district: user ? user.district : dropId,
          skinId: typeof msg.skinId === 'string' ? msg.skinId : user?.equippedSkin ?? 'default',
          creatureId: sanitizeCreature(msg.creatureId ?? user?.creatureId),
          isBot: false,
          x: sx,
          y: sy,
          z: sz,
          yaw: 0,
          hp: 100,
          armor: 30,
          alive: true,
          knocked: false,
          bleedHp: 100,
          parachuting: true,
          inVehicleId: null,
          weapon: sanitizeWeapon(msg.weapon ?? user?.preferredWeapon),
          peekLean: 0,
          kills: 0,
          patrolTargetX: sx,
          patrolTargetZ: sz,
          fireCooldownMs: 0,
          ws,
        };
        room.actors.set(actorId, actor);

        // Move AI teammates to player's chosen drop zone so squad drops together
        for (const mate of room.actors.values()) {
          if (mate.isBot && mate.teamId === assignedTeamId) {
            const ang = Math.random() * Math.PI * 2;
            mate.x = dropZone.x + Math.cos(ang) * 10;
            mate.z = dropZone.z + Math.sin(ang) * 10;
            mate.y = surfaceHeightAt(mate.x, mate.z);
          }
        }

        ws.send(
          JSON.stringify({
            type: 'joined',
            actorId,
            teamId: assignedTeamId,
            mode: room.mode,
            roomId: room.id,
            spawn: { x: sx, y: sy, z: sz },
            loot: Array.from(room.loot.values()),
            vehicles: Array.from(room.vehicles.values()),
            doors: Array.from(room.doors.values()),
          })
        );
        return;
      }

      if (!currentRoom || !currentActorId) return;
      const actor = currentRoom.actors.get(currentActorId);
      if (!actor) return;

      if (msg.type === 'state' && actor.alive) {
        if (typeof msg.x === 'number' && Number.isFinite(msg.x)) {
          actor.x = Math.max(-285, Math.min(285, msg.x));
        }
        if (typeof msg.y === 'number' && Number.isFinite(msg.y)) {
          actor.y = Math.max(-5, Math.min(200, msg.y));
        }
        if (typeof msg.z === 'number' && Number.isFinite(msg.z)) {
          actor.z = Math.max(-285, Math.min(285, msg.z));
        }
        if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) {
          actor.yaw = msg.yaw;
        }
        if (typeof msg.peekLean === 'number' && Number.isFinite(msg.peekLean)) {
          actor.peekLean = Math.max(-1, Math.min(1, msg.peekLean));
        }
        if (typeof msg.parachuting === 'boolean') {
          actor.parachuting = msg.parachuting;
        }
        if (typeof msg.weapon === 'string' && msg.weapon in WEAPON_SPECS) {
          actor.weapon = msg.weapon as WeaponId;
        }
        if (typeof msg.hp === 'number' && Number.isFinite(msg.hp) && !actor.knocked) {
          actor.hp = Math.max(0, Math.min(100, Math.round(msg.hp)));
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
              veh.x = actor.x;
              veh.y = actor.y;
              veh.z = actor.z;
              veh.yaw = actor.yaw;
              actor.inVehicleId = nextVid;
            }
          } else {
            actor.inVehicleId = null;
          }
        }
      } else if (msg.type === 'fire' && actor.alive && !actor.knocked) {
        broadcast(
          currentRoom,
          {
            type: 'tracer',
            fromId: actor.id,
            ox: actor.x,
            oy: actor.y + 1.45,
            oz: actor.z,
            dx: typeof msg.dx === 'number' ? msg.dx : 0,
            dy: typeof msg.dy === 'number' ? msg.dy : 0,
            dz: typeof msg.dz === 'number' ? msg.dz : -1,
            weapon: actor.weapon,
          },
          actor.id
        );
      } else if (msg.type === 'hit' && actor.alive && !actor.knocked) {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const target = currentRoom.actors.get(targetId);
        if (target && target.alive && target.id !== actor.id && target.teamId !== actor.teamId) {
          const dist = Math.hypot(target.x - actor.x, target.z - actor.z);
          const spec = WEAPON_SPECS[actor.weapon];
          if (dist <= spec.range + 25) {
            const isHead = msg.headshot === true;
            applyDamage(
              currentRoom,
              actor.id,
              target,
              isHead ? spec.damage * 1.75 : spec.damage,
              spec.name
            );
          }
        }
      } else if (msg.type === 'grenade:hit' && actor.alive && !actor.knocked) {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const dmg = typeof msg.damage === 'number' ? Math.max(0, Math.min(95, msg.damage)) : 0;
        const target = currentRoom.actors.get(targetId);
        if (target && target.alive && target.teamId !== actor.teamId && dmg > 0) {
          applyDamage(currentRoom, actor.id, target, dmg, 'Frag Grenade');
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
          broadcast(currentRoom, { type: 'door:updated', doorId, open: door.open }, actor.id);
        }
      } else if (msg.type === 'loot:claim' && actor.alive) {
        const lootId = typeof msg.lootId === 'string' ? msg.lootId : '';
        const node = currentRoom.loot.get(lootId);
        if (node && !node.claimed) {
          node.claimed = true;
          if (node.kind === 'armor') actor.armor = Math.min(100, actor.armor + 50);
          if (node.kind === 'helmet') actor.armor = Math.min(100, actor.armor + 35);
          if (node.kind === 'medkit') actor.hp = Math.min(100, actor.hp + 45);
          broadcast(currentRoom, { type: 'loot:claimed', lootId, byId: actor.id });
        }
      } else if (msg.type === 'voice:pack' && actor.alive) {
        const channel = msg.channel === 'all' ? 'all' : 'team';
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
      } else if (msg.type === 'voice:audio' && actor.alive) {
        const channel = msg.channel === 'all' ? 'all' : 'team';
        const audioB64 = typeof msg.audioB64 === 'string' ? msg.audioB64 : '';
        const mimeType = typeof msg.mimeType === 'string' ? msg.mimeType.slice(0, 48) : 'audio/webm';
        if (!audioB64 || audioB64.length > 90000) return;
        const payload = {
          type: 'voice:audio',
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
      if (currentRoom && currentActorId) {
        const actor = currentRoom.actors.get(currentActorId);
        if (actor) {
          actor.ws = undefined;
          actor.alive = false;
          if (actor.inVehicleId) {
            const veh = currentRoom.vehicles.get(actor.inVehicleId);
            if (veh && veh.driverId === actor.id) veh.driverId = null;
          }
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
      const dt = Math.min((now - room.lastTickMs) / 1000, 0.15);
      room.lastTickMs = now;

      if (room.phase === 'active') {
        room.elapsedSec += dt;
        const zone = computeZoneState(room.elapsedSec);
        room.zoneStage = zone.stage;
        room.zoneRadius = zone.radius;
        room.nextZoneRadius = zone.nextRadius;

        const actors = Array.from(room.actors.values());
        const aliveActors = actors.filter((a) => a.alive);

        for (const actor of aliveActors) {
          if (actor.knocked) {
            actor.bleedHp = Math.max(0, actor.bleedHp - 4.5 * dt);
            if (actor.bleedHp <= 0) {
              eliminateActor(room, 'bleed', actor, 'Bleedout');
              continue;
            }
          }

          const distFromZone = Math.hypot(actor.x - room.zoneX, actor.z - room.zoneZ);
          if (distFromZone > room.zoneRadius && !actor.parachuting) {
            if (Math.random() < dt) {
              applyDamage(room, 'zone', actor, Math.ceil(zone.dpsOutside), `Zone ${zone.stage}`);
              if (!actor.alive) continue;
            }
          }

          if (actor.isBot && !actor.knocked) {
            // Check if a teammate is knocked nearby -> move to revive!
            const knockedMate = aliveActors.find(
              (m) => m.id !== actor.id && m.teamId === actor.teamId && m.knocked
            );

            let nearestEnemy: ServerActor | null = null;
            let nearestDist = 72;
            for (let j = 0; j < aliveActors.length; j++) {
              const other = aliveActors[j];
              if (!other.alive || other.teamId === actor.teamId || other.parachuting) continue;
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
            } else if (distFromZone > room.zoneRadius * 0.85) {
              actor.patrolTargetX = room.zoneX + (Math.random() - 0.5) * 45;
              actor.patrolTargetZ = room.zoneZ + (Math.random() - 0.5) * 45;
            } else if (nearestEnemy && nearestDist > 20) {
              actor.patrolTargetX = nearestEnemy.x;
              actor.patrolTargetZ = nearestEnemy.z;
            } else if (actor.teamId === 'team_player') {
              // Follow near human squad lead
              const humanLead = aliveActors.find((h) => !h.isBot && h.teamId === 'team_player');
              if (humanLead && Math.hypot(humanLead.x - actor.x, humanLead.z - actor.z) > 16) {
                actor.patrolTargetX = humanLead.x + (Math.random() - 0.5) * 8;
                actor.patrolTargetZ = humanLead.z + (Math.random() - 0.5) * 8;
              }
            } else if (Math.hypot(actor.patrolTargetX - actor.x, actor.patrolTargetZ - actor.z) < 5) {
              actor.patrolTargetX = Math.max(-230, Math.min(230, actor.x + (Math.random() - 0.5) * 65));
              actor.patrolTargetZ = Math.max(-230, Math.min(230, actor.z + (Math.random() - 0.5) * 65));
            }

            const dx = actor.patrolTargetX - actor.x;
            const dz = actor.patrolTargetZ - actor.z;
            const len = Math.hypot(dx, dz) || 1;
            const speed = nearestEnemy ? 5.2 : 4.2;
            actor.x = Math.max(-255, Math.min(255, actor.x + (dx / len) * speed * dt));
            actor.z = Math.max(-255, Math.min(255, actor.z + (dz / len) * speed * dt));
            actor.y = surfaceHeightAt(actor.x, actor.z);

            if (nearestEnemy) {
              actor.yaw = Math.atan2(nearestEnemy.x - actor.x, nearestEnemy.z - actor.z);
              actor.fireCooldownMs -= dt * 1000;
              if (actor.fireCooldownMs <= 0) {
                actor.fireCooldownMs = 950 + Math.random() * 850;
                if (!nearestEnemy.isBot) {
                  const aimLen = Math.hypot(
                    nearestEnemy.x - actor.x,
                    nearestEnemy.y - actor.y,
                    nearestEnemy.z - actor.z
                  ) || 1;
                  broadcast(room, {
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
                }
                if (Math.random() < (nearestEnemy.isBot ? 0.34 : 0.2)) {
                  applyDamage(room, actor.id, nearestEnemy, 8, WEAPON_SPECS[actor.weapon].name);
                }
              }
            } else {
              actor.yaw = Math.atan2(dx, dz);
            }
          }
        }
      }

      const aliveOnly = Array.from(room.actors.values()).filter((a) => a.alive);
      const snapshot: RoomSnapshot = {
        roomId: room.id,
        mode: room.mode,
        phase: room.phase,
        aliveCount: aliveOnly.length,
        totalCount: room.actors.size,
        zoneStage: room.zoneStage,
        zoneX: room.zoneX,
        zoneZ: room.zoneZ,
        zoneRadius: room.zoneRadius,
        nextZoneRadius: room.nextZoneRadius,
        elapsedSec: Math.floor(room.elapsedSec),
        remainingSec: Math.max(0, MATCH_DURATION_SEC - Math.floor(room.elapsedSec)),
        actors: aliveOnly.map((a) => ({
          id: a.id,
          teamId: a.teamId,
          name: a.name,
          district: a.district,
          skinId: a.skinId,
          creatureId: a.creatureId,
          isBot: a.isBot,
          x: Math.round(a.x * 10) / 10,
          y: Math.round(a.y * 10) / 10,
          z: Math.round(a.z * 10) / 10,
          yaw: Math.round(a.yaw * 100) / 100,
          hp: Math.round(a.hp),
          armor: Math.round(a.armor),
          alive: a.alive,
          knocked: a.knocked,
          bleedHp: Math.round(a.bleedHp),
          parachuting: a.parachuting,
          inVehicleId: a.inVehicleId,
          weapon: a.weapon,
          peekLean: Math.round(a.peekLean * 100) / 100,
          kills: a.kills,
        })),
        vehicles: Array.from(room.vehicles.values()),
        doors: Array.from(room.doors.values()),
        winnerId: room.winnerId,
        winnerName: room.winnerName,
      };

      broadcast(room, { type: 'snapshot', snapshot });

      if (room.phase === 'ended' && now - room.createdAt > 30000 && !aliveOnly.some((a) => !a.isBot)) {
        rooms.delete(roomId);
      }
    }
  }, 100);
}
