import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AIRSTRIP_CENTER_X,
  AIRSTRIP_ELEVATION,
  AIRSTRIP_END_Z,
  AIRSTRIP_PLANE_Z,
  BRIDGE_SPECS,
  groundHeightAt,
  isOnAirstripClearance,
  riverCenterXAtZ,
} from '../shared/terrainMath.ts';
import {
  buildWorldCollisionData,
  FUEL_STATIONS,
  getFloorPadHeightAt,
  getRockOutcrops,
  ROCK_BASE_RADIUS,
  rockLobeFactor,
  rockTopHeightFromU,
  type ColliderBox,
  type RockVariant,
  type WalkableFloorPad,
} from '../shared/worldColliders.ts';
import { HIMACHAL_HISTORIC_SITES, type IndoorSpot } from '../shared/types.ts';
import type { ProceduralTextureSet } from './textures.ts';

export type { ColliderBox, WalkableFloorPad };
export { getFloorPadHeightAt };

export interface InteractiveDoor {
  id: string;
  pivot: THREE.Group;
  doorX: number;
  doorY: number;
  doorZ: number;
  closedYaw: number;
  openYaw: number;
  currentYaw: number;
  open: boolean;
  colliderIndex: number;
  localPlusZX: number;
  localPlusZZ: number;
}

export interface WorldDecorations {
  colliders: ColliderBox[];
  doors: InteractiveDoor[];
  floorPads: WalkableFloorPad[];
  indoorSpots: IndoorSpot[];
  fuelStations: Array<{ x: number; z: number }>;
  dispose: () => void;
}

