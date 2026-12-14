import { HIMACHAL_DROP_ZONES, type HimachalDistrict } from './types.ts';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    val += amp * (valueNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.07;
    amp *= 0.48;
  }
  return val;
}

export const WATER_LEVEL = 0.2;

export function riverCenterXAtZ(z: number): number {
  // Smooth S-curve river flowing from Manali side down past Kangra and crossing Una bridge
  if (z < 0) {
    return -108 + Math.sin(z * 0.014) * 18;
  }
  const t = smoothstep(0, 220, z);
  return -108 + t * 185 + Math.sin(z * 0.018) * 14;
}

export function riverDepthFactor(x: number, z: number): number {
  const cx = riverCenterXAtZ(z);
  const dist = Math.abs(x - cx);
  return 1 - smoothstep(6, 17, dist);
}

interface PlateauSpec {
  x: number;
  z: number;
  targetY: number;
  innerR: number;
  outerR: number;
}

export const PLANE_FLIGHT_METERS = 1400;
export const PLANE_CRUISE_Y = 114;
export const PLANE_APPROACH_FRAC = 0.19;
export const SKY_DISPLAY_MAX_ALT_M = 1400;
export const PARACHUTE_AUTO_OPEN_M = 300;
export const SKY_WORLD_CEILING_AGL = 94;
export const PARACHUTE_AUTO_OPEN_WORLD_AGL =
  (PARACHUTE_AUTO_OPEN_M / SKY_DISPLAY_MAX_ALT_M) * SKY_WORLD_CEILING_AGL;

export interface PlaneRouteSpec {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  yaw: number;
}

export interface PlaneTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  approachFactor: number;
}

export function createPlaneRoute(): PlaneRouteSpec {
  // Randomized full 360-degree 1,400m C-130 air corridor every single match
  const angle = Math.random() * Math.PI * 2;
  const halfLen = 260;
  const startX = -Math.cos(angle) * halfLen;
  const startZ = Math.sin(angle) * halfLen;
  const endX = Math.cos(angle) * halfLen;
  const endZ = -Math.sin(angle) * halfLen;
  const yaw = Math.atan2(endX - startX, endZ - startZ);
  return { startX, startZ, endX, endZ, yaw };
}

