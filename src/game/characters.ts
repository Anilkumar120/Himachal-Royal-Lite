import * as THREE from 'three';
import {
  ALL_SKIN_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_EQUIPPED_SKINS,
  normalizeEquippedSkins,
  PET_CATALOG,
  WEAPON_SPECS,
  type CreatureId,
  type EquippedSkins,
  type PetId,
  type PetVariantId,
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
  setUnarmed: (unarmed: boolean) => void;
  setFacePhoto: (dataUrl?: string) => void;
  setParachuteOpen: (open: boolean) => void;
  setPeekLean: (lean: number) => void;
  setPosture: (posture: PlayerPosture) => void;
  setKnockState: (knocked: boolean) => void;
  setGearVisual: (bagLevel: number, hasScope: boolean) => void;
  setGearLevels: (vestLevel: number, helmetLevel: number, bagLevel: number, hasScope: boolean) => void;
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

const PARACHUTE_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

function getParachuteTexture(
  skinId: string,
  primaryHex: number,
  secondaryHex: number,
  accentHex: number
): THREE.CanvasTexture {
  const cached = PARACHUTE_TEX_CACHE.get(skinId);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const pCol = `#${primaryHex.toString(16).padStart(6, '0')}`;
    const sCol = `#${secondaryHex.toString(16).padStart(6, '0')}`;
    const aCol = `#${accentHex.toString(16).padStart(6, '0')}`;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (skinId === 'chute_snow_peak') {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#1d4ed8');
      grad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);
      // Snow peaks across canopy
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, 220);
      ctx.lineTo(75, 118);
      ctx.lineTo(145, 185);
      ctx.lineTo(256, 78);
      ctx.lineTo(360, 178);
      ctx.lineTo(435, 110);
      ctx.lineTo(512, 215);
      ctx.lineTo(512, 256);
      ctx.lineTo(0, 256);
      ctx.closePath();
      ctx.fill();
      // Crisp sky ridge shading
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(256, 78);
      ctx.lineTo(300, 188);
      ctx.lineTo(185, 188);
      ctx.closePath();
      ctx.fill();
    } else if (skinId === 'chute_pine_forest') {
      grad.addColorStop(0, '#052e16');
      grad.addColorStop(0.65, '#15803d');
      grad.addColorStop(1, '#84cc16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 10; i++) {
        const px = 28 + i * 50;
        const ph = 80 + (i % 3) * 28;
        ctx.fillStyle = i % 2 === 0 ? '#064e3b' : '#14532d';
        ctx.beginPath();
        ctx.moveTo(px, 256 - ph);
        ctx.lineTo(px - 26, 256);
        ctx.lineTo(px + 26, 256);
        ctx.closePath();
        ctx.fill();
      }
    } else if (skinId === 'chute_temple_view') {
      grad.addColorStop(0, '#7c2d12');
      grad.addColorStop(0.5, '#ea580c');
      grad.addColorStop(1, '#fde047');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);
      // Glowing Himalayan sun
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(256, 138, 46, 0, Math.PI * 2);
      ctx.fill();
      // Pagoda temple silhouette
      ctx.fillStyle = '#292524';
      ctx.fillRect(216, 168, 80, 88);
      ctx.beginPath();
      ctx.moveTo(192, 172);
      ctx.lineTo(256, 128);
      ctx.lineTo(320, 172);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(208, 142);
      ctx.lineTo(256, 102);
      ctx.lineTo(304, 142);
      ctx.closePath();
      ctx.fill();
    } else if (skinId === 'chute_night_hills') {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.6, '#312e81');
      grad.addColorStop(1, '#4c1d95');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);
      // Aurora waves
      ctx.fillStyle = 'rgba(34, 211, 238, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, 120);
      ctx.bezierCurveTo(140, 48, 340, 178, 512, 82);
      ctx.lineTo(512, 148);
      ctx.bezierCurveTo(330, 210, 150, 110, 0, 165);
      ctx.closePath();
      ctx.fill();
      // Stars
      ctx.fillStyle = '#f8fafc';
      for (let s = 0; s < 36; s++) {
        ctx.fillRect((s * 73) % 506, (s * 41) % 150, 2.5, 2.5);
      }
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(0, 230);
      ctx.lineTo(130, 175);
      ctx.lineTo(270, 210);
      ctx.lineTo(400, 168);
      ctx.lineTo(512, 222);
      ctx.lineTo(512, 256);
      ctx.lineTo(0, 256);
      ctx.closePath();
      ctx.fill();
    } else {
      grad.addColorStop(0, pCol);
      grad.addColorStop(0.7, sCol);
      grad.addColorStop(1, aCol);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);
    }

    // Subtle parachute rib lines across canopy
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    for (let r = 1; r < 8; r++) {
      const rx = (r / 8) * 512;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, 256);
      ctx.stroke();
    }
    ctx.fillStyle = aCol;
    ctx.fillRect(0, 238, 512, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  PARACHUTE_TEX_CACHE.set(skinId, tex);
  return tex;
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

  // Sidearm Pistol (P92) & Pahadi Knife Meshes inside gunGroup
  const pistolGroup = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.24), gunBodyMat);
  pSlide.position.set(0, 0.03, 0.06);
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.035, 0.2), gunMetalMat);
  pFrame.position.set(0, -0.01, 0.05);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.12, 0.058), magMat);
  pGrip.position.set(0, -0.075, -0.02);
  pGrip.rotation.x = 0.24;
  pistolGroup.add(pSlide, pFrame, pGrip);
  pistolGroup.visible = false;

  const knifeGroup = new THREE.Group();
  const kHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.14, 8), magMat);
  kHandle.rotation.x = Math.PI / 2;
  kHandle.position.set(0, 0.0, 0.02);
  const kGuard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.026, 0.025), brassBeltMat);
  kGuard.position.set(0, 0.0, 0.095);
  const kBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.045, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 })
  );
  kBlade.position.set(0, 0.005, 0.23);
  knifeGroup.add(kHandle, kGuard, kBlade);
  knifeGroup.visible = false;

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
    pistolGroup,
    knifeGroup,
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
  let isUnarmed = false;
  let currentPosture: PlayerPosture = 'stand';
  let activeGunTint: number | null = null;
  let currentVestLevel = 2;
  let currentHelmetLevel = 2;
  let currentBagLevel = 1;
  let currentHasScope = false;
  let currentWeaponId: WeaponId = 'm416lite';
  let showCapProminently = false;

  const applyPose = () => {
    if (isKnocked) {
      bodyPivot.rotation.x = 1.05;
      bodyPivot.position.set(0, 0.28, -0.1);
      upperBody.rotation.x = 0;
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
      gunGroup.visible = false;
      return;
    }
    gunGroup.visible = !isUnarmed;
    if (isUnarmed) {
      leftArm.rotation.set(0.35, 0, -0.18);
      rightArm.rotation.set(0.35, 0, 0.18);
    } else {
      leftArm.rotation.set(0, 0, 0);
      rightArm.rotation.set(0, 0, 0);
    }

    if (currentPosture === 'prone') {
      // Realistic horizontal prone clearance above ground
      bodyPivot.rotation.x = Math.PI / 2 - 0.14;
      bodyPivot.position.set(0, 0.21, -0.35);
      upperBody.rotation.x = -0.32;
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    } else if (currentPosture === 'crouch') {
      bodyPivot.rotation.x = 0;
      bodyPivot.position.set(0, -0.26, 0);
      upperBody.rotation.x = 0.14;
      leftLeg.scale.y = 0.68;
      rightLeg.scale.y = 0.68;
    } else {
      bodyPivot.rotation.x = 0;
      bodyPivot.position.set(0, 0, 0);
      upperBody.rotation.x = 0;
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    }
  };

  const applyGearVisualsInternal = () => {
    vestPlate.visible = currentVestLevel > 0;
    if (currentVestLevel > 0) {
      const vs = 0.94 + currentVestLevel * 0.04;
      vestPlate.scale.set(vs, 0.92 + currentVestLevel * 0.04, 0.88 + currentVestLevel * 0.06);
    }

    helmet.visible = currentHelmetLevel > 0;
    if (currentHelmetLevel > 0) {
      const hs = 0.96 + currentHelmetLevel * 0.035;
      helmet.scale.set(hs, hs, hs);
    }
    capGroup.visible = currentHelmetLevel === 0 || showCapProminently;

    backpack.visible = currentBagLevel > 0;
    if (currentBagLevel > 0) {
      const bs = currentBagLevel === 1 ? 0.85 : currentBagLevel === 2 ? 1.05 : 1.25;
      backpack.scale.set(bs, bs, bs);
    }

    const isSidearm = currentWeaponId === 'p92' || currentWeaponId === 'knife';
    scopeAttachment.visible = currentHasScope && !sniperScope.visible && !isSidearm;
  };

  const applyWeaponVisual = (weaponId: WeaponId) => {
    currentWeaponId = weaponId;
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

    const isPistol = weaponId === 'p92';
    const isKnife = weaponId === 'knife';
    const isLongGun = !isPistol && !isKnife;

    receiver.visible = isLongGun;
    upperRail.visible = isLongGun;
    pistolGrip.visible = isLongGun;
    barrel.visible = isLongGun;
    pistolGroup.visible = isPistol;
    knifeGroup.visible = isKnife;

    const isAkm = weaponId === 'akm47';
    const isKar = weaponId === 'kar98k';
    const isAwm = weaponId === 'awm';
    const isM249 = weaponId === 'm249';
    const isUmp = weaponId === 'ump45';
    const isSniper = isKar || isAwm;

    stockTactical.visible = isLongGun && (weaponId === 'm416lite' || weaponId === 'scarl' || isUmp || weaponId === 's12k');
    stockWood.visible = isLongGun && (isAkm || isKar);
    stockSniper.visible = isLongGun && (isAwm || isM249);
    woodForearm.visible = isLongGun && (isAkm || isKar);
    shroudVent.visible = isLongGun && isM249;
    bipod.visible = isLongGun && (isM249 || isAwm);
    muzzleBrake.visible = isLongGun && (isAwm || isAkm || weaponId === 'scarl' || weaponId === 's12k');

    magStandard.visible = isLongGun && (weaponId === 'm416lite' || weaponId === 'scarl' || weaponId === 's12k');
    magCurved.visible = isLongGun && isAkm;
    magStick.visible = isLongGun && isUmp;
    magDrum.visible = isLongGun && isM249;
    boltHandle.visible = isLongGun && isSniper;
    sniperScope.visible = isLongGun && isSniper;

    barrel.scale.set(1, isSniper ? 1.55 : isUmp ? 0.56 : isM249 ? 1.25 : 1.0, 1);
    barrel.position.z = isSniper ? 0.58 : isUmp ? 0.34 : 0.46;
    muzzleBrake.position.z = isSniper ? 0.89 : 0.72;
    muzzlePoint.position.z = isKnife ? 0.34 : isPistol ? 0.24 : isSniper ? 0.94 : isUmp ? 0.52 : 0.76;
    applyGearVisualsInternal();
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

    showCapProminently =
      eq.cap !== DEFAULT_EQUIPPED_SKINS.cap || nextSkin === 'kullu_topi' || nextCreature === 'kullu_shera';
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
      canopyMat.map = getParachuteTexture(
        chuteSkin.id,
        chuteSkin.primaryHex,
        chuteSkin.secondaryHex,
        chuteSkin.accentHex
      );
      canopyMat.color.setHex(0xffffff);
      canopyMat.needsUpdate = true;
      canopyRimMat.color.setHex(chuteSkin.secondaryHex);
    }

    const isYeti = nextCreature === 'yeti';
    const isWolfOrYeti = nextCreature === 'yeti' || nextCreature === 'alpine_wolf';
    torso.scale.set(isYeti ? 1.24 : 1.12, isYeti ? 1.06 : 1, isYeti ? 0.82 : 0.66);
    hornL.visible = isWolfOrYeti;
    hornR.visible = isWolfOrYeti;
    visor.visible = !hasCustomFace && nextCreature === 'cyber_pahadi';
    applyGearVisualsInternal();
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
    setUnarmed: (unarmed: boolean) => {
      if (isUnarmed !== unarmed) {
        isUnarmed = unarmed;
        applyPose();
      }
    },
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
      currentBagLevel = Math.min(3, Math.max(0, bagLevel));
      currentHasScope = hasScope;
      applyGearVisualsInternal();
    },
    setGearLevels: (vestLevel: number, helmetLevel: number, bagLevel: number, hasScope: boolean) => {
      currentVestLevel = Math.min(3, Math.max(0, vestLevel));
      currentHelmetLevel = Math.min(3, Math.max(0, helmetLevel));
      currentBagLevel = Math.min(3, Math.max(0, bagLevel));
      currentHasScope = hasScope;
      applyGearVisualsInternal();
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
      const rate = isKnocked || currentPosture === 'prone' ? 5.2 : 10;
      const amp = isKnocked || currentPosture === 'prone' ? 0.16 : currentPosture === 'crouch' ? 0.34 : 0.52;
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

// =========================================================================
// 3D LOBBY & IN-GAME PET COMPANIONS (Snow Leopard Cub & Himalayan Parrot)
// =========================================================================
export type PetAnimationState = 'idle' | 'run' | 'jump' | 'sleep' | 'fly' | 'dance' | 'love';

export interface PetRig {
  petId: Exclude<PetId, 'none'>;
  root: THREE.Group;
  setVariant: (variantId: PetVariantId) => void;
  animate: (timeSec: number, anim: PetAnimationState, speedNorm?: number) => void;
}

export function createPetRig(
  petId: Exclude<PetId, 'none'>,
  variantId: PetVariantId,
  castShadow: boolean
): PetRig {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  const spec = PET_CATALOG.find((p) => p.id === petId) ?? PET_CATALOG[0];
  const initialVar =
    spec.variants.find((v) => v.id === variantId) ?? spec.variants[0];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: initialVar.bodyHex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: initialVar.scarfHex,
    roughness: 0.65,
    metalness: 0.14,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: initialVar.accentHex,
    roughness: 0.42,
    metalness: 0.45,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.68,
    metalness: 0.18,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.25,
  });
  const eyeBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  if (petId === 'snow_leopard') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.56), bodyMat);
    torso.position.set(0, 0.28, 0);
    torso.castShadow = castShadow;

    // Head + muzzle + ears + blue cub eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), bodyMat);
    head.position.set(0, 0.49, 0.26);
    head.castShadow = castShadow;

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.12), bodyMat);
    muzzle.position.set(0, 0.44, 0.44);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.04), darkMat);
    nose.position.set(0, 0.46, 0.50);

    for (const sx of [-0.12, 0.12]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 6), bodyMat);
      ear.position.set(sx, 0.66, 0.22);
      ear.rotation.z = sx > 0 ? -0.25 : 0.25;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeBlueMat);
      eye.position.set(sx * 0.65, 0.52, 0.44);
      pivot.add(ear, eye);
    }

    // Leopard spots
    const spotCoords: [number, number, number][] = [
      [-0.14, 0.34, 0.08],
      [0.14, 0.32, -0.08],
      [0.1, 0.4, 0.0],
      [-0.1, 0.38, -0.15],
      [0.0, 0.63, 0.3],
    ];
    for (const [x, y, z] of spotCoords) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), darkMat);
      sp.position.set(x, y, z);
      pivot.add(sp);
    }

    // Expedition Scarf + Backpack
    const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.09, 12), scarfMat);
    scarf.position.set(0, 0.39, 0.22);
    const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 4), scarfMat);
    scarfTail.rotation.x = Math.PI;
    scarfTail.position.set(0, 0.33, 0.35);

    const miniPack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.16), packMat);
    miniPack.position.set(0, 0.43, -0.04);
    const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.17), accentMat);
    packTrim.position.set(0, 0.49, -0.04);

    // 4 Articulated Legs + Tail
    const legGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.2, 8);
    legGeo.translate(0, -0.1, 0);
    const legs: THREE.Mesh[] = [];
    for (const [lx, lz] of [
      [-0.12, 0.18],
      [0.12, 0.18],
      [-0.12, -0.18],
      [0.12, -0.18],
    ]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 0.2, lz);
      leg.castShadow = castShadow;
      pivot.add(leg);
      legs.push(leg);
    }

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.42, 8), bodyMat);
    tail.rotation.x = -0.95;
    tail.position.set(0, 0.33, -0.38);

    pivot.add(torso, head, muzzle, nose, scarf, scarfTail, miniPack, packTrim, tail);

    return {
      petId,
      root,
      setVariant: (nextVar) => {
        const v = spec.variants.find((item) => item.id === nextVar) ?? spec.variants[0];
        bodyMat.color.setHex(v.bodyHex);
        scarfMat.color.setHex(v.scarfHex);
        accentMat.color.setHex(v.accentHex);
      },
      animate: (timeSec, anim, speedNorm = 0) => {
        if (anim === 'sleep') {
          pivot.position.y = -0.08 + Math.sin(timeSec * 2.1) * 0.015;
          pivot.rotation.z = 0.18;
          head.position.y = 0.38;
          for (const leg of legs) leg.rotation.x = 1.1;
          tail.rotation.y = Math.sin(timeSec * 1.4) * 0.12;
          return;
        }
        pivot.rotation.z = 0;
        head.position.y = 0.49 + Math.sin(timeSec * 3) * 0.014;
        if (anim === 'jump') {
          pivot.position.y = Math.abs(Math.sin(timeSec * 5.2)) * 0.34;
          pivot.rotation.x = -Math.sin(timeSec * 5.2) * 0.16;
        } else if (anim === 'run' || speedNorm > 0.15) {
          const r = Math.max(0.4, speedNorm);
          pivot.position.y = Math.abs(Math.sin(timeSec * 11)) * 0.08 * r;
          pivot.rotation.x = 0;
          legs[0].rotation.x = Math.sin(timeSec * 11) * 0.65 * r;
          legs[1].rotation.x = -Math.sin(timeSec * 11) * 0.65 * r;
          legs[2].rotation.x = -Math.sin(timeSec * 11) * 0.65 * r;
          legs[3].rotation.x = Math.sin(timeSec * 11) * 0.65 * r;
        } else {
          pivot.position.y = Math.sin(timeSec * 2.5) * 0.015;
          pivot.rotation.x = 0;
          for (const leg of legs) leg.rotation.x = 0;
        }
        tail.rotation.y = Math.sin(timeSec * 4.5) * 0.35;
      },
    };
  }

  // Himalayan Parrot (3D)
  const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.44, 12), bodyMat);
  pBody.position.set(0, 0.34, 0);
  pBody.rotation.x = 0.15;
  pBody.castShadow = castShadow;

  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), bodyMat);
  pHead.position.set(0, 0.62, 0.06);
  pHead.castShadow = castShadow;

  const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 7), darkMat);
  beakUpper.rotation.x = Math.PI / 2 + 0.3;
  beakUpper.position.set(0, 0.59, 0.23);

  // Aviator Goggles + Bandana Scarf + Mini Backpack
  const goggleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.04, 14), packMat);
  goggleBand.position.set(0, 0.69, 0.04);
  for (const gx of [-0.065, 0.065]) {
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.85 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 0.7, 0.17);
    pivot.add(lens);
  }

  const pScarf = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.1, 12), scarfMat);
  pScarf.position.set(0, 0.49, 0.05);
  const pPack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.14), packMat);
  pPack.position.set(0, 0.37, -0.14);

  // Articulated Feathered Wings
  const wingGeo = new THREE.BoxGeometry(0.36, 0.045, 0.22);
  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.15, 0.44, 0.0);
  const lwMain = new THREE.Mesh(wingGeo, accentMat);
  lwMain.position.set(-0.18, 0, 0);
  const lwTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.19), scarfMat);
  lwTip.position.set(-0.34, 0, -0.02);
  leftWingPivot.add(lwMain, lwTip);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.15, 0.44, 0.0);
  const rwMain = new THREE.Mesh(wingGeo, accentMat);
  rwMain.position.set(0.18, 0, 0);
  const rwTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.19), scarfMat);
  rwTip.position.set(0.34, 0, -0.02);
  rightWingPivot.add(rwMain, rwTip);

  // Tail Feathers & Feet
  const pTail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 6), scarfMat);
  pTail.rotation.x = -Math.PI * 0.72;
  pTail.position.set(0, 0.12, -0.18);

  const footGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6);
  const footL = new THREE.Mesh(footGeo, darkMat);
  footL.position.set(-0.08, 0.07, 0.03);
  const footR = new THREE.Mesh(footGeo, darkMat);
  footR.position.set(0.08, 0.07, 0.03);

  pivot.add(pBody, pHead, beakUpper, goggleBand, pScarf, pPack, leftWingPivot, rightWingPivot, pTail, footL, footR);

  return {
    petId,
    root,
    setVariant: (nextVar) => {
      const v = spec.variants.find((item) => item.id === nextVar) ?? spec.variants[0];
      bodyMat.color.setHex(v.bodyHex);
      scarfMat.color.setHex(v.scarfHex);
      accentMat.color.setHex(v.accentHex);
    },
    animate: (timeSec, anim, speedNorm = 0) => {
      if (anim === 'fly' || speedNorm > 0.25) {
        const flap = Math.sin(timeSec * 16) * 0.72;
        pivot.position.y = 0.28 + Math.sin(timeSec * 4.5) * 0.08;
        leftWingPivot.rotation.z = flap;
        rightWingPivot.rotation.z = -flap;
        pivot.rotation.z = 0;
      } else if (anim === 'dance') {
        const flap = Math.sin(timeSec * 10) * 0.45 + 0.35;
        pivot.position.y = Math.abs(Math.sin(timeSec * 6)) * 0.1;
        pivot.rotation.z = Math.sin(timeSec * 6) * 0.18;
        leftWingPivot.rotation.z = flap;
        rightWingPivot.rotation.z = -flap;
      } else if (anim === 'love') {
        pivot.position.y = Math.sin(timeSec * 4) * 0.03;
        pivot.rotation.z = Math.sin(timeSec * 3) * 0.1;
        leftWingPivot.rotation.z = 0.9;
        rightWingPivot.rotation.z = -0.9;
      } else {
        pivot.position.y = Math.sin(timeSec * 3) * 0.02;
        pivot.rotation.z = 0;
        leftWingPivot.rotation.z = 1.15;
        rightWingPivot.rotation.z = -1.15;
      }
    },
  };
}
