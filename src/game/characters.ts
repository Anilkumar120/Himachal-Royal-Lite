import * as THREE from 'three';
import {
  ALL_SKIN_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_EQUIPPED_ATTACHMENTS,
  DEFAULT_EQUIPPED_SKINS,
  DEFAULT_VEHICLE_SKIN,
  normalizeEquippedSkins,
  PET_CATALOG,
  WEAPON_SPECS,
  XSUIT_CATALOG,
  type CreatureId,
  type EmoteId,
  type EquippedAttachments,
  type EquippedSkins,
  type PetId,
  type PetVariantId,
  type PlayerPosture,
  type VehicleKind,
  type WeaponId,
} from '../shared/types.ts';
import { loadFaceCanvasTexture, type ProceduralTextureSet } from './textures.ts';
import {
  CANON_FACE,
  getArchetypeFaceKey,
  getArchetypeFacePbrMaps,
  getBuzzCutCapTexture,
  getNeutralPoreSkinTexture,
  isBuzzCutArchetype,
  preloadArchetypeFaces,
  type FaceArchetypeKey,
} from './faceTextures.ts';
import { createDetailedVehicleRig, type VehicleRig } from './vehicles.ts';
import {
  buildConicalRoninHat,
  buildXSuitBodyArmor,
  getXSuitPalette,
  type XSuitBodyArmorRig,
} from './xsuitVfx.ts';

export type { VehicleRig };

export interface CharacterRig {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  gunGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  parachute: THREE.Group;
  setAppearance: (skinId: string, creatureId: CreatureId, equippedSkins?: Partial<EquippedSkins>) => void;
  setWeaponVisual: (weaponId: WeaponId, attachments?: Partial<EquippedAttachments>) => void;
  setUnarmed: (unarmed: boolean) => void;
  setFacePhoto: (dataUrl?: string) => void;
  setParachuteOpen: (open: boolean) => void;
  setSkydivingState: (freefalling: boolean, parachuting: boolean) => void;
  setSwimming: (swimming: boolean) => void;
  setSeated: (seated: boolean) => void;
  setPeekLean: (lean: number) => void;
  setPosture: (posture: PlayerPosture) => void;
  setKnockState: (knocked: boolean) => void;
  setDeadState?: (dead: boolean, progress?: number) => void;
  setGearVisual: (bagLevel: number, hasScope: boolean) => void;
  setGearLevels: (vestLevel: number, helmetLevel: number, bagLevel: number, hasScope: boolean) => void;
  setTeamMarker: (isTeammate: boolean, isKnocked: boolean, squadNumber?: number) => void;
  setLobbyPose: (active: boolean) => void;
  setJumpState?: (airborne: boolean, landingImpact?: number, landingFlip?: number) => void;
  setSkydivingMotion?: (diveFactor: number, steerBank: number, chuteOpenProg: number) => void;
  setEmote?: (emote: EmoteId | null, phaseSec?: number) => void;
  setXSuitLevel?: (level: number) => void;
  setProceduralBodyVisible?: (visible: boolean) => void;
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

const SQUAD_BADGE_COLORS = ['#fbbf24', '#38bdf8', '#34d399', '#c084fc'] as const;
const SQUAD_BADGE_TEX_CACHE = new Map<string, THREE.CanvasTexture>();
const GUN_SKIN_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

function getCustomGunSkinTexture(kind: 'glacier' | 'arcane' | 'verdant'): THREE.CanvasTexture {
  const cached = GUN_SKIN_TEX_CACHE.get(kind);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    if (kind === 'glacier') {
      // Frosted metallic Glacier M416 finish: deep slate-steel -> crystalline silver-ice -> sharp glacial fissures
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0.0, '#1f3247');
      g.addColorStop(0.28, '#4d7aa3');
      g.addColorStop(0.55, '#b9e4fc');
      g.addColorStop(0.78, '#6298c4');
      g.addColorStop(1.0, '#22384f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      // Brushed metal horizontal grain
      for (let y = 0; y < 256; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(8,20,34,0.06)';
        ctx.fillRect(0, y, 512, 1);
      }
      // Sharp crystalline frosted facets
      for (let i = 0; i < 36; i++) {
        const x = (i * 89) % 512;
        const y = (i * 53) % 256;
        const w = 28 + (i % 5) * 18;
        const h = 14 + (i % 4) * 12;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(232,248,255,0.34)' : i % 3 === 1 ? 'rgba(56,189,248,0.22)' : 'rgba(15,35,58,0.28)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y - h * 0.4);
        ctx.lineTo(x + w * 0.72, y + h);
        ctx.lineTo(x - w * 0.25, y + h * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      // Crisp fractured ice veins
      ctx.strokeStyle = 'rgba(10,24,42,0.72)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        let cx = (i * 67 + 12) % 512;
        let cy = (i * 41 + 8) % 256;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) {
          cx += 18 + ((i + s) % 3) * 14;
          cy += ((i * 7 + s * 13) % 2 === 0 ? 1 : -1) * (10 + (s % 2) * 12);
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      // Glowing cyan frost highlight lines
      ctx.strokeStyle = 'rgba(186,238,255,0.82)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) {
        const sx = (i * 97 + 20) % 512;
        const sy = (i * 61 + 15) % 256;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 34, sy - 14);
        ctx.lineTo(sx + 58, sy + 6);
        ctx.stroke();
      }
    } else if (kind === 'arcane') {
      // Obsidian & antique-gold etched royal receiver
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0.0, '#141720');
      g.addColorStop(0.5, '#1e2433');
      g.addColorStop(1.0, '#11141c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#d4a23e';
      ctx.lineWidth = 3;
      for (let x = 24; x < 512; x += 64) {
        ctx.strokeRect(x, 22, 42, 212);
        ctx.beginPath();
        ctx.moveTo(x + 21, 34);
        ctx.lineTo(x + 36, 128);
        ctx.lineTo(x + 21, 222);
        ctx.lineTo(x + 6, 128);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(245,197,66,0.28)';
      ctx.fillRect(0, 118, 512, 20);
    } else {
      // Verdant jade, ivory-silver & champagne gold filigree
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0.0, '#143828');
      g.addColorStop(0.48, '#286649');
      g.addColorStop(0.75, '#dceee4');
      g.addColorStop(1.0, '#173d2c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#e0bd62';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 16; i++) {
        const x = i * 36;
        ctx.beginPath();
        ctx.moveTo(x, 256);
        ctx.quadraticCurveTo(x + 26, 128, x + 8, 0);
        ctx.stroke();
      }
    }
    // Shared subtle machined panel seam lines & rivets
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.beginPath();
    ctx.moveTo(0, 88);
    ctx.lineTo(512, 88);
    ctx.moveTo(0, 172);
    ctx.lineTo(512, 172);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.userData.shared = true;
  GUN_SKIN_TEX_CACHE.set(kind, tex);
  return tex;
}

interface SharedGearPbrMaps {
  glacierBump: THREE.CanvasTexture;
  glacierRough: THREE.CanvasTexture;
  molleMap: THREE.CanvasTexture;
  molleBump: THREE.CanvasTexture;
  strapMap: THREE.CanvasTexture;
}

let cachedGearPbrMaps: SharedGearPbrMaps | null = null;

function getSharedGearPbrMaps(): SharedGearPbrMaps {
  if (cachedGearPbrMaps) return cachedGearPbrMaps;

  // 1. High-detail crystalline ice facet bump & roughness maps for Glacier M416
  const gSize = 512;
  const gbCanvas = document.createElement('canvas');
  gbCanvas.width = gSize;
  gbCanvas.height = gSize;
  const gbCtx = gbCanvas.getContext('2d');
  const grCanvas = document.createElement('canvas');
  grCanvas.width = gSize;
  grCanvas.height = gSize;
  const grCtx = grCanvas.getContext('2d');
  if (gbCtx && grCtx) {
    gbCtx.fillStyle = '#808080';
    gbCtx.fillRect(0, 0, gSize, gSize);
    grCtx.fillStyle = '#282828';
    grCtx.fillRect(0, 0, gSize, gSize);
    for (let i = 0; i < 64; i++) {
      const x = (i * 79) % gSize;
      const y = (i * 53) % gSize;
      const w = 26 + (i % 6) * 18;
      const h = 18 + (i % 5) * 14;
      const bVal = 95 + (i * 37) % 135;
      const rVal = 18 + (i * 19) % 72;
      gbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      grCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      for (const ctx of [gbCtx, grCtx]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y - h * 0.35);
        ctx.lineTo(x + w * 0.78, y + h);
        ctx.lineTo(x - w * 0.18, y + h * 0.55);
        ctx.closePath();
        ctx.fill();
      }
    }
    gbCtx.strokeStyle = '#141414';
    gbCtx.lineWidth = 2.4;
    grCtx.strokeStyle = '#b8b8b8';
    grCtx.lineWidth = 2.8;
    for (let i = 0; i < 24; i++) {
      let cx = (i * 61 + 14) % gSize;
      let cy = (i * 43 + 10) % gSize;
      gbCtx.beginPath();
      grCtx.beginPath();
      gbCtx.moveTo(cx, cy);
      grCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += 18 + ((i + s) % 3) * 16;
        cy += (((i * 7 + s * 11) % 2 === 0) ? 1 : -1) * (10 + (s % 2) * 14);
        gbCtx.lineTo(cx, cy);
        grCtx.lineTo(cx, cy);
      }
      gbCtx.stroke();
      grCtx.stroke();
    }
  }
  const glacierBump = new THREE.CanvasTexture(gbCanvas);
  glacierBump.wrapS = THREE.RepeatWrapping;
  glacierBump.wrapT = THREE.RepeatWrapping;
  glacierBump.colorSpace = THREE.NoColorSpace;
  glacierBump.userData.shared = true;

  const glacierRough = new THREE.CanvasTexture(grCanvas);
  glacierRough.wrapS = THREE.RepeatWrapping;
  glacierRough.wrapT = THREE.RepeatWrapping;
  glacierRough.colorSpace = THREE.NoColorSpace;
  glacierRough.userData.shared = true;

  // 2. Tactical Ripstop Nylon + MOLLE Webbing maps for Backpack
  const mSize = 256;
  const mCanvas = document.createElement('canvas');
  mCanvas.width = mSize;
  mCanvas.height = mSize;
  const mCtx = mCanvas.getContext('2d');
  const mbCanvas = document.createElement('canvas');
  mbCanvas.width = mSize;
  mbCanvas.height = mSize;
  const mbCtx = mbCanvas.getContext('2d');
  if (mCtx && mbCtx) {
    mCtx.fillStyle = '#c8ced6';
    mCtx.fillRect(0, 0, mSize, mSize);
    mbCtx.fillStyle = '#707070';
    mbCtx.fillRect(0, 0, mSize, mSize);
    // Fine ripstop crosshatch
    mCtx.strokeStyle = 'rgba(0,0,0,0.08)';
    mCtx.lineWidth = 1;
    mbCtx.strokeStyle = '#585858';
    mbCtx.lineWidth = 1;
    for (let i = 0; i < mSize; i += 8) {
      mCtx.beginPath(); mCtx.moveTo(i, 0); mCtx.lineTo(i, mSize); mCtx.stroke();
      mCtx.beginPath(); mCtx.moveTo(0, i); mCtx.lineTo(mSize, i); mCtx.stroke();
      mbCtx.beginPath(); mbCtx.moveTo(i, 0); mbCtx.lineTo(i, mSize); mbCtx.stroke();
      mbCtx.beginPath(); mbCtx.moveTo(0, i); mbCtx.lineTo(mSize, i); mbCtx.stroke();
    }
    // Horizontal MOLLE webbing rows & bar-tack stitching
    for (let y = 40; y < mSize; y += 38) {
      mCtx.fillStyle = 'rgba(15,23,42,0.22)';
      mCtx.fillRect(10, y, mSize - 20, 14);
      mbCtx.fillStyle = '#b4b4b4';
      mbCtx.fillRect(10, y, mSize - 20, 14);
      mCtx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let x = 22; x < mSize - 20; x += 36) {
        mCtx.fillRect(x, y + 2, 2, 10);
        mbCtx.fillStyle = '#d8d8d8';
        mbCtx.fillRect(x, y + 1, 3, 12);
        mbCtx.fillStyle = '#b4b4b4';
      }
    }
  }
  const molleMap = new THREE.CanvasTexture(mCanvas);
  molleMap.colorSpace = THREE.SRGBColorSpace;
  molleMap.wrapS = THREE.RepeatWrapping;
  molleMap.wrapT = THREE.RepeatWrapping;
  molleMap.userData.shared = true;

  const molleBump = new THREE.CanvasTexture(mbCanvas);
  molleBump.colorSpace = THREE.NoColorSpace;
  molleBump.wrapS = THREE.RepeatWrapping;
  molleBump.wrapT = THREE.RepeatWrapping;
  molleBump.userData.shared = true;

  // 3. Stitched armored shoulder strap band texture
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 128;
  sCanvas.height = 256;
  const sCtx = sCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#e2e8f0';
    sCtx.fillRect(0, 0, 128, 256);
    sCtx.fillStyle = 'rgba(0,0,0,0.28)';
    sCtx.fillRect(10, 0, 10, 256);
    sCtx.fillRect(108, 0, 10, 256);
    // Gold/metallic dashed edge stitching & MOLLE keeper loops
    sCtx.fillStyle = 'rgba(245,200,107,0.85)';
    for (let y = 8; y < 256; y += 16) {
      sCtx.fillRect(24, y, 5, 8);
      sCtx.fillRect(99, y, 5, 8);
    }
    sCtx.fillStyle = 'rgba(15,23,42,0.22)';
    for (let y = 24; y < 256; y += 44) {
      sCtx.fillRect(26, y, 76, 10);
    }
  }
  const strapMap = new THREE.CanvasTexture(sCanvas);
  strapMap.colorSpace = THREE.SRGBColorSpace;
  strapMap.wrapS = THREE.ClampToEdgeWrapping;
  strapMap.wrapT = THREE.RepeatWrapping;
  strapMap.userData.shared = true;

  cachedGearPbrMaps = { glacierBump, glacierRough, molleMap, molleBump, strapMap };
  return cachedGearPbrMaps;
}

// Zero-GC scratch objects for analytical 2-bone arm IK (bones oriented along local -Y)
const _ikToT = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikElbow = new THREE.Vector3();
const _ikUpper = new THREE.Vector3();
const _ikLower = new THREE.Vector3();
const _ikX = new THREE.Vector3();
const _ikY = new THREE.Vector3();
const _ikZ = new THREE.Vector3();
const _ikMat = new THREE.Matrix4();
const _ikTargetLocal = new THREE.Vector3();

function solveTwoBoneArmIK(
  shoulder: THREE.Object3D,
  elbow: THREE.Object3D,
  targetInParent: THREE.Vector3,
  poleX: number,
  poleY: number,
  poleZ: number,
  l1 = 0.242,
  l2 = 0.258,
): void {
  _ikToT.subVectors(targetInParent, shoulder.position);
  const rawLen = _ikToT.length();
  if (rawLen < 1e-4) return;
  const maxReach = l1 + l2 - 0.005;
  const minReach = Math.abs(l1 - l2) + 0.025;
  const d = THREE.MathUtils.clamp(rawLen, minReach, maxReach);
  _ikDir.copy(_ikToT).multiplyScalar(1 / rawLen);

  const cosA = THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  _ikPole.set(poleX, poleY, poleZ);
  _ikPole.addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
  if (_ikPole.lengthSq() < 1e-5) {
    _ikPole.set(0, -1, 0);
    _ikPole.addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
    if (_ikPole.lengthSq() < 1e-5) _ikPole.set(1, 0, 0);
  }
  _ikPole.normalize();

  _ikElbow
    .copy(shoulder.position)
    .addScaledVector(_ikDir, cosA * l1)
    .addScaledVector(_ikPole, sinA * l1);

  _ikUpper.subVectors(_ikElbow, shoulder.position).normalize();
  _ikLower.subVectors(targetInParent, _ikElbow);
  if (_ikLower.lengthSq() < 1e-6) {
    _ikLower.copy(_ikUpper);
  } else {
    _ikLower.normalize();
  }

  // Local -Y aligns with upper arm bone; local +Z lies in elbow-bend plane so rx = -bend folds elbow pad backward (-Z)
  _ikY.copy(_ikUpper).negate();
  _ikZ.copy(_ikLower).addScaledVector(_ikUpper, -_ikLower.dot(_ikUpper));
  if (_ikZ.lengthSq() < 1e-5) {
    _ikZ.copy(_ikPole).negate();
    _ikZ.addScaledVector(_ikUpper, -_ikZ.dot(_ikUpper));
    if (_ikZ.lengthSq() < 1e-5) _ikZ.set(0, 0, 1);
  }
  _ikZ.normalize();
  _ikX.crossVectors(_ikY, _ikZ).normalize();
  _ikZ.crossVectors(_ikX, _ikY).normalize();

  _ikMat.makeBasis(_ikX, _ikY, _ikZ);
  shoulder.rotation.setFromRotationMatrix(_ikMat, 'XYZ');

  const bendAngle = Math.acos(THREE.MathUtils.clamp(_ikUpper.dot(_ikLower), -1, 1));
  elbow.rotation.set(-bendAngle, 0, 0);
}

