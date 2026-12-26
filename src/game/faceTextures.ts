import * as THREE from 'three';
import type { CreatureId } from '../shared/types.ts';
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
    url: '/assets/aistudio/media_eae512c290d29fd1e772bea035957c1d_eae512c2.jpg',
    centerX: 0.5,
    eyeHalfX: 0.112,
    eyeY: 0.456,
    mouthY: 0.715,
    isMale: true,
    hasBeard: false,
    fallbackSkinHex: 0xc59a7b,
    maxRx: 0.305,
    chinRx: 0.245,
    topEndY: 0.11,
    botEndY: 0.95,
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
    maxRx: 0.335,
    chinRx: 0.225,
    topEndY: 0.08,
    botEndY: 0.93,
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
    maxRx: 0.33,
    chinRx: 0.21,
    topEndY: 0.09,
    botEndY: 0.92,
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
    maxRx: 0.325,
    chinRx: 0.19,
    topEndY: 0.08,
    botEndY: 0.91,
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
    maxRx: 0.325,
    chinRx: 0.19,
    topEndY: 0.08,
    botEndY: 0.91,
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

let cachedStrandHairTex: THREE.CanvasTexture | null = null;
/**
 * Fine silky directional hair-strand texture for swept-back black / dark hairstyles.
 */
export function getStrandHairTexture(): THREE.CanvasTexture {
  if (cachedStrandHairTex) return cachedStrandHairTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, size, size);
    let seed = 918273;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 950; i++) {
      const y = rand() * size;
      const shade = Math.round(135 + rand() * 115);
      const alpha = 0.25 + rand() * 0.45;
      ctx.strokeStyle = `rgba(${shade},${shade},${shade + 4},${alpha})`;
      ctx.lineWidth = 0.6 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const wave = (rand() - 0.5) * 8;
      ctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.shared = true;
  cachedStrandHairTex = tex;
  return tex;
}

const BAKE_SIZE = 1024;
const faceCache = new Map<FaceArchetypeKey, ArchetypeFacePbrMaps>();
const pendingCallbacks = new Map<FaceArchetypeKey, Array<(maps: ArchetypeFacePbrMaps) => void>>();

