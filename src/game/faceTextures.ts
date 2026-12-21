import * as THREE from 'three';
import type { CreatureId } from '../shared/types.ts';
import faceVictorUrl from '../assets/images/face_victor_1797595053225.jpg';
import faceCarloUrl from '../assets/images/face_carlo_1797595052826.jpg';
import faceAndyUrl from '../assets/images/face_andy_1797595053682.jpg';
import faceSaraUrl from '../assets/images/face_sara_1797595083066.jpg';
import faceEmiliaUrl from '../assets/images/face_emilia_1797595085439.jpg';
import faceVerdantUrl from '../assets/images/face_verdant_1797595084856.jpg';

export type FaceArchetypeKey = 'victor' | 'carlo' | 'andy' | 'sara' | 'emilia' | 'verdant';

export const CANON_FACE = {
  centerX: 0.5,
  eyeHalfX: 0.138,
  eyeY: 0.41,
  mouthY: 0.715,
} as const;

interface PortraitConfig {
  url: string;
  centerX: number;
  eyeHalfX: number;
  eyeY: number;
  mouthY: number;
  isMale: boolean;
  hasBeard: boolean;
  fallbackSkinHex: number;
  /** Subtle outer forehead/cheek width (canonical [0..0.5]) */
  maxRx: number;
  /** Subtle lower-chin width (canonical [0..0.5]) */
  chinRx: number;
  /** Upper feather end (alpha -> 0) in canonical Y */
  topEndY: number;
  /** Lower chin feather end (alpha -> 0) in canonical Y */
  botEndY: number;
}

const PORTRAIT_CONFIGS: Record<FaceArchetypeKey, PortraitConfig> = {
  victor: {
    url: faceVictorUrl,
    centerX: 0.498,
    eyeHalfX: 0.11,
    eyeY: 0.415,
    mouthY: 0.672,
    isMale: true,
    hasBeard: true,
    fallbackSkinHex: 0xcf9b78,
    maxRx: 0.304,
    chinRx: 0.165,
    topEndY: 0.085,
    botEndY: 0.895,
  },
  carlo: {
    url: faceCarloUrl,
    centerX: 0.5,
    eyeHalfX: 0.124,
    eyeY: 0.422,
    mouthY: 0.715,
    isMale: true,
    hasBeard: true,
    fallbackSkinHex: 0xb9825a,
    maxRx: 0.302,
    chinRx: 0.166,
    topEndY: 0.095,
    botEndY: 0.898,
  },
  andy: {
    url: faceAndyUrl,
    centerX: 0.5,
    eyeHalfX: 0.114,
    eyeY: 0.462,
    mouthY: 0.728,
    isMale: true,
    hasBeard: false,
    fallbackSkinHex: 0xd9ad8b,
    maxRx: 0.304,
    chinRx: 0.158,
    topEndY: 0.105,
    botEndY: 0.892,
  },
  sara: {
    url: faceSaraUrl,
    centerX: 0.5,
    eyeHalfX: 0.118,
    eyeY: 0.448,
    mouthY: 0.708,
    isMale: false,
    hasBeard: false,
    fallbackSkinHex: 0xc58f65,
    maxRx: 0.3,
    chinRx: 0.14,
    topEndY: 0.095,
    botEndY: 0.888,
  },
  emilia: {
    url: faceEmiliaUrl,
    centerX: 0.5,
    eyeHalfX: 0.13,
    eyeY: 0.442,
    mouthY: 0.728,
    isMale: false,
    hasBeard: false,
    fallbackSkinHex: 0xd8a88b,
    maxRx: 0.3,
    chinRx: 0.138,
    topEndY: 0.1,
    botEndY: 0.886,
  },
  verdant: {
    url: faceVerdantUrl,
    centerX: 0.499,
    eyeHalfX: 0.108,
    eyeY: 0.432,
    mouthY: 0.658,
    isMale: false,
    hasBeard: false,
    fallbackSkinHex: 0xe6c3ae,
    maxRx: 0.296,
    chinRx: 0.132,
    topEndY: 0.105,
    botEndY: 0.88,
  },
};