function getSquadBadgeTexture(squadNumber: number, knocked: boolean): THREE.CanvasTexture {
  const num = Math.max(1, Math.min(4, Math.round(squadNumber || 1)));
  const key = `${num}_${knocked ? 'k' : 'ok'}`;
  const cached = SQUAD_BADGE_TEX_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const color = knocked ? '#ef4444' : SQUAD_BADGE_COLORS[num - 1];
    ctx.clearRect(0, 0, 128, 128);

    // Subtle dark drop halo for sky/snow contrast
    ctx.beginPath();
    ctx.arc(64, 52, 42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fill();

    // Colored squad outer ring
    ctx.beginPath();
    ctx.arc(64, 52, 36, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Crisp inner fill
    ctx.beginPath();
    ctx.arc(64, 52, 28, 0, Math.PI * 2);
    ctx.fillStyle = knocked ? '#7f1d1d' : '#0f172a';
    ctx.fill();

    // Downward pointer arrow beneath badge
    ctx.beginPath();
    ctx.moveTo(48, 86);
    ctx.lineTo(80, 86);
    ctx.lineTo(64, 114);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.stroke();

    // Bold squad number (1, 2, 3, 4)
    ctx.font = '900 40px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = knocked ? '#fecaca' : color;
    ctx.fillText(String(num), 64, 54);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SQUAD_BADGE_TEX_CACHE.set(key, tex);
  return tex;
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

const cachedSkinTexMap = new Map<string, THREE.CanvasTexture>();
function getRealisticSkinShadeTexture(isFemale: boolean): THREE.CanvasTexture {
  const key = isFemale ? 'female_shade_v4' : 'male_shade_v4';
  const existing = cachedSkinTexMap.get(key);
  if (existing) return existing;

  // SphereGeometry uses phiStart = -Math.PI/2 so u = 0.5 (x = 256) is EXACT CENTER FRONT
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fcf7f3';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle cranial top-to-jawliner ambient shading without dark smudges
    const skullGrad = ctx.createLinearGradient(0, 110, 0, 420);
    skullGrad.addColorStop(0, 'rgba(255,255,255,0.05)');
    skullGrad.addColorStop(0.58, 'rgba(255,255,255,0)');
    skullGrad.addColorStop(0.84, 'rgba(135, 92, 72, 0.11)');
    skullGrad.addColorStop(1, 'rgba(110, 72, 54, 0.22)');
    ctx.fillStyle = skullGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle natural zygomatic & temple tone (zero clown-blush circles)
    for (const cx of [214, 298]) {
      const cheek = ctx.createRadialGradient(cx, 272, 10, cx, 272, 46);
      cheek.addColorStop(0, isFemale ? 'rgba(212, 118, 120, 0.12)' : 'rgba(176, 120, 96, 0.08)');
      cheek.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cheek;
      ctx.fillRect(cx - 48, 224, 96, 96);
    }

    // Subtle orbital eye-socket ambient occlusion under the brow
    for (const ex of [231, 281]) {
      const socket = ctx.createRadialGradient(ex, 240, 4, ex, 240, 24);
      socket.addColorStop(0, 'rgba(98, 66, 52, 0.22)');
      socket.addColorStop(0.65, 'rgba(110, 76, 60, 0.08)');
      socket.addColorStop(1, 'rgba(110, 76, 60, 0)');
      ctx.fillStyle = socket;
      ctx.fillRect(ex - 26, 214, 52, 52);
    }

    // Soft nasal bridge & philtrum definition
    const bridgeHi = ctx.createLinearGradient(249, 224, 263, 224);
    bridgeHi.addColorStop(0, 'rgba(255,255,255,0)');
    bridgeHi.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    bridgeHi.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bridgeHi;
    ctx.fillRect(249, 224, 14, 54);

    // Fine organic skin micro-pore grain
    for (let i = 0; i < 3600; i++) {
      const px = (i * 137.5) % 512;
      const py = (i * 73.1 + (i % 19) * 11) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(160, 120, 98, 0.028)' : 'rgba(255, 255, 255, 0.025)';
      ctx.fillRect(px, py, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSkinTexMap.set(key, tex);
  return tex;
}

let cachedIrisTex: THREE.CanvasTexture | null = null;
function getRealisticIrisTexture(): THREE.CanvasTexture {
  if (cachedIrisTex) return cachedIrisTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(0, 0, 128, 128);
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    grad.addColorStop(0, '#f4f4f5');
    grad.addColorStop(0.52, '#d4d4d8');
    grad.addColorStop(0.84, '#52525b');
    grad.addColorStop(1, '#18181b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, Math.PI * 2);
    ctx.fill();
    for (let a = 0; a < 48; a++) {
      const rad = (a / 48) * Math.PI * 2;
      ctx.strokeStyle = a % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(rad) * 18, 64 + Math.sin(rad) * 18);
      ctx.lineTo(64 + Math.cos(rad) * 56, 64 + Math.sin(rad) * 56);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedIrisTex = tex;
  return tex;
}

let cachedHairBumpTex: THREE.CanvasTexture | null = null;
function getHairStrandBumpTexture(): THREE.CanvasTexture {
  if (cachedHairBumpTex) return cachedHairBumpTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 2) {
      const shade = 92 + ((x * 37) % 72);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, 0, 1, 128);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  cachedHairBumpTex = tex;
  return tex;
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const sg = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    sg.addColorStop(0, 'rgba(18, 14, 10, 0.56)');
    sg.addColorStop(0.55, 'rgba(18, 14, 10, 0.24)');
    sg.addColorStop(1, 'rgba(18, 14, 10, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedContactShadowTex = tex;
  return tex;
}

const HEAD_RADIUS = 0.11;
const _headPtOut = { x: 0, y: 0, z: 0 };

function headSmoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Shared anatomical head sculpt so the base head mesh and front facePlate overlay
 * match vertex-for-vertex with eye sockets, brow ridge, projecting 3D nose, lips, and jawline.
 */
function getHeadLandmarkRatios(isFemale: boolean) {
  return {
    sx: isFemale ? 0.83 : 0.86,
    sy: isFemale ? 1.01 : 1.03,
    sz: isFemale ? 0.93 : 0.96,
    eyeNx: isFemale ? 0.375 : 0.382,
    eyeNy: isFemale ? 0.035 : 0.04,
    noseTipNy: isFemale ? -0.29 : -0.3,
    mouthNy: isFemale ? -0.535 : -0.55,
    chinDrop: isFemale ? 0.015 : 0.018,
  };
}

function sculptHeadPoint(vx: number, vy: number, vz: number, isFemale: boolean): { x: number; y: number; z: number } {
  const { sx, sy, sz, eyeNx, eyeNy, noseTipNy, mouthNy, chinDrop } = getHeadLandmarkRatios(isFemale);

  const nx = vx / HEAD_RADIUS;
  const ny = vy / HEAD_RADIUS;
  const nz = vz / HEAD_RADIUS;

  let x = vx * sx;
  let y = vy * sy;
  let z = vz * sz;

  // 1. Orbital eye sockets, brow ridge, cheekbones, 3D nose & lips locked to CANON_FACE landmarks
  if (nz > 0.22) {
    const frontMask = headSmoothstep(0.25, 0.7, nz);
    const eyeLX = (nx + eyeNx) / 0.23;
    const eyeRX = (nx - eyeNx) / 0.23;
    const eyeY = (ny - eyeNy) / 0.145;
    const socketMask =
      Math.exp(-(eyeLX * eyeLX + eyeY * eyeY)) +
      Math.exp(-(eyeRX * eyeRX + eyeY * eyeY));
    z -= socketMask * frontMask * (isFemale ? 0.0066 : 0.0084);

    // Supraorbital brow ridge
    const brow =
      Math.exp(-Math.pow((ny - (eyeNy + 0.165)) / 0.092, 2)) *
      Math.exp(-Math.pow(nx / 0.58, 2));
    z += brow * headSmoothstep(0.36, 0.82, nz) * (isFemale ? 0.0022 : 0.0046);

    // Zygomatic cheekbones
    const cheekMask =
      Math.exp(-Math.pow((Math.abs(nx) - 0.58) / 0.22, 2)) *
      Math.exp(-Math.pow((ny + 0.18) / 0.16, 2));
    z += cheekMask * 0.0042;
    x += Math.sign(nx) * cheekMask * 0.0022;

    // 3D nasal bridge, projecting nose tip, and subtle alar wings
    const noseBridge =
      Math.exp(-Math.pow(nx / 0.108, 2)) *
      Math.exp(-Math.pow((ny + 0.12) / 0.21, 2)) *
      headSmoothstep(0.64, 0.94, nz);
    z += noseBridge * (isFemale ? 0.0068 : 0.0084);

    const noseTip =
      Math.exp(-Math.pow(nx / 0.1, 2)) *
      Math.exp(-Math.pow((ny - noseTipNy) / 0.088, 2)) *
      headSmoothstep(0.68, 0.94, nz);
    z += noseTip * (isFemale ? 0.0115 : 0.0142);

    const alar =
      Math.exp(-Math.pow((Math.abs(nx) - 0.125) / 0.058, 2)) *
      Math.exp(-Math.pow((ny - (noseTipNy - 0.014)) / 0.056, 2)) *
      headSmoothstep(0.68, 0.94, nz);
    z += alar * (isFemale ? 0.0048 : 0.0062);
    x += Math.sign(nx) * alar * 0.0014;

    // Upper/lower lip fullness & mouth crease
    const lipWidth = Math.exp(-Math.pow(nx / (isFemale ? 0.225 : 0.245), 2));
    const upperLip = lipWidth * Math.exp(-Math.pow((ny - (mouthNy + 0.035)) / 0.044, 2));
    const lowerLip = lipWidth * Math.exp(-Math.pow((ny - (mouthNy - 0.038)) / 0.05, 2));
    const mouthCrease = lipWidth * Math.exp(-Math.pow((ny - mouthNy) / 0.019, 2));
    z += (upperLip * 0.0044 + lowerLip * 0.004 - mouthCrease * 0.0024) * frontMask;
  }

  // 2. Temple hollowing so cranium tapers naturally above cheekbones
  if (Math.abs(nx) > 0.68 && ny > 0.02 && ny < 0.54 && nz > -0.1) {
    const tMask = headSmoothstep(0.68, 0.96, Math.abs(nx)) * Math.exp(-Math.pow((ny - 0.24) / 0.22, 2));
    x -= Math.sign(nx) * tMask * 0.0038;
  }

  // 3. Unified mandible/jawline, male square jaw corner & balanced chin
  if (ny < -0.1) {
    const lowerWeight = headSmoothstep(-0.1, -0.95, ny);
    const frontWeight = headSmoothstep(-0.1, 0.65, nz);
    const jawTaper = isFemale ? 0.48 : 0.34;
    x *= 1 - lowerWeight * jawTaper * (0.55 + 0.45 * frontWeight);

    if (!isFemale) {
      const jawCorner =
        Math.exp(-Math.pow((Math.abs(nx) - 0.64) / 0.2, 2)) *
        Math.exp(-Math.pow((ny + 0.52) / 0.16, 2)) *
        headSmoothstep(-0.2, 0.38, nz);
      x += Math.sign(nx) * jawCorner * 0.0042;
    }

    y -= lowerWeight * chinDrop * (0.45 + 0.55 * frontWeight);

    const chinProj =
      Math.exp(-Math.pow((ny + 0.76) / 0.24, 2)) *
      Math.exp(-Math.pow(nx / (isFemale ? 0.27 : 0.36), 2)) *
      headSmoothstep(0.2, 0.75, nz);
    z += chinProj * (isFemale ? 0.009 : 0.0125);

    if (nz < -0.1) {
      const nape = headSmoothstep(-0.1, -0.75, nz) * headSmoothstep(-0.22, -0.85, ny);
      z += nape * 0.016;
    }
  }

  _headPtOut.x = x;
  _headPtOut.y = y;
  _headPtOut.z = z;
  return _headPtOut;
}

function createSculptedHeadGeometry(isFemale: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(HEAD_RADIUS, 32, 24, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const pt = sculptHeadPoint(pos.getX(i), pos.getY(i), pos.getZ(i), isFemale);
    pos.setXYZ(i, pt.x, pt.y, pt.z);
  }
  geo.computeVertexNormals();
  geo.userData.shared = true;
  return geo;
}

function createSculptedFacePlateGeometry(isFemale: boolean): THREE.BufferGeometry {
  // phi=0.5π faces +Z (front of head); wider wrap lets cheeks & jaw stubble feather near the ears
  const geo = new THREE.SphereGeometry(
    HEAD_RADIUS,
    32,
    24,
    Math.PI * 0.02,
    Math.PI * 0.96,
    Math.PI * 0.1,
    Math.PI * 0.84
  );
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  // Sample exact sculpted eye & mouth points for zero-drift cylindrical-blended CANON_FACE UV alignment
  const { eyeNx, eyeNy, mouthNy } = getHeadLandmarkRatios(isFemale);
  const projectMapX = (px: number, pz: number): number => {
    const cylX = Math.atan2(px, Math.max(0.028, pz)) * 0.098;
    return px * 0.72 + cylX * 0.28;
  };
  const eyeNz = Math.sqrt(Math.max(0.01, 1 - eyeNx * eyeNx - eyeNy * eyeNy));
  const eyePtRaw = sculptHeadPoint(HEAD_RADIUS * eyeNx, HEAD_RADIUS * eyeNy, HEAD_RADIUS * eyeNz, isFemale);
  const eyeMapX = projectMapX(eyePtRaw.x, eyePtRaw.z);
  const eyeLocalY = eyePtRaw.y;
  const mouthNz = Math.sqrt(Math.max(0.01, 1 - mouthNy * mouthNy));
  const mouthPtRaw = sculptHeadPoint(0, HEAD_RADIUS * mouthNy, HEAD_RADIUS * mouthNz, isFemale);
  const mouthLocalY = mouthPtRaw.y;

  const uDiv = eyeMapX / CANON_FACE.eyeHalfX;
  const vDiv = (eyeLocalY - mouthLocalY) / (CANON_FACE.mouthY - CANON_FACE.eyeY);
  const eyeUvV = 1 - CANON_FACE.eyeY;

  for (let i = 0; i < pos.count; i++) {
    const pt = sculptHeadPoint(pos.getX(i), pos.getY(i), pos.getZ(i), isFemale);
    pos.setXYZ(i, pt.x, pt.y, pt.z);
    const mapX = projectMapX(pt.x, pt.z);
    const u = Math.max(0.002, Math.min(0.998, CANON_FACE.centerX + mapX / uDiv));
    const v = Math.max(0.002, Math.min(0.998, eyeUvV + (pt.y - eyeLocalY) / vDiv));
    uv.setXY(i, u, v);
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(
      i,
      pos.getX(i) + norm.getX(i) * 0.0011,
      pos.getY(i) + norm.getY(i) * 0.0011,
      pos.getZ(i) + norm.getZ(i) * 0.0011 + 0.00035
    );
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.userData.shared = true;
  return geo;
}

let cachedHeadGeoMale: THREE.BufferGeometry | null = null;
let cachedHeadGeoFemale: THREE.BufferGeometry | null = null;
let cachedFacePlateGeoMale: THREE.BufferGeometry | null = null;
let cachedFacePlateGeoFemale: THREE.BufferGeometry | null = null;
let cachedHairCapGeoMale: THREE.BufferGeometry | null = null;
let cachedHairCapGeoFemale: THREE.BufferGeometry | null = null;

function getCachedHeadGeometry(isFemale: boolean): THREE.BufferGeometry {
  if (isFemale) {
    if (!cachedHeadGeoFemale) cachedHeadGeoFemale = createSculptedHeadGeometry(true);
    return cachedHeadGeoFemale;
  }
  if (!cachedHeadGeoMale) cachedHeadGeoMale = createSculptedHeadGeometry(false);
  return cachedHeadGeoMale;
}

function getCachedFacePlateGeometry(isFemale: boolean): THREE.BufferGeometry {
  if (isFemale) {
    if (!cachedFacePlateGeoFemale) cachedFacePlateGeoFemale = createSculptedFacePlateGeometry(true);
    return cachedFacePlateGeoFemale;
  }
  if (!cachedFacePlateGeoMale) cachedFacePlateGeoMale = createSculptedFacePlateGeometry(false);
  return cachedFacePlateGeoMale;
}

function createSculptedHairCapGeometry(isFemale: boolean): THREE.BufferGeometry {
  // Remap an upper hemisphere onto a natural contoured hairline hugging the exact sculpted skull
  const geo = new THREE.SphereGeometry(HEAD_RADIUS, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const frontNy = isFemale ? 0.46 : 0.5;
  const sideNy = -0.02;
  const backNy = -0.52;
  const tArr = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = Math.acos(Math.max(0, Math.min(1, vy / HEAD_RADIUS))) / (Math.PI * 0.5);
    tArr[i] = t;
    const horiz = Math.hypot(vx, vz);
    const dirX = horiz > 1e-5 ? vx / horiz : 0;
    const dirZ = horiz > 1e-5 ? vz / horiz : 0;

    // Straight-across athletic forehead hairline curving smoothly down the temples into the nape
    const frontT = headSmoothstep(0.05, 0.65, dirZ);
    const backT = headSmoothstep(-0.04, -0.78, dirZ);
    const rimNy = sideNy + (frontNy - sideNy) * frontT + (backNy - sideNy) * backT;
    const actualTheta = t * Math.acos(Math.max(-0.95, Math.min(0.95, rimNy)));
    const sinT = Math.sin(actualTheta);
    const pt = sculptHeadPoint(
      dirX * sinT * HEAD_RADIUS,
      Math.cos(actualTheta) * HEAD_RADIUS,
      dirZ * sinT * HEAD_RADIUS,
      isFemale
    );
    pos.setXYZ(i, pt.x, pt.y, pt.z);
    // Map crown apex (t=0) to dense upper canvas and rim (t=1) to soft tapered fade
    uv.setY(i, 1 - t);
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const off = 0.0029 - headSmoothstep(0.86, 1.0, tArr[i]) * 0.0012;
    pos.setXYZ(
      i,
      pos.getX(i) + norm.getX(i) * off,
      pos.getY(i) + norm.getY(i) * off,
      pos.getZ(i) + norm.getZ(i) * off
    );
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.userData.shared = true;
  return geo;
}

function getCachedHairCapGeometry(isFemale: boolean): THREE.BufferGeometry {
  if (isFemale) {
    if (!cachedHairCapGeoFemale) cachedHairCapGeoFemale = createSculptedHairCapGeometry(true);
    return cachedHairCapGeoFemale;
  }
  if (!cachedHairCapGeoMale) cachedHairCapGeoMale = createSculptedHairCapGeometry(false);
  return cachedHairCapGeoMale;
}

const cachedOutfitTexMap = new Map<string, THREE.CanvasTexture>();
function hexToCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

function getOutfitChestTexture(
  style: string,
  primaryHex: number,
  secondaryHex: number,
  accentHex: number,
  innerTeeHex?: number
): THREE.CanvasTexture {
  const key = `torso_${style}_${primaryHex.toString(16)}_${secondaryHex.toString(16)}_${accentHex.toString(16)}_${(innerTeeHex ?? 0).toString(16)}`;
  const cached = cachedOutfitTexMap.get(key);
  if (cached) return cached;

  // LatheGeometry uses phiStart = Math.PI so x = 256 (u = 0.5) is EXACT CENTER FRONT
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const pCol = hexToCss(primaryHex);
    const sCol = hexToCss(secondaryHex);
    const aCol = hexToCss(accentHex);
    const tCol = hexToCss(innerTeeHex ?? 0xf8fafc);

    ctx.fillStyle = pCol;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle woven fabric shading top->bottom
    const shade = ctx.createLinearGradient(0, 0, 0, 512);
    shade.addColorStop(0, 'rgba(255,255,255,0.08)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 512, 512);

    if (style === 'valkyrie') {
      // Black & gold winged goddess bodysuit filigree
      ctx.fillStyle = '#141418';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 7;
      for (const dir of [-1, 1]) {
        for (let f = 0; f < 4; f++) {
          ctx.beginPath();
          ctx.moveTo(256 + dir * 12, 165 + f * 22);
          ctx.quadraticCurveTo(256 + dir * (62 + f * 10), 115 + f * 18, 256 + dir * (96 - f * 8), 75 + f * 22);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(256 + dir * 14, 210);
        ctx.lineTo(256 + dir * 56, 390);
        ctx.lineTo(256 + dir * 24, 505);
        ctx.stroke();
      }
      // Gold central solar medallion
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(256, 128, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.strokeRect(236, 300, 40, 75);
    } else if (style === 'neon_idol') {
      // Neon magenta-pink & electric cyan idol top + laced cyan trim
      const grad = ctx.createLinearGradient(0, 40, 512, 460);
      grad.addColorStop(0, '#ec4899');
      grad.addColorStop(0.5, '#db2777');
      grad.addColorStop(1, '#2563eb');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(190, 95, 132, 340);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(210, 110, 92, 310);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 5;
      ctx.strokeRect(206, 108, 100, 314);
      // Zipper / vertical cyan stripe
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(252, 0, 8, 115);
    } else if (style === 'classic_tie') {
      // Weathered dirty white button-up shirt with chest pockets & grime stains
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(0, 0, 512, 512);
      // Grime / battle smudges
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 62, 52, 0.14)' : 'rgba(75, 65, 55, 0.11)';
        ctx.beginPath();
        ctx.arc(160 + ((i * 53) % 192), 140 + ((i * 79) % 300), 18 + (i % 4) * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Button placket & two flap pockets
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(249, 0, 14, 512);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.strokeRect(184, 150, 54, 62);
      ctx.strokeRect(274, 150, 54, 62);
      // Collar V opening
      ctx.fillStyle = '#d4a383';
      ctx.beginPath();
      ctx.moveTo(222, 0);
      ctx.lineTo(256, 82);
      ctx.lineTo(290, 0);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'suit_tie') {
      // Crisp white shirt V-front inside charcoal 3-piece waistcoat & suit
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 512, 512);
      // White shirt V
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(212, 0);
      ctx.lineTo(256, 190);
      ctx.lineTo(300, 0);
      ctx.closePath();
      ctx.fill();
      // Charcoal waistcoat vest inner V
      ctx.fillStyle = '#18181b';
      ctx.fillRect(210, 185, 92, 327);
      // Suit buttons
      ctx.fillStyle = '#94a3b8';
      for (const by of [235, 305, 375]) {
        ctx.beginPath();
        ctx.arc(256, by, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Pocket square
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(298, 168, 34, 12);
    } else if (style === 'biker_fur' || style === 'biker_open' || style === 'biker_crop' || style === 'denim_crop') {
      // Open jacket panels showing inner white/black/pink tee in center front!
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = tCol;
      ctx.fillRect(214, 0, 84, 512);
      // Contrast racing stripe / zipper trim along open edges
      ctx.fillStyle = aCol;
      ctx.fillRect(204, 0, 11, 512);
      ctx.fillRect(297, 0, 11, 512);
      // Racing sleeve/chest graphic
      ctx.fillStyle = aCol;
      ctx.fillRect(142, 128, 52, 22);
      ctx.fillRect(318, 128, 52, 22);
    } else if (style === 'jersey') {
      // White & royal blue esports jersey with shoulder yoke & crest
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = aCol;
      ctx.fillRect(0, 0, 512, 108);
      ctx.fillRect(0, 445, 512, 67);
      // Athletic V-neck
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.moveTo(222, 0);
      ctx.lineTo(256, 75);
      ctx.lineTo(290, 0);
      ctx.closePath();
      ctx.fill();
      // Center crest
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(228, 165, 56, 48);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(236, 174, 40, 12);
    } else if (style === 'pahadi_gown') {
      // Traditional Pahadi bodice with silver necklace collar & embroidered cuffs/hem
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 512, 512);
      // Gold & crimson trim along waist & front placket
      ctx.fillStyle = aCol;
      ctx.fillRect(246, 80, 20, 432);
      ctx.fillRect(0, 462, 512, 50);
      ctx.fillStyle = sCol;
      ctx.fillRect(0, 474, 512, 24);
      // Silver Himachali necklace arc
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(256, 40, 48, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (style === 'cyber_suit') {
      // Silver-white & royal blue futuristic bodysuit seams
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = sCol;
      ctx.beginPath();
      ctx.moveTo(190, 0);
      ctx.lineTo(256, 220);
      ctx.lineTo(322, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(212, 260, 88, 252);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.strokeRect(184, 70, 144, 240);
    } else if (style === 'hoodie' || style === 'crop_hoodie') {
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 512, 512);
      // Drawstrings & kangaroo pocket
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(240, 24, 5, 130);
      ctx.fillRect(267, 24, 5, 130);
      ctx.strokeStyle = aCol;
      ctx.lineWidth = 4;
      ctx.strokeRect(198, 290, 116, 115);
      // Center emblem
      ctx.fillStyle = aCol;
      ctx.fillRect(228, 175, 56, 36);
    } else if (style === 'tactical_jacket') {
      // Molded matte tactical combat armor with beveled pectoral plates, sternum seam, collar yoke & MOLLE belt
      const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
      baseGrad.addColorStop(0, '#2a303a');
      baseGrad.addColorStop(0.45, pCol);
      baseGrad.addColorStop(1, '#12161d');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, 512, 512);

      // Subtle ballistic ripstop crosshatch
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      for (let y = 0; y < 512; y += 8) ctx.fillRect(0, y, 512, 1);
      for (let x = 0; x < 512; x += 8) ctx.fillRect(x, 0, 1, 512);

      // Reinforced collar yoke
      ctx.fillStyle = sCol;
      ctx.beginPath();
      ctx.moveTo(118, 0);
      ctx.lineTo(394, 0);
      ctx.lineTo(348, 86);
      ctx.lineTo(256, 114);
      ctx.lineTo(164, 86);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Molded beveled pectoral armor plates (left & right of sternum)
      for (const dir of [-1, 1]) {
        const px0 = 256 + dir * 10;
        const pecGrad = ctx.createLinearGradient(px0, 96, px0, 232);
        pecGrad.addColorStop(0, 'rgba(255,255,255,0.14)');
        pecGrad.addColorStop(0.55, 'rgba(30,36,46,0.65)');
        pecGrad.addColorStop(1, 'rgba(0,0,0,0.52)');
        ctx.fillStyle = pecGrad;
        ctx.beginPath();
        ctx.moveTo(px0, 108);
        ctx.lineTo(256 + dir * 106, 92);
        ctx.lineTo(256 + dir * 124, 174);
        ctx.lineTo(256 + dir * 92, 236);
        ctx.lineTo(px0, 224);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(10,12,16,0.72)';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Shoulder strap buckle trim
        ctx.fillStyle = 'rgba(15,18,24,0.82)';
        ctx.fillRect(dir < 0 ? 156 : 326, 20, 30, 82);
        ctx.strokeStyle = aCol;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(dir < 0 ? 160 : 330, 48, 22, 22);
        ctx.globalAlpha = 1;
      }

      // Segmented abdominal rig plates & center sternum seam
      for (let r = 0; r < 3; r++) {
        const ay = 252 + r * 54;
        const aw = 148 - r * 12;
        ctx.fillStyle = 'rgba(16,20,27,0.58)';
        ctx.fillRect(256 - aw * 0.5, ay, aw, 42);
        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 2;
        ctx.strokeRect(256 - aw * 0.5 + 1, ay + 1, aw - 2, 40);
      }
      ctx.fillStyle = '#0b0e13';
      ctx.fillRect(253, 88, 6, 336);
      ctx.fillStyle = aCol;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(236, 152, 40, 6);
      ctx.globalAlpha = 1;

      // Lower MOLLE webbing belt
      ctx.fillStyle = '#14181f';
      ctx.fillRect(0, 424, 512, 54);
      ctx.fillStyle = '#090c10';
      for (let x = 18; x < 500; x += 42) {
        ctx.fillRect(x, 434, 28, 12);
        ctx.fillRect(x, 454, 28, 12);
      }
    } else {
      // Crop-tops, vests, ranger shirts: crisp accent seam & chest graphic
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = aCol;
      ctx.fillRect(216, 155, 80, 28);
      ctx.fillRect(178, 0, 14, 512);
      ctx.fillRect(320, 0, 14, 512);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedOutfitTexMap.set(key, tex);
  return tex;
}

function getPantsLegsTexture(
  style: string,
  pantsHex: number,
  accentHex: number,
  skinHex: number
): THREE.CanvasTexture {
  const key = `legs_${style}_${pantsHex.toString(16)}_${accentHex.toString(16)}_${skinHex.toString(16)}`;
  const cached = cachedOutfitTexMap.get(key);
  if (cached) return cached;

  // LatheGeometry leg y goes from -0.78 (ankle, canvasY = 512) to +0.01 (hip, canvasY = 0)
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const pCol = hexToCss(pantsHex);
    const aCol = hexToCss(accentHex);
    const skCol = hexToCss(skinHex);

    if (style === 'neon_idol') {
      // Black leather hot-shorts (top 28%) + bare skin thighs/calves + pink/black boots below
      ctx.fillStyle = skCol;
      ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 256, 150);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(0, 142, 256, 18);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 390, 256, 122);
    } else if (style === 'valkyrie') {
      // Bare legs + black/gold thigh-high warrior boots
      ctx.fillStyle = skCol;
      ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = '#141418';
      ctx.fillRect(0, 330, 256, 182);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 326, 256, 14);
    } else if (style === 'classic_tie') {
      // Weathered dark tactical denim jeans with knee fade
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 256, 512);
      const fade = ctx.createLinearGradient(0, 140, 0, 320);
      fade.addColorStop(0, 'rgba(148,163,184,0)');
      fade.addColorStop(0.5, 'rgba(148,163,184,0.16)');
      fade.addColorStop(1, 'rgba(148,163,184,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 140, 256, 180);
    } else if (style === 'suit_tie') {
      // Tailored charcoal/obsidian wool suit trousers with subtle front press seam
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(126, 24, 3, 450);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 0, 256, 26);
    } else {
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 256, 512);
      // Subtle woven fabric crease & tactical utility webbing (muted, non-cartoonish)
      const foldGrad = ctx.createLinearGradient(0, 0, 0, 512);
      foldGrad.addColorStop(0, 'rgba(0,0,0,0.16)');
      foldGrad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
      foldGrad.addColorStop(1, 'rgba(0,0,0,0.24)');
      ctx.fillStyle = foldGrad;
      ctx.fillRect(0, 0, 256, 512);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = aCol;
      ctx.fillRect(58, 56, 6, 210);
      ctx.fillRect(192, 56, 6, 210);
      ctx.fillRect(0, 142, 256, 8);
      ctx.globalAlpha = 1.0;
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedOutfitTexMap.set(key, tex);
  return tex;
}

function getPahadiSkirtTexture(primaryHex: number, secondaryHex: number, accentHex: number): THREE.CanvasTexture {
  const key = `skirt_${primaryHex.toString(16)}_${secondaryHex.toString(16)}_${accentHex.toString(16)}`;
  const cached = cachedOutfitTexMap.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hexToCss(primaryHex);
    ctx.fillRect(0, 0, 512, 256);
    // Vertical traditional pleats
    for (let x = 0; x < 512; x += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 8, 256);
    }
    // Ornate belt at top
    ctx.fillStyle = hexToCss(secondaryHex);
    ctx.fillRect(0, 0, 512, 26);
    ctx.fillStyle = hexToCss(accentHex);
    ctx.fillRect(0, 20, 512, 8);
    // Intricate Himachali floral/geometric border at hem
    ctx.fillStyle = hexToCss(secondaryHex);
    ctx.fillRect(0, 205, 512, 51);
    ctx.fillStyle = hexToCss(accentHex);
    ctx.fillRect(0, 200, 512, 10);
    for (let x = 16; x < 512; x += 32) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(x, 214);
      ctx.lineTo(x + 12, 232);
      ctx.lineTo(x, 248);
      ctx.lineTo(x - 12, 232);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedOutfitTexMap.set(key, tex);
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

  // Matte woven tactical materials calibrated against RoomEnvironment IBL (no plastic shine)
  const torsoMat = new THREE.MeshStandardMaterial({
    color: palette.torso,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.3,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: palette.legs,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.28,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.8,
    metalness: 0.08,
    envMapIntensity: 0.36,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: 0x293548,
    roughness: 0.84,
    metalness: 0.05,
    envMapIntensity: 0.32,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.15, 0.15),
  });
  const innerShirtMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.9,
    metalness: 0.01,
    envMapIntensity: 0.26,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.12, 0.12),
  });
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.82,
    metalness: 0.08,
    envMapIntensity: 0.34,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
  });
  const bagAccentMat = new THREE.MeshStandardMaterial({
    color: 0x65a30d,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.38,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x2c1c12,
    roughness: 0.72,
    metalness: 0.12,
    envMapIntensity: 0.36,
  });
  const beltBuckleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.85,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: palette.helmet,
    roughness: 0.56,
    metalness: 0.18,
    envMapIntensity: 0.45,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.004,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.3,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.15, 0.15),
  });
  const capBandMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.72,
    metalness: 0.08,
    envMapIntensity: 0.35,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a17b,
    map: getRealisticSkinShadeTexture(false),
    normalMap: textures.skinDetailNormal,
    normalScale: new THREE.Vector2(0.08, 0.08),
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xb16960,
    roughness: 0.62,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.86,
    metalness: 0.02,
    bumpMap: getHairStrandBumpTexture(),
    bumpScale: 0.007,
    envMapIntensity: 0.16,
  });
  const buzzHairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1715,
    map: getBuzzCutCapTexture(),
    bumpMap: getBuzzCutCapTexture(),
    bumpScale: 0.0055,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.14,
  });
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    metalness: 0.0,
    bumpScale: 0.0038,
    envMapIntensity: 0.26,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  preloadArchetypeFaces();
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2c3748,
    roughness: 0.28,
    metalness: 0.82,
    map: textures.gunMetalTex ?? null,
    normalMap: textures.weaponNormalMap ?? null,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const gunBodyMat = new THREE.MeshStandardMaterial({
    color: palette.gun,
    roughness: 0.32,
    metalness: 0.68,
    map: textures.gunMetalTex ?? null,
    normalMap: textures.weaponNormalMap ?? null,
    normalScale: new THREE.Vector2(0.32, 0.32),
  });
  const gunChromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.18,
    metalness: 0.94,
  });
  const gunRubberMat = new THREE.MeshStandardMaterial({
    color: 0x12151b,
    roughness: 0.86,
    metalness: 0.16,
  });
  const gunLensMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    roughness: 0.08,
    metalness: 0.28,
    transparent: true,
    opacity: 0.86,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c3f18,
    roughness: 0.74,
    metalness: 0.06,
  });
  const magMat = new THREE.MeshStandardMaterial({
    color: 0x15181f,
    roughness: 0.46,
    metalness: 0.48,
    normalMap: textures.weaponNormalMap ?? null,
    normalScale: new THREE.Vector2(0.25, 0.25),
  });
  const brassBeltMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.85,
  });

  // Ground contact ambient-occlusion shadow disc so operator always reads firmly planted
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // 1 & 2. Articulated Heroic Athletic Legs (Thigh Mesh -> Knee Pivot -> Shin + Boot)
  const thighProfile = [
    new THREE.Vector2(0.064, -0.415),
    new THREE.Vector2(0.078, -0.30),
    new THREE.Vector2(0.095, -0.13),
    new THREE.Vector2(0.099, 0.015),
  ];
  const shinProfile = [
    new THREE.Vector2(0.049, -0.37),
    new THREE.Vector2(0.056, -0.27),
    new THREE.Vector2(0.068, -0.14),
    new THREE.Vector2(0.064, 0.018),
  ];
  const thighGeo = new THREE.LatheGeometry(thighProfile, 18, Math.PI, Math.PI * 2);
  const shinGeo = new THREE.LatheGeometry(shinProfile, 18, Math.PI, Math.PI * 2);

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.62,
    metalness: 0.14,
    envMapIntensity: 0.36,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.24,
  });

  const xsuitLimbDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e2636,
    roughness: 0.38,
    metalness: 0.66,
  });
  const xsuitLimbTrimMat = new THREE.MeshStandardMaterial({
    color: 0xc99c38,
    roughness: 0.24,
    metalness: 0.9,
  });
  const xsuitLimbAccentMat = new THREE.MeshStandardMaterial({
    color: 0x18306e,
    roughness: 0.3,
    metalness: 0.65,
  });
  const xsuitLimbArmorGroups: THREE.Group[] = [];

  const buildBoot = () => {
    const g = new THREE.Group();
    // Tapered athletic ankle shaft & armored shin collar
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.048, 0.165, 14), bootMat);
    cuff.position.set(0, -0.365, -0.004);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.13, 0.022), bootMat);
    tongue.position.set(0, -0.37, 0.044);
    tongue.rotation.x = -0.14;
    // Sleek sculpted angular vamp & armored toe box
    const instep = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.105, 10), bootMat);
    instep.rotation.x = Math.PI * 0.42;
    instep.scale.set(0.95, 1.0, 0.68);
    instep.position.set(0, -0.448, 0.046);
    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.068), bootMat);
    toeCap.position.set(0, -0.464, 0.095);
    toeCap.rotation.x = 0.22;
    // Distinct heel block + notched tactical outsole
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.034, 0.068), soleMat);
    heel.position.set(0, -0.486, -0.008);
    const foreSole = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.022, 0.115), soleMat);
    foreSole.position.set(0, -0.492, 0.078);
    g.add(cuff, tongue, instep, toeCap, heel, foreSole);
    return g;
  };

  const buildXSuitLegPlates = (side: -1 | 1) => {
    const thighG = new THREE.Group();
    // Sleek outer & front sculpted thigh cuisse with gold edge ridge
    const thighPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.068, 0.24, 10, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
      xsuitLimbDarkMat
    );
    thighPlate.position.set(0, -0.24, 0.01);
    const thighRidge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.018), xsuitLimbTrimMat);
    thighRidge.position.set(side * 0.018, -0.24, 0.084);
    thighRidge.rotation.z = -side * 0.08;
    const thighBand = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.082, 0.026, 14), xsuitLimbTrimMat);
    thighBand.position.set(0, -0.15, 0.0);
    thighG.add(thighPlate, thighRidge, thighBand);
    thighG.visible = false;
    xsuitLimbArmorGroups.push(thighG);

    const shinG = new THREE.Group();
    // Ornate angular diamond knee poleyn + lapis/accent inlay
    const kneeShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), xsuitLimbTrimMat);
    kneeShell.scale.set(0.88, 1.24, 0.56);
    kneeShell.position.set(0, -0.005, 0.062);
    const kneeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), xsuitLimbAccentMat);
    kneeCore.scale.set(0.78, 1.15, 0.52);
    kneeCore.position.set(0, -0.005, 0.078);
    // Tall contoured front shin greave + twin golden vertical trim strips (BGMI Pharaoh silhouette!)
    const greave = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.050, 0.31, 10, 1, false, -Math.PI * 0.40, Math.PI * 0.80),
      xsuitLimbDarkMat
    );
    greave.position.set(0, -0.225, 0.012);
    const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.295, 0.02), xsuitLimbTrimMat);
    shinRidge.position.set(0, -0.225, 0.068);
    shinRidge.rotation.x = 0.05;
    const ankleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.009, 6, 14), xsuitLimbTrimMat);
    ankleTrim.rotation.x = Math.PI * 0.5;
    ankleTrim.position.set(0, -0.375, 0.006);
    const toeGold = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.016, 0.056), xsuitLimbTrimMat);
    toeGold.position.set(0, -0.452, 0.088);
    toeGold.rotation.x = 0.24;
    shinG.add(kneeShell, kneeCore, greave, shinRidge, ankleTrim, toeGold);
    shinG.visible = false;
    xsuitLimbArmorGroups.push(shinG);
    return { thighG, shinG };
  };

  const kneePadGeo = new THREE.CapsuleGeometry(0.038, 0.036, 4, 10);
  const cargoPocketGeo = new THREE.BoxGeometry(0.022, 0.125, 0.092);
  const thighStrapMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.6, metalness: 0.25 });

  const leftLeg = new THREE.Mesh(thighGeo, legMat);
  leftLeg.position.set(-0.105, 0.915, 0);
  leftLeg.castShadow = castShadow;
  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.405, 0);
  const leftShin = new THREE.Mesh(shinGeo, legMat);
  leftShin.castShadow = castShadow;
  const leftKnee = new THREE.Mesh(kneePadGeo, armorMat);
  leftKnee.scale.set(1.12, 1.0, 0.45);
  leftKnee.position.set(0, -0.005, 0.056);
  const leftPocket = new THREE.Mesh(cargoPocketGeo, pouchMat);
  leftPocket.position.set(-0.086, -0.21, 0.0);
  const leftThighStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.09, 0.03, 14), thighStrapMat);
  leftThighStrap.position.set(0, -0.17, 0);
  const leftXSuitLeg = buildXSuitLegPlates(-1);
  leftKneePivot.add(leftShin, leftKnee, buildBoot(), leftXSuitLeg.shinG);
  leftLeg.add(leftKneePivot, leftPocket, leftThighStrap, leftXSuitLeg.thighG);

  const rightLeg = new THREE.Mesh(thighGeo, legMat);
  rightLeg.position.set(0.105, 0.915, 0);
  rightLeg.castShadow = castShadow;
  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.405, 0);
  const rightShin = new THREE.Mesh(shinGeo, legMat);
  rightShin.castShadow = castShadow;
  const rightKnee = new THREE.Mesh(kneePadGeo, armorMat);
  rightKnee.scale.set(1.12, 1.0, 0.45);
  rightKnee.position.set(0, -0.005, 0.056);
  const rightPocket = new THREE.Mesh(cargoPocketGeo, pouchMat);
  rightPocket.position.set(0.086, -0.21, 0.0);
  const rightThighStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.09, 0.03, 14), thighStrapMat);
  rightThighStrap.position.set(0, -0.17, 0);
  const rightXSuitLeg = buildXSuitLegPlates(1);
  rightKneePivot.add(rightShin, rightKnee, buildBoot(), rightXSuitLeg.shinG);
  rightLeg.add(rightKneePivot, rightPocket, rightThighStrap, rightXSuitLeg.thighG);

  // Gold Thigh Crown (Solar Valkyrie) & Gold Thigh Chain attached cleanly to right thigh
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 0.9,
  });
  const thighCrownGroup = new THREE.Group();
  const thighBand = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.091, 0.044, 16), goldTrimMat);
  thighBand.position.set(0, -0.175, 0);
  thighCrownGroup.add(thighBand);
  for (let s = 0; s < 6; s++) {
    const ang = (s / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.032, 5), goldTrimMat);
    spike.position.set(Math.sin(ang) * 0.092, -0.14, Math.cos(ang) * 0.092);
    thighCrownGroup.add(spike);
  }
  thighCrownGroup.visible = false;
  rightLeg.add(thighCrownGroup);

  // Drop-leg Pistol Holster (Classic Survivor & Rangers)
  const holsterGroup = new THREE.Group();
  const hStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.089, 0.026, 14), beltMat);
  hStrap.position.set(0, -0.17, 0);
  const hBox = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.135, 0.078), beltMat);
  hBox.position.set(-0.092, -0.19, 0.01);
  holsterGroup.add(hStrap, hBox);
  holsterGroup.visible = false;
  leftLeg.add(holsterGroup);

  // Tailored Pelvis + Duty Belt + Second Diagonal Gun Belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.16, 0.165, 18, 1, false, Math.PI), legMat);
  pelvis.scale.set(1.13, 1, 0.67);
  pelvis.position.set(0, 0.915, 0);
  const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.162, 0.042, 18), beltMat);
  waistBelt.scale.set(1.14, 1, 0.7);
  waistBelt.position.set(0, 0.985, 0);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.018), beltBuckleMat);
  beltBuckle.position.set(0, 0.985, 0.114);
  const belt2Group = new THREE.Group();
  const waistBelt2 = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.166, 0.038, 18), beltMat);
  waistBelt2.scale.set(1.15, 1, 0.71);
  waistBelt2.position.set(0, 0.94, 0);
  waistBelt2.rotation.z = -0.06;
  const buckle2 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.034, 0.018), beltBuckleMat);
  buckle2.position.set(0.024, 0.937, 0.117);
  belt2Group.add(waistBelt2, buckle2);
  belt2Group.visible = false;

  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.056), pouchMat);
  pouchL.position.set(-0.184, 0.96, 0.015);
  const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.082, 0.06), pouchMat);
  pouchR.position.set(0.184, 0.95, 0.015);

  // Traditional Pleated Pahadi Maxi Gown Skirt
  const dressSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.34,
    side: THREE.DoubleSide,
  });
  const dressSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.34, 0.76, 24, 1, true, Math.PI),
    dressSkirtMat
  );
  dressSkirt.position.set(0, 0.56, 0);
  dressSkirt.visible = false;

  // Solar Valkyrie Split Flowing Black & Gold Gown Drapes
  const valkyrieSkirtGroup = new THREE.Group();
  const valkDrapeMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    roughness: 0.75,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const valkBackDrape = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.31, 0.74, 18, 1, true, Math.PI * 0.45, Math.PI * 1.1),
    valkDrapeMat
  );
  valkBackDrape.position.set(0, 0.57, 0);
  const valkCenterTab = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.02), valkDrapeMat);
  valkCenterTab.position.set(0, 0.64, 0.125);
  valkCenterTab.rotation.x = -0.05;
  const valkCenterGold = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.6, 0.024), goldTrimMat);
  valkCenterGold.position.set(0, 0.64, 0.127);
  valkCenterGold.rotation.x = -0.05;
  const valkBeltStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), goldTrimMat);
  valkBeltStar.scale.set(1.1, 1.1, 0.45);
  valkBeltStar.position.set(0.035, 0.96, 0.128);
  valkyrieSkirtGroup.add(valkBackDrape, valkCenterTab, valkCenterGold, valkBeltStar);
  valkyrieSkirtGroup.visible = false;

  // Cyber Pop Neon Idol Ruffled High-Low Pink/Cyan Skirt
  const neonIdolSkirtGroup = new THREE.Group();
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    roughness: 0.55,
    metalness: 0.15,
    emissive: 0xbe185d,
    emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    roughness: 0.45,
    metalness: 0.25,
    emissive: 0x0891b2,
    emissiveIntensity: 0.15,
    side: THREE.DoubleSide,
  });
  const ruffleUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.28, 0.34, 22, 1, true, Math.PI * 0.25, Math.PI * 1.48),
    neonPinkMat
  );
  ruffleUpper.position.set(0, 0.77, 0);
  const ruffleLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.37, 0.48, 22, 1, true, Math.PI * 0.38, Math.PI * 1.25),
    neonPinkMat
  );
  ruffleLower.position.set(0, 0.52, -0.02);
  const ruffleHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.365, 0.38, 0.045, 22, 1, true, Math.PI * 0.38, Math.PI * 1.25),
    neonCyanMat
  );
  ruffleHem.position.set(0, 0.285, -0.02);
  neonIdolSkirtGroup.add(ruffleUpper, ruffleLower, ruffleHem);
  neonIdolSkirtGroup.visible = false;

  bodyPivot.add(
    leftLeg,
    rightLeg,
    pelvis,
    waistBelt,
    beltBuckle,
    belt2Group,
    pouchL,
    pouchR,
    dressSkirt,
    valkyrieSkirtGroup,
    neonIdolSkirtGroup
  );

  // 3. Sculpted Heroic Torso Split (Upper Garment + Lower Midriff Zone so crop-tops show athletic waist!)
  const torsoUpperProfile = [
    new THREE.Vector2(0.15, 0.15),
    new THREE.Vector2(0.184, 0.33),
    new THREE.Vector2(0.214, 0.5),
    new THREE.Vector2(0.178, 0.585),
    new THREE.Vector2(0.104, 0.635),
  ];
  const torsoLowerProfile = [
    new THREE.Vector2(0.152, 0.0),
    new THREE.Vector2(0.148, 0.085),
    new THREE.Vector2(0.151, 0.165),
  ];
  const torsoUpperGeo = new THREE.LatheGeometry(torsoUpperProfile, 22, Math.PI, Math.PI * 2);
  const torsoLowerGeo = new THREE.LatheGeometry(torsoLowerProfile, 20, Math.PI, Math.PI * 2);

  const torso = new THREE.Mesh(torsoUpperGeo, torsoMat);
  torso.scale.set(1.08, 1, 0.68);
  torso.position.set(0, 0.035, 0);
  torso.castShadow = castShadow;

  const torsoMidriff = new THREE.Mesh(torsoLowerGeo, torsoMat);
  torsoMidriff.scale.set(1.08, 1, 0.68);
  torsoMidriff.position.set(0, 0.035, 0);
  torsoMidriff.castShadow = castShadow;

  // Seamless lumbar waist bridge overlapping pelvis (-0.12..+0.14) so crouching/peeking never splits the waist
  const waistBridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.15, 0.26, 20),
    torsoMat
  );
  waistBridge.scale.set(1.06, 1, 0.67);
  waistBridge.position.set(0, 0.01, 0);
  waistBridge.castShadow = castShadow;

  const collarTraps = new THREE.Mesh(
    new THREE.CylinderGeometry(0.084, 0.155, 0.068, 18),
    torsoMat
  );
  collarTraps.scale.set(1.04, 1, 0.72);
  collarTraps.position.set(0, 0.625, 0.004);
  collarTraps.castShadow = castShadow;

  const collarRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.098, 0.114, 0.062, 16, 1, true),
    torsoMat
  );
  collarRing.material.side = THREE.DoubleSide;
  collarRing.position.set(0, 0.648, 0.008);
  const innerCrew = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.098, 0.038, 14), innerShirtMat);
  innerCrew.position.set(0, 0.642, 0.008);

  // Open Biker / Suit Lapels + Plush Fur Collar + Necktie + Gold Chain + Flower Necklace + Capelets + Scarf + Harness
  const openJacketGroup = new THREE.Group();
  const lapelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, metalness: 0.15 });
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.34, 0.034), lapelMat);
  lapelL.position.set(-0.074, 0.44, 0.136);
  lapelL.rotation.z = -0.18;
  const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.34, 0.034), lapelMat);
  lapelR.position.set(0.074, 0.44, 0.136);
  lapelR.rotation.z = 0.18;
  openJacketGroup.add(lapelL, lapelR);
  openJacketGroup.visible = false;

  const furCollarGroup = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xf1ebe4, roughness: 0.94, metalness: 0.0 });
  const furTorus = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.038, 10, 18), furMat);
  furTorus.rotation.x = Math.PI / 2 + 0.18;
  furTorus.position.set(0, 0.635, 0.004);
  furCollarGroup.add(furTorus);
  furCollarGroup.visible = false;

  const tieGroup = new THREE.Group();
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65, metalness: 0.12 });
  const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.032), tieMat);
  tieKnot.position.set(0, 0.605, 0.118);
  const tieBlade = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.32, 0.018), tieMat);
  tieBlade.position.set(0, 0.43, 0.144);
  tieBlade.rotation.x = -0.09;
  tieGroup.add(tieKnot, tieBlade);
  tieGroup.visible = false;

  const goldChainMesh = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.007, 6, 18), goldTrimMat);
  goldChainMesh.rotation.x = Math.PI / 2 + 0.45;
  goldChainMesh.position.set(0, 0.59, 0.048);
  goldChainMesh.visible = false;

  // Cyber Pop Neon Idol: Pearl Necklace + Purple Flower + Frilled Shoulder Capelets
  const neonTopGroup = new THREE.Group();
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.3 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.35, metalness: 0.2 });
  const pearlRing = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.012, 8, 20), pearlMat);
  pearlRing.rotation.x = Math.PI / 2 + 0.48;
  pearlRing.position.set(0, 0.595, 0.046);
  const flowerCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 8), flowerMat);
  flowerCenter.rotation.x = Math.PI / 2;
  flowerCenter.position.set(0, 0.515, 0.145);
  for (const sx of [-0.21, 0.21]) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.145, 0.12, 14, 1, true),
      sx < 0 ? neonPinkMat : neonCyanMat
    );
    cap.position.set(sx, 0.555, 0.0);
    cap.rotation.z = sx < 0 ? 0.38 : -0.38;
    neonTopGroup.add(cap);
  }
  neonTopGroup.add(pearlRing, flowerCenter);
  neonTopGroup.visible = false;

  // Solar Valkyrie: Curved Teal-Blue Armored Shoulder Straps + Gold Buckles + Winged Gold Chest Filigree
  const valkyrieTopGroup = new THREE.Group();
  const valkBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0c5b91,
    roughness: 0.34,
    metalness: 0.52,
    envMapIntensity: 1.25,
  });
  const valkGoldFiligreeMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.4,
  });
  for (const sx of [-1, 1] as const) {
    // Smooth curved shoulder strap hugging torso contour
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.017, 8, 22, Math.PI * 1.18),
      valkBlueMat
    );
    strap.rotation.y = Math.PI / 2;
    strap.rotation.z = -0.18;
    strap.position.set(sx * 0.148, 0.515, 0.008);
    const goldEdge = new THREE.Mesh(
      new THREE.TorusGeometry(0.121, 0.006, 6, 22, Math.PI * 1.18),
      valkGoldFiligreeMat
    );
    goldEdge.rotation.y = Math.PI / 2;
    goldEdge.rotation.z = -0.18;
    goldEdge.position.set(sx * 0.161, 0.518, 0.008);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.038, 0.016), valkGoldFiligreeMat);
    buckle.position.set(sx * 0.144, 0.535, 0.105);
    buckle.rotation.x = -0.35;
    // Gold wing chest filigree flaring from sternum toward collarbone
    for (let w = 0; w < 3; w++) {
      const feather = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.008, 0.088 - w * 0.018, 4, 8),
        valkGoldFiligreeMat
      );
      feather.position.set(sx * (0.056 + w * 0.022), 0.488 - w * 0.018, 0.132 - w * 0.008);
      feather.rotation.z = sx * (0.85 + w * 0.22);
      feather.rotation.x = -0.14;
      valkyrieTopGroup.add(feather);
    }
    valkyrieTopGroup.add(strap, goldEdge, buckle);
  }
  // Central sternum gold emblem & subtle collar rim
  const sternumCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), valkGoldFiligreeMat);
  sternumCrest.scale.set(0.95, 1.35, 0.48);
  sternumCrest.position.set(0, 0.478, 0.138);
  const valkNeckRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.008, 6, 18),
    valkGoldFiligreeMat
  );
  valkNeckRim.rotation.x = Math.PI / 2 - 0.12;
  valkNeckRim.position.set(0, 0.618, 0.008);
  valkyrieTopGroup.add(sternumCrest, valkNeckRim);
  valkyrieTopGroup.visible = false;

  // Hoodie Folded Back Hood
  const hoodieCollarGroup = new THREE.Group();
  const hoodBack = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.036, 8, 16), torsoMat);
  hoodBack.rotation.x = Math.PI / 2 - 0.32;
  hoodBack.position.set(0, 0.625, -0.036);
  hoodieCollarGroup.add(hoodBack);
  hoodieCollarGroup.visible = false;

  // Tactical Keffiyeh Scarf (Commando)
  const scarfGroup = new THREE.Group();
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, metalness: 0.02 });
  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.034, 8, 16), scarfMat);
  scarfWrap.rotation.x = Math.PI / 2 + 0.16;
  scarfWrap.position.set(0, 0.642, 0.01);
  const scarfBib = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.15, 5), scarfMat);
  scarfBib.rotation.x = Math.PI - 0.18;
  scarfBib.scale.set(1.2, 1, 0.35);
  scarfBib.position.set(0, 0.55, 0.108);
  scarfGroup.add(scarfWrap, scarfBib);
  scarfGroup.visible = false;

  // Leather Shoulder Harness Straps (Classic Survivor & Rangers)
  const harnessGroup = new THREE.Group();
  for (const sx of [-0.115, 0.115]) {
    const hStrapChest = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.44, 0.245), beltMat);
    hStrapChest.position.set(sx, 0.39, 0.004);
    harnessGroup.add(hStrapChest);
  }
  harnessGroup.visible = false;

  // Advanced Level 1 / 2 / 3 Ballistic Tactical Vest (Distinct visual progression!)
  const vestGroup = new THREE.Group();
  const vestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.172, 0.34, 16), armorMat);
  vestPlate.scale.set(1.12, 1, 0.74);
  vestPlate.position.set(0, 0.38, 0.004);
  vestGroup.add(vestPlate);

  for (const sx of [-0.11, 0.11]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.105, 0.2), pouchMat);
    strap.position.set(sx, 0.56, 0.004);
    strap.rotation.x = 0.08;
    vestGroup.add(strap);
  }

  // Lv.2+ MOLLE Plate Carrier Pouches & Admin Panel
  const vestLv2Details = new THREE.Group();
  for (const mx of [-0.078, 0, 0.078]) {
    const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.046), pouchMat);
    magPouch.position.set(mx, 0.295, 0.142);
    vestLv2Details.add(magPouch);
  }
  const chestAdmin = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.082, 0.032), pouchMat);
  chestAdmin.position.set(0, 0.45, 0.148);
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.036), armorMat);
  backPlate.position.set(0, 0.39, -0.128);
  vestLv2Details.add(chestAdmin, backPlate);
  vestGroup.add(vestLv2Details);

  // Lv.3 Heavy Military Ballistic Collar, Shoulder Pauldrons, Side Plates & Groin Guard
  const vestLv3Details = new THREE.Group();
  const neckCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.126, 0.148, 0.078, 16, 1, true, Math.PI * 0.18, Math.PI * 1.64),
    armorMat
  );
  neckCollar.position.set(0, 0.59, -0.01);
  const groinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.125, 0.034), armorMat);
  groinGuard.position.set(0, 0.18, 0.132);
  groinGuard.rotation.x = 0.14;
  for (const sx of [-1, 1] as const) {
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armorMat
    );
    pauldron.scale.set(0.85, 0.9, 1.15);
    pauldron.position.set(sx * 0.205, 0.55, 0.0);
    pauldron.rotation.z = sx * -0.42;
    const sidePlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.14), pouchMat);
    sidePlate.position.set(sx * 0.198, 0.34, 0.0);
    vestLv3Details.add(pauldron, sidePlate);
  }
  vestLv3Details.add(neckCollar, groinGuard);
  vestGroup.add(vestLv3Details);

  // Seamless Anatomical Shoulder Sockets (tucked cleanly inside deltoid/sleeve seam)
  const shoulderGeo = new THREE.SphereGeometry(0.052, 14, 12);
  shoulderGeo.scale(0.68, 0.92, 0.78);
  const shoulderL = new THREE.Mesh(shoulderGeo, torsoMat);
  shoulderL.position.set(-0.172, 0.525, 0.002);
  const shoulderR = new THREE.Mesh(shoulderGeo, torsoMat);
  shoulderR.position.set(0.172, 0.525, 0.002);

  // 4. Contoured Tactical Backpack (Lv.1 / Lv.2 / Lv.3)
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.37, -0.185);
  const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.124, 0.19, 6, 12), bagMat);
  packBody.scale.set(1.12, 1, 0.68);
  packBody.castShadow = castShadow;
  const packFlap = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.056, 4, 10), bagAccentMat);
  packFlap.scale.set(1.15, 1, 0.72);
  packFlap.position.set(0, 0.125, -0.02);
  const packPocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.056, 4, 8), bagAccentMat);
  packPocket.position.set(0, -0.088, -0.09);
  backpack.add(packBody, packFlap, packPocket);

  // 5. Unified Sculpted 3D Human Head & Neck (Vertex-sculpted cranium, sockets, cheekbones, jaw & chin)
  const neckProfile = [
    new THREE.Vector2(0.076, 0.0),
    new THREE.Vector2(0.054, 0.042),
    new THREE.Vector2(0.05, 0.095),
    new THREE.Vector2(0.053, 0.14),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckProfile, 16), skinMat);
  neck.position.set(0, 0.625, 0.004);

  const headGeoMale = getCachedHeadGeometry(false);
  const headGeoFemale = getCachedHeadGeometry(true);
  const facePlateGeoMale = getCachedFacePlateGeometry(false);
  const facePlateGeoFemale = getCachedFacePlateGeometry(true);
  const hairCapGeoMale = getCachedHairCapGeometry(false);
  const hairCapGeoFemale = getCachedHairCapGeometry(true);
  const head = new THREE.Mesh(headGeoMale, skinMat);
  head.position.set(0, 0.824, 0.002);
  head.castShadow = castShadow;

  // Expressive Anatomical 3D Eyes seated cleanly inside sculpted orbital sockets
  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xdfdad5,
    roughness: 0.34,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x3b2314,
    map: getRealisticIrisTexture(),
    roughness: 0.14,
    metalness: 0.05,
    envMapIntensity: 0.65,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x070709 });

  const eyesGroup = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const ex = side * 0.0335;
    const eyePivot = new THREE.Group();
    eyePivot.position.set(ex, 0.829, 0.097);
    eyePivot.rotation.y = side * 0.12;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0132, 14, 12), scleraMat);
    sclera.scale.set(1.06, 0.64, 0.5);

    const iris = new THREE.Mesh(new THREE.CylinderGeometry(0.0066, 0.0066, 0.0028, 14), irisMat);
    iris.rotation.x = Math.PI / 2;
    iris.position.set(0, 0, 0.0059);

    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.0033, 10), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(0, 0, 0.0063);

    const upperLid = new THREE.Mesh(
      new THREE.TorusGeometry(0.0145, 0.0024, 6, 12, Math.PI * 0.86),
      skinMat
    );
    upperLid.rotation.x = Math.PI * 0.28;
    upperLid.rotation.z = Math.PI * 0.07;
    upperLid.position.set(0, 0.0052, 0.0032);

    const lowerLid = new THREE.Mesh(
      new THREE.TorusGeometry(0.014, 0.0018, 5, 10, Math.PI * 0.78),
      skinMat
    );
    lowerLid.rotation.x = -Math.PI * 0.24;
    lowerLid.rotation.z = Math.PI * 1.11;
    lowerLid.position.set(0, -0.0056, 0.0028);

    const lashRim = new THREE.Mesh(new THREE.TorusGeometry(0.0142, 0.0014, 5, 10, Math.PI * 0.74), hairMat);
    lashRim.rotation.x = Math.PI * 0.36;
    lashRim.rotation.z = Math.PI * 0.13;
    lashRim.position.set(0, 0.0044, 0.0041);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0031, 0.025, 4, 8), hairMat);
    brow.rotation.z = Math.PI / 2 - side * 0.1;
    brow.scale.set(0.76, 1.0, 0.56);
    brow.position.set(side * 0.0014, 0.0182, 0.0108);

    eyePivot.add(sclera, iris, pupil, upperLid, lowerLid, lashRim, brow);
    eyesGroup.add(eyePivot);
  }

  // Sculpted Anatomical Nose (flush with sculpted nasal bridge)
  const noseGroup = new THREE.Group();
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.024, 6, 10), skinMat);
  noseBridge.scale.set(0.78, 1.0, 0.78);
  noseBridge.rotation.x = -0.24;
  noseBridge.position.set(0, 0.812, 0.1045);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0086, 12, 10), skinMat);
  noseTip.scale.set(0.95, 0.82, 0.88);
  noseTip.position.set(0, 0.793, 0.111);
  for (const nx of [-0.0072, 0.0072]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 8, 8), skinMat);
    wing.position.set(nx, 0.791, 0.103);
    noseGroup.add(wing);
  }
  noseGroup.add(noseBridge, noseTip);

  // Natural Sculpted 3D Lips conforming to lower face curvature
  const lipsGroup = new THREE.Group();
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.019, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.scale.set(0.65, 1.0, 0.62);
  upperLip.position.set(0, 0.761, 0.0945);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0043, 0.016, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.scale.set(0.68, 1.0, 0.65);
  lowerLip.position.set(0, 0.753, 0.0925);
  lipsGroup.add(upperLip, lowerLip);

  // Sculpted Male Beard & Mustache fitted cleanly to the sculpted jaw
  const beardGroup = new THREE.Group();
  const beardMat = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: getHairStrandBumpTexture(),
    bumpScale: 0.008,
    envMapIntensity: 0.2,
  });
  const jawBeard = new THREE.Mesh(headGeoMale, beardMat);
  jawBeard.scale.set(1.015, 0.56, 1.02);
  jawBeard.position.set(0, 0.768, 0.003);
  const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.022, 4, 8), beardMat);
  mustache.rotation.z = Math.PI / 2;
  mustache.position.set(0, 0.769, 0.097);
  beardGroup.add(jawBeard, mustache);
  beardGroup.visible = false;

  // Half-Face Tactical Respirator Mask (Man White Tactical & Cyber Nova)
  const halfMaskGroup = new THREE.Group();
  const halfMaskMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.45 });
  const halfMaskShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 16, 12, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.36, Math.PI * 0.5),
    halfMaskMat
  );
  halfMaskShell.scale.set(0.92, 0.9, 1.08);
  halfMaskShell.position.set(0, 0.79, 0.036);
  const maskFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 10), armorMat);
  maskFilter.rotation.x = Math.PI / 2;
  maskFilter.position.set(0, 0.76, 0.125);
  halfMaskGroup.add(halfMaskShell, maskFilter);
  halfMaskGroup.visible = false;

  // 5 Distinct Hairstyles (Short Quiff, Ponytail, Long Straight, Wavy Two-Tone Bob, Billowing Fiery Flame Locks)
  const hairTipMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.76, metalness: 0.06 });
  const flameMidMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.72,
    metalness: 0.05,
    emissive: 0xc2410c,
    emissiveIntensity: 0.12,
  });

  const hairBack = new THREE.Mesh(hairCapGeoMale, hairMat);
  hairBack.scale.set(1, 1, 1);
  hairBack.rotation.set(0, 0, 0);
  hairBack.position.set(0, 0.824, 0.002);
  const hairTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.086, 6, 12), hairMat);
  hairTop.rotation.x = Math.PI / 2 - 0.18;
  hairTop.scale.set(1.12, 1, 0.66);
  hairTop.position.set(0, 0.896, 0.02);
  const hairFringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.104, 6, 10), hairMat);
  hairFringe.rotation.z = Math.PI / 2;
  hairFringe.scale.set(0.64, 1.0, 0.64);
  hairFringe.position.set(0, 0.878, 0.082);
  const sideburnGeo = new THREE.CapsuleGeometry(0.011, 0.046, 4, 8);
  const sideburnL = new THREE.Mesh(sideburnGeo, hairMat);
  sideburnL.position.set(-0.089, 0.818, 0.02);
  const sideburnR = new THREE.Mesh(sideburnGeo, hairMat);
  sideburnR.position.set(0.089, 0.818, 0.02);

  const hairPonytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.24, 6, 10), hairMat);
  hairPonytail.rotation.x = 0.24;
  hairPonytail.position.set(0, 0.75, -0.138);
  hairPonytail.visible = false;

  // Long Straight Hair framing shoulders & back
  const longHairGroup = new THREE.Group();
  const longBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.28, 8, 12), hairMat);
  longBack.scale.set(1.12, 1, 0.56);
  longBack.position.set(0, 0.69, -0.092);
  const longSideGeo = new THREE.CapsuleGeometry(0.032, 0.24, 6, 10);
  const longSideL = new THREE.Mesh(longSideGeo, hairMat);
  longSideL.position.set(-0.094, 0.72, 0.015);
  longSideL.rotation.z = 0.08;
  const longSideR = new THREE.Mesh(longSideGeo, hairMat);
  longSideR.position.set(0.094, 0.72, 0.015);
  longSideR.rotation.z = -0.08;
  longHairGroup.add(longBack, longSideL, longSideR);
  longHairGroup.visible = false;

  // Wavy Two-Tone Shoulder Bob (Neon Idol lavender->cyan, Cyber Nova cyan) + Gold Hoop Earrings
  const wavyBobGroup = new THREE.Group();
  for (const sx of [-1, 1]) {
    const waveTop = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), hairMat);
    waveTop.scale.set(0.75, 1.35, 1.15);
    waveTop.position.set(sx * 0.104, 0.835, -0.005);
    const waveTip = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), hairTipMat);
    waveTip.scale.set(0.82, 1.38, 1.2);
    waveTip.position.set(sx * 0.112, 0.74, -0.01);
    const earring = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.003, 6, 14), goldTrimMat);
    earring.rotation.y = Math.PI / 2;
    earring.position.set(sx * 0.112, 0.768, 0.012);
    wavyBobGroup.add(waveTop, waveTip, earring);
  }
  const bobBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.096, 0.12, 8, 12), hairTipMat);
  bobBack.scale.set(1.16, 1, 0.72);
  bobBack.position.set(0, 0.745, -0.065);
  wavyBobGroup.add(bobBack);
  wavyBobGroup.visible = false;

  // Fiery Cascading Flame Hair (Sculpted curved red -> orange -> amber-gold ribbon plumes matching reference!)
  const flameHairGroup = new THREE.Group();
  const flameRedMat = new THREE.MeshStandardMaterial({
    color: 0xd9260f,
    roughness: 0.72,
    metalness: 0.05,
    bumpMap: getHairStrandBumpTexture(),
    bumpScale: 0.012,
    emissive: 0x7c1506,
    emissiveIntensity: 0.14,
  });
  const flameAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.68,
    metalness: 0.06,
    bumpMap: getHairStrandBumpTexture(),
    bumpScale: 0.01,
    emissive: 0xb45309,
    emissiveIntensity: 0.16,
  });
  // Soft crimson crown volume hugging top & temples naturally
  const crownHairL = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.16, 8, 12), flameRedMat);
  crownHairL.position.set(-0.072, 0.855, 0.025);
  crownHairL.rotation.set(0.28, 0.18, 0.42);
  const crownHairR = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.16, 8, 12), flameRedMat);
  crownHairR.position.set(0.072, 0.855, 0.025);
  crownHairR.rotation.set(0.28, -0.18, -0.42);
  flameHairGroup.add(crownHairL, crownHairR);

  // Sculpted flowing curved ribbon locks fanning down shoulders & back
  const lockCount = 11;
  for (let i = 0; i < lockCount; i++) {
    const t = (i / (lockCount - 1)) * 2 - 1; // -1 .. +1
    const absT = Math.abs(t);
    const topX = t * 0.105;
    const midX = t * (0.195 + absT * 0.065);
    const tipX = t * (0.285 + absT * 0.10);
    const lenY = 0.56 - absT * 0.12;
    const backZ = -0.078 - (1 - absT) * 0.042 - (i % 2) * 0.018;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(topX, 0.875 - absT * 0.045, backZ + 0.025),
      new THREE.Vector3(midX * 0.82, 0.72 - absT * 0.05, backZ - 0.015),
      new THREE.Vector3(midX, 0.54 - absT * 0.04, backZ - 0.032),
      new THREE.Vector3(tipX, 0.88 - lenY - 0.10, backZ - 0.045),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.026 + (1 - absT) * 0.012, 7, false);
    const mat = i % 3 === 0 ? flameRedMat : i % 3 === 1 ? flameMidMat : flameAmberMat;
    const strand = new THREE.Mesh(tubeGeo, mat);
    strand.scale.set(1.15, 1.0, 0.58);
    flameHairGroup.add(strand);
  }
  // Framing face tendrils sweeping gracefully beside cheekbones
  for (const sx of [-1, 1] as const) {
    const tendrilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.092, 0.86, 0.048),
      new THREE.Vector3(sx * 0.112, 0.74, 0.052),
      new THREE.Vector3(sx * 0.128, 0.62, 0.028),
      new THREE.Vector3(sx * 0.155, 0.50, -0.01),
    ]);
    const tendril = new THREE.Mesh(
      new THREE.TubeGeometry(tendrilCurve, 10, 0.016, 6, false),
      flameMidMat
    );
    flameHairGroup.add(tendril);
  }
  flameHairGroup.visible = false;

  // Forged Antique Bronze-Gold Sunburst Halo Crown (Solar Valkyrie)
  const haloCrownGroup = new THREE.Group();
  const bronzeCrownMat = new THREE.MeshStandardMaterial({
    color: 0xc29346,
    roughness: 0.30,
    metalness: 0.86,
    envMapIntensity: 1.4,
  });
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.010, 8, 32), bronzeCrownMat);
  haloRing.position.set(0, 0.89, -0.068);
  const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.0045, 6, 28), bronzeCrownMat);
  haloInner.position.set(0, 0.89, -0.066);
  haloCrownGroup.add(haloRing, haloInner);
  for (let r = 0; r < 11; r++) {
    const a = ((r - 5) / 5) * (Math.PI * 0.54);
    const rayLen = r % 2 === 0 ? 0.105 : 0.062;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.011, rayLen, 5), bronzeCrownMat);
    ray.position.set(Math.sin(a) * (0.165 + rayLen * 0.42), 0.89 + Math.cos(a) * (0.165 + rayLen * 0.42), -0.068);
    ray.rotation.z = -a;
    haloCrownGroup.add(ray);
  }
  haloCrownGroup.visible = false;

  // Wide-Brimmed Tactical Boonie Hat (Commando)
  const boonieGroup = new THREE.Group();
  const boonieCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.118, 0.078, 18), capMat);
  boonieCrown.position.set(0, 0.904, 0.004);
  const boonieBand = new THREE.Mesh(new THREE.CylinderGeometry(0.119, 0.12, 0.022, 18), beltMat);
  boonieBand.position.set(0, 0.875, 0.004);
  const boonieBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.205, 0.014, 22), capMat);
  boonieBrim.position.set(0, 0.865, 0.006);
  boonieGroup.add(boonieCrown, boonieBand, boonieBrim);
  boonieGroup.rotation.x = -0.05;
  boonieGroup.visible = false;

  // Sleek Tactical Sunglasses tucked naturally across bridge & temples
  const shadesGroup = new THREE.Group();
  const shadesLensMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.14,
    metalness: 0.72,
    envMapIntensity: 0.65,
  });
  const shadesFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.78,
  });
  for (const sx of [-0.035, 0.035]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.006), shadesLensMat);
    lens.position.set(sx, 0.828, 0.111);
    lens.rotation.y = sx < 0 ? -0.14 : 0.14;
    const rimTop = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.004, 0.008), shadesFrameMat);
    rimTop.position.set(sx, 0.839, 0.111);
    rimTop.rotation.y = sx < 0 ? -0.14 : 0.14;
    const templeArm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.092), shadesFrameMat);
    templeArm.position.set(sx < 0 ? -0.059 : 0.059, 0.833, 0.065);
    shadesGroup.add(lens, rimTop, templeArm);
  }
  const shadesBridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.006), shadesFrameMat);
  shadesBridge.position.set(0, 0.835, 0.113);
  shadesGroup.add(shadesBridge);
  shadesGroup.visible = false;

  // Warrior Headband
  const headbandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75, metalness: 0.05 });
  const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.118, 0.03, 18), headbandMat);
  headband.scale.set(0.9, 1, 0.99);
  headband.position.set(0, 0.875, 0.006);
  headband.visible = false;

  // Sleek anatomical ears seated just proud of the sculpted temples for authentic 3/4 silhouette
  const earGeo = new THREE.SphereGeometry(0.026, 12, 10);
  earGeo.scale(0.42, 1.18, 0.62);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.095, 0.818, -0.004);
  earL.rotation.set(0.14, -0.28, -0.1);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.095, 0.818, -0.004);
  earR.rotation.set(0.14, 0.28, 0.1);

  // Conforming sculpted front-face PBR overlay (shares exact head sculpt & pivot for zero seam/drift)
  const facePlate = new THREE.Mesh(facePlateGeoMale, facePlateMat);
  facePlate.scale.set(1, 1, 1);
  facePlate.position.set(0, 0.824, 0.002);
  facePlate.renderOrder = 1;
  facePlate.visible = false;

  // Cyber-Warrior Full-Face Panther Visor Mask (for kangra_obsidian)
  const visorGroup = new THREE.Group();
  const visorMask = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.82 })
  );
  visorMask.scale.set(0.91, 1.04, 1.01);
  visorMask.position.set(0, 0.818, 0.008);
  const visorEyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const visorEyeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.02, 4, 6), visorEyeMat);
  visorEyeL.rotation.z = Math.PI / 2 - 0.26;
  visorEyeL.position.set(-0.034, 0.832, 0.123);
  const visorEyeR = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.02, 4, 6), visorEyeMat);
  visorEyeR.rotation.z = Math.PI / 2 + 0.26;
  visorEyeR.position.set(0.034, 0.832, 0.123);
  visorGroup.add(visorMask, visorEyeL, visorEyeR);
  visorGroup.visible = false;

  // Ballistic Kevlar Helmet + Signature Lv.3 Spetsnaz Slit Visor Shield & Chinstrap
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetMat
  );
  helmet.scale.set(0.95, 1.01, 1.04);
  helmet.position.set(0, 0.848, 0.002);
  helmet.castShadow = castShadow;

  const helmetRim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.008, 8, 24), armorMat);
  helmetRim.rotation.x = Math.PI / 2;
  helmetRim.position.set(0, -0.015, 0);
  // Lv.2+ Tactical ACH Side Rails, NVG Shroud Mount & Comms Earcups
  const nvgShroud = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.042, 0.018), gunMetalMat);
  nvgShroud.position.set(0, 0.052, 0.124);
  nvgShroud.rotation.x = -0.32;
  const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.270, 0.016, 0.056), armorMat);
  sideRail.position.set(0, 0.014, 0.005);
  const helmLv2Group = new THREE.Group();
  helmLv2Group.add(nvgShroud, sideRail);
  for (const sx of [-1, 1] as const) {
    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.030, 0.022, 12), armorMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(sx * 0.122, -0.026, 0.0);
    helmLv2Group.add(earCup);
  }

  // Lv.3 Spetsnaz Altyn Heavy Titanium Face Shield + Rivets + Rear Counterweight + Comms Antenna
  const spetsnazVisorGroup = new THREE.Group();
  const visorPlateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.78 });
  const visorUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.130, 0.132, 0.038, 20, 1, false, -0.95, 1.9),
    visorPlateMat
  );
  visorUpper.position.set(0, -0.002, 0.012);
  const visorLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.126, 0.054, 20, 1, false, -0.92, 1.84),
    visorPlateMat
  );
  visorLower.position.set(0, -0.058, 0.012);
  const visorSlitBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.124, 0.124, 0.020, 18, 1, false, -0.85, 1.7),
    new THREE.MeshBasicMaterial({ color: 0x05070a })
  );
  visorSlitBack.position.set(0, -0.028, 0.010);
  const rearCounterweight = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.052, 0.038), gunMetalMat);
  rearCounterweight.position.set(0, 0.018, -0.126);
  const commsAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.16, 6), gunMetalMat);
  commsAntenna.position.set(-0.118, 0.075, -0.045);
  commsAntenna.rotation.z = 0.08;
  const chinstrap = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.009, 6, 18, Math.PI), beltMat);
  chinstrap.rotation.y = Math.PI / 2;
  chinstrap.rotation.z = Math.PI * 0.92;
  chinstrap.position.set(0, -0.068, 0.016);
  spetsnazVisorGroup.add(visorUpper, visorLower, visorSlitBack, rearCounterweight, commsAntenna, chinstrap);
  spetsnazVisorGroup.visible = false;

  helmet.add(helmetRim, helmLv2Group, spetsnazVisorGroup);

  // Contoured Domed Tactical Cap / Himachali Pahadi Topi (zero soup-can cylinder!)
  const capGroup = new THREE.Group();
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.116, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capMat
  );
  capDome.scale.set(0.93, 0.92, 1.03);
  capDome.position.set(0, 0.858, -0.002);
  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), capBandMat);
  capButton.position.set(0, 0.964, -0.002);
  const capPatti = new THREE.Mesh(new THREE.CylinderGeometry(0.111, 0.114, 0.024, 22), capBandMat);
  capPatti.scale.set(0.93, 1, 1.03);
  capPatti.position.set(0, 0.858, -0.001);
  const capBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.132, 0.009, 18, 1, false, -0.78, 1.56),
    capMat
  );
  capBrim.scale.set(0.94, 1, 1.18);
  capBrim.rotation.x = 0.08;
  capBrim.position.set(0, 0.848, 0.044);
  capGroup.add(capDome, capButton, capPatti, capBrim);
  capGroup.rotation.x = -0.05;

  // 6. Articulated Anatomical Arms (Shoulder -> UpperArm -> ElbowPivot -> Forearm -> Wrist -> Gloved Hand)
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.68,
    metalness: 0.14,
    envMapIntensity: 0.35,
  });
  const upperArmProfile = [
    new THREE.Vector2(0.043, -0.24),
    new THREE.Vector2(0.054, -0.14),
    new THREE.Vector2(0.059, -0.05),
    new THREE.Vector2(0.057, 0.015),
  ];
  const forearmProfile = [
    new THREE.Vector2(0.032, -0.225),
    new THREE.Vector2(0.039, -0.13),
    new THREE.Vector2(0.046, -0.045),
    new THREE.Vector2(0.043, 0.015),
  ];
  const upperArmGeo = new THREE.LatheGeometry(upperArmProfile, 14);
  const forearmGeo = new THREE.LatheGeometry(forearmProfile, 14);
  const sleeveCuffGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.028, 12);
  const wristWatchGeo = new THREE.CylinderGeometry(0.036, 0.035, 0.03, 12);
  const palmGeo = new THREE.CapsuleGeometry(0.024, 0.036, 6, 10);
  const thumbGeo = new THREE.CapsuleGeometry(0.01, 0.024, 4, 6);

  const buildArticulatedArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.205, 0.532, 0.006);

    const upper = new THREE.Mesh(upperArmGeo, torsoMat);
    upper.castShadow = castShadow;
    const sleeveCuff = new THREE.Mesh(sleeveCuffGeo, torsoMat);
    sleeveCuff.position.set(0, -0.215, 0);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.242, 0);
    const elbowPad = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.038, 6, 8), armorMat);
    elbowPad.scale.set(0.92, 1.0, 0.85);
    elbowPad.position.set(0, -0.008, -0.014);

    const fore = new THREE.Mesh(forearmGeo, skinMat);
    fore.castShadow = castShadow;
    const cuff = new THREE.Mesh(wristWatchGeo, armorMat);
    cuff.position.set(0, -0.21, 0);

    const handPivot = new THREE.Group();
    handPivot.position.set(0, -0.238, 0);
    const palm = new THREE.Mesh(palmGeo, gloveMat);
    palm.scale.set(0.75, 1.0, 1.05);
    palm.position.set(0, -0.026, 0.004);
    const thumb = new THREE.Mesh(thumbGeo, gloveMat);
    thumb.position.set(-side * 0.022, -0.022, 0.016);
    thumb.rotation.z = side * 0.52;
    thumb.rotation.x = 0.3;
    handPivot.add(palm, thumb);

    elbowPivot.add(elbowPad, fore, cuff, handPivot);
    // Sculpted X-Suit forearm bracer / gauntlet (toggled visible on armored X-Suits)
    const bracerG = new THREE.Group();
    const vambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.165, 10), xsuitLimbDarkMat);
    vambrace.position.set(0, -0.135, 0);
    const bracerBandTop = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 6, 12), xsuitLimbTrimMat);
    bracerBandTop.rotation.x = Math.PI * 0.5;
    bracerBandTop.position.set(0, -0.06, 0);
    const bracerBandBot = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.008, 6, 12), xsuitLimbTrimMat);
    bracerBandBot.rotation.x = Math.PI * 0.5;
    bracerBandBot.position.set(0, -0.205, 0);
    const bracerFin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.15, 0.022), xsuitLimbTrimMat);
    bracerFin.position.set(side * 0.04, -0.13, -0.012);
    bracerG.add(vambrace, bracerBandTop, bracerBandBot, bracerFin);
    bracerG.visible = false;
    xsuitLimbArmorGroups.push(bracerG);
    elbowPivot.add(bracerG);
    const upperArmorG = new THREE.Group();
    const bicepBand = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.032, 12), xsuitLimbTrimMat);
    bicepBand.position.set(0, -0.115, 0);
    upperArmorG.add(bicepBand);
    upperArmorG.visible = false;
    xsuitLimbArmorGroups.push(upperArmorG);
    shoulderPivot.add(upper, sleeveCuff, elbowPivot, upperArmorG);
    return { shoulderPivot, upper, sleeveCuff, elbowPivot, fore, cuff, handPivot };
  };

  const leftArmRig = buildArticulatedArm(-1);
  const rightArmRig = buildArticulatedArm(1);
  const leftArm = leftArmRig.shoulderPivot;
  const lUpper = leftArmRig.upper;
  const lSleeveCuff = leftArmRig.sleeveCuff;
  const leftElbowPivot = leftArmRig.elbowPivot;
  const lFore = leftArmRig.fore;
  const lCuff = leftArmRig.cuff;
  const rightArm = rightArmRig.shoulderPivot;
  const rUpper = rightArmRig.upper;
  const rSleeveCuff = rightArmRig.sleeveCuff;
  const rightElbowPivot = rightArmRig.elbowPivot;
  const rFore = rightArmRig.fore;
  const rCuff = rightArmRig.cuff;

  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.145, 0.375, 0.315);

  // --- Sculpted AAA Tactical Rifle Assembly (M416 / AR / SR / SMG / LMG) ---
  // 1. Beveled Upper Receiver + chrome bolt carrier, ejection port, brass deflector, forward assist & charging handle
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.058, 0.255), gunBodyMat);
  receiver.position.set(0, 0.016, -0.025);
  const recUpperChamfer = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 0.255, 8), gunBodyMat);
  recUpperChamfer.rotation.x = Math.PI / 2;
  recUpperChamfer.position.set(0, 0.028, 0);
  const recSideRibL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.22), gunMetalMat);
  recSideRibL.position.set(0.024, 0.004, -0.005);
  const recSideRibR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.22), gunMetalMat);
  recSideRibR.position.set(-0.024, 0.004, -0.005);
  const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.072), gunRubberMat);
  ejectionPort.position.set(-0.023, 0.016, 0.022);
  const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.014, 0.062), gunChromeMat);
  boltCarrier.position.set(-0.0245, 0.016, 0.022);
  const brassDeflector = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.022, 5), gunMetalMat);
  brassDeflector.rotation.z = Math.PI / 2;
  brassDeflector.position.set(-0.028, 0.015, -0.028);
  const forwardAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.026, 6), gunMetalMat);
  forwardAssist.rotation.set(0.35, 0, Math.PI / 2);
  forwardAssist.position.set(-0.027, 0.008, -0.065);
  const chargingLatch = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.014, 0.024), gunMetalMat);
  chargingLatch.position.set(0, 0.036, -0.132);
  receiver.add(recUpperChamfer, recSideRibL, recSideRibR, ejectionPort, boltCarrier, brassDeflector, forwardAssist, chargingLatch);

  // 2. Sculpted Lower Receiver + flared magwell, trigger guard, trigger blade, selector & takedown pins
  const lowerReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.215), gunMetalMat);
  lowerReceiver.position.set(0, -0.026, -0.032);
  const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.058, 0.088), gunBodyMat);
  magwell.position.set(0, -0.018, 0.082);
  const magwellFlare = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.014, 0.096), gunMetalMat);
  magwellFlare.position.set(0, -0.048, 0.082);
  const trigGuardBot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.068), gunMetalMat);
  trigGuardBot.position.set(0, -0.046, -0.004);
  const trigGuardFront = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.03, 0.006), gunMetalMat);
  trigGuardFront.position.set(0, -0.032, 0.028);
  const triggerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.007), gunChromeMat);
  triggerBlade.position.set(0, -0.028, -0.006);
  triggerBlade.rotation.x = 0.28;
  const selectorL = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.009, 0.022), gunChromeMat);
  selectorL.position.set(0, -0.004, -0.055);
  selectorL.rotation.x = -0.35;
  for (const pz of [-0.086, 0.042]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 6), gunChromeMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.012, pz);
    lowerReceiver.add(pin);
  }
  lowerReceiver.add(magwell, magwellFlare, trigGuardBot, trigGuardFront, triggerBlade, selectorL);

  // 3. Octagonal Ventilated M-LOK / Quad-Rail Handguard + PEQ-15 Laser + Angled Foregrip + Front Gas Block/Sight
  const handguard = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.029, 0.285, 8), gunBodyMat);
  handguard.rotation.x = Math.PI / 2;
  handguard.position.set(0, 0.016, 0.248);
  const deltaRing = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.032, 12), gunMetalMat);
  deltaRing.position.set(0, -0.145, 0);
  handguard.add(deltaRing);
  // Ventilated cooling slot rings & dark M-LOK side panels (note: local +Y = weapon +Z, local -Z = weapon +Y after rx=PI/2)
  for (let i = 0; i < 6; i++) {
    const hy = -0.105 + i * 0.042;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0295, 0.0295, 0.014, 8), gunMetalMat);
    collar.position.set(0, hy, 0);
    handguard.add(collar);
  }
  const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.26, 0.014), gunMetalMat);
  bottomRail.position.set(0, 0, 0.028);
  handguard.add(bottomRail);
  for (const sx of [-0.028, 0.028]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.24, 0.018), gunMetalMat);
    sideRail.position.set(sx, 0.01, 0);
    handguard.add(sideRail);
  }
  // Tactical PEQ-15 laser box & side flashlight pod
  const peqBox = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.028), gunRubberMat);
  peqBox.position.set(-0.036, 0.082, -0.008);
  const peqLens = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8), gunLensMat);
  peqLens.position.set(-0.036, 0.119, -0.012);
  const tacLight = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.078, 8), gunMetalMat);
  tacLight.position.set(0.036, 0.088, -0.004);
  // Sleek low-profile Angled Foregrip (AFG) for realistic tactical grip
  const afgShape = new THREE.Shape();
  afgShape.moveTo(-0.062, 0);
  afgShape.lineTo(0.068, 0);
  afgShape.lineTo(0.056, 0.018);
  afgShape.lineTo(-0.018, 0.042);
  afgShape.lineTo(-0.062, 0.028);
  afgShape.closePath();
  const afgGeo = new THREE.ExtrudeGeometry(afgShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
  afgGeo.translate(0, 0, -0.014);
  const afgMesh = new THREE.Mesh(afgGeo, gunRubberMat);
  afgMesh.rotation.set(Math.PI / 2, Math.PI / 2, 0);
  afgMesh.position.set(0, -0.015, 0.032);
  // Front gas block & flip-up front iron sight post
  const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.048), gunMetalMat);
  gasBlock.position.set(0, 0.162, -0.004);
  const frontSightPost = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.036), gunMetalMat);
  frontSightPost.position.set(0, 0.145, -0.036);
  handguard.add(peqBox, peqLens, tacLight, afgMesh, gasBlock, frontSightPost);

  // 4. Full-length Top Picatinny Rail with machined transverse teeth + rear flip-up iron sight
  const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.011, 0.54), gunMetalMat);
  upperRail.position.set(0, 0.052, 0.115);
  for (let i = 0; i < 16; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.006, 0.014), gunRubberMat);
    tooth.position.set(0, 0.007, -0.24 + i * 0.032);
    upperRail.add(tooth);
  }
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.022), gunMetalMat);
  rearSight.position.set(0, 0.018, -0.228);
  upperRail.add(rearSight);

  // 5. Default EOTech-style Holographic / Red-Dot Reflex Sight (visible on rifles without larger scope)
  const defaultReflexOptic = new THREE.Group();
  defaultReflexOptic.position.set(0, 0.072, 0.015);
  const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.015, 0.094), gunMetalMat);
  holoBase.position.set(0, -0.006, 0);
  const holoHoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.0055, 0.062), gunMetalMat);
  holoHoodTop.position.set(0, 0.035, -0.004);
  for (const hx of [-0.019, 0.019]) {
    const holoSide = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.04, 0.062), gunMetalMat);
    holoSide.position.set(hx, 0.016, -0.004);
    defaultReflexOptic.add(holoSide);
  }
  const holoBat = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.019, 0.032), gunBodyMat);
  holoBat.position.set(0, 0.007, 0.042);
  const holoLensMat = gunLensMat.clone();
  holoLensMat.side = THREE.DoubleSide;
  holoLensMat.color.setHex(0x38bdf8);
  holoLensMat.emissive.setHex(0x0ea5e9);
  holoLensMat.emissiveIntensity = 1.15;
  holoLensMat.opacity = 0.68;
  const holoLens = new THREE.Mesh(new THREE.PlaneGeometry(0.031, 0.031), holoLensMat);
  holoLens.position.set(0, 0.017, 0.008);
  const holoDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.0032, 10),
    new THREE.MeshBasicMaterial({ color: 0xff3b5c, side: THREE.DoubleSide }),
  );
  holoDot.position.set(0, 0.017, 0.006);
  defaultReflexOptic.add(holoBase, holoHoodTop, holoBat, holoLens, holoDot);

  // 6. Ergonomic Sculpted Angled Pistol Grip with beavertail & flared heel
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.024, 0.056);
  gripShape.lineTo(0.022, 0.056);
  gripShape.lineTo(0.024, 0.015);
  gripShape.lineTo(0.014, -0.058);
  gripShape.lineTo(-0.028, -0.064);
  gripShape.lineTo(-0.022, 0.0);
  gripShape.closePath();
  const gripGeo = new THREE.ExtrudeGeometry(gripShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1 });
  gripGeo.translate(0, 0, -0.016);
  const pistolGrip = new THREE.Mesh(gripGeo, gunRubberMat);
  pistolGrip.rotation.set(0.28, Math.PI / 2, 0);
  pistolGrip.position.set(0, -0.088, -0.118);

  // 7. Tapered Free-Float Barrel & Multi-Port Muzzle Compensator Brake
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.48, 12), gunMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.018, 0.45);
  const barrelRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.028, 10), gunChromeMat);
  barrelRing.position.set(0, 0.04, 0);
  barrel.add(barrelRing);

  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.082, 10), gunMetalMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, 0.018, 0.69);
  for (let i = 0; i < 3; i++) {
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.032), gunRubberMat);
    baffle.position.set(0, -0.02 + i * 0.022, 0);
    muzzleBrake.add(baffle);
  }
  const muzzleCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.01, 8), gunRubberMat);
  muzzleCrown.position.set(0, 0.043, 0);
  muzzleBrake.add(muzzleCrown);

  // 8. Swappable Stocks — Sculpted Skeletonized SOPMOD/CTR Tactical Buttstock
  const stockTactical = new THREE.Group();
  const castleNut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.026, 10), gunMetalMat);
  castleNut.rotation.x = Math.PI / 2;
  castleNut.position.set(0, 0.022, -0.165);
  const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.22, 10), gunMetalMat);
  bufferTube.rotation.x = Math.PI / 2;
  bufferTube.position.set(0, 0.022, -0.285);
  const ctrShape = new THREE.Shape();
  ctrShape.moveTo(0.0, 0.042);
  ctrShape.lineTo(0.22, 0.042);
  ctrShape.lineTo(0.22, -0.004);
  ctrShape.lineTo(0.045, -0.095);
  ctrShape.lineTo(0.0, -0.095);
  ctrShape.closePath();
  const ctrHole = new THREE.Path();
  ctrHole.moveTo(0.038, 0.006);
  ctrHole.lineTo(0.145, 0.006);
  ctrHole.lineTo(0.048, -0.058);
  ctrHole.closePath();
  ctrShape.holes.push(ctrHole);
  const ctrGeo = new THREE.ExtrudeGeometry(ctrShape, { depth: 0.034, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1 });
  ctrGeo.translate(0, 0, -0.017);
  const ctrBody = new THREE.Mesh(ctrGeo, gunBodyMat);
  ctrBody.rotation.y = -Math.PI / 2;
  ctrBody.position.set(0, 0.006, -0.475);
  for (const cx of [-0.021, 0.021]) {
    const cheek = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.165, 8), gunMetalMat);
    cheek.rotation.x = Math.PI / 2;
    cheek.position.set(cx, 0.018, -0.375);
    stockTactical.add(cheek);
  }
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.142, 0.024), gunRubberMat);
  buttPad.position.set(0, -0.02, -0.478);
  stockTactical.add(castleNut, bufferTube, ctrBody, buttPad);

  const stockWood = new THREE.Group();
  const woodStockBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.115, 0.28), woodMat);
  woodStockBody.position.set(0, -0.025, -0.32);
  woodStockBody.rotation.x = 0.14;
  const woodButt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.122, 0.018), gunMetalMat);
  woodButt.position.set(0, -0.042, -0.455);
  stockWood.add(woodStockBody, woodButt);

  const stockSniper = new THREE.Group();
  const sniperFrame = new THREE.Mesh(ctrGeo, gunMetalMat);
  sniperFrame.rotation.y = -Math.PI / 2;
  sniperFrame.position.set(0, 0.006, -0.475);
  const cheekRiser = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.036, 0.12), gunRubberMat);
  cheekRiser.position.set(0, 0.054, -0.36);
  const sniperPad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.145, 0.026), gunRubberMat);
  sniperPad.position.set(0, -0.02, -0.478);
  stockSniper.add(sniperFrame, cheekRiser, sniperPad);

  // Handguards & LMG Shroud/Bipod
  const woodForearm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.062, 0.25), woodMat);
  woodForearm.position.set(0, 0.01, 0.26);

  const shroudVent = new THREE.Group();
  const shroudBox = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.082, 0.32), gunBodyMat);
  shroudBox.position.set(0, 0.018, 0.23);
  const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.05, 0.15), gunMetalMat);
  carryHandle.position.set(0, 0.092, 0.06);
  shroudVent.add(shroudBox, carryHandle);

  const bipod = new THREE.Group();
  for (const bx of [-0.042, 0.042]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.19, 6), gunMetalMat);
    leg.position.set(bx, -0.075, 0.44);
    leg.rotation.z = bx > 0 ? -0.22 : 0.22;
    bipod.add(leg);
  }

  // 9. Swappable Magazines — Sculpted Curved 30-Round PMAG with polymer ribs & flared floorplate
  const pmagShape = new THREE.Shape();
  pmagShape.moveTo(-0.032, 0.082);
  pmagShape.lineTo(0.036, 0.082);
  pmagShape.quadraticCurveTo(0.044, -0.01, 0.062, -0.088);
  pmagShape.lineTo(-0.006, -0.104);
  pmagShape.quadraticCurveTo(-0.022, -0.015, -0.032, 0.082);
  pmagShape.closePath();
  const pmagGeo = new THREE.ExtrudeGeometry(pmagShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 1 });
  pmagGeo.translate(0, 0, -0.016);
  const magStandard = new THREE.Mesh(pmagGeo, magMat);
  magStandard.rotation.y = -Math.PI / 2;
  magStandard.position.set(0, -0.125, 0.052);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.009, 0.04), gunRubberMat);
    rib.position.set(0.006 + i * 0.006, 0.025 - i * 0.032, 0);
    rib.rotation.z = -0.18 - i * 0.04;
    magStandard.add(rib);
  }
  const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.016, 0.044), gunMetalMat);
  magPlate.position.set(0.03, -0.098, 0);
  magPlate.rotation.z = -0.26;
  magStandard.add(magPlate);

  const magCurved = new THREE.Group();
  const mc1 = new THREE.Mesh(pmagGeo, magMat);
  mc1.rotation.set(0, -Math.PI / 2, 0);
  mc1.scale.set(1.06, 1.18, 1.04);
  mc1.position.set(0, -0.132, 0.052);
  const mcAccent = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.074), gunMetalMat);
  mcAccent.position.set(0, -0.23, 0.092);
  mcAccent.rotation.x = 0.34;
  magCurved.add(mc1, mcAccent);

  const magStick = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.2, 0.042), magMat);
  magStick.position.set(0, -0.115, 0.052);
  magStick.rotation.x = 0.08;

  const magDrum = new THREE.Group();
  const drumBox = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.11, 14), gunBodyMat);
  drumBox.rotation.z = Math.PI / 2;
  drumBox.position.set(0.03, -0.085, 0.055);
  const brassBelt = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.065), brassBeltMat);
  brassBelt.position.set(0.05, -0.01, 0.055);
  magDrum.add(drumBox, brassBelt);

  const boltHandle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.018), gunChromeMat);
  boltHandle.position.set(0.045, 0.028, -0.05);

  const scopeAttachment = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.03, 0.185, 12),
    gunMetalMat
  );
  scopeAttachment.rotation.x = Math.PI / 2;
  scopeAttachment.position.set(0, 0.096, 0.01);
  const scopeMountF = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.034), gunRubberMat);
  scopeMountF.position.set(0, 0.045, 0.024);
  const scopeMountR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.034), gunRubberMat);
  scopeMountR.position.set(0, -0.045, 0.024);
  const scopeLens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), gunLensMat);
  scopeLens.rotation.x = -Math.PI / 2;
  scopeLens.position.set(0, 0.094, 0);
  scopeAttachment.add(scopeMountF, scopeMountR, scopeLens);
  scopeAttachment.visible = false;

  const sniperScope = new THREE.Group();
  const sTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 12), gunMetalMat);
  sTube.rotation.x = Math.PI / 2;
  const sFront = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.08, 12), gunMetalMat);
  sFront.rotation.x = Math.PI / 2;
  sFront.position.z = 0.16;
  const sRear = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.068, 12), gunMetalMat);
  sRear.rotation.x = Math.PI / 2;
  sRear.position.z = -0.15;
  const sLens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 12), gunLensMat);
  sLens.position.z = 0.201;
  const sTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 8), gunChromeMat);
  sTurret.position.y = 0.028;
  sniperScope.add(sTube, sFront, sRear, sLens, sTurret);
  sniperScope.position.set(0, 0.104, 0.02);

  // Extended Weapon Silhouette Meshes (Bullpup, DP-28 Pan, Crossbow, Double Barrel, Flare, Melee Suite)
  const bullpupBody = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.115, 0.52), gunBodyMat);
  bullpupBody.position.set(0, 0.015, -0.14);
  bullpupBody.visible = false;

  const dp28Pan = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.042, 16), gunMetalMat);
  dp28Pan.position.set(0, 0.088, 0.05);
  dp28Pan.visible = false;

  const doubleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.48, 10), gunMetalMat);
  doubleBarrel.rotation.x = Math.PI / 2;
  doubleBarrel.position.set(0, -0.012, 0.44);
  doubleBarrel.visible = false;

  const crossbowGroup = new THREE.Group();
  const bowLimb = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.016, 6, 16, Math.PI * 0.88), brassBeltMat);
  bowLimb.rotation.x = Math.PI / 2;
  bowLimb.rotation.z = -Math.PI * 0.44;
  bowLimb.position.set(0, 0.02, 0.36);
  const bowBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.52, 6), chromeBoltMatFix());
  function chromeBoltMatFix() {
    return new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.75 });
  }
  bowBolt.rotation.x = Math.PI / 2;
  bowBolt.position.set(0, 0.032, 0.24);
  crossbowGroup.add(bowLimb, bowBolt);
  crossbowGroup.visible = false;

  // Dual MP7 second offhand gun
  const dualOffhandGroup = new THREE.Group();
  const dualSlide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.082, 0.34), gunBodyMat);
  dualSlide.position.set(-0.32, 0.02, 0.08);
  const dualGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.05), magMat);
  dualGrip.position.set(-0.32, -0.06, 0.03);
  dualOffhandGroup.add(dualSlide, dualGrip);
  dualOffhandGroup.visible = false;

  // Sidearm Pistol (P92/P1911/P18C/Revolvers/Deagle/Skorpion) & Flare Gun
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

  // Melee Weapons Suite: Dagger/Knife, Pan, Machete, Crowbar, Sickle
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

  const panGroup = new THREE.Group();
  const panHandle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.22), magMat);
  panHandle.position.set(0, 0, 0.06);
  const panDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.138, 0.034, 18), gunMetalMat);
  panDisc.rotation.z = Math.PI / 2;
  panDisc.position.set(0, 0.01, 0.3);
  panGroup.add(panHandle, panDisc);
  panGroup.visible = false;

  const macheteGroup = new THREE.Group();
  const macHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.04, 0.15), woodMat);
  macHandle.position.set(0, 0, 0.04);
  const macBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.068, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.88 })
  );
  macBlade.position.set(0, 0.01, 0.32);
  macheteGroup.add(macHandle, macBlade);
  macheteGroup.visible = false;

  const crowbarGroup = new THREE.Group();
  const crowShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.46, 8),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.55 })
  );
  crowShaft.rotation.x = Math.PI / 2;
  crowShaft.position.set(0, 0, 0.22);
  const crowHook = new THREE.Mesh(
    new THREE.TorusGeometry(0.05, 0.015, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.3, metalness: 0.8 })
  );
  crowHook.rotation.y = Math.PI / 2;
  crowHook.position.set(0, 0.045, 0.44);
  crowbarGroup.add(crowShaft, crowHook);
  crowbarGroup.visible = false;

  const sickleGroup = new THREE.Group();
  const sickHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.16, 8), woodMat);
  sickHandle.rotation.x = Math.PI / 2;
  sickHandle.position.set(0, 0, 0.04);
  const sickBlade = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.014, 6, 16, Math.PI * 1.15),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 })
  );
  sickBlade.rotation.y = Math.PI / 2;
  sickBlade.position.set(0, 0.04, 0.22);
  sickleGroup.add(sickHandle, sickBlade);
  sickleGroup.visible = false;

  // 3D Attachable Parts (Muzzle Suppressor/Comp, Holo/Red-Dot, Foregrip/Laser)
  const attSuppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.21, 10), magMat);
  attSuppressor.rotation.x = Math.PI / 2;
  attSuppressor.position.set(0, 0.022, 0.78);
  attSuppressor.visible = false;

  const attForegrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.04), magMat);
  attForegrip.position.set(0, -0.075, 0.28);
  attForegrip.visible = false;

  const attLaserDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 1.8, 6),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55 })
  );
  attLaserDot.rotation.x = Math.PI / 2;
  attLaserDot.position.set(0.025, -0.015, 1.25);
  attLaserDot.visible = false;

  const attHoloBox = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.044, 0.075), gunMetalMat);
  attHoloBox.position.set(0, 0.095, 0.01);
  attHoloBox.visible = false;

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.022, 0.75);

  gunGroup.add(
    receiver,
    lowerReceiver,
    handguard,
    upperRail,
    defaultReflexOptic,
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
    bullpupBody,
    dp28Pan,
    doubleBarrel,
    crossbowGroup,
    dualOffhandGroup,
    pistolGroup,
    knifeGroup,
    panGroup,
    macheteGroup,
    crowbarGroup,
    sickleGroup,
    attSuppressor,
    attForegrip,
    attLaserDot,
    attHoloBox,
    muzzlePoint
  );

  const xsuitArmorHolder = new THREE.Group();
  xsuitArmorHolder.name = 'xsuit_armor_holder';
  let activeXSuitArmor: XSuitBodyArmorRig | null = null;
  let activeXSuitKey = '';
  let currentXSuitLevel = 1;
  let hasActiveXSuit = false;
  let showConicalRonin = false;
  const conicalRoninGroup = buildConicalRoninHat();
  conicalRoninGroup.position.set(0, 0.905, 0.002);
  conicalRoninGroup.visible = false;

  upperBody.add(
    torso,
    torsoMidriff,
    waistBridge,
    collarTraps,
    collarRing,
    innerCrew,
    openJacketGroup,
    furCollarGroup,
    tieGroup,
    goldChainMesh,
    neonTopGroup,
    valkyrieTopGroup,
    hoodieCollarGroup,
    scarfGroup,
    harnessGroup,
    vestGroup,
    shoulderL,
    shoulderR,
    backpack,
    neck,
    head,
    eyesGroup,
    noseGroup,
    lipsGroup,
    beardGroup,
    halfMaskGroup,
    hairBack,
    hairTop,
    hairFringe,
    sideburnL,
    sideburnR,
    hairPonytail,
    longHairGroup,
    wavyBobGroup,
    flameHairGroup,
    haloCrownGroup,
    boonieGroup,
    shadesGroup,
    headband,
    earL,
    earR,
    facePlate,
    visorGroup,
    helmet,
    capGroup,
    conicalRoninGroup,
    xsuitArmorHolder,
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
    wPos.setZ(i, vz - nx * nx * 0.24);
  }
  wingGeo.computeVertexNormals();
  const canopy = new THREE.Mesh(wingGeo, canopyMat);
  canopy.castShadow = castShadow;

  const intakeBar = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.14, 0.24), canopyRimMat);
  intakeBar.position.set(0, 2.45, 0.78);
  parachute.add(canopy, intakeBar);

  for (const sx of [-2.22, 2.22]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 1.72), canopyRimMat);
    fin.position.set(sx, 2.12, -0.22);
    fin.rotation.z = sx > 0 ? 0.22 : -0.22;
    parachute.add(fin);
  }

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

  const markerMat = new THREE.SpriteMaterial({
    map: getSquadBadgeTexture(1, false),
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const teamMarker = new THREE.Sprite(markerMat);
  teamMarker.position.set(0, 2.38, 0);
  teamMarker.scale.set(0.62, 0.62, 1);
  teamMarker.renderOrder = 10;
  teamMarker.visible = false;
  root.add(teamMarker);

  let currentFaceTex: THREE.Texture | null = null;
  let hasCustomFace = false;
  let portraitLoadGen = 0;
  let activePortraitKey: FaceArchetypeKey | null = null;
  let activeMaskedSuit = false;
  let isDead = false;
  let deathProgress = 0;
  let isKnocked = false;
  let isUnarmed = false;
  let isFreefalling = false;
  let isParachuting = false;
  let isSwimming = false;
  let isSeated = false;
  let isAirborne = false;
  let landingImpactAmt = 0;
  let landingFlipProg = 0;
  let skyDiveFactor = 0;
  let skySteerBank = 0;
  let chuteOpenProg = 1;
  let lobbyStance = false;
  let currentPosture: PlayerPosture = 'stand';
  let activeGunTint: number | null = null;
  let currentVestLevel = 2;
  let currentHelmetLevel = 2;
  let currentBagLevel = 1;
  let currentHasScope = false;
  let currentWeaponId: WeaponId = 'm416lite';
  let currentAttachments: EquippedAttachments = { ...DEFAULT_EQUIPPED_ATTACHMENTS };
  let showCapProminently = false;
  let showBoonieHat = false;
  let showSpetsnazVisor = false;
  let currentPeekLean = 0;
  let activeEmote: EmoteId | null = null;
  let emotePhaseSec = 0;
  let lastSkinId = skinId;
  let lastCreatureId = creatureId;
  let lastEquippedSkins: Partial<EquippedSkins> | undefined;

  const applyPose = () => {
    const leanAbs = Math.abs(currentPeekLean);
    leftLeg.scale.y = 1;
    rightLeg.scale.y = 1;
    contactShadow.visible = !isFreefalling && !isParachuting && !isSwimming;

    if (isDead) {
      const p = THREE.MathUtils.clamp(deathProgress, 0, 1);
      const ease = 1 - Math.pow(1 - p, 2.4);
      // PUBG/BGMI backward crumple onto terrain with splayed arms
      bodyPivot.rotation.set(-ease * (Math.PI * 0.48), 0, ease * 0.14);
      bodyPivot.position.set(0, THREE.MathUtils.lerp(isKnocked ? 0.42 : 0.0, 0.15, ease), ease * 0.34);
      upperBody.rotation.set(ease * 0.24, 0, 0);
      upperBody.position.set(0, 0.91, 0);
      leftLeg.rotation.set(-ease * 0.18, 0, -0.06 - ease * 0.12);
      rightLeg.rotation.set(-ease * 0.08, 0, 0.06 + ease * 0.16);
      leftKneePivot.rotation.set(ease * 0.34, 0, 0);
      rightKneePivot.rotation.set(ease * 0.22, 0, 0);
      leftArm.rotation.set(-0.2 + ease * 0.4, 0, -0.35 - ease * 0.55);
      rightArm.rotation.set(-0.1 + ease * 0.45, 0, 0.35 + ease * 0.65);
      leftElbowPivot.rotation.set(-0.35, 0, 0);
      rightElbowPivot.rotation.set(-0.28, 0, 0);
      gunGroup.visible = false;
      teamMarker.visible = false;
      return;
    }

    if (isKnocked) {
      bodyPivot.rotation.set(1.16, 0, 0);
      bodyPivot.position.set(0, 0.44, -0.12);
      upperBody.rotation.set(-0.18, 0, 0);
      upperBody.position.set(0, 0.92, 0);
      leftLeg.rotation.set(0.18, 0, -0.06);
      rightLeg.rotation.set(0.18, 0, 0.06);
      leftKneePivot.rotation.set(0.55, 0, 0);
      rightKneePivot.rotation.set(0.45, 0, 0);
      leftArm.rotation.set(-0.85, 0, -0.18);
      rightArm.rotation.set(-0.85, 0, 0.18);
      leftElbowPivot.rotation.set(-1.25, 0, 0);
      rightElbowPivot.rotation.set(-1.25, 0, 0);
      gunGroup.visible = false;
      return;
    }

    if (isSwimming) {
      gunGroup.visible = false;
      bodyPivot.rotation.set(1.28, 0, 0);
      bodyPivot.position.set(0, 0.48, -0.18);
      upperBody.rotation.set(-0.22, 0, 0);
      upperBody.position.set(0, 0.91, 0);
      leftKneePivot.rotation.set(0.22, 0, 0);
      rightKneePivot.rotation.set(0.22, 0, 0);
      leftElbowPivot.rotation.set(-0.35, 0, 0);
      rightElbowPivot.rotation.set(-0.35, 0, 0);
      return;
    }

    if (isSeated) {
      bodyPivot.rotation.set(0, 0, 0);
      bodyPivot.position.set(0, -0.34, -0.06);
      upperBody.rotation.set(0.08, 0, 0);
      upperBody.position.set(0, 0.9, 0);
      leftLeg.rotation.set(-1.38, 0, -0.08);
      rightLeg.rotation.set(-1.38, 0, 0.08);
      leftKneePivot.rotation.set(1.42, 0, 0);
      rightKneePivot.rotation.set(1.42, 0, 0);
      leftArm.rotation.set(-0.55, 0.12, 0.12);
      rightArm.rotation.set(-0.55, -0.12, -0.12);
      leftElbowPivot.rotation.set(-0.75, 0, 0);
      rightElbowPivot.rotation.set(-0.75, 0, 0);
      gunGroup.visible = !isUnarmed;
      gunGroup.position.set(0.145, 0.375, 0.315);
      gunGroup.rotation.set(0, 0, 0);
      return;
    }

    const targetMarkerY =
      isKnocked || currentPosture === 'prone'
        ? 1.05
        : isFreefalling || isParachuting
        ? 1.85
        : currentPosture === 'crouch'
        ? 1.68
        : 2.38;
    teamMarker.position.y = targetMarkerY;

    if (isFreefalling) {
      gunGroup.visible = false;
      // Head-down, feet-up BGMI skydiving dive pitch (+X tilts head forward-down & legs upward)
      bodyPivot.rotation.set(
        Math.PI * (0.72 + skyDiveFactor * 0.16),
        0,
        skySteerBank * 0.30
      );
      bodyPivot.position.set(0, 0.96, 0);
      upperBody.rotation.set(THREE.MathUtils.lerp(-0.22, -0.06, skyDiveFactor), 0, 0);
      upperBody.position.set(0, 0.92, 0);
      const armSpread = THREE.MathUtils.lerp(0.82, 0.24, skyDiveFactor);
      const armSweep = THREE.MathUtils.lerp(-0.32, 0.28, skyDiveFactor);
      leftArm.rotation.set(armSweep, 0, -armSpread);
      rightArm.rotation.set(armSweep, 0, armSpread);
      leftElbowPivot.rotation.set(THREE.MathUtils.lerp(-0.48, -0.20, skyDiveFactor), 0, 0);
      rightElbowPivot.rotation.set(THREE.MathUtils.lerp(-0.48, -0.20, skyDiveFactor), 0, 0);
      leftLeg.rotation.set(THREE.MathUtils.lerp(0.18, 0.06, skyDiveFactor), 0, THREE.MathUtils.lerp(-0.20, -0.08, skyDiveFactor));
      rightLeg.rotation.set(THREE.MathUtils.lerp(0.18, 0.06, skyDiveFactor), 0, THREE.MathUtils.lerp(0.20, 0.08, skyDiveFactor));
      leftKneePivot.rotation.set(THREE.MathUtils.lerp(0.40, 0.14, skyDiveFactor), 0, 0);
      rightKneePivot.rotation.set(THREE.MathUtils.lerp(0.40, 0.14, skyDiveFactor), 0, 0);
      return;
    }

    if (isParachuting) {
      gunGroup.visible = false;
      bodyPivot.rotation.set(0.08 + skyDiveFactor * 0.12, 0, skySteerBank * 0.18);
      bodyPivot.position.set(0, 0.08, 0);
      upperBody.rotation.set(0.06, 0, 0);
      upperBody.position.set(0, 0.92, 0);
      leftArm.rotation.set(-2.35, 0, -0.24);
      rightArm.rotation.set(-2.35, 0, 0.24);
      leftElbowPivot.rotation.set(-0.52, 0, 0);
      rightElbowPivot.rotation.set(-0.52, 0, 0);
      leftLeg.rotation.set(-0.42, 0, -0.07);
      rightLeg.rotation.set(-0.34, 0, 0.07);
      leftKneePivot.rotation.set(0.62, 0, 0);
      rightKneePivot.rotation.set(0.54, 0, 0);
      return;
    }

    const updateLobbyArmIK = () => {
      gunGroup.updateMatrix();
      // leftArm = local -X (screen-left, hero's right hand) -> grips upper-middle of pistol grip
      _ikTargetLocal.set(0.0, -0.066, -0.116).applyMatrix4(gunGroup.matrix);
      solveTwoBoneArmIK(leftArm, leftElbowPivot, _ikTargetLocal, -0.88, -0.32, -0.34, 0.242, 0.264);
      leftArmRig.handPivot.rotation.set(-0.32, 0, -0.18);
      // rightArm = local +X (screen-right, hero's left hand) -> cradles angled foregrip / handguard
      _ikTargetLocal.set(0.0, -0.022, 0.225).applyMatrix4(gunGroup.matrix);
      solveTwoBoneArmIK(rightArm, rightElbowPivot, _ikTargetLocal, 0.62, -0.74, 0.14, 0.242, 0.264);
      rightArmRig.handPivot.rotation.set(-0.26, 0, 0.22);
    };

    gunGroup.visible = !isUnarmed;
    if (isUnarmed) {
      // Graceful relaxed heroic unarmed X-Suit showcase stance
      leftArm.rotation.set(0.08, 0.12, -0.19);
      rightArm.rotation.set(-0.22, -0.18, 0.28);
      leftElbowPivot.rotation.set(-0.34, 0, 0);
      rightElbowPivot.rotation.set(-0.62, 0, 0);
      leftArmRig.handPivot.rotation.set(0, 0, 0);
      rightArmRig.handPivot.rotation.set(0, 0, 0);
      gunGroup.rotation.order = 'XYZ';
      gunGroup.position.set(0.145, 0.375, 0.315);
      gunGroup.rotation.set(0, 0, 0);
      leftLeg.position.x = -0.114;
      rightLeg.position.x = 0.114;
      leftLeg.rotation.set(0.06, -0.12, -0.072);
      rightLeg.rotation.set(-0.1, 0.14, 0.072);
      leftKneePivot.rotation.set(0.06, 0, 0);
      rightKneePivot.rotation.set(0.16, 0, 0);
    } else if (lobbyStance && currentPosture === 'stand') {
      // BGMI hero diagonal showcase hold (matching reference): stock high-left at right shoulder, barrel angled down-right across chest
      gunGroup.rotation.order = 'YXZ';
      gunGroup.position.set(0.02, 0.365, 0.225);
      gunGroup.rotation.set(0.32, 1.18, 0.04);
      updateLobbyArmIK();
      // Athletic BGMI contrapposto V-stance: wider shoulder-width base, splayed feet, natural front knee flex
      leftLeg.position.x = -0.118;
      rightLeg.position.x = 0.118;
      leftLeg.rotation.set(0.08, -0.14, -0.085);
      rightLeg.rotation.set(-0.12, 0.16, 0.085);
      leftKneePivot.rotation.set(0.06, 0, 0);
      rightKneePivot.rotation.set(0.18, 0, 0);
    } else {
      // Combat rifle aim pose (two-handed shouldered stance)
      leftArm.rotation.set(-0.88, 0.56, 0.12);
      leftElbowPivot.rotation.set(-0.95, 0.15, 0.25);
      rightArm.rotation.set(-0.74, -0.14, -0.1);
      rightElbowPivot.rotation.set(-1.05, 0, 0);
      leftArmRig.handPivot.rotation.set(0, 0, 0);
      rightArmRig.handPivot.rotation.set(0, 0, 0);
      gunGroup.rotation.order = 'XYZ';
      gunGroup.position.set(0.145, 0.375, 0.315);
      gunGroup.rotation.set(0, 0, 0);
      leftLeg.position.x = -0.105;
      rightLeg.position.x = 0.105;
      leftLeg.rotation.set(0, 0, -0.03);
      rightLeg.rotation.set(0, 0, 0.03);
      leftKneePivot.rotation.set(0.05, 0, 0);
      rightKneePivot.rotation.set(0.05, 0, 0);
    }

    if (currentPosture === 'prone') {
      bodyPivot.rotation.set(Math.PI / 2 - 0.12, 0, currentPeekLean * 0.06);
      bodyPivot.position.set(-currentPeekLean * 0.03, 0.3, -0.34);
      upperBody.rotation.set(-0.32, 0, currentPeekLean * 0.18);
      upperBody.position.set(0, 0.92, 0);
    } else if (currentPosture === 'crouch') {
      // Articulated tactical crouch with centered lumbar pivot (Left peeks left, Right peeks right)
      bodyPivot.rotation.set(0, 0, currentPeekLean * 0.08);
      bodyPivot.position.set(-currentPeekLean * 0.045, -0.33, 0);
      upperBody.rotation.set(0.22, lobbyStance ? -0.06 : 0, currentPeekLean * 0.25);
      upperBody.position.set(0, 0.91 - leanAbs * 0.015, 0);
      leftLeg.rotation.set(-0.92, 0, -0.08);
      leftKneePivot.rotation.set(1.66, 0, 0);
      rightLeg.rotation.set(-0.56, 0, 0.08);
      rightKneePivot.rotation.set(1.16, 0, 0);
    } else {
      bodyPivot.rotation.set(0, 0, currentPeekLean * 0.09);
      bodyPivot.position.set(-currentPeekLean * 0.055, 0.0, 0);
      upperBody.rotation.set(0, lobbyStance ? -0.08 : 0, currentPeekLean * 0.27);
      upperBody.position.set(0, 0.91 - leanAbs * 0.016, 0);
    }
  };

  const applyGearVisualsInternal = () => {
    vestGroup.visible = currentVestLevel > 0;
    vestLv2Details.visible = currentVestLevel >= 2;
    vestLv3Details.visible = currentVestLevel >= 3;
    if (currentVestLevel > 0) {
      const vs = 0.95 + currentVestLevel * 0.032;
      vestGroup.scale.set(vs, 0.96 + currentVestLevel * 0.025, 0.94 + currentVestLevel * 0.035);
    }

    helmet.visible = currentHelmetLevel > 0;
    helmLv2Group.visible = currentHelmetLevel >= 2;
    if (currentHelmetLevel > 0) {
      const hs = 0.96 + currentHelmetLevel * 0.032;
      helmet.scale.set(hs * 0.96, hs * 1.02, hs * 1.04);
    }
    spetsnazVisorGroup.visible =
      currentHelmetLevel > 0 && (currentHelmetLevel >= 3 || showSpetsnazVisor);

    capGroup.visible = !hasActiveXSuit && currentHelmetLevel === 0 && showCapProminently && !showBoonieHat && !showConicalRonin;
    boonieGroup.visible = !hasActiveXSuit && currentHelmetLevel === 0 && showBoonieHat;
    conicalRoninGroup.visible = !hasActiveXSuit && currentHelmetLevel === 0 && showConicalRonin;

    backpack.visible = currentBagLevel > 0;
    if (currentBagLevel > 0) {
      const bs = currentBagLevel === 1 ? 0.85 : currentBagLevel === 2 ? 1.05 : 1.25;
      backpack.scale.set(bs, bs, bs);
    }

    const spec = WEAPON_SPECS[currentWeaponId];
    const isSidearmOnly = spec?.category === 'Pistol' || spec?.category === 'Melee' || currentWeaponId === 'flare_gun' || currentWeaponId === 'sawed_off';
    const opt = currentAttachments.optic;
    const isHighOptic =
      opt === 'scope_2x' ||
      opt === 'scope_3x' ||
      opt === 'scope_4x' ||
      opt === 'scope_6x' ||
      opt === 'scope_8x' ||
      opt === 'scope_15x';
    const isRedHolo = opt === 'red_dot' || opt === 'holo_sight';

    attHoloBox.visible = !isSidearmOnly && (isRedHolo || (currentHasScope && !isHighOptic)) && !sniperScope.visible;
    scopeAttachment.visible = !isSidearmOnly && isHighOptic && !sniperScope.visible;
  };

  const applyWeaponVisual = (weaponId: WeaponId, attachments?: Partial<EquippedAttachments>) => {
    currentWeaponId = weaponId;
    if (attachments) {
      currentAttachments = { ...currentAttachments, ...attachments };
    }
    const spec = WEAPON_SPECS[weaponId] ?? WEAPON_SPECS.m416lite;
    if (activeGunTint !== null) {
      gunBodyMat.color.setHex(activeGunTint);
    } else {
      gunBodyMat.color.set(spec.color);
    }

    const cat = spec.category;
    const isMelee = cat === 'Melee';
    const isPistol = cat === 'Pistol' || weaponId === 'flare_gun' || weaponId === 'sawed_off';
    const isLongGun = !isPistol && !isMelee;
    const isBullpup =
      weaponId === 'groza' ||
      weaponId === 'aug' ||
      weaponId === 'qbz' ||
      weaponId === 'famas' ||
      weaponId === 'p90';
    const isCrossbow = weaponId === 'crossbow' || weaponId === 'tactical_crossbow';
    const isSniper = cat === 'SR';
    const isDmr = cat === 'DMR';
    const isSmg = cat === 'SMG';
    const isLmg = cat === 'LMG';
    const isSg = cat === 'SG';
    const isWoodStyle =
      weaponId === 'akm47' ||
      weaponId === 'kar98k' ||
      weaponId === 'win94' ||
      weaponId === 'mosin_nagant' ||
      weaponId === 'sks' ||
      weaponId === 'dp28' ||
      weaponId === 'thompson' ||
      weaponId === 's686' ||
      weaponId === 's1897';

    receiver.visible = isLongGun && !isBullpup;
    lowerReceiver.visible = isLongGun && !isBullpup;
    handguard.visible = isLongGun && !isWoodStyle && !isBullpup && !isCrossbow;
    bullpupBody.visible = isLongGun && isBullpup;
    upperRail.visible = isLongGun && !isCrossbow;
    pistolGrip.visible = isLongGun;
    barrel.visible = isLongGun && !isCrossbow;
    doubleBarrel.visible = isLongGun && (weaponId === 's686' || weaponId === 'dbs' || weaponId === 'ns2000');
    crossbowGroup.visible = isCrossbow;
    dualOffhandGroup.visible = weaponId === 'dual_mp7';

    pistolGroup.visible = isPistol;
    knifeGroup.visible = weaponId === 'dagger' || weaponId === 'knife';
    panGroup.visible = weaponId === 'pan';
    macheteGroup.visible = weaponId === 'machete';
    crowbarGroup.visible = weaponId === 'crowbar';
    sickleGroup.visible = weaponId === 'sickle';

    stockTactical.visible =
      isLongGun && !isWoodStyle && !isBullpup && !isSniper && !isLmg;
    stockWood.visible = isLongGun && isWoodStyle;
    stockSniper.visible =
      isLongGun && ((isSniper && !isWoodStyle) || isLmg || currentAttachments.stock === 'tactical_stock' || currentAttachments.stock === 'cheek_pad');
    woodForearm.visible = isLongGun && isWoodStyle;
    shroudVent.visible = isLongGun && isLmg;
    bipod.visible = isLongGun && (isLmg || isSniper || weaponId === 'qbu' || weaponId === 'mk14');

    const hasSuppressor =
      currentAttachments.muzzle === 'suppressor' || Boolean(spec.suppressedByDefault);
    attSuppressor.visible = isLongGun && !isCrossbow && hasSuppressor;
    muzzleBrake.visible =
      isLongGun &&
      !isCrossbow &&
      !hasSuppressor &&
      (currentAttachments.muzzle === 'compensator' ||
        currentAttachments.muzzle === 'flash_hider' ||
        cat === 'AR' ||
        isDmr ||
        isSniper ||
        isLmg ||
        isSg);

    dp28Pan.visible = weaponId === 'dp28';
    const isExtMag =
      currentAttachments.magazine === 'ext_mag' ||
      currentAttachments.magazine === 'ext_quickdraw_mag';
    magCurved.visible =
      isLongGun && (weaponId === 'akm47' || weaponId === 'beryl_m762' || weaponId === 'ace32' || weaponId === 'groza');
    magStick.visible =
      isLongGun && !isCrossbow && (isSmg || weaponId === 'skorpion');
    magDrum.visible =
      isLongGun && (weaponId === 'm249' || weaponId === 'mg3' || weaponId === 'thompson');
    magStandard.visible =
      isLongGun && !isCrossbow && !magCurved.visible && !magStick.visible && !magDrum.visible && !dp28Pan.visible;
    magStandard.scale.y = isExtMag ? 1.32 : 1.0;

    attForegrip.visible =
      isLongGun &&
      !isCrossbow &&
      Boolean(currentAttachments.grip && currentAttachments.grip !== 'laser_sight');
    attLaserDot.visible = isLongGun && currentAttachments.grip === 'laser_sight';

    boltHandle.visible = isLongGun && (isSniper || isDmr);
    sniperScope.visible = isLongGun && isSniper;

    barrel.scale.set(
      1,
      isSniper || isDmr ? 1.52 : isSmg ? 0.56 : isLmg ? 1.25 : 1.0,
      1
    );
    barrel.position.z = isSniper || isDmr ? 0.56 : isSmg ? 0.32 : 0.44;
    muzzleBrake.position.z = isSniper || isDmr ? 0.87 : isSmg ? 0.52 : 0.69;
    attSuppressor.position.z = isSniper || isDmr ? 0.94 : isSmg ? 0.58 : 0.78;
    muzzlePoint.position.z = isMelee ? 0.34 : isPistol ? 0.24 : isSniper || isDmr ? 0.92 : isSmg ? 0.5 : 0.74;
    applyGearVisualsInternal();
    defaultReflexOptic.visible =
      isLongGun &&
      !isCrossbow &&
      !isSniper &&
      !dp28Pan.visible &&
      !scopeAttachment.visible &&
      !sniperScope.visible &&
      !attHoloBox.visible;
  };

  const applyAppearance = (
    nextSkin: string,
    nextCreature: CreatureId,
    equippedSkins?: Partial<EquippedSkins>
  ) => {
    lastSkinId = nextSkin;
    lastCreatureId = nextCreature;
    lastEquippedSkins = equippedSkins;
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

    const style = creatureSpec.outfitStyle ?? 'tactical_jacket';
    const hasCustomOutfit = eq.outfit !== DEFAULT_EQUIPPED_SKINS.outfit && Boolean(outfitSkin);
    const baseTorsoHex = hasCustomOutfit
      ? outfitSkin!.primaryHex
      : nextSkin === 'default'
      ? creatureSpec.primaryHex
      : p.torso;
    const baseSecondaryHex = hasCustomOutfit
      ? outfitSkin!.secondaryHex
      : nextSkin === 'default'
      ? creatureSpec.secondaryHex
      : p.legs;
    const baseAccentHex = hasCustomOutfit ? outfitSkin!.accentHex : creatureSpec.accentHex;

    // Apply rich per-style chest texture cleanly (map multiplies by white!)
    torsoMat.color.setHex(0xffffff);
    torsoMat.map = getOutfitChestTexture(
      style,
      baseTorsoHex,
      baseSecondaryHex,
      baseAccentHex,
      creatureSpec.innerTeeHex
    );
    torsoMat.needsUpdate = true;
    armorMat.color.setHex(hasCustomOutfit ? outfitSkin!.secondaryHex : creatureSpec.secondaryHex);

    const hasCustomPants = eq.pants !== DEFAULT_EQUIPPED_SKINS.pants && Boolean(pantsSkin);
    const basePantsHex = hasCustomPants
      ? pantsSkin!.primaryHex
      : nextSkin === 'default'
      ? creatureSpec.secondaryHex
      : p.legs;
    const basePantsAccentHex = hasCustomPants
      ? pantsSkin!.accentHex
      : creatureSpec.pantsAccentHex ?? creatureSpec.accentHex;

    legMat.color.setHex(0xffffff);
    legMat.map = getPantsLegsTexture(
      style,
      basePantsHex,
      basePantsAccentHex,
      creatureSpec.skinToneHex
    );
    legMat.needsUpdate = true;

    beltMat.color.setHex(
      hasCustomPants
        ? pantsSkin!.secondaryHex
        : style === 'classic_tie' || style === 'ranger_harness' || style === 'crop_harness'
        ? 0x452212
        : 0x18181b
    );
    beltBuckleMat.color.setHex(
      hasCustomPants ? pantsSkin!.accentHex : style === 'valkyrie' ? 0xfbbf24 : 0x94a3b8
    );

    if (bagSkin) {
      bagMat.color.setHex(bagSkin.primaryHex);
      bagAccentMat.color.setHex(bagSkin.accentHex);
    }

    showSpetsnazVisor =
      creatureSpec.hatStyle === 'spetsnaz' || helmSkin?.id === 'helm_lv3_spetsnaz';
    if (eq.helmet !== DEFAULT_EQUIPPED_SKINS.helmet && helmSkin) {
      helmetMat.color.setHex(helmSkin.primaryHex);
      helmetMat.metalness =
        helmSkin.rarity === 'Conqueror' || helmSkin.rarity === 'Mythic' ? 0.58 : 0.24;
    } else if (creatureSpec.hatStyle === 'spetsnaz') {
      helmetMat.color.setHex(0x334155);
      helmetMat.metalness = 0.42;
    } else {
      helmetMat.color.setHex(nextSkin === 'default' ? creatureSpec.accentHex : p.helmet);
      helmetMat.metalness = p.metalness * 0.55;
    }
    helmetMat.map = nextSkin === 'kullu_topi' || nextCreature === 'kullu_shera' ? textures.kulluWeave : null;
    helmetMat.needsUpdate = true;

    showBoonieHat =
      eq.cap === 'cap_olive' && creatureSpec.hatStyle === 'boonie';
    showConicalRonin = eq.cap === 'cap_ronin_hat';
    showCapProminently =
      eq.cap !== 'cap_olive' ||
      nextSkin === 'kullu_topi' ||
      nextCreature === 'kullu_shera' ||
      Boolean(creatureSpec.hasCap);
    capGroup.position.y = 0;
    if (eq.cap !== 'cap_olive' && capSkin) {
      capMat.color.setHex(capSkin.primaryHex);
      capBandMat.color.setHex(capSkin.accentHex);
      capMat.map = capSkin.id === 'cap_kullu_topi' || nextSkin === 'kullu_topi' ? textures.kulluWeave : null;
      capMat.needsUpdate = true;
    } else if (capSkin) {
      capMat.color.setHex(creatureSpec.hasCap ? creatureSpec.primaryHex : capSkin.primaryHex);
      capBandMat.color.setHex(creatureSpec.hasCap ? creatureSpec.accentHex : capSkin.accentHex);
      capMat.map =
        nextCreature === 'kullu_shera' ||
        nextCreature === 'woman_pahadi_royal' ||
        nextSkin === 'kullu_topi'
          ? textures.kulluWeave
          : null;
      capMat.needsUpdate = true;
    }

    // Realistic Metallic Weapon Finishes (dark anodized rails/barrel + textured Glacier / Arcane / Verdant receivers)
    if (eq.gun !== 'gun_factory' && gunSkin) {
      const lowId = gunSkin.id.toLowerCase();
      const isGlacier =
        lowId.includes('glacier') || lowId.includes('frost');
      const isArcane =
        lowId.includes('arcane') || lowId.includes('sovereign') || lowId.includes('pharaoh') || lowId.includes('gold');
      const isVerdantGun =
        lowId.includes('verdant') || lowId.includes('sylvan') || lowId.includes('jade');
      if (isGlacier) {
        activeGunTint = 0xffffff;
        gunBodyMat.map = getCustomGunSkinTexture('glacier');
        gunBodyMat.color.setHex(0xffffff);
        gunBodyMat.roughness = 0.24;
        gunBodyMat.metalness = 0.72;
        gunBodyMat.emissive.setHex(0x38bdf8);
        gunBodyMat.emissiveIntensity = 0.08;
      } else if (isArcane) {
        activeGunTint = 0xffffff;
        gunBodyMat.map = getCustomGunSkinTexture('arcane');
        gunBodyMat.color.setHex(0xffffff);
        gunBodyMat.roughness = 0.26;
        gunBodyMat.metalness = 0.84;
        gunBodyMat.emissive.setHex(0xd97706);
        gunBodyMat.emissiveIntensity = 0.06;
      } else if (isVerdantGun) {
        activeGunTint = 0xffffff;
        gunBodyMat.map = getCustomGunSkinTexture('verdant');
        gunBodyMat.color.setHex(0xffffff);
        gunBodyMat.roughness = 0.28;
        gunBodyMat.metalness = 0.72;
        gunBodyMat.emissive.setHex(0x22c55e);
        gunBodyMat.emissiveIntensity = 0.06;
      } else {
        activeGunTint = gunSkin.primaryHex;
        gunBodyMat.map = textures.gunMetalTex ?? null;
        gunBodyMat.color.setHex(gunSkin.primaryHex);
        gunBodyMat.roughness = 0.34;
        gunBodyMat.metalness = gunSkin.rarity === 'Conqueror' ? 0.84 : 0.66;
        gunBodyMat.emissive.setHex(gunSkin.accentHex);
        gunBodyMat.emissiveIntensity =
          gunSkin.rarity === 'Conqueror' ? 0.08 : gunSkin.rarity === 'Mythic' ? 0.06 : 0.02;
      }
      // Keep solid opaque metallic body so it never renders like hollow plastic
      gunBodyMat.transparent = false;
      gunBodyMat.opacity = 1.0;
      gunBodyMat.needsUpdate = true;
      // Keep barrel, rails, lower receiver & muzzle brake dark anodized gunmetal steel for crisp realistic contrast
      gunMetalMat.color.setHex(isGlacier ? 0x1c2530 : isArcane ? 0x14171f : 0x1b222c);
      gunMetalMat.roughness = 0.26;
      gunMetalMat.metalness = 0.9;
      gunMetalMat.emissive.setHex(0x000000);
      gunMetalMat.emissiveIntensity = 0;
    } else {
      activeGunTint = null;
      gunBodyMat.map = textures.gunMetalTex ?? null;
      gunBodyMat.transparent = false;
      gunBodyMat.opacity = 1.0;
      gunBodyMat.roughness = 0.38;
      gunBodyMat.metalness = 0.64;
      gunBodyMat.emissive.setHex(0x000000);
      gunBodyMat.emissiveIntensity = 0;
      gunBodyMat.needsUpdate = true;
      gunMetalMat.color.setHex(0x1b222c);
      gunMetalMat.roughness = 0.28;
      gunMetalMat.metalness = 0.88;
      gunMetalMat.emissive.setHex(0x000000);
      gunMetalMat.emissiveIntensity = 0;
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
    const isCyberMasked = !hasCustomFace && nextSkin === 'kangra_obsidian';
    const xsuitIdEarly = eq.xsuit && eq.xsuit !== 'xsuit_none' ? eq.xsuit : '';
    const xsuitSpecEarly = xsuitIdEarly ? XSUIT_CATALOG.find((x) => x.id === xsuitIdEarly) : undefined;
    const isVerdantEarly = xsuitSpecEarly?.id === 'xsuit_verdant';
    const isMaskedSuitEarly =
      Boolean(xsuitSpecEarly) && !isVerdantEarly && getXSuitPalette(xsuitSpecEarly!.id).crown !== 'antler';
    activeMaskedSuit = isMaskedSuitEarly;
    const isFemaleHead = isFemale || isVerdantEarly;
    const usePortraitFace = !hasCustomFace && !isCyberMasked && !isMaskedSuitEarly;

    skinMat.color.setHex(creatureSpec.skinToneHex);
    skinMat.map = usePortraitFace ? getNeutralPoreSkinTexture() : getRealisticSkinShadeTexture(isFemale);
    skinMat.roughness = usePortraitFace ? 0.66 : 0.68;
    skinMat.envMapIntensity = usePortraitFace ? 0.26 : 0.24;
    skinMat.needsUpdate = true;
    lipMat.color.setHex(isFemale ? 0xc05262 : 0xa6655a);
    irisMat.color.setHex(creatureSpec.eyeHex ?? 0x3b2314);
    hairMat.color.setHex(creatureSpec.hairHex);
    buzzHairMat.color.setHex(creatureSpec.hairHex);
    beardMat.color.setHex(creatureSpec.hairHex);
    hairTipMat.color.setHex(creatureSpec.secondaryHairHex ?? creatureSpec.hairHex);
    hairTipMat.emissive.setHex(style === 'valkyrie' ? 0xd97706 : 0x000000);
    hairTipMat.emissiveIntensity = style === 'valkyrie' ? 0.2 : 0;

    // Female hourglass vs Male athletic V-taper silhouette
    head.geometry = isFemaleHead ? headGeoFemale : headGeoMale;
    facePlate.geometry = isFemaleHead ? facePlateGeoFemale : facePlateGeoMale;
    hairBack.geometry = isFemaleHead ? hairCapGeoFemale : hairCapGeoMale;
    hairBack.scale.set(1, 1, 1);
    earL.position.x = isFemaleHead ? -0.09 : -0.095;
    earR.position.x = isFemaleHead ? 0.09 : 0.095;
    earL.scale.setScalar(isFemaleHead ? 0.88 : 1.0);
    earR.scale.setScalar(isFemaleHead ? 0.88 : 1.0);
    const sx = isFemale ? 0.88 : 1.08;
    const sy = isFemale ? 0.96 : 1.0;
    const sz = isFemale ? 0.61 : 0.68;
    torso.scale.set(sx, sy, sz);
    torsoMidriff.scale.set(sx, sy, sz);
    torsoMidriff.material = creatureSpec.midriffExposed ? skinMat : torsoMat;
    waistBridge.scale.set(sx * 0.98, 1, sz * 0.98);
    waistBridge.material = creatureSpec.midriffExposed ? skinMat : torsoMat;
    collarTraps.scale.set(sx * 0.96, 1, sz * 1.05);
    collarTraps.material = creatureSpec.sleeveless ? skinMat : torsoMat;
    shoulderL.position.set(isFemale ? -0.156 : -0.172, 0.525, 0.002);
    shoulderR.position.set(isFemale ? 0.156 : 0.172, 0.525, 0.002);
    leftArm.position.set(isFemale ? -0.18 : -0.205, 0.532, 0.006);
    rightArm.position.set(isFemale ? 0.18 : 0.205, 0.532, 0.006);

    // Sleeves / Bare Arms / Gloves per Character Style
    const isSleeveless = Boolean(creatureSpec.sleeveless);
    const isShortSleeve = Boolean(creatureSpec.shortSleeves);
    const armClothMat = isSleeveless ? skinMat : torsoMat;
    shoulderL.material = armClothMat;
    shoulderR.material = armClothMat;
    lUpper.material = armClothMat;
    rUpper.material = armClothMat;
    lSleeveCuff.material = armClothMat;
    rSleeveCuff.material = armClothMat;
    lSleeveCuff.visible = !isSleeveless;
    rSleeveCuff.visible = !isSleeveless;
    const forearmCloth = !isSleeveless && !isShortSleeve;
    lFore.material = forearmCloth ? torsoMat : skinMat;
    rFore.material = forearmCloth ? torsoMat : skinMat;
    gloveMat.color.setHex(creatureSpec.gloveHex ?? 0x18181b);
    lCuff.material = style === 'valkyrie' ? goldTrimMat : armorMat;
    rCuff.material = style === 'valkyrie' ? goldTrimMat : armorMat;

    // Boots / Sneakers / Dress Shoes & Leg Accessories
    bootMat.color.setHex(
      style === 'suit_tie'
        ? 0x09090b
        : style === 'valkyrie'
        ? 0x141418
        : creatureSpec.shoeHex ?? 0x111827
    );
    soleMat.color.setHex(style === 'suit_tie' ? 0x09090b : style === 'neon_idol' ? 0x334155 : 0x22262e);
    const showCargo =
      style !== 'suit_tie' &&
      style !== 'pahadi_gown' &&
      style !== 'valkyrie' &&
      style !== 'neon_idol' &&
      style !== 'cyber_suit';
    leftKnee.visible = showCargo;
    rightKnee.visible = showCargo;
    leftPocket.visible = showCargo;
    rightPocket.visible = showCargo;
    const hasLegStraps = Boolean(creatureSpec.pantsAccentHex) && showCargo;
    leftThighStrap.visible = hasLegStraps;
    rightThighStrap.visible = hasLegStraps;
    if (hasLegStraps) {
      thighStrapMat.color.setHex(creatureSpec.pantsAccentHex!);
    }

    // Skirts & Iconic Character Outfit Add-ons
    dressSkirt.visible = style === 'pahadi_gown';
    if (style === 'pahadi_gown') {
      dressSkirtMat.color.setHex(0xffffff);
      dressSkirtMat.map = getPahadiSkirtTexture(baseTorsoHex, baseSecondaryHex, baseAccentHex);
      dressSkirtMat.needsUpdate = true;
    }
    valkyrieSkirtGroup.visible = style === 'valkyrie';
    valkyrieTopGroup.visible = style === 'valkyrie';
    thighCrownGroup.visible = style === 'valkyrie';
    neonIdolSkirtGroup.visible = style === 'neon_idol';
    neonTopGroup.visible = style === 'neon_idol';

    openJacketGroup.visible =
      style === 'biker_fur' ||
      style === 'biker_open' ||
      style === 'biker_crop' ||
      style === 'denim_crop' ||
      style === 'suit_tie';
    lapelMat.color.setHex(baseTorsoHex);
    furCollarGroup.visible = Boolean(creatureSpec.hasFurCollar);
    tieGroup.visible = Boolean(creatureSpec.hasTie);
    goldChainMesh.visible = Boolean(creatureSpec.hasGoldChain);
    hoodieCollarGroup.visible = style === 'hoodie' || style === 'crop_hoodie' || nextCreature === 'yeti';
    scarfGroup.visible = Boolean(creatureSpec.hasScarf);
    harnessGroup.visible =
      style === 'classic_tie' || style === 'ranger_harness' || style === 'crop_harness';
    belt2Group.visible = style === 'classic_tie';
    holsterGroup.visible = style === 'classic_tie' || style === 'crop_harness';
    collarRing.visible = !creatureSpec.sleeveless && !creatureSpec.midriffExposed && style !== 'valkyrie';
    innerCrew.visible = !creatureSpec.sleeveless;

    // Hairstyles
    const hairStyle = creatureSpec.hairStyle ?? (isFemale ? 'ponytail' : 'short_quiff');
    const isBuzz = !isFemaleHead && !isVerdantEarly && isBuzzCutArchetype(nextCreature);
    hairBack.material = isBuzz ? buzzHairMat : hairMat;
    hairBack.visible = !isCyberMasked;
    hairTop.visible = !isCyberMasked && !isBuzz;
    hairFringe.visible = !isCyberMasked && !isBuzz && !usePortraitFace && !isFemaleHead;
    sideburnL.visible = !isCyberMasked && !isBuzz && hairStyle === 'short_quiff';
    sideburnR.visible = !isCyberMasked && !isBuzz && hairStyle === 'short_quiff';
    hairPonytail.visible = !isCyberMasked && hairStyle === 'ponytail';
    longHairGroup.visible = !isCyberMasked && hairStyle === 'long_straight';
    wavyBobGroup.visible = !isCyberMasked && hairStyle === 'wavy_bob';
    flameHairGroup.visible = !isCyberMasked && hairStyle === 'flame_long';
    haloCrownGroup.visible = creatureSpec.hatStyle === 'halo_crown';

    shadesGroup.visible = !hasCustomFace && !isCyberMasked && Boolean(creatureSpec.hasShades);
    headband.visible = !isCyberMasked && Boolean(creatureSpec.headbandHex);
    if (creatureSpec.headbandHex) {
      headbandMat.color.setHex(creatureSpec.headbandHex);
    }

    visorGroup.visible = isCyberMasked;
    const showFaceFeatures = !hasCustomFace && !isCyberMasked && !usePortraitFace;
    eyesGroup.visible = showFaceFeatures;
    noseGroup.visible = showFaceFeatures;
    lipsGroup.visible = showFaceFeatures && !creatureSpec.hasHalfMask;
    beardGroup.visible = showFaceFeatures && Boolean(creatureSpec.hasBeard) && !creatureSpec.hasHalfMask;
    halfMaskGroup.visible = !hasCustomFace && !isCyberMasked && !isMaskedSuitEarly && Boolean(creatureSpec.hasHalfMask);
    if (creatureSpec.hasHalfMask) {
      halfMaskMat.color.setHex(style === 'cyber_suit' ? 0x0284c7 : 0x18181b);
    }

    // Bind photorealistic canonical-UV PBR face overlay when not using custom selfie or full mask
    const gen = ++portraitLoadGen;
    if (usePortraitFace) {
      const pKey = getArchetypeFaceKey(nextCreature, isVerdantEarly ? 'xsuit_verdant' : undefined);
      activePortraitKey = pKey;
      const maps = getArchetypeFacePbrMaps(pKey, (readyMaps) => {
        if (gen !== portraitLoadGen || activePortraitKey !== pKey || hasCustomFace || activeMaskedSuit) return;
        skinMat.color.setHex(readyMaps.edgeSkinHex);
        skinMat.needsUpdate = true;
        if (isVerdantEarly) {
          legMat.color.setHex(readyMaps.edgeSkinHex);
          legMat.needsUpdate = true;
        }
        facePlateMat.map = readyMaps.map;
        facePlateMat.bumpMap = readyMaps.bumpMap;
        facePlateMat.roughnessMap = readyMaps.roughnessMap;
        facePlateMat.roughness = 1.0;
        facePlateMat.needsUpdate = true;
      });
      skinMat.color.setHex(maps.edgeSkinHex);
      skinMat.needsUpdate = true;
      facePlateMat.color.setHex(0xffffff);
      facePlateMat.map = maps.map;
      facePlateMat.bumpMap = maps.bumpMap;
      facePlateMat.roughnessMap = maps.roughnessMap;
      facePlateMat.roughness = 1.0;
      facePlateMat.needsUpdate = true;
      facePlate.visible = true;
    } else if (!hasCustomFace) {
      activePortraitKey = null;
      facePlate.visible = false;
    } else {
      facePlate.visible = !isMaskedSuitEarly;
    }

    // --- Mythic X-Suit Full 3D Armor, Palette & Headdress Override ---
    const xsuitSpec = xsuitSpecEarly;
    hasActiveXSuit = Boolean(xsuitSpec);
    if (xsuitSpec) {
      const xPal = getXSuitPalette(xsuitSpec.id);
      const isVerdant = isVerdantEarly;
      const isMaskedSuit = isMaskedSuitEarly;

      torsoMat.map = null;
      torsoMat.color.setHex(xsuitSpec.id === 'xsuit_pharaoh' ? 0x161b26 : xPal.primary);
      torsoMat.metalness = isVerdant ? 0.25 : 0.72;
      torsoMat.roughness = isVerdant ? 0.34 : 0.28;
      torsoMat.needsUpdate = true;
      armorMat.color.setHex(xPal.trim);
      beltMat.color.setHex(xPal.trim);
      beltBuckleMat.color.setHex(xPal.glow);

      if (isVerdant) {
        if (!usePortraitFace && xPal.skinTone) {
          skinMat.color.setHex(xPal.skinTone);
          skinMat.needsUpdate = true;
        }
        legMat.map = null;
        legMat.color.copy(skinMat.color);
        legMat.metalness = 0.02;
        legMat.roughness = 0.62;
        legMat.needsUpdate = true;
        torsoMidriff.material = torsoMat;
        waistBridge.material = torsoMat;
        collarTraps.material = skinMat;
        shoulderL.material = skinMat;
        shoulderR.material = skinMat;
        lUpper.material = skinMat;
        rUpper.material = skinMat;
        lFore.material = skinMat;
        rFore.material = skinMat;
        lSleeveCuff.visible = false;
        rSleeveCuff.visible = false;
        bootMat.color.setHex(0xd4b058);
        hairBack.material = hairMat;
        hairMat.color.setHex(0x0f5c44);
        hairTipMat.color.setHex(0x1f8a63);
        hairTipMat.emissive.setHex(0x052e22);
        hairTipMat.emissiveIntensity = 0.08;
        hairTop.visible = false;
        hairFringe.visible = false;
        sideburnL.visible = false;
        sideburnR.visible = false;
        hairPonytail.visible = false;
        wavyBobGroup.visible = false;
        flameHairGroup.visible = false;
        longHairGroup.visible = false;
      } else {
        legMat.map = null;
        legMat.color.setHex(xsuitSpec.id === 'xsuit_pharaoh' ? 0x161b26 : xPal.secondary);
        legMat.metalness = 0.52;
        legMat.roughness = 0.42;
        legMat.needsUpdate = true;
        torsoMidriff.material = torsoMat;
        waistBridge.material = torsoMat;
        collarTraps.material = torsoMat;
        shoulderL.material = torsoMat;
        shoulderR.material = torsoMat;
        lUpper.material = torsoMat;
        rUpper.material = torsoMat;
        lFore.material = torsoMat;
        rFore.material = torsoMat;
        bootMat.color.setHex(0x12161e);
        xsuitLimbDarkMat.color.setHex(xsuitSpec.id === 'xsuit_pharaoh' ? 0x141924 : xPal.primary);
        xsuitLimbTrimMat.color.setHex(xPal.trim);
        xsuitLimbAccentMat.color.setHex(xPal.secondary);
      }

      for (const lg of xsuitLimbArmorGroups) {
        lg.visible = !isVerdant;
      }
      gloveMat.color.setHex(isVerdant ? 0xf2f0e8 : 0x1a1f2b);
      lCuff.material = goldTrimMat;
      rCuff.material = goldTrimMat;
      leftKnee.visible = false;
      rightKnee.visible = false;
      leftPocket.visible = false;
      rightPocket.visible = false;
      dressSkirt.visible = false;
      valkyrieSkirtGroup.visible = false;
      valkyrieTopGroup.visible = false;
      neonIdolSkirtGroup.visible = false;
      neonTopGroup.visible = false;
      openJacketGroup.visible = false;
      furCollarGroup.visible = false;
      tieGroup.visible = false;
      hoodieCollarGroup.visible = false;
      scarfGroup.visible = false;
      harnessGroup.visible = false;
      haloCrownGroup.visible = false;
      shadesGroup.visible = false;
      if (isVerdant) {
        collarRing.visible = false;
        innerCrew.visible = false;
      }

      if (isMaskedSuit) {
        hairBack.visible = false;
        hairTop.visible = false;
        hairFringe.visible = false;
        sideburnL.visible = false;
        sideburnR.visible = false;
        hairPonytail.visible = false;
        longHairGroup.visible = false;
        wavyBobGroup.visible = false;
        flameHairGroup.visible = false;
        visorGroup.visible = false;
        eyesGroup.visible = false;
        noseGroup.visible = false;
        lipsGroup.visible = false;
        beardGroup.visible = false;
        halfMaskGroup.visible = false;
        facePlate.visible = false;
      }

      const nextKey = `${xsuitSpec.id}:${currentXSuitLevel}`;
      if (activeXSuitKey !== nextKey) {
        if (activeXSuitArmor) {
          xsuitArmorHolder.remove(activeXSuitArmor.group);
          activeXSuitArmor.dispose();
        }
        activeXSuitArmor = buildXSuitBodyArmor(xsuitSpec.id, currentXSuitLevel, castShadow);
        xsuitArmorHolder.add(activeXSuitArmor.group);
        activeXSuitKey = nextKey;
      }
      xsuitArmorHolder.visible = true;
    } else {
      torsoMat.metalness = 0.08;
      torsoMat.roughness = 0.72;
      legMat.metalness = 0.06;
      legMat.roughness = 0.76;
      if (activeXSuitArmor) {
        xsuitArmorHolder.remove(activeXSuitArmor.group);
        activeXSuitArmor.dispose();
        activeXSuitArmor = null;
        activeXSuitKey = '';
      }
      xsuitArmorHolder.visible = false;
      for (const lg of xsuitLimbArmorGroups) {
        lg.visible = false;
      }
    }

    applyGearVisualsInternal();
    applyPose();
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
    setLobbyPose: (active: boolean) => {
      if (lobbyStance !== active) {
        lobbyStance = active;
        if (!active) {
          head.rotation.y = 0;
          facePlate.rotation.y = 0;
          eyesGroup.rotation.y = 0;
          noseGroup.rotation.y = 0;
          lipsGroup.rotation.y = 0;
          beardGroup.rotation.y = 0;
          hairTop.rotation.y = 0;
          hairBack.rotation.y = 0;
          hairFringe.rotation.y = 0;
          capGroup.rotation.y = 0;
          helmet.rotation.y = 0;
          shadesGroup.rotation.y = 0;
          halfMaskGroup.rotation.y = 0;
        }
        applyPose();
      }
    },
    setJumpState: (airborne: boolean, landingImpact = 0, landingFlip = 0) => {
      const changed =
        isAirborne !== airborne ||
        Math.abs(landingImpactAmt - landingImpact) > 0.02 ||
        Math.abs(landingFlipProg - landingFlip) > 0.02;
      isAirborne = airborne;
      landingImpactAmt = landingImpact;
      landingFlipProg = landingFlip;
      if (changed) applyPose();
    },
    setSkydivingMotion: (diveFactor: number, steerBank: number, openProg: number) => {
      skyDiveFactor = THREE.MathUtils.clamp(diveFactor, 0, 1);
      skySteerBank = THREE.MathUtils.clamp(steerBank, -1, 1);
      chuteOpenProg = THREE.MathUtils.clamp(openProg, 0.05, 1);
    },
    setEmote: (emote: EmoteId | null, phaseSec = 0) => {
      const changed = activeEmote !== emote;
      activeEmote = emote;
      emotePhaseSec = phaseSec;
      if (changed && !emote) {
        applyPose();
      }
    },
    setXSuitLevel: (level: number) => {
      const clamped = Math.max(1, Math.min(5, Math.floor(level || 1)));
      if (currentXSuitLevel !== clamped) {
        currentXSuitLevel = clamped;
        applyAppearance(lastSkinId, lastCreatureId, lastEquippedSkins);
      }
    },
    setProceduralBodyVisible: (visible: boolean) => {
      bodyPivot.visible = visible;
    },
    setFacePhoto: (dataUrl?: string) => {
      const gen = ++portraitLoadGen;
      if (!dataUrl) {
        hasCustomFace = false;
        facePlate.visible = false;
        facePlateMat.map = null;
        facePlateMat.bumpMap = null;
        facePlateMat.roughnessMap = null;
        facePlateMat.roughness = 0.66;
        facePlateMat.color.setHex(0xffffff);
        facePlateMat.needsUpdate = true;
        applyAppearance(lastSkinId, lastCreatureId, lastEquippedSkins);
        return;
      }
      loadFaceCanvasTexture(dataUrl)
        .then((tex) => {
          if (gen !== portraitLoadGen) {
            tex.dispose();
            return;
          }
          currentFaceTex?.dispose();
          currentFaceTex = tex;
          hasCustomFace = true;
          activePortraitKey = null;
          visorGroup.visible = false;
          eyesGroup.visible = false;
          noseGroup.visible = false;
          lipsGroup.visible = false;
          beardGroup.visible = false;
          shadesGroup.visible = false;
          halfMaskGroup.visible = false;
          facePlate.visible = !activeMaskedSuit;
          facePlateMat.color.setHex(0xffffff);
          facePlateMat.map = tex;
          facePlateMat.bumpMap = null;
          facePlateMat.roughnessMap = null;
          facePlateMat.roughness = 0.66;
          facePlateMat.needsUpdate = true;
        })
        .catch(() => {});
    },
    setParachuteOpen: (open: boolean) => {
      parachute.visible = open;
      if (!open) {
        parachute.scale.set(1, 1, 1);
        parachute.rotation.set(0, 0, 0);
      }
    },
    setSkydivingState: (freefalling: boolean, parachuting: boolean) => {
      if (isFreefalling !== freefalling || isParachuting !== parachuting) {
        isFreefalling = freefalling;
        isParachuting = parachuting;
        if (!freefalling && !parachuting) {
          skyDiveFactor = 0;
          skySteerBank = 0;
          chuteOpenProg = 1;
        }
        applyPose();
      }
    },
    setSwimming: (swimming: boolean) => {
      if (isSwimming !== swimming) {
        isSwimming = swimming;
        applyPose();
      }
    },
    setSeated: (seated: boolean) => {
      if (isSeated !== seated) {
        isSeated = seated;
        applyPose();
      }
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
    setDeadState: (dead: boolean, progress = 1) => {
      if (isDead === dead && (!dead || Math.abs(deathProgress - progress) < 0.005)) return;
      isDead = dead;
      deathProgress = progress;
      applyPose();
    },
    setGearVisual: (bagLevel: number, hasScope: boolean) => {
      const nextBag = Math.min(3, Math.max(0, bagLevel));
      if (currentBagLevel === nextBag && currentHasScope === hasScope) return;
      currentBagLevel = nextBag;
      currentHasScope = hasScope;
      applyGearVisualsInternal();
    },
    setGearLevels: (vestLevel: number, helmetLevel: number, bagLevel: number, hasScope: boolean) => {
      const nextVest = Math.min(3, Math.max(0, vestLevel));
      const nextHelm = Math.min(3, Math.max(0, helmetLevel));
      const nextBag = Math.min(3, Math.max(0, bagLevel));
      if (
        currentVestLevel === nextVest &&
        currentHelmetLevel === nextHelm &&
        currentBagLevel === nextBag &&
        currentHasScope === hasScope
      ) {
        return;
      }
      currentVestLevel = nextVest;
      currentHelmetLevel = nextHelm;
      currentBagLevel = nextBag;
      currentHasScope = hasScope;
      applyGearVisualsInternal();
    },
    setTeamMarker: (isTeammate: boolean, knockedState: boolean, squadNumber = 1) => {
      if (isDead || (!isTeammate && !knockedState)) {
        teamMarker.visible = false;
        return;
      }
      teamMarker.visible = true;
      const nextTex = getSquadBadgeTexture(squadNumber, knockedState);
      if (markerMat.map !== nextTex) {
        markerMat.map = nextTex;
        markerMat.needsUpdate = true;
      }
    },
    animateStride: (speedNorm: number, timeSec: number) => {
      if (isDead) return;
      if (activeXSuitArmor && xsuitArmorHolder.visible) {
        activeXSuitArmor.update(0.016, timeSec);
      }
      const clampedSpd = Math.min(1, Math.max(0, speedNorm));
      if (
        activeEmote &&
        !isKnocked &&
        !isSwimming &&
        !isSeated &&
        !isFreefalling &&
        !isParachuting
      ) {
        const et = emotePhaseSec;
        gunGroup.visible = false;
        bodyPivot.rotation.set(0, 0, 0);
        bodyPivot.position.set(0, 0, 0);
        upperBody.rotation.set(0, 0, 0);
        upperBody.position.set(0, 0.91, 0);

        if (activeEmote === 'fire_attitude') {
          const t = THREE.MathUtils.clamp(et / 3.4, 0, 1);
          const spinT = THREE.MathUtils.clamp((t - 0.22) / 0.26, 0, 1);
          const spinY = spinT > 0 && spinT < 1 ? spinT * spinT * (3 - 2 * spinT) * Math.PI * 2 : 0;
          bodyPivot.rotation.set(0, spinY, 0);
          bodyPivot.position.set(0, t < 0.22 ? Math.sin((t / 0.22) * Math.PI) * 0.08 : 0, 0);
          if (t < 0.22) {
            upperBody.rotation.set(-0.08, 0.15, 0);
            leftArm.rotation.set(-1.35, 0.4, -0.3);
            rightArm.rotation.set(0.35, 0, 0.45);
            leftLeg.rotation.set(-0.35, 0, -0.18);
            rightLeg.rotation.set(-0.35, 0, 0.18);
            leftKneePivot.rotation.set(0.55, 0, 0);
            rightKneePivot.rotation.set(0.55, 0, 0);
          } else if (t < 0.48) {
            upperBody.rotation.set(-0.14, 0, 0);
            leftArm.rotation.set(-0.2, 0, -1.35);
            rightArm.rotation.set(-0.2, 0, 1.35);
            leftLeg.rotation.set(-0.2, 0, -0.15);
            rightLeg.rotation.set(-0.2, 0, 0.15);
          } else if (t < 0.78) {
            const snap = Math.sin((t - 0.48) * 26);
            upperBody.rotation.set(0.1, snap * 0.12, 0);
            rightArm.rotation.set(-1.45 - Math.max(0, snap) * 0.25, -0.1, 0.1);
            leftArm.rotation.set(-1.35 + Math.max(0, snap) * 0.18, 0.1, -0.1);
            leftLeg.rotation.set(-0.48, 0, -0.12);
            rightLeg.rotation.set(0.28, 0, 0.12);
            leftKneePivot.rotation.set(0.65, 0, 0);
            rightKneePivot.rotation.set(0.25, 0, 0);
          } else {
            upperBody.rotation.set(-0.12, -0.15, 0);
            leftArm.rotation.set(-0.92, 0.48, 0.12);
            rightArm.rotation.set(-0.92, -0.48, -0.12);
            leftElbowPivot.rotation.set(-1.3, 0, 0);
            rightElbowPivot.rotation.set(-1.3, 0, 0);
            leftLeg.rotation.set(0.08, 0, -0.16);
            rightLeg.rotation.set(-0.08, 0, 0.16);
          }
        } else if (activeEmote === 'disco_groove') {
          const t = THREE.MathUtils.clamp(et / 3.6, 0, 1);
          const beat = Math.sin(et * 9.4);
          const half = Math.sin(et * 4.7);
          const spinPhase = THREE.MathUtils.clamp((t - 0.68) / 0.24, 0, 1);
          bodyPivot.position.set(Math.sin(et * 4.7) * 0.12, Math.abs(beat) * 0.1, 0);
          bodyPivot.rotation.set(0, spinPhase > 0 ? spinPhase * spinPhase * (3 - 2 * spinPhase) * Math.PI * 2 : half * 0.22, half * 0.09);
          upperBody.rotation.set(0.06, -half * 0.16, -half * 0.08);
          if (half >= 0) {
            rightArm.rotation.set(-2.55, 0.1, 0.35);
            leftArm.rotation.set(0.25, 0, -0.45);
          } else {
            leftArm.rotation.set(-2.55, -0.1, -0.35);
            rightArm.rotation.set(0.25, 0, 0.45);
          }
          leftLeg.rotation.set(-Math.max(0, beat) * 0.55, 0, -0.1);
          rightLeg.rotation.set(-Math.max(0, -beat) * 0.55, 0, 0.1);
          leftKneePivot.rotation.set(0.18 + Math.max(0, beat) * 0.72, 0, 0);
          rightKneePivot.rotation.set(0.18 + Math.max(0, -beat) * 0.72, 0, 0);
        } else if (activeEmote === 'salute') {
          const snap = Math.min(1, et * 4.5);
          upperBody.rotation.set(-0.04 * snap, 0, 0);
          leftArm.rotation.set(0.05, 0, -0.1);
          leftElbowPivot.rotation.set(-0.15, 0, 0);
          rightArm.rotation.set(-1.38 * snap, -0.22 * snap, -0.34 * snap);
          rightElbowPivot.rotation.set(-1.72 * snap, 0, 0.28 * snap);
          leftLeg.rotation.set(0, 0, -0.02);
          rightLeg.rotation.set(0, 0, 0.02);
          leftKneePivot.rotation.set(0.04, 0, 0);
          rightKneePivot.rotation.set(0.04, 0, 0);
        } else if (activeEmote === 'victory_dance') {
          const beat = Math.sin(et * 8.5);
          const hop = Math.abs(Math.cos(et * 8.5));
          bodyPivot.position.y = hop * 0.14;
          upperBody.rotation.set(-0.06, beat * 0.24, Math.sin(et * 4.25) * 0.14);
          leftArm.rotation.set(-2.35 + beat * 0.45, 0, -0.45 - hop * 0.25);
          rightArm.rotation.set(-2.35 - beat * 0.45, 0, 0.45 + hop * 0.25);
          leftElbowPivot.rotation.set(-0.65 - beat * 0.35, 0, 0);
          rightElbowPivot.rotation.set(-0.65 + beat * 0.35, 0, 0);
          leftLeg.rotation.set(beat * 0.38, 0, -0.09);
          rightLeg.rotation.set(-beat * 0.38, 0, 0.09);
          leftKneePivot.rotation.set(0.18 + Math.max(0, beat) * 0.55, 0, 0);
          rightKneePivot.rotation.set(0.18 + Math.max(0, -beat) * 0.55, 0, 0);
        } else if (activeEmote === 'clap') {
          const osc = Math.sin(et * 14.0);
          bodyPivot.position.y = Math.abs(Math.sin(et * 7.0)) * 0.03;
          upperBody.rotation.set(0.05, Math.sin(et * 3.5) * 0.12, 0);
          leftArm.rotation.set(-0.92, 0.48 - osc * 0.24, 0.08);
          rightArm.rotation.set(-0.92, -0.48 + osc * 0.24, -0.08);
          leftElbowPivot.rotation.set(-1.15, 0.35 - osc * 0.25, 0);
          rightElbowPivot.rotation.set(-1.15, -0.35 + osc * 0.25, 0);
          leftLeg.rotation.set(0.05, 0, -0.04);
          rightLeg.rotation.set(-0.05, 0, 0.04);
        } else if (activeEmote === 'wave') {
          const sway = Math.sin(et * 10.5);
          upperBody.rotation.set(-0.04, 0.12, sway * 0.06);
          leftArm.rotation.set(0.08, 0, -0.22);
          leftElbowPivot.rotation.set(-0.35, 0, 0);
          rightArm.rotation.set(-2.55, -0.1, 0.38 + sway * 0.32);
          rightElbowPivot.rotation.set(-0.42 + sway * 0.28, 0, 0);
          leftLeg.rotation.set(0.04, 0, -0.04);
          rightLeg.rotation.set(-0.04, 0, 0.04);
        } else if (activeEmote === 'flex') {
          const pulse = (Math.sin(et * 5.0) + 1) * 0.5;
          upperBody.rotation.set(-0.14 - pulse * 0.06, 0, 0);
          leftArm.rotation.set(-0.45, 0.15, -1.35);
          rightArm.rotation.set(-0.45, -0.15, 1.35);
          leftElbowPivot.rotation.set(-1.75 - pulse * 0.3, 0, -0.25);
          rightElbowPivot.rotation.set(-1.75 - pulse * 0.3, 0, 0.25);
          leftLeg.rotation.set(0.08, 0, -0.11);
          rightLeg.rotation.set(-0.06, 0, 0.11);
        } else if (activeEmote === 'pushups') {
          const pump = (Math.sin(et * 5.5) + 1) * 0.5;
          bodyPivot.rotation.set(Math.PI * 0.43, 0, 0);
          bodyPivot.position.set(0, 0.34 + pump * 0.16, -0.22);
          upperBody.rotation.set(-0.22, 0, 0);
          leftArm.rotation.set(-1.35 - pump * 0.25, 0, -0.28);
          rightArm.rotation.set(-1.35 - pump * 0.25, 0, 0.28);
          leftElbowPivot.rotation.set(-1.15 + pump * 0.85, 0, 0);
          rightElbowPivot.rotation.set(-1.15 + pump * 0.85, 0, 0);
          leftLeg.rotation.set(0.1, 0, -0.04);
          rightLeg.rotation.set(0.1, 0, 0.04);
        } else if (activeEmote === 'penguin_glide') {
          const waddle = Math.sin(et * 8.0);
          const flap = Math.sin(et * 12.0);
          bodyPivot.position.y = Math.abs(Math.cos(et * 8.0)) * 0.06;
          upperBody.rotation.set(0.08, waddle * 0.16, waddle * 0.18);
          leftArm.rotation.set(-0.1, 0, -1.05 - flap * 0.34);
          rightArm.rotation.set(-0.1, 0, 1.05 + flap * 0.34);
          leftElbowPivot.rotation.set(-0.15, 0, 0);
          rightElbowPivot.rotation.set(-0.15, 0, 0);
          leftLeg.rotation.set(waddle * 0.22, 0, -0.1);
          rightLeg.rotation.set(-waddle * 0.22, 0, 0.1);
          leftKneePivot.rotation.set(0.24, 0, 0);
          rightKneePivot.rotation.set(0.24, 0, 0);
        } else if (activeEmote === 'frost_crown') {
          const rise = Math.min(1, et * 2.4);
          const pulse = Math.sin(et * 4.5) * 0.06;
          upperBody.rotation.set(-0.12 * rise, pulse, 0);
          leftArm.rotation.set(-0.45 * rise, 0.25, -0.35);
          leftElbowPivot.rotation.set(-0.75, 0, 0);
          rightArm.rotation.set(-2.35 * rise, -0.12, 0.28 + pulse);
          rightElbowPivot.rotation.set(-0.32, 0, 0);
          leftLeg.rotation.set(0.14 * rise, 0, -0.08);
          rightLeg.rotation.set(-0.14 * rise, 0, 0.08);
        } else if (activeEmote === 'snowboard_shred') {
          const carve = Math.sin(et * 5.8);
          bodyPivot.position.y = Math.abs(carve) * 0.09;
          bodyPivot.rotation.set(0.06, -0.78 + carve * 0.22, carve * 0.14);
          upperBody.rotation.set(0.12, 0.38, -carve * 0.12);
          leftArm.rotation.set(-0.3, 0, -1.18 + carve * 0.24);
          rightArm.rotation.set(-0.3, 0, 1.18 + carve * 0.24);
          leftElbowPivot.rotation.set(-0.35, 0, 0);
          rightElbowPivot.rotation.set(-0.35, 0, 0);
          leftLeg.rotation.set(-0.34, 0, -0.14);
          rightLeg.rotation.set(-0.34, 0, 0.14);
          leftKneePivot.rotation.set(0.58, 0, 0);
          rightKneePivot.rotation.set(0.58, 0, 0);
        } else if (activeEmote === 'blizzard_howl') {
          const beat = Math.sin(et * 10.5);
          const roar = Math.min(1, Math.max(0, (et - 0.55) * 3.0));
          upperBody.rotation.set(-0.28 * roar, beat * 0.1 * (1 - roar), 0);
          leftArm.rotation.set(-1.1 - roar * 0.9, 0.3 * (1 - roar), -0.65 - roar * 0.55);
          rightArm.rotation.set(-1.1 - roar * 0.9, -0.3 * (1 - roar), 0.65 + roar * 0.55);
          leftElbowPivot.rotation.set(-1.1 + roar * 0.5 + beat * 0.22 * (1 - roar), 0, 0);
          rightElbowPivot.rotation.set(-1.1 + roar * 0.5 - beat * 0.22 * (1 - roar), 0, 0);
          leftLeg.rotation.set(0.1, 0, -0.14);
          rightLeg.rotation.set(-0.1, 0, 0.14);
        } else if (activeEmote === 'blade_katana') {
          const slash = Math.sin(et * 7.2);
          upperBody.rotation.set(0.12, slash * 0.48, slash * 0.1);
          rightArm.rotation.set(-1.35 + slash * 0.72, -slash * 0.45, 0.48 + slash * 0.55);
          rightElbowPivot.rotation.set(-0.55 - Math.abs(slash) * 0.35, 0, 0);
          leftArm.rotation.set(-0.62, 0.3, -0.35);
          leftElbowPivot.rotation.set(-1.05, 0, 0);
          leftLeg.rotation.set(-0.22, 0, -0.12);
          rightLeg.rotation.set(0.24, 0, 0.12);
          leftKneePivot.rotation.set(0.38, 0, 0);
          rightKneePivot.rotation.set(0.26, 0, 0);
        } else if (activeEmote === 'champion_mvp') {
          const hop = Math.abs(Math.sin(et * 6.5));
          const sway = Math.sin(et * 3.5);
          bodyPivot.position.y = hop * 0.12;
          upperBody.rotation.set(-0.14, sway * 0.2, sway * 0.07);
          leftArm.rotation.set(-2.55, 0.12, -0.34);
          rightArm.rotation.set(-2.55, -0.12, 0.34);
          leftElbowPivot.rotation.set(-0.42, 0, 0);
          rightElbowPivot.rotation.set(-0.42, 0, 0);
          leftLeg.rotation.set(sway * 0.14, 0, -0.08);
          rightLeg.rotation.set(-sway * 0.14, 0, 0.08);
        } else if (activeEmote === 'backflip_gun') {
          const t = THREE.MathUtils.clamp(et / 2.6, 0, 1);
          const jumpArc = t < 0.72 ? Math.sin((t / 0.72) * Math.PI) : 0;
          const flipAngle =
            t < 0.14
              ? THREE.MathUtils.lerp(0, 0.34, t / 0.14)
              : t < 0.72
              ? THREE.MathUtils.lerp(0.34, -Math.PI * 2, (t - 0.14) / 0.58)
              : 0;
          gunGroup.visible = !isUnarmed;
          bodyPivot.position.set(0, 0.88 + jumpArc * 1.38 - (t < 0.14 ? 0.2 : 0), Math.sin(t * Math.PI) * 0.12);
          bodyPivot.rotation.set(flipAngle, Math.sin(t * Math.PI * 2) * 0.22, 0);
          upperBody.rotation.set(t >= 0.72 ? -0.1 : -0.18, t >= 0.72 ? -0.14 : 0, 0);
          upperBody.position.set(0, 0.91, 0);
          // Hero showcases gun diagonally across chest / raised at finale
          leftArm.rotation.set(-0.78, 0.42, 0.18);
          leftElbowPivot.rotation.set(-1.12, 0.2, 0.18);
          rightArm.rotation.set(t >= 0.72 ? -1.42 : -0.68, -0.16, -0.12);
          rightElbowPivot.rotation.set(t >= 0.72 ? -0.58 : -1.08, 0, 0);
          gunGroup.position.set(0.08, t >= 0.72 ? 0.52 : 0.34, 0.28);
          gunGroup.rotation.set(t >= 0.72 ? -0.55 : 0.15, -0.92, -0.14);
          const tuck = t >= 0.14 && t < 0.72 ? 1 : 0;
          leftLeg.rotation.set(-0.88 * tuck, 0, -0.06);
          rightLeg.rotation.set(-0.82 * tuck, 0, 0.06);
          leftKneePivot.rotation.set(1.52 * tuck + 0.08, 0, 0);
          rightKneePivot.rotation.set(1.42 * tuck + 0.08, 0, 0);
        }
        return;
      }

      if (isSwimming) {
        const stroke = Math.sin(timeSec * 6.5);
        leftLeg.rotation.x = stroke * 0.42;
        rightLeg.rotation.x = -stroke * 0.42;
        leftKneePivot.rotation.x = 0.2 + Math.max(0, -stroke) * 0.35;
        rightKneePivot.rotation.x = 0.2 + Math.max(0, stroke) * 0.35;
        leftArm.rotation.x = -1.6 + stroke * 0.7;
        rightArm.rotation.x = -1.6 - stroke * 0.7;
      } else if (isSeated) {
        leftLeg.rotation.x = -1.38;
        rightLeg.rotation.x = -1.38;
        leftKneePivot.rotation.x = 1.42;
        rightKneePivot.rotation.x = 1.42;
      } else if (isFreefalling) {
        const flutter = Math.sin(timeSec * (14 + skyDiveFactor * 9)) * 0.08;
        // Head-down, feet-up BGMI skydiving orientation
        bodyPivot.rotation.set(
          Math.PI * (0.72 + skyDiveFactor * 0.16),
          0,
          skySteerBank * 0.32 + Math.sin(timeSec * 8) * 0.04
        );
        bodyPivot.position.set(0, 0.96, 0);
        upperBody.rotation.set(THREE.MathUtils.lerp(-0.22, -0.06, skyDiveFactor), 0, 0);
        leftLeg.rotation.set(
          THREE.MathUtils.lerp(0.18, 0.06, skyDiveFactor) + flutter,
          0,
          THREE.MathUtils.lerp(-0.20, -0.08, skyDiveFactor)
        );
        rightLeg.rotation.set(
          THREE.MathUtils.lerp(0.18, 0.06, skyDiveFactor) - flutter,
          0,
          THREE.MathUtils.lerp(0.20, 0.08, skyDiveFactor)
        );
        leftKneePivot.rotation.x = THREE.MathUtils.lerp(0.42, 0.14, skyDiveFactor) + flutter * 0.6;
        rightKneePivot.rotation.x = THREE.MathUtils.lerp(0.42, 0.14, skyDiveFactor) - flutter * 0.6;
        const armSpread = THREE.MathUtils.lerp(0.82, 0.24, skyDiveFactor);
        const armSweep = THREE.MathUtils.lerp(-0.32, 0.28, skyDiveFactor);
        leftArm.rotation.set(armSweep - flutter * 0.5, 0, -armSpread + flutter * 0.35);
        rightArm.rotation.set(armSweep + flutter * 0.5, 0, armSpread - flutter * 0.35);
      } else if (isParachuting) {
        const sway = Math.sin(timeSec * 3.1) * 0.05;
        const canopyBloom =
          chuteOpenProg < 0.72
            ? THREE.MathUtils.lerp(0.20, 1.07, chuteOpenProg / 0.72)
            : THREE.MathUtils.lerp(1.07, 1.0, (chuteOpenProg - 0.72) / 0.28);
        parachute.scale.set(canopyBloom, THREE.MathUtils.lerp(0.35, 1.0, chuteOpenProg), canopyBloom);
        parachute.rotation.set(
          skyDiveFactor * 0.15 + Math.sin(timeSec * 2.2) * 0.025,
          0,
          -skySteerBank * 0.20 + sway * 0.35
        );
        bodyPivot.rotation.set(0.08 + skyDiveFactor * 0.12, 0, skySteerBank * 0.18 + sway * 0.4);
        bodyPivot.position.set(0, 0.08, 0);
        leftArm.rotation.set(-2.38, 0, -0.24);
        rightArm.rotation.set(-2.38, 0, 0.24);
        leftLeg.rotation.set(-0.42 + sway + skyDiveFactor * 0.15, 0, -0.07);
        rightLeg.rotation.set(-0.34 - sway + skyDiveFactor * 0.15, 0, 0.07);
        leftKneePivot.rotation.x = 0.62 - sway * 0.4;
        rightKneePivot.rotation.x = 0.54 + sway * 0.4;
      } else if (landingFlipProg > 0.01 && landingFlipProg < 0.99 && !isKnocked) {
        // BGMI combat forward flip/roll on parachute touchdown!
        const ease = landingFlipProg < 0.5
          ? 2 * landingFlipProg * landingFlipProg
          : 1 - Math.pow(-2 * landingFlipProg + 2, 2) * 0.5;
        const tuckArc = Math.sin(landingFlipProg * Math.PI);
        bodyPivot.position.set(0, 0.65 * tuckArc, 0);
        bodyPivot.rotation.set(ease * Math.PI * 2, 0, 0);
        upperBody.rotation.set(0.45 * tuckArc, 0, 0);
        leftLeg.rotation.set(-0.95 * tuckArc, 0, -0.06);
        rightLeg.rotation.set(-0.95 * tuckArc, 0, 0.06);
        leftKneePivot.rotation.set(1.65 * tuckArc, 0, 0);
        rightKneePivot.rotation.set(1.65 * tuckArc, 0, 0);
      } else if (isAirborne) {
        // Distinct airborne jump-tuck pose (never runs mid-air!)
        bodyPivot.position.y = 0.08;
        upperBody.rotation.x = 0.14;
        leftLeg.rotation.x = -0.78;
        rightLeg.rotation.x = -0.36;
        leftKneePivot.rotation.x = 1.38;
        rightKneePivot.rotation.x = 0.92;
      } else if (landingImpactAmt > 0.02 && !isKnocked && currentPosture === 'stand') {
        // Touchdown knee compression & recovery shock absorption
        const comp = Math.sin(THREE.MathUtils.clamp(landingImpactAmt, 0, 1) * Math.PI);
        bodyPivot.position.y = -0.26 * comp;
        upperBody.rotation.x = 0.28 * comp;
        leftLeg.rotation.x = -0.62 * comp;
        rightLeg.rotation.x = -0.56 * comp;
        leftKneePivot.rotation.x = 1.24 * comp;
        rightKneePivot.rotation.x = 1.12 * comp;
      } else if (lobbyStance && clampedSpd <= 0.05) {
        const breath = Math.sin(timeSec * 1.9);
        const microLook = Math.sin(timeSec * 0.85) * 0.04;
        upperBody.position.y = 0.91 + breath * 0.005;
        upperBody.rotation.y = 0.06;
        head.rotation.y = microLook;
        facePlate.rotation.y = microLook;
        eyesGroup.rotation.y = microLook;
        noseGroup.rotation.y = microLook;
        lipsGroup.rotation.y = microLook;
        beardGroup.rotation.y = microLook;
        hairTop.rotation.y = microLook;
        hairBack.rotation.y = microLook;
        hairFringe.rotation.y = microLook;
        capGroup.rotation.y = microLook;
        helmet.rotation.y = microLook;
        shadesGroup.rotation.y = microLook;
        halfMaskGroup.rotation.y = microLook;
        if (isUnarmed) {
          leftLeg.position.x = -0.114;
          rightLeg.position.x = 0.114;
          leftLeg.rotation.set(0.06, -0.12, -0.072);
          rightLeg.rotation.set(-0.1, 0.14, 0.072);
          leftKneePivot.rotation.x = 0.06;
          rightKneePivot.rotation.x = 0.16;
          rightArm.rotation.x = -0.22 + breath * 0.03;
        } else {
          leftLeg.position.x = -0.118;
          rightLeg.position.x = 0.118;
          leftLeg.rotation.set(0.08, -0.14, -0.085);
          rightLeg.rotation.set(-0.12, 0.16, 0.085);
          leftKneePivot.rotation.x = 0.06;
          rightKneePivot.rotation.x = 0.18;
          gunGroup.rotation.order = 'YXZ';
          gunGroup.position.set(0.015, 0.325 + breath * 0.004, 0.235);
          gunGroup.rotation.set(0.30 + breath * 0.008, 1.14, 0.08);
          gunGroup.updateMatrix();
          _ikTargetLocal.set(0.0, -0.066, -0.116).applyMatrix4(gunGroup.matrix);
          solveTwoBoneArmIK(leftArm, leftElbowPivot, _ikTargetLocal, -0.88, -0.32, -0.34, 0.242, 0.264);
          leftArmRig.handPivot.rotation.set(-0.32, 0, -0.18);
          _ikTargetLocal.set(0.0, -0.022, 0.225).applyMatrix4(gunGroup.matrix);
          solveTwoBoneArmIK(rightArm, rightElbowPivot, _ikTargetLocal, 0.62, -0.74, 0.14, 0.242, 0.264);
          rightArmRig.handPivot.rotation.set(-0.26, 0, 0.22);
        }
      } else {
        const rate = isKnocked || currentPosture === 'prone' ? 5.2 : 9.6;
        const phase = timeSec * rate;
        const sinP = Math.sin(phase);
        const isProneOrKnock = isKnocked || currentPosture === 'prone';
        const isCrouch = !isProneOrKnock && currentPosture === 'crouch';
        const hipAmp = isProneOrKnock ? 0.15 : isCrouch ? 0.36 : 0.62;

        if (isCrouch) {
          leftLeg.rotation.x = -0.82 + sinP * hipAmp * clampedSpd;
          rightLeg.rotation.x = -0.78 - sinP * hipAmp * clampedSpd;
          leftKneePivot.rotation.x = 1.48 + Math.max(0, -sinP) * 0.45 * clampedSpd;
          rightKneePivot.rotation.x = 1.48 + Math.max(0, sinP) * 0.45 * clampedSpd;
          bodyPivot.position.y = -0.33 + Math.abs(sinP) * 0.022 * clampedSpd;
        } else if (isProneOrKnock) {
          leftLeg.rotation.x = 0.16 + sinP * hipAmp * clampedSpd;
          rightLeg.rotation.x = 0.16 - sinP * hipAmp * clampedSpd;
          leftKneePivot.rotation.x = 0.38 + Math.max(0, sinP) * 0.38 * clampedSpd;
          rightKneePivot.rotation.x = 0.38 + Math.max(0, -sinP) * 0.38 * clampedSpd;
        } else {
          leftLeg.rotation.x = sinP * hipAmp * clampedSpd;
          rightLeg.rotation.x = -sinP * hipAmp * clampedSpd;
          // Authentic knee bend: lift leg forward & bend knee during swing-back push-off
          leftKneePivot.rotation.x =
            0.06 + Math.max(0, -Math.cos(phase)) * 0.88 * clampedSpd;
          rightKneePivot.rotation.x =
            0.06 + Math.max(0, Math.cos(phase)) * 0.88 * clampedSpd;
          bodyPivot.position.y = Math.abs(Math.cos(phase)) * 0.032 * clampedSpd;
          upperBody.rotation.x = 0.12 * clampedSpd;
          upperBody.rotation.y = (lobbyStance ? -0.08 : 0) - sinP * 0.065 * clampedSpd;
        }

        if (isUnarmed && !isKnocked && !isProneOrKnock) {
          leftArm.rotation.x = 0.06 - sinP * 0.62 * clampedSpd;
          rightArm.rotation.x = 0.06 + sinP * 0.62 * clampedSpd;
          leftElbowPivot.rotation.x = -0.28 - Math.max(0, sinP) * 0.55 * clampedSpd;
          rightElbowPivot.rotation.x = -0.28 - Math.max(0, -sinP) * 0.55 * clampedSpd;
        }
      }
      if (!isSwimming && !isSeated && activeEmote !== 'backflip_gun' && (!lobbyStance || clampedSpd > 0.05)) {
        gunGroup.position.y =
          (lobbyStance ? 0.23 : 0.375) + Math.abs(Math.sin(timeSec * 9.6)) * 0.02 * clampedSpd;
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
  ramp: THREE.Mesh;
  setRampOpen: (open: boolean) => void;
  updateKinematics: (
    dt: number,
    boardingDoorOpen: boolean,
    rampOpen: boolean,
    gearDeploy: number,
    wheelSpinRad: number
  ) => void;
  setPlaneSkin: (skinId?: string) => void;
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

  // C-130J Nose FLIR Turret + Dorsal SATCOM Radome + Wing Fuel Pods
  const flirBall = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), radomeMat);
  flirBall.position.set(0, -0.78, 8.2);
  const satcomDome = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 8), hullMat);
  satcomDome.scale.set(0.85, 0.55, 1.55);
  satcomDome.position.set(0, 2.1, 2.2);
  const cheatStripe = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.16, 13.4), stripeMat);
  cheatStripe.position.set(0, 0.12, 0.4);
  for (const fx of [-11.2, 11.2]) {
    const dropTank = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 2.4, 6, 10), hullMat);
    dropTank.rotation.x = Math.PI / 2;
    dropTank.position.set(fx, 1.15, 0.65);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 1.1), darkMetalMat);
    pylon.position.set(fx, 1.4, 0.65);
    group.add(dropTank, pylon);
  }
  for (const tx of [-9.8, -6.4, 6.4, 9.8]) {
    const flapTrack = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 8), darkMetalMat);
    flapTrack.rotation.x = -Math.PI / 2;
    flapTrack.position.set(tx, 1.48, -0.65);
    group.add(flapTrack);
  }

  group.add(
    fuselage,
    radome,
    flirBall,
    satcomDome,
    cheatStripe,
    cockpitGlass,
    cockpitFrame,
    buildWingSide(-1),
    buildWingSide(1),
    tailV,
    tailH,
    ramp,
    bayLight
  );

  // 4 Sculpted Wing Turboprops with Spinners & 6-Blade Feathered Propellers
  const propellers: THREE.Object3D[] = [];
  for (const ex of [-8.4, -4.35, 4.35, 8.4]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 2.85, 12), darkMetalMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 1.48, 1.85);

    const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 1.45), hullMat);
    intakeScoop.position.set(ex, 1.12, 2.05);

    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.72, 12), stripeMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.set(ex, 1.48, 3.5);
    group.add(nacelle, intakeScoop, spinner);

    const bladeHub = new THREE.Group();
    bladeHub.position.set(ex, 1.48, 3.35);
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const bladePivot = new THREE.Group();
      bladePivot.rotation.z = ang;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.46, 0.055), darkMetalMat);
      blade.position.y = 0.76;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.22, 0.058), stripeMat);
      tip.position.y = 1.44;
      bladePivot.add(blade, tip);
      bladeHub.add(bladePivot);
    }
    group.add(bladeHub);
    propellers.push(bladeHub);
  }

  // Wingtip navigation beacons + anti-collision tail strobe + Drop Contrail Ribbons
  const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  redLight.position.set(-13.85, 1.72, 0.65);
  const greenLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  greenLight.position.set(13.85, 1.72, 0.65);
  const tailBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  tailBeacon.position.set(0, 6.25, -7.9);

  const contrailMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const cx of [-13.85, 13.85]) {
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 18), contrailMat);
    trail.rotation.x = Math.PI / 2;
    trail.position.set(cx, 1.72, -9.2);
    group.add(trail);
  }
  group.add(redLight, greenLight, tailBeacon);

  // Retractable Tricycle Landing Gear (Front Dual Nose Tires + Twin Tandem Rear Main Bogies + Gear Doors)
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.88,
    metalness: 0.08,
  });
  const strutMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.86,
  });

  const makeWheel = (radius: number, width: number) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), rubberMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = castShadow;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.03, 12), strutMat);
    hub.rotation.z = Math.PI / 2;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(width + 0.015, radius * 1.92, 0.08), darkMetalMat);
    wg.add(tire, hub, tread);
    return wg;
  };

  // Nose Gear Bay + Hinged Doors + Retractable Strut + Dual Nose Tires
  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -1.24, 6.2);
  const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.72, 10), strutMat);
  noseStrut.position.set(0, -0.34, 0);
  const noseTorqueLink = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.3), darkMetalMat);
  noseTorqueLink.position.set(0, -0.45, -0.14);
  const noseWheelSpin = new THREE.Group();
  noseWheelSpin.position.set(0, -0.52, 0);
  const noseTireL = makeWheel(0.29, 0.16);
  noseTireL.position.x = -0.16;
  const noseTireR = makeWheel(0.29, 0.16);
  noseTireR.position.x = 0.16;
  noseWheelSpin.add(noseTireL, noseTireR);
  noseGearPivot.add(noseStrut, noseTorqueLink, noseWheelSpin);

  const noseDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 1.15), hullMat);
  noseDoorL.position.set(-0.34, -1.32, 6.2);
  const noseDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 1.15), hullMat);
  noseDoorR.position.set(0.34, -1.32, 6.2);
  group.add(noseGearPivot, noseDoorL, noseDoorR);

  // Main Tandem Landing Gear Bogies (Left & Right Sponsons) + Hinged Sponson Doors
  const mainGearPivots: THREE.Group[] = [];
  const mainDoors: Array<{ mesh: THREE.Mesh; side: -1 | 1 }> = [];
  const spinningWheelGroups: THREE.Group[] = [noseWheelSpin];
  for (const side of [-1, 1] as const) {
    const gearPivot = new THREE.Group();
    gearPivot.position.set(side * 1.82, -1.20, -0.45);
    const oleo = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.62, 10), strutMat);
    oleo.position.set(0, -0.3, 0);
    const bogieBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 1.35), darkMetalMat);
    bogieBeam.position.set(0, -0.46, 0);
    gearPivot.add(oleo, bogieBeam);

    for (const wz of [-0.46, 0.46]) {
      const wheelSpin = new THREE.Group();
      wheelSpin.position.set(0, -0.46, wz);
      const tire = makeWheel(0.39, 0.24);
      wheelSpin.add(tire);
      gearPivot.add(wheelSpin);
      spinningWheelGroups.push(wheelSpin);
    }

    const gearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 1.85), darkMetalMat);
    gearDoor.position.set(side * 2.15, -1.38, -0.45);
    group.add(gearPivot, gearDoor);
    mainGearPivots.push(gearPivot);
    mainDoors.push({ mesh: gearDoor, side });
  }

  // Animated Crew Side Boarding Doors (Port & Starboard forward hull) + Upper Tail Clamshell Door
  const crewDoorL = new THREE.Group();
  crewDoorL.position.set(-1.92, -0.15, 3.25);
  const crewDoorLPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.42, 0.98), stripeMat);
  crewDoorLPanel.position.set(0, 0, -0.49);
  const crewDoorLWindow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.42), glassMat);
  crewDoorLWindow.position.set(0, 0.32, -0.49);
  crewDoorL.add(crewDoorLPanel, crewDoorLWindow);

  const crewDoorR = new THREE.Group();
  crewDoorR.position.set(1.92, -0.15, 3.25);
  const crewDoorRPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.42, 0.98), stripeMat);
  crewDoorRPanel.position.set(0, 0, -0.49);
  const crewDoorRWindow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.42), glassMat);
  crewDoorRWindow.position.set(0, 0.32, -0.49);
  crewDoorR.add(crewDoorRPanel, crewDoorRWindow);

  const upperTailDoor = new THREE.Group();
  upperTailDoor.position.set(0, 0.12, -7.25);
  const upperTailDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 1.95), hullMat);
  upperTailDoorMesh.position.set(0, 0, -0.95);
  upperTailDoor.add(upperTailDoorMesh);
  group.add(crewDoorL, crewDoorR, upperTailDoor);

  let curDoorOpen = 0;
  let curRampOpen = 0;
  let curGearDeploy = 1;
  let curWheelAngle = 0;

  const setPlaneSkin = (skinId?: string) => {
    const spec = ALL_SKIN_CATALOG.find((s) => s.id === skinId && s.category === 'plane');
    if (!spec || spec.id === 'plane_hercules') {
      hullMat.color.setHex(textures ? 0xffffff : 0x3b4552);
      wingMat.color.setHex(0x475569);
      stripeMat.color.setHex(0xd97706);
      rampGlowMat.color.setHex(0xfbbf24);
      contrailMat.color.setHex(0xe0f2fe);
      hullMat.metalness = 0.58;
      hullMat.roughness = 0.44;
      return;
    }
    hullMat.color.setHex(spec.primaryHex);
    wingMat.color.setHex(spec.secondaryHex);
    stripeMat.color.setHex(spec.accentHex);
    rampGlowMat.color.setHex(spec.accentHex);
    contrailMat.color.setHex(spec.accentHex);
    hullMat.metalness = spec.rarity === 'Conqueror' || spec.rarity === 'Mythic' ? 0.78 : 0.62;
    hullMat.roughness = spec.rarity === 'Conqueror' || spec.rarity === 'Mythic' ? 0.24 : 0.38;
  };

  const applyKinematicsValues = (doorOpen: number, rOpen: number, gearDeploy: number, wheelSpin: number) => {
    // Crew boarding doors swing open outward
    crewDoorL.rotation.y = -doorOpen * 1.48;
    crewDoorR.rotation.y = doorOpen * 1.48;

    // Rear lower ramp + upper clamshell tail door
    ramp.rotation.x = THREE.MathUtils.lerp(0.36, -0.34, rOpen);
    ramp.position.set(0, THREE.MathUtils.lerp(-0.68, -1.12, rOpen), THREE.MathUtils.lerp(-7.65, -7.9, rOpen));
    upperTailDoor.rotation.x = rOpen * 0.65;
    bayLight.visible = rOpen > 0.15;
    rampGlowMat.opacity = 0.72 * THREE.MathUtils.clamp(rOpen * 1.3, 0, 1);

    // Retractable landing gear (1 = extended on tarmac, 0 = retracted inside fuselage/sponsons)
    const g = THREE.MathUtils.clamp(gearDeploy, 0, 1);
    const doorFrac = THREE.MathUtils.clamp(g * 2.2, 0, 1);
    noseGearPivot.rotation.x = -(1 - g) * (Math.PI * 0.54);
    noseGearPivot.position.y = THREE.MathUtils.lerp(-0.65, -1.24, g);
    noseGearPivot.visible = g > 0.03;
    noseDoorL.rotation.z = -doorFrac * 1.32;
    noseDoorR.rotation.z = doorFrac * 1.32;

    for (let i = 0; i < mainGearPivots.length; i++) {
      const mp = mainGearPivots[i];
      const side = i === 0 ? -1 : 1;
      mp.rotation.z = side * (1 - g) * (Math.PI * 0.48);
      mp.position.y = THREE.MathUtils.lerp(-0.78, -1.20, g);
      mp.visible = g > 0.03;
    }
    for (const md of mainDoors) {
      md.mesh.rotation.z = md.side * doorFrac * 1.25;
    }

    for (const wg of spinningWheelGroups) {
      wg.rotation.x = wheelSpin;
    }
  };

  const setRampOpen = (open: boolean) => {
    curRampOpen = open ? 1 : 0;
    applyKinematicsValues(curDoorOpen, curRampOpen, curGearDeploy, curWheelAngle);
  };

  const updateKinematics = (
    dt: number,
    boardingDoorOpen: boolean,
    rampOpen: boolean,
    gearDeploy: number,
    wheelSpinRad: number
  ) => {
    curDoorOpen = THREE.MathUtils.damp(curDoorOpen, boardingDoorOpen ? 1 : 0, 5.5, dt);
    curRampOpen = THREE.MathUtils.damp(curRampOpen, rampOpen ? 1 : 0, 5.2, dt);
    curGearDeploy = THREE.MathUtils.damp(curGearDeploy, gearDeploy, 3.6, dt);
    curWheelAngle += wheelSpinRad;
    applyKinematicsValues(curDoorOpen, curRampOpen, curGearDeploy, curWheelAngle);
  };

  applyKinematicsValues(0, 0, 1, 0);

  return { group, propellers, ramp, setRampOpen, updateKinematics, setPlaneSkin };
}

