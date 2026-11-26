import * as THREE from 'three';
import {
  CREATURE_CATALOG,
  WEAPON_SPECS,
  type CreatureId,
  type WeaponId,
} from '../shared/types.ts';
import { loadFaceCanvasTexture, type ProceduralTextureSet } from './textures.ts';

export interface CharacterRig {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  gunGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  parachute: THREE.Group;
  setAppearance: (skinId: string, creatureId: CreatureId) => void;
  setWeaponVisual: (weaponId: WeaponId) => void;
  setFacePhoto: (dataUrl?: string) => void;
  setParachuteOpen: (open: boolean) => void;
  setPeekLean: (lean: number) => void;
  setKnockState: (knocked: boolean) => void;
  setGearVisual: (bagLevel: number, hasScope: boolean) => void;
  setTeamMarker: (isTeammate: boolean, isKnocked: boolean) => void;
  animateStride: (speedNorm: number, timeSec: number) => void;
}

const SKIN_PALETTES: Record<
  string,
  { torso: number; legs: number; helmet: number; gun: number; metalness: number }
> = {
  default: { torso: 0x3f6212, legs: 0x365314, helmet: 0x4d7c0f, gun: 0x1e293b, metalness: 0.4 },
  kullu_topi: { torso: 0x334155, legs: 0x1e293b, helmet: 0xdc2626, gun: 0x27272a, metalness: 0.45 },
  snow_leopard: { torso: 0xe2e8f0, legs: 0xcbd5e1, helmet: 0xf8fafc, gun: 0x475569, metalness: 0.3 },
  shimla_crimson: { torso: 0x991b1b, legs: 0x1e293b, helmet: 0xd97706, gun: 0x292524, metalness: 0.55 },
  kangra_obsidian: { torso: 0x18181b, legs: 0x27272a, helmet: 0xb45309, gun: 0xd97706, metalness: 0.85 },
};

