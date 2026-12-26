import {
  AIRSTRIP_CENTER_X,
  AIRSTRIP_ELEVATION,
  AIRSTRIP_END_Z,
  AIRSTRIP_PLANE_Z,
  BRIDGE_SPECS,
  groundHeightAt,
  isOnAirstripClearance,
  riverCenterXAtZ,
} from './terrainMath.ts';
import { HIMACHAL_DROP_ZONES, type IndoorSpot } from './types.ts';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  topY: number;
  kind?: 'wall' | 'door' | 'tree' | 'rock' | 'building';
  doorId?: string;
  isWindowSill?: boolean;
  isFoundation?: boolean;
  isClimbable?: boolean;
  // Exact Oriented Bounding Box (OBB) for rotated house walls, covers & doors
  cx?: number;
  cz?: number;
  cos?: number;
  sin?: number;
  halfW?: number;
  halfD?: number;
  // Shared climbable granite boulder heightfield parameters (1:1 with visual rock geometry)
  rockBaseY?: number;
  rockScale?: number;
  rockSeed?: number;
  rockVariant?: RockVariant;
}

export type RockVariant = 'main' | 'outcrop';

export interface RockOutcropPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  seed: number;
}

export interface WindowVaultTarget {
  entryX: number;
  entryZ: number;
  midExitX: number;
  midExitZ: number;
  sillY: number;
  crossX: number;
  crossY: number;
  crossZ: number;
}

export interface ClimbableWallTarget {
  entryX: number;
  entryZ: number;
  standX: number;
  standY: number;
  standZ: number;
  wallTopY: number;
}

export interface WalkableFloorPad {
  cx: number;
  cz: number;
  cos: number;
  sin: number;
  halfW: number;
  halfD: number;
  floorY: number;
}

export interface PahadiHouseSpec {
  hx: number;
  hy: number;
  hz: number;
  rotY: number;
  snowy: boolean;
  stories: 1 | 2;
  width: number;
  depth: number;
  floorH: number;
  doorLocalX: number;
  doorId: string;
  doorX: number;
  doorY: number;
  doorZ: number;
  doorColliderIndex: number;
}

export interface WarehouseSpec {
  wx: number;
  wy: number;
  wz: number;
  rotY: number;
  snowy: boolean;
  width: number;
  depth: number;
  height: number;
  frontDoorId: string;
  frontDoorX: number;
  frontDoorY: number;
  frontDoorZ: number;
  frontDoorColliderIndex: number;
  backDoorId: string;
  backDoorX: number;
  backDoorY: number;
  backDoorZ: number;
  backDoorColliderIndex: number;
}

export interface WatchtowerSpec {
  tx: number;
  ty: number;
  tz: number;
  rotY: number;
  snowy: boolean;
  size: number;
  deckHeight: number;
}

export interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotX: number;
  rotY: number;
  seed: number;
}

export interface RockPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  seed: number;
}

export const ROCK_BASE_RADIUS: Record<RockVariant, { rx: number; rz: number; maxH: number }> = {
  main: { rx: 1.98, rz: 1.72, maxH: 1.56 },
  outcrop: { rx: 1.24, rz: 1.08, maxH: 0.92 },
};

export function rockLobeFactor(ang: number, variant: RockVariant): number {
  if (variant === 'main') {
    return (
      1.0 +
      0.10 * Math.sin(ang * 2 + 0.55) +
      0.065 * Math.cos(ang * 3 - 0.85) +
      0.035 * Math.sin(ang * 5 + 1.35)
    );
  }
  return 1.0 + 0.11 * Math.sin(ang * 2 - 0.4) + 0.06 * Math.cos(ang * 3 + 1.1);
}

/**
 * Exact upper-surface height (in unit boulder local space, before multiplying by `scale`)
 * for radial fraction `u` in [0, 1]. Broad slightly-crowned plateau + climbable shoulder; 0 at equator `u >= 1`.
 */
export function rockTopHeightFromU(
  u: number,
  lx: number,
  lz: number,
  variant: RockVariant
): number {
  if (u >= 1) return 0;
  const maxH = ROCK_BASE_RADIUS[variant].maxH;
  const cu = u < 0 ? 0 : u;
  let profile: number;
  if (cu <= 0.52) {
    const t = cu / 0.52;
    profile = 1.0 - t * t * 0.16;
  } else {
    const t = (cu - 0.52) / 0.48;
    const baseSlope = Math.pow(1 - t, 0.82) * 0.84;
    const shelf = Math.sin(t * Math.PI * 2) * 0.04 * (1 - t);
    profile = Math.max(0, baseSlope + shelf);
  }
  const rimFade = 1 - cu * cu;
  const ripple =
    (Math.sin(lx * 1.45 + lz * 1.15) * Math.cos(lz * 1.35 - lx * 0.85) * 0.065 +
      Math.sin(lx * 2.9 - lz * 2.4) * 0.025) *
    rimFade;
  return Math.max(0, maxH * profile + ripple * maxH);
}

export function sampleRockSurfaceLocalY(
  lxUnit: number,
  lzUnit: number,
  variant: RockVariant
): number | null {
  const { rx, rz } = ROCK_BASE_RADIUS[variant];
  const ang = Math.atan2(lzUnit, lxUnit);
  const lobe = rockLobeFactor(ang, variant);
  const nx = lxUnit / (rx * lobe);
  const nz = lzUnit / (rz * lobe);
  const u = Math.hypot(nx, nz);
  if (u >= 1) return null;
  return rockTopHeightFromU(u, lxUnit, lzUnit, variant);
}

export function getRockOutcrops(rk: RockPlacement): [RockOutcropPlacement, RockOutcropPlacement] {
  const make = (k: 0 | 1): RockOutcropPlacement => {
    const ang = rk.rotY + k * 2.45 + (rk.seed % 7) * 0.25;
    const rad = rk.scale * (1.28 + k * 0.22);
    const ox = rk.x + Math.cos(ang) * rad;
    const oz = rk.z + Math.sin(ang) * rad;
    const oy = groundHeightAt(ox, oz) - 0.12;
    const oScale = rk.scale * (0.76 - k * 0.12);
    return { x: ox, y: oy, z: oz, scale: oScale, rotY: ang + 0.9, seed: rk.seed + k };
  };
  return [make(0), make(1)];
}

export interface AppleTreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  seed: number;
}

export interface AppleOrchardSpec {
  id: string;
  cx: number;
  cz: number;
  trees: AppleTreePlacement[];
}

export interface ConcreteBarricadePlacement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

export interface StoneWallPlacement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  width: number;
  height: number;
}

export interface WorldCollisionData {
  colliders: ColliderBox[];
  floorPads: WalkableFloorPad[];
  indoorSpots: IndoorSpot[];
  houses: PahadiHouseSpec[];
  warehouses: WarehouseSpec[];
  watchtowers: WatchtowerSpec[];
  orchards: AppleOrchardSpec[];
  trees: TreePlacement[];
  rocks: RockPlacement[];
  barricades: ConcreteBarricadePlacement[];
  compoundWalls: StoneWallPlacement[];
}

export const FUEL_STATIONS: ReadonlyArray<{ x: number; z: number }> = [
  { x: 186, z: -136 },
  { x: 70, z: -38 },
  { x: -158, z: 54 },
  { x: 24, z: 172 },
  { x: -28, z: -26 },
];

function pushCollider(
  colliders: ColliderBox[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  topY: number,
  kind: ColliderBox['kind'] = 'wall',
  doorId?: string,
  minY?: number,
  isClimbable?: boolean
): number {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    minY,
    topY,
    kind,
    doorId,
    isClimbable,
  });
  return colliders.length - 1;
}

function pushRotatedWallCollider(
  colliders: ColliderBox[],
  houseX: number,
  houseZ: number,
  rotY: number,
  localX: number,
  localZ: number,
  w: number,
  d: number,
  topY: number,
  kind: ColliderBox['kind'] = 'wall',
  doorId?: string,
  minY?: number,
  isWindowSill?: boolean,
  isFoundation?: boolean,
  isClimbable?: boolean
): { wx: number; wz: number; colliderIndex: number } {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const wx = houseX + localX * cos + localZ * sin;
  const wz = houseZ - localX * sin + localZ * cos;
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);
  const aw = w * absCos + d * absSin;
  const ad = w * absSin + d * absCos;
  colliders.push({
    minX: wx - aw / 2,
    maxX: wx + aw / 2,
    minZ: wz - ad / 2,
    maxZ: wz + ad / 2,
    minY,
    topY,
    kind,
    doorId,
    isWindowSill,
    isFoundation,
    isClimbable,
    cx: wx,
    cz: wz,
    cos,
    sin,
    halfW: w / 2,
    halfD: d / 2,
  });
  return { wx, wz, colliderIndex: colliders.length - 1 };
}

function pushRotatedFloorPad(
  floorPads: WalkableFloorPad[],
  originX: number,
  originZ: number,
  rotY: number,
  localX: number,
  localZ: number,
  w: number,
  d: number,
  floorY: number
): void {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const cx = originX + localX * cos + localZ * sin;
  const cz = originZ - localX * sin + localZ * cos;
  floorPads.push({
    cx,
    cz,
    cos,
    sin,
    halfW: w / 2,
    halfD: d / 2,
    floorY,
  });
}

function localToWorldXZ(
  ox: number,
  oz: number,
  rotY: number,
  lx: number,
  lz: number
): { x: number; z: number } {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return {
    x: ox + lx * cos + lz * sin,
    z: oz - lx * sin + lz * cos,
  };
}

/**
 * Adds a windowed wall segment along X (horizontal in local house coordinates) or Z (vertical).
 * Leaves an open rectangular window gap between [baseY + 1.05, baseY + 2.38] so players & bots
 * can see and shoot clearly through windows while sill blocks low hits.
 */
function pushWindowedWallX(
  colliders: ColliderBox[],
  hx: number,
  hz: number,
  rotY: number,
  centerX: number,
  localZ: number,
  totalW: number,
  wallT: number,
  winW: number,
  baseY: number,
  floorH: number,
  grounded: boolean
): void {
  const pillarW = (totalW - winW) / 2;
  const minWallY = grounded ? undefined : baseY - 0.35;
  const topY = baseY + floorH;
  if (pillarW > 0.2) {
    pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      centerX - winW / 2 - pillarW / 2,
      localZ,
      pillarW,
      wallT,
      topY,
      'wall',
      undefined,
      minWallY
    );
    pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      centerX + winW / 2 + pillarW / 2,
      localZ,
      pillarW,
      wallT,
      topY,
      'wall',
      undefined,
      minWallY
    );
  }
  // Sill (blocks walking & protects crouch/prone; vaultable window opening above)
  pushRotatedWallCollider(
    colliders,
    hx,
    hz,
    rotY,
    centerX,
    localZ,
    winW + 0.1,
    wallT,
    baseY + 1.05,
    'wall',
    undefined,
    minWallY,
    true
  );
  // Header above window
  pushRotatedWallCollider(
    colliders,
    hx,
    hz,
    rotY,
    centerX,
    localZ,
    winW + 0.1,
    wallT,
    topY,
    'wall',
    undefined,
    baseY + 2.38
  );
}

function pushWindowedWallZ(
  colliders: ColliderBox[],
  hx: number,
  hz: number,
  rotY: number,
  localX: number,
  centerZ: number,
  totalD: number,
  wallT: number,
  winD: number,
  baseY: number,
  floorH: number,
  grounded: boolean
): void {
  const pillarD = (totalD - winD) / 2;
  const minWallY = grounded ? undefined : baseY - 0.35;
  const topY = baseY + floorH;
  if (pillarD > 0.2) {
    pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      localX,
      centerZ - winD / 2 - pillarD / 2,
      wallT,
      pillarD,
      topY,
      'wall',
      undefined,
      minWallY
    );
    pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      localX,
      centerZ + winD / 2 + pillarD / 2,
      wallT,
      pillarD,
      topY,
      'wall',
      undefined,
      minWallY
    );
  }
  pushRotatedWallCollider(
    colliders,
    hx,
    hz,
    rotY,
    localX,
    centerZ,
    wallT,
    winD + 0.1,
    baseY + 1.05,
    'wall',
    undefined,
    minWallY,
    true
  );
  pushRotatedWallCollider(
    colliders,
    hx,
    hz,
    rotY,
    localX,
    centerZ,
    wallT,
    winD + 0.1,
    topY,
    'wall',
    undefined,
    baseY + 2.38
  );
}

const SPATIAL_CELL_SIZE = 16;
const SPATIAL_INV_CELL = 1 / SPATIAL_CELL_SIZE;
const SPATIAL_OFFSET = 32; // supports [-512, +512]
const SPATIAL_DIM = 64;
const SPATIAL_TOTAL = SPATIAL_DIM * SPATIAL_DIM;