// =========================================================================
// COMPOSITE 3D VEHICLES (Delegated to full 30-Vehicle Fleet Builder)
// =========================================================================
export function createVehicleGroup(
  kind: VehicleKind,
  castShadow: boolean,
  skinId?: string
): VehicleRig {
  return createDetailedVehicleRig(kind, castShadow, skinId);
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
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.76 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.62, 6, 10), bodyMat);
    body.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
    head.position.set(0, 0.05, 0.45);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 6), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.02, 0.63);

    const wingGeo = new THREE.SphereGeometry(0.65, 10, 8);
    wingGeo.scale(1.15, 0.08, 0.38);
    const leftWing = new THREE.Mesh(wingGeo, bodyMat);
    leftWing.position.set(-0.68, 0.05, 0.05);
    const rightWing = new THREE.Mesh(wingGeo, bodyMat);
    rightWing.position.set(0.68, 0.05, 0.05);

    root.add(body, head, beak, leftWing, rightWing);
    limbs.push(leftWing, rightWing);
    return { kind, root, limbs, homeX, homeZ, angle, speed: 9.5 };
  }

  const coatHex =
    kind === 'snow_leopard' ? 0xdbe2ea : kind === 'yak' ? 0x292524 : 0x9a6539;
  const accentHex =
    kind === 'snow_leopard' ? 0x475569 : kind === 'yak' ? 0xf5f5f4 : 0xfef3c7;

  const coatMat = new THREE.MeshStandardMaterial({
    color: coatHex,
    map: kind === 'snow_leopard' ? getSnowLeopardFurTexture('wild', coatHex) : null,
    roughness: 0.84,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.65 });

  const bodyLen = kind === 'yak' ? 1.5 : 1.15;
  const bodyR = kind === 'yak' ? 0.39 : 0.25;
  const legH = kind === 'deer' ? 0.78 : 0.56;

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(bodyR, bodyLen * 0.62, 6, 12), coatMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.95, 1.0, 1.08);
  torso.position.set(0, legH + bodyR * 0.85, 0);

  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(bodyR * 0.52, 0.28, 6, 10), coatMat);
  neck.rotation.x = 0.58;
  neck.position.set(0, legH + bodyR * 1.25, bodyLen * 0.42);

  const head = new THREE.Mesh(new THREE.SphereGeometry(bodyR * 0.68, 12, 10), coatMat);
  head.scale.set(0.88, 0.92, 1.25);
  head.position.set(0, legH + bodyR * 1.48, bodyLen * 0.62);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(bodyR * 0.4, 10, 8), accentMat);
  snout.scale.set(0.9, 0.78, 1.18);
  snout.position.set(0, legH + bodyR * 1.38, bodyLen * 0.82);

  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.55, 5, 8), coatMat);
  tail.rotation.x = -0.88;
  tail.position.set(0, legH + bodyR * 0.75, -bodyLen * 0.55);

  root.add(torso, neck, head, snout, tail);

  if (kind === 'yak' || kind === 'deer') {
    for (const side of [-0.13, 0.13]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.38, 6), accentMat);
      horn.position.set(side, legH + bodyR * 1.95, bodyLen * 0.58);
      horn.rotation.z = side > 0 ? -0.35 : 0.35;
      root.add(horn);
    }
  }

  const legGeo = new THREE.CapsuleGeometry(0.068, legH - 0.08, 5, 8);
  legGeo.translate(0, -legH / 2, 0);
  const legPos = [
    [-0.19, legH, bodyLen * 0.34],
    [0.19, legH, bodyLen * 0.34],
    [-0.19, legH, -bodyLen * 0.34],
    [0.19, legH, -bodyLen * 0.34],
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
  dispose?: () => void;
}