export function createOperatorRig(
  skinId: string,
  creatureId: CreatureId,
  textures: ProceduralTextureSet,
  castShadow: boolean
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.85, 0);
  bodyPivot.add(upperBody);
  root.add(bodyPivot);

  const palette = SKIN_PALETTES[skinId] ?? SKIN_PALETTES.default;

  const torsoMat = new THREE.MeshStandardMaterial({
    color: palette.torso,
    roughness: 0.82,
    metalness: 0.08,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: palette.legs,
    roughness: 0.88,
    metalness: 0.05,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.65,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: palette.helmet,
    roughness: 0.42,
    metalness: palette.metalness,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd6a481,
    roughness: 0.72,
    metalness: 0.02,
  });
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0xd6a481,
    roughness: 0.68,
    metalness: 0.02,
  });
  const gunMat = new THREE.MeshStandardMaterial({
    color: palette.gun,
    roughness: 0.25,
    metalness: 0.82,
  });

  // 1 & 2. Legs (attached to bodyPivot for crawl rotation)
  const legGeo = new THREE.BoxGeometry(0.22, 0.78, 0.24);
  legGeo.translate(0, -0.39, 0);
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.15, 0.82, 0);
  leftLeg.castShadow = castShadow;

  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.15, 0.82, 0);
  rightLeg.castShadow = castShadow;
  bodyPivot.add(leftLeg, rightLeg);

  // 3. Torso + Armor (relative to upperBody at y=0.85)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.64, 0.3), torsoMat);
  torso.position.set(0, 0.31, 0);
  torso.castShadow = castShadow;

  const vestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.34), armorMat);
  vestPlate.position.set(0, 0.34, 0.01);

  // 4. Scalable Backpack (Lv.1 / Lv.2 / Lv.3)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.2), armorMat);
  backpack.position.set(0, 0.33, -0.24);
  backpack.castShadow = castShadow;

  // 5. Head + Real Face Plate + Helmet/Crest
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.34, 0.32), skinMat);
  head.position.set(0, 0.82, 0);

  const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.29), facePlateMat);
  facePlate.position.set(0, 0.81, 0.165);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.06, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.9 })
  );
  visor.position.set(0, 0.87, 0.15);

  const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.17, 12), helmetMat);
  helmet.position.set(0, 0.97, 0);
  helmet.castShadow = castShadow;

  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), helmetMat);
  hornL.position.set(-0.14, 1.09, 0);
  hornL.rotation.z = 0.28;
  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), helmetMat);
  hornR.position.set(0.14, 1.09, 0);
  hornR.rotation.z = -0.28;

  // 6. Arms + 7. Multi-part Gun + Optical Scope Mount
  const armGeo = new THREE.BoxGeometry(0.15, 0.48, 0.15);
  const leftArm = new THREE.Mesh(armGeo, torsoMat);
  leftArm.position.set(-0.34, 0.33, 0.14);
  leftArm.rotation.x = -Math.PI / 3.2;

  const rightArm = new THREE.Mesh(armGeo, torsoMat);
  rightArm.position.set(0.32, 0.33, 0.18);
  rightArm.rotation.x = -Math.PI / 2.6;

  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.22, 0.39, 0.34);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.56), gunMat);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 8), gunMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.44);

  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.18, 0.09), armorMat);
  magazine.position.set(0, -0.11, 0.08);
  magazine.rotation.x = 0.22;

  const scopeAttachment = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.036, 0.2, 8),
    armorMat
  );
  scopeAttachment.rotation.x = Math.PI / 2;
  scopeAttachment.position.set(0, 0.095, 0.02);
  scopeAttachment.visible = false;

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, 0.68);
  gunGroup.add(receiver, barrel, magazine, scopeAttachment, muzzlePoint);

  upperBody.add(
    torso,
    vestPlate,
    backpack,
    head,
    facePlate,
    visor,
    helmet,
    hornL,
    hornR,
    leftArm,
    rightArm,
    gunGroup
  );

  // 8. Parachute Canopy
  const parachute = new THREE.Group();
  parachute.position.set(0, 2.35, 0);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.7,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    canopyMat
  );
  canopy.position.y = 1.6;
  parachute.add(canopy);
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const cordGeo = new THREE.CylinderGeometry(0.012, 0.012, 2.2, 4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cord = new THREE.Mesh(cordGeo, cordMat);
    cord.position.set(Math.cos(a) * 0.85, 0.85, Math.sin(a) * 0.85);
    cord.rotation.z = Math.cos(a) * 0.35;
    cord.rotation.x = -Math.sin(a) * 0.35;
    parachute.add(cord);
  }
  parachute.visible = false;
  root.add(parachute);

  // Squad Teammate / Knocked Distress Diamond Beacon
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const teamMarker = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), markerMat);
  teamMarker.position.set(0, 2.28, 0);
  teamMarker.visible = false;
  root.add(teamMarker);

  let currentFaceTex: THREE.Texture | null = null;
  let hasCustomFace = false;
  let isKnocked = false;

  const applyAppearance = (nextSkin: string, nextCreature: CreatureId) => {
    const creatureSpec = CREATURE_CATALOG.find((c) => c.id === nextCreature) ?? CREATURE_CATALOG[0];
    const p = SKIN_PALETTES[nextSkin] ?? SKIN_PALETTES.default;

    if (nextSkin === 'default') {
      torsoMat.color.setHex(creatureSpec.primaryHex);
      legMat.color.setHex(creatureSpec.secondaryHex);
      helmetMat.color.setHex(creatureSpec.accentHex);
    } else {
      torsoMat.color.setHex(p.torso);
      legMat.color.setHex(p.legs);
      helmetMat.color.setHex(p.helmet);
    }
    helmetMat.metalness = p.metalness;
    helmetMat.map = nextSkin === 'kullu_topi' || nextCreature === 'kullu_shera' ? textures.kulluWeave : null;
    helmetMat.needsUpdate = true;
    gunMat.color.setHex(p.gun);

    const isYeti = nextCreature === 'yeti';
    const isWolfOrYeti = nextCreature === 'yeti' || nextCreature === 'alpine_wolf';
    torso.scale.set(isYeti ? 1.24 : 1, isYeti ? 1.08 : 1, isYeti ? 1.18 : 1);
    hornL.visible = isWolfOrYeti;
    hornR.visible = isWolfOrYeti;
    visor.visible = !hasCustomFace && nextCreature === 'cyber_pahadi';
  };

  applyAppearance(skinId, creatureId);

  return {
    root,
    leftLeg,
    rightLeg,
    gunGroup,
    muzzlePoint,
    parachute,
    setAppearance: applyAppearance,
    setWeaponVisual: (weaponId: WeaponId) => {
      const spec = WEAPON_SPECS[weaponId];
      gunMat.color.set(spec.color);
      const isSniper = weaponId === 'kar98k' || weaponId === 'awm';
      const isSmg = weaponId === 'ump45';
      barrel.scale.set(1, isSniper ? 1.55 : isSmg ? 0.65 : 1, 1);
      magazine.scale.set(weaponId === 'm249' ? 2.1 : 1, 1, weaponId === 'm249' ? 1.6 : 1);
    },
    setFacePhoto: (dataUrl?: string) => {
      if (!dataUrl) {
        hasCustomFace = false;
        facePlateMat.map = null;
        facePlateMat.color.setHex(0xd6a481);
        facePlateMat.needsUpdate = true;
        return;
      }
      loadFaceCanvasTexture(dataUrl)
        .then((tex) => {
          currentFaceTex?.dispose();
          currentFaceTex = tex;
          hasCustomFace = true;
          visor.visible = false;
          facePlateMat.color.setHex(0xffffff);
          facePlateMat.map = tex;
          facePlateMat.needsUpdate = true;
        })
        .catch(() => {});
    },
    setParachuteOpen: (open: boolean) => {
      parachute.visible = open;
    },
    setPeekLean: (lean: number) => {
      upperBody.rotation.z = -lean * 0.34;
      upperBody.position.x = lean * 0.24;
    },
    setKnockState: (knocked: boolean) => {
      isKnocked = knocked;
      if (knocked) {
        bodyPivot.rotation.x = 1.05;
        bodyPivot.position.y = 0.28;
        gunGroup.visible = false;
      } else {
        bodyPivot.rotation.x = 0;
        bodyPivot.position.y = 0;
        gunGroup.visible = true;
      }
    },
    setGearVisual: (bagLevel: number, hasScope: boolean) => {
      const s = 0.78 + Math.min(3, Math.max(0, bagLevel)) * 0.22;
      backpack.scale.set(s, s, s);
      scopeAttachment.visible = hasScope;
    },
    setTeamMarker: (isTeammate: boolean, knockedState: boolean) => {
      if (!isTeammate && !knockedState) {
        teamMarker.visible = false;
        return;
      }
      teamMarker.visible = true;
      markerMat.color.setHex(knockedState ? 0xef4444 : 0x38bdf8);
    },
    animateStride: (speedNorm: number, timeSec: number) => {
      const rate = isKnocked ? 5.5 : 10;
      const swing = Math.sin(timeSec * rate) * (isKnocked ? 0.25 : 0.52) * Math.min(1, speedNorm);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      gunGroup.position.y = 0.39 + Math.abs(Math.sin(timeSec * 10)) * 0.025 * Math.min(1, speedNorm);
      if (teamMarker.visible) {
        teamMarker.rotation.y = timeSec * 2.5;
      }
    },
  };
}