function clampCell(v: number): number {
  const c = Math.floor(v * SPATIAL_INV_CELL) + SPATIAL_OFFSET;
  return c < 0 ? 0 : c >= SPATIAL_DIM ? SPATIAL_DIM - 1 : c;
}

interface FloorPadGrid {
  length: number;
  buckets: Array<number[] | undefined>;
}

const floorPadGridCache = new WeakMap<WalkableFloorPad[], FloorPadGrid>();

function getFloorPadGrid(pads: WalkableFloorPad[]): FloorPadGrid {
  const existing = floorPadGridCache.get(pads);
  if (existing && existing.length === pads.length) return existing;
  const buckets: Array<number[] | undefined> = new Array(SPATIAL_TOTAL);
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    const absCos = Math.abs(p.cos);
    const absSin = Math.abs(p.sin);
    const ex = p.halfW * absCos + p.halfD * absSin + 0.05;
    const ez = p.halfW * absSin + p.halfD * absCos + 0.05;
    const minCx = clampCell(p.cx - ex);
    const maxCx = clampCell(p.cx + ex);
    const minCz = clampCell(p.cz - ez);
    const maxCz = clampCell(p.cz + ez);
    for (let cz = minCz; cz <= maxCz; cz++) {
      const row = cz * SPATIAL_DIM;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = row + cx;
        let bucket = buckets[key];
        if (!bucket) {
          bucket = [];
          buckets[key] = bucket;
        }
        bucket.push(i);
      }
    }
  }
  const grid: FloorPadGrid = { length: pads.length, buckets };
  floorPadGridCache.set(pads, grid);
  return grid;
}

export function getFloorPadHeightAt(
  x: number,
  z: number,
  pads: WalkableFloorPad[],
  currentY?: number
): number | null {
  if (pads.length === 0) return null;
  const grid = getFloorPadGrid(pads);
  const bucket = grid.buckets[clampCell(z) * SPATIAL_DIM + clampCell(x)];
  if (!bucket) return null;
  let maxFloor: number | null = null;
  for (let bi = 0; bi < bucket.length; bi++) {
    const p = pads[bucket[bi]];
    // Multi-story support: ignore upper floors/decks above normal step-up height
    if (currentY !== undefined && p.floorY > currentY + 0.62) continue;
    const dx = x - p.cx;
    const dz = z - p.cz;
    const span = p.halfW + p.halfD;
    if (dx > span || dx < -span || dz > span || dz < -span) continue;
    const lx = dx * p.cos - dz * p.sin;
    const lz = dx * p.sin + dz * p.cos;
    if (lx <= p.halfW && lx >= -p.halfW && lz <= p.halfD && lz >= -p.halfD) {
      if (maxFloor === null || p.floorY > maxFloor) {
        maxFloor = p.floorY;
      }
    }
  }
  return maxFloor;
}

