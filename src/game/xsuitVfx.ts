import * as THREE from 'three';

export interface XSuitPaletteSpec {
  primary: number;
  secondary: number;
  trim: number;
  glow: number;
  glowAlt: number;
  cloth: number;
  spirit: 'stag' | 'falcon' | 'blades' | 'trident' | 'ravens' | 'flames' | 'prisms';
  crown: 'antler' | 'nemes' | 'horned' | 'trident' | 'raven' | 'dragon' | 'jester';
  hairColor?: number;
  hairEmissive?: number;
  skinTone?: number;
  maskColor?: number;
}

export const XSUIT_PALETTES: Record<string, XSuitPaletteSpec> = {
  xsuit_pharaoh: {
    primary: 0xd4a442,
    secondary: 0x162d66,
    trim: 0xe6b94c,
    glow: 0xf5bc3e,
    glowAlt: 0x2ec4ff,
    cloth: 0xe8e2d5,
    spirit: 'falcon',
    crown: 'nemes',
    maskColor: 0xf4f0e8,
  },
  xsuit_verdant: {
    primary: 0xf2f0e8,
    secondary: 0x2b7a4b,
    trim: 0xd4b058,
    glow: 0x9bff4d,
    glowAlt: 0x36e68a,
    cloth: 0xeaf6ef,
    spirit: 'stag',
    crown: 'antler',
    hairColor: 0x0f5c44,
    hairEmissive: 0x042f22,
    skinTone: 0xf3cbb1,
  },
  xsuit_twilight: {
    primary: 0x1b2133,
    secondary: 0x2b4d96,
    trim: 0xe2b659,
    glow: 0x5aaeff,
    glowAlt: 0xff526d,
    cloth: 0x161d30,
    spirit: 'blades',
    crown: 'horned',
    maskColor: 0x121826,
  },
  xsuit_blood_raven: {
    primary: 0x1f1920,
    secondary: 0x7d1024,
    trim: 0xc99c4a,
    glow: 0xff304f,
    glowAlt: 0xff7b54,
    cloth: 0x2b0c14,
    spirit: 'ravens',
    crown: 'raven',
    maskColor: 0x18141a,
  },
  xsuit_glacier_poseidon: {
    primary: 0x1c456e,
    secondary: 0x6dd5fa,
    trim: 0xd8f0ff,
    glow: 0x69e2ff,
    glowAlt: 0xb8f3ff,
    cloth: 0x153454,
    spirit: 'trident',
    crown: 'trident',
    maskColor: 0xcceeff,
  },
  xsuit_shimla_ignis: {
    primary: 0x2c1b18,
    secondary: 0xb52b14,
    trim: 0xf0a830,
    glow: 0xff6e24,
    glowAlt: 0xffd152,
    cloth: 0x3b120c,
    spirit: 'flames',
    crown: 'dragon',
    maskColor: 0x241410,
  },
  xsuit_arcane_jester: {
    primary: 0x2a1b47,
    secondary: 0x9b2ec7,
    trim: 0xf2c94c,
    glow: 0xd966ff,
    glowAlt: 0x4de8ff,
    cloth: 0x201238,
    spirit: 'prisms',
    crown: 'jester',
    maskColor: 0xf2edf7,
  },
};

export function getXSuitPalette(xsuitId: string): XSuitPaletteSpec {
  if (XSUIT_PALETTES[xsuitId]) return XSUIT_PALETTES[xsuitId];
  const low = xsuitId.toLowerCase();
  if (low.includes('verdant') || low.includes('sylvan') || low.includes('druvaen')) return XSUIT_PALETTES.xsuit_verdant;
  if (low.includes('pharaoh') || low.includes('golden') || low.includes('solar')) return XSUIT_PALETTES.xsuit_pharaoh;
  if (low.includes('twilight') || low.includes('sovereign') || low.includes('celestial')) return XSUIT_PALETTES.xsuit_twilight;
  if (low.includes('raven') || low.includes('blood')) return XSUIT_PALETTES.xsuit_blood_raven;
  if (low.includes('poseidon') || low.includes('glacier') || low.includes('frost')) return XSUIT_PALETTES.xsuit_glacier_poseidon;
  if (low.includes('ignis') || low.includes('flame') || low.includes('fire')) return XSUIT_PALETTES.xsuit_shimla_ignis;
  if (low.includes('jester') || low.includes('arcane')) return XSUIT_PALETTES.xsuit_arcane_jester;
  return XSUIT_PALETTES.xsuit_pharaoh;
}