function createSculptedGraniteRockGeometry(variant: RockVariant = 'main'): THREE.BufferGeometry {
  const segs = variant === 'main' ? 8 : 6;
  const rawBox = new THREE.BoxGeometry(2, 2, 2, segs, segs, segs);
  rawBox.deleteAttribute('normal');
  rawBox.deleteAttribute('uv');
  const welded = mergeVertices(rawBox, 1e-4);
  rawBox.dispose();

  const pos = welded.attributes.position;
  const { rx: baseRx, rz: baseRz, maxH } = ROCK_BASE_RADIUS[variant];
  const skirtDepth = variant === 'main' ? 1.15 : 0.72;

  for (let i = 0; i < pos.count; i++) {
    const bx = pos.getX(i);
    const by = pos.getY(i);
    const bz = pos.getZ(i);

    // Spherified-cube projection for uniform isotropic triangles with zero pinched poles
    const x2 = bx * bx;
    const y2 = by * by;
    const z2 = bz * bz;
    let ux = bx * Math.sqrt(Math.max(0, 1 - y2 * 0.5 - z2 * 0.5 + (y2 * z2) / 3));
    let uy = by * Math.sqrt(Math.max(0, 1 - z2 * 0.5 - x2 * 0.5 + (z2 * x2) / 3));
    let uz = bz * Math.sqrt(Math.max(0, 1 - x2 * 0.5 - y2 * 0.5 + (x2 * y2) / 3));
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    const ang = Math.atan2(uz, ux);
    const lobe = rockLobeFactor(ang, variant);
    const rx = baseRx * lobe;
    const rz = baseRz * lobe;

    if (uy >= 0) {
      const rHoriz = Math.hypot(ux, uz);
      const lx = ux * rx;
      const lz = uz * rz;
      const ly = rockTopHeightFromU(rHoriz, lx, lz, variant);
      pos.setXYZ(i, lx, ly, lz);
    } else {
      const flare = 1.0 + (-uy) * 0.14;
      const lx = ux * rx * flare;
      const lz = uz * rz * flare;
      const ly = uy * skirtDepth;
      pos.setXYZ(i, lx, ly, lz);
    }
  }

  // Compute smooth welded normals BEFORE expanding triangles so zero flat-facet 3D edge lines appear
  pos.needsUpdate = true;
  welded.computeVertexNormals();

  const geo = welded.toNonIndexed();
  welded.dispose();

  // Assign per-triangle box-projected UVs using each triangle's average normal (zero UV seam lines)
  const gPos = geo.attributes.position;
  const gNorm = geo.attributes.normal;
  const uvs = new Float32Array(gPos.count * 2);
  const uvScale = 0.34;
  for (let i = 0; i < gPos.count; i += 3) {
    const nx = Math.abs(gNorm.getX(i) + gNorm.getX(i + 1) + gNorm.getX(i + 2));
    const ny = Math.abs(gNorm.getY(i) + gNorm.getY(i + 1) + gNorm.getY(i + 2));
    const nz = Math.abs(gNorm.getZ(i) + gNorm.getZ(i + 1) + gNorm.getZ(i + 2));
    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      const px = gPos.getX(vi);
      const py = gPos.getY(vi);
      const pz = gPos.getZ(vi);
      if (ny >= nx && ny >= nz) {
        uvs[vi * 2] = px * uvScale;
        uvs[vi * 2 + 1] = pz * uvScale;
      } else if (nx >= nz) {
        uvs[vi * 2] = pz * uvScale;
        uvs[vi * 2 + 1] = py * uvScale;
      } else {
        uvs[vi * 2] = px * uvScale;
        uvs[vi * 2 + 1] = py * uvScale;
      }
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  // Smooth grounded vertex AO: darker mossy skirt -> weathered granite sides -> sunlit walkable top
  const colors = new Float32Array(gPos.count * 3);
  for (let i = 0; i < gPos.count; i++) {
    const px = gPos.getX(i);
    const py = gPos.getY(i);
    const pz = gPos.getZ(i);
    const ny = gNorm.getY(i);
    const hNorm = THREE.MathUtils.clamp((py + 0.08) / (maxH + 0.12), 0, 1);
    const ao = 0.60 + hNorm * 0.30 + Math.max(0, ny) * 0.12;
    const mossMask =
      (hNorm < 0.28 ? (0.28 - hNorm) * 0.42 : 0) +
      (ny > 0.72 ? (ny - 0.72) * (0.22 + 0.18 * Math.sin(px * 1.9 + pz * 2.1)) : 0);
    const moss = THREE.MathUtils.clamp(mossMask, 0, 0.24);
    colors[i * 3] = THREE.MathUtils.clamp(ao - moss * 0.32, 0.42, 1.0);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(ao + moss * 0.16, 0.44, 1.0);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(ao - moss * 0.45, 0.40, 1.0);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function applyBoxProjectedUvs(
  geo: THREE.BufferGeometry,
  scaleX: number,
  scaleY: number,
  scaleZ: number
): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 3) {
    const nx = Math.abs(norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2));
    const ny = Math.abs(norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2));
    const nz = Math.abs(norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2));
    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      const px = pos.getX(vi) + 0.5;
      const py = pos.getY(vi);
      const pz = pos.getZ(vi) + 0.5;
      if (ny >= nx && ny >= nz) {
        uvs[vi * 2] = px * scaleX;
        uvs[vi * 2 + 1] = pz * scaleZ;
      } else if (nx >= nz) {
        uvs[vi * 2] = pz * scaleZ;
        uvs[vi * 2 + 1] = py * scaleY;
      } else {
        uvs[vi * 2] = px * scaleX;
        uvs[vi * 2 + 1] = py * scaleY;
      }
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function createJerseyBarrierGeometry(): THREE.BufferGeometry {
  // Normalized unit-sized (1 x 1 x 1) tapered precast concrete Jersey barrier profile
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.5, 0.22);
  shape.lineTo(0.24, 0.42);
  shape.lineTo(0.18, 1.0);
  shape.lineTo(-0.18, 1.0);
  shape.lineTo(-0.24, 0.42);
  shape.lineTo(-0.5, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  applyBoxProjectedUvs(geo, 1.0, 1.0, 0.6);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function createCompoundWallGeometry(): THREE.BufferGeometry {
  // Normalized unit-sized (1 x 1 x 1) compound perimeter wall with plinth & coping cap
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.5, 0.14);
  shape.lineTo(0.42, 0.16);
  shape.lineTo(0.42, 0.88);
  shape.lineTo(0.52, 0.9);
  shape.lineTo(0.52, 1.0);
  shape.lineTo(-0.52, 1.0);
  shape.lineTo(-0.52, 0.9);
  shape.lineTo(-0.42, 0.88);
  shape.lineTo(-0.42, 0.16);
  shape.lineTo(-0.5, 0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  applyBoxProjectedUvs(geo, 1.0, 1.0, 0.5);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function createLayeredBoughGeometry(
  radius: number,
  droopHeight: number,
  yOffset: number,
  maxCards?: number
): THREE.BufferGeometry {
  // Multi-whorl botanical Deodar pine branch-fan cards radiating at staggered azimuths & natural gravity droop
  const baseCards = radius > 2.4 ? 10 : radius > 1.7 ? 8 : 6;
  const cardCount = maxCards ? Math.min(baseCards, maxCards) : baseCards;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < cardCount; i++) {
    const az = (i / cardCount) * Math.PI * 2 + (i % 2) * 0.24;
    const cosA = Math.cos(az);
    const sinA = Math.sin(az);
    const perpX = -sinA;
    const perpZ = cosA;

    const len = radius * (0.94 + ((i * 7) % 5) * 0.045);
    const halfW = len * 0.62;
    const baseH = yOffset + ((i % 3) - 1) * 0.26;
    const midH = baseH - droopHeight * 0.34;
    const tipH = baseH - droopHeight * 0.88;
    const roll = ((i % 2) === 0 ? 1 : -1) * 0.22 * halfW;

    const rInner = 0.06;
    const rMid = len * 0.54;
    const rTip = len;

    // 3x2 bent quad strip per branch spray (horizontal fan + secondary crossed V-plane for 3D silhouette from all angles)
    for (let plane = 0; plane < 2; plane++) {
      const tiltY = plane === 0 ? 0 : 0.42;
      const wScale = plane === 0 ? 1.0 : 0.68;
      const hw = halfW * wScale;
      const base = positions.length / 3;

      const nLen = Math.hypot(cosA * 0.30, 0.91, sinA * 0.30);
      const nx = (cosA * 0.30) / nLen;
      const ny = 0.91 / nLen;
      const nz = (sinA * 0.30) / nLen;

      const pushVert = (rad: number, side: number, y: number, u: number, v: number) => {
        const vx = cosA * rad + perpX * side * hw;
        const vz = sinA * rad + perpZ * side * hw;
        const vy = y + Math.abs(side) * tiltY + side * roll;
        positions.push(vx, vy, vz);
        normals.push(nx, ny, nz);
        uvs.push(u, v);
      };

      pushVert(rInner, -0.35, baseH, 0.25, 1.0);
      pushVert(rInner, 0.35, baseH, 0.75, 1.0);
      pushVert(rMid, -1.0, midH, 0.0, 0.5);
      pushVert(rMid, 1.0, midH, 1.0, 0.5);
      pushVert(rTip, -0.82, tipH, 0.08, 0.0);
      pushVert(rTip, 0.82, tipH, 0.92, 0.0);

      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
      indices.push(base + 2, base + 4, base + 3);
      indices.push(base + 3, base + 4, base + 5);
    }
  }

  // Upright top-crown leader foliage cluster so bare trunk apex is naturally cloaked
  if (radius < 1.95) {
    const leaderCount = 3;
    const crownW = radius * 0.62;
    const crownBaseY = yOffset - 0.25;
    const crownTopY = yOffset + 2.35;
    for (let k = 0; k < leaderCount; k++) {
      const ang = (k / leaderCount) * Math.PI + 0.18;
      const lx = Math.cos(ang) * crownW;
      const lz = Math.sin(ang) * crownW;
      const base = positions.length / 3;
      positions.push(
        -lx, crownBaseY, -lz,
        lx, crownBaseY, lz,
        lx * 0.32, crownTopY, lz * 0.32,
        -lx * 0.32, crownTopY, -lz * 0.32
      );
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uvs.push(0.05, 1.0, 0.95, 1.0, 0.85, 0.0, 0.15, 0.0);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export function buildHimachalLandmarks(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  castShadow: boolean,
  isLite: boolean
): WorldDecorations {
  const worldData = buildWorldCollisionData();
  const {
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
  } = worldData;
  const doors: InteractiveDoor[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const sceneStartChildIdx = scene.children.length;
  // Shared PBR Materials
  const churchYellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd9b366, roughness: 0.82, metalness: 0.04 })
  );
  const creamTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6dcc9, roughness: 0.8, metalness: 0.04 })
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.stoneMasonry,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const slateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.slateRoof,
      bumpMap: textures.slateRoof,
      bumpScale: 0.015,
      roughness: 0.8,
      metalness: 0.12,
    })
  );
  const cedarMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.cedarTimber,
      normalMap: textures.cedarNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.86,
      metalness: 0.03,
    })
  );
  const pahadiHouseMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pahadiWall,
      bumpMap: textures.pahadiWall,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.carvedDoor, roughness: 0.68, metalness: 0.08 })
  );
  const snowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.snowSurface,
      normalMap: textures.snowNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.76,
      metalness: 0.04,
    })
  );
  const windowGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.65,
      transparent: true,
      opacity: 0.28,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.34, metalness: 0.82 })
  );
  const warehouseWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2b3647, roughness: 0.58, metalness: 0.48 })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.24, metalness: 0.9 })
  );
  const redRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7a1c1c, roughness: 0.72, metalness: 0.16 })
  );

  // Helper to build visual windowed walls matching pushWindowedWallX / pushWindowedWallZ 1:1
  const addWindowedWallX = (
    parent: THREE.Group,
    centerX: number,
    localZ: number,
    totalW: number,
    wallT: number,
    winW: number,
    baseY: number,
    floorH: number,
    wallMat: THREE.Material,
    trimMat: THREE.Material
  ) => {
    const pillarW = (totalW - winW) / 2;
    if (pillarW > 0.2) {
      const pGeo = trackGeo(new THREE.BoxGeometry(pillarW, floorH, wallT));
      const p1 = new THREE.Mesh(pGeo, wallMat);
      p1.position.set(centerX - winW / 2 - pillarW / 2, baseY + floorH / 2, localZ);
      p1.castShadow = castShadow;
      p1.receiveShadow = true;
      const p2 = new THREE.Mesh(pGeo, wallMat);
      p2.position.set(centerX + winW / 2 + pillarW / 2, baseY + floorH / 2, localZ);
      p2.castShadow = castShadow;
      p2.receiveShadow = true;
      parent.add(p1, p2);
    }
    // Sill (0 .. 1.05m) - slightly inset from pillars to prevent coplanar Z-fighting seams
    const sill = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.max(0.2, winW - 0.004), 1.05, Math.max(0.08, wallT - 0.004))),
      wallMat
    );
    sill.position.set(centerX, baseY + 1.05 / 2, localZ);
    sill.receiveShadow = true;
    // Lintel / header (2.38m .. floorH)
    const hdrH = Math.max(0.3, floorH - 2.38);
    const header = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.max(0.2, winW - 0.004), hdrH, Math.max(0.08, wallT - 0.004))),
      wallMat
    );
    header.position.set(centerX, baseY + 2.38 + hdrH / 2, localZ);
    // Window frame trim sill + side jambs + slender top corner glass accent (center remains wide open for vaulting & firing)
    const sillTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.14, 0.11, wallT + 0.14)), trimMat);
    sillTrim.position.set(centerX, baseY + 1.05, localZ);
    const topTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.14, 0.11, wallT + 0.14)), trimMat);
    topTrim.position.set(centerX, baseY + 2.36, localZ);
    const jambL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 1.32, wallT + 0.08)), trimMat);
    jambL.position.set(centerX - winW / 2 + 0.04, baseY + 1.71, localZ);
    const jambR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 1.32, wallT + 0.08)), trimMat);
    jambR.position.set(centerX + winW / 2 - 0.04, baseY + 1.71, localZ);
    const glassTransom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW - 0.14, 0.22, 0.04)), windowGlassMat);
    glassTransom.position.set(centerX, baseY + 2.22, localZ);
    parent.add(sill, header, sillTrim, topTrim, jambL, jambR, glassTransom);
  };

  const addWindowedWallZ = (
    parent: THREE.Group,
    localX: number,
    centerZ: number,
    totalD: number,
    wallT: number,
    winD: number,
    baseY: number,
    floorH: number,
    wallMat: THREE.Material,
    trimMat: THREE.Material
  ) => {
    const pillarD = (totalD - winD) / 2;
    if (pillarD > 0.2) {
      const pGeo = trackGeo(new THREE.BoxGeometry(wallT, floorH, pillarD));
      const p1 = new THREE.Mesh(pGeo, wallMat);
      p1.position.set(localX, baseY + floorH / 2, centerZ - winD / 2 - pillarD / 2);
      p1.castShadow = castShadow;
      p1.receiveShadow = true;
      const p2 = new THREE.Mesh(pGeo, wallMat);
      p2.position.set(localX, baseY + floorH / 2, centerZ + winD / 2 + pillarD / 2);
      p2.castShadow = castShadow;
      p2.receiveShadow = true;
      parent.add(p1, p2);
    }
    const sill = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.max(0.08, wallT - 0.004), 1.05, Math.max(0.2, winD - 0.004))),
      wallMat
    );
    sill.position.set(localX, baseY + 1.05 / 2, centerZ);
    sill.receiveShadow = true;
    const hdrH = Math.max(0.3, floorH - 2.38);
    const header = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.max(0.08, wallT - 0.004), hdrH, Math.max(0.2, winD - 0.004))),
      wallMat
    );
    header.position.set(localX, baseY + 2.38 + hdrH / 2, centerZ);
    const sillTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.14, 0.11, winD + 0.14)), trimMat);
    sillTrim.position.set(localX, baseY + 1.05, centerZ);
    const topTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.14, 0.11, winD + 0.14)), trimMat);
    topTrim.position.set(localX, baseY + 2.36, centerZ);
    const jambF = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.08, 1.32, 0.09)), trimMat);
    jambF.position.set(localX, baseY + 1.71, centerZ + winD / 2 - 0.04);
    const jambB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.08, 1.32, 0.09)), trimMat);
    jambB.position.set(localX, baseY + 1.71, centerZ - winD / 2 + 0.04);
    const glassTransom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.22, winD - 0.14)), windowGlassMat);
    glassTransom.position.set(localX, baseY + 2.22, centerZ);
    parent.add(sill, header, sillTrim, topTrim, jambF, jambB, glassTransom);
  };

  // =========================================================================
  // 1. SHIMLA BASE: Snowy Ridge Plaza, Christ Church & Tactical Post (168, -152)
  // =========================================================================
  {
    const sx = 168;
    const sz = -152;
    const sy = groundHeightAt(sx, sz);
    const shimlaGroup = new THREE.Group();
    shimlaGroup.position.set(sx, sy, sz);

    const plaza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(48, 1.2, 38)), stoneMat);
    plaza.position.set(0, 0.3, 0);
    plaza.receiveShadow = true;

    const snowEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(49, 0.45, 39)), snowMat);
    snowEdge.position.set(0, 0.15, 0);

    const nave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 8.5, 18)), churchYellowMat);
    nave.position.set(0, 5.0, -3);
    nave.castShadow = castShadow;

    const naveRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(8.0, 4.6, 4)), snowMat);
    naveRoof.position.set(0, 11.5, -3);
    naveRoof.rotation.y = Math.PI / 4;
    naveRoof.scale.set(1, 1, 1.6);

    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 17, 5.6)), churchYellowMat);
    tower.position.set(0, 9.2, 7.2);
    tower.castShadow = castShadow;

    const towerTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.1, 0.9, 6.1)), creamTrimMat);
    towerTrim.position.set(0, 17.5, 7.2);

    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.7, 7.6, 4)), snowMat);
    spire.position.set(0, 21.6, 7.2);
    spire.rotation.y = Math.PI / 4;

    const clockFace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.3, 1.3, 0.3, 16)), creamTrimMat);
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 14.5, 10.05);

    const finialCross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 2.2, 0.3)), brassMat);
    finialCross.position.set(0, 26.2, 7.2);

    const baseBunker = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 3.8, 7)), stoneMat);
    baseBunker.position.set(-16, 2.5, -10);
    const radarPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.3, 5, 6)), steelMat);
    radarPole.position.set(-16, 6.8, -10);

    shimlaGroup.add(plaza, snowEdge, nave, naveRoof, tower, towerTrim, spire, clockFace, finialCross, baseBunker, radarPole);

    for (let i = -1; i <= 1; i += 2) {
      const shop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 5.4, 7)), pahadiHouseMat);
      shop.position.set(i * 16, 3.3, 6);
      shop.castShadow = castShadow;
      const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(7.0, 3.2, 4)), snowMat);
      roof.position.set(i * 16, 7.5, 6);
      roof.rotation.y = Math.PI / 4;
      shimlaGroup.add(shop, roof);
    }

    // Shimla Alpine Open-Bay Steel Hangar (+15.5, -10.5)
    {
      const hx = 15.5;
      const hz = -10.5;
      const hangarFloor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(10.8, 0.14, 10.6)),
        warehouseWallMat
      );
      hangarFloor.position.set(hx, 0.94, hz);
      hangarFloor.receiveShadow = true;
      shimlaGroup.add(hangarFloor);

      const postGeo = trackGeo(new THREE.BoxGeometry(0.55, 6.4, 0.55));
      for (const px of [-4.9, 4.9]) {
        for (const pz of [-4.7, 4.7]) {
          const post = new THREE.Mesh(postGeo, steelMat);
          post.position.set(hx + px, 4.1, hz + pz);
          post.castShadow = castShadow;
          shimlaGroup.add(post);
        }
      }
      for (const pz of [-4.7, 0, 4.7]) {
        const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.42, 0.48)), steelMat);
        beam.position.set(hx, 7.25, hz + pz);
        shimlaGroup.add(beam);
      }
      const canopyDeck = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(11.2, 0.34, 11.2)),
        slateMat
      );
      canopyDeck.position.set(hx, 7.62, hz);
      canopyDeck.castShadow = castShadow;
      const snowCap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(10.9, 0.16, 10.9)),
        snowMat
      );
      snowCap.position.set(hx, 7.86, hz);
      const trimStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(11.3, 0.22, 0.25)),
        brassMat
      );
      trimStripe.position.set(hx, 7.45, hz + 5.58);
      const centerCover = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.2, 1.4, 1.25)),
        cedarMat
      );
      centerCover.position.set(hx, 1.68, hz);
      centerCover.castShadow = castShadow;
      centerCover.receiveShadow = true;
      shimlaGroup.add(canopyDeck, snowCap, trimStripe, centerCover);
    }
    scene.add(shimlaGroup);
  }

  // =========================================================================
  // 2. MANALI: Hadimba Devi Pagoda Temple (Snowy) & Gondola (-172, -168)
  // =========================================================================
  {
    const mx = -172;
    const mz = -168;
    const my = groundHeightAt(mx, mz);
    const manaliGroup = new THREE.Group();
    manaliGroup.position.set(mx, my, mz);

    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13, 1.4, 13)), stoneMat);
    plinth.position.set(0, 0.7, 0);
    const sanctum = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 5.2, 9.5)), cedarMat);
    sanctum.position.set(0, 4.0, 0);
    sanctum.castShadow = castShadow;

    const tiers = [
      { y: 7.4, r: 8.6, h: 2.2 },
      { y: 9.8, r: 6.9, h: 2.0 },
      { y: 12.0, r: 5.1, h: 1.9 },
      { y: 14.3, r: 2.6, h: 3.0 },
    ];
    manaliGroup.add(plinth, sanctum);
    tiers.forEach((t, idx) => {
      const roof = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(t.r, t.h, 4)),
        idx === 3 ? snowMat : slateMat
      );
      roof.position.set(0, t.y, 0);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = castShadow;
      manaliGroup.add(roof);
    });

    const kalash = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.65, 10, 8)), brassMat);
    kalash.position.set(0, 16.1, 0);
    manaliGroup.add(kalash);

    const pylon = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 1.1, 18, 6)), steelMat);
    pylon.position.set(-20, 9, -12);
    const crossArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.6, 0.8)), steelMat);
    crossArm.position.set(-20, 17.2, -12);
    const gondola = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.4, 2.2)), redRoofMat);
    gondola.position.set(-23, 14.4, -12);
    manaliGroup.add(pylon, crossArm, gondola);
    scene.add(manaliGroup);
  }

  // =========================================================================
  // 3. KANGRA: Ancient Stone Fort & TDM Courtyard Crates (-176, +36)
  // =========================================================================
  {
    const kx = -176;
    const kz = 36;
    const ky = groundHeightAt(kx, kz);
    const kangraGroup = new THREE.Group();
    kangraGroup.position.set(kx, ky, kz);

    const wallSpecs = [
      { x: 0, z: -15, w: 30, d: 3.2, h: 7.5 },
      { x: -10, z: 15, w: 10, d: 3.2, h: 7.5 },
      { x: 10, z: 15, w: 10, d: 3.2, h: 7.5 },
      { x: -15, z: 0, w: 3.2, d: 30, h: 7.5 },
      { x: 15, z: 0, w: 3.2, d: 30, h: 7.5 },
    ];
    wallSpecs.forEach((ws) => {
      const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ws.w, ws.h, ws.d)), stoneMat);
      wall.position.set(ws.x, ws.h / 2, ws.z);
      wall.castShadow = castShadow;
      wall.receiveShadow = true;
      kangraGroup.add(wall);
    });

    for (const cx of [-15, 15]) {
      for (const cz of [-15, 15]) {
        const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.1, 3.5, 10.5, 10)), stoneMat);
        tower.position.set(cx, 5.2, cz);
        tower.castShadow = castShadow;
        const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.4, 2.4, 10)), slateMat);
        cap.position.set(cx, 11.6, cz);
        kangraGroup.add(tower, cap);
      }
    }

    const keep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 9.5, 8)), stoneMat);
    keep.position.set(0, 4.75, -2);
    keep.castShadow = castShadow;
    const keepRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.6, 0.55, 8.6)), slateMat);
    keepRoof.position.set(0, 9.65, -2);
    kangraGroup.add(keep, keepRoof);

    // Overhead steel warehouse gantry framing the TDM Fort courtyard
    const gantryPostGeo = trackGeo(new THREE.BoxGeometry(0.42, 6.2, 0.42));
    for (const gx of [-11.5, 11.5]) {
      const gPost = new THREE.Mesh(gantryPostGeo, steelMat);
      gPost.position.set(gx, 3.1, 10.5);
      kangraGroup.add(gPost);
    }
    const gantryBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(23.8, 0.65, 0.72)), steelMat);
    gantryBeam.position.set(0, 6.3, 10.5);
    const gantryBanner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.85, 0.82)), brassMat);
    gantryBanner.position.set(0, 6.3, 10.5);
    kangraGroup.add(gantryBeam, gantryBanner);

    const containerColors = [0x1e3a5f, 0x3f4d36, 0x7c2d12, 0x334155];
    const crateOffsets = [
      { x: -8.5, z: 6.5, h: 2.1 },
      { x: 8.5, z: 6.5, h: 2.1 },
      { x: -8.5, z: -9.5, h: 2.1 },
      { x: 8.5, z: -9.5, h: 2.1 },
    ];
    crateOffsets.forEach((co, idx) => {
      const contMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: containerColors[idx % containerColors.length],
          roughness: 0.55,
          metalness: 0.42,
        })
      );
      const container = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.12, co.h, 2.12)), contMat);
      container.position.set(co.x, co.h / 2, co.z);
      container.castShadow = castShadow;
      container.receiveShadow = true;
      const topFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.22, 0.14, 2.22)), steelMat);
      topFrame.position.set(co.x, co.h - 0.05, co.z);
      const ribBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.16, 0.24, 2.16)), brassMat);
      ribBand.position.set(co.x, co.h * 0.54, co.z);
      kangraGroup.add(container, topFrame, ribBand);
    });
    scene.add(kangraGroup);
  }

  // =========================================================================
  // 4. SUJANPUR TIRA: Chaugan Pavilion & Tira Palace Hill (0, -68)
  // =========================================================================
  {
    const tx = 0;
    const tz = -68;
    const ty = groundHeightAt(tx, tz);
    const tiraGroup = new THREE.Group();
    tiraGroup.position.set(tx, ty, tz);

    const palaceBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 6.2, 12)), creamTrimMat);
    palaceBase.position.set(0, 3.1, 0);
    palaceBase.castShadow = castShadow;
    tiraGroup.add(palaceBase);

    for (const dx of [-8.5, 0, 8.5]) {
      const pavilion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 2.8, 3.6, 8)), creamTrimMat);
      pavilion.position.set(dx, 7.9, 0);
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(2.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
        brassMat
      );
      dome.position.set(dx, 9.7, 0);
      tiraGroup.add(pavilion, dome);
    }
    scene.add(tiraGroup);

    const cy = groundHeightAt(0, -12);
    const mossyStoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.stoneMasonry,
        color: 0x9ca38f,
        roughness: 0.94,
        metalness: 0.03,
      })
    );
    const ruinRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(13.5, 17.8, 32)),
      mossyStoneMat
    );
    ruinRing.rotation.x = -Math.PI / 2;
    ruinRing.position.set(0, cy + 0.04, -12);
    ruinRing.receiveShadow = true;
    scene.add(ruinRing);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bx = Math.cos(a) * 16;
      const bz = -12 + Math.sin(a) * 16;
      const rot = a + Math.PI / 2;
      const ruinCluster = new THREE.Group();
      ruinCluster.position.set(bx, cy, bz);
      ruinCluster.rotation.y = rot;

      const plinthBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 1.35, 1.4)), stoneMat);
      plinthBlock.position.set(0, 0.675, 0);
      plinthBlock.castShadow = castShadow;
      plinthBlock.receiveShadow = true;

      const leftPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 2.25, 1.2)), mossyStoneMat);
      leftPillar.position.set(-1.55, 1.125, 0);
      leftPillar.castShadow = castShadow;

      const rightPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 1.85, 1.2)), stoneMat);
      rightPillar.position.set(1.55, 0.925, 0);
      rightPillar.castShadow = castShadow;

      const brokenLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.42, 1.05)), creamTrimMat);
      brokenLintel.position.set(-0.7, 2.15, 0);
      brokenLintel.rotation.z = -0.14;

      ruinCluster.add(plinthBlock, leftPillar, rightPillar, brokenLintel);
      scene.add(ruinCluster);
    }
  }

  // =========================================================================
  // 5. HAMIRPUR: Ridge Compound & Elevated Water Tower (+168, +48)
  // =========================================================================
  {
    const hx = 168;
    const hz = 48;
    const hy = groundHeightAt(hx, hz);
    const hamirGroup = new THREE.Group();
    hamirGroup.position.set(hx, hy, hz);

    for (const off of [{ x: -11, z: -7 }, { x: 11, z: 7 }]) {
      const block = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 5.2, 7.5)), pahadiHouseMat);
      block.position.set(off.x, 2.6, off.z);
      block.castShadow = castShadow;
      const tinRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.8, 0.7, 8.2)), redRoofMat);
      tinRoof.position.set(off.x, 5.5, off.z);
      hamirGroup.add(block, tinRoof);
    }

    const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 4.5, 12)), steelMat);
    tank.position.set(0, 12.5, -10);
    hamirGroup.add(tank);
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-12.4, -7.6]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 11, 6)), stoneMat);
        leg.position.set(lx, 5.5, lz);
        hamirGroup.add(leg);
      }
    }
    scene.add(hamirGroup);
  }

  // =========================================================================
  // 6. UNA STEEL BRIDGE + MANALI & MANDI DEODAR WOODEN BRIDGES + SUPPLY DEPOT
  // =========================================================================
  {
    const prayerColors = [0xef4444, 0xfacc15, 0x3b82f6, 0x22c55e, 0xf8fafc];
    const flagMats = prayerColors.map((c) =>
      trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0.04, side: THREE.DoubleSide }))
    );

    for (const br of BRIDGE_SPECS) {
      if (br.style === 'steel') {
        const bridgeGroup = new THREE.Group();
        bridgeGroup.position.set(br.rx, br.deckY, br.z);

        const spanLen = br.halfW * 2;
        const deckW = br.halfD * 2;
        // Planked asphalt-over-timber suspension deck flush at br.deckY
        const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanLen, 0.52, deckW)), stoneMat);
        deck.position.set(0, -0.26, 0);
        deck.receiveShadow = true;
        bridgeGroup.add(deck);

        const edgeBeamMat = trackMat(
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 })
        );
        const cableMat = trackMat(
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.88 })
        );

        // Steel I-beam stringers + side safety guardrails + red/white reflectors
        for (const sz of [-(br.halfD - 0.25), br.halfD - 0.25]) {
          const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanLen, 0.45, 0.34)), edgeBeamMat);
          beam.position.set(0, -0.25, sz);
          const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanLen, 0.14, 0.14)), steelMat);
          rail.position.set(0, 1.05, sz);
          bridgeGroup.add(beam, rail);
        }

        // Twin A-frame Suspension Towers on banks + bank anchor piers
        const towerX = br.halfW - 4.5;
        const towerH = 10.6;
        for (const tx of [-towerX, towerX]) {
          for (const sz of [-(br.halfD - 0.35), br.halfD - 0.35]) {
            const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, towerH, 0.65)), steelMat);
            pylon.position.set(tx, towerH * 0.5 - 0.5, sz);
            pylon.castShadow = castShadow;
            const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 3.6, 1.8)), stoneMat);
            pier.position.set(tx, -2.0, sz);
            bridgeGroup.add(pylon, pier);
          }
          const topCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.65, deckW + 0.4)), steelMat);
          topCap.position.set(tx, towerH - 0.6, 0);
          const midBrace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.45, deckW)), edgeBeamMat);
          midBrace.position.set(tx, 5.4, 0);
          bridgeGroup.add(topCap, midBrace);
        }

        // Catenary main suspension cables sweeping over tower saddles + vertical suspender hangers
        for (const sz of [-(br.halfD - 0.35), br.halfD - 0.35]) {
          const pts: THREE.Vector3[] = [];
          const steps = 24;
          for (let s = 0; s <= steps; s++) {
            const x = -br.halfW + (s / steps) * spanLen;
            let y: number;
            if (Math.abs(x) <= towerX) {
              const t = x / towerX; // -1..1
              y = 2.4 + (towerH - 2.9) * (t * t);
            } else {
              const outerT = (Math.abs(x) - towerX) / (br.halfW - towerX);
              y = towerH - 0.5 - outerT * (towerH - 1.2);
            }
            pts.push(new THREE.Vector3(x, y, sz));
          }
          const cableCurve = new THREE.CatmullRomCurve3(pts);
          const cableMesh = new THREE.Mesh(
            trackGeo(new THREE.TubeGeometry(cableCurve, 28, 0.09, 6, false)),
            cableMat
          );
          cableMesh.castShadow = castShadow;
          bridgeGroup.add(cableMesh);

          for (let hx = -towerX + 3.2; hx <= towerX - 3.2; hx += 3.2) {
            const t = hx / towerX;
            const cableY = 2.4 + (towerH - 2.9) * (t * t);
            const hLen = Math.max(0.5, cableY - 0.1);
            const hanger = new THREE.Mesh(
              trackGeo(new THREE.CylinderGeometry(0.035, 0.035, hLen, 5)),
              cableMat
            );
            hanger.position.set(hx, hLen * 0.5, sz);
            bridgeGroup.add(hanger);

            const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.15, 0.14)), edgeBeamMat);
            post.position.set(hx, 0.52, sz);
            bridgeGroup.add(post);
          }

          // Prayer flags strung along the main suspension handrail
          for (let f = -16; f <= 16; f += 3.2) {
            const sag = (1 - (f * f) / 280) * 0.25;
            const flag = new THREE.Mesh(
              trackGeo(new THREE.PlaneGeometry(0.46, 0.36)),
              flagMats[Math.abs(Math.round(f)) % flagMats.length]
            );
            flag.position.set(f, 0.92 - sag, sz * 1.03);
            bridgeGroup.add(flag);
          }
        }
        scene.add(bridgeGroup);
      } else {
        // Traditional Himachal Deodar Timber Truss Bridge with bank ramps & Himalayan prayer flags
        const woodBridge = new THREE.Group();
        const spanW = br.halfW * 2 - 7.2;
        const deckW = br.halfD * 2;

        const mainDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanW, 0.42, deckW)), cedarMat);
        mainDeck.position.set(br.rx, br.deckY - 0.21, br.z);
        mainDeck.castShadow = castShadow;
        mainDeck.receiveShadow = true;
        woodBridge.add(mainDeck);

        // Sloped stone/timber approach ramps connecting bridge deck flush into both riverbanks
        for (const sideSign of [-1, 1]) {
          const edgeX = br.rx + sideSign * br.halfW;
          const innerX = br.rx + sideSign * (br.halfW - 3.6);
          const edgeY = groundHeightAt(edgeX, br.z);
          const dy = br.deckY - edgeY;
          const rampLen = Math.hypot(3.6, dy);
          const ramp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rampLen + 0.3, 0.45, deckW)), cedarMat);
          ramp.position.set((edgeX + innerX) * 0.5, (edgeY + br.deckY) * 0.5 - 0.22, br.z);
          ramp.rotation.z = sideSign > 0 ? -Math.atan2(dy, 3.6) : Math.atan2(dy, 3.6);
          ramp.receiveShadow = true;
          const abutment = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 3.8, deckW + 0.5)), stoneMat);
          abutment.position.set(innerX, br.deckY - 1.9, br.z);
          woodBridge.add(ramp, abutment);
        }

        // Riverbed timber pilings + side railings + festive prayer flags
        const postGeo = trackGeo(new THREE.BoxGeometry(0.32, 4.6, 0.32));
        for (let px = -14; px <= 14; px += 7) {
          for (const sz of [-(br.halfD - 0.32), br.halfD - 0.32]) {
            const piling = new THREE.Mesh(postGeo, cedarMat);
            piling.position.set(br.rx + px, br.deckY - 0.7, br.z + sz);
            piling.castShadow = castShadow;
            woodBridge.add(piling);
          }
          const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.38, deckW + 0.4)), cedarMat);
          beam.position.set(br.rx + px, br.deckY - 0.52, br.z);
          woodBridge.add(beam);
        }
        for (const sz of [-(br.halfD - 0.32), br.halfD - 0.32]) {
          const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanW + 1.2, 0.18, 0.22)), cedarMat);
          topRail.position.set(br.rx, br.deckY + 1.15, br.z + sz);
          const midRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanW + 1.2, 0.14, 0.16)), cedarMat);
          midRail.position.set(br.rx, br.deckY + 0.62, br.z + sz);
          woodBridge.add(topRail, midRail);

          for (let f = -12; f <= 12; f += 3) {
            const sag = (1 - (f * f) / 196) * 0.22;
            const flag = new THREE.Mesh(
              trackGeo(new THREE.PlaneGeometry(0.45, 0.38)),
              flagMats[Math.abs(f) % flagMats.length]
            );
            flag.position.set(br.rx + f, br.deckY + 1.0 - sag, br.z + sz * 1.04);
            woodBridge.add(flag);
          }
        }
        scene.add(woodBridge);
      }
    }

    const ux = 6;
    const uz = 184;
    const uy = groundHeightAt(ux, uz);
    const containerColors = [0x1d4ed8, 0xb91c1c, 0xd97706];
    for (let i = 0; i < 3; i++) {
      const cx = ux + (i - 1) * 14;
      const cz = uz + (i % 2 === 0 ? -6 : 7);
      const cMat = trackMat(
        new THREE.MeshStandardMaterial({ color: containerColors[i], roughness: 0.55, metalness: 0.45 })
      );
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 3.6, 3.8)), cMat);
      box.position.set(cx, uy + 1.8, cz);
      box.castShadow = castShadow;
      scene.add(box);
    }
  }

  // =========================================================================
  // 7. ENTERABLE 1 & 2-STORY DOUBLE-ROOM PAHADI HOUSES + STAIRS + WINDOWS + DOORS
  // =========================================================================
  {
    const wallT = 0.48;
    const doorW = 2.1;
    const doorPanelGeo = trackGeo(new THREE.BoxGeometry(doorW - 0.08, 2.85, 0.16));

    for (const hs of houses) {
      const W = hs.width;
      const D = hs.depth;
      const floorH = hs.floorH;
      const doorLocalX = hs.doorLocalX;
      const y1Local = 0.36;
      const y2Local = 0.36 + floorH;

      const house = new THREE.Group();
      house.position.set(hs.hx, hs.hy, hs.hz);
      house.rotation.y = hs.rotY;

      // Deep Stone Plinth (14m deep down into mountain slopes) + 6-tier Front Stone Staircase matching colliders 1:1
      const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(W, 14.0, D)), stoneMat);
      floor.position.set(0, y1Local - 7.0, 0);
      floor.receiveShadow = true;
      house.add(floor);

      const doorStoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW + 0.65, 14.0, 0.90)), stoneMat);
      doorStoop.position.set(doorLocalX, y1Local - 7.0, D / 2 + 0.24);
      doorStoop.receiveShadow = true;
      house.add(doorStoop);

      for (let st = 1; st <= 5; st++) {
        const stepZ = D / 2 + 0.25 + st * 0.60;
        const stepY = y1Local - st * 0.32;
        const stepW = doorW + 0.70 + st * 0.14;
        const stepMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(stepW, 12.0, 0.80)), stoneMat);
        stepMesh.position.set(doorLocalX, stepY - 6.0, stepZ);
        stepMesh.receiveShadow = true;
        house.add(stepMesh);
      }

      // 1F Front Wall (+Z) split around door at doorLocalX = -2.1
      const leftFrontW = doorLocalX - doorW / 2 - (-W / 2);
      const rightFrontW = W / 2 - (doorLocalX + doorW / 2);
      if (leftFrontW > 0.25) {
        const fl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leftFrontW, floorH + 0.8, wallT)), pahadiHouseMat);
        fl.position.set(-W / 2 + leftFrontW / 2, y1Local + floorH / 2 - 0.4, D / 2 - wallT / 2);
        fl.castShadow = castShadow;
        fl.receiveShadow = true;
        house.add(fl);
      }
      const rightFrontCenterX = doorLocalX + doorW / 2 + rightFrontW / 2;
      addWindowedWallX(
        house,
        rightFrontCenterX,
        D / 2 - wallT / 2,
        rightFrontW,
        wallT,
        Math.min(2.3, rightFrontW - 1.1),
        y1Local,
        floorH,
        pahadiHouseMat,
        cedarMat
      );
      // Lintel above front door
      const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW + 0.2, floorH - 2.85, wallT)), cedarMat);
      lintel.position.set(doorLocalX, y1Local + 2.85 + (floorH - 2.85) / 2, D / 2 - wallT / 2);
      house.add(lintel);

      // 1F Back Wall (-Z) with two room windows
      addWindowedWallX(house, -W / 4, -D / 2 + wallT / 2, W / 2, wallT, 2.1, y1Local, floorH, pahadiHouseMat, cedarMat);
      addWindowedWallX(house, W / 4, -D / 2 + wallT / 2, W / 2, wallT, 2.1, y1Local, floorH, pahadiHouseMat, cedarMat);

      // 1F Side Walls (-X / +X) with centered windows
      addWindowedWallZ(house, -W / 2 + wallT / 2, 0, D, wallT, 2.3, y1Local, floorH, pahadiHouseMat, cedarMat);
      addWindowedWallZ(house, W / 2 - wallT / 2, 0, D, wallT, 2.3, y1Local, floorH, pahadiHouseMat, cedarMat);

      // 1F Interior Double-Room Divider Wall along X = +0.2 with central open archway
      const archHalf = 1.15;
      const divSegD = (D - wallT * 2) / 2 - archHalf;
      if (divSegD > 0.35) {
        const divGeo = trackGeo(new THREE.BoxGeometry(0.34, floorH, divSegD));
        const d1 = new THREE.Mesh(divGeo, cedarMat);
        d1.position.set(0.2, y1Local + floorH / 2, -D / 2 + wallT + divSegD / 2);
        const d2 = new THREE.Mesh(divGeo, cedarMat);
        d2.position.set(0.2, y1Local + floorH / 2, D / 2 - wallT - divSegD / 2);
        const archHdr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.9, archHalf * 2)), cedarMat);
        archHdr.position.set(0.2, y1Local + floorH - 0.45, 0);
        house.add(d1, d2, archHdr);
      }

      // Front Door (swings 2-way away from opener via localPlusZ normal)
      const doorPivot = new THREE.Group();
      doorPivot.position.set(doorLocalX - doorW / 2, y1Local + 0.02, D / 2 - wallT / 2);
      const doorPanel = new THREE.Mesh(doorPanelGeo, doorMat);
      doorPanel.position.set((doorW - 0.08) / 2, 1.425, 0);
      doorPanel.castShadow = castShadow;
      doorPivot.add(doorPanel);
      house.add(doorPivot);

      const housePlusZX = Math.sin(hs.rotY);
      const housePlusZZ = Math.cos(hs.rotY);
      doors.push({
        id: hs.doorId,
        pivot: doorPivot,
        doorX: hs.doorX,
        doorY: hs.doorY,
        doorZ: hs.doorZ,
        closedYaw: 0,
        openYaw: Math.PI * 0.56,
        currentYaw: 0,
        open: false,
        colliderIndex: hs.doorColliderIndex,
        localPlusZX: housePlusZX,
        localPlusZZ: housePlusZZ,
      });

      if (hs.stories === 2) {
        // 12-Step Interior Staircase + entry step + compact rear under-stair soffit + Brass Nosing (1:1 with colliders)
        const stairSteps = 12;
        const stairStartZ = 1.70;
        const stairEndZ = -2.35;
        const stepSpan = (stairStartZ - stairEndZ) / stairSteps;
        const entryTread = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 0.24, 0.85)), cedarMat);
        entryTread.position.set(-3.45, y1Local + 0.04, 1.90);
        entryTread.receiveShadow = true;
        house.add(entryTread);

        const stepGeo = trackGeo(new THREE.BoxGeometry(2.25, 0.30, stepSpan + 0.20));
        const nosingGeo = trackGeo(new THREE.BoxGeometry(2.25, 0.05, 0.09));
        for (let st = 1; st <= stairSteps; st++) {
          const frac = st / stairSteps;
          const sz = stairStartZ - (st - 0.5) * stepSpan;
          const sy = y1Local + frac * floorH;
          const tread = new THREE.Mesh(stepGeo, cedarMat);
          tread.position.set(-3.45, sy - 0.15, sz);
          tread.castShadow = castShadow;
          tread.receiveShadow = true;
          const nosing = new THREE.Mesh(nosingGeo, creamTrimMat);
          nosing.position.set(-3.45, sy - 0.01, sz + stepSpan * 0.42);
          house.add(tread, nosing);
        }
        // Under-stair 1F enclosed bulkhead matching worldColliders
        const soffit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 1.95, 0.80)), stoneMat);
        soffit.position.set(-3.45, y1Local + 0.975, -2.05);
        soffit.castShadow = castShadow;
        soffit.receiveShadow = true;
        house.add(soffit);

        // Stairwell Handrail + 2F Balustrade & Warm Lantern
        const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.12, 5.2)), brassMat);
        rail.position.set(-2.22, y1Local + floorH * 0.55 + 0.65, -0.35);
        rail.rotation.x = Math.atan2(floorH, stairStartZ - stairEndZ);
        const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.96, 3.6)), cedarMat);
        topRail.position.set(-2.22, y2Local + 0.48, -0.25);
        const stairLamp = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.16, 8, 8)),
          trackMat(new THREE.MeshBasicMaterial({ color: 0xfde68a }))
        );
        stairLamp.position.set(-4.35, y1Local + floorH - 0.45, -0.6);
        house.add(rail, topRail, stairLamp);

        // 2nd Floor Walkable Slabs (aligned 1:1 with staircase opening!)
        const slabStartX = -2.22;
        const rightHalfW = W / 2 - slabStartX;
        const slabR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rightHalfW, 0.28, D - 0.2)), cedarMat);
        slabR.position.set(slabStartX + rightHalfW / 2, y2Local - 0.14, 0);
        slabR.receiveShadow = true;
        const slabBackL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.10, 0.28, 2.25)), cedarMat);
        slabBackL.position.set(-3.70, y2Local - 0.14, -3.18);
        slabBackL.receiveShadow = true;
        const slabFrontL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.10, 0.28, 2.65)), cedarMat);
        slabFrontL.position.set(-3.70, y2Local - 0.14, 2.88);
        slabFrontL.receiveShadow = true;
        house.add(slabR, slabBackL, slabFrontL);

        // 2F Exterior Walls with Windows
        addWindowedWallX(house, -W / 4, D / 2 - wallT / 2, W / 2, wallT, 2.2, y2Local, floorH, pahadiHouseMat, cedarMat);
        addWindowedWallX(house, W / 4, D / 2 - wallT / 2, W / 2, wallT, 2.2, y2Local, floorH, pahadiHouseMat, cedarMat);
        addWindowedWallX(house, -W / 4, -D / 2 + wallT / 2, W / 2, wallT, 2.2, y2Local, floorH, pahadiHouseMat, cedarMat);
        addWindowedWallX(house, W / 4, -D / 2 + wallT / 2, W / 2, wallT, 2.2, y2Local, floorH, pahadiHouseMat, cedarMat);
        addWindowedWallZ(house, -W / 2 + wallT / 2, 0, D, wallT, 2.4, y2Local, floorH, pahadiHouseMat, cedarMat);
        addWindowedWallZ(house, W / 2 - wallT / 2, 0, D, wallT, 2.4, y2Local, floorH, pahadiHouseMat, cedarMat);

        // 2F Interior Divider Wall with Archway
        if (divSegD > 0.35) {
          const divGeo2 = trackGeo(new THREE.BoxGeometry(0.34, floorH, divSegD));
          const d2a = new THREE.Mesh(divGeo2, cedarMat);
          d2a.position.set(0.2, y2Local + floorH / 2, -D / 2 + wallT + divSegD / 2);
          const d2b = new THREE.Mesh(divGeo2, cedarMat);
          d2b.position.set(0.2, y2Local + floorH / 2, D / 2 - wallT - divSegD / 2);
          const archHdr2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.9, archHalf * 2)), cedarMat);
          archHdr2.position.set(0.2, y2Local + floorH - 0.45, 0);
          house.add(d2a, d2b, archHdr2);
        }

        // 2F Roof & Chimney
        const roof2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(Math.max(W, D) * 0.78, 3.1, 4)), hs.snowy ? snowMat : slateMat);
        roof2.position.set(0, y2Local + floorH + 1.45, 0);
        roof2.rotation.y = Math.PI / 4;
        roof2.castShadow = castShadow;
        const chimney2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 2.5, 0.75)), stoneMat);
        chimney2.position.set(2.8, y2Local + floorH + 1.5, -1.8);
        house.add(roof2, chimney2);
      } else {
        // 1-Story Roof & Chimney
        const roof1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(Math.max(W, D) * 0.76, 2.7, 4)), hs.snowy ? snowMat : slateMat);
        roof1.position.set(0, y1Local + floorH + 1.3, 0);
        roof1.rotation.y = Math.PI / 4;
        roof1.castShadow = castShadow;
        const chimney1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 2.2, 0.65)), stoneMat);
        chimney1.position.set(2.3, y1Local + floorH + 1.4, -1.5);
        house.add(roof1, chimney1);
      }

      scene.add(house);
    }
  }

  // =========================================================================
  // 7B. TACTICAL ENTERABLE WAREHOUSES (6 Districts)
  // =========================================================================
  {
    const whDoorW = 2.8;
    const whDoorPanelGeo = trackGeo(new THREE.BoxGeometry(whDoorW - 0.1, 3.15, 0.18));

    for (const wh of warehouses) {
      const W = wh.width;
      const D = wh.depth;
      const H = wh.height;
      const y1Local = 0.36;
      const sideFrontW = (W - whDoorW) / 2;

      const whGroup = new THREE.Group();
      whGroup.position.set(wh.wx, wh.wy, wh.wz);
      whGroup.rotation.y = wh.rotY;

      const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(W, 14.0, D)), stoneMat);
      plinth.position.set(0, y1Local - 7.0, 0);
      plinth.receiveShadow = true;
      whGroup.add(plinth);

      // Front & Back 4-step stone entry stairs matching worldColliders 1:1
      for (const zSign of [1, -1]) {
        const stoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(whDoorW + 0.65, 14.0, 0.88)), stoneMat);
        stoop.position.set(0, y1Local - 7.0, zSign * (D / 2 + 0.24));
        stoop.receiveShadow = true;
        whGroup.add(stoop);
        for (let st = 1; st <= 4; st++) {
          const stepZ = zSign * (D / 2 + 0.25 + st * 0.58);
          const stepY = y1Local - st * 0.32;
          const stepW = whDoorW + 0.70 + st * 0.14;
          const stepMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(stepW, 12.0, 0.78)), stoneMat);
          stepMesh.position.set(0, stepY - 6.0, stepZ);
          stepMesh.receiveShadow = true;
          whGroup.add(stepMesh);
        }
      }

      // Side walls with high window openings
      addWindowedWallZ(whGroup, -W / 2 + 0.25, 0, D, 0.52, 3.0, y1Local, H, warehouseWallMat, steelMat);
      addWindowedWallZ(whGroup, W / 2 - 0.25, 0, D, 0.52, 3.0, y1Local, H, warehouseWallMat, steelMat);

      // Front (+Z) & Back (-Z) walls with 2.8m center door frames
      for (const zSign of [1, -1]) {
        const zWall = zSign * (D / 2 - 0.25);
        const sideWallGeo = trackGeo(new THREE.BoxGeometry(sideFrontW, H, 0.52));
        const wL = new THREE.Mesh(sideWallGeo, warehouseWallMat);
        wL.position.set(-whDoorW / 2 - sideFrontW / 2, y1Local + H / 2, zWall);
        wL.castShadow = castShadow;
        const wR = new THREE.Mesh(sideWallGeo, warehouseWallMat);
        wR.position.set(whDoorW / 2 + sideFrontW / 2, y1Local + H / 2, zWall);
        wR.castShadow = castShadow;
        const lint = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(whDoorW + 0.2, H - 3.2, 0.52)), steelMat);
        lint.position.set(0, y1Local + 3.2 + (H - 3.2) / 2, zWall);
        whGroup.add(wL, wR, lint);
      }

      // Roof Deck & Trusses
      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(W + 0.8, 0.45, D + 0.8)),
        wh.snowy ? snowMat : slateMat
      );
      roof.position.set(0, y1Local + H + 0.2, 0);
      roof.castShadow = castShadow;
      const ridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(W + 0.4, 1.3, 3.4)), steelMat);
      ridge.position.set(0, y1Local + H + 0.9, 0);
      whGroup.add(roof, ridge);

      // Interior tactical cover crates
      for (const cr of [{ x: -3.8, z: -1.6 }, { x: 3.8, z: 1.6 }]) {
        const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.6, 1.5)), cedarMat);
        crate.position.set(cr.x, y1Local + 0.8, cr.z);
        crate.castShadow = castShadow;
        crate.receiveShadow = true;
        whGroup.add(crate);
      }

      const whPlusZX = Math.sin(wh.rotY);
      const whPlusZZ = Math.cos(wh.rotY);

      // Front Door (+Z) swings 2-way away from opener
      const fPivot = new THREE.Group();
      fPivot.position.set(-whDoorW / 2, y1Local + 0.02, D / 2 - 0.25);
      const fPanel = new THREE.Mesh(whDoorPanelGeo, steelMat);
      fPanel.position.set((whDoorW - 0.1) / 2, 1.58, 0);
      fPivot.add(fPanel);
      whGroup.add(fPivot);
      doors.push({
        id: wh.frontDoorId,
        pivot: fPivot,
        doorX: wh.frontDoorX,
        doorY: wh.frontDoorY,
        doorZ: wh.frontDoorZ,
        closedYaw: 0,
        openYaw: Math.PI * 0.56,
        currentYaw: 0,
        open: false,
        colliderIndex: wh.frontDoorColliderIndex,
        localPlusZX: whPlusZX,
        localPlusZZ: whPlusZZ,
      });

      // Back Door (-Z) swings 2-way away from opener
      const bPivot = new THREE.Group();
      bPivot.position.set(-whDoorW / 2, y1Local + 0.02, -D / 2 + 0.25);
      const bPanel = new THREE.Mesh(whDoorPanelGeo, steelMat);
      bPanel.position.set((whDoorW - 0.1) / 2, 1.58, 0);
      bPivot.add(bPanel);
      whGroup.add(bPivot);
      doors.push({
        id: wh.backDoorId,
        pivot: bPivot,
        doorX: wh.backDoorX,
        doorY: wh.backDoorY,
        doorZ: wh.backDoorZ,
        closedYaw: 0,
        openYaw: -Math.PI * 0.56,
        currentYaw: 0,
        open: false,
        colliderIndex: wh.backDoorColliderIndex,
        localPlusZX: whPlusZX,
        localPlusZZ: whPlusZZ,
      });

      scene.add(whGroup);
    }
  }

  // =========================================================================
  // 7C. CLIMBABLE SNIPER WATCHTOWERS ("TAWERES" - 8 Strategic Peaks)
  // =========================================================================
  {
    for (const wt of watchtowers) {
      const S = wt.size;
      const deckH = wt.deckHeight;
      const wtGroup = new THREE.Group();
      wtGroup.position.set(wt.tx, wt.ty, wt.tz);
      wtGroup.rotation.y = wt.rotY;

      // Ground concrete plinth
      const basePad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(S + 0.5, 0.9, S + 0.5)), stoneMat);
      basePad.position.set(0, -0.15, 0);
      basePad.receiveShadow = true;
      wtGroup.add(basePad);

      // 4 Corner Support Pillars (up to canopy)
      const pillarGeo = trackGeo(new THREE.BoxGeometry(0.5, deckH + 3.5, 0.5));
      for (const px of [-S / 2 + 0.3, S / 2 - 0.3]) {
        for (const pz of [-S / 2 + 0.3, S / 2 - 0.3]) {
          const p = new THREE.Mesh(pillarGeo, cedarMat);
          p.position.set(px, (deckH + 3.5) / 2, pz);
          p.castShadow = castShadow;
          wtGroup.add(p);
        }
      }

      // Elevated Sniper Deck + Entry Landing
      const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(S, 0.34, S)), cedarMat);
      deck.position.set(0, deckH - 0.17, 0);
      deck.castShadow = castShadow;
      deck.receiveShadow = true;
      const entryLanding = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.32, 1.9)), cedarMat);
      entryLanding.position.set(S / 2 + 0.4, deckH - 0.17, -1.5);
      wtGroup.add(deck, entryLanding);

      // 12-Step Exterior Wooden Staircase on +X Side with High-Contrast Nosing
      const stairX = S / 2 + 1.15;
      const numSteps = 12;
      const zStart = 2.6;
      const zEnd = -2.0;
      const dzStep = (zStart - zEnd) / numSteps;
      const stepGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.28, dzStep + 0.22));
      const wtNosingGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.05, 0.08));
      for (let st = 1; st <= numSteps; st++) {
        const sy = 0.3 + (st / numSteps) * (deckH - 0.3);
        const sz = zStart - (st - 0.5) * dzStep;
        const step = new THREE.Mesh(stepGeo, cedarMat);
        step.position.set(stairX, sy - 0.14, sz);
        step.receiveShadow = true;
        const wtNosing = new THREE.Mesh(wtNosingGeo, brassMat);
        wtNosing.position.set(stairX, sy - 0.01, sz + dzStep * 0.4);
        wtGroup.add(step, wtNosing);
      }

      // Waist-High Sniper Cover Parapets (1.05m tall around deck)
      const pN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(S, 1.05, 0.34)), pahadiHouseMat);
      pN.position.set(0, deckH + 0.525, -S / 2 + 0.2);
      const pS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(S, 1.05, 0.34)), pahadiHouseMat);
      pS.position.set(0, deckH + 0.525, S / 2 - 0.2);
      const pW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 1.05, S)), pahadiHouseMat);
      pW.position.set(-S / 2 + 0.2, deckH + 0.525, 0);
      const pE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 1.05, 2.5)), pahadiHouseMat);
      pE.position.set(S / 2 - 0.2, deckH + 0.525, 1.1);
      wtGroup.add(pN, pS, pW, pE);

      // Watchtower Roof Canopy
      const canopy = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(S * 0.85, 1.9, 4)),
        wt.snowy ? snowMat : redRoofMat
      );
      canopy.position.set(0, deckH + 4.1, 0);
      canopy.rotation.y = Math.PI / 4;
      canopy.castShadow = castShadow;
      wtGroup.add(canopy);

      scene.add(wtGroup);
    }
  }

  // =========================================================================
  // 8. REALISTIC BOTANICAL DEODAR PINE TREES (Branch-Fan Alpha Cutout Clusters + Wind Sway)
  // =========================================================================
  const treeCount = trees.length;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.10, 0.72, 10.4, 10));
  trunkGeo.translate(0, 5.2, 0);
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pineBark,
      normalMap: textures.pineBarkNormal,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const boughCards = isLite ? 5 : 8;
  const bough1Geo = trackGeo(createLayeredBoughGeometry(3.75, 2.25, 4.35, boughCards));
  const bough2Geo = trackGeo(createLayeredBoughGeometry(2.85, 1.85, 6.75, boughCards));
  const bough3Geo = trackGeo(createLayeredBoughGeometry(1.82, 1.32, 9.05, boughCards));

  const windUniforms = { uWindTime: { value: 0 } };
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pineBranchAlpha,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.01,
    })
  );
  foliageMat.customProgramCacheKey = () => 'deodar_wind_v1';
  foliageMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.vertexShader = `uniform float uWindTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float wPhase = 0.0;
      #ifdef USE_INSTANCING
        wPhase = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.29;
      #endif
      float wMask = max(0.0, transformed.y - 1.5);
      transformed.x += sin(uWindTime * 1.35 + wPhase + transformed.y * 0.42) * (wMask * 0.016);
      transformed.z += cos(uWindTime * 1.05 + wPhase * 0.8) * (wMask * 0.012);`
    );
  };

  const bough1Inst = new THREE.InstancedMesh(bough1Geo, foliageMat, treeCount);
  const bough2Inst = new THREE.InstancedMesh(bough2Geo, foliageMat, treeCount);
  const bough3Inst = new THREE.InstancedMesh(bough3Geo, foliageMat, treeCount);
  trunkInst.castShadow = castShadow;
  // Skip alpha-tested DoubleSide foliage card shadow pass (major GPU FPS win in forests)
  bough1Inst.castShadow = false;
  bough1Inst.onBeforeRender = () => {
    windUniforms.uWindTime.value = performance.now() * 0.001;
  };

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i];
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(tr.rotX, tr.rotY, 0);
    dummy.scale.set(tr.scale, tr.scale, tr.scale);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(i, dummy.matrix);
    bough1Inst.setMatrixAt(i, dummy.matrix);
    bough2Inst.setMatrixAt(i, dummy.matrix);
    bough3Inst.setMatrixAt(i, dummy.matrix);

    const isSnowTree = tr.z < -95 && tr.y > 14.8;
    const hueJitter = (tr.seed % 4) * 0.009;
    // Vertical sunlit Deodar gradient: rich deep forest base -> sunlit mid-pine -> vibrant emerald crown
    tint.setHSL(0.32 + hueJitter, 0.3, 0.62 + (tr.seed % 3) * 0.06);
    bough1Inst.setColorAt(i, tint);

    if (isSnowTree) {
      tint.setRGB(0.88, 0.93, 0.98);
    } else {
      tint.setHSL(0.3 + hueJitter, 0.34, 0.78 + (tr.seed % 3) * 0.06);
    }
    bough2Inst.setColorAt(i, tint);
    if (isSnowTree) {
      tint.setRGB(0.97, 0.99, 1.0);
    } else {
      tint.setHSL(0.275 + hueJitter, 0.38, 0.92 + (tr.seed % 2) * 0.05);
    }
    bough3Inst.setColorAt(i, tint);
  }
  [trunkInst, bough1Inst, bough2Inst, bough3Inst].forEach((inst) => {
    inst.count = treeCount;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  });
  scene.add(trunkInst, bough1Inst, bough2Inst, bough3Inst);

  // =========================================================================
  // 8B. HIMACHAL APPLE ORCHARDS ("SEB KE BAGICHE" - 3 Districts, Instanced)
  // =========================================================================
  {
    const allAppleTrees = orchards.flatMap((o) => o.trees);
    if (allAppleTrees.length > 0) {
      const appleTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 2.6, 8));
      appleTrunkGeo.translate(0, 1.3, 0);
      const ws = 16;
      const hs = 12;
      const appleCrownGeo = trackGeo(new THREE.SphereGeometry(1.72, ws, hs));
      const acPos = appleCrownGeo.attributes.position;
      for (let i = 0; i < acPos.count; i++) {
        const vx = acPos.getX(i);
        const vy = acPos.getY(i);
        const vz = acPos.getZ(i);
        const lobe =
          1 +
          0.13 * Math.sin(vx * 1.65) * Math.cos(vz * 1.65) +
          0.08 * Math.cos(vy * 2.15 + vx * 0.95) -
          0.05 * Math.sin(vz * 2.35);
        acPos.setXYZ(i, vx * lobe * 1.14, vy * lobe * 0.84, vz * lobe * 1.10);
      }
      acPos.needsUpdate = true;
      appleCrownGeo.computeVertexNormals();
      // Weld normals across sphere longitude seam so zero vertical shading line appears
      const acNorm = appleCrownGeo.attributes.normal;
      for (let iy = 0; iy <= hs; iy++) {
        const a = iy * (ws + 1);
        const b = a + ws;
        if (iy === 0 || iy === hs) {
          const py = iy === 0 ? 1 : -1;
          for (let ix = 0; ix <= ws; ix++) {
            acNorm.setXYZ(a + ix, 0, py, 0);
          }
        } else {
          let sx = acNorm.getX(a) + acNorm.getX(b);
          let sy = acNorm.getY(a) + acNorm.getY(b);
          let sz = acNorm.getZ(a) + acNorm.getZ(b);
          const sl = Math.hypot(sx, sy, sz) || 1;
          sx /= sl;
          sy /= sl;
          sz /= sl;
          acNorm.setXYZ(a, sx, sy, sz);
          acNorm.setXYZ(b, sx, sy, sz);
        }
      }
      acNorm.needsUpdate = true;
      const acCols = new Float32Array(acPos.count * 3);
      for (let i = 0; i < acPos.count; i++) {
        const ny = acNorm.getY(i);
        const ao = THREE.MathUtils.clamp(0.76 + ny * 0.24, 0.58, 1.04);
        acCols[i * 3] = ao;
        acCols[i * 3 + 1] = ao;
        acCols[i * 3 + 2] = ao;
      }
      appleCrownGeo.setAttribute('color', new THREE.BufferAttribute(acCols, 3));
      appleCrownGeo.translate(0, 3.25, 0);
      appleCrownGeo.computeBoundingSphere();
      const appleFruitGeo = trackGeo(new THREE.SphereGeometry(0.14, 7, 6));

      const appleCrownMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: textures.appleCanopy,
          vertexColors: true,
          roughness: 0.88,
          metalness: 0.01,
        })
      );
      const appleFruitMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          roughness: 0.38,
          metalness: 0.06,
        })
      );
      const harvestRedMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5, metalness: 0.05 })
      );

      const apTrunkInst = new THREE.InstancedMesh(appleTrunkGeo, trunkMat, allAppleTrees.length);
      const apCrownInst = new THREE.InstancedMesh(appleCrownGeo, appleCrownMat, allAppleTrees.length);
      const applesPerTree = 6;
      const apFruitInst = new THREE.InstancedMesh(
        appleFruitGeo,
        appleFruitMat,
        allAppleTrees.length * applesPerTree
      );
      apTrunkInst.castShadow = castShadow;
      apCrownInst.castShadow = !isLite && castShadow;
      apCrownInst.receiveShadow = true;

      let fIdx = 0;
      for (let i = 0; i < allAppleTrees.length; i++) {
        const at = allAppleTrees[i];
        dummy.position.set(at.x, at.y, at.z);
        dummy.rotation.set(0, at.rotY, 0);
        dummy.scale.set(at.scale, at.scale, at.scale);
        dummy.updateMatrix();
        apTrunkInst.setMatrixAt(i, dummy.matrix);
        apCrownInst.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.28 + (at.seed % 3) * 0.02, 0.42, 0.72 + (at.seed % 4) * 0.06);
        apCrownInst.setColorAt(i, tint);

        for (let k = 0; k < applesPerTree; k++) {
          const ang = (k / applesPerTree) * Math.PI * 2 + at.rotY;
          const r = 1.48 * at.scale;
          dummy.position.set(
            at.x + Math.cos(ang) * r,
            at.y + (2.75 + (k % 2) * 0.72) * at.scale,
            at.z + Math.sin(ang) * r
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(at.scale);
          dummy.updateMatrix();
          apFruitInst.setMatrixAt(fIdx++, dummy.matrix);
        }
      }
      [apTrunkInst, apCrownInst, apFruitInst].forEach((inst) => {
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
      });
      scene.add(apTrunkInst, apCrownInst, apFruitInst);

      // Orchard terrace stone borders & wooden apple harvest crates
      for (const oc of orchards) {
        const crateX = oc.cx + 4.0;
        const crateZ = oc.cz + 11.5;
        const crateY = groundHeightAt(crateX, crateZ);
        const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.05, 1.4)), cedarMat);
        crate.position.set(crateX, crateY + 0.525, crateZ);
        crate.castShadow = castShadow;
        crate.receiveShadow = true;
        const appleTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.16, 1.15)), harvestRedMat);
        appleTop.position.set(crateX, crateY + 1.08, crateZ);
        scene.add(crate, appleTop);
      }
    }
  }

  // =========================================================================
  // 9. LUSH 3D CROSSED-PLANE GRASS TUFTS ACROSS HIMACHAL VALLEYS (WITH WIND SWAY)
  // =========================================================================
  const createCrossedGrassGeometry = (): THREE.BufferGeometry => {
    const w = 1.55;
    const h = 1.08;
    const hw = w / 2;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
    angles.forEach((ang, p) => {
      const cx = Math.cos(ang) * hw;
      const cz = Math.sin(ang) * hw;
      const nx = -Math.sin(ang);
      const nz = Math.cos(ang);
      const base = p * 4;
      const gnLen = Math.hypot(nx * 0.16, 0.985, nz * 0.16);
      const gnx = (nx * 0.16) / gnLen;
      const gny = 0.985 / gnLen;
      const gnz = (nz * 0.16) / gnLen;
      positions.push(-cx, 0, -cz, cx, 0, cz, cx, h, cz, -cx, h, -cz);
      normals.push(gnx, gny, gnz, gnx, gny, gnz, gnx, gny, gnz, gnx, gny, gnz);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
  };

  const grassCount = isLite ? 420 : 1200;
  const grassGeo = trackGeo(createCrossedGrassGeometry());
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grassBlade,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0,
    })
  );
  grassMat.customProgramCacheKey = () => 'grass_wind_v1';
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.vertexShader = `uniform float uWindTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float gPhase = 0.0;
      #ifdef USE_INSTANCING
        gPhase = instanceMatrix[3][0] * 0.55 + instanceMatrix[3][2] * 0.41;
      #endif
      float gMask = clamp(transformed.y, 0.0, 1.2);
      transformed.x += sin(uWindTime * 2.1 + gPhase) * (gMask * gMask * 0.085);
      transformed.z += cos(uWindTime * 1.65 + gPhase * 1.3) * (gMask * gMask * 0.06);`
    );
  };
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassInst.castShadow = false;
  grassInst.receiveShadow = false;
  grassInst.onBeforeRender = () => {
    windUniforms.uWindTime.value = performance.now() * 0.001;
  };
  let placedGrass = 0;
  let gAttempt = 0;
  while (placedGrass < grassCount && gAttempt < 12000) {
    gAttempt++;
    const a = gAttempt * 2.39996;
    const r = 6 + ((gAttempt * 13.37) % 244);
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    if (isOnAirstripClearance(gx, gz, 18, 12)) continue;
    if (Math.abs(gx - riverCenterXAtZ(gz)) < 17) continue;
    if (getFloorPadHeightAt(gx, gz, floorPads) !== null) continue;
    const gy = groundHeightAt(gx, gz);
    if (gy < 1.3 || gy > 20 || (gz < -115 && gy > 15)) continue;
    const sc = 0.92 + (gAttempt % 6) * 0.14;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(0, (gAttempt * 0.73) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc * (0.9 + (gAttempt % 3) * 0.12), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    tint.setHSL(0.24 + (gAttempt % 6) * 0.014, 0.36, 0.78 + (gAttempt % 4) * 0.07);
    grassInst.setColorAt(placedGrass, tint);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  scene.add(grassInst);

  // =========================================================================
  // 10. REAL SCULPTED GRANITE BOULDERS & SCREE OUTCROPS (115 Core + Outcrops)
  // =========================================================================
  const rockCount = rocks.length;
  const rockGeo = trackGeo(createSculptedGraniteRockGeometry('main'));
  const outcropGeo = trackGeo(createSculptedGraniteRockGeometry('outcrop'));
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.graniteRock,
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: false,
    })
  );
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.castShadow = castShadow;
  rockInst.receiveShadow = true;

  const outcropCount = rockCount * 2;
  const outcropInst = new THREE.InstancedMesh(outcropGeo, rockMat, outcropCount);
  outcropInst.castShadow = false;
  outcropInst.receiveShadow = true;

  for (let i = 0; i < rocks.length; i++) {
    const rk = rocks[i];
    dummy.position.set(rk.x, rk.y, rk.z);
    dummy.rotation.set(0, rk.rotY, 0);
    dummy.scale.setScalar(rk.scale);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.08, 0.06, 0.80 + (rk.seed % 5) * 0.045);
    rockInst.setColorAt(i, tint);

    // Two deterministic stepping-stone outcrops matching worldColliders 1:1
    const outcrops = getRockOutcrops(rk);
    for (let k = 0; k < outcrops.length; k++) {
      const oc = outcrops[k];
      const idx = i * 2 + k;
      dummy.position.set(oc.x, oc.y, oc.z);
      dummy.rotation.set(0, oc.rotY, 0);
      dummy.scale.setScalar(oc.scale);
      dummy.updateMatrix();
      outcropInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.08, 0.07, 0.72 + ((rk.seed + k) % 4) * 0.05);
      outcropInst.setColorAt(idx, tint);
    }
  }
  rockInst.count = rockCount;
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  scene.add(rockInst);

  outcropInst.count = outcropCount;
  outcropInst.instanceMatrix.needsUpdate = true;
  if (outcropInst.instanceColor) outcropInst.instanceColor.needsUpdate = true;
  outcropInst.computeBoundingSphere();
  scene.add(outcropInst);

  // =========================================================================
  // 10B. PRECAST CONCRETE JERSEY BARRIERS & STONE COMPOUND WALLS
  // =========================================================================
  if (barricades.length > 0) {
    const barrierGeo = trackGeo(createJerseyBarrierGeometry());
    const barrierMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteBarrier,
        normalMap: textures.concreteNormal,
        normalScale: new THREE.Vector2(0.30, 0.30),
        roughness: 0.88,
        metalness: 0.08,
      })
    );
    const barrierInst = new THREE.InstancedMesh(barrierGeo, barrierMat, barricades.length);
    barrierInst.castShadow = castShadow;
    barrierInst.receiveShadow = true;
    for (let i = 0; i < barricades.length; i++) {
      const b = barricades[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(3.4 * b.scale, 1.26 * b.scale, 0.86 * b.scale);
      dummy.updateMatrix();
      barrierInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.08, 0.04, 0.9 + (i % 5) * 0.025);
      barrierInst.setColorAt(i, tint);
    }
    barrierInst.count = barricades.length;
    barrierInst.instanceMatrix.needsUpdate = true;
    if (barrierInst.instanceColor) barrierInst.instanceColor.needsUpdate = true;
    barrierInst.computeBoundingSphere();
    scene.add(barrierInst);
  }

  if (compoundWalls.length > 0) {
    const cWallGeo = trackGeo(createCompoundWallGeometry());
    const cWallInst = new THREE.InstancedMesh(cWallGeo, stoneMat, compoundWalls.length);
    cWallInst.castShadow = castShadow;
    cWallInst.receiveShadow = true;
    for (let i = 0; i < compoundWalls.length; i++) {
      const w = compoundWalls[i];
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, w.rotY, 0);
      dummy.scale.set(w.width, w.height, 0.66);
      dummy.updateMatrix();
      cWallInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.09, 0.07, 0.86 + (i % 4) * 0.04);
      cWallInst.setColorAt(i, tint);
    }
    cWallInst.count = compoundWalls.length;
    cWallInst.instanceMatrix.needsUpdate = true;
    if (cWallInst.instanceColor) cWallInst.instanceColor.needsUpdate = true;
    cWallInst.computeBoundingSphere();
    scene.add(cWallInst);
  }

  // =========================================================================
  // 11. 3D HIMACHAL PETROL / FUEL STATIONS (5 Road Hubs)
  // =========================================================================
  const fuelStations: Array<{ x: number; z: number }> = FUEL_STATIONS.map((f) => ({ ...f }));
  {
    const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38, metalness: 0.35 }));
    const stationWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.15 }));
    const pumpRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.4 }));
    const padMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.08 }));
    const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));

    for (const fs of fuelStations) {
      const fy = groundHeightAt(fs.x, fs.z);
      const station = new THREE.Group();
      station.position.set(fs.x, fy, fs.z);

      const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.25, 6.2)), padMat);
      apron.position.set(0, 0.05, 0);
      apron.receiveShadow = true;

      const canopyRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.55, 4.6)), stationWhiteMat);
      canopyRoof.position.set(0, 4.15, 0);
      canopyRoof.castShadow = castShadow;
      const canopyTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.05, 0.26, 4.82)), canopyMat);
      canopyTrim.position.set(0, 4.35, 0);
      const glowStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.1, 0.12, 4.86)), beaconMat);
      glowStrip.position.set(0, 3.92, 0);

      for (const px of [-3.1, 3.1]) {
        const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 4.1, 8)), stationWhiteMat);
        pillar.position.set(px, 2.05, 0);
        pillar.castShadow = castShadow;
        station.add(pillar);
      }

      for (const px of [-1.4, 1.4]) {
        const pump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 1.55, 0.52)), pumpRedMat);
        pump.position.set(px, 0.92, 0);
        pump.castShadow = castShadow;
        const screen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.32, 0.56)), beaconMat);
        screen.position.set(px, 1.32, 0);
        station.add(pump, screen);
      }

      station.add(apron, canopyRoof, canopyTrim, glowStrip);
      scene.add(station);
    }
  }

  // =========================================================================
  // 12. HIMACHAL MOUNTAIN AIRSTRIP RUNWAY (Clear Tarmac, Centerline & Edge Lights)
  // =========================================================================
  {
    const runwayStartZ = AIRSTRIP_PLANE_Z - 16;
    const runwayLen = AIRSTRIP_END_Z - runwayStartZ + 8;
    const runwayCenterZ = (runwayStartZ + AIRSTRIP_END_Z + 8) * 0.5;
    const runwayGroup = new THREE.Group();
    runwayGroup.position.set(AIRSTRIP_CENTER_X, AIRSTRIP_ELEVATION, runwayCenterZ);

    const tarmacMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e2530,
        roughness: 0.78,
        metalness: 0.14,
      })
    );
    const shoulderMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.9,
        metalness: 0.05,
      })
    );
    const stripeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.45,
        metalness: 0.08,
      })
    );
    const yellowStripeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.42,
        metalness: 0.12,
      })
    );
    const amberBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    const cyanBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    const shoulder = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(22.4, 0.14, runwayLen + 4)),
      shoulderMat
    );
    shoulder.position.set(0, -0.05, 0);
    shoulder.receiveShadow = true;

    const tarmac = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(17.2, 0.16, runwayLen)),
      tarmacMat
    );
    tarmac.position.set(0, -0.02, 0);
    tarmac.receiveShadow = true;
    runwayGroup.add(shoulder, tarmac);

    // Instanced threshold piano-key bars, centerline dashes, posts & edge beacons (replaces ~60 draw calls)
    const barPositions: Array<[number, number, number]> = [];
    for (const endSign of [-1, 1]) {
      const endZ = endSign * (runwayLen * 0.5 - 3.6);
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        barPositions.push([k * 2.1, 0.068, endZ]);
      }
    }
    const barInst = new THREE.InstancedMesh(
      trackGeo(new THREE.BoxGeometry(0.95, 0.02, 4.4)),
      stripeMat,
      barPositions.length
    );
    barPositions.forEach(([x, y, z], idx) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barInst.setMatrixAt(idx, dummy.matrix);
    });
    barInst.instanceMatrix.needsUpdate = true;
    barInst.computeBoundingSphere();
    runwayGroup.add(barInst);

    const dashZs: number[] = [];
    for (let dz = -runwayLen * 0.5 + 9; dz <= runwayLen * 0.5 - 9; dz += 9.5) {
      dashZs.push(dz);
    }
    if (dashZs.length > 0) {
      const dashInst = new THREE.InstancedMesh(
        trackGeo(new THREE.BoxGeometry(0.48, 0.02, 4.6)),
        yellowStripeMat,
        dashZs.length
      );
      dashZs.forEach((dz, idx) => {
        dummy.position.set(0, 0.068, dz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dashInst.setMatrixAt(idx, dummy.matrix);
      });
      dashInst.instanceMatrix.needsUpdate = true;
      dashInst.computeBoundingSphere();
      runwayGroup.add(dashInst);
    }

    const postPts: Array<[number, number]> = [];
    const cyanPts: Array<[number, number]> = [];
    const amberPts: Array<[number, number]> = [];
    for (let dz = -runwayLen * 0.5 + 4; dz <= runwayLen * 0.5 - 4; dz += 12) {
      for (const sx of [-9.4, 9.4]) {
        postPts.push([sx, dz]);
        if (dz < -runwayLen * 0.25) cyanPts.push([sx, dz]);
        else amberPts.push([sx, dz]);
      }
    }
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.36, 6));
    const bulbGeo = trackGeo(new THREE.SphereGeometry(0.18, 6, 5));
    const addPtsInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pts: Array<[number, number]>,
      py: number
    ) => {
      if (pts.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, pts.length);
      pts.forEach(([sx, dz], idx) => {
        dummy.position.set(sx, py, dz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      runwayGroup.add(inst);
    };
    addPtsInst(postGeo, shoulderMat, postPts, 0.18);
    addPtsInst(bulbGeo, cyanBeaconMat, cyanPts, 0.38);
    addPtsInst(bulbGeo, amberBeaconMat, amberPts, 0.38);

    scene.add(runwayGroup);
  }

  // 13. Authentic 1900s-2000s Himachal Pradesh Historic Cantonments, Barracks, Uprising Memorials & Frontier Outposts
  {
    const concreteBunkerMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6b706c, roughness: 0.92, metalness: 0.08 })
    );
    const sandbagMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9b8c6b, roughness: 0.95, metalness: 0.02 })
    );
    const memorialMarbleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.58, metalness: 0.06 })
    );
    const oliveRoofMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x45513d, roughness: 0.78, metalness: 0.22 })
    );
    const flagSaffronMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.75, side: THREE.DoubleSide })
    );
    const histGroup = new THREE.Group();
    histGroup.name = 'HimachalHistoricSites';

    const barracksWallGeo = trackGeo(new THREE.BoxGeometry(10.5, 4.2, 5.4));
    const barracksPlinthGeo = trackGeo(new THREE.BoxGeometry(11.6, 2.0, 6.8));
    const barracksRoofGeo = trackGeo(new THREE.ConeGeometry(8.2, 2.8, 4));
    barracksRoofGeo.rotateY(Math.PI * 0.25);
    const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 6));
    const winGeo = trackGeo(new THREE.BoxGeometry(1.1, 1.3, 0.18));
    const doorGeo = trackGeo(new THREE.BoxGeometry(1.2, 2.3, 0.2));
    const bunkerBodyGeo = trackGeo(new THREE.BoxGeometry(6.6, 2.8, 5.2));
    const bunkerRoofGeo = trackGeo(new THREE.BoxGeometry(7.2, 0.48, 5.8));
    const slitGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.48, 0.35));
    const sandbagGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.42, 0.55));
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 7.6, 6));
    const flagGeo = trackGeo(new THREE.PlaneGeometry(1.8, 1.1));
    const plinthGeo = trackGeo(new THREE.BoxGeometry(3.6, 1.5, 3.6));
    const obeliskGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.78, 5.6, 4));
    const towerBaseGeo = trackGeo(new THREE.BoxGeometry(3.8, 5.6, 3.8));
    const towerCapGeo = trackGeo(new THREE.BoxGeometry(4.5, 0.36, 4.5));
    const towerRoofGeo = trackGeo(new THREE.ConeGeometry(3.4, 2.0, 4));
    towerRoofGeo.rotateY(Math.PI * 0.25);
    const cottageWallGeo = trackGeo(new THREE.BoxGeometry(5.6, 3.6, 4.4));
    const cottageRoofGeo = trackGeo(new THREE.ConeGeometry(4.6, 2.0, 4));
    cottageRoofGeo.rotateY(Math.PI * 0.25);

    const addSiteCollider = (x: number, y: number, z: number, halfX: number, halfZ: number, height: number) => {
      colliders.push({
        minX: x - halfX,
        maxX: x + halfX,
        minZ: z - halfZ,
        maxZ: z + halfZ,
        minY: y - 0.5,
        topY: y + height,
        kind: 'building',
      });
    };

    const addFlagpole = (x: number, z: number, yaw: number) => {
      const y = groundHeightAt(x, z);
      const fp = new THREE.Group();
      fp.position.set(x, y, z);
      fp.rotation.y = yaw;
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.y = 3.8;
      pole.castShadow = true;
      fp.add(pole);
      const flag = new THREE.Mesh(flagGeo, flagSaffronMat);
      flag.position.set(0.95, 6.85, 0);
      fp.add(flag);
      histGroup.add(fp);
    };

    const addSandbagRow = (cx: number, cy: number, cz: number, count: number, yaw: number) => {
      const row = new THREE.Group();
      row.position.set(cx, cy, cz);
      row.rotation.y = yaw;
      for (let i = 0; i < count; i++) {
        const bag = new THREE.Mesh(sandbagGeo, sandbagMat);
        bag.position.set((i - (count - 1) * 0.5) * 1.15, 0.21, 0);
        bag.castShadow = true;
        row.add(bag);
        if (i < count - 1) {
          const top = new THREE.Mesh(sandbagGeo, sandbagMat);
          top.position.set((i - (count - 2) * 0.5) * 1.15, 0.61, 0.04);
          row.add(top);
        }
      }
      histGroup.add(row);
    };

    const addPahadiCottage = (cx: number, cz: number, yaw: number) => {
      const cy = groundHeightAt(cx, cz);
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      g.rotation.y = yaw;
      const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 1.8, 5.0)), stoneMat);
      plinth.position.y = -0.5;
      plinth.receiveShadow = true;
      g.add(plinth);
      const wall = new THREE.Mesh(cottageWallGeo, pahadiHouseMat);
      wall.position.y = 2.1;
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);
      const roof = new THREE.Mesh(cottageRoofGeo, slateMat);
      roof.position.y = 4.9;
      roof.scale.set(1.08, 1.0, 0.9);
      roof.castShadow = true;
      g.add(roof);
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(0, 1.45, 2.24);
      g.add(door);
      for (const sx of [-1.7, 1.7]) {
        const w = new THREE.Mesh(winGeo, windowGlassMat);
        w.position.set(sx, 2.35, 2.24);
        g.add(w);
      }
      histGroup.add(g);
    };

    const addStoneBarracks = (cx: number, cz: number, yaw: number, useRedRoof: boolean) => {
      const cy = groundHeightAt(cx, cz);
      if (isOnAirstripClearance(cx, cz, 8)) return;
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      g.rotation.y = yaw;
      const plinth = new THREE.Mesh(barracksPlinthGeo, stoneMat);
      plinth.position.y = -0.55;
      plinth.receiveShadow = true;
      g.add(plinth);
      const wall = new THREE.Mesh(barracksWallGeo, useRedRoof ? creamTrimMat : stoneMat);
      wall.position.y = 2.45;
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);
      const roof = new THREE.Mesh(barracksRoofGeo, useRedRoof ? redRoofMat : oliveRoofMat);
      roof.position.y = 5.95;
      roof.scale.set(1.08, 0.95, 0.62);
      roof.castShadow = true;
      g.add(roof);
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(0, 1.6, 2.74);
      g.add(door);
      for (const wx of [-3.6, -1.9, 1.9, 3.6]) {
        const w = new THREE.Mesh(winGeo, windowGlassMat);
        w.position.set(wx, 2.6, 2.74);
        g.add(w);
        const wb = new THREE.Mesh(winGeo, windowGlassMat);
        wb.position.set(wx, 2.6, -2.74);
        g.add(wb);
      }
      for (const px of [-4.6, -1.5, 1.5, 4.6]) {
        const p = new THREE.Mesh(pillarGeo, cedarMat);
        p.position.set(px, 2.05, 3.22);
        p.castShadow = true;
        g.add(p);
      }
      histGroup.add(g);
      const rCos = Math.abs(Math.cos(yaw));
      const rSin = Math.abs(Math.sin(yaw));
      addSiteCollider(cx, cy, cz, 5.25 * rCos + 2.7 * rSin, 5.25 * rSin + 2.7 * rCos, 4.5);
    };

    const addWatchtower = (cx: number, cz: number, yaw: number) => {
      const cy = groundHeightAt(cx, cz);
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      g.rotation.y = yaw;
      const base = new THREE.Mesh(towerBaseGeo, stoneMat);
      base.position.y = 2.4;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);
      const cap = new THREE.Mesh(towerCapGeo, cedarMat);
      cap.position.y = 5.3;
      g.add(cap);
      const roof = new THREE.Mesh(towerRoofGeo, slateMat);
      roof.position.y = 7.45;
      roof.castShadow = true;
      g.add(roof);
      for (const px of [-1.6, 1.6]) {
        for (const pz of [-1.6, 1.6]) {
          const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 1.6, 0.22)), cedarMat);
          post.position.set(px, 6.2, pz);
          g.add(post);
        }
      }
      histGroup.add(g);
      addSiteCollider(cx, cy, cz, 1.9, 1.9, 5.5);
    };

    HIMACHAL_HISTORIC_SITES.forEach((site, idx) => {
      if (isOnAirstripClearance(site.x, site.z, 12)) return;
      const yaw = ((idx * 1.17) % (Math.PI * 2)) - Math.PI;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const offsetX = (lx: number, lz: number) => site.x + lx * cosY - lz * sinY;
      const offsetZ = (lx: number, lz: number) => site.z + lx * sinY + lz * cosY;

      if (site.kind === 'cantonment' || site.kind === 'barracks') {
        addStoneBarracks(site.x, site.z, yaw, site.kind === 'cantonment');
        addPahadiCottage(offsetX(9.2, 6.2), offsetZ(9.2, 6.2), yaw + 0.35);
        addFlagpole(offsetX(-7.4, 5.8), offsetZ(-7.4, 5.8), yaw);
        addSandbagRow(offsetX(0, 7.2), groundHeightAt(offsetX(0, 7.2), offsetZ(0, 7.2)), offsetZ(0, 7.2), 4, yaw);
      } else if (site.kind === 'uprising') {
        const my = groundHeightAt(site.x, site.z);
        const mem = new THREE.Group();
        mem.position.set(site.x, my, site.z);
        const plinth = new THREE.Mesh(plinthGeo, stoneMat);
        plinth.position.y = 0.35;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        mem.add(plinth);
        const obelisk = new THREE.Mesh(obeliskGeo, memorialMarbleMat);
        obelisk.position.y = 3.9;
        obelisk.castShadow = true;
        mem.add(obelisk);
        const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.75, 0.14)), brassMat);
        plaque.position.set(0, 1.85, 0.62);
        mem.add(plaque);
        histGroup.add(mem);
        addSiteCollider(site.x, my, site.z, 1.8, 1.8, 6.5);
        addWatchtower(offsetX(9.5, -4.5), offsetZ(9.5, -4.5), yaw);
        addPahadiCottage(offsetX(-9.0, 4.5), offsetZ(-9.0, 4.5), yaw - 0.5);
        addFlagpole(offsetX(4.2, 4.2), offsetZ(4.2, 4.2), yaw);
      } else {
        // High-altitude frontier bunker outpost (Shipki La 1962 / Kaurik LAC)
        const by = groundHeightAt(site.x, site.z);
        const b = new THREE.Group();
        b.position.set(site.x, by, site.z);
        b.rotation.y = yaw;
        const body = new THREE.Mesh(bunkerBodyGeo, concreteBunkerMat);
        body.position.y = 1.05;
        body.castShadow = true;
        body.receiveShadow = true;
        b.add(body);
        const roof = new THREE.Mesh(bunkerRoofGeo, concreteBunkerMat);
        roof.position.y = 2.68;
        roof.castShadow = true;
        b.add(roof);
        const slit = new THREE.Mesh(slitGeo, doorMat);
        slit.position.set(0, 1.65, 2.52);
        b.add(slit);
        histGroup.add(b);
        addSiteCollider(site.x, by, site.z, 3.2, 2.6, 2.9);
        addSandbagRow(offsetX(0, 4.6), groundHeightAt(offsetX(0, 4.6), offsetZ(0, 4.6)), offsetZ(0, 4.6), 5, yaw);
        addWatchtower(offsetX(-8.6, -5.0), offsetZ(-8.6, -5.0), yaw + 0.25);
        addFlagpole(offsetX(6.4, 3.0), offsetZ(6.4, 3.0), yaw);
      }
    });

    scene.add(histGroup);
  }

  // Freeze static landmark world matrices to eliminate thousands of per-frame matrix updates
  const dynamicObjs = new Set<THREE.Object3D>();
  for (const d of doors) {
    d.pivot.traverse((o) => dynamicObjs.add(o));
  }
  for (let i = sceneStartChildIdx; i < scene.children.length; i++) {
    const child = scene.children[i];
    child.updateMatrixWorld(true);
    child.traverse((obj) => {
      if (!dynamicObjs.has(obj)) {
        obj.matrixAutoUpdate = false;
      }
    });
  }

  return {
    colliders,
    doors,
    floorPads,
    indoorSpots,
    fuelStations,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