function wrapAngleRad(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function evaluatePlaneTransform(
  route: PlaneRouteSpec,
  progress: number
): PlaneTransform {
  const p = Math.max(0, Math.min(1, progress));
  const dxLine = route.endX - route.startX;
  const dzLine = route.endZ - route.startZ;
  if (p >= PLANE_APPROACH_FRAC) {
    return {
      x: route.startX + dxLine * p,
      y: PLANE_CRUISE_Y,
      z: route.startZ + dzLine * p,
      yaw: route.yaw,
      pitch: 0,
      roll: 0,
      approachFactor: 1,
    };
  }

  const u = p / PLANE_APPROACH_FRAC;
  const p0x = AIRSTRIP_CENTER_X;
  const p0y = AIRSTRIP_ELEVATION + 2.05 + 32;
  const p0z = AIRSTRIP_END_Z + 2;
  const m0x = 0;
  const m0y = 38;
  const m0z = 155;

  const p1x = route.startX + dxLine * PLANE_APPROACH_FRAC;
  const p1y = PLANE_CRUISE_Y;
  const p1z = route.startZ + dzLine * PLANE_APPROACH_FRAC;
  const m1x = dxLine * PLANE_APPROACH_FRAC;
  const m1y = 0;
  const m1z = dzLine * PLANE_APPROACH_FRAC;

  const sampleAt = (t: number) => {
    const tc = Math.max(0, Math.min(1, t));
    const t2 = tc * tc;
    const t3 = t2 * tc;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + tc;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    const dh00 = 6 * t2 - 6 * tc;
    const dh10 = 3 * t2 - 4 * tc + 1;
    const dh01 = -6 * t2 + 6 * tc;
    const dh11 = 3 * t2 - 2 * tc;

    const x = h00 * p0x + h10 * m0x + h01 * p1x + h11 * m1x;
    const y = h00 * p0y + h10 * m0y + h01 * p1y + h11 * m1y;
    const z = h00 * p0z + h10 * m0z + h01 * p1z + h11 * m1z;

    const vx = dh00 * p0x + dh10 * m0x + dh01 * p1x + dh11 * m1x;
    const vy = dh00 * p0y + dh10 * m0y + dh01 * p1y + dh11 * m1y;
    const vz = dh00 * p0z + dh10 * m0z + dh01 * p1z + dh11 * m1z;

    const horiz = Math.hypot(vx, vz) || 1;
    const yaw = Math.atan2(vx, vz);
    const pitch = -Math.atan2(vy, horiz);
    return { x, y, z, yaw, pitch };
  };

  const cur = sampleAt(u);
  const prev = sampleAt(u - 0.02);
  const next = sampleAt(u + 0.02);
  const dYaw = wrapAngleRad(next.yaw - prev.yaw);
  const bankEnvelope = Math.sin(u * Math.PI);
  const roll = Math.max(-0.36, Math.min(0.36, -dYaw * 4.8 * bankEnvelope));

  return {
    x: cur.x,
    y: cur.y,
    z: cur.z,
    yaw: cur.yaw,
    pitch: cur.pitch,
    roll,
    approachFactor: u,
  };
}


const PLATEAUS: PlateauSpec[] = [
  // Shimla Ridge
  { x: 168, z: -152, targetY: 20.5, innerR: 28, outerR: 62 },
  // Manali Solang Clearing
  { x: -172, z: -168, targetY: 17.5, innerR: 30, outerR: 64 },
  // Lahaul-Spiti High Altitude Valley
  { x: 18, z: -188, targetY: 23.5, innerR: 26, outerR: 58 },
  // Chamba / Khajjiar Meadow
  { x: -190, z: -102, targetY: 18.0, innerR: 24, outerR: 52 },
  // Dharamshala Foothills
  { x: -142, z: -42, targetY: 14.5, innerR: 24, outerR: 52 },
  // Kangra Fort Plateau
  { x: -176, z: 36, targetY: 14.0, innerR: 26, outerR: 56 },
  // Kinnaur Kalpa Ridge
  { x: 196, z: -52, targetY: 19.5, innerR: 24, outerR: 52 },
  // Mandi Valley
  { x: 52, z: -48, targetY: 10.5, innerR: 24, outerR: 52 },
  // Sujanpur Chaugan Meadow (flat open ground)
  { x: 0, z: -12, targetY: 6.0, innerR: 34, outerR: 68 },
  // Sujanpur Tira Palace Hill
  { x: 0, z: -68, targetY: 15.5, innerR: 16, outerR: 38 },
  // Hamirpur Ridge Compound
  { x: 168, z: 48, targetY: 11.5, innerR: 26, outerR: 58 },
  // Bilaspur Lake Foothill
  { x: -72, z: 105, targetY: 6.5, innerR: 24, outerR: 52 },
  // Una Foothill Plains & Depot
  { x: 6, z: 184, targetY: 2.8, innerR: 34, outerR: 66 },
  // Solan Pine Hills
  { x: 112, z: 158, targetY: 12.0, innerR: 24, outerR: 52 },
  // Sirmaur Nahan & Renuka Valley
  { x: 192, z: 168, targetY: 9.2, innerR: 24, outerR: 52 },
];

export const AIRSTRIP_CENTER_X = 78;
export const AIRSTRIP_PLANE_Z = 18;
export const AIRSTRIP_END_Z = 132;
export const AIRSTRIP_ELEVATION = 7.4;

export function isOnAirstripClearance(
  x: number,
  z: number,
  halfWidth = 24,
  padZ = 16
): boolean {
  return (
    Math.abs(x - AIRSTRIP_CENTER_X) <= halfWidth &&
    z >= AIRSTRIP_PLANE_Z - 18 - padZ &&
    z <= AIRSTRIP_END_Z + padZ
  );
}

export function groundHeightAt(x: number, z: number): number {
  // Regional North-South elevation tilt (Himalayas high in North, Una plains low in South)
  const northBias = smoothstep(230, -230, z) * 14.5;

  // Rolling Himalayan ridges
  const broadHills = fbm(x * 0.0075 + 3.1, z * 0.0075 - 1.7) * 11.5;
  const localUndulation = fbm(x * 0.022 - 5.2, z * 0.022 + 4.4) * 3.2;

  let h = 4.2 + northBias + broadHills + localUndulation;

  // Flatten playable town & landmark plateaus smoothly
  for (let i = 0; i < PLATEAUS.length; i++) {
    const p = PLATEAUS[i];
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.outerR) {
      const w = 1 - smoothstep(p.innerR, p.outerR, d);
      h = h * (1 - w) + p.targetY * w;
    }
  }

  // Smoothly grade flat Himachal Valley Airfield Runway corridor (clear of hills & river)
  const dxAir = Math.abs(x - AIRSTRIP_CENTER_X);
  const zMinAir = AIRSTRIP_PLANE_Z - 20;
  const zMaxAir = AIRSTRIP_END_Z + 12;
  const dzAir = z < zMinAir ? zMinAir - z : z > zMaxAir ? z - zMaxAir : 0;
  if (dxAir < 34 && dzAir < 22) {
    const wx = 1 - smoothstep(14, 34, dxAir);
    const wz = 1 - smoothstep(0, 22, dzAir);
    const wAir = wx * wz;
    h = h * (1 - wAir) + AIRSTRIP_ELEVATION * wAir;
  }

  // Carve Beas tributary river channel
  const rFactor = riverDepthFactor(x, z);
  if (rFactor > 0.001) {
    h = h * (1 - rFactor) + -1.6 * rFactor;
  }

  // Towering Himalayan perimeter mountain ring (natural outdoor boundary)
  const radial = Math.max(Math.abs(x), Math.abs(z));
  if (radial > 250) {
    const rim = smoothstep(250, 345, radial);
    const crags = Math.abs(fbm(x * 0.02, z * 0.02)) * 24;
    h += rim * (44 + crags);
  }

  return h;
}

