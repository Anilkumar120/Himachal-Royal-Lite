import * as THREE from 'three';

export interface ProceduralTextureSet {
  terrainDetail: THREE.CanvasTexture;
  stoneMasonry: THREE.CanvasTexture;
  slateRoof: THREE.CanvasTexture;
  cedarTimber: THREE.CanvasTexture;
  pahadiWall: THREE.CanvasTexture;
  kulluWeave: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  airDropCrate: THREE.CanvasTexture;
  grassBlade: THREE.CanvasTexture;
  snowSurface: THREE.CanvasTexture;
  pineBark: THREE.CanvasTexture;
  pineNeedles: THREE.CanvasTexture;
  graniteRock: THREE.CanvasTexture;
  carvedDoor: THREE.CanvasTexture;
  aircraftHull: THREE.CanvasTexture;
  tacticalFabricBump: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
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

  // 2. Stone Masonry
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#8b8579';
  sCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = (row % 2) * 24;
    for (let col = -1; col < 6; col++) {
      const x = col * 48 + offset;
      const shade = 115 + Math.floor(Math.random() * 38);
      sCtx.fillStyle = `rgb(${shade + 8}, ${shade + 2}, ${shade - 8})`;
      sCtx.fillRect(x + 2, y + 2, 44, 28);
    }
  }
  const stoneMasonry = configureTexture(stoneCanvas, 3, 2, aniso);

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

  // 5. Traditional Himachal Kath-Kuni House Wall (Alternating Stone & Cedar Beams + Windows)
  const pahadiCanvas = document.createElement('canvas');
  pahadiCanvas.width = 256;
  pahadiCanvas.height = 256;
  const pCtx = pahadiCanvas.getContext('2d')!;
  pCtx.fillStyle = '#e7dfd3';
  pCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    pCtx.fillStyle = '#5c3a21';
    pCtx.fillRect(0, y, 256, 8);
    pCtx.fillStyle = '#9b9286';
    for (let x = 0; x < 256; x += 28) {
      pCtx.fillRect(x + 2, y + 10, 24, 20);
    }
  }
  pCtx.fillStyle = '#432818';
  pCtx.fillRect(36, 72, 48, 64);
  pCtx.fillRect(172, 72, 48, 64);
  pCtx.fillStyle = '#93c5fd';
  pCtx.fillRect(44, 80, 32, 48);
  pCtx.fillRect(180, 80, 32, 48);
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

  // 8. Lush Natural Himachal Grass Tuft Alpha Cutout Texture
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 128;
  gCanvas.height = 128;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 22; i++) {
    const bx = 6 + (i / 21) * 116 + (Math.random() - 0.5) * 4;
    const bh = 62 + Math.random() * 62;
    const lean = (Math.random() - 0.5) * 28;
    const grad = gCtx.createLinearGradient(bx, 128, bx + lean, 128 - bh);
    grad.addColorStop(0, '#2e5c1a');
    grad.addColorStop(0.55, i % 2 === 0 ? '#4f8f24' : '#5ea82a');
    grad.addColorStop(1, '#9be038');
    gCtx.beginPath();
    gCtx.moveTo(bx - 4.2, 128);
    gCtx.quadraticCurveTo(bx + lean * 0.4, 128 - bh * 0.6, bx + lean, 128 - bh);
    gCtx.lineTo(bx + 4.2, 128);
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

  // 11. Organic Conifer Pine Needles Foliage Texture
  const nCanvas = document.createElement('canvas');
  nCanvas.width = 256;
  nCanvas.height = 256;
  const nCtx = nCanvas.getContext('2d')!;
  nCtx.fillStyle = '#1e3f20';
  nCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const ang = (Math.random() - 0.5) * 1.6;
    nCtx.strokeStyle = i % 4 === 0 ? '#3f6a2e' : i % 4 === 1 ? '#295427' : '#142f18';
    nCtx.lineWidth = 2;
    nCtx.beginPath();
    nCtx.moveTo(x, y);
    nCtx.lineTo(x + Math.cos(ang) * 9, y + Math.sin(ang) * 9);
    nCtx.stroke();
  }
  const pineNeedles = configureTexture(nCanvas, 3, 2, aniso);

  // 12. Himalayan Craggy Granite Rock Texture
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 256;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#6f7378';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    const tone = 75 + Math.floor(Math.random() * 90);
    rCtx.fillStyle =
      i % 19 === 0
        ? '#516343'
        : `rgb(${tone},${tone + 2},${tone + 5})`;
    rCtx.fillRect(rx, ry, 2 + (i % 4), 2 + (i % 3));
  }
  rCtx.strokeStyle = 'rgba(30, 32, 36, 0.55)';
  rCtx.lineWidth = 2;
  for (let c = 0; c < 12; c++) {
    rCtx.beginPath();
    let cx = Math.random() * 256;
    let cy = Math.random() * 256;
    rCtx.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (Math.random() - 0.5) * 55;
      cy += (Math.random() - 0.5) * 55;
      rCtx.lineTo(cx, cy);
    }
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

  return {
    terrainDetail,
    stoneMasonry,
    slateRoof,
    cedarTimber,
    pahadiWall,
    kulluWeave,
    crateWood,
    airDropCrate,
    grassBlade,
    snowSurface,
    pineBark,
    pineNeedles,
    graniteRock,
    carvedDoor,
    aircraftHull,
    tacticalFabricBump,
    dispose: () => {
      terrainDetail.dispose();
      stoneMasonry.dispose();
      slateRoof.dispose();
      cedarTimber.dispose();
      pahadiWall.dispose();
      kulluWeave.dispose();
      crateWood.dispose();
      airDropCrate.dispose();
      grassBlade.dispose();
      snowSurface.dispose();
      pineBark.dispose();
      pineNeedles.dispose();
      graniteRock.dispose();
      carvedDoor.dispose();
      aircraftHull.dispose();
      tacticalFabricBump.dispose();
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