export function buildWorldCollisionData(): WorldCollisionData {
  const colliders: ColliderBox[] = [];
  const floorPads: WalkableFloorPad[] = [];
  const indoorSpots: IndoorSpot[] = [];
  const houses: PahadiHouseSpec[] = [];
  const warehouses: WarehouseSpec[] = [];
  const watchtowers: WatchtowerSpec[] = [];
  const trees: TreePlacement[] = [];
  const rocks: RockPlacement[] = [];

  // 1. Shimla Plaza & Church Buildings (168, -152)
  {
    const sx = 168;
    const sz = -152;
    const sy = groundHeightAt(sx, sz);
    floorPads.push({
      cx: sx,
      cz: sz,
      cos: 1,
      sin: 0,
      halfW: 24,
      halfD: 19,
      floorY: sy + 0.91,
    });
    for (let i = -1; i <= 1; i += 2) {
      pushCollider(colliders, sx + i * 16, sz + 6, 10.1, 7.6, sy + 7.5, 'building', undefined, sy - 10);
    }
    pushCollider(colliders, sx, sz - 3, 10.8, 18.8, sy + 11, 'building', undefined, sy - 10);
    pushCollider(colliders, sx, sz + 7.2, 6.4, 6.4, sy + 18, 'building', undefined, sy - 10);
    pushCollider(colliders, sx - 16, sz - 10, 8.6, 7.6, sy + 5.2, 'building', undefined, sy - 10);
    // Shimla Alpine Hangar (open-through steel bays at +15.5, -10.5)
    for (const px of [sx + 10.6, sx + 20.4]) {
      for (const pz of [sz - 15.2, sz - 5.8]) {
        pushCollider(colliders, px, pz, 0.85, 0.85, sy + 7.2, 'wall', undefined, sy - 10);
      }
    }
    pushCollider(colliders, sx + 15.5, sz - 10.5, 3.4, 1.45, sy + 2.35, 'wall', undefined, sy - 10, true);
  }

  // 2. Manali Temple & Pylon (-172, -168)
  {
    const mx = -172;
    const mz = -168;
    const my = groundHeightAt(mx, mz);
    pushCollider(colliders, mx, mz, 13.6, 13.6, my + 8.5, 'building', undefined, my - 10);
    pushCollider(colliders, mx - 20, mz - 12, 3.0, 3.0, my + 18, 'building', undefined, my - 10);
  }

  // 3. Kangra Ancient Stone Fort & TDM Courtyard Crates (-176, +36)
  {
    const kx = -176;
    const kz = 36;
    const ky = groundHeightAt(kx, kz);
    const wallSpecs = [
      { x: 0, z: -15, w: 30, d: 3.4, h: 7.5 },
      { x: -10, z: 15, w: 10, d: 3.4, h: 7.5 },
      { x: 10, z: 15, w: 10, d: 3.4, h: 7.5 },
      { x: -15, z: 0, w: 3.4, d: 30, h: 7.5 },
      { x: 15, z: 0, w: 3.4, d: 30, h: 7.5 },
    ];
    for (const ws of wallSpecs) {
      pushCollider(colliders, kx + ws.x, kz + ws.z, ws.w + 0.5, ws.d + 0.5, ky + ws.h, 'wall', undefined, ky - 10);
    }
    for (const cx of [-15, 15]) {
      for (const cz of [-15, 15]) {
        pushCollider(colliders, kx + cx, kz + cz, 7.0, 7.0, ky + 11.5, 'building', undefined, ky - 10);
      }
    }
    pushCollider(colliders, kx, kz - 2, 8.6, 8.6, ky + 9.5, 'building', undefined, ky - 10);
    const crateOffsets = [
      { x: -8.5, z: 6.5, h: 2.1 },
      { x: 8.5, z: 6.5, h: 2.1 },
      { x: -8.5, z: -9.5, h: 2.1 },
      { x: 8.5, z: -9.5, h: 2.1 },
    ];
    for (const co of crateOffsets) {
      pushCollider(colliders, kx + co.x, kz + co.z, 3.4, 2.4, ky + co.h + 0.08, 'wall', undefined, undefined, true);
    }
  }

  // 4. Sujanpur Tira Palace & Chaugan Cover Ring
  {
    const tx = 0;
    const tz = -68;
    const ty = groundHeightAt(tx, tz);
    pushCollider(colliders, tx, tz, 24.6, 12.6, ty + 6.5, 'building', undefined, ty - 10);

    const cy = groundHeightAt(0, -12);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bx = Math.cos(a) * 16;
      const bz = -12 + Math.sin(a) * 16;
      const rot = a + Math.PI / 2;
      pushRotatedWallCollider(colliders, bx, bz, rot, 0, 0, 4.55, 1.55, cy + 2.3, 'wall');
    }
  }

  // 5. Hamirpur Ridge Compound & Water Tower (+168, +48)
  {
    const hx = 168;
    const hz = 48;
    const hy = groundHeightAt(hx, hz);
    for (const off of [{ x: -11, z: -7 }, { x: 11, z: 7 }]) {
      pushCollider(colliders, hx + off.x, hz + off.z, 11.6, 8.1, hy + 5.8, 'building', undefined, hy - 10);
    }
    pushCollider(colliders, hx, hz - 10, 6.0, 6.0, hy + 15, 'building', undefined, hy - 10);
  }

  // 6. Una Steel Bridge + 2 Deodar Wooden Bridges Rails & Supply Containers
  {
    for (const br of BRIDGE_SPECS) {
      if (br.style === 'steel') {
        for (const side of [-4.6, 4.6]) {
          pushCollider(colliders, br.rx, br.z + side, 46, 0.75, 8.5, 'wall');
        }
      } else {
        for (const side of [-(br.halfD - 0.35), br.halfD - 0.35]) {
          pushCollider(colliders, br.rx, br.z + side, br.halfW * 2 - 4, 0.55, br.deckY + 1.25, 'wall', undefined, br.deckY - 0.4);
        }
      }
    }
    const ux = 6;
    const uz = 184;
    const uy = groundHeightAt(ux, uz);
    for (let i = 0; i < 3; i++) {
      const cx = ux + (i - 1) * 14;
      const cz = uz + (i % 2 === 0 ? -6 : 7);
      pushCollider(colliders, cx, cz, 8.8, 4.1, uy + 3.8, 'building');
    }
  }

  // Track occupied building footprints so no houses, warehouses, watchtowers, or landmarks ever overlap
  const occupiedFootprints: Array<{ x: number; z: number; r: number }> = [
    { x: 168, z: -152, r: 28 }, // Shimla Plaza & Church
    { x: -172, z: -168, r: 16 }, // Manali Temple
    { x: -192, z: -180, r: 6 }, // Manali Gondola Pylon
    { x: -176, z: 36, r: 24 }, // Kangra Fort
    { x: 0, z: -68, r: 18 }, // Sujanpur Tira Palace
    { x: 0, z: -12, r: 20 }, // Chaugan Warmup Ring & Arena
    { x: 168, z: 48, r: 20 }, // Hamirpur Compound
    ...BRIDGE_SPECS.map((br) => ({ x: br.rx, z: br.z, r: br.halfW + 3 })),
    { x: 6, z: 184, r: 20 }, // Una Containers Depot
  ];

  const orchards: AppleOrchardSpec[] = [];
  {
    const orchardCenters: Array<{ id: string; cx: number; cz: number }> = [
      { id: 'orchard_manali', cx: -162, cz: -122 },
      { id: 'orchard_mandi', cx: 88, cz: -24 },
      { id: 'orchard_shimla', cx: 132, cz: -108 },
    ];
    for (let oi = 0; oi < orchardCenters.length; oi++) {
      const oc = orchardCenters[oi];
      occupiedFootprints.push({ x: oc.cx, z: oc.cz, r: 17 });
      const orchardTrees: AppleTreePlacement[] = [];
      let seed = oi * 20;
      for (let row = -1; row <= 1; row++) {
        for (let col = -1; col <= 1; col++) {
          seed++;
          const tx = oc.cx + col * 8.0 + ((seed % 3) - 1) * 0.45;
          const tz = oc.cz + row * 8.0 + (((seed + 1) % 3) - 1) * 0.45;
          if (Math.abs(tx - riverCenterXAtZ(tz)) < 16) continue;
          const ty = groundHeightAt(tx, tz);
          const scale = 0.92 + (seed % 4) * 0.08;
          orchardTrees.push({
            x: tx,
            y: ty - 0.1,
            z: tz,
            scale,
            rotY: (seed * 1.17) % (Math.PI * 2),
            seed,
          });
          pushCollider(colliders, tx, tz, 1.15 * scale, 1.15 * scale, ty + 3.4 * scale, 'tree');
        }
      }
      // Wooden apple crate stack near south-east corner of each orchard for tactical cover
      const crateX = oc.cx + 4.0;
      const crateZ = oc.cz + 11.5;
      const crateY = groundHeightAt(crateX, crateZ);
      pushCollider(colliders, crateX, crateZ, 2.2, 1.5, crateY + 1.12, 'wall', undefined, undefined, true);
      orchards.push({ id: oc.id, cx: oc.cx, cz: oc.cz, trees: orchardTrees });
    }
  }

  // Fuel Stations (5 Road Hubs) - solid pillars & fuel pumps
  for (const fs of FUEL_STATIONS) {
    const fy = groundHeightAt(fs.x, fs.z);
    occupiedFootprints.push({ x: fs.x, z: fs.z, r: 7.5 });
    for (const px of [-3.1, 3.1]) {
      pushCollider(colliders, fs.x + px, fs.z, 0.55, 0.55, fy + 4.3, 'wall');
    }
    for (const px of [-1.4, 1.4]) {
      pushCollider(colliders, fs.x + px, fs.z, 0.9, 0.65, fy + 1.85, 'wall');
    }
  }

  // Walkable flat Himachal Mountain Airstrip Runway Pad
  pushRotatedFloorPad(
    floorPads,
    AIRSTRIP_CENTER_X,
    (AIRSTRIP_PLANE_Z - 16 + AIRSTRIP_END_Z) * 0.5,
    0,
    0,
    0,
    22,
    AIRSTRIP_END_Z - (AIRSTRIP_PLANE_Z - 16) + 8,
    AIRSTRIP_ELEVATION + 0.02
  );

  const isFootprintClear = (cx: number, cz: number, r: number): boolean => {
    if (Math.abs(cx) > 230 || Math.abs(cz) > 230) return false;
    if (isOnAirstripClearance(cx, cz, 24 + r, 14 + r)) return false;
    if (Math.abs(cx - riverCenterXAtZ(cz)) < r + 18.0) return false;
    for (const occ of occupiedFootprints) {
      if (Math.hypot(cx - occ.x, cz - occ.z) < r + occ.r + 3.5) {
        return false;
      }
    }
    return true;
  };

  const findClearPlacement = (
    anchorX: number,
    anchorZ: number,
    prefDx: number,
    prefDz: number,
    r: number
  ): { x: number; z: number } => {
    const px = anchorX + prefDx;
    const pz = anchorZ + prefDz;
    if (isFootprintClear(px, pz, r)) {
      return { x: px, z: pz };
    }
    const baseAngle = Math.atan2(prefDz, prefDx);
    const baseDist = Math.max(22, Math.hypot(prefDx, prefDz));
    let best: { x: number; z: number; score: number } | null = null;
    for (const rad of [baseDist, baseDist + 8, baseDist - 6, baseDist + 16, baseDist + 24]) {
      if (rad < 16) continue;
      for (let step = 0; step < 16; step++) {
        const ang = baseAngle + (step / 16) * Math.PI * 2;
        const cx = Math.round(anchorX + Math.cos(ang) * rad);
        const cz = Math.round(anchorZ + Math.sin(ang) * rad);
        if (!isFootprintClear(cx, cz, r)) continue;
        // Prefer flattest ground near preferred spot
        const cy = groundHeightAt(cx, cz);
        const slope =
          Math.abs(groundHeightAt(cx + 5, cz) - cy) +
          Math.abs(groundHeightAt(cx - 5, cz) - cy) +
          Math.abs(groundHeightAt(cx, cz + 5) - cy) +
          Math.abs(groundHeightAt(cx, cz - 5) - cy);
        const distPenalty = Math.hypot(cx - px, cz - pz) * 0.08;
        const score = slope + distPenalty;
        if (!best || score < best.score) {
          best = { x: cx, z: cz, score };
        }
      }
      if (best && best.score < 3.5) break;
    }
    return best ? { x: best.x, z: best.z } : { x: px, z: pz };
  };

  // 7. Multi-Story Double-Room Enterable Pahadi Houses with Stairs, Windows & Doors (all 13 districts)
  let doorSeq = 0;
  const wallT = 0.48;
  const colWallT = wallT + 0.36;
  const doorW = 2.1;
  const floorH = 3.8;

  for (const dz of HIMACHAL_DROP_ZONES) {
    const snowy =
      dz.id === 'Shimla' ||
      dz.id === 'Manali' ||
      dz.id === 'LahaulSpiti' ||
      dz.id === 'Kinnaur' ||
      dz.id === 'Chamba';
    const houseSpots: Array<{ dx: number; dz: number; rot: number; stories: 1 | 2 }> = [
      { dx: -27, dz: 19, rot: 0.38, stories: 2 },
      { dx: 27, dz: -21, rot: -0.68, stories: 2 },
      { dx: -21, dz: -27, rot: 1.32, stories: 1 },
    ];

    for (const s of houseSpots) {
      const stories = s.stories;
      const W = stories === 2 ? 10.4 : 9.4;
      const D = stories === 2 ? 8.4 : 7.2;
      const houseRadius = Math.hypot(W, D) * 0.5 + 1.5;
      const placed = findClearPlacement(dz.x, dz.z, s.dx, s.dz, houseRadius);
      const hx = placed.x;
      const hz = placed.z;
      occupiedFootprints.push({ x: hx, z: hz, r: houseRadius });

      const doorLocalX = -2.1;
      const rotY = s.rot;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);

      let maxCornerY = groundHeightAt(hx, hz);
      for (const cx of [-W / 2, 0, W / 2]) {
        for (const cz of [-D / 2, 0, D / 2]) {
          const wx = hx + cx * cosR + cz * sinR;
          const wz = hz - cx * sinR + cz * cosR;
          maxCornerY = Math.max(maxCornerY, groundHeightAt(wx, wz));
        }
      }
      const hy = maxCornerY;
      const y1 = hy + 0.36;
      const y2 = hy + 0.36 + floorH; // +4.16m for 2nd floor

      // Ground Floor Pad trimmed strictly inside walls (+ 6-step stone entry staircase so sloped front hills never block entry)
      pushRotatedFloorPad(floorPads, hx, hz, rotY, 0, 0, W - 0.14, D - 0.14, y1);
      pushRotatedFloorPad(floorPads, hx, hz, rotY, doorLocalX, D / 2 + 0.24, doorW + 0.65, 0.95, y1);
      pushRotatedWallCollider(
        colliders,
        hx,
        hz,
        rotY,
        doorLocalX,
        D / 2 + 0.24,
        doorW + 0.45,
        0.72,
        y1 - 0.02,
        'building',
        undefined,
        hy - 14
      );
      for (let st = 1; st <= 5; st++) {
        const stepZ = D / 2 + 0.25 + st * 0.60;
        const stepY = y1 - st * 0.32;
        const stepW = doorW + 0.70 + st * 0.14;
        pushRotatedFloorPad(floorPads, hx, hz, rotY, doorLocalX, stepZ, stepW, 0.86, stepY);
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          doorLocalX,
          stepZ,
          stepW - 0.18,
          0.66,
          stepY - 0.02,
          'building',
          undefined,
          hy - 14
        );
      }

      // Solid foundation plinth collider flush under 1F floor (strict tolerance prevents slipping under floor!)
      pushRotatedWallCollider(
        colliders,
        hx,
        hz,
        rotY,
        0,
        0,
        W - 0.16,
        D - 0.16,
        y1 - 0.02,
        'building',
        undefined,
        hy - 14,
        false,
        true
      );

      // 1F Exterior Walls with Real Windows!
      // Front wall (+Z): split around door at doorLocalX = -2.1 (door span: -3.15 .. -1.05)
      const leftFrontW = doorLocalX - doorW / 2 - (-W / 2);
      const rightFrontW = W / 2 - (doorLocalX + doorW / 2);
      if (leftFrontW > 0.25) {
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          -W / 2 + leftFrontW / 2 - 0.08,
          D / 2 - wallT / 2,
          leftFrontW + 0.28,
          colWallT,
          y1 + floorH,
          'wall'
        );
      }
      // Front-right wall segment gets a window overlooking the street!
      const rightFrontCenterX = doorLocalX + doorW / 2 + rightFrontW / 2;
      pushWindowedWallX(
        colliders,
        hx,
        hz,
        rotY,
        rightFrontCenterX,
        D / 2 - wallT / 2,
        rightFrontW + 0.24,
        colWallT,
        Math.min(2.3, rightFrontW - 1.1),
        y1,
        floorH,
        true
      );
      // Lintel above front door
      pushRotatedWallCollider(
        colliders,
        hx,
        hz,
        rotY,
        doorLocalX,
        D / 2 - wallT / 2,
        doorW + 0.2,
        colWallT,
        y1 + floorH,
        'wall',
        undefined,
        y1 + 2.85
      );

      // 1F Back wall (-Z): double windows (one in Left room, one in Right room)
      pushWindowedWallX(
        colliders,
        hx,
        hz,
        rotY,
        -W / 4,
        -D / 2 + wallT / 2,
        W / 2,
        colWallT,
        2.1,
        y1,
        floorH,
        true
      );
      pushWindowedWallX(
        colliders,
        hx,
        hz,
        rotY,
        W / 4,
        -D / 2 + wallT / 2,
        W / 2,
        colWallT,
        2.1,
        y1,
        floorH,
        true
      );

      // 1F Left & Right side walls with centered windows (slight +0.24 corner overlap so corners stay sealed)
      pushWindowedWallZ(
        colliders,
        hx,
        hz,
        rotY,
        -W / 2 + wallT / 2,
        0,
        D + 0.24,
        colWallT,
        2.3,
        y1,
        floorH,
        true
      );
      pushWindowedWallZ(
        colliders,
        hx,
        hz,
        rotY,
        W / 2 - wallT / 2,
        0,
        D + 0.24,
        colWallT,
        2.3,
        y1,
        floorH,
        true
      );

      // 1F Interior Double-Room Divider Wall along X = +0.2 with a 2.3m open archway in middle!
      const archHalf = 1.15;
      const divSegD = (D - wallT * 2) / 2 - archHalf;
      if (divSegD > 0.35) {
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          0.2,
          -D / 2 + wallT + divSegD / 2,
          0.48,
          divSegD,
          y1 + floorH,
          'wall'
        );
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          0.2,
          D / 2 - wallT - divSegD / 2,
          0.48,
          divSegD,
          y1 + floorH,
          'wall'
        );
      }

      // Front Hinged Door (grounded minY so sloped terrain can never duck under a closed door)
      const doorId = `door_${doorSeq++}`;
      const doorInfo = pushRotatedWallCollider(
        colliders,
        hx,
        hz,
        rotY,
        doorLocalX,
        D / 2 - wallT / 2,
        doorW + 0.16,
        0.56,
        y1 + 2.85,
        'door',
        doorId
      );

      // 1F Room 1 & Room 2 Indoor Spots
      const r1 = localToWorldXZ(hx, hz, rotY, -1.6, 1.4);
      const r2 = localToWorldXZ(hx, hz, rotY, W / 4 + 0.4, 0.0);
      indoorSpots.push({ x: r1.x, y: y1, z: r1.z, kind: 'house_1f' });
      indoorSpots.push({ x: r2.x, y: y1, z: r2.z, kind: 'house_1f' });

      if (stories === 2) {
        // Walkable Interior Staircase in back-left bay (localX = -3.45, width = 2.25)
        // Smooth entry pad + 12 steps ascending from z = +1.70 up to z = -2.35 (y2)
        const stairSteps = 12;
        const stairStartZ = 1.70;
        const stairEndZ = -2.35;
        const stepSpan = (stairStartZ - stairEndZ) / stairSteps;
        pushRotatedFloorPad(floorPads, hx, hz, rotY, -3.45, 1.90, 2.25, 0.85, y1 + 0.16);
        for (let st = 1; st <= stairSteps; st++) {
          const frac = st / stairSteps;
          const sz = stairStartZ - (st - 0.5) * stepSpan;
          const sy = y1 + frac * floorH;
          pushRotatedFloorPad(floorPads, hx, hz, rotY, -3.45, sz, 2.25, stepSpan + 0.48, sy);
        }

        // Solid 1F Under-Stair Bulkhead only beneath upper rear steps (z = -2.45..-1.65, topY = y1 + 1.95)
        // Climber reaches z = -1.07 already at py = y1 + 2.85, clearing topY - 0.30 with over 1.2m to spare
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          -3.45,
          -2.05,
          2.25,
          0.80,
          y1 + 1.95,
          'wall',
          undefined,
          y1 - 0.1
        );

        // 2nd Floor Walkable Slabs (aligned 1:1 with staircase opening [-4.62..-2.34, -2.05..+1.55])
        const slabStartX = -2.22;
        const rightHalfW = W / 2 - slabStartX;
        pushRotatedFloorPad(
          floorPads,
          hx,
          hz,
          rotY,
          slabStartX + rightHalfW / 2,
          0,
          rightHalfW,
          D - 0.15,
          y2
        );
        // Back-left top landing (x: -W/2 .. -2.22, z: -D/2 .. -2.05)
        pushRotatedFloorPad(floorPads, hx, hz, rotY, -3.70, -3.18, 3.10, 2.25, y2);
        // Front-left balcony landing (x: -W/2 .. -2.22, z: +1.55 .. +D/2)
        pushRotatedFloorPad(floorPads, hx, hz, rotY, -3.70, 2.88, 3.10, 2.65, y2);

        // 2F Stairwell Safety Guardrail along x = -2.22
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          -2.22,
          -0.25,
          0.24,
          3.6,
          y2 + 0.96,
          'wall',
          undefined,
          y2 - 0.1
        );

        // 2F Exterior Walls with Windows (minY = y2 - 0.25 so 1F is completely unobstructed!)
        pushWindowedWallX(
          colliders,
          hx,
          hz,
          rotY,
          -W / 4,
          D / 2 - wallT / 2,
          W / 2,
          colWallT,
          2.2,
          y2,
          floorH,
          false
        );
        pushWindowedWallX(
          colliders,
          hx,
          hz,
          rotY,
          W / 4,
          D / 2 - wallT / 2,
          W / 2,
          colWallT,
          2.2,
          y2,
          floorH,
          false
        );
        pushWindowedWallX(
          colliders,
          hx,
          hz,
          rotY,
          -W / 4,
          -D / 2 + wallT / 2,
          W / 2,
          colWallT,
          2.2,
          y2,
          floorH,
          false
        );
        pushWindowedWallX(
          colliders,
          hx,
          hz,
          rotY,
          W / 4,
          -D / 2 + wallT / 2,
          W / 2,
          colWallT,
          2.2,
          y2,
          floorH,
          false
        );
        pushWindowedWallZ(
          colliders,
          hx,
          hz,
          rotY,
          -W / 2 + wallT / 2,
          0,
          D,
          colWallT,
          2.4,
          y2,
          floorH,
          false
        );
        pushWindowedWallZ(
          colliders,
          hx,
          hz,
          rotY,
          W / 2 - wallT / 2,
          0,
          D,
          colWallT,
          2.4,
          y2,
          floorH,
          false
        );

        // 2F Interior Double-Room Divider Wall with open archway
        if (divSegD > 0.35) {
          pushRotatedWallCollider(
            colliders,
            hx,
            hz,
            rotY,
            0.2,
            -D / 2 + wallT + divSegD / 2,
            0.48,
            divSegD,
            y2 + floorH,
            'wall',
            undefined,
            y2 - 0.2
          );
          pushRotatedWallCollider(
            colliders,
            hx,
            hz,
            rotY,
            0.2,
            D / 2 - wallT - divSegD / 2,
            0.48,
            divSegD,
            y2 + floorH,
            'wall',
            undefined,
            y2 - 0.2
          );
        }

        // 2F Overhead Roof Slab
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          0,
          0,
          W + 0.9,
          D + 0.9,
          y2 + floorH + 2.8,
          'building',
          undefined,
          y2 + floorH + 0.15
        );

        const r2f = localToWorldXZ(hx, hz, rotY, 2.5, 0.4);
        const r2fB = localToWorldXZ(hx, hz, rotY, -1.2, -2.5);
        indoorSpots.push({ x: r2f.x, y: y2, z: r2f.z, kind: 'house_2f' });
        indoorSpots.push({ x: r2fB.x, y: y2, z: r2fB.z, kind: 'house_2f' });
      } else {
        // 1-Story Overhead Roof Slab
        pushRotatedWallCollider(
          colliders,
          hx,
          hz,
          rotY,
          0,
          0,
          W + 0.8,
          D + 0.8,
          y1 + floorH + 2.6,
          'building',
          undefined,
          y1 + floorH + 0.15
        );
      }

      houses.push({
        hx,
        hy,
        hz,
        rotY,
        snowy,
        stories,
        width: W,
        depth: D,
        floorH,
        doorLocalX,
        doorId,
        doorX: doorInfo.wx,
        doorY: y1 + 1.2,
        doorZ: doorInfo.wz,
        doorColliderIndex: doorInfo.colliderIndex,
      });
    }
  }

  // 8. Tactical Enterable Warehouses (6 Districts: Shimla, Manali, Kangra, Mandi, Sujanpur, Una)
  {
    const whPlacements: Array<{ wx: number; wz: number; rot: number; snowy: boolean }> = [
      { wx: 136, wz: -136, rot: 0.22, snowy: true },
      { wx: -166, wz: -138, rot: -0.42, snowy: true },
      { wx: -152, wz: 12, rot: 0.15, snowy: false },
      { wx: 76, wz: -38, rot: -0.35, snowy: false },
      { wx: 28, wz: -36, rot: 0.55, snowy: false },
      { wx: -20, wz: 162, rot: -0.2, snowy: false },
    ];
    const whW = 14.0;
    const whD = 9.6;
    const whH = 5.2;
    const whDoorW = 2.8;
    const whFrontSideW = (whW - whDoorW) / 2;
    const whRadius = Math.hypot(whW, whD) * 0.5 + 1.5;

    for (const wp of whPlacements) {
      const placedWh = findClearPlacement(wp.wx, wp.wz, 0, 0, whRadius);
      const wx = placedWh.x;
      const wz = placedWh.z;
      occupiedFootprints.push({ x: wx, z: wz, r: whRadius });

      let maxCornerY = groundHeightAt(wx, wz);
      for (const cx of [-whW / 2, 0, whW / 2]) {
        for (const cz of [-whD / 2, 0, whD / 2]) {
          const p = localToWorldXZ(wx, wz, wp.rot, cx, cz);
          maxCornerY = Math.max(maxCornerY, groundHeightAt(p.x, p.z));
        }
      }
      const wy = maxCornerY;
      const floorY = wy + 0.36;
      pushRotatedFloorPad(floorPads, wx, wz, wp.rot, 0, 0, whW - 0.14, whD - 0.14, floorY);

      // Front & Back 4-step stone entry stairs so sloped terrain never leaves a cliff at warehouse doors
      for (const zSign of [1, -1]) {
        pushRotatedFloorPad(floorPads, wx, wz, wp.rot, 0, zSign * (whD / 2 + 0.24), whDoorW + 0.65, 0.90, floorY);
        pushRotatedWallCollider(
          colliders,
          wx,
          wz,
          wp.rot,
          0,
          zSign * (whD / 2 + 0.24),
          whDoorW + 0.45,
          0.70,
          floorY - 0.02,
          'building',
          undefined,
          wy - 14
        );
        for (let st = 1; st <= 4; st++) {
          const stepZ = zSign * (whD / 2 + 0.25 + st * 0.58);
          const stepY = floorY - st * 0.32;
          const stepW = whDoorW + 0.70 + st * 0.14;
          pushRotatedFloorPad(floorPads, wx, wz, wp.rot, 0, stepZ, stepW, 0.84, stepY);
          pushRotatedWallCollider(
            colliders,
            wx,
            wz,
            wp.rot,
            0,
            stepZ,
            stepW - 0.18,
            0.64,
            stepY - 0.02,
            'building',
            undefined,
            wy - 14
          );
        }
      }

      // Solid foundation plinth flush beneath warehouse floor (strict tolerance)
      pushRotatedWallCollider(
        colliders,
        wx,
        wz,
        wp.rot,
        0,
        0,
        whW - 0.16,
        whD - 0.16,
        floorY - 0.02,
        'building',
        undefined,
        wy - 14,
        false,
        true
      );

      // Side walls with high window gaps
      pushWindowedWallZ(colliders, wx, wz, wp.rot, -whW / 2 + 0.25, 0, whD, 0.68, 3.0, floorY, whH, true);
      pushWindowedWallZ(colliders, wx, wz, wp.rot, whW / 2 - 0.25, 0, whD, 0.68, 3.0, floorY, whH, true);

      // Front & Back walls with 2.8m center doors
      for (const zSign of [1, -1]) {
        const zWall = zSign * (whD / 2 - 0.25);
        pushRotatedWallCollider(
          colliders,
          wx,
          wz,
          wp.rot,
          -whDoorW / 2 - whFrontSideW / 2,
          zWall,
          whFrontSideW,
          0.68,
          floorY + whH,
          'wall'
        );
        pushRotatedWallCollider(
          colliders,
          wx,
          wz,
          wp.rot,
          whDoorW / 2 + whFrontSideW / 2,
          zWall,
          whFrontSideW,
          0.68,
          floorY + whH,
          'wall'
        );
        pushRotatedWallCollider(
          colliders,
          wx,
          wz,
          wp.rot,
          0,
          zWall,
          whDoorW + 0.2,
          0.68,
          floorY + whH,
          'wall',
          undefined,
          floorY + 3.2
        );
      }

      // Walkable flat roof deck + ridge collider
      pushRotatedFloorPad(floorPads, wx, wz, wp.rot, 0, 0, whW + 0.6, whD + 0.6, floorY + whH + 0.42);
      pushRotatedWallCollider(
        colliders,
        wx,
        wz,
        wp.rot,
        0,
        0,
        whW + 0.9,
        whD + 0.9,
        floorY + whH + 0.40,
        'building',
        undefined,
        floorY + whH + 0.05
      );

      // Interior cover crates
      for (const cr of [
        { x: -3.8, z: -1.6 },
        { x: 3.8, z: 1.6 },
      ]) {
        pushRotatedWallCollider(colliders, wx, wz, wp.rot, cr.x, cr.z, 2.2, 1.6, floorY + 1.62, 'wall', undefined, floorY - 0.1, false, false, true);
      }

      const frontDoorId = `door_${doorSeq++}`;
      const fDoor = pushRotatedWallCollider(
        colliders,
        wx,
        wz,
        wp.rot,
        0,
        whD / 2 - 0.25,
        whDoorW + 0.16,
        0.58,
        floorY + 3.2,
        'door',
        frontDoorId
      );

      const backDoorId = `door_${doorSeq++}`;
      const bDoor = pushRotatedWallCollider(
        colliders,
        wx,
        wz,
        wp.rot,
        0,
        -whD / 2 + 0.25,
        whDoorW + 0.16,
        0.58,
        floorY + 3.2,
        'door',
        backDoorId
      );

      const s1 = localToWorldXZ(wx, wz, wp.rot, -2.4, 2.2);
      const s2 = localToWorldXZ(wx, wz, wp.rot, 2.4, -2.2);
      indoorSpots.push({ x: s1.x, y: floorY, z: s1.z, kind: 'warehouse' });
      indoorSpots.push({ x: s2.x, y: floorY, z: s2.z, kind: 'warehouse' });

      warehouses.push({
        wx,
        wy,
        wz,
        rotY: wp.rot,
        snowy: wp.snowy,
        width: whW,
        depth: whD,
        height: whH,
        frontDoorId,
        frontDoorX: fDoor.wx,
        frontDoorY: floorY + 1.4,
        frontDoorZ: fDoor.wz,
        frontDoorColliderIndex: fDoor.colliderIndex,
        backDoorId,
        backDoorX: bDoor.wx,
        backDoorY: floorY + 1.4,
        backDoorZ: bDoor.wz,
        backDoorColliderIndex: bDoor.colliderIndex,
      });
    }
  }

  // 9. Climbable Tactical Sniper Watchtowers ("Taweres") across 8 Himachal Strategic Points
  {
    const towerPlacements: Array<{ tx: number; tz: number; rot: number; snowy: boolean }> = [
      { tx: 142, tz: -178, rot: 0.4, snowy: true },
      { tx: -196, tz: -145, rot: -0.5, snowy: true },
      { tx: -150, tz: 62, rot: 0.2, snowy: false },
      { tx: -116, tz: -56, rot: 1.1, snowy: false },
      { tx: 26, tz: -28, rot: -0.7, snowy: false },
      { tx: 142, tz: 24, rot: 0.85, snowy: false },
      { tx: -48, tz: 92, rot: -0.35, snowy: false },
      { tx: 118, tz: 148, rot: 0.15, snowy: false },
    ];
    const tSize = 4.8;
    const deckHeight = 4.4;
    const wtRadius = Math.hypot(tSize + 3.2, tSize) * 0.5 + 1.2;

    for (const tp of towerPlacements) {
      const placedWt = findClearPlacement(tp.tx, tp.tz, 0, 0, wtRadius);
      const wtX = placedWt.x;
      const wtZ = placedWt.z;
      occupiedFootprints.push({ x: wtX, z: wtZ, r: wtRadius });
      const ty = groundHeightAt(wtX, wtZ);
      const deckY = ty + deckHeight;

      // Ground base pad & elevated sniper platform pad
      pushRotatedFloorPad(floorPads, wtX, wtZ, tp.rot, 0, 0, tSize + 0.4, tSize + 0.4, ty + 0.3);
      pushRotatedFloorPad(floorPads, wtX, wtZ, tp.rot, 0, 0, tSize, tSize, deckY);

      // Exterior walkable staircase ascending along +X side from z = +2.6 (ground) to z = -2.2 (deckY)
      const stairX = tSize / 2 + 1.15;
      const numSteps = 12;
      const zStart = 2.6;
      const zEnd = -2.0;
      const dzStep = (zStart - zEnd) / numSteps;
      for (let st = 1; st <= numSteps; st++) {
        const sy = ty + 0.3 + (st / numSteps) * (deckHeight - 0.3);
        const sz = zStart - (st - 0.5) * dzStep;
        pushRotatedFloorPad(floorPads, wtX, wtZ, tp.rot, stairX, sz, 1.9, dzStep + 0.45, sy);
      }
      // Top entry bridge from stair top onto tower deck (around x = +1.9, z = -1.6)
      pushRotatedFloorPad(floorPads, wtX, wtZ, tp.rot, tSize / 2 + 0.4, -1.5, 1.8, 1.9, deckY);

      // 4 Corner Support Pillars (grounded, thin so ground center is open)
      for (const px of [-tSize / 2 + 0.3, tSize / 2 - 0.3]) {
        for (const pz of [-tSize / 2 + 0.3, tSize / 2 - 0.3]) {
          pushRotatedWallCollider(colliders, wtX, wtZ, tp.rot, px, pz, 0.55, 0.55, deckY + 3.6, 'wall');
        }
      }

      // Waist-height sniper cover parapets on deck (1.05m tall above deckY)
      pushRotatedWallCollider(
        colliders,
        wtX,
        wtZ,
        tp.rot,
        0,
        -tSize / 2 + 0.2,
        tSize,
        0.38,
        deckY + 1.05,
        'wall',
        undefined,
        deckY - 0.15
      );
      pushRotatedWallCollider(
        colliders,
        wtX,
        wtZ,
        tp.rot,
        0,
        tSize / 2 - 0.2,
        tSize,
        0.38,
        deckY + 1.05,
        'wall',
        undefined,
        deckY - 0.15
      );
      pushRotatedWallCollider(
        colliders,
        wtX,
        wtZ,
        tp.rot,
        -tSize / 2 + 0.2,
        0,
        0.38,
        tSize,
        deckY + 1.05,
        'wall',
        undefined,
        deckY - 0.15
      );
      // Partial parapet on +X side leaving entry gap near z = -1.5
      pushRotatedWallCollider(
        colliders,
        wtX,
        wtZ,
        tp.rot,
        tSize / 2 - 0.2,
        1.1,
        0.38,
        2.5,
        deckY + 1.05,
        'wall',
        undefined,
        deckY - 0.15
      );

      // Watchtower Overhead Roof Canopy
      pushRotatedWallCollider(
        colliders,
        wtX,
        wtZ,
        tp.rot,
        0,
        0,
        tSize + 1.0,
        tSize + 1.0,
        deckY + 5.2,
        'building',
        undefined,
        deckY + 3.2
      );

      indoorSpots.push({ x: wtX, y: deckY, z: wtZ, kind: 'tower' });
      watchtowers.push({
        tx: wtX,
        ty,
        tz: wtZ,
        rotY: tp.rot,
        snowy: tp.snowy,
        size: tSize,
        deckHeight,
      });
    }
  }

  // 10. Fixed Deterministic 250 Deodar Pine Trees (1:1 parity across Lite, HD & Server)
  const TREE_TARGET = 250;
  let attempts = 0;
  while (trees.length < TREE_TARGET && attempts < 2200) {
    attempts++;
    const angle = attempts * 2.39996;
    const rad = 32 + ((attempts * 17) % 226);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;

    if (isOnAirstripClearance(tx, tz, 28, 18)) continue;
    if (Math.abs(tx - riverCenterXAtZ(tz)) < 18) continue;
    const nearTown = HIMACHAL_DROP_ZONES.some((d) => Math.hypot(tx - d.x, tz - d.z) < 35);
    if (nearTown) continue;
    if (getFloorPadHeightAt(tx, tz, floorPads) !== null) continue;

    const ty = groundHeightAt(tx, tz);
    if (ty < 1.5) continue;

    const sc = 0.88 + ((attempts * 37) % 32) / 100;
    trees.push({
      x: tx,
      y: ty - 0.15,
      z: tz,
      scale: sc,
      rotX: ((attempts % 5) - 2) * 0.015,
      rotY: (attempts * 1.1) % (Math.PI * 2),
      seed: attempts,
    });
    pushCollider(colliders, tx, tz, 1.55 * sc, 1.55 * sc, ty + 5.2 * sc, 'tree');
  }

  // 11. Fixed Deterministic 115 Sculpted Granite Boulders (1:1 parity across Lite, HD & Server)
  const ROCK_TARGET = 115;
  let rAttempt = 0;
  while (rocks.length < ROCK_TARGET && rAttempt < 750) {
    rAttempt++;
    const a = rAttempt * 1.618 * Math.PI * 2;
    const r = 24 + ((rAttempt * 29) % 228);
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    if (isOnAirstripClearance(rx, rz, 26, 16)) continue;
    const nearTown = HIMACHAL_DROP_ZONES.some((d) => Math.hypot(rx - d.x, rz - d.z) < 32);
    if (nearTown) continue;
    if (getFloorPadHeightAt(rx, rz, floorPads) !== null) continue;

    const ry = groundHeightAt(rx, rz);
    const sc = 0.75 + ((rAttempt * 19) % 65) / 100;
    const rk: RockPlacement = {
      x: rx,
      y: ry - 0.12,
      z: rz,
      scale: sc,
      rotY: rAttempt * 0.9,
      seed: rAttempt,
    };
    rocks.push(rk);

    const pushRockCollider = (
      px: number,
      py: number,
      pz: number,
      rScale: number,
      rotY: number,
      seed: number,
      variant: RockVariant
    ) => {
      const dims = ROCK_BASE_RADIUS[variant];
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const lobeMax = variant === 'main' ? 1.21 : 1.18;
      const hw = dims.rx * lobeMax * rScale;
      const hd = dims.rz * lobeMax * rScale;
      const aw = hw * Math.abs(cos) + hd * Math.abs(sin);
      const ad = hw * Math.abs(sin) + hd * Math.abs(cos);
      colliders.push({
        minX: px - aw,
        maxX: px + aw,
        minZ: pz - ad,
        maxZ: pz + ad,
        minY: py - 3.0,
        topY: py + dims.maxH * 1.12 * rScale,
        kind: 'rock',
        cx: px,
        cz: pz,
        cos,
        sin,
        halfW: hw,
        halfD: hd,
        rockBaseY: py,
        rockScale: rScale,
        rockSeed: seed,
        rockVariant: variant,
      });
    };

    pushRockCollider(rk.x, rk.y, rk.z, rk.scale, rk.rotY, rk.seed, 'main');
    const outcrops = getRockOutcrops(rk);
    for (let k = 0; k < outcrops.length; k++) {
      const oc = outcrops[k];
      pushRockCollider(oc.x, oc.y, oc.z, oc.scale, oc.rotY, oc.seed, 'outcrop');
    }
  }

  // 12. Tactical Concrete Jersey Barricades ("Barigat") along bridges, depots, fuel hubs & airstrip checkpoints
  const barricades: ConcreteBarricadePlacement[] = [];
  const barricadeSpecs: Array<{ x: number; z: number; rotY: number; scale?: number }> = [
    // Airstrip perimeter checkpoint gates (safely outside runway flight path)
    { x: AIRSTRIP_CENTER_X - 16.5, z: AIRSTRIP_PLANE_Z + 22, rotY: 0.15 },
    { x: AIRSTRIP_CENTER_X + 16.5, z: AIRSTRIP_PLANE_Z + 22, rotY: -0.15 },
    { x: AIRSTRIP_CENTER_X - 16.5, z: AIRSTRIP_PLANE_Z + 76, rotY: -0.1 },
    { x: AIRSTRIP_CENTER_X + 16.5, z: AIRSTRIP_PLANE_Z + 76, rotY: 0.1 },
    // Bridgehead tactical checkpoints
    ...BRIDGE_SPECS.flatMap((br) => [
      { x: br.rx - br.halfW - 4.5, z: br.z - 2.6, rotY: 0.25 },
      { x: br.rx + br.halfW + 4.5, z: br.z + 2.6, rotY: -0.25 },
    ]),
    // Fuel station approach roadblocks
    ...FUEL_STATIONS.flatMap((fs, idx) => [
      { x: fs.x - 5.8, z: fs.z + 4.8, rotY: 0.32 + idx * 0.1 },
      { x: fs.x + 5.8, z: fs.z - 4.8, rotY: -0.32 },
    ]),
    // District road cover chokepoints (Una, Mandi, Sujanpur, Hamirpur, Solan, Kangra)
    { x: 18, z: 162, rotY: 0.2 },
    { x: -14, z: 168, rotY: -0.18 },
    { x: 52, z: -26, rotY: 0.42 },
    { x: -24, z: -18, rotY: 0.08 },
    { x: 24, z: -18, rotY: -0.08 },
    { x: 152, z: 34, rotY: 0.5 },
    { x: 118, z: 136, rotY: -0.35 },
    { x: -132, z: -24, rotY: 0.28 },
    { x: -162, z: 14, rotY: 0.15 },
    { x: 150, z: -130, rotY: -0.25 },
  ];
  for (const bs of barricadeSpecs) {
    if (isOnAirstripClearance(bs.x, bs.z, 14.5, 4)) continue;
    if (getFloorPadHeightAt(bs.x, bs.z, floorPads) !== null) continue;
    const nearHouseDoor = houses.some((hs) => Math.hypot(bs.x - hs.doorX, bs.z - hs.doorZ) < 5.5);
    if (nearHouseDoor) continue;
    const sc = bs.scale ?? 1;
    const by = groundHeightAt(bs.x, bs.z);
    if (by < 0.8) continue;
    barricades.push({ x: bs.x, y: by, z: bs.z, rotY: bs.rotY, scale: sc });
    pushRotatedWallCollider(
      colliders,
      bs.x,
      bs.z,
      bs.rotY,
      0,
      0,
      3.4 * sc,
      0.86 * sc,
      by + 1.26 * sc,
      'wall',
      undefined,
      by - 0.3,
      false,
      false,
      true
    );
  }

  // 13. Weathered Stone/Concrete Compound Perimeter Cover Walls ("Bal")
  const compoundWalls: StoneWallPlacement[] = [];
  const wallSpecs: Array<{ x: number; z: number; rotY: number; width?: number; height?: number }> = [
    { x: 168, z: 32, rotY: 0, width: 5.2, height: 1.55 },
    { x: 184, z: 48, rotY: Math.PI / 2, width: 5.2, height: 1.55 },
    { x: 52, z: -64, rotY: 0.2, width: 5.0, height: 1.55 },
    { x: 66, z: -48, rotY: Math.PI / 2 + 0.15, width: 4.8, height: 1.55 },
    { x: -142, z: -58, rotY: -0.15, width: 5.2, height: 1.55 },
    { x: -158, z: -42, rotY: Math.PI / 2, width: 5.0, height: 1.55 },
    { x: -72, z: 88, rotY: 0.1, width: 5.0, height: 1.55 },
    { x: -88, z: 105, rotY: Math.PI / 2, width: 4.8, height: 1.55 },
    { x: 112, z: 142, rotY: -0.25, width: 5.0, height: 1.55 },
    { x: 128, z: 158, rotY: Math.PI / 2 - 0.1, width: 5.0, height: 1.55 },
    { x: 192, z: 150, rotY: 0.18, width: 5.0, height: 1.55 },
    { x: -190, z: -84, rotY: -0.12, width: 5.0, height: 1.55 },
    { x: 196, z: -34, rotY: 0.22, width: 5.0, height: 1.55 },
    { x: 18, z: -168, rotY: 0, width: 5.2, height: 1.55 },
    { x: -14, z: 4, rotY: 0.35, width: 4.8, height: 1.5 },
    { x: 14, z: 4, rotY: -0.35, width: 4.8, height: 1.5 },
  ];
  for (const ws of wallSpecs) {
    if (isOnAirstripClearance(ws.x, ws.z, 18, 8)) continue;
    if (getFloorPadHeightAt(ws.x, ws.z, floorPads) !== null) continue;
    const nearHouse = houses.some((hs) => Math.hypot(ws.x - hs.hx, ws.z - hs.hz) < 8.5);
    if (nearHouse) continue;
    const wy = groundHeightAt(ws.x, ws.z);
    if (wy < 1.0) continue;
    const width = ws.width ?? 5.0;
    const height = ws.height ?? 1.55;
    compoundWalls.push({ x: ws.x, y: wy, z: ws.z, rotY: ws.rotY, width, height });
    pushRotatedWallCollider(
      colliders,
      ws.x,
      ws.z,
      ws.rotY,
      0,
      0,
      width,
      0.66,
      wy + height,
      'wall',
      undefined,
      wy - 0.35,
      false,
      false,
      true
    );
  }

  return {
    colliders,
    floorPads,
    indoorSpots,
    houses,
    warehouses,
    watchtowers,
    orchards,
    trees,
    rocks,
    barricades,
    compoundWalls,
  };
}

