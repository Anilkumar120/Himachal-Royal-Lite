import * as THREE from 'three';
import {
  DEFAULT_VEHICLE_SKIN,
  VEHICLE_SKIN_CATALOG,
  VEHICLE_SPEC_MAP,
  type VehicleKind,
} from '../shared/types.ts';

export interface VehicleRig {
  root: THREE.Group;
  kind: VehicleKind;
  wheels: THREE.Object3D[];
  steeringWheels: THREE.Object3D[];
  propellers: THREE.Object3D[];
  headlightBeams: THREE.Mesh[];
  headlightMats: THREE.MeshBasicMaterial[];
  taillightMats: THREE.MeshBasicMaterial[];
  paintMats: THREE.MeshPhysicalMaterial[];
  accentPaintMats: THREE.MeshPhysicalMaterial[];
  smokeGroup: THREE.Group;
  smokePuffs: THREE.Mesh[];
  seatOffsets: Array<{ x: number; y: number; z: number }>;
  defaultPrimaryHex: number;
  defaultAccentHex: number;
  setSkin: (skinId?: string) => void;
  updateVisuals: (opts: {
    speed: number;
    steerAngle: number;
    dt: number;
    headlightsOn: boolean;
    braking: boolean;
    hpRatio: number;
    tyres: boolean[];
    inWater: boolean;
    isFlying: boolean;
    timeSec: number;
  }) => void;
}

interface VehiclePbrMaps {
  carbonMap: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  brushedAlloyBump: THREE.CanvasTexture;
  paintFlakeBump: THREE.CanvasTexture;
}

let cachedVehiclePbrMaps: VehiclePbrMaps | null = null;
function getSharedVehiclePbrMaps(): VehiclePbrMaps {
  if (cachedVehiclePbrMaps) return cachedVehiclePbrMaps;

  // 1. Diagonal 2x2 twill carbon-fiber weave (map + bump)
  const cfSize = 128;
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = cfSize;
  cfCanvas.height = cfSize;
  const cfCtx = cfCanvas.getContext('2d');
  const cfBumpCanvas = document.createElement('canvas');
  cfBumpCanvas.width = cfSize;
  cfBumpCanvas.height = cfSize;
  const cfbCtx = cfBumpCanvas.getContext('2d');
  if (cfCtx && cfbCtx) {
    cfCtx.fillStyle = '#0f131a';
    cfCtx.fillRect(0, 0, cfSize, cfSize);
    cfbCtx.fillStyle = '#606060';
    cfbCtx.fillRect(0, 0, cfSize, cfSize);
    const cell = 8;
    for (let y = 0; y < cfSize; y += cell) {
      for (let x = 0; x < cfSize; x += cell) {
        const phase = ((x / cell) + (y / cell)) % 4;
        const bright = phase < 2;
        cfCtx.fillStyle = bright ? '#232936' : '#12161f';
        cfCtx.fillRect(x, y, cell, cell);
        cfCtx.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
        cfCtx.fillRect(x + (bright ? 1 : 0), y + (bright ? 0 : 1), cell - 2, cell - 2);
        cfbCtx.fillStyle = bright ? '#c8c8c8' : '#3a3a3a';
        cfbCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
  }
  const carbonMap = new THREE.CanvasTexture(cfCanvas);
  carbonMap.wrapS = THREE.RepeatWrapping;
  carbonMap.wrapT = THREE.RepeatWrapping;
  carbonMap.repeat.set(4, 4);
  carbonMap.colorSpace = THREE.SRGBColorSpace;
  carbonMap.userData.shared = true;

  const carbonBump = new THREE.CanvasTexture(cfBumpCanvas);
  carbonBump.wrapS = THREE.RepeatWrapping;
  carbonBump.wrapT = THREE.RepeatWrapping;
  carbonBump.repeat.set(4, 4);
  carbonBump.colorSpace = THREE.NoColorSpace;
  carbonBump.userData.shared = true;

  // 2. Radial rubber tire tread bump (circumferential channels + diagonal sipes)
  const trCanvas = document.createElement('canvas');
  trCanvas.width = 256;
  trCanvas.height = 128;
  const trCtx = trCanvas.getContext('2d');
  if (trCtx) {
    trCtx.fillStyle = '#9a9a9a';
    trCtx.fillRect(0, 0, 256, 128);
    // 3 deep circumferential water grooves
    trCtx.fillStyle = '#181818';
    for (const gy of [30, 62, 94]) {
      trCtx.fillRect(0, gy, 256, 6);
    }
    // Angled tread sipes
    trCtx.strokeStyle = '#262626';
    trCtx.lineWidth = 4;
    for (let x = 0; x < 256; x += 16) {
      trCtx.beginPath();
      trCtx.moveTo(x, 0);
      trCtx.lineTo(x + 10, 28);
      trCtx.moveTo(x + 6, 36);
      trCtx.lineTo(x - 4, 60);
      trCtx.moveTo(x + 2, 68);
      trCtx.lineTo(x + 12, 92);
      trCtx.moveTo(x + 8, 100);
      trCtx.lineTo(x - 2, 128);
      trCtx.stroke();
    }
  }
  const tireTreadBump = new THREE.CanvasTexture(trCanvas);
  tireTreadBump.wrapS = THREE.RepeatWrapping;
  tireTreadBump.wrapT = THREE.RepeatWrapping;
  tireTreadBump.repeat.set(3, 1);
  tireTreadBump.colorSpace = THREE.NoColorSpace;
  tireTreadBump.userData.shared = true;

  // 3. Perforated leather / Alcantara micro-grain bump
  const lCanvas = document.createElement('canvas');
  lCanvas.width = 128;
  lCanvas.height = 128;
  const lCtx = lCanvas.getContext('2d');
  if (lCtx) {
    lCtx.fillStyle = '#909090';
    lCtx.fillRect(0, 0, 128, 128);
    for (let y = 4; y < 128; y += 8) {
      for (let x = 4; x < 128; x += 8) {
        lCtx.fillStyle = '#404040';
        lCtx.fillRect(x + ((y / 8) % 2) * 4 - 1, y - 1, 2, 2);
      }
    }
  }
  const leatherBump = new THREE.CanvasTexture(lCanvas);
  leatherBump.wrapS = THREE.RepeatWrapping;
  leatherBump.wrapT = THREE.RepeatWrapping;
  leatherBump.repeat.set(3, 3);
  leatherBump.colorSpace = THREE.NoColorSpace;
  leatherBump.userData.shared = true;

  // 4. Brushed CNC alloy micro-grain bump
  const baCanvas = document.createElement('canvas');
  baCanvas.width = 128;
  baCanvas.height = 128;
  const baCtx = baCanvas.getContext('2d');
  if (baCtx) {
    baCtx.fillStyle = '#808080';
    baCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y++) {
      const v = 108 + ((y * 37) % 44);
      baCtx.fillStyle = `rgb(${v},${v},${v})`;
      baCtx.fillRect(0, y, 128, 1);
    }
  }
  const brushedAlloyBump = new THREE.CanvasTexture(baCanvas);
  brushedAlloyBump.wrapS = THREE.RepeatWrapping;
  brushedAlloyBump.wrapT = THREE.RepeatWrapping;
  brushedAlloyBump.repeat.set(2, 2);
  brushedAlloyBump.colorSpace = THREE.NoColorSpace;
  brushedAlloyBump.userData.shared = true;

  // 5. Ultra-fine metallic flake micro-bump for clearcoat car paint
  const pfCanvas = document.createElement('canvas');
  pfCanvas.width = 128;
  pfCanvas.height = 128;
  const pfCtx = pfCanvas.getContext('2d');
  if (pfCtx) {
    const img = pfCtx.createImageData(128, 128);
    let seed = 88421;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 128 * 128; i++) {
      const g = Math.round(118 + rand() * 20);
      const o = i * 4;
      img.data[o] = g;
      img.data[o + 1] = g;
      img.data[o + 2] = g;
      img.data[o + 3] = 255;
    }
    pfCtx.putImageData(img, 0, 0);
  }
  const paintFlakeBump = new THREE.CanvasTexture(pfCanvas);
  paintFlakeBump.wrapS = THREE.RepeatWrapping;
  paintFlakeBump.wrapT = THREE.RepeatWrapping;
  paintFlakeBump.repeat.set(6, 6);
  paintFlakeBump.colorSpace = THREE.NoColorSpace;
  paintFlakeBump.userData.shared = true;

  cachedVehiclePbrMaps = {
    carbonMap,
    carbonBump,
    tireTreadBump,
    leatherBump,
    brushedAlloyBump,
    paintFlakeBump,
  };
  return cachedVehiclePbrMaps;
}

