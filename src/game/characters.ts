import * as THREE from 'three';
import {
  ALL_SKIN_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_EQUIPPED_SKINS,
  normalizeEquippedSkins,
  WEAPON_SPECS,
  type CreatureId,
  type EquippedSkins,
  type PlayerPosture,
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
  setAppearance: (skinId: string, creatureId: CreatureId, equippedSkins?: Partial<EquippedSkins>) => void;
  setWeaponVisual: (weaponId: WeaponId) => void;
  setFacePhoto: (dataUrl?: string) => void;
  setParachuteOpen: (open: boolean) => void;
  setPeekLean: (lean: number) => void;
  setPosture: (posture: PlayerPosture) => void;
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

function findSlotSkin(id: string) {
  return ALL_SKIN_CATALOG.find((s) => s.id === id);
}

export function createOperatorRig(
  skinId: string,
  creatureId: CreatureId,
  textures: ProceduralTextureSet,
  castShadow: boolean
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.86, 0);
  bodyPivot.add(upperBody);
  root.add(bodyPivot);

  const palette = SKIN_PALETTES[skinId] ?? SKIN_PALETTES.default;

  const torsoMat = new THREE.MeshStandardMaterial({
    color: palette.torso,
    roughness: 0.78,
    metalness: 0.1,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: palette.legs,
    roughness: 0.84,
    metalness: 0.06,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.55,
  });
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.65,
    metalness: 0.22,
  });
  const bagAccentMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    roughness: 0.4,
    metalness: 0.45,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.58,
    metalness: 0.28,
  });
  const beltBuckleMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.88,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: palette.helmet,
    roughness: 0.42,
    metalness: palette.metalness,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.68,
    metalness: 0.12,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
  });
  const capBandMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.45,
    metalness: 0.35,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd6a481,
    roughness: 0.66,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.88,
    metalness: 0.04,
  });
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0xd6a481,
    roughness: 0.62,
    metalness: 0.02,
  });
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.28,
    metalness: 0.85,
  });
  const gunBodyMat = new THREE.MeshStandardMaterial({
    color: palette.gun,
    roughness: 0.34,
    metalness: 0.62,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c3f18,
    roughness: 0.72,
    metalness: 0.08,
  });
  const magMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.45,
    metalness: 0.65,
  });
  const brassBeltMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.88,
  });

  // 1 & 2. Articulated Human Legs (Thigh + Knee Pad + Shin + Tactical Boots grounded cleanly at y = 0.00)
  const legGeo = new THREE.CylinderGeometry(0.095, 0.08, 0.78, 10);
  legGeo.translate(0, -0.39, 0);
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.74, metalness: 0.18 });
  const bootGeo = new THREE.BoxGeometry(0.18, 0.17, 0.28);
  const kneePadGeo = new THREE.BoxGeometry(0.16, 0.12, 0.08);

  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.145, 0.84, 0);
  leftLeg.castShadow = castShadow;
  const leftKnee = new THREE.Mesh(kneePadGeo, armorMat);
  leftKnee.position.set(0, -0.38, 0.075);
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.set(0, -0.75, 0.035);
  leftLeg.add(leftKnee, leftBoot);

  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.145, 0.84, 0);
  rightLeg.castShadow = castShadow;
  const rightKnee = new THREE.Mesh(kneePadGeo, armorMat);
  rightKnee.position.set(0, -0.38, 0.075);
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.set(0, -0.75, 0.035);
  rightLeg.add(rightKnee, rightBoot);

  // Pelvis + Tactical Belt & Buckle ("pent cilt")
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.25), legMat);
  pelvis.position.set(0, 0.86, 0);
  const waistBelt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.075, 0.28), beltMat);
  waistBelt.position.set(0, 0.92, 0);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.04), beltBuckleMat);
  beltBuckle.position.set(0, 0.92, 0.145);
  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.11), beltMat);
  pouchL.position.set(-0.24, 0.9, 0.02);
  const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.11), beltMat);
  pouchR.position.set(0.24, 0.9, 0.02);

  bodyPivot.add(leftLeg, rightLeg, pelvis, waistBelt, beltBuckle, pouchL, pouchR);

  // 3. Contoured Human Torso + Plate Carrier + Collar + Shoulder Pauldrons
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.58, 12), torsoMat);
  torso.scale.set(1.12, 1, 0.66);
  torso.position.set(0, 0.34, 0);
  torso.castShadow = castShadow;

  const vestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.31), armorMat);
  vestPlate.position.set(0, 0.36, 0.01);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.08, 10), armorMat);
  collar.position.set(0, 0.64, 0);
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), torsoMat);
  shoulderL.position.set(-0.29, 0.56, 0.02);
  const shoulderR = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), torsoMat);
  shoulderR.position.set(0.29, 0.56, 0.02);

  // 4. Scalable Backpack (Lv.1 / Lv.2 / Lv.3) with Trim Straps
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.35, -0.23);
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.19), bagMat);
  packBody.castShadow = castShadow;
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.21), bagAccentMat);
  packFlap.position.set(0, 0.14, -0.01);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.06), bagAccentMat);
  packPocket.position.set(0, -0.1, -0.11);
  backpack.add(packBody, packFlap, packPocket);

  // 5. Lifelike Human Head (Neck, Spherical Cranium, Jaw, Nose, Ears, Realistic Eyes, Face Photo Plate)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, 0.13, 10), skinMat);
  neck.position.set(0, 0.68, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), skinMat);
  head.scale.set(0.92, 1.04, 0.96);
  head.position.set(0, 0.85, 0.01);
  head.castShadow = castShadow;

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.17), skinMat);
  jaw.position.set(0, 0.76, 0.03);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10), hairMat);
  hairBack.scale.set(0.94, 0.92, 0.92);
  hairBack.position.set(0, 0.88, -0.02);

  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.075, 0.045), skinMat);
  earL.position.set(-0.155, 0.84, 0.0);
  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.075, 0.045), skinMat);
  earR.position.set(0.155, 0.84, 0.0);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.065, 0.055), skinMat);
  nose.position.set(0, 0.825, 0.165);

  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.024, 0.02), eyeWhiteMat);
  eyeL.position.set(-0.054, 0.86, 0.15);
  const pupilL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.022), pupilMat);
  pupilL.position.set(-0.054, 0.86, 0.154);

  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.024, 0.02), eyeWhiteMat);
  eyeR.position.set(0.054, 0.86, 0.15);
  const pupilR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.022), pupilMat);
  pupilR.position.set(0.054, 0.86, 0.154);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.024, 0.03), hairMat);
  brow.position.set(0, 0.892, 0.15);

  const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.25), facePlateMat);
  facePlate.position.set(0, 0.835, 0.168);
  facePlate.visible = false;

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.055, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.9 })
  );
  visor.position.set(0, 0.865, 0.152);

  // Tactical Helmet Dome + Cap / Kullu Topi Band
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.186, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  helmet.position.set(0, 0.88, 0.0);
  helmet.castShadow = castShadow;

  const capGroup = new THREE.Group();
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.18, 0.11, 14), capMat);
  capCrown.position.set(0, 0.96, 0.0);
  const capPatti = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.184, 0.045, 14), capBandMat);
  capPatti.position.set(0, 0.935, 0.0);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.13), capMat);
  capBrim.position.set(0, 0.918, 0.165);
  capGroup.add(capCrown, capPatti, capBrim);

  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), helmetMat);
  hornL.position.set(-0.13, 1.07, 0);
  hornL.rotation.z = 0.28;
  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), helmetMat);
  hornR.position.set(0.13, 1.07, 0);
  hornR.rotation.z = -0.28;

  // 6. Articulated Arms + Gloves + Multi-Part Real-World Firearms
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65, metalness: 0.2 });
  const upperArmGeo = new THREE.CylinderGeometry(0.072, 0.062, 0.28, 8);
  const forearmGeo = new THREE.CylinderGeometry(0.06, 0.052, 0.24, 8);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.53, 0.02);
  const lUpper = new THREE.Mesh(upperArmGeo, torsoMat);
  lUpper.position.set(0, -0.12, 0.06);
  lUpper.rotation.x = -0.65;
  const lFore = new THREE.Mesh(forearmGeo, skinMat);
  lFore.position.set(0.06, -0.22, 0.22);
  lFore.rotation.x = -1.25;
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.1), gloveMat);
  lGlove.position.set(0.12, -0.24, 0.34);
  leftArm.add(lUpper, lFore, lGlove);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 0.53, 0.02);
  const rUpper = new THREE.Mesh(upperArmGeo, torsoMat);
  rUpper.position.set(0, -0.12, 0.06);
  rUpper.rotation.x = -0.65;
  const rFore = new THREE.Mesh(forearmGeo, skinMat);
  rFore.position.set(-0.06, -0.21, 0.22);
  rFore.rotation.x = -1.25;
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.1), gloveMat);
  rGlove.position.set(-0.08, -0.21, 0.33);
  rightArm.add(rUpper, rFore, rGlove);

  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.22, 0.39, 0.34);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.115, 0.46), gunBodyMat);
  const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.44), gunMetalMat);
  upperRail.position.set(0, 0.068, 0.04);

  const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.065), magMat);
  pistolGrip.position.set(0, -0.09, -0.14);
  pistolGrip.rotation.x = 0.28;

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.5, 10), gunMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.024, 0.46);

  const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.09), gunMetalMat);
  muzzleBrake.position.set(0, 0.024, 0.72);

  // Swappable Stocks
  const stockTactical = new THREE.Group();
  const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 8), gunMetalMat);
  bufferTube.rotation.x = Math.PI / 2;
  bufferTube.position.set(0, 0.02, -0.34);
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.14, 0.09), magMat);
  buttPad.position.set(0, -0.015, -0.45);
  stockTactical.add(bufferTube, buttPad);

  const stockWood = new THREE.Group();
  const woodStockBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.3), woodMat);
  woodStockBody.position.set(0, -0.025, -0.36);
  woodStockBody.rotation.x = 0.15;
  stockWood.add(woodStockBody);

  const stockSniper = new THREE.Group();
  const sniperFrame = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.28), gunBodyMat);
  sniperFrame.position.set(0, -0.01, -0.35);
  const cheekRiser = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.045, 0.12), magMat);
  cheekRiser.position.set(0, 0.055, -0.34);
  stockSniper.add(sniperFrame, cheekRiser);

  // Handguards & LMG Shroud/Bipod
  const woodForearm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.26), woodMat);
  woodForearm.position.set(0, 0.01, 0.3);

  const shroudVent = new THREE.Group();
  const shroudBox = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.34), gunBodyMat);
  shroudBox.position.set(0, 0.02, 0.24);
  const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.06, 0.16), gunMetalMat);
  carryHandle.position.set(0, 0.1, 0.06);
  shroudVent.add(shroudBox, carryHandle);

  const bipod = new THREE.Group();
  for (const bx of [-0.045, 0.045]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), gunMetalMat);
    leg.position.set(bx, -0.08, 0.45);
    leg.rotation.z = bx > 0 ? -0.22 : 0.22;
    bipod.add(leg);
  }

  // Swappable Magazines
  const magStandard = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.17, 0.08), magMat);
  magStandard.position.set(0, -0.1, 0.07);
  magStandard.rotation.x = 0.15;

  const magCurved = new THREE.Group();
  const mc1 = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.12, 0.075), woodMat);
  mc1.position.set(0, -0.08, 0.06);
  mc1.rotation.x = 0.22;
  const mc2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.07), woodMat);
  mc2.position.set(0, -0.17, 0.105);
  mc2.rotation.x = 0.48;
  magCurved.add(mc1, mc2);

  const magStick = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.05), magMat);
  magStick.position.set(0, -0.12, 0.06);
  magStick.rotation.x = 0.08;

  const magDrum = new THREE.Group();
  const drumBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.12), gunBodyMat);
  drumBox.position.set(0.03, -0.09, 0.06);
  const brassBelt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.07), brassBeltMat);
  brassBelt.position.set(0.05, -0.01, 0.06);
  magDrum.add(drumBox, brassBelt);

  const boltHandle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.022), gunMetalMat);
  boltHandle.position.set(0.055, 0.03, -0.05);

  const scopeAttachment = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.034, 0.2, 10),
    gunMetalMat
  );
  scopeAttachment.rotation.x = Math.PI / 2;
  scopeAttachment.position.set(0, 0.105, 0.01);
  scopeAttachment.visible = false;

  const sniperScope = new THREE.Group();
  const sTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.34, 10), gunMetalMat);
  sTube.rotation.x = Math.PI / 2;
  const sFront = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.08, 10), gunMetalMat);
  sFront.rotation.x = Math.PI / 2;
  sFront.position.z = 0.17;
  const sRear = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.07, 10), gunMetalMat);
  sRear.rotation.x = Math.PI / 2;
  sRear.position.z = -0.16;
  sniperScope.add(sTube, sFront, sRear);
  sniperScope.position.set(0, 0.112, 0.02);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.024, 0.78);

  gunGroup.add(
    receiver,
    upperRail,
    pistolGrip,
    barrel,
    muzzleBrake,
    stockTactical,
    stockWood,
    stockSniper,
    woodForearm,
    shroudVent,
    bipod,
    magStandard,
    magCurved,
    magStick,
    magDrum,
    boltHandle,
    scopeAttachment,
    sniperScope,
    muzzlePoint
  );

  upperBody.add(
    torso,
    vestPlate,
    collar,
    shoulderL,
    shoulderR,
    backpack,
    neck,
    head,
    jaw,
    hairBack,
    earL,
    earR,
    nose,
    eyeL,
    pupilL,
    eyeR,
    pupilR,
    brow,
    facePlate,
    visor,
    helmet,
    capGroup,
    hornL,
    hornR,
    leftArm,
    rightArm,
    gunGroup
  );

  // 8. Parachute Canopy with Skinable Rim & Center Panels
  const parachute = new THREE.Group();
  parachute.position.set(0, 2.35, 0);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.65,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
  const canopyRimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.68,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46),
    canopyMat
  );
  canopy.position.y = 1.6;
  const canopyRim = new THREE.Mesh(
    new THREE.CylinderGeometry(2.16, 2.2, 0.34, 14, 1, true),
    canopyRimMat
  );
  canopyRim.position.y = 1.48;
  parachute.add(canopy, canopyRim);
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
  let currentPosture: PlayerPosture = 'stand';
  let activeGunTint: number | null = null;

  const applyPose = () => {
    if (isKnocked) {
      bodyPivot.rotation.x = 1.05;
      bodyPivot.position.y = 0.28;
      upperBody.rotation.x = 0;
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
      gunGroup.visible = false;
      return;
    }
    gunGroup.visible = true;
    if (currentPosture === 'prone') {
      bodyPivot.rotation.x = 1.44;
      bodyPivot.position.y = 0.24;
      upperBody.rotation.x = -0.38;
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    } else if (currentPosture === 'crouch') {
      bodyPivot.rotation.x = 0;
      bodyPivot.position.y = -0.26;
      upperBody.rotation.x = 0.14;
      leftLeg.scale.y = 0.68;
      rightLeg.scale.y = 0.68;
    } else {
      bodyPivot.rotation.x = 0;
      bodyPivot.position.y = 0;
      upperBody.rotation.x = 0;
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    }
  };

  const applyWeaponVisual = (weaponId: WeaponId) => {
    const spec = WEAPON_SPECS[weaponId];
    if (activeGunTint !== null) {
      gunBodyMat.color.setHex(activeGunTint);
    } else {
      gunBodyMat.color.set(
        weaponId === 'akm47'
          ? '#27272a'
          : weaponId === 'kar98k'
            ? '#6b3e1f'
            : weaponId === 'awm'
              ? '#166534'
              : weaponId === 'scarl'
                ? '#ca8a04'
                : weaponId === 'm249'
                  ? '#15803d'
                  : weaponId === 's12k'
                    ? '#1e293b'
                    : spec.color
      );
    }

    const isAkm = weaponId === 'akm47';
    const isKar = weaponId === 'kar98k';
    const isAwm = weaponId === 'awm';
    const isM249 = weaponId === 'm249';
    const isUmp = weaponId === 'ump45';
    const isSniper = isKar || isAwm;

    stockTactical.visible = weaponId === 'm416lite' || weaponId === 'scarl' || isUmp || weaponId === 's12k';
    stockWood.visible = isAkm || isKar;
    stockSniper.visible = isAwm || isM249;
    woodForearm.visible = isAkm || isKar;
    shroudVent.visible = isM249;
    bipod.visible = isM249 || isAwm;
    muzzleBrake.visible = isAwm || isAkm || weaponId === 'scarl' || weaponId === 's12k';

    magStandard.visible = weaponId === 'm416lite' || weaponId === 'scarl' || weaponId === 's12k';
    magCurved.visible = isAkm;
    magStick.visible = isUmp;
    magDrum.visible = isM249;
    boltHandle.visible = isSniper;
    sniperScope.visible = isSniper;

    barrel.scale.set(1, isSniper ? 1.55 : isUmp ? 0.56 : isM249 ? 1.25 : 1.0, 1);
    barrel.position.z = isSniper ? 0.58 : isUmp ? 0.34 : 0.46;
    muzzleBrake.position.z = isSniper ? 0.89 : 0.72;
    muzzlePoint.position.z = isSniper ? 0.94 : isUmp ? 0.52 : 0.76;
  };

  const applyAppearance = (
    nextSkin: string,
    nextCreature: CreatureId,
    equippedSkins?: Partial<EquippedSkins>
  ) => {
    const creatureSpec = CREATURE_CATALOG.find((c) => c.id === nextCreature) ?? CREATURE_CATALOG[0];
    const p = SKIN_PALETTES[nextSkin] ?? SKIN_PALETTES.default;
    const eq = normalizeEquippedSkins(equippedSkins);

    const outfitSkin = findSlotSkin(eq.outfit);
    const pantsSkin = findSlotSkin(eq.pants);
    const bagSkin = findSlotSkin(eq.bag);
    const helmSkin = findSlotSkin(eq.helmet);
    const capSkin = findSlotSkin(eq.cap);
    const gunSkin = findSlotSkin(eq.gun);
    const chuteSkin = findSlotSkin(eq.parachute);

    if (eq.outfit !== DEFAULT_EQUIPPED_SKINS.outfit && outfitSkin) {
      torsoMat.color.setHex(outfitSkin.primaryHex);
      armorMat.color.setHex(outfitSkin.secondaryHex);
    } else if (nextSkin === 'default') {
      torsoMat.color.setHex(creatureSpec.primaryHex);
      armorMat.color.setHex(creatureSpec.secondaryHex);
    } else {
      torsoMat.color.setHex(p.torso);
      armorMat.color.setHex(0x1e293b);
    }

    if (eq.pants !== DEFAULT_EQUIPPED_SKINS.pants && pantsSkin) {
      legMat.color.setHex(pantsSkin.primaryHex);
      beltMat.color.setHex(pantsSkin.secondaryHex);
      beltBuckleMat.color.setHex(pantsSkin.accentHex);
    } else {
      legMat.color.setHex(nextSkin === 'default' ? creatureSpec.secondaryHex : p.legs);
      beltMat.color.setHex(0x451a03);
      beltBuckleMat.color.setHex(0xd97706);
    }

    if (bagSkin) {
      bagMat.color.setHex(bagSkin.primaryHex);
      bagAccentMat.color.setHex(bagSkin.accentHex);
    }

    if (eq.helmet !== DEFAULT_EQUIPPED_SKINS.helmet && helmSkin) {
      helmetMat.color.setHex(helmSkin.primaryHex);
      helmetMat.metalness = helmSkin.rarity === 'Conqueror' || helmSkin.rarity === 'Mythic' ? 0.72 : 0.4;
    } else {
      helmetMat.color.setHex(nextSkin === 'default' ? creatureSpec.accentHex : p.helmet);
      helmetMat.metalness = p.metalness;
    }
    helmetMat.map = nextSkin === 'kullu_topi' || nextCreature === 'kullu_shera' ? textures.kulluWeave : null;
    helmetMat.needsUpdate = true;

    const showCapProminently =
      eq.cap !== DEFAULT_EQUIPPED_SKINS.cap || nextSkin === 'kullu_topi' || nextCreature === 'kullu_shera';
    capGroup.visible = true;
    capGroup.position.y = showCapProminently ? 0.035 : 0;
    if (capSkin) {
      capMat.color.setHex(capSkin.primaryHex);
      capBandMat.color.setHex(capSkin.accentHex);
      capMat.map = capSkin.id === 'cap_kullu_topi' || nextSkin === 'kullu_topi' ? textures.kulluWeave : null;
      capMat.needsUpdate = true;
    }

    if (eq.gun !== DEFAULT_EQUIPPED_SKINS.gun && gunSkin) {
      activeGunTint = gunSkin.primaryHex;
      gunBodyMat.color.setHex(gunSkin.primaryHex);
      gunBodyMat.metalness = gunSkin.rarity === 'Conqueror' || gunSkin.rarity === 'Mythic' ? 0.85 : 0.55;
    } else {
      activeGunTint = null;
    }

    if (chuteSkin) {
      canopyMat.color.setHex(chuteSkin.primaryHex);
      canopyRimMat.color.setHex(chuteSkin.secondaryHex);
    }

    const isYeti = nextCreature === 'yeti';
    const isWolfOrYeti = nextCreature === 'yeti' || nextCreature === 'alpine_wolf';
    torso.scale.set(isYeti ? 1.24 : 1.12, isYeti ? 1.06 : 1, isYeti ? 0.82 : 0.66);
    hornL.visible = isWolfOrYeti;
    hornR.visible = isWolfOrYeti;
    visor.visible = !hasCustomFace && nextCreature === 'cyber_pahadi';
  };

  applyAppearance(skinId, creatureId);
  applyWeaponVisual('m416lite');

  return {
    root,
    leftLeg,
    rightLeg,
    gunGroup,
    muzzlePoint,
    parachute,
    setAppearance: applyAppearance,
    setWeaponVisual: applyWeaponVisual,
    setFacePhoto: (dataUrl?: string) => {
      if (!dataUrl) {
        hasCustomFace = false;
        facePlate.visible = false;
        eyeL.visible = true;
        eyeR.visible = true;
        pupilL.visible = true;
        pupilR.visible = true;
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
          eyeL.visible = false;
          eyeR.visible = false;
          pupilL.visible = false;
          pupilR.visible = false;
          facePlate.visible = true;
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
    setPosture: (posture: PlayerPosture) => {
      if (currentPosture !== posture) {
        currentPosture = posture;
        applyPose();
      }
    },
    setKnockState: (knocked: boolean) => {
      if (isKnocked !== knocked) {
        isKnocked = knocked;
        applyPose();
      }
    },
    setGearVisual: (bagLevel: number, hasScope: boolean) => {
      const s = 0.78 + Math.min(3, Math.max(0, bagLevel)) * 0.22;
      backpack.scale.set(s, s, s);
      scopeAttachment.visible = hasScope && !sniperScope.visible;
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
      const rate = isKnocked || currentPosture === 'prone' ? 5.5 : 10;
      const amp = isKnocked || currentPosture === 'prone' ? 0.22 : currentPosture === 'crouch' ? 0.34 : 0.52;
      const swing = Math.sin(timeSec * rate) * amp * Math.min(1, speedNorm);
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
// BGMI-STYLE RED-BLUE AIR DROP SUPPLY CRATE + TRI-COLOR PARACHUTE + RED FLARE
// =========================================================================
export interface AirDropRig {
  group: THREE.Group;
  parachute: THREE.Group;
  smokePlume: THREE.Mesh;
}

export function createAirDropGroup(textures: ProceduralTextureSet): AirDropRig {
  const group = new THREE.Group();

  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.airDropCrate,
    roughness: 0.42,
    metalness: 0.25,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.75,
  });

  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 1.9), crateMat);
  crate.position.set(0, 0.95, 0);
  group.add(crate);

  const strapH = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 1.96), strapMat);
  strapH.position.set(0, 1.38, 0);
  const strapV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.96, 1.96), strapMat);
  strapV.position.set(0, 0.95, 0);
  group.add(strapH, strapV);

  // Tri-color descent parachute
  const parachute = new THREE.Group();
  parachute.position.set(0, 2.2, 0);
  const redDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.7, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, side: THREE.DoubleSide })
  );
  redDome.position.y = 2.4;
  const blueRim = new THREE.Mesh(
    new THREE.CylinderGeometry(2.7, 2.75, 0.45, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65, side: THREE.DoubleSide })
  );
  blueRim.position.y = 2.15;
  parachute.add(redDome, blueRim);

  const cordMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const cordGeo = new THREE.CylinderGeometry(0.015, 0.015, 3.0, 4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cord = new THREE.Mesh(cordGeo, cordMat);
    cord.position.set(Math.cos(a) * 1.15, 1.2, Math.sin(a) * 1.15);
    cord.rotation.z = Math.cos(a) * 0.36;
    cord.rotation.x = -Math.sin(a) * 0.36;
    parachute.add(cord);
  }
  group.add(parachute);

  // Rising Red Flare Beacon Plume
  const smokePlume = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.62, 16, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  smokePlume.position.set(0, 9.8, 0);
  group.add(smokePlume);

  return { group, parachute, smokePlume };
}