const cachedLeopardFurMap = new Map<string, THREE.CanvasTexture>();
let cachedLeopardFurNormal: THREE.CanvasTexture | null = null;

function getSnowLeopardFurNormalMap(): THREE.CanvasTexture {
  if (cachedLeopardFurNormal) return cachedLeopardFurNormal;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const heights = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Directional fine fur tuft striations
        const h1 = Math.sin(x * 0.68 + Math.sin(y * 0.22) * 2.4) * 0.5;
        const h2 = Math.cos(y * 0.44 + x * 0.14) * 0.35;
        const grain = Math.sin((x * 12.9898 + y * 78.233)) * 43758.5453;
        const h3 = (grain - Math.floor(grain) - 0.5) * 0.45;
        heights[y * size + x] = h1 + h2 + h3;
      }
    }
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const strength = 1.65;
    for (let y = 0; y < size; y++) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
        const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
        const inv = 1 / Math.hypot(-dx, -dy, 1);
        const idx = (y * size + x) * 4;
        d[idx] = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  cachedLeopardFurNormal = tex;
  return tex;
}

function getSnowLeopardFurTexture(variantId: string, bodyHex: number): THREE.CanvasTexture {
  const key = `${variantId}_${bodyHex.toString(16)}_v2`;
  const cached = cachedLeopardFurMap.get(key);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseColor = new THREE.Color(bodyHex);
    const isDark = bodyHex === 0x1e293b;
    const lightCss = `#${baseColor.clone().lerp(new THREE.Color(0xf8fafc), isDark ? 0.08 : 0.16).getHexString()}`;
    const midCss = `#${baseColor.clone().lerp(new THREE.Color(0x64748b), isDark ? 0.12 : 0.22).getHexString()}`;
    const underCss = `#${baseColor.clone().lerp(new THREE.Color(0xcbd5e1), isDark ? 0.15 : 0.35).getHexString()}`;

    ctx.fillStyle = lightCss;
    ctx.fillRect(0, 0, size, size);

    // Dorsal-to-ventral coat gradient
    const furGrad = ctx.createLinearGradient(0, 0, 0, size);
    furGrad.addColorStop(0, midCss);
    furGrad.addColorStop(0.45, lightCss);
    furGrad.addColorStop(1, underCss);
    ctx.fillStyle = furGrad;
    ctx.fillRect(0, 0, size, size);

    // Fine directional fur hair micro-strokes
    for (let s = 0; s < 3200; s++) {
      const fx = (s * 97 + (s % 13) * 19) % size;
      const fy = (s * 173 + (s % 7) * 31) % size;
      ctx.strokeStyle =
        s % 3 === 0
          ? isDark
            ? 'rgba(148, 163, 184, 0.14)'
            : 'rgba(255, 255, 255, 0.24)'
          : 'rgba(30, 41, 59, 0.10)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + ((s % 5) - 2) * 1.4, fy + 6 + (s % 4));
      ctx.stroke();
    }

    // Authentic irregular Himalayan snow-leopard rosettes & clusters
    const darkRing = isDark ? 'rgba(148, 163, 184, 0.56)' : 'rgba(30, 41, 59, 0.78)';
    const innerSpot = isDark ? 'rgba(71, 85, 105, 0.45)' : 'rgba(100, 116, 139, 0.40)';
    for (let i = 0; i < 64; i++) {
      const rx = ((i * 79 + 27) % (size - 36)) + 18;
      const ry = ((i * 113 + 41) % (size - 36)) + 18;
      const rad = 11 + (i % 5) * 3.2;
      ctx.fillStyle = innerSpot;
      ctx.beginPath();
      ctx.arc(rx, ry, rad * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = darkRing;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0.25 + (i % 3) * 0.4, Math.PI * 1.15 + (i % 3) * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, rad * 0.96, Math.PI * 1.32 + (i % 3) * 0.4, Math.PI * 2.04 + (i % 3) * 0.4);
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

  // Soft radial contact shadow disc planted cleanly at y=0.012
  const petShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.74),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  petShadow.rotation.x = -Math.PI / 2;
  petShadow.position.y = 0.012;
  root.add(petShadow);

  const spec = PET_CATALOG.find((p) => p.id === petId) ?? PET_CATALOG[0];
  const initialVar =
    spec.variants.find((v) => v.id === variantId) ?? spec.variants[0];

  const furNormal = petId === 'snow_leopard' ? getSnowLeopardFurNormalMap() : null;
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: petId === 'snow_leopard' ? 0xdbe2ea : initialVar.bodyHex,
    map: petId === 'snow_leopard' ? getSnowLeopardFurTexture(initialVar.id, initialVar.bodyHex) : null,
    normalMap: furNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: petId === 'snow_leopard' ? 0.78 : 0.65,
    metalness: 0.03,
    sheen: petId === 'snow_leopard' ? 0.55 : 0.25,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xe2e8f0),
  });
  const bellyMat = new THREE.MeshPhysicalMaterial({
    color: initialVar.id === 'shadow' ? 0x64748b : 0xe5ebf2,
    normalMap: furNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.84,
    metalness: 0.02,
    sheen: 0.45,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color(0xf8fafc),
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: initialVar.scarfHex,
    roughness: 0.58,
    metalness: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: initialVar.accentHex,
    roughness: 0.34,
    metalness: 0.58,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x5c3317,
    roughness: 0.62,
    metalness: 0.18,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.26,
    metalness: 0.86,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.38,
    metalness: 0.18,
  });
  const nosePadMat = new THREE.MeshStandardMaterial({
    color: 0x3b282c,
    roughness: 0.28,
    metalness: 0.08,
  });

  // --- Sculpted BGMI Companion Pets (Bastet Cat, Crimson Hood Kitty, Rexy Mini Dino, Aero Astro-Bot) ---
  if (
    petId === 'bastet_cat' ||
    petId === 'frost_kitty' ||
    petId === 'mini_dino' ||
    petId === 'astro_bot'
  ) {
    const amberEyeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const cyanEyeMat = new THREE.MeshBasicMaterial({ color: initialVar.accentHex });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.06 });
    const tailPivot = new THREE.Group();
    const headPivot = new THREE.Group();
    let baseHoverY = 0;

    if (petId === 'bastet_cat') {
      // Sleek sculpted obsidian-and-gold Egyptian Bastet temple cat
      bodyMat.roughness = 0.36;
      bodyMat.metalness = 0.24;
      const furInnerEarMat = new THREE.MeshStandardMaterial({ color: 0x3f2a2d, roughness: 0.72, metalness: 0.08 });
      const eyeRimMat = new THREE.MeshStandardMaterial({ color: 0xc9962a, roughness: 0.28, metalness: 0.82 });
      const irisMat = new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.36,
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
      const slitMat = new THREE.MeshBasicMaterial({ color: 0x050508 });
      const whiskerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.35 });

      // Smooth rounded haunches & lower spine
      const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.152, 22, 18), bodyMat);
      haunch.scale.set(0.84, 1.02, 1.18);
      haunch.position.set(0, 0.148, -0.055);
      haunch.castShadow = castShadow;

      const flank = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.16, 10, 18), bodyMat);
      flank.position.set(0, 0.245, -0.015);
      flank.rotation.x = 0.38;
      flank.castShadow = castShadow;

      // Graceful upright tapered chest & neck
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.120, 0.31, 20), bodyMat);
      chest.position.set(0, 0.285, 0.032);
      chest.rotation.x = 0.14;
      chest.castShadow = castShadow;

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.16, 18), bodyMat);
      neck.position.set(0, 0.425, 0.056);
      neck.rotation.x = 0.08;
      neck.castShadow = castShadow;

      // Fitted beveled Egyptian usekh collar hugging the shoulders + carved scarab medallion
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.014, 12, 28), scarfMat);
      collar.rotation.x = Math.PI * 0.42;
      collar.position.set(0, 0.388, 0.052);
      const collarBib = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.108, 0.048, 24, 1, false), scarfMat);
      collarBib.position.set(0, 0.368, 0.054);
      collarBib.rotation.x = 0.14;
      const collarInner = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.009, 10, 26), accentMat);
      collarInner.rotation.x = Math.PI * 0.42;
      collarInner.position.set(0, 0.356, 0.058);
      const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.006, 8, 28), goldMat);
      collarRim.rotation.x = Math.PI * 0.42;
      collarRim.position.set(0, 0.348, 0.062);
      const scarabBase = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), goldMat);
      scarabBase.scale.set(0.95, 1.25, 0.42);
      scarabBase.position.set(0, 0.336, 0.148);
      const collarGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.021, 1), accentMat);
      collarGem.scale.set(0.85, 1.15, 0.55);
      collarGem.position.set(0, 0.336, 0.158);

      // Organically tapered feline front legs flowing from shoulders to paws + golden anklets
      for (const s of [-1, 1]) {
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 12), bodyMat);
        shoulder.scale.set(0.88, 1.12, 1.04);
        shoulder.position.set(s * 0.064, 0.275, 0.056);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.021, 0.26, 16), bodyMat);
        leg.position.set(s * 0.058, 0.140, 0.088);
        leg.rotation.x = -0.15;
        leg.castShadow = castShadow;
        const anklet = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 8, 16), goldMat);
        anklet.rotation.x = Math.PI / 2;
        anklet.position.set(s * 0.058, 0.052, 0.104);
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.029, 12, 10), bodyMat);
        paw.scale.set(0.95, 0.60, 1.32);
        paw.position.set(s * 0.058, 0.017, 0.122);
        // Folded hind haunch tuck
        const hindKnee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), bodyMat);
        hindKnee.scale.set(0.75, 0.96, 1.15);
        hindKnee.position.set(s * 0.092, 0.11, -0.018);
        const hindPaw = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), bodyMat);
        hindPaw.scale.set(0.9, 0.58, 1.25);
        hindPaw.position.set(s * 0.092, 0.017, 0.046);
        pivot.add(shoulder, leg, anklet, paw, hindKnee, hindPaw);
      }

      // Sculpted regal feline head + muzzle + nose leather + amber slit eyes + whiskers + tall cupped ears
      headPivot.position.set(0, 0.492, 0.065);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.094, 22, 18), bodyMat);
      skull.scale.set(0.94, 0.92, 1.06);
      headPivot.add(skull);

      const cheekBridge = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), bodyMat);
      cheekBridge.scale.set(1.22, 0.70, 0.85);
      cheekBridge.position.set(0, -0.024, 0.066);
      headPivot.add(cheekBridge);

      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.040, 14, 12), bodyMat);
      muzzle.scale.set(1.06, 0.78, 1.15);
      muzzle.position.set(0, -0.028, 0.102);
      headPivot.add(muzzle);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), nosePadMat);
      nose.scale.set(1.28, 0.78, 0.75);
      nose.position.set(0, -0.016, 0.145);
      headPivot.add(nose);

      // Refined golden forehead uraeus emblem
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.0125, 1), goldMat);
      crest.scale.set(0.75, 1.32, 0.48);
      crest.position.set(0, 0.056, 0.090);
      headPivot.add(crest);

      for (const s of [-1, 1]) {
        // Tall sculpted Egyptian cat ear with subtle rose-dark inner hollow & snug pierced gold ring
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.039, 0.148, 12), bodyMat);
        ear.scale.set(0.88, 1.0, 0.62);
        ear.position.set(s * 0.056, 0.128, -0.008);
        ear.rotation.z = -s * 0.15;
        ear.rotation.y = s * 0.12;
        headPivot.add(ear);

        const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.108, 10), furInnerEarMat);
        earInner.scale.set(0.85, 1.0, 0.36);
        earInner.position.set(s * 0.055, 0.122, 0.011);
        earInner.rotation.z = -s * 0.15;
        earInner.rotation.y = s * 0.12;
        headPivot.add(earInner);

        const earRing = new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0036, 8, 16), goldMat);
        earRing.position.set(s * 0.072, 0.096, 0.002);
        earRing.rotation.y = s * 0.30;
        headPivot.add(earRing);

        // Gilded kohl eyeliner rim + glowing clearcoat amber eye + vertical slit pupil + crisp white catchlight
        const eyeHolder = new THREE.Group();
        eyeHolder.position.set(s * 0.039, 0.016, 0.083);
        eyeHolder.rotation.y = s * 0.28;
        eyeHolder.rotation.z = -s * 0.14;

        const eyeRim = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0034, 8, 18), eyeRimMat);
        eyeRim.scale.set(1.12, 0.64, 0.46);
        eyeHolder.add(eyeRim);

        const eyeIris = new THREE.Mesh(new THREE.SphereGeometry(0.0165, 14, 12), irisMat);
        eyeIris.scale.set(1.08, 0.62, 0.42);
        eyeHolder.add(eyeIris);

        const slit = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 10, 8), slitMat);
        slit.scale.set(0.36, 1.15, 0.42);
        slit.position.set(0, 0, 0.0058);
        eyeHolder.add(slit);

        const catchDot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), whiteMat);
        catchDot.position.set(s * 0.004 + 0.0018, 0.004, 0.0086);
        eyeHolder.add(catchDot);

        headPivot.add(eyeHolder);

        // Fine curved feline whiskers
        for (let w = 0; w < 2; w++) {
          const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0006, 0.072, 5), whiskerMat);
          whisker.rotation.z = Math.PI / 2 + s * (0.08 + w * 0.14);
          whisker.rotation.y = -s * 0.25;
          whisker.position.set(s * 0.066, -0.026 - w * 0.010, 0.116);
          headPivot.add(whisker);
        }
      }

      // Graceful curved upright temple-cat tail with gold tail-band tip
      tailPivot.position.set(0, 0.075, -0.17);
      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.07, 0.13, -0.11),
        new THREE.Vector3(0.125, 0.29, -0.04),
        new THREE.Vector3(0.085, 0.42, 0.045),
        new THREE.Vector3(0.045, 0.46, 0.095),
      ]);
      const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 20, 0.020, 10, false), bodyMat);
      tailMesh.castShadow = castShadow;
      const tailBand = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0048, 8, 16), goldMat);
      tailBand.position.set(0.085, 0.42, 0.045);
      tailBand.rotation.x = Math.PI * 0.35;
      tailPivot.add(tailMesh, tailBand);

      pivot.add(haunch, flank, chest, neck, collar, collarBib, collarInner, collarRim, scarabBase, collarGem, headPivot, tailPivot);
    } else if (petId === 'frost_kitty') {
      // Plush crimson-and-gold hooded winter kitty (Image 1!)
      const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.38, 16), scarfMat);
      cloak.position.set(0, 0.19, 0);
      cloak.castShadow = castShadow;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.022, 8, 20), accentMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.03;
      headPivot.position.set(0, 0.40, 0.02);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), scarfMat);
      hood.scale.set(1.06, 1.02, 1.04);
      const furRim = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.028, 8, 20), whiteMat);
      furRim.position.set(0, 0.0, 0.10);
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), bodyMat);
      face.position.set(0, -0.005, 0.055);
      headPivot.add(hood, furRim, face);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.08, 6), scarfMat);
        ear.position.set(s * 0.095, 0.14, 0.01);
        ear.rotation.z = -s * 0.38;
        headPivot.add(ear);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), darkMat);
        eye.position.set(s * 0.046, 0.01, 0.165);
        headPivot.add(eye);
      }
      const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), accentMat);
      bow.scale.set(1.4, 0.8, 0.6);
      bow.position.set(0, 0.25, 0.155);
      pivot.add(cloak, trim, bow, headPivot, tailPivot);
    } else if (petId === 'mini_dino') {
      // Chibi upright olive-emerald dino buddy with cream belly & dorsal spines (Image 1!)
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), bodyMat);
      torso.scale.set(0.95, 1.15, 1.02);
      torso.position.set(0, 0.22, 0);
      torso.castShadow = castShadow;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), scarfMat);
      belly.scale.set(0.86, 1.05, 0.55);
      belly.position.set(0, 0.21, 0.13);
      for (const s of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.12, 10), bodyMat);
        foot.position.set(s * 0.11, 0.06, 0.02);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.06, 5, 8), bodyMat);
        arm.position.set(s * 0.16, 0.27, 0.10);
        arm.rotation.set(0.8, 0, -s * 0.4);
        pivot.add(foot, arm);
      }
      headPivot.position.set(0, 0.47, 0.05);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), bodyMat);
      head.scale.set(1.04, 0.88, 1.18);
      headPivot.add(head);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.14), bodyMat);
      snout.position.set(0, -0.02, 0.14);
      headPivot.add(snout);
      const grin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.024, 0.02), whiteMat);
      grin.position.set(0, -0.045, 0.205);
      headPivot.add(grin);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), whiteMat);
        eye.position.set(s * 0.075, 0.045, 0.135);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), darkMat);
        pupil.position.set(s * 0.075, 0.045, 0.156);
        headPivot.add(eye, pupil);
      }
      for (let i = 0; i < 4; i++) {
        const spine = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 5), accentMat);
        spine.position.set(0, 0.56 - i * 0.12, -0.06 - i * 0.06);
        spine.rotation.x = -0.8 - i * 0.18;
        pivot.add(spine);
      }
      tailPivot.position.set(0, 0.12, -0.18);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.36, 10), bodyMat);
      tail.rotation.x = -Math.PI * 0.58;
      tail.position.set(0, 0.02, -0.15);
      tailPivot.add(tail);
      pivot.add(torso, belly, headPivot, tailPivot);
    } else {
      // Hovering red/white Astro-Bot companion (Image 4!)
      baseHoverY = 0.72;
      bodyMat.roughness = 0.2;
      bodyMat.metalness = 0.38;
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.11), scarfMat);
      pack.position.set(0, 0.04, -0.14);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.10, 8, 14), bodyMat);
      body.position.set(0, 0.0, 0);
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.02, 8, 20), scarfMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.02;
      const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 10), cyanEyeMat);
      thruster.rotation.x = Math.PI;
      thruster.position.y = -0.18;
      headPivot.position.set(0, 0.24, 0);
      const helmetOrb = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), bodyMat);
      const earBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12), scarfMat);
      earBandL.rotation.z = Math.PI / 2;
      earBandL.position.set(-0.165, 0, 0);
      const earBandR = earBandL.clone();
      earBandR.position.x = 0.165;
      const visor = new THREE.Mesh(
        new THREE.SphereGeometry(0.142, 16, 12, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.28, Math.PI * 0.44),
        new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08, metalness: 0.85 }),
      );
      visor.position.z = 0.032;
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.10, 6), scarfMat);
      ant.position.y = 0.20;
      const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), cyanEyeMat);
      antTip.position.y = 0.26;
      headPivot.add(helmetOrb, earBandL, earBandR, visor, ant, antTip);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), cyanEyeMat);
        eye.position.set(s * 0.052, 0.01, 0.168);
        headPivot.add(eye);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 6, 8), scarfMat);
        arm.position.set(s * 0.155, 0.02, 0.02);
        arm.rotation.z = -s * 0.35;
        pivot.add(arm);
      }
      pivot.add(pack, body, belt, thruster, headPivot, tailPivot);
    }

    return {
      petId,
      root,
      setVariant: (nextVar) => {
        const v = spec.variants.find((item) => item.id === nextVar) ?? spec.variants[0];
        bodyMat.color.setHex(v.bodyHex);
        scarfMat.color.setHex(v.scarfHex);
        accentMat.color.setHex(v.accentHex);
        cyanEyeMat.color.setHex(v.accentHex);
      },
      animate: (timeSec, anim) => {
        const isDance = anim === 'dance';
        const isJump = anim === 'jump';
        const isLove = anim === 'love';
        const bob = baseHoverY > 0 ? Math.sin(timeSec * 3.1) * 0.09 : Math.sin(timeSec * 2.8) * 0.012;
        const hop = isJump ? Math.abs(Math.sin(timeSec * 7.5)) * 0.28 : isDance ? Math.abs(Math.sin(timeSec * 6.5)) * 0.14 : 0;
        pivot.position.y = baseHoverY + bob + hop;
        pivot.rotation.y = isDance ? Math.sin(timeSec * 5) * 0.55 : isLove ? Math.sin(timeSec * 3) * 0.18 : Math.sin(timeSec * 1.1) * 0.06;
        pivot.rotation.z = isDance ? Math.sin(timeSec * 6.5) * 0.14 : isLove ? 0.12 * Math.sin(timeSec * 4) : 0;
        headPivot.rotation.z = Math.sin(timeSec * 2.0) * 0.06;
        tailPivot.rotation.y = Math.sin(timeSec * (isDance ? 9 : 3.2)) * 0.28;
      },
    };
  }
  const resolveIrisHex = (vId: string) =>
    vId === 'amber' ? 0xd97706 : vId === 'shadow' ? 0xa855f7 : 0x38bdf8;
  const eyeScleraMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.22,
    metalness: 0.04,
  });
  const eyeIrisMat = new THREE.MeshPhysicalMaterial({
    color: resolveIrisHex(initialVar.id),
    emissive: resolveIrisHex(initialVar.id),
    emissiveIntensity: 0.14,
    roughness: 0.1,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x030712 });
  const eyeCatchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  if (petId === 'snow_leopard') {
    petShadow.scale.set(1.12, 1.24, 1);

    // Sculpted anatomical Snow Leopard Cub torso + shoulders + haunches
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.3, 12, 22), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(1.04, 1.0, 0.96);
    torso.position.set(0, 0.295, -0.01);
    torso.castShadow = castShadow;

    const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(0.158, 20, 16), bellyMat);
    chestFluff.scale.set(0.94, 1.04, 0.9);
    chestFluff.position.set(0, 0.295, 0.155);

    const bellyUnderside = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.26, 8, 16), bellyMat);
    bellyUnderside.rotation.x = Math.PI / 2;
    bellyUnderside.scale.set(0.95, 1.0, 0.72);
    bellyUnderside.position.set(0, 0.225, 0.0);

    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.172, 20, 16), bodyMat);
    rump.scale.set(1.0, 0.96, 1.08);
    rump.position.set(0, 0.295, -0.15);
    rump.castShadow = castShadow;

    // Articulated Head Pivot for natural head tilts, nods, and attentive tracking
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.49, 0.23);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 20), bodyMat);
    head.scale.set(1.08, 0.95, 1.02);
    head.position.set(0, 0.02, 0.02);
    head.castShadow = castShadow;

    const browRidge = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 14), bodyMat);
    browRidge.scale.set(1.12, 0.72, 0.9);
    browRidge.position.set(0, 0.078, 0.078);

    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), bellyMat);
    cheekL.scale.set(1.0, 0.85, 0.95);
    cheekL.position.set(-0.135, -0.032, 0.055);
    const cheekR = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), bellyMat);
    cheekR.scale.set(1.0, 0.85, 0.95);
    cheekR.position.set(0.135, -0.032, 0.055);

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.084, 18, 14), bellyMat);
    muzzle.scale.set(1.16, 0.8, 1.02);
    muzzle.position.set(0, -0.032, 0.175);

    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 10), bellyMat);
    chin.scale.set(1.05, 0.72, 0.95);
    chin.position.set(0, -0.075, 0.16);

    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 6, 12), bodyMat);
    noseBridge.rotation.x = 0.85;
    noseBridge.position.set(0, 0.022, 0.19);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 14, 10), nosePadMat);
    nose.scale.set(1.28, 0.78, 0.78);
    nose.position.set(0, -0.005, 0.252);

    const eyelids: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      // Rounded snow-leopard ears with dark rim + soft tuft
      const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), bodyMat);
      earOuter.scale.set(0.95, 1.06, 0.52);
      earOuter.position.set(sx * 0.145, 0.175, -0.01);
      earOuter.rotation.z = sx * -0.38;
      earOuter.rotation.y = sx * 0.18;

      const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), bellyMat);
      earInner.scale.set(0.88, 0.98, 0.34);
      earInner.position.set(sx * 0.146, 0.168, 0.015);
      earInner.rotation.z = sx * -0.38;
      earInner.rotation.y = sx * 0.18;

      const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), darkMat);
      earTip.scale.set(0.9, 0.65, 0.42);
      earTip.position.set(sx * 0.155, 0.215, -0.018);
      earTip.rotation.z = sx * -0.38;

      // Recessed orbital eye socket + realistic feline iris + vertical slit pupil + animated eyelid
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(sx * 0.078, 0.042, 0.184);
      eyeGroup.rotation.y = sx * 0.22;

      const eyeRing = new THREE.Mesh(new THREE.SphereGeometry(0.033, 14, 12), darkMat);
      eyeRing.scale.set(1.16, 0.96, 0.48);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), eyeScleraMat);
      sclera.scale.set(1.1, 0.92, 0.52);
      sclera.position.z = 0.004;

      const eyeIris = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), eyeIrisMat);
      eyeIris.scale.set(1.04, 0.95, 0.54);
      eyeIris.position.z = 0.009;

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), eyePupilMat);
      pupil.scale.set(0.56, 1.32, 0.6);
      pupil.position.z = 0.016;

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), eyeCatchMat);
      catchlight.position.set(sx * -0.006, 0.007, 0.021);

      const eyelid = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        bodyMat
      );
      eyelid.scale.set(1.14, 0.98, 0.58);
      eyelid.rotation.x = -Math.PI * 0.52;
      eyelid.position.set(0, 0.004, 0.004);
      eyelids.push(eyelid);

      eyeGroup.add(eyeRing, sclera, eyeIris, pupil, catchlight, eyelid);
      headPivot.add(earOuter, earInner, earTip, eyeGroup);
    }

    headPivot.add(head, browRidge, cheekL, cheekR, muzzle, chin, noseBridge, nose);

    // Snug Tactical Expedition Bandana + Gold Tag
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.042, 12, 24), scarfMat);
    scarfCollar.rotation.x = Math.PI / 2 + 0.2;
    scarfCollar.position.set(0, 0.39, 0.195);
    const scarfBib = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.19, 4), scarfMat);
    scarfBib.rotation.x = Math.PI - 0.3;
    scarfBib.rotation.y = Math.PI / 4;
    scarfBib.scale.set(1.08, 1, 0.38);
    scarfBib.position.set(0, 0.32, 0.325);
    const collarTag = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 14), goldMat);
    collarTag.rotation.x = Math.PI / 2;
    collarTag.position.set(0, 0.355, 0.34);

    // Compact Leather Expedition Saddle Pack
    const miniPack = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.12, 10, 16), packMat);
    miniPack.scale.set(1.12, 0.88, 0.76);
    miniPack.position.set(0, 0.425, -0.03);
    const packFlap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 12), packMat);
    packFlap.scale.set(1.14, 0.5, 0.84);
    packFlap.position.set(0, 0.48, -0.03);
    const packClasp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 12), goldMat);
    packClasp.rotation.x = Math.PI / 2;
    packClasp.position.set(0, 0.45, -0.108);
    const packAccent = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.011, 8, 18), accentMat);
    packAccent.rotation.x = Math.PI / 2;
    packAccent.position.set(0, 0.425, -0.03);

    // 4 Anatomical Cub Legs + Plush Paws + Toes
    const legGeo = new THREE.CapsuleGeometry(0.052, 0.135, 8, 14);
    legGeo.translate(0, -0.095, 0);
    const pawGeo = new THREE.SphereGeometry(0.055, 14, 10);
    pawGeo.scale(1.06, 0.65, 1.25);
    const toeGeo = new THREE.SphereGeometry(0.019, 8, 8);
    const legs: THREE.Mesh[] = [];
    for (const [lx, lz] of [
      [-0.118, 0.15],
      [0.118, 0.15],
      [-0.122, -0.16],
      [0.122, -0.16],
    ]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 0.21, lz);
      leg.castShadow = castShadow;
      const paw = new THREE.Mesh(pawGeo, bellyMat);
      paw.position.set(0, -0.175, 0.018);
      for (const tx of [-0.022, 0, 0.022]) {
        const toe = new THREE.Mesh(toeGeo, bellyMat);
        toe.scale.set(0.85, 0.72, 1.15);
        toe.position.set(tx, -0.184, 0.068);
        leg.add(toe);
      }
      leg.add(paw);
      pivot.add(leg);
      legs.push(leg);
    }

    // Two-Segment Articulated Long Fluffy Snow Leopard Tail
    const tailBasePivot = new THREE.Group();
    tailBasePivot.position.set(0, 0.31, -0.27);
    const tailBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 10, 14), bodyMat);
    tailBase.rotation.x = -1.05;
    tailBase.position.set(0, -0.04, -0.12);
    tailBase.castShadow = castShadow;

    const tailTipPivot = new THREE.Group();
    tailTipPivot.position.set(0, -0.09, -0.23);
    const tailTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.22, 10, 14), bodyMat);
    tailTip.rotation.x = -0.55;
    tailTip.position.set(0, 0.05, -0.11);
    const tailTipBlack = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), darkMat);
    tailTipBlack.scale.set(0.95, 0.95, 1.2);
    tailTipBlack.position.set(0, 0.11, -0.21);
    tailTipPivot.add(tailTip, tailTipBlack);
    tailBasePivot.add(tailBase, tailTipPivot);

    pivot.add(
      torso,
      chestFluff,
      bellyUnderside,
      rump,
      headPivot,
      scarfCollar,
      scarfBib,
      collarTag,
      miniPack,
      packFlap,
      packClasp,
      packAccent,
      tailBasePivot
    );

    return {
      petId,
      root,
      setVariant: (nextVar) => {
        const v = spec.variants.find((item) => item.id === nextVar) ?? spec.variants[0];
        bodyMat.map = getSnowLeopardFurTexture(v.id, v.bodyHex);
        bodyMat.color.setHex(v.id === 'snow' ? 0xdbe2ea : v.bodyHex);
        bodyMat.needsUpdate = true;
        bellyMat.color.setHex(v.id === 'shadow' ? 0x64748b : 0xe5ebf2);
        scarfMat.color.setHex(v.scarfHex);
        accentMat.color.setHex(v.accentHex);
        const irisHex = resolveIrisHex(v.id);
        eyeIrisMat.color.setHex(irisHex);
        eyeIrisMat.emissive.setHex(irisHex);
      },
      animate: (timeSec, anim, speedNorm = 0) => {
        // Natural feline blinking every ~3.8s
        const blinkCycle = timeSec % 3.85;
        const blinkClosed =
          blinkCycle > 3.68 ? Math.sin(((blinkCycle - 3.68) / 0.17) * Math.PI) : 0;
        const lidRot =
          anim === 'sleep'
            ? -0.05
            : THREE.MathUtils.lerp(-Math.PI * 0.52, -0.05, blinkClosed);
        for (const lid of eyelids) {
          lid.rotation.x = lidRot;
        }

        if (anim === 'sleep') {
          pivot.position.y = 0.02 + Math.sin(timeSec * 2.1) * 0.008;
          pivot.rotation.set(0, 0, 0.16);
          headPivot.position.set(0, 0.36, 0.21);
          headPivot.rotation.set(0.32, 0.25, -0.15);
          for (const leg of legs) leg.rotation.x = 1.1;
          tailBasePivot.rotation.y = Math.sin(timeSec * 1.4) * 0.14;
          tailTipPivot.rotation.y = Math.sin(timeSec * 1.4 - 0.8) * 0.22;
          petShadow.scale.set(1.22, 1.32, 1);
          return;
        }

        headPivot.position.set(0, 0.49 + Math.sin(timeSec * 2.8) * 0.01, 0.23);
        if (anim === 'dance' || anim === 'love') {
          const hop = Math.abs(Math.sin(timeSec * 6.5));
          pivot.position.y = 0.018 + hop * 0.22;
          pivot.rotation.set(-hop * 0.14, Math.sin(timeSec * 3.8) * 0.55, Math.sin(timeSec * 7.6) * 0.1);
          headPivot.rotation.set(-0.18, Math.sin(timeSec * 5.2) * 0.24, Math.sin(timeSec * 6.5) * 0.16);
          legs[0].rotation.x = -0.35 * hop;
          legs[1].rotation.x = -0.35 * hop;
          legs[2].rotation.x = 0.25 * hop;
          legs[3].rotation.x = 0.25 * hop;
          tailBasePivot.rotation.y = Math.sin(timeSec * 9.0) * 0.48;
          tailTipPivot.rotation.y = Math.sin(timeSec * 9.0 - 0.9) * 0.52;
          const sc = 1.12 - hop * 0.22;
          petShadow.scale.set(sc, sc * 1.1, 1);
        } else if (anim === 'jump') {
          const h = Math.abs(Math.sin(timeSec * 5.2));
          pivot.position.y = 0.015 + h * 0.34;
          pivot.rotation.set(-Math.sin(timeSec * 5.2) * 0.18, 0, 0);
          headPivot.rotation.set(-0.15, 0, 0);
          legs[0].rotation.x = -0.45 * h;
          legs[1].rotation.x = -0.45 * h;
          legs[2].rotation.x = 0.42 * h;
          legs[3].rotation.x = 0.42 * h;
          tailBasePivot.rotation.y = Math.sin(timeSec * 6.5) * 0.36;
          tailTipPivot.rotation.y = Math.sin(timeSec * 6.5 - 0.8) * 0.42;
          const sc = 1.12 - h * 0.28;
          petShadow.scale.set(sc, sc * 1.1, 1);
        } else if (anim === 'run' || speedNorm > 0.15) {
          const r = Math.max(0.4, speedNorm);
          const stride = Math.sin(timeSec * 12);
          pivot.position.y = 0.015 + Math.abs(stride) * 0.09 * r;
          pivot.rotation.set(0.06 * r, 0, 0);
          headPivot.rotation.set(-0.08, 0, 0);
          legs[0].rotation.x = stride * 0.7 * r;
          legs[1].rotation.x = stride * 0.7 * r * 0.85;
          legs[2].rotation.x = -stride * 0.7 * r;
          legs[3].rotation.x = -stride * 0.7 * r * 0.85;
          tailBasePivot.rotation.y = Math.sin(timeSec * 7.5) * 0.35;
          tailTipPivot.rotation.y = Math.sin(timeSec * 7.5 - 0.8) * 0.4;
          petShadow.scale.set(1.1, 1.22, 1);
        } else {
          pivot.position.y = 0.014 + Math.sin(timeSec * 2.4) * 0.008;
          pivot.rotation.set(0, 0, 0);
          headPivot.rotation.set(
            Math.sin(timeSec * 1.6) * 0.05,
            Math.sin(timeSec * 0.9) * 0.14,
            Math.sin(timeSec * 1.15) * 0.07
          );
          for (const leg of legs) leg.rotation.x = 0;
          tailBasePivot.rotation.y = Math.sin(timeSec * 3.8) * 0.3;
          tailTipPivot.rotation.y = Math.sin(timeSec * 3.8 - 0.9) * 0.38;
          petShadow.scale.set(1.12, 1.24, 1);
        }
      },
    };
  }

  // Himalayan Parrot (3D Sculpted)
  const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.24, 10, 18), bodyMat);
  pBody.position.set(0, 0.34, 0);
  pBody.rotation.x = 0.15;
  pBody.castShadow = castShadow;

  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 18), bodyMat);
  pHead.position.set(0, 0.61, 0.05);
  pHead.castShadow = castShadow;

  const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.15, 12), darkMat);
  beakUpper.rotation.x = Math.PI / 2 + 0.32;
  beakUpper.position.set(0, 0.585, 0.22);

  // Expressive Glossy 3D Parrot Eyes + Translucent Aviator Rim Goggles
  const pEyeScleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.05 });
  const pIrisMat = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.12, metalness: 0.1, clearcoat: 1.0 });
  const pPupilMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
  const pCatchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pGoggleRimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.72 });
  const pGoggleLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1.0,
  });
  const goggleBand = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 10, 24), pGoggleRimMat);
  goggleBand.rotation.x = Math.PI / 2;
  goggleBand.position.set(0, 0.655, 0.04);
  for (const gx of [-0.068, 0.068]) {
    const eyeSclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), pEyeScleraMat);
    eyeSclera.position.set(gx, 0.65, 0.185);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), pIrisMat);
    iris.position.set(gx, 0.65, 0.199);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), pPupilMat);
    pupil.position.set(gx, 0.65, 0.208);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), pCatchMat);
    glint.position.set(gx + 0.008, 0.658, 0.218);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 8, 16), pGoggleRimMat);
    rim.position.set(gx, 0.65, 0.202);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.008, 14), pGoggleLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 0.65, 0.204);
    pivot.add(eyeSclera, iris, pupil, glint, rim, lens);
  }

  const pScarf = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.038, 10, 20), scarfMat);
  pScarf.rotation.x = Math.PI / 2 + 0.15;
  pScarf.position.set(0, 0.49, 0.04);
  const pPack = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.1, 8, 12), packMat);
  pPack.scale.set(1.05, 1.0, 0.72);
  pPack.position.set(0, 0.37, -0.135);

  const wingGeo = new THREE.SphereGeometry(0.18, 14, 12);
  wingGeo.scale(1.15, 0.24, 0.62);
  const tipGeo = new THREE.SphereGeometry(0.11, 12, 10);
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

  const pTail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.38, 10), scarfMat);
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
        petShadow.scale.set(0.75, 0.75, 1);
      } else if (anim === 'dance') {
        const flap = Math.sin(timeSec * 10) * 0.45 + 0.35;
        pivot.position.y = 0.015 + Math.abs(Math.sin(timeSec * 6)) * 0.12;
        pivot.rotation.set(0, Math.sin(timeSec * 4.2) * 0.45, Math.sin(timeSec * 6) * 0.18);
        leftWingPivot.rotation.z = flap;
        rightWingPivot.rotation.z = -flap;
        petShadow.scale.set(0.92, 0.92, 1);
      } else if (anim === 'love') {
        pivot.position.y = 0.03 + Math.sin(timeSec * 4) * 0.025;
        pivot.rotation.set(0, 0, Math.sin(timeSec * 3) * 0.1);
        leftWingPivot.rotation.z = 0.9;
        rightWingPivot.rotation.z = -0.9;
        petShadow.scale.set(0.95, 0.95, 1);
      } else {
        pivot.position.y = 0.02 + Math.sin(timeSec * 3) * 0.015;
        pivot.rotation.set(0, 0, 0);
        leftWingPivot.rotation.z = 1.15;
        rightWingPivot.rotation.z = -1.15;
        petShadow.scale.set(0.95, 0.95, 1);
      }
    },
  };
}