export interface XSuitBodyArmorRig {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export type XSuitVfxBurstKind = 'pose' | 'spawn' | 'elim' | 'arrival';

export interface XSuitStageVfxRig {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  triggerBurst: (kind?: XSuitVfxBurstKind) => void;
  dispose: () => void;
}

function disposeGroupResources(root: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((obj) => {
    const anyObj = obj as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (anyObj.geometry && !seenGeo.has(anyObj.geometry)) {
      seenGeo.add(anyObj.geometry);
      anyObj.geometry.dispose();
    }
    const mats = Array.isArray(anyObj.material) ? anyObj.material : anyObj.material ? [anyObj.material] : [];
    for (const m of mats) {
      if (m && !seenMat.has(m)) {
        seenMat.add(m);
        const texKeys = ['map', 'alphaMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap', 'bumpMap'] as const;
        const rec = m as unknown as Record<string, unknown>;
        for (const k of texKeys) {
          const t = rec[k];
          if (t instanceof THREE.Texture && !t.userData?.shared) {
            t.dispose();
          }
        }
        if (m instanceof THREE.ShaderMaterial && m.uniforms) {
          for (const u of Object.values(m.uniforms)) {
            if (u?.value instanceof THREE.Texture && !u.value.userData?.shared) {
              u.value.dispose();
            }
          }
        }
        m.dispose();
      }
    }
  });
}

let cachedSparkTex: THREE.CanvasTexture | null = null;
function getSoftSparkTexture(): THREE.CanvasTexture {
  if (cachedSparkTex) return cachedSparkTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.userData.shared = true;
  cachedSparkTex = tex;
  return tex;
}

let cachedGoldArmorMaps: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
function getOrnateGoldArmorMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedGoldArmorMaps) return cachedGoldArmorMaps;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  if (ctx && bctx) {
    // Rich brushed antique gold-bronze gradient (neutral bright base so material color tints accurately)
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0.0, '#d8c59e');
    g.addColorStop(0.35, '#fff3d6');
    g.addColorStop(0.68, '#b89f6e');
    g.addColorStop(1.0, '#e8d7b2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Fine directional brushed metal streaks
    for (let y = 0; y < 256; y += 2) {
      const a = y % 4 === 0 ? 0.08 : 0.05;
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${a})` : `rgba(28,18,4,${a})`;
      ctx.fillRect(0, y, 256, 1);
      bctx.fillStyle = y % 4 === 0 ? 'rgba(200,200,200,0.18)' : 'rgba(60,60,60,0.18)';
      bctx.fillRect(0, y, 256, 1);
    }
    // Etched geometric Egyptian/celestial filigree borders & chevrons
    ctx.strokeStyle = 'rgba(28,18,4,0.58)';
    ctx.lineWidth = 3;
    bctx.strokeStyle = '#181818';
    bctx.lineWidth = 3;
    for (const r of [10, 22]) {
      ctx.strokeRect(r, r, 256 - r * 2, 256 - r * 2);
      bctx.strokeRect(r, r, 256 - r * 2, 256 - r * 2);
    }
    for (let y = 44; y <= 212; y += 42) {
      ctx.beginPath();
      bctx.beginPath();
      for (let x = 24; x <= 232; x += 26) {
        const yy = (Math.floor((x - 24) / 26) % 2 === 0) ? y - 12 : y + 12;
        if (x === 24) {
          ctx.moveTo(x, yy);
          bctx.moveTo(x, yy);
        } else {
          ctx.lineTo(x, yy);
          bctx.lineTo(x, yy);
        }
      }
      ctx.stroke();
      bctx.stroke();
    }
    // Embossed bright bevel highlights beside filigree
    ctx.strokeStyle = 'rgba(255,248,225,0.42)';
    ctx.lineWidth = 1.5;
    bctx.strokeStyle = '#e8e8e8';
    bctx.lineWidth = 1.5;
    ctx.strokeRect(14, 14, 228, 228);
    bctx.strokeRect(14, 14, 228, 228);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.userData.shared = true;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.userData.shared = true;
  cachedGoldArmorMaps = { map, bumpMap };
  return cachedGoldArmorMaps;
}

let cachedNemesStripeTex: THREE.CanvasTexture | null = null;
function getNemesStripeTexture(): THREE.CanvasTexture {
  if (cachedNemesStripeTex) return cachedNemesStripeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f2357';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 42) {
      const g = ctx.createLinearGradient(0, y, 0, y + 18);
      g.addColorStop(0, '#a8781d');
      g.addColorStop(0.5, '#f6cf68');
      g.addColorStop(1, '#946716');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 256, 18);
      ctx.fillStyle = '#07112e';
      ctx.fillRect(0, y + 18, 256, 4);
      ctx.fillStyle = '#1b3b8a';
      ctx.fillRect(0, y + 26, 256, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.4, 1.65);
  tex.userData.shared = true;
  cachedNemesStripeTex = tex;
  return tex;
}

let cachedVerdantBodiceTex: THREE.CanvasTexture | null = null;
function getVerdantBodiceTexture(): THREE.CanvasTexture {
  if (cachedVerdantBodiceTex) return cachedVerdantBodiceTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Pearlescent ivory-cream satin corset base
    const base = ctx.createLinearGradient(0, 0, 0, 512);
    base.addColorStop(0, '#f7f3e8');
    base.addColorStop(0.5, '#ede5d2');
    base.addColorStop(1, '#d8cfb8');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Sculpted emerald botanical side waist panels
    for (const dir of [-1, 1]) {
      const sideGrad = ctx.createLinearGradient(256 + dir * 60, 0, 256 + dir * 240, 0);
      sideGrad.addColorStop(0, '#145338');
      sideGrad.addColorStop(0.5, '#0d3b27');
      sideGrad.addColorStop(1, '#08261a');
      ctx.fillStyle = sideGrad;
      ctx.beginPath();
      ctx.moveTo(256 + dir * 256, 40);
      ctx.lineTo(256 + dir * 135, 95);
      ctx.quadraticCurveTo(256 + dir * 72, 265, 256 + dir * 108, 460);
      ctx.lineTo(256 + dir * 256, 512);
      ctx.closePath();
      ctx.fill();

      // Delicate gold filigree vine ribs & leaf motifs
      ctx.strokeStyle = '#d9b24c';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(256 + dir * 135, 95);
      ctx.quadraticCurveTo(256 + dir * 72, 265, 256 + dir * 108, 460);
      ctx.stroke();

      ctx.strokeStyle = '#f0cf73';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        const y = 140 + i * 74;
        ctx.beginPath();
        ctx.ellipse(256 + dir * (158 - i * 8), y, 22, 8, dir * 0.48, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Center corset boning lines
      ctx.strokeStyle = 'rgba(184, 144, 52, 0.58)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(256 + dir * 48, 72);
      ctx.lineTo(256 + dir * 32, 430);
      ctx.stroke();
    }

    // Gold-braided waist sash
    const beltGrad = ctx.createLinearGradient(0, 412, 0, 468);
    beltGrad.addColorStop(0, '#a98025');
    beltGrad.addColorStop(0.5, '#f6d87a');
    beltGrad.addColorStop(1, '#8d6718');
    ctx.fillStyle = beltGrad;
    ctx.fillRect(0, 418, 512, 44);
    ctx.strokeStyle = '#0f4c31';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 424, 512, 32);

    // Sweetheart gold neckline trim & emerald teardrop sternum jewel
    ctx.strokeStyle = '#e5be56';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(28, 86);
    ctx.quadraticCurveTo(150, 18, 256, 118);
    ctx.quadraticCurveTo(362, 18, 484, 86);
    ctx.stroke();

    const gemGrad = ctx.createRadialGradient(252, 160, 4, 256, 170, 32);
    gemGrad.addColorStop(0, '#86efac');
    gemGrad.addColorStop(0.45, '#10b981');
    gemGrad.addColorStop(1, '#064e3b');
    ctx.fillStyle = gemGrad;
    ctx.beginPath();
    ctx.moveTo(256, 128);
    ctx.quadraticCurveTo(286, 172, 256, 206);
    ctx.quadraticCurveTo(226, 172, 256, 128);
    ctx.fill();
    ctx.strokeStyle = '#f6d87a';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedVerdantBodiceTex = tex;
  return tex;
}

let cachedVerdantSkirtTex: THREE.CanvasTexture | null = null;
function getVerdantSkirtTexture(): THREE.CanvasTexture {
  if (cachedVerdantSkirtTex) return cachedVerdantSkirtTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#f4efe2');
    grad.addColorStop(0.28, '#d9eadb');
    grad.addColorStop(0.68, '#19754c');
    grad.addColorStop(1, '#093422');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Soft vertical silk pleats
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(4, 24, 15, 0.14)';
      ctx.fillRect(x, 0, 7, 512);
    }

    // Gold-leaf embroidered hem & side border
    ctx.strokeStyle = '#e5be56';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 6, 240, 492);
    ctx.fillStyle = '#f3d272';
    ctx.fillRect(8, 466, 240, 10);
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 2.5;
    for (let x = 28; x <= 228; x += 40) {
      ctx.beginPath();
      ctx.ellipse(x, 444, 12, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedVerdantSkirtTex = tex;
  return tex;
}

let cachedPharaohCuirassTex: THREE.CanvasTexture | null = null;
function getPharaohCuirassTexture(): THREE.CanvasTexture {
  if (cachedPharaohCuirassTex) return cachedPharaohCuirassTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Rich satin obsidian-slate undersuit with subtle woven rib shading
    const base = ctx.createLinearGradient(0, 0, 0, 512);
    base.addColorStop(0, '#222c42');
    base.addColorStop(0.5, '#192133');
    base.addColorStop(1, '#141a28');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle quilted vertical armor seam lines on flanks
    ctx.strokeStyle = 'rgba(218,176,78,0.18)';
    ctx.lineWidth = 2;
    for (let x = 24; x < 512; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    // Layered golden-and-lapis Egyptian Usekh pectoral plate across upper chest (V-shaped)
    const goldGrad = ctx.createLinearGradient(256, 40, 256, 310);
    goldGrad.addColorStop(0, '#f7d572');
    goldGrad.addColorStop(0.45, '#d9a63a');
    goldGrad.addColorStop(0.85, '#9f711c');
    goldGrad.addColorStop(1, '#e5b84b');

    for (const s of [-1, 1]) {
      // Dark lapis winged backing under upper pectoral
      ctx.fillStyle = '#14295e';
      ctx.beginPath();
      ctx.moveTo(256, 54);
      ctx.lineTo(256 + s * 222, 24);
      ctx.lineTo(256 + s * 204, 186);
      ctx.lineTo(256 + s * 112, 286);
      ctx.lineTo(256, 252);
      ctx.closePath();
      ctx.fill();

      // Main sculpted ivory & brushed-gold pectoral wing plate
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.moveTo(256 + s * 10, 74);
      ctx.lineTo(256 + s * 196, 42);
      ctx.lineTo(256 + s * 184, 162);
      ctx.lineTo(256 + s * 106, 258);
      ctx.lineTo(256 + s * 14, 224);
      ctx.closePath();
      ctx.fill();

      // Crisp ivory porcelain collar inlay stripe (matches BGMI Pharaoh Image 2!)
      ctx.fillStyle = '#f2ece0';
      ctx.beginPath();
      ctx.moveTo(256 + s * 18, 86);
      ctx.lineTo(256 + s * 172, 60);
      ctx.lineTo(256 + s * 158, 92);
      ctx.lineTo(256 + s * 22, 114);
      ctx.closePath();
      ctx.fill();

      // Radiating etched lapis sun-feather ribs across each pectoral
      for (let f = 0; f < 5; f++) {
        const t = f / 4;
        ctx.strokeStyle = '#0e1f4d';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(256 + s * (28 + t * 24), 132 + t * 24);
        ctx.lineTo(256 + s * (174 - t * 18), 108 + t * 34);
        ctx.stroke();

        ctx.strokeStyle = '#fae08a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(256 + s * (28 + t * 24), 127 + t * 24);
        ctx.lineTo(256 + s * (174 - t * 18), 103 + t * 34);
        ctx.stroke();
      }

      // Bold gold outer bevel border around pectoral
      ctx.strokeStyle = '#f7d87c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(256 + s * 10, 74);
      ctx.lineTo(256 + s * 196, 42);
      ctx.lineTo(256 + s * 184, 162);
      ctx.lineTo(256 + s * 106, 258);
      ctx.lineTo(256 + s * 14, 224);
      ctx.closePath();
      ctx.stroke();

      // Segmented V-tapering gold & lapis abdominal armor chevrons
      for (let r = 0; r < 4; r++) {
        const y0 = 266 + r * 54;
        const w = 128 - r * 18;
        ctx.fillStyle = r % 2 === 0 ? '#162c63' : '#24304a';
        ctx.beginPath();
        ctx.moveTo(256 + s * 10, y0);
        ctx.lineTo(256 + s * w, y0 - 22);
        ctx.lineTo(256 + s * (w - 14), y0 + 18);
        ctx.lineTo(256 + s * 10, y0 + 36);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.moveTo(256 + s * 12, y0 + 3);
        ctx.lineTo(256 + s * (w - 12), y0 - 15);
        ctx.lineTo(256 + s * (w - 20), y0 + 2);
        ctx.lineTo(256 + s * 12, y0 + 19);
        ctx.closePath();
        ctx.fill();
      }

      // Side oblique gold piping
      ctx.strokeStyle = '#cfa038';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(256 + s * 190, 178);
      ctx.lineTo(256 + s * 142, 470);
      ctx.stroke();
    }

    // Central golden sternum spine strip + winged scarab medallion frame
    ctx.fillStyle = goldGrad;
    ctx.fillRect(244, 62, 24, 420);
    ctx.fillStyle = '#0f2252';
    ctx.fillRect(250, 62, 12, 420);

    // Ornate central diamond bezel
    ctx.fillStyle = '#f3cc65';
    ctx.beginPath();
    ctx.moveTo(256, 122);
    ctx.lineTo(294, 178);
    ctx.lineTo(256, 236);
    ctx.lineTo(218, 178);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0c1f4a';
    ctx.beginPath();
    ctx.moveTo(256, 136);
    ctx.lineTo(280, 178);
    ctx.lineTo(256, 222);
    ctx.lineTo(232, 178);
    ctx.closePath();
    ctx.fill();
    const gemGrad = ctx.createRadialGradient(256, 172, 2, 256, 178, 28);
    gemGrad.addColorStop(0, '#9ef0ff');
    gemGrad.addColorStop(0.5, '#0ea5e9');
    gemGrad.addColorStop(1, '#0c3b6e');
    ctx.fillStyle = gemGrad;
    ctx.beginPath();
    ctx.moveTo(256, 148);
    ctx.lineTo(271, 178);
    ctx.lineTo(256, 208);
    ctx.lineTo(241, 178);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedPharaohCuirassTex = tex;
  return tex;
}

let cachedPharaohMaskTex: THREE.CanvasTexture | null = null;
function getPharaohMaskTexture(): THREE.CanvasTexture {
  if (cachedPharaohMaskTex) return cachedPharaohMaskTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Matte sculpted ivory-porcelain base with cool porcelain ambient shading
    const bg = ctx.createRadialGradient(256, 245, 36, 256, 275, 275);
    bg.addColorStop(0.0, '#fcf9f3');
    bg.addColorStop(0.62, '#e8e2d6');
    bg.addColorStop(1.0, '#a39c90');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle dark lapis forehead diadem shadow & small gold brow chevron above eyes
    const browShadow = ctx.createLinearGradient(0, 120, 0, 215);
    browShadow.addColorStop(0, 'rgba(15,28,62,0.52)');
    browShadow.addColorStop(1, 'rgba(15,28,62,0)');
    ctx.fillStyle = browShadow;
    ctx.fillRect(0, 120, 512, 95);

    ctx.fillStyle = '#d9a83c';
    ctx.beginPath();
    ctx.moveTo(256, 172);
    ctx.lineTo(278, 198);
    ctx.lineTo(256, 224);
    ctx.lineTo(234, 198);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14306e';
    ctx.beginPath();
    ctx.moveTo(256, 182);
    ctx.lineTo(268, 198);
    ctx.lineTo(256, 214);
    ctx.lineTo(244, 198);
    ctx.closePath();
    ctx.fill();

    // Dark satin obsidian sculpted side-jaw / cheekbone contour framing the narrow mask
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#1a2338';
      ctx.beginPath();
      ctx.moveTo(256 + s * 256, 155);
      ctx.lineTo(256 + s * 158, 268);
      ctx.lineTo(256 + s * 118, 402);
      ctx.lineTo(256 + s * 66, 512);
      ctx.lineTo(256 + s * 256, 512);
      ctx.closePath();
      ctx.fill();

      // Burnished gold trim along sculpted cheek-plate seam
      ctx.strokeStyle = '#dfb042';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(256 + s * 192, 228);
      ctx.lineTo(256 + s * 150, 278);
      ctx.lineTo(256 + s * 112, 404);
      ctx.lineTo(256 + s * 62, 502);
      ctx.stroke();

      // Fierce winged royal-lapis & obsidian Egyptian kohl eye markings (lowered clearly beneath diadem!)
      ctx.fillStyle = '#0e1936';
      ctx.beginPath();
      ctx.moveTo(256 + s * 30, 262);
      ctx.lineTo(256 + s * 108, 236);
      ctx.lineTo(256 + s * 164, 218);
      ctx.lineTo(256 + s * 128, 258);
      ctx.lineTo(256 + s * 70, 272);
      ctx.closePath();
      ctx.fill();

      // Crisp cyan-azure eye slit
      ctx.fillStyle = '#38cfff';
      ctx.beginPath();
      ctx.moveTo(256 + s * 42, 260);
      ctx.lineTo(256 + s * 106, 242);
      ctx.lineTo(256 + s * 86, 262);
      ctx.closePath();
      ctx.fill();

      // Gold angled brow arch
      ctx.strokeStyle = '#dfb042';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(256 + s * 18, 236);
      ctx.lineTo(256 + s * 106, 210);
      ctx.lineTo(256 + s * 158, 220);
      ctx.stroke();
    }

    // Subtle sculpted nose-bridge gold filigree ridge & shadow
    ctx.fillStyle = 'rgba(72,62,48,0.22)';
    ctx.beginPath();
    ctx.moveTo(256, 230);
    ctx.lineTo(274, 338);
    ctx.lineTo(256, 354);
    ctx.lineTo(238, 338);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d4a43a';
    ctx.beginPath();
    ctx.moveTo(256, 220);
    ctx.lineTo(263, 256);
    ctx.lineTo(259, 334);
    ctx.lineTo(256, 346);
    ctx.lineTo(253, 334);
    ctx.lineTo(249, 256);
    ctx.closePath();
    ctx.fill();

    // Subtle stoic mouth seam line
    ctx.strokeStyle = 'rgba(40,36,32,0.48)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(226, 392);
    ctx.lineTo(256, 398);
    ctx.lineTo(286, 392);
    ctx.stroke();

    // Center dark lapis chin-plate accent
    ctx.fillStyle = '#142654';
    ctx.beginPath();
    ctx.moveTo(240, 438);
    ctx.lineTo(272, 438);
    ctx.lineTo(262, 502);
    ctx.lineTo(250, 502);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedPharaohMaskTex = tex;
  return tex;
}

function createRunicHaloTexture(primaryHex: string, secondaryHex: string, rings = 2): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;
    // Soft radial bloom
    const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 248);
    glow.addColorStop(0, 'rgba(255,255,255,0.0)');
    glow.addColorStop(0.62, `${primaryHex}22`);
    glow.addColorStop(0.84, `${primaryHex}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 248, 0, Math.PI * 2);
    ctx.fill();

    // Concentric ornate rings
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 198, 0, Math.PI * 2);
    ctx.stroke();

    if (rings >= 2) {
      ctx.strokeStyle = primaryHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 148, 0, Math.PI * 2);
      ctx.stroke();

      // Inscribed 8-point geometric star
      ctx.save();
      ctx.translate(cx, cy);
      for (let s = 0; s < 2; s++) {
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = s === 0 ? primaryHex : secondaryHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(-104, -104, 208, 208);
      }
      ctx.restore();
    }

    // Glyph ticks between outer rings
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : primaryHex;
      ctx.lineWidth = i % 3 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(0, -220);
      ctx.lineTo(0, i % 3 === 0 ? -198 : -208);
      ctx.stroke();
      if (i % 6 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -242);
        ctx.lineTo(8, -224);
        ctx.lineTo(0, -214);
        ctx.lineTo(-8, -224);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFresnelSpiritMaterial(colorA: number, colorB: number, opacity = 0.88): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uOpacity: { value: opacity },
      uBoost: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      uniform float uBoost;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
        float fresnel = pow(1.0 - ndv, 1.9);
        float core = pow(ndv, 1.4) * 0.42;
        float flow = 0.5 + 0.5 * sin(vLocalPos.y * 9.0 - uTime * 3.8 + vLocalPos.x * 5.0);
        vec3 col = mix(uColorB, uColorA, clamp(fresnel * 0.85 + flow * 0.35, 0.0, 1.0));
        col += vec3(0.42, 0.55, 0.32) * pow(fresnel, 3.0);
        float alpha = (fresnel * 0.92 + core * (0.65 + 0.35 * flow)) * uOpacity * uBoost;
        gl_FragColor = vec4(col * (1.15 * uBoost), clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

function createEnergyRibbonMaterial(colorA: number, colorB: number, speed = 1.6, phase = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uSpeed: { value: speed },
      uPhase: { value: phase },
      uBoost: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uSpeed;
      uniform float uPhase;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float streak1 = 0.55 + 0.45 * sin(vUv.x * 22.0 - uTime * uSpeed * 3.0 + uPhase);
        float streak2 = pow(max(0.0, sin(vUv.x * 10.0 - uTime * uSpeed * 4.5 + uPhase * 2.1)), 3.0);
        float core = 1.0 - abs(vUv.y - 0.5) * 1.4;
        vec3 col = mix(uColorB, uColorA, streak1) + vec3(0.55, 0.65, 0.5) * streak2;
        float alpha = edgeFade * clamp(core, 0.25, 1.0) * (0.48 + 0.52 * streak1 + 0.4 * streak2) * uBoost;
        gl_FragColor = vec4(col * 1.35 * uBoost, clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}

function makeWingBladeGeometry(length: number, width: number, curve: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(length * 0.42, width * 0.65 + curve * 0.25, length, curve);
  s.quadraticCurveTo(length * 0.68, -width * 0.15 + curve * 0.4, length * 0.18, -width * 0.35);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.008);
  return geo;
}

/**
 * Builds sculpted ornate 3D X-Suit armor, headdress/crown, flowing cape/tassets,
 * articulated wings, and floating runic halo designed to mount onto the operator's `upperBody`.
 * Local convention: +Z forward (chest/face), -Z back (cape/wings), +Y up (head center ~y=0.58-0.66).
 */
export function buildXSuitBodyArmor(
  xsuitId: string,
  level = 1,
  castShadow = true,
): XSuitBodyArmorRig {
  const pal = getXSuitPalette(xsuitId);
  const lv = Math.max(1, Math.min(5, Math.floor(level || 1)));
  const group = new THREE.Group();
  group.name = `xsuit_armor_${xsuitId}`;

  const goldMaps = getOrnateGoldArmorMaps();
  const useOrnateMaps = xsuitId !== 'xsuit_verdant';
  const metalTrimMat = new THREE.MeshStandardMaterial({
    color: pal.trim,
    map: useOrnateMaps ? goldMaps.map : null,
    bumpMap: useOrnateMaps ? goldMaps.bumpMap : null,
    bumpScale: 0.014,
    metalness: 0.72,
    roughness: 0.28,
    emissive: pal.trim,
    emissiveIntensity: 0.08 + lv * 0.012,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: pal.primary,
    map: useOrnateMaps ? goldMaps.map : null,
    bumpMap: useOrnateMaps ? goldMaps.bumpMap : null,
    bumpScale: 0.014,
    metalness: xsuitId === 'xsuit_verdant' ? 0.24 : 0.62,
    roughness: xsuitId === 'xsuit_verdant' ? 0.36 : 0.32,
    emissive: xsuitId === 'xsuit_pharaoh' ? 0x3b2708 : 0x000000,
    emissiveIntensity: xsuitId === 'xsuit_pharaoh' ? 0.14 : 0,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x222b3e,
    metalness: 0.46,
    roughness: 0.44,
  });
  const accentPlateMat = new THREE.MeshStandardMaterial({
    color: pal.secondary,
    metalness: 0.56,
    roughness: 0.32,
    emissive: xsuitId === 'xsuit_pharaoh' ? 0x0a1c4a : 0x000000,
    emissiveIntensity: xsuitId === 'xsuit_pharaoh' ? 0.18 : 0,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: pal.cloth,
    metalness: 0.14,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: pal.glow,
    emissiveIntensity: 1.35 + lv * 0.22,
    roughness: 0.15,
    metalness: 0.1,
  });
  const glowAltMat = new THREE.MeshStandardMaterial({
    color: xsuitId === 'xsuit_pharaoh' ? 0x38bdf8 : 0xffffff,
    emissive: pal.glowAlt,
    emissiveIntensity: xsuitId === 'xsuit_pharaoh' ? 0.88 : 1.35 + lv * 0.22,
    roughness: 0.16,
    metalness: 0.18,
  });

  // --- 1. Sculpted V-Taper Chest Cuirass & Glowing Core ---
  // Note: upperBody origin in characters.ts is at waist (y=0.91); chest center ~y=0.38, shoulders ~y=0.525, head center ~y=0.824.
  const cuirass = new THREE.Group();
  cuirass.position.set(0, 0.36, 0);
  group.add(cuirass);

  if (xsuitId !== 'xsuit_verdant') {
    // Sleek satin obsidian athletic under-cuirass & tapered V-waist
    const underTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.172, 0.122, 0.56, 18),
      obsidianMat,
    );
    underTorso.scale.set(1.06, 1.0, 0.78);
    underTorso.position.set(0, -0.02, 0.004);
    underTorso.castShadow = castShadow;
    cuirass.add(underTorso);

    if (xsuitId === 'xsuit_pharaoh') {
      // Snug curved V-taper painted Pharaoh cuirass shell (theta=0 faces +Z -> u=0.5 front center!)
      const cuirassMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getPharaohCuirassTexture(),
        bumpMap: goldMaps.bumpMap,
        bumpScale: 0.008,
        metalness: 0.54,
        roughness: 0.34,
        emissive: 0x3b2708,
        emissiveIntensity: 0.12,
      });
      const frontShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.194, 0.138, 0.52, 24, 1, true, -Math.PI * 0.48, Math.PI * 0.96),
        cuirassMat,
      );
      frontShell.scale.set(1.09, 1.0, 0.9);
      frontShell.position.set(0, -0.015, 0.014);
      frontShell.castShadow = castShadow;
      cuirass.add(frontShell);

      // Subtle sculpted raised collarbone shoulder-strap ridges framing the Usekh pectorals
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.026, 0.16, 8),
          metalTrimMat,
        );
        strap.scale.set(1.3, 1.0, 0.52);
        strap.position.set(side * 0.118, 0.215, 0.048);
        strap.rotation.set(0.32, 0, -side * 0.72);
        cuirass.add(strap);
      }
    } else {
      // Curved metallic armor chest shell for other armored X-Suits
      const frontShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.129, 0.5, 22, 1, true, -Math.PI * 0.46, Math.PI * 0.92),
        plateMat,
      );
      frontShell.scale.set(1.06, 1.0, 0.8);
      frontShell.position.set(0, -0.01, 0.005);
      frontShell.castShadow = castShadow;
      cuirass.add(frontShell);

      for (const side of [-1, 1]) {
        const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.014), accentPlateMat);
        inlay.position.set(side * 0.088, 0.132, 0.126);
        inlay.rotation.set(0, -side * 0.34, side * 0.24);
        cuirass.add(inlay);
      }
    }
  } else {
    const bodiceMat = new THREE.MeshStandardMaterial({
      color: 0xefeae0,
      map: getVerdantBodiceTexture(),
      roughness: 0.44,
      metalness: 0.18,
      emissive: 0x064e3b,
      emissiveIntensity: 0.03,
    });
    const innerBodice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.156, 0.126, 0.48, 18),
      plateMat,
    );
    innerBodice.scale.set(1.01, 1, 0.76);
    innerBodice.position.set(0, -0.055, 0.004);
    cuirass.add(innerBodice);

    const chestGeo = new THREE.CylinderGeometry(0.168, 0.128, 0.5, 22, 1, true, -Math.PI * 0.58, Math.PI * 1.16);
    const chestPlate = new THREE.Mesh(chestGeo, bodiceMat);
    chestPlate.scale.set(1.03, 1, 0.78);
    chestPlate.position.set(0, -0.045, 0.012);
    chestPlate.castShadow = castShadow;
    cuirass.add(chestPlate);

    // Sculpted gold-leaf sweetheart neckline trim
    for (const side of [-1, 1]) {
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(0.068, 0.0075, 6, 14, Math.PI * 0.76),
        metalTrimMat
      );
      trim.position.set(side * 0.056, 0.135, 0.118);
      trim.rotation.set(0.24, -side * 0.36, side * 0.32);
      cuirass.add(trim);
    }
  }

  // Broad collar / gorget for armored X-Suits; delicate gold collarbone pendant for Verdant Sylvan
  if (xsuitId !== 'xsuit_verdant') {
    const collarTorus = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.019, 8, 24), metalTrimMat);
    collarTorus.scale.set(1.16, 1.0, 0.92);
    collarTorus.rotation.x = Math.PI * 0.54;
    collarTorus.position.set(0, 0.242, 0.018);
    cuirass.add(collarTorus);
    const collarInner = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.012, 6, 22), accentPlateMat);
    collarInner.scale.set(1.14, 0.98, 0.9);
    collarInner.rotation.x = Math.PI * 0.52;
    collarInner.position.set(0, 0.254, 0.016);
    cuirass.add(collarInner);
  } else {
    const choker = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0052, 6, 20), metalTrimMat);
    choker.scale.set(1.06, 1.0, 0.94);
    choker.rotation.x = Math.PI * 0.54;
    choker.position.set(0, 0.278, 0.008);
    cuirass.add(choker);
    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), glowAltMat);
    pendant.scale.set(0.75, 1.35, 0.55);
    pendant.position.set(0, 0.252, 0.072);
    cuirass.add(pendant);
  }

  // Sculpted dark obsidian/gold neck-guard under mask
  if (xsuitId !== 'xsuit_verdant') {
    const neckGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.09, 0.125, 14), obsidianMat);
    neckGuard.position.set(0, 0.305, 0.006);
    cuirass.add(neckGuard);
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.009, 6, 18), metalTrimMat);
    neckRing.rotation.x = Math.PI * 0.5;
    neckRing.position.set(0, 0.292, 0.008);
    cuirass.add(neckRing);
  }

  // Chest scarab / reactor core medallion flush against sternum
  const reactorFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), metalTrimMat);
  reactorFrame.scale.set(0.92, 1.32, 0.34);
  reactorFrame.position.set(0, 0.095, 0.16);
  cuirass.add(reactorFrame);

  const reactorCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.022, 0),
    xsuitId === 'xsuit_pharaoh' ? glowAltMat : glowMat,
  );
  reactorCore.scale.set(0.86, 1.22, 0.4);
  reactorCore.position.set(0, 0.095, 0.167);
  cuirass.add(reactorCore);

  // Back spine armor crest
  const backCrest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.048), xsuitId === 'xsuit_verdant' ? plateMat : obsidianMat);
  backCrest.position.set(0, 0.06, -0.132);
  cuirass.add(backCrest);
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.28, 0.022), metalTrimMat);
  backTrim.position.set(0, 0.07, -0.154);
  cuirass.add(backTrim);
  const backGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), glowAltMat);
  backGem.scale.set(0.85, 1.45, 0.5);
  backGem.position.set(0, 0.12, -0.168);
  cuirass.add(backGem);

  // Ornate V-shaped winged royal belt & buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.144, 0.068, 16), metalTrimMat);
  belt.scale.set(1.08, 1, 0.8);
  belt.position.set(0, -0.295, 0.0);
  cuirass.add(belt);
  const beltInset = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.146, 0.028, 16), accentPlateMat);
  beltInset.scale.set(1.08, 1, 0.81);
  beltInset.position.set(0, -0.295, 0.0);
  cuirass.add(beltInset);
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), glowMat);
  buckle.scale.set(1.02, 1.28, 0.45);
  buckle.position.set(0, -0.295, 0.122);
  cuirass.add(buckle);

  // --- 2. Sculpted Layered Pauldrons ---
  const pauldronScale = 0.88 + lv * 0.055;
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.215, 0.545, 0.004);
    pGroup.scale.setScalar(pauldronScale);
    group.add(pGroup);

    if (xsuitId === 'xsuit_verdant' && side === -1) {
      // Verdant Sylvan: delicate golden vine strap on right shoulder (screen left) + soft white feathered mantle on left shoulder
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.009, 6, 16, Math.PI), metalTrimMat);
      strap.rotation.z = Math.PI * 0.1;
      strap.position.set(0.02, 0.005, 0);
      pGroup.add(strap);
      const leaf = new THREE.Mesh(makeWingBladeGeometry(0.105, 0.038, 0.025), metalTrimMat);
      leaf.rotation.y = Math.PI * 0.5;
      leaf.rotation.z = 0.28;
      pGroup.add(leaf);
    } else if (xsuitId === 'xsuit_verdant' && side === 1) {
      // Layered soft ivory feathered left shoulder mantle
      const featherMat = new THREE.MeshStandardMaterial({
        color: 0xf2efe8,
        roughness: 0.44,
        metalness: 0.06,
        emissive: 0x0f3d2e,
        emissiveIntensity: 0.05,
      });
      for (let f = 0; f < 6; f++) {
        const blade = new THREE.Mesh(
          makeWingBladeGeometry(0.24 + (f % 2) * 0.06, 0.085, -0.06 - f * 0.02),
          f % 3 === 0 ? clothMat : featherMat,
        );
        blade.position.set(-0.02, 0.03 - f * 0.022, -0.04 + (f - 2.5) * 0.028);
        blade.rotation.z = -0.35 - f * 0.16;
        blade.rotation.y = (f - 2.5) * 0.22;
        blade.castShadow = castShadow;
        pGroup.add(blade);
      }
      const twig = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.14, 5), metalTrimMat);
      twig.position.set(0.02, 0.08, -0.01);
      twig.rotation.z = -0.5;
      pGroup.add(twig);
    } else {
      // Hug-fitted layered beveled winged pauldrons capping the deltoid cleanly (matches Image 2!)
      const baseCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.102, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
        obsidianMat,
      );
      baseCap.scale.set(1.28, 0.72, 1.02);
      baseCap.rotation.set(0, 0, -side * 0.32);
      baseCap.position.set(side * 0.01, -0.005, 0);
      baseCap.castShadow = castShadow;
      pGroup.add(baseCap);

      const capTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.102, 0.01, 6, 20),
        metalTrimMat,
      );
      capTrim.scale.set(1.24, 1.0, 0.7);
      capTrim.rotation.set(Math.PI * 0.5, side * 0.32, 0);
      capTrim.position.set(side * 0.012, -0.012, 0);
      pGroup.add(capTrim);

      // 3 overlapping wider arched armor lames sweeping gently over the shoulder
      const lameSpecs: Array<[number, number, number, number, number, THREE.Material]> = [
        [0.195, 0.088, 0.02, 0.036, 0.008, metalTrimMat],
        [0.188, 0.082, -0.015, 0.012, 0.014, accentPlateMat],
        [0.165, 0.072, -0.045, -0.018, 0.01, xsuitId === 'xsuit_pharaoh' ? clothMat : plateMat],
      ];
      lameSpecs.forEach(([len, wid, curve, py, pz, mat], idx) => {
        const lame = new THREE.Mesh(makeWingBladeGeometry(len, wid, curve), mat);
        lame.scale.x = side;
        lame.position.set(-side * 0.025, py, pz);
        lame.rotation.set(0.14 - idx * 0.08, -side * (0.2 + idx * 0.06), -side * (0.18 + idx * 0.14));
        lame.castShadow = castShadow;
        pGroup.add(lame);
      });

      // Subtle curved golden rim-bezel & recessed cyan sapphire stud
      const inlayBezel = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), metalTrimMat);
      inlayBezel.scale.set(1.0, 1.15, 0.45);
      inlayBezel.position.set(side * 0.062, 0.018, 0.082);
      pGroup.add(inlayBezel);

      const inlay = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), glowAltMat);
      inlay.scale.set(0.95, 1.1, 0.5);
      inlay.position.set(side * 0.062, 0.018, 0.088);
      pGroup.add(inlay);

      if (lv >= 3) {
        const tier2 = new THREE.Mesh(makeWingBladeGeometry(0.22, 0.044, 0.135), metalTrimMat);
        tier2.scale.x = side;
        tier2.position.set(side * 0.01, 0.09, -0.035);
        pGroup.add(tier2);
      }
    }
  }

  // --- 3. Flowing Royal Waist Tassets & Cape ---
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.555, -0.135);
  group.add(capePivot);

  const capeLen = xsuitId === 'xsuit_verdant' ? 0.55 : 0.88 + lv * 0.08;
  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.22, 0);
  capeShape.lineTo(0.22, 0);
  capeShape.quadraticCurveTo(0.36 + lv * 0.03, -capeLen * 0.55, 0.28 + lv * 0.04, -capeLen);
  capeShape.lineTo(0, -capeLen * 0.90);
  capeShape.lineTo(-(0.28 + lv * 0.04), -capeLen);
  capeShape.quadraticCurveTo(-(0.36 + lv * 0.03), -capeLen * 0.55, -0.22, 0);
  const capeGeo = new THREE.ShapeGeometry(capeShape, 8);
  if (xsuitId !== 'xsuit_verdant') {
    const capeMesh = new THREE.Mesh(capeGeo, clothMat);
    capeMesh.rotation.x = 0.18;
    capeMesh.castShadow = castShadow;
    capePivot.add(capeMesh);

    const capeTrim = new THREE.Mesh(
      new THREE.PlaneGeometry(0.05, capeLen * 0.9),
      metalTrimMat,
    );
    capeTrim.position.set(0, -capeLen * 0.45, -0.015);
    capeTrim.rotation.x = 0.18;
    capePivot.add(capeTrim);

    // Side sapphire/gold cape ribbons (like Pharaoh in Image 1 & 2)
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.085, capeLen * 0.96), accentPlateMat);
      strip.material = accentPlateMat.clone();
      strip.material.side = THREE.DoubleSide;
      strip.position.set(side * 0.24, -capeLen * 0.48, 0.02);
      strip.rotation.y = side * 0.35;
      strip.rotation.z = side * 0.14;
      strip.rotation.x = 0.14;
      capePivot.add(strip);
    }
  } else {
    capeGeo.dispose();
  }

  // Front ceremonial loincloth / silk skirt panels
  let kiltMat: THREE.MeshStandardMaterial = clothMat;
  if (xsuitId === 'xsuit_pharaoh') {
    const kc = document.createElement('canvas');
    kc.width = 128;
    kc.height = 192;
    const kctx = kc.getContext('2d');
    if (kctx) {
      kctx.fillStyle = '#ebe5d8';
      kctx.fillRect(0, 0, 128, 192);
      kctx.strokeStyle = '#9c7220';
      kctx.lineWidth = 4;
      for (let i = -128; i < 256; i += 32) {
        kctx.beginPath();
        kctx.moveTo(i, 0);
        kctx.lineTo(i + 128, 192);
        kctx.stroke();
        kctx.beginPath();
        kctx.moveTo(i + 128, 0);
        kctx.lineTo(i, 192);
        kctx.stroke();
      }
      kctx.strokeStyle = '#15275c';
      kctx.lineWidth = 8;
      kctx.strokeRect(4, 4, 120, 184);
      kctx.strokeStyle = '#d9ad3c';
      kctx.lineWidth = 4;
      kctx.strokeRect(10, 10, 108, 172);
    }
    const ktex = new THREE.CanvasTexture(kc);
    ktex.colorSpace = THREE.SRGBColorSpace;
    kiltMat = new THREE.MeshStandardMaterial({
      map: ktex,
      roughness: 0.48,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
  } else if (xsuitId === 'xsuit_verdant') {
    kiltMat = new THREE.MeshStandardMaterial({
      color: 0xf0ebe2,
      map: getVerdantSkirtTexture(),
      roughness: 0.46,
      metalness: 0.14,
      emissive: 0x064e3b,
      emissiveIntensity: 0.03,
      side: THREE.DoubleSide,
    });
    const underSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.136, 0.182, 0.4, 18, 1, true),
      kiltMat,
    );
    underSkirt.scale.set(1.04, 1, 0.8);
    underSkirt.position.set(0, -0.14, 0.0);
    group.add(underSkirt);
  }

  const frontPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(xsuitId === 'xsuit_verdant' ? 0.175 : 0.145, 0.50),
    xsuitId === 'xsuit_pharaoh' ? accentPlateMat : xsuitId === 'xsuit_verdant' ? kiltMat : clothMat,
  );
  frontPanel.position.set(0, -0.20, 0.144);
  frontPanel.rotation.x = -0.06;
  group.add(frontPanel);

  if (xsuitId === 'xsuit_pharaoh') {
    const frontStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.46), metalTrimMat);
    frontStripe.position.set(0, -0.20, 0.150);
    frontStripe.rotation.x = -0.06;
    group.add(frontStripe);
  }

  const frontBorder = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.032), metalTrimMat);
  frontBorder.position.set(0, -0.43, 0.160);
  group.add(frontBorder);

  const tassetCount = xsuitId === 'xsuit_verdant' ? 8 : 4;
  for (let i = 0; i < tassetCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(
        xsuitId === 'xsuit_verdant' ? 0.142 : 0.135,
        xsuitId === 'xsuit_verdant' ? 0.47 + rank * 0.04 : 0.44
      ),
      rank === 0 || xsuitId === 'xsuit_pharaoh' || xsuitId === 'xsuit_verdant' ? kiltMat : plateMat,
    );
    const angle = side * (xsuitId === 'xsuit_verdant' ? 0.36 + rank * 0.48 : 0.48 + rank * 0.58);
    panel.position.set(Math.sin(angle) * 0.175, -0.17, Math.cos(angle) * 0.145);
    panel.rotation.y = angle;
    panel.rotation.x = -0.14;
    panel.rotation.z = side * 0.08;
    group.add(panel);
  }

  // --- 4. Iconic Headpiece / Crown / Mask (head center at y = 0.824 in upperBody) ---
  const headCrown = new THREE.Group();
  headCrown.position.set(0, 0.824, 0.004);
  group.add(headCrown);

  if (pal.crown === 'nemes') {
    // Sculpted angular ivory-porcelain Pharaoh mask + bold striped lapis/gold Nemes + sleek cobra uraeus (matches Image 2!)
    const nemesMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getNemesStripeTexture(),
      metalness: 0.48,
      roughness: 0.34,
      emissive: 0x1e1608,
      emissiveIntensity: 0.08,
      side: THREE.DoubleSide,
    });
    const maskMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getPharaohMaskTexture(),
      metalness: 0.14,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });
    // Tapered sculpted porcelain face shell (phi = PI/2 faces +Z in Three.js!)
    const mask = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 24, 20, Math.PI * 0.1, Math.PI * 0.8, 0.14, Math.PI * 0.82),
      maskMat,
    );
    mask.scale.set(0.84, 1.04, 0.94);
    mask.position.set(0, -0.004, 0.01);
    headCrown.add(mask);

    // Satin obsidian inner cranium backing so no head skin ever peeks between mask & Nemes
    const innerHelm = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), obsidianMat);
    innerHelm.scale.set(0.88, 1.01, 0.94);
    innerHelm.position.set(0, 0.004, -0.008);
    headCrown.add(innerHelm);

    // Delicate sculpted gold nose bridge & sharp tapered Pharaoh chin finial
    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.048, 0.014), metalTrimMat);
    noseBridge.position.set(0, -0.012, 0.128);
    noseBridge.rotation.x = -0.1;
    headCrown.add(noseBridge);

    const chin = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.056, 4), accentPlateMat);
    chin.rotation.set(Math.PI, Math.PI / 4, 0);
    chin.position.set(0, -0.124, 0.094);
    headCrown.add(chin);
    const chinStripe = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.044, 0.011), metalTrimMat);
    chinStripe.position.set(0, -0.12, 0.106);
    chinStripe.rotation.x = 0.22;
    headCrown.add(chinStripe);

    // Sleek snug curved golden diadem brow band tracing the hairline cleanly (no poking bricks!)
    const diadem = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.013, 8, 28),
      metalTrimMat,
    );
    diadem.scale.set(0.95, 1.06, 0.92);
    diadem.rotation.x = Math.PI * 0.48;
    diadem.position.set(0, 0.06, -0.004);
    headCrown.add(diadem);

    // Recessed glowing cyan-azure eye accents aligned to painted kohl sockets
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.0065, 0.006), glowAltMat);
      eye.position.set(side * 0.039, 0.002, 0.124);
      eye.rotation.set(0, side * 0.28, side * 0.24);
      headCrown.add(eye);

      // Full sculpted royal striped Nemes lappet sweeping closely beside temple & cheek toward collarbone (no rabbit ears!)
      const lappetShape = new THREE.Shape();
      lappetShape.moveTo(0.0, 0.078);
      lappetShape.quadraticCurveTo(0.082, 0.072, 0.094, 0.005);
      lappetShape.quadraticCurveTo(0.088, -0.078, 0.062, -0.155);
      lappetShape.quadraticCurveTo(0.038, -0.185, 0.018, -0.158);
      lappetShape.quadraticCurveTo(0.012, -0.065, 0.004, 0.015);
      lappetShape.closePath();
      const lappetGeo = new THREE.ExtrudeGeometry(lappetShape, {
        depth: 0.034,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
      lappetGeo.translate(0, 0, -0.017);
      const lappetUv = lappetGeo.attributes.uv;
      if (lappetUv) {
        for (let i = 0; i < lappetUv.count; i++) {
          lappetUv.setXY(i, lappetUv.getX(i) * 4.2, lappetUv.getY(i) * 3.4);
        }
        lappetUv.needsUpdate = true;
      }
      const lappet = new THREE.Mesh(lappetGeo, nemesMat);
      lappet.scale.x = side;
      lappet.position.set(side * 0.068, 0.008, -0.008);
      lappet.rotation.set(0.14, side * 0.44, side * 0.1);
      lappet.castShadow = castShadow;
      headCrown.add(lappet);

      // Sleek gold inner edge pipe tracing the Nemes lappet along the jawline
      const trimPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0085, 0.195, 8),
        metalTrimMat,
      );
      trimPipe.position.set(side * 0.092, -0.032, 0.018);
      trimPipe.rotation.set(0.18, 0, side * 0.16);
      headCrown.add(trimPipe);

      // Compact flared royal gold temple winglet echoing BGMI Pharaoh Image 2
      const templeWing = new THREE.Mesh(makeWingBladeGeometry(0.095, 0.036, 0.032), accentPlateMat);
      templeWing.scale.x = side;
      templeWing.position.set(side * 0.096, 0.048, -0.012);
      templeWing.rotation.set(0.1, side * 0.92, side * 0.24);
      headCrown.add(templeWing);
    }

    // Back striped Nemes cowl wrapping the rear of the cranium cleanly down to the nape
    const backCowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.132, 0.21, 16, 1, false, Math.PI * 0.58, Math.PI * 0.84),
      nemesMat,
    );
    backCowl.scale.set(0.96, 1.0, 0.98);
    backCowl.position.set(0, -0.028, -0.012);
    headCrown.add(backCowl);

    // Raised bold striped Nemes dome perched cleanly above the golden diadem hairline
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.49),
      nemesMat,
    );
    dome.scale.set(0.95, 1.02, 1.06);
    dome.position.set(0, 0.058, -0.006);
    headCrown.add(dome);

    // Sleek sculpted golden hooded cobra uraeus crest with dark lapis chevron inlay
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(0, 0);
    hoodShape.quadraticCurveTo(0.038, 0.042, 0.03, 0.102);
    hoodShape.quadraticCurveTo(0.014, 0.136, 0, 0.152);
    hoodShape.quadraticCurveTo(-0.014, 0.136, -0.03, 0.102);
    hoodShape.quadraticCurveTo(-0.038, 0.042, 0, 0);
    const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    hoodGeo.translate(0, 0, -0.008);
    const cobraHood = new THREE.Mesh(hoodGeo, metalTrimMat);
    cobraHood.position.set(0, 0.068, 0.102);
    cobraHood.rotation.x = 0.12;
    headCrown.add(cobraHood);

    const cobraInner = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.088, 0.008), accentPlateMat);
    cobraInner.position.set(0, 0.068, 0.012);
    cobraHood.add(cobraInner);

    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.032 - r * 0.005, 0.0055, 0.011), metalTrimMat);
      rib.position.set(0, 0.038 + r * 0.022, 0.014);
      cobraHood.add(rib);
    }

    const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), glowAltMat);
    crestGem.scale.set(0.9, 1.25, 0.55);
    crestGem.position.set(0, 0.108, 0.015);
    cobraHood.add(crestGem);
  } else if (pal.crown === 'antler') {
    // Verdant Sylvan luminous emerald antler diadem + pearl circlet (Image 3!)
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.0095, 8, 24), metalTrimMat);
    circlet.rotation.x = Math.PI * 0.48;
    circlet.position.set(0, 0.064, 0.004);
    headCrown.add(circlet);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), glowAltMat);
    gem.position.set(0, 0.064, 0.118);
    headCrown.add(gem);

    const antlerMat = new THREE.MeshStandardMaterial({
      color: 0xd8fff0,
      emissive: 0x36e68a,
      emissiveIntensity: 0.82,
      roughness: 0.24,
      metalness: 0.22,
    });
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.062, 0.092, 0.018),
        new THREE.Vector3(side * 0.118, 0.185, -0.01),
        new THREE.Vector3(side * 0.165, 0.29, -0.02),
        new THREE.Vector3(side * 0.138, 0.375, 0.01),
      ]);
      headCrown.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0115, 6, false), antlerMat));

      const tine1 = new THREE.Mesh(new THREE.ConeGeometry(0.0095, 0.092, 5), antlerMat);
      tine1.position.set(side * 0.096, 0.225, 0.036);
      tine1.rotation.set(0.45, 0, -side * 0.35);
      headCrown.add(tine1);

      const tine2 = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.078, 5), antlerMat);
      tine2.position.set(side * 0.18, 0.32, -0.01);
      tine2.rotation.z = -side * 0.65;
      headCrown.add(tine2);
    }

    // Sleek silky deep emerald-jade hair tucked cleanly behind the crown & framing shoulders (never wrapping under the chin)
    const hairMat = new THREE.MeshStandardMaterial({
      color: pal.hairColor ?? 0x0f5c44,
      emissive: pal.hairEmissive ?? 0x042f22,
      emissiveIntensity: 0.1,
      roughness: 0.44,
      metalness: 0.08,
    });
    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    hairBack.scale.set(0.92, 1.05, 0.96);
    hairBack.rotation.x = -0.84;
    hairBack.position.set(0, 0.016, -0.014);
    headCrown.add(hairBack);

    for (const side of [-1, 1]) {
      const braidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.094, 0.048, -0.008),
        new THREE.Vector3(side * 0.116, -0.09, -0.004),
        new THREE.Vector3(side * 0.122, -0.24, 0.022),
        new THREE.Vector3(side * 0.105, -0.39, 0.042),
      ]);
      headCrown.add(new THREE.Mesh(new THREE.TubeGeometry(braidCurve, 12, 0.02, 7, false), hairMat));
    }
    const waveBack = new THREE.Mesh(new THREE.ConeGeometry(0.112, 0.36, 12), hairMat);
    waveBack.scale.set(1.05, 1, 0.58);
    waveBack.rotation.x = Math.PI + 0.06;
    waveBack.position.set(0, -0.22, -0.102);
    headCrown.add(waveBack);
  } else {
    // Sovereign horned / raven / trident / dragon / jester ornate helmet + luminous visor
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.136, 16, 14), plateMat);
    helm.scale.set(0.96, 1.08, 1.02);
    headCrown.add(helm);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.128, 0.12, 0.06, 14, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      glowMat,
    );
    visor.position.set(0, 0.015, 0.022);
    headCrown.add(visor);

    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.018, 8, 22), metalTrimMat);
    crownBand.rotation.x = Math.PI * 0.48;
    crownBand.position.set(0, 0.075, 0);
    headCrown.add(crownBand);

    for (const side of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.10, 0.09, 0.02),
        new THREE.Vector3(side * 0.21, 0.20, -0.02),
        new THREE.Vector3(side * (pal.crown === 'horned' ? 0.12 : 0.24), 0.34, -0.04),
      ]);
      headCrown.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.018, 6, false), metalTrimMat));
    }

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.24, 6), pal.crown === 'trident' ? glowMat : metalTrimMat);
    spire.position.set(0, 0.24, 0.04);
    headCrown.add(spire);
  }

  // --- 5. Articulated Multi-Blade 3D Wings (sleek metallic blades; Pharaoh stays crisp without clunky flat wings until Lv.4) ---
  const wingLeftPivot = new THREE.Group();
  const wingRightPivot = new THREE.Group();
  wingLeftPivot.position.set(-0.09, 0.48, -0.155);
  wingRightPivot.position.set(0.09, 0.48, -0.155);
  group.add(wingLeftPivot, wingRightPivot);

  const bladeCount =
    xsuitId === 'xsuit_verdant'
      ? (lv >= 4 ? 2 : 0)
      : xsuitId === 'xsuit_pharaoh'
        ? (lv >= 4 ? 6 : 0)
        : lv >= 4 ? 6 : lv >= 2 ? 4 : 0;
  const wingScale = xsuitId === 'xsuit_verdant' ? 0.48 + lv * 0.06 : 0.68 + lv * 0.1;
  for (let b = 0; b < bladeCount; b++) {
    const t = bladeCount > 1 ? b / (bladeCount - 1) : 0;
    const len = (0.56 - t * 0.18) * wingScale;
    const wid = 0.088 - t * 0.018;
    const mat = b % 3 === 0 ? metalTrimMat : b % 3 === 1 ? accentPlateMat : obsidianMat;
    const geo = makeWingBladeGeometry(len, wid, 0.18 - t * 0.22);

    const wR = new THREE.Mesh(geo, mat);
    wR.position.set(0, 0.06 - t * 0.14, 0);
    wR.rotation.set(0.08, -0.38 - t * 0.08, 0.42 - t * 0.82);
    wingRightPivot.add(wR);

    const wL = new THREE.Mesh(geo, mat);
    wL.scale.x = -1;
    wL.position.set(0, 0.06 - t * 0.14, 0);
    wL.rotation.set(0.08, 0.38 + t * 0.08, -(0.42 - t * 0.82));
    wingLeftPivot.add(wL);
  }

  // --- 6. Rotating Floating Runic Halo behind back ---
  const primaryCss = `#${new THREE.Color(pal.glow).getHexString()}`;
  const secondaryCss = `#${new THREE.Color(pal.trim).getHexString()}`;
  const haloTex = createRunicHaloTexture(primaryCss, secondaryCss, lv >= 3 ? 2 : 1);
  const haloMat = new THREE.MeshBasicMaterial({
    color: pal.glow,
    map: haloTex,
    transparent: true,
    opacity: xsuitId === 'xsuit_pharaoh' ? (lv >= 4 ? 0.24 : 0.0) : lv >= 3 ? 0.34 : 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haloSize = xsuitId === 'xsuit_verdant' ? 0.78 + lv * 0.12 : 0.92 + lv * 0.16;
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(haloSize, haloSize), haloMat);
  haloMesh.position.set(0, 0.64, -0.25);
  group.add(haloMesh);

  return {
    group,
    update(_dt: number, elapsed: number) {
      haloMesh.rotation.z = elapsed * (0.28 + lv * 0.06);
      const pulse = 1.0 + Math.sin(elapsed * 3.2) * 0.08;
      reactorCore.scale.set(0.95 * pulse, 1.25 * pulse, 0.55);
      capePivot.rotation.x = 0.04 + Math.sin(elapsed * 2.1) * 0.06;
      const flap = Math.sin(elapsed * 1.9) * 0.11;
      wingRightPivot.rotation.y = -flap;
      wingLeftPivot.rotation.y = flap;
    },
    dispose() {
      disposeGroupResources(group);
    },
  };
}

