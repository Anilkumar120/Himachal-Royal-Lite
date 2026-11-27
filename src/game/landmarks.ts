import * as THREE from 'three';
import { groundHeightAt, riverCenterXAtZ } from '../shared/terrainMath.ts';
import { HIMACHAL_DROP_ZONES } from '../shared/types.ts';
import type { ProceduralTextureSet } from './textures.ts';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  topY: number;
  kind?: 'wall' | 'door' | 'tree' | 'rock' | 'building';
  doorId?: string;
  // Exact Oriented Bounding Box (OBB) for rotated house walls & doors
  cx?: number;
  cz?: number;
  cos?: number;
  sin?: number;
  halfW?: number;
  halfD?: number;
}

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

export interface WorldDecorations {
  colliders: ColliderBox[];
  doors: InteractiveDoor[];
  floorPads: WalkableFloorPad[];
  indoorSpots: Array<{ x: number; y: number; z: number }>;
  dispose: () => void;
}

export function getFloorPadHeightAt(x: number, z: number, pads: WalkableFloorPad[]): number | null {
  let maxFloor: number | null = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    const dx = x - p.cx;
    const dz = z - p.cz;
    // Quick bounding radius reject
    if (Math.abs(dx) > p.halfW + p.halfD || Math.abs(dz) > p.halfW + p.halfD) continue;
    const lx = dx * p.cos - dz * p.sin;
    const lz = dx * p.sin + dz * p.cos;
    if (Math.abs(lx) <= p.halfW && Math.abs(lz) <= p.halfD) {
      if (maxFloor === null || p.floorY > maxFloor) {
        maxFloor = p.floorY;
      }
    }
  }
  return maxFloor;
}

function pushCollider(
  colliders: ColliderBox[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  topY: number,
  kind: ColliderBox['kind'] = 'wall',
  doorId?: string,
  minY?: number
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
  minY?: number
): { wx: number; wz: number; colliderIndex: number } {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const wx = houseX + localX * cos + localZ * sin;
  const wz = houseZ - localX * sin + localZ * cos;
  // Broadphase AABB enclosure + exact OBB parameters for tight wall collision & raycasts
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
    cx: wx,
    cz: wz,
    cos,
    sin,
    halfW: w / 2,
    halfD: d / 2,
  });
  return { wx, wz, colliderIndex: colliders.length - 1 };
}

function createSculptedGraniteRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.75, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n1 = Math.sin(vx * 2.1 + vz * 1.4) * Math.cos(vy * 2.3);
    const n2 = Math.cos(vx * 4.2 - vy * 3.1 + vz * 3.7) * 0.45;
    const disp = 1.0 + n1 * 0.24 + n2 * 0.14;
    const flatY = vy < -0.5 ? -0.5 + (vy + 0.5) * 0.28 : vy * disp * 0.88;
    pos.setXYZ(i, vx * disp * 1.15, flatY + 0.72, vz * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

function createLayeredBoughGeometry(
  radius: number,
  height: number,
  yOffset: number
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 11, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.25) {
      const ang = Math.atan2(z, x);
      const wave = 1.0 + Math.sin(ang * 5) * 0.14 + Math.cos(ang * 3 + y) * 0.09;
      pos.setXYZ(i, x * wave, y - Math.abs(Math.sin(ang * 5)) * 0.22, z * wave);
    }
  }
  geo.translate(0, yOffset, 0);
  geo.computeVertexNormals();
  return geo;
}

