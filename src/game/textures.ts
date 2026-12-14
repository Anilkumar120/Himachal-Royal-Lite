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

function createNormalMapFromHeight(
  size: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  strength: number,
  heightFn: (u: number, v: number) => number
): THREE.CanvasTexture {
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

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Lush Alpine Meadow & Terrain Micro-Detail
  const terrCanvas = document.createElement('canvas');
  terrCanvas.width = 256;
  terrCanvas.height = 256;
  const tCtx = terrCanvas.getContext('2d')!;
  tCtx.fillStyle = '#e4ece0';
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 188 + Math.floor(Math.random() * 60);
    tCtx.fillStyle = i % 7 === 0 ? `rgb(${v - 18},${v + 12},${v - 24})` : `rgb(${v},${v + 7},${v - 8})`;
    tCtx.fillRect(x, y, 2, 2);
  }
  const terrainDetail = configureTexture(terrCanvas, 42, 42, aniso);

  // 2. Weathered Dressed Stone Masonry (Chiseled Ashlar Blocks + Mortar Grooves + Moss Base)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#5f5b52';
  sCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = (row % 2) * 24;
    for (let col = -1; col < 6; col++) {
      const x = col * 48 + offset;
      const shade = 108 + (((row * 7 + col * 13) & 15) * 3);
      sCtx.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade - 7})`;
      sCtx.fillRect(x + 2, y + 2, 44, 28);
      sCtx.fillStyle = 'rgba(255,255,255,0.09)';
      sCtx.fillRect(x + 3, y + 3, 42, 3);
      sCtx.fillStyle = 'rgba(20,20,20,0.18)';
      sCtx.fillRect(x + 3, y + 26, 42, 3);
    }
  }
  for (let i = 0; i < 1400; i++) {
    const sx = (i * 97) % 256;
    const sy = (i * 173) % 256;
    sCtx.fillStyle = sy > 205 && i % 5 === 0 ? 'rgba(65, 92, 48, 0.35)' : i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(18,18,22,0.12)';
    sCtx.fillRect(sx, sy, 2, 2);
  }
  const stoneMasonry = configureTexture(stoneCanvas, 3, 2, aniso);

  // 2b. Weathered Precast Reinforced Concrete Barrier Texture (Aggregate + Form Ties + Hazard Chevron Band)
  const cbCanvas = document.createElement('canvas');
  cbCanvas.width = 256;
  cbCanvas.height = 256;
  const cbCtx = cbCanvas.getContext('2d')!;
  const cbGrad = cbCtx.createLinearGradient(0, 0, 0, 256);
  cbGrad.addColorStop(0, '#9ea5ae');
  cbGrad.addColorStop(0.55, '#868d96');
  cbGrad.addColorStop(1, '#5d636b');
  cbCtx.fillStyle = cbGrad;
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const cx = (i * 151) % 256;
    const cy = (i * 223) % 256;
    const v = 96 + ((i * 37) % 85);
    cbCtx.fillStyle = `rgba(${v}, ${v + 1}, ${v + 3}, 0.32)`;
    cbCtx.fillRect(cx, cy, 2 + (i % 2), 2);
  }
  // Vertical precast seam + form tie holes
  cbCtx.fillStyle = 'rgba(24, 28, 34, 0.42)';
  cbCtx.fillRect(126, 0, 3, 256);
  for (const hx of [46, 210]) {
    for (const hy of [96, 178]) {
      cbCtx.beginPath();
      cbCtx.arc(hx, hy, 4.2, 0, Math.PI * 2);
      cbCtx.fillStyle = 'rgba(24, 28, 34, 0.65)';
      cbCtx.fill();
    }
  }
  // Yellow/Black diagonal tactical roadblock warning stripe near top shoulder
  cbCtx.fillStyle = '#eab308';
  cbCtx.fillRect(0, 18, 256, 24);
  cbCtx.fillStyle = '#18181b';
  for (let x = -32; x < 288; x += 32) {
    cbCtx.beginPath();
    cbCtx.moveTo(x, 42);
    cbCtx.lineTo(x + 14, 18);
    cbCtx.lineTo(x + 28, 18);
    cbCtx.lineTo(x + 14, 42);
    cbCtx.closePath();
    cbCtx.fill();
  }
  const concreteBarrier = configureTexture(cbCanvas, 1, 1, aniso);

  // 3. Himalayan Slate Roof Shingles
  const slateCanvas = document.createElement('canvas');
  slateCanvas.width = 256;
  slateCanvas.height = 256;
  const slCtx = slateCanvas.getContext('2d')!;
  slCtx.fillStyle = '#334155';
  slCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    const y = row * 22;
    for (let col = 0; col < 8; col++) {
      const x = col * 32 + (row % 2) * 16;
      const v = 45 + Math.floor(Math.random() * 28);
      slCtx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 18})`;
      slCtx.fillRect(x + 1, y + 1, 30, 20);
    }
  }
  const slateRoof = configureTexture(slateCanvas, 3, 3, aniso);

  // 4. Deodar Cedar Timber
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#6f4528';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(40,20,8,0.22)' : 'rgba(165,112,68,0.18)';
    wCtx.fillRect(0, i * 4, 256, 2);
  }
  const cedarTimber = configureTexture(woodCanvas, 2, 2, aniso);

  // 5. Traditional Himachal Kath-Kuni House Wall (Aged Lime Plaster, Dressed Stone & Deodar Timber Courses)
  const pahadiCanvas = document.createElement('canvas');
  pahadiCanvas.width = 256;
  pahadiCanvas.height = 256;
  const pCtx = pahadiCanvas.getContext('2d')!;
  pCtx.fillStyle = '#ddd3c4';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const shade = 195 + Math.floor(Math.random() * 32);
    pCtx.fillStyle = `rgba(${shade}, ${shade - 8}, ${shade - 18}, 0.28)`;
    pCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  for (let y = 0; y < 256; y += 32) {
    pCtx.fillStyle = '#533520';
    pCtx.fillRect(0, y, 256, 8);
    pCtx.fillStyle = '#3b2414';
    pCtx.fillRect(0, y + 6, 256, 2);
    for (let x = 0; x < 256; x += 28) {
      const st = 128 + ((x + y) % 3) * 11;
      pCtx.fillStyle = `rgb(${st + 8}, ${st}, ${st - 10})`;
      pCtx.fillRect(x + 2, y + 10, 24, 20);
      pCtx.strokeStyle = 'rgba(65, 55, 45, 0.35)';
      pCtx.strokeRect(x + 2, y + 10, 24, 20);
    }
  }
  const pahadiWall = configureTexture(pahadiCanvas, 1, 1, aniso);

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

  // 10. Deep Furrowed Deodar Pine Bark Texture
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 256;
  const bCtx = barkCanvas.getContext('2d')!;
  bCtx.fillStyle = '#4a2e1b';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const bx = Math.random() * 256;
    const by = Math.random() * 256;
    const bw = 4 + Math.random() * 10;
    const bh = 28 + Math.random() * 64;
    bCtx.fillStyle = i % 3 === 0 ? '#2b180c' : i % 3 === 1 ? '#61402a' : '#73513a';
    bCtx.fillRect(bx, by, bw, bh);
  }
  const pineBark = configureTexture(barkCanvas, 2, 3, aniso);

  // 11. Organic Conifer Pine Needles Foliage Texture + Botanical Deodar Branch Alpha-Cutout Card
  const nCanvas = document.createElement('canvas');
  nCanvas.width = 256;
  nCanvas.height = 256;
  const nCtx = nCanvas.getContext('2d')!;
  nCtx.fillStyle = '#1b3519';
  nCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const ang = (Math.random() - 0.5) * 1.6;
    nCtx.strokeStyle = i % 4 === 0 ? '#3a5d29' : i % 4 === 1 ? '#254a22' : '#122613';
    nCtx.lineWidth = 2;
    nCtx.beginPath();
    nCtx.moveTo(x, y);
    nCtx.lineTo(x + Math.cos(ang) * 9, y + Math.sin(ang) * 9);
    nCtx.stroke();
  }
  const pineNeedles = configureTexture(nCanvas, 3, 2, aniso);

  const brCanvas = document.createElement('canvas');
  brCanvas.width = 256;
  brCanvas.height = 256;
  const brCtx = brCanvas.getContext('2d')!;
  brCtx.clearRect(0, 0, 256, 256);

  // Helper to paint needle sprays along a curved twig segment
  const paintTwigSpray = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    needleCount: number,
    needleLen: number
  ) => {
    brCtx.strokeStyle = '#3b2819';
    brCtx.lineWidth = 4;
    brCtx.beginPath();
    brCtx.moveTo(x0, y0);
    brCtx.lineTo(x1, y1);
    brCtx.stroke();

    const dx = x1 - x0;
    const dy = y1 - y0;
    const baseAng = Math.atan2(dy, dx);
    for (let k = 0; k < needleCount; k++) {
      const t = 0.08 + (k / needleCount) * 0.94;
      const sx = x0 + dx * t;
      const sy = y0 + dy * t;
      for (const side of [-1, 1]) {
        const fanAng = baseAng + side * (0.45 + ((k * 7) % 10) * 0.055);
        const len = needleLen * (0.68 + ((k * 13) % 7) * 0.065) * (1.05 - t * 0.25);
        const ex = sx + Math.cos(fanAng) * len;
        const ey = sy + Math.sin(fanAng) * len;
        const tone = k % 5 === 0 ? '#4d7335' : k % 3 === 0 ? '#325624' : k % 2 === 0 ? '#24421b' : '#172e14';
        brCtx.strokeStyle = tone;
        brCtx.lineWidth = 2.1;
        brCtx.beginPath();
        brCtx.moveTo(sx, sy);
        brCtx.lineTo(ex, ey);
        brCtx.stroke();
      }
    }
  };

  // Central woody stem + 6 radiating Deodar needle-cluster sub-branches (top = base near trunk, bottom = drooping tip)
  paintTwigSpray(128, 8, 128, 224, 58, 36);
  paintTwigSpray(128, 36, 48, 118, 40, 32);
  paintTwigSpray(128, 36, 208, 118, 40, 32);
  paintTwigSpray(128, 84, 34, 178, 44, 34);
  paintTwigSpray(128, 84, 222, 178, 44, 34);
  paintTwigSpray(128, 140, 62, 228, 36, 28);
  paintTwigSpray(128, 140, 194, 228, 36, 28);
  paintTwigSpray(128, 176, 128, 248, 28, 26);

  const pineBranchAlpha = new THREE.CanvasTexture(brCanvas);
  pineBranchAlpha.colorSpace = THREE.SRGBColorSpace;
  pineBranchAlpha.anisotropy = aniso;
  pineBranchAlpha.needsUpdate = true;

  // 12. Himalayan Stratified Craggy Granite Rock Texture (512x512)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  const rGrad = rCtx.createLinearGradient(0, 0, 0, 512);
  rGrad.addColorStop(0, '#858a90');
  rGrad.addColorStop(0.55, '#6c7178');
  rGrad.addColorStop(1, '#4c5157');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 512, 512);

  // Diagonal geological rock strata bands & iron-oxide ochre weathering
  for (let s = 0; s < 28; s++) {
    const yBase = (s / 28) * 512;
    const isOchre = s % 5 === 0;
    rCtx.fillStyle = isOchre
      ? 'rgba(130, 96, 62, 0.22)'
      : s % 2 === 0
      ? 'rgba(165, 172, 180, 0.16)'
      : 'rgba(38, 42, 48, 0.20)';
    rCtx.beginPath();
    rCtx.moveTo(0, yBase);
    for (let x = 0; x <= 512; x += 64) {
      rCtx.lineTo(x, yBase + Math.sin(x * 0.025 + s * 1.3) * 14);
    }
    rCtx.lineTo(512, yBase + 22);
    rCtx.lineTo(0, yBase + 22);
    rCtx.closePath();
    rCtx.fill();
  }

  // Dense granite quartz, mica & feldspar speckles + base alpine lichen patches
  for (let i = 0; i < 6200; i++) {
    const rx = (i * 193.7) % 512;
    const ry = (i * 317.3 + Math.sin(i * 0.4) * 35 + 512) % 512;
    const tone = 58 + ((i * 29) % 125);
    if (ry > 360 && i % 11 === 0) {
      rCtx.fillStyle = 'rgba(72, 94, 52, 0.55)';
    } else if (i % 17 === 0) {
      rCtx.fillStyle = 'rgba(220, 224, 228, 0.36)';
    } else if (i % 13 === 0) {
      rCtx.fillStyle = 'rgba(122, 92, 66, 0.32)';
    } else {
      rCtx.fillStyle = `rgba(${tone},${tone + 2},${tone + 5}, 0.55)`;
    }
    rCtx.fillRect(rx, ry, 2 + (i % 4), 2 + (i % 3));
  }

  // Sharp granite fracture seams with dark crevice + pale quartz highlight edge
  for (let c = 0; c < 26; c++) {
    let cx = ((c * 137) % 480) + 16;
    let cy = ((c * 211) % 480) + 16;
    const pts: Array<[number, number]> = [[cx, cy]];
    for (let s = 0; s < 5; s++) {
      cx += Math.cos(c * 1.7 + s * 0.9) * (24 + ((c + s) % 4) * 14);
      cy += Math.sin(c * 2.1 + s * 1.1) * (18 + ((c * 2 + s) % 3) * 12);
      pts.push([cx, cy]);
    }
    rCtx.strokeStyle = 'rgba(22, 24, 28, 0.72)';
    rCtx.lineWidth = 2.4;
    rCtx.beginPath();
    rCtx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) rCtx.lineTo(pts[k][0], pts[k][1]);
    rCtx.stroke();

    rCtx.strokeStyle = 'rgba(205, 212, 220, 0.28)';
    rCtx.lineWidth = 1.2;
    rCtx.beginPath();
    rCtx.moveTo(pts[0][0] + 1.5, pts[0][1] - 1.5);
    for (let k = 1; k < pts.length; k++) rCtx.lineTo(pts[k][0] + 1.5, pts[k][1] - 1.5);
    rCtx.stroke();
  }
  const graniteRock = configureTexture(rCanvas, 2, 2, aniso);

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

  // 15. Micro-weave Ballistic Nylon Bump Map for Realistic Gear & Fabrics
  const fbCanvas = document.createElement('canvas');
  fbCanvas.width = 128;
  fbCanvas.height = 128;
  const fbCtx = fbCanvas.getContext('2d')!;
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      fbCtx.fillStyle = alt ? '#a2a2a2' : '#5c5c5c';
      fbCtx.fillRect(x, y, 2, 2);
      fbCtx.fillStyle = alt ? '#666666' : '#969696';
      fbCtx.fillRect(x + 2, y + 2, 2, 2);
    }
  }
  const tacticalFabricBump = new THREE.CanvasTexture(fbCanvas);
  tacticalFabricBump.wrapS = THREE.RepeatWrapping;
  tacticalFabricBump.wrapT = THREE.RepeatWrapping;
  tacticalFabricBump.repeat.set(8, 8);
  tacticalFabricBump.anisotropy = aniso;
  tacticalFabricBump.needsUpdate = true;

  // 16. Linear Procedural Normal Maps (THREE.NoColorSpace for realistic PBR relief)
  const terrainNormal = createNormalMapFromHeight(128, 42, 42, aniso, 2.2, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return (
      Math.sin(a * 4 + b * 2) * 0.35 +
      Math.cos(b * 6 - a * 3) * 0.25 +
      Math.sin((u + v) * Math.PI * 16) * 0.14
    );
  });

  const stoneNormal = createNormalMapFromHeight(128, 3, 2, aniso, 3.2, (u, v) => {
    const row = Math.floor(v * 8);
    const uShift = (u + (row % 2) * 0.1) % 1;
    const fy = (v * 8) % 1;
    const fx = (uShift * 5) % 1;
    const mortar = fy < 0.12 || fy > 0.88 || fx < 0.08 || fx > 0.92 ? -0.65 : 0.2;
    return mortar + Math.sin(u * Math.PI * 18) * Math.cos(v * Math.PI * 14) * 0.18;
  });

  const concreteNormal = createNormalMapFromHeight(128, 1, 1, aniso, 2.8, (u, v) => {
    const seam = Math.abs(u - 0.5) < 0.014 ? -0.6 : 0;
    const grit =
      Math.sin(u * Math.PI * 38 + v * Math.PI * 17) * 0.14 +
      Math.cos(v * Math.PI * 44 - u * Math.PI * 23) * 0.12;
    return seam + grit;
  });

  const cedarNormal = createNormalMapFromHeight(128, 2, 2, aniso, 2.4, (u, v) => {
    const plank = Math.sin(v * Math.PI * 16) * 0.35;
    const grain = Math.sin(u * Math.PI * 8 + v * Math.PI * 36) * 0.2;
    return plank + grain;
  });

  const waterNormal = createNormalMapFromHeight(128, 36, 36, aniso, 1.8, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return (
      Math.sin(a * 2 + b * 3) * 0.4 +
      Math.cos(a * 5 - b * 4) * 0.28 +
      Math.sin(a * 9 + b * 7) * 0.12
    );
  });

  const pineBarkNormal = createNormalMapFromHeight(128, 2, 3, aniso, 3.6, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return Math.sin(a * 12 + Math.sin(b * 2) * 0.8) * 0.55 + Math.cos(a * 24 + b * 6) * 0.22;
  });

  const rockNormal = createNormalMapFromHeight(256, 2, 2, aniso, 5.2, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const ridge1 = 1 - Math.abs(Math.sin(a * 4 + b * 2.5));
    const ridge2 = 1 - Math.abs(Math.cos(a * 7 - b * 5.5));
    const micro = Math.sin(a * 23 + b * 19) * 0.16;
    return ridge1 * 0.52 + ridge2 * 0.34 + micro;
  });

  const snowNormal = createNormalMapFromHeight(128, 3, 3, aniso, 1.4, (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return Math.sin(a * 3 + b * 2) * 0.35 + Math.cos(a * 9 - b * 7) * 0.14;
  });

  const clothNormal = createNormalMapFromHeight(128, 10, 10, aniso, 2.2, (u, v) => {
    const a = u * Math.PI * 32;
    const b = v * Math.PI * 32;
    return Math.sin(a) * Math.cos(b) * 0.45 + Math.sin(a * 0.5 + b * 0.5) * 0.15;
  });

  const skinDetailNormal = createNormalMapFromHeight(128, 6, 6, aniso, 1.35, (u, v) => {
    const a = u * Math.PI * 24;
    const b = v * Math.PI * 24;
    return (
      Math.sin(a * 1.7 + b * 0.9) * Math.cos(b * 1.4 - a * 0.7) * 0.32 +
      Math.sin(u * Math.PI * 48) * Math.cos(v * Math.PI * 48) * 0.14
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
  apCtx.fillStyle = '#2d5a27';
  apCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const lx = (i * 73) % 256;
    const ly = (i * 137) % 256;
    apCtx.fillStyle = i % 3 === 0 ? '#3f7d32' : i % 3 === 1 ? '#234a1f' : '#4d8c3a';
    apCtx.beginPath();
    apCtx.ellipse(lx, ly, 6 + (i % 5), 3 + (i % 3), (i % 7) * 0.4, 0, Math.PI * 2);
    apCtx.fill();
  }
  for (let i = 0; i < 36; i++) {
    const ax = 14 + ((i * 59) % 228);
    const ay = 14 + ((i * 97) % 228);
    apCtx.fillStyle = i % 3 === 0 ? '#ef4444' : '#dc2626';
    apCtx.beginPath();
    apCtx.arc(ax, ay, 5.2, 0, Math.PI * 2);
    apCtx.fill();
    apCtx.fillStyle = '#fca5a5';
    apCtx.beginPath();
    apCtx.arc(ax - 1.5, ay - 1.5, 1.4, 0, Math.PI * 2);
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