interface ColliderSpatialGrid {
  length: number;
  buckets: Array<number[] | undefined>;
  sillBuckets: Array<number[] | undefined>;
  rockBuckets: Array<number[] | undefined>;
  climbBuckets: Array<number[] | undefined>;
  stamp: Int32Array;
  nextStamp: number;
}

const colliderGridCache = new WeakMap<ColliderBox[], ColliderSpatialGrid>();

function getColliderGrid(colliders: ColliderBox[]): ColliderSpatialGrid {
  const existing = colliderGridCache.get(colliders);
  if (existing && existing.length === colliders.length) return existing;
  const buckets: Array<number[] | undefined> = new Array(SPATIAL_TOTAL);
  const sillBuckets: Array<number[] | undefined> = new Array(SPATIAL_TOTAL);
  const rockBuckets: Array<number[] | undefined> = new Array(SPATIAL_TOTAL);
  const climbBuckets: Array<number[] | undefined> = new Array(SPATIAL_TOTAL);
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    const isSill = Boolean(b.isWindowSill);
    const isClimbableRock = b.kind === 'rock' && b.rockScale !== undefined;
    const isClimbWall = Boolean(b.isClimbable && !b.isWindowSill);
    const minCx = clampCell(b.minX - 0.1);
    const maxCx = clampCell(b.maxX + 0.1);
    const minCz = clampCell(b.minZ - 0.1);
    const maxCz = clampCell(b.maxZ + 0.1);
    for (let cz = minCz; cz <= maxCz; cz++) {
      const row = cz * SPATIAL_DIM;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = row + cx;
        let bucket = buckets[key];
        if (!bucket) {
          bucket = [];
          buckets[key] = bucket;
        }
        bucket.push(i);
        if (isSill) {
          let sb = sillBuckets[key];
          if (!sb) {
            sb = [];
            sillBuckets[key] = sb;
          }
          sb.push(i);
        }
        if (isClimbableRock) {
          let rb = rockBuckets[key];
          if (!rb) {
            rb = [];
            rockBuckets[key] = rb;
          }
          rb.push(i);
        }
      }
    }
    if (isClimbWall) {
      // Pad climbable wall buckets by 0.45m so edge-standing checks never miss a cell boundary
      const cMinX = clampCell(b.minX - 0.45);
      const cMaxX = clampCell(b.maxX + 0.45);
      const cMinZ = clampCell(b.minZ - 0.45);
      const cMaxZ = clampCell(b.maxZ + 0.45);
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const row = cz * SPATIAL_DIM;
        for (let cx = cMinX; cx <= cMaxX; cx++) {
          const key = row + cx;
          let cb = climbBuckets[key];
          if (!cb) {
            cb = [];
            climbBuckets[key] = cb;
          }
          cb.push(i);
        }
      }
    }
  }
  const grid: ColliderSpatialGrid = {
    length: colliders.length,
    buckets,
    sillBuckets,
    rockBuckets,
    climbBuckets,
    stamp: new Int32Array(colliders.length),
    nextStamp: 1,
  };
  colliderGridCache.set(colliders, grid);
  return grid;
}