export function buildHimachalLandmarks(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  castShadow: boolean,
  isLite: boolean
): WorldDecorations {
  const colliders: ColliderBox[] = [];
  const doors: InteractiveDoor[] = [];
  const floorPads: WalkableFloorPad[] = [];
  const indoorSpots: Array<{ x: number; y: number; z: number }> = [];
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

  // Shared PBR Materials
  const churchYellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4d06f, roughness: 0.72, metalness: 0.05 })
  );
  const creamTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65, metalness: 0.05 })
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.stoneMasonry, roughness: 0.88, metalness: 0.04 })
  );
  const slateMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.slateRoof, roughness: 0.78, metalness: 0.12 })
  );
  const cedarMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.cedarTimber, roughness: 0.84, metalness: 0.04 })
  );
  const pahadiHouseMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.pahadiWall, roughness: 0.82, metalness: 0.04 })
  );
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.carvedDoor, roughness: 0.68, metalness: 0.08 })
  );
  const snowMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.snowSurface, roughness: 0.72, metalness: 0.06 })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88 })
  );
  const redRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.68, metalness: 0.15 })
  );

  // =========================================================================
  // HELPER: Enterable 4-Walled Himachal Pahadi House ("gr") with Hinged Door
  // Players MUST open the door before entering — cannot glitch through walls!
  // =========================================================================
  let doorSeq = 0;
  const addEnterablePahadiHouse = (hx: number, hz: number, rotY: number, snowy: boolean) => {
    const W = 7.4;
    const D = 6.6;
    const H = 3.8;
    const wallT = 0.45;
    const doorW = 2.0;
    const sideFrontW = (W - doorW) / 2;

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
    const house = new THREE.Group();
    house.position.set(hx, hy, hz);
    house.rotation.y = rotY;

    // Deep plinth foundation so terrain slopes never poke up through the house floor
    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(W, 1.4, D)), stoneMat);
    floor.position.set(0, -0.35, 0); // top face sits cleanly at hy + 0.35
    floor.receiveShadow = true;

    const doorStep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW + 0.6, 0.85, 1.15)), stoneMat);
    doorStep.position.set(0, -0.18, D / 2 + 0.45);
    doorStep.receiveShadow = true;

    // Back wall (-Z), Left wall (-X), Right wall (+X)
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(W, H, wallT)), pahadiHouseMat);
    backWall.position.set(0, H / 2 + 0.35, -D / 2 + wallT / 2);
    backWall.castShadow = castShadow;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT, H, D)), pahadiHouseMat);
    leftWall.position.set(-W / 2 + wallT / 2, H / 2 + 0.35, 0);
    leftWall.castShadow = castShadow;

    const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT, H, D)), pahadiHouseMat);
    rightWall.position.set(W / 2 - wallT / 2, H / 2 + 0.35, 0);
    rightWall.castShadow = castShadow;

    // Split Front wall (+Z) leaving 2.0m doorway in center
    const frontLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sideFrontW, H, wallT)), pahadiHouseMat);
    frontLeft.position.set(-doorW / 2 - sideFrontW / 2, H / 2 + 0.35, D / 2 - wallT / 2);
    frontLeft.castShadow = castShadow;

    const frontRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sideFrontW, H, wallT)), pahadiHouseMat);
    frontRight.position.set(doorW / 2 + sideFrontW / 2, H / 2 + 0.35, D / 2 - wallT / 2);
    frontRight.castShadow = castShadow;

    // Door Lintel Header above doorway
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, 0.9, wallT)), cedarMat);
    lintel.position.set(0, H - 0.1, D / 2 - wallT / 2);

    // Overhanging Roof (sits above interior wall height)
    const roof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(6.1, 2.7, 4)),
      snowy ? snowMat : slateMat
    );
    roof.position.set(0, H + 1.7, 0);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = castShadow;

    const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 2.2, 0.65)), stoneMat);
    chimney.position.set(2.0, H + 1.75, -1.5);

    // Hinged Wooden Door mounted on left door jamb (-doorW/2)
    const doorId = `door_${doorSeq++}`;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-doorW / 2, 0.35, D / 2 - wallT / 2);
    const doorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW - 0.08, 2.85, 0.16)), doorMat);
    doorPanel.position.set((doorW - 0.08) / 2, 1.425, 0);
    doorPanel.castShadow = castShadow;
    doorPivot.add(doorPanel);

    house.add(
      floor,
      doorStep,
      backWall,
      leftWall,
      rightWall,
      frontLeft,
      frontRight,
      lintel,
      roof,
      chimney,
      doorPivot
    );
    scene.add(house);

    // Exact Oriented Wall Colliders (cannot walk or shoot through walls!)
    const wallMinY = hy - 1.2;
    const topY = hy + H + 0.5;
    pushRotatedWallCollider(colliders, hx, hz, rotY, 0, -D / 2 + wallT / 2, W, wallT + 0.18, topY, 'wall', undefined, wallMinY);
    pushRotatedWallCollider(colliders, hx, hz, rotY, -W / 2 + wallT / 2, 0, wallT + 0.18, D, topY, 'wall', undefined, wallMinY);
    pushRotatedWallCollider(colliders, hx, hz, rotY, W / 2 - wallT / 2, 0, wallT + 0.18, D, topY, 'wall', undefined, wallMinY);
    pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      -doorW / 2 - sideFrontW / 2,
      D / 2 - wallT / 2,
      sideFrontW,
      wallT + 0.18,
      topY,
      'wall',
      undefined,
      wallMinY
    );
    pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      doorW / 2 + sideFrontW / 2,
      D / 2 - wallT / 2,
      sideFrontW,
      wallT + 0.18,
      topY,
      'wall',
      undefined,
      wallMinY
    );
    // Roof ceiling collider (blocks bullets shot downward from hills without blocking walking inside)
    pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      0,
      0,
      W + 0.8,
      D + 0.8,
      hy + H + 2.8,
      'building',
      undefined,
      hy + H + 0.25
    );

    // Dynamic Door Blocker Collider (removed from blocking check when door.open === true)
    const doorGeoInfo = pushRotatedWallCollider(
      colliders,
      hx,
      hz,
      rotY,
      0,
      D / 2 - wallT / 2,
      doorW + 0.1,
      0.42,
      hy + 3.25,
      'door',
      doorId,
      hy + 0.2
    );

    doors.push({
      id: doorId,
      pivot: doorPivot,
      doorX: doorGeoInfo.wx,
      doorY: hy + 1.5,
      doorZ: doorGeoInfo.wz,
      closedYaw: 0,
      openYaw: -Math.PI * 0.54,
      currentYaw: 0,
      open: false,
      colliderIndex: doorGeoInfo.colliderIndex,
    });

    // Register exact oriented walkable floor pad so boots sit cleanly ON TOP of house floor
    floorPads.push({
      cx: hx,
      cz: hz,
      cos: cosR,
      sin: sinR,
      halfW: W / 2 - 0.05,
      halfD: D / 2 + 0.85,
      floorY: hy + 0.36,
    });

    indoorSpots.push({ x: hx, y: hy + 0.36, z: hz });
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
    floorPads.push({
      cx: sx,
      cz: sz,
      cos: 1,
      sin: 0,
      halfW: 24,
      halfD: 19,
      floorY: sy + 0.91,
    });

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
      pushCollider(colliders, sx + i * 16, sz + 6, 9.8, 7.3, sy + 7.5, 'building');
    }

    pushCollider(colliders, sx, sz - 3, 10.6, 18.6, sy + 11, 'building');
    pushCollider(colliders, sx, sz + 7.2, 6.2, 6.2, sy + 18, 'building');
    pushCollider(colliders, sx - 16, sz - 10, 8.4, 7.4, sy + 5.2, 'building');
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

    pushCollider(colliders, mx, mz, 13.4, 13.4, my + 8.5, 'building');
    pushCollider(colliders, mx - 20, mz - 12, 2.8, 2.8, my + 18, 'building');
    scene.add(manaliGroup);
  }

  // =========================================================================
  // 3. KANGRA: Ancient Stone Fort (-176, +36)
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
      pushCollider(colliders, kx + ws.x, kz + ws.z, ws.w + 0.4, ws.d + 0.4, ky + ws.h, 'wall');
    });

    for (const cx of [-15, 15]) {
      for (const cz of [-15, 15]) {
        const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.1, 3.5, 10.5, 10)), stoneMat);
        tower.position.set(cx, 5.2, cz);
        tower.castShadow = castShadow;
        const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.4, 2.4, 10)), slateMat);
        cap.position.set(cx, 11.6, cz);
        kangraGroup.add(tower, cap);
        pushCollider(colliders, kx + cx, kz + cz, 6.8, 6.8, ky + 11.5, 'building');
      }
    }

    const keep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 9.5, 8)), stoneMat);
    keep.position.set(0, 4.75, -2);
    keep.castShadow = castShadow;
    kangraGroup.add(keep);
    pushCollider(colliders, kx, kz - 2, 8.4, 8.4, ky + 9.5, 'building');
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
    pushCollider(colliders, tx, tz, 24.4, 12.4, ty + 6.5, 'building');
    scene.add(tiraGroup);

    const cy = groundHeightAt(0, -12);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bx = Math.cos(a) * 16;
      const bz = -12 + Math.sin(a) * 16;
      const cover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 2.0, 1.4)), stoneMat);
      cover.position.set(bx, cy + 1.0, bz);
      cover.rotation.y = a + Math.PI / 2;
      scene.add(cover);
      pushCollider(colliders, bx, bz, 3.8, 3.8, cy + 2.2, 'wall');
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
      pushCollider(colliders, hx + off.x, hz + off.z, 11.4, 7.9, hy + 5.8, 'building');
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
    pushCollider(colliders, hx, hz - 10, 5.8, 5.8, hy + 15, 'building');
    scene.add(hamirGroup);
  }

  // =========================================================================
  // 6. UNA: Steel River Bridge (z=144) & Foothill Supply Depot (6, 184)
  // =========================================================================
  {
    const rx = riverCenterXAtZ(144);
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(rx, 3.2, 144);

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(48, 0.7, 9.6)), stoneMat);
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    for (const side of [-4.6, 4.6]) {
      const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 0.45, 0.45)), steelMat);
      topRail.position.set(0, 5.2, side);
      bridgeGroup.add(topRail);
      pushCollider(colliders, rx, 144 + side, 46, 0.75, 8.5, 'wall');
      for (let px = -20; px <= 20; px += 8) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 5.2, 0.45)), steelMat);
        post.position.set(px, 2.6, side);
        bridgeGroup.add(post);
      }
    }
    for (let px = -20; px <= 20; px += 10) {
      const cross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.4, 9.4)), steelMat);
      cross.position.set(px, 5.2, 0);
      bridgeGroup.add(cross);
    }
    scene.add(bridgeGroup);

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
      pushCollider(colliders, cx, cz, 8.8, 4.1, uy + 3.8, 'building');
    }
  }

  // =========================================================================
  // 7. ENTERABLE HIMACHAL PAHADI HOUSES ("GR") WITH INTERACTIVE DOORS
  // =========================================================================
  for (const dz of HIMACHAL_DROP_ZONES) {
    const snowy =
      dz.id === 'Shimla' ||
      dz.id === 'Manali' ||
      dz.id === 'LahaulSpiti' ||
      dz.id === 'Kinnaur' ||
      dz.id === 'Chamba';
    const houseSpots = [
      { dx: -25, dz: 17, rot: 0.45 },
      { dx: 25, dz: -19, rot: -0.75 },
      { dx: -19, dz: -25, rot: 1.4 },
    ];
    for (const s of houseSpots) {
      addEnterablePahadiHouse(dz.x + s.dx, dz.z + s.dz, s.rot, snowy);
    }
  }

  // =========================================================================
  // 8. REALISTIC 4-TIER SCULPTED DEODAR PINE TREES WITH BARK & SOLID TRUNKS
  // =========================================================================
  const treeCount = isLite ? 150 : 250;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.72, 4.6, 8));
  trunkGeo.translate(0, 2.3, 0);
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pineBark,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const bough1Geo = trackGeo(createLayeredBoughGeometry(3.2, 3.4, 4.3));
  const bough2Geo = trackGeo(createLayeredBoughGeometry(2.6, 3.2, 6.2));
  const bough3Geo = trackGeo(createLayeredBoughGeometry(2.0, 2.9, 8.0));
  const bough4Geo = trackGeo(createLayeredBoughGeometry(1.3, 2.4, 9.7));

  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pineNeedles,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.01,
    })
  );
  const bough1Inst = new THREE.InstancedMesh(bough1Geo, foliageMat, treeCount);
  const bough2Inst = new THREE.InstancedMesh(bough2Geo, foliageMat, treeCount);
  const bough3Inst = new THREE.InstancedMesh(bough3Geo, foliageMat, treeCount);
  const bough4Inst = new THREE.InstancedMesh(bough4Geo, foliageMat, treeCount);
  bough1Inst.castShadow = castShadow;
  bough2Inst.castShadow = castShadow;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let placedTrees = 0;
  let attempts = 0;

  while (placedTrees < treeCount && attempts < 1900) {
    attempts++;
    const angle = attempts * 2.39996;
    const rad = 32 + ((attempts * 17) % 226);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;

    if (Math.abs(tx - riverCenterXAtZ(tz)) < 18) continue;
    const nearTown = HIMACHAL_DROP_ZONES.some((d) => Math.hypot(tx - d.x, tz - d.z) < 33);
    if (nearTown) continue;

    const ty = groundHeightAt(tx, tz);
    if (ty < 1.5) continue;

    const sc = 0.88 + ((attempts * 37) % 32) / 100;
    dummy.position.set(tx, ty - 0.15, tz);
    dummy.rotation.set(((attempts % 5) - 2) * 0.015, (attempts * 1.1) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    bough1Inst.setMatrixAt(placedTrees, dummy.matrix);
    bough2Inst.setMatrixAt(placedTrees, dummy.matrix);
    bough3Inst.setMatrixAt(placedTrees, dummy.matrix);
    bough4Inst.setMatrixAt(placedTrees, dummy.matrix);

    const isSnowTree = tz < -95 && ty > 15;
    tint.setHSL(0.32 + (attempts % 4) * 0.014, 0.42, 0.36 + (attempts % 3) * 0.04);
    bough1Inst.setColorAt(placedTrees, tint);
    bough2Inst.setColorAt(placedTrees, tint);

    if (isSnowTree) {
      tint.setRGB(0.84, 0.9, 0.96);
    }
    bough3Inst.setColorAt(placedTrees, tint);
    if (isSnowTree) {
      tint.setRGB(0.95, 0.98, 1.0);
    }
    bough4Inst.setColorAt(placedTrees, tint);

    // Solid trunk collision so neither characters nor vehicles can clip into any tree!
    pushCollider(colliders, tx, tz, 1.45 * sc, 1.45 * sc, ty + 5.2 * sc, 'tree');
    placedTrees++;
  }
  [trunkInst, bough1Inst, bough2Inst, bough3Inst, bough4Inst].forEach((inst) => {
    inst.count = placedTrees;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  });
  scene.add(trunkInst, bough1Inst, bough2Inst, bough3Inst, bough4Inst);

  // =========================================================================
  // 9. LUSH 3D CROSSED-PLANE GRASS TUFTS ACROSS HIMACHAL VALLEYS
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
      positions.push(
        -cx, 0, -cz,
        cx, 0, cz,
        cx, h, cz,
        -cx, h, -cz
      );
      normals.push(nx, 0.35, nz, nx, 0.35, nz, nx, 0.35, nz, nx, 0.35, nz);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const grassCount = isLite ? 1600 : 3400;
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
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  let placedGrass = 0;
  let gAttempt = 0;
  while (placedGrass < grassCount && gAttempt < 12000) {
    gAttempt++;
    const a = gAttempt * 2.39996;
    const r = 6 + ((gAttempt * 13.37) % 244);
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    if (Math.abs(gx - riverCenterXAtZ(gz)) < 17) continue;
    if (getFloorPadHeightAt(gx, gz, floorPads) !== null) continue;
    const gy = groundHeightAt(gx, gz);
    if (gy < 1.3 || gy > 20 || (gz < -115 && gy > 15)) continue;
    const sc = 0.82 + (gAttempt % 6) * 0.14;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(0, (gAttempt * 0.73) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc * (0.9 + (gAttempt % 3) * 0.12), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    tint.setHSL(0.24 + (gAttempt % 6) * 0.014, 0.64, 0.4 + (gAttempt % 4) * 0.04);
    grassInst.setColorAt(placedGrass, tint);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  scene.add(grassInst);

  // =========================================================================
  // 10. REAL SCULPTED GRANITE BOULDERS WITH CRAGGY ROCK TEXTURE & SOLID COLLIDERS
  // =========================================================================
  const rockCount = isLite ? 65 : 115;
  const rockGeo = trackGeo(createSculptedGraniteRockGeometry());
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.graniteRock,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.06,
    })
  );
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.castShadow = castShadow;
  rockInst.receiveShadow = true;

  let placedRocks = 0;
  let rAttempt = 0;
  while (placedRocks < rockCount && rAttempt < 600) {
    rAttempt++;
    const a = rAttempt * 1.618 * Math.PI * 2;
    const r = 24 + ((rAttempt * 29) % 228);
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    const nearTown = HIMACHAL_DROP_ZONES.some((d) => Math.hypot(rx - d.x, rz - d.z) < 28);
    if (nearTown) continue;

    const ry = groundHeightAt(rx, rz);
    const sc = 0.75 + ((rAttempt * 19) % 65) / 100;
    dummy.position.set(rx, ry - 0.25, rz);
    dummy.rotation.set(0, rAttempt * 0.9, 0);
    dummy.scale.set(sc * 1.15, sc * 0.92, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);

    tint.setHSL(0.08, 0.07, 0.72 + (rAttempt % 5) * 0.05);
    rockInst.setColorAt(placedRocks, tint);

    // Solid granite boulder collision so characters/cars NEVER glitch inside stones!
    pushCollider(colliders, rx, rz, 3.1 * sc, 2.8 * sc, ry + 2.6 * sc, 'rock');
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  scene.add(rockInst);

  return {
    colliders,
    doors,
    floorPads,
    indoorSpots,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