// =========================================================================
// COMPOSITE 3D VEHICLES (Mahindra Thar 4x4, UAZ Military, Mountain Buggy)
// =========================================================================
export function createVehicleGroup(
  kind: 'thar' | 'uaz' | 'buggy',
  castShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  const bodyHex = kind === 'thar' ? 0x991b1b : kind === 'uaz' ? 0x3f6212 : 0xd97706;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.35,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.1,
    metalness: 0.3,
    transparent: true,
    opacity: 0.55,
  });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.1), bodyMat);
  chassis.position.set(0, 0.82, 0);
  chassis.castShadow = castShadow;

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, kind === 'buggy' ? 0.55 : 0.9, kind === 'buggy' ? 1.8 : 2.3),
    kind === 'buggy' ? darkMat : bodyMat
  );
  cabin.position.set(0, 1.56, -0.35);
  cabin.castShadow = castShadow;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.65, 0.12), glassMat);
  windshield.position.set(0, 1.52, 0.85);
  windshield.rotation.x = -0.22;

  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.28, 12), darkMat);
  spareTire.rotation.x = Math.PI / 2;
  spareTire.position.set(0, 1.15, -2.12);

  for (const hx of [-0.72, 0.72]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), lightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 0.92, 2.06);
    group.add(hl);
  }

  const wheelCoords = [
    [-1.08, 0.48, 1.35],
    [1.08, 0.48, 1.35],
    [-1.08, 0.48, -1.35],
    [1.08, 0.48, -1.35],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14), darkMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, wy, wz);
    group.add(tire, rim);
  }

  group.add(chassis, cabin, windshield, spareTire);
  return group;
}