export function getRockSurfaceHeightAt(
  colliders: ColliderBox[],
  x: number,
  z: number,
  currentY?: number
): number | null {
  if (colliders.length === 0) return null;
  const grid = getColliderGrid(colliders);
  const bucket = grid.rockBuckets[clampCell(z) * SPATIAL_DIM + clampCell(x)];
  if (!bucket) return null;
  let maxY: number | null = null;
  for (let bi = 0; bi < bucket.length; bi++) {
    const b = colliders[bucket[bi]];
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
    if (
      b.rockScale === undefined ||
      b.rockBaseY === undefined ||
      b.cx === undefined ||
      b.cz === undefined ||
      b.cos === undefined ||
      b.sin === undefined
    ) {
      continue;
    }
    const relX = x - b.cx;
    const relZ = z - b.cz;
    const invS = 1 / b.rockScale;
    const lxUnit = (relX * b.cos - relZ * b.sin) * invS;
    const lzUnit = (relX * b.sin + relZ * b.cos) * invS;
    const localH = sampleRockSurfaceLocalY(lxUnit, lzUnit, b.rockVariant ?? 'main');
    if (localH === null) continue;
    const surfY = b.rockBaseY + localH * b.rockScale;
    if (currentY !== undefined && surfY > currentY + 0.78) continue;
    if (maxY === null || surfY > maxY) {
      maxY = surfY;
    }
  }
  return maxY;
}