export interface WeaponVisualBundle {
  group: THREE.Group;
  muzzlePoint: THREE.Object3D;
  setWeapon: (
    weaponId: WeaponId,
    attachments?: Partial<EquippedAttachments>,
    gunTintHex?: number | null,
    gunAccentHex?: number | null,
    emissiveHex?: number | null,
    gunSkinId?: string | null
  ) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

function normalizeExtrudeUvs(geo: THREE.BufferGeometry, tileX = 1, tileY = 1): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  if (!bb || !uv || !pos) return geo;
  const sizeX = Math.max(1e-4, bb.max.x - bb.min.x);
  const sizeY = Math.max(1e-4, bb.max.y - bb.min.y);
  const sizeZ = Math.max(1e-4, bb.max.z - bb.min.z);
  // Pick the two largest spatial axes so side profiles & elongated hulls map smoothly to [0..1]
  const useZY = sizeZ >= sizeX;
  for (let i = 0; i < uv.count; i++) {
    const uVal = useZY ? (pos.getZ(i) - bb.min.z) / sizeZ : (pos.getX(i) - bb.min.x) / sizeX;
    const vVal = (pos.getY(i) - bb.min.y) / sizeY;
    uv.setXY(i, uVal * tileX, vVal * tileY);
  }
  uv.needsUpdate = true;
  return geo;
}

function buildBeveledReceiverGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Side profile in (z, y): extruded along X width then rotated into rifle (+Z forward) orientation
  s.moveTo(-0.185, -0.024);
  s.lineTo(-0.165, 0.044);
  s.lineTo(0.145, 0.048);
  s.lineTo(0.165, 0.036);
  s.lineTo(0.165, -0.016);
  s.lineTo(0.105, -0.024);
  s.lineTo(0.098, -0.056); // Flared magwell front lip
  s.lineTo(0.026, -0.054); // Magwell back lip
  s.lineTo(-0.025, -0.034);
  s.lineTo(-0.165, -0.034);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.024);
  geo.rotateY(-Math.PI / 2);
  normalizeExtrudeUvs(geo, 1.0, 0.65);
  return geo;
}

function buildBeveledHandguardGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.022, -0.024);
  s.lineTo(-0.028, -0.008);
  s.lineTo(-0.026, 0.024);
  s.lineTo(-0.014, 0.032);
  s.lineTo(0.014, 0.032);
  s.lineTo(0.026, 0.024);
  s.lineTo(0.028, -0.008);
  s.lineTo(0.022, -0.024);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.285,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.1425);
  normalizeExtrudeUvs(geo, 1.15, 0.5);
  return geo;
}

function buildBeveledPmagGeo(curvedStrong = false): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const curveX = curvedStrong ? 0.072 : 0.038;
  s.moveTo(-0.033, 0.01);
  s.lineTo(0.033, 0.01);
  s.quadraticCurveTo(0.038, -0.085, 0.032 + curveX, -0.175);
  s.lineTo(-0.030 + curveX, -0.182);
  s.quadraticCurveTo(-0.028, -0.095, -0.033, 0.01);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.017);
  geo.rotateY(-Math.PI / 2);
  normalizeExtrudeUvs(geo, 0.6, 1.0);
  return geo;
}

function buildBeveledStockGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Crane / SOPMOD adjustable stock profile (+Z forward mapped before rotateY)
  s.moveTo(0.0, 0.032);
  s.lineTo(-0.095, 0.036);
  s.lineTo(-0.205, 0.032);
  s.lineTo(-0.222, -0.082);
  s.lineTo(-0.178, -0.086);
  s.lineTo(-0.115, -0.038);
  s.lineTo(-0.02, -0.022);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.148, -0.008);
  hole.lineTo(-0.088, -0.002);
  hole.lineTo(-0.092, -0.022);
  hole.lineTo(-0.142, -0.034);
  hole.closePath();
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.021);
  geo.rotateY(-Math.PI / 2);
  normalizeExtrudeUvs(geo, 0.9, 0.6);
  return geo;
}

function buildBeveledPistolGripGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.018, 0.0);
  s.lineTo(0.022, 0.0);
  s.lineTo(-0.008, -0.105);
  s.lineTo(-0.026, -0.118);
  s.lineTo(-0.056, -0.108);
  s.lineTo(-0.032, -0.035);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.014);
  geo.rotateY(-Math.PI / 2);
  normalizeExtrudeUvs(geo, 0.45, 0.7);
  return geo;
}

export function createWeaponVisualBundle(
  castShadow = false,
  textures?: ProceduralTextureSet
): WeaponVisualBundle {
  const group = new THREE.Group();
  const gearPbr = getSharedGearPbrMaps();

  const gunBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    map: textures?.gunMetalTex ?? null,
    normalMap: textures?.weaponNormalMap ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.34,
    metalness: 0.72,
    clearcoat: 0.36,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.35,
  });
  const gunAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0x475569,
    map: textures?.gunMetalTex ?? null,
    normalMap: textures?.weaponNormalMap ?? null,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.26,
    metalness: 0.80,
    clearcoat: 0.58,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.48,
  });
  const gunMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a222d,
    map: textures?.gunMetalTex ?? null,
    normalMap: textures?.weaponNormalMap ?? null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.24,
    metalness: 0.90,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.45,
  });
  const magMat = new THREE.MeshPhysicalMaterial({
    color: 0x182230,
    map: textures?.carbonWeaveTex ?? null,
    normalMap: textures?.weaponNormalMap ?? null,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.46,
    metalness: 0.38,
    clearcoat: 0.2,
    envMapIntensity: 1.25,
  });
  // Internal crystalline core shimmer (only visible on Glacier / crystalline gun skins!)
  const iceCoreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.44,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.90,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c3f18,
    map: textures?.cedarTimber ?? null,
    normalMap: textures?.cedarNormal ?? null,
    roughness: 0.58,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a024,
    roughness: 0.24,
    metalness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.95,
    envMapIntensity: 1.6,
  });
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.22,
    roughness: 0.03,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.65,
    iridescenceIOR: 1.38,
    envMapIntensity: 1.9,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });

  // Sculpted beveled upper/lower AR receiver + brass deflector + bolt carrier + trigger guard
  const receiver = new THREE.Mesh(buildBeveledReceiverGeo(), gunBodyMat);
  receiver.position.set(0, 0.004, 0.005);
  const receiverTopShroud = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.02, 0.31), gunAccentMat);
  receiverTopShroud.position.set(0, 0.046, 0.005);
  const brassDeflector = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.028), gunAccentMat);
  brassDeflector.position.set(-0.032, 0.02, -0.028);
  brassDeflector.rotation.y = 0.35;
  const forwardAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.032, 10), gunMetalMat);
  forwardAssist.rotation.x = Math.PI / 2;
  forwardAssist.position.set(-0.03, 0.016, -0.095);
  const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.105), chromeMat);
  boltCarrier.position.set(-0.027, 0.018, 0.022);
  const chargingHandle = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.012, 0.022), gunMetalMat);
  chargingHandle.position.set(0, 0.042, -0.172);
  const triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0042, 8, 14, Math.PI), gunMetalMat);
  triggerGuard.rotation.y = Math.PI / 2;
  triggerGuard.rotation.z = Math.PI;
  triggerGuard.position.set(0, -0.032, -0.056);
  const triggerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.024, 0.008), chromeMat);
  triggerBlade.position.set(0, -0.034, -0.052);
  triggerBlade.rotation.x = 0.32;

  // Sculpted beveled M-LOK / Quad-Rail handguard + cooling ribs + iron sights + PEQ laser
  const handguardGroup = new THREE.Group();
  const handguardCore = new THREE.Mesh(buildBeveledHandguardGeo(), gunAccentMat);
  handguardCore.position.set(0, 0.016, 0.295);
  handguardGroup.add(handguardCore);
  for (let r = 0; r < 6; r++) {
    const ventRing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.058, 0.018), gunMetalMat);
    ventRing.position.set(0, 0.018, 0.178 + r * 0.048);
    handguardGroup.add(ventRing);
  }
  const railSideL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.25), gunMetalMat);
  railSideL.position.set(0.031, 0.018, 0.295);
  const railSideR = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.25), gunMetalMat);
  railSideR.position.set(-0.031, 0.018, 0.295);
  const railBottom = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.01, 0.24), gunMetalMat);
  railBottom.position.set(0, -0.014, 0.295);
  const peqBox = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.068), magMat);
  peqBox.position.set(-0.03, 0.024, 0.365);
  handguardGroup.add(railSideL, railSideR, railBottom, peqBox);

  // Full-length machined Picatinny top rail + iconic M416 flip-up front & rear iron sights
  const upperRailGroup = new THREE.Group();
  const upperRailBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.56), gunMetalMat);
  upperRailBase.position.set(0, 0.056, 0.125);
  upperRailGroup.add(upperRailBase);
  for (let t = 0; t < 15; t++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.007, 0.016), gunMetalMat);
    tooth.position.set(0, 0.064, -0.13 + t * 0.037);
    upperRailGroup.add(tooth);
  }
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 0.024), gunMetalMat);
  frontSight.position.set(0, 0.072, 0.415);
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.028, 0.028), gunMetalMat);
  rearSight.position.set(0, 0.07, -0.088);
  upperRailGroup.add(frontSight, rearSight);

  // Translucent crystalline internal core rods + faceted Glacier crystal shards (shown on Glacier M416!)
  const iceCoreGroup = new THREE.Group();
  const coreBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.42, 8), iceCoreMat);
  coreBarrel.rotation.x = Math.PI / 2;
  coreBarrel.position.set(0, 0.018, 0.18);
  const coreMagSpine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.12, 0.04), iceCoreMat);
  coreMagSpine.position.set(0, -0.095, 0.068);
  coreMagSpine.rotation.x = 0.22;
  const coreStockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 8), iceCoreMat);
  coreStockRod.rotation.x = Math.PI / 2;
  coreStockRod.position.set(0, 0.018, -0.34);
  const shardGeo = new THREE.OctahedronGeometry(0.022, 0);
  const shardSpecs: Array<[number, number, number, number, number, number, number]> = [
    [0.029, 0.042, 0.24, 0.4, 0.2, 0.6, 1.3],
    [-0.029, 0.036, 0.31, -0.3, 0.5, 0.4, 1.1],
    [0.026, -0.008, 0.35, 0.5, -0.3, 0.2, 0.95],
    [-0.024, 0.044, 0.08, -0.4, 0.1, 0.5, 0.88],
    [0.022, 0.032, -0.34, 0.3, -0.4, 0.3, 0.85],
    [0, 0.056, 0.20, 0.2, 0.0, 0.0, 0.78],
  ];
  for (const [sx, sy, sz, rx, ry, rz, sc] of shardSpecs) {
    const sh = new THREE.Mesh(shardGeo, iceCoreMat);
    sh.position.set(sx, sy, sz);
    sh.rotation.set(rx, ry, rz);
    sh.scale.set(0.62 * sc, 1.45 * sc, 0.85 * sc);
    iceCoreGroup.add(sh);
  }
  iceCoreGroup.add(coreBarrel, coreMagSpine, coreStockRod);
  iceCoreGroup.visible = false;

  // Receiver side controls (selector switch lever, bolt catch, sling swivel) for authentic M416 silhouette
  const selectorLever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.034), chromeMat);
  selectorLever.position.set(0.031, 0.004, -0.068);
  selectorLever.rotation.x = 0.28;
  const boltCatch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.016), chromeMat);
  boltCatch.position.set(0.031, 0.012, 0.032);
  const slingLoop = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0032, 6, 12), gunMetalMat);
  slingLoop.position.set(0.028, 0.008, -0.205);
  slingLoop.rotation.y = Math.PI / 2;

  // Sculpted angled AR pistol grip
  const pistolGrip = new THREE.Mesh(buildBeveledPistolGripGeo(), magMat);
  pistolGrip.position.set(0, -0.024, -0.092);

  // Fluted stepped barrel + low-profile gas block + slotted birdcage muzzle brake
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0145, 0.50, 14), gunMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.018, 0.465);
  const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.036, 0.04), gunMetalMat);
  gasBlock.position.set(0, 0.024, 0.455);

  const muzzleBrake = new THREE.Group();
  const mbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.02, 0.088, 12), gunMetalMat);
  mbBody.rotation.x = Math.PI / 2;
  const mbRing = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 12), chromeMat);
  mbRing.position.z = -0.032;
  const mbPort = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.04), magMat);
  muzzleBrake.add(mbBody, mbRing, mbPort);
  muzzleBrake.position.set(0, 0.018, 0.715);

  // Sculpted Crane/SOPMOD tactical buttstock + buffer tube + castle nut + textured buttpad
  const stockTactical = new THREE.Group();
  const castleNut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.022, 12), gunMetalMat);
  castleNut.rotation.x = Math.PI / 2;
  castleNut.position.set(0, 0.018, -0.19);
  const bufTube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.25, 12), gunMetalMat);
  bufTube.rotation.x = Math.PI / 2;
  bufTube.position.set(0, 0.018, -0.31);
  const buttBody = new THREE.Mesh(buildBeveledStockGeo(), gunAccentMat);
  buttBody.position.set(0, 0.006, -0.265);
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.128, 0.022), magMat);
  buttPad.position.set(0, -0.02, -0.492);
  stockTactical.add(castleNut, bufTube, buttBody, buttPad);

  const stockWood = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.112, 0.28), woodMat);
  stockWood.position.set(0, -0.024, -0.35);
  stockWood.rotation.x = 0.14;

  const woodForearm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.26), woodMat);
  woodForearm.position.set(0, 0.01, 0.28);

  // Sculpted curved 5.56 PMAG with horizontal grip ribs & floorplate
  const magStandard = new THREE.Group();
  const magBodyStd = new THREE.Mesh(buildBeveledPmagGeo(false), magMat);
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.011, 0.068), gunMetalMat);
    rib.position.set(0, -0.058 - i * 0.036, 0.008 + i * 0.012);
    rib.rotation.x = -0.18;
    magStandard.add(rib);
  }
  const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.014, 0.072), gunMetalMat);
  magFloor.position.set(0, -0.178, 0.04);
  magFloor.rotation.x = -0.2;
  magStandard.add(magBodyStd, magFloor);
  magStandard.position.set(0, -0.025, 0.062);

  const magCurved = new THREE.Group();
  const mcBody = new THREE.Mesh(buildBeveledPmagGeo(true), woodMat);
  mcBody.position.set(0, -0.025, 0.06);
  magCurved.add(mcBody);

  const magDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.11, 16), gunMetalMat);
  magDrum.rotation.z = Math.PI / 2;
  magDrum.position.set(0.028, -0.088, 0.055);

  const sniperScope = new THREE.Group();
  const sMount = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.03, 0.16), gunMetalMat);
  sMount.position.set(0, -0.026, 0);
  const sTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 14), gunMetalMat);
  sTube.rotation.x = Math.PI / 2;
  const sFront = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.08, 14), gunMetalMat);
  sFront.rotation.x = Math.PI / 2;
  sFront.position.z = 0.15;
  const sLensF = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.008, 14), lensGlassMat);
  sLensF.rotation.x = Math.PI / 2;
  sLensF.position.z = 0.188;
  const sLensB = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 12), lensGlassMat);
  sLensB.rotation.x = Math.PI / 2;
  sLensB.position.z = -0.15;
  const sTurretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.022, 12), gunMetalMat);
  sTurretTop.position.set(0, 0.032, 0.01);
  const sTurretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.020, 12), gunMetalMat);
  sTurretSide.rotation.z = Math.PI / 2;
  sTurretSide.position.set(-0.028, 0.0, 0.01);
  const sZoomRing = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 8, 16), chromeMat);
  sZoomRing.position.set(0, 0, -0.075);
  sniperScope.add(sMount, sTube, sFront, sLensF, sLensB, sTurretTop, sTurretSide, sZoomRing);
  sniperScope.position.set(0, 0.106, 0.02);

  const opticHolo = new THREE.Group();
  const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.078), gunMetalMat);
  holoBase.position.set(0, -0.014, 0);
  const holoHoodL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.034, 0.068), gunMetalMat);
  holoHoodL.position.set(-0.02, 0.008, 0);
  const holoHoodR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.034, 0.068), gunMetalMat);
  holoHoodR.position.set(0.02, 0.008, 0);
  const holoHoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.006, 0.068), gunMetalMat);
  holoHoodTop.position.set(0, 0.024, 0);
  const holoGlass = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.006), lensGlassMat);
  holoGlass.position.set(0, 0.006, 0.024);
  const holoDotMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  const holoDot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), holoDotMat);
  holoDot.position.set(0, 0.006, 0.018);
  opticHolo.add(holoBase, holoHoodL, holoHoodR, holoHoodTop, holoGlass, holoDot);
  opticHolo.position.set(0, 0.094, 0.01);

  const attSuppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.023, 0.22, 14), magMat);
  attSuppressor.rotation.x = Math.PI / 2;
  attSuppressor.position.set(0, 0.02, 0.80);

  const attForegripGrp = new THREE.Group();
  const gripCollar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.020, 0.044), gunMetalMat);
  gripCollar.position.set(0, 0.044, 0);
  const gripShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.098, 12), magMat);
  attForegripGrp.add(gripCollar, gripShaft);
  attForegripGrp.position.set(0, -0.068, 0.295);
  const attForegrip = attForegripGrp;

  const pistolGroup = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.044, 0.22), gunAccentMat);
  pSlide.position.set(0, 0.028, 0.055);
  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.04, 12), chromeMat);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.032, 0.175);
  const pGrip = new THREE.Mesh(buildBeveledPistolGripGeo(), magMat);
  pGrip.position.set(0, -0.008, -0.01);
  pistolGroup.add(pSlide, pBarrel, pGrip);

  const meleeGroup = new THREE.Group();
  const panHandle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.026, 0.2), magMat);
  panHandle.position.set(0, 0, 0.05);
  const panDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.032, 18), gunMetalMat);
  panDisc.rotation.z = Math.PI / 2;
  panDisc.position.set(0, 0.01, 0.28);
  const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.052, 0.34), bladeMat);
  bladeMesh.position.set(0, 0.01, 0.26);
  meleeGroup.add(panHandle, panDisc, bladeMesh);

  const dp28Pan = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 16), gunMetalMat);
  dp28Pan.position.set(0, 0.092, 0.05);

  const crossbowLimb = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 8, 16, Math.PI * 0.85), brassMat);
  crossbowLimb.rotation.x = Math.PI / 2;
  crossbowLimb.rotation.z = -Math.PI * 0.42;
  crossbowLimb.position.set(0, 0.02, 0.35);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.022, 0.76);

  group.add(
    receiver,
    receiverTopShroud,
    brassDeflector,
    forwardAssist,
    boltCarrier,
    chargingHandle,
    triggerGuard,
    triggerBlade,
    selectorLever,
    boltCatch,
    slingLoop,
    handguardGroup,
    upperRailGroup,
    iceCoreGroup,
    pistolGrip,
    barrel,
    gasBlock,
    muzzleBrake,
    stockTactical,
    stockWood,
    woodForearm,
    magStandard,
    magCurved,
    magDrum,
    sniperScope,
    opticHolo,
    attSuppressor,
    attForegrip,
    pistolGroup,
    meleeGroup,
    dp28Pan,
    crossbowLimb,
    muzzlePoint
  );

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = castShadow;
      o.receiveShadow = true;
    }
  });

  // Ensure internal ice core renders first so translucent frosted Glacier shells show it cleanly inside
  iceCoreGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.renderOrder = 0;
  });
  for (const outerMesh of [receiver, receiverTopShroud, handguardCore, buttBody, magBodyStd]) {
    outerMesh.renderOrder = 1;
  }

  let activeFinishKey: 'glacier' | 'arcane' | 'verdant' | 'standard' | '' = '';
  const baseMetalColor = new THREE.Color(0x273240);
  const targetTintColor = new THREE.Color();

  const applyCrystalFinish = (
    mat: THREE.MeshPhysicalMaterial,
    tintHex: number,
    opacity: number,
    emissiveBoost: number,
    recompile: boolean
  ) => {
    mat.map = getCustomGunSkinTexture('glacier');
    mat.bumpMap = gearPbr.glacierBump;
    mat.bumpScale = 0.036;
    mat.roughnessMap = gearPbr.glacierRough;
    mat.normalMap = null;
    mat.color.setHex(tintHex).lerp(new THREE.Color(0xdcf3ff), 0.24);
    mat.metalness = 0.34;
    mat.roughness = 0.14;
    mat.clearcoat = 1.0;
    mat.clearcoatRoughness = 0.03;
    mat.iridescence = 0.85;
    mat.iridescenceIOR = 1.48;
    mat.ior = 1.54;
    mat.envMapIntensity = 1.95;
    mat.emissive.setHex(0x38bdf8);
    mat.emissiveIntensity = emissiveBoost;
    mat.transparent = true;
    mat.opacity = opacity;
    mat.depthWrite = true;
    if (recompile) mat.needsUpdate = true;
  };

  const resetStandardFinish = (
    mat: THREE.MeshPhysicalMaterial,
    map: THREE.Texture | null,
    roughness: number,
    metalness: number,
    clearcoat: number,
    clearcoatRoughness: number,
    envMapIntensity: number,
    recompile: boolean
  ) => {
    mat.map = map;
    mat.bumpMap = null;
    mat.bumpScale = 0;
    mat.roughnessMap = null;
    mat.normalMap = textures?.weaponNormalMap ?? null;
    mat.roughness = roughness;
    mat.metalness = metalness;
    mat.clearcoat = clearcoat;
    mat.clearcoatRoughness = clearcoatRoughness;
    mat.iridescence = 0;
    mat.iridescenceIOR = 1.3;
    mat.ior = 1.5;
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
    mat.transparent = false;
    mat.opacity = 1;
    mat.envMapIntensity = envMapIntensity;
    if (recompile) mat.needsUpdate = true;
  };

  const setWeapon = (
    weaponId: WeaponId,
    attachments?: Partial<EquippedAttachments>,
    gunTintHex?: number | null,
    gunAccentHex?: number | null,
    emissiveHex?: number | null,
    gunSkinId?: string | null
  ) => {
    const spec = WEAPON_SPECS[weaponId] ?? WEAPON_SPECS.m416lite;
    const lowSkin = (gunSkinId ?? '').toLowerCase();
    const isGlacier =
      lowSkin.includes('glacier') ||
      lowSkin.includes('frost') ||
      lowSkin.includes('crystal') ||
      /(^|_)ice($|_)/.test(lowSkin);
    const isArcane =
      lowSkin.includes('sovereign') ||
      lowSkin.includes('arcane') ||
      lowSkin.includes('gold') ||
      lowSkin.includes('pharaoh');
    const isVerdant =
      lowSkin.includes('verdant') || lowSkin.includes('jade') || lowSkin.includes('emerald');

    const finishKey: 'glacier' | 'arcane' | 'verdant' | 'standard' = isGlacier
      ? 'glacier'
      : isArcane
      ? 'arcane'
      : isVerdant
      ? 'verdant'
      : 'standard';
    const recompile = finishKey !== activeFinishKey;
    activeFinishKey = finishKey;

    if (isGlacier) {
      // Photorealistic Glacier M416: frosted translucent ice receiver & handguard paired with
      // crisp dark anodized titanium gunmetal barrel/rails/optics and smoked polymer magazine!
      applyCrystalFinish(gunBodyMat, 0x8ad4ff, 0.84, 0.10, recompile);
      applyCrystalFinish(gunAccentMat, 0xb6e8ff, 0.80, 0.16, recompile);
      resetStandardFinish(gunMetalMat, textures?.gunMetalTex ?? null, 0.24, 0.92, 0.42, 0.16, 1.55, recompile);
      gunMetalMat.color.setHex(0x283647);
      resetStandardFinish(magMat, textures?.carbonWeaveTex ?? null, 0.42, 0.44, 0.36, 0.18, 1.32, recompile);
      magMat.color.setHex(0x1f2f42);
    } else if (isArcane) {
      resetStandardFinish(gunBodyMat, getCustomGunSkinTexture('arcane'), 0.26, 0.86, 0.85, 0.12, 1.55, recompile);
      resetStandardFinish(gunAccentMat, getCustomGunSkinTexture('arcane'), 0.18, 0.94, 0.95, 0.10, 1.65, recompile);
      resetStandardFinish(gunMetalMat, textures?.gunMetalTex ?? null, 0.24, 0.92, 0.4, 0.18, 1.48, recompile);
      resetStandardFinish(magMat, textures?.carbonWeaveTex ?? null, 0.44, 0.46, 0.25, 0.20, 1.25, recompile);
      gunBodyMat.color.setHex(gunTintHex ?? 0xd9a84e);
      gunAccentMat.color.setHex(gunAccentHex ?? 0xfde047);
      gunAccentMat.emissive.setHex(emissiveHex ?? 0xd97706);
      gunAccentMat.emissiveIntensity = 0.24;
      gunMetalMat.color.setHex(0x14171f);
      magMat.color.setHex(0x182230);
    } else if (isVerdant) {
      resetStandardFinish(gunBodyMat, getCustomGunSkinTexture('verdant'), 0.28, 0.72, 0.78, 0.14, 1.48, recompile);
      resetStandardFinish(gunAccentMat, getCustomGunSkinTexture('verdant'), 0.22, 0.84, 0.88, 0.12, 1.55, recompile);
      resetStandardFinish(gunMetalMat, textures?.gunMetalTex ?? null, 0.26, 0.90, 0.3, 0.20, 1.45, recompile);
      resetStandardFinish(magMat, textures?.carbonWeaveTex ?? null, 0.46, 0.38, 0.2, 0.22, 1.25, recompile);
      gunBodyMat.color.setHex(0xffffff);
      gunAccentMat.color.setHex(gunAccentHex ?? 0x9bff4d);
      gunAccentMat.emissive.setHex(emissiveHex ?? 0x16a34a);
      gunAccentMat.emissiveIntensity = 0.16;
      gunMetalMat.color.setHex(0x1a222d);
      magMat.color.setHex(0x182230);
    } else {
      resetStandardFinish(gunBodyMat, textures?.gunMetalTex ?? null, 0.34, 0.74, 0.36, 0.18, 1.38, recompile);
      resetStandardFinish(gunAccentMat, textures?.gunMetalTex ?? null, 0.26, 0.80, 0.58, 0.12, 1.48, recompile);
      resetStandardFinish(gunMetalMat, textures?.gunMetalTex ?? null, 0.24, 0.90, 0.28, 0.20, 1.45, recompile);
      resetStandardFinish(magMat, textures?.carbonWeaveTex ?? null, 0.46, 0.38, 0.22, 0.22, 1.25, recompile);
      const rawHex = gunTintHex != null ? gunTintHex : spec.color;
      targetTintColor.set(rawHex);
      const hasCustomPaint =
        gunTintHex != null && gunTintHex !== 0x334155 && gunTintHex !== 0x1e293b && gunTintHex !== 0x27272a;
      gunBodyMat.color.copy(baseMetalColor).lerp(targetTintColor, hasCustomPaint ? 0.72 : 0.25);
      if (gunAccentHex != null) {
        gunAccentMat.color.setHex(gunAccentHex);
      } else {
        gunAccentMat.color.copy(baseMetalColor).lerp(targetTintColor, hasCustomPaint ? 0.88 : 0.38);
      }
      if (emissiveHex != null && hasCustomPaint) {
        gunAccentMat.emissive.setHex(emissiveHex);
        gunAccentMat.emissiveIntensity = 0.22;
      }
      gunMetalMat.color.setHex(0x1a222d);
      magMat.color.setHex(0x182230);
    }

    const cat = spec.category;
    const isMelee = cat === 'Melee';
    const isPistol = cat === 'Pistol' || weaponId === 'flare_gun' || weaponId === 'sawed_off';
    const isLongGun = !isPistol && !isMelee;
    const isSniper = cat === 'SR' || cat === 'DMR';
    const isSmg = cat === 'SMG';
    const isLmg = cat === 'LMG';
    const isCrossbow = weaponId === 'crossbow' || weaponId === 'tactical_crossbow';
    const isWood =
      weaponId === 'akm47' ||
      weaponId === 'kar98k' ||
      weaponId === 'win94' ||
      weaponId === 'mosin_nagant' ||
      weaponId === 'sks' ||
      weaponId === 'dp28' ||
      weaponId === 'thompson' ||
      weaponId === 's686' ||
      weaponId === 's1897';

    receiver.visible = isLongGun;
    receiverTopShroud.visible = isLongGun;
    brassDeflector.visible = isLongGun && !isCrossbow;
    forwardAssist.visible = isLongGun && !isCrossbow;
    boltCarrier.visible = isLongGun && !isCrossbow;
    chargingHandle.visible = isLongGun && !isCrossbow;
    triggerGuard.visible = isLongGun;
    triggerBlade.visible = isLongGun;
    upperRailGroup.visible = isLongGun && !isCrossbow;
    pistolGrip.visible = isLongGun;
    barrel.visible = isLongGun && !isCrossbow;
    gasBlock.visible = isLongGun && !isCrossbow && !isWood;
    handguardGroup.visible = isLongGun && !isWood && !isCrossbow;
    woodForearm.visible = isLongGun && isWood;
    stockTactical.visible = isLongGun && !isWood;
    stockWood.visible = isLongGun && isWood;
    crossbowLimb.visible = isCrossbow;
    dp28Pan.visible = weaponId === 'dp28';
    iceCoreGroup.visible = isGlacier && isLongGun && !isCrossbow;

    magCurved.visible =
      isLongGun && (weaponId === 'akm47' || weaponId === 'beryl_m762' || weaponId === 'ace32' || weaponId === 'groza');
    magDrum.visible = isLongGun && (isLmg && weaponId !== 'dp28');
    magStandard.visible = isLongGun && !isCrossbow && !magCurved.visible && !magDrum.visible && !dp28Pan.visible;

    pistolGroup.visible = isPistol;
    meleeGroup.visible = isMelee;
    panDisc.visible = weaponId === 'pan';
    bladeMesh.visible = isMelee && weaponId !== 'pan';

    const opt = attachments?.optic;
    const hasHighScope =
      isSniper || opt === 'scope_2x' || opt === 'scope_3x' || opt === 'scope_4x' || opt === 'scope_6x' || opt === 'scope_8x' || opt === 'scope_15x';
    sniperScope.visible = isLongGun && hasHighScope;
    opticHolo.visible = isLongGun && !hasHighScope && Boolean(opt);
    const hasSup = attachments?.muzzle === 'suppressor' || Boolean(spec.suppressedByDefault);
    attSuppressor.visible = isLongGun && !isCrossbow && hasSup;
    muzzleBrake.visible = isLongGun && !isCrossbow && !hasSup;
    attForegrip.visible = isLongGun && !isCrossbow && Boolean(attachments?.grip);

    barrel.scale.set(1, isSniper ? 1.48 : isSmg ? 0.56 : isLmg ? 1.25 : 1.0, 1);
    barrel.position.z = isSniper ? 0.58 : isSmg ? 0.34 : 0.465;
    muzzleBrake.position.z = isSniper ? 0.89 : isSmg ? 0.54 : 0.715;
    attSuppressor.position.z = isSniper ? 0.96 : isSmg ? 0.60 : 0.80;
    muzzlePoint.position.set(0, 0.022, isMelee ? 0.34 : isPistol ? 0.24 : isSniper ? 0.94 : isSmg ? 0.52 : 0.76);
  };

  setWeapon('m416lite');

  return {
    group,
    muzzlePoint,
    setWeapon,
    setVisible: (v) => {
      group.visible = v;
    },
    dispose: () => {
      gunBodyMat.dispose();
      gunAccentMat.dispose();
      gunMetalMat.dispose();
      magMat.dispose();
      iceCoreMat.dispose();
      woodMat.dispose();
      brassMat.dispose();
      chromeMat.dispose();
      lensGlassMat.dispose();
      holoDotMat.dispose();
      bladeMat.dispose();
      group.traverse((o) => {
        const m = (o as THREE.Mesh).geometry;
        if (m && !m.userData?.shared) m.dispose();
      });
    },
  };
}