export function getDistrictAt(x: number, z: number): HimachalDistrict {
  let best = HIMACHAL_DROP_ZONES[0].id;
  let bestD = Infinity;
  for (const dz of HIMACHAL_DROP_ZONES) {
    const d = Math.hypot(x - dz.x, z - dz.z);
    if (d < bestD) {
      bestD = d;
      best = dz.id;
    }
  }
  return best;
}

export interface BridgeSpec {
  id: string;
  z: number;
  rx: number;
  halfW: number;
  halfD: number;
  deckY: number;
  style: 'steel' | 'wood';
}

export const BRIDGE_SPECS: BridgeSpec[] = [
  {
    id: 'bridge_una_steel',
    z: 144,
    rx: riverCenterXAtZ(144),
    halfW: 24,
    halfD: 5.2,
    deckY: 3.4,
    style: 'steel',
  },
  (() => {
    const z = -112;
    const rx = riverCenterXAtZ(z);
    const bankL = groundHeightAt(rx - 21, z);
    const bankR = groundHeightAt(rx + 21, z);
    const deckY = Math.max(WATER_LEVEL + 2.8, Math.max(bankL, bankR) + 0.52);
    return {
      id: 'bridge_manali_wood',
      z,
      rx,
      halfW: 21,
      halfD: 4.1,
      deckY,
      style: 'wood' as const,
    };
  })(),
  (() => {
    const z = -12;
    const rx = riverCenterXAtZ(z);
    const bankL = groundHeightAt(rx - 21, z);
    const bankR = groundHeightAt(rx + 21, z);
    const deckY = Math.max(WATER_LEVEL + 2.6, Math.max(bankL, bankR) + 0.52);
    return {
      id: 'bridge_mandi_wood',
      z,
      rx,
      halfW: 21,
      halfD: 4.1,
      deckY,
      style: 'wood' as const,
    };
  })(),
];

export function isBridgeDeckAt(x: number, z: number): number | null {
  for (let i = 0; i < BRIDGE_SPECS.length; i++) {
    const b = BRIDGE_SPECS[i];
    const adx = Math.abs(x - b.rx);
    if (Math.abs(z - b.z) <= b.halfD && adx <= b.halfW) {
      if (b.style === 'wood' && adx > b.halfW - 3.6) {
        const rampT = Math.max(0, Math.min(1, (b.halfW - adx) / 3.6));
        const edgeGround = groundHeightAt(x < b.rx ? b.rx - b.halfW : b.rx + b.halfW, b.z);
        return edgeGround + (b.deckY - edgeGround) * rampT;
      }
      return b.deckY;
    }
  }
  return null;
}

export function surfaceHeightAt(x: number, z: number): number {
  const bridgeY = isBridgeDeckAt(x, z);
  const groundY = groundHeightAt(x, z);
  if (bridgeY !== null) {
    return Math.max(bridgeY, groundY);
  }
  return groundY;
}
