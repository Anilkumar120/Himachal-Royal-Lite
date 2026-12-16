import * as THREE from 'three';

export interface ProceduralTextureSet {
  terrainDetail: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  stoneMasonry: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  concreteBarrier: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  slateRoof: THREE.CanvasTexture;
  cedarTimber: THREE.CanvasTexture;
  cedarNormal: THREE.CanvasTexture;
  pahadiWall: THREE.CanvasTexture;
  kulluWeave: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  airDropCrate: THREE.CanvasTexture;
  grassBlade: THREE.CanvasTexture;
  snowSurface: THREE.CanvasTexture;
  pineBark: THREE.CanvasTexture;
  pineBarkNormal: THREE.CanvasTexture;
  pineNeedles: THREE.CanvasTexture;
  pineBranchAlpha: THREE.CanvasTexture;
  graniteRock: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  snowNormal: THREE.CanvasTexture;
  carvedDoor: THREE.CanvasTexture;
  aircraftHull: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  tacticalFabricBump: THREE.CanvasTexture;
  clothNormal: THREE.CanvasTexture;
  skinDetailNormal: THREE.CanvasTexture;
  vfxGlow: THREE.CanvasTexture;
  vfxSmoke: THREE.CanvasTexture;
  appleCanopy: THREE.CanvasTexture;
  gunMetalTex: THREE.CanvasTexture;
  carbonWeaveTex: THREE.CanvasTexture;
  weaponNormalMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isLinearData = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isLinearData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

let activeNormalSizeScale = 1;

function createNormalMapFromHeight(
  rawSize: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  strength: number,
  heightFn: (u: number, v: number) => number
): THREE.CanvasTexture {
  const size = Math.max(64, Math.round(rawSize * activeNormalSizeScale));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = heightFn(x / size, y / size);
    }
  }
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(-dx, -dy, 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(canvas, repeatX, repeatY, anisotropy, true);
}