// =========================================================================
// COMPOSITE 3D HIMACHAL WILDLIFE (Snow Leopard, Yak, Deer, Himalayan Eagle)
// =========================================================================
export interface AnimalRig {
  kind: 'snow_leopard' | 'yak' | 'deer' | 'eagle';
  root: THREE.Group;
  limbs: THREE.Object3D[];
  homeX: number;
  homeZ: number;
  angle: number;
  speed: number;
}

export function createAnimalRig(
  kind: AnimalRig['kind'],
  homeX: number,
  homeZ: number,
  angle: number
): AnimalRig {
  const root = new THREE.Group();
  const limbs: THREE.Object3D[] = [];

  if (kind === 'eagle') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 7), bodyMat);
    body.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    head.position.set(0, 0.05, 0.48);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.02, 0.65);

    const wingGeo = new THREE.BoxGeometry(1.3, 0.05, 0.42);
    const leftWing = new THREE.Mesh(wingGeo, bodyMat);
    leftWing.position.set(-0.68, 0.05, 0.05);
    const rightWing = new THREE.Mesh(wingGeo, bodyMat);
    rightWing.position.set(0.68, 0.05, 0.05);

    root.add(body, head, beak, leftWing, rightWing);
    limbs.push(leftWing, rightWing);
    return { kind, root, limbs, homeX, homeZ, angle, speed: 9.5 };
  }

  const coatHex =
    kind === 'snow_leopard' ? 0xe2e8f0 : kind === 'yak' ? 0x292524 : 0x9a6539;
  const accentHex =
    kind === 'snow_leopard' ? 0x64748b : kind === 'yak' ? 0xf5f5f4 : 0xfef3c7;

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.88 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.65 });

  const bodyLen = kind === 'yak' ? 1.7 : 1.35;
  const bodyH = kind === 'yak' ? 0.85 : 0.5;
  const legH = kind === 'deer' ? 0.8 : 0.58;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, bodyH, bodyLen), coatMat);
  torso.position.set(0, legH + bodyH * 0.45, 0);

  const neckHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.45), coatMat);
  neckHead.position.set(0, legH + bodyH * 0.72, bodyLen * 0.55);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.7, 6), accentMat);
  tail.rotation.x = 0.85;
  tail.position.set(0, legH + bodyH * 0.35, -bodyLen * 0.58);

  root.add(torso, neckHead, tail);

  if (kind === 'yak' || kind === 'deer') {
    for (const side of [-0.14, 0.14]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.42, 6), accentMat);
      horn.position.set(side, legH + bodyH * 0.98, bodyLen * 0.56);
      horn.rotation.z = side > 0 ? -0.35 : 0.35;
      root.add(horn);
    }
  }

  const legGeo = new THREE.BoxGeometry(0.14, legH, 0.14);
  legGeo.translate(0, -legH / 2, 0);
  const legPos = [
    [-0.2, legH, bodyLen * 0.35],
    [0.2, legH, bodyLen * 0.35],
    [-0.2, legH, -bodyLen * 0.35],
    [0.2, legH, -bodyLen * 0.35],
  ];
  for (const [lx, ly, lz] of legPos) {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, ly, lz);
    root.add(leg);
    limbs.push(leg);
  }

  return {
    kind,
    root,
    limbs,
    homeX,
    homeZ,
    angle,
    speed: kind === 'snow_leopard' ? 4.8 : 2.8,
  };
}