function addWheelWithRim(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  withTread = false,
  rotorMat?: THREE.Material,
  caliperMat?: THREE.Material
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const sideSign = x >= 0 ? 1 : -1;

  const spinGroup = new THREE.Group();
  const barrelR = radius * 0.63;
  const wallTube = Math.max(0.026, (radius - barrelR) * 0.34);

  // Outer rubber tread cylinder slightly narrower than total width so torus sidewalls curve cleanly
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, Math.max(0.08, width - wallTube * 0.9), 28),
    tireMat
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinGroup.add(tire);

  // Dual rounded tire sidewall shoulders for realistic radial tire silhouette
  for (const s of [-1, 1]) {
    const sidewall = new THREE.Mesh(
      new THREE.TorusGeometry(radius - wallTube * 0.92, wallTube, 10, 28),
      tireMat
    );
    sidewall.rotation.y = Math.PI / 2;
    sidewall.position.x = s * (width * 0.5 - wallTube * 0.85);
    sidewall.castShadow = true;
    spinGroup.add(sidewall);

    // Sidewall bead ring hugging alloy rim lip
    const bead = new THREE.Mesh(
      new THREE.TorusGeometry(barrelR + wallTube * 0.14, wallTube * 0.42, 8, 24),
      tireMat
    );
    bead.rotation.y = Math.PI / 2;
    bead.position.x = s * (width * 0.5 - wallTube * 0.45);
    spinGroup.add(bead);
  }

  // Dark inner rim drum so wheel is never hollow/see-through
  const drumMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.68,
    metalness: 0.55,
  });
  const innerDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelR * 0.96, barrelR * 0.96, width * 0.78, 24),
    drumMat
  );
  innerDrum.rotation.z = Math.PI / 2;
  spinGroup.add(innerDrum);

  // Machined alloy outer lip ring
  const lipOuter = new THREE.Mesh(
    new THREE.TorusGeometry(barrelR * 0.96, radius * 0.032, 8, 28),
    rimMat
  );
  lipOuter.rotation.y = Math.PI / 2;
  lipOuter.position.x = sideSign * (width * 0.45);
  spinGroup.add(lipOuter);

  // Larger ventilated drilled inner brake rotor + sculpted Brembo-style brake caliper
  if (rotorMat) {
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.50, radius * 0.50, width * 0.14, 24),
      rotorMat
    );
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = sideSign * (width * 0.12);
    spinGroup.add(rotor);
    const slotRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.38, radius * 0.016, 6, 20),
      drumMat
    );
    slotRing.rotation.y = Math.PI / 2;
    slotRing.position.x = sideSign * (width * 0.19);
    spinGroup.add(slotRing);
  }
  if (caliperMat && radius >= 0.3) {
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.24, radius * 0.30, radius * 0.18),
      caliperMat
    );
    caliper.position.set(sideSign * (width * 0.18), radius * 0.18, -radius * 0.28);
    caliper.rotation.x = -0.35;
    const calCap = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.25, radius * 0.08, radius * 0.09),
      rimMat
    );
    calCap.position.set(sideSign * (width * 0.19), radius * 0.18, -radius * 0.28);
    calCap.rotation.x = -0.35;
    pivot.add(caliper, calCap);
  }

  // Concave split 5-twin-spoke (10-spoke Y) CNC alloy face
  const spokeOuterX = sideSign * (width * 0.415);
  const spokeGeo = new THREE.BoxGeometry(0.022, barrelR * 0.88, radius * 0.052);
  for (let s = 0; s < 5; s++) {
    const baseAng = (s / 5) * Math.PI * 2;
    for (const spread of [-0.14, 0.14]) {
      const ang = baseAng + spread;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        spokeOuterX,
        Math.cos(ang) * (barrelR * 0.48),
        Math.sin(ang) * (barrelR * 0.48)
      );
      spoke.rotation.x = ang;
      spoke.rotation.z = sideSign * -0.14;
      spinGroup.add(spoke);
    }
  }

  // Recessed dark metallic center cap + 5 chrome lug bolts
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.14, radius * 0.16, width * 0.16, 14),
    drumMat
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = sideSign * (width * 0.39);
  spinGroup.add(hub);

  const capRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.105, radius * 0.015, 6, 16),
    rimMat
  );
  capRing.rotation.y = Math.PI / 2;
  capRing.position.x = sideSign * (width * 0.472);
  spinGroup.add(capRing);

  const lugGeo = new THREE.CylinderGeometry(radius * 0.022, radius * 0.022, 0.03, 6);
  for (let l = 0; l < 5; l++) {
    const la = (l / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, rimMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(
      sideSign * (width * 0.455),
      Math.cos(la) * (radius * 0.185),
      Math.sin(la) * (radius * 0.185)
    );
    spinGroup.add(lug);
  }

  if (withTread) {
    for (let t = 0; t < 16; t++) {
      const a = (t / 16) * Math.PI * 2;
      const lug = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.78, radius * 0.065, radius * 0.12),
        tireMat
      );
      lug.position.set(0, Math.cos(a) * (radius - 0.004), Math.sin(a) * (radius - 0.004));
      lug.rotation.x = -a;
      spinGroup.add(lug);
    }
  }

  pivot.add(spinGroup);
  parent.add(pivot);
  return pivot;
}

export function getVehicleSeatLocalOffsets(kind: VehicleKind): Array<{ x: number; y: number; z: number }> {
  switch (kind) {
    case 'motorcycle':
    case 'scooter':
    case 'snowbike':
    case 'snowmobile':
    case 'mountain_bike':
    case 'bicycle_2seat':
    case 'aquarail':
      return [
        { x: 0, y: 0.72, z: 0.05 },
        { x: 0, y: 0.74, z: -0.58 },
      ];
    case 'moto_sidecar':
      return [
        { x: -0.38, y: 0.72, z: 0.05 },
        { x: -0.38, y: 0.74, z: -0.58 },
        { x: 0.76, y: 0.56, z: -0.15 },
      ];
    case 'horse':
      return [{ x: 0, y: 1.18, z: -0.08 }];
    case 'motor_glider':
      return [
        { x: 0, y: 0.72, z: 0.45 },
        { x: 0, y: 0.86, z: -0.32 },
      ];
    case 'pg117':
    case 'airboat':
      return [
        { x: -0.45, y: 0.68, z: 0.4 },
        { x: 0.45, y: 0.68, z: 0.4 },
        { x: -0.45, y: 0.68, z: -0.7 },
        { x: 0.45, y: 0.68, z: -0.7 },
      ];
    case 'tukshai':
      return [
        { x: 0, y: 0.74, z: 0.65 },
        { x: -0.38, y: 0.74, z: -0.55 },
        { x: 0.38, y: 0.74, z: -0.55 },
      ];
    case 'monster_truck':
      return [
        { x: -0.5, y: 1.55, z: 0.3 },
        { x: 0.5, y: 1.55, z: 0.3 },
        { x: -0.5, y: 1.48, z: -1.1 },
        { x: 0.5, y: 1.48, z: -1.1 },
      ];
    default:
      return [
        { x: -0.46, y: 0.82, z: 0.32 },
        { x: 0.46, y: 0.82, z: 0.32 },
        { x: -0.46, y: 0.82, z: -0.62 },
        { x: 0.46, y: 0.82, z: -0.62 },
      ];
  }
}