function allocStamp(grid: ColliderSpatialGrid): number {
  let s = grid.nextStamp + 1;
  if (s >= 0x7fffffff) {
    grid.stamp.fill(0);
    s = 1;
  }
  grid.nextStamp = s;
  return s;
}

export function resolveEntityCollisions(
  colliders: ColliderBox[],
  isDoorOpen: (doorId: string) => boolean,
  nx: number,
  nz: number,
  py: number,
  radius: number,
  ignoreWindowSills = false
): { x: number; z: number } {
  let rx = Math.max(-258, Math.min(258, nx));
  let rz = Math.max(-258, Math.min(258, nz));
  if (colliders.length === 0) return { x: rx, z: rz };

  const grid = getColliderGrid(colliders);
  const buckets = grid.buckets;
  const stamp = grid.stamp;
  const rSq = radius * radius;
  const pad = radius + 0.05;

  for (let pass = 0; pass < 6; pass++) {
    let adjusted = false;
    const minCx = clampCell(rx - pad);
    const maxCx = clampCell(rx + pad);
    const minCz = clampCell(rz - pad);
    const maxCz = clampCell(rz + pad);
    const multiCell = minCx !== maxCx || minCz !== maxCz;
    const tag = multiCell ? allocStamp(grid) : 0;

    for (let cz = minCz; cz <= maxCz; cz++) {
      const row = cz * SPATIAL_DIM;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = buckets[row + cx];
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const idx = bucket[bi];
          if (multiCell) {
            if (stamp[idx] === tag) continue;
            stamp[idx] = tag;
          }
          const b = colliders[idx];
          if (rx + radius < b.minX || rx - radius > b.maxX || rz + radius < b.minZ || rz - radius > b.maxZ) {
            continue;
          }
          if (b.kind === 'door' && b.doorId && isDoorOpen(b.doorId)) continue;
          if (ignoreWindowSills && b.isWindowSill && py >= b.topY - 0.18) continue;
          const entityHeight = ignoreWindowSills ? 0.96 : 1.72;
          if (b.minY !== undefined && py + entityHeight <= b.minY) continue;
          // Window sills keep their true topY for raycasts & vault detection,
          // while movement/jumping blocks the full [baseY .. baseY+2.40] opening so no entity clips through windows
          const effTopY = b.isWindowSill ? b.topY + 1.35 : b.topY;
          const stepTolerance = b.isFoundation ? 0.06 : 0.32;
          if (py >= effTopY - stepTolerance) continue;

          // Climbable granite boulders: smooth radial contour collision for players/bots (vehicles stay solid)
          if (
            b.kind === 'rock' &&
            radius < 1.2 &&
            b.rockScale !== undefined &&
            b.rockBaseY !== undefined &&
            b.cx !== undefined &&
            b.cz !== undefined &&
            b.cos !== undefined &&
            b.sin !== undefined
          ) {
            const relX = rx - b.cx;
            const relZ = rz - b.cz;
            const lx = relX * b.cos - relZ * b.sin;
            const lz = relX * b.sin + relZ * b.cos;
            const radDist = Math.hypot(lx, lz);
            const dirLx = radDist > 1e-4 ? lx / radDist : 1;
            const dirLz = radDist > 1e-4 ? lz / radDist : 0;
            const margin = radius * 0.42;
            const checkDist = Math.max(0, radDist - margin);
            const invS = 1 / b.rockScale;
            const variant = b.rockVariant ?? 'main';
            const ang = Math.atan2(dirLz, dirLx);
            const lobe = rockLobeFactor(ang, variant);
            const dims = ROCK_BASE_RADIUS[variant];
            const rEll = 1 / Math.hypot(dirLx / (dims.rx * lobe), dirLz / (dims.rz * lobe));
            const curU = (checkDist * invS) / rEll;
            if (curU < 1) {
              const probeLx = dirLx * checkDist * invS;
              const probeLz = dirLz * checkDist * invS;
              const surfY = b.rockBaseY + rockTopHeightFromU(curU, probeLx, probeLz, variant) * b.rockScale;
              const maxClimbY = py + 0.65;
              if (surfY > maxClimbY) {
                let lo = curU;
                let hi = 1.0;
                for (let it = 0; it < 6; it++) {
                  const mid = (lo + hi) * 0.5;
                  const mDist = mid * rEll;
                  const mY =
                    b.rockBaseY +
                    rockTopHeightFromU(mid, dirLx * mDist, dirLz * mDist, variant) * b.rockScale;
                  if (mY > maxClimbY) lo = mid;
                  else hi = mid;
                }
                const targetDist = hi * rEll * b.rockScale + margin + 0.01;
                if (targetDist > radDist) {
                  const newLx = dirLx * targetDist;
                  const newLz = dirLz * targetDist;
                  rx = b.cx + newLx * b.cos + newLz * b.sin;
                  rz = b.cz - newLx * b.sin + newLz * b.cos;
                  adjusted = true;
                }
              }
            }
            continue;
          }

          if (
            b.cx !== undefined &&
            b.cz !== undefined &&
            b.cos !== undefined &&
            b.sin !== undefined &&
            b.halfW !== undefined &&
            b.halfD !== undefined
          ) {
            const relX = rx - b.cx;
            const relZ = rz - b.cz;
            const lx = relX * b.cos - relZ * b.sin;
            const lz = relX * b.sin + relZ * b.cos;
            // Exact rounded closest-point circle-vs-OBB pushout (prevents corner clipping!)
            const clampedX = Math.max(-b.halfW, Math.min(b.halfW, lx));
            const clampedZ = Math.max(-b.halfD, Math.min(b.halfD, lz));
            const dx = lx - clampedX;
            const dz = lz - clampedZ;
            const distSq = dx * dx + dz * dz;
            if (distSq < rSq) {
              let pushLx = 0;
              let pushLz = 0;
              if (distSq > 1e-8) {
                const dist = Math.sqrt(distSq);
                const pen = radius - dist;
                pushLx = (dx / dist) * pen;
                pushLz = (dz / dist) * pen;
              } else {
                const penX = b.halfW + radius - Math.abs(lx);
                const penZ = b.halfD + radius - Math.abs(lz);
                if (penX < penZ) {
                  pushLx = (lx >= 0 ? 1 : -1) * penX;
                } else {
                  pushLz = (lz >= 0 ? 1 : -1) * penZ;
                }
              }
              rx += pushLx * b.cos + pushLz * b.sin;
              rz += -pushLx * b.sin + pushLz * b.cos;
              adjusted = true;
            }
          } else {
            const clampedX = Math.max(b.minX, Math.min(b.maxX, rx));
            const clampedZ = Math.max(b.minZ, Math.min(b.maxZ, rz));
            const dx = rx - clampedX;
            const dz = rz - clampedZ;
            const distSq = dx * dx + dz * dz;
            if (distSq < rSq) {
              if (distSq > 1e-8) {
                const dist = Math.sqrt(distSq);
                const pen = radius - dist;
                rx += (dx / dist) * pen;
                rz += (dz / dist) * pen;
              } else {
                const dLeft = Math.abs(rx - b.minX);
                const dRight = Math.abs(b.maxX - rx);
                const dTop = Math.abs(rz - b.minZ);
                const dBot = Math.abs(b.maxZ - rz);
                const m = Math.min(dLeft, dRight, dTop, dBot);
                if (m === dLeft) rx = b.minX - radius;
                else if (m === dRight) rx = b.maxX + radius;
                else if (m === dTop) rz = b.minZ - radius;
                else rz = b.maxZ + radius;
              }
              adjusted = true;
            }
          }
        }
      }
    }
    if (!adjusted) break;
  }
  return { x: rx, z: rz };
}

export function moveWithCollisions(
  colliders: ColliderBox[],
  isDoorOpen: (doorId: string) => boolean,
  x: number,
  z: number,
  dx: number,
  dz: number,
  py: number,
  radius: number
): { x: number; z: number } {
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) return { x, z };
  const steps = Math.max(1, Math.min(12, Math.ceil(dist / 0.22)));
  let cx = x;
  let cz = z;
  const stepX = dx / steps;
  const stepZ = dz / steps;
  for (let s = 0; s < steps; s++) {
    const res = resolveEntityCollisions(colliders, isDoorOpen, cx + stepX, cz + stepZ, py, radius);
    cx = res.x;
    cz = res.z;
  }
  return { x: cx, z: cz };
}