function buildSpiritStag(mat: THREE.ShaderMaterial): THREE.Group {
  const g = new THREE.Group();
  // Leaping luminous emerald Spirit Stag (matches Image 3 hovering behind shoulder!)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.36, 8, 12), mat);
  torso.rotation.z = Math.PI * 0.34;
  torso.position.set(0.05, 0.04, 0);
  g.add(torso);

  // Sculpted proud arched neck
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.14, 0.02),
    new THREE.Vector3(-0.18, 0.32, 0.06),
    new THREE.Vector3(-0.16, 0.48, 0.10),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 12, 0.075, 8, false), mat));

  // Glowing mane plume
  const mane = new THREE.Mesh(makeWingBladeGeometry(0.32, 0.14, 0.08), mat);
  mane.position.set(-0.06, 0.24, -0.02);
  mane.rotation.set(0.1, -0.25, 0.65);
  g.add(mane);

  // Head & tapered snout
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.24, 8), mat);
  head.rotation.set(Math.PI * 0.52, 0, Math.PI * 0.12);
  head.position.set(-0.18, 0.49, 0.20);
  g.add(head);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.10, 5), mat);
    ear.position.set(-0.16 + s * 0.07, 0.56, 0.09);
    ear.rotation.z = -s * 0.55;
    g.add(ear);

    // Tall branching luminous antlers
    const antCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.16 + s * 0.045, 0.55, 0.11),
      new THREE.Vector3(-0.15 + s * 0.14, 0.72, 0.09),
      new THREE.Vector3(-0.14 + s * 0.22, 0.90, 0.06),
      new THREE.Vector3(-0.14 + s * 0.17, 1.06, 0.08),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(antCurve, 14, 0.017, 6, false), mat));

    const tineA = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.16, 5), mat);
    tineA.position.set(-0.15 + s * 0.12, 0.79, 0.14);
    tineA.rotation.set(0.45, 0, -s * 0.25);
    g.add(tineA);

    const tineB = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.14, 5), mat);
    tineB.position.set(-0.14 + s * 0.24, 0.92, 0.06);
    tineB.rotation.z = -s * 0.65;
    g.add(tineB);
  }

  // Graceful leaping front legs & ethereal trailing mist hindlegs
  const legOffsets: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(-0.08, 0.02, 0.08), new THREE.Vector3(-0.20, -0.18, 0.14), new THREE.Vector3(-0.10, -0.36, 0.08)],
    [new THREE.Vector3(-0.04, 0.02, -0.05), new THREE.Vector3(-0.14, -0.22, -0.02), new THREE.Vector3(-0.22, -0.44, 0.05)],
    [new THREE.Vector3(0.18, -0.06, 0.06), new THREE.Vector3(0.30, -0.24, 0.04), new THREE.Vector3(0.40, -0.38, 0.0)],
    [new THREE.Vector3(0.20, -0.05, -0.05), new THREE.Vector3(0.34, -0.20, -0.08), new THREE.Vector3(0.46, -0.30, -0.06)],
  ];
  for (const pts of legOffsets) {
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.032, 6, false), mat));
  }

  // Trailing ethereal tail flame
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 0.08, 0),
    new THREE.Vector3(0.38, 0.20, -0.04),
    new THREE.Vector3(0.52, 0.08, -0.08),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.045, 6, false), mat));

  return g;
}

