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

const cachedFaceTexMap = new Map<string, THREE.CanvasTexture>();
function getRealisticFaceTexture(isFemale: boolean): THREE.CanvasTexture {
  const key = isFemale ? 'female' : 'male';
  const existing = cachedFaceTexMap.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp neutral-warm studio skin base (multiplies cleanly with skinMat or renders clear directly)
    const base = ctx.createRadialGradient(128, 120, 22, 128, 128, 134);
    base.addColorStop(0, isFemale ? '#f3cbb0' : '#eab998');
    base.addColorStop(0.68, isFemale ? '#e5b694' : '#d8a27e');
    base.addColorStop(1, isFemale ? '#c69372' : '#b47e5c');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);

    // Soft cheekbone contour / blush
    ctx.fillStyle = isFemale ? 'rgba(218, 108, 118, 0.16)' : 'rgba(120, 68, 44, 0.15)';
    ctx.beginPath();
    ctx.ellipse(72, 146, 24, 30, 0.25, 0, Math.PI * 2);
    ctx.ellipse(184, 146, 24, 30, -0.25, 0, Math.PI * 2);
    ctx.fill();

    if (!isFemale) {
      // Sculpted light designer stubble/beard contour for male characters
      const jawGrad = ctx.createLinearGradient(0, 158, 0, 248);
      jawGrad.addColorStop(0, 'rgba(26, 20, 18, 0)');
      jawGrad.addColorStop(0.45, 'rgba(26, 20, 18, 0.22)');
      jawGrad.addColorStop(1, 'rgba(20, 15, 14, 0.42)');
      ctx.fillStyle = jawGrad;
      ctx.beginPath();
      ctx.ellipse(128, 198, 62, 54, 0, 0, Math.PI);
      ctx.fill();
    }

    // Well-defined expressive eyebrows
    ctx.strokeStyle = '#1b130f';
    ctx.lineWidth = isFemale ? 4.2 : 5.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(76, 98);
    ctx.quadraticCurveTo(96, isFemale ? 89 : 92, 114, 97);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(142, 97);
    ctx.quadraticCurveTo(160, isFemale ? 89 : 92, 180, 98);
    ctx.stroke();

    // High-contrast clear eyes with iris highlight
    for (const ex of [95, 161]) {
      ctx.fillStyle = 'rgba(72, 40, 26, 0.34)';
      ctx.beginPath();
      ctx.ellipse(ex, 111, 16, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(ex, 114, 13.5, isFemale ? 7.2 : 6.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isFemale ? '#2d1c14' : '#3b2416';
      ctx.beginPath();
      ctx.arc(ex, 114, 5.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, 114, 2.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.6, 112, 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#160e0a';
      ctx.lineWidth = isFemale ? 2.8 : 2.2;
      ctx.beginPath();
      ctx.ellipse(ex, 113.2, 14, isFemale ? 7.4 : 6.4, 0, Math.PI * 1.06, Math.PI * 1.94);
      ctx.stroke();
    }

    // Nose bridge highlight & shadow
    ctx.fillStyle = 'rgba(255, 234, 215, 0.28)';
    ctx.beginPath();
    ctx.ellipse(128, 134, 4.5, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(110, 62, 40, 0.30)';
    ctx.beginPath();
    ctx.ellipse(122, 152, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(134, 152, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Clear lips
    ctx.fillStyle = isFemale ? '#b94858' : '#a15b50';
    ctx.beginPath();
    ctx.ellipse(128, 174, isFemale ? 15.5 : 17, isFemale ? 5.6 : 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isFemale ? 'rgba(105, 28, 42, 0.7)' : 'rgba(72, 34, 28, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(112, 173.8);
    ctx.quadraticCurveTo(128, 176.2, 144, 173.8);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedFaceTexMap.set(key, tex);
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
  upperBody.position.set(0, 0.92, 0);
  bodyPivot.add(upperBody);
  root.add(bodyPivot);

  const palette = SKIN_PALETTES[skinId] ?? SKIN_PALETTES.default;

  const torsoMat = new THREE.MeshStandardMaterial({
    color: palette.torso,
    roughness: 0.72,
    metalness: 0.14,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.015,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: palette.legs,
    roughness: 0.78,
    metalness: 0.1,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.015,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.62,
  });
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.65,
    metalness: 0.22,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.015,
  });
  const bagAccentMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    roughness: 0.4,
    metalness: 0.45,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x3f1d0b,
    roughness: 0.56,
    metalness: 0.3,
  });
  const beltBuckleMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.88,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: palette.helmet,
    roughness: 0.36,
    metalness: palette.metalness,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.01,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.66,
    metalness: 0.14,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.014,
  });
  const capBandMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.45,
    metalness: 0.35,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd2a17e,
    roughness: 0.62,
    metalness: 0.03,
  });
  const defaultFaceMat = new THREE.MeshStandardMaterial({
    map: getRealisticFaceTexture(false),
    color: 0xffffff,
    roughness: 0.54,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.78,
    metalness: 0.08,
  });
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.55,
    metalness: 0.04,
    transparent: true,
    opacity: 0.98,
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

  // 1 & 2. Contoured Athletic Legs (Lathed Thigh->Knee->Calf + Rounded Knee Pad + Sculpted Combat Boot grounded at y=0)
  const legProfile = [
    new THREE.Vector2(0.056, -0.78),
    new THREE.Vector2(0.068, -0.58),
    new THREE.Vector2(0.064, -0.44),
    new THREE.Vector2(0.072, -0.34),
    new THREE.Vector2(0.095, -0.14),
    new THREE.Vector2(0.1, 0),
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 14);
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.62, metalness: 0.25 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.1 });

  const buildBoot = () => {
    const g = new THREE.Group();
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.17, 12), bootMat);
    cuff.position.set(0, -0.78, 0);
    const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.11, 6, 10), bootMat);
    vamp.rotation.x = Math.PI / 2;
    vamp.scale.set(1.06, 1, 0.72);
    vamp.position.set(0, -0.86, 0.055);
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.078, 0.032, 12), soleMat);
    sole.scale.set(0.95, 1, 1.55);
    sole.position.set(0, -0.904, 0.045);
    g.add(cuff, vamp, sole);
    return g;
  };

  const kneePadGeo = new THREE.SphereGeometry(0.076, 12, 10);
  kneePadGeo.scale(0.95, 1.15, 0.55);

  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.125, 0.92, 0);
  leftLeg.castShadow = castShadow;
  const leftKnee = new THREE.Mesh(kneePadGeo, armorMat);
  leftKnee.position.set(0, -0.42, 0.052);
  leftLeg.add(leftKnee, buildBoot());

  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.125, 0.92, 0);
  rightLeg.castShadow = castShadow;
  const rightKnee = new THREE.Mesh(kneePadGeo, armorMat);
  rightKnee.position.set(0, -0.42, 0.052);
  rightLeg.add(rightKnee, buildBoot());

  // Sculpted Pelvis, Holster Thigh Straps & Tactical Duty Belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.178, 0.17, 14), legMat);
  pelvis.scale.set(1.16, 1, 0.68);
  pelvis.position.set(0, 0.92, 0);
  const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.178, 0.065, 14), beltMat);
  waistBelt.scale.set(1.18, 1, 0.72);
  waistBelt.position.set(0, 0.99, 0);
  const beltBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 8), beltBuckleMat);
  beltBuckle.rotation.x = Math.PI / 2;
  beltBuckle.position.set(0, 0.99, 0.128);
  const pouchL = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.05, 4, 8), armorMat);
  pouchL.position.set(-0.21, 0.96, 0.02);
  const pouchR = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.05, 4, 8), armorMat);
  pouchR.position.set(0.21, 0.96, 0.02);

  const dressSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.72,
    metalness: 0.14,
  });
  const dressSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.34, 0.72, 18, 1, true),
    dressSkirtMat
  );
  dressSkirt.material.side = THREE.DoubleSide;
  dressSkirt.position.set(0, 0.56, 0);
  dressSkirt.visible = false;

  bodyPivot.add(leftLeg, rightLeg, pelvis, waistBelt, beltBuckle, pouchL, pouchR, dressSkirt);

  // 3. Athletic V-Tapered Torso (LatheGeometry) + Contoured Plate Carrier + Scarf Collar + Pauldrons
  const torsoProfile = [
    new THREE.Vector2(0.155, 0.0),
    new THREE.Vector2(0.148, 0.15),
    new THREE.Vector2(0.185, 0.34),
    new THREE.Vector2(0.218, 0.51),
    new THREE.Vector2(0.175, 0.59),
    new THREE.Vector2(0.095, 0.63),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 16);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.scale.set(1.08, 1, 0.68);
  torso.position.set(0, 0.04, 0);
  torso.castShadow = castShadow;

  const vestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.178, 0.38, 14), armorMat);
  vestPlate.scale.set(1.12, 1, 0.76);
  vestPlate.position.set(0, 0.37, 0.005);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.042, 8, 16), beltMat);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.635, 0.01);

  const shoulderGeo = new THREE.SphereGeometry(0.095, 12, 10);
  shoulderGeo.scale(1.05, 0.92, 0.95);
  const shoulderL = new THREE.Mesh(shoulderGeo, armorMat);
  shoulderL.position.set(-0.255, 0.555, 0.0);
  const shoulderR = new THREE.Mesh(shoulderGeo, armorMat);
  shoulderR.position.set(0.255, 0.555, 0.0);

  // 4. Contoured Tactical Backpack (Lv.1 / Lv.2 / Lv.3)
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.36, -0.2);
  const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.2, 6, 12), bagMat);
  packBody.scale.set(1.15, 1, 0.72);
  packBody.castShadow = castShadow;
  const packFlap = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.06, 4, 10), bagAccentMat);
  packFlap.scale.set(1.18, 1, 0.76);
  packFlap.position.set(0, 0.13, -0.02);
  const packPocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.06, 4, 8), bagAccentMat);
  packPocket.position.set(0, -0.09, -0.095);
  backpack.add(packBody, packFlap, packPocket);

  // 5. Realistic Sculpted Human Head & Face (Zero Cube/Box Features!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.14, 12), skinMat);
  neck.position.set(0, 0.68, 0.005);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.132, 24, 18), skinMat);
  head.scale.set(0.86, 1.08, 0.96);
  head.position.set(0, 0.835, 0.01);
  head.castShadow = castShadow;

  // Tapered anatomically contoured jawline (smooth sphere, never a cube)
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), skinMat);
  jaw.scale.set(0.84, 0.92, 0.96);
  jaw.position.set(0, 0.755, 0.028);

  // Smooth curved facial texture surface mapped to FRONT (+Z) of head
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.1355, 22, 18, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.16, Math.PI * 0.68),
    defaultFaceMat
  );
  facePatch.scale.set(0.86, 1.08, 0.97);
  facePatch.position.set(0, 0.835, 0.015);
  // Rotate +PI/2 so Three.js sphere phi=0 (-X) faces +Z front!
  facePatch.rotation.y = Math.PI / 2;

  // Sculpted stylized tactical hair crown + front quiff
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.139, 16, 12), hairMat);
  hairBack.scale.set(0.89, 1.0, 0.96);
  hairBack.position.set(0, 0.868, -0.02);
  const hairTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.09, 6, 10), hairMat);
  hairTop.rotation.x = Math.PI / 2 - 0.25;
  hairTop.scale.set(1.18, 1, 0.8);
  hairTop.position.set(0, 0.946, 0.024);

  // Female Ponytail / Flowing Hair Back
  const hairPonytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.24, 6, 10), hairMat);
  hairPonytail.rotation.x = 0.28;
  hairPonytail.position.set(0, 0.77, -0.155);
  hairPonytail.visible = false;

  // Aviator / Tactical Sunglasses (matching Image 1 heroes)
  const shadesGroup = new THREE.Group();
  const shadesLensMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.12,
    metalness: 0.88,
  });
  const shadesFrameMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.9,
  });
  for (const sx of [-0.042, 0.042]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.012, 10), shadesLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.scale.set(1.18, 1, 0.82);
    lens.position.set(sx, 0.858, 0.132);
    shadesGroup.add(lens);
  }
  const shadesBridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.012), shadesFrameMat);
  shadesBridge.position.set(0, 0.862, 0.134);
  shadesGroup.add(shadesBridge);
  shadesGroup.visible = false;

  // Warrior Headband (for headband characters)
  const headbandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, metalness: 0.1 });
  const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.139, 0.036, 16), headbandMat);
  headband.scale.set(0.89, 1, 0.99);
  headband.position.set(0, 0.898, 0.008);
  headband.visible = false;

  // Smooth rounded anatomical ears
  const earGeo = new THREE.SphereGeometry(0.026, 8, 8);
  earGeo.scale(0.45, 1.2, 0.72);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.114, 0.825, 0.005);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.114, 0.825, 0.005);

  // Subtle sculpted nose ridge (integrated smoothly, not a rectangular stick)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 8), skinMat);
  nose.rotation.x = Math.PI * 0.14;
  nose.position.set(0, 0.818, 0.132);

  // Uploaded Selfie Real Face overlay (smooth circular curved disc on front of face)
  const facePlate = new THREE.Mesh(new THREE.CircleGeometry(0.092, 24), facePlateMat);
  facePlate.position.set(0, 0.825, 0.142);
  facePlate.visible = false;

  // Cyber-Warrior / Tactical Full-Face Panther Visor Mask (for kangra_obsidian)
  const visorGroup = new THREE.Group();
  const visorMask = new THREE.Mesh(
    new THREE.SphereGeometry(0.141, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.22, metalness: 0.85 })
  );
  visorMask.scale.set(0.89, 1.08, 0.99);
  visorMask.position.set(0, 0.835, 0.012);
  const visorEyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const visorEyeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.026, 4, 6), visorEyeMat);
  visorEyeL.rotation.z = Math.PI / 2 - 0.28;
  visorEyeL.position.set(-0.044, 0.855, 0.142);
  const visorEyeR = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.026, 4, 6), visorEyeMat);
  visorEyeR.rotation.z = Math.PI / 2 + 0.28;
  visorEyeR.position.set(0.044, 0.855, 0.142);
  visorGroup.add(visorMask, visorEyeL, visorEyeR);
  visorGroup.visible = false;

  // Contoured Tactical Ballistic Helmet (with Rim Trim + Front NVG Shroud) & Authentic Kullu Topi
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    helmetMat
  );
  helmet.scale.set(0.92, 1.02, 1.02);
  helmet.position.set(0, 0.868, 0.0);
  helmet.castShadow = castShadow;

  const helmetRim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.011, 8, 24), armorMat);
  helmetRim.rotation.x = Math.PI / 2;
  helmetRim.position.set(0, -0.014, 0);
  const nvgShroud = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.022), gunMetalMat);
  nvgShroud.position.set(0, 0.068, 0.148);
  nvgShroud.rotation.x = -0.32;
  const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.325, 0.018, 0.065), armorMat);
  sideRail.position.set(0, 0.02, 0.01);
  helmet.add(helmetRim, nvgShroud, sideRail);

  const capGroup = new THREE.Group();
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.142, 0.095, 16), capMat);
  capCrown.position.set(0, 0.942, 0.0);
  const capPatti = new THREE.Mesh(new THREE.CylinderGeometry(0.144, 0.146, 0.04, 16), capBandMat);
  capPatti.position.set(0, 0.916, 0.0);
  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.014, 14, 1, false, -0.75, 1.5), capMat);
  capBrim.position.set(0, 0.902, 0.045);
  capGroup.add(capCrown, capPatti, capBrim);

  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.1, 8), armorMat);
  hornL.position.set(-0.09, 1.01, -0.01);
  hornL.rotation.z = 0.25;
  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.1, 8), armorMat);
  hornR.position.set(0.09, 1.01, -0.01);
  hornR.rotation.z = -0.25;

  // 6. Anatomical Contoured Arms (LatheGeometry Deltoid->Bicep->Forearm + Elbow Pads + Wrist Cuffs + Tactical Gloves)
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.56, metalness: 0.26 });
  const upperArmProfile = [
    new THREE.Vector2(0.046, -0.14),
    new THREE.Vector2(0.056, -0.04),
    new THREE.Vector2(0.064, 0.06),
    new THREE.Vector2(0.066, 0.13),
  ];
  const forearmProfile = [
    new THREE.Vector2(0.036, -0.125),
    new THREE.Vector2(0.044, -0.04),
    new THREE.Vector2(0.053, 0.06),
    new THREE.Vector2(0.048, 0.12),
  ];
  const upperArmGeo = new THREE.LatheGeometry(upperArmProfile, 12);
  const forearmGeo = new THREE.LatheGeometry(forearmProfile, 12);
  const elbowPadGeo = new THREE.SphereGeometry(0.046, 8, 8);
  elbowPadGeo.scale(0.92, 1.15, 0.72);
  const cuffGeo = new THREE.CylinderGeometry(0.041, 0.039, 0.042, 10);
  const handGeo = new THREE.CapsuleGeometry(0.033, 0.044, 6, 10);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.26, 0.535, 0.01);
  const lUpper = new THREE.Mesh(upperArmGeo, torsoMat);
  lUpper.position.set(0.03, -0.1, 0.07);
  lUpper.rotation.set(-0.78, 0, 0.22);
  lUpper.castShadow = castShadow;
  const lElbow = new THREE.Mesh(elbowPadGeo, armorMat);
  lElbow.position.set(0.08, -0.19, 0.14);
  const lFore = new THREE.Mesh(forearmGeo, skinMat);
  lFore.position.set(0.16, -0.175, 0.24);
  lFore.rotation.set(-1.32, 0, 0.58);
  const lCuff = new THREE.Mesh(cuffGeo, armorMat);
  lCuff.rotation.x = Math.PI / 2;
  lCuff.position.set(0.245, -0.17, 0.34);
  const lGlove = new THREE.Mesh(handGeo, gloveMat);
  lGlove.rotation.x = Math.PI / 2;
  lGlove.scale.set(0.95, 1.1, 0.78);
  lGlove.position.set(0.28, -0.165, 0.38);
  leftArm.add(lUpper, lElbow, lFore, lCuff, lGlove);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.26, 0.535, 0.01);
  const rUpper = new THREE.Mesh(upperArmGeo, torsoMat);
  rUpper.position.set(-0.02, -0.11, 0.06);
  rUpper.rotation.set(-0.72, 0, -0.18);
  rUpper.castShadow = castShadow;
  const rElbow = new THREE.Mesh(elbowPadGeo, armorMat);
  rElbow.position.set(-0.045, -0.2, 0.12);
  const rFore = new THREE.Mesh(forearmGeo, skinMat);
  rFore.position.set(-0.065, -0.185, 0.19);
  rFore.rotation.set(-1.35, 0, -0.28);
  const rCuff = new THREE.Mesh(cuffGeo, armorMat);
  rCuff.rotation.x = Math.PI / 2;
  rCuff.position.set(-0.075, -0.182, 0.25);
  const rGlove = new THREE.Mesh(handGeo, gloveMat);
  rGlove.rotation.x = Math.PI / 2;
  rGlove.scale.set(0.95, 1.1, 0.78);
  rGlove.position.set(-0.08, -0.18, 0.28);
  rightArm.add(rUpper, rElbow, rFore, rCuff, rGlove);

  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.14, 0.375, 0.32);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.105, 0.45), gunBodyMat);
  const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.028, 0.42), gunMetalMat);
  upperRail.position.set(0, 0.062, 0.04);

  const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.135, 0.06), magMat);
  pistolGrip.position.set(0, -0.085, -0.13);
  pistolGrip.rotation.x = 0.28;

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.48, 10), gunMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.022, 0.44);

  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.085, 8), gunMetalMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, 0.022, 0.69);

  // Swappable Stocks
  const stockTactical = new THREE.Group();
  const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.23, 8), gunMetalMat);
  bufferTube.rotation.x = Math.PI / 2;
  bufferTube.position.set(0, 0.018, -0.33);
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.085), magMat);
  buttPad.position.set(0, -0.015, -0.44);
  stockTactical.add(bufferTube, buttPad);

  const stockWood = new THREE.Group();
  const woodStockBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.28), woodMat);
  woodStockBody.position.set(0, -0.025, -0.35);
  woodStockBody.rotation.x = 0.15;
  stockWood.add(woodStockBody);

  const stockSniper = new THREE.Group();
  const sniperFrame = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.105, 0.26), gunBodyMat);
  sniperFrame.position.set(0, -0.01, -0.34);
  const cheekRiser = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, 0.11), magMat);
  cheekRiser.position.set(0, 0.052, -0.33);
  stockSniper.add(sniperFrame, cheekRiser);

  // Handguards & LMG Shroud/Bipod
  const woodForearm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.25), woodMat);
  woodForearm.position.set(0, 0.01, 0.29);

  const shroudVent = new THREE.Group();
  const shroudBox = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.32), gunBodyMat);
  shroudBox.position.set(0, 0.018, 0.23);
  const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.15), gunMetalMat);
  carryHandle.position.set(0, 0.095, 0.06);
  shroudVent.add(shroudBox, carryHandle);

  const bipod = new THREE.Group();
  for (const bx of [-0.042, 0.042]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.19, 6), gunMetalMat);
    leg.position.set(bx, -0.075, 0.44);
    leg.rotation.z = bx > 0 ? -0.22 : 0.22;
    bipod.add(leg);
  }

  // Swappable Magazines
  const magStandard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.16, 0.075), magMat);
  magStandard.position.set(0, -0.095, 0.065);
  magStandard.rotation.x = 0.15;

  const magCurved = new THREE.Group();
  const mc1 = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.11, 0.07), woodMat);
  mc1.position.set(0, -0.075, 0.055);
  mc1.rotation.x = 0.22;
  const mc2 = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.11, 0.066), woodMat);
  mc2.position.set(0, -0.16, 0.1);
  mc2.rotation.x = 0.48;
  magCurved.add(mc1, mc2);

  const magStick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.046), magMat);
  magStick.position.set(0, -0.115, 0.055);
  magStick.rotation.x = 0.08;

  const magDrum = new THREE.Group();
  const drumBox = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.11, 12), gunBodyMat);
  drumBox.rotation.z = Math.PI / 2;
  drumBox.position.set(0.03, -0.085, 0.055);
  const brassBelt = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.065), brassBeltMat);
  brassBelt.position.set(0.05, -0.01, 0.055);
  magDrum.add(drumBox, brassBelt);

  const boltHandle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.02, 0.02), gunMetalMat);
  boltHandle.position.set(0.05, 0.028, -0.05);

  const scopeAttachment = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.19, 10),
    gunMetalMat
  );
  scopeAttachment.rotation.x = Math.PI / 2;
  scopeAttachment.position.set(0, 0.098, 0.01);
  scopeAttachment.visible = false;

  const sniperScope = new THREE.Group();
  const sTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.32, 10), gunMetalMat);
  sTube.rotation.x = Math.PI / 2;
  const sFront = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.075, 10), gunMetalMat);
  sFront.rotation.x = Math.PI / 2;
  sFront.position.z = 0.16;
  const sRear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.065, 10), gunMetalMat);
  sRear.rotation.x = Math.PI / 2;
  sRear.position.z = -0.15;
  sniperScope.add(sTube, sFront, sRear);
  sniperScope.position.set(0, 0.105, 0.02);

  // Sidearm Pistol (P92) & Pahadi Knife Meshes
  const pistolGroup = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.05, 0.22), gunBodyMat);
  pSlide.position.set(0, 0.028, 0.055);
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.18), gunMetalMat);
  pFrame.position.set(0, -0.01, 0.045);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.052), magMat);
  pGrip.position.set(0, -0.07, -0.02);
  pGrip.rotation.x = 0.24;
  pistolGroup.add(pSlide, pFrame, pGrip);
  pistolGroup.visible = false;

  const knifeGroup = new THREE.Group();
  const kHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.13, 8), magMat);
  kHandle.rotation.x = Math.PI / 2;
  kHandle.position.set(0, 0.0, 0.02);
  const kGuard = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.024, 0.022), brassBeltMat);
  kGuard.position.set(0, 0.0, 0.09);
  const kBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.042, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 })
  );
  kBlade.position.set(0, 0.005, 0.22);
  knifeGroup.add(kHandle, kGuard, kBlade);
  knifeGroup.visible = false;

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.022, 0.75);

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
    facePatch,
    hairBack,
    hairTop,
    hairPonytail,
    shadesGroup,
    headband,
    earL,
    earR,
    nose,
    facePlate,
    visorGroup,
    helmet,
    capGroup,
    hornL,
    hornR,
    leftArm,
    rightArm,
    gunGroup
  );

  // 8. 7-Cell Tactical Ram-Air Parafoil Parachute Wing (Realistic Skinable Airfoil + Stabilizer Fins + 8 Tensioned Risers)
  const parachute = new THREE.Group();
  parachute.position.set(0, 1.55, 0);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.62,
    metalness: 0.12,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.016,
    side: THREE.DoubleSide,
  });
  const canopyRimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.68,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });

  // Sculpted 7-cell arched airfoil wing preserving UV mapping across wingspan (x) & chord (z)
  const wingGeo = new THREE.PlaneGeometry(4.5, 2.05, 21, 5);
  wingGeo.rotateX(-Math.PI / 2);
  const wPos = wingGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const vx = wPos.getX(i);
    const vz = wPos.getZ(i);
    const nx = vx / 2.25;
    const nz = vz / 1.025;
    const archY = Math.cos(nx * Math.PI * 0.44) * 0.72;
    const cellPuff = Math.abs(Math.sin(((nx + 1) * 0.5) * 7 * Math.PI)) * 0.095;
    const chordCamber = (1 - nz * nz) * 0.16;
    wPos.setY(i, 2.05 + archY + cellPuff + chordCamber);
    // Slight wingtip sweep-back for aerodynamic ram-air silhouette
    wPos.setZ(i, vz - nx * nx * 0.24);
  }
  wingGeo.computeVertexNormals();
  const canopy = new THREE.Mesh(wingGeo, canopyMat);
  canopy.castShadow = castShadow;

  // Under-wing pressure intake vents & side stabilizer fins
  const intakeBar = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.14, 0.24), canopyRimMat);
  intakeBar.position.set(0, 2.45, 0.78);
  parachute.add(canopy, intakeBar);

  for (const sx of [-2.22, 2.22]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 1.72), canopyRimMat);
    fin.position.set(sx, 2.12, -0.22);
    fin.rotation.z = sx > 0 ? 0.22 : -0.22;
    parachute.add(fin);
  }

  // 8 Tensioned suspension cords connecting outer & inner wing cells to shoulder harness risers
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const riserPoints: Array<[number, number, number, number, number, number]> = [
    [-2.05, 2.2, 0.52, -0.22, 0.02, 0.05],
    [-2.05, 2.2, -0.78, -0.22, 0.02, -0.05],
    [-0.95, 2.66, 0.68, -0.18, 0.02, 0.05],
    [-0.95, 2.66, -0.72, -0.18, 0.02, -0.05],
    [0.95, 2.66, 0.68, 0.18, 0.02, 0.05],
    [0.95, 2.66, -0.72, 0.18, 0.02, -0.05],
    [2.05, 2.2, 0.52, 0.22, 0.02, 0.05],
    [2.05, 2.2, -0.78, 0.22, 0.02, -0.05],
  ];
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpDir = new THREE.Vector3();
  const baseCordGeo = new THREE.CylinderGeometry(0.009, 0.009, 1, 4);
  for (const [tx, ty, tz, bx, by, bz] of riserPoints) {
    tmpDir.set(tx - bx, ty - by, tz - bz);
    const len = tmpDir.length();
    const cord = new THREE.Mesh(baseCordGeo, cordMat);
    cord.scale.set(1, len, 1);
    cord.position.set((tx + bx) * 0.5, (ty + by) * 0.5, (tz + bz) * 0.5);
    cord.quaternion.setFromUnitVectors(upVec, tmpDir.normalize());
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

  let currentPeekLean = 0;

  const applyPose = () => {
    const leanAbs = Math.abs(currentPeekLean);
    if (isKnocked) {
      bodyPivot.rotation.set(1.16, 0, 0);
      bodyPivot.position.set(0, 0.44, -0.12);
      upperBody.rotation.set(0, 0, 0);
      upperBody.position.set(0, 0.92, 0);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
      gunGroup.visible = false;
      return;
    }
    gunGroup.visible = !isUnarmed;
    if (isUnarmed) {
      leftArm.rotation.set(0.42, 0, -0.12);
      rightArm.rotation.set(0.42, 0, 0.12);
    } else {
      leftArm.rotation.set(0, 0, 0);
      rightArm.rotation.set(0, 0, 0);
    }

    if (currentPosture === 'prone') {
      bodyPivot.rotation.set(Math.PI / 2 - 0.12, 0, -currentPeekLean * 0.08);
      bodyPivot.position.set(0, 0.30, -0.34);
      upperBody.rotation.set(-0.32, 0, -currentPeekLean * 0.18);
      upperBody.position.set(currentPeekLean * 0.035, 0.92, 0);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    } else if (currentPosture === 'crouch') {
      bodyPivot.rotation.set(0, 0, -currentPeekLean * 0.07);
      bodyPivot.position.set(0, -0.255 + leanAbs * 0.015, 0);
      upperBody.rotation.set(0.14, 0, -currentPeekLean * 0.25);
      upperBody.position.set(currentPeekLean * 0.045, 0.91 - leanAbs * 0.012, 0);
      leftLeg.scale.y = 0.68;
      rightLeg.scale.y = 0.68;
    } else {
      bodyPivot.rotation.set(0, 0, -currentPeekLean * 0.08);
      bodyPivot.position.set(0, 0.018 + leanAbs * 0.015, 0);
      upperBody.rotation.set(0, 0, -currentPeekLean * 0.26);
      upperBody.position.set(currentPeekLean * 0.048, 0.91 - leanAbs * 0.012, 0);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    }
  };

  const applyGearVisualsInternal = () => {
    vestPlate.visible = currentVestLevel > 0;
    if (currentVestLevel > 0) {
      const vs = 0.94 + currentVestLevel * 0.04;
      vestPlate.scale.set(vs * 1.12, 0.92 + currentVestLevel * 0.04, (0.88 + currentVestLevel * 0.06) * 0.76);
    }

    helmet.visible = currentHelmetLevel > 0;
    if (currentHelmetLevel > 0) {
      const hs = 0.96 + currentHelmetLevel * 0.035;
      helmet.scale.set(hs * 0.92, hs * 1.02, hs * 1.02);
    }
    capGroup.visible = currentHelmetLevel === 0 && showCapProminently;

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

    stockTactical.visible =
      isLongGun && (weaponId === 'm416lite' || weaponId === 'scarl' || isUmp || weaponId === 's12k');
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
    barrel.position.z = isSniper ? 0.56 : isUmp ? 0.32 : 0.44;
    muzzleBrake.position.z = isSniper ? 0.87 : 0.69;
    muzzlePoint.position.z = isKnife ? 0.34 : isPistol ? 0.24 : isSniper ? 0.92 : isUmp ? 0.5 : 0.74;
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
      beltMat.color.setHex(0x3f1d0b);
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
      eq.cap !== DEFAULT_EQUIPPED_SKINS.cap ||
      nextSkin === 'kullu_topi' ||
      nextCreature === 'kullu_shera' ||
      Boolean(creatureSpec.hasCap);
    capGroup.position.y = showCapProminently ? 0.035 : 0;
    if (eq.cap !== DEFAULT_EQUIPPED_SKINS.cap && capSkin) {
      capMat.color.setHex(capSkin.primaryHex);
      capBandMat.color.setHex(capSkin.accentHex);
      capMat.map = capSkin.id === 'cap_kullu_topi' || nextSkin === 'kullu_topi' ? textures.kulluWeave : null;
      capMat.needsUpdate = true;
    } else if (capSkin) {
      capMat.color.setHex(creatureSpec.hasCap ? creatureSpec.primaryHex : capSkin.primaryHex);
      capBandMat.color.setHex(creatureSpec.hasCap ? creatureSpec.accentHex : capSkin.accentHex);
      capMat.map = nextCreature === 'kullu_shera' || nextCreature === 'girl_pahadi_traditional' || nextSkin === 'kullu_topi' ? textures.kulluWeave : null;
      capMat.needsUpdate = true;
    }

    if (eq.gun !== DEFAULT_EQUIPPED_SKINS.gun && gunSkin) {
      activeGunTint = gunSkin.primaryHex;
      gunBodyMat.color.setHex(gunSkin.primaryHex);
      gunBodyMat.metalness = gunSkin.rarity === 'Conqueror' || gunSkin.rarity === 'Mythic' ? 0.85 : 0.58;
      gunBodyMat.emissive.setHex(gunSkin.accentHex);
      gunBodyMat.emissiveIntensity =
        gunSkin.rarity === 'Conqueror' ? 0.28 : gunSkin.rarity === 'Mythic' ? 0.22 : gunSkin.rarity === 'Epic' ? 0.14 : 0.05;
    } else {
      activeGunTint = null;
      gunBodyMat.emissive.setHex(0x000000);
      gunBodyMat.emissiveIntensity = 0;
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

    const isFemale = Boolean(creatureSpec.isFemale);
    const isDress = Boolean(creatureSpec.isDress);
    const isCyberMasked = !hasCustomFace && nextSkin === 'kangra_obsidian';

    skinMat.color.setHex(creatureSpec.skinToneHex);
    hairMat.color.setHex(creatureSpec.hairHex);
    defaultFaceMat.map = getRealisticFaceTexture(isFemale);
    defaultFaceMat.needsUpdate = true;

    torso.scale.set(isFemale ? 0.92 : 1.08, isFemale ? 0.96 : 1.0, isFemale ? 0.62 : 0.68);
    dressSkirt.visible = isDress;
    if (isDress) {
      dressSkirtMat.color.setHex(creatureSpec.primaryHex);
    }

    hairPonytail.visible = isFemale && !isCyberMasked;
    shadesGroup.visible = !hasCustomFace && !isCyberMasked && Boolean(creatureSpec.hasShades);
    headband.visible = !isCyberMasked && Boolean(creatureSpec.headbandHex);
    if (creatureSpec.headbandHex) {
      headbandMat.color.setHex(creatureSpec.headbandHex);
    }

    hornL.visible = isCyberMasked;
    hornR.visible = hornL.visible;
    visorGroup.visible = isCyberMasked;
    facePatch.visible = !hasCustomFace && !isCyberMasked;
    nose.visible = !hasCustomFace && !isCyberMasked;
    hairBack.visible = !isCyberMasked;
    hairTop.visible = !isCyberMasked;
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
        facePatch.visible = !visorGroup.visible;
        nose.visible = !visorGroup.visible;
        facePlateMat.map = null;
        facePlateMat.color.setHex(0xffffff);
        facePlateMat.needsUpdate = true;
        return;
      }
      loadFaceCanvasTexture(dataUrl)
        .then((tex) => {
          currentFaceTex?.dispose();
          currentFaceTex = tex;
          hasCustomFace = true;
          visorGroup.visible = false;
          facePatch.visible = false;
          nose.visible = false;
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
      if (Math.abs(currentPeekLean - lean) > 0.002) {
        currentPeekLean = lean;
        applyPose();
      }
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
      gunGroup.position.y = 0.375 + Math.abs(Math.sin(timeSec * 10)) * 0.02 * Math.min(1, speedNorm);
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

  // Ribbed 8-gore tactical cargo descent parachute with stabilizer skirt + 8 suspension cords
  const parachute = new THREE.Group();
  parachute.position.set(0, 1.9, 0);
  const cargoDomeGeo = new THREE.SphereGeometry(2.75, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
  const dPos = cargoDomeGeo.attributes.position;
  for (let i = 0; i < dPos.count; i++) {
    const vx = dPos.getX(i);
    const vy = dPos.getY(i);
    const vz = dPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const goreRib = 1 + Math.abs(Math.sin(ang * 4)) * 0.065;
    dPos.setX(i, vx * goreRib);
    dPos.setZ(i, vz * goreRib);
    dPos.setY(i, vy * 0.92);
  }
  cargoDomeGeo.computeVertexNormals();
  const redDome = new THREE.Mesh(
    cargoDomeGeo,
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.62,
      bumpMap: textures.tacticalFabricBump,
      bumpScale: 0.016,
      side: THREE.DoubleSide,
    })
  );
  redDome.position.y = 2.6;
  const blueRim = new THREE.Mesh(
    new THREE.CylinderGeometry(2.74, 2.86, 0.48, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.62,
      bumpMap: textures.tacticalFabricBump,
      bumpScale: 0.014,
      side: THREE.DoubleSide,
    })
  );
  blueRim.position.y = 2.38;
  parachute.add(redDome, blueRim);

  const cordMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const cargoCordGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 4);
  const upAxis = new THREE.Vector3(0, 1, 0);
  const cordVec = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tx = Math.cos(a) * 2.65;
    const ty = 2.18;
    const tz = Math.sin(a) * 2.65;
    const bx = Math.cos(a) * 0.72;
    const by = 0.05;
    const bz = Math.sin(a) * 0.72;
    cordVec.set(tx - bx, ty - by, tz - bz);
    const len = cordVec.length();
    const cord = new THREE.Mesh(cargoCordGeo, cordMat);
    cord.scale.set(1, len, 1);
    cord.position.set((tx + bx) * 0.5, (ty + by) * 0.5, (tz + bz) * 0.5);
    cord.quaternion.setFromUnitVectors(upAxis, cordVec.normalize());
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
// 3D C-130J SUPER HERCULES MILITARY AIRLIFT TRANSPORT (100-Player Drop Plane)
// =========================================================================
export function createCargoPlaneGroup(
  castShadow: boolean,
  textures?: ProceduralTextureSet
): {
  group: THREE.Group;
  propellers: THREE.Object3D[];
} {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: textures ? 0xffffff : 0x3b4552,
    map: textures?.aircraftHull ?? null,
    roughness: 0.44,
    metalness: 0.58,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    map: textures?.aircraftHull ?? null,
    roughness: 0.48,
    metalness: 0.52,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.78,
  });
  const radomeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.35,
    metalness: 0.45,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.4,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.92,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.14,
  });
  const rampGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.72,
  });

  // 1. Contoured Lathe Fuselage (+Z forward after X rotation): nose taper -> wide cargo cabin -> upswept beaver tail
  const hullProfile = [
    new THREE.Vector2(0.01, -9.2),
    new THREE.Vector2(0.85, -8.4),
    new THREE.Vector2(1.45, -6.2),
    new THREE.Vector2(2.02, -3.4),
    new THREE.Vector2(2.08, 4.2),
    new THREE.Vector2(1.88, 6.2),
    new THREE.Vector2(1.42, 7.6),
    new THREE.Vector2(0.75, 8.65),
    new THREE.Vector2(0.01, 9.25),
  ];
  const fuselageGeo = new THREE.LatheGeometry(hullProfile, 18);
  fuselageGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
  fuselage.scale.set(0.96, 1.04, 1);
  fuselage.castShadow = castShadow;

  // Nose Weather Radar Radome + Chin Sensor Pod
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 10), radomeMat);
  radome.scale.set(0.96, 0.95, 1.35);
  radome.position.set(0, -0.18, 8.65);

  // Armored Multi-Pane Cockpit Canopy + Frame Struts
  const cockpitGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.56, 1.05, 12, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
    glassMat
  );
  cockpitGlass.position.set(0, 0.98, 6.65);
  cockpitGlass.rotation.x = 0.34;
  const cockpitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.98), darkMetalMat);
  cockpitFrame.position.set(0, 1.02, 6.82);
  cockpitFrame.rotation.x = 0.34;

  // Main Landing Gear Sponson Fairings along lower fuselage sides
  for (const sx of [-1.92, 1.92]) {
    const sponson = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 4.6, 6, 10), darkMetalMat);
    sponson.rotation.x = Math.PI / 2;
    sponson.scale.set(0.72, 1, 0.88);
    sponson.position.set(sx, -1.05, -0.4);
    group.add(sponson);
  }

  // Swept Tapered High Airfoil Wings (ExtrudeGeometry)
  const buildWingSide = (side: -1 | 1) => {
    const wShape = new THREE.Shape();
    wShape.moveTo(0, 2.35);
    wShape.lineTo(side * 13.8, 0.55);
    wShape.lineTo(side * 14.1, -0.95);
    wShape.lineTo(0, -1.75);
    wShape.closePath();
    const geo = new THREE.ExtrudeGeometry(wShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, wingMat);
    mesh.position.set(0, 1.55, 0.85);
    mesh.castShadow = castShadow;
    return mesh;
  };

  // Swept Vertical Tailfin + Horizontal Stabilizers
  const finShape = new THREE.Shape();
  finShape.moveTo(-2.4, 0);
  finShape.lineTo(1.75, 0);
  finShape.lineTo(0.25, 4.85);
  finShape.lineTo(-1.35, 4.85);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  finGeo.rotateY(Math.PI / 2);
  const tailV = new THREE.Mesh(finGeo, hullMat);
  tailV.position.set(-0.14, 1.35, -7.1);
  tailV.castShadow = castShadow;

  const hStabShape = new THREE.Shape();
  hStabShape.moveTo(-5.2, -0.75);
  hStabShape.lineTo(5.2, -0.75);
  hStabShape.lineTo(3.8, 0.85);
  hStabShape.lineTo(-3.8, 0.85);
  hStabShape.closePath();
  const hStabGeo = new THREE.ExtrudeGeometry(hStabShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hStabGeo.rotateX(-Math.PI / 2);
  const tailH = new THREE.Mesh(hStabGeo, wingMat);
  tailH.position.set(0, 1.28, -7.35);

  // Open Hydraulic Rear Cargo Ramp + Warm Cargo Bay Light
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 3.2), darkMetalMat);
  ramp.position.set(0, -1.12, -7.9);
  ramp.rotation.x = -0.34;
  const bayLight = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.4), rampGlowMat);
  bayLight.position.set(0, -0.35, -6.5);

  group.add(
    fuselage,
    radome,
    cockpitGlass,
    cockpitFrame,
    buildWingSide(-1),
    buildWingSide(1),
    tailV,
    tailH,
    ramp,
    bayLight
  );

  // 4 Sculpted Wing Turboprops with Spinners & 4-Blade Feathered Propellers
  const propellers: THREE.Object3D[] = [];
  for (const ex of [-8.4, -4.35, 4.35, 8.4]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 2.85, 12), darkMetalMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 1.48, 1.85);

    const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 1.45), hullMat);
    intakeScoop.position.set(ex, 1.12, 2.05);

    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 10), stripeMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.set(ex, 1.48, 3.5);
    group.add(nacelle, intakeScoop, spinner);

    const bladeHub = new THREE.Group();
    bladeHub.position.set(ex, 1.48, 3.35);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.17, 0.06), darkMetalMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 2.85, 0.06), darkMetalMat);
    const tip1 = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.14, 0.04), stripeMat);
    const tip2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.92, 0.04), stripeMat);
    bladeHub.add(blade1, blade2, tip1, tip2);
    group.add(bladeHub);
    propellers.push(bladeHub);
  }

  // Wingtip navigation beacons + anti-collision tail strobe
  const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  redLight.position.set(-13.85, 1.72, 0.65);
  const greenLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  greenLight.position.set(13.85, 1.72, 0.65);
  const tailBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  tailBeacon.position.set(0, 6.25, -7.9);
  group.add(redLight, greenLight, tailBeacon);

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