export interface ArchetypeFacePbrMaps {
  key: FaceArchetypeKey;
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  edgeSkinHex: number;
  ready: boolean;
}

const BUZZ_CUT_SET = new Set<CreatureId>([
  'commando',
  'survivor_classic',
  'man_white_tactical',
  'alpine_wolf',
  'kullu_shera',
]);

export function isBuzzCutArchetype(creatureId: CreatureId): boolean {
  return BUZZ_CUT_SET.has(creatureId);
}

export function getArchetypeFaceKey(creatureId: CreatureId, xsuitId?: string): FaceArchetypeKey {
  if (xsuitId === 'xsuit_verdant') return 'verdant';
  switch (creatureId) {
    case 'commando':
    case 'survivor_classic':
    case 'man_white_tactical':
    case 'alpine_wolf':
      return 'victor';
    case 'kullu_shera':
    case 'yeti':
    case 'man_red_fury':
    case 'man_charcoal_suit':
    case 'boy_gold_biker':
      return 'carlo';
    case 'cyber_pahadi':
    case 'boy_blue_hoodie':
    case 'boy_white_cap':
    case 'boy_jersey_pro':
    case 'boy_bandana':
      return 'andy';
    case 'woman_pahadi_royal':
    case 'girl_pahadi_traditional':
    case 'woman_ranger':
    case 'girl_sporty_blue':
    case 'girl_denim':
      return 'sara';
    case 'woman_solar_valkyrie':
    case 'woman_neon_idol':
    case 'woman_yellow_moto':
    case 'woman_crimson_tactical':
    case 'girl_purple_tactical':
    case 'girl_pink_hoodie':
    case 'girl_cap_neon':
      return 'emilia';
    default:
      return 'victor';
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

let cachedNeutralPoreTex: THREE.CanvasTexture | null = null;
/**
 * Near-white micro-pore diffuse modulation so skinMat.color matches sampled edgeSkinHex
 * without introducing any tonal step against the face overlay.
 */
export function getNeutralPoreSkinTexture(): THREE.CanvasTexture {
  if (cachedNeutralPoreTex) return cachedNeutralPoreTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    let seed = 133791;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < size * size; i++) {
      const n = (rand() - 0.5) * 10 + (rand() < 0.08 ? -5 : 0);
      const r = Math.min(255, Math.max(230, Math.round(251 + n)));
      const g = Math.min(255, Math.max(228, Math.round(249 + n * 0.95)));
      const b = Math.min(255, Math.max(226, Math.round(248 + n * 0.9)));
      const o = i * 4;
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
      d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.shared = true;
  cachedNeutralPoreTex = tex;
  return tex;
}

let cachedBuzzCutTex: THREE.CanvasTexture | null = null;
/**
 * Fine high-frequency clipped buzz-cut / short-fade follicle texture for male operators.
 */
export function getBuzzCutCapTexture(): THREE.CanvasTexture {
  if (cachedBuzzCutTex) return cachedBuzzCutTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    let seed = 424242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let y = 0; y < size; y++) {
      // Slightly denser at crown, subtly tapered fade toward lower sides/nape
      const v = y / (size - 1);
      const density = 1.0 - smoothstep(0.68, 0.98, v) * 0.32;
      for (let x = 0; x < size; x++) {
        const grain = rand();
        const stubble = grain < 0.58 * density ? 0.62 + grain * 0.35 : 0.92 + (grain - 0.5) * 0.16;
        const base = Math.round(clamp01(stubble) * 215);
        const o = (y * size + x) * 4;
        d[o] = Math.min(255, base + 8);
        d[o + 1] = Math.min(255, base + 3);
        d[o + 2] = base;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 2);
  tex.userData.shared = true;
  cachedBuzzCutTex = tex;
  return tex;
}

const BAKE_SIZE = 512;
const faceCache = new Map<FaceArchetypeKey, ArchetypeFacePbrMaps>();
const pendingCallbacks = new Map<FaceArchetypeKey, Array<(maps: ArchetypeFacePbrMaps) => void>>();

function makeSharedCanvasTex(
  canvas: HTMLCanvasElement,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  return tex;
}

function bakePortraitIntoMaps(
  img: HTMLImageElement,
  cfg: PortraitConfig,
  entry: ArchetypeFacePbrMaps
): void {
  const S = BAKE_SIZE;
  const albedoCanvas = entry.map.image as HTMLCanvasElement;
  const bumpCanvas = entry.bumpMap.image as HTMLCanvasElement;
  const roughCanvas = entry.roughnessMap.image as HTMLCanvasElement;
  const aCtx = albedoCanvas.getContext('2d', { willReadFrequently: true });
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  if (!aCtx || !bCtx || !rCtx) return;

  // 1. Affine-align portrait eyes & mouth exactly onto CANON_FACE landmarks
  const scaleX = CANON_FACE.eyeHalfX / cfg.eyeHalfX;
  const scaleY = (CANON_FACE.mouthY - CANON_FACE.eyeY) / (cfg.mouthY - cfg.eyeY);
  const drawW = S * scaleX;
  const drawH = S * scaleY;
  const drawX = (CANON_FACE.centerX - cfg.centerX * scaleX) * S;
  const drawY = (CANON_FACE.eyeY - cfg.eyeY * scaleY) * S;

  aCtx.clearRect(0, 0, S, S);
  aCtx.imageSmoothingEnabled = true;
  aCtx.imageSmoothingQuality = 'high';
  aCtx.drawImage(img, drawX, drawY, drawW, drawH);

  const imgData = aCtx.getImageData(0, 0, S, S);
  const px = imgData.data;

  // 2. Sample 7 clean forehead & upper-cheek patches for seamless outer-skin color match
  const samplePts: ReadonlyArray<[number, number]> = [
    [0.5, 0.21],
    [0.37, 0.24],
    [0.63, 0.24],
    [0.29, 0.44],
    [0.71, 0.44],
    [0.31, 0.56],
    [0.69, 0.56],
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumW = 0;
  const rad = 5;
  for (const [ux, uy] of samplePts) {
    const cx = Math.round(ux * (S - 1));
    const cy = Math.round(uy * (S - 1));
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const sx = Math.min(S - 1, Math.max(0, cx + dx));
        const sy = Math.min(S - 1, Math.max(0, cy + dy));
        const o = (sy * S + sx) * 4;
        const r = px[o];
        const g = px[o + 1];
        const b = px[o + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        // Skip stray dark hair strands or gold temple accents
        if (lum < 55 || lum > 246) continue;
        sumR += r;
        sumG += g;
        sumB += b;
        sumW += 1;
      }
    }
  }
  const skinR = sumW > 20 ? Math.round(sumR / sumW) : (cfg.fallbackSkinHex >> 16) & 255;
  const skinG = sumW > 20 ? Math.round(sumG / sumW) : (cfg.fallbackSkinHex >> 8) & 255;
  const skinB = sumW > 20 ? Math.round(sumB / sumW) : cfg.fallbackSkinHex & 255;
  entry.edgeSkinHex = (skinR << 16) | (skinG << 8) | skinB;

  // 3. Precompute luminance buffer for crisp 5-tap high-pass pore/stubble bumpMap
  const lumBuf = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const o = i * 4;
    lumBuf[i] = 0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2];
  }

  const bumpData = bCtx.createImageData(S, S);
  const bpx = bumpData.data;
  const roughData = rCtx.createImageData(S, S);
  const rpx = roughData.data;
  const edgeLum = 0.299 * skinR + 0.587 * skinG + 0.114 * skinB;

  for (let y = 0; y < S; y++) {
    const v = y / (S - 1);
    // Jaw-tapered half-width keeping background, ears, and shirt collar cleanly outside
    const jawT = smoothstep(0.46, cfg.botEndY, v);
    const crownT = smoothstep(0.28, cfg.topEndY, v);
    const rx = (cfg.maxRx * (1 - jawT) + cfg.chinRx * jawT) * (1 - crownT * 0.24);
    const topAlpha = smoothstep(cfg.topEndY, cfg.topEndY + 0.085, v);
    const botAlpha = 1 - smoothstep(cfg.botEndY - 0.09, cfg.botEndY, v);

    for (let x = 0; x < S; x++) {
      const u = x / (S - 1);
      const dx = Math.abs(u - CANON_FACE.centerX);
      const sideAlpha = 1 - smoothstep(rx * 0.78, rx, dx);
      // Rounded elliptical corner squeeze near forehead & chin
      const nx = dx / Math.max(0.05, rx);
      const cy = 0.5 * (cfg.topEndY + cfg.botEndY);
      const ry = 0.5 * (cfg.botEndY - cfg.topEndY);
      const ny = (v - cy) / Math.max(0.05, ry);
      const ellip = Math.sqrt(nx * nx * 0.9 + ny * ny * 0.96);
      const ellipAlpha = 1 - smoothstep(0.87, 1.02, ellip);

      const alpha = clamp01(topAlpha * botAlpha * sideAlpha * ellipAlpha);
      const idx = y * S + x;
      const o = idx * 4;

      const r = px[o];
      const g = px[o + 1];
      const b = px[o + 2];
      const lum = lumBuf[idx];

      // Gently pull outer feather rim toward sampled skin tone (skip dark beard/stubble pixels)
      const isDarkHairOrBeard = cfg.hasBeard && v > 0.58 && lum < edgeLum * 0.72;
      const edgePull = (1 - smoothstep(0.22, 0.9, alpha)) * (isDarkHairOrBeard ? 0.12 : 0.72);
      const outR = Math.round(r + (skinR - r) * edgePull);
      const outG = Math.round(g + (skinG - g) * edgePull);
      const outB = Math.round(b + (skinB - b) * edgePull);

      // Premultiply-safe RGB fill outside alpha=0 so bilinear filtering never samples dark borders
      if (alpha < 0.01) {
        px[o] = skinR;
        px[o + 1] = skinG;
        px[o + 2] = skinB;
        px[o + 3] = 0;
      } else {
        px[o] = outR;
        px[o + 1] = outG;
        px[o + 2] = outB;
        px[o + 3] = Math.round(alpha * 255);
      }

      // 5-tap high-pass bump for skin pores, stubble, and brows (flattened near feather border)
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < S - 1 ? x + 1 : S - 1;
      const ym = y > 0 ? y - 1 : 0;
      const yp = y < S - 1 ? y + 1 : S - 1;
      const blur =
        (lumBuf[ym * S + x] + lumBuf[yp * S + x] + lumBuf[y * S + xm] + lumBuf[y * S + xp]) * 0.25;
      const hp = (lum - blur) * (1.85 * alpha);
      const bv = Math.min(255, Math.max(0, Math.round(128 + hp)));
      bpx[o] = bv;
      bpx[o + 1] = bv;
      bpx[o + 2] = bv;
      bpx[o + 3] = 255;

      // Spatially varying roughness: glossy eyes (~0.20), lips (~0.40), T-zone (~0.52), cheeks (~0.66), beard (~0.82)
      let rough = 0.65;
      // T-zone (nose bridge + center forehead)
      const tZone =
        Math.exp(-Math.pow((u - 0.5) / 0.09, 2)) *
        Math.exp(-Math.pow((v - 0.43) / 0.24, 2));
      rough -= tZone * 0.13;

      // Eyes (wet cornea sheen)
      const eL = Math.exp(
        -Math.pow((u - (CANON_FACE.centerX - CANON_FACE.eyeHalfX)) / 0.048, 2) -
          Math.pow((v - CANON_FACE.eyeY) / 0.022, 2)
      );
      const eR = Math.exp(
        -Math.pow((u - (CANON_FACE.centerX + CANON_FACE.eyeHalfX)) / 0.048, 2) -
          Math.pow((v - CANON_FACE.eyeY) / 0.022, 2)
      );
      const eyeMask = clamp01(eL + eR);
      rough = rough * (1 - eyeMask) + 0.2 * eyeMask;

      // Lips
      const lipMask = Math.exp(
        -Math.pow((u - 0.5) / 0.088, 2) - Math.pow((v - CANON_FACE.mouthY) / 0.032, 2)
      );
      rough = rough * (1 - lipMask) + 0.4 * lipMask;

      // Beard / stubble & brows matte out
      if (isDarkHairOrBeard) {
        rough = Math.max(rough, 0.82);
      } else if (v > 0.3 && v < 0.38 && lum < edgeLum * 0.62) {
        rough = Math.max(rough, 0.78);
      }

      // Match base skinMat roughness (0.66) seamlessly along feather border
      rough = rough * alpha + 0.66 * (1 - alpha);
      const rv = Math.min(255, Math.max(30, Math.round(rough * 255)));
      rpx[o] = rv;
      rpx[o + 1] = rv;
      rpx[o + 2] = rv;
      rpx[o + 3] = 255;
    }
  }

  aCtx.putImageData(imgData, 0, 0);
  bCtx.putImageData(bumpData, 0, 0);
  rCtx.putImageData(roughData, 0, 0);

  entry.map.needsUpdate = true;
  entry.bumpMap.needsUpdate = true;
  entry.roughnessMap.needsUpdate = true;
  entry.ready = true;
}