function buildSpiritFalcon(mat: THREE.ShaderMaterial): THREE.Group {
  const g = new THREE.Group();
  // Winged Golden Solar Sun / Falcon emblem
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), mat);
  g.add(sun);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 28), mat);
  g.add(ring);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const feather = new THREE.Mesh(makeWingBladeGeometry(0.68 - i * 0.11, 0.14 - i * 0.018, 0.14 - i * 0.12), mat);
      feather.scale.x = s;
      feather.position.set(s * 0.16, 0.06 - i * 0.055, 0);
      feather.rotation.z = s * (0.28 - i * 0.18);
      g.add(feather);
    }
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 6), mat);
  beak.rotation.x = Math.PI;
  beak.position.set(0, -0.18, 0.08);
  g.add(beak);
  return g;
}

/**
 * Builds cinematic floor-to-sky stage VFX attached at the hero's feet (0, 0, 0) in `pedGroup`.
 * Note: In `pedGroup`, camera looks toward +Z, so +X = screen LEFT, -X = screen RIGHT.
 */
export function createXSuitStageVfx(
  xsuitId: string,
  level = 1,
  isSoftwareGl = false,
): XSuitStageVfxRig {
  const pal = getXSuitPalette(xsuitId);
  const lv = Math.max(1, Math.min(5, Math.floor(level || 1)));
  const group = new THREE.Group();
  group.name = `xsuit_vfx_${xsuitId}`;

  const ribbonMats: THREE.ShaderMaterial[] = [];
  const spiritMats: THREE.ShaderMaterial[] = [];

  // 1. Spiraling Luminous GLSL Energy Ribbons (feet to sky, matching Image 3!)
  const ribbonCount = xsuitId === 'xsuit_verdant' ? (isSoftwareGl ? 3 : 5) : (isSoftwareGl ? 2 : 4);
  const ribbonGroup = new THREE.Group();
  group.add(ribbonGroup);
  for (let r = 0; r < ribbonCount; r++) {
    const pts: THREE.Vector3[] = [];
    const baseAngle = (r / ribbonCount) * Math.PI * 2;
    const turns = 1.65 + (r % 2) * 0.45;
    const maxY = 2.25 + (r % 3) * 0.35 + lv * 0.08;
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = baseAngle + t * Math.PI * 2 * turns;
      const radius = 0.42 + Math.sin(t * Math.PI) * 0.28 + (r % 2) * 0.10;
      const y = 0.06 + t * maxY;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, isSoftwareGl ? 34 : 56, 0.018 + (r === 0 ? 0.01 : 0), 5, false);
    const mat = createEnergyRibbonMaterial(pal.glow, pal.glowAlt, 1.3 + r * 0.28, r * 1.7);
    ribbonMats.push(mat);
    ribbonGroup.add(new THREE.Mesh(tubeGeo, mat));
  }

  // 2. Counter-Rotating Runic Floor Magic Circles (y = 0.024 & 0.032 with polygonOffset)
  const glowCss = `#${new THREE.Color(pal.glow).getHexString()}`;
  const trimCss = `#${new THREE.Color(pal.trim).getHexString()}`;
  const runeTexOuter = createRunicHaloTexture(glowCss, trimCss, 2);
  const runeTexInner = createRunicHaloTexture(trimCss, glowCss, 1);

  const outerMat = new THREE.MeshBasicMaterial({
    map: runeTexOuter,
    transparent: true,
    opacity: xsuitId === 'xsuit_verdant' ? 0.46 : 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const outerCircle = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), outerMat);
  outerCircle.rotation.x = -Math.PI / 2;
  outerCircle.position.y = 0.024;
  group.add(outerCircle);

  const innerMat = new THREE.MeshBasicMaterial({
    map: runeTexInner,
    transparent: true,
    opacity: xsuitId === 'xsuit_verdant' ? 0.28 : 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const innerCircle = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48), innerMat);
  innerCircle.rotation.x = -Math.PI / 2;
  innerCircle.position.y = 0.032;
  group.add(innerCircle);

  // 3. Expanding Shockwave Burst Ring
  const burstMat = new THREE.MeshBasicMaterial({
    color: pal.glow,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const burstRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 36), burstMat);
  burstRing.rotation.x = -Math.PI / 2;
  burstRing.position.y = 0.06;
  group.add(burstRing);

  // 4. Rising Additive Spark / Petal / Ember Particles (zero per-frame GC)
  const particleCount = isSoftwareGl ? 42 : 90;
  const positions = new Float32Array(particleCount * 3);
  const speeds = new Float32Array(particleCount);
  const phases = new Float32Array(particleCount);
  const radii = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    const a = (i / particleCount) * Math.PI * 2 + (i * 1.618);
    const rad = 0.28 + ((i * 37) % 100) / 100 * 1.15;
    positions[i * 3] = Math.cos(a) * rad;
    positions[i * 3 + 1] = ((i * 53) % 100) / 100 * 2.8;
    positions[i * 3 + 2] = Math.sin(a) * rad;
    speeds[i] = 0.35 + ((i * 19) % 100) / 100 * 0.65;
    phases[i] = a;
    radii[i] = rad;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: pal.glow,
    map: getSoftSparkTexture(),
    size: 0.14,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  // 5. 3D Spirit Manifestation (Fresnel holographic glow ShaderMaterial)
  const spiritHolder = new THREE.Group();
  group.add(spiritHolder);
  const spiritMat = createFresnelSpiritMaterial(pal.glow, pal.glowAlt, 0.92);
  spiritMats.push(spiritMat);

  const spiritOrbitItems: THREE.Object3D[] = [];
  if (pal.spirit === 'stag') {
    const stag = buildSpiritStag(spiritMat);
    // Screen LEFT of hero (+X in pedGroup), hovering proudly beside shoulder inside viewport
    stag.position.set(0.76, 1.24, 0.24);
    stag.rotation.y = Math.PI * 0.82;
    stag.scale.setScalar(0.84 + lv * 0.022);
    spiritHolder.add(stag);
  } else if (pal.spirit === 'falcon') {
    const falcon = buildSpiritFalcon(spiritMat);
    falcon.position.set(0.0, 2.28, 0.42);
    falcon.scale.setScalar(0.92 + lv * 0.06);
    spiritHolder.add(falcon);
  } else if (pal.spirit === 'blades' || pal.spirit === 'prisms' || pal.spirit === 'trident') {
    const count = 4;
    for (let i = 0; i < count; i++) {
      const geo =
        pal.spirit === 'prisms'
          ? new THREE.OctahedronGeometry(0.16, 0)
          : makeWingBladeGeometry(0.56, 0.10, 0.04);
      const item = new THREE.Mesh(geo, spiritMat);
      if (pal.spirit !== 'prisms') item.rotation.z = Math.PI * 0.5;
      spiritHolder.add(item);
      spiritOrbitItems.push(item);
    }
  } else {
    // Ravens / Flames rising orbiting shards
    const count = 5;
    for (let i = 0; i < count; i++) {
      const shard = new THREE.Mesh(makeWingBladeGeometry(0.38, 0.11, 0.10), spiritMat);
      spiritHolder.add(shard);
      spiritOrbitItems.push(shard);
    }
  }

  let burstTimer = 0;
  let burstDuration = 1.1;

  return {
    group,
    triggerBurst(kind: XSuitVfxBurstKind = 'spawn') {
      burstTimer = kind === 'elim' ? 1.4 : kind === 'arrival' ? 1.6 : 1.0;
      burstDuration = burstTimer;
      if (kind === 'elim') {
        burstMat.color.setHex(pal.glowAlt);
      } else {
        burstMat.color.setHex(pal.glow);
      }
    },
    update(dt: number, elapsed: number) {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      let boost = 1.0;
      if (burstTimer > 0) {
        burstTimer = Math.max(0, burstTimer - safeDt);
        const progress = 1 - burstTimer / burstDuration;
        boost = 1.0 + Math.sin(progress * Math.PI) * 1.15;
        const s = 0.6 + progress * 3.4;
        burstRing.scale.set(s, s, 1);
        burstRing.position.y = 0.06 + progress * 0.9;
        burstMat.opacity = (1 - progress) * 0.85;
      } else {
        burstMat.opacity = 0;
      }

      for (const m of ribbonMats) {
        m.uniforms.uTime.value = elapsed;
        m.uniforms.uBoost.value = boost;
      }
      for (const m of spiritMats) {
        m.uniforms.uTime.value = elapsed;
        m.uniforms.uBoost.value = boost;
      }

      ribbonGroup.rotation.y = elapsed * 0.36;
      outerCircle.rotation.z = elapsed * 0.24;
      innerCircle.rotation.z = -elapsed * 0.42;

      spiritHolder.position.y = Math.sin(elapsed * 1.7) * 0.09;
      if (spiritOrbitItems.length > 0) {
        for (let i = 0; i < spiritOrbitItems.length; i++) {
          const item = spiritOrbitItems[i];
          const a = elapsed * 0.95 + (i / spiritOrbitItems.length) * Math.PI * 2;
          const r = 0.96 + Math.sin(elapsed * 1.8 + i) * 0.1;
          item.position.set(Math.cos(a) * r, 1.38 + Math.sin(a * 2) * 0.26, Math.sin(a) * r + 0.12);
          item.rotation.y = -a;
        }
      }

      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = positions[i * 3 + 1] + speeds[i] * safeDt * boost;
        if (y > 2.95) y = 0.08;
        const a = phases[i] + elapsed * 0.48;
        positions[i * 3] = Math.cos(a) * radii[i];
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(a) * radii[i];
      }
      posAttr.needsUpdate = true;
    },
    dispose() {
      disposeGroupResources(group);
    },
  };
}