function testRayCollider(
  b: ColliderBox,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minRayT: number,
  bestT: number
): number {
  const minY = b.minY ?? -20;
  const maxY = b.topY;

  let rox = ox;
  let roz = oz;
  let rdx = dx;
  let rdz = dz;
  let minX = b.minX;
  let maxX = b.maxX;
  let minZ = b.minZ;
  let maxZ = b.maxZ;

  if (
    b.cx !== undefined &&
    b.cz !== undefined &&
    b.cos !== undefined &&
    b.sin !== undefined &&
    b.halfW !== undefined &&
    b.halfD !== undefined
  ) {
    const relOx = ox - b.cx;
    const relOz = oz - b.cz;
    rox = relOx * b.cos - relOz * b.sin;
    roz = relOx * b.sin + relOz * b.cos;
    rdx = dx * b.cos - dz * b.sin;
    rdz = dx * b.sin + dz * b.cos;
    minX = -b.halfW;
    maxX = b.halfW;
    minZ = -b.halfD;
    maxZ = b.halfD;
  }

  let tMin = minRayT;
  let tMax = bestT;

  if (Math.abs(rdx) < 1e-6) {
    if (rox < minX || rox > maxX) return bestT;
  } else {
    const invX = 1 / rdx;
    let t1 = (minX - rox) * invX;
    let t2 = (maxX - rox) * invX;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return bestT;
  }

  if (Math.abs(dy) < 1e-6) {
    if (oy < minY || oy > maxY) return bestT;
  } else {
    const invY = 1 / dy;
    let t1 = (minY - oy) * invY;
    let t2 = (maxY - oy) * invY;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return bestT;
  }

  if (Math.abs(rdz) < 1e-6) {
    if (roz < minZ || roz > maxZ) return bestT;
  } else {
    const invZ = 1 / rdz;
    let t1 = (minZ - roz) * invZ;
    let t2 = (maxZ - roz) * invZ;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return bestT;
  }

  if (tMin < minRayT || tMin >= bestT) return bestT;

  // Refine rock OBB hits against the actual curved boulder heightfield so shots/camera skim cleanly over rims
  if (b.kind === 'rock' && b.rockScale !== undefined && b.rockBaseY !== undefined) {
    const tEnd = Math.min(tMax, bestT);
    const steps = 6;
    const invS = 1 / b.rockScale;
    const variant = b.rockVariant ?? 'main';
    for (let s = 0; s <= steps; s++) {
      const t = tMin + ((tEnd - tMin) * s) / steps;
      const hitY = oy + dy * t;
      const lxUnit = (rox + rdx * t) * invS;
      const lzUnit = (roz + rdz * t) * invS;
      const localH = sampleRockSurfaceLocalY(lxUnit, lzUnit, variant);
      if (localH !== null && hitY <= b.rockBaseY + localH * b.rockScale) {
        return t;
      }
    }
    return bestT;
  }

  return tMin;
}

export function raycastWorldObstacle(
  colliders: ColliderBox[],
  isDoorOpen: (doorId: string) => boolean,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  terrainHeightFn: (x: number, z: number) => number = groundHeightAt,
  minRayT = 0.08
): number {
  let bestT = maxDist;
  if (colliders.length > 0 && maxDist > minRayT) {
    const grid = getColliderGrid(colliders);
    const buckets = grid.buckets;
    const stamp = grid.stamp;
    const tag = allocStamp(grid);

    const sx = ox + dx * minRayT;
    const sz = oz + dz * minRayT;
    let cx = clampCell(sx);
    let cz = clampCell(sz);
    const endCx = clampCell(ox + dx * maxDist);
    const endCz = clampCell(oz + dz * maxDist);

    const stepX = dx > 1e-7 ? 1 : dx < -1e-7 ? -1 : 0;
    const stepZ = dz > 1e-7 ? 1 : dz < -1e-7 ? -1 : 0;
    const nextBoundaryX = ((cx - SPATIAL_OFFSET) + (stepX > 0 ? 1 : 0)) * SPATIAL_CELL_SIZE;
    const nextBoundaryZ = ((cz - SPATIAL_OFFSET) + (stepZ > 0 ? 1 : 0)) * SPATIAL_CELL_SIZE;
    let tMaxX = stepX !== 0 ? minRayT + (nextBoundaryX - sx) / dx : Infinity;
    let tMaxZ = stepZ !== 0 ? minRayT + (nextBoundaryZ - sz) / dz : Infinity;
    const tDeltaX = stepX !== 0 ? SPATIAL_CELL_SIZE / Math.abs(dx) : Infinity;
    const tDeltaZ = stepZ !== 0 ? SPATIAL_CELL_SIZE / Math.abs(dz) : Infinity;

    for (let iter = 0; iter < 96; iter++) {
      const bucket = buckets[cz * SPATIAL_DIM + cx];
      if (bucket) {
        for (let bi = 0; bi < bucket.length; bi++) {
          const idx = bucket[bi];
          if (stamp[idx] === tag) continue;
          stamp[idx] = tag;
          const b = colliders[idx];
          if (b.kind === 'door' && b.doorId && isDoorOpen(b.doorId)) continue;
          bestT = testRayCollider(b, ox, oy, oz, dx, dy, dz, minRayT, bestT);
        }
      }
      if (cx === endCx && cz === endCz) break;
      const nextT = tMaxX < tMaxZ ? tMaxX : tMaxZ;
      if (nextT > bestT) break;
      if (tMaxX < tMaxZ) {
        tMaxX += tDeltaX;
        cx += stepX;
        if (cx < 0 || cx >= SPATIAL_DIM) break;
      } else {
        tMaxZ += tDeltaZ;
        cz += stepZ;
        if (cz < 0 || cz >= SPATIAL_DIM) break;
      }
    }
  }

  const terMax = Math.min(bestT, maxDist);
  for (let d = Math.max(2.0, minRayT + 1.0); d < terMax; d += 3.5) {
    const rx = ox + dx * d;
    const ry = oy + dy * d;
    const rz = oz + dz * d;
    const gh = terrainHeightFn(rx, rz);
    if (ry <= gh - 0.14) {
      bestT = Math.min(bestT, d);
      break;
    }
  }
  return bestT;
}

export function hasLineOfSight(
  colliders: ColliderBox[],
  isDoorOpen: (doorId: string) => boolean,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  terrainHeightFn: (x: number, z: number) => number = groundHeightAt
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.6) return true;
  const inv = 1 / dist;
  const hitDist = raycastWorldObstacle(
    colliders,
    isDoorOpen,
    ax,
    ay,
    az,
    dx * inv,
    dy * inv,
    dz * inv,
    dist,
    terrainHeightFn
  );
  return hitDist >= dist - 0.45;
}

export function findVaultableWindowAhead(
  colliders: ColliderBox[],
  x: number,
  y: number,
  z: number,
  dirX: number,
  dirZ: number
): WindowVaultTarget | null {
  if (colliders.length === 0) return null;
  const probes = [0.18, 0.45, 0.78, 1.12, 1.48, 1.85];
  const dLen = Math.hypot(dirX, dirZ) || 1;
  const ndx = dirX / dLen;
  const ndz = dirZ / dLen;

  const grid = getColliderGrid(colliders);
  const sillBuckets = grid.sillBuckets;
  const minCx = clampCell(x - 2.6);
  const maxCx = clampCell(x + 2.6);
  const minCz = clampCell(z - 2.6);
  const maxCz = clampCell(z + 2.6);
  const tag = allocStamp(grid);

  let bestTarget: WindowVaultTarget | null = null;
  let bestDistSq = Infinity;

  for (let cz = minCz; cz <= maxCz; cz++) {
    const row = cz * SPATIAL_DIM;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bucket = sillBuckets[row + cx];
      if (!bucket) continue;
      for (let bi = 0; bi < bucket.length; bi++) {
        const idx = bucket[bi];
        if (grid.stamp[idx] === tag) continue;
        grid.stamp[idx] = tag;
        const b = colliders[idx];
        if (
          b.cx === undefined ||
          b.cz === undefined ||
          b.cos === undefined ||
          b.sin === undefined ||
          b.halfW === undefined ||
          b.halfD === undefined
        ) {
          continue;
        }
        const sillRel = b.topY - y;
        // Allow vaulting from inside (sillRel ~ 1.05), mid-hop (-0.55), and outside sloped ground (up to 2.25m)
        if (sillRel < -0.55 || sillRel > 2.25) continue;

        const pRelX = x - b.cx;
        const pRelZ = z - b.cz;
        const plx = pRelX * b.cos - pRelZ * b.sin;
        const plz = pRelX * b.sin + pRelZ * b.cos;
        const dirLx = ndx * b.cos - ndz * b.sin;
        const dirLz = ndx * b.sin + ndz * b.cos;

        const spanX = b.halfD < b.halfW;
        const sideSign = spanX ? (plz >= 0 ? 1 : -1) : plx >= 0 ? 1 : -1;
        // Require facing generally INTO the window opening (forgiving diagonal entry, prevents backward pulls)
        if (spanX) {
          if (dirLz * sideSign > -0.12 || Math.abs(plx) > Math.max(0.55, b.halfW + 0.34)) continue;
          if (Math.abs(plz) > b.halfD + 2.15) continue;
        } else {
          if (dirLx * sideSign > -0.12 || Math.abs(plz) > Math.max(0.55, b.halfD + 0.34)) continue;
          if (Math.abs(plx) > b.halfW + 2.15) continue;
        }

        let hit = false;
        for (const d of probes) {
          const tx = x + ndx * d;
          const tz = z + ndz * d;
          const rX = tx - b.cx;
          const rZ = tz - b.cz;
          const lx = rX * b.cos - rZ * b.sin;
          const lz = rX * b.sin + rZ * b.cos;
          if (Math.abs(lx) <= b.halfW + 0.32 && Math.abs(lz) <= b.halfD + 0.72) {
            hit = true;
            break;
          }
        }
        if (!hit) continue;

        let entryLx = plx;
        let entryLz = plz;
        let midExitLx = plx;
        let midExitLz = plz;
        let targetLx = plx;
        let targetLz = plz;
        if (spanX) {
          const margin = Math.max(0.18, b.halfW - 0.48);
          const centerLx = Math.max(-margin, Math.min(margin, plx));
          entryLx = centerLx;
          midExitLx = centerLx;
          targetLx = centerLx;
          entryLz = sideSign * (b.halfD + 0.56);
          midExitLz = -sideSign * (b.halfD + 0.58);
          targetLz = -sideSign * (b.halfD + 0.92);
        } else {
          const margin = Math.max(0.18, b.halfD - 0.48);
          const centerLz = Math.max(-margin, Math.min(margin, plz));
          entryLz = centerLz;
          midExitLz = centerLz;
          targetLz = centerLz;
          entryLx = sideSign * (b.halfW + 0.56);
          midExitLx = -sideSign * (b.halfW + 0.58);
          targetLx = -sideSign * (b.halfW + 0.92);
        }

        const entryX = b.cx + entryLx * b.cos + entryLz * b.sin;
        const entryZ = b.cz - entryLx * b.sin + entryLz * b.cos;
        const midExitX = b.cx + midExitLx * b.cos + midExitLz * b.sin;
        const midExitZ = b.cz - midExitLx * b.sin + midExitLz * b.cos;
        const crossX = b.cx + targetLx * b.cos + targetLz * b.sin;
        const crossZ = b.cz - targetLx * b.sin + targetLz * b.cos;
        const crossY = b.topY + 0.24;

        const checkDest = resolveEntityCollisions(colliders, () => false, crossX, crossZ, crossY, 0.52);
        if (Math.hypot(checkDest.x - crossX, checkDest.z - crossZ) > 0.48) continue;

        const distSq = pRelX * pRelX + pRelZ * pRelZ;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestTarget = {
            entryX,
            entryZ,
            midExitX,
            midExitZ,
            sillY: b.topY,
            crossX: checkDest.x,
            crossY,
            crossZ: checkDest.z,
          };
        }
      }
    }
  }
  return bestTarget;
}