export function getArchetypeFacePbrMaps(
  key: FaceArchetypeKey,
  onReady?: (maps: ArchetypeFacePbrMaps) => void
): ArchetypeFacePbrMaps {
  const existing = faceCache.get(key);
  if (existing) {
    if (existing.ready) {
      onReady?.(existing);
    } else if (onReady) {
      const list = pendingCallbacks.get(key) ?? [];
      list.push(onReady);
      pendingCallbacks.set(key, list);
    }
    return existing;
  }

  const cfg = PORTRAIT_CONFIGS[key];
  const aCanvas = document.createElement('canvas');
  aCanvas.width = BAKE_SIZE;
  aCanvas.height = BAKE_SIZE;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = BAKE_SIZE;
  bCanvas.height = BAKE_SIZE;
  const bCtx = bCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, BAKE_SIZE, BAKE_SIZE);
  }
  const rCanvas = document.createElement('canvas');
  rCanvas.width = BAKE_SIZE;
  rCanvas.height = BAKE_SIZE;
  const rCtx = rCanvas.getContext('2d');
  if (rCtx) {
    rCtx.fillStyle = '#a8a8a8';
    rCtx.fillRect(0, 0, BAKE_SIZE, BAKE_SIZE);
  }

  const entry: ArchetypeFacePbrMaps = {
    key,
    map: makeSharedCanvasTex(aCanvas, true),
    bumpMap: makeSharedCanvasTex(bCanvas, false),
    roughnessMap: makeSharedCanvasTex(rCanvas, false),
    edgeSkinHex: cfg.fallbackSkinHex,
    ready: false,
  };
  faceCache.set(key, entry);
  if (onReady) {
    pendingCallbacks.set(key, [onReady]);
  }

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    try {
      bakePortraitIntoMaps(img, cfg, entry);
    } finally {
      const cbs = pendingCallbacks.get(key);
      pendingCallbacks.delete(key);
      if (cbs) {
        for (const cb of cbs) cb(entry);
      }
    }
  };
  img.onerror = () => {
    pendingCallbacks.delete(key);
  };
  img.src = cfg.url;

  return entry;
}

let preloaded = false;
export function preloadArchetypeFaces(): void {
  if (preloaded || typeof document === 'undefined') return;
  preloaded = true;
  const keys: FaceArchetypeKey[] = ['victor', 'carlo', 'andy', 'sara', 'emilia', 'verdant'];
  for (const k of keys) {
    getArchetypeFacePbrMaps(k);
  }
}
