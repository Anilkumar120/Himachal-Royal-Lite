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
  type CreatureId,
  type EquippedAttachments,
  type EquippedSkins,
  type PetId,
  type PetVariantId,
  type PlayerPosture,
  type VehicleKind,
  type WeaponId,
} from '../shared/types.ts';
import { loadFaceCanvasTexture, type ProceduralTextureSet } from './textures.ts';
import { createDetailedVehicleRig, type VehicleRig } from './vehicles.ts';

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
  setGearVisual: (bagLevel: number, hasScope: boolean) => void;
  setGearLevels: (vestLevel: number, helmetLevel: number, bagLevel: number, hasScope: boolean) => void;
  setTeamMarker: (isTeammate: boolean, isKnocked: boolean) => void;
  setLobbyPose: (active: boolean) => void;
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

const cachedSkinTexMap = new Map<string, THREE.CanvasTexture>();
function getRealisticSkinShadeTexture(isFemale: boolean): THREE.CanvasTexture {
  const key = isFemale ? 'female_shade_v3' : 'male_shade_v3';
  const existing = cachedSkinTexMap.get(key);
  if (existing) return existing;

  // SphereGeometry uses phiStart = -Math.PI/2 so u = 0.5 (x = 256) is EXACT CENTER FRONT
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fcf6f2';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle cranial top-to-jaw ambient gradient for 3D sculptural realism
    const skullGrad = ctx.createLinearGradient(0, 140, 0, 390);
    skullGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
    skullGrad.addColorStop(0.65, 'rgba(255,255,255,0)');
    skullGrad.addColorStop(1, 'rgba(110, 72, 54, 0.2)');
    ctx.fillStyle = skullGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Soft cheek contour & cheekbone highlight centered around u = 0.5 (x = 256)
    for (const cx of [214, 298]) {
      const blush = ctx.createRadialGradient(cx, 274, 8, cx, 274, 38);
      blush.addColorStop(0, isFemale ? 'rgba(218, 92, 106, 0.24)' : 'rgba(170, 96, 74, 0.14)');
      blush.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = blush;
      ctx.fillRect(cx - 42, 230, 84, 86);
    }

    // Natural eye-socket & brow contour depth shading
    for (const ex of [230, 282]) {
      const socket = ctx.createRadialGradient(ex, 240, 5, ex, 240, 26);
      socket.addColorStop(0, 'rgba(105, 68, 54, 0.2)');
      socket.addColorStop(1, 'rgba(105, 68, 54, 0)');
      ctx.fillStyle = socket;
      ctx.fillRect(ex - 28, 212, 56, 56);
    }

    // Subtle nose-bridge highlight & chin contour
    const bridgeHi = ctx.createLinearGradient(246, 230, 266, 230);
    bridgeHi.addColorStop(0, 'rgba(255,255,255,0)');
    bridgeHi.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    bridgeHi.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bridgeHi;
    ctx.fillRect(246, 224, 20, 58);

    // Subtle organic skin pore micro-texture
    for (let i = 0; i < 3200; i++) {
      const px = (i * 137.5) % 512;
      const py = (i * 73.1 + (i % 19) * 11) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(170, 125, 102, 0.035)' : 'rgba(255, 255, 255, 0.035)';
      ctx.fillRect(px, py, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSkinTexMap.set(key, tex);
  return tex;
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
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 512, 512);
      // Glowing / crisp cyber zip & shoulder chest lines
      ctx.fillStyle = aCol;
      ctx.fillRect(252, 0, 8, 512);
      ctx.fillRect(160, 75, 36, 220);
      ctx.fillRect(316, 75, 36, 220);
      ctx.fillRect(202, 160, 108, 12);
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
    } else {
      ctx.fillStyle = pCol;
      ctx.fillRect(0, 0, 256, 512);
      // Colored cargo side strap stripe
      ctx.fillStyle = aCol;
      ctx.fillRect(54, 48, 16, 260);
      ctx.fillRect(186, 48, 16, 260);
      // Horizontal thigh strap
      ctx.fillRect(0, 136, 256, 20);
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
    envMapIntensity: 0.32,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.012,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: palette.legs,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.3,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.014,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.8,
    metalness: 0.08,
    envMapIntensity: 0.38,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.015,
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: 0x293548,
    roughness: 0.84,
    metalness: 0.05,
    envMapIntensity: 0.34,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.012,
  });
  const innerShirtMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.9,
    metalness: 0.01,
    envMapIntensity: 0.28,
  });
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.82,
    metalness: 0.08,
    envMapIntensity: 0.36,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.014,
  });
  const bagAccentMat = new THREE.MeshStandardMaterial({
    color: 0x65a30d,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.4,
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
    bumpScale: 0.01,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.32,
    map: skinId === 'kullu_topi' ? textures.kulluWeave : null,
    bumpMap: textures.tacticalFabricBump,
    bumpScale: 0.014,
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
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.32,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xb16960,
    roughness: 0.56,
    metalness: 0.0,
    envMapIntensity: 0.35,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.3,
  });
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.0,
    envMapIntensity: 0.3,
    transparent: true,
    alphaTest: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.3,
    metalness: 0.84,
  });
  const gunBodyMat = new THREE.MeshStandardMaterial({
    color: palette.gun,
    roughness: 0.38,
    metalness: 0.58,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c3f18,
    roughness: 0.74,
    metalness: 0.06,
  });
  const magMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.5,
    metalness: 0.55,
  });
  const brassBeltMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.85,
  });

  // 1 & 2. Heroic Proportioned Athletic Legs (phiStart = Math.PI so u=0.5 is dead-center front)
  const legProfile = [
    new THREE.Vector2(0.051, -0.78),
    new THREE.Vector2(0.066, -0.58),
    new THREE.Vector2(0.062, -0.43),
    new THREE.Vector2(0.072, -0.32),
    new THREE.Vector2(0.094, -0.14),
    new THREE.Vector2(0.10, 0.01),
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 18, Math.PI, Math.PI * 2);
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.65,
    metalness: 0.12,
    envMapIntensity: 0.35,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.82,
    metalness: 0.05,
    envMapIntensity: 0.3,
  });

  const buildBoot = () => {
    const g = new THREE.Group();
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.065, 0.155, 14), bootMat);
    cuff.position.set(0, -0.785, 0);
    const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.105, 6, 12), bootMat);
    vamp.rotation.x = Math.PI / 2;
    vamp.scale.set(1.02, 1, 0.7);
    vamp.position.set(0, -0.86, 0.05);
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.07, 0.03, 14), soleMat);
    sole.scale.set(0.95, 1, 1.5);
    sole.position.set(0, -0.905, 0.045);
    g.add(cuff, vamp, sole);
    return g;
  };

  const kneePadGeo = new THREE.BoxGeometry(0.088, 0.1, 0.022);
  const cargoPocketGeo = new THREE.BoxGeometry(0.024, 0.125, 0.098);
  const thighStrapMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.6, metalness: 0.25 });

  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.108, 0.92, 0);
  leftLeg.castShadow = castShadow;
  const leftKnee = new THREE.Mesh(kneePadGeo, armorMat);
  leftKnee.position.set(0, -0.42, 0.058);
  const leftPocket = new THREE.Mesh(cargoPocketGeo, pouchMat);
  leftPocket.position.set(-0.088, -0.21, 0.0);
  const leftThighStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.092, 0.034, 14), thighStrapMat);
  leftThighStrap.position.set(0, -0.17, 0);
  leftLeg.add(leftKnee, leftPocket, leftThighStrap, buildBoot());

  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.108, 0.92, 0);
  rightLeg.castShadow = castShadow;
  const rightKnee = new THREE.Mesh(kneePadGeo, armorMat);
  rightKnee.position.set(0, -0.42, 0.058);
  const rightPocket = new THREE.Mesh(cargoPocketGeo, pouchMat);
  rightPocket.position.set(0.088, -0.21, 0.0);
  const rightThighStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.092, 0.034, 14), thighStrapMat);
  rightThighStrap.position.set(0, -0.17, 0);
  rightLeg.add(rightKnee, rightPocket, rightThighStrap, buildBoot());

  // Gold Thigh Crown (Solar Valkyrie) & Gold Thigh Chain (Arcane Neon Idol) attached cleanly to right thigh
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 0.9,
  });
  const thighCrownGroup = new THREE.Group();
  const thighBand = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.093, 0.048, 16), goldTrimMat);
  thighBand.position.set(0, -0.175, 0);
  thighCrownGroup.add(thighBand);
  for (let s = 0; s < 6; s++) {
    const ang = (s / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.034, 5), goldTrimMat);
    spike.position.set(Math.sin(ang) * 0.094, -0.138, Math.cos(ang) * 0.094);
    thighCrownGroup.add(spike);
  }
  thighCrownGroup.visible = false;
  rightLeg.add(thighCrownGroup);

  // Drop-leg Pistol Holster (Classic Survivor & Rangers)
  const holsterGroup = new THREE.Group();
  const hStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.091, 0.028, 14), beltMat);
  hStrap.position.set(0, -0.17, 0);
  const hBox = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.082), beltMat);
  hBox.position.set(-0.095, -0.19, 0.01);
  holsterGroup.add(hStrap, hBox);
  holsterGroup.visible = false;
  leftLeg.add(holsterGroup);

  // Tailored Pelvis + Duty Belt + Second Diagonal Gun Belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.162, 0.17, 16, 1, false, Math.PI), legMat);
  pelvis.scale.set(1.14, 1, 0.68);
  pelvis.position.set(0, 0.92, 0);
  const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.166, 0.052, 16), beltMat);
  waistBelt.scale.set(1.15, 1, 0.71);
  waistBelt.position.set(0, 0.988, 0);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.044, 0.022), beltBuckleMat);
  beltBuckle.position.set(0, 0.988, 0.12);
  const belt2Group = new THREE.Group();
  const waistBelt2 = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.17, 0.042, 16), beltMat);
  waistBelt2.scale.set(1.16, 1, 0.72);
  waistBelt2.position.set(0, 0.938, 0);
  waistBelt2.rotation.z = -0.07;
  const buckle2 = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.04, 0.022), beltBuckleMat);
  buckle2.position.set(0.028, 0.935, 0.123);
  belt2Group.add(waistBelt2, buckle2);
  belt2Group.visible = false;

  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.084, 0.068), pouchMat);
  pouchL.position.set(-0.192, 0.96, 0.015);
  const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.098, 0.074), pouchMat);
  pouchR.position.set(0.192, 0.945, 0.015);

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

  // Solar Valkyrie: Blue-Gold Shoulder Armor Straps + Gold Gauntlet Trim
  const valkyrieTopGroup = new THREE.Group();
  const valkBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32, metalness: 0.45 });
  for (const sx of [-0.155, 0.155]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 16, Math.PI * 1.15), valkBlueMat);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.z = -0.15;
    strap.position.set(sx, 0.525, 0.005);
    const goldEdge = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.007, 6, 16, Math.PI * 1.15), goldTrimMat);
    goldEdge.rotation.y = Math.PI / 2;
    goldEdge.rotation.z = -0.15;
    goldEdge.position.set(sx + (sx < 0 ? -0.014 : 0.014), 0.528, 0.005);
    valkyrieTopGroup.add(strap, goldEdge);
  }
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

  // Sleek Matte Cordura Tactical Vest (Only shown in-match when armor looted!)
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
  for (const mx of [-0.078, 0, 0.078]) {
    const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.042), pouchMat);
    magPouch.position.set(mx, 0.295, 0.14);
    vestGroup.add(magPouch);
  }
  const chestAdmin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.078, 0.03), pouchMat);
  chestAdmin.position.set(0, 0.45, 0.146);
  vestGroup.add(chestAdmin);

  // Seamless Anatomical Deltoids tucked cleanly inside torso shoulder socket
  const shoulderGeo = new THREE.SphereGeometry(0.068, 14, 12);
  shoulderGeo.scale(0.92, 0.96, 0.92);
  const shoulderL = new THREE.Mesh(shoulderGeo, torsoMat);
  shoulderL.position.set(-0.194, 0.532, 0.0);
  const shoulderR = new THREE.Mesh(shoulderGeo, torsoMat);
  shoulderR.position.set(0.194, 0.532, 0.0);

  // 4. Contoured Tactical Backpack (Lv.1 / Lv.2 / Lv.3)
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.37, -0.19);
  const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.126, 0.19, 6, 12), bagMat);
  packBody.scale.set(1.12, 1, 0.7);
  packBody.castShadow = castShadow;
  const packFlap = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.058, 4, 10), bagAccentMat);
  packFlap.scale.set(1.15, 1, 0.74);
  packFlap.position.set(0, 0.125, -0.02);
  const packPocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.058, 4, 8), bagAccentMat);
  packPocket.position.set(0, -0.088, -0.092);
  backpack.add(packBody, packFlap, packPocket);

  // 5. Realistic Sculpted 3D Human Head (Cohesive cranium-jaw contour, zero floating face spheres)
  const neckProfile = [
    new THREE.Vector2(0.074, 0.0),
    new THREE.Vector2(0.054, 0.048),
    new THREE.Vector2(0.052, 0.095),
    new THREE.Vector2(0.055, 0.135),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckProfile, 16), skinMat);
  neck.position.set(0, 0.625, 0.004);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.114, 32, 24, -Math.PI / 2, Math.PI * 2),
    skinMat
  );
  head.scale.set(0.91, 1.07, 1.0);
  head.position.set(0, 0.822, 0.006);
  head.castShadow = castShadow;

  // Smoothly tucked jaw & chin seamlessly blending into the lower cranium
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.082, 20, 14), skinMat);
  jaw.scale.set(0.79, 0.68, 0.88);
  jaw.position.set(0, 0.752, 0.021);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10), skinMat);
  chin.scale.set(0.84, 0.66, 0.82);
  chin.position.set(0, 0.718, 0.048);

  // Expressive Open 3D Eyes (White Sclera + Iris + Pupil + Specular Glint + Crisp Lash + Eyebrow!)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.0 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.2, metalness: 0.06 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const eyeSocketMat = new THREE.MeshStandardMaterial({
    color: 0x8b5742,
    roughness: 0.74,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const eyesGroup = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const ex = side * 0.035;
    const eyePivot = new THREE.Group();
    eyePivot.position.set(ex, 0.828, 0.104);
    eyePivot.rotation.y = side * 0.14;

    const socketBack = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), eyeSocketMat);
    socketBack.scale.set(1.25, 0.85, 0.45);
    socketBack.position.set(0, 0.001, -0.006);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 14, 12), scleraMat);
    sclera.scale.set(1.22, 0.78, 0.58);

    const iris = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0082, 0.004, 14), irisMat);
    iris.rotation.x = Math.PI / 2;
    iris.position.set(0, 0, 0.0085);

    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.005, 10), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(0, 0, 0.0092);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 6, 6), catchlightMat);
    glint.position.set(-0.0028, 0.0028, 0.0112);

    // Open upper eyelid (tilted back so eye stays wide open & lifelike!)
    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.34),
      skinMat
    );
    upperLid.scale.set(1.2, 0.82, 0.62);
    upperLid.rotation.x = -0.36;
    upperLid.position.set(0, 0.003, 0.001);

    const lashRim = new THREE.Mesh(new THREE.CapsuleGeometry(0.002, 0.022, 4, 6), hairMat);
    lashRim.rotation.z = Math.PI / 2;
    lashRim.position.set(0, 0.0085, 0.0088);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.028, 4, 8), hairMat);
    brow.rotation.z = Math.PI / 2 - side * 0.08;
    brow.scale.set(0.85, 1.0, 0.65);
    brow.position.set(side * 0.002, 0.024, 0.004);

    eyePivot.add(socketBack, sclera, iris, pupil, glint, upperLid, lashRim, brow);
    eyesGroup.add(eyePivot);
  }

  // Refined Anatomical Nose
  const noseGroup = new THREE.Group();
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.024, 6, 10), skinMat);
  noseBridge.scale.set(0.82, 1.0, 0.75);
  noseBridge.rotation.x = -0.2;
  noseBridge.position.set(0, 0.812, 0.109);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 12, 10), skinMat);
  noseTip.scale.set(0.95, 0.82, 0.86);
  noseTip.position.set(0, 0.794, 0.115);
  for (const nx of [-0.0085, 0.0085]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 8, 8), skinMat);
    wing.position.set(nx, 0.792, 0.108);
    noseGroup.add(wing);
  }
  noseGroup.add(noseBridge, noseTip);

  // Subtle Sculpted 3D Lips
  const lipsGroup = new THREE.Group();
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0048, 0.021, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.scale.set(0.7, 1.0, 0.7);
  upperLip.position.set(0, 0.761, 0.104);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0054, 0.018, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.scale.set(0.72, 1.0, 0.7);
  lowerLip.position.set(0, 0.753, 0.102);
  lipsGroup.add(upperLip, lowerLip);

  // Sculpted Male Beard & Mustache (closely fitted to tucked jaw)
  const beardGroup = new THREE.Group();
  const beardMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.9, metalness: 0.02 });
  const jawBeard = new THREE.Mesh(new THREE.SphereGeometry(0.083, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), beardMat);
  jawBeard.scale.set(0.81, 0.70, 0.90);
  jawBeard.position.set(0, 0.751, 0.023);
  const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.022, 4, 8), beardMat);
  mustache.rotation.z = Math.PI / 2;
  mustache.position.set(0, 0.77, 0.105);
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

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.119, 20, 14), hairMat);
  hairBack.scale.set(0.94, 1.02, 0.98);
  hairBack.position.set(0, 0.842, -0.012);
  const hairTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.088, 6, 12), hairMat);
  hairTop.rotation.x = Math.PI / 2 - 0.18;
  hairTop.scale.set(1.22, 1, 0.74);
  hairTop.position.set(0, 0.904, 0.024);
  const hairFringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.106, 6, 10), hairMat);
  hairFringe.rotation.z = Math.PI / 2;
  hairFringe.scale.set(0.7, 1.0, 0.7);
  hairFringe.position.set(0, 0.88, 0.084);
  const sideburnGeo = new THREE.CapsuleGeometry(0.013, 0.05, 4, 8);
  const sideburnL = new THREE.Mesh(sideburnGeo, hairMat);
  sideburnL.position.set(-0.096, 0.818, 0.024);
  const sideburnR = new THREE.Mesh(sideburnGeo, hairMat);
  sideburnR.position.set(0.096, 0.818, 0.024);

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

  // Fiery Multi-Lock Billowing Flame Hair (Solar Valkyrie)
  const flameHairGroup = new THREE.Group();
  const flameBackMid = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 14), flameMidMat);
  flameBackMid.scale.set(1.35, 1, 0.45);
  flameBackMid.position.set(0, 0.72, -0.105);
  const flameBackTip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.48, 14), hairTipMat);
  flameBackTip.scale.set(1.42, 1, 0.42);
  flameBackTip.position.set(0, 0.56, -0.118);
  flameHairGroup.add(flameBackMid, flameBackTip);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tier = Math.floor(i / 2);
    const lock = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.036, 0.24 + tier * 0.08, 6, 10),
      tier === 0 ? hairMat : tier === 1 ? flameMidMat : hairTipMat
    );
    lock.position.set(side * (0.145 + tier * 0.048), 0.78 - tier * 0.14, -0.055 - tier * 0.015);
    lock.rotation.z = side * (0.28 + tier * 0.14);
    flameHairGroup.add(lock);
  }
  flameHairGroup.visible = false;

  // Golden Sunburst Halo Crown (Solar Valkyrie)
  const haloCrownGroup = new THREE.Group();
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.011, 8, 28), goldTrimMat);
  haloRing.position.set(0, 0.89, -0.065);
  haloCrownGroup.add(haloRing);
  for (let r = 0; r < 9; r++) {
    const a = ((r - 4) / 4) * (Math.PI * 0.48);
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.095, 5), goldTrimMat);
    ray.position.set(Math.sin(a) * 0.205, 0.89 + Math.cos(a) * 0.205, -0.065);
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

  // Aviator / Tactical Sunglasses
  const shadesGroup = new THREE.Group();
  const shadesLensMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.1,
    metalness: 0.9,
  });
  const shadesFrameMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.9,
  });
  for (const sx of [-0.036, 0.036]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.023, 0.01, 12), shadesLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.scale.set(1.18, 1, 0.82);
    lens.position.set(sx, 0.83, 0.121);
    shadesGroup.add(lens);
  }
  const shadesBridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.01), shadesFrameMat);
  shadesBridge.position.set(0, 0.834, 0.123);
  shadesGroup.add(shadesBridge);
  shadesGroup.visible = false;

  // Warrior Headband
  const headbandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75, metalness: 0.05 });
  const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.118, 0.03, 18), headbandMat);
  headband.scale.set(0.94, 1, 1.02);
  headband.position.set(0, 0.875, 0.006);
  headband.visible = false;

  // Smooth Anatomical Ears
  const earGeo = new THREE.SphereGeometry(0.022, 10, 10);
  earGeo.scale(0.42, 1.18, 0.72);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.106, 0.812, 0.004);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.106, 0.812, 0.004);

  // Curved Spherical Front-Face Cap for Custom Face Photo (eliminates flat sticker z-fighting!)
  const facePlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.1165, 24, 18, Math.PI * 0.28, Math.PI * 0.44, Math.PI * 0.24, Math.PI * 0.50),
    facePlateMat
  );
  facePlate.scale.set(0.91, 1.07, 1.0);
  facePlate.position.set(0, 0.822, 0.008);
  facePlate.visible = false;

  // Cyber-Warrior Full-Face Panther Visor Mask (for kangra_obsidian)
  const visorGroup = new THREE.Group();
  const visorMask = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.82 })
  );
  visorMask.scale.set(0.93, 1.04, 1.01);
  visorMask.position.set(0, 0.818, 0.008);
  const visorEyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const visorEyeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.021, 4, 6), visorEyeMat);
  visorEyeL.rotation.z = Math.PI / 2 - 0.26;
  visorEyeL.position.set(-0.036, 0.832, 0.126);
  const visorEyeR = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.021, 4, 6), visorEyeMat);
  visorEyeR.rotation.z = Math.PI / 2 + 0.26;
  visorEyeR.position.set(0.036, 0.832, 0.126);
  visorGroup.add(visorMask, visorEyeL, visorEyeR);
  visorGroup.visible = false;

  // Ballistic Kevlar Helmet + Signature Lv.3 Spetsnaz Slit Visor Shield & Chinstrap
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  helmet.scale.set(0.96, 1.02, 1.04);
  helmet.position.set(0, 0.85, 0.004);
  helmet.castShadow = castShadow;

  const helmetRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.009, 8, 24), armorMat);
  helmetRim.rotation.x = Math.PI / 2;
  helmetRim.position.set(0, -0.014, 0);
  const nvgShroud = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.04, 0.018), gunMetalMat);
  nvgShroud.position.set(0, 0.056, 0.128);
  nvgShroud.rotation.x = -0.32;
  const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.276, 0.014, 0.054), armorMat);
  sideRail.position.set(0, 0.016, 0.006);

  // Lv.3 Spetsnaz Armored Flipped-Down Slit Face Shield + Chinstrap
  const spetsnazVisorGroup = new THREE.Group();
  const visorPlateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
  const visorUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.134, 0.036, 18, 1, false, -0.95, 1.9),
    visorPlateMat
  );
  visorUpper.position.set(0, -0.002, 0.012);
  const visorLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.134, 0.128, 0.052, 18, 1, false, -0.92, 1.84),
    visorPlateMat
  );
  visorLower.position.set(0, -0.058, 0.012);
  const visorSlitBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.126, 0.126, 0.022, 16, 1, false, -0.85, 1.7),
    new THREE.MeshBasicMaterial({ color: 0x09090b })
  );
  visorSlitBack.position.set(0, -0.026, 0.01);
  const chinstrap = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.01, 6, 18, Math.PI), beltMat);
  chinstrap.rotation.y = Math.PI / 2;
  chinstrap.rotation.z = Math.PI * 0.92;
  chinstrap.position.set(0, -0.068, 0.018);
  spetsnazVisorGroup.add(visorUpper, visorLower, visorSlitBack, chinstrap);
  spetsnazVisorGroup.visible = false;

  helmet.add(helmetRim, nvgShroud, sideRail, spetsnazVisorGroup);

  const capGroup = new THREE.Group();
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.119, 0.068, 20), capMat);
  capCrown.scale.set(0.95, 1, 1.02);
  capCrown.position.set(0, 0.896, 0.004);
  const capPatti = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.122, 0.03, 20), capBandMat);
  capPatti.scale.set(0.95, 1, 1.02);
  capPatti.position.set(0, 0.875, 0.004);
  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.01, 16, 1, false, -0.78, 1.56), capMat);
  capBrim.scale.set(0.95, 1, 1.05);
  capBrim.position.set(0, 0.863, 0.042);
  capGroup.add(capCrown, capPatti, capBrim);
  capGroup.rotation.x = -0.06;

  // 6. Anatomical Contoured Arms
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.68,
    metalness: 0.14,
    envMapIntensity: 0.35,
  });
  const upperArmProfile = [
    new THREE.Vector2(0.047, -0.142),
    new THREE.Vector2(0.058, -0.04),
    new THREE.Vector2(0.065, 0.06),
    new THREE.Vector2(0.068, 0.125),
  ];
  const forearmProfile = [
    new THREE.Vector2(0.036, -0.125),
    new THREE.Vector2(0.044, -0.04),
    new THREE.Vector2(0.051, 0.055),
    new THREE.Vector2(0.048, 0.115),
  ];
  const upperArmGeo = new THREE.LatheGeometry(upperArmProfile, 14);
  const forearmGeo = new THREE.LatheGeometry(forearmProfile, 14);
  const sleeveCuffGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.032, 12);
  const wristWatchGeo = new THREE.CylinderGeometry(0.041, 0.04, 0.036, 12);
  const handGeo = new THREE.CapsuleGeometry(0.029, 0.038, 6, 10);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.218, 0.535, 0.008);
  const lUpper = new THREE.Mesh(upperArmGeo, torsoMat);
  lUpper.position.set(0.016, -0.095, 0.062);
  lUpper.rotation.set(-0.74, 0, 0.18);
  lUpper.castShadow = castShadow;
  const lSleeveCuff = new THREE.Mesh(sleeveCuffGeo, torsoMat);
  lSleeveCuff.position.set(0.054, -0.182, 0.125);
  lSleeveCuff.rotation.set(-0.74, 0, 0.18);
  const lFore = new THREE.Mesh(forearmGeo, skinMat);
  lFore.position.set(0.138, -0.168, 0.228);
  lFore.rotation.set(-1.3, 0, 0.52);
  const lCuff = new THREE.Mesh(wristWatchGeo, armorMat);
  lCuff.rotation.x = Math.PI / 2;
  lCuff.position.set(0.218, -0.162, 0.32);
  const lGlove = new THREE.Mesh(handGeo, gloveMat);
  lGlove.rotation.x = Math.PI / 2;
  lGlove.scale.set(0.95, 1.05, 0.78);
  lGlove.position.set(0.248, -0.158, 0.356);
  leftArm.add(lUpper, lSleeveCuff, lFore, lCuff, lGlove);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.218, 0.535, 0.008);
  const rUpper = new THREE.Mesh(upperArmGeo, torsoMat);
  rUpper.position.set(-0.014, -0.102, 0.056);
  rUpper.rotation.set(-0.68, 0, -0.15);
  rUpper.castShadow = castShadow;
  const rSleeveCuff = new THREE.Mesh(sleeveCuffGeo, torsoMat);
  rSleeveCuff.position.set(-0.034, -0.186, 0.114);
  rSleeveCuff.rotation.set(-0.68, 0, -0.15);
  const rFore = new THREE.Mesh(forearmGeo, skinMat);
  rFore.position.set(-0.058, -0.176, 0.18);
  rFore.rotation.set(-1.32, 0, -0.25);
  const rCuff = new THREE.Mesh(wristWatchGeo, armorMat);
  rCuff.rotation.x = Math.PI / 2;
  rCuff.position.set(-0.068, -0.174, 0.238);
  const rGlove = new THREE.Mesh(handGeo, gloveMat);
  rGlove.rotation.x = Math.PI / 2;
  rGlove.scale.set(0.95, 1.05, 0.78);
  rGlove.position.set(-0.072, -0.172, 0.268);
  rightArm.add(rUpper, rSleeveCuff, rFore, rCuff, rGlove);

  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.145, 0.375, 0.315);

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

  upperBody.add(
    torso,
    torsoMidriff,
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
    jaw,
    chin,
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

  const markerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const teamMarker = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), markerMat);
  teamMarker.position.set(0, 2.28, 0);
  teamMarker.visible = false;
  root.add(teamMarker);

  let currentFaceTex: THREE.Texture | null = null;
  let hasCustomFace = false;
  let isKnocked = false;
  let isUnarmed = false;
  let isFreefalling = false;
  let isParachuting = false;
  let isSwimming = false;
  let isSeated = false;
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
  let lastSkinId = skinId;
  let lastCreatureId = creatureId;
  let lastEquippedSkins: Partial<EquippedSkins> | undefined;

  const applyPose = () => {
    const leanAbs = Math.abs(currentPeekLean);
    if (isKnocked) {
      bodyPivot.rotation.set(1.16, 0, 0);
      bodyPivot.position.set(0, 0.44, -0.12);
      upperBody.rotation.set(0, 0, 0);
      upperBody.position.set(0, 0.92, 0);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
      gunGroup.visible = false;
      return;
    }

    if (isSwimming) {
      gunGroup.visible = false;
      bodyPivot.rotation.set(1.28, 0, 0);
      bodyPivot.position.set(0, 0.48, -0.18);
      upperBody.rotation.set(-0.22, 0, 0);
      upperBody.position.set(0, 0.91, 0);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
      return;
    }

    if (isSeated) {
      bodyPivot.rotation.set(0, 0, 0);
      bodyPivot.position.set(0, -0.32, 0);
      upperBody.rotation.set(0.08, 0, 0);
      upperBody.position.set(0, 0.9, 0);
      leftLeg.scale.y = 0.85;
      rightLeg.scale.y = 0.85;
      leftLeg.rotation.set(-1.18, 0, -0.08);
      rightLeg.rotation.set(-1.18, 0, 0.08);
      gunGroup.visible = !isUnarmed;
      gunGroup.position.set(0.145, 0.375, 0.315);
      gunGroup.rotation.set(0, 0, 0);
      return;
    }

    if (isFreefalling) {
      gunGroup.visible = false;
      bodyPivot.rotation.set(Math.PI * 0.46, 0, currentPeekLean * 0.14);
      bodyPivot.position.set(0, 0.65, -0.32);
      upperBody.rotation.set(-0.3, 0, 0);
      upperBody.position.set(0, 0.92, 0);
      leftArm.rotation.set(-0.42, 0, -0.82);
      rightArm.rotation.set(-0.42, 0, 0.82);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
      leftLeg.rotation.set(0.24, 0, -0.2);
      rightLeg.rotation.set(0.24, 0, 0.2);
      return;
    }

    if (isParachuting) {
      gunGroup.visible = false;
      bodyPivot.rotation.set(0.08, 0, currentPeekLean * 0.12);
      bodyPivot.position.set(0, 0.06, 0);
      upperBody.rotation.set(0.06, 0, 0);
      upperBody.position.set(0, 0.92, 0);
      leftArm.rotation.set(-2.32, 0, -0.24);
      rightArm.rotation.set(-2.32, 0, 0.24);
      leftLeg.scale.y = 0.86;
      rightLeg.scale.y = 0.86;
      leftLeg.rotation.set(-0.34, 0, -0.07);
      rightLeg.rotation.set(-0.28, 0, 0.07);
      return;
    }

    gunGroup.visible = !isUnarmed;
    if (isUnarmed) {
      leftArm.rotation.set(0.32, 0, -0.1);
      rightArm.rotation.set(0.32, 0, 0.1);
      gunGroup.position.set(0.145, 0.375, 0.315);
      gunGroup.rotation.set(0, 0, 0);
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
    } else if (lobbyStance && currentPosture === 'stand') {
      // Confident action-hero low-hip diagonal carry so face, tie, necklace, jacket & chest remain 100% visible!
      leftArm.rotation.set(0.36, 0.18, 0.12);
      rightArm.rotation.set(0.24, -0.1, -0.14);
      gunGroup.position.set(0.15, 0.19, 0.23);
      gunGroup.rotation.set(0.38, -0.82, 0.2);
      leftLeg.rotation.set(0.07, 0, -0.035);
      rightLeg.rotation.set(-0.06, 0, 0.035);
    } else {
      leftArm.rotation.set(0, 0, 0);
      rightArm.rotation.set(0, 0, 0);
      gunGroup.position.set(0.145, 0.375, 0.315);
      gunGroup.rotation.set(0, 0, 0);
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
    }

    if (currentPosture === 'prone') {
      bodyPivot.rotation.set(Math.PI / 2 - 0.12, 0, 0);
      bodyPivot.position.set(0, 0.3, -0.34);
      upperBody.rotation.set(-0.32, 0, -currentPeekLean * 0.24);
      upperBody.position.set(currentPeekLean * 0.06, 0.92, 0);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    } else if (currentPosture === 'crouch') {
      bodyPivot.rotation.set(0, 0, 0);
      bodyPivot.position.set(0, -0.255, 0);
      upperBody.rotation.set(0.14, 0, -currentPeekLean * 0.42);
      upperBody.position.set(currentPeekLean * 0.13, 0.91 - leanAbs * 0.025, 0);
      leftLeg.scale.y = 0.68;
      rightLeg.scale.y = 0.68;
    } else {
      bodyPivot.rotation.set(0, 0, 0);
      bodyPivot.position.set(0, 0.015, 0);
      upperBody.rotation.set(0, lobbyStance ? -0.06 : 0, -currentPeekLean * 0.44);
      upperBody.position.set(currentPeekLean * 0.14, 0.91 - leanAbs * 0.028, 0);
      leftLeg.scale.y = 1;
      rightLeg.scale.y = 1;
    }
  };

  const applyGearVisualsInternal = () => {
    vestGroup.visible = currentVestLevel > 0;
    if (currentVestLevel > 0) {
      const vs = 0.95 + currentVestLevel * 0.032;
      vestGroup.scale.set(vs, 0.96 + currentVestLevel * 0.025, 0.94 + currentVestLevel * 0.035);
    }

    helmet.visible = currentHelmetLevel > 0;
    if (currentHelmetLevel > 0) {
      const hs = 0.96 + currentHelmetLevel * 0.032;
      helmet.scale.set(hs * 0.96, hs * 1.02, hs * 1.04);
    }
    spetsnazVisorGroup.visible =
      currentHelmetLevel > 0 && (currentHelmetLevel >= 3 || showSpetsnazVisor);

    capGroup.visible = currentHelmetLevel === 0 && showCapProminently && !showBoonieHat;
    boonieGroup.visible = currentHelmetLevel === 0 && showBoonieHat;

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
        isSniper ||
        isSg ||
        weaponId === 'akm47' ||
        weaponId === 'scarl');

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
      eq.cap === DEFAULT_EQUIPPED_SKINS.cap && creatureSpec.hatStyle === 'boonie';
    showCapProminently =
      eq.cap !== DEFAULT_EQUIPPED_SKINS.cap ||
      nextSkin === 'kullu_topi' ||
      nextCreature === 'kullu_shera' ||
      Boolean(creatureSpec.hasCap);
    capGroup.position.y = 0;
    if (eq.cap !== DEFAULT_EQUIPPED_SKINS.cap && capSkin) {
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

    // Gun Skin Material (including Glacier Translucent Ice & Arcane Gold!)
    if (eq.gun !== DEFAULT_EQUIPPED_SKINS.gun && gunSkin) {
      activeGunTint = gunSkin.primaryHex;
      gunBodyMat.color.setHex(gunSkin.primaryHex);
      const isGlacier = gunSkin.id === 'gun_m416_glacier' || gunSkin.id === 'gun_glacier_frost';
      const isArcane = gunSkin.id === 'gun_arcane_gold';
      gunBodyMat.transparent = isGlacier;
      gunBodyMat.opacity = isGlacier ? 0.84 : 1.0;
      gunBodyMat.roughness = isGlacier ? 0.14 : isArcane ? 0.22 : 0.36;
      gunBodyMat.metalness = isGlacier ? 0.28 : isArcane || gunSkin.rarity === 'Conqueror' ? 0.86 : 0.58;
      gunBodyMat.emissive.setHex(isArcane ? 0xa855f7 : gunSkin.accentHex);
      gunBodyMat.emissiveIntensity = isGlacier
        ? 0.34
        : isArcane
        ? 0.26
        : gunSkin.rarity === 'Conqueror'
        ? 0.28
        : gunSkin.rarity === 'Mythic'
        ? 0.22
        : gunSkin.rarity === 'Epic'
        ? 0.14
        : 0.05;
      gunBodyMat.needsUpdate = true;
      gunMetalMat.color.setHex(isGlacier ? 0xe0f2fe : isArcane ? 0x22d3ee : 0x1e293b);
      gunMetalMat.emissive.setHex(isGlacier ? 0x38bdf8 : isArcane ? 0xf59e0b : 0x000000);
      gunMetalMat.emissiveIntensity = isGlacier ? 0.22 : isArcane ? 0.18 : 0;
    } else {
      activeGunTint = null;
      gunBodyMat.transparent = false;
      gunBodyMat.opacity = 1.0;
      gunBodyMat.roughness = 0.38;
      gunBodyMat.metalness = 0.58;
      gunBodyMat.emissive.setHex(0x000000);
      gunBodyMat.emissiveIntensity = 0;
      gunBodyMat.needsUpdate = true;
      gunMetalMat.color.setHex(0x1e293b);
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

    skinMat.color.setHex(creatureSpec.skinToneHex);
    skinMat.map = getRealisticSkinShadeTexture(isFemale);
    skinMat.needsUpdate = true;
    lipMat.color.setHex(isFemale ? 0xc05262 : 0xa6655a);
    irisMat.color.setHex(creatureSpec.eyeHex ?? 0x3b2314);
    hairMat.color.setHex(creatureSpec.hairHex);
    beardMat.color.setHex(creatureSpec.hairHex);
    hairTipMat.color.setHex(creatureSpec.secondaryHairHex ?? creatureSpec.hairHex);
    hairTipMat.emissive.setHex(style === 'valkyrie' ? 0xd97706 : 0x000000);
    hairTipMat.emissiveIntensity = style === 'valkyrie' ? 0.2 : 0;

    // Female hourglass vs Male athletic V-taper silhouette
    const sx = isFemale ? 0.88 : 1.08;
    const sy = isFemale ? 0.96 : 1.0;
    const sz = isFemale ? 0.61 : 0.68;
    torso.scale.set(sx, sy, sz);
    torsoMidriff.scale.set(sx, sy, sz);
    torsoMidriff.material = creatureSpec.midriffExposed ? skinMat : torsoMat;
    shoulderL.position.set(isFemale ? -0.172 : -0.194, 0.532, 0);
    shoulderR.position.set(isFemale ? 0.172 : 0.194, 0.532, 0);
    leftArm.position.set(isFemale ? -0.184 : -0.208, 0.528, 0.008);
    rightArm.position.set(isFemale ? 0.184 : 0.208, 0.528, 0.008);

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
    soleMat.color.setHex(style === 'suit_tie' ? 0x09090b : 0xf1f5f9);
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
    hairBack.visible = !isCyberMasked;
    hairTop.visible = !isCyberMasked;
    hairFringe.visible = !isCyberMasked;
    sideburnL.visible = !isCyberMasked && hairStyle === 'short_quiff';
    sideburnR.visible = !isCyberMasked && hairStyle === 'short_quiff';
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
    const showFaceFeatures = !hasCustomFace && !isCyberMasked;
    eyesGroup.visible = showFaceFeatures;
    noseGroup.visible = showFaceFeatures;
    lipsGroup.visible = showFaceFeatures && !creatureSpec.hasHalfMask;
    beardGroup.visible = showFaceFeatures && Boolean(creatureSpec.hasBeard) && !creatureSpec.hasHalfMask;
    halfMaskGroup.visible = showFaceFeatures && Boolean(creatureSpec.hasHalfMask);
    if (creatureSpec.hasHalfMask) {
      halfMaskMat.color.setHex(style === 'cyber_suit' ? 0x0284c7 : 0x18181b);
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
        applyPose();
      }
    },
    setFacePhoto: (dataUrl?: string) => {
      if (!dataUrl) {
        hasCustomFace = false;
        facePlate.visible = false;
        facePlateMat.map = null;
        facePlateMat.color.setHex(0xffffff);
        facePlateMat.needsUpdate = true;
        applyAppearance(lastSkinId, lastCreatureId, lastEquippedSkins);
        return;
      }
      loadFaceCanvasTexture(dataUrl)
        .then((tex) => {
          currentFaceTex?.dispose();
          currentFaceTex = tex;
          hasCustomFace = true;
          visorGroup.visible = false;
          eyesGroup.visible = false;
          noseGroup.visible = false;
          lipsGroup.visible = false;
          beardGroup.visible = false;
          shadesGroup.visible = false;
          halfMaskGroup.visible = false;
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
    setSkydivingState: (freefalling: boolean, parachuting: boolean) => {
      if (isFreefalling !== freefalling || isParachuting !== parachuting) {
        isFreefalling = freefalling;
        isParachuting = parachuting;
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
      if (isSwimming) {
        const stroke = Math.sin(timeSec * 6.5);
        leftLeg.rotation.x = stroke * 0.45;
        rightLeg.rotation.x = -stroke * 0.45;
        leftArm.rotation.x = -1.6 + stroke * 0.7;
        rightArm.rotation.x = -1.6 - stroke * 0.7;
      } else if (isSeated) {
        leftLeg.rotation.x = -1.18;
        rightLeg.rotation.x = -1.18;
      } else if (isFreefalling) {
        const flutter = Math.sin(timeSec * 15) * 0.09;
        leftLeg.rotation.x = 0.24 + flutter;
        rightLeg.rotation.x = 0.24 - flutter;
        leftArm.rotation.x = -0.42 - flutter * 0.8;
        rightArm.rotation.x = -0.42 + flutter * 0.8;
      } else if (isParachuting) {
        const sway = Math.sin(timeSec * 3.4) * 0.07;
        leftLeg.rotation.x = -0.34 + sway;
        rightLeg.rotation.x = -0.28 - sway;
      } else if (lobbyStance && speedNorm <= 0.05) {
        const breath = Math.sin(timeSec * 1.9);
        upperBody.position.y = 0.91 + breath * 0.005;
        leftLeg.rotation.x = 0.07;
        rightLeg.rotation.x = -0.06;
        gunGroup.position.y = 0.19 + breath * 0.004;
      } else {
        const rate = isKnocked || currentPosture === 'prone' ? 5.2 : 10;
        const amp = isKnocked || currentPosture === 'prone' ? 0.16 : currentPosture === 'crouch' ? 0.34 : 0.52;
        const swing = Math.sin(timeSec * rate) * amp * Math.min(1, speedNorm);
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        if (isUnarmed && !isKnocked) {
          leftArm.rotation.x = 0.32 - swing * 0.72;
          rightArm.rotation.x = 0.32 + swing * 0.72;
        }
      }
      if (!isSwimming && !isSeated && (!lobbyStance || speedNorm > 0.05)) {
        gunGroup.position.y =
          (lobbyStance ? 0.19 : 0.375) + Math.abs(Math.sin(timeSec * 10)) * 0.02 * Math.min(1, speedNorm);
      }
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