const cachedLeopardFurMap = new Map<string, THREE.CanvasTexture>();
function getSnowLeopardFurTexture(variantId: string, bodyHex: number): THREE.CanvasTexture {
  const key = `${variantId}_${bodyHex.toString(16)}`;
  const cached = cachedLeopardFurMap.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseColor = new THREE.Color(bodyHex);
    const brightCss = `#${baseColor.clone().lerp(new THREE.Color(0xffffff), 0.12).getHexString()}`;
    const midCss = `#${baseColor.clone().lerp(new THREE.Color(0x94a3b8), 0.24).getHexString()}`;
    ctx.fillStyle = brightCss;
    ctx.fillRect(0, 0, 256, 256);

    // Soft fur gradient shading
    const furGrad = ctx.createLinearGradient(0, 0, 0, 256);
    furGrad.addColorStop(0, midCss);
    furGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
    furGrad.addColorStop(1, midCss);
    ctx.fillStyle = furGrad;
    ctx.fillRect(0, 0, 256, 256);

    // Authentic snow-leopard rosettes & spots
    const darkRing = bodyHex === 0x1e293b ? 'rgba(148, 163, 184, 0.55)' : 'rgba(51, 65, 85, 0.72)';
    const innerSpot = bodyHex === 0x1e293b ? 'rgba(94, 109, 133, 0.38)' : 'rgba(100, 116, 139, 0.35)';
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 59 + 19) % 236) + 10;
      const ry = ((i * 83 + 29) % 236) + 10;
      const rad = 7 + (i % 5) * 2.2;
      ctx.fillStyle = innerSpot;
      ctx.beginPath();
      ctx.arc(rx, ry, rad * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = darkRing;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0.2, Math.PI * 1.65);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  cachedLeopardFurMap.set(key, tex);
  return tex;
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
    color: petId === 'snow_leopard' ? 0xdbe2ea : initialVar.bodyHex,
    map: petId === 'snow_leopard' ? getSnowLeopardFurTexture(initialVar.id, initialVar.bodyHex) : null,
    roughness: 0.78,
    metalness: 0.04,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.85,
    metalness: 0.02,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: initialVar.scarfHex,
    roughness: 0.58,
    metalness: 0.14,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: initialVar.accentHex,
    roughness: 0.35,
    metalness: 0.55,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x7c3f18,
    roughness: 0.65,
    metalness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.28,
    metalness: 0.85,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.2,
  });
  const nosePinkMat = new THREE.MeshStandardMaterial({
    color: 0x3f2e32,
    roughness: 0.45,
    metalness: 0.1,
  });
  const eyeBlueMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.2,
  });
  const eyeCatchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  if (petId === 'snow_leopard') {
    // Sculpted anatomical Snow Leopard Cub torso + chest + haunches (zero cubes!)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.28, 8, 14), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(1.06, 1.0, 0.95);
    torso.position.set(0, 0.29, 0.0);
    torso.castShadow = castShadow;

    const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), bellyMat);
    chestFluff.scale.set(0.95, 1.05, 0.88);
    chestFluff.position.set(0, 0.3, 0.16);

    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), bodyMat);
    rump.scale.set(1.02, 0.96, 1.08);
    rump.position.set(0, 0.29, -0.14);

    // Sculpted Cub Head + Cheek Fluff + Rounded Muzzle + Nose + Big Expressive Blue Eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 16), bodyMat);
    head.scale.set(1.08, 0.98, 1.02);
    head.position.set(0, 0.51, 0.25);
    head.castShadow = castShadow;

    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), bellyMat);
    cheekL.position.set(-0.14, 0.46, 0.29);
    const cheekR = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), bellyMat);
    cheekR.position.set(0.14, 0.46, 0.29);

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), bellyMat);
    muzzle.scale.set(1.14, 0.86, 1.06);
    muzzle.position.set(0, 0.455, 0.415);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), nosePinkMat);
    nose.scale.set(1.25, 0.85, 0.8);
    nose.position.set(0, 0.48, 0.495);

    for (const sx of [-1, 1]) {
      const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), bodyMat);
      earOuter.scale.set(0.95, 1.12, 0.55);
      earOuter.position.set(sx * 0.145, 0.675, 0.22);
      earOuter.rotation.z = sx * -0.35;
      const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), darkMat);
      earInner.scale.set(0.9, 1.05, 0.35);
      earInner.position.set(sx * 0.148, 0.67, 0.245);
      earInner.rotation.z = sx * -0.35;

      const eyeRing = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), darkMat);
      eyeRing.scale.set(1.08, 1.05, 0.55);
      eyeRing.position.set(sx * 0.082, 0.535, 0.418);

      const eyeIris = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), eyeBlueMat);
      eyeIris.scale.set(1.0, 1.0, 0.65);
      eyeIris.position.set(sx * 0.082, 0.535, 0.428);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), darkMat);
      pupil.position.set(sx * 0.082, 0.535, 0.448);

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), eyeCatchMat);
      catchlight.position.set(sx * 0.072, 0.548, 0.456);

      pivot.add(earOuter, earInner, eyeRing, eyeIris, pupil, catchlight);
    }

    // Blue Expedition Bandana Scarf with White Mountain Trim
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.046, 10, 20), scarfMat);
    scarfCollar.rotation.x = Math.PI / 2 + 0.18;
    scarfCollar.position.set(0, 0.395, 0.21);
    const scarfBib = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), scarfMat);
    scarfBib.rotation.x = Math.PI - 0.28;
    scarfBib.rotation.y = Math.PI / 4;
    scarfBib.scale.set(1.1, 1, 0.42);
    scarfBib.position.set(0, 0.33, 0.34);
    const scarfStripe = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.11, 4), bellyMat);
    scarfStripe.rotation.x = Math.PI - 0.28;
    scarfStripe.rotation.y = Math.PI / 4;
    scarfStripe.scale.set(1.05, 1, 0.44);
    scarfStripe.position.set(0, 0.305, 0.352);

    // Sculpted Leather Mini Expedition Backpack + Gold Buckle Clasps
    const miniPack = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.12, 8, 12), packMat);
    miniPack.scale.set(1.12, 0.92, 0.78);
    miniPack.position.set(0, 0.43, -0.02);
    const packFlap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 12, 10), packMat);
    packFlap.scale.set(1.14, 0.52, 0.84);
    packFlap.position.set(0, 0.49, -0.02);
    const packClasp = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.025, 10), goldMat);
    packClasp.rotation.x = Math.PI / 2;
    packClasp.position.set(0, 0.46, -0.105);
    const packAccent = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.012, 6, 16), accentMat);
    packAccent.rotation.x = Math.PI / 2;
    packAccent.position.set(0, 0.43, -0.02);

    // 4 Sculpted Cub Legs + Rounded Paws
    const legGeo = new THREE.CapsuleGeometry(0.052, 0.13, 6, 10);
    legGeo.translate(0, -0.095, 0);
    const pawGeo = new THREE.SphereGeometry(0.056, 10, 8);
    pawGeo.scale(1.05, 0.68, 1.25);
    const legs: THREE.Mesh[] = [];
    for (const [lx, lz] of [
      [-0.12, 0.155],
      [0.12, 0.155],
      [-0.125, -0.165],
      [0.125, -0.165],
    ]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 0.21, lz);
      leg.castShadow = castShadow;
      const paw = new THREE.Mesh(pawGeo, bellyMat);
      paw.position.set(0, -0.175, 0.018);
      leg.add(paw);
      pivot.add(leg);
      legs.push(leg);
    }

    // Fluffy Curved Snow Leopard Tail
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.34, 6, 10), bodyMat);
    tail.rotation.x = -0.92;
    tail.position.set(0, 0.33, -0.35);

    pivot.add(
      torso,
      chestFluff,
      rump,
      head,
      cheekL,
      cheekR,
      muzzle,
      nose,
      scarfCollar,
      scarfBib,
      scarfStripe,
      miniPack,
      packFlap,
      packClasp,
      packAccent,
      tail
    );

    return {
      petId,
      root,
      setVariant: (nextVar) => {
        const v = spec.variants.find((item) => item.id === nextVar) ?? spec.variants[0];
        bodyMat.map = getSnowLeopardFurTexture(v.id, v.bodyHex);
        bodyMat.color.setHex(v.id === 'snow' ? 0xdbe2ea : v.bodyHex);
        bodyMat.needsUpdate = true;
        scarfMat.color.setHex(v.scarfHex);
        accentMat.color.setHex(v.accentHex);
      },
      animate: (timeSec, anim, speedNorm = 0) => {
        if (anim === 'sleep') {
          pivot.position.y = 0.02 + Math.sin(timeSec * 2.1) * 0.01;
          pivot.rotation.z = 0.18;
          head.position.y = 0.38;
          for (const leg of legs) leg.rotation.x = 1.1;
          tail.rotation.y = Math.sin(timeSec * 1.4) * 0.12;
          return;
        }
        pivot.rotation.z = 0;
        head.position.y = 0.51 + Math.sin(timeSec * 3) * 0.014;
        if (anim === 'jump') {
          pivot.position.y = 0.015 + Math.abs(Math.sin(timeSec * 5.2)) * 0.34;
          pivot.rotation.x = -Math.sin(timeSec * 5.2) * 0.16;
        } else if (anim === 'run' || speedNorm > 0.15) {
          const r = Math.max(0.4, speedNorm);
          pivot.position.y = 0.015 + Math.abs(Math.sin(timeSec * 11)) * 0.08 * r;
          pivot.rotation.x = 0;
          legs[0].rotation.x = Math.sin(timeSec * 11) * 0.65 * r;
          legs[1].rotation.x = -Math.sin(timeSec * 11) * 0.65 * r;
          legs[2].rotation.x = -Math.sin(timeSec * 11) * 0.65 * r;
          legs[3].rotation.x = Math.sin(timeSec * 11) * 0.65 * r;
        } else {
          pivot.position.y = 0.018 + Math.sin(timeSec * 2.5) * 0.012;
          pivot.rotation.x = 0;
          for (const leg of legs) leg.rotation.x = 0;
        }
        tail.rotation.y = Math.sin(timeSec * 4.5) * 0.35;
      },
    };
  }

  // Himalayan Parrot (3D Sculpted)
  const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.24, 8, 14), bodyMat);
  pBody.position.set(0, 0.34, 0);
  pBody.rotation.x = 0.15;
  pBody.castShadow = castShadow;

  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), bodyMat);
  pHead.position.set(0, 0.61, 0.05);
  pHead.castShadow = castShadow;

  const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.15, 10), darkMat);
  beakUpper.rotation.x = Math.PI / 2 + 0.32;
  beakUpper.position.set(0, 0.585, 0.22);

  // Aviator Goggles + Bandana Scarf + Sculpted Mini Backpack
  const goggleBand = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.018, 8, 20), packMat);
  goggleBand.rotation.x = Math.PI / 2;
  goggleBand.position.set(0, 0.675, 0.04);
  for (const gx of [-0.062, 0.062]) {
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.036, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.82 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 0.685, 0.175);
    pivot.add(lens);
  }

  const pScarf = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.038, 8, 18), scarfMat);
  pScarf.rotation.x = Math.PI / 2 + 0.15;
  pScarf.position.set(0, 0.49, 0.04);
  const pPack = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.1, 6, 10), packMat);
  pPack.scale.set(1.05, 1.0, 0.72);
  pPack.position.set(0, 0.37, -0.135);

  // Sculpted Feathered Wings
  const wingGeo = new THREE.SphereGeometry(0.18, 12, 10);
  wingGeo.scale(1.15, 0.24, 0.62);
  const tipGeo = new THREE.SphereGeometry(0.11, 10, 8);
  tipGeo.scale(1.1, 0.2, 0.55);

  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.14, 0.44, 0.0);
  const lwMain = new THREE.Mesh(wingGeo, accentMat);
  lwMain.position.set(-0.17, 0, 0);
  const lwTip = new THREE.Mesh(tipGeo, scarfMat);
  lwTip.position.set(-0.32, 0, -0.02);
  leftWingPivot.add(lwMain, lwTip);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.14, 0.44, 0.0);
  const rwMain = new THREE.Mesh(wingGeo, accentMat);
  rwMain.position.set(0.17, 0, 0);
  const rwTip = new THREE.Mesh(tipGeo, scarfMat);
  rwTip.position.set(0.32, 0, -0.02);
  rightWingPivot.add(rwMain, rwTip);

  // Tail Feathers & Feet
  const pTail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.38, 8), scarfMat);
  pTail.rotation.x = -Math.PI * 0.72;
  pTail.position.set(0, 0.12, -0.18);

  const footGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.14, 8);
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
        pivot.position.y = 0.015 + Math.abs(Math.sin(timeSec * 6)) * 0.1;
        pivot.rotation.z = Math.sin(timeSec * 6) * 0.18;
        leftWingPivot.rotation.z = flap;
        rightWingPivot.rotation.z = -flap;
      } else if (anim === 'love') {
        pivot.position.y = 0.03 + Math.sin(timeSec * 4) * 0.025;
        pivot.rotation.z = Math.sin(timeSec * 3) * 0.1;
        leftWingPivot.rotation.z = 0.9;
        rightWingPivot.rotation.z = -0.9;
      } else {
        pivot.position.y = 0.02 + Math.sin(timeSec * 3) * 0.015;
        pivot.rotation.z = 0;
        leftWingPivot.rotation.z = 1.15;
        rightWingPivot.rotation.z = -1.15;
      }
    },
  };
}
