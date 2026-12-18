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
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  spinGroup.add(tire);

  // Outer alloy barrel lip + recessed dish
  const rimBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 16),
    rimMat
  );
  rimBarrel.rotation.z = Math.PI / 2;
  spinGroup.add(rimBarrel);

  // Ventilated inner brake rotor + non-spinning caliper (subtle AAA detail)
  if (rotorMat) {
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, width * 0.65, 14),
      rotorMat
    );
    rotor.rotation.z = Math.PI / 2;
    spinGroup.add(rotor);
  }
  if (caliperMat && radius >= 0.3) {
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.48, radius * 0.28, radius * 0.22),
      caliperMat
    );
    caliper.position.set(sideSign * width * 0.14, radius * 0.24, -radius * 0.22);
    pivot.add(caliper);
  }

  // 5-Spoke CNC alloy star spokes on outer face
  const spokeOuterX = sideSign * (width * 0.5 + 0.008);
  const spokeGeo = new THREE.BoxGeometry(0.024, radius * 0.48, radius * 0.09);
  for (let s = 0; s < 5; s++) {
    const ang = (s / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.set(spokeOuterX, Math.cos(ang) * radius * 0.28, Math.sin(ang) * radius * 0.28);
    spoke.rotation.x = ang;
    spinGroup.add(spoke);
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.045, 10),
    tireMat
  );
  hub.rotation.z = Math.PI / 2;
  spinGroup.add(hub);

  if (withTread) {
    for (let t = 0; t < 10; t++) {
      const a = (t / 10) * Math.PI * 2;
      const lug = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.88, radius * 0.13, radius * 0.17),
        tireMat
      );
      lug.position.set(0, Math.cos(a) * (radius - 0.01), Math.sin(a) * (radius - 0.01));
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

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.primaryHex,
    roughness: 0.26,
    metalness: 0.56,
    clearcoat: 0.86,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.5,
  });
  const accentBodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.accentHex,
    roughness: 0.24,
    metalness: 0.62,
    clearcoat: 0.82,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78, metalness: 0.24 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.9, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.18, metalness: 0.9 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.34, metalness: 0.84 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.42 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.14, metalness: 0.94 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.05,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.46,
    envMapIntensity: 1.7,
  });
  const lampLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.04,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.42,
  });

  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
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
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.07, 14),
      chromeMat
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(x, y, z - 0.01);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.08, 12), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(x, y, z);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.14, 0.025, 14), lampLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, y, z + 0.045);
    root.add(housing, hl, lens);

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
    const splitterMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.22 });
    const wRadius = 0.42;
    const bodyWidth = 2.08;
    const bodyLen = 4.52;

    // White sculpted lower splitter & rocker skirt pan
    const lowerPan = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth + 0.06, 0.16, bodyLen - 0.04), splitterMat);
    lowerPan.position.set(0, 0.24, 0);
    lowerPan.castShadow = castShadow;
    root.add(lowerPan);

    // Sculpted extruded aerodynamic side-profile body tub (X = width after rotateY)
    const prof = new THREE.Shape();
    prof.moveTo(-2.22, 0.28);
    prof.lineTo(2.14, 0.28);
    prof.quadraticCurveTo(2.30, 0.34, 2.26, 0.56); // sleek front nose
    prof.quadraticCurveTo(1.75, 0.72, 0.86, 0.79); // low sloped hood
    prof.lineTo(0.42, 0.80); // cowl
    prof.lineTo(-0.56, 0.78); // open cockpit sill
    prof.lineTo(-1.12, 0.90); // rear deck haunch
    prof.quadraticCurveTo(-1.92, 0.92, -2.20, 0.84); // tapered tail
    prof.lineTo(-2.24, 0.44);
    prof.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(prof, {
      depth: bodyWidth - 0.20,
      bevelEnabled: true,
      bevelThickness: 0.10,
      bevelSize: 0.07,
      bevelSegments: 2,
      curveSegments: 10,
    });
    bodyGeo.center();
    bodyGeo.rotateY(-Math.PI / 2); // +X of shape (nose) -> +Z forward
    const mainBody = new THREE.Mesh(bodyGeo, bodyMat);
    mainBody.position.set(0, 0.62, 0.0);
    mainBody.castShadow = castShadow;
    root.add(mainBody);

    // White front aerodynamic intake valence + horizontal twin LED bars
    const frontValence = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.16, 0.22, 0.12), splitterMat);
    frontValence.position.set(0, 0.40, bodyLen * 0.5 - 0.02);
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.62, 0.055, 0.08), darkMat);
    grilleBar.position.set(0, 0.41, bodyLen * 0.5 + 0.03);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.56, 0.028, 0.06), headlightMat);
    ledStrip.position.set(0, 0.46, bodyLen * 0.5 + 0.04);
    const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.18, 0.20, 0.12), darkMat);
    rearDiffuser.position.set(0, 0.36, -bodyLen * 0.5 - 0.01);
    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.12, 0.05, 0.34), bodyMat);
    rearWing.position.set(0, 0.98, -bodyLen * 0.5 + 0.18);
    rearWing.rotation.x = 0.16;
    root.add(frontValence, grilleBar, ledStrip, rearDiffuser, rearWing);

    // Flared sculpted front & rear fender arches
    for (const sx of [-1, 1]) {
      for (const fz of [1.46, -1.42]) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(wRadius + 0.07, 0.065, 6, 16, Math.PI),
          bodyMat,
        );
        arch.rotation.y = Math.PI / 2;
        arch.position.set(sx * (bodyWidth * 0.50), wRadius - 0.01, fz);
        root.add(arch);
      }
      // Side white aero blade stripe
      const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 2.05), splitterMat);
      sideBlade.position.set(sx * (bodyWidth * 0.51), 0.31, 0.02);
      // Sleek teardrop side mirror
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.14), bodyMat);
      mirror.position.set(sx * (bodyWidth * 0.54), 0.92, 0.52);
      // Dual chrome exhaust tips
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.20, 10), chromeMat);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(sx * 0.52, 0.34, -bodyLen * 0.5 - 0.08);
      root.add(sideBlade, mirror, ex);
    }

    // Open-top cockpit dark interior tub + twin racing seats + roll-bar cage hoop
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 1.32), darkMat);
    tub.position.set(0, 0.78, -0.08);
    root.add(tub);
    for (const sx of [-0.42, 0.42]) {
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.14), darkMat);
      seatBack.position.set(sx, 1.02, -0.44);
      seatBack.rotation.x = -0.22;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.12), accentBodyMat);
      headrest.position.set(sx, 1.30, -0.50);
      root.add(seatBack, headrest);
    }

    // Sharply raked wraparound tinted windshield + dark A-pillars
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 0.07), glassMat);
    windshield.position.set(0, 1.04, 0.62);
    windshield.rotation.x = -0.82;
    root.add(windshield);
    for (const sx of [-0.78, 0.78]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.58, 6), darkMat);
      pillar.position.set(sx, 1.04, 0.62);
      pillar.rotation.x = -0.82;
      root.add(pillar);
    }

    // Signature twin-hoop roadster roll bar behind seats
    const rollHoop = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.048, 8, 18, Math.PI), darkMat);
    rollHoop.position.set(0, 0.90, -0.58);
    const rollFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.42), bodyMat);
    rollFin.position.set(0, 1.46, -0.58);
    root.add(rollHoop, rollFin);

    // Slim angled LED headlights & wide tail light bar
    addHeadlight(-0.74, 0.60, bodyLen * 0.5 - 0.06, 0.12);
    addHeadlight(0.74, 0.60, bodyLen * 0.5 - 0.06, 0.12);
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.78, 0.075, 0.06), taillightMat);
    tailBar.position.set(0, 0.72, -bodyLen * 0.5 + 0.01);
    root.add(tailBar);

    // Wide low-profile sports wheels with bold metallic rims
    const wx = bodyWidth * 0.49;
    const wFL = addWheelWithRim(root, -wx, wRadius, 1.46, wRadius, 0.34, tireMat, rimMat, false, rotorMat, caliperMat);
    const wFR = addWheelWithRim(root, wx, wRadius, 1.46, wRadius, 0.34, tireMat, rimMat, false, rotorMat, caliperMat);
    const wRL = addWheelWithRim(root, -wx, wRadius, -1.42, wRadius, 0.38, tireMat, rimMat, false, rotorMat, caliperMat);
    const wRR = addWheelWithRim(root, wx, wRadius, -1.42, wRadius, 0.38, tireMat, rimMat, false, rotorMat, caliperMat);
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

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth, bodyHeight, bodyLen),
      bodyMat
    );
    chassis.position.set(0, chassisY, 0);
    chassis.castShadow = castShadow;
    root.add(chassis);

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
        const cab = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.18, cabH, cabLen), cabMat);
        cab.position.set(0, chassisY + bodyHeight * 0.5 + cabH * 0.48, cabZ);
        cab.castShadow = castShadow;
        root.add(cab);
      } else {
        const rollTop = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.3, 0.08, cabLen * 0.82), darkMat);
        rollTop.position.set(0, chassisY + bodyHeight * 0.5 + cabH * 0.86, cabZ);
        root.add(rollTop);
      }

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.34, cabH * 0.72, 0.1), glassMat);
      windshield.position.set(0, chassisY + bodyHeight * 0.5 + cabH * 0.42, cabZ + cabLen * 0.5 + 0.04);
      windshield.rotation.x = isSports || isDacia ? -0.42 : -0.22;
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
        m.metalness = 0.42;
        m.roughness = 0.38;
        m.clearcoat = 0.38;
        m.clearcoatRoughness = 0.16;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.envMapIntensity = 1.3;
        m.needsUpdate = true;
      }
      for (const m of accentPaintMats) {
        m.color.setHex(spec.accentHex);
        m.clearcoat = 0.42;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.needsUpdate = true;
      }
      rimMat.color.setHex(0xe4e4e7);
      rimMat.metalness = 0.9;
      rimMat.roughness = 0.18;
      rimMat.needsUpdate = true;
      return;
    }
    const cc = chosen.clearcoat ?? 0.72;
    for (const m of paintMats) {
      m.color.setHex(chosen.primaryHex);
      m.metalness = chosen.metalness;
      m.roughness = chosen.roughness;
      m.clearcoat = Math.min(0.68, cc);
      m.clearcoatRoughness = 0.24;
      m.emissive.setHex(chosen.emissiveHex ?? 0x000000);
      m.emissiveIntensity = chosen.emissiveHex ? 0.14 : 0;
      m.envMapIntensity = 0.78;
      m.needsUpdate = true;
    }
    for (const m of accentPaintMats) {
      m.color.setHex(chosen.accentHex);
      m.clearcoat = cc;
      m.emissive.setHex(chosen.emissiveHex ?? 0x000000);
      m.emissiveIntensity = chosen.emissiveHex ? 0.12 : 0;
      m.needsUpdate = true;
    }
    const tintedRim =
      chosen.id === 'veh_azure_roadster'
        ? 0xdc2626
        : chosen.id === 'veh_inferno_flame'
          ? 0xf97316
          : chosen.id === 'veh_venom_buggy'
            ? 0x84cc16
            : chosen.id === 'veh_capsule_moto'
              ? 0xf1f5f9
              : 0xe4e4e7;
    rimMat.color.setHex(tintedRim);
    rimMat.metalness = tintedRim === 0xe4e4e7 ? 0.9 : 0.72;
    rimMat.roughness = tintedRim === 0xe4e4e7 ? 0.18 : 0.24;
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
      // Headlight & brake states
      headlightMat.color.setHex(headlightsOn ? 0xfef08a : 0x64748b);
      for (const b of headlightBeams) {
        b.visible = headlightsOn;
      }
      taillightMat.color.setHex(braking ? 0xff1e1e : headlightsOn ? 0xdc2626 : 0x521212);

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