// =========================================================================
// 3D C-130 CARGO PLANE (100-Player Himachal Airdrop Transport)
// =========================================================================
export function createCargoPlaneGroup(castShadow: boolean): {
  group: THREE.Group;
  propellers: THREE.Object3D[];
} {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.8 });
  const propMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });

  // Main Fuselage (+Z forward)
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.0, 15.5, 12), hullMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = castShadow;

  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 10), hullMat);
  nose.scale.set(1, 0.9, 1.7);
  nose.position.set(0, -0.1, 7.6);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 1.3), glassMat);
  cockpit.position.set(0, 0.95, 7.2);
  cockpit.rotation.x = 0.25;

  const amberStripe = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.35, 12.2), stripeMat);
  amberStripe.position.set(0, 0.15, 0);

  // High Wing
  const wings = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.38, 3.6), wingMat);
  wings.position.set(0, 1.65, 0.8);
  wings.castShadow = castShadow;

  // Tail Fin & Horizontal Stabilizers
  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.8, 3.2), hullMat);
  tailV.position.set(0, 3.2, -6.5);
  tailV.rotation.x = -0.25;
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.3, 2.0), wingMat);
  tailH.position.set(0, 1.2, -6.9);

  // Open Rear Cargo Ramp Glow
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 3.0), stripeMat);
  ramp.position.set(0, -1.25, -7.8);
  ramp.rotation.x = -0.35;

  group.add(fuselage, nose, cockpit, amberStripe, wings, tailV, tailH, ramp);

  // 4 Wing Turboprops with spinning propellers
  const propellers: THREE.Object3D[] = [];
  for (const ex of [-7.5, -4.1, 4.1, 7.5]) {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.2, 8), propMat);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(ex, 1.3, 1.6);
    group.add(engine);

    const bladeHub = new THREE.Group();
    bladeHub.position.set(ex, 1.3, 2.75);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.08), stripeMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.08), stripeMat);
    bladeHub.add(blade1, blade2);
    group.add(bladeHub);
    propellers.push(bladeHub);
  }

  // Wingtip beacon lights
  const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  redLight.position.set(-11.7, 1.75, 0.8);
  const greenLight = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  greenLight.position.set(11.7, 1.75, 0.8);
  group.add(redLight, greenLight);

  return { group, propellers };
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