export function createProceduralTextures(maxAnisotropy: number, compact = false): ProceduralTextureSet {
  activeNormalSizeScale = compact ? 0.5 : 1;
  const aniso = compact ? Math.min(2, Math.max(1, maxAnisotropy)) : Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Lush Alpine Meadow & Terrain Micro-Detail (100% seamless wrapped organic soil/grass variation)
  const terrCanvas = document.createElement('canvas');
  terrCanvas.width = compact ? 256 : 512;
  terrCanvas.height = compact ? 256 : 512;
  const tSize = terrCanvas.width;
  const tCtx = terrCanvas.getContext('2d')!;
  tCtx.fillStyle = '#d7dfd2';
  tCtx.fillRect(0, 0, tSize, tSize);

  const drawWrappedDisc = (
    ctx: CanvasRenderingContext2D,
    size: number,
    cx: number,
    cy: number,
    rad: number,
    innerCol: string,
    outerCol: string
  ) => {
    for (let ox = -size; ox <= size; ox += size) {
      if (cx + ox + rad < 0 || cx + ox - rad > size) continue;
      for (let oy = -size; oy <= size; oy += size) {
        if (cy + oy + rad < 0 || cy + oy - rad > size) continue;
        const g = ctx.createRadialGradient(cx + ox, cy + oy, 1, cx + ox, cy + oy, rad);
        g.addColorStop(0, innerCol);
        g.addColorStop(1, outerCol);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // Soft wrapped clover, moss, and warm humus patches (zero hard pixel boxes)
  const patchCount = compact ? 75 : 140;
  for (let i = 0; i < patchCount; i++) {
    const px = ((i * 173.7 + Math.sin(i * 1.3) * 41) % tSize + tSize) % tSize;
    const py = ((i * 293.1 + Math.cos(i * 1.9) * 41) % tSize + tSize) % tSize;
    const rad = (tSize / 256) * (14 + ((i * 29) % 34));
    const kind = i % 4;
    const col =
      kind === 0
        ? 'rgba(186, 206, 174, 0.22)'
        : kind === 1
        ? 'rgba(196, 190, 170, 0.18)'
        : kind === 2
        ? 'rgba(228, 234, 218, 0.20)'
        : 'rgba(164, 178, 152, 0.18)';
    drawWrappedDisc(tCtx, tSize, px, py, rad, col, 'rgba(215, 223, 210, 0)');
  }
  const speckleCount = compact ? 1800 : 4800;
  for (let i = 0; i < speckleCount; i++) {
    const x = (i * 197.3) % tSize;
    const y = (i * 331.7 + Math.sin(i * 0.27) * 24 + tSize) % tSize;
    const v = 192 + ((i * 31) % 44);
    tCtx.fillStyle =
      i % 9 === 0
        ? `rgba(${v - 14},${v + 8},${v - 18}, 0.24)`
        : i % 11 === 0
        ? `rgba(${v + 4},${v - 4},${v - 14}, 0.18)`
        : `rgba(${v},${v + 3},${v - 4}, 0.22)`;
    tCtx.fillRect(x, y, 2, 2);
  }
  const terrainDetail = configureTexture(terrCanvas, 52, 52, aniso);

  // 2. Weathered Dressed Stone Masonry (Exact 4x8 staggered grid = 64x32px -> 100% seamless wrap!)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#746e64';
  sCtx.fillRect(0, 0, 256, 256);
  const stoneCols = 4;
  const stoneRows = 8;
  const stoneW = 256 / stoneCols; // 64 exact
  const stoneH = 256 / stoneRows; // 32 exact
  for (let row = 0; row < stoneRows; row++) {
    const y = row * stoneH;
    const offset = (row % 2) * (stoneW / 2);
    for (let col = -1; col <= stoneCols; col++) {
      const wrapCol = ((col % stoneCols) + stoneCols) % stoneCols;
      const x = col * stoneW + offset;
      const h = (row * 17 + wrapCol * 31) & 15;
      const shade = 126 + h * 2.4;
      const warm = (wrapCol + row) % 3 === 0 ? 5 : 1;
      sCtx.fillStyle = `rgb(${Math.round(shade + warm)}, ${Math.round(shade)}, ${Math.round(shade - 8)})`;
      sCtx.fillRect(x + 2, y + 2, stoneW - 4, stoneH - 4);
      // Soft top highlight & bottom bevel (no harsh black grid outline)
      sCtx.fillStyle = 'rgba(248, 244, 236, 0.10)';
      sCtx.fillRect(x + 3, y + 3, stoneW - 6, 4);
      sCtx.fillStyle = 'rgba(42, 38, 34, 0.14)';
      sCtx.fillRect(x + 3, y + stoneH - 6, stoneW - 6, 3);
    }
  }
  for (let i = 0; i < 42; i++) {
    const sx = (i * 139) % 256;
    const sy = (i * 197) % 256;
    drawWrappedDisc(
      sCtx,
      256,
      sx,
      sy,
      14 + (i % 16),
      i % 7 === 0 ? 'rgba(84, 104, 68, 0.11)' : i % 2 === 0 ? 'rgba(230, 224, 214, 0.08)' : 'rgba(56, 52, 46, 0.10)',
      'rgba(120, 114, 104, 0)'
    );
  }
  for (let i = 0; i < 1800; i++) {
    const sx = (i * 97) % 256;
    const sy = (i * 173) % 256;
    sCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(30,28,26,0.08)';
    sCtx.fillRect(sx, sy, 2, 2);
  }
  const stoneMasonry = configureTexture(stoneCanvas, 2, 1, aniso);

  // 2b. Weathered Precast Reinforced Concrete Barrier Texture (seamless aggregate, soft weathering, no hard black seam)
  const cbCanvas = document.createElement('canvas');
  cbCanvas.width = 256;
  cbCanvas.height = 256;
  const cbCtx = cbCanvas.getContext('2d')!;
  const cbGrad = cbCtx.createLinearGradient(0, 0, 0, 256);
  cbGrad.addColorStop(0, '#a6acb3');
  cbGrad.addColorStop(0.6, '#90969e');
  cbGrad.addColorStop(1, '#6f757c');
  cbCtx.fillStyle = cbGrad;
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    const bx = (i * 113) % 256;
    const by = (i * 179) % 256;
    drawWrappedDisc(
      cbCtx,
      256,
      bx,
      by,
      18 + (i % 24),
      i % 2 === 0 ? 'rgba(210, 214, 220, 0.11)' : 'rgba(68, 72, 78, 0.12)',
      'rgba(144, 150, 158, 0)'
    );
  }
  for (let i = 0; i < 2800; i++) {
    const cx = (i * 151) % 256;
    const cy = (i * 223) % 256;
    const v = 112 + ((i * 37) % 68);
    cbCtx.fillStyle = `rgba(${v}, ${v + 1}, ${v + 2}, 0.24)`;
    cbCtx.fillRect(cx, cy, 2, 2);
  }
  // Subtle recessed precast form tie holes (no harsh dark vertical split line)
  for (const hx of [58, 198]) {
    for (const hy of [108, 182]) {
      cbCtx.beginPath();
      cbCtx.arc(hx, hy, 3.4, 0, Math.PI * 2);
      cbCtx.fillStyle = 'rgba(46, 50, 56, 0.36)';
      cbCtx.fill();
    }
  }
  // Weathered yellow/charcoal tactical roadblock chevron band near top shoulder
  cbCtx.fillStyle = 'rgba(217, 169, 28, 0.90)';
  cbCtx.fillRect(0, 22, 256, 20);
  cbCtx.fillStyle = 'rgba(30, 32, 36, 0.88)';
  for (let x = -32; x < 288; x += 32) {
    cbCtx.beginPath();
    cbCtx.moveTo(x, 42);
    cbCtx.lineTo(x + 14, 22);
    cbCtx.lineTo(x + 28, 22);
    cbCtx.lineTo(x + 14, 42);
    cbCtx.closePath();
    cbCtx.fill();
  }
  const concreteBarrier = configureTexture(cbCanvas, 1, 1, aniso);

  // 3. Himalayan Slate Roof Shingles (Exact 8x8 staggered grid = 32x32px -> 100% seamless!)
  const slateCanvas = document.createElement('canvas');
  slateCanvas.width = 256;
  slateCanvas.height = 256;
  const slCtx = slateCanvas.getContext('2d')!;
  slCtx.fillStyle = '#364150';
  slCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const off = (row % 2) * 16;
    for (let col = -1; col <= 8; col++) {
      const wc = ((col % 8) + 8) % 8;
      const x = col * 32 + off;
      const v = 56 + ((row * 13 + wc * 23) & 15) * 1.4;
      slCtx.fillStyle = `rgb(${Math.round(v)}, ${Math.round(v + 7)}, ${Math.round(v + 16)})`;
      slCtx.fillRect(x + 1, y + 1, 30, 29);
      slCtx.fillStyle = 'rgba(18, 24, 34, 0.22)';
      slCtx.fillRect(x + 1, y + 28, 30, 3);
      slCtx.fillStyle = 'rgba(203, 213, 225, 0.06)';
      slCtx.fillRect(x + 2, y + 2, 28, 3);
    }
  }
  for (let i = 0; i < 900; i++) {
    const sx = (i * 103) % 256;
    const sy = (i * 191) % 256;
    slCtx.fillStyle = i % 2 === 0 ? 'rgba(220,230,242,0.04)' : 'rgba(15,20,28,0.06)';
    slCtx.fillRect(sx, sy, 2, 2);
  }
  const slateRoof = configureTexture(slateCanvas, 3, 3, aniso);

  // 4. Deodar Cedar Timber (8 seamless organic weathered wood planks, no stark 2px stripes)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#6c462b';
  wCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const py = p * 32;
    const shift = ((p * 11) % 7) - 3;
    wCtx.fillStyle = `rgb(${108 + shift * 3}, ${70 + shift * 2}, ${43 + shift})`;
    wCtx.fillRect(0, py + 1, 256, 30);
    wCtx.fillStyle = 'rgba(42, 24, 12, 0.22)';
    wCtx.fillRect(0, py, 256, 2);
    wCtx.fillStyle = 'rgba(186, 134, 92, 0.09)';
    wCtx.fillRect(0, py + 2, 256, 2);
    // Gentle periodic wavy wood grain
    for (let g = 0; g < 5; g++) {
      wCtx.strokeStyle = g % 2 === 0 ? 'rgba(54, 30, 14, 0.14)' : 'rgba(158, 108, 68, 0.10)';
      wCtx.lineWidth = 1.4;
      wCtx.beginPath();
      const gy = py + 5 + g * 5.2;
      for (let x = 0; x <= 256; x += 16) {
        const t = (x / 256) * Math.PI * 2;
        const wy = gy + Math.sin(t * 2 + p * 1.4 + g) * 1.2 + Math.cos(t * 3 - g * 0.8) * 0.6;
        if (x === 0) wCtx.moveTo(x, wy);
        else wCtx.lineTo(x, wy);
      }
      wCtx.stroke();
    }
  }
  const cedarTimber = configureTexture(woodCanvas, 2, 2, aniso);

  // 5. Traditional Himachal Kath-Kuni House Wall (Warm aged lime plaster + seamless timber courses, exact 32px wrap, zero harsh stroke boxes)
  const pahadiCanvas = document.createElement('canvas');
  pahadiCanvas.width = 256;
  pahadiCanvas.height = 256;
  const pCtx = pahadiCanvas.getContext('2d')!;
  pCtx.fillStyle = '#d7ccb9';
  pCtx.fillRect(0, 0, 256, 256);
  // Soft weathered warm plaster blotches
  for (let i = 0; i < 48; i++) {
    const px = (i * 127) % 256;
    const py = (i * 211) % 256;
    drawWrappedDisc(
      pCtx,
      256,
      px,
      py,
      18 + (i % 26),
      i % 2 === 0 ? 'rgba(238, 230, 214, 0.16)' : 'rgba(156, 142, 122, 0.14)',
      'rgba(215, 204, 185, 0)'
    );
  }
  // Exact 4 timber-and-dressed-plaster bands per tile (64px each -> clean, realistic, not busy grid lines)
  for (let y = 0; y < 256; y += 64) {
    // Warm aged Deodar horizontal tie-beam
    pCtx.fillStyle = '#5a3a24';
    pCtx.fillRect(0, y, 256, 9);
    pCtx.fillStyle = 'rgba(220, 178, 138, 0.10)';
    pCtx.fillRect(0, y + 1, 256, 2);
    pCtx.fillStyle = 'rgba(34, 20, 12, 0.22)';
    pCtx.fillRect(0, y + 8, 256, 2);
    // Subtle dressed stone infill band with exact 8 stones of 32px width (100% seamless, soft mortar)
    const bandY = y + 12;
    const off = ((y / 64) % 2) * 16;
    for (let col = -1; col <= 8; col++) {
      const wc = ((col % 8) + 8) % 8;
      const x = col * 32 + off;
      const st = 178 + ((wc * 11 + y) % 5) * 4;
      pCtx.fillStyle = `rgba(${st + 8}, ${st}, ${st - 12}, 0.55)`;
      pCtx.fillRect(x + 2, bandY + 1, 28, 20);
      pCtx.fillStyle = `rgba(${st - 6}, ${st - 12}, ${st - 22}, 0.42)`;
      pCtx.fillRect(x + 2, bandY + 25, 28, 22);
    }
  }
  for (let i = 0; i < 1800; i++) {
    const shade = 184 + ((i * 29) % 36);
    pCtx.fillStyle = `rgba(${shade}, ${shade - 8}, ${shade - 18}, 0.14)`;
    pCtx.fillRect((i * 157) % 256, (i * 239) % 256, 2, 2);
  }
  const pahadiWall = configureTexture(pahadiCanvas, 2, 1, aniso);

  // 6. Kullu Patti Geometric Weave
  const kCanvas = document.createElement('canvas');
  kCanvas.width = 128;
  kCanvas.height = 128;
  const kCtx = kCanvas.getContext('2d')!;
  kCtx.fillStyle = '#1e293b';
  kCtx.fillRect(0, 0, 128, 128);
  const stripes = ['#dc2626', '#f59e0b', '#10b981', '#f8fafc', '#dc2626'];
  stripes.forEach((col, i) => {
    kCtx.fillStyle = col;
    kCtx.fillRect(0, 22 + i * 16, 128, 10);
  });
  kCtx.fillStyle = '#fbbf24';
  for (let x = 8; x < 128; x += 24) {
    kCtx.beginPath();
    kCtx.moveTo(x, 48);
    kCtx.lineTo(x + 8, 56);
    kCtx.lineTo(x, 64);
    kCtx.lineTo(x - 8, 56);
    kCtx.closePath();
    kCtx.fill();
  }
  const kulluWeave = configureTexture(kCanvas, 2, 1, aniso);

  // 7. Tactical Supply Crate
  const crCanvas = document.createElement('canvas');
  crCanvas.width = 128;
  crCanvas.height = 128;
  const cCtx = crCanvas.getContext('2d')!;
  cCtx.fillStyle = '#7c2d12';
  cCtx.fillRect(0, 0, 128, 128);
  cCtx.strokeStyle = '#fbbf24';
  cCtx.lineWidth = 8;
  cCtx.strokeRect(8, 8, 112, 112);
  cCtx.fillStyle = '#f59e0b';
  cCtx.fillRect(28, 58, 72, 12);
  const crateWood = configureTexture(crCanvas, 1, 1, aniso);

  // 7b. Iconic BGMI Red-Blue Air Drop Supply Crate Texture
  const adCanvas = document.createElement('canvas');
  adCanvas.width = 256;
  adCanvas.height = 256;
  const adCtx = adCanvas.getContext('2d')!;
  adCtx.fillStyle = '#b91c1c';
  adCtx.fillRect(0, 0, 256, 256);
  adCtx.fillStyle = '#1d4ed8';
  adCtx.fillRect(0, 0, 256, 84);
  adCtx.fillStyle = '#facc15';
  adCtx.fillRect(0, 82, 256, 10);
  adCtx.strokeStyle = '#7f1d1d';
  adCtx.lineWidth = 10;
  adCtx.strokeRect(6, 6, 244, 244);
  adCtx.fillStyle = '#f8fafc';
  adCtx.font = 'bold 34px sans-serif';
  adCtx.textAlign = 'center';
  adCtx.fillText('SUPPLY', 128, 178);
  const airDropCrate = configureTexture(adCanvas, 1, 1, aniso);

  // 8. Natural Himalayan Alpine Grass Tuft Alpha Cutout Texture (olive, moss & dry alpine straw blades)
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 256;
  gCanvas.height = 256;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 38; i++) {
    const bx = 14 + (i / 37) * 228 + (Math.random() - 0.5) * 8;
    const bh = 115 + Math.random() * 128;
    const lean = (Math.random() - 0.5) * 64;
    const grad = gCtx.createLinearGradient(bx, 256, bx + lean, 256 - bh);
    const isDryBlade = i % 6 === 0;
    grad.addColorStop(0, '#1e3514');
    grad.addColorStop(0.55, isDryBlade ? '#6d6232' : i % 2 === 0 ? '#365821' : '#426928');
    grad.addColorStop(1, isDryBlade ? '#9e8f53' : '#6f8e3d');
    gCtx.beginPath();
    gCtx.moveTo(bx - 5.2, 256);
    gCtx.quadraticCurveTo(bx + lean * 0.42, 256 - bh * 0.62, bx + lean, 256 - bh);
    gCtx.lineTo(bx + 5.2, 256);
    gCtx.closePath();
    gCtx.fillStyle = grad;
    gCtx.fill();
  }
  const grassBlade = new THREE.CanvasTexture(gCanvas);
  grassBlade.colorSpace = THREE.SRGBColorSpace;
  grassBlade.anisotropy = aniso;

  // 9. Alpine Snow Surface
  const snCanvas = document.createElement('canvas');
  snCanvas.width = 128;
  snCanvas.height = 128;
  const snCtx = snCanvas.getContext('2d')!;
  snCtx.fillStyle = '#f1f5f9';
  snCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 450; i++) {
    snCtx.fillStyle = i % 3 === 0 ? '#ffffff' : '#dbeafe';
    snCtx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const snowSurface = configureTexture(snCanvas, 2, 2, aniso);

  // 10. Seamless Furrowed Deodar Pine Bark Texture (wrapped organic bark plates, zero hard rects)
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 256;
  const bCtx = barkCanvas.getContext('2d')!;
  bCtx.fillStyle = '#4e3726';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const bx = (i * 97.3) % 256;
    const by = (i * 151.7) % 256;
    const rx = 5 + ((i * 7) % 9);
    const ry = 22 + ((i * 19) % 42);
    const col =
      i % 4 === 0
        ? 'rgba(42, 26, 16, 0.38)'
        : i % 4 === 1
        ? 'rgba(104, 76, 54, 0.30)'
        : i % 4 === 2
        ? 'rgba(116, 96, 78, 0.22)'
        : 'rgba(66, 52, 38, 0.32)';
    bCtx.fillStyle = col;
    for (let ox = -256; ox <= 256; ox += 256) {
      for (let oy = -256; oy <= 256; oy += 256) {
        if (bx + ox + rx < 0 || bx + ox - rx > 256 || by + oy + ry < 0 || by + oy - ry > 256) continue;
        bCtx.beginPath();
        bCtx.ellipse(bx + ox, by + oy, rx, ry, 0, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }
  const pineBark = configureTexture(barkCanvas, 2, 3, aniso);

  // 11. Organic Conifer Pine Needles Foliage Texture + Full Lush Deodar Branch Alpha-Cutout Card (no stick-figure gaps)
  const nCanvas = document.createElement('canvas');
  nCanvas.width = 256;
  nCanvas.height = 256;
  const nCtx = nCanvas.getContext('2d')!;
  nCtx.fillStyle = '#203c1d';
  nCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    drawWrappedDisc(
      nCtx,
      256,
      (i * 113) % 256,
      (i * 197) % 256,
      14 + (i % 18),
      i % 2 === 0 ? 'rgba(58, 94, 42, 0.28)' : 'rgba(20, 42, 18, 0.32)',
      'rgba(32, 60, 29, 0)'
    );
  }
  const pineNeedles = configureTexture(nCanvas, 3, 2, aniso);

  const brCanvas = document.createElement('canvas');
  brCanvas.width = 256;
  brCanvas.height = 256;
  const brCtx = brCanvas.getContext('2d')!;
  brCtx.clearRect(0, 0, 256, 256);

  // Paint full soft-feathered botanical needle foliage mass (reads as lush solid bough, never bare wireframe lines)
  const paintFoliageFrond = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    tuftCount: number,
    tuftLen: number
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const baseAng = Math.atan2(dy, dx);

    // Rich dark shadowed conifer base body so needle silhouette stays dense & cohesive from any distance
    for (let k = 0; k < tuftCount; k++) {
      const t = k / Math.max(1, tuftCount - 1);
      const sx = x0 + dx * t;
      const sy = y0 + dy * t;
      const w = tuftLen * (0.96 - t * 0.34);
      for (const side of [-1, 0, 1]) {
        const ang = baseAng + side * 0.62;
        const off = side === 0 ? 0 : w * 0.34;
        const cx = sx + Math.cos(ang) * off;
        const cy = sy + Math.sin(ang) * off;
        brCtx.fillStyle = side === 0 ? '#183217' : t > 0.6 ? '#2d5323' : '#21401c';
        brCtx.beginPath();
        brCtx.ellipse(cx, cy, w * 0.44, w * 0.24, ang, 0, Math.PI * 2);
        brCtx.fill();
      }
    }

    // Subtle interior woody twig spine
    brCtx.strokeStyle = '#3a2a1c';
    brCtx.lineWidth = 4.5;
    brCtx.lineCap = 'round';
    brCtx.beginPath();
    brCtx.moveTo(x0, y0);
    brCtx.lineTo(x0 + dx * 0.82, y0 + dy * 0.82);
    brCtx.stroke();

    // Soft overlapping feathered pine needle clusters along edges & sunlit crown tips
    for (let k = 0; k < tuftCount * 2; k++) {
      const t = 0.05 + (k / (tuftCount * 2)) * 0.94;
      const sx = x0 + dx * t;
      const sy = y0 + dy * t;
      for (const side of [-1, 1]) {
        const fanAng = baseAng + side * (0.48 + ((k * 7) % 9) * 0.06);
        const len = tuftLen * (0.76 + ((k * 13) % 6) * 0.06) * (1.06 - t * 0.28);
        const cx = sx + Math.cos(fanAng) * len * 0.56;
        const cy = sy + Math.sin(fanAng) * len * 0.56;
        const tone =
          t > 0.72 && k % 2 === 0
            ? '#527d38'
            : k % 4 === 0
            ? '#426b2e'
            : k % 3 === 0
            ? '#305423'
            : '#22421c';
        brCtx.fillStyle = tone;
        brCtx.beginPath();
        brCtx.ellipse(cx, cy, len * 0.48, len * 0.16, fanAng, 0, Math.PI * 2);
        brCtx.fill();
      }
    }
  };

  paintFoliageFrond(128, 12, 128, 224, 24, 42);
  paintFoliageFrond(128, 34, 44, 114, 18, 36);
  paintFoliageFrond(128, 34, 212, 114, 18, 36);
  paintFoliageFrond(128, 82, 28, 174, 20, 38);
  paintFoliageFrond(128, 82, 228, 174, 20, 38);
  paintFoliageFrond(128, 138, 56, 226, 16, 34);
  paintFoliageFrond(128, 138, 200, 226, 16, 34);
  paintFoliageFrond(128, 172, 128, 244, 14, 32);

  const pineBranchAlpha = new THREE.CanvasTexture(brCanvas);
  pineBranchAlpha.colorSpace = THREE.SRGBColorSpace;
  pineBranchAlpha.anisotropy = aniso;
  pineBranchAlpha.needsUpdate = true;

  // 12. Seamless Isotropic Himalayan Granite Rock Texture (512x512, zero hard seams or dark grid lines)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#808488';
  rCtx.fillRect(0, 0, 512, 512);

  // Wrapped soft radial mineral & weathering blotches for natural solid BGMI granite depth
  for (let b = 0; b < 95; b++) {
    const bx = (b * 173.3 + Math.sin(b * 1.9) * 40 + 512) % 512;
    const by = (b * 289.7 + Math.cos(b * 2.3) * 40 + 512) % 512;
    const rad = 28 + ((b * 37) % 68);
    const kind = b % 6;
    const col =
      kind === 0
        ? 'rgba(154, 158, 162, 0.22)'
        : kind === 1
        ? 'rgba(82, 86, 92, 0.22)'
        : kind === 2
        ? 'rgba(118, 108, 94, 0.16)'
        : kind === 3
        ? 'rgba(98, 108, 86, 0.12)'
        : kind === 4
        ? 'rgba(136, 138, 140, 0.18)'
        : 'rgba(66, 70, 76, 0.18)';
    for (let ox = -512; ox <= 512; ox += 512) {
      if (bx + ox + rad < 0 || bx + ox - rad > 512) continue;
      for (let oy = -512; oy <= 512; oy += 512) {
        if (by + oy + rad < 0 || by + oy - rad > 512) continue;
        const g = rCtx.createRadialGradient(bx + ox, by + oy, 2, bx + ox, by + oy, rad);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(128, 132, 136, 0)');
        rCtx.fillStyle = g;
        rCtx.beginPath();
        rCtx.arc(bx + ox, by + oy, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  // Strictly periodic soft geological shading waves (tiles cleanly across all edges)
  for (let s = 0; s < 14; s++) {
    const yBase = (s / 14) * 512;
    rCtx.fillStyle = s % 2 === 0 ? 'rgba(164, 168, 172, 0.06)' : 'rgba(58, 62, 68, 0.07)';
    for (const shiftY of [-512, 0, 512]) {
      rCtx.beginPath();
      rCtx.moveTo(0, yBase + shiftY);
      for (let x = 0; x <= 512; x += 32) {
        const t = (x / 512) * Math.PI * 2;
        rCtx.lineTo(x, yBase + shiftY + Math.sin(t * 2 + s * 1.1) * 14 + Math.cos(t * 3 - s * 0.7) * 7);
      }
      rCtx.lineTo(512, yBase + shiftY + 26);
      rCtx.lineTo(0, yBase + shiftY + 26);
      rCtx.closePath();
      rCtx.fill();
    }
  }

  // Fine granite quartz, feldspar & mica mineral grain
  const rockSpeckles = compact ? 3200 : 5400;
  for (let i = 0; i < rockSpeckles; i++) {
    const rx = (i * 193.7) % 512;
    const ry = (i * 317.3 + Math.sin(i * 0.4) * 35 + 512) % 512;
    const tone = 84 + ((i * 29) % 92);
    if (i % 19 === 0) {
      rCtx.fillStyle = 'rgba(208, 212, 216, 0.24)';
    } else if (i % 15 === 0) {
      rCtx.fillStyle = 'rgba(118, 102, 84, 0.20)';
    } else if (i % 23 === 0) {
      rCtx.fillStyle = 'rgba(86, 102, 72, 0.18)';
    } else {
      rCtx.fillStyle = `rgba(${tone},${tone + 1},${tone + 3}, 0.34)`;
    }
    rCtx.fillRect(rx, ry, 1 + (i % 3), 1 + ((i >> 2) % 3));
  }

  // Subtle weathered micro-veins (soft, thin, wrapped — no heavy dark wireframe-like lines)
  rCtx.lineCap = 'round';
  rCtx.lineJoin = 'round';
  for (let c = 0; c < 8; c++) {
    let cx = (c * 137 + 40) % 512;
    let cy = (c * 211 + 60) % 512;
    const pts: Array<[number, number]> = [[cx, cy]];
    for (let s = 0; s < 4; s++) {
      cx += Math.cos(c * 1.9 + s * 0.8) * (18 + ((c + s) % 3) * 10);
      cy += Math.sin(c * 2.2 + s * 1.1) * (14 + ((c + s) % 3) * 8);
      pts.push([cx, cy]);
    }
    rCtx.strokeStyle = 'rgba(48, 52, 58, 0.20)';
    rCtx.lineWidth = 1.1;
    for (let ox = -512; ox <= 512; ox += 512) {
      for (let oy = -512; oy <= 512; oy += 512) {
        rCtx.beginPath();
        rCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
        for (let k = 1; k < pts.length; k++) rCtx.lineTo(pts[k][0] + ox, pts[k][1] + oy);
        rCtx.stroke();
      }
    }
  }
  const graniteRock = configureTexture(rCanvas, 1, 1, aniso);

  // 13. Traditional Carved Himachal Wood Door
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 128;
  dCanvas.height = 256;
  const dCtx = dCanvas.getContext('2d')!;
  dCtx.fillStyle = '#5c3419';
  dCtx.fillRect(0, 0, 128, 256);
  dCtx.strokeStyle = '#331c0d';
  dCtx.lineWidth = 8;
  dCtx.strokeRect(4, 4, 120, 248);
  dCtx.strokeRect(18, 18, 92, 92);
  dCtx.strokeRect(18, 128, 92, 108);
  dCtx.fillStyle = '#f59e0b';
  dCtx.fillRect(92, 118, 14, 24);
  const carvedDoor = configureTexture(dCanvas, 1, 1, aniso);

  // 14. Riveted Military Tactical Aircraft Hull (C-130J Airlift)
  const hullCanvas = document.createElement('canvas');
  hullCanvas.width = 512;
  hullCanvas.height = 512;
  const hCtx = hullCanvas.getContext('2d')!;
  const hullGrad = hCtx.createLinearGradient(0, 0, 0, 512);
  hullGrad.addColorStop(0, '#4a5562');
  hullGrad.addColorStop(0.55, '#3b4552');
  hullGrad.addColorStop(1, '#262e39');
  hCtx.fillStyle = hullGrad;
  hCtx.fillRect(0, 0, 512, 512);

  // Panel seams & rivets
  hCtx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  hCtx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.lineTo(512, y);
    hCtx.stroke();
    hCtx.fillStyle = 'rgba(203, 213, 225, 0.25)';
    for (let x = 8; x < 512; x += 16) {
      hCtx.fillRect(x, y + 4, 2, 2);
      hCtx.fillRect(x, y + 58, 2, 2);
    }
  }
  for (let x = 0; x < 512; x += 64) {
    hCtx.beginPath();
    hCtx.moveTo(x, 0);
    hCtx.lineTo(x, 512);
    hCtx.stroke();
  }
  // Olive-slate camo / weathering smudges
  for (let i = 0; i < 420; i++) {
    const shade = 44 + Math.floor(Math.random() * 48);
    hCtx.fillStyle = `rgba(${shade}, ${shade + 5}, ${shade + 10}, 0.14)`;
    hCtx.fillRect(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 14, 2 + Math.random() * 5);
  }
  // Tactical airlift hazard stripe & insignia band
  hCtx.fillStyle = '#d97706';
  hCtx.fillRect(0, 232, 512, 16);
  hCtx.fillStyle = '#b91c1c';
  hCtx.fillRect(0, 248, 512, 6);
  hCtx.fillStyle = 'rgba(248, 250, 252, 0.82)';
  hCtx.font = 'bold 20px sans-serif';
  hCtx.fillText('HIMALAYA AIRLIFT  //  C-130J', 38, 222);
  const aircraftHull = configureTexture(hullCanvas, 1, 1, aniso);

  // 15. Soft Micro-weave Ballistic Nylon Bump Map for Realistic Gear & Fabrics
  const fbCanvas = document.createElement('canvas');
  fbCanvas.width = 128;
  fbCanvas.height = 128;
  const fbCtx = fbCanvas.getContext('2d')!;
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      fbCtx.fillStyle = alt ? '#8c8c8c' : '#747474';
      fbCtx.fillRect(x, y, 2, 2);
      fbCtx.fillStyle = alt ? '#787878' : '#888888';
      fbCtx.fillRect(x + 2, y + 2, 2, 2);
    }
  }
  const tacticalFabricBump = new THREE.CanvasTexture(fbCanvas);
  tacticalFabricBump.wrapS = THREE.RepeatWrapping;
  tacticalFabricBump.wrapT = THREE.RepeatWrapping;
  tacticalFabricBump.repeat.set(6, 6);
  tacticalFabricBump.anisotropy = aniso;
  tacticalFabricBump.needsUpdate = true;

  // 16. Linear Procedural Normal Maps (THREE.NoColorSpace, strictly integer-periodic for zero seam/stripe lines)
  const smoothstep01 = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const terrainNormal = createNormalMapFromHeight(256, 52, 52, aniso, 0.85, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const n1 = Math.sin(a * 2 + b * 1) * Math.cos(a * 1 - b * 2) * 0.36;
    const n2 = Math.cos(a * 3 - b * 4 + n1 * 1.1) * 0.24;
    const n3 = Math.sin(a * 5 + b * 6 - n2 * 0.9) * 0.14;
    const n4 = Math.sin(a * 9 - b * 7) * Math.cos(a * 8 + b * 11) * 0.08;
    return n1 + n2 + n3 + n4;
  });

  // Exact 4x8 staggered ashlar layout matching stoneMasonry 1:1 with smooth beveled mortar
  const stoneNormal = createNormalMapFromHeight(256, 2, 1, aniso, 1.45, (u, v) => {
    const row = Math.floor(v * 8);
    const uShift = (u + (row % 2) * 0.125) % 1;
    const fy = (v * 8) % 1;
    const fx = (uShift * 4) % 1;
    const edgeY = Math.min(fy, 1 - fy);
    const edgeX = Math.min(fx, 1 - fx);
    const bevel = smoothstep01(0.03, 0.14, edgeY) * smoothstep01(0.015, 0.08, edgeX);
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const grain = Math.sin(a * 7 + b * 5) * Math.cos(a * 6 - b * 9) * 0.10;
    return bevel * 0.55 - 0.35 + grain;
  });

  const concreteNormal = createNormalMapFromHeight(128, 1, 1, aniso, 0.95, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const w = Math.sin(a * 3 + b * 2) * Math.cos(a * 2 - b * 3) * 0.22;
    const grit =
      Math.sin(a * 11 + b * 9 + w) * 0.10 +
      Math.cos(a * 14 - b * 13) * 0.08;
    return w + grit;
  });

  const cedarNormal = createNormalMapFromHeight(128, 2, 2, aniso, 1.05, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const fy = (v * 8) % 1;
    const plankEdge = smoothstep01(0.02, 0.12, Math.min(fy, 1 - fy)) * 0.42;
    const grain = Math.sin(a * 2 + b * 16 + Math.sin(a * 3) * 0.5) * 0.10;
    return plankEdge + grain;
  });

  const waterNormal = createNormalMapFromHeight(128, 36, 36, aniso, 1.45, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return (
      Math.sin(a * 2 + b * 3) * 0.38 +
      Math.cos(a * 5 - b * 4) * 0.26 +
      Math.sin(a * 9 + b * 7) * 0.10
    );
  });

  const pineBarkNormal = createNormalMapFromHeight(128, 2, 3, aniso, 1.3, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const warp = Math.sin(b * 2 + Math.cos(a * 3) * 0.6) * 0.9;
    return Math.sin(a * 6 + warp) * 0.34 + Math.cos(a * 11 - b * 3) * 0.14;
  });

  const rockNormal = createNormalMapFromHeight(256, 1, 1, aniso, 1.35, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const n1 = Math.sin(a * 2 + b * 1) * Math.cos(a * 1 - b * 2) * 0.40;
    const n2 = Math.sin(a * 4 - b * 3 + n1 * 1.2) * 0.24;
    const n3 = Math.cos(a * 7 + b * 6 - n2 * 0.9) * 0.14;
    const n4 = Math.sin(a * 13 - b * 11) * Math.cos(a * 11 + b * 15) * 0.08;
    return n1 + n2 + n3 + n4;
  });

  const snowNormal = createNormalMapFromHeight(128, 3, 3, aniso, 0.65, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return Math.sin(a * 3 + b * 2) * 0.30 + Math.cos(a * 6 - b * 5) * 0.12;
  });

  // Subtle seamless fabric micro-weave (zero harsh 10x10 checkerboard lines on character clothes)
  const clothNormal = createNormalMapFromHeight(128, 6, 6, aniso, 0.52, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return Math.sin(a * 8) * Math.cos(b * 8) * 0.24 + Math.sin(a * 4 + b * 4) * 0.10;
  });

  // Ultra-soft strictly periodic skin micro-texture (zero seams or grid lines on faces/arms)
  const skinDetailNormal = createNormalMapFromHeight(128, 4, 4, aniso, 0.26, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return (
      Math.sin(a * 5 + b * 3) * Math.cos(a * 4 - b * 6) * 0.18 +
      Math.sin(a * 9 - b * 7) * 0.08
    );
  });

  // 17. HD 3D VFX Textures (Additive Radial Fire/Flash Glow, Soft Multi-Lobed Smoke Puff, Apple Orchard Foliage)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const glCtx = glowCanvas.getContext('2d')!;
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  glGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  glGrad.addColorStop(0.22, 'rgba(255, 232, 164, 0.92)');
  glGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.42)');
  glGrad.addColorStop(1, 'rgba(249, 115, 22, 0.0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const vfxGlow = new THREE.CanvasTexture(glowCanvas);
  vfxGlow.colorSpace = THREE.SRGBColorSpace;
  vfxGlow.needsUpdate = true;

  const smkCanvas = document.createElement('canvas');
  smkCanvas.width = 128;
  smkCanvas.height = 128;
  const smCtx = smkCanvas.getContext('2d')!;
  smCtx.clearRect(0, 0, 128, 128);
  const blobs: Array<[number, number, number, number]> = [
    [64, 64, 42, 0.52],
    [48, 56, 32, 0.42],
    [80, 58, 30, 0.42],
    [58, 78, 32, 0.38],
    [74, 46, 26, 0.34],
  ];
  for (const [bx, by, br, ba] of blobs) {
    const bg = smCtx.createRadialGradient(bx, by, 4, bx, by, br);
    bg.addColorStop(0, `rgba(241, 245, 249, ${ba})`);
    bg.addColorStop(0.62, `rgba(203, 213, 225, ${ba * 0.55})`);
    bg.addColorStop(1, 'rgba(148, 163, 184, 0.0)');
    smCtx.fillStyle = bg;
    smCtx.beginPath();
    smCtx.arc(bx, by, br, 0, Math.PI * 2);
    smCtx.fill();
  }
  const vfxSmoke = new THREE.CanvasTexture(smkCanvas);
  vfxSmoke.colorSpace = THREE.SRGBColorSpace;
  vfxSmoke.needsUpdate = true;

  const apCanvas = document.createElement('canvas');
  apCanvas.width = 256;
  apCanvas.height = 256;
  const apCtx = apCanvas.getContext('2d')!;
  apCtx.fillStyle = '#2d5827';
  apCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    drawWrappedDisc(
      apCtx,
      256,
      (i * 107) % 256,
      (i * 163) % 256,
      18 + (i % 20),
      i % 2 === 0 ? 'rgba(72, 126, 52, 0.26)' : 'rgba(28, 60, 24, 0.28)',
      'rgba(45, 88, 39, 0)'
    );
  }
  for (let i = 0; i < 820; i++) {
    const lx = (i * 73) % 256;
    const ly = (i * 137) % 256;
    const rx = 6 + (i % 5);
    const ry = 3.5 + (i % 3);
    const rot = (i % 7) * 0.42;
    apCtx.fillStyle = i % 3 === 0 ? '#427f34' : i % 3 === 1 ? '#234a1f' : '#52903d';
    for (let ox = -256; ox <= 256; ox += 256) {
      if (lx + ox + rx < 0 || lx + ox - rx > 256) continue;
      for (let oy = -256; oy <= 256; oy += 256) {
        if (ly + oy + rx < 0 || ly + oy - rx > 256) continue;
        apCtx.beginPath();
        apCtx.ellipse(lx + ox, ly + oy, rx, ry, rot, 0, Math.PI * 2);
        apCtx.fill();
      }
    }
  }
  for (let i = 0; i < 30; i++) {
    const ax = 16 + ((i * 59) % 224);
    const ay = 16 + ((i * 97) % 224);
    apCtx.fillStyle = i % 3 === 0 ? '#dc2626' : '#b91c1c';
    apCtx.beginPath();
    apCtx.arc(ax, ay, 4.6, 0, Math.PI * 2);
    apCtx.fill();
    apCtx.fillStyle = 'rgba(252, 165, 165, 0.72)';
    apCtx.beginPath();
    apCtx.arc(ax - 1.4, ay - 1.4, 1.3, 0, Math.PI * 2);
    apCtx.fill();
  }
  const appleCanopy = configureTexture(apCanvas, 2, 2, aniso);

  // 22. Brushed Anodized Gunmetal Albedo + Micro-Wear
  const gmCanvas = document.createElement('canvas');
  gmCanvas.width = 256;
  gmCanvas.height = 256;
  const gmCtx = gmCanvas.getContext('2d')!;
  const gmGrad = gmCtx.createLinearGradient(0, 0, 256, 256);
  gmGrad.addColorStop(0, '#c2cad3');
  gmGrad.addColorStop(0.5, '#dce2e9');
  gmGrad.addColorStop(1, '#b6bec8');
  gmCtx.fillStyle = gmGrad;
  gmCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = (i * 19) % 256;
    gmCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
    gmCtx.fillRect(0, y, 256, 1 + (i % 2));
  }
  for (let p = 0; p < 16; p++) {
    const rx = 20 + ((p * 47) % 216);
    const ry = 20 + ((p * 83) % 216);
    gmCtx.fillStyle = 'rgba(15,23,42,0.28)';
    gmCtx.beginPath();
    gmCtx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    gmCtx.fill();
  }
  const gunMetalTex = configureTexture(gmCanvas, 1, 1, aniso);

  // 23. Tactical Carbon-Fiber Weave
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = 64;
  cfCanvas.height = 64;
  const cfCtx = cfCanvas.getContext('2d')!;
  cfCtx.fillStyle = '#111827';
  cfCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      cfCtx.fillStyle = alt ? '#273244' : '#18212f';
      cfCtx.fillRect(x, y, 7, 3);
      cfCtx.fillStyle = alt ? '#1f2937' : '#334155';
      cfCtx.fillRect(x, y + 4, 3, 7);
    }
  }
  const carbonWeaveTex = configureTexture(cfCanvas, 4, 4, aniso);

  // 24. Weapon Machined Picatinny Grooves & Knurling Normal Map
  const weaponNormalMap = createNormalMapFromHeight(128, 3, 2, aniso, 2.4, (u, v) => {
    const railSlot = Math.sin(u * Math.PI * 16) > 0.25 ? 0.35 : 0;
    const knurl = Math.sin((u + v) * Math.PI * 24) * Math.cos((u - v) * Math.PI * 24) * 0.22;
    return railSlot + knurl;
  });

  return {
    terrainDetail,
    terrainNormal,
    stoneMasonry,
    stoneNormal,
    concreteBarrier,
    concreteNormal,
    slateRoof,
    cedarTimber,
    cedarNormal,
    pahadiWall,
    kulluWeave,
    crateWood,
    airDropCrate,
    grassBlade,
    snowSurface,
    pineBark,
    pineBarkNormal,
    pineNeedles,
    pineBranchAlpha,
    graniteRock,
    rockNormal,
    snowNormal,
    carvedDoor,
    aircraftHull,
    waterNormal,
    tacticalFabricBump,
    clothNormal,
    skinDetailNormal,
    vfxGlow,
    vfxSmoke,
    appleCanopy,
    gunMetalTex,
    carbonWeaveTex,
    weaponNormalMap,
    dispose: () => {
      terrainDetail.dispose();
      terrainNormal.dispose();
      stoneMasonry.dispose();
      stoneNormal.dispose();
      concreteBarrier.dispose();
      concreteNormal.dispose();
      slateRoof.dispose();
      cedarTimber.dispose();
      cedarNormal.dispose();
      pahadiWall.dispose();
      kulluWeave.dispose();
      crateWood.dispose();
      airDropCrate.dispose();
      grassBlade.dispose();
      snowSurface.dispose();
      pineBark.dispose();
      pineBarkNormal.dispose();
      pineNeedles.dispose();
      pineBranchAlpha.dispose();
      graniteRock.dispose();
      rockNormal.dispose();
      snowNormal.dispose();
      carvedDoor.dispose();
      aircraftHull.dispose();
      waterNormal.dispose();
      tacticalFabricBump.dispose();
      clothNormal.dispose();
      skinDetailNormal.dispose();
      vfxGlow.dispose();
      vfxSmoke.dispose();
      appleCanopy.dispose();
      gunMetalTex.dispose();
      carbonWeaveTex.dispose();
      weaponNormalMap.dispose();
    },
  };
}

export function loadFaceCanvasTexture(dataUrl: string): Promise<THREE.CanvasTexture> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 256, 256);

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 256, 256);

      // Soft oval feather mask so edges blend seamlessly into 3D facial skin tone
      ctx.globalCompositeOperation = 'destination-in';
      const mask = ctx.createRadialGradient(128, 128, 56, 128, 128, 122);
      mask.addColorStop(0, 'rgba(255,255,255,1)');
      mask.addColorStop(0.72, 'rgba(255,255,255,0.92)');
      mask.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, 256, 256);
      ctx.globalCompositeOperation = 'source-over';

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => reject(new Error('Failed to decode face image'));
    img.src = dataUrl;
  });
}