export function createDetailedVehicleRig(
  rawKind: VehicleKind,
  castShadow: boolean,
  skinId = DEFAULT_VEHICLE_SKIN
): VehicleRig {
  const kind: VehicleKind = VEHICLE_SPEC_MAP[rawKind] ? rawKind : 'uaz_closed';
  const spec = VEHICLE_SPEC_MAP[kind];
  const root = new THREE.Group();

  const pbr = getSharedVehiclePbrMaps();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.primaryHex,
    roughness: 0.20,
    metalness: 0.66,
    clearcoat: 0.94,
    clearcoatRoughness: 0.07,
    bumpMap: pbr.paintFlakeBump,
    bumpScale: 0.003,
    envMapIntensity: 1.05,
  });
  const accentBodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.accentHex,
    roughness: 0.28,
    metalness: 0.54,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
    bumpMap: pbr.paintFlakeBump,
    bumpScale: 0.003,
    envMapIntensity: 0.86,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x12151c,
    roughness: 0.64,
    metalness: 0.32,
    bumpMap: pbr.carbonBump,
    bumpScale: 0.006,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x101216,
    roughness: 0.92,
    metalness: 0.04,
    bumpMap: pbr.tireTreadBump,
    bumpScale: 0.018,
    envMapIntensity: 0.38,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.92,
    bumpMap: pbr.brushedAlloyBump,
    bumpScale: 0.005,
    envMapIntensity: 1.25,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x525b68,
    roughness: 0.38,
    metalness: 0.88,
    bumpMap: pbr.brushedAlloyBump,
    bumpScale: 0.009,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.28,
    metalness: 0.45,
    envMapIntensity: 0.85,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.14,
    metalness: 0.96,
    envMapIntensity: 1.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1626,
    roughness: 0.02,
    metalness: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    ior: 1.52,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.68,
    envMapIntensity: 1.95,
  });
  const lampLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2f0ff,
    roughness: 0.03,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.52,
  });

  const headlightBucketMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.72,
    metalness: 0.18,
    envMapIntensity: 0.18,
  });

  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const wheels: THREE.Object3D[] = [];
  const steeringWheels: THREE.Object3D[] = [];
  const propellers: THREE.Object3D[] = [];
  const headlightBeams: THREE.Mesh[] = [];
  const paintMats = [bodyMat];
  const accentPaintMats = [accentBodyMat];

  const addHeadlight = (x: number, y: number, z: number, r = 0.12) => {
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.24, r * 1.24, 0.072, 16),
      headlightBucketMat
    );
    bucket.rotation.x = Math.PI / 2;
    bucket.position.set(x, y, z - 0.018);
    const bezelRing = new THREE.Mesh(
      new THREE.TorusGeometry(r * 1.08, r * 0.14, 10, 20),
      chromeMat
    );
    bezelRing.position.set(x, y, z + 0.018);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.075, 16), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(x, y, z);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.022, 16), lampLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, y, z + 0.042);
    root.add(bucket, bezelRing, hl, lens);

    const beamGeo = new THREE.ConeGeometry(1.15, 7.2, 12, 1, true);
    beamGeo.translate(0, -3.6, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(x, y, z + 0.08);
    beam.visible = false;
    root.add(beam);
    headlightBeams.push(beam);
  };

  const addTaillight = (x: number, y: number, z: number, w = 0.22, h = 0.1) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.06), darkMat);
    frame.position.set(x, y, z + 0.01);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), taillightMat);
    tl.position.set(x, y, z);
    root.add(frame, tl);
  };

  // =========================================================================
  // 1. WATER VEHICLES (PG-117 Speedboat, Aquarail Jet Ski, Airboat)
  // =========================================================================
  if (kind === 'pg117' || kind === 'aquarail' || kind === 'airboat') {
    if (kind === 'pg117') {
      // Matches Image 1: Weathered olive-teal V-hull boat, searchlight windshield, 5 seats, stern flag & propeller
      const hullLower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 5.8), bodyMat);
      hullLower.position.set(0, 0.42, 0);
      hullLower.castShadow = castShadow;
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.8, 4), bodyMat);
      bow.rotation.x = Math.PI / 2;
      bow.rotation.y = Math.PI / 4;
      bow.scale.set(1.38, 1.0, 0.55);
      bow.position.set(0, 0.45, 3.65);
      const deckTop = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.16, 2.2), bodyMat);
      deckTop.position.set(0, 0.72, 1.9);
      const hatch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.05), accentBodyMat);
      hatch.position.set(0, 0.83, 1.85);
      const cockpitRimL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 3.4), bodyMat);
      cockpitRimL.position.set(-0.96, 0.76, -0.9);
      const cockpitRimR = cockpitRimL.clone();
      cockpitRimR.position.x = 0.96;
      const sternWall = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 0.24), bodyMat);
      sternWall.position.set(0, 0.74, -2.75);
      // Angled dual-pane windshield + top left searchlight
      const windFrame = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.56, 0.09), glassMat);
      windFrame.position.set(0, 1.08, 0.82);
      windFrame.rotation.x = -0.36;
      const windBar = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.07, 0.11), darkMat);
      windBar.position.set(0, 1.32, 0.72);
      const searchLight = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 12), chromeMat);
      searchLight.rotation.x = Math.PI / 2;
      searchLight.position.set(-0.82, 1.44, 0.72);
      addHeadlight(-0.82, 1.44, 0.82, 0.11);
      // 5 Boat Seats + Steering Wheel + Stern Flag & Prop
      const seatCoords = [
        [-0.45, 0.62, 0.15],
        [0.45, 0.62, 0.15],
        [-0.54, 0.62, -1.1],
        [0, 0.62, -1.1],
        [0.54, 0.62, -1.1],
      ];
      for (const [sx, sy, sz] of seatCoords) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.4), accentBodyMat);
        seat.position.set(sx, sy, sz);
        root.add(seat);
      }
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 14), darkMat);
      wheel.position.set(-0.45, 0.86, 0.55);
      wheel.rotation.x = -0.4;
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), darkMat);
      flagPole.position.set(0, 1.15, -2.78);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.34), darkMat);
      flag.position.set(0, 1.38, -2.95);
      const prop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.06), chromeMat);
      prop.position.set(0, 0.16, -2.96);
      propellers.push(prop);
      root.add(hullLower, bow, deckTop, hatch, cockpitRimL, cockpitRimR, sternWall, windFrame, windBar, searchLight, wheel, flagPole, flag, prop);
    } else if (kind === 'aquarail') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, 3.05), bodyMat);
      hull.position.set(0, 0.38, 0);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.95, 4), bodyMat);
      nose.rotation.x = Math.PI / 2;
      nose.rotation.y = Math.PI / 4;
      nose.scale.set(1.2, 1.0, 0.55);
      nose.position.set(0, 0.4, 1.9);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 1.32), darkMat);
      seat.position.set(0, 0.68, -0.25);
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.72), accentBodyMat);
      cowl.position.set(0, 0.74, 0.65);
      cowl.rotation.x = -0.35;
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.76, 8), chromeMat);
      handlebar.rotation.z = Math.PI / 2;
      handlebar.position.set(0, 0.94, 0.55);
      addHeadlight(0, 0.78, 1.05, 0.1);
      root.add(hull, nose, seat, cowl, handlebar);
    } else {
      // Airboat: Flat pontoon hull + high seat + rear fan cage & giant prop
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 4.4), bodyMat);
      hull.position.set(0, 0.32, 0);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 2.2), accentBodyMat);
      deck.position.set(0, 0.6, 0.55);
      const cage = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 8, 20), chromeMat);
      cage.position.set(0, 1.38, -1.65);
      const fanProp = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.11, 0.06), darkMat);
      fanProp.position.set(0, 1.38, -1.65);
      propellers.push(fanProp);
      addHeadlight(-0.68, 0.72, 2.15, 0.11);
      addHeadlight(0.68, 0.72, 2.15, 0.11);
      root.add(hull, deck, cage, fanProp);
    }
  }
  // =========================================================================
  // 2. MONSTER TRUCK (Matches Image 2: Cobalt Blue Lifted Truck + Huge Tread Tyres)
  // =========================================================================
  else if (kind === 'monster_truck') {
    // Subframe & coilover shock axles
    const subframe = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.32, 3.65), darkMat);
    subframe.position.set(0, 1.02, 0);
    for (const sz of [1.45, -1.45]) {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.45, 10), darkMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, 0.88, sz);
      root.add(axle);
      for (const sx of [-0.72, 0.72]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), chromeMat);
        strut.position.set(sx, 1.18, sz);
        strut.rotation.z = sx > 0 ? 0.18 : -0.18;
        root.add(strut);
      }
    }
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.68, 4.45), bodyMat);
    lowerBody.position.set(0, 1.65, 0);
    lowerBody.castShadow = castShadow;
    const singleCab = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 1.55), bodyMat);
    singleCab.position.set(0, 2.34, 0.25);
    singleCab.castShadow = castShadow;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 0.12), glassMat);
    windshield.position.set(0, 2.3, 1.04);
    windshield.rotation.x = -0.26;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.36, 0.08), chromeMat);
    grille.position.set(0, 1.68, 2.25);
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.2, 0.22), darkMat);
    frontBumper.position.set(0, 1.38, 2.28);
    root.add(subframe, lowerBody, singleCab, windshield, grille, frontBumper);

    addHeadlight(-0.76, 1.68, 2.26, 0.13);
    addHeadlight(0.76, 1.68, 2.26, 0.13);
    addTaillight(-0.82, 1.68, -2.25);
    addTaillight(0.82, 1.68, -2.25);

    const mCoords: Array<[number, number, number, boolean]> = [
      [-1.34, 0.88, 1.48, true],
      [1.34, 0.88, 1.48, true],
      [-1.34, 0.88, -1.48, false],
      [1.34, 0.88, -1.48, false],
    ];
    for (const [wx, wy, wz, isFront] of mCoords) {
      const w = addWheelWithRim(root, wx, wy, wz, 0.88, 0.64, tireMat, rimMat, true, rotorMat, caliperMat);
      wheels.push(w);
      if (isFront) steeringWheels.push(w);
    }
  }
  // =========================================================================
  // 3. MOTORCYCLES, SIDECAR (Image 3), SCOOTER, ATV, SNOWBIKE, SNOWMOBILE, BICYCLES
  // =========================================================================
  else if (
    kind === 'motorcycle' ||
    kind === 'moto_sidecar' ||
    kind === 'scooter' ||
    kind === 'snowbike' ||
    kind === 'mountain_bike' ||
    kind === 'bicycle_2seat'
  ) {
    const bikeGroup = new THREE.Group();
    const isSidecar = kind === 'moto_sidecar';
    if (isSidecar) bikeGroup.position.x = -0.38;

    const wheelR = kind === 'scooter' ? 0.28 : 0.38;
    const wWidth = kind === 'mountain_bike' || kind === 'bicycle_2seat' ? 0.08 : 0.16;
    const frameThick = kind === 'mountain_bike' || kind === 'bicycle_2seat' ? 0.08 : 0.28;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(frameThick, 0.34, 1.38), bodyMat);
    frame.position.set(0, 0.62, 0);
    frame.castShadow = castShadow;
    const fuelTank = new THREE.Mesh(new THREE.BoxGeometry(frameThick + 0.06, 0.24, 0.56), accentBodyMat);
    fuelTank.position.set(0, 0.84, 0.26);
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.12, kind === 'bicycle_2seat' ? 1.15 : 0.72),
      darkMat
    );
    seat.position.set(0, 0.8, -0.3);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.76, 8), chromeMat);
    fork.position.set(0, 0.72, 0.72);
    fork.rotation.x = 0.35;
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8), darkMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.04, 0.58);
    // Adventure X-fairing cowl on moto_sidecar / motorcycle
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.24), darkMat);
    cowl.position.set(0, 0.92, 0.74);
    cowl.rotation.x = -0.25;
    bikeGroup.add(frame, fuelTank, seat, fork, handleBar, cowl);

    const rearW = addWheelWithRim(bikeGroup, 0, wheelR, -0.75, wheelR, wWidth, tireMat, rimMat);
    wheels.push(rearW);
    if (kind === 'snowbike') {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 1.05), accentBodyMat);
      ski.position.set(0, 0.06, 0.85);
      bikeGroup.add(ski);
      steeringWheels.push(ski);
    } else {
      const frontW = addWheelWithRim(bikeGroup, 0, wheelR, 0.8, wheelR, wWidth, tireMat, rimMat);
      wheels.push(frontW);
      steeringWheels.push(frontW);
    }

    root.add(bikeGroup);
    addHeadlight(isSidecar ? -0.38 : 0, 0.92, 0.88, 0.11);
    addTaillight(isSidecar ? -0.38 : 0, 0.72, -0.98, 0.16, 0.08);

    if (isSidecar) {
      // Matches Image 3: Right-side contoured metal sidecar tub + windshield + 3rd wheel
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.96, 8), darkMat);
      strut.rotation.z = Math.PI / 2;
      strut.position.set(0.18, 0.42, -0.15);
      const tub = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 1.52), bodyMat);
      tub.position.set(0.76, 0.56, -0.1);
      tub.castShadow = castShadow;
      const tubNose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.58, 4), bodyMat);
      tubNose.rotation.x = Math.PI / 2;
      tubNose.rotation.y = Math.PI / 4;
      tubNose.scale.set(1.2, 1.0, 0.68);
      tubNose.position.set(0.76, 0.54, 0.9);
      const sideShield = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.26, 0.06), glassMat);
      sideShield.position.set(0.76, 0.9, 0.24);
      sideShield.rotation.x = -0.35;
      const sideWheel = addWheelWithRim(root, 1.18, 0.34, -0.2, 0.34, 0.16, tireMat, rimMat);
      wheels.push(sideWheel);
      addHeadlight(1.18, 0.56, 0.22, 0.07);
      root.add(strut, tub, tubNose, sideShield);
    }
  } else if (kind === 'snowmobile') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 1.88), bodyMat);
    body.position.set(0, 0.56, 0);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.85), accentBodyMat);
    hood.position.set(0, 0.68, 0.82);
    hood.rotation.x = 0.25;
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.32, 0.08), glassMat);
    shield.position.set(0, 0.94, 0.56);
    shield.rotation.x = -0.38;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.92), darkMat);
    seat.position.set(0, 0.84, -0.32);
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.26, 1.48), tireMat);
    track.position.set(0, 0.22, -0.38);
    for (const sx of [-0.46, 0.46]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.05), darkMat);
      ski.position.set(sx, 0.07, 1.05);
      root.add(ski);
      steeringWheels.push(ski);
    }
    addHeadlight(0, 0.72, 1.25, 0.12);
    addTaillight(0, 0.64, -0.96, 0.35, 0.08);
    root.add(body, hood, shield, seat, track);
  } else if (kind === 'quad_atv') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.72), bodyMat);
    body.position.set(0, 0.64, 0);
    body.castShadow = castShadow;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.86), darkMat);
    seat.position.set(0, 0.9, -0.18);
    const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 8), chromeMat);
    bars.rotation.z = Math.PI / 2;
    bars.position.set(0, 1.06, 0.45);
    root.add(body, seat, bars);
    addHeadlight(-0.26, 0.74, 0.88, 0.09);
    addHeadlight(0.26, 0.74, 0.88, 0.09);
    for (const [wx, wz, f] of [
      [-0.64, 0.65, true],
      [0.64, 0.65, true],
      [-0.64, -0.65, false],
      [0.64, -0.65, false],
    ] as Array<[number, number, boolean]>) {
      const w = addWheelWithRim(root, wx, 0.36, wz, 0.36, 0.24, tireMat, rimMat, true);
      wheels.push(w);
      if (f) steeringWheels.push(w);
    }
  }
  // =========================================================================
  // 4. MOTOR GLIDER (Flying Vehicle)
  // =========================================================================
  else if (kind === 'motor_glider') {
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 3.35), bodyMat);
    fuselage.position.set(0, 0.76, 0);
    fuselage.castShadow = castShadow;
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 2.4, 10), darkMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.95, -2.55);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.65), accentBodyMat);
    tailFin.position.set(0, 1.38, -3.55);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 1.38), accentBodyMat);
    wing.position.set(0, 1.88, 0.15);
    wing.castShadow = castShadow;
    for (const sx of [-1.45, 1.45]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 6), chromeMat);
      strut.position.set(sx * 0.62, 1.32, 0.15);
      strut.rotation.z = sx > 0 ? -0.45 : 0.45;
      root.add(strut);
    }
    const prop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.05), darkMat);
    prop.position.set(0, 1.18, -1.72);
    propellers.push(prop);
    const noseW = addWheelWithRim(root, 0, 0.24, 1.25, 0.24, 0.14, tireMat, rimMat);
    const rearL = addWheelWithRim(root, -0.78, 0.28, -0.45, 0.28, 0.16, tireMat, rimMat);
    const rearR = addWheelWithRim(root, 0.78, 0.28, -0.45, 0.28, 0.16, tireMat, rimMat);
    wheels.push(noseW, rearL, rearR);
    steeringWheels.push(noseW);
    addHeadlight(0, 0.8, 1.68, 0.12);
    root.add(fuselage, tailBoom, tailFin, wing, prop);
  }
  // =========================================================================
  // 5. HORSE MOUNT (Special Mount)
  // =========================================================================
  else if (kind === 'horse') {
    const barrelBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.18, 8, 14), bodyMat);
    barrelBody.rotation.x = Math.PI / 2;
    barrelBody.position.set(0, 1.02, 0);
    barrelBody.castShadow = castShadow;
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.58, 6, 10), bodyMat);
    neck.position.set(0, 1.46, 0.68);
    neck.rotation.x = 0.52;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.56), bodyMat);
    head.position.set(0, 1.72, 0.98);
    head.rotation.x = 0.35;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.56), accentBodyMat);
    saddle.position.set(0, 1.38, -0.05);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.16), darkMat);
    mane.position.set(0, 1.56, 0.56);
    mane.rotation.x = 0.52;
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.55, 6, 8), darkMat);
    tail.position.set(0, 0.92, -0.96);
    tail.rotation.x = 0.32;
    root.add(barrelBody, neck, head, saddle, mane, tail);
    for (const [lx, lz] of [
      [-0.22, 0.56],
      [0.22, 0.56],
      [-0.22, -0.58],
      [0.22, -0.58],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.9, 8), bodyMat);
      leg.position.set(lx, 0.45, lz);
      root.add(leg);
      wheels.push(leg);
    }
  }
  // =========================================================================
  // 5B. SLEEK LOW-SLUNG OPEN-TOP SPORTS ROADSTER (coupe_rb)
  // =========================================================================
  else if (kind === 'coupe_rb') {
    const splitterMat = new THREE.MeshPhysicalMaterial({
      color: 0x262d38,
      map: pbr.carbonMap,
      bumpMap: pbr.carbonBump,
      bumpScale: 0.015,
      roughness: 0.52,
      metalness: 0.26,
      clearcoat: 0.16,
      clearcoatRoughness: 0.44,
      envMapIntensity: 0.42,
    });
    const trimSilverMat = new THREE.MeshStandardMaterial({
      color: 0xb5c0cc,
      roughness: 0.28,
      metalness: 0.86,
      bumpMap: pbr.brushedAlloyBump,
      bumpScale: 0.005,
      envMapIntensity: 0.85,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x16181e,
      roughness: 0.82,
      metalness: 0.04,
      bumpMap: pbr.leatherBump,
      bumpScale: 0.008,
    });
    const leatherAccentMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.78,
      metalness: 0.05,
      bumpMap: pbr.leatherBump,
      bumpScale: 0.008,
    });
    const wellMat = new THREE.MeshStandardMaterial({
      color: 0x06080b,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.12,
    });
    const wRadius = 0.42;
    const bodyWidth = 2.04;
    const bodyLen = 4.46;

    // Carbon/slate lower aero undertray + side splitters
    const lowerPan = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.12, 0.11, bodyLen - 0.18), splitterMat);
    lowerPan.position.set(0, 0.22, -0.02);
    lowerPan.castShadow = castShadow;
    root.add(lowerPan);

    // Sculpted extruded aerodynamic side-profile body tub (smooth curved hood, door line & rear haunch)
    const prof = new THREE.Shape();
    prof.moveTo(-2.14, 0.24);
    prof.lineTo(2.08, 0.24);
    prof.quadraticCurveTo(2.28, 0.30, 2.24, 0.56); // sleek front bumper nose
    prof.quadraticCurveTo(2.12, 0.74, 1.54, 0.82); // sculpted front fender crest clearing wheel arch
    prof.quadraticCurveTo(1.06, 0.86, 0.56, 0.82); // low raked hood line
    prof.lineTo(-0.56, 0.78); // recessed cockpit door sill
    prof.quadraticCurveTo(-1.05, 0.88, -1.52, 0.91); // muscular rear haunch
    prof.quadraticCurveTo(-2.08, 0.90, -2.20, 0.76); // tapered fastback tail
    prof.lineTo(-2.22, 0.42);
    prof.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(prof, {
      depth: bodyWidth - 0.28,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.06,
      bevelSegments: 5,
      curveSegments: 24,
    });
    bodyGeo.center();
    bodyGeo.rotateY(-Math.PI / 2); // +X of shape (nose) -> +Z forward
    const mainBody = new THREE.Mesh(bodyGeo, bodyMat);
    mainBody.position.set(0, 0.57, 0.0);
    mainBody.castShadow = castShadow;
    mainBody.receiveShadow = true;
    root.add(mainBody);

    // Dark recessed inner wheel-well liners tucked cleanly UNDER the fenders (never clipping hood!)
    for (const sx of [-1, 1]) {
      for (const fz of [1.44, -1.40]) {
        const well = new THREE.Mesh(
          new THREE.CylinderGeometry(wRadius * 0.92, wRadius * 0.92, 0.26, 20),
          wellMat
        );
        well.rotation.z = Math.PI / 2;
        well.position.set(sx * (bodyWidth * 0.405), wRadius - 0.02, fz);
        root.add(well);

        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(wRadius + 0.028, 0.036, 10, 24, Math.PI),
          bodyMat
        );
        arch.rotation.y = Math.PI / 2;
        arch.position.set(sx * (bodyWidth * 0.495), wRadius + 0.004, fz);
        arch.castShadow = castShadow;
        root.add(arch);
      }

      // Sculpted dark aero side skirt blade + subtle side air intake gill
      const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 1.98), splitterMat);
      sideBlade.position.set(sx * (bodyWidth * 0.495), 0.25, 0.02);
      const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.48), wellMat);
      sideIntake.position.set(sx * (bodyWidth * 0.50), 0.56, -0.78);
      // Sleek curved door handle + mirror stalk + aerodynamic mirror cap
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.16), trimSilverMat);
      handle.position.set(sx * (bodyWidth * 0.505), 0.72, -0.18);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.12, 8), splitterMat);
      stalk.rotation.z = sx * -0.85;
      stalk.position.set(sx * (bodyWidth * 0.485), 0.84, 0.52);
      const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), bodyMat);
      mirrorCap.scale.set(1.25, 0.68, 0.95);
      mirrorCap.position.set(sx * (bodyWidth * 0.545), 0.89, 0.50);
      // Subtle vertical door shutline seam for realistic stamped body panels
      const doorSeamF = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.42, 0.016), wellMat);
      doorSeamF.position.set(sx * (bodyWidth * 0.502), 0.52, 0.46);
      const doorSeamR = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.44, 0.016), wellMat);
      doorSeamR.position.set(sx * (bodyWidth * 0.502), 0.54, -0.52);
      // Quad brushed titanium exhaust tips with dark hollow bores inside rear diffuser
      for (const exOff of [0.46, 0.60]) {
        const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.050, 0.18, 12), chromeMat);
        ex.rotation.x = Math.PI / 2;
        ex.position.set(sx * exOff, 0.29, -bodyLen * 0.5 - 0.04);
        const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.19, 10), wellMat);
        bore.rotation.x = Math.PI / 2;
        bore.position.set(sx * exOff, 0.29, -bodyLen * 0.5 - 0.042);
        root.add(ex, bore);
      }
      root.add(sideBlade, sideIntake, handle, stalk, mirrorCap, doorSeamF, doorSeamR);
    }

    // Recessed honeycomb front grille, sculpted chin splitter & slim DRL LED blades (flush with beveled nose!)
    const noseZ = 2.29;
    const chinSplitter = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.08, 0.055, 0.30), splitterMat);
    chinSplitter.position.set(0, 0.23, noseZ - 0.04);
    const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.58, 0.20, 0.10), wellMat);
    grilleRecess.position.set(0, 0.39, noseZ);
    const grilleSlats = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.56, 0.024, 0.11), trimSilverMat);
    grilleSlats.position.set(0, 0.41, noseZ + 0.006);
    const drlL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.020, 0.075), headlightMat);
    drlL.position.set(-0.69, 0.655, noseZ - 0.038);
    drlL.rotation.z = -0.14;
    const drlR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.020, 0.075), headlightMat);
    drlR.position.set(0.69, 0.655, noseZ - 0.038);
    drlR.rotation.z = 0.14;
    // Satin carbon center hood aero vent / racing stripe sitting flush along sculpted hood curve
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.012, 1.32), splitterMat);
    hoodStripe.position.set(0, 0.862, 1.30);
    hoodStripe.rotation.x = 0.032;
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.014, 0.20), wellMat);
    hoodVent.position.set(0, 0.865, 1.18);
    hoodVent.rotation.x = 0.032;
    root.add(hoodStripe, hoodVent);
    // Subtle flush hood crease lines
    for (const sx of [-0.46, 0.46]) {
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 1.30), bodyMat);
      crease.position.set(sx, 0.858, 1.28);
      crease.rotation.x = 0.032;
      root.add(crease);
    }

    // Sculpted carbon rear diffuser + vertical aero fins + integrated ducktail spoiler
    const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.18, 0.20, 0.14), splitterMat);
    rearDiffuser.position.set(0, 0.32, -bodyLen * 0.495);
    for (const fx of [-0.26, 0, 0.26]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.18, 0.18), splitterMat);
      fin.position.set(fx, 0.29, -bodyLen * 0.5 - 0.01);
      root.add(fin);
    }
    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.22, 0.044, 0.24), splitterMat);
    ducktail.position.set(0, 0.96, -bodyLen * 0.465);
    ducktail.rotation.x = 0.24;
    for (const sx of [-0.66, 0.66]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.10, 0.14), splitterMat);
      strut.position.set(sx, 0.91, -bodyLen * 0.46);
      root.add(strut);
    }
    for (const sx of [-(bodyWidth - 0.22) * 0.5, (bodyWidth - 0.22) * 0.5]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.11, 0.26), splitterMat);
      endplate.position.set(sx, 0.965, -bodyLen * 0.465);
      endplate.rotation.x = 0.18;
      root.add(endplate);
    }
    root.add(chinSplitter, grilleRecess, grilleSlats, drlL, drlR, rearDiffuser, ducktail);

    // Deep recessed dark open-top cockpit tub + dashboard + steering wheel + low bolstered sport seats
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.18, 1.34), wellMat);
    tub.position.set(0, 0.68, -0.06);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.26, 0.42), leatherMat);
    dash.position.set(0, 0.81, 0.56);
    const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 1.12), splitterMat);
    centerConsole.position.set(0, 0.72, -0.02);
    const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 20), leatherMat);
    steerWheel.position.set(-0.39, 0.90, 0.34);
    steerWheel.rotation.x = -0.35;
    root.add(tub, dash, centerConsole, steerWheel);

    for (const sx of [-0.40, 0.40]) {
      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.48), leatherMat);
      seatBase.position.set(sx, 0.72, -0.10);
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.12), leatherMat);
      seatBack.position.set(sx, 0.92, -0.36);
      seatBack.rotation.x = -0.26;
      const bolsterStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.03), leatherAccentMat);
      bolsterStrip.position.set(sx, 0.91, -0.295);
      bolsterStrip.rotation.x = -0.26;
      const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.09, 6, 10), leatherMat);
      headrest.rotation.z = Math.PI / 2;
      headrest.scale.set(0.82, 1.0, 0.65);
      headrest.position.set(sx, 1.16, -0.43);
      // Sleek individual twin-hoop roadster roll bar behind each seat
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.028, 8, 18, Math.PI), trimSilverMat);
      hoop.position.set(sx, 0.94, -0.56);
      root.add(seatBase, seatBack, bolsterStrip, headrest, hoop);
    }

    // Sharply raked wraparound tinted windshield + sculpted painted A-pillars & top header
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 0.045), glassMat);
    windshield.position.set(0, 1.02, 0.64);
    windshield.rotation.x = -0.92;
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.055, 0.085), splitterMat);
    headerBar.position.set(0, 1.16, 0.45);
    root.add(windshield, headerBar);
    for (const sx of [-0.79, 0.79]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.50, 8), splitterMat);
      pillar.position.set(sx, 1.01, 0.64);
      pillar.rotation.x = -0.92;
      root.add(pillar);
    }

    // Carbon front bumper aero canards & glowing amber/crimson fender side markers
    const amberMarkerMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    for (const sx of [-1, 1]) {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.22), splitterMat);
      canard.position.set(sx * (bodyWidth * 0.49), 0.34, noseZ - 0.14);
      canard.rotation.set(0.18, sx * -0.28, sx * 0.22);
      const markerF = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.14), amberMarkerMat);
      markerF.position.set(sx * (bodyWidth * 0.506), 0.48, 1.88);
      const markerR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.14), taillightMat);
      markerR.position.set(sx * (bodyWidth * 0.506), 0.58, -1.86);
      root.add(canard, markerF, markerR);
    }

    // Rear decklid smoked engine bay glass + metallic twin-turbo plenum bars + louver slats + fuel cap
    const deckGlass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.018, 0.72), glassMat);
    deckGlass.position.set(0, 0.916, -1.24);
    deckGlass.rotation.x = -0.05;
    for (const px of [-0.18, 0.18]) {
      const plenum = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.52, 10), trimSilverMat);
      plenum.rotation.x = Math.PI / 2;
      plenum.position.set(px, 0.89, -1.24);
      root.add(plenum);
    }
    for (let lv = 0; lv < 3; lv++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.014, 0.045), splitterMat);
      slat.position.set(0, 0.928, -1.04 - lv * 0.18);
      slat.rotation.x = 0.22;
      root.add(slat);
    }
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 16), chromeMat);
    fuelCap.position.set(0.82, 0.905, -0.98);
    fuelCap.rotation.z = -0.25;
    root.add(deckGlass, fuelCap);

    // Dual aerodynamic windshield wipers tucked at cowl
    for (const wxOff of [-0.28, 0.16]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.016, 0.022), splitterMat);
      wiper.position.set(wxOff, 0.865, 0.82);
      wiper.rotation.y = 0.12;
      root.add(wiper);
    }

    // Glowing cockpit digital gauge cluster & center infotainment screen
    const gaugeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const gaugeScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.015), gaugeMat);
    gaugeScreen.position.set(-0.39, 0.92, 0.36);
    gaugeScreen.rotation.x = -0.3;
    const centerScreen = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.015), gaugeMat);
    centerScreen.position.set(0, 0.89, 0.42);
    centerScreen.rotation.x = -0.22;
    root.add(gaugeScreen, centerScreen);

    // Slim projector LED headlights & full-width crimson LED taillight bar
    addHeadlight(-0.70, 0.555, noseZ - 0.022, 0.072);
    addHeadlight(0.70, 0.555, noseZ - 0.022, 0.072);
    const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.84, 0.09, 0.07), wellMat);
    tailHousing.position.set(0, 0.70, -bodyLen * 0.50);
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.78, 0.038, 0.08), taillightMat);
    tailBar.position.set(0, 0.70, -bodyLen * 0.505);
    root.add(tailHousing, tailBar);

    // Wide low-profile sports wheels with sculpted radial tires & machined metallic rims
    const wx = bodyWidth * 0.475;
    const wFL = addWheelWithRim(root, -wx, wRadius, 1.44, wRadius, 0.34, tireMat, rimMat, false, rotorMat, caliperMat);
    const wFR = addWheelWithRim(root, wx, wRadius, 1.44, wRadius, 0.34, tireMat, rimMat, false, rotorMat, caliperMat);
    const wRL = addWheelWithRim(root, -wx, wRadius, -1.40, wRadius, 0.38, tireMat, rimMat, false, rotorMat, caliperMat);
    const wRR = addWheelWithRim(root, wx, wRadius, -1.40, wRadius, 0.38, tireMat, rimMat, false, rotorMat, caliperMat);
    wheels.push(wFL, wFR, wRL, wRR);
    steeringWheels.push(wFL, wFR);
  }
  // =========================================================================
  // 6. ALL 4-WHEEL & 3-WHEEL CARS / JEEPS / SPORTS / TRUCKS / VAN / TUKSHAI
  // =========================================================================
  else {
    const isSports = kind === 'mirado' || kind === 'mirado_open';
    const isDacia = kind === 'dacia';
    const isBuggy = kind === 'buggy' || kind === 'utv';
    const isBrdm = kind === 'brdm2';
    const isPickup = kind === 'pickup_closed' || kind === 'pickup_open' || kind === 'rony';
    const isMiniBus = kind === 'mini_bus';
    const isTukshai = kind === 'tukshai';
    const isOpenTop =
      kind === 'uaz_open' || kind === 'mirado_open' || kind === 'pickup_open' || kind === 'buggy';

    const wRadius = isBrdm ? 0.52 : isSports || isDacia ? 0.4 : isTukshai ? 0.28 : 0.48;
    const bodyWidth = isTukshai ? 1.48 : isMiniBus ? 2.15 : isSports ? 2.02 : 2.1;
    const bodyLen = isTukshai ? 2.75 : isMiniBus ? 4.65 : isSports ? 4.45 : 4.2;
    const bodyHeight = isSports ? 0.54 : isMiniBus ? 0.88 : isBuggy ? 0.44 : 0.72;
    const chassisY = isSports ? 0.58 : isBrdm ? 0.96 : 0.78;

    const cShape = new THREE.Shape();
    const hw = bodyLen * 0.5;
    const hh = bodyHeight * 0.5;
    const rCorner = isSports || isDacia ? 0.14 : 0.08;
    cShape.moveTo(-hw + rCorner, -hh);
    cShape.lineTo(hw - rCorner, -hh);
    cShape.quadraticCurveTo(hw, -hh, hw, -hh + rCorner);
    cShape.lineTo(hw, hh - rCorner);
    cShape.quadraticCurveTo(hw, hh, hw - rCorner, hh);
    cShape.lineTo(-hw + rCorner, hh);
    cShape.quadraticCurveTo(-hw, hh, -hw, hh - rCorner);
    cShape.lineTo(-hw, -hh + rCorner);
    cShape.quadraticCurveTo(-hw, -hh, -hw + rCorner, -hh);

    const chassisGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: Math.max(0.6, bodyWidth - 0.16),
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 8,
    });
    chassisGeo.center();
    chassisGeo.rotateY(-Math.PI / 2);
    const chassis = new THREE.Mesh(chassisGeo, bodyMat);
    chassis.position.set(0, chassisY, 0);
    chassis.castShadow = castShadow;
    chassis.receiveShadow = true;
    root.add(chassis);

    if (!isTukshai && !isBuggy) {
      const wellMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.95, metalness: 0.0 });
      const wzPos = bodyLen * 0.33;
      for (const sx of [-1, 1]) {
        for (const fz of [wzPos, -wzPos]) {
          const well = new THREE.Mesh(
            new THREE.CylinderGeometry(wRadius + 0.06, wRadius + 0.06, 0.32, 16, 1, false, 0, Math.PI),
            wellMat
          );
          well.rotation.z = Math.PI / 2;
          well.rotation.x = Math.PI / 2;
          well.position.set(sx * (bodyWidth * 0.45), wRadius + 0.01, fz);
          root.add(well);

          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(wRadius + 0.08, 0.048, 6, 18, Math.PI),
            isBrdm ? bodyMat : darkMat
          );
          arch.rotation.y = Math.PI / 2;
          arch.position.set(sx * (bodyWidth * 0.505), wRadius + 0.01, fz);
          root.add(arch);
        }
      }
    }

    // Chrome or steel bumpers + detailed front grille (matches Dacia, UAZ, Mirado reference images)
    const frontBumper = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth + 0.08, 0.16, 0.18),
      isDacia || isSports ? chromeMat : darkMat
    );
    frontBumper.position.set(0, chassisY - bodyHeight * 0.34, bodyLen * 0.5 + 0.06);
    const rearBumper = frontBumper.clone();
    rearBumper.position.z = -bodyLen * 0.5 - 0.06;
    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.66, bodyHeight * 0.42, 0.07),
      isSports ? chromeMat : darkMat
    );
    grille.position.set(0, chassisY + 0.06, bodyLen * 0.5 + 0.02);
    root.add(frontBumper, rearBumper, grille);

    // Cabin / Roll cage / Roof styling
    if (isBuggy) {
      const cageTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 1.75), darkMat);
      cageTop.position.set(0, 1.66, -0.15);
      for (const cx of [-0.66, 0.66]) {
        const postF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.88, 6), darkMat);
        postF.position.set(cx, 1.3, 0.65);
        postF.rotation.x = -0.35;
        const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.88, 6), darkMat);
        postR.position.set(cx, 1.3, -0.95);
        postR.rotation.x = 0.25;
        root.add(postF, postR);
      }
      root.add(cageTop);
    } else if (isBrdm) {
      // Sloped armoured hull + roof hatch
      const upperHull = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.64, 3.45), bodyMat);
      upperHull.position.set(0, 1.44, -0.15);
      upperHull.castShadow = castShadow;
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.54, 0.24, 10), accentBodyMat);
      turret.position.set(0, 1.84, 0.15);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.08), darkMat);
      slit.position.set(0, 1.45, 1.58);
      root.add(upperHull, turret, slit);
    } else if (isPickup) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.78, 1.55), bodyMat);
      cab.position.set(0, chassisY + bodyHeight * 0.5 + 0.36, 0.35);
      cab.castShadow = castShadow;
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.58, 0.1), glassMat);
      windshield.position.set(0, chassisY + bodyHeight * 0.5 + 0.35, 1.15);
      windshield.rotation.x = -0.22;
      const bedL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 1.75), bodyMat);
      bedL.position.set(-0.96, chassisY + bodyHeight * 0.5 + 0.18, -1.25);
      const bedR = bedL.clone();
      bedR.position.x = 0.96;
      root.add(cab, windshield, bedL, bedR);
      if (isOpenTop) {
        const rollbar = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 6, 12, Math.PI), darkMat);
        rollbar.position.set(0, chassisY + bodyHeight * 0.5 + 0.35, -0.45);
        root.add(rollbar);
      }
    } else {
      const cabLen = isMiniBus ? 3.55 : isDacia ? 2.15 : isSports ? 1.85 : 2.38;
      const cabH = isMiniBus ? 0.94 : isSports ? 0.56 : 0.84;
      const cabZ = isMiniBus ? -0.15 : isDacia || isSports ? -0.22 : -0.35;
      const cabMat = kind === 'uaz_soft' ? accentBodyMat : bodyMat;

      if (!isOpenTop) {
        const cabShape = new THREE.Shape();
        const halfL = cabLen * 0.5;
        const slopeF = isSports ? 0.52 : isDacia ? 0.42 : 0.24;
        const slopeR = isSports ? 0.62 : isDacia ? 0.36 : 0.10;
        cabShape.moveTo(-halfL, -cabH * 0.5);
        cabShape.lineTo(halfL, -cabH * 0.5);
        cabShape.lineTo(halfL - slopeF, cabH * 0.5);
        cabShape.lineTo(-halfL + slopeR, cabH * 0.5);
        cabShape.closePath();
        const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
          depth: Math.max(0.6, bodyWidth - 0.32),
          bevelEnabled: true,
          bevelThickness: 0.07,
          bevelSize: 0.04,
          bevelSegments: 2,
        });
        cabGeo.center();
        cabGeo.rotateY(-Math.PI / 2);
        const cab = new THREE.Mesh(cabGeo, cabMat);
        cab.position.set(0, chassisY + bodyHeight * 0.5 + cabH * 0.46, cabZ);
        cab.castShadow = castShadow;
        cab.receiveShadow = true;
        root.add(cab);

        // Dark tinted side & rear window glazing bands so cabin reads like a real car
        const sideGlass = new THREE.Mesh(
          new THREE.BoxGeometry(bodyWidth - 0.15, cabH * 0.56, cabLen * 0.72),
          glassMat
        );
        sideGlass.position.set(0, chassisY + bodyHeight * 0.5 + cabH * 0.52, cabZ - 0.04);
        root.add(sideGlass);
      } else {
        const rollTop = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.3, 0.08, cabLen * 0.82), darkMat);
        rollTop.position.set(0, chassisY + bodyHeight * 0.5 + cabH * 0.86, cabZ);
        root.add(rollTop);
      }

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.34, cabH * 0.76, 0.08), glassMat);
      windshield.position.set(0, chassisY + bodyHeight * 0.5 + cabH * 0.44, cabZ + cabLen * 0.42);
      windshield.rotation.x = isSports ? -0.78 : isDacia ? -0.62 : -0.34;
      root.add(windshield);

      // UAZ Closed Top signature roof rack + fog lamps + spare tire (Matches Image 5)
      if (kind === 'uaz_closed' || kind === 'uaz' || kind === 'zima') {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 1.9), darkMat);
        rack.position.set(0, chassisY + bodyHeight * 0.5 + cabH + 0.05, cabZ);
        const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 14), tireMat);
        spare.rotation.x = Math.PI / 2;
        spare.position.set(0, chassisY + 0.3, -bodyLen * 0.5 - 0.14);
        root.add(rack, spare);
        // Fog lamps on bumper
        addHeadlight(-0.36, chassisY - 0.02, bodyLen * 0.5 + 0.14, 0.08);
        addHeadlight(0.36, chassisY - 0.02, bodyLen * 0.5 + 0.14, 0.08);
      }
    }

    // Lower Rocker Side Skirts, Wing Mirrors & Chrome Dual Exhausts on cars/SUVs
    if (!isBuggy && !isBrdm && !isTukshai) {
      for (const sx of [-1, 1]) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, bodyLen * 0.56), darkMat);
        skirt.position.set(sx * (bodyWidth * 0.5 + 0.02), chassisY - bodyHeight * 0.42, 0);
        const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.06), darkMat);
        mirrorArm.position.set(sx * (bodyWidth * 0.52), chassisY + bodyHeight * 0.5 + 0.16, bodyLen * 0.14);
        const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.08), bodyMat);
        mirrorCap.position.set(sx * (bodyWidth * 0.57), chassisY + bodyHeight * 0.5 + 0.18, bodyLen * 0.13);
        const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), chromeMat);
        exhaust.rotation.x = Math.PI / 2;
        exhaust.position.set(sx * (bodyWidth * 0.28), chassisY - bodyHeight * 0.36, -bodyLen * 0.5 - 0.08);
        root.add(skirt, mirrorArm, mirrorCap, exhaust);
      }
    }

    // Main Headlights & Taillights
    const hlX = isTukshai ? 0.42 : bodyWidth * 0.35;
    addHeadlight(-hlX, chassisY + 0.1, bodyLen * 0.5 + 0.04, 0.13);
    addHeadlight(hlX, chassisY + 0.1, bodyLen * 0.5 + 0.04, 0.13);
    addTaillight(-bodyWidth * 0.36, chassisY + 0.12, -bodyLen * 0.5 - 0.02);
    addTaillight(bodyWidth * 0.36, chassisY + 0.12, -bodyLen * 0.5 - 0.02);

    // Wheels
    if (isTukshai) {
      const fW = addWheelWithRim(root, 0, wRadius, 1.05, wRadius, 0.22, tireMat, rimMat, false, rotorMat);
      const rL = addWheelWithRim(root, -0.74, wRadius, -0.95, wRadius, 0.22, tireMat, rimMat, false, rotorMat);
      const rR = addWheelWithRim(root, 0.74, wRadius, -0.95, wRadius, 0.22, tireMat, rimMat, false, rotorMat);
      wheels.push(fW, rL, rR);
      steeringWheels.push(fW);
    } else {
      const wx = bodyWidth * 0.51;
      const wz = bodyLen * 0.33;
      const treaded = kind === 'thar' || kind === 'zima';
      const wFL = addWheelWithRim(root, -wx, wRadius, wz, wRadius, 0.32, tireMat, rimMat, treaded, rotorMat, caliperMat);
      const wFR = addWheelWithRim(root, wx, wRadius, wz, wRadius, 0.32, tireMat, rimMat, treaded, rotorMat, caliperMat);
      const wRL = addWheelWithRim(root, -wx, wRadius, -wz, wRadius, 0.32, tireMat, rimMat, treaded, rotorMat, caliperMat);
      const wRR = addWheelWithRim(root, wx, wRadius, -wz, wRadius, 0.32, tireMat, rimMat, treaded, rotorMat, caliperMat);
      wheels.push(wFL, wFR, wRL, wRR);
      steeringWheels.push(wFL, wFR);
    }
  }

  // Damage Smoke Plume Emitter
  const smokeGroup = new THREE.Group();
  smokeGroup.position.set(0, 1.25, 1.3);
  smokeGroup.visible = false;
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0x334155,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28 + i * 0.09, 8, 8), smokeMat);
    puff.position.set((i % 2 === 0 ? 1 : -1) * 0.12, i * 0.45, -i * 0.25);
    smokeGroup.add(puff);
    smokePuffs.push(puff);
  }
  root.add(smokeGroup);

  const setSkin = (nextSkinId?: string) => {
    const chosen = VEHICLE_SKIN_CATALOG.find((s) => s.id === (nextSkinId || DEFAULT_VEHICLE_SKIN));
    if (!chosen || chosen.id === 'veh_factory') {
      for (const m of paintMats) {
        m.color.setHex(spec.primaryHex);
        m.metalness = 0.52;
        m.roughness = 0.28;
        m.clearcoat = 0.72;
        m.clearcoatRoughness = 0.12;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.envMapIntensity = 1.24;
        m.needsUpdate = true;
      }
      for (const m of accentPaintMats) {
        m.color.setHex(spec.accentHex);
        m.clearcoat = 0.65;
        m.clearcoatRoughness = 0.14;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.needsUpdate = true;
      }
      rimMat.color.setHex(0xcbd5e1);
      rimMat.metalness = 0.92;
      rimMat.roughness = 0.22;
      rimMat.needsUpdate = true;
      return;
    }
    const cc = Math.min(0.88, chosen.clearcoat ?? 0.78);
    for (const m of paintMats) {
      m.color.setHex(chosen.primaryHex);
      m.metalness = Math.min(0.74, Math.max(0.42, chosen.metalness * 0.82));
      m.roughness = Math.max(0.18, Math.min(0.32, chosen.roughness + 0.08));
      m.clearcoat = cc;
      m.clearcoatRoughness = 0.10;
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
      m.envMapIntensity = 0.92;
      m.needsUpdate = true;
    }
    for (const m of accentPaintMats) {
      m.color.setHex(chosen.accentHex);
      m.metalness = 0.52;
      m.roughness = 0.28;
      m.clearcoat = cc * 0.82;
      m.clearcoatRoughness = 0.14;
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
      m.envMapIntensity = 0.86;
      m.needsUpdate = true;
    }
    const tintedRim =
      chosen.id === 'veh_azure_roadster'
        ? 0xb8c2d0
        : chosen.id === 'veh_inferno_flame' || chosen.id === 'veh_pharaoh_gold'
          ? 0xb5893f
          : chosen.id === 'veh_venom_buggy'
            ? 0x475569
            : chosen.id === 'veh_capsule_moto'
              ? 0xdce2ea
              : 0xcbd5e1;
    rimMat.color.setHex(tintedRim);
    rimMat.metalness = 0.94;
    rimMat.roughness = 0.20;
    rimMat.needsUpdate = true;
  };

  setSkin(skinId);

  return {
    root,
    kind,
    wheels,
    steeringWheels,
    propellers,
    headlightBeams,
    headlightMats: [headlightMat],
    taillightMats: [taillightMat],
    paintMats,
    accentPaintMats,
    smokeGroup,
    smokePuffs,
    seatOffsets: getVehicleSeatLocalOffsets(kind),
    defaultPrimaryHex: spec.primaryHex,
    defaultAccentHex: spec.accentHex,
    setSkin,
    updateVisuals: ({ speed, steerAngle, dt, headlightsOn, braking, hpRatio, tyres, timeSec }) => {
      // Headlight & brake states (cool xenon LED glow when ON, smoked glass off-state)
      headlightMat.color.setHex(headlightsOn ? 0xf8fbff : 0x334155);
      for (const b of headlightBeams) {
        b.visible = headlightsOn;
      }
      taillightMat.color.setHex(braking ? 0xff1e1e : headlightsOn ? 0xef4444 : 0x451010);

      // Steering front wheels
      for (const sw of steeringWheels) {
        sw.rotation.y = THREE.MathUtils.clamp(steerAngle, -0.52, 0.52);
      }

      // Spin wheels or animate horse legs
      if (kind === 'horse') {
        const stride = Math.sin(timeSec * Math.max(4, Math.abs(speed) * 0.7)) * Math.min(0.6, Math.abs(speed) * 0.04);
        wheels.forEach((leg, idx) => {
          leg.rotation.x = idx % 2 === 0 ? stride : -stride;
        });
      } else {
        wheels.forEach((w, idx) => {
          const popped = tyres[idx] === false;
          w.scale.y = popped ? 0.58 : 1;
          if (w.children[0]) {
            w.children[0].rotation.x += speed * dt * 1.45;
          }
        });
      }

      // Spin airboat / glider / speedboat propellers
      for (const p of propellers) {
        p.rotation.z += (Math.abs(speed) * 1.2 + 8) * dt;
      }

      // Damage smoke (< 48% HP)
      if (hpRatio < 0.48 && hpRatio > 0) {
        smokeGroup.visible = true;
        smokeMat.color.setHex(hpRatio < 0.22 ? 0x18181b : 0x475569);
        smokePuffs.forEach((puff, i) => {
          const phase = (timeSec * 1.6 + i * 0.25) % 1;
          puff.position.y = phase * 2.1;
          puff.position.z = -phase * 0.9;
          puff.scale.setScalar(0.65 + phase * 1.15);
        });
      } else {
        smokeGroup.visible = false;
      }
    },
  };
}