export interface TacticalGearBundle {
  headAnchor: THREE.Group;
  backAnchor: THREE.Group;
  setGear: (opts: {
    helmetLevel: number;
    bagLevel: number;
    helmetHex: number;
    capHex: number;
    bagHex: number;
    accentHex: number;
    showCap: boolean;
    spetsnaz: boolean;
    strapHex?: number;
    showStraps?: boolean;
    fitHumanGlb?: boolean;
  }) => void;
  dispose: () => void;
}

function buildSculptedPackHullGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.118, -0.18);
  s.quadraticCurveTo(-0.146, -0.04, -0.132, 0.125);
  s.quadraticCurveTo(-0.095, 0.198, 0, 0.205);
  s.quadraticCurveTo(0.095, 0.198, 0.132, 0.125);
  s.quadraticCurveTo(0.146, -0.04, 0.118, -0.18);
  s.quadraticCurveTo(0, -0.202, -0.118, -0.18);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.122,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.061);
  normalizeExtrudeUvs(geo, 1.0, 1.0);
  return geo;
}

function buildRoundedRectGeo(w: number, h: number, d: number, r = 0.02): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -d * 0.5);
  normalizeExtrudeUvs(geo, 1.0, 1.0);
  return geo;
}

function buildFrontStrapMesh(side: -1 | 1, mat: THREE.Material, trimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Contoured curved shoulder strap sweeping from back pack top over collarbone down chest!
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.095, 0.255, -0.115),
    new THREE.Vector3(side * 0.138, 0.305, -0.04),
    new THREE.Vector3(side * 0.148, 0.285, 0.068),
    new THREE.Vector3(side * 0.136, 0.175, 0.138),
    new THREE.Vector3(side * 0.128, 0.045, 0.132),
  ]);
  const tubularSegs = 18;
  const radialSegs = 8;
  const tubeGeo = new THREE.TubeGeometry(curve, tubularSegs, 0.022, radialSegs, false);
  // Flatten tube cross-section around the centerline without distorting world X/Z placement
  const pos = tubeGeo.attributes.position;
  const ringVerts = radialSegs + 1;
  const cPt = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    curve.getPointAt(i / tubularSegs, cPt);
    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      const dx = pos.getX(idx) - cPt.x;
      const dy = pos.getY(idx) - cPt.y;
      const dz = pos.getZ(idx) - cPt.z;
      pos.setXYZ(idx, cPt.x + dx * 1.32, cPt.y + dy * 0.85, cPt.z + dz * 0.45);
    }
  }
  pos.needsUpdate = true;
  tubeGeo.computeVertexNormals();
  const strapTube = new THREE.Mesh(tubeGeo, mat);
  g.add(strapTube);

  // Armored gold-trimmed chest buckle clasp on front strap
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.044, 0.018), trimMat);
  buckle.position.set(side * 0.138, 0.195, 0.142);
  buckle.rotation.set(-0.18, side * -0.12, side * 0.06);
  g.add(buckle);

  const upperPad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.045), trimMat);
  upperPad.position.set(side * 0.144, 0.292, 0.048);
  upperPad.rotation.set(0.55, 0, side * -0.18);
  g.add(upperPad);

  return g;
}

export function createTacticalGearBundle(castShadow = false): TacticalGearBundle {
  const headAnchor = new THREE.Group();
  const backAnchor = new THREE.Group();
  const pbr = getSharedGearPbrMaps();

  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0x374151,
    roughness: 0.32,
    metalness: 0.52,
    clearcoat: 0.46,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.4,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.12,
    metalness: 0.85,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.80,
    metalness: 0.06,
  });
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    map: pbr.molleMap,
    bumpMap: pbr.molleBump,
    bumpScale: 0.014,
    roughness: 0.72,
    metalness: 0.16,
  });
  const strapMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f76b8,
    map: pbr.strapMap,
    roughness: 0.46,
    metalness: 0.32,
    clearcoat: 0.35,
    envMapIntensity: 1.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.24,
    metalness: 0.90,
    envMapIntensity: 1.45,
  });
  const hardwareMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.75,
  });

  // 1. Advanced Lv.1 / Lv.2 / Lv.3 Ballistic Helmet
  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetMat
  );
  helmetShell.position.set(0, 0.085, 0);
  const helmetRim = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.011, 8, 24), hardwareMat);
  helmetRim.rotation.x = Math.PI / 2;
  helmetRim.position.set(0, 0.062, 0);
  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.022), trimMat);
  nvgMount.position.set(0, 0.132, 0.118);
  nvgMount.rotation.x = -0.32;
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.11), hardwareMat);
  railL.position.set(0.125, 0.086, 0.01);
  const railR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.11), hardwareMat);
  railR.position.set(-0.125, 0.086, 0.01);
  const earCupL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.022, 10), hardwareMat);
  earCupL.rotation.z = Math.PI / 2;
  earCupL.position.set(0.124, 0.056, 0.005);
  const earCupR = earCupL.clone();
  earCupR.position.x = -0.124;
  const helmLv2Bundle = new THREE.Group();
  helmLv2Bundle.add(nvgMount, railL, railR, earCupL, earCupR);

  const visorCurve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.126, 0.088, 18, 1, true, -0.78, 1.56),
    visorMat
  );
  visorCurve.position.set(0, 0.036, 0.012);
  const rearPack = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.048, 0.036), hardwareMat);
  rearPack.position.set(0, 0.095, -0.125);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.15, 6), hardwareMat);
  antenna.position.set(-0.118, 0.155, -0.042);
  const helmLv3Bundle = new THREE.Group();
  helmLv3Bundle.add(visorCurve, rearPack, antenna);

  const helmetGroup = new THREE.Group();
  helmetGroup.add(helmetShell, helmetRim, helmLv2Bundle, helmLv3Bundle);

  // 2. Tactical Cap
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capMat
  );
  capDome.position.set(0, 0.082, 0);
  const capTrim = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.011, 8, 20), trimMat);
  capTrim.rotation.x = Math.PI / 2;
  capTrim.position.set(0, 0.078, 0);
  const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 14, 1, false, -0.85, 1.7), capMat);
  capVisor.position.set(0, 0.072, 0.06);
  const capGroup = new THREE.Group();
  capGroup.add(capDome, capTrim, capVisor);

  headAnchor.add(helmetGroup, capGroup);

  // 3. BGMI-Grade Sculpted Beveled MOLLE Tactical Backpack (Lv.1/2/3 contour, zippered pouches, crest patch, comms antenna, canteen, bedroll straps)
  const bagGroup = new THREE.Group();
  const packBody = new THREE.Mesh(buildSculptedPackHullGeo(), bagMat);
  const packFlap = new THREE.Mesh(buildRoundedRectGeo(0.248, 0.105, 0.125, 0.028), bagMat);
  packFlap.position.set(0, 0.148, -0.016);
  packFlap.rotation.x = 0.08;
  // Metallic crest shield patch centered on top flap
  const patchBack = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.030, 0.010, 6), hardwareMat);
  patchBack.rotation.x = Math.PI / 2 + 0.08;
  patchBack.position.set(0, 0.152, -0.086);
  const patchTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.012, 6), trimMat);
  patchTrim.rotation.x = Math.PI / 2 + 0.08;
  patchTrim.position.set(0, 0.152, -0.089);

  // Beveled front admin pouch + waterproof dark zipper track + twin metallic pulls
  const packPocket = new THREE.Mesh(buildRoundedRectGeo(0.206, 0.154, 0.062, 0.022), bagMat);
  packPocket.position.set(0, -0.048, -0.086);
  const zipperTrack = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.008, 0.012), hardwareMat);
  zipperTrack.position.set(0, 0.004, -0.126);
  const zipPullL = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.022, 0.012), trimMat);
  zipPullL.position.set(-0.026, -0.002, -0.130);
  const zipPullR = zipPullL.clone();
  zipPullR.position.x = 0.026;

  // Horizontal PALS / MOLLE webbing rows across front pocket
  for (let row = 0; row < 3; row++) {
    const webbing = new THREE.Mesh(new THREE.BoxGeometry(0.182, 0.013, 0.010), hardwareMat);
    webbing.position.set(0, -0.036 - row * 0.032, -0.126);
    bagGroup.add(webbing);
  }

  // Sculpted side cargo pouches + compression cinch straps + tactical canteen bottle on right pocket
  const sidePouchL = new THREE.Mesh(buildRoundedRectGeo(0.062, 0.185, 0.105, 0.020), bagMat);
  sidePouchL.position.set(-0.156, -0.032, -0.014);
  const sidePouchR = new THREE.Mesh(buildRoundedRectGeo(0.062, 0.185, 0.105, 0.020), bagMat);
  sidePouchR.position.set(0.156, -0.032, -0.014);
  for (const sx of [-1, 1]) {
    for (const sy of [-0.075, 0.02]) {
      const cinch = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.016, 0.122), hardwareMat);
      cinch.position.set(sx * 0.158, sy, -0.014);
      const cBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.014), trimMat);
      cBuckle.position.set(sx * 0.158, sy, -0.076);
      bagGroup.add(cinch, cBuckle);
    }
  }
  const canteenBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.115, 14), trimMat);
  canteenBody.position.set(0.162, 0.095, -0.012);
  const canteenCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 12), hardwareMat);
  canteenCap.position.set(0.162, 0.162, -0.012);

  // Lower rolled sleeping mat / tactical bedroll with twin vertical tie-down buckle loops
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.275, 16), hardwareMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, -0.212, -0.036);
  for (const sx of [-0.078, 0.078]) {
    const wrapRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 18), trimMat);
    wrapRing.rotation.y = Math.PI / 2;
    wrapRing.position.set(sx, -0.212, -0.036);
    bagGroup.add(wrapRing);
  }

  // Coiled top paracord grab handle + tactical whip radio antenna
  const grabHandle = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.010, 8, 16, Math.PI), hardwareMat);
  grabHandle.position.set(0, 0.218, 0.006);
  const radioWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0055, 0.26, 8), hardwareMat);
  radioWhip.position.set(-0.105, 0.295, -0.025);
  radioWhip.rotation.z = 0.08;
  const radioTip = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), trimMat);
  radioTip.position.set(-0.116, 0.425, -0.025);

  for (const sx of [-0.068, 0.068]) {
    const vStrap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.28, 0.014), hardwareMat);
    vStrap.position.set(sx, 0.065, -0.094);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.040, 0.024), trimMat);
    buckle.position.set(sx, 0.095, -0.102);
    bagGroup.add(vStrap, buckle);
  }
  bagGroup.add(
    packBody,
    packFlap,
    patchBack,
    patchTrim,
    packPocket,
    zipperTrack,
    zipPullL,
    zipPullR,
    sidePouchL,
    sidePouchR,
    canteenBody,
    canteenCap,
    bedroll,
    grabHandle,
    radioWhip,
    radioTip
  );
  bagGroup.position.set(0, 0.14, -0.155);

  // 4. Signature Curved Armored Front Shoulder Straps + Horizontal Quick-Release Sternum Chest Strap
  const strapGroup = new THREE.Group();
  const sternumStrap = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.024, 0.014), hardwareMat);
  sternumStrap.position.set(0, 0.165, 0.146);
  const sternumBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.034, 0.022), trimMat);
  sternumBuckle.position.set(0, 0.165, 0.152);
  strapGroup.add(
    buildFrontStrapMesh(-1, strapMat, trimMat),
    buildFrontStrapMesh(1, strapMat, trimMat),
    sternumStrap,
    sternumBuckle
  );

  backAnchor.add(bagGroup, strapGroup);

  for (const grp of [headAnchor, backAnchor]) {
    grp.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = castShadow;
        o.receiveShadow = true;
      }
    });
  }

  return {
    headAnchor,
    backAnchor,
    setGear: (opts) => {
      helmetMat.color.setHex(opts.helmetHex);
      capMat.color.setHex(opts.capHex);
      bagMat.color.setHex(opts.bagHex);
      strapMat.color.setHex(opts.strapHex ?? opts.bagHex);
      trimMat.color.setHex(opts.accentHex);

      helmetGroup.visible = opts.helmetLevel > 0;
      helmLv2Bundle.visible = opts.helmetLevel >= 2;
      helmLv3Bundle.visible = opts.helmetLevel >= 3 || opts.spetsnaz;
      const hs = 0.94 + opts.helmetLevel * 0.04;
      if (opts.fitHumanGlb) {
        helmetGroup.position.set(0, 0.080, 0.01);
        helmetGroup.scale.set(0.86 * hs, 0.84 * hs, 0.95 * hs);
      } else {
        helmetGroup.position.set(0, 0, 0);
        helmetGroup.scale.setScalar(hs);
      }
      visorCurve.visible = opts.helmetLevel >= 3 || opts.spetsnaz;

      capGroup.visible = opts.helmetLevel === 0 && opts.showCap;

      bagGroup.visible = opts.bagLevel > 0;
      const bs = opts.bagLevel === 1 ? 0.86 : opts.bagLevel === 2 ? 1.02 : 1.18;
      bagGroup.scale.setScalar(bs);
      strapGroup.visible = Boolean(opts.showStraps) || opts.bagLevel > 0;
    },
    dispose: () => {
      helmetMat.dispose();
      visorMat.dispose();
      capMat.dispose();
      bagMat.dispose();
      strapMat.dispose();
      trimMat.dispose();
      hardwareMat.dispose();
      for (const grp of [headAnchor, backAnchor]) {
        grp.traverse((o) => {
          const g = (o as THREE.Mesh).geometry;
          if (g && !g.userData?.shared) g.dispose();
        });
      }
    },
  };
}