/**
 * Wide woven bamboo/gold-trimmed conical ronin hat (inspired by Image 4).
 */
export function buildConicalRoninHat(): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c89b54';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? '#a97a38' : '#deb46e';
      ctx.fillRect(0, y, 256, 3);
    }
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = 'rgba(72,46,16,0.22)';
      ctx.fillRect(x, 0, 2, 256);
    }
  }
  const weaveTex = new THREE.CanvasTexture(c);
  weaveTex.colorSpace = THREE.SRGBColorSpace;
  weaveTex.wrapS = THREE.RepeatWrapping;
  weaveTex.wrapT = THREE.RepeatWrapping;
  weaveTex.repeat.set(3, 1);

  const coneMat = new THREE.MeshStandardMaterial({
    map: weaveTex,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.14, 24, 1, true), coneMat);
  cone.position.y = 0.05;
  g.add(cone);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be63,
    metalness: 0.82,
    roughness: 0.28,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.318, 0.008, 6, 28), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.018;
  g.add(rim);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), goldMat);
  finial.position.y = 0.122;
  g.add(finial);

  const innerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.035, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3b2612, roughness: 0.8, side: THREE.DoubleSide }),
  );
  innerRing.position.y = 0.005;
  g.add(innerRing);

  return g;
}

/**
 * Faceted 3D upgrade currency crystal (Starforge Stone / Star Fragment / Paint).
 */