function makeSharedCanvasTex(
  canvas: HTMLCanvasElement,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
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

  // 1. Render affine-aligned portrait into offscreen canonical face buffer
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = S;
  srcCanvas.height = S;
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx) return;
  const scaleX = CANON_FACE.eyeHalfX / cfg.eyeHalfX;
  const scaleY = (CANON_FACE.mouthY - CANON_FACE.eyeY) / (cfg.mouthY - cfg.eyeY);
  const drawW = S * scaleX;
  const drawH = S * scaleY;
  const drawX = (CANON_FACE.centerX - cfg.centerX * scaleX) * S;
  const drawY = (CANON_FACE.eyeY - cfg.eyeY * scaleY) * S;

  sCtx.clearRect(0, 0, S, S);
  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = 'high';
  sCtx.drawImage(img, drawX, drawY, drawW, drawH);

  const srcData = sCtx.getImageData(0, 0, S, S).data;

  // 2. Sample clean forehead & upper-cheek patches for seamless 360° head skin matching
  const samplePts: ReadonlyArray<[number, number]> = [
    [0.5, 0.22],
    [0.37, 0.25],
    [0.63, 0.25],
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
        const r = srcData[o];
        const g = srcData[o + 1];
        const b = srcData[o + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 55 || lum > 246) continue;
        sumR += r;
        sumG += g;
        sumB += b;
        sumW += 1;
      }
    }
  }
  const rawSkinR = sumW > 20 ? sumR / sumW : (cfg.fallbackSkinHex >> 16) & 255;
  const rawSkinG = sumW > 20 ? sumG / sumW : (cfg.fallbackSkinHex >> 8) & 255;
  const rawSkinB = sumW > 20 ? sumB / sumW : cfg.fallbackSkinHex & 255;

  // Daylight albedo calibration: prevent sunny hemiLight/dirLight from blowing skin out to pale white-peach
  const skinGray = 0.299 * rawSkinR + 0.587 * rawSkinG + 0.114 * rawSkinB;
  const daylightGain = 0.87;
  const skinR = Math.min(255, Math.max(0, Math.round((rawSkinR + (skinGray - rawSkinR) * 0.10) * daylightGain)));
  const skinG = Math.min(255, Math.max(0, Math.round((rawSkinG + (skinGray - rawSkinG) * 0.10) * daylightGain)));
  const skinB = Math.min(255, Math.max(0, Math.round((rawSkinB + (skinGray - rawSkinB) * 0.10) * daylightGain)));
  entry.edgeSkinHex = (skinR << 16) | (skinG << 8) | skinB;

  const outImg = aCtx.createImageData(S, S);
  const outPx = outImg.data;
  const bumpData = bCtx.createImageData(S, S);
  const bpx = bumpData.data;
  const roughData = rCtx.createImageData(S, S);
  const rpx = roughData.data;

  // Luminance buffer of aligned source for high-pass pore/stubble bump extraction
  const srcLum = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const o = i * 4;
    srcLum[i] = 0.299 * srcData[o] + 0.587 * srcData[o + 1] + 0.114 * srcData[o + 2];
  }

  let seed = cfg.isMale ? 48271 : 93117;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const sampleBilinear = (pu: number, pv: number): [number, number, number, number] => {
    const fx = clamp01(pu) * (S - 1);
    const fy = clamp01(pv) * (S - 1);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(S - 1, x0 + 1);
    const y1 = Math.min(S - 1, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;
    const i00 = (y0 * S + x0) * 4;
    const i10 = (y0 * S + x1) * 4;
    const i01 = (y1 * S + x0) * 4;
    const i11 = (y1 * S + x1) * 4;
    const r =
      (srcData[i00] * (1 - tx) + srcData[i10] * tx) * (1 - ty) +
      (srcData[i01] * (1 - tx) + srcData[i11] * tx) * ty;
    const g =
      (srcData[i00 + 1] * (1 - tx) + srcData[i10 + 1] * tx) * (1 - ty) +
      (srcData[i01 + 1] * (1 - tx) + srcData[i11 + 1] * tx) * ty;
    const b =
      (srcData[i00 + 2] * (1 - tx) + srcData[i10 + 2] * tx) * (1 - ty) +
      (srcData[i01 + 2] * (1 - tx) + srcData[i11 + 2] * tx) * ty;
    const l =
      (srcLum[y0 * S + x0] * (1 - tx) + srcLum[y0 * S + x1] * tx) * (1 - ty) +
      (srcLum[y1 * S + x0] * (1 - tx) + srcLum[y1 * S + x1] * tx) * ty;
    return [r, g, b, l];
  };

  // 3. Project seamlessly onto full 360° opaque SphereGeometry (rotated Y by -PI/2 so u=0.5 faces +Z)
  for (let y = 0; y < S; y++) {
    const vImg = y / (S - 1);
    const theta = vImg * Math.PI;
    const sinT = Math.sin(theta);
    const ny = Math.cos(theta);

    // Subtle anatomical tone variation from crown down to under-jaw / neck transition
    const scalpFade = 1 - smoothstep(0.56, 0.90, ny);
    const underJawShade = smoothstep(-0.56, -0.96, ny);
    const neckWarm = 1 - underJawShade * 0.14;

    for (let x = 0; x < S; x++) {
      const u = x / (S - 1);
      const phi = u * Math.PI * 2;
      const nx = -Math.sin(phi) * sinT;
      const nz = -Math.cos(phi) * sinT;

      // Seamless base human skin with fine organic micro-pores (matches ears & neck!)
      const pore = (rand() - 0.5) * 7.5 + (rand() < 0.08 ? -4 : 0);
      let baseR = (skinR + pore) * neckWarm;
      let baseG = (skinG + pore * 0.94) * neckWarm;
      let baseB = (skinB + pore * 0.88) * neckWarm;

      // Soft cheek warmth on sides of face so 3/4 angles feel alive, never plastic
      const cheekSide = Math.exp(-Math.pow((Math.abs(nx) - 0.54) / 0.32, 2) - Math.pow((ny + 0.08) / 0.28, 2));
      baseR += cheekSide * (cfg.isMale ? 5 : 9);
      baseG -= cheekSide * (cfg.isMale ? 2 : 3);
      baseB -= cheekSide * (cfg.isMale ? 3 : 4);

      // Natural scalp hairline shadow right under hair shell edge so hair blends organically into forehead
      const scalpDark = (1 - scalpFade) * (cfg.isMale ? 0.42 : 0.30);
      const browHairAO =
        ny > 0.31 && ny < 0.52 && nz > 0.15
          ? smoothstep(0.31, 0.44, ny) * smoothstep(0.15, 0.45, nz) * (cfg.isMale ? 0.16 : 0.10)
          : 0;
      const headAo = Math.max(0.45, (1 - scalpDark) * (1 - browHairAO));
      baseR *= headAo;
      baseG *= headAo;
      baseB *= headAo;

      // Subtle jaw/sideburn stubble continuation on bearded males so face never terminates abruptly
      if (cfg.hasBeard && ny < -0.10 && ny > -0.82 && Math.abs(nx) < 0.86 && nz > -0.25) {
        const stubbleZone =
          smoothstep(-0.10, -0.32, ny) *
          (1 - smoothstep(-0.62, -0.82, ny)) *
          smoothstep(-0.25, 0.22, nz) *
          (1 - smoothstep(0.62, 0.86, Math.abs(nx)));
        const grain = rand() < 0.52 ? 1.0 : 0.35;
        const stubAmt = stubbleZone * 0.24 * grain;
        baseR *= 1 - stubAmt;
        baseG *= 1 - stubAmt * 1.02;
        baseB *= 1 - stubAmt * 1.05;
      }

      let outR = baseR;
      let outG = baseG;
      let outB = baseB;
      let rough = 0.82;
      let bumpVal = 128 + pore * 1.0;

      if (nz > 0.10) {
        // Accurate frontal projection aligned 1:1 with buildSculptedCraniumGeometry() landmarks:
        // eyes at nx=±0.33 -> pu=0.5±0.138, ny=+0.07 -> pv=0.41, lips ny=-0.47 -> pv=0.71, chin ny=-0.82 -> pv=0.91
        const pu = 0.5 + nx * 0.42;
        const pv = CANON_FACE.eyeY - (ny - 0.07) * 0.56;

        // Generous feathered blend covering full cheeks, jawline & chin (no pinched oval sticker!)
        const effBotEndY = Math.max(cfg.botEndY, 0.94);
        const frontFacing = smoothstep(0.10, 0.36, nz);
        const jawT = smoothstep(0.52, effBotEndY, pv);
        const crownT = smoothstep(0.28, cfg.topEndY, pv);
        const rx = (cfg.maxRx * 1.12 * (1 - jawT) + cfg.chinRx * 1.14 * jawT) * (1 - crownT * 0.06);
        const dx = Math.abs(pu - CANON_FACE.centerX);
        const topA = smoothstep(cfg.topEndY - 0.02, cfg.topEndY + 0.07, pv);
        const botA = 1 - smoothstep(effBotEndY - 0.08, effBotEndY + 0.02, pv);
        const sideA = 1 - smoothstep(rx * 0.82, rx, dx);
        const blend = clamp01(frontFacing * topA * botA * sideA);

        if (blend > 0.002 && pu > 0.01 && pu < 0.99 && pv > 0.01 && pv < 0.99) {
          const [sr, sg, sb, sl] = sampleBilinear(pu, pv);

          // High-pass unsharp mask so eyes, brows, lashes, nostrils & lips stay razor sharp in 3D
          const sx = Math.min(S - 3, Math.max(2, Math.round(pu * (S - 1))));
          const sy = Math.min(S - 3, Math.max(2, Math.round(pv * (S - 1))));
          const blur =
            (srcLum[(sy - 1) * S + sx] +
              srcLum[(sy + 1) * S + sx] +
              srcLum[sy * S + (sx - 1)] +
              srcLum[sy * S + (sx + 1)] +
              srcLum[(sy - 2) * S + sx] +
              srcLum[(sy + 2) * S + sx] +
              srcLum[sy * S + Math.max(0, sx - 2)] +
              srcLum[sy * S + Math.min(S - 1, sx + 2)]) *
            0.125;
          const hp = srcLum[sy * S + sx] - blur;
          const sharpen = hp * 0.85;

          // Calibrate photo exposure & local contrast for bright sunny daylight (keeps dark eyes/brows/lips rich!)
          const mid = skinGray;
          const contrast = 1.24;
          let nr = (sr + sharpen - mid) * contrast + mid * daylightGain;
          let ng = (sg + sharpen - mid) * contrast + mid * daylightGain;
          let nb = (sb + sharpen - mid) * contrast + mid * daylightGain;

          // Protect crisp dark pupils, lashes, eyebrows, nostrils & lip crease from washing out
          if (sl < skinGray * 0.76) {
            const darkDeep = (1 - sl / (skinGray * 0.76)) * 0.22;
            nr *= 1 - darkDeep;
            ng *= 1 - darkDeep;
            nb *= 1 - darkDeep;
          }

          // Subtle daylight AO around hairline, lower jaw edge & temple rim for 3D sculpted volume
          const featureAo = Math.max(0.55, 1 - browHairAO * 0.9 - underJawShade * 0.16);
          nr *= featureAo;
          ng *= featureAo;
          nb *= featureAo;

          // Keep highlights soft (never glowing chalky forehead!)
          const nLum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
          if (nLum > 192) {
            const comp = 0.28 * clamp01((nLum - 192) / 63);
            nr -= (nr - 186) * comp;
            ng -= (ng - 170) * comp;
            nb -= (nb - 156) * comp;
          }

          // Lightly harmonize ONLY the outermost feather border (never wash out interior face features!)
          const isFeature =
            (cfg.hasBeard && pv > 0.58 && sl < skinGray * 0.76) ||
            (Math.abs(pv - CANON_FACE.eyeY) < 0.08 && Math.abs(pu - CANON_FACE.centerX) > 0.04) ||
            (pv > 0.28 && pv < 0.39) ||
            (pv > 0.52 && pv < 0.78 && Math.abs(pu - CANON_FACE.centerX) < 0.14);
          const colorMatch = isFeature ? 0.0 : (1 - smoothstep(0.18, 0.72, blend)) * 0.26;
          nr = nr + (baseR - nr) * colorMatch;
          ng = ng + (baseG - ng) * colorMatch;
          nb = nb + (baseB - nb) * colorMatch;

          outR = baseR + (nr - baseR) * blend;
          outG = baseG + (ng - baseG) * blend;
          outB = baseB + (nb - baseB) * blend;

          bumpVal = bumpVal * (1 - blend) + (128 + hp * 1.1) * blend;

          // True physical matte human skin roughness (zero plastic glare!)
          let fRough = 0.84;
          const tZone =
            Math.exp(-Math.pow((pu - 0.5) / 0.08, 2)) *
            Math.exp(-Math.pow((pv - 0.44) / 0.20, 2));
          fRough -= tZone * 0.10;
          const eL = Math.exp(
            -Math.pow((pu - (CANON_FACE.centerX - CANON_FACE.eyeHalfX)) / 0.036, 2) -
              Math.pow((pv - CANON_FACE.eyeY) / 0.016, 2)
          );
          const eR = Math.exp(
            -Math.pow((pu - (CANON_FACE.centerX + CANON_FACE.eyeHalfX)) / 0.036, 2) -
              Math.pow((pv - CANON_FACE.eyeY) / 0.016, 2)
          );
          const eyeMask = clamp01(eL + eR);
          fRough = fRough * (1 - eyeMask) + 0.26 * eyeMask;
          const lipMask = Math.exp(
            -Math.pow((pu - 0.5) / 0.075, 2) - Math.pow((pv - CANON_FACE.mouthY) / 0.026, 2)
          );
          fRough = fRough * (1 - lipMask) + 0.52 * lipMask;
          if (cfg.hasBeard && pv > 0.58 && sl < skinGray * 0.72) {
            fRough = Math.max(fRough, 0.90);
          } else if (pv > 0.30 && pv < 0.39 && sl < skinGray * 0.66) {
            fRough = Math.max(fRough, 0.88);
          }
          rough = rough * (1 - blend) + fRough * blend;
        }
      }

      const o = (y * S + x) * 4;
      outPx[o] = Math.min(255, Math.max(0, Math.round(outR)));
      outPx[o + 1] = Math.min(255, Math.max(0, Math.round(outG)));
      outPx[o + 2] = Math.min(255, Math.max(0, Math.round(outB)));
      outPx[o + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(bumpVal)));
      bpx[o] = bv;
      bpx[o + 1] = bv;
      bpx[o + 2] = bv;
      bpx[o + 3] = 255;

      const rv = Math.min(255, Math.max(40, Math.round(rough * 255)));
      rpx[o] = rv;
      rpx[o + 1] = rv;
      rpx[o + 2] = rv;
      rpx[o + 3] = 255;
    }
  }

  aCtx.putImageData(outImg, 0, 0);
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
    rCtx.fillStyle = '#bdbdbd';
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