export function isValidWindowVaultStep(
  colliders: ColliderBox[],
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number
): boolean {
  if (colliders.length === 0) return false;
  if (Math.hypot(toX - fromX, toZ - fromZ) > 4.2) return false;
  const grid = getColliderGrid(colliders);
  const sillBuckets = grid.sillBuckets;
  const midX = (fromX + toX) * 0.5;
  const midZ = (fromZ + toZ) * 0.5;
  const minCx = clampCell(midX - 2.6);
  const maxCx = clampCell(midX + 2.6);
  const minCz = clampCell(midZ - 2.6);
  const maxCz = clampCell(midZ + 2.6);
  for (let cz = minCz; cz <= maxCz; cz++) {
    const row = cz * SPATIAL_DIM;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bucket = sillBuckets[row + cx];
      if (!bucket) continue;
      for (let bi = 0; bi < bucket.length; bi++) {
        const b = colliders[bucket[bi]];
        if (b.cx === undefined || b.cz === undefined || b.halfW === undefined || b.halfD === undefined) continue;
        const maxSpan = Math.max(b.halfW, b.halfD) + 1.85;
        if (Math.hypot(midX - b.cx, midZ - b.cz) > maxSpan) continue;
        if (Math.max(fromY, toY) >= b.topY - 0.25 && Math.min(fromY, toY) <= b.topY + 1.45) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Returns the walkable top height of a climbable low wall, concrete barrier, or crate beneath (x, z).
 * Requires `currentY` so spawns, loot drops, and vehicles (which omit currentY) stay strictly on ground/floors.
 */
export function getClimbableSurfaceHeightAt(
  colliders: ColliderBox[],
  x: number,
  z: number,
  currentY?: number
): number | null {
  if (colliders.length === 0 || currentY === undefined) return null;
  const grid = getColliderGrid(colliders);
  const bucket = grid.climbBuckets[clampCell(z) * SPATIAL_DIM + clampCell(x)];
  if (!bucket) return null;
  const edgePad = 0.24;
  let maxY: number | null = null;
  for (let bi = 0; bi < bucket.length; bi++) {
    const b = colliders[bucket[bi]];
    if (b.topY > currentY + 0.68) continue;
    if (b.minY !== undefined && currentY < b.minY - 0.1) continue;
    if (
      b.cx !== undefined &&
      b.cz !== undefined &&
      b.cos !== undefined &&
      b.sin !== undefined &&
      b.halfW !== undefined &&
      b.halfD !== undefined
    ) {
      const relX = x - b.cx;
      const relZ = z - b.cz;
      const lx = relX * b.cos - relZ * b.sin;
      const lz = relX * b.sin + relZ * b.cos;
      if (Math.abs(lx) > b.halfW + edgePad || Math.abs(lz) > b.halfD + edgePad) continue;
    } else {
      if (
        x < b.minX - edgePad ||
        x > b.maxX + edgePad ||
        z < b.minZ - edgePad ||
        z > b.maxZ + edgePad
      ) {
        continue;
      }
    }
    if (maxY === null || b.topY > maxY) {
      maxY = b.topY;
    }
  }
  return maxY;
}

/**
 * Detects a climbable low wall, barrier, or crate within player mantle reach (0.42m .. 2.28m)
 * directly in front of (x, y, z) along facing direction (dirX, dirZ).
 */
export function findClimbableWallAhead(
  colliders: ColliderBox[],
  x: number,
  y: number,
  z: number,
  dirX: number,
  dirZ: number
): ClimbableWallTarget | null {
  if (colliders.length === 0) return null;
  const dLen = Math.hypot(dirX, dirZ) || 1;
  const ndx = dirX / dLen;
  const ndz = dirZ / dLen;
  const probes = [0.22, 0.56, 0.92, 1.28, 1.62, 1.92];

  const grid = getColliderGrid(colliders);
  const climbBuckets = grid.climbBuckets;
  const minCx = clampCell(x - 2.8);
  const maxCx = clampCell(x + 2.8);
  const minCz = clampCell(z - 2.8);
  const maxCz = clampCell(z + 2.8);
  const tag = allocStamp(grid);

  let best: ClimbableWallTarget | null = null;
  let bestScore = Infinity;

  for (let cz = minCz; cz <= maxCz; cz++) {
    const row = cz * SPATIAL_DIM;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bucket = climbBuckets[row + cx];
      if (!bucket) continue;
      for (let bi = 0; bi < bucket.length; bi++) {
        const idx = bucket[bi];
        if (grid.stamp[idx] === tag) continue;
        grid.stamp[idx] = tag;
        const b = colliders[idx];
        const climbH = b.topY - y;
        if (!Number.isFinite(climbH) || climbH < 0.42 || climbH > 2.28) continue;

        const isObb =
          b.cx !== undefined &&
          b.cz !== undefined &&
          b.cos !== undefined &&
          b.sin !== undefined &&
          b.halfW !== undefined &&
          b.halfD !== undefined;
        const bcx = isObb ? b.cx! : (b.minX + b.maxX) * 0.5;
        const bcz = isObb ? b.cz! : (b.minZ + b.maxZ) * 0.5;
        const bcos = isObb ? b.cos! : 1;
        const bsin = isObb ? b.sin! : 0;
        const hw = isObb ? b.halfW! : (b.maxX - b.minX) * 0.5;
        const hd = isObb ? b.halfD! : (b.maxZ - b.minZ) * 0.5;

        const pRelX = x - bcx;
        const pRelZ = z - bcz;
        const plx = pRelX * bcos - pRelZ * bsin;
        const plz = pRelX * bsin + pRelZ * bcos;
        const dirLx = ndx * bcos - ndz * bsin;
        const dirLz = ndx * bsin + ndz * bcos;

        const distX = Math.abs(plx) - hw;
        const distZ = Math.abs(plz) - hd;
        if (distX <= -0.1 && distZ <= -0.1) continue;

        let entryLx = plx;
        let entryLz = plz;
        let standLx = plx;
        let standLz = plz;
        let faceDist = 0;

        if (distX > distZ) {
          const sideSign = plx >= 0 ? 1 : -1;
          if (distX > 1.85 || Math.abs(plz) > hd + 0.42 || dirLx * sideSign > -0.22) continue;
          faceDist = Math.max(0, distX);
          const latMax = Math.max(0, hd - 0.28);
          const clampZ = Math.max(-latMax, Math.min(latMax, plz));
          entryLx = sideSign * (hw + 0.46);
          entryLz = clampZ;
          standLx = hw <= 0.68 ? 0 : sideSign * Math.max(0, hw - 0.48);
          standLz = clampZ;
        } else {
          const sideSign = plz >= 0 ? 1 : -1;
          if (distZ > 1.85 || Math.abs(plx) > hw + 0.42 || dirLz * sideSign > -0.22) continue;
          faceDist = Math.max(0, distZ);
          const latMax = Math.max(0, hw - 0.28);
          const clampX = Math.max(-latMax, Math.min(latMax, plx));
          entryLx = clampX;
          entryLz = sideSign * (hd + 0.46);
          standLx = clampX;
          standLz = hd <= 0.68 ? 0 : sideSign * Math.max(0, hd - 0.48);
        }

        let hit = false;
        for (const d of probes) {
          const tx = x + ndx * d - bcx;
          const tz = z + ndz * d - bcz;
          const lx = tx * bcos - tz * bsin;
          const lz = tx * bsin + tz * bcos;
          if (Math.abs(lx) <= hw + 0.48 && Math.abs(lz) <= hd + 0.48) {
            hit = true;
            break;
          }
        }
        if (!hit) continue;

        const entryX = bcx + entryLx * bcos + entryLz * bsin;
        const entryZ = bcz - entryLx * bsin + entryLz * bcos;
        const standX = bcx + standLx * bcos + standLz * bsin;
        const standZ = bcz - standLx * bsin + standLz * bcos;
        const standY = b.topY;

        // Ensure headroom above the wall top is clear of adjacent full-height walls, ceilings, or trees
        const headCheck = resolveEntityCollisions(colliders, () => false, standX, standZ, standY + 0.12, 0.36);
        if (Math.hypot(headCheck.x - standX, headCheck.z - standZ) > 0.42) continue;
        const finalStandX = headCheck.x;
        const finalStandZ = headCheck.z;
        const fsRelX = finalStandX - bcx;
        const fsRelZ = finalStandZ - bcz;
        const fsLx = fsRelX * bcos - fsRelZ * bsin;
        const fsLz = fsRelX * bsin + fsRelZ * bcos;
        if (Math.abs(fsLx) > hw + 0.18 || Math.abs(fsLz) > hd + 0.18) continue;

        const score = faceDist + Math.hypot(entryX - x, entryZ - z) * 0.25;
        if (score < bestScore) {
          bestScore = score;
          best = {
            entryX,
            entryZ,
            standX: finalStandX,
            standY,
            standZ: finalStandZ,
            wallTopY: b.topY,
          };
        }
      }
    }
  }
  return best;
}

export function isValidWallClimbStep(
  colliders: ColliderBox[],
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number
): boolean {
  if (colliders.length === 0) return false;
  if (Math.hypot(toX - fromX, toZ - fromZ) > 3.8) return false;
  const grid = getColliderGrid(colliders);
  const climbBuckets = grid.climbBuckets;
  const midX = (fromX + toX) * 0.5;
  const midZ = (fromZ + toZ) * 0.5;
  const minCx = clampCell(midX - 2.6);
  const maxCx = clampCell(midX + 2.6);
  const minCz = clampCell(midZ - 2.6);
  const maxCz = clampCell(midZ + 2.6);
  for (let cz = minCz; cz <= maxCz; cz++) {
    const row = cz * SPATIAL_DIM;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bucket = climbBuckets[row + cx];
      if (!bucket) continue;
      for (let bi = 0; bi < bucket.length; bi++) {
        const b = colliders[bucket[bi]];
        const bcx = b.cx !== undefined ? b.cx : (b.minX + b.maxX) * 0.5;
        const bcz = b.cz !== undefined ? b.cz : (b.minZ + b.maxZ) * 0.5;
        const bcos = b.cos !== undefined ? b.cos : 1;
        const bsin = b.sin !== undefined ? b.sin : 0;
        const hw = b.halfW !== undefined ? b.halfW : (b.maxX - b.minX) * 0.5;
        const hd = b.halfD !== undefined ? b.halfD : (b.maxZ - b.minZ) * 0.5;
        const relX = midX - bcx;
        const relZ = midZ - bcz;
        const mlx = relX * bcos - relZ * bsin;
        const mlz = relX * bsin + relZ * bcos;
        if (Math.abs(mlx) > hw + 1.85 || Math.abs(mlz) > hd + 1.85) continue;
        if (Math.max(fromY, toY) >= b.topY - 0.35 && Math.min(fromY, toY) <= b.topY + 1.35) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Finds a nearby unobstructed dry outdoor position heading toward (goalX, goalZ)
 * so bots trapped inside houses, upper floors, rocks, or fort walls always escape cleanly.
 */
export function findOpenRescuePosition(
  colliders: ColliderBox[],
  floorPads: WalkableFloorPad[],
  isDoorOpen: (doorId: string) => boolean,
  fromX: number,
  fromZ: number,
  goalX: number,
  goalZ: number,
  groundFn: (x: number, z: number) => number = groundHeightAt,
  radius = 0.6,
  seed = 0,
  preferOutdoor = true
): { x: number; y: number; z: number } {
  const safeFromX = Number.isFinite(fromX) ? fromX : goalX;
  const safeFromZ = Number.isFinite(fromZ) ? fromZ : goalZ;
  const safeGoalX = Number.isFinite(goalX) ? Math.max(-248, Math.min(248, goalX)) : 0;
  const safeGoalZ = Number.isFinite(goalZ) ? Math.max(-248, Math.min(248, goalZ)) : -12;
  const baseAng = Math.atan2(safeGoalZ - safeFromZ, safeGoalX - safeFromX);
  const angleOffsets = [0, 0.65, -0.65, 1.35, -1.35, 2.2, -2.2, Math.PI];
  const dists = [3.6, 6.8, 10.5, 15.5, 22.0];

  for (let di = 0; di < dists.length; di++) {
    const dist = dists[di];
    for (let ai = 0; ai < angleOffsets.length; ai++) {
      const ang = baseAng + angleOffsets[(ai + seed) % angleOffsets.length];
      const cx = Math.max(-248, Math.min(248, safeFromX + Math.cos(ang) * dist));
      const cz = Math.max(-248, Math.min(248, safeFromZ + Math.sin(ang) * dist));
      if (preferOutdoor && getFloorPadHeightAt(cx, cz, floorPads) !== null) continue;
      const gy = groundFn(cx, cz);
      if (!Number.isFinite(gy) || gy < 0.25) continue;
      const res = resolveEntityCollisions(colliders, isDoorOpen, cx, cz, gy, radius);
      if (Math.hypot(res.x - cx, res.z - cz) > 0.3) continue;
      if (Math.hypot(res.x - safeFromX, res.z - safeFromZ) < 1.8) continue;
      const fy = groundFn(res.x, res.z);
      if (Number.isFinite(fy)) {
        return { x: res.x, y: fy, z: res.z };
      }
    }
  }

  // Fallback ring around the safe-zone goal itself
  for (let step = 0; step < 12; step++) {
    const ang = (step / 12) * Math.PI * 2 + seed * 0.7;
    const rad = 2.5 + (step % 4) * 3.8;
    const cx = Math.max(-248, Math.min(248, safeGoalX + Math.cos(ang) * rad));
    const cz = Math.max(-248, Math.min(248, safeGoalZ + Math.sin(ang) * rad));
    const gy = groundFn(cx, cz);
    if (!Number.isFinite(gy) || gy < 0.15) continue;
    const res = resolveEntityCollisions(colliders, isDoorOpen, cx, cz, gy, radius);
    if (Math.hypot(res.x - cx, res.z - cz) <= 0.35) {
      return { x: res.x, y: groundFn(res.x, res.z), z: res.z };
    }
  }

  const fgY = groundFn(safeGoalX, safeGoalZ);
  return { x: safeGoalX, y: Number.isFinite(fgY) ? fgY : 4, z: safeGoalZ };
}