export function buildStarforgeCrystal(kind: 'starforge_stone' | 'star_fragment' | 'paint'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'starforge_stone') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf7cf68,
      metalness: 0.9,
      roughness: 0.18,
      emissive: 0x8f5b08,
      emissiveIntensity: 0.28,
    });
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
    const outer = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
    outer.rotation.set(Math.PI / 4, Math.PI / 4, 0);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.20, 0),
      new THREE.MeshStandardMaterial({ color: 0xfff5cc, emissive: 0xffc83d, emissiveIntensity: 1.5 }),
    );
    g.add(inner, outer, core);
  } else if (kind === 'star_fragment') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf2c957,
      metalness: 0.88,
      roughness: 0.2,
      emissive: 0x704a06,
      emissiveIntensity: 0.25,
    });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), mat);
    diamond.scale.set(0.86, 1.25, 0.42);
    g.add(diamond);
  } else {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.20, 0.42, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.65, roughness: 0.25 }),
    );
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.06, 18),
      new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.85, roughness: 0.2 }),
    );
    lid.position.y = 0.23;
    g.add(can, lid);
  }
  return g;
}

/**
 * Stylized 3D throwable grenade/smoke/molotov mesh for Hangar inspection & thumbnails.
 */
export function buildThrowableMesh(skinId: string): THREE.Group {
  const g = new THREE.Group();
  const isSmoke = skinId.includes('smoke');
  const isMolly = skinId.includes('molly');
  const isGold = skinId.includes('golden') || skinId.includes('melody');

  if (isMolly) {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.34, 16),
      new THREE.MeshStandardMaterial({
        color: 0xff6a1a,
        emissive: 0xd93800,
        emissiveIntensity: 0.9,
        roughness: 0.18,
        metalness: 0.15,
      }),
    );
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.09, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xffb347, roughness: 0.22, metalness: 0.2 }),
    );
    neck.position.y = 0.24;
    const wick = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff099, emissive: 0xff8c1a, emissiveIntensity: 1.8 }),
    );
    wick.position.set(0.02, 0.38, 0);
    wick.rotation.z = -0.22;
    g.add(bottle, neck, wick);
  } else if (isSmoke) {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.42, 18),
      new THREE.MeshStandardMaterial({ color: 0x4cc9f0, metalness: 0.62, roughness: 0.24 }),
    );
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.134, 0.134, 0.10, 18),
      new THREE.MeshStandardMaterial({ color: 0xe0f7ff, emissive: 0x69e2ff, emissiveIntensity: 0.8 }),
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0xd8e2eb, metalness: 0.85, roughness: 0.2 }),
    );
    cap.position.y = 0.25;
    g.add(body, stripe, cap);
  } else {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isGold ? 0xf2c14e : 0x4b5c43,
      metalness: isGold ? 0.9 : 0.45,
      roughness: isGold ? 0.18 : 0.48,
      emissive: isGold ? 0x6e4700 : 0x000000,
      emissiveIntensity: isGold ? 0.25 : 0,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 16), bodyMat);
    body.scale.set(1, 1.18, 1);
    g.add(body);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.188, 0.022, 8, 22),
      new THREE.MeshStandardMaterial({
        color: isGold ? 0xfff0b3 : 0xd6b84c,
        metalness: 0.88,
        roughness: 0.2,
        emissive: isGold ? 0xffc83d : 0x000000,
        emissiveIntensity: isGold ? 0.7 : 0,
      }),
    );
    band.rotation.x = Math.PI / 2;
    g.add(band);

    if (isGold) {
      // Ornamental floating wings & music treble gem for Golden Melody Grenade (Image 9)
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(makeWingBladeGeometry(0.22, 0.07, 0.06), band.material as THREE.Material);
        w.scale.x = s;
        w.position.set(s * 0.16, 0.06, 0);
        g.add(w);
      }
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.06, 0),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe066, emissiveIntensity: 1.8 }),
      );
      gem.position.set(0, 0, 0.18);
      g.add(gem);
    }

    const fuse = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.10, 12),
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.22 }),
    );
    fuse.position.y = 0.26;
    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.24, 0.05),
      new THREE.MeshStandardMaterial({ color: isGold ? 0xe6b845 : 0x9ca3af, metalness: 0.82, roughness: 0.25 }),
    );
    lever.position.set(0.14, 0.14, 0);
    lever.rotation.z = -0.35;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.01, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xf3f4f6, metalness: 0.9, roughness: 0.15 }),
    );
    ring.position.set(-0.09, 0.27, 0);
    g.add(fuse, lever, ring);
  }
  return g;
}
