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
    color: 0xdce4ef,
    roughness: 0.20,
    metalness: 0.90,
    bumpMap: pbr.brushedAlloyBump,
    bumpScale: 0.005,
    envMapIntensity: 1.48,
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
    color: 0x3b5875,
    emissive: 0x0f1f30,
    emissiveIntensity: 0.16,
    roughness: 0.05,
    metalness: 0.52,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.52,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.86,
    envMapIntensity: 1.85,
  });
  const lampLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f2ff,
    roughness: 0.02,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    transparent: true,
    opacity: 0.34,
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
    const isScooter = kind === 'scooter';
    const isBicycle = kind === 'mountain_bike' || kind === 'bicycle_2seat';
    if (isSidecar) bikeGroup.position.x = -0.40;

    const wheelR = isScooter ? 0.27 : 0.37;
    const wWidth = isBicycle ? 0.075 : isScooter ? 0.14 : 0.19;
    const engineMat = new THREE.MeshStandardMaterial({
      color: 0x3b424d,
      roughness: 0.42,
      metalness: 0.82,
      bumpMap: pbr.brushedAlloyBump,
      bumpScale: 0.008,
    });
    const goldForkMat = new THREE.MeshStandardMaterial({
      color: 0xb8964c,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.2,
    });
    const seatLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x171920,
      roughness: 0.82,
      metalness: 0.04,
      bumpMap: pbr.leatherBump,
      bumpScale: 0.010,
    });

    if (isScooter) {
      // Sleek curved classic/sport scooter (rounded front apron, flat floorboard, bulbous side cowls)
      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.86), darkMat);
      floor.position.set(0, 0.34, 0.06);
      const apronShape = new THREE.Shape();
      apronShape.moveTo(0, 0);
      apronShape.lineTo(0.28, 0.02);
      apronShape.quadraticCurveTo(0.36, 0.42, 0.22, 0.66);
      apronShape.lineTo(0.02, 0.68);
      apronShape.quadraticCurveTo(0.10, 0.36, 0, 0);
      const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
        depth: 0.44,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 4,
      });
      apronGeo.center();
      apronGeo.rotateY(-Math.PI / 2);
      const apron = new THREE.Mesh(apronGeo, bodyMat);
      apron.position.set(0, 0.64, 0.56);
      apron.castShadow = castShadow;
      const rearPod = new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 14), bodyMat);
      rearPod.scale.set(0.86, 0.82, 1.75);
      rearPod.position.set(0, 0.56, -0.46);
      rearPod.castShadow = castShadow;
      const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.50, 8, 12), seatLeatherMat);
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(1.22, 0.72, 1.0);
      seat.position.set(0, 0.78, -0.34);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.34, 12), bodyMat);
      stem.position.set(0, 0.96, 0.50);
      stem.rotation.x = -0.22;
      const headPod = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), bodyMat);
      headPod.scale.set(1.45, 0.85, 0.98);
      headPod.position.set(0, 1.07, 0.49);
      const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 10), chromeMat);
      handleBar.rotation.z = Math.PI / 2;
      handleBar.position.set(0, 1.07, 0.46);
      for (const sx of [-1, 1]) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), chromeMat);
        stalk.position.set(sx * 0.25, 1.16, 0.46);
        stalk.rotation.z = sx * -0.26;
        const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), chromeMat);
        mirror.scale.set(1.3, 0.85, 0.35);
        mirror.position.set(sx * 0.29, 1.24, 0.46);
        bikeGroup.add(stalk, mirror);
      }
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.050, 0.56, 12), engineMat);
      exhaust.rotation.x = Math.PI / 2 - 0.10;
      exhaust.position.set(0.24, 0.34, -0.58);
      const mudF = new THREE.Mesh(
        new THREE.TorusGeometry(wheelR + 0.035, 0.068, 8, 18, Math.PI * 0.72),
        bodyMat
      );
      mudF.rotation.y = Math.PI / 2;
      mudF.rotation.z = -0.3;
      mudF.position.set(0, wheelR, 0.76);
      bikeGroup.add(floor, apron, rearPod, seat, stem, headPod, handleBar, exhaust, mudF);
    } else if (isBicycle) {
      const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.88, 8), bodyMat);
      topTube.rotation.x = Math.PI / 2 - 0.12;
      topTube.position.set(0, 0.80, 0.05);
      const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.92, 8), bodyMat);
      downTube.rotation.x = Math.PI / 2 + 0.58;
      downTube.position.set(0, 0.60, 0.12);
      const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), bodyMat);
      seatTube.rotation.x = -0.25;
      seatTube.position.set(0, 0.62, -0.26);
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.07, kind === 'bicycle_2seat' ? 1.05 : 0.28),
        seatLeatherMat
      );
      seat.position.set(0, 0.88, -0.32);
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.70, 8), chromeMat);
      fork.position.set(0, 0.68, 0.66);
      fork.rotation.x = 0.34;
      const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.64, 8), darkMat);
      handleBar.rotation.z = Math.PI / 2;
      handleBar.position.set(0, 1.02, 0.50);
      bikeGroup.add(topTube, downTube, seatTube, seat, fork, handleBar);
    } else {
      // Sculpted Sport / Adventure Superbike (teardrop tank, fairing cowl, USD gold forks, twin-spar frame, split seat, exhaust)
      const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.58), engineMat);
      engineBlock.position.set(0, 0.52, 0.02);
      engineBlock.castShadow = castShadow;
      const crankCase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 16), darkMat);
      crankCase.rotation.z = Math.PI / 2;
      crankCase.position.set(0, 0.44, -0.06);
      bikeGroup.add(engineBlock, crankCase);

      // Sculpted teardrop aerodynamic fuel tank
      const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), bodyMat);
      tank.scale.set(0.84, 0.74, 1.48);
      tank.position.set(0, 0.84, 0.22);
      tank.castShadow = castShadow;
      const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12), chromeMat);
      tankCap.position.set(0, 1.01, 0.28);
      bikeGroup.add(tank, tankCap);

      // Twin-spar aluminum chassis frame & rear swingarm
      for (const sx of [-0.155, 0.155]) {
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.082, 0.78), rimMat);
        spar.position.set(sx, 0.70, 0.08);
        spar.rotation.x = 0.22;
        const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.068, 0.68), engineMat);
        swingarm.position.set(sx * 0.92, 0.40, -0.44);
        swingarm.rotation.x = -0.08;
        // Sculpted tucked side aero cowls hugging tank & engine (no floating flat boxes!)
        const upperCowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), bodyMat);
        upperCowl.scale.set(0.32, 0.92, 1.85);
        upperCowl.position.set(sx * 0.94, 0.72, 0.42);
        upperCowl.rotation.set(0.26, sx * -0.10, 0);
        upperCowl.castShadow = castShadow;
        const lowerCowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.44, 6, 10), darkMat);
        lowerCowl.rotation.x = Math.PI / 2 - 0.18;
        lowerCowl.scale.set(0.65, 1.0, 1.15);
        lowerCowl.position.set(sx * 0.94, 0.46, 0.24);
        // Inverted USD gold front fork tubes
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.74, 12), goldForkMat);
        fork.position.set(sx * 0.78, 0.68, 0.66);
        fork.rotation.x = 0.40;
        const lowerFork = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.34, 10), chromeMat);
        lowerFork.position.set(sx * 0.78, 0.44, 0.76);
        lowerFork.rotation.x = 0.40;
        // Mirrors & handlebar clip-ons
        const clip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), darkMat);
        clip.rotation.z = Math.PI / 2;
        clip.rotation.y = sx * -0.24;
        clip.position.set(sx * 1.48, 0.98, 0.48);
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), darkMat);
        stalk.position.set(sx * 1.25, 1.08, 0.66);
        stalk.rotation.z = sx * -0.45;
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.03), darkMat);
        mirror.position.set(sx * 1.72, 1.13, 0.66);
        bikeGroup.add(spar, swingarm, upperCowl, lowerCowl, fork, lowerFork, clip, stalk, mirror);
      }

      // Sleek front aero nose cowl + smoked tinted windscreen
      const noseCowl = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 12), bodyMat);
      noseCowl.scale.set(1.06, 0.72, 1.38);
      noseCowl.position.set(0, 0.88, 0.68);
      noseCowl.rotation.x = 0.26;
      const windScreen = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), glassMat);
      windScreen.scale.set(0.95, 0.9, 1.32);
      windScreen.position.set(0, 0.98, 0.60);
      windScreen.rotation.x = -0.68;
      // Seamless sculpted split leather sport seat + tapered subframe tail cowl
      const riderSeat = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.38, 8, 12), seatLeatherMat);
      riderSeat.rotation.x = Math.PI / 2;
      riderSeat.scale.set(1.26, 0.66, 1.0);
      riderSeat.position.set(0, 0.76, -0.14);
      const subFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.68), darkMat);
      subFrame.position.set(0, 0.78, -0.42);
      subFrame.rotation.x = -0.16;
      const pillionTail = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), bodyMat);
      pillionTail.scale.set(0.86, 0.54, 2.38);
      pillionTail.position.set(0, 0.86, -0.56);
      pillionTail.rotation.x = -0.18;
      const pillionPad = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.18, 6, 10), seatLeatherMat);
      pillionPad.rotation.x = Math.PI / 2 - 0.18;
      pillionPad.scale.set(1.18, 0.44, 1.0);
      pillionPad.position.set(0, 0.92, -0.50);
      // Swept brushed-titanium exhaust canister + dark hollow bore
      const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.64, 14), chromeMat);
      muffler.rotation.x = Math.PI / 2 - 0.34;
      muffler.position.set(0.21, 0.52, -0.54);
      const mTip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 12), darkMat);
      mTip.rotation.x = Math.PI / 2 - 0.34;
      mTip.position.set(0.21, 0.62, -0.82);
      // Curved front & rear mudguard fenders hugging tires tightly
      const mudF = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.032, 0.072, 8, 18, Math.PI * 0.62), bodyMat);
      mudF.rotation.y = Math.PI / 2;
      mudF.rotation.z = -0.18;
      mudF.position.set(0, wheelR, 0.80);
      const mudR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.42), darkMat);
      mudR.position.set(0, 0.66, -0.92);
      mudR.rotation.x = -0.52;
      bikeGroup.add(noseCowl, windScreen, riderSeat, subFrame, pillionTail, pillionPad, muffler, mTip, mudF, mudR);
    }

    const rearW = addWheelWithRim(bikeGroup, 0, wheelR, -0.75, wheelR, wWidth, tireMat, rimMat, false, rotorMat, caliperMat);
    wheels.push(rearW);
    if (kind === 'snowbike') {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 1.08), accentBodyMat);
      ski.position.set(0, 0.06, 0.88);
      bikeGroup.add(ski);
      steeringWheels.push(ski);
    } else {
      const frontW = addWheelWithRim(bikeGroup, 0, wheelR, 0.80, wheelR, wWidth * 0.86, tireMat, rimMat, false, rotorMat, caliperMat);
      wheels.push(frontW);
      steeringWheels.push(frontW);
    }

    root.add(bikeGroup);
    addHeadlight(isSidecar ? -0.40 : 0, isScooter ? 1.06 : 0.88, isScooter ? 0.60 : 0.92, isScooter ? 0.09 : 0.085);
    addTaillight(isSidecar ? -0.40 : 0, isScooter ? 0.62 : 0.92, isScooter ? -0.96 : -0.92, 0.16, 0.055);

    if (isSidecar) {
      // Sleek sculpted rounded sidecar tub with leather seat, fender & tinted screen
      const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.98, 10), darkMat);
      strutF.rotation.z = Math.PI / 2;
      strutF.position.set(0.18, 0.38, 0.24);
      const strutR = strutF.clone();
      strutR.position.z = -0.48;
      const tub = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.12, 10, 18), bodyMat);
      tub.rotation.x = Math.PI / 2;
      tub.scale.set(1.06, 1.0, 0.72);
      tub.position.set(0.76, 0.50, 0.02);
      tub.castShadow = castShadow;
      const tubRim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.038, 8, 22), seatLeatherMat);
      tubRim.rotation.x = Math.PI / 2;
      tubRim.scale.set(0.95, 1.48, 1.0);
      tubRim.position.set(0.76, 0.72, -0.14);
      const sideShield = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.26, 0.045), glassMat);
      sideShield.position.set(0.76, 0.88, 0.24);
      sideShield.rotation.x = -0.42;
      const sideFender = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.085, 8, 18, Math.PI * 0.82), bodyMat);
      sideFender.rotation.y = Math.PI / 2;
      sideFender.position.set(1.20, 0.34, -0.20);
      const sideWheel = addWheelWithRim(root, 1.20, 0.34, -0.20, 0.34, 0.17, tireMat, rimMat, false, rotorMat, caliperMat);
      wheels.push(sideWheel);
      addHeadlight(1.20, 0.56, 0.16, 0.07);
      root.add(strutF, strutR, tub, tubRim, sideShield, sideFender);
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
  // 5B. PORSCHE 918 SPYDER-INSPIRED SCULPTED SUPERCAR (coupe_rb)
  // =========================================================================
  else if (kind === 'coupe_rb') {
    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0x161a22,
      map: pbr.carbonMap,
      bumpMap: pbr.carbonBump,
      bumpScale: 0.016,
      roughness: 0.42,
      metalness: 0.36,
      clearcoat: 0.38,
      clearcoatRoughness: 0.30,
      envMapIntensity: 0.58,
    });
    const trimSilverMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.20,
      metalness: 0.92,
      bumpMap: pbr.brushedAlloyBump,
      bumpScale: 0.005,
      envMapIntensity: 1.25,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x14171d,
      roughness: 0.78,
      metalness: 0.06,
      bumpMap: pbr.leatherBump,
      bumpScale: 0.009,
    });
    const wellMat = new THREE.MeshStandardMaterial({
      color: 0x05070a,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.1,
    });
    const amberMarkerMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const drlMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });

    const wRadius = 0.405;
    const bodyWidth = 2.08;
    const bodyLen = 4.56;

    // 1. Carbon flat-floor aero undertray + low front splitter blade
    const underTray = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.18, 0.09, bodyLen - 0.26), carbonMat);
    underTray.position.set(0, 0.21, -0.02);
    underTray.castShadow = castShadow;
    const frontSplitter = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.06, 0.055, 28, 1, false, -Math.PI * 0.5, Math.PI), carbonMat);
    frontSplitter.scale.set(0.98, 1.0, 0.58);
    frontSplitter.position.set(0, 0.185, 1.76);
    root.add(underTray, frontSplitter);

    // 2. Smooth low-slung sculpted central fuselage tub (beveled aerodynamic curve profile)
    const prof = new THREE.Shape();
    prof.moveTo(-2.14, 0.23);
    prof.lineTo(2.02, 0.23);
    prof.quadraticCurveTo(2.32, 0.29, 2.28, 0.50); // sleek sloped Porsche nose
    prof.quadraticCurveTo(2.14, 0.67, 1.62, 0.72); // sculpted low front hood deck
    prof.quadraticCurveTo(1.12, 0.75, 0.58, 0.77); // cowl rising smoothly into windshield
    prof.lineTo(-0.48, 0.76); // tight low-beltline open cockpit
    prof.quadraticCurveTo(-1.02, 0.89, -1.62, 0.90); // dramatic swept rear engine deck
    prof.quadraticCurveTo(-2.12, 0.88, -2.24, 0.70); // tapered supercar tail
    prof.quadraticCurveTo(-2.28, 0.42, -2.14, 0.23);
    prof.closePath();

    const coreGeo = new THREE.ExtrudeGeometry(prof, {
      depth: bodyWidth - 0.44,
      bevelEnabled: true,
      bevelThickness: 0.19,
      bevelSize: 0.08,
      bevelSegments: 5,
      curveSegments: 22,
    });
    coreGeo.center();
    coreGeo.rotateY(-Math.PI / 2);
    const coreBody = new THREE.Mesh(coreGeo, bodyMat);
    coreBody.position.set(0, 0.54, 0.0);
    coreBody.castShadow = castShadow;
    coreBody.receiveShadow = true;
    root.add(coreBody);

    // 3. Sculpted muscular Porsche 918 fender haunches, flared arches & deep side intakes
    for (const sx of [-1, 1]) {
      // Sleek sculpted front fender crest hugging ABOVE front wheel (never clipping wheel/rim!)
      const fHaunch = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), bodyMat);
      fHaunch.scale.set(0.62, 0.36, 1.92);
      fHaunch.position.set(sx * 0.72, 0.72, 1.44);
      fHaunch.rotation.x = 0.08;
      fHaunch.castShadow = castShadow;
      fHaunch.receiveShadow = true;
      root.add(fHaunch);

      // Swept sculpted rear quarter haunch flaring cleanly ABOVE rear wheel arch
      const rHaunch = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 14), bodyMat);
      rHaunch.scale.set(0.66, 0.40, 2.02);
      rHaunch.position.set(sx * 0.74, 0.79, -1.36);
      rHaunch.rotation.x = -0.04;
      rHaunch.castShadow = castShadow;
      rHaunch.receiveShadow = true;
      root.add(rHaunch);

      // Inner dark wheel-well liners + sleek painted wheel arch lip rings
      for (const fz of [1.46, -1.42]) {
        const well = new THREE.Mesh(
          new THREE.CylinderGeometry(wRadius * 0.96, wRadius * 0.96, 0.30, 22),
          wellMat
        );
        well.rotation.z = Math.PI / 2;
        well.position.set(sx * 0.80, wRadius - 0.01, fz);
        root.add(well);

        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(wRadius + 0.032, 0.034, 10, 26, Math.PI),
          bodyMat
        );
        arch.rotation.y = Math.PI / 2;
        arch.position.set(sx * 0.985, wRadius + 0.012, fz);
        arch.castShadow = castShadow;
        root.add(arch);
      }

      // Iconic deep scalloped Porsche 918 side carbon aero intake behind door
      const intakeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.62), wellMat);
      intakeFrame.position.set(sx * 0.97, 0.56, -0.68);
      intakeFrame.rotation.y = sx * -0.14;
      const intakeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.40, 0.11), bodyMat);
      intakeBlade.position.set(sx * 1.025, 0.56, -0.44);
      intakeBlade.rotation.x = 0.22;
      const intakeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.025), trimSilverMat);
      intakeTrim.position.set(sx * 1.04, 0.56, -0.42);
      intakeTrim.rotation.x = 0.22;
      const intakeVane = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.026, 0.52), trimSilverMat);
      intakeVane.position.set(sx * 0.985, 0.56, -0.68);
      root.add(intakeTrim);
      const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 1.98), carbonMat);
      sideSkirt.position.set(sx * 0.97, 0.23, 0.02);
      // Aerodynamic lower sculpted door trim crease + amber front marker
      const doorMarker = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.028, 0.16), amberMarkerMat);
      doorMarker.position.set(sx * 1.02, 0.52, 1.88);
      doorMarker.rotation.y = sx * -0.22;
      // Sleek Porsche wing mirror on angled door stalk
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.16, 8), carbonMat);
      stalk.rotation.z = sx * -0.78;
      stalk.position.set(sx * 0.92, 0.87, 0.56);
      const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), bodyMat);
      mirrorCap.scale.set(1.30, 0.58, 0.92);
      mirrorCap.position.set(sx * 1.02, 0.93, 0.54);
      mirrorCap.rotation.y = sx * -0.18;
      root.add(intakeFrame, intakeBlade, intakeVane, sideSkirt, doorMarker, stalk, mirrorCap);

      // Swept sculpted teardrop clear-glass LED headlights flush on top of front fenders (Reference #3!)
      const hlBucket = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 14), wellMat);
      hlBucket.scale.set(0.88, 0.36, 1.56);
      hlBucket.position.set(sx * 0.72, 0.752, 1.78);
      hlBucket.rotation.set(0.32, sx * -0.18, sx * -0.12);
      const hlGlass = new THREE.Mesh(new THREE.SphereGeometry(0.194, 22, 16), lampLensMat);
      hlGlass.scale.set(0.90, 0.42, 1.62);
      hlGlass.position.set(sx * 0.72, 0.764, 1.78);
      hlGlass.rotation.set(0.32, sx * -0.18, sx * -0.12);
      const hlProj = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.055, 16), headlightMat);
      hlProj.rotation.x = Math.PI / 2 - 0.32;
      hlProj.position.set(sx * 0.72, 0.766, 1.87);
      root.add(hlBucket, hlGlass, hlProj);
      // Signature 4-point Porsche quad-LED DRL dots inside each teardrop housing
      for (const dx of [-0.056, 0.056]) {
        for (const dz of [-0.052, 0.052]) {
          const led = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), drlMat);
          led.position.set(sx * 0.72 + dx, 0.782 - dz * 0.28, 1.80 + dz);
          root.add(led);
        }
      }
      // Subtle headlight beam emitter for driving at night
      const beamGeo = new THREE.ConeGeometry(1.15, 7.2, 12, 1, true);
      beamGeo.translate(0, -3.6, 0);
      beamGeo.rotateX(-Math.PI / 2);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(sx * 0.72, 0.70, 2.15);
      beam.visible = false;
      root.add(beam);
      headlightBeams.push(beam);

      // Wide sculpted front corner aero air intakes with horizontal carbon louvres
      const cornerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.19, 0.16), wellMat);
      cornerIntake.position.set(sx * 0.64, 0.36, 2.18);
      cornerIntake.rotation.y = sx * -0.24;
      const intakeFin1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.022, 0.18), carbonMat);
      intakeFin1.position.set(sx * 0.64, 0.39, 2.19);
      intakeFin1.rotation.y = sx * -0.24;
      const intakeFin2 = intakeFin1.clone();
      intakeFin2.position.y = 0.32;
      root.add(cornerIntake, intakeFin1, intakeFin2);
    }

    // Center front bumper air duct + recessed license crest slot + hood crest emblem
    const centerDuct = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.14), wellMat);
    centerDuct.position.set(0, 0.35, 2.25);
    const crestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.014), trimSilverMat);
    crestPlate.position.set(0, 0.64, 2.15);
    crestPlate.rotation.x = 0.38;
    const hoodCrest = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.015), new THREE.MeshStandardMaterial({ color: 0xca8a04, metalness: 0.9, roughness: 0.25 }));
    hoodCrest.position.set(0, 0.644, 2.152);
    hoodCrest.rotation.x = 0.38;
    root.add(centerDuct, crestPlate, hoodCrest);

    // 4. Flush sharply raked 3-panel wraparound tinted windshield + painted A-pillars + sleek low twin buttresses
    const wsCenter = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.50, 0.036), glassMat);
    wsCenter.position.set(0, 0.96, 0.62);
    wsCenter.rotation.x = -0.94;
    const wsHeader = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.048, 0.072), carbonMat);
    wsHeader.position.set(0, 1.11, 0.42);
    root.add(wsCenter, wsHeader);

    for (const sx of [-1, 1]) {
      // Curved wraparound side glass wings flanking center windshield cleanly
      const wsSide = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.034), glassMat);
      wsSide.position.set(sx * 0.65, 0.955, 0.56);
      wsSide.rotation.set(-0.94, sx * -0.34, sx * -0.10);
      // Painted A-pillars framing windshield seamlessly
      const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.54, 10), bodyMat);
      aPillar.position.set(sx * 0.76, 0.95, 0.54);
      aPillar.rotation.set(-0.92, 0, sx * -0.14);
      // Sleek LOW sculpted Porsche 918 targa buttresses sloping flush into engine deck
      const buttShape = new THREE.Shape();
      buttShape.moveTo(0, 0);
      buttShape.lineTo(1.22, 0);
      buttShape.quadraticCurveTo(1.10, 0.16, 0.34, 0.22);
      buttShape.quadraticCurveTo(0.08, 0.22, 0, 0.04);
      buttShape.closePath();
      const buttGeo = new THREE.ExtrudeGeometry(buttShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.028,
        bevelSegments: 4,
      });
      buttGeo.center();
      buttGeo.rotateY(-Math.PI / 2);
      const buttress = new THREE.Mesh(buttGeo, bodyMat);
      buttress.position.set(sx * 0.46, 0.92, -1.04);
      buttress.castShadow = castShadow;
      // Signature top-mounted twin Porsche 918 hybrid exhaust pipes!
      const topEx = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.050, 0.12, 14), trimSilverMat);
      topEx.rotation.x = 0.18;
      topEx.position.set(sx * 0.20, 0.93, -0.98);
      const topBore = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.13, 12), wellMat);
      topBore.rotation.x = 0.18;
      topBore.position.set(sx * 0.20, 0.932, -0.98);
      root.add(wsSide, aPillar, buttress, topEx, topBore);
    }

    // Open-top luxury dark cockpit (dash, wheel, console, low bolstered bucket seats)
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.18, 1.32), wellMat);
    tub.position.set(0, 0.65, -0.02);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.44), leatherMat);
    dash.position.set(0, 0.78, 0.56);
    const consoleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 1.10), carbonMat);
    consoleStrip.position.set(0, 0.70, -0.02);
    const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.022, 10, 22), leatherMat);
    steerWheel.position.set(-0.39, 0.87, 0.34);
    steerWheel.rotation.x = -0.35;
    root.add(tub, dash, consoleStrip, steerWheel);
    for (const sx of [-0.39, 0.39]) {
      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.10, 0.46), leatherMat);
      seatBase.position.set(sx, 0.70, -0.06);
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.12), leatherMat);
      seatBack.position.set(sx, 0.89, -0.30);
      seatBack.rotation.x = -0.28;
      const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.08, 8, 12), leatherMat);
      headrest.rotation.z = Math.PI / 2;
      headrest.scale.set(0.82, 1.0, 0.66);
      headrest.position.set(sx, 1.11, -0.37);
      root.add(seatBase, seatBack, headrest);
    }

    // Rear engine deck mesh grill + sleek carbon diffuser + integrated lip wing + full-width LED tail bar
    const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.025, 0.56), wellMat);
    rearGrille.position.set(0, 0.94, -1.28);
    const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.22, 0.16), carbonMat);
    rearDiffuser.position.set(0, 0.30, -2.24);
    for (const fx of [-0.46, -0.22, 0, 0.22, 0.46]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.20, 0.18), carbonMat);
      fin.position.set(fx, 0.28, -2.26);
      root.add(fin);
    }
    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.036, 0.24), bodyMat);
    rearWing.position.set(0, 0.90, -1.98);
    rearWing.rotation.x = 0.12;
    const rearWingLip = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.024, 0.045), carbonMat);
    rearWingLip.position.set(0, 0.916, -2.09);
    root.add(rearWingLip);
    for (const sx of [-0.58, 0.58]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.10, 0.14), carbonMat);
      pylon.position.set(sx, 0.85, -1.98);
      root.add(pylon);
    }
    const tailRecess = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.085, 0.07), wellMat);
    tailRecess.position.set(0, 0.72, -2.24);
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.034, 0.08), taillightMat);
    tailBar.position.set(0, 0.72, -2.25);
    root.add(rearGrille, rearDiffuser, rearWing, tailRecess, tailBar);

    // Wide low-profile multi-spoke dark alloy Porsche wheels + red Brembo calipers
    const wx = 0.97;
    const wFL = addWheelWithRim(root, -wx, wRadius, 1.46, wRadius, 0.34, tireMat, rimMat, false, rotorMat, caliperMat);
    const wFR = addWheelWithRim(root, wx, wRadius, 1.46, wRadius, 0.34, tireMat, rimMat, false, rotorMat, caliperMat);
    const wRL = addWheelWithRim(root, -wx, wRadius, -1.42, wRadius, 0.40, tireMat, rimMat, false, rotorMat, caliperMat);
    const wRR = addWheelWithRim(root, wx, wRadius, -1.42, wRadius, 0.40, tireMat, rimMat, false, rotorMat, caliperMat);
    wheels.push(wFL, wFR, wRL, wRR);
    steeringWheels.push(wFL, wFR);
  }
  // =========================================================================
  // 5C. REALISTIC TEMPO TRAVELLER / HIMACHAL TOURIST MINI-BUS (mini_bus)
  // =========================================================================
  else if (kind === 'mini_bus') {
    const busW = 2.18;
    const busLen = 5.15;
    const wRadius = 0.43;
    const wellMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.96, metalness: 0.0 });
    const busTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.55, metalness: 0.35 });

    // Sculpted aerodynamic rounded-front coach body shell
    const busProf = new THREE.Shape();
    busProf.moveTo(-2.52, 0.40);
    busProf.lineTo(2.14, 0.40);
    busProf.quadraticCurveTo(2.58, 0.44, 2.58, 0.88); // curved steel front bumper & nose
    busProf.quadraticCurveTo(2.56, 1.24, 2.28, 1.46); // short sloped Tempo Traveller hood
    busProf.lineTo(1.78, 2.16); // panoramic raked windshield angle
    busProf.quadraticCurveTo(1.68, 2.34, 1.38, 2.36); // aerodynamic rounded brow
    busProf.lineTo(-2.22, 2.36); // high tourist cabin roof
    busProf.quadraticCurveTo(-2.54, 2.34, -2.56, 1.98);
    busProf.lineTo(-2.56, 0.54);
    busProf.closePath();

    const busGeo = new THREE.ExtrudeGeometry(busProf, {
      depth: busW - 0.18,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.06,
      bevelSegments: 5,
      curveSegments: 24,
    });
    busGeo.center();
    busGeo.rotateY(-Math.PI / 2);
    const busShell = new THREE.Mesh(busGeo, bodyMat);
    busShell.position.set(0, 1.38, 0);
    busShell.castShadow = castShadow;
    busShell.receiveShadow = true;
    root.add(busShell);

    // Panoramic curved front windshield + wipers + glowing destination LED header
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(busW - 0.24, 0.72, 0.08), glassMat);
    windshield.position.set(0, 1.76, 2.12);
    windshield.rotation.x = -0.58;
    root.add(windshield);
    for (const wxOff of [-0.42, 0.42]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.03), darkMat);
      wiper.position.set(wxOff, 1.48, 2.33);
      wiper.rotation.z = 0.12;
      root.add(wiper);
    }
    const destCanvas = document.createElement('canvas');
    destCanvas.width = 512;
    destCanvas.height = 64;
    const dCtx = destCanvas.getContext('2d');
    if (dCtx) {
      dCtx.fillStyle = '#090c12';
      dCtx.fillRect(0, 0, 512, 64);
      dCtx.fillStyle = '#fbbf24';
      dCtx.font = '700 32px Arial, sans-serif';
      dCtx.textAlign = 'center';
      dCtx.textBaseline = 'middle';
      dCtx.fillText('SHIMLA  •  MANALI  EXPRESS', 256, 33);
    }
    const destTex = new THREE.CanvasTexture(destCanvas);
    destTex.colorSpace = THREE.SRGBColorSpace;
    const destBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 0.17),
      new THREE.MeshBasicMaterial({ map: destTex })
    );
    destBoard.position.set(0, 2.16, 1.94);
    destBoard.rotation.x = -0.40;
    root.add(destBoard);

    // Front chrome slatted grille, rugged bumper & recessed fog lamps
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.04, 0.28, 0.22), busTrimMat);
    frontBumper.position.set(0, 0.56, 2.54);
    const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.09), wellMat);
    grilleBg.position.set(0, 1.00, 2.59);
    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.036, 0.11), chromeMat);
      slat.position.set(0, 0.90 + s * 0.10, 2.60);
      root.add(slat);
    }
    root.add(frontBumper, grilleBg);

    // Side livery stripe, flush framed passenger windows & commercial wing mirrors
    for (const sx of [-1, 1]) {
      const livery = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 4.65), accentBodyMat);
      livery.position.set(sx * (busW * 0.502), 1.04, -0.04);
      // 4 crisp reflective tinted passenger window panes with silver sliding mullions
      for (const wz of [1.18, 0.08, -1.02, -2.02]) {
        const wLen = wz === -2.02 ? 0.72 : 0.92;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.68, wLen + 0.06), busTrimMat);
        frame.position.set(sx * (busW * 0.498), 1.72, wz);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.60, wLen), glassMat);
        pane.position.set(sx * (busW * 0.506), 1.72, wz);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.62, 0.028), chromeMat);
        mullion.position.set(sx * (busW * 0.509), 1.72, wz);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.026, wLen + 0.06), chromeMat);
        sill.position.set(sx * (busW * 0.508), 1.40, wz);
        root.add(frame, pane, mullion, sill);
      }
      // Tall commercial dual-arm wing mirror
      const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.032), darkMat);
      armTop.position.set(sx * (busW * 0.56), 1.88, 1.88);
      const armBot = armTop.clone();
      armBot.position.y = 1.54;
      const mirrorBox = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.14), busTrimMat);
      mirrorBox.position.set(sx * (busW * 0.62), 1.70, 1.88);
      // Flared wheel wells & mudflaps
      for (const fz of [1.62, -1.52]) {
        const well = new THREE.Mesh(new THREE.CylinderGeometry(wRadius + 0.05, wRadius + 0.05, 0.30, 18), wellMat);
        well.rotation.z = Math.PI / 2;
        well.position.set(sx * (busW * 0.44), wRadius, fz);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(wRadius + 0.06, 0.045, 8, 22, Math.PI), busTrimMat);
        arch.rotation.y = Math.PI / 2;
        arch.position.set(sx * (busW * 0.505), wRadius, fz);
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.03), darkMat);
        flap.position.set(sx * (busW * 0.44), 0.28, fz - wRadius - 0.04);
        root.add(well, arch, flap);
      }
      root.add(livery, armTop, armBot, mirrorBox);
    }

    // Roof AC pod + tubular luggage rack rail + rear doors glass & vertical tail clusters
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.32), chromeMat);
    acPod.position.set(0, 2.48, 0.18);
    const rackL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 2.45), darkMat);
    rackL.position.set(-0.78, 2.45, -1.05);
    const rackR = rackL.clone();
    rackR.position.x = 0.78;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.62, 0.06), glassMat);
    rearGlass.position.set(0, 1.72, -2.56);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(busW + 0.02, 0.22, 0.18), busTrimMat);
    rearBumper.position.set(0, 0.54, -2.54);
    root.add(acPod, rackL, rackR, rearGlass, rearBumper);

    addHeadlight(-0.78, 0.96, 2.58, 0.13);
    addHeadlight(0.78, 0.96, 2.58, 0.13);
    addHeadlight(-0.72, 0.56, 2.62, 0.075);
    addHeadlight(0.72, 0.56, 2.62, 0.075);
    addTaillight(-0.88, 1.02, -2.58, 0.18, 0.44);
    addTaillight(0.88, 1.02, -2.58, 0.18, 0.44);

    const bFL = addWheelWithRim(root, -0.98, wRadius, 1.62, wRadius, 0.30, tireMat, rimMat, false, rotorMat, caliperMat);
    const bFR = addWheelWithRim(root, 0.98, wRadius, 1.62, wRadius, 0.30, tireMat, rimMat, false, rotorMat, caliperMat);
    const bRL = addWheelWithRim(root, -0.98, wRadius, -1.52, wRadius, 0.32, tireMat, rimMat, false, rotorMat, caliperMat);
    const bRR = addWheelWithRim(root, 0.98, wRadius, -1.52, wRadius, 0.32, tireMat, rimMat, false, rotorMat, caliperMat);
    wheels.push(bFL, bFR, bRL, bRR);
    steeringWheels.push(bFL, bFR);
  }
  // =========================================================================
  // 5D. POLISHED 3-WHEEL AUTO / TEMPO (tukshai)
  // =========================================================================
  else if (kind === 'tukshai') {
    const wRadius = 0.27;
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.88, metalness: 0.06 });
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.72, 18, 1, false, -Math.PI * 0.5, Math.PI), bodyMat);
    apron.position.set(0, 0.64, 0.88);
    apron.castShadow = castShadow;
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.62, 1.88), bodyMat);
    tub.position.set(0, 0.58, -0.22);
    tub.castShadow = castShadow;
    const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.16, 1.92), accentBodyMat);
    lowerTrim.position.set(0, 0.36, -0.22);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.62, 0.06), glassMat);
    windshield.position.set(0, 1.32, 0.86);
    windshield.rotation.x = -0.24;
    const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.70, 0.05), darkMat);
    wsFrame.position.set(0, 1.32, 0.84);
    wsFrame.rotation.x = -0.24;
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.80, 2.08, 18, 1, false, 0, Math.PI), canopyMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.scale.set(1.0, 1.0, 0.44);
    canopy.position.set(0, 1.62, -0.14);
    canopy.castShadow = castShadow;
    for (const sx of [-0.66, 0.66]) {
      const pF = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 8), darkMat);
      pF.position.set(sx, 1.30, 0.78);
      pF.rotation.x = -0.24;
      const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), darkMat);
      pR.position.set(sx, 1.28, -1.06);
      const mud = new THREE.Mesh(new THREE.TorusGeometry(wRadius + 0.04, 0.06, 8, 16, Math.PI), darkMat);
      mud.rotation.y = Math.PI / 2;
      mud.position.set(sx * 1.12, wRadius, -0.82);
      root.add(pF, pR, mud);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 0.48), canopyMat);
    bench.position.set(0, 0.68, -0.68);
    const mudF = new THREE.Mesh(new THREE.TorusGeometry(wRadius + 0.05, 0.08, 8, 16, Math.PI), bodyMat);
    mudF.rotation.y = Math.PI / 2;
    mudF.position.set(0, wRadius, 1.08);
    root.add(apron, tub, lowerTrim, wsFrame, windshield, canopy, bench, mudF);
    addHeadlight(0, 0.78, 1.34, 0.11);
    addHeadlight(-0.48, 0.78, 1.24, 0.055);
    addHeadlight(0.48, 0.78, 1.24, 0.055);
    addTaillight(-0.56, 0.66, -1.17, 0.16, 0.10);
    addTaillight(0.56, 0.66, -1.17, 0.16, 0.10);
    const fW = addWheelWithRim(root, 0, wRadius, 1.08, wRadius, 0.20, tireMat, rimMat, false, rotorMat);
    const rL = addWheelWithRim(root, -0.74, wRadius, -0.82, wRadius, 0.20, tireMat, rimMat, false, rotorMat);
    const rR = addWheelWithRim(root, 0.74, wRadius, -0.82, wRadius, 0.20, tireMat, rimMat, false, rotorMat);
    wheels.push(fW, rL, rR);
    steeringWheels.push(fW);
  }
  // =========================================================================
  // 6. REALISTIC 4-WHEEL JEEPS / SUVs / SEDANS / SPORTS COUPES / TRUCKS
  // =========================================================================
  else {
    const isSports = kind === 'mirado' || kind === 'mirado_open';
    const isDacia = kind === 'dacia';
    const isBuggy = kind === 'buggy' || kind === 'utv';
    const isBrdm = kind === 'brdm2';
    const isPickup = kind === 'pickup_closed' || kind === 'pickup_open' || kind === 'rony';
    const isJeep = kind === 'thar' || kind === 'uaz_closed' || kind === 'uaz_open' || kind === 'uaz_soft' || kind === 'uaz' || kind === 'zima';
    const isOpenTop =
      kind === 'uaz_open' || kind === 'mirado_open' || kind === 'pickup_open' || kind === 'buggy';

    const wRadius = isBrdm ? 0.52 : isSports || isDacia ? 0.39 : 0.48;
    const bodyWidth = isSports ? 2.04 : isDacia ? 1.98 : 2.08;
    const bodyLen = isSports ? 4.52 : isDacia ? 4.38 : 4.24;
    const bodyHeight = isSports ? 0.52 : isDacia ? 0.60 : isBuggy ? 0.42 : 0.74;
    const chassisY = isSports ? 0.52 : isDacia ? 0.60 : isBrdm ? 0.96 : 0.80;
    const wellMat = new THREE.MeshStandardMaterial({ color: 0x080a0e, roughness: 0.96, metalness: 0.0 });

    if (isSports || isDacia) {
      // Sculpted aerodynamic fastback coupe / sedan profile (mirado, mirado_open, dacia)
      const sProf = new THREE.Shape();
      sProf.moveTo(-2.14, 0.24);
      sProf.lineTo(2.10, 0.24);
      sProf.quadraticCurveTo(2.28, 0.32, 2.24, 0.58);
      sProf.quadraticCurveTo(2.08, 0.74, 1.50, 0.80);
      sProf.quadraticCurveTo(0.92, 0.84, 0.54, 0.84);
      sProf.lineTo(-1.38, 0.86);
      sProf.quadraticCurveTo(-2.14, 0.84, -2.24, 0.68);
      sProf.lineTo(-2.22, 0.34);
      sProf.closePath();
      const sGeo = new THREE.ExtrudeGeometry(sProf, {
        depth: bodyWidth - 0.28,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.06,
        bevelSegments: 5,
        curveSegments: 24,
      });
      sGeo.center();
      sGeo.rotateY(-Math.PI / 2);
      const sBody = new THREE.Mesh(sGeo, bodyMat);
      sBody.position.set(0, 0.56, 0);
      sBody.castShadow = castShadow;
      sBody.receiveShadow = true;
      root.add(sBody);
    } else {
      const cShape = new THREE.Shape();
      const hw = bodyLen * 0.5;
      const hh = bodyHeight * 0.5;
      const rCorner = 0.09;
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
        depth: Math.max(0.6, bodyWidth - 0.20),
        bevelEnabled: true,
        bevelThickness: 0.10,
        bevelSize: 0.06,
        bevelSegments: 4,
        curveSegments: 14,
      });
      chassisGeo.center();
      chassisGeo.rotateY(-Math.PI / 2);
      const chassis = new THREE.Mesh(chassisGeo, bodyMat);
      chassis.position.set(0, chassisY, 0);
      chassis.castShadow = castShadow;
      chassis.receiveShadow = true;
      root.add(chassis);
    }

    if (!isBuggy) {
      const wzPos = bodyLen * 0.33;
      for (const sx of [-1, 1]) {
        for (const fz of [wzPos, -wzPos]) {
          const well = new THREE.Mesh(
            new THREE.CylinderGeometry(wRadius + 0.05, wRadius + 0.05, 0.34, 20),
            wellMat
          );
          well.rotation.z = Math.PI / 2;
          well.position.set(sx * (bodyWidth * 0.42), wRadius, fz);
          root.add(well);
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(wRadius + 0.072, isJeep ? 0.062 : 0.042, 8, 22, Math.PI),
            isBrdm || isSports ? bodyMat : darkMat
          );
          arch.rotation.y = Math.PI / 2;
          arch.position.set(sx * (bodyWidth * 0.495), wRadius + 0.01, fz);
          arch.castShadow = castShadow;
          root.add(arch);
        }
      }
    }

    // Authentic bumpers + 7-slot Jeep vertical grille or slatted sport/chrome grille
    const frontBumper = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth + (isJeep ? 0.14 : 0.04), isJeep ? 0.22 : 0.16, isJeep ? 0.28 : 0.18),
      isDacia || isSports ? chromeMat : darkMat
    );
    frontBumper.position.set(0, isSports || isDacia ? 0.36 : chassisY - bodyHeight * 0.32, bodyLen * 0.5 + 0.08);
    const rearBumper = frontBumper.clone();
    rearBumper.position.z = -bodyLen * 0.5 - 0.08;
    root.add(frontBumper, rearBumper);

    if (isJeep) {
      // Iconic 7-slot vertical slatted Jeep grille + steel bull-bar + front skid plate + snorkel
      const gBack = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.42, 0.08), wellMat);
      gBack.position.set(0, chassisY + 0.08, bodyLen * 0.5 + 0.04);
      root.add(gBack);
      for (let slot = -3; slot <= 3; slot++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.40, 0.10), bodyMat);
        bar.position.set(slot * 0.14, chassisY + 0.08, bodyLen * 0.5 + 0.05);
        root.add(bar);
      }
      const bullBar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.042, 8, 16, Math.PI), darkMat);
      bullBar.position.set(0, chassisY - 0.16, bodyLen * 0.5 + 0.20);
      bullBar.scale.set(1.22, 0.78, 1.0);
      const skid = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.44), rimMat);
      skid.position.set(0, chassisY - 0.36, bodyLen * 0.5 - 0.02);
      skid.rotation.x = 0.45;
      const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.78, 10), darkMat);
      snorkel.position.set(bodyWidth * 0.53, chassisY + 0.68, 0.92);
      snorkel.rotation.x = -0.22;
      root.add(bullBar, skid, snorkel);
    } else {
      const grille = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth * 0.60, 0.22, 0.08),
        wellMat
      );
      grille.position.set(0, isSports || isDacia ? 0.50 : chassisY + 0.06, bodyLen * 0.5 + 0.04);
      const slat = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.58, 0.028, 0.095), chromeMat);
      slat.position.set(0, isSports || isDacia ? 0.52 : chassisY + 0.08, bodyLen * 0.5 + 0.045);
      root.add(grille, slat);
    }

    // Cabin / Roll cage / Framed pillar windows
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
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.58, 0.08), glassMat);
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
      const cabLen = isDacia ? 2.28 : isSports ? 1.94 : 2.48;
      const cabH = isSports ? 0.52 : isDacia ? 0.58 : 0.84;
      const cabZ = isDacia || isSports ? -0.20 : -0.42;
      const cabBaseY = isSports || isDacia ? 0.84 : chassisY + bodyHeight * 0.5;
      const cabMat = kind === 'uaz_soft' ? accentBodyMat : bodyMat;

      if (!isOpenTop) {
        const cabShape = new THREE.Shape();
        const halfL = cabLen * 0.5;
        const slopeF = isSports ? 0.56 : isDacia ? 0.48 : 0.22;
        const slopeR = isSports ? 0.68 : isDacia ? 0.44 : 0.08;
        cabShape.moveTo(-halfL, -cabH * 0.5);
        cabShape.lineTo(halfL, -cabH * 0.5);
        cabShape.lineTo(halfL - slopeF, cabH * 0.5);
        cabShape.lineTo(-halfL + slopeR, cabH * 0.5);
        cabShape.closePath();
        const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
          depth: Math.max(0.6, bodyWidth - 0.34),
          bevelEnabled: true,
          bevelThickness: 0.08,
          bevelSize: 0.04,
          bevelSegments: 4,
        });
        cabGeo.center();
        cabGeo.rotateY(-Math.PI / 2);
        const cab = new THREE.Mesh(cabGeo, cabMat);
        cab.position.set(0, cabBaseY + cabH * 0.46, cabZ);
        cab.castShadow = castShadow;
        cab.receiveShadow = true;
        root.add(cab);

        // Flush framed reflective tinted side window panes (visible outside cab shell with painted A/B/C pillars!)
        const cabSideX = (bodyWidth - 0.34) * 0.5 + 0.082;
        for (const sx of [-1, 1]) {
          for (const pz of [cabZ + 0.40, cabZ - 0.46]) {
            const gasket = new THREE.Mesh(
              new THREE.BoxGeometry(0.036, cabH * 0.64, cabLen * 0.34),
              darkMat
            );
            gasket.position.set(sx * cabSideX, cabBaseY + cabH * 0.50, pz);
            const pane = new THREE.Mesh(
              new THREE.BoxGeometry(0.044, cabH * 0.54, cabLen * 0.30),
              glassMat
            );
            pane.position.set(sx * (cabSideX + 0.008), cabBaseY + cabH * 0.50, pz);
            root.add(gasket, pane);
          }
          // Body-colored horizontal door handle & side seam
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.16), chromeMat);
          handle.position.set(sx * (bodyWidth * 0.51), chassisY + 0.22, cabZ + 0.08);
          root.add(handle);
        }
        // Rear tailgate glass pane
        const rearPane = new THREE.Mesh(
          new THREE.BoxGeometry(bodyWidth * 0.64, cabH * 0.52, 0.05),
          glassMat
        );
        rearPane.position.set(0, cabBaseY + cabH * 0.50, cabZ - cabLen * 0.49);
        root.add(rearPane);
      } else {
        const rollTop = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.32, 0.07, cabLen * 0.80), darkMat);
        rollTop.position.set(0, cabBaseY + cabH * 0.86, cabZ);
        for (const sx of [-0.78, 0.78]) {
          const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, cabH * 0.86, 8), darkMat);
          postR.position.set(sx, cabBaseY + cabH * 0.43, cabZ - cabLen * 0.38);
          root.add(postR);
        }
        root.add(rollTop);
      }

      const wsZ = isJeep ? cabZ + cabLen * 0.495 : cabZ + cabLen * 0.415;
      const wsRot = isSports ? -0.82 : isDacia ? -0.68 : -0.24;
      const wsGasket = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth - 0.34, cabH * 0.80, 0.045),
        darkMat
      );
      wsGasket.position.set(0, cabBaseY + cabH * 0.48, wsZ);
      wsGasket.rotation.x = wsRot;
      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth - 0.42, cabH * 0.70, 0.056),
        glassMat
      );
      windshield.position.set(0, cabBaseY + cabH * 0.48, wsZ + 0.008);
      windshield.rotation.x = wsRot;
      root.add(wsGasket, windshield);
      if (isJeep) {
        for (const wxOff of [-0.36, 0.36]) {
          const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.03), darkMat);
          wiper.position.set(wxOff, cabBaseY + cabH * 0.22, wsZ + 0.11);
          wiper.rotation.set(wsRot, 0, 0.10);
          root.add(wiper);
        }
      }

      // Rear trunk lip spoiler on sports/sedans
      if (isSports || isDacia) {
        const lip = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.32, 0.045, 0.18), isSports ? darkMat : bodyMat);
        lip.position.set(0, 0.88, -bodyLen * 0.46);
        lip.rotation.x = 0.22;
        root.add(lip);
      }

      // Jeep roof rack basket + off-road LED light bar + rear tailgate full-size spare tire
      if (isJeep) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 1.85), darkMat);
        rack.position.set(0, cabBaseY + cabH + 0.06, cabZ);
        const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.075, 0.09), headlightMat);
        lightBar.position.set(0, cabBaseY + cabH + 0.07, cabZ + 0.90);
        const spare = addWheelWithRim(root, 0, chassisY + 0.34, -bodyLen * 0.5 - 0.18, 0.42, 0.26, tireMat, rimMat, true);
        spare.rotation.y = Math.PI / 2;
        root.add(rack, lightBar);
        addHeadlight(-0.42, chassisY - 0.06, bodyLen * 0.5 + 0.18, 0.08);
        addHeadlight(0.42, chassisY - 0.06, bodyLen * 0.5 + 0.18, 0.08);
      }
    }

    // Running-board side steps / aero skirts, wing mirrors & dual chrome exhaust tips
    if (!isBuggy && !isBrdm) {
      for (const sx of [-1, 1]) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(isJeep ? 0.18 : 0.10, isJeep ? 0.08 : 0.11, bodyLen * 0.52), darkMat);
        skirt.position.set(sx * (bodyWidth * 0.50), isSports || isDacia ? 0.28 : chassisY - bodyHeight * 0.42, 0);
        const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.055), darkMat);
        mirrorArm.position.set(sx * (bodyWidth * 0.51), (isSports || isDacia ? 0.90 : chassisY + bodyHeight * 0.5 + 0.16), bodyLen * 0.12);
        const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), bodyMat);
        mirrorCap.scale.set(1.25, 0.72, 0.85);
        mirrorCap.position.set(sx * (bodyWidth * 0.57), (isSports || isDacia ? 0.92 : chassisY + bodyHeight * 0.5 + 0.18), bodyLen * 0.12);
        const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.22, 12), chromeMat);
        exhaust.rotation.x = Math.PI / 2;
        exhaust.position.set(sx * (bodyWidth * 0.28), isSports || isDacia ? 0.30 : chassisY - bodyHeight * 0.36, -bodyLen * 0.5 - 0.08);
        root.add(skirt, mirrorArm, mirrorCap, exhaust);
      }
    }

    // Headlights & Taillights
    const hlX = bodyWidth * 0.35;
    const hlY = isSports || isDacia ? 0.56 : chassisY + 0.10;
    addHeadlight(-hlX, hlY, bodyLen * 0.5 + 0.05, isJeep ? 0.135 : 0.11);
    addHeadlight(hlX, hlY, bodyLen * 0.5 + 0.05, isJeep ? 0.135 : 0.11);
    addTaillight(-bodyWidth * 0.36, hlY + 0.04, -bodyLen * 0.5 - 0.03, isSports ? 0.36 : 0.22, 0.10);
    addTaillight(bodyWidth * 0.36, hlY + 0.04, -bodyLen * 0.5 - 0.03, isSports ? 0.36 : 0.22, 0.10);

    const wx = bodyWidth * 0.49;
    const wz = bodyLen * 0.33;
    const treaded = isJeep || isBrdm;
    const wFL = addWheelWithRim(root, -wx, wRadius, wz, wRadius, isJeep ? 0.36 : 0.31, tireMat, rimMat, treaded, rotorMat, caliperMat);
    const wFR = addWheelWithRim(root, wx, wRadius, wz, wRadius, isJeep ? 0.36 : 0.31, tireMat, rimMat, treaded, rotorMat, caliperMat);
    const wRL = addWheelWithRim(root, -wx, wRadius, -wz, wRadius, isJeep ? 0.36 : 0.33, tireMat, rimMat, treaded, rotorMat, caliperMat);
    const wRR = addWheelWithRim(root, wx, wRadius, -wz, wRadius, isJeep ? 0.36 : 0.33, tireMat, rimMat, treaded, rotorMat, caliperMat);
    wheels.push(wFL, wFR, wRL, wRR);
    steeringWheels.push(wFL, wFR);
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
      const isSupercar = kind === 'coupe_rb';
      for (const m of paintMats) {
        m.color.setHex(isSupercar ? 0xc8d1db : spec.primaryHex);
        m.metalness = isSupercar ? 0.88 : 0.62;
        m.roughness = isSupercar ? 0.14 : 0.24;
        m.clearcoat = isSupercar ? 1.0 : 0.82;
        m.clearcoatRoughness = isSupercar ? 0.04 : 0.10;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.envMapIntensity = isSupercar ? 1.48 : 1.24;
        m.needsUpdate = true;
      }
      for (const m of accentPaintMats) {
        m.color.setHex(spec.accentHex);
        m.clearcoat = 0.72;
        m.clearcoatRoughness = 0.12;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.needsUpdate = true;
      }
      rimMat.color.setHex(isSupercar ? 0x94a3b8 : 0xcbd5e1);
      rimMat.metalness = 0.94;
      rimMat.roughness = 0.18;
      rimMat.needsUpdate = true;
      return;
    }
    const isSupercar = kind === 'coupe_rb';
    const cc = isSupercar ? 1.0 : Math.min(0.92, chosen.clearcoat ?? 0.82);
    for (const m of paintMats) {
      // Liquid-metallic silver Porsche showcase feel when azure starter is used on supercar; crisp metallic clearcoat otherwise
      m.color.setHex(chosen.primaryHex);
      m.metalness = isSupercar ? 0.86 : Math.min(0.78, Math.max(0.46, chosen.metalness * 0.88));
      m.roughness = isSupercar ? 0.14 : Math.max(0.16, Math.min(0.30, chosen.roughness + 0.05));
      m.clearcoat = cc;
      m.clearcoatRoughness = isSupercar ? 0.04 : 0.08;
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
      m.envMapIntensity = isSupercar ? 1.42 : 1.08;
      m.needsUpdate = true;
    }
    for (const m of accentPaintMats) {
      m.color.setHex(chosen.accentHex);
      m.metalness = 0.54;
      m.roughness = 0.26;
      m.clearcoat = cc * 0.82;
      m.clearcoatRoughness = 0.12;
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
      m.envMapIntensity = 0.90;
      m.needsUpdate = true;
    }
    const tintedRim =
      chosen.id === 'veh_silver_spyder'
        ? 0x9aa6b5
        : chosen.id === 'veh_azure_roadster'
          ? 0x94a3b8
          : chosen.id === 'veh_inferno_flame' || chosen.id === 'veh_pharaoh_gold'
            ? 0xb5893f
            : chosen.id === 'veh_venom_buggy'
              ? 0x475569
              : chosen.id === 'veh_capsule_moto'
                ? 0xdce2ea
                : 0xcbd5e1;
    rimMat.color.setHex(tintedRim);
    rimMat.metalness = 0.94;
    rimMat.roughness = 0.18;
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
